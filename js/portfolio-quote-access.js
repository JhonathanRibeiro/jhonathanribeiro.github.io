/* Gestão comercial privada: solicitações, convites, orçamentos e precificação.
   Usa a sessão admin existente (Google + TOTP) e o Worker editorial.
   Contrato do backend (quote-private):
     list        -> { invites:[{id,name,company,email,status,notes,accesses,
                      lastAccess,expires,created,revoked,events,submission}],
                      indicators:{...}, configured, pricingVersion }
                    (compatível com o formato antigo { items:[...] })
     issue       -> { name, company, email, sendEmail }  (revoga anteriores
                      do mesmo e-mail) -> { id, expires, link, emailSent? }
     revoke      -> { id }
     status      -> { id, status, notes }
     pricing-get -> { pricing, version, history }
     pricing     -> { pricing }  (versionado no servidor)
     purge       -> {}           (limpa convites expirados/revogados)        */

/* Endpoint: reaproveita o mecanismo do editorial (settings.editorial_endpoint,
   validado por editorialEndpoint/editorialApi) e só cai para esta constante
   única quando o editorial ainda não foi configurado. */
const QA_DEFAULT_ENDPOINT = "https://jr-editorial.rjhonathanribeiro.workers.dev";

const QA_STATUSES = {
  pendente: "Pendente",
  aprovado: "Aprovado",
  convite_enviado: "Convite enviado",
  simulacao_iniciada: "Simulação iniciada",
  orcamento_recebido: "Orçamento recebido",
  em_negociacao: "Em negociação",
  fechado: "Fechado",
  nao_fechado: "Não fechado",
  arquivado: "Arquivado"
};

function quoteAccessHtml() {
  return `
<style>
#qa-root .qa-tabs{display:flex;flex-wrap:wrap;gap:6px;margin:14px 0}
#qa-root .qa-tabs button{border:1px solid var(--line,#d0d7de);background:transparent;color:inherit;border-radius:999px;padding:8px 14px;font:inherit;font-weight:600;cursor:pointer}
#qa-root .qa-tabs button[aria-selected="true"]{background:#0969da;border-color:#0969da;color:#fff}
#qa-root .qa-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin:12px 0}
#qa-root .qa-kpi{border:1px solid var(--line,#d0d7de);border-radius:10px;padding:14px}
#qa-root .qa-kpi strong{display:block;font-size:28px;line-height:1.15}
#qa-root .qa-kpi span{font-size:12px;opacity:.75}
#qa-root .qa-card{border:1px solid var(--line,#d0d7de);border-radius:10px;padding:14px;margin:10px 0}
#qa-root .qa-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:10px}
#qa-root .qa-meta{font-size:13px;opacity:.85;margin:4px 0}
#qa-root .qa-badge{display:inline-block;border:1px solid var(--line,#d0d7de);border-radius:999px;padding:2px 9px;font-size:11px;font-weight:700}
#qa-root .qa-badge.ok{color:#18783a;border-color:#18783a}
#qa-root .qa-badge.warn{color:#9a6700;border-color:#9a6700}
#qa-root .qa-badge.bad{color:#b91c1c;border-color:#b91c1c}
#qa-root textarea.qa-json{width:100%;min-height:260px;font-family:ui-monospace,monospace;font-size:12px}
#qa-root .qa-linkbox{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}
#qa-root .qa-linkbox input{flex:1;min-width:240px}
#qa-root [hidden]{display:none!important}
</style>
<section class="card" id="qa-root">
  <h2>Convites de orçamento</h2>
  <p>Confira a solicitação, aprove o cliente e envie o convite individual. O link expira em 48 horas; gerar um novo convite para o mesmo e-mail revoga os anteriores.</p>
  <div id="qa-blocked" class="admin-msg err" role="alert" hidden></div>
  <p id="qa-status" role="status" aria-live="polite">Carregando…</p>
  <div class="qa-row">
    <button class="btn" type="button" id="qa-refresh">Atualizar tudo</button>
    <span class="qa-meta" id="qa-configured"></span>
  </div>
  <div class="qa-tabs" role="tablist" aria-label="Seções de convites de orçamento">
    <button type="button" role="tab" id="qa-tab-overview" aria-controls="qa-panel-overview" aria-selected="true" data-qa-tab="overview">Visão geral</button>
    <button type="button" role="tab" id="qa-tab-requests" aria-controls="qa-panel-requests" aria-selected="false" data-qa-tab="requests">Solicitações</button>
    <button type="button" role="tab" id="qa-tab-invites" aria-controls="qa-panel-invites" aria-selected="false" data-qa-tab="invites">Convites</button>
    <button type="button" role="tab" id="qa-tab-submissions" aria-controls="qa-panel-submissions" aria-selected="false" data-qa-tab="submissions">Orçamentos recebidos</button>
    <button type="button" role="tab" id="qa-tab-pricing" aria-controls="qa-panel-pricing" aria-selected="false" data-qa-tab="pricing">Precificação</button>
  </div>

  <section id="qa-panel-overview" role="tabpanel" aria-labelledby="qa-tab-overview">
    <div class="qa-grid" id="qa-indicators"></div>
    <p class="qa-meta" id="qa-indicators-note"></p>
    <div id="qa-overview-recent"></div>
  </section>

  <section id="qa-panel-requests" role="tabpanel" aria-labelledby="qa-tab-requests" hidden>
    <p class="qa-meta">Solicitações registradas no formulário do site (Firestore, somente leitura). Use “Gerar convite” para pré-preencher nome, empresa e e-mail.</p>
    <div id="qa-requests"></div>
  </section>

  <section id="qa-panel-invites" role="tabpanel" aria-labelledby="qa-tab-invites" hidden>
    <form id="qa-form" class="admin-form">
      <div class="fld"><label>Nome do cliente<input name="name" required maxlength="120" autocomplete="off"></label></div>
      <div class="fld"><label>Empresa<input name="company" maxlength="120" autocomplete="off"></label></div>
      <div class="fld"><label>E-mail<input name="email" type="email" required maxlength="180" autocomplete="off"></label></div>
      <label><input type="checkbox" name="sendEmail" checked> Enviar o convite por e-mail ao cliente</label>
      <button class="btn primary" type="submit" id="qa-issue-btn">Aprovar e gerar convite</button>
    </form>
    <div id="qa-link"></div>
    <div id="qa-list"></div>
    <div class="qa-row">
      <button class="btn sm danger" type="button" id="qa-purge">Limpar convites expirados/revogados</button>
      <span class="qa-meta">Remove registros antigos do servidor; orçamentos recebidos podem ser apagados junto — use com cuidado.</span>
    </div>
  </section>

  <section id="qa-panel-submissions" role="tabpanel" aria-labelledby="qa-tab-submissions" hidden>
    <div id="qa-submissions"></div>
  </section>

  <section id="qa-panel-pricing" role="tabpanel" aria-labelledby="qa-tab-pricing" hidden>
    <p>As regras ficam no armazenamento privado do Worker, nunca no catálogo público. <span id="qa-pricing-version"></span></p>
    <div id="qa-pricing-error" class="admin-msg err" role="alert" hidden></div>
    <form id="qa-pricing-form" class="admin-form">
      <div class="fld"><label>Valor/hora — desenvolvimento (R$)<input id="qa-rate-dev" type="number" min="1" max="100000" step="1" inputmode="numeric"></label></div>
      <div class="fld"><label>Valor/hora — consultoria (R$)<input id="qa-rate-consulting" type="number" min="1" max="100000" step="1" inputmode="numeric"></label></div>
      <div class="fld"><label>Horas mínimas — desenvolvimento<input id="qa-min-dev" type="number" min="1" max="1000" step="1" inputmode="numeric"></label></div>
      <div class="fld"><label>Horas mínimas — consultoria<input id="qa-min-consulting" type="number" min="1" max="100" step="1" inputmode="numeric"></label></div>
    </form>
    <h3>Serviços e pacotes</h3>
    <p class="qa-meta">Ajuste as horas base de cada serviço e o preço de cada pacote. Extras/opções continuam editáveis no JSON avançado abaixo.</p>
    <div id="qa-pricing-products"></div>
    <h3>JSON avançado</h3>
    <p class="qa-meta">Estrutura completa das regras. Editar aqui substitui os campos acima ao salvar; o JSON é validado antes do envio.</p>
    <textarea id="qa-pricing-json" class="qa-json" spellcheck="false" aria-label="Regras de precificação em JSON"></textarea>
    <p id="qa-pricing-json-status" role="status" aria-live="polite"></p>
    <div class="qa-row">
      <button class="btn" type="button" id="qa-pricing-validate">Validar JSON</button>
      <button class="btn primary" type="button" id="qa-pricing-save">Salvar precificação</button>
    </div>
    <h3>Histórico de versões</h3>
    <div id="qa-pricing-history"><p class="qa-meta">Sem histórico carregado.</p></div>
    <h3>Importar arquivo JSON</h3>
    <p class="qa-meta">Alternativa ao editor: importa o arquivo de regras e salva como nova versão.</p>
    <div class="qa-row">
      <input type="file" id="qa-pricing-file" accept=".json,application/json">
      <button class="btn" type="button" id="qa-import">Salvar regras do arquivo</button>
    </div>
  </section>
</section>`;
}

function bindQuoteAccess() {
  const root = document.getElementById("qa-root");
  if (!root) return;
  const $ = id => document.getElementById(id);
  const statusEl = $("qa-status"), blockedEl = $("qa-blocked");
  const money = n => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(Number(n) || 0);
  const el = (tag, text, cls) => { const e = document.createElement(tag); if (text !== undefined) e.textContent = text; if (cls) e.className = cls; return e; };
  const btn = (label, cls, fn) => { const b = el("button", label, cls || "btn sm"); b.type = "button"; b.onclick = () => run(b, fn); return b; };

  /* Datas podem vir como ms, ISO ou Timestamp do Firestore. */
  const toMs = v => {
    if (v == null || v === "") return null;
    if (typeof v === "number") return v;
    if (typeof v === "string") { const t = Date.parse(v); return Number.isFinite(t) ? t : null; }
    if (typeof v.toDate === "function") return v.toDate().getTime();
    if (typeof v.seconds === "number") return v.seconds * 1000;
    return null;
  };
  const fmtDateTime = v => { const t = toMs(v); return t ? new Date(t).toLocaleString("pt-BR") : "—"; };
  const fmtDate = v => {
    if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v)) return v.split("-").reverse().join("/");
    const t = toMs(v); return t ? new Date(t).toLocaleDateString("pt-BR") : "—";
  };

  const writable = () => typeof canWrite === "function" && canWrite();
  const endpoint = () => {
    const configured = (typeof editorialEndpoint === "function" && typeof ADMIN !== "undefined")
      ? editorialEndpoint(ADMIN.store?.settings?.editorial_endpoint) : "";
    return configured || QA_DEFAULT_ENDPOINT;
  };
  async function api(action, data = {}) {
    if (!writable()) throw Error(blockedReason());
    if (typeof editorialApi !== "function") throw Error("Módulo editorial não carregado. Recarregue o painel.");
    return editorialApi("/quote-private/" + action, data, endpoint());
  }
  function blockedReason() {
    if (typeof writeBlockedReason === "function") { const r = writeBlockedReason(); if (r) return r; }
    return "Sessão administrativa sem permissão de escrita. Entre com Google + TOTP para gerenciar convites.";
  }
  function setStatus(msg, isError) {
    statusEl.textContent = msg;
    statusEl.style.color = isError ? "#b91c1c" : "";
    statusEl.setAttribute("role", isError ? "alert" : "status");
  }
  let busy = false;
  async function run(button, fn) {
    if (busy) return;
    if (!writable()) { showBlocked(); setStatus(blockedReason(), true); return; }
    busy = true;
    const prev = button ? button.disabled : false;
    if (button) button.disabled = true;
    try { await fn(); }
    catch (e) { setStatus((e && e.message) || "Serviço indisponível. Tente novamente.", true); }
    finally { busy = false; if (button && button.isConnected) button.disabled = prev; refreshWriteState(); }
  }
  function showBlocked() {
    blockedEl.hidden = false;
    blockedEl.textContent = "⚠ " + blockedReason() + " Os formulários abaixo estão desativados até a sessão ser restabelecida.";
  }
  function refreshWriteState() {
    const ok = writable();
    blockedEl.hidden = ok;
    if (!ok) showBlocked();
    root.querySelectorAll("#qa-form input, #qa-form button, #qa-pricing-form input, #qa-pricing-products input, #qa-pricing-json, #qa-pricing-file, #qa-import, #qa-pricing-save, #qa-pricing-validate, #qa-purge, #qa-refresh")
      .forEach(n => { n.disabled = !ok || n.dataset.qaUnavailable === "true"; });
    root.querySelectorAll("#qa-list button, #qa-list select, #qa-list textarea, #qa-requests button, #qa-submissions button, #qa-submissions select")
      .forEach(n => { n.disabled = !ok; });
  }

  /* ---------- Abas ---------- */
  const tabs = [...root.querySelectorAll("[data-qa-tab]")];
  function showTab(name) {
    tabs.forEach(t => t.setAttribute("aria-selected", String(t.dataset.qaTab === name)));
    ["overview", "requests", "invites", "submissions", "pricing"].forEach(n => {
      $("qa-panel-" + n).hidden = n !== name;
    });
  }
  tabs.forEach(t => t.addEventListener("click", () => showTab(t.dataset.qaTab)));

  /* ---------- Estado ---------- */
  let invites = [], indicators = null, configured = false, pricingVersion = null;
  let requests = [], requestsLoaded = false, requestsError = "";
  let pricing = null, pricingHistory = [];
  const sessionLinks = new Map(); /* id -> link gerado nesta sessão (link não fica no servidor) */

  const inviteState = x => x.revoked ? ["Revogado", "bad"]
    : (toMs(x.expires) && toMs(x.expires) <= Date.now()) ? ["Expirado", "warn"] : ["Ativo", "ok"];
  const commercialStatus = x => QA_STATUSES[x.status] ? x.status
    : x.submission ? "orcamento_recebido"
    : (x.accesses > 0 ? "simulacao_iniciada" : "convite_enviado");

  /* ---------- Visão geral ---------- */
  function renderOverview() {
    const now = Date.now();
    const computed = {
      requests: requestsLoaded ? requests.length : null,
      active: invites.filter(x => !x.revoked && toMs(x.expires) > now).length,
      expired: invites.filter(x => !x.revoked && toMs(x.expires) && toMs(x.expires) <= now).length,
      revoked: invites.filter(x => x.revoked).length,
      submissions: invites.filter(x => x.submission).length,
      total: invites.length
    };
    const ind = indicators || {};
    const pick = (keys, fallback) => {
      for (const k of keys) if (typeof ind[k] === "number") return ind[k];
      return fallback;
    };
    const cards = [
      ["Solicitações", computed.requests],
      ["Convites ativos", pick(["active", "ativos", "activeInvites"], computed.active)],
      ["Convites expirados", pick(["expired", "expirados", "expiredInvites"], computed.expired)],
      ["Convites revogados", pick(["revoked", "revogados", "revokedInvites"], computed.revoked)],
      ["Orçamentos recebidos", pick(["submissions", "orcamentos", "quotes", "totalSubmissions"], computed.submissions)],
      ["Convites no total", pick(["total", "totalInvites", "invites"], computed.total)]
    ];
    const host = $("qa-indicators"); host.replaceChildren();
    for (const [label, value] of cards) {
      const card = el("div", undefined, "qa-kpi");
      card.append(el("strong", value == null ? "—" : String(value)), el("span", label));
      host.append(card);
    }
    $("qa-indicators-note").textContent = (requestsError ? requestsError + " " : "") + (requestsLoaded ? "Solicitações: últimos " + requests.length + " registros do Firestore. " : "Solicitações: consulta ainda não concluída. ") + (indicators ? "Convites e orçamentos: indicadores da API do Worker." : "Convites e orçamentos: valores das listas carregadas.");
    $("qa-configured").textContent = (configured ? "Precificação privada configurada" : "⚠ Precificação ainda não configurada")
      + (pricingVersion != null ? " · versão " + pricingVersion : "");
    const recent = $("qa-overview-recent"); recent.replaceChildren();
    const last = invites.filter(x => x.submission)
      .sort((a, b) => (toMs(b.submission.at || b.submission.createdAt) || 0) - (toMs(a.submission.at || a.submission.createdAt) || 0))
      .slice(0, 5);
    if (last.length) {
      recent.append(el("h3", "Orçamentos mais recentes"));
      for (const x of last) {
        const est = x.submission.estimate || {};
        recent.append(el("p", `${x.name || "Cliente"}${x.company ? " · " + x.company : ""} — ${money(est.total)} · ${est.hours ?? "—"}h · ${fmtDateTime(x.submission.at || x.submission.createdAt)}`, "qa-meta"));
      }
    }
  }

  /* ---------- Solicitações (Firestore) ---------- */
  async function loadRequests() {
    const host = $("qa-requests");
    if (typeof ADMIN === "undefined" || !ADMIN.fb || !ADMIN.user || ADMIN.demo) {
      requestsLoaded = false; requestsError = "Solicitações indisponíveis sem sessão Firebase ativa.";
      renderRequests(); return;
    }
    try {
      const rows = await fetchAdminContactRequests();
      if (!root.isConnected) return;
      requests = rows;
      requestsLoaded = true; requestsError = "";
    } catch (e) {
      if (!root.isConnected) return;
      requestsLoaded = false; requestsError = "Não foi possível consultar as solicitações: " + ((e && e.message) || e);
      renderRequests(); return;
    }
    renderRequests();
  }
  function renderRequests() {
    const host = $("qa-requests"); host.replaceChildren();
    if (requestsError) { host.append(el("p", requestsError, "qa-meta")); return; }
    if (!requestsLoaded) { host.append(el("p", "Consultando solicitações…", "qa-meta")); return; }
    if (!requests.length) { host.append(el("p", "Nenhuma solicitação registrada.", "qa-meta")); return; }
    for (const d of requests) {
      const name = d.name || d.nome || "", email = d.email || d.mail || d.replyTo || "",
        company = d.company || d.empresa || "", message = d.message || d.mensagem || "";
      const card = el("div", undefined, "qa-card");
      card.append(el("h3", (name || "Sem nome") + (company ? " · " + company : "")));
      card.append(el("p", [(d.kind === "quote" || d.requestType === "quote-request" || /^SOLICITAÇÃO DE ORÇAMENTO\b/i.test(message)) ? "Solicitação de orçamento" : "Contato", email, fmtDateTime(d.createdAt),
        d.reference ? "Ref. " + d.reference : "", d.mailStatus ? "E-mail: " + d.mailStatus : ""]
        .filter(Boolean).join(" · "), "qa-meta"));
      if (message) card.append(el("p", message, "qa-meta"));
      const row = el("div", undefined, "qa-row");
      const gen = btn("Gerar convite", "btn sm primary", async () => { prefillInvite({ name, company, email }); });
      gen.disabled = !email;
      if (!email) gen.title = "Solicitação sem e-mail";
      row.append(gen);
      const already = invites.some(x => (x.email || "").toLowerCase() === String(email).toLowerCase());
      if (already) row.append(el("span", "Já existe convite para este e-mail", "qa-badge warn"));
      card.append(row);
      host.append(card);
    }
    refreshWriteState();
  }
  function prefillInvite({ name, company, email }) {
    const form = $("qa-form");
    form.elements.name.value = name || "";
    form.elements.company.value = company || "";
    form.elements.email.value = email || "";
    form.elements.sendEmail.checked = true;
    showTab("invites");
    setStatus("Dados da solicitação preenchidos. Confira e clique em “Aprovar e gerar convite”.");
    form.elements.name.focus();
    form.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  /* ---------- Convites ---------- */
  function validInviteLink(value) {
    return typeof value === "string" && /^https:\/\/jhonathanribeiro\.github\.io\/simulador\/privado\.html#[a-f0-9]{64}$/.test(value);
  }
  async function copyInviteLink(value, input) {
    if (!validInviteLink(value)) { setStatus("Link indisponível. Reemita o convite para gerar um novo.", true); return; }
    try { await navigator.clipboard.writeText(value); setStatus("Link copiado."); }
    catch { if (input) { input.focus(); input.select(); } setStatus("Não foi possível copiar automaticamente. Copie o link exibido manualmente.", true); }
  }
  function showIssuedLink(data, email, requestedMail) {
    const host = $("qa-link"); host.replaceChildren();
    const link = data.link;
    const sent = data.emailSent === true || data.mailStatus === "sent";
    host.append(el("p", "Convite criado para " + email + ". "
      + (sent ? "Envio de e-mail confirmado pelo serviço. " : requestedMail ? "⚠ O e-mail não foi enviado — copie e envie manualmente. A verificação por código também depende do serviço de e-mail. " : "Envio manual selecionado. ")
      + "O link só é exibido nesta sessão."));
    if (!validInviteLink(link)) { host.append(el("p", "O servidor não retornou um link válido. Reemita o convite.", "qa-meta")); return; }
    const box = el("div", undefined, "qa-linkbox");
    const input = el("input"); input.readOnly = true; input.value = link;
    input.setAttribute("aria-label", "Link do convite");
    const copy = btn("Copiar link", "btn sm", async () => copyInviteLink(link, input));
    box.append(input, copy); host.append(box);
    if (data.id) sessionLinks.set(data.id, link);
  }
  async function issueInvite(payload) {
    const data = await api("issue", payload);
    for (const x of invites) if (String(x.email||"").toLowerCase() === payload.email.toLowerCase()) sessionLinks.delete(x.id);
    showIssuedLink(data, payload.email, payload.sendEmail);
    await loadInvites(true);
    const failed = payload.sendEmail && data.emailSent !== true && data.mailStatus !== "sent";
    setStatus(failed ? "Convite gerado, mas o envio do e-mail falhou. Copie o link; o serviço de e-mail precisa ser corrigido." : "Convite gerado para " + payload.email + ".", failed);
    return data;
  }
  function statusEditor(x) {
    const wrap = el("div", undefined, "qa-row");
    const select = el("select");
    select.setAttribute("aria-label", "Status comercial de " + (x.name || x.email || ""));
    for (const [value, label] of Object.entries(QA_STATUSES)) {
      const o = el("option", label); o.value = value; select.append(o);
    }
    select.value = commercialStatus(x);
    const notes = el("textarea");
    notes.rows = 2; notes.maxLength = 2000; notes.value = x.notes || "";
    notes.placeholder = "Notas internas (só você vê)";
    notes.setAttribute("aria-label", "Notas internas");
    notes.style.flex = "1"; notes.style.minWidth = "220px";
    const save = btn("Salvar status/notas", "btn sm", async () => {
      await api("status", { id: x.id, status: select.value, notes: notes.value.trim() });
      x.status = select.value; x.notes = notes.value.trim();
      setStatus("Status atualizado: " + QA_STATUSES[select.value] + ".");
      renderOverview(); renderSubmissions();
    });
    wrap.append(select, notes, save);
    return wrap;
  }
  function renderInvites() {
    const host = $("qa-list"); host.replaceChildren();
    if (!invites.length) { host.append(el("p", "Nenhum convite cadastrado.", "qa-meta")); return; }
    for (const x of invites) {
      const [stateLabel, stateCls] = inviteState(x);
      const card = el("div", undefined, "qa-card");
      const title = el("h3", (x.name || "Cliente") + (x.company ? " · " + x.company : "") + "  ");
      title.append(el("span", stateLabel, "qa-badge " + stateCls), document.createTextNode(" "),
        el("span", QA_STATUSES[commercialStatus(x)], "qa-badge"));
      card.append(title);
      card.append(el("p", x.email || "—", "qa-meta"));
      for (const [kind,label] of [["invite","E-mail do convite"],["code","Código de acesso"]]) { const state=x.mailStatus?.[kind]?.status; if(state)card.append(el("p",label+": "+(state==="sent"?"Envio confirmado":state==="failed"?"Falha no envio":state==="skipped"?"Não enviado":state), "qa-meta")); }
      card.append(el("p",
        "Criado em " + fmtDateTime(x.created) + " · Expira em " + fmtDateTime(x.expires)
        + " · Acessos: " + (x.accesses || 0)
        + " · Último acesso: " + fmtDateTime(x.lastAccess), "qa-meta"));
      if (Array.isArray(x.events) && x.events.length) {
        const details = el("details");
        details.append(el("summary", "Histórico de acessos e simulações (" + x.events.length + ")"));
        for (const e of x.events) details.append(el("p", (e.action || "evento") + " · " + fmtDateTime(e.at), "qa-meta"));
        card.append(details);
      }
      if (x.submission) {
        const est = x.submission.estimate || {};
        card.append(el("p", "Orçamento recebido em " + fmtDateTime(x.submission.at || x.submission.createdAt)
          + ": " + money(est.total) + " · " + (est.hours ?? "—") + "h (detalhes na aba Orçamentos recebidos).", "qa-meta"));
      }
      card.append(statusEditor(x));
      const row = el("div", undefined, "qa-row");
      const knownLink = sessionLinks.get(x.id);
      const canCopy = !x.revoked && toMs(x.expires) > Date.now() && validInviteLink(knownLink);
      const copy = btn("Copiar link", "btn sm", async () => {
        if (!canCopy) { setStatus("Link indisponível. Reemita o convite.", true); return; }
        const input = $("qa-link").querySelector("input");
        await copyInviteLink(knownLink, input?.value === knownLink ? input : null);
      });
      copy.dataset.qaUnavailable = String(!canCopy);
      copy.disabled = !canCopy;
      copy.title = canCopy ? "" : "Link indisponível nesta sessão, expirado ou revogado. Reemita para gerar um novo.";
      row.append(copy);
      row.append(btn("Reemitir (novo link)", "btn sm", async () => {
        if (!confirm("Reemitir convite para " + x.email + "? O link atual deixa de funcionar.")) return;
        await issueInvite({ name: x.name || "", company: x.company || "", email: x.email, sendEmail: false });
      }));
      row.append(btn("Reemitir e enviar e-mail", "btn sm", async () => {
        if (!confirm("Reemitir e enviar novo convite para " + x.email + "? O link atual deixa de funcionar.")) return;
        await issueInvite({ name: x.name || "", company: x.company || "", email: x.email, sendEmail: true });
      }));
      if (!x.revoked && toMs(x.expires) > Date.now()) {
        row.append(btn("Revogar", "btn sm danger", async () => {
          if (!confirm("Revogar o convite de " + x.email + "? O cliente perde o acesso imediatamente.")) return;
          await api("revoke", { id: x.id });
          sessionLinks.delete(x.id); $("qa-link").replaceChildren();
          setStatus("Convite revogado.");
          await loadInvites();
        }));
      }
      card.append(row);
      host.append(card);
    }
    refreshWriteState();
  }

  /* ---------- Orçamentos recebidos ---------- */
  function renderSubmissions() {
    const host = $("qa-submissions"); host.replaceChildren();
    const list = invites.filter(x => x.submission)
      .sort((a, b) => (toMs(b.submission.at || b.submission.createdAt) || 0) - (toMs(a.submission.at || a.submission.createdAt) || 0));
    if (!list.length) { host.append(el("p", "Nenhum orçamento recebido ainda.", "qa-meta")); return; }
    for (const x of list) {
      const s = x.submission, est = s.estimate || {};
      const card = el("div", undefined, "qa-card");
      const title = el("h3", (x.name || "Cliente") + (x.company ? " · " + x.company : "") + "  ");
      title.append(el("span", QA_STATUSES[commercialStatus(x)], "qa-badge"));
      card.append(title);
      card.append(el("p", [x.email, "Recebido em " + fmtDateTime(s.at || s.createdAt),
        s.reference || x.id ? "Ref. " + (s.reference || x.id) : ""].filter(Boolean).join(" · "), "qa-meta"));
      if (Array.isArray(est.rows)) {
        for (const r of est.rows) {
          card.append(el("p", "• " + r.label + " — " + (r.hours ?? "—") + "h — " + money(r.total), "qa-meta"));
        }
      }
      card.append(el("p", "Investimento estimado: " + money(est.total)
        + " · Horas: " + (est.hours ?? "—")
        + " · Prazo: " + (est.days ?? "—") + " dias úteis"
        + (est.start ? " · Início desejado: " + fmtDate(est.start) : "")
        + (est.finish ? " · Entrega estimada: " + fmtDate(est.finish) : "")));
      if (s.brief) card.append(el("p", "Ideia do cliente: " + s.brief, "qa-meta"));
      card.append(statusEditor(x));
      host.append(card);
    }
    refreshWriteState();
  }

  /* ---------- Precificação ---------- */
  function validatePricingShape(c) {
    const int = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
    if (!c || typeof c !== "object") return "JSON precisa ser um objeto de regras.";
    if (!int(c.rates?.development, 1, 100000)) return "rates.development inválido (inteiro de 1 a 100000).";
    if (!int(c.rates?.consulting, 1, 100000)) return "rates.consulting inválido (inteiro de 1 a 100000).";
    if (!int(c.minimums?.development, 1, 1000)) return "minimums.development inválido (inteiro de 1 a 1000).";
    if (!int(c.minimums?.consulting, 1, 100)) return "minimums.consulting inválido (inteiro de 1 a 100).";
    if (!c.products || typeof c.products !== "object" || !Object.keys(c.products).length
      || Object.keys(c.products).length > 30) return "products precisa ter de 1 a 30 serviços.";
    for (const [id, p] of Object.entries(c.products)) {
      if (!/^[a-z][a-z0-9_-]{0,39}$/.test(id)) return "ID de serviço inválido: " + id;
      if (!p || !String(p.label || "").trim() || !int(p.base, 1, 20000)) return "Serviço inválido: " + id + " (label e base).";
      if (!p.options || typeof p.options !== "object" || Object.keys(p.options).length > 40) return "Extras inválidos em: " + id;
      for (const [k, v] of Object.entries(p.options)) {
        if (!/^[a-z][a-z0-9_-]{0,39}$/.test(k) || !Array.isArray(v) || !String(v[0] || "").trim()
          || !int(v[1], 1, 20000) || !int(v[2], 1, 100)) return "Extra inválido: " + id + "." + k + " (esperado [rótulo, horas, máx]).";
      }
      if (p.packages && (!Array.isArray(p.packages) || !p.packages.length || p.packages.length > 10
        || p.packages.some(pk => !String(pk.label || "").trim() || !int(pk.price, 1, 10000000))))
        return "Pacotes inválidos em: " + id + " (label e price inteiro).";
    }
    return "";
  }
  function syncPricingJson() {
    if (!pricing) return;
    $("qa-pricing-json").value = JSON.stringify(pricing, null, 2);
  }
  function renderPricing() {
    $("qa-pricing-version").textContent = pricingVersion != null
      ? "Versão atual: " + pricingVersion + "." : "";
    const host = $("qa-pricing-products"); host.replaceChildren();
    if (!pricing) {
      host.append(el("p", "Nenhuma precificação carregada. Importe o JSON ou recarregue.", "qa-meta"));
      return;
    }
    $("qa-rate-dev").value = pricing.rates?.development ?? "";
    $("qa-rate-consulting").value = pricing.rates?.consulting ?? "";
    $("qa-min-dev").value = pricing.minimums?.development ?? "";
    $("qa-min-consulting").value = pricing.minimums?.consulting ?? "";
    for (const [id, p] of Object.entries(pricing.products || {})) {
      const card = el("div", undefined, "qa-card");
      card.append(el("h3", (p.label || id) + " (" + id + ")"));
      if (p.description) card.append(el("p", p.description, "qa-meta"));
      const row = el("div", undefined, "qa-row");
      const baseLabel = el("label", "Horas base ");
      const base = el("input"); base.type = "number"; base.min = 1; base.max = 20000; base.step = 1;
      base.value = p.base ?? ""; base.style.width = "110px";
      base.oninput = () => { p.base = Math.round(Number(base.value)) || p.base; syncPricingJson(); };
      baseLabel.append(base); row.append(baseLabel);
      card.append(row);
      if (Array.isArray(p.packages)) {
        p.packages.forEach((pk, i) => {
          const prow = el("div", undefined, "qa-row");
          const nameLabel = el("label", "Pacote " + (i + 1) + " ");
          const name = el("input"); name.value = pk.label || ""; name.maxLength = 120;
          name.oninput = () => { pk.label = name.value; syncPricingJson(); };
          nameLabel.append(name);
          const priceLabel = el("label", " Preço (R$) ");
          const price = el("input"); price.type = "number"; price.min = 1; price.max = 10000000; price.step = 1;
          price.value = pk.price ?? ""; price.style.width = "140px";
          price.oninput = () => { pk.price = Math.round(Number(price.value)) || pk.price; syncPricingJson(); };
          priceLabel.append(price);
          prow.append(nameLabel, priceLabel);
          if (pk.description) prow.append(el("span", pk.description, "qa-meta"));
          card.append(prow);
        });
      }
      const extras = Object.keys(p.options || {}).length;
      if (extras) card.append(el("p", extras + " extra(s) — editáveis no JSON avançado.", "qa-meta"));
      host.append(card);
    }
    syncPricingJson();
    const hist = $("qa-pricing-history"); hist.replaceChildren();
    if (Array.isArray(pricingHistory) && pricingHistory.length) {
      for (const h of pricingHistory) {
        const when = h.at || h.createdAt || h.updatedAt || h.savedAt;
        hist.append(el("p", "Versão " + (h.version ?? "—")
          + (when ? " · " + fmtDateTime(when) : "")
          + (h.by ? " · " + h.by : "")
          + (h.note ? " · " + h.note : ""), "qa-meta"));
      }
    } else {
      hist.append(el("p", "Sem histórico retornado pela API.", "qa-meta"));
    }
    refreshWriteState();
  }
  function readPricingFromEditor() {
    let parsed;
    try { parsed = JSON.parse($("qa-pricing-json").value); }
    catch (e) { throw Error("JSON inválido: " + e.message); }
    const problem = validatePricingShape(parsed);
    if (problem) throw Error("Precificação inválida: " + problem);
    return parsed;
  }
  async function savePricing(next, originLabel) {
    const problem = validatePricingShape(next);
    if (problem) throw Error("Precificação inválida: " + problem);
    if (!confirm("Salvar " + originLabel + " como nova versão das regras privadas? Novos convites e simulações passam a usar estes valores.")) return false;
    const data = await api("pricing", { pricing: next });
    pricing = next;
    if (data && data.version != null) pricingVersion = data.version;
    setStatus("Precificação salva" + (pricingVersion != null ? " (versão " + pricingVersion + ")" : "") + ".");
    await loadPricing(true);
    await loadInvites(true);
    return true;
  }
  async function loadPricing(quiet) {
    const errEl = $("qa-pricing-error");
    try {
      const data = await api("pricing-get", {});
      pricing = data.pricing || (data.rates ? data : null);
      pricingVersion = data.version ?? pricingVersion;
      pricingHistory = data.history || [];
      errEl.hidden = true;
      renderPricing();
    } catch (e) {
      /* Rota nova pode não estar implantada ainda: mantém importação e avisa. */
      errEl.hidden = false;
      errEl.textContent = "Não foi possível ler a precificação atual (" + ((e && e.message) || e)
        + "). Você ainda pode importar o JSON abaixo; o editor amigável aparece quando a leitura funcionar.";
      if (!quiet) setStatus("Precificação: " + ((e && e.message) || e), true);
      renderPricing();
    }
  }

  /* ---------- Carregamento ---------- */
  async function loadInvites(quiet) {
    const data = await api("list", {});
    if (!root.isConnected) return;
    invites = Array.isArray(data.invites) ? data.invites
      : Array.isArray(data.items) ? data.items : [];
    indicators = (data.indicators && typeof data.indicators === "object") ? data.indicators : null;
    configured = !!data.configured;
    if (data.pricingVersion != null) pricingVersion = data.pricingVersion;
    renderOverview(); renderInvites(); renderSubmissions(); renderRequests();
    if (!quiet) setStatus(configured
      ? "Lista atualizada: " + invites.length + " convite(s)."
      : "⚠ Precificação ainda não configurada — configure na aba Precificação antes de gerar convites.", !configured);
  }
  async function loadAll() {
    await loadInvites();
    await Promise.allSettled([loadRequests(), loadPricing(true)]);
    renderOverview();
  }

  /* ---------- Eventos ---------- */
  $("qa-refresh").onclick = e => run(e.currentTarget, loadAll);
  $("qa-form").onsubmit = e => {
    e.preventDefault();
    const form = e.currentTarget;
    run($("qa-issue-btn"), async () => {
      const payload = {
        name: form.elements.name.value.trim(),
        company: form.elements.company.value.trim(),
        email: form.elements.email.value.trim(),
        sendEmail: !!form.elements.sendEmail.checked
      };
      if (!payload.name || !payload.email) throw Error("Informe nome e e-mail do cliente.");
      await issueInvite(payload);
      form.reset();
      form.elements.sendEmail.checked = true;
    });
  };
  $("qa-purge").onclick = e => run(e.currentTarget, async () => {
    if (!confirm("Limpar convites expirados/revogados do servidor? Orçamentos ligados a eles também podem ser removidos. Esta ação não tem desfazer.")) return;
    const data = await api("purge", {});
    const removed = data && (data.removed ?? data.purged ?? data.count);
    setStatus("Limpeza concluída" + (removed != null ? ": " + removed + " registro(s) removido(s)." : "."));
    await loadInvites(true);
  });
  for (const [id, apply] of [
    ["qa-rate-dev", v => { pricing.rates = pricing.rates || {}; pricing.rates.development = v; }],
    ["qa-rate-consulting", v => { pricing.rates = pricing.rates || {}; pricing.rates.consulting = v; }],
    ["qa-min-dev", v => { pricing.minimums = pricing.minimums || {}; pricing.minimums.development = v; }],
    ["qa-min-consulting", v => { pricing.minimums = pricing.minimums || {}; pricing.minimums.consulting = v; }]
  ]) {
    $(id).addEventListener("input", e => {
      if (!pricing) { setStatus("Carregue ou importe a precificação antes de editar os campos.", true); return; }
      const v = Math.round(Number(e.target.value));
      if (Number.isFinite(v) && v > 0) { apply(v); syncPricingJson(); }
    });
  }
  $("qa-pricing-validate").onclick = () => {
    const out = $("qa-pricing-json-status");
    try { readPricingFromEditor(); out.textContent = "✓ JSON válido e dentro dos limites aceitos pelo servidor."; out.style.color = "#18783a"; }
    catch (e) { out.textContent = "✗ " + e.message; out.style.color = "#b91c1c"; }
  };
  $("qa-pricing-save").onclick = e => run(e.currentTarget, async () => {
    const next = readPricingFromEditor();
    await savePricing(next, "a precificação editada");
  });
  $("qa-import").onclick = e => run(e.currentTarget, async () => {
    const file = $("qa-pricing-file").files[0];
    if (!file) throw Error("Selecione um arquivo JSON de regras.");
    if (file.size > 90000) throw Error("Arquivo maior que 90 KB.");
    let data;
    try { data = JSON.parse(await file.text()); }
    catch { throw Error("O arquivo não é um JSON válido."); }
    await savePricing(data.pricing || data, "as regras do arquivo " + file.name);
  });

  refreshWriteState();
  if (!writable()) {
    setStatus(blockedReason(), true);
    $("qa-indicators").replaceChildren(el("p", "Entre com Google + TOTP para ver os indicadores.", "qa-meta"));
    return;
  }
  run(null, loadAll);
}
