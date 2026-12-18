import { test } from "node:test";
import assert from "node:assert/strict";
import {
  QuoteVault, aggregateInvites, autoStatus, buildMailPayload, calculate,
  clampPagination, estimateWindowState, hashHex, isLocked, publicCatalog,
  purgeEligible, recordFailure, sendRelayMail, sessionExpiresAt,
  unwrapPricing, validatePricing,
  CODE_TTL_MS, INVITE_TTL_MS, SESSION_TTL_MS,
} from "./quote-vault.js";

const pricing = {
  rates: { development: 10, consulting: 20 },
  minimums: { development: 3, consulting: 2 },
  products: {
    site: { label: "Site", base: 1, options: {}, packages: [{ label: "Pacote", price: 25 }] },
    custom: { label: "Sistema", base: 2, options: { extra: ["Extra", 2, 3] } },
    consulting: { label: "Consulta", base: 2, options: {} },
  },
};
const selection = [
  { id: "site", quantity: 1, options: {} },
  { id: "custom", quantity: 1, options: { extra: 2 } },
  { id: "consulting", quantity: 2, options: {} },
];
const start = new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10);

// In-memory Durable Object storage with clone-on-read/write semantics.
class MockStorage {
  constructor() { this.map = new Map(); }
  async get(key) {
    const v = this.map.get(key);
    return v === undefined ? undefined : structuredClone(v);
  }
  async put(key, value) { this.map.set(key, structuredClone(value)); }
  async delete(key) { return this.map.delete(key); }
  async list({ prefix = "", limit, startAfter, reverse } = {}) {
    let keys = [...this.map.keys()].filter((k) => k.startsWith(prefix)).sort();
    if (reverse) keys.reverse();
    if (startAfter) keys = keys.filter((k) => k > startAfter);
    if (limit) keys = keys.slice(0, limit);
    return new Map(keys.map((k) => [k, structuredClone(this.map.get(k))]));
  }
  async transaction(fn) { return fn(this); }
}

let ipSeq = 0;
function makeVault() {
  const storage = new MockStorage();
  const mails = [];
  globalThis.fetch = async (url, opts) => {
    mails.push(JSON.parse(opts.body));
    return { ok: true, json: async () => ({ ok: true, mailSent: true }) };
  };
  const env = {
    CONTACT_SCRIPT_URL: "https://script.google.com/macros/s/test-deployment/exec",
    CONTACT_SCRIPT_SECRET: "test-relay-secret",
  };
  const vault = new QuoteVault({ storage }, env);
  const ip = "203.0.113." + (++ipSeq);
  const call = async (action, body = {}) => {
    const r = await vault.fetch(new Request("https://quote-vault.internal/" + action, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ _ip: ip, ...body }),
    }));
    return { status: r.status, body: await r.json() };
  };
  return { vault, storage, mails, call };
}

async function setupInvite(opts = {}) {
  const ctx = makeVault();
  const saved = await ctx.call("pricing", { ...structuredClone(pricing), _adminUid: "admin-1" });
  assert.equal(saved.status, 200);
  const issued = await ctx.call("issue", {
    name: "Cliente Teste", company: "ACME", email: "cliente@example.com",
    _adminUid: "admin-1", ...opts,
  });
  assert.equal(issued.status, 200);
  const secret = issued.body.link.split("#")[1];
  return { ...ctx, issued: issued.body, secret, email: "cliente@example.com" };
}

async function openAndVerify(ctx) {
  const opened = await ctx.call("open", { secret: ctx.secret, email: ctx.email });
  assert.equal(opened.status, 200);
  assert.equal(opened.body.codeSent, true);
  const codeMail = ctx.mails.filter((m) => m.mailKind === "code").pop();
  const code = codeMail.body.match(/é: (\d{6})/)[1];
  const verified = await ctx.call("verify", { secret: ctx.secret, email: ctx.email, code });
  assert.equal(verified.status, 200);
  return { opened: opened.body, code, session: verified.body.session, verified: verified.body };
}

// --- Pure pricing/calculation ------------------------------------------------

test("mixed pricing and redaction", () => {
  validatePricing(pricing);
  const fixed = calculate(pricing, selection, "2030-01-02", new Date("2030-01-01T12:00:00Z"));
  assert.equal(fixed.total, 135);
  assert.equal(fixed.hours, 12);
  assert.ok(!JSON.stringify(publicCatalog(pricing)).includes('"price"'));
  assert.ok(!JSON.stringify(publicCatalog(pricing)).includes('"base"'));
});

test("reject invalid scope", () => {
  const now = new Date("2030-01-01T12:00:00Z");
  assert.throws(() => calculate(pricing, [{ id: "custom", quantity: 1, options: { extra: 4 } }], "2030-01-02", now));
  assert.throws(() => calculate(pricing, [{ id: "consulting", quantity: 1 }], "2030-01-02", now));
});

test("validatePricing rejects malformed shapes and sanitizes", () => {
  const bad = (mutate) => {
    const c = structuredClone(pricing);
    mutate(c);
    assert.throws(() => validatePricing(c));
  };
  bad((c) => { c.products.site.options = { extra: ["Extra", 1, 1] }; }); // packages + options
  bad((c) => { c.products.consulting.options = { extra: ["Extra", 1, 1] }; });
  bad((c) => { c.products.custom.label = 42; });
  bad((c) => { c.products.custom.label = "x".repeat(121); });
  bad((c) => { c.products.custom.description = "x".repeat(501); });
  bad((c) => { c.products.custom.description = { text: "oi" }; });
  bad((c) => { c.products.custom.options.extra = ["Extra", 2]; });
  bad((c) => { c.products.site.packages[0].description = 7; });
  bad((c) => { delete c.rates.consulting; }); // consulting referenced by product
  const clean = validatePricing({ ...structuredClone(pricing), _adminUid: "x", junk: true });
  assert.equal(clean.junk, undefined);
  assert.equal(clean._adminUid, undefined);
  assert.equal(clean.products.custom.description, "");
});

test("hash, session expiry, rate-limit and listing helpers", async () => {
  assert.equal(await hashHex("abc"),
    "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  const now = 1_000_000;
  assert.equal(sessionExpiresAt(now, now + INVITE_TTL_MS), now + SESSION_TTL_MS);
  assert.equal(sessionExpiresAt(now, now + 60_000), now + 60_000);
  let bucket;
  for (let i = 0; i < 9; i++) bucket = recordFailure(bucket, now + i);
  assert.equal(isLocked(bucket, now), false);
  bucket = recordFailure(bucket, now + 9);
  assert.equal(isLocked(bucket, now + 10), true);
  assert.equal(isLocked(bucket, now + 16 * 60 * 1000), false);
  assert.deepEqual(estimateWindowState({ start: now, count: 5 }, now + 1000),
    { start: now, count: 5 });
  assert.deepEqual(estimateWindowState({ start: now, count: 5 }, now + 3600000),
    { start: now + 3600000, count: 0 });
  assert.deepEqual(clampPagination(9999, -3), { limit: 500, offset: 0 });
  assert.deepEqual(clampPagination(undefined, undefined), { limit: 100, offset: 0 });
  assert.equal(autoStatus("convite_enviado", "simulacao_iniciada"), "simulacao_iniciada");
  assert.equal(autoStatus("orcamento_recebido", "simulacao_iniciada"), "orcamento_recebido");
  assert.equal(autoStatus("fechado", "orcamento_recebido"), "fechado");
  const agg = aggregateInvites([
    { expires: now + 1, accesses: 2, status: "convite_enviado" },
    { expires: now - 1, accesses: 1, submission: {} },
    { expires: now + 1, revoked: true, accesses: 0 },
  ], now);
  assert.deepEqual(
    { total: agg.total, ativos: agg.ativos, expirados: agg.expirados,
      revogados: agg.revogados, submissoes: agg.submissoes, acessos: agg.acessos },
    { total: 3, ativos: 1, expirados: 1, revogados: 1, submissoes: 1, acessos: 3 });
  const old = now - 181 * 86400000;
  assert.equal(purgeEligible({ revoked: false, expires: old }, now), true);
  assert.equal(purgeEligible({ revoked: true, revokedAt: old, expires: now }, now), true);
  assert.equal(purgeEligible({ revoked: false, expires: now - 86400000 }, now), false);
  assert.equal(unwrapPricing(structuredClone(pricing)).version, 1);
  assert.equal(unwrapPricing(null), null);
});

test("mail payload shapes for admin and client", async () => {
  const admin = buildMailPayload(
    { audience: "admin", kind: "submission", replyTo: "c@example.com",
      name: "C", company: "ACME", subject: "S", body: "x".repeat(5000) }, "s3cret");
  assert.equal(admin.kind, "contact");
  assert.match(admin.reference, /^JR-[A-Z0-9-]{1,36}$/);
  assert.ok(admin.message.length <= 4000);
  const client = buildMailPayload(
    { audience: "client", kind: "code", to: "c@example.com",
      name: "C", subject: "Código", body: "123456" }, "s3cret");
  assert.equal(client.kind, "quote-mail");
  assert.equal(client.to, "c@example.com");
  assert.equal(client.subject, "Código");
  assert.equal(client.body, "123456");
  assert.equal(await sendRelayMail({}, { audience: "client" }), "skipped");
  const env = { CONTACT_SCRIPT_URL: "https://script.google.com/macros/s/x/exec",
    CONTACT_SCRIPT_SECRET: "s" };
  const rejecting = async () => ({ ok: true, json: async () => ({ ok: false }) });
  assert.equal(await sendRelayMail(env,
    { audience: "client", kind: "code", to: "c@example.com", body: "b" }, rejecting),
    "failed");
});

// --- Pricing versioning -------------------------------------------------------

test("pricing versions, history, author and legacy migration", async () => {
  const { call, storage } = makeVault();
  assert.equal((await call("pricing-get")).body.configured, false);
  const v1 = await call("pricing", { ...structuredClone(pricing), _adminUid: "admin-1" });
  assert.equal(v1.body.version, 1);
  const changed = structuredClone(pricing);
  changed.rates.development = 11;
  const v2 = await call("pricing", { ...changed, _adminUid: "admin-2" });
  assert.equal(v2.body.version, 2);
  const got = await call("pricing-get");
  assert.equal(got.body.version, 2);
  assert.equal(got.body.updatedBy, "admin-2");
  assert.equal(got.body.pricing.rates.development, 11);
  assert.equal(got.body.history.length, 1);
  assert.equal(got.body.history[0].version, 1);
  assert.equal(got.body.history[0].updatedBy, "admin-1");
  assert.equal(got.body.history[0].config, undefined); // summarized history
  const wrapped = await call("pricing",
    { pricing: structuredClone(pricing), _adminUid: "admin-1" });
  assert.equal(wrapped.body.version, 3); // { pricing: config } shape also accepted
  const listed = await call("list");
  assert.ok(listed.body.audit.some((a) => a.action === "pricing" && a.by === "admin-2"));

  // Legacy raw config stored before versioning counts as version 1.
  const legacy = makeVault();
  await legacy.storage.put("pricing", structuredClone(pricing));
  assert.equal((await legacy.call("pricing-get")).body.version, 1);
  const migrated = await legacy.call("pricing",
    { ...structuredClone(pricing), _adminUid: "admin-1" });
  assert.equal(migrated.body.version, 2);
  assert.equal((await legacy.call("pricing-get")).body.history[0].version, 1);
  assert.ok(storage);
});

// --- Invite lifecycle ---------------------------------------------------------

test("issue: 48h exact, only hash stored, invite e-mail on request", async () => {
  const ctx = await setupInvite({ sendEmail: true });
  const record = await ctx.storage.get("invite:" + ctx.issued.id);
  assert.equal(record.expires - record.created, INVITE_TTL_MS);
  assert.equal(record.tokenHash, await hashHex(ctx.secret));
  assert.ok(!JSON.stringify([...ctx.storage.map.values()]).includes(ctx.secret));
  assert.equal(record.status, "convite_enviado");
  assert.equal(ctx.issued.mailStatus, "sent");
  const mail = ctx.mails.find((m) => m.mailKind === "invite");
  assert.equal(mail.kind, "quote-mail");
  assert.equal(mail.to, "cliente@example.com");
  assert.ok(mail.body.includes(ctx.issued.link));
  assert.ok(mail.body.includes("48 horas"));
  assert.ok(mail.body.includes("alinhar escopo, investimento e prazo"));
  assert.ok(!mail.body.includes("30 minutos"));
});

test("open/verify proof of possession, session gate, submit + e-mails", async () => {
  const ctx = await setupInvite();
  const badSecret = await ctx.call("open", { secret: "0".repeat(64), email: ctx.email });
  const badEmail = await ctx.call("open", { secret: ctx.secret, email: "outro@example.com" });
  assert.equal(badSecret.status, 403);
  assert.equal(badEmail.status, 403);
  assert.equal(badSecret.body.error, badEmail.body.error); // no oracle

  const noSession = await ctx.call("estimate",
    { secret: ctx.secret, email: ctx.email, selection, start });
  assert.equal(noSession.status, 403);

  const { opened, session, verified } = await openAndVerify(ctx);
  assert.ok(opened.codeExpires - Date.now() <= CODE_TTL_MS);
  assert.ok(verified.sessionExpires <= Date.now() + SESSION_TTL_MS);
  assert.ok(verified.sessionExpires <= verified.expires);
  const record = await ctx.storage.get("invite:" + ctx.issued.id);
  assert.equal(record.status, "simulacao_iniciada");
  assert.ok(record.sessionHash && record.sessionHash !== session);
  assert.equal(record.codeHash, undefined);

  const est = await ctx.call("estimate",
    { secret: ctx.secret, email: ctx.email, session, selection, start });
  assert.equal(est.status, 200);
  assert.equal(est.body.estimate.total, 135);
  const afterEst = await ctx.storage.get("invite:" + ctx.issued.id);
  assert.equal(afterEst.estimateCount, 1);
  assert.ok(!afterEst.events.some((e) => e.action === "estimate"));

  const submitted = await ctx.call("submit", {
    secret: ctx.secret, email: ctx.email, session, selection, start,
    brief: "Preciso de um sistema", consent: true,
  });
  assert.equal(submitted.status, 200);
  assert.deepEqual(submitted.body.mailStatus, { admin: "sent", client: "sent" });
  const adminMail = ctx.mails.find((m) => m.mailKind === "submission");
  assert.equal(adminMail.kind, "contact"); // shape the deployed relay accepts
  assert.equal(adminMail.replyTo, ctx.email);
  assert.ok(adminMail.message.includes("Total estimado"));
  const clientMail = ctx.mails.find((m) => m.mailKind === "submission-confirmation");
  assert.equal(clientMail.kind, "quote-mail");
  assert.equal(clientMail.to, ctx.email);

  const again = await ctx.call("submit", {
    secret: ctx.secret, email: ctx.email, session, selection, start, consent: true,
  });
  assert.equal(again.body.alreadySubmitted, true);

  const listed = await ctx.call("list");
  const item = listed.body.items[0];
  assert.equal(item.status, "orcamento_recebido");
  assert.equal(item.submission.pricingVersion, 1);
  assert.equal(item.mailStatus.submissionAdmin.status, "sent");
  assert.equal(item.mailStatus.code.status, "sent");
  assert.equal(listed.body.aggregates.submissoes, 1);
});

test("code attempts, expiry and reissue of a fresh code", async () => {
  const ctx = await setupInvite();
  await ctx.call("open", { secret: ctx.secret, email: ctx.email });
  const code = ctx.mails.filter((m) => m.mailKind === "code").pop()
    .body.match(/é: (\d{6})/)[1];
  const wrong = code === "000000" ? "000001" : "000000";
  for (let i = 0; i < 5; i++) {
    const r = await ctx.call("verify", { secret: ctx.secret, email: ctx.email, code: wrong });
    assert.equal(r.status, 403);
  }
  // Code invalidated after 5 attempts: even the right code now fails.
  const sixth = await ctx.call("verify", { secret: ctx.secret, email: ctx.email, code });
  assert.equal(sixth.status, 403);

  // A fresh open issues a new code; expiring it makes verify fail generically.
  await ctx.call("open", { secret: ctx.secret, email: ctx.email });
  const record = await ctx.storage.get("invite:" + ctx.issued.id);
  record.codeExpires = Date.now() - 1;
  await ctx.storage.put("invite:" + ctx.issued.id, record);
  const code2 = ctx.mails.filter((m) => m.mailKind === "code").pop()
    .body.match(/é: (\d{6})/)[1];
  const expired = await ctx.call("verify",
    { secret: ctx.secret, email: ctx.email, code: code2 });
  assert.equal(expired.status, 403);
});

test("expired invite and expired session are refused generically", async () => {
  const ctx = await setupInvite();
  const { session } = await openAndVerify(ctx);
  const record = await ctx.storage.get("invite:" + ctx.issued.id);
  record.sessionExpires = Date.now() - 1;
  await ctx.storage.put("invite:" + ctx.issued.id, record);
  const est = await ctx.call("estimate",
    { secret: ctx.secret, email: ctx.email, session, selection, start });
  assert.equal(est.status, 403);

  const ctx2 = await setupInvite();
  const rec2 = await ctx2.storage.get("invite:" + ctx2.issued.id);
  rec2.expires = Date.now() - 1;
  await ctx2.storage.put("invite:" + ctx2.issued.id, rec2);
  const opened = await ctx2.call("open", { secret: ctx2.secret, email: ctx2.email });
  assert.equal(opened.status, 403);
  assert.equal(opened.body.error, est.body.error);
});

test("rate limit: 10 failures lock open/verify, history preserved", async () => {
  const ctx = await setupInvite();
  for (let i = 0; i < 10; i++) {
    const r = await ctx.call("open", { secret: ctx.secret, email: "errado@example.com" });
    assert.equal(r.status, 403);
  }
  const locked = await ctx.call("open", { secret: ctx.secret, email: ctx.email });
  assert.equal(locked.status, 429);
  const lockedBad = await ctx.call("open", { secret: "f".repeat(64), email: ctx.email });
  assert.equal(lockedBad.status, 429);
  const record = await ctx.storage.get("invite:" + ctx.issued.id);
  assert.ok(record.failureCount >= 10);
  assert.ok(record.events.some((e) => e.action === "issue"));
  assert.ok(record.events.some((e) => e.action === "lockout"));
});

test("estimate hourly limit", async () => {
  const ctx = await setupInvite();
  const { session } = await openAndVerify(ctx);
  const record = await ctx.storage.get("invite:" + ctx.issued.id);
  record.estimateWindow = { start: Date.now(), count: 120 };
  await ctx.storage.put("invite:" + ctx.issued.id, record);
  const est = await ctx.call("estimate",
    { secret: ctx.secret, email: ctx.email, session, selection, start });
  assert.equal(est.status, 429);
});

test("reissue revokes previous active invite for the same e-mail", async () => {
  const ctx = await setupInvite();
  const second = await ctx.call("reissue", {
    name: "Cliente Teste", email: ctx.email, _adminUid: "admin-1",
  });
  assert.equal(second.status, 200);
  assert.equal(second.body.revokedPrevious, 1);
  const old = await ctx.storage.get("invite:" + ctx.issued.id);
  assert.equal(old.revoked, true);
  assert.ok(old.events.some((e) => e.action === "revoke" && e.reason === "reissue"));
  const opened = await ctx.call("open", { secret: ctx.secret, email: ctx.email });
  assert.equal(opened.status, 403);
});

test("list pagination, ordering and aggregates", async () => {
  const ctx = makeVault();
  await ctx.call("pricing", { ...structuredClone(pricing), _adminUid: "admin-1" });
  const ids = [];
  for (const email of ["a@example.com", "b@example.com", "c@example.com"]) {
    const r = await ctx.call("issue", { name: "N", email, _adminUid: "admin-1" });
    ids.push(r.body.id);
    const rec = await ctx.storage.get("invite:" + r.body.id);
    rec.created = 1000 + ids.length; // deterministic order
    await ctx.storage.put("invite:" + r.body.id, rec);
  }
  const page1 = await ctx.call("list", { limit: 2, offset: 0 });
  assert.equal(page1.body.total, 3);
  assert.equal(page1.body.items.length, 2);
  assert.equal(page1.body.items[0].id, ids[2]); // created desc
  const page2 = await ctx.call("list", { limit: 2, offset: 2 });
  assert.equal(page2.body.items.length, 1);
  assert.equal(page2.body.aggregates.ativos, 3);
  assert.equal(page2.body.aggregates.porStatus.convite_enviado, 3);
  const clamped = await ctx.call("list", { limit: 9999 });
  assert.equal(clamped.body.limit, 500);
});

test("admin status route with notes and audit", async () => {
  const ctx = await setupInvite();
  const bad = await ctx.call("status",
    { id: ctx.issued.id, status: "inventado", _adminUid: "admin-9" });
  assert.equal(bad.status, 400);
  const ok = await ctx.call("status", {
    id: ctx.issued.id, status: "em_negociacao", notes: "Ligar sexta",
    _adminUid: "admin-9",
  });
  assert.equal(ok.status, 200);
  const listed = await ctx.call("list");
  assert.equal(listed.body.items[0].status, "em_negociacao");
  assert.equal(listed.body.items[0].notes, "Ligar sexta");
  assert.equal(listed.body.items[0].statusUpdatedBy, "admin-9");
  assert.ok(listed.body.audit.some(
    (a) => a.action === "status" && a.by === "admin-9" && a.to === "em_negociacao"));
});

test("purge removes only invites past the 180-day retention", async () => {
  const ctx = await setupInvite();
  const old = Date.now() - 181 * 86400000;
  const mk = async (id, fields) => {
    await ctx.storage.put("invite:" + id, {
      id, name: "Velho", email: id + "@example.com", company: "",
      created: old, expires: old + INVITE_TTL_MS, revoked: false,
      accesses: 0, events: [], ...fields,
    });
    await ctx.storage.put("token:" + id.padEnd(64, "0"), id);
  };
  await mk("expired-old", { expires: old });
  await mk("revoked-old", { revoked: true, revokedAt: old, expires: Date.now() });
  await mk("expired-recent", { expires: Date.now() - 86400000 });
  const purged = await ctx.call("purge", { _adminUid: "admin-1" });
  assert.equal(purged.body.purged, 2);
  assert.equal(await ctx.storage.get("invite:expired-old"), undefined);
  assert.equal(await ctx.storage.get("token:" + "expired-old".padEnd(64, "0")), undefined);
  assert.ok(await ctx.storage.get("invite:expired-recent"));
  assert.ok(await ctx.storage.get("invite:" + ctx.issued.id));
});
