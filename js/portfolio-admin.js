/* ================================================================
   PAINEL ADMINISTRATIVO — rota #/admin
   Hospedado no GitHub Pages (frontend estático). A proteção real
   NÃO está na rota: está no Firebase Authentication + MFA (TOTP,
   Identity Platform) + regras do Firestore/Storage no servidor.
   Nenhuma credencial, segredo TOTP ou token do GitHub existe aqui.
   A sessão é gerenciada pelo SDK do Firebase — nunca por
   localStorage/sessionStorage como mecanismo de autorização.
   ================================================================ */

/* ---------- 1. CONFIGURAÇÃO (único ponto de configuração) ---------- */
/* CONFIGURAR — colar aqui o firebaseConfig do projeto Firebase
   (console.firebase.google.com → projeto → app web). Essa
   configuração é pública e pode ir no frontend; NÃO é segredo. */
var FIREBASE_CONFIG = {
  apiKey: "AIzaSyCWZJg1h_zOidH9djcUV1W551JKhcjfFtA",
  authDomain: "portfolio-jhonathan-ribe-3e374.firebaseapp.com",
  projectId: "portfolio-jhonathan-ribe-3e374",
  storageBucket: "portfolio-jhonathan-ribe-3e374.firebasestorage.app",
  messagingSenderId: "214778349475",
  appId: "1:214778349475:web:b64b5d8fe06d9e0d73fc16"
};
/* CONFIGURAR — UID da conta Google administradora (Authentication →
   Users, após o primeiro login com rjhonathanribeiro@gmail.com).
   Somente esse UID pode escrever. Nenhum outro UID é autorizado. */
var ADMIN_UID = "ibQjk6fcWsN4aldowO01UaGYmGc2";
/* CONFIGURAR — nome exato do claim de segundo fator no token do
   Identity Platform. CONFIRMAR COM TOKEN REAL durante a validação:
   o nome do claim NÃO foi verificado ainda — não presuma um valor.
   Enquanto estiver vazio, a escrita permanece BLOQUEADA mesmo após
   o login Google, até a confirmação do claim com um token real. */
var MFA_CLAIM = "firebase.sign_in_second_factor";
/* Versão do SDK do Firebase carregado por CDN (Spark gratuito). */
var FIREBASE_SDK_VERSION = "10.12.2";
/* Limites de upload (também aplicados nas regras do Storage). */
var UPLOAD_MAX_IMAGE_MB = 5;
var UPLOAD_MAX_DOC_MB = 10;
var UPLOAD_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
var UPLOAD_DOC_TYPES = ["application/pdf"];

/* ---------- 2. Estado do admin ---------- */
var ADMIN = {
  mode: "pending",        /* pending | firstaccess | login | mfa | ready | demo */
  tab: "dashboard",
  user: null,             /* usuário Firebase autenticado */
  capturedUid: "",        /* UID revelado no modo de primeiro acesso */
  capturedEmail: "",      /* e-mail da conta do primeiro acesso */
  mfaOk: false,           /* segundo fator verificado nesta sessão */
  mfaEnrolled: false,     /* conta possui TOTP cadastrado */
  demo: false,            /* modo demonstração local (só memória) */
  fb: null,               /* {app, auth, db, storage, fns} quando carregado */
  fbError: "",
  store: null,            /* dados em memória (demo) ou espelho do Firestore */
  versions: [],           /* contentVersions */
  audit: [],              /* auditLogs */
  editing: null,          /* {collection, id} em edição */
  preview: null,          /* artigo em pré-visualização */
  notice: ""
};
var ADMIN_TABS = [
  ["dashboard", "Dashboard"], ["artigos", "Artigos"], ["projetos", "Projetos"],
  ["github", "GitHub"], ["perfil", "Perfil"], ["experiencia", "Experiência"],
  ["formacao", "Formação"], ["contatos", "Contatos"], ["solicitacoes","Solicitações"], ["quote-access","Convites de orçamento"], ["midia", "Mídia"],
  ["indicadores", "Indicadores"], ["comparacoes", "Comparações"],
  ["importar", "Importar / Exportar"], ["versoes", "Versões & Backup"],
  ["config", "Configurações"], ["paginas","Editar site"], ["analytics","Acessos"]
];
var SITUACOES = ["Em produção", "Entregue", "Em evolução contínua", "Em desenvolvimento", "Desenvolvido — aguardando validação", "Entregue — aguardando retorno da área", "Em desenvolvimento — aguardando retorno da área", "Planejado", "Incorporado a outra solução"];
/* 15 artigos sugeridos no briefing (seção 17) — criados como RASCUNHOS
   para revisão; nenhum conteúdo é publicado automaticamente. */
var ARTIGOS_SUGERIDOS = [
  "Como construí uma plataforma corporativa do zero",
  "Da qualidade de software à liderança técnica",
  "A evolução do CooperSoft de PHP para React e Node.js",
  "Como funciona o SoyVision",
  "O desafio de segmentar milhares de grãos em uma imagem",
  "Por que construir um dataset pode ser mais difícil do que treinar um modelo",
  "Active Learning aplicado à visão computacional",
  "Como utilizo agentes de IA no desenvolvimento de software",
  "O papel do planejamento na engenharia de software assistida por IA",
  "Como arquitetar um ecossistema corporativo modular",
  "A importância da padronização na captura de imagens",
  "Inteligência artificial aplicada aos problemas reais do agronegócio",
  "Engenharia de software além da programação",
  "Como integrar modelos Python a aplicações Node.js",
  "Minha proposta de pesquisa em seleção adaptativa de instâncias"
];
function slugify(s) {
  return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80) || ("item-" + Date.now());
}
function uid() { return "id-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8); }
function todayISO() { return new Date().toISOString().slice(0, 10); }
function firebaseConfigured() {
  return !!(FIREBASE_CONFIG.apiKey && FIREBASE_CONFIG.authDomain && FIREBASE_CONFIG.projectId && FIREBASE_CONFIG.appId && ADMIN_UID);
}
/* Somente o firebaseConfig (sem exigir ADMIN_UID). */
function firebaseConfigFilled() {
  return !!(FIREBASE_CONFIG.apiKey && FIREBASE_CONFIG.authDomain && FIREBASE_CONFIG.projectId && FIREBASE_CONFIG.appId);
}
/* Modo de primeiro acesso: config completa, mas ADMIN_UID ainda vazio.
   Serve apenas para revelar o UID do admin no primeiro login Google —
   nenhuma escrita é liberada nesse modo. */
function isFirstAccess() {
  return firebaseConfigFilled() && !ADMIN_UID;
}
/* Escrita só com: Firebase configurado + UID autorizado + MFA verificado.
   Em modo demonstração, a escrita vai só para a memória (não é produção). */
function canWrite() {
  if (ADMIN.demo || ADMIN.saving) return false;
  return !!(ADMIN.mode==="ready" && ADMIN.fb && ADMIN.user && ADMIN.fb.auth.currentUser?.uid===ADMIN_UID && ADMIN.user.uid===ADMIN_UID && ADMIN.mfaOk && adminSessionIsCurrent());
}
function writeBlockedReason() {
  if (ADMIN.demo || ADMIN.saving) return "Aguarde a confirmação da operação.";
  if (!ADMIN.fb || !ADMIN.user) return "Faça login com a conta Google administradora.";
  if (ADMIN.user.uid !== ADMIN_UID) return "Esta conta Google não é a administradora autorizada.";
  if (!ADMIN.mfaOk || ADMIN.mode!=="ready") return "O segundo fator (TOTP) ainda não foi verificado nesta sessão.";
  if(!adminSessionIsCurrent()||ADMIN.fb.auth.currentUser?.uid!==ADMIN_UID){expireAdminSession();return "Sessão expirada. Entre novamente com Google e TOTP.";}
  return "";
}

/* ---------- 3. Dados: espelho local dos dados reais do site ---------- */
/* O admin trabalha sobre os MESMOS dados que o site público já carrega
   (ARTICLES, PROJETOS_DATA, GITHUB_DATA). Nada aqui é fictício. */
function seedStore() {
  var articles = (window.JR_STATIC_ARTICLES||ARTICLES).map(function (a) {
    return { id: a.id, titulo: a.title, subtitulo: a.dek, slug: a.id, categoria: a.cat, tags: [a.tag], status: "publicado", resumo: a.dek, conteudo: articlePlainText(a.html), conteudo_html: sanitizeArticleHtml(a.html), formato:"html", autor: "Jhonathan Ribeiro", leitura_min: a.mins, atualizado_em: "2026-12-08", revisao: false };
  });
  ARTIGOS_SUGERIDOS.forEach(function (t) {
    var s = slugify(t);
    if (!articles.some(function (a) { return a.slug === s; })) {
      articles.push({ id: s, titulo: t, subtitulo: "", slug: s, categoria: "Engenharia de Software", tags: [], status: "rascunho", resumo: "", conteudo: "", autor: "Jhonathan Ribeiro", leitura_min: 0, atualizado_em: "2026-12-08", revisao: true });
    }
  });
  var projects = PROJETOS.map(function (p) {
    return { id: p.id || p.slug, nome: p.nome, slug: p.slug, categoria: p.categoria, situacao: p.situacao, origem: p.origem || "corporativa", resumo: p.resumo || "", detalhes: p.detalhes || "", tecnologias: (p.tecnologias || []).slice(), area: p.area_aplicacao || "", tipo: p.tipo_solucao || "", projeto_principal: p.projeto_principal || "", destaque: !!p.destaque, visivel: !/^A identificar/i.test(p.nome||""), epic: p.epic || "", escopo: p.escopo || "", resultado: p.resultado_esperado || "", status_documentado:p.status_documentado||"", observacao:p.observacao||"", categorias:(p.categorias||[]).slice(), atualizado_em: "2026-12-08" };
  });
  return {
    articles: articles,
    projects: projects,
    repos: REPOS.map(function (r) { return { nome: r.nome, url: r.url, categoria: r.categoria, tipo: r.tipo, linguagem: r.linguagem || "", stars: r.stars, forks: r.forks, descricao: r.descricao || "", finalidade: r.finalidade || "", visivel: true, destaque: false, descricao_personalizada: "" }; }),
    profile: {
      nome: "Jhonathan Ribeiro", titulo: "Desenvolvedor Full Stack",
      bio: "Profissional de Engenharia de Software e Inteligência Artificial com experiência na construção de produtos digitais completos, desde a identificação do problema até sua implantação e evolução em produção.",
      resumo: "Da arquitetura à produção, construo soluções que conectam engenharia de software, inteligência artificial e necessidades reais do negócio.",
      foto: "/assets/profile-cropped.svg", especialidades:"Sistemas web e aplicativos · Desenvolvimento ponta a ponta.", idiomas_sidebar:"PT / EN / ES", localizacao: "Pato Branco, Paraná, Brasil",
      competencias: ["Engenharia de Software", "Arquitetura de Sistemas", "Desenvolvimento Full Stack", "Inteligência Artificial Aplicada", "Visão Computacional", "Liderança Técnica", "Estratégia de Produtos Digitais", "Automação de Processos"],
      idiomas: [{ idioma: "Português", nivel: "Nativo" }, { idioma: "Inglês", nivel: "Básico" }, { idioma: "Espanhol", nivel: "Básico" }]
    },
    experiences: [
      { id: "exp-tradicao-coord", empresa: "Cooperativa Tradição", cargo: "Coordenador de Inovação de Software e IA", periodo: "jan/2026 — atual", descricao: "Liderança técnica, arquitetura de software, desenvolvimento Full Stack, inteligência artificial e gestão da evolução de produtos digitais." },
      { id: "exp-tradicao-dev", empresa: "Cooperativa Tradição", cargo: "Desenvolvedor Full Stack", periodo: "ago/2023 — dez/2025", descricao: "Construção e evolução do CooperSoft, integrações, aplicações web e mobile, automações, arquitetura de sistemas e soluções de inteligência artificial." },
      { id: "exp-tradicao-analista", empresa: "Cooperativa Tradição", cargo: "Analista de Sistemas", periodo: "jun/2022 — jul/2023", descricao: "Identificação de necessidades internas, desenvolvimento de soluções corporativas, automação de processos e início da construção do CooperSoft." },
      { id: "exp-ids", empresa: "IDS", cargo: "Qualidade e Desenvolvimento de Software", periodo: "ago/2020 — mar/2022", descricao: "Sistemas de gestão pública, saúde e educação; qualidade, testes automatizados com Cypress e JavaScript, frontend, backend e bancos de dados." },
      { id: "exp-bitz", empresa: "Bitz Softwares", cargo: "Desenvolvimento de Software", periodo: "jul/2019 — nov/2019", descricao: "Soluções para hotelaria, motéis, restaurantes e estabelecimentos comerciais; frontend, motor de reservas, backend e banco de dados." },
      { id: "exp-viasoft", empresa: "Viasoft", cargo: "Qualidade de Software", periodo: "jan/2019 — jun/2019", descricao: "Qualidade de software, testes e validação de funcionalidades de sistemas empresariais." }
    ],
    education: [
      { id: "edu-mestrado", curso: "Mestrado em Engenharia Elétrica e de Computação — PPGEEC", instituicao: "UTFPR — Campus Pato Branco", periodo: "Em andamento · matriculado", descricao: "Programa de Pós-Graduação em Engenharia Elétrica e de Computação, linha Processamento de Informação. Pesquisa: seleção adaptativa de instâncias para datasets confiáveis em imagens densas de grãos. Orientador: Prof. Dr. Dalcimar Casanova." },
      { id: "edu-pos", curso: "Pós-graduação em Inteligência Artificial Aplicada à Indústria", instituicao: "UniSENAI PR", periodo: "set/2024 — out/2026", descricao: "Residência em Inteligência Artificial Aplicada à Indústria (SENAI Paraná). 3º lugar geral entre 40 residentes." },
      { id: "edu-grad", curso: "Análise e Desenvolvimento de Sistemas", instituicao: "Unifran — Universidade de Franca", periodo: "concluído em 2023", descricao: "Graduação tecnológica (confirmada pelo diploma)." }
    ],
    contacts: [
      { id: "ct-linkedin", canal: "LinkedIn", valor: "https://www.linkedin.com/in/jhonathan-ribeiro", visivel: true },
      { id: "ct-github", canal: "GitHub", valor: "https://github.com/JhonathanRibeiro", visivel: true },
      { id: "ct-kaggle", canal: "Kaggle", valor: "https://www.kaggle.com/jhonathanrb", visivel: true }
    ],
    media: [],
    indicators: {
      economia_estimada_anual: 2000000, economia_rotulo: "R$ 2 milhões/ano — estimativa de custos evitados com licenciamento de softwares de terceiros pelas soluções existentes no CooperSoft",
      potencial_portfolio: 10000000, potencial_rotulo: "R$ 10 milhões+/ano — potencial econômico estimado considerando a implementação do portfólio completo de inovação",
      projetos_portfolio: 86, entregas_12m: 63, modulos: 8, dashboards: 34, relatorios: 21, usuarios_recorrentes: 600, residencia_posicao: "3º lugar entre 40 residentes",
      fonte: "Consolidação de 04/12/2026 (roadmap de referência) e levantamento de entregas nov/2025–nov/2026. Valores econômicos são estimativas, não valores auditados."
    },
    comparisons: [
      { id: "cmp-jira", produto: "Jira Cloud Premium", cenario: "600 usuários", preco: "US$ 77.500/ano", preco_brl_ano: 426250, fonte: "https://www.atlassian.com/licensing/future-pricing/cloud/list/pricing-tables", data_ref: "13/10/2026", observacao: "Tabela oficial vigente desde 13/10/2026. Câmbio ilustrativo: R$ 5,50." },
      { id: "cmp-thoughtfarmer", produto: "ThoughtFarmer", cenario: "1.000 usuários", preco: "US$ 5 por usuário/mês", preco_brl_ano: 330000, fonte: "https://www.thoughtfarmer.com/get/pricing/", data_ref: "2026", observacao: "Faixa de 1.000–1.999 usuários. Câmbio ilustrativo: R$ 5,50." },
      { id: "cmp-talentlms", produto: "TalentLMS Pro", cenario: "até 1.000 usuários", preco: "US$ 779/mês (contratação anual)", preco_brl_ano: 51414, fonte: "https://www.talentlms.com/prices", data_ref: "2026", observacao: "Acima de 1.000 usuários, consultar planos Enterprise." },
      { id: "cmp-chatgpt", produto: "ChatGPT Business", cenario: "1.000 usuários", preco: "US$ 20 por usuário/mês (anual)", preco_brl_ano: 1320000, fonte: "https://openai.com/business/pricing/", data_ref: "2026", observacao: "Cenário com 600 usuários: R$ 792.000/ano." }
    ],
    settings: {
      site_titulo: "Jhonathan Ribeiro — Software & AI Architect",
      site_descricao: "Transformo problemas complexos em software, inteligência artificial e resultados reais.",
      idioma_padrao: "pt-BR", tema_padrao: "sistema", navegacao: "Sidebar com páginas independentes",
      seo_keywords: "software, inteligência artificial, visão computacional, full stack, arquitetura de software, agronegócio",
      curriculo_url: "", analytics: ""
    }
  };
}
function logVersion(collection, docId, resumo) {
  ADMIN.versions.unshift({ id: uid(), colecao: collection, doc: docId, resumo: resumo, quando: new Date().toISOString(), por: ADMIN.demo ? "demonstração local" : (ADMIN.user ? ADMIN.user.email : "admin") });
  if (ADMIN.versions.length > 200) ADMIN.versions.length = 200;
}
function logAudit(acao, detalhe) {
  ADMIN.audit.unshift({ id: uid(), acao: acao, detalhe: detalhe, quando: new Date().toISOString(), por: ADMIN.demo ? "demonstração local" : (ADMIN.user ? ADMIN.user.email : "admin") });
  if (ADMIN.audit.length > 200) ADMIN.audit.length = 200;
}

/* ---------- 4. Sanitização (XSS) ---------- */
/* Todo conteúdo é escapado antes de ir para innerHTML. O preview de
   Markdown usa mdLite(): escapa primeiro e só depois aplica uma
   formatação mínima — nunca injeta HTML do usuário. */
function mdLite(src) {
  var t = esc(src || "");
  t = t.replace(/`([^`\n]+)`/g, "<code>$1</code>");
  t = t.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  t = t.replace(/(^|\W)\*([^*\n]+)\*/g, "$1<em>$2</em>");
  var lines = t.split("\n"), out = [], inUl = false;
  lines.forEach(function (ln) {
    if (/^###\s+/.test(ln)) { if (inUl) { out.push("</ul>"); inUl = false; } out.push("<h4>" + ln.replace(/^###\s+/, "") + "</h4>"); }
    else if (/^##\s+/.test(ln)) { if (inUl) { out.push("</ul>"); inUl = false; } out.push("<h4>" + ln.replace(/^##\s+/, "") + "</h4>"); }
    else if (/^#\s+/.test(ln)) { if (inUl) { out.push("</ul>"); inUl = false; } out.push("<h4>" + ln.replace(/^#\s+/, "") + "</h4>"); }
    else if (/^[-*]\s+/.test(ln)) { if (!inUl) { out.push("<ul>"); inUl = true; } out.push("<li>" + ln.replace(/^[-*]\s+/, "") + "</li>"); }
    else if (ln.trim() === "") { if (inUl) { out.push("</ul>"); inUl = false; } }
    else { if (inUl) { out.push("</ul>"); inUl = false; } out.push("<p>" + ln + "</p>"); }
  });
  if (inUl) out.push("</ul>");
  return out.join("");
}
function val(id) { var el = document.getElementById(id); return el ? el.value : ""; }
function valNum(id, def) { var v = parseFloat(val(id)); return isNaN(v) ? (def || 0) : v; }
function reqWrite() {
  var r = writeBlockedReason();
  if (r) { ADMIN.notice = r; renderAdmin(); return false; }
  return true;
}
function download(filename, text, mime) {
  var blob = new Blob([text], { type: mime || "application/json;charset=utf-8" });
  var a = document.createElement("a");
  a.href = URL.createObjectURL(blob); a.download = filename;
  document.body.appendChild(a); a.click();
  setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
function csvCell(v) { var s = String(v == null ? "" : v).replace(/"/g, '""'); return /[",\n]/.test(s) ? '"' + s + '"' : s; }

/* ---------- 5. Renderização do painel ---------- */
function adminRoot() { return document.getElementById("admin-root"); }
function adminBanner() {
  if (ADMIN.demo) return '<div class="admin-banner" role="alert"><strong>DEMONSTRAÇÃO LOCAL</strong> — nada aqui é salvo: as alterações ficam só na memória desta página, somem ao recarregar e <strong>não afetam o site público</strong>. Isto é apenas uma prévia da interface; não há login, sessão ou segurança simulados.</div>';
  if (ADMIN.mode === "ready") return '<div class="admin-msg ok" style="margin-top:0">Sessão administrativa ativa — login Google + segundo fator (TOTP) verificados. UID autorizado.</div>';
  return "";
}
function adminTabsHtml(){
 var groups=[["VISÃO GERAL",[["dashboard","Visão geral","dashboard"]]],["CADASTROS",[["paginas","Editar site","article"],["artigos","Artigos","article"],["projetos","Projetos","folder"],["github","GitHub","code"],["midia","Biblioteca de mídia","image"]]],["PERFIL PROFISSIONAL",[["perfil","Perfil","person"],["experiencia","Experiência","briefcase"],["formacao","Formação","school"],["contatos","Contatos","contact"]]],["GESTÃO",[["solicitacoes","Solicitações recebidas","contact"],["quote-access","Convites de orçamento","contact"],["indicadores","Indicadores","chart"],["comparacoes","Comparações","chart"],["importar","Importar / Exportar","folder"],["versoes","Versões & Backup","history"]]],["SISTEMA",[["config","Configurações","settings"],["analytics","Configuração Analytics","chart"]]]];
 return '<nav class="pa-nav sidebar-nav" aria-label="Menu administrativo">'+groups.map(g=>'<div class="pa-nav-group"><div class="pa-nav-title nav-title">'+g[0]+'</div>'+g[1].map(t=>'<button type="button" data-tab="'+t[0]+'" class="pa-nav-item nav-link '+(ADMIN.tab===t[0]?"on":"")+'" '+(ADMIN.tab===t[0]?'aria-current="page"':'')+'>'+adminIcon(t[2])+'<span>'+t[1]+'</span></button>').join("")+'</div>').join("")+'</nav>';
}
function renderAdmin() {
  var root=adminRoot();if(!root)return;
  root.dataset.adminTheme=adminTheme();document.body.dataset.adminTheme=adminTheme();
  if(typeof disposeAdminWidgets==="function")disposeAdminWidgets();
  if(ADMIN.mode==="restoring"){root.innerHTML='<div class="admin-wrap"><h1>Área administrativa</h1><p role="status">Verificando sessão protegida…</p></div>';return;}
  if(ADMIN.mode==="pending"){root.innerHTML=pendingHtml();bindPending();return;}
  if(["firstaccess","login","mfa"].includes(ADMIN.mode)){root.innerHTML=authHtml();bindAuth();return;}
  var label=(ADMIN_TABS.find(t=>t[0]===ADMIN.tab)||["dashboard","Dashboard"])[1];
  var who=ADMIN.user?esc(ADMIN.user.email||""):"";var profile=ADMIN.store?.profile||{},avatar=esc(validProfilePhoto(profile.foto)||"/assets/profile-cropped.svg"),displayName=esc(profile.nome||"Jhonathan Ribeiro");
  root.innerHTML='<div class="pa-shell"><aside class="pa-sidebar sidebar sidebar-dark sidebar-fixed border-end" id="pa-sidebar"><a class="pa-brand sidebar-brand" href="#/admin"><img src="/assets/jr-mark.svg" alt="" width="38" height="38"><span>Jhonathan<span class="pa-brand-sub">PORTFÓLIO · ADMIN</span></span></a><div class="pa-identity"><img src="'+avatar+'" alt="" width="44" height="44"><div><strong>'+displayName+'</strong><small>Administrador</small></div></div><div class="pa-search"><input id="pa-menu-search" placeholder="Pesquisar menu…" aria-label="Pesquisar menu"></div>'+adminTabsHtml()+'<div class="pa-side-footer"><span class="pa-online"></span> Sessão protegida · MFA</div></aside><button class="pa-overlay" id="pa-overlay" aria-label="Fechar menu"></button><div class="pa-work"><header class="pa-header header header-sticky p-0"><button class="pa-icon-btn" id="pa-toggle" aria-label="Alternar menu" aria-expanded="true">☰</button><span class="pa-head-label">Gestão do portfólio</span><div class="pa-header-actions"><a class="pa-visit" href="/#/inicio">Ver site ↗</a><button class="pa-icon-btn" id="pa-theme" title="Alternar tema" aria-label="Alternar tema">'+(adminTheme()==="dark"?"☀":"☾")+'</button><span class="pa-header-user" title="'+who+'"><img src="'+avatar+'" alt="" width="30" height="30"><span>'+displayName+'</span></span><button class="btn sm" data-act="logout" type="button">Sair</button></div></header><div class="pa-breadcrumb breadcrumb mb-0"><a href="#/admin" data-tab="dashboard">Administração</a><span>/</span>'+esc(label)+'</div><main class="pa-content container-fluid"><div class="pa-page-head"><div><span class="pa-kicker">JHONATHAN RIBEIRO</span><h1>'+esc(label)+'</h1></div><span class="pa-secure"><span class="pa-online"></span> Google + TOTP · até '+esc(new Date(ADMIN.sessionExpiresAt).toLocaleString("pt-BR",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"}))+'</span></div>'+(ADMIN.notice?'<div class="admin-msg info" role="status">'+esc(ADMIN.notice)+'</div>':'')+'<div id="admin-body">'+moduleHtml(ADMIN.tab)+'</div></main><footer class="pa-footer footer">JR · Gestão de conteúdo <span>Firebase Authentication · Firestore</span></footer></div></div>';
  applyAdminShell();bindAdmin();mountAdminWidgets();if(ADMIN.tab==="quote-access")bindQuoteAccess();
}

/* ---------- 6. Tela "Configuração pendente" ---------- */
var CHECKLIST_STEPS = [
  "<strong>Criar o projeto Firebase (plano Spark, gratuito):</strong> em console.firebase.google.com → “Adicionar projeto” → nome (ex.: <code>portfolio-jhonathan-ribeiro</code>) → desativar o Google Analytics (opcional) → criar. Conferir os limites do plano Spark.",
  "<strong>Registrar o app web:</strong> no projeto → “Adicionar app” → Web (<code>&lt;/&gt;</code>) → apelido (ex.: <code>portfolio-site</code>) → copiar o <code>firebaseConfig</code> (apiKey, authDomain, projectId etc.). Essa configuração é pública e pode ir no frontend; <strong>não é segredo</strong>.",
  "<strong>Habilitar o Identity Platform (obrigatório para MFA TOTP):</strong> Authentication → “Começar” → nas configurações, fazer o upgrade para o Identity Platform (o console oferece o upgrade; o MFA TOTP só existe no Identity Platform). Conferir o nível gratuito vigente.",
  "<strong>Ativar o login Google:</strong> Authentication → Sign-in method → ativar <strong>Google</strong> → e-mail de suporte = o seu e-mail → salvar. Em Authentication → Settings → Authorized domains, confirmar <code>jhonathanribeiro.github.io</code> (e <code>localhost</code> para testes locais).",
  "<strong>Criar a conta administradora e obter o UID:</strong> fazer um primeiro login aqui, na rota <code>/#/admin</code>, com a conta Google <code>rjhonathanribeiro@gmail.com</code>. Depois, em Authentication → Users, copiar o <strong>UID</strong> dessa conta — ele é a única identidade autorizada.",
  "<strong>Cadastrar o MFA TOTP:</strong> na mesma conta, concluir o enrolamento do segundo fator (o fluxo vai pedir o QR code → cadastrar no Google Authenticator) e guardar os códigos de recuperação em local seguro, <strong>fora do repositório</strong>.",
  "<strong>Criar o Firestore:</strong> Firestore Database → “Criar banco de dados” → modo de produção → região (ex.: <code>southamerica-east1</code>, São Paulo) → criar. Criar as coleções: <code>siteSettings, profile, experiences, education, achievements, projects, projectMetrics, skills, research, articles, categories, tags, services, contacts, media, contentVersions, adminUsers, auditLogs</code> — com coleções separadas para publicado vs. rascunho (ex.: <code>articles</code> e <code>articleDrafts</code>).",
  "<strong>Regras de segurança (Firestore):</strong> política de negação por padrão — leitura pública somente nos documentos publicados; escrita somente se <code>request.auth.uid == &lt;UID do admin&gt;</code> <strong>E</strong> o token comprovar o MFA (claim de segundo fator do Identity Platform — confirmar o claim exato nos tokens reais). Rascunhos e dados administrativos sem nenhuma leitura pública. Em <code>adminUsers</code>, gravar um documento com o UID e bloquear que qualquer usuário autenticado se conceda permissão.",
  "<strong>Storage (mídia):</strong> Storage → “Começar” → regras: leitura pública só para arquivos marcados como públicos; upload só pelo UID admin com MFA; restringir tipos (imagens/documentos) e tamanho máximo por arquivo. Nada de arquivo privado com URL pública.",
  "<strong>Bloquear cadastro público:</strong> não habilitar sign-up por e-mail/senha nem nenhum outro provedor além do Google; não expor nenhuma função de criação de administradores no frontend.",
  "<strong>Backup:</strong> ativar exportação periódica (Firestore export) e usar a coleção <code>contentVersions</code> para versionamento + exportação JSON do conteúdo.",
  "<strong>Testes de segurança (a demonstrar após a configuração):</strong> visitante anônimo não escreve; outra conta Google não acessa dados admin; sessão sem MFA não altera conteúdo protegido; requisição direta à API não contorna as regras; rascunhos não são consultáveis publicamente; conteúdo despublicado some das consultas públicas; arquivos privados não ficam expostos.",
  "<strong>Custos:</strong> acompanhar o uso no plano Spark (leituras/escritas/armazenamento do Firestore, MAUs do Identity Platform) e avisar antes de qualquer cobrança; se algum recurso exigir Blaze, aprovar antes."
];
function pendingHtml(){return '<div class="admin-wrap"><h1>Área administrativa</h1><p class="lead">Acesso temporariamente indisponível.</p><a class="btn" href="#/inicio">Voltar ao site</a></div>';}
function bindPending() {
  var b = adminRoot().querySelector('[data-act="enter-demo"]');
  if (b) b.addEventListener("click", function () { enterDemo(); });
}
function enterDemo() {
  ADMIN.demo = true; ADMIN.mode = "demo"; ADMIN.tab = "dashboard";
  ADMIN.store = seedStore(); ADMIN.versions = []; ADMIN.audit = [];
  logAudit("demo-inicio", "Painel aberto em modo demonstração local (sem persistência).");
  ADMIN.notice = "Você está no modo demonstração local: nada é salvo e as alterações somem ao recarregar.";
  renderAdmin();
}

/* ---------- 7. Telas de login e MFA (só existem com Firebase) ---------- */
function authHtml(){
var h='<div class="admin-wrap"><h1 class="page-title">Área administrativa</h1><p class="lead">Acesso exclusivo ao administrador.</p>';
if(ADMIN.fbError)h+='<div class="admin-msg err" role="alert">'+esc(ADMIN.fbError)+'</div>';
if(ADMIN.mode==="mfa")h+='<div class="card" style="max-width:560px">'+mfaInnerHtml()+'<div class="cta"><button class="btn" type="button" data-act="auth-cancel">Cancelar e sair</button></div></div>';
else h+='<div class="card" style="max-width:560px"><p>Entre com Google e confirme o segundo fator para acessar o painel.</p><button class="btn primary" type="button" data-act="google-login">Entrar com Google</button></div>';
return h+'<p><a class="back-link" href="#/inicio">Voltar ao portfólio</a></p></div>';
}
function mfaInnerHtml() {
  if (!ADMIN.mfaEnrolled) {
    return "<p><strong>Cadastrar o segundo fator (primeiro acesso):</strong> abra o Google Authenticator, escaneie o QR Code abaixo e digite o código de 6 dígitos.</p>" +
      '<div id="mfa-enroll-box"><p class="note">Gerando a chave TOTP…</p></div>' +
      '<div class="fld"><label for="mfa-code">Código de 6 dígitos do Google Authenticator</label><input id="mfa-code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="000000"></div>' +
      '<div class="cta"><button class="btn primary" type="button" data-act="mfa-enroll-confirm">Confirmar cadastro do 2º fator</button></div>' +
      '<p class="note">Se perder o autenticador, será necessário recuperar o acesso pelo console Firebase. A chave secreta TOTP é exibida apenas durante o cadastro; não a compartilhe.</p>';
  }
  return "<p><strong>Verificar o segundo fator:</strong> digite o código atual do Google Authenticator.</p>" +
    '<div class="fld"><label for="mfa-code">Código de 6 dígitos</label><input id="mfa-code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="000000"></div>' +
    '<div class="cta"><button class="btn primary" type="button" data-act="mfa-verify-confirm">Verificar código</button></div>';
}
function bindAuth() {
  var root = adminRoot();
  var cancel=root.querySelector('[data-act="auth-cancel"]');if(cancel)cancel.addEventListener("click",doLogout);
  var gl = root.querySelector('[data-act="google-login"]');
  if (gl) gl.addEventListener("click", googleLogin);
  var en = root.querySelector('[data-act="mfa-enroll-confirm"]');
  if (en) en.addEventListener("click", confirmTotpEnroll);
  var ve = root.querySelector('[data-act="mfa-verify-confirm"]');
  if (ve) ve.addEventListener("click", confirmTotpVerify);
  if (ADMIN.mode === "mfa" && !ADMIN.mfaEnrolled && ADMIN.user) startTotpEnroll();
}

/* ---------- 8. Dashboard (números derivados dos dados reais) ---------- */
function portfolioOverviewHtml(){
 var s=ADMIN.store,pub=s.articles.filter(a=>a.status==="publicado").length,drafts=s.articles.filter(a=>a.status==="rascunho").length,pending=s.projects.filter(p=>!p.resumo||p.resumo==="pendente").length;
 var stats=[[pub,"Artigos publicados","article","#2563eb"],[drafts,"Rascunhos","article","#d97706"],[s.projects.length,"Projetos","folder","#0f766e"],[s.repos.length,"Repositórios GitHub","code","#6254c7"],[pending,"Projetos em revisão","history","#be5260"],[ADMIN.versions.length,"Versões da sessão","history","#64748b"]];
 return '<div class="pa-dashboard-top"><p>Visão geral dos conteúdos e atividades administrativas.</p><button class="btn primary" data-act="article-new-dashboard" type="button">+ Novo artigo</button></div><div class="pa-kpis">'+stats.map(x=>'<div class="pa-kpi" style="--kpi:'+x[3]+'"><span>'+x[1]+'</span>'+adminIcon(x[2])+'<strong>'+x[0]+'</strong><small>Dados do catálogo carregado</small></div>').join("")+'</div><div class="pa-charts"><section class="card pa-panel"><div class="pa-panel-head"><h3>Distribuição do portfólio</h3><small>Projetos por situação</small></div><div class="pa-chart" id="pa-project-chart" aria-label="Projetos por situação"></div><div class="pa-chart-fallback">'+Object.entries(s.projects.reduce((r,x)=>(r[x.situacao]=(r[x.situacao]||0)+1,r),{})).map(x=>'<p>'+esc(x[0])+': '+x[1]+'</p>').join("")+'</div></section><section class="card pa-panel"><div class="pa-panel-head"><h3>Publicações</h3><small>Artigos por situação editorial</small></div><div class="pa-chart" id="pa-article-chart" aria-label="Artigos publicados e rascunhos"></div><div class="pa-chart-fallback"><p>Publicados: '+pub+' · Rascunhos: '+drafts+'</p></div></section></div><div class="pa-charts"><section class="card pa-panel"><div class="pa-panel-head"><h3>Ações rápidas</h3></div><div class="pa-quick"><button class="btn" data-tab="artigos">Gerenciar artigos</button><button class="btn" data-tab="projetos">Gerenciar projetos</button><button class="btn" data-tab="midia">Biblioteca de mídia</button><button class="btn" data-tab="indicadores">Atualizar indicadores</button></div></section><section class="card pa-panel"><div class="pa-panel-head"><h3>Últimas alterações</h3><small>Nesta sessão</small></div>'+(ADMIN.versions.length?ADMIN.versions.slice(0,5).map(x=>'<p>'+esc(x.resumo)+'</p>').join(""):'<p class="note">Nenhuma alteração registrada nesta sessão.</p>')+'</section></div>';
}

/* ---------- 9. Módulos ---------- */
function moduleHtml(tab) {
  switch (tab) {
    case "dashboard": return dashboardHtml();
    case "paginas": return pagesAdminHtml();
    case "analytics": return analyticsAdminHtml();
    case "artigos": return articlesHtml();
    case "projetos": return projectsHtml();
    case "github": return githubHtml();
    case "perfil": return profileHtml();
    case "experiencia": return experienceHtml();
    case "formacao": return educationHtml();
    case "contatos": return contactsHtml();
    case "solicitacoes": return requestsHtml();
    case "quote-access": return quoteAccessHtml();
    case "midia": return mediaHtml();
    case "indicadores": return indicatorsHtml();
    case "comparacoes": return comparisonsHtml();
    case "importar": return importExportHtml();
    case "versoes": return versionsHtml();
    case "config": return settingsHtml();
    default: return dashboardHtml();
  }
}
function sectionHead(t, d, extra) {
  return '<section class="blk" style="padding-top:0"><div class="sec-head"><h2>' + esc(t) + "</h2><p>" + esc(d) + "</p></div>" + (extra || "") + "</section>";
}
function actionBtns(id, extra) {
  return '<div class="rowbtns"><button class="btn sm" type="button" data-edit="' + esc(id) + '">Editar</button>' +
    '<button class="btn sm" type="button" data-dup="' + esc(id) + '">Duplicar</button>' +
    (extra || "") +
    '<button class="btn sm danger" type="button" data-del="' + esc(id) + '">Excluir</button></div>';
}
/* ----- Artigos ----- */
function articlesHtml() {
  if(!ADMIN.gitEditorialReady)return sectionHead("Artigos","Não foi possível carregar o catálogo editorial: "+(ADMIN.editorialError||"recarregue o painel."),'<a class="btn" href="/#/admin">Voltar ao painel</a>');
  var s = ADMIN.store;
  if (ADMIN.editing && ADMIN.editing.collection === "articles") return articleFormHtml(ADMIN.editing.id);
  if (ADMIN.preview) {
    var a = s.articles.find(function (x) { return x.id === ADMIN.preview; });
    if (a) return sectionHead("Pré-visualização — " + a.titulo, "Pré-visualização do artigo (conteúdo sanitizado antes de renderizar).", '<div class="admin-preview"><span class="tag">' + esc(a.categoria) + '</span><h3>' + esc(a.titulo) + "</h3><p class=\"lead\">" + esc(a.subtitulo || a.resumo) + "</p><p class=\"note\">" + esc(a.categoria) + " · " + (a.leitura_min || "—") + " min de leitura · Autor: " + esc(a.autor) + " · Status: " + esc(a.status) + "</p><hr>" + articleBody(a) + '</div><div class="cta"><button class="btn" type="button" data-act="preview-close">Voltar à lista</button></div>');
    ADMIN.preview = null;
  }
  var q = (ADMIN.articleQ || "").toLowerCase();
  var rows = s.articles.filter(function (a) { return (!ADMIN.articleStatus||a.status===ADMIN.articleStatus)&&(!q || (a.titulo + " " + a.categoria + " " + (a.tags || []).join(" ")).toLowerCase().indexOf(q) >= 0); });
  var h = articleBudgetHtml()+sectionHead("Artigos", "Criar, editar, excluir, duplicar, salvar rascunho, pré-visualizar, publicar, despublicar, tags e categorias. Os 15 artigos sugeridos começam como rascunhos para revisão — nada é publicado sem aprovação.",
    '<div class="cta" style="margin-top:0"><button class="btn primary" type="button" data-act="article-new">+ Novo artigo</button></div>' +
    '<div class="pa-filter-row"><div class="fld admin-search"><label for="aq">Buscar por título, categoria ou tag</label><input id="aq" value="' + esc(ADMIN.articleQ || "") + '" placeholder="Buscar…"></div><div class="fld"><label for="pa-article-status">Status</label><select id="pa-article-status"><option value="">Todos</option><option value="publicado" '+(ADMIN.articleStatus==="publicado"?"selected":"")+'>Publicados</option><option value="rascunho" '+(ADMIN.articleStatus==="rascunho"?"selected":"")+'>Rascunhos</option></select></div></div>');
  h += '<div class="card" style="padding:0;overflow-x:auto"><table class="admin-table"><thead><tr><th>Título</th><th>Categoria</th><th>Tags</th><th>Status</th><th>Atualização</th><th>Ações</th></tr></thead><tbody>' +
    rows.map(function (a) {
      return "<tr><td><strong>" + esc(a.titulo) + "</strong><br><span class=\"note\">/" + esc(a.slug) + "</span></td><td>" + esc(a.categoria) + "</td><td>" + esc((a.tags || []).join(", ")) + "</td><td><span class=\"pill " + (a.status === "publicado" ? "pub" : "draft") + "\">" + esc(a.status) + "</span>" + (a.revisao ? ' <span class="pill">revisão</span>' : "") + "</td><td>"+esc(a.atualizado_em||"—")+"</td><td>" +
        '<div class="rowbtns"><button class="btn sm" type="button" data-preview="' + esc(a.id) + '">Pré-visualizar</button>' +
        (a.status === "publicado"
          ? '<button class="btn sm" type="button" data-unpub="' + esc(a.id) + '">Despublicar</button>'
          : '<button class="btn sm" type="button" data-pub="' + esc(a.id) + '">Publicar</button>') +
        actionBtns(a.id) + "</div></td></tr>";
    }).join("") + "</tbody></table></div><p class=\"note\">" + rows.length + " de " + s.articles.length + " artigos.</p>";
  return h;
}
function articleFormHtml(id){
 var v=ADMIN.recoverArticle||(id?ADMIN.store.articles.find(x=>x.id===id):null);v=v||{titulo:"",subtitulo:"",slug:"",categoria:"Engenharia de Software",tags:[],status:"rascunho",resumo:"",conteudo:"",leitura_min:0};
 return '<form id="article-form" class="pa-editor-form" onsubmit="return false"><div class="pa-editor-top"><div><h2>'+(id?"Editar artigo":"Novo artigo")+'</h2><p class="note">Escreva, revise e publique com controle editorial.</p></div><div class="rowbtns"><button class="btn" type="button" id="pa-preview-current">Prévia</button><button class="btn" type="button" data-act="article-cancel">Voltar</button><button class="btn primary" type="button" data-act="article-save" data-id="'+esc(v.id||"")+'">Salvar alterações</button></div></div><div class="pa-editor-grid"><section class="card pa-writing"><div class="fld"><label for="af-titulo">Título do artigo *</label><input id="af-titulo" class="pa-article-title" maxlength="140" placeholder="Título do seu artigo" value="'+esc(v.titulo)+'"></div><div class="fld"><label for="af-sub">Subtítulo</label><input id="af-sub" maxlength="200" placeholder="Uma breve introdução" value="'+esc(v.subtitulo)+'"></div><div class="fld"><label for="af-conteudo">Conteúdo</label><textarea id="af-conteudo" rows="16">'+esc(v.conteudo||"")+'</textarea><div id="pa-rich-editor" hidden></div><p class="note" id="pa-editor-info">Carregando editor de texto…</p><div class="rowbtns"><button class="btn sm" type="button" id="pa-insert-image" disabled>Inserir imagem por URL</button><button class="btn sm" type="button" id="pa-insert-divider" disabled>Inserir separador</button><button class="btn sm" type="button" id="pa-insert-video" disabled>Inserir vídeo (YouTube)</button></div></div><div id="pa-live-preview" hidden></div></section><aside class="pa-editor-settings"><section class="card"><h3>Publicação</h3><div class="fld"><label for="af-status">Status</label><select id="af-status"><option value="rascunho"'+(v.status==="rascunho"?" selected":"")+'>Rascunho</option><option value="publicado"'+(v.status==="publicado"?" selected":"")+'>Publicado</option></select></div><div class="fld"><label for="af-slug">Slug / endereço</label><input id="af-slug" maxlength="100" value="'+esc(v.slug||"")+'"></div><div class="fld"><label for="af-date">Data de publicação</label><input type="date" id="af-date" value="'+esc(v.publicado_em||"")+'"></div><div class="fld"><label for="af-mins">Tempo de leitura (min, 0 = automático)</label><input id="af-mins" type="number" min="0" max="120" value="'+esc(v.leitura_min||0)+'"></div></section><section class="card"><h3>Organização</h3><div class="fld"><label for="af-cat">Categoria</label><input id="af-cat" list="af-cats" maxlength="60" value="'+esc(v.categoria)+'"><datalist id="af-cats">'+uniq(ADMIN.store.articles.map(x=>x.categoria)).map(x=>'<option value="'+esc(x)+'">').join("")+'</datalist></div><div class="fld"><label for="af-tags">Tags (vírgula)</label><input id="af-tags" maxlength="200" value="'+esc((v.tags||[]).join(", "))+'"></div><div class="fld"><label for="af-cover">Capa (URL HTTPS)</label><input id="af-cover" type="url" value="'+esc(v.capa||"")+'"></div><div class="fld"><label for="af-alt">Descrição acessível da capa</label><input id="af-alt" maxlength="200" value="'+esc(v.capa_alt||"")+'"></div></section><section class="card"><h3>SEO e resumo</h3><div class="fld"><label for="af-resumo">Resumo</label><textarea id="af-resumo" maxlength="500">'+esc(v.resumo||"")+'</textarea></div><div class="fld"><label for="af-seo-title">Título SEO</label><input id="af-seo-title" maxlength="70" value="'+esc(v.seo_titulo||"")+'"></div><div class="fld"><label for="af-seo-desc">Descrição SEO</label><textarea id="af-seo-desc" maxlength="160">'+esc(v.seo_descricao||"")+'</textarea></div></section></aside></div></form>';
}
async function saveArticle(id){
 if(!reqWrite())return;
 var title=val("af-titulo").trim(),slug=slugify(val("af-slug")||title),status=val("af-status");
 function error(m){var f=document.getElementById("pa-editor-info");if(f)f.textContent=m;adminNotify(m,"error");}
 if(!title||!slug)return error("Informe um título válido.");
 if(ADMIN.store.articles.some(x=>(x.slug===slug||(!id&&x.id===slug))&&x.id!==id))return error("Slug já utilizado.");
 var raw=document.getElementById("af-conteudo");var old=ADMIN.store.articles.find(x=>x.id===id)||{};var rich=window.paQuill?sanitizeArticleHtml(window.paQuill.getSemanticHTML()):(raw.dataset.originalHtml?sanitizeArticleHtml(raw.dataset.originalHtml):sanitizeArticleHtml(mdLite(raw.value)));
 var plain=articlePlainText(rich),cover=val("af-cover").trim();
 if(cover&&!articleImageUrl(cover))return error("Informe uma URL HTTPS válida para a capa.");
 if(status==="publicado"&&!plain.trim())return error("Escreva o conteúdo antes de publicar.");
 if(status==="publicado"&&!await adminConfirm("Publicar as alterações deste artigo no site público?"))return;
 if(window.paQuill&&!ADMIN.editorBodyDirty&&old.conteudo_html)rich=sanitizeArticleHtml(old.conteudo_html);plain=articlePlainText(rich);
 var data={...old,id:id||slug,titulo:title,slug,subtitulo:val("af-sub").trim(),categoria:val("af-cat").trim()||"Engenharia de Software",tags:val("af-tags").split(",").map(x=>x.trim()).filter(Boolean).slice(0,12),status,resumo:val("af-resumo").trim(),conteudo:plain,conteudo_html:rich,formato:"html",capa:cover,capa_alt:val("af-alt").trim(),seo_titulo:val("af-seo-title").trim(),seo_descricao:val("af-seo-desc").trim(),publicado_em:val("af-date")||(status==="publicado"?(old.publicado_em||todayISO()):(old.publicado_em||"")),leitura_min:Math.max(1,Math.min(120,valNum("af-mins",0)||Math.ceil(plain.trim().split(/\s+/).length/220))),autor:"Jhonathan Ribeiro",atualizado_em:todayISO(),revisao:status==="rascunho"};
 if(window.paQuill&&!ADMIN.editorBodyDirty&&(old.conteudo_html||old.conteudo)){data.conteudo_html=articleBody(old);data.conteudo=articlePlainText(data.conteudo_html);}
 try{await saveGitEditorial(data,old);}catch(e){error(e.message||String(e));}
}
/* ----- Projetos ----- */
function projectsHtml() {
  var s = ADMIN.store;
  if (ADMIN.editing && ADMIN.editing.collection === "projects") return projectFormHtml(ADMIN.editing.id);
  var q = (ADMIN.projectQ || "").toLowerCase();
  var sit = ADMIN.projectSit || "";
  var rows = s.projects.filter(function (p) {
    if (sit && p.situacao !== sit) return false;
    if (q && (p.nome + " " + p.categoria + " " + (p.tecnologias || []).join(" ") + " " + (p.area || "")).toLowerCase().indexOf(q) < 0) return false;
    return true;
  });
  var h = sectionHead("Projetos — catálogo de " + s.projects.length, "Cadastrar, editar descrições, imagens, status, indicadores, tecnologias, destaques e estudos de caso. Inclui os 86 projetos, módulos do CooperSoft, roadmap, situações, entregáveis, dashboards e relatórios.",
    '<div class="cta" style="margin-top:0"><button class="btn primary" type="button" data-act="project-new">+ Novo projeto</button></div>' +
    '<div class="admin-grid2"><div class="fld"><label for="pq">Buscar por nome, categoria, tecnologia ou área</label><input id="pq" value="' + esc(ADMIN.projectQ || "") + '" placeholder="Buscar…"></div>' +
    '<div class="fld"><label for="psit">Situação</label><select id="psit"><option value="">Todas</option>' + SITUACOES.map(function (x) { return '<option value="' + esc(x) + '"' + (sit === x ? " selected" : "") + ">" + esc(x) + "</option>"; }).join("") + "</select></div></div>");
  h += '<div class="card" style="padding:0;overflow-x:auto"><table class="admin-table"><thead><tr><th>Projeto</th><th>Categoria</th><th>Situação</th><th>Tecnologias</th><th>Ações</th></tr></thead><tbody>' +
    rows.map(function (p) {
      return "<tr><td><strong>" + esc(p.nome) + "</strong>" + (p.destaque ? ' <span class="pill pub">destaque</span>' : "") + "<br><span class=\"note\">/" + esc(p.slug) + (p.epic ? " · EPIC " + esc(p.epic) : "") + "</span></td><td>" + esc(p.categoria) + "</td><td>" + esc(p.situacao) + "</td><td>" + esc((p.tecnologias || []).slice(0, 4).join(", ")) + "</td><td>" + actionBtns(p.id) + "</td></tr>";
    }).join("") + "</tbody></table></div><p class=\"note\">" + rows.length + " de " + s.projects.length + " projetos exibidos.</p>";
  return h;
}
function projectFormHtml(id) {
  var p = id ? ADMIN.store.projects.find(function (x) { return x.id === id; }) : null;
  var v = p || { nome: "", slug: "", categoria: "Ecossistema CooperSoft", situacao: "Planejado", origem: "corporativa", resumo: "", detalhes: "", tecnologias: [], area: "", tipo: "", projeto_principal: "", destaque: false, visivel: true, epic: "", escopo: "", resultado: "" };
  return sectionHead(p ? "Editar projeto" : "Novo projeto", "Campos sem informação confirmada devem ficar vazios ou sinalizados como pendentes — não crie textos fictícios para preencher.",
    '<form class="admin-form" id="project-form" onsubmit="return false">' +
    '<div class="admin-grid2"><div class="fld"><label for="pf-nome">Nome *</label><input id="pf-nome" maxlength="120" required value="' + esc(v.nome) + '"></div>' +
    '<div class="fld"><label for="pf-slug">Slug *</label><input id="pf-slug" maxlength="100" value="' + esc(v.slug || slugify(v.nome)) + '"></div></div>' +
    '<div class="admin-grid2"><div class="fld"><label for="pf-cat">Categoria</label><input id="pf-cat" maxlength="80" value="' + esc(v.categoria) + '"></div>' +
    '<div class="fld"><label for="pf-sit">Situação</label><select id="pf-sit">' + SITUACOES.map(function (x) { return '<option value="' + esc(x) + '"' + (v.situacao === x ? " selected" : "") + ">" + esc(x) + "</option>"; }).join("") + "</select></div></div>" +
    '<div class="admin-grid2"><div class="fld"><label for="pf-origem">Origem</label><select id="pf-origem"><option value="corporativa"' + (v.origem === "corporativa" ? " selected" : "") + '>Corporativa</option><option value="academica"' + (v.origem === "academica" ? " selected" : "") + '>Acadêmica</option><option value="pessoal"' + (v.origem === "pessoal" ? " selected" : "") + ">Pessoal / Open Source</option></select></div>" +
    '<div class="fld"><label for="pf-principal">Projeto principal</label><input id="pf-principal" maxlength="80" value="' + esc(v.projeto_principal) + '"></div></div>' +
    '<div class="admin-grid2"><div class="fld"><label for="pf-capa">Capa do estudo de caso (URL HTTPS)</label><input id="pf-capa" value="' + esc(v.capa||"") + '"></div><div class="fld"><label for="pf-capa-alt">Texto alternativo da capa</label><input id="pf-capa-alt" value="' + esc(v.capa_alt||"") + '"></div></div>' +
    '<div class="fld"><label for="pf-resumo">Resumo</label><textarea id="pf-resumo" maxlength="600">' + esc(v.resumo) + "</textarea></div>" +
    '<div class="fld pa-writing jr-project-writing"><label for="pf-detalhes">Conteúdo do estudo de caso</label><textarea id="pf-detalhes" style="min-height:160px">' + esc(v.detalhes) + '</textarea><div id="jr-project-rich" hidden></div><div class="mt-3" id="jr-project-tools"></div></div>' +
    '<div class="admin-grid2"><div class="fld"><label for="pf-tec">Tecnologias (separadas por vírgula)</label><input id="pf-tec" maxlength="300" value="' + esc((v.tecnologias || []).join(", ")) + '"></div>' +
    '<div class="fld"><label for="pf-area">Área de aplicação</label><input id="pf-area" maxlength="80" value="' + esc(v.area) + '"></div></div>' +
    '<div class="admin-grid2"><div class="fld"><label for="pf-tipo">Tipo de solução</label><input id="pf-tipo" maxlength="80" value="' + esc(v.tipo) + '"></div>' +
    '<div class="fld"><label for="pf-epic">EPIC</label><input id="pf-epic" maxlength="20" value="' + esc(v.epic) + '"></div></div>' +
    '<div class="fld"><label for="pf-escopo">Escopo</label><textarea id="pf-escopo">' + esc(v.escopo) + "</textarea></div>" +
    '<div class="fld"><label for="pf-resultado">Resultado esperado</label><textarea id="pf-resultado">' + esc(v.resultado) + "</textarea></div>" +
    '<div class="fld"><label><input type="checkbox" id="pf-destaque"' + (v.destaque ? " checked" : "") + '> Projeto em destaque</label><label><input type="checkbox" id="pf-visivel"' + (v.visivel !== false ? " checked" : "") + '> Visível no site público</label></div>' +
    '<div class="cta"><button class="btn primary" type="button" data-act="project-save" data-id="' + esc(v.id || "") + '">Salvar projeto</button>' +
    '<button class="btn" type="button" data-act="project-cancel">Cancelar</button></div></form>');
}
function saveProject(id) {
  if (!reqWrite()) return;
  if(window.jrProjectQuill){document.getElementById("pf-detalhes").value=window.jrProjectQuill.getText().trim();}
  var nome = val("pf-nome").trim();
  if (!nome) { adminNotify("O nome do projeto é obrigatório."); document.getElementById("pf-nome")?.focus(); return; }
  var slug = slugify(val("pf-slug") || nome); if(ADMIN.store.projects.some(x=>x.slug===slug&&x.id!==id)){adminNotify("Slug já utilizado.");document.getElementById("pf-slug")?.focus();return;}
  var data = { nome: nome, slug: slug, categoria: val("pf-cat").trim() || "Ecossistema CooperSoft", situacao: val("pf-sit"), origem: val("pf-origem"), resumo: val("pf-resumo").trim(), detalhes: val("pf-detalhes").trim(), conteudo_html:jrProjectContent(), capa: articleImageUrl(val("pf-capa").trim())||"", capa_alt: val("pf-capa-alt").trim(), tecnologias: val("pf-tec").split(",").map(function (t) { return t.trim(); }).filter(Boolean).slice(0, 20), area: val("pf-area").trim(), tipo: val("pf-tipo").trim(), projeto_principal: val("pf-principal").trim(), destaque: !!document.getElementById("pf-destaque").checked, visivel: !!document.getElementById("pf-visivel").checked, epic: val("pf-epic").trim(), escopo: val("pf-escopo").trim(), resultado: val("pf-resultado").trim(), atualizado_em: todayISO() };
  var s = ADMIN.store;
  if (id) {
    var p = s.projects.find(function (x) { return x.id === id; });
    if (p) { Object.keys(data).forEach(function (k) { p[k] = data[k]; }); logVersion("projects", id, "Projeto atualizado: " + nome); logAudit("projeto-editar", nome); }
  } else {
    data.id = slug; s.projects.unshift(data); logVersion("projects", slug, "Projeto criado: " + nome); logAudit("projeto-criar", nome);
  }
  ADMIN.editorDirty=false; ADMIN.editing = null; ADMIN.notice = "Projeto salvo" + (ADMIN.demo ? " (somente nesta demonstração)." : ".");
  persist("projects", data.id, data); renderAdmin();
}
/* ----- GitHub ----- */
function githubHtml() {
  var s = ADMIN.store;
  var q = (ADMIN.ghQ || "").toLowerCase();
  var rows = s.repos.filter(function (r) { return !q || (r.nome + " " + r.categoria + " " + (r.linguagem || "")).toLowerCase().indexOf(q) >= 0; });
  return sectionHead("Projetos públicos do GitHub — " + s.repos.length + " repositórios", "Sincronização periódica via API pública (snapshot de 08/12/2026). Aqui você oculta projetos do site público, marca destaques e atribui descrições profissionais personalizadas. Personalizações manuais são preservadas na sincronização. Nenhum token do GitHub é usado no frontend.",
    '<div class="fld admin-search"><label for="gq">Buscar repositório</label><input id="gq" value="' + esc(ADMIN.ghQ || "") + '" placeholder="Buscar por nome, categoria ou linguagem…"></div>') +
    '<div class="card" style="padding:0;overflow-x:auto"><table class="admin-table"><thead><tr><th>Repositório</th><th>Categoria / Tipo</th><th>Linguagem</th><th>★ / Forks</th><th>Visível</th><th>Destaque</th><th>Descrição personalizada</th></tr></thead><tbody>' +
    rows.map(function (r) {
      return "<tr><td><strong>" + esc(r.nome) + "</strong><br><span class=\"note\">" + esc(r.descricao_personalizada || r.descricao || r.finalidade || "Descrição pendente.") + "</span></td><td>" + esc(r.categoria) + " · " + esc(r.tipo) + "</td><td>" + esc(r.linguagem || "—") + "</td><td>★ " + r.stars + " / " + r.forks + "</td>" +
        '<td><button class="btn sm" type="button" data-gh-vis="' + esc(r.nome) + '">' + (r.visivel ? "Ocultar" : "Exibir") + '</button></td>' +
        '<td><button class="btn sm" type="button" data-gh-star="' + esc(r.nome) + '">' + (r.destaque ? "★ Sim" : "Marcar") + '</button></td>' +
        '<td><button class="btn sm" type="button" data-gh-desc="' + esc(r.nome) + '">Editar</button></td></tr>';
    }).join("") + "</tbody></table></div><p class=\"note\">" + rows.length + " de " + s.repos.length + " repositórios. Identificadores estáveis do GitHub; cache para evitar excesso de requisições. A sincronização automática (GitHub Actions, sem token no frontend) é um passo de deploy, não deste painel.</p>";
}
/* ----- Perfil / Experiência / Formação / Contatos ----- */
function profileHtml(){
var p=ADMIN.store.profile;return sectionHead("Perfil profissional","Atualize o perfil público e a fotografia da sidebar.",'<form class="admin-form" onsubmit="return false"><div class="pa-profile-grid"><section class="card"><h3>Fotografia da sidebar</h3><div class="pa-photo-editor"><canvas id="pa-avatar-preview" width="320" height="320" aria-label="Prévia da fotografia"></canvas><div class="fld"><label for="pr-file">Selecionar fotografia</label><input type="file" id="pr-file" accept="image/jpeg,image/png,image/webp"><small>O arquivo será recortado e comprimido no navegador; não exige Cloud Storage.</small></div><div class="fld"><label for="pr-foto">Ou URL pública (HTTPS)</label><input id="pr-foto" maxlength="500" value="'+esc((p.foto||"").startsWith("data:")?"":p.foto==="/assets/profile.png"?"/assets/profile-cropped.svg":p.foto||"")+'"><button type="button" class="btn" id="pr-load-url">Carregar URL</button></div><label>Zoom <input type="range" id="pr-zoom" min="1" max="2.5" step=".02" value="1"></label><label>Posição horizontal <input type="range" id="pr-x" min="-1" max="1" step=".02" value="0"></label><label>Posição vertical <input type="range" id="pr-y" min="-1" max="1" step=".02" value="0"></label><p class="note" id="pr-photo-status">A prévia mostra o enquadramento final.</p></div></section><section class="card"><h3>Identidade pública</h3><div class="fld"><label for="pr-nome">Nome</label><input id="pr-nome" maxlength="80" value="'+esc(p.nome)+'"></div><div class="fld"><label for="pr-titulo">Título profissional</label><input id="pr-titulo" maxlength="160" value="'+esc(p.titulo)+'"></div><div class="fld"><label for="pr-special">Especialidades na sidebar</label><textarea id="pr-special" maxlength="220">'+esc(p.especialidades??"Engenharia de Software · Arquitetura de Sistemas · Liderança Técnica · IA Aplicada")+'</textarea></div><div class="fld"><label for="pr-loc">Localização</label><input id="pr-loc" maxlength="100" value="'+esc(p.localizacao)+'"></div><div class="fld"><label for="pr-lang-short">Idiomas na sidebar</label><input id="pr-lang-short" maxlength="120" value="'+esc(p.idiomas_sidebar??"PT nativo · EN básico · ES básico")+'"></div><div class="fld"><label for="pr-bio">Biografia</label><textarea id="pr-bio">'+esc(p.bio)+'</textarea></div><div class="fld"><label for="pr-resumo">Resumo profissional</label><textarea id="pr-resumo">'+esc(p.resumo)+'</textarea></div><div class="fld"><label for="pr-comp">Competências (uma por linha)</label><textarea id="pr-comp">'+esc((p.competencias||[]).join("\n"))+'</textarea></div><div class="fld"><label for="pr-idiomas">Idiomas (Idioma — Nível, um por linha)</label><textarea id="pr-idiomas">'+esc((p.idiomas||[]).map(i=>i.idioma+" — "+i.nivel).join("\n"))+'</textarea></div></section></div><div class="cta"><button class="btn primary" data-act="profile-save" type="button">Salvar perfil e fotografia</button></div></form>');}
function experienceHtml() {
  var list = ADMIN.store.experiences;
  return sectionHead("Experiência", "Empresas, cargos, períodos, descrições, responsabilidades e conquistas.",
    '<div class="cta" style="margin-top:0"><button class="btn primary" type="button" data-act="exp-new">+ Nova experiência</button></div>') +
    list.map(function (e) {
      return '<div class="card" style="margin-bottom:12px"><h3 style="margin:0 0 4px">' + esc(e.cargo) + '</h3><p class="note">' + esc(e.empresa) + " · " + esc(e.periodo) + "</p><p>" + esc(e.descricao) + '</p><div class="rowbtns"><button class="btn sm" type="button" data-exp-edit="' + esc(e.id) + '">Editar</button><button class="btn sm danger" type="button" data-exp-del="' + esc(e.id) + '">Excluir</button></div>' +
        (ADMIN.editing && ADMIN.editing.collection === "experiences" && ADMIN.editing.id === e.id ? expFormHtml(e) : "") + "</div>";
    }).join("") + (ADMIN.editing && ADMIN.editing.collection === "experiences" && !ADMIN.editing.id ? expFormHtml(null) : "");
}
function expFormHtml(e) {
  var v = e || { empresa: "", cargo: "", periodo: "", descricao: "" };
  return '<form class="admin-form" style="margin-top:14px" onsubmit="return false">' +
    '<div class="admin-grid2"><div class="fld"><label for="ex-empresa">Empresa</label><input id="ex-empresa" maxlength="80" value="' + esc(v.empresa) + '"></div>' +
    '<div class="fld"><label for="ex-cargo">Cargo</label><input id="ex-cargo" maxlength="100" value="' + esc(v.cargo) + '"></div></div>' +
    '<div class="fld"><label for="ex-periodo">Período</label><input id="ex-periodo" maxlength="40" value="' + esc(v.periodo) + '"></div>' +
    '<div class="fld"><label for="ex-desc">Descrição / responsabilidades</label><textarea id="ex-desc">' + esc(v.descricao) + "</textarea></div>" +
    '<div class="cta"><button class="btn primary" type="button" data-act="exp-save" data-id="' + esc(v.id || "") + '">Salvar</button><button class="btn" type="button" data-act="exp-cancel">Cancelar</button></div></form>';
}
function educationHtml() {
  var list = ADMIN.store.education;
  return sectionHead("Formação", "Cursos, graduação, pós-graduação, certificações, pesquisa, instituições e reconhecimentos.",
    '<div class="cta" style="margin-top:0"><button class="btn primary" type="button" data-act="edu-new">+ Nova formação</button></div>') +
    list.map(function (e) {
      return '<div class="card" style="margin-bottom:12px"><h3 style="margin:0 0 4px">' + esc(e.curso) + '</h3><p class="note">' + esc(e.instituicao) + " · " + esc(e.periodo) + "</p><p>" + esc(e.descricao) + '</p><div class="rowbtns"><button class="btn sm" type="button" data-edu-edit="' + esc(e.id) + '">Editar</button><button class="btn sm danger" type="button" data-edu-del="' + esc(e.id) + '">Excluir</button></div>' +
        (ADMIN.editing && ADMIN.editing.collection === "education" && ADMIN.editing.id === e.id ? eduFormHtml(e) : "") + "</div>";
    }).join("") + (ADMIN.editing && ADMIN.editing.collection === "education" && !ADMIN.editing.id ? eduFormHtml(null) : "");
}
function eduFormHtml(e) {
  var v = e || { curso: "", instituicao: "", periodo: "", descricao: "" };
  return '<form class="admin-form" style="margin-top:14px" onsubmit="return false">' +
    '<div class="fld"><label for="ed-curso">Curso / título</label><input id="ed-curso" maxlength="140" value="' + esc(v.curso) + '"></div>' +
    '<div class="admin-grid2"><div class="fld"><label for="ed-inst">Instituição</label><input id="ed-inst" maxlength="100" value="' + esc(v.instituicao) + '"></div>' +
    '<div class="fld"><label for="ed-periodo">Período</label><input id="ed-periodo" maxlength="40" value="' + esc(v.periodo) + '"></div></div>' +
    '<div class="fld"><label for="ed-desc">Descrição</label><textarea id="ed-desc">' + esc(v.descricao) + "</textarea></div>" +
    '<div class="cta"><button class="btn primary" type="button" data-act="edu-save" data-id="' + esc(v.id || "") + '">Salvar</button><button class="btn" type="button" data-act="edu-cancel">Cancelar</button></div></form>';
}
function contactsHtml() {
  var list = ADMIN.store.contacts;
  return sectionHead("Contatos", "E-mail público, LinkedIn, GitHub, Kaggle e outros canais autorizados. O e-mail privado de autenticação administrativa nunca é usado como contato público automaticamente.",
    '<div class="cta" style="margin-top:0"><button class="btn primary" type="button" data-act="ct-new">+ Novo contato</button></div>') +
    list.map(function (c) {
      return '<div class="card" style="margin-bottom:12px"><h3 style="margin:0 0 4px">' + esc(c.canal) + '</h3><p>' + esc(c.valor) + ' ' + (c.visivel ? '<span class="pill pub">público</span>' : '<span class="pill">oculto</span>') + '</p><div class="rowbtns"><button class="btn sm" type="button" data-ct-edit="' + esc(c.id) + '">Editar</button><button class="btn sm danger" type="button" data-ct-del="' + esc(c.id) + '">Excluir</button></div>' +
        (ADMIN.editing && ADMIN.editing.collection === "contacts" && ADMIN.editing.id === c.id ? ctFormHtml(c) : "") + "</div>";
    }).join("") + (ADMIN.editing && ADMIN.editing.collection === "contacts" && !ADMIN.editing.id ? ctFormHtml(null) : "");
}
function ctFormHtml(c) {
  var v = c || { canal: "", valor: "", visivel: true };
  return '<form class="admin-form" style="margin-top:14px" onsubmit="return false">' +
    '<div class="admin-grid2"><div class="fld"><label for="ct-canal">Canal</label><input id="ct-canal" maxlength="60" value="' + esc(v.canal) + '"></div>' +
    '<div class="fld"><label for="ct-valor">Valor / URL</label><input id="ct-valor" maxlength="200" value="' + esc(v.valor) + '"></div></div>' +
    '<div class="fld"><label><input type="checkbox" id="ct-visivel"' + (v.visivel !== false ? " checked" : "") + '> Visível no site público</label></div>' +
    '<div class="cta"><button class="btn primary" type="button" data-act="ct-save" data-id="' + esc(v.id || "") + '">Salvar</button><button class="btn" type="button" data-act="ct-cancel">Cancelar</button></div></form>';
}

/* ----- Biblioteca de mídia ----- */
function mediaHtml() {
  var list = ADMIN.store.media;
  return sectionHead("Biblioteca de mídia", "Registre imagens e vídeos públicos por URL sem usar Cloud Storage. Upload direto depende do Blaze. Upload de imagens e documentos, organização, texto alternativo e controle de publicação. Tipos permitidos: imagens JPEG, PNG, WebP e GIF (máx. " + UPLOAD_MAX_IMAGE_MB + " MB) e PDF (máx. " + UPLOAD_MAX_DOC_MB + " MB). SVG não é permitido (risco de script embutido).",
    mediaUrlHtml()+'<div class="card"><div class="fld"><label for="media-file">Enviar arquivo (requer Blaze)</label><input id="media-file" type="file" accept="image/jpeg,image/png,image/webp,image/gif,application/pdf"></div>' +
    '<div class="admin-grid2"><div class="fld"><label for="media-alt">Texto alternativo (acessibilidade)</label><input id="media-alt" maxlength="200" placeholder="Descreva a imagem…"></div>' +
    '<div class="fld"><label for="media-pub">Publicação</label><select id="media-pub"><option value="publico">Público</option><option value="privado">Privado (sem URL pública)</option></select></div></div>' +
    '<div class="cta"><button class="btn primary" type="button" data-act="media-upload">Enviar</button></div>' +
    '<p class="note">No Spark, utilize o cadastro por URL acima. O Cloud Storage exige Blaze; não é habilitado automaticamente.</p></div>') +
    (list.length ? '<div class="grid2" style="margin-top:16px">' + list.map(function (m) {
      return '<div class="card"><h3 style="margin:0 0 4px;font-size:16px">' + esc(m.nome) + '</h3><p class="note">' + esc(m.tipo) + " · " + (m.tamanho_kb >= 1024 ? (m.tamanho_kb / 1024).toFixed(1) + " MB" : m.tamanho_kb + " KB") + " · " + esc(m.visibilidade) + "</p><p>" + esc(m.alt || "Sem texto alternativo.") + '</p>'+(m.url?'<p><a target="_blank" rel="noopener noreferrer" href="'+esc(articleImageUrl(m.url))+'">Abrir mídia ↗</a></p>':"")+'<div class="rowbtns"><button class="btn sm" type="button" data-media-del="' + esc(m.id) + '">Excluir</button></div></div>';
    }).join("") + "</div>" : '<p class="note" style="margin-top:14px">Nenhum arquivo enviado ainda.</p>');
}
async function handleMediaUpload() {
  if (!reqWrite()) return;
  if(!await adminConfirm("O envio direto exige Cloud Storage no plano Blaze. Se você continua no Spark, cancele e cadastre uma URL pública. Prosseguir com a tentativa de upload?"))return;
  var input = document.getElementById("media-file");
  var file = input && input.files ? input.files[0] : null;
  if (!file) { ADMIN.notice = "Escolha um arquivo para enviar."; renderAdmin(); return; }
  var isImg = UPLOAD_IMAGE_TYPES.indexOf(file.type) >= 0;
  var isDoc = UPLOAD_DOC_TYPES.indexOf(file.type) >= 0;
  if (!isImg && !isDoc) { ADMIN.notice = "Tipo de arquivo não permitido: " + file.type + ". Permitidos: JPEG, PNG, WebP, GIF e PDF."; renderAdmin(); return; }
  var maxMB = isImg ? UPLOAD_MAX_IMAGE_MB : UPLOAD_MAX_DOC_MB;
  if (file.size > maxMB * 1024 * 1024) { ADMIN.notice = "Arquivo maior que o limite de " + maxMB + " MB."; renderAdmin(); return; }
  var item = { id: uid(), nome: file.name, tipo: file.type, tamanho_kb: Math.round(file.size / 1024), alt: val("media-alt").trim(), visibilidade: val("media-pub"), enviado_em: todayISO() };
  if (ADMIN.demo) {
    ADMIN.store.media.unshift(item);
    logVersion("media", item.id, "Mídia enviada (demonstração, só memória): " + file.name);
    logAudit("midia-upload", file.name + " (" + item.visibilidade + ")");
    ADMIN.notice = "Arquivo registrado na demonstração (só em memória; some ao recarregar).";
    renderAdmin(); return;
  }
  uploadToStorage(file, item);
}
/* ----- Indicadores econômicos ----- */
function indicatorsHtml() {
  var i = ADMIN.store.indicators;
  return sectionHead("Indicadores econômicos", "Valores editáveis com fontes. Apresente estimativas econômicas como estimativas (custos evitados / potencial), nunca como valores auditados.",
    '<form class="admin-form" onsubmit="return false">' +
    '<div class="admin-grid2"><div class="fld"><label for="in-econ">Economia estimada anual (R$)</label><input id="in-econ" type="number" min="0" value="' + esc(i.economia_estimada_anual) + '"></div>' +
    '<div class="fld"><label for="in-pot">Potencial do portfólio (R$/ano)</label><input id="in-pot" type="number" min="0" value="' + esc(i.potencial_portfolio) + '"></div></div>' +
    '<div class="fld"><label for="in-econ-rot">Rótulo da economia estimada</label><input id="in-econ-rot" maxlength="200" value="' + esc(i.economia_rotulo) + '"></div>' +
    '<div class="fld"><label for="in-pot-rot">Rótulo do potencial</label><input id="in-pot-rot" maxlength="200" value="' + esc(i.potencial_rotulo) + '"></div>' +
    '<div class="admin-grid2"><div class="fld"><label for="in-proj">Projetos no portfólio</label><input id="in-proj" type="number" min="0" value="' + esc(i.projetos_portfolio) + '"></div>' +
    '<div class="fld"><label for="in-ent">Entregas (12 meses)</label><input id="in-ent" type="number" min="0" value="' + esc(i.entregas_12m) + '"></div></div>' +
    '<div class="admin-grid2"><div class="fld"><label for="in-mod">Módulos entregues</label><input id="in-mod" type="number" min="0" value="' + esc(i.modulos) + '"></div>' +
    '<div class="fld"><label for="in-dash">Dashboards</label><input id="in-dash" type="number" min="0" value="' + esc(i.dashboards) + '"></div></div>' +
    '<div class="admin-grid2"><div class="fld"><label for="in-rel">Relatórios</label><input id="in-rel" type="number" min="0" value="' + esc(i.relatorios) + '"></div>' +
    '<div class="fld"><label for="in-users">Usuários recorrentes</label><input id="in-users" type="number" min="0" value="' + esc(i.usuarios_recorrentes) + '"></div></div>' +
    '<div class="fld"><label for="in-res">Reconhecimento na Residência em IA</label><input id="in-res" maxlength="120" value="' + esc(i.residencia_posicao) + '"></div>' +
    '<div class="fld"><label for="in-fonte">Fonte dos indicadores</label><textarea id="in-fonte">' + esc(i.fonte) + "</textarea></div>" +
    '<div class="cta"><button class="btn primary" type="button" data-act="indicators-save">Salvar indicadores</button></div></form>' +
    '<p class="note">Os indicadores consolidados do site são atualizados a partir destes registros — não é preciso editar cada página manualmente.</p>');
}
/* ----- Comparações de mercado ----- */
function comparisonsHtml() {
  var list = ADMIN.store.comparisons;
  return sectionHead("Comparações de mercado", "Produtos comparáveis, fontes, datas, preços, quantidades e observações. Evite dupla contagem quando um produto externo atende várias necessidades.",
    '<div class="cta" style="margin-top:0"><button class="btn primary" type="button" data-act="cmp-new">+ Nova comparação</button></div>') +
    list.map(function (c) {
      return '<div class="card" style="margin-bottom:12px"><h3 style="margin:0 0 4px">' + esc(c.produto) + '</h3><p class="note">' + esc(c.cenario) + " · " + esc(c.preco) + " · ≈ R$ " + Number(c.preco_brl_ano || 0).toLocaleString("pt-BR") + "/ano</p><p>Fonte: <a href=\"" + esc(c.fonte) + "\" target=\"_blank\" rel=\"noopener\">" + esc(c.fonte) + "</a> (ref.: " + esc(c.data_ref) + ")</p><p>" + esc(c.observacao || "") + '</p><div class="rowbtns"><button class="btn sm" type="button" data-cmp-edit="' + esc(c.id) + '">Editar</button><button class="btn sm danger" type="button" data-cmp-del="' + esc(c.id) + '">Excluir</button></div>' +
        (ADMIN.editing && ADMIN.editing.collection === "comparisons" && ADMIN.editing.id === c.id ? cmpFormHtml(c) : "") + "</div>";
    }).join("") + (ADMIN.editing && ADMIN.editing.collection === "comparisons" && !ADMIN.editing.id ? cmpFormHtml(null) : "");
}
function cmpFormHtml(c) {
  var v = c || { produto: "", cenario: "", preco: "", preco_brl_ano: 0, fonte: "", data_ref: "", observacao: "" };
  return '<form class="admin-form" style="margin-top:14px" onsubmit="return false">' +
    '<div class="admin-grid2"><div class="fld"><label for="cm-prod">Produto de referência</label><input id="cm-prod" maxlength="100" value="' + esc(v.produto) + '"></div>' +
    '<div class="fld"><label for="cm-cen">Cenário (usuários)</label><input id="cm-cen" maxlength="80" value="' + esc(v.cenario) + '"></div></div>' +
    '<div class="admin-grid2"><div class="fld"><label for="cm-preco">Preço de referência</label><input id="cm-preco" maxlength="80" value="' + esc(v.preco) + '"></div>' +
    '<div class="fld"><label for="cm-brl">Custo anual em R$</label><input id="cm-brl" type="number" min="0" value="' + esc(v.preco_brl_ano || 0) + '"></div></div>' +
    '<div class="admin-grid2"><div class="fld"><label for="cm-fonte">Fonte (URL)</label><input id="cm-fonte" type="url" maxlength="200" value="' + esc(v.fonte) + '"></div>' +
    '<div class="fld"><label for="cm-data">Data de referência</label><input id="cm-data" maxlength="40" value="' + esc(v.data_ref) + '"></div></div>' +
    '<div class="fld"><label for="cm-obs">Observações</label><textarea id="cm-obs">' + esc(v.observacao) + "</textarea></div>" +
    '<div class="cta"><button class="btn primary" type="button" data-act="cmp-save" data-id="' + esc(v.id || "") + '">Salvar</button><button class="btn" type="button" data-act="cmp-cancel">Cancelar</button></div></form>';
}
/* ----- Importar / Exportar ----- */
function importExportHtml() {
  return sectionHead("Importar / Exportar", "Cadastro em massa de projetos e backup do conteúdo em JSON e CSV.",
    '<div class="grid2">' +
    '<div class="card"><h3 style="margin-top:0">Exportar</h3><p>Baixa todo o conteúdo gerenciado pelo painel (artigos, projetos, perfil, indicadores, comparações, versões e auditoria) em um único arquivo JSON — é o backup do conteúdo.</p><div class="cta"><button class="btn primary" type="button" data-act="export-json">Exportar JSON (backup)</button><button class="btn" type="button" data-act="export-csv">Exportar projetos (CSV)</button><button class="btn" type="button" data-act="export-articles-csv">Exportar artigos (CSV)</button></div></div>' +
    '<div class="card"><h3 style="margin-top:0">Importar JSON</h3><p>Importa um backup JSON exportado por este painel. Os registros são validados antes de entrar; registros inválidos são ignorados e informados.</p><div class="fld"><label for="import-file">Arquivo JSON</label><input id="import-file" type="file" accept="application/json,.json"></div><div class="cta"><button class="btn primary" type="button" data-act="import-json">Importar</button></div><p class="note">A importação registra uma nova versão de conteúdo antes de substituir os dados.</p></div>' +
    "</div>");
}
function exportJSON() {
  var payload = { exportado_em: new Date().toISOString(), origem: ADMIN.demo ? "demonstracao-local" : "firestore", conteudo: ADMIN.store, versoes: ADMIN.versions, auditoria: ADMIN.audit };
  download("portfolio-backup-" + todayISO() + ".json", JSON.stringify(payload, null, 2));
  logAudit("exportar-json", "Backup JSON exportado.");
}
function exportCSV(kind) {
  var lines = [];
  if (kind === "projects") {
    lines.push(["slug", "nome", "categoria", "situacao", "origem", "tecnologias", "area", "tipo", "projeto_principal", "destaque", "visivel", "resumo"].map(csvCell).join(","));
    ADMIN.store.projects.forEach(function (p) { lines.push([p.slug, p.nome, p.categoria, p.situacao, p.origem, (p.tecnologias || []).join("; "), p.area, p.tipo, p.projeto_principal, p.destaque ? "sim" : "não", p.visivel === false ? "não" : "sim", p.resumo].map(csvCell).join(",")); });
    download("projetos-" + todayISO() + ".csv", lines.join("\n"), "text/csv;charset=utf-8");
  } else {
    lines.push(["slug", "titulo", "categoria", "tags", "status", "leitura_min", "atualizado_em", "resumo"].map(csvCell).join(","));
    ADMIN.store.articles.forEach(function (a) { lines.push([a.slug, a.titulo, a.categoria, (a.tags || []).join("; "), a.status, a.leitura_min || 0, a.atualizado_em, a.resumo].map(csvCell).join(",")); });
    download("artigos-" + todayISO() + ".csv", lines.join("\n"), "text/csv;charset=utf-8");
  }
  logAudit("exportar-csv", kind);
}
function importJSONFile() {
  if (!reqWrite()) return;
  var input = document.getElementById("import-file");
  var file = input && input.files ? input.files[0] : null;
  if (!file) { ADMIN.notice = "Escolha um arquivo JSON para importar."; renderAdmin(); return; }
  var reader = new FileReader();
  reader.onload = function () {
    try {
      var data = JSON.parse(reader.result);
      var content = data.conteudo || data;
      var imported = 0, ignored = 0;if(content.articles!==undefined)adminNotify("Artigos não são alterados pela importação geral. Use Importar rascunhos na tela Artigos.");
      ["projects", "profile", "experiences", "education", "contacts", "indicators", "comparisons", "settings"].forEach(function (k) {
        if (content[k] !== undefined) { ADMIN.store[k] = content[k]; imported++; } else { ignored++; }
      });
      logVersion("backup", "import-" + todayISO(), "Importação de backup JSON (" + imported + " coleções aplicadas).");
      logAudit("importar-json", file.name + " — " + imported + " coleções aplicadas.");
      ADMIN.notice = "Importação preparada."; commitContent(CONTENT_KEYS);
    } catch (e) { ADMIN.notice = "Arquivo JSON inválido: " + e.message; }
    renderAdmin();
  };
  reader.onerror = function () { ADMIN.notice = "Não foi possível ler o arquivo."; renderAdmin(); };
  reader.readAsText(file);
}
/* ----- Versões & Backup ----- */
function versionsHtml() {
  return sectionHead("Versionamento de conteúdo & Backup", "Cada salvamento registra uma versão em contentVersions. O backup é a exportação JSON do conteúdo (aba Importar / Exportar).",
    ADMIN.versions.length ? '<div class="card"><div class="admin-kv">' + ADMIN.versions.slice(0, 30).map(function (v) { return "<div><span>" + esc(v.colecao) + " / " + esc(v.doc) + " — " + esc(v.resumo) + "</span><b>" + esc(v.quando.slice(0, 10)) + " · " + esc(v.por) + "</b></div>"; }).join("") + "</div></div>" : '<p class="note">Sem dados — nenhuma versão registrada ainda nesta sessão.</p>') +
    '<section class="blk"><div class="sec-head"><h2>Auditoria</h2><p>Registro das ações administrativas desta sessão (auditLogs).</p></div>' +
    (ADMIN.audit.length ? '<div class="card"><div class="admin-kv">' + ADMIN.audit.slice(0, 30).map(function (a) { return "<div><span>" + esc(a.acao) + " — " + esc(a.detalhe) + "</span><b>" + esc(a.quando.slice(0, 10)) + " · " + esc(a.por) + "</b></div>"; }).join("") + "</div></div>" : '<p class="note">Sem dados — nenhuma ação registrada ainda.</p>') + "</section>";
}
/* ----- Configurações ----- */
function settingsHtml() {
  var st = ADMIN.store.settings;
  return sectionHead("Configurações", "Identidade visual, navegação, SEO, metadados, currículo e configurações gerais.",
    '<form class="admin-form" onsubmit="return false">' +
    '<div class="fld"><label for="st-titulo">Título do site</label><input id="st-titulo" maxlength="120" value="' + esc(st.site_titulo) + '"></div>' +
    '<div class="fld"><label for="st-desc">Descrição do site (SEO / Open Graph)</label><textarea id="st-desc">' + esc(st.site_descricao) + "</textarea></div>" +
    '<div class="admin-grid2"><div class="fld"><label for="st-idioma">Idioma padrão</label><select id="st-idioma"><option value="pt-BR"' + (st.idioma_padrao === "pt-BR" ? " selected" : "") + '>Português (BR)</option><option value="en"' + (st.idioma_padrao === "en" ? " selected" : "") + ">English</option></select></div>" +
    '<div class="fld"><label for="st-tema">Tema padrão</label><select id="st-tema"><option value="sistema"' + (st.tema_padrao === "sistema" ? " selected" : "") + '>Seguir o sistema</option><option value="light"' + (st.tema_padrao === "light" ? " selected" : "") + '>Claro</option><option value="dark"' + (st.tema_padrao === "dark" ? " selected" : "") + ">Escuro</option></select></div></div>" +
    '<div class="fld"><label for="st-nav">Navegação</label><input id="st-nav" maxlength="120" value="' + esc(st.navegacao) + '"></div>' +
    '<div class="fld"><label for="st-seo">Palavras-chave (SEO)</label><textarea id="st-seo">' + esc(st.seo_keywords) + "</textarea></div>" +
    '<div class="fld"><label for="st-cv">Currículo (URL do PDF)</label><input id="st-cv" maxlength="200" value="' + esc(st.curriculo_url) + '"></div>' +
    '<div class="fld"><label for="st-analytics">Analytics (ID de medição, se houver)</label><input id="st-analytics" maxlength="60" value="' + esc(st.analytics) + '"></div>' +
    '<div class="cta"><button class="btn primary" type="button" data-act="settings-save">Salvar configurações</button></div></form>' +
    '<div class="card" style="margin-top:16px"><h3 style="margin-top:0">Configuração do Firebase</h3><p>Estado atual: ' + (firebaseConfigured() ? "<strong>configurado</strong> (firebaseConfig + ADMIN_UID preenchidos)." : "<strong>pendente</strong> — preencha <code>firebaseConfig</code>, <code>ADMIN_UID</code> e <code>MFA_CLAIM</code> no topo do código do admin.") + "</p><p class=\"note\">Verifique os requisitos de faturamento do Firebase, especialmente Cloud Storage. Claim de MFA: " + (MFA_CLAIM ? "<code>" + esc(MFA_CLAIM) + "</code>" : "<strong>não confirmado</strong> — confirmar com token real antes de liberar escrita.") + "</p></div>");
}

/* ---------- 10. Ligações de eventos do painel ---------- */
function bindAdmin() {
  var root = adminRoot();
  root.querySelectorAll("[data-tab]").forEach(function (b) {
    b.addEventListener("click", async function (e) { if(b.tagName==="A")e.preventDefault();if(ADMIN.saving||jrBusyCount||!await confirmArticleLeave())return; ADMIN.editorDirty=false; ADMIN.tab = b.getAttribute("data-tab"); ADMIN.editing = null; ADMIN.preview = null; ADMIN.notice = ""; renderAdmin(); });
  });
  var q = function (sel) { return root.querySelector(sel); };
  var statusFilter=q("#pa-article-status");if(statusFilter)statusFilter.addEventListener("change",()=>{ADMIN.articleStatus=statusFilter.value;renderAdmin();});
  var aq = q("#aq"); if (aq) aq.addEventListener("input", function () { ADMIN.articleQ = aq.value; renderAdminListOnly("artigos"); });
  var pq = q("#pq"); if (pq) pq.addEventListener("input", function () { ADMIN.projectQ = pq.value; renderAdminListOnly("projetos"); });
  var ps = q("#psit"); if (ps) ps.addEventListener("change", function () { ADMIN.projectSit = ps.value; renderAdmin(); });
  var gq = q("#gq"); if (gq) gq.addEventListener("input", function () { ADMIN.ghQ = gq.value; renderAdminListOnly("github"); });
  root.querySelectorAll("[data-act]").forEach(function (b) {
    b.addEventListener("click", function () { adminAction(b.getAttribute("data-act"), b); });
  });
  root.querySelectorAll("[data-edit]").forEach(function (b) {
    b.addEventListener("click", function () {
      var id = b.getAttribute("data-edit");
      ADMIN.editing = { collection: ADMIN.tab === "projetos" ? "projects" : "articles", id: id };
      ADMIN.notice = ""; renderAdmin();
    });
  });
  root.querySelectorAll("[data-dup]").forEach(function (b) {
    b.addEventListener("click", function () { duplicateItem(b.getAttribute("data-dup")); });
  });
  root.querySelectorAll("[data-del]").forEach(function (b) {
    b.addEventListener("click", function () { deleteItem(b.getAttribute("data-del")); });
  });
  root.querySelectorAll("[data-preview]").forEach(function (b) {
    b.addEventListener("click", function () { ADMIN.preview = b.getAttribute("data-preview"); renderAdmin(); });
  });
  root.querySelectorAll("[data-pub]").forEach(function (b) {
    b.addEventListener("click", function () { setArticleStatus(b.getAttribute("data-pub"), "publicado"); });
  });
  root.querySelectorAll("[data-unpub]").forEach(function (b) {
    b.addEventListener("click", function () { setArticleStatus(b.getAttribute("data-unpub"), "rascunho"); });
  });
  root.querySelectorAll("[data-gh-vis]").forEach(function (b) {
    b.addEventListener("click", function () { toggleRepo(b.getAttribute("data-gh-vis"), "visivel"); });
  });
  root.querySelectorAll("[data-gh-star]").forEach(function (b) {
    b.addEventListener("click", function () { toggleRepo(b.getAttribute("data-gh-star"), "destaque"); });
  });
  root.querySelectorAll("[data-gh-desc]").forEach(function (b) {
    b.addEventListener("click", function () { editRepoDesc(b.getAttribute("data-gh-desc")); });
  });
  root.querySelectorAll("[data-media-del]").forEach(function (b) {
    b.addEventListener("click", function () { deleteMedia(b.getAttribute("data-media-del")); });
  });
  [["[data-exp-edit]", "experiences"], ["[data-edu-edit]", "education"], ["[data-ct-edit]", "contacts"], ["[data-cmp-edit]", "comparisons"]].forEach(function (pair) {
    root.querySelectorAll(pair[0]).forEach(function (b) {
      b.addEventListener("click", function () { ADMIN.editing = { collection: pair[1], id: b.getAttribute(pair[0].slice(1, -1)) }; renderAdmin(); });
    });
  });
  [["[data-exp-del]", "experiences", "Experiência"], ["[data-edu-del]", "education", "Formação"], ["[data-ct-del]", "contacts", "Contato"], ["[data-cmp-del]", "comparisons", "Comparação"]].forEach(function (t) {
    root.querySelectorAll(t[0]).forEach(function (b) {
      b.addEventListener("click", function () { deleteSimple(t[1], b.getAttribute(t[0].slice(1, -1)), t[2]); });
    });
  });
}
/* Re-render da lista sem perder o foco do campo de busca. */
function renderAdminListOnly(tab) {
  var root = adminRoot();
  var body = root.querySelector("#admin-body");
  if (!body) return;
  var active = document.activeElement;
  var activeId = active ? active.id : null;
  var selStart = active && active.selectionStart != null ? active.selectionStart : null;
  body.innerHTML = moduleHtml(tab);
  bindAdmin();
  if (activeId) { var el = document.getElementById(activeId); if (el) { el.focus(); if (selStart != null && el.setSelectionRange) { try { el.setSelectionRange(selStart, selStart); } catch (e) {} } } }
}
async function adminAction(act, btn) {if(jrBusyCount||ADMIN.saving)return;
  var id = btn.getAttribute("data-id") || "";
  switch (act) {
    case "logout": if(!ADMIN.saving&&await confirmArticleLeave()){ADMIN.editorDirty=false;doLogout();} break;
    case "exit-demo":
      ADMIN.demo = false; ADMIN.mode = !firebaseConfigFilled() ? "pending" : (isFirstAccess() ? "firstaccess" : "login"); ADMIN.store = null; ADMIN.versions = []; ADMIN.audit = []; ADMIN.notice = ""; renderAdmin(); break;
    case "article-new-dashboard": ADMIN.tab="artigos"; ADMIN.editing={collection:"articles",id:null};renderAdmin();break;
    case "article-new": ADMIN.editing = { collection: "articles", id: null }; renderAdmin(); break;
    case "article-save": saveArticle(id || null); break;
    case "article-cancel": if(!await confirmArticleLeave())break; ADMIN.editorDirty=false; ADMIN.editing = null; renderAdmin(); break;
    case "preview-close": ADMIN.preview = null; renderAdmin(); break;
    case "project-new": ADMIN.editing = { collection: "projects", id: null }; renderAdmin(); break;
    case "project-save": saveProject(id || null); break;
    case "project-cancel": if(!await confirmArticleLeave())break;ADMIN.editorDirty=false; ADMIN.editing = null; renderAdmin(); break;
    case "profile-save": saveProfile(); break;
    case "cms-save": saveCmsPage(); break;
    case "cms-nav-save": saveCmsNavigation(); break;
    case "analytics-save": saveAnalyticsConfig(); break;
    case "articles-migrate": prepareInitialGitPublication(); break;
    case "articles-export-drafts": exportEditorialDrafts(); break;
    case "articles-import-drafts": importEditorialDrafts(); break;
    case "editorial-connect": saveEditorialEndpoint(); break;
    case "media-url-save": saveMediaUrl(); break;
    case "exp-new": ADMIN.editing = { collection: "experiences", id: null }; renderAdmin(); break;
    case "exp-save": saveSimple("experiences", id, { empresa: val("ex-empresa").trim(), cargo: val("ex-cargo").trim(), periodo: val("ex-periodo").trim(), descricao: val("ex-desc").trim() }, "Experiência"); break;
    case "exp-cancel": ADMIN.editing = null; renderAdmin(); break;
    case "edu-new": ADMIN.editing = { collection: "education", id: null }; renderAdmin(); break;
    case "edu-save": saveSimple("education", id, { curso: val("ed-curso").trim(), instituicao: val("ed-inst").trim(), periodo: val("ed-periodo").trim(), descricao: val("ed-desc").trim() }, "Formação"); break;
    case "edu-cancel": ADMIN.editing = null; renderAdmin(); break;
    case "ct-new": ADMIN.editing = { collection: "contacts", id: null }; renderAdmin(); break;
    case "ct-save": saveSimple("contacts", id, { canal: val("ct-canal").trim(), valor: val("ct-valor").trim(), visivel: !!document.getElementById("ct-visivel").checked }, "Contato"); break;
    case "ct-cancel": ADMIN.editing = null; renderAdmin(); break;
    case "cmp-new": ADMIN.editing = { collection: "comparisons", id: null }; renderAdmin(); break;
    case "cmp-save": saveSimple("comparisons", id, { produto: val("cm-prod").trim(), cenario: val("cm-cen").trim(), preco: val("cm-preco").trim(), preco_brl_ano: valNum("cm-brl", 0), fonte: val("cm-fonte").trim(), data_ref: val("cm-data").trim(), observacao: val("cm-obs").trim() }, "Comparação"); break;
    case "cmp-cancel": ADMIN.editing = null; renderAdmin(); break;
    case "media-upload": handleMediaUpload(); break;
    case "indicators-save": saveIndicators(); break;
    case "settings-save": saveSettings(); break;
    case "export-json": exportJSON(); break;
    case "export-csv": exportCSV("projects"); break;
    case "export-articles-csv": exportCSV("articles"); break;
    case "import-json": importJSONFile(); break;
    case "mfa-enroll-confirm": break; /* ligado em bindAuth */
    case "mfa-verify-confirm": break; /* ligado em bindAuth */
    case "google-login": break; /* ligado em bindAuth */
  }
}
function duplicateItem(id) {
  if (!reqWrite()) return;
  if(ADMIN.tab==="artigos"){duplicateGitEditorial(id);return;}
  var coll = ADMIN.tab === "projetos" ? "projects" : "articles";
  var list = ADMIN.store[coll];
  var src = list.find(function (x) { return x.id === id; });
  if (!src) return;
  var copy = JSON.parse(JSON.stringify(src));
  copy.id = slugify((copy.slug || copy.nome || copy.titulo) + "-copia") + "-" + Date.now().toString(36);
  copy.slug = copy.id;
  if (coll === "articles") { copy.titulo = copy.titulo + " (cópia)"; copy.status = "rascunho"; copy.revisao = true; copy.publicado_em=""; copy.atualizado_em=todayISO(); }
  if (coll === "projects") { copy.nome = copy.nome + " (cópia)"; copy.visivel = false; }
  list.unshift(copy);
  logVersion(coll, copy.id, (coll === "articles" ? "Artigo duplicado: " : "Projeto duplicado: ") + (copy.titulo || copy.nome));
  logAudit("duplicar", (copy.titulo || copy.nome));
  ADMIN.notice = "Item duplicado como rascunho/oculto — revise antes de publicar.";
  persist(coll, copy.id, copy); renderAdmin();
}
async function deleteItem(id) {
  if (!reqWrite()) return;
  if(ADMIN.tab==="artigos"){deleteGitEditorial(id);return;}
  var coll = ADMIN.tab === "projetos" ? "projects" : "articles";
  var list = ADMIN.store[coll];
  var i = list.findIndex(function (x) { return x.id === id; });
  if (i < 0) return;
  var nome = list[i].titulo || list[i].nome;
  if (!await adminConfirm("Excluir definitivamente “" + nome + "”?")) return;
  list.splice(i, 1);
  logVersion(coll, id, "Excluído: " + nome);
  logAudit("excluir", nome);
  ADMIN.notice = "Item excluído" + (ADMIN.demo ? " (somente nesta demonstração)." : ".");
  persistDelete(coll, id); renderAdmin();
}
async function deleteSimple(coll, id, label) {
  if (!reqWrite()) return;
  var list = ADMIN.store[coll];
  var i = list.findIndex(function (x) { return x.id === id; });
  if (i < 0) return;
  if (!await adminConfirm("Excluir este registro de " + label + "?")) return;
  var nome = list[i].cargo || list[i].curso || list[i].canal || list[i].produto || id;
  list.splice(i, 1);
  logVersion(coll, id, label + " excluído(a): " + nome);
  logAudit("excluir", label + ": " + nome);
  ADMIN.editing = null; persistDelete(coll, id); renderAdmin();
}
function saveSimple(coll, id, data, label) {
  if (!reqWrite()) return;
  var list = ADMIN.store[coll];
  if (id) {
    var item = list.find(function (x) { return x.id === id; });
    if (item) { Object.keys(data).forEach(function (k) { item[k] = data[k]; }); logVersion(coll, id, label + " atualizado(a)."); }
  } else {
    data.id = uid(); list.unshift(data); logVersion(coll, data.id, label + " criado(a).");
  }
  logAudit("salvar", label + (id ? " (edição)" : " (novo)"));
  ADMIN.editing = null; ADMIN.notice = label + " salvo(a)" + (ADMIN.demo ? " (somente nesta demonstração)." : ".");
  persist(coll, id || data.id, data); renderAdmin();
}
function setArticleStatus(id,status){if(!reqWrite())return;changeGitEditorialStatus(id,status);}
function toggleRepo(nome, field) {
  if (!reqWrite()) return;
  var r = ADMIN.store.repos.find(function (x) { return x.nome === nome; });
  if (!r) return;
  r[field] = !r[field];
  logVersion("repos", nome, "Repositório " + nome + ": " + field + " = " + r[field]);
  logAudit("github-" + field, nome + " → " + r[field]);
  persist("repos", nome, r); renderAdmin();
}
function editRepoDesc(nome) {
  if (!reqWrite()) return;
  var r = ADMIN.store.repos.find(function (x) { return x.nome === nome; });
  if (!r) return;
  var cur = r.descricao_personalizada || r.descricao || "";
  var next = window.prompt("Descrição profissional personalizada para “" + nome + "” (vazia = usar a descrição do GitHub):", cur);
  if (next === null) return;
  r.descricao_personalizada = next.trim().slice(0, 300);
  logVersion("repos", nome, "Descrição personalizada de " + nome);
  logAudit("github-descricao", nome);
  persist("repos", nome, r); renderAdmin();
}
async function deleteMedia(id) {
  if (!reqWrite()) return;
  var i = ADMIN.store.media.findIndex(function (x) { return x.id === id; });
  if (i < 0) return;
  if (!await adminConfirm("Excluir este arquivo da biblioteca de mídia?")) return;
  var nome = ADMIN.store.media[i].nome;var path=ADMIN.store.media[i].path;
  if(path){try{await ADMIN.fb.fns.deleteObject(ADMIN.fb.fns.ref(ADMIN.fb.storage,path));}catch(e){ADMIN.notice="Falha ao excluir arquivo: "+e.message;renderAdmin();return;}}
  ADMIN.store.media.splice(i, 1);
  logVersion("media", id, "Mídia excluída: " + nome);
  logAudit("midia-excluir", nome);
  persistDelete("media", id); renderAdmin();
}
async function saveProfile() {
  if (!reqWrite()) return;
  var chosen=profilePhotoValue();if(chosen===null)return adminNotify("Foto inválida ou ainda carregando. Confira a prévia.");
  var p = ADMIN.store.profile;
  p.nome = val("pr-nome").trim() || p.nome;
  p.titulo = val("pr-titulo").trim();
  p.bio = val("pr-bio").trim();
  p.resumo = val("pr-resumo").trim();
  p.foto=chosen;
  p.especialidades=val("pr-special").trim();p.idiomas_sidebar=val("pr-lang-short").trim();
  p.localizacao = val("pr-loc").trim();
  p.competencias = val("pr-comp").split("\n").map(function (x) { return x.trim(); }).filter(Boolean).slice(0, 20);
  p.idiomas = val("pr-idiomas").split("\n").map(function (x) { return x.trim(); }).filter(Boolean).slice(0, 6).map(function (line) { var parts = line.split("—"); return { idioma: (parts[0] || "").trim(), nivel: (parts[1] || "").trim() || "Básico" }; });
  logVersion("profile", "profile", "Perfil profissional atualizado.");
  logAudit("perfil-salvar", p.nome);
  await persist("profile", "profile", p);
}
function saveIndicators() {
  if (!reqWrite()) return;
  var i = ADMIN.store.indicators;
  i.economia_estimada_anual = valNum("in-econ", i.economia_estimada_anual);
  i.potencial_portfolio = valNum("in-pot", i.potencial_portfolio);
  i.economia_rotulo = val("in-econ-rot").trim();
  i.potencial_rotulo = val("in-pot-rot").trim();
  i.projetos_portfolio = Math.round(valNum("in-proj", i.projetos_portfolio));
  i.entregas_12m = Math.round(valNum("in-ent", i.entregas_12m));
  i.modulos = Math.round(valNum("in-mod", i.modulos));
  i.dashboards = Math.round(valNum("in-dash", i.dashboards));
  i.relatorios = Math.round(valNum("in-rel", i.relatorios));
  i.usuarios_recorrentes = Math.round(valNum("in-users", i.usuarios_recorrentes));
  i.residencia_posicao = val("in-res").trim();
  i.fonte = val("in-fonte").trim();
  logVersion("projectMetrics", "indicadores", "Indicadores econômicos atualizados.");
  logAudit("indicadores-salvar", "R$ " + i.economia_estimada_anual.toLocaleString("pt-BR") + " estimados/ano.");
  ADMIN.notice = "Indicadores salvos" + (ADMIN.demo ? " (somente nesta demonstração)." : ".");
  persist("projectMetrics", "indicadores", i); renderAdmin();
}
function saveSettings() {
  if (!reqWrite()) return;
  var st = ADMIN.store.settings;
  st.site_titulo = val("st-titulo").trim();
  st.site_descricao = val("st-desc").trim();
  st.idioma_padrao = val("st-idioma");
  st.tema_padrao = val("st-tema");
  st.navegacao = val("st-nav").trim();
  st.seo_keywords = val("st-seo").trim();
  st.curriculo_url = val("st-cv").trim();
  var ga=val("st-analytics").trim().toUpperCase();if(ga&&!/^G-[A-Z0-9]+$/.test(ga)){adminNotify("ID de medição inválido (G-...).");return;} st.analytics=ga;
  logVersion("siteSettings", "siteSettings", "Configurações do site atualizadas.");
  logAudit("config-salvar", st.site_titulo);
  ADMIN.notice = "Configurações salvas" + (ADMIN.demo ? " (somente nesta demonstração)." : ".");
  persist("siteSettings", "siteSettings", st); renderAdmin();
}

/* ---------- 11. Integração Firebase (real, via SDK por CDN) ---------- */
/* Carregado quando o firebaseConfig está preenchido: no fluxo normal
   (ADMIN_UID preenchido) e no modo de primeiro acesso (ADMIN_UID vazio,
   só para revelar o UID). Com o firebaseConfig incompleto, o painel
   mostra a tela "Configuração pendente" e o modo demonstração local. */
function firebaseCdnUrl(mod) {
  return "https://www.gstatic.com/firebasejs/" + FIREBASE_SDK_VERSION + "/firebase-" + mod + ".js";
}
async function loadFirebase() {
  if (ADMIN.fb) return ADMIN.fb;
  try {
    var appMod = await import(firebaseCdnUrl("app"));
    var authMod = await import(firebaseCdnUrl("auth"));
    var fsMod = await import(firebaseCdnUrl("firestore"));
    var stMod = await import(firebaseCdnUrl("storage"));
    var app = appMod.getApps().length?appMod.getApp():appMod.initializeApp(FIREBASE_CONFIG);
    var auth = authMod.getAuth(app);
    await authMod.setPersistence(auth, authMod.browserLocalPersistence);
    await auth.authStateReady();
    ADMIN.fb = {
      app: app, auth: auth, db: fsMod.getFirestore(app), storage: stMod.getStorage(app),
      fns: {
        GoogleAuthProvider: authMod.GoogleAuthProvider, signInWithPopup: authMod.signInWithPopup,
        signOut: authMod.signOut, onAuthStateChanged: authMod.onAuthStateChanged,
        multiFactor: authMod.multiFactor, getMultiFactorResolver: authMod.getMultiFactorResolver,
        TotpMultiFactorGenerator: authMod.TotpMultiFactorGenerator,
        doc: fsMod.doc, setDoc: fsMod.setDoc, deleteDoc: fsMod.deleteDoc,
        collection: fsMod.collection, getDocs: fsMod.getDocs, getDoc: fsMod.getDoc, writeBatch: fsMod.writeBatch, serverTimestamp: fsMod.serverTimestamp,
        query: fsMod.query, orderBy: fsMod.orderBy, limit: fsMod.limit,
        ref: stMod.ref, uploadBytes: stMod.uploadBytes, deleteObject: stMod.deleteObject
      }
    };
    authMod.onAuthStateChanged(auth,function(user){if(!user&&ADMIN.mode==="ready"){clearAdminSession();renderAdmin();}else if(user&&ADMIN.mode==="ready"&&user.uid!==ADMIN_UID){doLogout();}});
    return ADMIN.fb;
  } catch (e) {
    ADMIN.fbError = "Não foi possível carregar o SDK do Firebase: " + (e && e.message ? e.message : e);
    throw e;
  }
}
async function googleLogin() {
  ADMIN.fbError = "";
  try {
    await loadFirebase();
    var f = ADMIN.fb.fns;
    var provider = new f.GoogleAuthProvider();
    var cred;
    try {
      cred = await f.signInWithPopup(ADMIN.fb.auth, provider);
    } catch (e) {
      /* Login Google com MFA já cadastrado: o Firebase devolve o
         resolver de segundo fator em vez de concluir o sign-in. */
      if (e && e.code === "auth/multi-factor-auth-required") {
        if (isFirstAccess()) {
          ADMIN.fbError = "Esta conta já possui segundo fator cadastrado neste projeto, e o UID não pôde ser exibido por este fluxo. Consulte o UID em Authentication → Users no console do Firebase.";
          ADMIN.mode = "firstaccess"; renderAdmin();
          return;
        }
        ADMIN._mfaResolver = f.getMultiFactorResolver(ADMIN.fb.auth, e);
        ADMIN.mfaEnrolled = true;
        ADMIN.mode = "mfa";
        renderAdmin();
        return;
      }
      throw e;
    }
    if (isFirstAccess()) { await afterFirstAccessSignIn(cred.user); return; }
    await afterGoogleSignIn(cred.user);
  } catch (e) {
    ADMIN.fbError = "Falha no login Google: " + (e && e.message ? e.message : e);
    ADMIN.mode = isFirstAccess() ? "firstaccess" : "login"; renderAdmin();
  }
}
/* Primeiro acesso: revela o UID do usuário logado e encerra a sessão
   imediatamente. Não libera nenhuma escrita nem mantém sessão ativa. */
async function afterFirstAccessSignIn(user) {
  ADMIN.capturedUid = user.uid;
  ADMIN.capturedEmail = user.email || "";
  try { await ADMIN.fb.fns.signOut(ADMIN.fb.auth); } catch (e) {}
  ADMIN.user = null;
  ADMIN.mode = "firstaccess";
  renderAdmin();
}
async function afterGoogleSignIn(user) {
  ADMIN.user = user;
  if (user.uid !== ADMIN_UID || !user.emailVerified || !user.providerData.some(function(p){return p.providerId==="google.com";})) {
    try { await ADMIN.fb.fns.signOut(ADMIN.fb.auth); } catch (e) {}
    ADMIN.user = null;
    ADMIN.fbError = "Esta conta Google não é a administradora autorizada. Somente o UID configurado em ADMIN_UID pode acessar o painel.";
    ADMIN.mode = "login"; renderAdmin(); return;
  }
  var factors = [];
  try { factors = (ADMIN.fb.fns.multiFactor(user).enrolledFactors) || []; } catch (e) {}
  ADMIN.mfaEnrolled = factors.some(function (x) { return x && x.factorId === "totp"; });
  if (!ADMIN.mfaEnrolled) { ADMIN.mode = "mfa"; renderAdmin(); return; }
  /* Conta com TOTP cadastrado mas sessão sem comprovação de MFA:
     exigir a verificação antes de liberar qualquer escrita. */
  await finishMfa();
}
async function startTotpEnroll() {
  var box = document.getElementById("mfa-enroll-box");
  var user=ADMIN.user;
  try {
    if(!user||!box)return;
    var secret=ADMIN._totpSecret;
    if(!secret){
      var f=ADMIN.fb.fns;
      var session=await f.multiFactor(user).getSession();
      secret=await f.TotpMultiFactorGenerator.generateSecret(session);
      if(ADMIN.user!==user||ADMIN.mode!=="mfa")return;
      ADMIN._totpSecret=secret;
    }
    if(!box.isConnected)return;
    var otpUri=secret.generateQrCodeUrl(user.email,"Jhonathan Ribeiro Portfolio");
    var qr=qrcode(0,"M");qr.addData(otpUri);qr.make();
    box.innerHTML='<p><strong>Escaneie com o Google Authenticator</strong></p><div style="display:inline-block;background:#fff;padding:12px;border-radius:12px;max-width:100%" role="img" aria-label="QR Code de cadastro do segundo fator">'+qr.createSvgTag(5,20)+'</div><p class="note">No celular: toque em + e selecione Ler código QR.</p><details><summary>Inserir chave manualmente</summary><div class="admin-code">'+esc(secret.secretKey)+'</div></details>';
    var svg=box.querySelector("svg");if(svg){svg.style.maxWidth="100%";svg.style.height="auto";svg.style.display="block";}
  } catch(e) {
    if(box&&box.isConnected)box.textContent="Não foi possível gerar o QR Code: "+(e.message||e);
  }
}
async function confirmTotpEnroll() {
  var code = (val("mfa-code") || "").replace(/\D/g, "");
  if (code.length !== 6) { ADMIN.fbError = "Digite o código de 6 dígitos do Google Authenticator."; renderAdmin(); return; }
  try {
    var f = ADMIN.fb.fns;
    var assertion = f.TotpMultiFactorGenerator.assertionForEnrollment(ADMIN._totpSecret, code);
    await f.multiFactor(ADMIN.user).enroll(assertion, "Google Authenticator");
    ADMIN.mfaEnrolled = true;
    ADMIN._totpSecret=null; await doLogout(); ADMIN.fbError="Segundo fator cadastrado. Entre novamente com Google e informe o código."; renderAdmin();
  } catch (e) {
    ADMIN.fbError = "Falha ao cadastrar o segundo fator: " + (e && e.message ? e.message : e);
    renderAdmin();
  }
}
async function confirmTotpVerify() {
  var code = (val("mfa-code") || "").replace(/\D/g, "");
  if (code.length !== 6) { ADMIN.fbError = "Digite o código de 6 dígitos do Google Authenticator."; renderAdmin(); return; }
  try {
    var f = ADMIN.fb.fns;
    if (ADMIN._mfaResolver) {
      var hints = ADMIN._mfaResolver.hints || [];
      var hint = hints.find(function(x){return x.factorId==="totp";});
      if (!hint) throw new Error("Nenhum segundo fator encontrado para esta conta.");
      var assertion = f.TotpMultiFactorGenerator.assertionForSignIn(hint.uid, code);
      var cred = await ADMIN._mfaResolver.resolveSignIn(assertion);
      ADMIN._mfaResolver = null;
      await afterGoogleSignIn(cred.user);
      return;
    }
    /* Sessão já autenticada (login concluído) mas sem MFA verificado:
       a reautenticação com segundo fator é feita pelo fluxo de
       enrolamento/verificação do SDK; aqui validamos o claim do token. */
    await finishMfa();
  } catch (e) {
    ADMIN.fbError = "Código inválido ou verificação falhou: " + (e && e.message ? e.message : e);
    renderAdmin();
  }
}
/* The Firebase SDK persists the credentials. No custom bearer tokens or
   authenticated flags are stored in localStorage. The deadline derives from
   the signed Firebase auth_time, not the time of page refresh. */
var ADMIN_SESSION_MS=24*60*60*1000,adminExpiryTimer=null,adminRestoreTask=null;
function adminTokenDeadline(tok){var c=tok?.claims||{},t=c.auth_time;if(typeof t!=="number"||!Number.isFinite(t)||t<=0)return 0;return t*1000+ADMIN_SESSION_MS;}
function adminTokenAuthorized(tok,user,now=Date.now()){var c=tok?.claims||{},deadline=adminTokenDeadline(tok);return !!(user?.uid===ADMIN_UID&&c.email_verified===true&&c.firebase?.sign_in_provider==="google.com"&&c.firebase?.sign_in_second_factor==="totp"&&deadline>now&&c.auth_time*1000<=now+60000);}
function adminSessionIsCurrent(){return Number.isFinite(ADMIN.sessionExpiresAt)&&Date.now()<ADMIN.sessionExpiresAt;}
function scheduleAdminExpiry(){clearTimeout(adminExpiryTimer);adminExpiryTimer=setTimeout(expireAdminSession,Math.max(0,ADMIN.sessionExpiresAt-Date.now()));}
function checkAdminExpiry(){if(ADMIN.mode==="ready"&&!adminSessionIsCurrent())expireAdminSession();}
function expireAdminSession(){if(ADMIN.mode!=="ready"&&ADMIN.mode!=="restoring")return;doLogout("Sua sessão de 24 horas expirou. Entre novamente com Google e TOTP.");}
function clearAdminSession(message){clearTimeout(adminExpiryTimer);adminExpiryTimer=null;ADMIN.sessionExpiresAt=0;ADMIN.user=null;ADMIN.mfaOk=false;ADMIN.mfaEnrolled=false;ADMIN._mfaResolver=null;ADMIN._totpSecret=null;ADMIN.store=null;ADMIN.committed=null;ADMIN.editorDirty=false;ADMIN.editing=null;ADMIN.preview=null;ADMIN.recoverArticle=null;ADMIN.gitEditorialReady=false;ADMIN.gitManifest=null;ADMIN.gitPublished=[];ADMIN.gitDraftState=null;ADMIN.versions=[];ADMIN.audit=[];ADMIN.initialized=false;ADMIN.mode=!firebaseConfigFilled()?"pending":(isFirstAccess()?"firstaccess":"login");ADMIN.fbError=message||"";ADMIN.notice="Sessão encerrada.";if(typeof PA_GA_TOKEN!=="undefined"){PA_GA_TOKEN="";PA_GA_EXP=0;if(typeof PA_GA_CACHE!=="undefined")PA_GA_CACHE.clear();if(typeof PA_DASH_TAB!=="undefined")PA_DASH_TAB="overview";}}
async function restoreAdminSession(){
 if(adminRestoreTask)return adminRestoreTask;
 ADMIN.mode="restoring";renderAdmin();
 adminRestoreTask=(async function(){
  try{var fb=await loadFirebase(),user=fb.auth.currentUser;
    if(!user){ADMIN.mode="login";renderAdmin();return;}
    ADMIN.user=user;await finishMfa(true);
  }catch(e){clearAdminSession("Não foi possível restaurar a sessão. Entre novamente.");renderAdmin();}
 })();
 try{await adminRestoreTask;}finally{adminRestoreTask=null;}
}
window.addEventListener("focus",checkAdminExpiry);
document.addEventListener("visibilitychange",function(){if(!document.hidden)checkAdminExpiry();});
async function finishMfa(restoring=false){
 var user=ADMIN.user, tok;
 ADMIN.mode="restoring";renderAdmin();
 try{tok=await user.getIdTokenResult(true);}catch(e){await doLogout("Não foi possível validar a autenticação. Entre novamente.");return;}
 if(!adminTokenAuthorized(tok,user)){await doLogout(adminTokenDeadline(tok)<=Date.now()?"Sessão expirada. Entre novamente com Google e TOTP.":"O token não comprova o acesso autorizado com Google e TOTP.");return;}
 ADMIN.sessionExpiresAt=adminTokenDeadline(tok);
 ADMIN.store=seedStore();
 try{await loadFromFirestore();}catch(e){await doLogout("Não foi possível validar o acesso ao banco. Confira as regras do Firebase.");return;}
 if(ADMIN.user!==user||ADMIN.fb.auth.currentUser?.uid!==ADMIN_UID||!adminSessionIsCurrent()){await doLogout("Sessão inválida ou expirada. Entre novamente.");return;}
 ADMIN.mfaOk=true;ADMIN.mfaEnrolled=true;ADMIN.mode="ready";scheduleAdminExpiry();
 if(ADMIN.gitEditorialReady&&editorialEndpoint(ADMIN.store.settings.editorial_endpoint)){try{await loadGitEditorial(ADMIN.store.articles);}catch(e){ADMIN.editorialError=e.message;}}
 if(!restoring)logAudit("login-mfa","Login Google + MFA TOTP verificados.");
 ADMIN.notice=restoring?"Sessão administrativa restaurada.":"Bem-vindo ao painel. Login Google e segundo fator verificados.";
 renderAdmin();
}
async function doLogout(message){
 var fb=ADMIN.fb;clearAdminSession(typeof message==="string"?message:"");renderAdmin();
 try{if(fb)await fb.fns.signOut(fb.auth);}catch(e){ADMIN.fbError="Não foi possível encerrar a sessão no Firebase. Feche o navegador ou tente novamente.";renderAdmin();}
}
/* ---------- Persistência no Firestore (só em modo real) ---------- */
/* Single source of truth: private collection snapshots and sanitized public projections.
   A batch commits both or neither; empty collections remain empty. */
var CONTENT_KEYS=["articles","projects","repos","profile","experiences","education","contacts","media","comparisons","indicators","settings"];
function publicProjection(key,value){
  if(key==="articles")return value.filter(x=>x.status==="publicado").map(x=>({id:x.id,slug:x.slug,titulo:x.titulo,subtitulo:x.subtitulo,resumo:x.resumo,categoria:x.categoria,tags:x.tags,conteudo:x.conteudo,conteudo_html:x.conteudo_html?sanitizeArticleHtml(x.conteudo_html):"",formato:x.formato||"markdown",capa:articleImageUrl(x.capa)||"",capa_alt:x.capa_alt||"",seo_titulo:x.seo_titulo||"",seo_descricao:x.seo_descricao||"",publicado_em:x.publicado_em||"",leitura_min:x.leitura_min,atualizado_em:x.atualizado_em}));
  if(key==="projects")return value.filter(isPublicProject).map(x=>({id:x.id,slug:x.slug,nome:x.nome,categoria:x.categoria,situacao:x.situacao,origem:x.origem,resumo:x.resumo,detalhes:x.detalhes,conteudo_html:x.conteudo_html?sanitizeArticleHtml(x.conteudo_html):"",capa:articleImageUrl(x.capa)||"",capa_alt:x.capa_alt||"",tecnologias:x.tecnologias,area:x.area,tipo:x.tipo,projeto_principal:x.projeto_principal,destaque:x.destaque,epic:x.epic||"",escopo:x.escopo||"",resultado_esperado:x.resultado||"",status_documentado:x.status_documentado||"",observacao:x.observacao||"",categorias:x.categorias?.length?x.categorias:[x.categoria],visivel:true}));
  if(key==="repos")return value.filter(x=>x.visivel!==false).map(x=>({nome:x.nome,url:x.url,categoria:x.categoria,tipo:x.tipo,linguagem:x.linguagem,stars:x.stars,forks:x.forks,descricao:x.descricao,descricao_personalizada:x.descricao_personalizada,finalidade:x.finalidade,destaque:x.destaque}));
  if(key==="contacts")return value.filter(x=>x.visivel===true);
  if(key==="media")return value.filter(x=>x.visibilidade==="publico").map(x=>({id:x.id,nome:x.nome,tipo:x.tipo,alt:x.alt,path:x.path||"",url:x.url||""}));
  if(key==="settings")return {site_titulo:value.site_titulo,site_descricao:value.site_descricao,curriculo_url:value.curriculo_url,idioma_padrao:value.idioma_padrao,tema_padrao:value.tema_padrao,pages:Object.fromEntries(Object.entries(value.pages||{}).map(([id,p])=>[id,{...p,blocks:(p.blocks||[]).filter(b=>b.visible!==false)}])),navigation:value.navigation||null,publicNavigation:value.publicNavigation||null,caseStudies:Object.fromEntries(Object.entries(value.caseStudies||{}).map(([k,c])=>[k,c.visivel===false?{visivel:false}:{titulo:c.titulo||"",nome:c.nome||"",resumo:c.resumo||"",subtitulo:c.subtitulo||"",categoria:c.categoria||"",capa:articleImageUrl(c.capa)||"",capa_alt:c.capa_alt||"",conteudo_html:sanitizeArticleHtml(c.conteudo_html||""),visivel:c.visivel!==false}])),analytics:/^G-[A-Z0-9]+$/.test(value.analytics||"")?value.analytics:""};
  return value;
}
function jsonCopy(v){return JSON.parse(JSON.stringify(v));}
async function loadFromFirestore(){
  var f=ADMIN.fb.fns;
  var manifest=await getGitManifest().catch(()=>null);
  var snaps=await Promise.all(CONTENT_KEYS.map(k=>manifest?.active&&k==="articles"?Promise.resolve(null):f.getDoc(f.doc(ADMIN.fb.db,"privateContent",k))));
  snaps.forEach((snap,i)=>{if(snap?.exists()){var key=CONTENT_KEYS[i],value=snap.data().value;ADMIN.store[key]=key==="settings"?{...ADMIN.store.settings,...value}:value;}});
  ADMIN.articlesV2=isArticleIndex(ADMIN.store.articles);if(ADMIN.articlesV2){var manifest=ADMIN.store.articles;ADMIN.store.articles=await readPrivateArticleItems(manifest,f,ADMIN.fb.db);}
  ADMIN.articleMigration=false;
  ADMIN.initialized=snaps.every((s,i)=>CONTENT_KEYS[i]==="articles"||s.exists());
  try{if(manifest?.active&&!await localEditorialRead()){var legacySnap=await f.getDoc(f.doc(ADMIN.fb.db,"privateContent","articles"));if(legacySnap.exists()){var legacyArticles=legacySnap.data().value;ADMIN.store.articles=isArticleIndex(legacyArticles)?await readPrivateArticleItems(legacyArticles,f,ADMIN.fb.db):legacyArticles;}}await loadGitEditorial(ADMIN.store.articles);}catch(e){ADMIN.gitEditorialReady=false;ADMIN.editorialError=e.message||String(e);}
  ADMIN.committed=jsonCopy(ADMIN.store);
  jrNormalizeEducation(ADMIN.store.education);
}
async function persist(coll,id,data){
  if(!canWrite())return;
  var key=coll==="projectMetrics"?"indicators":coll==="siteSettings"?"settings":coll;
  if(!CONTENT_KEYS.includes(key)||key==="articles")return;
  return await commitContent([key]);
}
async function persistDelete(coll,id){await persist(coll,id,null);}
async function commitContent(keys){
  if(!canWrite())return;
  var endBusy=adminBusyStart("Salvando alterações","Gravando e validando os dados no Firestore.");ADMIN.saving=true;ADMIN.notice="Salvando alterações…";renderAdmin();
  try{
    var f=ADMIN.fb.fns, tok=await ADMIN.user.getIdTokenResult(true);
    if(!adminTokenAuthorized(tok,ADMIN.user)||!adminSessionIsCurrent())throw Error("Sessão expirada ou sem autorização MFA.");
    var batch=f.writeBatch(ADMIN.fb.db), now=f.serverTimestamp();
    // On first save, materialize every collection to avoid fallback resurrecting deleted content.
    var settingsOnly=keys.length===1&&keys[0]==="settings";
    var selected=(ADMIN.initialized||settingsOnly?keys:CONTENT_KEYS).filter(k=>k!=="articles");
    selected.forEach(k=>{
      if(k==="articles"&&(ADMIN.articlesV2||ADMIN.articleMigration)){stageArticleItems(batch,f,now);return;}
      var value=jsonCopy(ADMIN.store[k]);
      if(new TextEncoder().encode(JSON.stringify(value)).length>750000)throw Error("Coleção excede o limite seguro: "+k);
      batch.set(f.doc(ADMIN.fb.db,"privateContent",k),{value,updatedAt:now});
      batch.set(f.doc(ADMIN.fb.db,"publicContent",k),{value:jsonCopy(publicProjection(k,value)),updatedAt:now});
    });
    batch.set(f.doc(ADMIN.fb.db,"contentVersions",uid()),{keys:selected,updatedAt:now,previous:new TextEncoder().encode(JSON.stringify(keys.length===1?ADMIN.committed?.[keys[0]]??null:null)).length<500000?JSON.stringify(keys.length===1?ADMIN.committed?.[keys[0]]??null:null):"snapshot demasiado grande; utilize backup JSON"});
    batch.set(f.doc(ADMIN.fb.db,"auditLogs",uid()),{keys:selected,updatedAt:now,action:"content-save"});
    await batch.commit();
    if(ADMIN.articleMigration)ADMIN.articlesV2=true;
    if(!settingsOnly)ADMIN.initialized=true;ADMIN.committed=jsonCopy(ADMIN.store);ADMIN.notice="Alterações salvas e conteúdo público atualizado.";
    refreshPublicContent().catch(()=>{});return true;
  }catch(e){if(ADMIN.committed)ADMIN.store=jsonCopy(ADMIN.committed);ADMIN.notice="Não foi possível salvar. Alterações revertidas: "+(e.message||e);return false;}
  finally{ADMIN.articleMigration=false;ADMIN.saving=false;endBusy();renderAdmin();}
}
async function uploadToStorage(file, item) {
  try {
    var path = "media/" + (item.visibilidade === "publico" ? "public/" : "private/") + Date.now() + "-" + file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    await ADMIN.fb.fns.uploadBytes(ADMIN.fb.fns.ref(ADMIN.fb.storage, path), file, { contentType: file.type });
    item.path=path;ADMIN.store.media.unshift(item);
    logVersion("media", item.id, "Mídia enviada ao Storage: " + file.name);
    logAudit("midia-upload", file.name + " (" + item.visibilidade + ")");
    await commitContent(["media"]);
  } catch (e) {
    ADMIN.notice = "Falha no upload: " + (e && e.message ? e.message : e) + " (verifique as regras do Storage: só o UID admin com MFA envia).";
  }
  renderAdmin();
}

/* ---------- 12. Inicialização da rota #/admin ---------- */
function initAdmin(){
 if(!firebaseConfigFilled())ADMIN.mode="pending";
 else if(isFirstAccess())ADMIN.mode="firstaccess";
 else ADMIN.mode="login";
 var origShow=show,attempted=false;
 show=function(){
  origShow();
  if(parse().view!=="admin")return;
  if(!attempted&&ADMIN.mode==="login"){attempted=true;restoreAdminSession();return;}
  if(ADMIN.mode==="ready"&&!adminSessionIsCurrent()){expireAdminSession();return;}
  renderAdmin();
 };
}
initAdmin();


function requestsHtml(){return sectionHead("Solicitações recebidas","Contatos e orçamentos registrados. Consulta somente leitura.",'<button type="button" class="btn primary" onclick="loadContactRequests()">Atualizar solicitações</button><div id="jr-requests-results" role="status"><p>Use Atualizar para consultar os últimos 100 registros.</p></div>');}
/* Read-only request list via authenticated REST; avoids the SDK Listen/WebChannel
   transport for this one screen. Firebase security rules still authorize every read. */
function decodeContactRequestValue(v){
 if(!v||typeof v!=="object")return null;
 if("stringValue" in v)return v.stringValue;
 if("timestampValue" in v)return v.timestampValue;
 if("booleanValue" in v)return v.booleanValue;
 if("integerValue" in v)return Number(v.integerValue);
 if("doubleValue" in v)return Number(v.doubleValue);
 if("arrayValue" in v)return (v.arrayValue.values||[]).map(decodeContactRequestValue);
 if("mapValue" in v)return Object.fromEntries(Object.entries(v.mapValue.fields||{}).map(([k,x])=>[k,decodeContactRequestValue(x)]));
 return null;
}
async function fetchAdminContactRequests(){
 if(!canWrite())throw Error("Sessão administrativa indisponível ou expirada. Entre novamente com Google + TOTP.");
 const user=ADMIN.fb.auth.currentUser, token=await user.getIdToken();
 const url="https://firestore.googleapis.com/v1/projects/"+encodeURIComponent(FIREBASE_CONFIG.projectId)+"/databases/(default)/documents:runQuery";
 let r;
 try{r=await fetch(url,{method:"POST",headers:{"Authorization":"Bearer "+token,"Content-Type":"application/json"},cache:"no-store",signal:AbortSignal.timeout(20000),body:JSON.stringify({structuredQuery:{from:[{collectionId:"contactRequests"}],orderBy:[{field:{fieldPath:"createdAt"},direction:"DESCENDING"}],limit:100}})});}
 catch(e){throw Error("Não foi possível conectar ao Firestore. Verifique a rede e os bloqueios do navegador (Brave Shields/extensões).");}
 if(r.status===401||r.status===403)throw Error("Firestore recusou a consulta (HTTP "+r.status+"). Verifique a sessão Google + TOTP e as regras implantadas.");
 if(!r.ok)throw Error("Firestore retornou HTTP "+r.status+".");
 const rows=await r.json();
 if(!Array.isArray(rows))throw Error("Resposta inesperada do Firestore.");
 if(rows.some(x=>x.error))throw Error("Firestore retornou erro na consulta.");
 if(!canWrite()||ADMIN.fb.auth.currentUser!==user)throw Error("Sessão administrativa alterada. Entre novamente.");
 return rows.filter(x=>x.document).map(({document:d})=>({...Object.fromEntries(Object.entries(d.fields||{}).map(([k,v])=>[k,decodeContactRequestValue(v)])),id:d.name.split("/").pop()}));
}
async function loadContactRequests(){const host=document.getElementById("jr-requests-results");if(!host)return;host.textContent="Consultando solicitações…";try{const rows=await fetchAdminContactRequests();if(!host.isConnected)return;host.replaceChildren();if(!rows.length){host.textContent="Nenhuma solicitação registrada.";return;}for(const d of rows){const el=document.createElement("details");el.className="card";const title=document.createElement("summary");const quote=d.kind==="quote"||d.requestType==="quote-request"||/^SOLICITAÇÃO DE ORÇAMENTO/i.test(d.message||"");title.textContent=[d.id,quote?"Solicitação de orçamento":"Contato",d.name,d.mailStatus].filter(Boolean).join(" · ");el.append(title);const pre=document.createElement("pre");pre.style.whiteSpace="pre-wrap";pre.textContent=JSON.stringify(Object.fromEntries(Object.entries(d).filter(([key])=>key!=="fingerprint")),null,2);el.append(pre);host.append(el);}}catch(e){if(host.isConnected)host.textContent=e.message||"Não foi possível consultar as solicitações.";}}

function jrNormalizeEducation(list){for(const e of list||[]){if(/PPGEEC/i.test(e.curso||"")&&/ingresso a confirmar|pesquisa de mestrado/i.test(e.curso||""))e.curso="Mestrado em Engenharia Elétrica e de Computação — PPGEEC";if(/PPGEEC/i.test(e.curso||"")&&/ingresso previsto/i.test(e.periodo||""))e.periodo="Em andamento · matriculado";}}
function jrProjectContent(){const q=window.jrProjectQuill;const v=ADMIN.store.projects.find(x=>x.id===ADMIN.editing?.id);return q?(q.jrBodyDirty?sanitizeArticleHtml(q.getSemanticHTML()):q.jrOriginalHtml):v?.conteudo_html||"";}
