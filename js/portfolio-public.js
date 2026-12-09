
var TITLES={inicio:"Jhonathan Ribeiro — Software & AI Architect",sobre:"Sobre mim — Jhonathan Ribeiro",projetos:"Projetos — Jhonathan Ribeiro",experiencia:"Experiência — Jhonathan Ribeiro",formacao:"Formação e conquistas — Jhonathan Ribeiro",pesquisa:"Pesquisa e IA — Jhonathan Ribeiro",stack:"Stack tecnológica — Jhonathan Ribeiro",solucoes:"Soluções — Jhonathan Ribeiro",artigos:"Artigos — Jhonathan Ribeiro",contato:"Contato — Jhonathan Ribeiro",impacto:"Impacto econômico — Jhonathan Ribeiro",admin:"Painel administrativo — Jhonathan Ribeiro",catalogo:"Projeto — Jhonathan Ribeiro","projeto-bi":"Business Intelligence — Jhonathan Ribeiro"};
var ALIAS={perfil:"sobre",trajetoria:"experiencia"};
var I18N={en:{role:"Software & AI Architect | Full Stack Engineer | Computer Vision<br>Software Engineering · Systems Architecture · Technical Leadership · Applied AI",n1:"Home",n2:"About",n3:"Projects",n4:"Experience",n5:"Education & achievements",n6:"Research & AI",n7:"Tech stack",n8:"Solutions",n9:"Articles",n10:"Contact",theme:"Theme",avail:"Pato Branco, PR · In tech since 2017",hero:"I turn complex problems into <em>software</em>, artificial intelligence and real results.",heroSub:"Software & AI Architect experienced in building corporate platforms, Full Stack solutions, technical leadership and computer vision applied to agribusiness.",heroSub2:"From architecture to production, I build solutions that connect software engineering, AI and real business needs.",bProj:"Explore my projects",bTalk:"Let's talk",bCv:"View résumé",mainProj:"Featured projects"}};
var lang="pt";
function card(a){return '<a class="card article-row" href="#/artigo/'+encodeURIComponent(a.id)+'"><div style="flex:1"><span class="tag">'+esc(a.tag)+'</span><h3>'+esc(a.title)+'</h3><p>'+esc(a.dek)+'</p><p class="note">'+esc(a.cat)+' · '+esc(a.mins)+' min de leitura</p></div><span class="go">→</span></a>';}
document.getElementById('articles-list').innerHTML=ARTICLES.map(card).join('');
document.getElementById('home-articles').innerHTML=ARTICLES.map(card).join('');
function parse(){var h=(location.hash||"").replace(/^#\/?/,"");var p=h.split("/").filter(Boolean);if(!p.length)return{view:"inicio"};if(p[0]==="artigo"&&p[1])return{view:"artigo",id:p[1]};if(p[0]==="projeto"&&p[1])return{view:["coopersoft","soyvision","universidade","complementares","bi"].includes(p[1])?"projeto-"+p[1]:"erro"};if(p[0]==="catalogo"&&p[1])return{view:"catalogo",id:p[1]};if(ALIAS[p[0]])return{view:ALIAS[p[0]]};if(Array.from(document.querySelectorAll('[data-view]')).some(function(v){return v.dataset.view===p[0]}))return{view:p[0]};return{view:"erro"};}
function renderPost(id){var i=ARTICLES.findIndex(function(a){return a.id===id;});if(i<0){document.getElementById("post-content").textContent="Artigo não encontrado.";document.getElementById("post-nav").textContent="";return;}var a=ARTICLES[i];document.getElementById('post-content').innerHTML='<span class="tag">'+esc(a.tag)+'</span><h1>'+esc(a.title)+'</h1><p class="lead">'+esc(a.dek)+'</p><p class="note">'+esc(a.cat)+' · '+esc(a.mins)+' min de leitura · Autor: Jhonathan Ribeiro'+(a.date?' · '+esc(a.date):'')+'</p>'+(a.capa&&articleImageUrl(a.capa)?'<img class="post-cover" src="'+esc(articleImageUrl(a.capa))+'" alt="'+esc(a.alt||'')+'">':'')+'<div class="post-body">'+sanitizeArticleHtml(a.html)+'</div>';var pv=ARTICLES[(i-1+ARTICLES.length)%ARTICLES.length],nx=ARTICLES[(i+1)%ARTICLES.length];document.getElementById('post-nav').innerHTML='<a class="btn" href="#/artigo/'+encodeURIComponent(pv.id)+'">← Anterior</a><a class="btn" href="#/artigo/'+encodeURIComponent(nx.id)+'">Próximo →</a>';mountArticleVideos(document.getElementById("post-content"));document.title=(a.seoTitle||a.title)+" — "+(window.CMS_PUBLIC_NAME||"Jhonathan Ribeiro");var desc=document.querySelector('meta[name="description"]');if(desc)desc.content=a.seoDescription||a.dek||"";}
function show(){var r=parse();document.body.classList.toggle("admin-page",r.view==="admin");var core=document.getElementById("pa-coreui-css");if(core)core.media=r.view==="admin"?"all":"not all";if(r.view!=="admin"&&typeof disposeAdminWidgets==="function"){disposeAdminWidgets();}if(r.view==="artigo")renderArticleRoute(r.id);else if(r.view==="catalogo")renderProjeto(r.id);else if(TITLES[r.view])document.title=TITLES[r.view];document.querySelectorAll('.view').forEach(function(v){v.classList.toggle('active',v.getAttribute('data-view')===r.view);});document.querySelectorAll('[data-route]').forEach(function(l){var lr=l.getAttribute('data-route');l.classList.toggle('active',lr===r.view||(r.view.indexOf('projeto-')===0&&lr==='projetos')||(r.view==='artigo'&&lr==='artigos')||(r.view==='catalogo'&&lr==='projetos'));});closeNav();window.scrollTo(0,0);if(typeof trackPortfolioPage==="function")trackPortfolioPage();}
function closeNav(){document.getElementById('sidebar').classList.remove('open');document.getElementById('scrim').classList.remove('on');document.getElementById('burger').setAttribute('aria-expanded','false');}
document.getElementById('burger').addEventListener('click',function(){var o=document.getElementById('sidebar').classList.toggle('open');document.getElementById('scrim').classList.toggle('on',o);this.setAttribute('aria-expanded',o?'true':'false');});
document.getElementById('scrim').addEventListener('click',closeNav);
document.addEventListener('keydown',function(e){if(e.key==='Escape')closeNav();});
/* Tema: respeita o sistema na primeira visita */
var saved=null;try{saved=sessionStorage.getItem('theme');}catch(e){}
if(saved){document.documentElement.setAttribute('data-theme',saved);}else if(window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches){document.documentElement.setAttribute('data-theme','dark');}
document.getElementById('themeBtn').addEventListener('click',function(){var cur=document.documentElement.getAttribute('data-theme')==='dark'?'light':'dark';document.documentElement.setAttribute('data-theme',cur);try{sessionStorage.setItem('theme',cur);}catch(e){}});
/* Idioma PT/EN (EN nas páginas principais) */
document.getElementById('langBtn').addEventListener('click',function(){lang=lang==='pt'?'en':'pt';document.documentElement.lang=lang==='pt'?'pt-BR':'en';if(lang==='en'){document.querySelectorAll('[data-i18n]').forEach(function(el){el.setAttribute('data-pt',el.innerHTML);if(!el.dataset.cmsOverride&&I18N.en[el.getAttribute('data-i18n')])el.innerHTML=I18N.en[el.getAttribute('data-i18n')];});}else{document.querySelectorAll('[data-i18n]').forEach(function(el){if(el.getAttribute('data-pt'))el.innerHTML=el.getAttribute('data-pt');});}});


/* ===== Catálogo de projetos (86) e GitHub (71) — dados em JSON, prontos para o painel administrativo da fase 2 ===== */
var PROJETOS=(PROJETOS_DATA&&PROJETOS_DATA.projetos)||[];
var FRENTES=(PROJETOS_DATA&&PROJETOS_DATA.frentes_complementares)||[];
var REPOS=(GITHUB_DATA&&GITHUB_DATA.repositorios)||[];
function projNome(slug){var n=null;PROJETOS.forEach(function(p){if(p.slug===slug)n=p.nome;});return n;}
function frentesDo(slug){return FRENTES.filter(function(f){return (f.vinculado_a||[]).indexOf(slug)>=0;});}
function frenteCard(f){
  var links=(f.vinculado_a||[]).map(function(s){return '<a class="btn" href="#/catalogo/'+esc(s)+'">'+esc(projNome(s)||s)+' →</a>';}).join('');
  var vinc=links?('<div class="cta" style="margin-top:12px;flex-wrap:wrap;gap:8px">'+links+'</div>'):'<p class="note" style="margin-top:10px">Sem projeto correspondente entre os 86 projetos consolidados — frente registrada separadamente, sem vínculo atribuído.</p>';
  return '<article class="card mini"><span class="tag">EPIC '+esc(f.epic)+' · Frente complementar</span><h3 style="font-size:17px">'+esc(f.nome)+'</h3><p>'+esc(f.escopo)+'</p><p style="margin-top:8px"><strong>Resultado esperado:</strong> '+esc(f.resultado_esperado)+'</p>'+vinc+'<p class="note" style="margin-top:10px">Frente complementar — não soma aos 86 projetos consolidados.</p></article>';
}
(function(){var g=document.getElementById('frentes-grid');if(g)g.innerHTML=FRENTES.map(frenteCard).join('');})();
function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");}
function pend(v){return (!v||v==="pendente")?"pendente":v;}
function cleanDetalhes(slug,txt){
  if(!txt||txt==="pendente")return "pendente";
  var OV={
   "backoffice":"Funcionalidade absorvida pelo módulo Projetos V2: a incorporação eliminou redundância e preservou, dentro da arquitetura atual, a funcionalidade que já existia.",
   "calculadora-tributaria":"Funcionalidades: simulações de IBS e CBS; simulação de operações de compra e venda; conferência de documentos XML; processamento em massa; histórico de simulações; memória de cálculo; exportação de resultados; consulta a regras fiscais; identificação de inconsistências. O motor oficial de cálculo é o disponibilizado pela Receita Federal — não foi desenvolvido por Jhonathan. A contribuição dele está na integração do motor ao CooperSoft, na arquitetura da aplicação, na experiência de uso, na persistência e na organização dos retornos. Também consta como ferramenta existente do catálogo do módulo Automações."
  };
  if(OV[slug])return OV[slug];
  var base=txt.split(/\s+Escopo \(EPIC [0-9]+\):/)[0];
  var parts=base.replace(/\(seção [0-9.]+\)/g,"").split(/(?<=[.!])\s+/);
  var keep=parts.filter(function(p){return !/Não afirmar|Diferenciar funcionalidades|Diferenciar ferramentas|não deve ser apresentado|Não criar|sem nomes inventados|Reconciliação com o briefing|precisam ser recuperados/i.test(p);});
  return keep.join(" ").trim()||"pendente";
}
function fillSelect(id,vals,allLabel){var el=document.getElementById(id);if(!el)return;el.innerHTML='<option value="">'+allLabel+'</option>'+vals.map(function(v){return '<option value="'+esc(v)+'">'+esc(v)+'</option>';}).join('');}
function uniq(arr){var seen={},out=[];arr.forEach(function(v){if(v&&v!=="pendente"&&!seen[v]){seen[v]=1;out.push(v);}});return out.sort(function(a,b){return a.localeCompare(b,'pt-BR');});}
var CATNOVE=["Principais projetos","Ecossistema CooperSoft","Projetos corporativos entregues","Projetos em desenvolvimento","Projetos aguardando retorno das áreas","Roadmap de inovação","Inteligência artificial e pesquisa","Projetos pessoais e Open Source","Projetos e repositórios do GitHub"];
fillSelect('f-cat',CATNOVE,"Todas as categorias");
fillSelect('f-sit',uniq(PROJETOS.map(function(x){return x.situacao;})),"Todas as situações");
fillSelect('f-tec',uniq(PROJETOS.reduce(function(a,x){return a.concat(x.tecnologias||[]);},[])),"Todas as tecnologias");
fillSelect('f-area',uniq(PROJETOS.map(function(x){return x.area_aplicacao;})),"Todas as áreas");
fillSelect('f-tipo',uniq(PROJETOS.map(function(x){return x.tipo_solucao;})),"Todos os tipos");
function projCard(x){
  var meta=[x.categoria];if(x.epic)meta.unshift("EPIC "+x.epic);if(x.area_aplicacao&&x.area_aplicacao!=="pendente")meta.push(x.area_aplicacao);
  var qual="";
  if(x.status_documentado&&(x.slug==="aplicativo-gemba"||x.slug==="app-inova"))qual='<p style="margin-top:8px;font-size:12.5px"><strong style="color:var(--ink)">Status documentado:</strong> '+esc(x.status_documentado)+' Registro único no roadmap — sem duplicação; o selo “'+esc(x.situacao)+'” é a classificação oficial do portfólio, qualificada por este status.</p>';
  return '<article class="card mini"><span class="tag'+(x.situacao==="Em produção"||x.situacao==="Entregue"?' g':'')+'">'+esc(x.situacao)+'</span><h3 style="font-size:17px">'+esc(x.nome)+'</h3><p>'+esc(x.resumo==="pendente"?"Registro pendente de confirmação na fonte original.":x.resumo)+'</p>'+qual+'<p style="margin-top:8px;font-size:12.5px">'+esc(meta.join(" · "))+'</p><div class="cta" style="margin-top:12px"><a class="btn" href="#/catalogo/'+esc(x.slug)+'">Detalhes →</a></div></article>';
}
function isPublicProject(x){return x.visivel!==false&&!/^A identificar/i.test(x.nome||"");}
function renderCatalog(){
  var q=(document.getElementById('f-q').value||"").toLowerCase(),cat=document.getElementById('f-cat').value,sit=document.getElementById('f-sit').value,tec=document.getElementById('f-tec').value,area=document.getElementById('f-area').value,tipo=document.getElementById('f-tipo').value;
  var out=PROJETOS.filter(function(x){
    if(!isPublicProject(x))return false;
    if(cat&&(x.categorias||[]).indexOf(cat)<0)return false;
    if(sit&&x.situacao!==sit)return false;
    if(tec&&(x.tecnologias||[]).indexOf(tec)<0)return false;
    if(area&&x.area_aplicacao!==area)return false;
    if(tipo&&x.tipo_solucao!==tipo)return false;
    if(q){var hay=(x.nome+" "+x.resumo+" "+x.categoria+" "+(x.tecnologias||[]).join(" ")+" "+(x.area_aplicacao||"")+" EPIC "+(x.epic||"")+" "+(x.escopo||"")+" "+(x.resultado_esperado||"")+" "+(x.status_documentado||"")+" "+(x.observacao||"")).toLowerCase();if(hay.indexOf(q)<0)return false;}
    return true;
  });
  document.getElementById('cat-grid').innerHTML=out.length?out.map(projCard).join(''):'<p class="sub">Nenhum projeto encontrado com esses filtros.</p>';
  document.getElementById('cat-count').textContent=out.length+" de "+PROJETOS.filter(isPublicProject).length+" projetos identificados exibidos.";
}
['f-q','f-cat','f-sit','f-tec','f-area','f-tipo'].forEach(function(id){var el=document.getElementById(id);if(el){el.addEventListener('input',renderCatalog);el.addEventListener('change',renderCatalog);}});
renderCatalog();
function renderProjeto(slug){
  var box=document.getElementById('catalogo-detail');
  var x=null;PROJETOS.forEach(function(p){if(p.slug===slug&&isPublicProject(p))x=p;});
  if(!x){box.innerHTML='<h1 class="page-title">Projeto não encontrado</h1><p class="lead">Este registro não existe no catálogo.</p><div class="cta"><a class="btn primary" href="#/projetos">Voltar ao catálogo</a></div>';return;}
  document.title=x.nome+" — Projetos — Jhonathan Ribeiro";
  var epicTxt=x.epic?("EPIC "+x.epic):(x.slug==="soyvision"?"Múltiplos EPICs — ver nota abaixo":(x.slug==="calculadora-tributaria"?"Sem número de EPIC no documento-fonte — ferramenta do catálogo do módulo Automações (EPIC 029)":"—"));
  var rows=[["Número de EPIC",epicTxt],["Categoria",x.categoria],["Categorias do catálogo",(x.categorias||[]).join("; ")],["Situação",x.situacao],["Origem",x.origem==="corporativa"?"Corporativa":(x.origem==="pendente"?"pendente":x.origem)],["Projeto principal",x.projeto_principal||"—"],["Área de aplicação",pend(x.area_aplicacao)],["Tipo de solução",pend(x.tipo_solucao)],["Estágio",x.estagio||"—"],["Registro histórico",x.registro_historico?"Sim":"Não"]];
  if(x.status_documentado&&(x.slug==="aplicativo-gemba"||x.slug==="app-inova"))rows.push(["Status documentado",x.status_documentado]);
  var h='<div class="crumbs"><a href="#/inicio">Início</a> / <a href="#/projetos">Projetos</a> / '+esc(x.nome)+'</div>';
  h+='<span class="tag'+(x.situacao==="Em produção"||x.situacao==="Entregue"?' g':'')+'">'+esc(x.situacao)+'</span><h1 class="page-title">'+esc(x.nome)+'</h1>';
  h+='<p class="lead">'+esc(x.resumo==="pendente"?"Registro pendente de confirmação na fonte original — nenhum nome ou descrição é inventado para este projeto.":x.resumo)+'</p>';
  if(x.status_documentado&&(x.slug==="aplicativo-gemba"||x.slug==="app-inova"))h+='<div class="card" style="margin-top:16px"><span class="tag g">Status documentado</span><p style="margin-top:8px"><strong>'+esc(x.status_documentado)+'.</strong> Este é o registro único deste projeto no catálogo — ele também aparece como evolução planejada no roadmap, sem duplicação. A situação “'+esc(x.situacao)+'” acima é a classificação oficial do portfólio (grupo dos 52 planejados), qualificada por este status documentado.</p></div>';
  var det=cleanDetalhes(x.slug,x.detalhes);
  if(det&&det!=="pendente")h+='<h3>Detalhes</h3><p>'+esc(det)+'</p>';
  if(x.escopo)h+='<h3>Escopo'+(x.epic?' (EPIC '+esc(x.epic)+')':'')+'</h3><p>'+esc(x.escopo)+'</p>';
  if(x.resultado_esperado)h+='<h3>Resultado esperado</h3><p>'+esc(x.resultado_esperado)+'</p>';
  if(x.slug==="backoffice")h+='<div class="card" style="margin-top:16px"><span class="tag g">Incorporado ao Projetos V2</span><p style="margin-top:8px">Legado cuja funcionalidade foi <strong>absorvida pelo módulo Projetos V2</strong>: a incorporação eliminou redundância e preservou, dentro da arquitetura atual, a funcionalidade que já existia.</p></div>';
  if(x.slug==="aplicativo-gemba")h+='<p class="note" style="margin-top:12px">Status documentado: praticamente pronto, aguardando validação da área. Registro único no roadmap — sem duplicação.</p>';
  if(x.slug==="app-inova")h+='<p class="note" style="margin-top:12px">Status documentado: aguardando retorno por solicitação da área. Registro único no roadmap — sem duplicação.</p>';
  if(x.slug==="soyvision"&&x.observacao)h+='<h3>Números de EPIC</h3><p>'+esc(x.observacao)+'</p>';
  if(x.slug==="calculadora-tributaria"&&x.observacao)h+='<p class="note" style="margin-top:12px">'+esc(x.observacao)+'</p>';
  h+='<h3>Cadastro</h3><div class="card" style="padding:6px 20px"><div class="timeline">'+rows.map(function(r){return '<div class="tl" style="padding:11px 0"><time>'+esc(r[0])+'</time><div><p style="margin:0">'+esc(r[1])+'</p></div></div>';}).join('')+'</div></div>';
  if(x.tecnologias&&x.tecnologias.length)h+='<h3>Tecnologias</h3><div class="chips">'+x.tecnologias.map(function(t){return '<span>'+esc(t)+'</span>';}).join('')+'</div>';
  if(x.frentes_relacionadas&&x.frentes_relacionadas.length){var seenF={},fr=uniq(x.frentes_relacionadas.map(function(t){return t;}));var frD=fr.filter(function(t){var k=t.toLowerCase();if(seenF[k])return false;seenF[k]=1;return true;});h+='<h3>Frentes relacionadas</h3><div class="chips">'+frD.map(function(t){return '<span>'+esc(t)+'</span>';}).join('')+'</div><p class="note" style="margin-top:10px">Frentes vinculadas a este projeto — não somam novos projetos aos 86 do portfólio consolidado.</p>';}
  var fc=frentesDo(x.slug);
  if(fc.length)h+='<h3>Frentes complementares vinculadas</h3>'+fc.map(function(f){return '<div class="card" style="margin-top:12px"><span class="tag">EPIC '+esc(f.epic)+' · Frente complementar</span><h3 style="font-size:17px;margin:8px 0 6px">'+esc(f.nome)+'</h3><p>'+esc(f.escopo)+'</p><p style="margin-top:8px"><strong>Resultado esperado:</strong> '+esc(f.resultado_esperado)+'</p></div>';}).join('')+'<p class="note" style="margin-top:10px">Frentes complementares vinculadas a este projeto — não somam aos 86 projetos consolidados.</p>';
  if(x.slug==="soyvision")h+='<div class="cta"><a class="btn primary" href="#/projeto/soyvision">Estudo de caso completo do SoyVision →</a></div>';
  if(x.slug==="universidade-tradicao")h+='<div class="cta"><a class="btn primary" href="#/projeto/universidade">Estudo de caso completo →</a></div>';
  if(x.slug==="business-intelligence-dashboards-relatorios-historicos"||x.slug==="business-intelligence-dashboards-relatorios")h+='<div class="cta"><a class="btn primary" href="#/projeto/bi">Estudo de caso de Business Intelligence →</a></div>';
  if(x.projeto_principal==="CooperSoft")h+='<div class="cta"><a class="btn" href="#/projeto/coopersoft">Projeto principal: CooperSoft →</a></div>';
  h+='<div class="cta" style="margin-top:22px"><a class="btn" href="#/projetos">← Voltar ao catálogo</a></div>';
  box.innerHTML=h;
}
/* ===== GitHub ===== */
var GTIPO={original:"Original",fork:"Fork",exercicio:"Exercício",estudo:"Estudo",sistema:"Sistema"};
fillSelect('g-cat',uniq(REPOS.map(function(r){return r.categoria;})),"Todas as categorias");
fillSelect('g-tipo',uniq(REPOS.map(function(r){return r.tipo;})).map(function(t){return t;}),"Todos os tipos");
(function(){var el=document.getElementById('g-tipo');if(el){for(var i=0;i<el.options.length;i++){var v=el.options[i].value;if(GTIPO[v])el.options[i].textContent=GTIPO[v];}}})();
function fmtD(iso){if(!iso)return "—";var d=new Date(iso);return ("0"+d.getUTCDate()).slice(-2)+"/"+("0"+(d.getUTCMonth()+1)).slice(-2)+"/"+d.getUTCFullYear();}
function repoRow(r){
  var desc=r.descricao||((r.finalidade&&r.finalidade!=="a confirmar")?r.finalidade:"Descrição pendente.");
  var meta=[GTIPO[r.tipo]||r.tipo,r.categoria,r.linguagem||"linguagem não identificada","★ "+r.stars,"forks "+r.forks,"criado em "+fmtD(r.criado_em),"atualizado em "+fmtD(r.atualizado_em)];if(r.fork)meta.push("fork");if(r.arquivado)meta.push("arquivado");
  return '<article class="card article-row"><div style="flex:1"><span class="tag">'+esc(GTIPO[r.tipo]||r.tipo)+' · '+esc(r.categoria)+'</span><h3 style="font-size:19px">'+esc(r.nome)+'</h3><p>'+esc(desc)+'</p><p style="margin-top:8px;font-size:12.5px">'+esc(meta.join(" · "))+'</p></div><a class="btn" href="'+esc(r.url)+'" target="_blank" rel="noopener">GitHub ↗</a></article>';
}
function renderGH(){
  var q=(document.getElementById('g-q').value||"").toLowerCase(),cat=document.getElementById('g-cat').value,tipo=document.getElementById('g-tipo').value;
  var out=REPOS.filter(function(r){
    if(r.visivel===false)return false;if(cat&&r.categoria!==cat)return false;
    if(tipo&&r.tipo!==tipo)return false;
    if(q){var hay=(r.nome+" "+(r.descricao||"")+" "+(r.finalidade||"")+" "+(r.linguagem||"")+" "+r.categoria).toLowerCase();if(hay.indexOf(q)<0)return false;}
    return true;
  });
  document.getElementById('gh-list').innerHTML=out.length?out.map(repoRow).join(''):'<p class="sub">Nenhum repositório encontrado com esses filtros.</p>';
  document.getElementById('gh-count').textContent=out.length+" de "+REPOS.length+" repositórios públicos exibidos · snapshot de 08/12/2026.";
}
['g-q','g-cat','g-tipo'].forEach(function(id){var el=document.getElementById(id);if(el){el.addEventListener('input',renderGH);el.addEventListener('change',renderGH);}});
renderGH();
/* ===== Simulador de custos de licenciamento ===== */
function brl(v){return v.toLocaleString('pt-BR',{style:'currency',currency:'BRL',maximumFractionDigits:0});}
function num(id){var v=parseFloat(document.getElementById(id).value);return isNaN(v)?0:v;}
var SIMPRESETS={
 "jira-prem":{users:600,mode:"anual",price:129.17,label:"Jira Cloud Premium — US$ 77.500/ano para 600 usuários (US$ 129,17 por licença/ano)"},
 "jira-std":{users:600,mode:"anual",price:76.67,label:"Jira Cloud Standard — US$ 46.000/ano para 600 usuários (US$ 76,67 por licença/ano)"},
 "thoughtfarmer":{users:1000,mode:"mensal",price:5,label:"ThoughtFarmer — US$ 5 por usuário/mês, faixa de 1.000–1.999 usuários"},
 "talentlms":{users:1000,mode:"anual",price:9.35,label:"TalentLMS Pro — US$ 9.348/ano para até 1.000 usuários (US$ 9,35 por licença/ano)"},
 "chatgpt1000":{users:1000,mode:"mensal",price:20,label:"ChatGPT Business — US$ 20 por usuário/mês (anual), 1.000 usuários"},
 "chatgpt600":{users:600,mode:"mensal",price:20,label:"ChatGPT Business — US$ 20 por usuário/mês (anual), 600 usuários"}
};
function simCalc(){
  var users=num('sim-users'),mode=document.getElementById('sim-mode').value,price=num('sim-price'),fx=num('sim-fx'),years=Math.max(1,Math.round(num('sim-years'))),reaj=num('sim-reaj')/100,desc=num('sim-desc')/100,impl=num('sim-impl'),infra=num('sim-infra'),manut=num('sim-manut');
  var perYearUSD=mode==="mensal"?price*12:price;
  var anual=users*perYearUSD*fx*(1-desc);
  var acum=0;for(var y=0;y<years;y++){acum+=anual*Math.pow(1+reaj,y);}acum+=impl;
  var interno=(infra+manut)*years;
  var dif=acum-interno;
  document.getElementById('out-anual').textContent=brl(anual);
  document.getElementById('out-acum').textContent=brl(acum);
  document.getElementById('out-interno').textContent=brl(interno);
  document.getElementById('out-dif').textContent=brl(dif);
  var preset=document.getElementById('sim-preset').value;
  var prem=[
    "Cenário: "+(SIMPRESETS[preset]?SIMPRESETS[preset].label:"personalizado, com valores informados manualmente")+".",
    users+" usuários × "+(mode==="mensal"?("US$ "+price.toFixed(2)+" por usuário/mês × 12 meses"):("US$ "+price.toFixed(2)+" por licença/ano"))+" × câmbio de R$ "+fx.toFixed(2)+".",
    "Desconto contratual aplicado: "+(desc*100).toFixed(1)+"% sobre o licenciamento.",
    "Reajuste anual do licenciamento: "+(reaj*100).toFixed(1)+"% ao ano, por "+years+" ano(s).",
    "Custos de implantação (únicos, contratação externa): "+brl(impl)+".",
    "Solução interna: infraestrutura própria de "+brl(infra)+"/ano + manutenção e operação de "+brl(manut)+"/ano, sem reajuste aplicado, totalizando "+brl(interno)+" no período.",
    "A diferença econômica potencial compara os dois cenários nas premissas acima; não representa contratos cancelados nem economia auditada, e não há equivalência funcional integral presumida entre produtos."
  ];
  document.getElementById('sim-premissas').innerHTML=prem.map(function(p){return '<li>'+esc(p)+'</li>';}).join('');
}
document.getElementById('sim-preset').addEventListener('change',function(){var p=SIMPRESETS[this.value];if(p){document.getElementById('sim-users').value=p.users;document.getElementById('sim-mode').value=p.mode;document.getElementById('sim-price').value=p.price;}simCalc();});
['sim-users','sim-mode','sim-price','sim-fx','sim-years','sim-reaj','sim-desc','sim-impl','sim-infra','sim-manut'].forEach(function(id){var el=document.getElementById(id);el.addEventListener('input',simCalc);el.addEventListener('change',simCalc);});
simCalc();

