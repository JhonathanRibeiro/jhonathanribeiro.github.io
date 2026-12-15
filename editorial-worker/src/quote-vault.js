// Private commercial workflow. All state lives in one strongly consistent Durable Object.
//
// Flow: admin issues a 48h invite (256-bit secret, only its SHA-256 hash is
// stored) -> client opens it with the registered e-mail -> a 6-digit code is
// e-mailed to prove mailbox possession -> verify exchanges the code for a
// temporary session (hash stored) -> estimate/submit require that session.
// Pricing is versioned server-side and never leaves the Worker except to the
// authenticated admin (pricing-get).

export const INVITE_TTL_MS = 48 * 60 * 60 * 1000;
export const CODE_TTL_MS = 10 * 60 * 1000;
export const CODE_MAX_ATTEMPTS = 5;
export const SESSION_TTL_MS = 2 * 60 * 60 * 1000;
export const FAIL_LIMIT = 10;
export const FAIL_WINDOW_MS = 15 * 60 * 1000;
export const LOCKOUT_MS = 15 * 60 * 1000;
export const ESTIMATE_LIMIT = 120;
export const ESTIMATE_WINDOW_MS = 60 * 60 * 1000;
export const CODE_RESEND_COOLDOWN_MS = 60 * 1000;
export const CODE_SEND_LIMIT_PER_HOUR = 5;
export const PURGE_RETENTION_MS = 180 * 24 * 60 * 60 * 1000;
export const STATUSES = [
  "pendente",
  "aprovado",
  "convite_enviado",
  "simulacao_iniciada",
  "orcamento_recebido",
  "em_negociacao",
  "fechado",
  "nao_fechado",
  "arquivado",
];

const GENERIC_ERROR = "Convite inválido, expirado ou revogado.";
const RATE_ERROR = "Muitas tentativas. Tente novamente mais tarde.";
const MAX_EVENTS = 200;
const MAX_FAILURES = 50;
const MAX_AUDIT = 500;
const MAX_PRICING_HISTORY = 10;

const json = (data, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store" } });
const validEmail = (s) =>
  typeof s === "string" && s.length <= 180 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
const clean = (s, max) => (typeof s === "string" ? s.trim().slice(0, max) : "");
const hex = (bytes) =>
  Array.from(new Uint8Array(bytes), (x) => x.toString(16).padStart(2, "0")).join("");
export const hashHex = async (s) =>
  hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
const randomToken = () => hex(crypto.getRandomValues(new Uint8Array(32)));
const integer = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
const own = (o, k) => Object.hasOwn(o, k);
const isObject = (v) => !!v && typeof v === "object" && !Array.isArray(v);

// Constant-time comparison for equal-length hex digests.
function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export function generateCode() {
  const n = crypto.getRandomValues(new Uint32Array(1))[0] % 1000000;
  return String(n).padStart(6, "0");
}

export function sessionExpiresAt(now, inviteExpires) {
  return Math.min(inviteExpires, now + SESSION_TTL_MS);
}

// --- Rate-limit buckets (pure helpers, unit-tested) -------------------------

// A bucket is { failures: number[], lockedUntil: number }.
export function pruneFailures(bucket, now) {
  const failures = (bucket?.failures || []).filter((t) => now - t < FAIL_WINDOW_MS);
  return { failures, lockedUntil: bucket?.lockedUntil || 0 };
}

export function isLocked(bucket, now) {
  return !!bucket && (bucket.lockedUntil || 0) > now;
}

// Returns a new bucket with the failure recorded; reaching FAIL_LIMIT inside
// the window starts a temporary lockout.
export function recordFailure(bucket, now) {
  const next = pruneFailures(bucket, now);
  next.failures.push(now);
  if (next.failures.length >= FAIL_LIMIT) next.lockedUntil = now + LOCKOUT_MS;
  return next;
}

// Estimate window is { start, count } over a fixed 1h window.
export function estimateWindowState(win, now) {
  if (!win || now - win.start >= ESTIMATE_WINDOW_MS) return { start: now, count: 0 };
  return { start: win.start, count: win.count || 0 };
}

// --- Commercial status -------------------------------------------------------

export function deriveStatus(record) {
  if (record?.status && STATUSES.includes(record.status)) return record.status;
  if (record?.submission) return "orcamento_recebido";
  if (record?.verifiedAt || record?.accesses > 0) return "simulacao_iniciada";
  return "convite_enviado";
}

// Automatic transitions never override a manually closed/archived deal.
const TERMINAL_STATUSES = ["fechado", "nao_fechado", "arquivado"];
export function autoStatus(current, next) {
  if (TERMINAL_STATUSES.includes(current)) return current;
  if (next === "simulacao_iniciada" &&
      !["pendente", "aprovado", "convite_enviado"].includes(current)) return current;
  return next;
}

// --- Listing helpers (pure) --------------------------------------------------

export function clampPagination(limit, offset) {
  const l = Number.isInteger(limit) ? Math.min(500, Math.max(1, limit)) : 100;
  const o = Number.isInteger(offset) ? Math.max(0, offset) : 0;
  return { limit: l, offset: o };
}

export function aggregateInvites(records, now) {
  const agg = { total: records.length, ativos: 0, expirados: 0, revogados: 0,
    submissoes: 0, acessos: 0, porStatus: {} };
  for (const x of records) {
    if (x.revoked) agg.revogados++;
    else if (x.expires <= now) agg.expirados++;
    else agg.ativos++;
    if (x.submission) agg.submissoes++;
    agg.acessos += x.accesses || 0;
    const s = deriveStatus(x);
    agg.porStatus[s] = (agg.porStatus[s] || 0) + 1;
  }
  return agg;
}

export function purgeEligible(record, now) {
  const cutoff = now - PURGE_RETENTION_MS;
  if (record.revoked) return (record.revokedAt || record.expires) < cutoff;
  return record.expires < cutoff;
}

// --- Pricing -----------------------------------------------------------------

function textField(v, max, required) {
  if (v === undefined && !required) return "";
  if (typeof v !== "string") return null;
  const t = v.trim();
  if ((required && !t) || t.length > max) return null;
  return t;
}

// Validates and returns a sanitized copy (unknown fields are dropped, never
// stored). Packages and options are mutually exclusive per product because
// calculate() prices a packaged product by package only. The consulting
// product, when present, requires the consulting rate/minimum (always
// required below) and cannot carry packages/options.
export function validatePricing(c) {
  if (!isObject(c) ||
      !integer(c.rates?.development, 1, 100000) ||
      !integer(c.rates?.consulting, 1, 100000) ||
      !integer(c.minimums?.development, 1, 1000) ||
      !integer(c.minimums?.consulting, 1, 100) ||
      !isObject(c.products) ||
      Object.keys(c.products).length < 1 ||
      Object.keys(c.products).length > 30) {
    throw Error("Configuração de preços inválida.");
  }
  const products = {};
  for (const [id, p] of Object.entries(c.products)) {
    if (!/^[a-z][a-z0-9_-]{0,39}$/.test(id) || !isObject(p)) throw Error("Serviço inválido.");
    const label = textField(p.label, 120, true);
    const description = textField(p.description, 500, false);
    if (label === null || description === null ||
        !integer(p.base, 1, 20000) ||
        !isObject(p.options) || Object.keys(p.options).length > 40) {
      throw Error("Serviço inválido.");
    }
    const options = {};
    for (const [k, v] of Object.entries(p.options)) {
      if (!/^[a-z][a-z0-9_-]{0,39}$/.test(k) || !Array.isArray(v) || v.length !== 3) {
        throw Error("Extra inválido.");
      }
      const optLabel = textField(v[0], 160, true);
      if (optLabel === null || !integer(v[1], 1, 20000) || !integer(v[2], 1, 100)) {
        throw Error("Extra inválido.");
      }
      options[k] = [optLabel, v[1], v[2]];
    }
    let packages;
    if (p.packages !== undefined) {
      if (!Array.isArray(p.packages) || !p.packages.length || p.packages.length > 10 ||
          Object.keys(options).length > 0) {
        throw Error("Pacote inválido.");
      }
      packages = p.packages.map((x) => {
        if (!isObject(x)) throw Error("Pacote inválido.");
        const pkgLabel = textField(x.label, 120, true);
        const pkgDescription = textField(x.description, 500, false);
        if (pkgLabel === null || pkgDescription === null ||
            !integer(x.price, 1, 10000000)) throw Error("Pacote inválido.");
        return { label: pkgLabel, description: pkgDescription, price: x.price };
      });
    }
    if (id === "consulting" && (packages || Object.keys(options).length > 0)) {
      throw Error("Consultoria inválida.");
    }
    products[id] = { label, description, base: p.base, options,
      ...(packages ? { packages } : {}) };
  }
  return {
    rates: { development: c.rates.development, consulting: c.rates.consulting },
    minimums: { development: c.minimums.development, consulting: c.minimums.consulting },
    products,
  };
}

// Stored pricing is { version, updatedAt, updatedBy, config }. Records saved
// before versioning are the raw config and count as version 1.
export function unwrapPricing(stored) {
  if (!stored) return null;
  if (isObject(stored.config)) {
    return { version: stored.version || 1, updatedAt: stored.updatedAt || null,
      updatedBy: stored.updatedBy || null, config: stored.config };
  }
  if (isObject(stored.products)) {
    return { version: 1, updatedAt: null, updatedBy: null, config: stored };
  }
  return null;
}

export function publicCatalog(c) {
  return Object.entries(c.products).map(([id, p]) => ({
    id,
    label: p.label,
    description: p.description || "",
    packages: p.packages?.map((x, i) => ({ id: i + 1, label: x.label, description: x.description || "" })),
    options: Object.entries(p.options).map(([oid, x]) => ({ id: oid, label: x[0], max: x[2] })),
    min: id === "consulting" ? c.minimums.consulting : 1,
    max: id === "consulting" ? 100 : 1,
  }));
}

export function calculate(c, selection, start, now = new Date()) {
  if (!Array.isArray(selection) || !selection.length || selection.length > 30) {
    throw Error("Selecione serviços.");
  }
  const rows = [], seen = new Set();
  let hours = 0, total = 0;
  function add(label, h, price) {
    if (!integer(h, 1, 20000) || !integer(price, 1, 2000000000)) throw Error("Escopo inválido.");
    hours += h; total += price; rows.push({ label, hours: h, total: price });
  }
  for (const x of selection) {
    if (!x || !own(c.products, x.id) || seen.has(x.id)) throw Error("Serviço inválido.");
    seen.add(x.id);
    const p = c.products[x.id], o = x.options ?? {};
    if (typeof o !== "object" || Array.isArray(o)) throw Error("Extras inválidos.");
    if (x.id === "consulting") {
      if (!integer(x.quantity, c.minimums.consulting, 100) || Object.keys(o).length) {
        throw Error("Quantidade de consultoria inválida.");
      }
      add(p.label, x.quantity, x.quantity * c.rates.consulting);
      continue;
    }
    if (x.quantity !== 1) throw Error("Quantidade inválida.");
    if (p.packages) {
      const i = o.package ?? 1;
      if (!integer(i, 1, p.packages.length) || Object.keys(o).some((k) => k !== "package")) {
        throw Error("Pacote inválido.");
      }
      const v = p.packages[i - 1];
      add(p.label + " — " + v.label, Math.ceil(v.price / c.rates.development), v.price);
      continue;
    }
    const h = Math.max(c.minimums.development, p.base);
    add(p.label, h, h * c.rates.development);
    for (const [k, n] of Object.entries(o)) {
      if (!own(p.options, k) || !integer(n, 1, p.options[k][2])) throw Error("Extra inválido.");
      const v = p.options[k], oh = v[1] * n;
      add(p.label + " — " + v[0], oh, oh * c.rates.development);
    }
  }
  if (rows.length > 24 || hours > 20000) throw Error("Escopo excede o limite.");
  const today = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(now);
  if (typeof start !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(start) || start < today) {
    throw Error("Data inicial inválida.");
  }
  const d = new Date(start + "T12:00:00Z");
  if (!Number.isFinite(+d) || d.toISOString().slice(0, 10) !== start ||
      +d > +now + 366 * 86400000) throw Error("Data inicial inválida.");
  const days = Math.ceil(hours / 3);
  let remaining = days;
  while (remaining) {
    if (d.getUTCDay() !== 0 && d.getUTCDay() !== 6) remaining--;
    if (remaining) d.setUTCDate(d.getUTCDate() + 1);
  }
  return { rows, hours, total, days, start, finish: d.toISOString().slice(0, 10) };
}

// --- E-mail relay ------------------------------------------------------------
// Reuses the contact relay (Apps Script/Gmail). Admin notifications use the
// exact contact payload shape the deployed relay already accepts
// (kind:"contact", reference/name/company/replyTo/message), so they work
// today and land in the admin inbox with replyTo = client. Client e-mails
// (code, invite, confirmation) use kind:"quote-mail" with to/subject/body
// plus the same contact fields; the currently deployed relay rejects unknown
// kinds, so those report mailStatus "failed" until the Apps Script is taught
// to honor to/subject/body for kind "quote-mail" (see PRIVATE-QUOTE.md).
// Sending a client code/link through the contact shape instead would deliver
// it to the admin inbox, not the client, so that is deliberately not done.

const RELAY_URL_RE = /^https:\/\/script\.google\.com\/macros\/s\/[a-zA-Z0-9_-]+\/exec$/;

export function mailReference() {
  const rand = hex(crypto.getRandomValues(new Uint8Array(4))).toUpperCase();
  return "JR-Q" + Date.now().toString(36).toUpperCase() + "-" + rand;
}

export function buildMailPayload(mail, secret) {
  const body = String(mail.body || "").slice(0, 8000);
  const base = {
    secret,
    mailKind: mail.kind,
    subject: clean(mail.subject, 200),
    body,
    reference: mailReference(),
    name: clean(mail.name, 120) || "Simulador privado",
    company: clean(mail.company, 120),
    replyTo: mail.replyTo || mail.to || "",
    message: body.slice(0, 4000),
    proposal: null,
  };
  if (mail.audience === "admin") return { ...base, kind: "contact", to: null };
  return { ...base, kind: "quote-mail", to: mail.to };
}

// Returns "sent" | "failed" | "skipped". Never throws: mail failure must not
// break the underlying operation.
export async function sendRelayMail(env, mail, fetchFn = fetch) {
  if (!env?.CONTACT_SCRIPT_URL || !env?.CONTACT_SCRIPT_SECRET ||
      !RELAY_URL_RE.test(env.CONTACT_SCRIPT_URL)) return "skipped";
  try {
    const r = await fetchFn(env.CONTACT_SCRIPT_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(buildMailPayload(mail, env.CONTACT_SCRIPT_SECRET)),
      signal: AbortSignal.timeout(10000),
    });
    let sent;
    try { sent = await r.json(); } catch { /* non-JSON relay reply */ }
    return r.ok && sent?.ok === true && sent?.mailSent === true ? "sent" : "failed";
  } catch {
    return "failed";
  }
}

const brl = (n) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(n);
const dateTimeBR = (ts) =>
  new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo", dateStyle: "short", timeStyle: "short",
  }).format(new Date(ts));

// --- Durable Object ----------------------------------------------------------

function normalizeRecord(x) {
  x.events = x.events || [];
  x.failures = x.failures || [];
  x.failureCount = x.failureCount || 0;
  x.estimateCount = x.estimateCount || 0;
  x.mailStatus = x.mailStatus || {};
  x.notes = x.notes || "";
  x.status = deriveStatus(x);
  return x;
}

function publicInvite(x) {
  return {
    id: x.id, name: x.name, email: x.email, company: x.company,
    created: x.created, expires: x.expires,
    revoked: !!x.revoked, revokedAt: x.revokedAt || null,
    status: deriveStatus(x), notes: x.notes || "",
    statusUpdatedAt: x.statusUpdatedAt || null, statusUpdatedBy: x.statusUpdatedBy || null,
    accesses: x.accesses || 0, lastAccess: x.lastAccess || null,
    verifiedAt: x.verifiedAt || null,
    estimateCount: x.estimateCount || 0, lastEstimateAt: x.lastEstimateAt || null,
    failureCount: x.failureCount || 0, lastFailureAt: x.lastFailureAt || null,
    mailStatus: x.mailStatus || {},
    events: x.events || [], failures: x.failures || [],
    submission: x.submission || null,
  };
}

export class QuoteVault {
  constructor(ctx, env) {
    this.db = ctx.storage;
    this.env = env;
  }

  async listAll(db, prefix) {
    const out = new Map();
    let startAfter;
    for (;;) {
      const page = await db.list({ prefix, limit: 1000, ...(startAfter ? { startAfter } : {}) });
      if (!page.size) break;
      for (const [k, v] of page) out.set(k, v);
      if (page.size < 1000) break;
      startAfter = [...page.keys()].pop();
    }
    return out;
  }

  async appendAudit(tx, entry) {
    const audit = (await tx.get("audit")) || [];
    audit.push(entry);
    await tx.put("audit", audit.slice(-MAX_AUDIT));
  }

  pushEvent(record, event) {
    record.events = [...(record.events || []), event].slice(-MAX_EVENTS);
  }

  // Records an access failure on the invite (separate capped list + total
  // counter, so failures never erase the relevant-event history) and, when
  // countTowardLock, on the IP/invite lockout buckets.
  async noteFailure(tx, { inviteId, ipKey, action, reason, now, countTowardLock }) {
    if (countTowardLock && ipKey) {
      const bucket = recordFailure(await tx.get(ipKey), now);
      await tx.put(ipKey, { ...bucket, updatedAt: now });
    }
    if (!inviteId) return;
    const key = "invite:" + inviteId;
    const x = await tx.get(key);
    if (!x) return;
    normalizeRecord(x);
    x.failures = [...x.failures, { action, reason, at: now }].slice(-MAX_FAILURES);
    x.failureCount++;
    x.lastFailureAt = now;
    if (countTowardLock) {
      const bucket = recordFailure(
        { failures: x.authFailures || [], lockedUntil: x.lockedUntil || 0 }, now);
      x.authFailures = bucket.failures;
      x.lockedUntil = bucket.lockedUntil;
      if (bucket.lockedUntil > now && bucket.failures.length === FAIL_LIMIT) {
        this.pushEvent(x, { action: "lockout", at: now });
      }
    }
    await tx.put(key, x);
  }

  async recordMail(inviteId, kind, status, now) {
    if (!inviteId) return;
    await this.db.transaction(async (tx) => {
      const key = "invite:" + inviteId;
      const x = await tx.get(key);
      if (!x) return;
      normalizeRecord(x);
      x.mailStatus[kind] = { status, at: now };
      this.pushEvent(x, { action: "email", kind, mailStatus: status, at: now });
      await tx.put(key, x);
    });
  }

  // Resolves secret -> invite record. Returns null for any mismatch; callers
  // answer with the same generic error (no oracle).
  async resolveInvite(db, secret) {
    if (typeof secret !== "string" || !/^[a-f0-9]{64}$/.test(secret)) return null;
    const digest = await hashHex(secret);
    const id = await db.get("token:" + digest);
    if (!id) return null;
    const record = await db.get("invite:" + id);
    if (!record) {
      await db.delete("token:" + digest);
      return null;
    }
    return { id, record: normalizeRecord(record), digest };
  }

  inviteUsable(record, email, now) {
    return !record.revoked && record.expires > now &&
      validEmail(email) && email.trim().toLowerCase() === record.email;
  }

  async fetch(req) {
    try {
      const action = new URL(req.url).pathname.slice(1);
      const p = await req.json();
      const now = Date.now();
      // Injected by index.js after auth / from CF-Connecting-IP; any values
      // sent by the client are overwritten there.
      const adminUid = typeof p?._adminUid === "string" ? p._adminUid : null;
      const ipKey = "rl:ip:" + (await hashHex("ip:" + (clean(p?._ip, 64) || "unknown")));

      switch (action) {
        case "pricing": return await this.savePricing(p, adminUid, now);
        case "pricing-get": return await this.getPricing();
        case "list": return await this.list(p, now);
        case "issue":
        case "reissue": return await this.issue(p, adminUid, now);
        case "revoke": return await this.revoke(p, adminUid, now);
        case "status": return await this.setStatus(p, adminUid, now);
        case "purge": return await this.purge(adminUid, now);
        case "open": return await this.open(p, ipKey, now);
        case "verify": return await this.verify(p, ipKey, now);
        case "estimate": return await this.estimate(p, now);
        case "submit": return await this.submit(p, now);
        default: return json({ error: "Rota inválida." }, 404);
      }
    } catch {
      return json({ error: "Operação inválida ou indisponível." }, 400);
    }
  }

  async savePricing(p, adminUid, now) {
    let config;
    try {
      config = validatePricing(isObject(p.pricing) ? p.pricing : p);
    } catch (err) {
      return json({ error: err.message }, 400);
    }
    const version = await this.db.transaction(async (tx) => {
      const prev = unwrapPricing(await tx.get("pricing"));
      const nextVersion = prev ? prev.version + 1 : 1;
      if (prev) {
        const history = (await tx.get("pricing-history")) || [];
        history.push({ version: prev.version, updatedAt: prev.updatedAt,
          updatedBy: prev.updatedBy, config: prev.config });
        await tx.put("pricing-history", history.slice(-MAX_PRICING_HISTORY));
      }
      await tx.put("pricing", { version: nextVersion, updatedAt: now, updatedBy: adminUid, config });
      await this.appendAudit(tx, { action: "pricing", version: nextVersion, by: adminUid, at: now });
      return nextVersion;
    });
    return json({ ok: true, version });
  }

  async getPricing() {
    const current = unwrapPricing(await this.db.get("pricing"));
    const history = (await this.db.get("pricing-history")) || [];
    return json({
      configured: !!current,
      version: current?.version || null,
      updatedAt: current?.updatedAt || null,
      updatedBy: current?.updatedBy || null,
      pricing: current?.config || null,
      history: history.map(({ version, updatedAt, updatedBy }) =>
        ({ version, updatedAt, updatedBy })).reverse(),
    });
  }

  async list(p, now) {
    const all = await this.listAll(this.db, "invite:");
    const records = [...all.values()].map(normalizeRecord)
      .sort((a, b) => b.created - a.created);
    const { limit, offset } = clampPagination(p.limit, p.offset);
    const pricing = unwrapPricing(await this.db.get("pricing"));
    const audit = (await this.db.get("audit")) || [];
    return json({
      configured: !!pricing,
      pricingVersion: pricing?.version || null,
      items: records.slice(offset, offset + limit).map(publicInvite),
      total: records.length,
      limit,
      offset,
      aggregates: aggregateInvites(records, now),
      indicators: aggregateInvites(records, now),
      audit: audit.slice(-50).reverse(),
    });
  }

  async issue(p, adminUid, now) {
    if (!unwrapPricing(await this.db.get("pricing"))) {
      return json({ error: "Configure a precificação privada primeiro." }, 503);
    }
    if (!validEmail(p.email) || !clean(p.name, 120)) {
      return json({ error: "Informe nome e e-mail válidos." }, 400);
    }
    const email = p.email.trim().toLowerCase();
    const secret = randomToken();
    const digest = await hashHex(secret);
    const id = crypto.randomUUID();
    const record = {
      id, name: clean(p.name, 120), email, company: clean(p.company, 120),
      created: now, expires: now + INVITE_TTL_MS, revoked: false,
      status: "convite_enviado", notes: "",
      accesses: 0, estimateCount: 0, failureCount: 0, failures: [],
      mailStatus: {}, events: [], tokenHash: digest,
    };
    this.pushEvent(record, { action: "issue", by: adminUid, at: now });
    // Reissue semantics: a new invite for the same e-mail revokes that
    // e-mail's still-active invites.
    const revokedPrevious = await this.db.transaction(async (tx) => {
      const all = await this.listAll(tx, "invite:");
      let count = 0;
      for (const [key, x] of all) {
        if (x.email === email && !x.revoked && x.expires > now) {
          normalizeRecord(x);
          x.revoked = true;
          x.revokedAt = now;
          delete x.codeHash; delete x.sessionHash;
          this.pushEvent(x, { action: "revoke", reason: "reissue", by: adminUid, at: now });
          await tx.put(key, x);
          count++;
        }
      }
      await tx.put("invite:" + id, record);
      await tx.put("token:" + digest, id);
      await this.appendAudit(tx, { action: "issue", inviteId: id, email,
        revokedPrevious: count, by: adminUid, at: now });
      return count;
    });
    const link = "https://jhonathanribeiro.github.io/simulador/privado.html#" + secret;
    let mailStatus = "skipped";
    if (p.sendEmail === true) {
      mailStatus = await sendRelayMail(this.env, {
        audience: "client", kind: "invite", to: email,
        name: record.name, company: record.company,
        subject: "Seu convite para o simulador privado de orçamento — JR",
        body: [
          `Olá, ${record.name}.`,
          "",
          "Você recebeu um convite individual para montar uma simulação de orçamento no simulador privado:",
          link,
          "",
          `O link é pessoal e expira em 48 horas (${dateTimeBR(record.expires)}). Ao abri-lo, informe este e-mail (${email}); um código de confirmação será enviado para cá para validar o acesso.`,
          "",
          "Depois de enviar a simulação, agendaremos um alinhamento gratuito de 30 minutos para refinar a ideia e definir preço e prazo finais, sem compromisso.",
          "",
          "Jhonathan Ribeiro — Software & AI Architect",
        ].join("\n"),
      });
      await this.recordMail(id, "invite", mailStatus, Date.now());
    }
    return json({ id, expires: record.expires, link, revokedPrevious, mailStatus,
      emailSent: mailStatus === "sent" });
  }

  async revoke(p, adminUid, now) {
    if (typeof p.id !== "string") return json({ error: "Convite inválido." }, 400);
    return this.db.transaction(async (tx) => {
      const x = await tx.get("invite:" + p.id);
      if (!x) return json({ error: "Convite inexistente." }, 404);
      normalizeRecord(x);
      if (!x.revoked) {
        x.revoked = true;
        x.revokedAt = now;
        delete x.codeHash; delete x.sessionHash;
        this.pushEvent(x, { action: "revoke", by: adminUid, at: now });
        await tx.put("invite:" + p.id, x);
        await this.appendAudit(tx, { action: "revoke", inviteId: p.id, by: adminUid, at: now });
      }
      return json({ ok: true });
    });
  }

  async setStatus(p, adminUid, now) {
    if (typeof p.id !== "string" || !STATUSES.includes(p.status) ||
        (p.notes !== undefined && typeof p.notes !== "string")) {
      return json({ error: "Status inválido." }, 400);
    }
    return this.db.transaction(async (tx) => {
      const x = await tx.get("invite:" + p.id);
      if (!x) return json({ error: "Convite inexistente." }, 404);
      normalizeRecord(x);
      const from = x.status;
      x.status = p.status;
      if (p.notes !== undefined) x.notes = p.notes.trim().slice(0, 2000);
      x.statusUpdatedAt = now;
      x.statusUpdatedBy = adminUid;
      this.pushEvent(x, { action: "status", from, to: p.status, by: adminUid, at: now });
      await tx.put("invite:" + p.id, x);
      await this.appendAudit(tx, { action: "status", inviteId: p.id,
        from, to: p.status, by: adminUid, at: now });
      return json({ ok: true, status: x.status, notes: x.notes });
    });
  }

  async purge(adminUid, now) {
    const result = await this.db.transaction(async (tx) => {
      const invites = await this.listAll(tx, "invite:");
      const tokens = await this.listAll(tx, "token:");
      const tokenKeyByInvite = new Map([...tokens].map(([k, v]) => [v, k]));
      let purged = 0;
      for (const [key, x] of invites) {
        if (!purgeEligible(x, now)) continue;
        await tx.delete(key);
        const tokenKey = x.tokenHash ? "token:" + x.tokenHash : tokenKeyByInvite.get(x.id);
        if (tokenKey) await tx.delete(tokenKey);
        purged++;
      }
      let cleanedRateLimits = 0;
      for (const [key, bucket] of await this.listAll(tx, "rl:ip:")) {
        if (!isLocked(bucket, now) && !pruneFailures(bucket, now).failures.length) {
          await tx.delete(key);
          cleanedRateLimits++;
        }
      }
      await this.appendAudit(tx, { action: "purge", purged, by: adminUid, at: now });
      return { purged, cleanedRateLimits };
    });
    return json({ ok: true, ...result });
  }

  // Shared gate for open/verify: lockout check, then secret+e-mail check.
  // Returns { resolved } or { response } with a generic error.
  async gate(p, ipKey, action, now) {
    if (isLocked(await this.db.get(ipKey), now)) {
      return { response: json({ error: RATE_ERROR }, 429) };
    }
    const resolved = await this.resolveInvite(this.db, p.secret);
    if (resolved && isLocked(
        { lockedUntil: resolved.record.lockedUntil || 0 }, now)) {
      return { response: json({ error: RATE_ERROR }, 429) };
    }
    if (!resolved || !this.inviteUsable(resolved.record, p.email, now)) {
      const reason = !resolved ? "bad_secret"
        : resolved.record.revoked ? "revoked"
        : resolved.record.expires <= now ? "expired" : "email_mismatch";
      await this.db.transaction((tx) => this.noteFailure(tx, {
        inviteId: resolved?.id, ipKey, action, reason, now, countTowardLock: true,
      }));
      return { response: json({ error: GENERIC_ERROR }, 403) };
    }
    return { resolved };
  }

  async open(p, ipKey, now) {
    const { resolved, response } = await this.gate(p, ipKey, "open", now);
    if (response) return response;
    const pricing = unwrapPricing(await this.db.get("pricing"));
    if (!pricing) return json({ error: "Simulador indisponível." }, 503);

    // Issue (or reuse, inside the resend cooldown) the e-mail code.
    const outcome = await this.db.transaction(async (tx) => {
      const key = "invite:" + resolved.id;
      const x = normalizeRecord(await tx.get(key));
      if (!this.inviteUsable(x, p.email, now)) return { gone: true };
      x.accesses = (x.accesses || 0) + 1;
      x.lastAccess = now;
      const codeAlive = x.codeHash && x.codeExpires > now;
      if (codeAlive && x.mailStatus.code?.status === "sent" &&
          now - (x.codeSentAt || 0) < CODE_RESEND_COOLDOWN_MS) {
        await tx.put(key, x);
        return { reused: true, codeExpires: x.codeExpires, expires: x.expires };
      }
      const sends = (x.codeSends || []).filter((t) => now - t < ESTIMATE_WINDOW_MS);
      if (sends.length >= CODE_SEND_LIMIT_PER_HOUR) {
        await tx.put(key, x);
        return { rateLimited: true };
      }
      const code = generateCode();
      x.codeHash = await hashHex(x.id + ":" + code);
      x.codeExpires = now + CODE_TTL_MS;
      x.codeAttempts = 0;
      x.codeSentAt = now;
      x.codeSends = [...sends, now];
      await tx.put(key, x);
      return { code, codeExpires: x.codeExpires, expires: x.expires,
        name: x.name, company: x.company, email: x.email };
    });
    if (outcome.gone) return json({ error: GENERIC_ERROR }, 403);
    if (outcome.rateLimited) return json({ error: RATE_ERROR }, 429);
    if (outcome.reused) {
      return json({ ok: true, requiresVerification: true, verificationRequired: true, requiresCode: true,
        codeSent: true,
        mailStatus: "sent", codeExpires: outcome.codeExpires,
        expires: outcome.expires, catalog: publicCatalog(pricing.config) });
    }
    const mailStatus = await sendRelayMail(this.env, {
      audience: "client", kind: "code", to: outcome.email,
      name: outcome.name, company: outcome.company,
      subject: "Código de acesso ao simulador privado — JR",
      body: [
        `Olá, ${outcome.name}.`,
        "",
        `Seu código de acesso ao simulador privado é: ${outcome.code}`,
        "",
        "Ele vale por 10 minutos. Se você não solicitou este acesso, ignore esta mensagem.",
        "",
        "Jhonathan Ribeiro — Software & AI Architect",
      ].join("\n"),
    });
    await this.db.transaction(async (tx) => {
      const key = "invite:" + resolved.id;
      const x = await tx.get(key);
      if (!x) return;
      normalizeRecord(x);
      x.mailStatus.code = { status: mailStatus, at: Date.now() };
      this.pushEvent(x, { action: "open", mailStatus, at: now });
      await tx.put(key, x);
    });
    return json({ ok: true, requiresVerification: true,
      verificationRequired: true, requiresCode: true,
      codeSent: mailStatus === "sent", mailStatus,
      codeExpires: outcome.codeExpires, expires: outcome.expires,
      catalog: publicCatalog(pricing.config) });
  }

  async verify(p, ipKey, now) {
    const { resolved, response } = await this.gate(p, ipKey, "verify", now);
    if (response) return response;
    const pricing = unwrapPricing(await this.db.get("pricing"));
    if (!pricing) return json({ error: "Simulador indisponível." }, 503);

    const outcome = await this.db.transaction(async (tx) => {
      const key = "invite:" + resolved.id;
      const x = normalizeRecord(await tx.get(key));
      const fail = async (reason) => {
        await tx.put(key, x);
        await this.noteFailure(tx, { inviteId: x.id, ipKey, action: "verify",
          reason, now, countTowardLock: true });
        return { failed: true };
      };
      if (!this.inviteUsable(x, p.email, now)) return fail("unusable");
      if (!x.codeHash) return fail("no_code");
      if (x.codeExpires <= now) { delete x.codeHash; return fail("code_expired"); }
      const codeOk = typeof p.code === "string" && /^\d{6}$/.test(p.code) &&
        safeEqual(await hashHex(x.id + ":" + p.code), x.codeHash);
      if (!codeOk) {
        x.codeAttempts = (x.codeAttempts || 0) + 1;
        if (x.codeAttempts >= CODE_MAX_ATTEMPTS) delete x.codeHash;
        return fail("bad_code");
      }
      delete x.codeHash;
      delete x.codeExpires;
      delete x.codeAttempts;
      const session = randomToken();
      x.sessionHash = await hashHex(session);
      x.sessionExpires = sessionExpiresAt(now, x.expires);
      x.verifiedAt = now;
      x.authFailures = [];
      x.lockedUntil = 0;
      x.status = autoStatus(x.status, "simulacao_iniciada");
      this.pushEvent(x, { action: "verify", at: now });
      await tx.put(key, x);
      return { session, sessionExpires: x.sessionExpires, expires: x.expires,
        name: x.name, company: x.company };
    });
    if (outcome.failed) return json({ error: GENERIC_ERROR }, 403);
    return json({ ok: true, session: outcome.session,
      sessionExpires: outcome.sessionExpires, expires: outcome.expires,
      name: outcome.name, company: outcome.company,
      catalog: publicCatalog(pricing.config) });
  }

  // estimate/submit gate: secret + e-mail + valid temporary session.
  async sessionGate(p, action, now) {
    const resolved = await this.resolveInvite(this.db, p.secret);
    const sessionOk = resolved && typeof p.session === "string" &&
      /^[a-f0-9]{64}$/.test(p.session) && resolved.record.sessionHash &&
      resolved.record.sessionExpires > now &&
      safeEqual(await hashHex(p.session), resolved.record.sessionHash);
    if (!resolved || !this.inviteUsable(resolved.record, p.email, now) || !sessionOk) {
      if (resolved) {
        await this.db.transaction((tx) => this.noteFailure(tx, {
          inviteId: resolved.id, action,
          reason: !this.inviteUsable(resolved.record, p.email, now)
            ? "unusable" : "bad_session",
          now, countTowardLock: false,
        }));
      }
      return { response: json({ error: GENERIC_ERROR }, 403) };
    }
    return { resolved };
  }

  async estimate(p, now) {
    const { resolved, response } = await this.sessionGate(p, "estimate", now);
    if (response) return response;
    const pricing = unwrapPricing(await this.db.get("pricing"));
    if (!pricing) return json({ error: "Simulador indisponível." }, 503);
    // Counter only: no event per estimate, so simulations never push the
    // relevant history out of the capped event list.
    const allowed = await this.db.transaction(async (tx) => {
      const key = "invite:" + resolved.id;
      const x = normalizeRecord(await tx.get(key));
      const win = estimateWindowState(x.estimateWindow, now);
      if (win.count >= ESTIMATE_LIMIT) return false;
      win.count++;
      x.estimateWindow = win;
      x.estimateCount++;
      x.lastEstimateAt = now;
      await tx.put(key, x);
      return true;
    });
    if (!allowed) return json({ error: RATE_ERROR }, 429);
    try {
      return json({ estimate: calculate(pricing.config, p.selection, p.start) });
    } catch (err) {
      return json({ error: err.message }, 400);
    }
  }

  async submit(p, now) {
    const { resolved, response } = await this.sessionGate(p, "submit", now);
    if (response) return response;
    const pricing = unwrapPricing(await this.db.get("pricing"));
    if (!pricing) return json({ error: "Simulador indisponível." }, 503);

    const outcome = await this.db.transaction(async (tx) => {
      const key = "invite:" + resolved.id;
      const x = normalizeRecord(await tx.get(key));
      if (x.submission) return { alreadySubmitted: true, reference: x.id };
      let estimate;
      try {
        estimate = calculate(pricing.config, p.selection, p.start);
      } catch (err) {
        return { error: err.message };
      }
      if (p.consent !== true) return { error: "Autorização necessária." };
      x.submission = { estimate, brief: clean(p.brief, 1500), at: now,
        pricingVersion: pricing.version };
      x.status = autoStatus(x.status, "orcamento_recebido");
      this.pushEvent(x, { action: "submit", pricingVersion: pricing.version, at: now });
      await tx.put(key, x);
      return { reference: x.id, name: x.name, company: x.company,
        email: x.email, estimate, brief: x.submission.brief };
    });
    if (outcome.error) return json({ error: outcome.error }, 400);
    if (outcome.alreadySubmitted) {
      return json({ ok: true, reference: outcome.reference, alreadySubmitted: true });
    }

    const e = outcome.estimate;
    const rowsText = e.rows.map((r) => `- ${r.label}: ${r.hours}h · ${brl(r.total)}`).join("\n");
    const adminMail = await sendRelayMail(this.env, {
      audience: "admin", kind: "submission", replyTo: outcome.email,
      name: outcome.name, company: outcome.company,
      subject: "Portfólio JR — orçamento recebido pelo simulador privado",
      body: [
        "Orçamento recebido pelo simulador privado.",
        "",
        `Nome: ${outcome.name}`,
        `Empresa: ${outcome.company || "não informada"}`,
        `E-mail: ${outcome.email}`,
        `Referência do convite: ${outcome.reference}`,
        `Versão da precificação: ${pricing.version}`,
        "",
        rowsText,
        "",
        `Total estimado: ${brl(e.total)} (${e.hours}h em ${e.days} dias úteis)`,
        `Início desejado: ${e.start} · entrega estimada: ${e.finish}`,
        "",
        "Ideia do cliente:",
        outcome.brief || "(sem observações)",
      ].join("\n"),
    });
    await this.recordMail(resolved.id, "submissionAdmin", adminMail, Date.now());
    const clientMail = await sendRelayMail(this.env, {
      audience: "client", kind: "submission-confirmation", to: outcome.email,
      name: outcome.name, company: outcome.company,
      subject: "Recebemos sua solicitação de orçamento — JR",
      body: [
        `Olá, ${outcome.name}.`,
        "",
        "Recebemos sua simulação de orçamento. Resumo do escopo selecionado:",
        "",
        rowsText,
        "",
        `Investimento estimado: ${brl(e.total)} (${e.hours}h, início desejado em ${e.start}, entrega estimada em ${e.finish}).`,
        "",
        "O próximo passo é um alinhamento gratuito de 30 minutos para refinar a ideia e definir preço e prazo finais, sem compromisso. Entrarei em contato por este e-mail.",
        "",
        "Jhonathan Ribeiro — Software & AI Architect",
      ].join("\n"),
    });
    await this.recordMail(resolved.id, "submissionClient", clientMail, Date.now());
    return json({ ok: true, reference: outcome.reference, estimate: e,
      mailStatus: { admin: adminMail, client: clientMail } });
  }
}
