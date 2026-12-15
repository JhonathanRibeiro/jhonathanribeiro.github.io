(() => {
  "use strict";

  /* Simulador privado: link com segredo no fragmento + código por e-mail.
     Fluxo: open {secret,email} -> código por e-mail
            verify {secret,email,code} -> {session, catalog, expires, ...}
            estimate/submit {secret,email,session,...}
     O segredo do link fica só em memória; a sessão fica em memória e, para
     sobreviver a um recarregamento na mesma aba, em sessionStorage SEM o
     segredo. Preferências (tema/som) vão para localStorage, sem dados do
     cliente. */
  const API = "https://jr-editorial.rjhonathanribeiro.workers.dev/quote-private/";
  const $ = id => document.getElementById(id);
  const el = (tag, text, cls) => {
    const e = document.createElement(tag);
    if (text !== undefined) e.textContent = text;
    if (cls) e.className = cls;
    return e;
  };
  const money = n => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(Number(n) || 0);
  const fmtDateTime = t => t ? new Date(t).toLocaleString("pt-BR") : "—";
  const fmtDateBR = iso => /^\d{4}-\d{2}-\d{2}$/.test(iso || "") ? iso.split("-").reverse().join("/") : "—";
  const todaySP = () => new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit"
  }).format(new Date());
  const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const BRIEF_MIN = 30;

  let secret = location.hash.slice(1);
  let email = "", session = "", catalog = [], clientName = "", clientCompany = "";
  let selected = new Map();           /* id -> {quantity, options:{}} */
  let step = 1, start = todaySP(), brief = "", consent = false;
  let seq = 0, expiry = 0, submitted = false, reference = "";
  let lastEstimate = null, estimateStale = false, audio = null, lastXp = 0;
  let resendTimer = null;

  if (secret) history.replaceState(null, "", location.pathname + location.search);
  const secretOk = /^[a-f0-9]{64}$/.test(secret);

  /* ---------- Tema e som (preferências sem dados sensíveis) ---------- */
  function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;
    document.querySelectorAll("[data-theme-toggle]").forEach(b => {
      b.textContent = theme === "dark" ? "☀ Tema claro" : "☾ Tema escuro";
      b.setAttribute("aria-pressed", String(theme === "light"));
    });
  }
  applyTheme(document.documentElement.dataset.theme === "light" ? "light" : "dark");
  document.querySelectorAll("[data-theme-toggle]").forEach(b => b.onclick = () => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    applyTheme(next);
    try { localStorage.setItem("jr-quote-theme", next); } catch { /* sem persistência */ }
    sound("step");
  });

  let muted = false;
  try { muted = localStorage.getItem("jr-quote-muted") === "1"; } catch { /* padrão: som ligado */ }
  function applyMute() {
    document.querySelectorAll("[data-mute-toggle]").forEach(b => {
      b.textContent = muted ? "🔇 Som desligado" : "🔊 Som ligado";
      b.setAttribute("aria-pressed", String(muted));
    });
  }
  applyMute();
  document.querySelectorAll("[data-mute-toggle]").forEach(b => b.onclick = () => {
    muted = !muted;
    try { localStorage.setItem("jr-quote-muted", muted ? "1" : "0"); } catch { /* ok */ }
    applyMute();
    if (!muted) sound("select");
  });

  const TONES = {
    select: [[660, .09], [880, .12, .07]],
    deselect: [[440, .1]],
    option: [[740, .08]],
    step: [[523, .09], [659, .12, .08]],
    back: [[659, .08], [523, .1, .07]],
    error: [[196, .18]],
    success: [[523, .14], [659, .14, .1], [784, .22, .2]],
    xp: [[990, .07]]
  };
  function sound(kind) {
    if (muted) return;
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === "suspended") audio.resume().catch(() => {});
      for (const [freq, dur, delay = 0] of TONES[kind] || TONES.select) {
        const o = audio.createOscillator(), g = audio.createGain();
        const t0 = audio.currentTime + delay;
        o.type = "sine"; o.frequency.value = freq;
        g.gain.setValueAtTime(.035, t0);
        g.gain.exponentialRampToValueAtTime(.001, t0 + dur);
        o.connect(g); g.connect(audio.destination);
        o.start(t0); o.stop(t0 + dur);
      }
    } catch { /* som é opcional */ }
  }

  /* ---------- Sessão (memória + sessionStorage sem o segredo) ---------- */
  function saveSession() {
    try {
      sessionStorage.setItem("jr-quote-session", JSON.stringify({
        session, email, catalog, expiry, clientName, clientCompany
      }));
    } catch { /* sessão só em memória */ }
  }
  function clearSession() {
    session = "";
    try { sessionStorage.removeItem("jr-quote-session"); } catch { /* ok */ }
  }
  function restoreSession() {
    if (!secretOk) return false;
    try {
      const raw = sessionStorage.getItem("jr-quote-session");
      if (!raw) return false;
      const d = JSON.parse(raw);
      if (!d.session || !d.email || !Array.isArray(d.catalog) || !d.catalog.length) return false;
      if (d.expiry && Date.now() >= d.expiry) { clearSession(); return false; }
      session = d.session; email = d.email; catalog = d.catalog;
      expiry = d.expiry || 0; clientName = d.clientName || ""; clientCompany = d.clientCompany || "";
      return true;
    } catch { return false; }
  }

  /* ---------- API ---------- */
  async function api(action, data = {}) {
    let r;
    try {
      r = await fetch(API + action, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ secret, email, session, ...data }),
        cache: "no-store", redirect: "error"
      });
    } catch {
      throw Error("Sem conexão com o serviço. Confira sua internet e tente de novo.");
    }
    let d;
    try { d = await r.json(); } catch { throw Error("Serviço indisponível no momento. Tente mais tarde."); }
    if (!r.ok) {
      const err = Error(d.error || "Não foi possível concluir. Tente novamente.");
      err.status = r.status;
      throw err;
    }
    return d;
  }
  const isInviteDead = e => /expirad|revogad|convite inválido/i.test(e.message || "");
  const isSessionDead = e => (e.status === 401 || e.status === 403) && !isInviteDead(e)
    || /sessão|código/i.test(e.message || "");

  /* ---------- Avisos ---------- */
  function setNotice(msg, opts = {}) {
    const host = $("notice");
    host.replaceChildren();
    host.style.color = opts.error ? "var(--red)" : "";
    if (msg) host.append(document.createTextNode(msg));
    if (opts.retry) {
      host.append(document.createTextNode(" "));
      const b = el("button", "Tentar calcular de novo", "btn");
      b.type = "button";
      b.onclick = () => refresh();
      host.append(b);
    }
  }
  function setGateStatus(msg, isError) {
    const s = $("gate-status");
    s.textContent = msg || "";
    s.style.color = isError ? "var(--red)" : "";
    s.setAttribute("role", isError ? "alert" : "status");
  }

  /* ---------- XP / gamificação leve ---------- */
  function computeXp() {
    let xp = session || catalog.length ? 20 : 0;
    xp += selected.size * 15;
    for (const x of selected.values()) xp += Object.keys(x.options).length * 5;
    xp += Math.min(20, Math.floor(brief.trim().length / 10));
    if (consent) xp += 10;
    if (submitted) xp += 30;
    return xp;
  }
  function renderXp() {
    const xp = computeXp();
    const levels = [[150, 5, "Projeto quase pronto"], [100, 4, "Quase lá"], [60, 3, "Ganhando forma"], [30, 2, "Bom começo"], [0, 1, "Vamos começar"]];
    const [, level, label] = levels.find(([min]) => xp >= min);
    $("xp-label").textContent = `Nível ${level} · ${label} · ${xp} XP`;
    const pct = Math.min(100, Math.round(xp / 150 * 100));
    $("xp-bar").firstElementChild.style.width = pct + "%";
    $("xp-bar").setAttribute("aria-valuenow", String(pct));
    if (xp > lastXp && lastXp > 0 && !reducedMotion()) {
      const pop = $("xp-pop");
      pop.textContent = "+" + (xp - lastXp) + " XP";
      pop.classList.remove("show"); void pop.offsetWidth; pop.classList.add("show");
    }
    lastXp = xp;
  }

  /* ---------- Estimativa ---------- */
  function selection() {
    return [...selected.entries()].map(([id, x]) => ({ id, quantity: x.quantity, options: { ...x.options } }));
  }
  function showEstimate(e) {
    lastEstimate = e || lastEstimate;
    estimateStale = !e && !!lastEstimate;
    const view = e || lastEstimate;
    $("total").textContent = view ? money(view.total) : "—";
    $("total").classList.toggle("stale", estimateStale);
    $("effort").textContent = view ? view.hours + " h" : "—";
    $("days").textContent = view ? view.days : "—";
    $("schedule").textContent = view
      ? `Começando em ${fmtDateBR(view.start)}, a entrega estimada é ${fmtDateBR(view.finish)}.`
        + (estimateStale ? " (valor anterior — recalculando…)" : "")
      : "";
    const host = $("breakdown"); host.replaceChildren();
    if (view) for (const r of view.rows || []) {
      const line = el("div", undefined, "line");
      line.append(el("span", `${r.label} · ${r.hours}h`), el("b", money(r.total)));
      host.append(line);
    }
    if (e && !reducedMotion()) {
      const result = $("result");
      result.classList.remove("glow"); void result.offsetWidth; result.classList.add("glow");
    }
  }
  function validateStart() {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(start || "")) return "Escolha a data em que você gostaria de começar.";
    const d = new Date(start + "T12:00:00Z");
    if (!Number.isFinite(+d) || d.toISOString().slice(0, 10) !== start) return "Essa data não existe. Confira o dia e o mês.";
    if (start < todaySP()) return "A data de início não pode ser no passado. Escolha hoje ou uma data futura.";
    if (+d > Date.now() + 366 * 86400000) return "Escolha uma data dentro dos próximos 12 meses.";
    return "";
  }
  /* Nunca trava a navegação: erro aparece, botões voltam, dá para tentar de novo. */
  async function refresh() {
    const n = ++seq;
    if (!selected.size) { lastEstimate = null; showEstimate(null); setNotice(""); updateNav(); return; }
    const dateProblem = validateStart();
    if (dateProblem) { showEstimate(null); setNotice(dateProblem, { error: true }); updateNav(); return; }
    showEstimate(null); /* mantém o valor anterior esmaecido enquanto recalcula */
    try {
      const d = await api("estimate", { selection: selection(), start });
      if (n !== seq) return;
      showEstimate(d.estimate);
      setNotice("");
    } catch (e) {
      if (n !== seq) return;
      showEstimate(null);
      if (isInviteDead(e) && e.status === 403) { lock("Este convite expirou ou foi revogado. Solicite um novo convite para continuar."); return; }
      if (isSessionDead(e)) { backToCode("Sua verificação expirou. Informe o novo código que enviamos para continuar de onde parou."); return; }
      setNotice("Não foi possível calcular agora: " + e.message, { error: true, retry: true });
      sound("error");
    } finally {
      if (n === seq) updateNav();
    }
  }

  /* ---------- Etapas ---------- */
  const STEP_NAMES = ["O que você precisa", "Detalhes", "Conte sua ideia", "Revisar e enviar"];
  function updateNav() {
    $("back").disabled = step === 1 || submitted;
    $("next").disabled = submitted;
    $("next").textContent = step === 4 ? "Enviar para avaliação" : "Continuar →";
    $("navigation").hidden = submitted;
  }
  function labelWrap(text, input, hint) {
    const l = el("label", undefined, "field");
    l.append(el("span", text), input);
    if (hint) l.append(el("small", hint, "hint"));
    return l;
  }
  function render(focusHeading) {
    const host = $("stage");
    host.replaceChildren();
    $("stage-label").textContent = submitted
      ? "PEDIDO ENVIADO ✓"
      : `ETAPA ${step} DE 4 · ${STEP_NAMES[step - 1].toUpperCase()}`;
    const pct = submitted ? 100 : step * 25;
    $("progress").firstElementChild.style.width = pct + "%";
    $("progress").setAttribute("aria-valuenow", String(pct));
    updateNav();
    renderXp();

    if (submitted) { renderFinal(host); return; }

    const heading = el("h2", STEP_NAMES[step - 1]);
    heading.tabIndex = -1;
    host.append(heading);
    if (focusHeading) heading.focus({ preventScroll: true });

    if (step === 1) {
      host.append(el("p", "Escolha tudo o que fizer sentido para a sua ideia. Pode escolher mais de um — você ajusta os detalhes na próxima etapa e vê o investimento estimado ao lado, sem compromisso."));
      const grid = el("div", undefined, "cards");
      for (const p of catalog) {
        const chosen = selected.has(p.id);
        const b = el("button", undefined, "product" + (chosen ? " selected" : ""));
        b.type = "button";
        b.setAttribute("aria-pressed", String(chosen));
        b.append(el("strong", p.label));
        if (p.description) b.append(el("small", p.description));
        b.append(el("span", chosen ? "✓ Escolhido — toque para remover" : "+ Escolher", "pick"));
        b.onclick = () => {
          if (selected.has(p.id)) { selected.delete(p.id); sound("deselect"); }
          else { selected.set(p.id, { quantity: p.min || 1, options: {} }); sound("select"); }
          render();
          refresh();
        };
        grid.append(b);
      }
      host.append(grid);
      if (!selected.size) host.append(el("p", "Escolha pelo menos uma opção para continuar.", "hint"));
    }

    if (step === 2) {
      host.append(el("p", "Ajuste cada item escolhido. Nada aqui é definitivo — serve só para a estimativa ficar mais perto da sua realidade."));
      for (const p of catalog.filter(p => selected.has(p.id))) {
        const x = selected.get(p.id), group = el("section", undefined, "group");
        group.append(el("h3", p.label));
        if (Array.isArray(p.packages) && p.packages.length) {
          const s = el("select");
          for (const pack of p.packages) {
            const o = el("option", pack.description ? `${pack.label} — ${pack.description}` : pack.label);
            o.value = pack.id;
            s.append(o);
          }
          s.value = x.options.package || p.packages[0].id;
          if (!x.options.package) x.options.package = Number(s.value);
          s.onchange = () => { x.options.package = Number(s.value); sound("option"); renderXp(); refresh(); };
          group.append(labelWrap("Qual versão combina com você?", s));
        }
        if (p.max > 1) {
          const i = el("input");
          i.type = "number"; i.min = p.min || 1; i.max = p.max; i.value = x.quantity;
          i.onchange = () => {
            x.quantity = Math.max(p.min || 1, Math.min(p.max, Math.round(Number(i.value) || p.min || 1)));
            i.value = x.quantity;
            refresh();
          };
          group.append(labelWrap(
            p.id === "consulting" ? "Quantas horas de conversa/orientação?" : "Quantidade",
            i, `Entre ${p.min || 1} e ${p.max}.`));
        }
        for (const o of p.options || []) {
          const l = el("label", undefined, "item");
          const ch = el("input"); ch.type = "checkbox"; ch.checked = !!x.options[o.id];
          const qty = el("input");
          qty.type = "number"; qty.min = 1; qty.max = o.max; qty.value = x.options[o.id] || 1;
          qty.disabled = !ch.checked;
          qty.setAttribute("aria-label", "Quantidade: " + o.label);
          ch.onchange = () => {
            if (ch.checked) x.options[o.id] = Number(qty.value) || 1; else delete x.options[o.id];
            qty.disabled = !ch.checked;
            sound(ch.checked ? "option" : "deselect");
            renderXp(); refresh();
          };
          qty.onchange = () => {
            qty.value = Math.max(1, Math.min(o.max, Math.round(Number(qty.value) || 1)));
            if (ch.checked) x.options[o.id] = Number(qty.value);
            refresh();
          };
          l.append(ch, el("span", o.label));
          if (o.max > 1) l.append(qty);
          group.append(l);
        }
        host.append(group);
      }
    }

    if (step === 3) {
      host.append(el("p", "Conte com suas palavras, sem precisar saber nada de tecnologia: o que você quer resolver, para quem é e como funciona hoje. Quanto mais claro, melhor a estimativa — e a conversa gratuita de 30 minutos depois do envio serve para refinar tudo."));
      const t = el("textarea");
      t.rows = 6; t.maxLength = 1500; t.value = brief;
      t.placeholder = "Ex.: Tenho uma loja e perco muito tempo respondendo pedidos no WhatsApp. Queria um jeito de organizar os pedidos e avisar o cliente quando estiver pronto…";
      const counter = el("small", "", "hint");
      const paintCounter = () => {
        const len = brief.trim().length;
        counter.textContent = len >= BRIEF_MIN
          ? `✓ Ótimo, já dá para entender sua ideia (${len} caracteres).`
          : `Conte um pouquinho mais: faltam ${BRIEF_MIN - len} caracteres para conseguirmos avaliar bem.`;
        counter.style.color = len >= BRIEF_MIN ? "var(--green)" : "";
      };
      t.oninput = () => { brief = t.value; paintCounter(); renderXp(); };
      paintCounter();
      const d = el("input");
      d.type = "date"; d.min = todaySP(); d.value = start;
      const dateError = el("p", "", "error");
      dateError.setAttribute("role", "alert");
      d.onchange = () => {
        start = d.value;
        dateError.textContent = validateStart();
        if (!dateError.textContent) refresh(); else { sound("error"); updateNav(); }
      };
      host.append(
        labelWrap("O que você deseja resolver? *", t),
        counter,
        labelWrap("Quando você gostaria de começar?", d, "É só uma previsão para estimar a entrega — pode mudar na conversa."),
        dateError
      );
    }

    if (step === 4) {
      host.append(el("p", "Confira o investimento estimado ao lado. Ao enviar, você não assume compromisso nenhum: entro em contato para a conversa gratuita de 30 minutos e só então fechamos valor e prazo corretos."));
      if (lastEstimate) {
        const box = el("div", undefined, "group");
        box.append(el("h3", "Resumo do seu pedido"));
        for (const r of lastEstimate.rows || []) box.append(el("p", `• ${r.label} — ${r.hours}h — ${money(r.total)}`, "hint"));
        box.append(el("p", `Investimento estimado: ${money(lastEstimate.total)} · ${lastEstimate.hours}h · ${lastEstimate.days} dias úteis (início ${fmtDateBR(lastEstimate.start)}, entrega estimada ${fmtDateBR(lastEstimate.finish)}).`));
        host.append(box);
      } else {
        host.append(el("p", "A estimativa ainda não foi calculada. Volte uma etapa ou toque em “Tentar calcular de novo”.", "error"));
      }
      const ch = el("input");
      ch.type = "checkbox"; ch.checked = consent;
      const l = el("label", undefined, "item");
      ch.onchange = () => { consent = ch.checked; sound("option"); renderXp(); updateNav(); };
      l.append(ch, el("span", "Autorizo o uso dos meus dados para responder a esta solicitação. *"));
      const printBtn = el("button", "Imprimir / salvar PDF da estimativa", "btn");
      printBtn.type = "button";
      printBtn.onclick = () => window.print();
      host.append(l, printBtn);
    }
  }
  function renderFinal(host) {
    const box = el("div", undefined, "final");
    box.append(el("div", "🎉", "big"));
    const h = el("h2", "Pedido enviado. Obrigado!");
    h.tabIndex = -1;
    box.append(h);
    box.append(el("p", reference
      ? `Sua solicitação foi registrada com a referência ${reference}.`
      : "Sua solicitação foi registrada."));
    box.append(el("p", "O próximo passo é a nossa conversa gratuita de 30 minutos para entender sua ideia e fechar valor e prazo corretos. Entrarei em contato pelo e-mail do convite."));
    if (lastEstimate) {
      box.append(el("p", `Investimento estimado: ${money(lastEstimate.total)} · ${lastEstimate.hours}h · ${lastEstimate.days} dias úteis.`));
    }
    const row = el("div", undefined, "toolbar");
    row.style.justifyContent = "center";
    const printBtn = el("button", "Imprimir / salvar PDF", "btn primary");
    printBtn.type = "button";
    printBtn.onclick = () => window.print();
    const closeBtn = el("button", "Encerrar acesso", "btn");
    closeBtn.type = "button";
    closeBtn.onclick = () => lock("Acesso encerrado. Obrigado pela confiança!");
    row.append(printBtn, closeBtn);
    box.append(row);
    host.append(box);
    h.focus({ preventScroll: true });
  }
  function stepProblem() {
    if (step === 1 && !selected.size) return "Escolha pelo menos uma opção para continuar.";
    if (step === 3) {
      if (brief.trim().length < BRIEF_MIN)
        return `Conte um pouquinho mais sobre sua ideia (pelo menos ${BRIEF_MIN} caracteres) — é isso que permite avaliar bem o seu pedido.`;
      const dateProblem = validateStart();
      if (dateProblem) return dateProblem;
    }
    if (step === 4 && !consent) return "Marque a autorização para podermos responder à sua solicitação.";
    if (step === 4 && !lastEstimate) return "A estimativa ainda não foi calculada. Toque em “Tentar calcular de novo” ou volte uma etapa.";
    return "";
  }
  $("back").onclick = () => {
    if (submitted || step === 1) return;
    step--; sound("back"); setNotice(""); render(true); refresh();
  };
  $("next").onclick = async () => {
    if (submitted) return;
    const problem = stepProblem();
    if (problem) { setNotice(problem, { error: true }); sound("error"); return; }
    if (step < 4) { step++; sound("step"); setNotice(""); render(true); refresh(); return; }
    const nextBtn = $("next");
    nextBtn.disabled = true;
    nextBtn.textContent = "Enviando…";
    try {
      const d = await api("submit", { selection: selection(), start, brief: brief.trim(), consent });
      submitted = true;
      reference = d.reference || reference;
      if (d.estimate) showEstimate(d.estimate);
      setNotice("");
      sound("success");
      render();
    } catch (e) {
      if (isInviteDead(e) && e.status === 403) { lock("Este convite expirou ou foi revogado antes do envio. Solicite um novo convite."); return; }
      if (isSessionDead(e)) { backToCode("Sua verificação expirou. Informe o novo código para concluir o envio — suas escolhas estão guardadas."); return; }
      setNotice("Não foi possível enviar agora: " + e.message + " Confira e tente de novo.", { error: true });
      sound("error");
    } finally {
      updateNav();
    }
  };

  /* ---------- Entrada: e-mail -> código -> simulador ---------- */
  function enterWorkspace(data) {
    if (data) {
      if (Array.isArray(data.catalog)) catalog = data.catalog;
      if (data.session) session = data.session;
      if (data.expires) expiry = data.expires;
      clientName = data.name || data.client?.name || clientName;
      clientCompany = data.company || data.client?.company || clientCompany;
    }
    saveSession();
    $("gate").hidden = true;
    $("workspace").hidden = false;
    $("client-line").textContent = clientName
      ? `Olá, ${clientName}${clientCompany ? " (" + clientCompany + ")" : ""}! Monte seu projeto no seu ritmo.`
      : "Monte seu projeto no seu ritmo.";
    $("expiry").textContent = expiry
      ? "Este convite vale até " + fmtDateTime(expiry) + "."
      : "Este convite tem validade limitada.";
    setGateStatus("");
    render();
    refresh();
  }
  function showCodeStep(message) {
    $("gate").hidden = false;
    $("workspace").hidden = true;
    $("gate-form").hidden = true;
    $("code-form").hidden = false;
    $("code-intro").textContent = message
      || `Enviamos um código de verificação para ${email}. Digite o código abaixo para entrar.`;
    $("code").value = "";
    $("code").focus();
    startResendCooldown();
  }
  function requireSentCode(data) {
    if (data?.codeSent !== true || (data.mailStatus && data.mailStatus !== "sent"))
      throw Error("Não foi possível enviar o código de verificação. Tente novamente mais tarde ou entre em contato com o responsável pelo orçamento.");
    return data;
  }
  async function backToCode(message) {
    clearSession();
    $("workspace").hidden = true;
    $("gate").hidden = false;
    $("gate-form").hidden = false;
    $("code-form").hidden = true;
    $("email").value = email;
    const b = $("gate-submit"); b.disabled = true;
    setGateStatus("Solicitando novo código de verificação…");
    try {
      const d = requireSentCode(await api("open"));
      if (d.expires) expiry = d.expires;
      showCodeStep(message); setGateStatus("");
    } catch(e) { setGateStatus(e.message, true); }
    finally { b.disabled = false; }
  }
  function lock(msg) {
    seq++;
    secret = ""; catalog = []; selected.clear(); lastEstimate = null;
    clearSession();
    $("workspace").hidden = true;
    $("gate").hidden = false;
    $("gate-form").hidden = true;
    $("code-form").hidden = true;
    setGateStatus(msg, true);
  }
  function startResendCooldown() {
    const b = $("resend");
    let left = 60;
    clearInterval(resendTimer);
    b.disabled = true;
    b.textContent = `Reenviar código (${left}s)`;
    resendTimer = setInterval(() => {
      left--;
      if (left <= 0) { clearInterval(resendTimer); b.disabled = false; b.textContent = "Reenviar código"; }
      else b.textContent = `Reenviar código (${left}s)`;
    }, 1000);
  }
  $("gate-form").onsubmit = async e => {
    e.preventDefault();
    email = $("email").value.trim().toLowerCase();
    const b = $("gate-submit");
    b.disabled = true;
    setGateStatus("Enviando código para o seu e-mail…");
    try {
      const d = requireSentCode(await api("open"));
      if (d.expires) expiry = d.expires;
      showCodeStep();
      setGateStatus("");
      sound("step");
    } catch (err) {
      setGateStatus(err.message, true);
      sound("error");
    } finally {
      b.disabled = false;
    }
  };
  $("code").addEventListener("input", e => {
    e.target.value = e.target.value.replace(/\D/g, "").slice(0, 8);
  });
  $("code-form").onsubmit = async e => {
    e.preventDefault();
    const code = $("code").value.trim();
    if (!/^\d{4,8}$/.test(code)) {
      setGateStatus("Digite o código numérico que chegou no seu e-mail.", true);
      sound("error");
      return;
    }
    const b = $("code-submit");
    b.disabled = true;
    setGateStatus("Conferindo o código…");
    try {
      const d = await api("verify", { code });
      if (!Array.isArray(d.catalog) || !d.catalog.length) throw Error("Não foi possível carregar o simulador. Tente de novo.");
      enterWorkspace(d);
      sound("success");
    } catch (err) {
      if (isInviteDead(err) && err.status === 403) { lock("Este convite expirou ou foi revogado. Solicite um novo convite."); return; }
      setGateStatus(/expirad/i.test(err.message)
        ? "Este código expirou. Toque em “Reenviar código” para receber um novo."
        : "Código não confere: " + err.message + " Confira o e-mail mais recente e tente de novo.", true);
      sound("error");
    } finally {
      b.disabled = false;
    }
  };
  $("resend").onclick = async () => {
    const b = $("resend");
    b.disabled = true;
    try {
      requireSentCode(await api("open"));
      setGateStatus("Código de acesso solicitado para " + email + ". Use o código do e-mail mais recente.");
      sound("step");
      startResendCooldown();
    } catch (err) {
      setGateStatus("Não foi possível reenviar agora: " + err.message, true);
      sound("error");
      b.disabled = false;
    }
  };
  $("change-email").onclick = () => {
    clearInterval(resendTimer);
    $("code-form").hidden = true;
    $("gate-form").hidden = false;
    setGateStatus("");
    $("email").focus();
  };
  $("logout").onclick = () => lock("Acesso encerrado. Para voltar, abra o link original do convite e confirme o código novamente.");
  $("print-btn").onclick = () => window.print();
  setInterval(() => {
    if (expiry && Date.now() >= expiry && !$("workspace").hidden)
      lock("Este convite expirou. Solicite um novo convite para continuar.");
  }, 1000);

  /* ---------- PDF / impressão completa ---------- */
  function buildPrintDoc() {
    const doc = $("print-doc");
    doc.replaceChildren();
    doc.append(el("p", "JHONATHAN RIBEIRO · ORÇAMENTO EXCLUSIVO"));
    doc.append(el("h1", submitted ? "Solicitação de orçamento enviada" : "Estimativa de investimento"));
    const meta = [
      ["Cliente", [clientName, clientCompany].filter(Boolean).join(" · ") || "—"],
      ["E-mail", email || "—"],
      ["Referência", reference || "Estimativa gerada no simulador (ainda não enviada)"],
      ["Emitido em", fmtDateTime(Date.now())],
      ["Validade desta estimativa", expiry ? "até " + fmtDateTime(expiry) + " (validade do convite)" : "enquanto o convite estiver válido"]
    ];
    const metaTable = el("table");
    for (const [k, v] of meta) {
      const tr = el("tr");
      tr.append(el("th", k), el("td", v));
      metaTable.append(tr);
    }
    doc.append(metaTable);

    doc.append(el("h2", "O que foi escolhido"));
    if (lastEstimate && Array.isArray(lastEstimate.rows) && lastEstimate.rows.length) {
      const table = el("table");
      const head = el("tr");
      head.append(el("th", "Item"), el("th", "Horas", "num"), el("th", "Investimento", "num"));
      table.append(head);
      for (const r of lastEstimate.rows) {
        const tr = el("tr");
        tr.append(el("td", r.label), el("td", String(r.hours ?? "—") + "h", "num"), el("td", money(r.total), "num"));
        table.append(tr);
      }
      const totalRow = el("tr");
      totalRow.append(el("td", "Investimento estimado total", "print-total"),
        el("td", String(lastEstimate.hours ?? "—") + "h", "num print-total"),
        el("td", money(lastEstimate.total), "num print-total"));
      table.append(totalRow);
      doc.append(table);
      doc.append(el("p",
        `Prazo estimado: ${lastEstimate.days ?? "—"} dias úteis`
        + (lastEstimate.start ? `, começando em ${fmtDateBR(lastEstimate.start)}` : "")
        + (lastEstimate.finish ? `, com entrega estimada em ${fmtDateBR(lastEstimate.finish)}` : "")
        + "."));
    } else {
      doc.append(el("p", "Nenhuma estimativa calculada ainda. Escolha os itens no simulador antes de imprimir."));
    }

    if (brief.trim()) {
      doc.append(el("h2", "Sua ideia, nas suas palavras"));
      doc.append(el("p", brief.trim()));
    }

    const note = el("div", undefined, "print-note");
    note.append(el("p",
      "Aviso: isto é uma estimativa inicial, feita a partir das suas escolhas no simulador — não é uma proposta definitiva nem um compromisso de nenhuma das partes. "
      + "O valor e o prazo corretos são definidos depois da conversa gratuita de alinhamento de 30 minutos, em que entendemos sua ideia em detalhes. "
      + (submitted
        ? "Sua solicitação já foi enviada; entrarei em contato pelo e-mail do convite para agendar essa conversa."
        : "Para seguir, envie a solicitação pelo simulador e agendaremos essa conversa.")));
    doc.append(note);
    doc.append(el("p", "Jhonathan Ribeiro · jhonathanribeiro.github.io"));
  }
  window.addEventListener("beforeprint", buildPrintDoc);
  buildPrintDoc();

  /* ---------- Início ---------- */
  if (!secretOk) {
    $("gate-form").hidden = true;
    setGateStatus("Este link está incompleto. Abra o link original recebido por e-mail, sem cortar o final dele.", true);
  } else if (restoreSession()) {
    /* Mesma aba, link reaberto: retoma sem pedir código de novo.
       Se a sessão tiver expirado no servidor, a primeira estimativa
       devolve o cliente para a etapa do código, sem perder as escolhas. */
    $("email").value = email;
    enterWorkspace(null);
  }
})();
