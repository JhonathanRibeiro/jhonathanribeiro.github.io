
var TITLES={inicio:"Jhonathan Ribeiro — Software & AI Architect",sobre:"Sobre mim — Jhonathan Ribeiro",projetos:"Projetos — Jhonathan Ribeiro",experiencia:"Experiência — Jhonathan Ribeiro",formacao:"Formação e conquistas — Jhonathan Ribeiro",pesquisa:"Pesquisa e IA — Jhonathan Ribeiro",stack:"Stack tecnológica — Jhonathan Ribeiro",solucoes:"Soluções — Jhonathan Ribeiro",artigos:"Artigos — Jhonathan Ribeiro",contato:"Contato — Jhonathan Ribeiro",impacto:"Impacto econômico — Jhonathan Ribeiro",admin:"Painel administrativo — Jhonathan Ribeiro",catalogo:"Projeto — Jhonathan Ribeiro","projeto-bi":"Business Intelligence — Jhonathan Ribeiro"};
var ALIAS={perfil:"sobre",trajetoria:"experiencia"};
var I18N={en:{role:"Software & AI Architect | Full Stack Engineer | Computer Vision<br>Software Engineering · Systems Architecture · Technical Leadership · Applied AI",n1:"Home",n2:"About",n3:"Projects",n4:"Experience",n5:"Education & achievements",n6:"Research & AI",n7:"Tech stack",n8:"Solutions",n9:"Articles",n10:"Contact",theme:"Theme",avail:"Pato Branco, PR · In tech since 2017",hero:"I turn complex problems into <em>software</em>, artificial intelligence and real results.",heroSub:"Software & AI Architect experienced in building corporate platforms, Full Stack solutions, technical leadership and computer vision applied to agribusiness.",heroSub2:"From architecture to production, I build solutions that connect software engineering, AI and real business needs.",bProj:"Explore my projects",bTalk:"Request a proposal",bCv:"View résumé",mainProj:"Featured projects"}};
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
function projCard(x){var meta=jrCommercialCategories(x);if(x.area_aplicacao&&x.area_aplicacao!=="pendente")meta.push(x.area_aplicacao);var desc=jrCommercialText(x.resumo);return '<article class="card mini jr-solution-card"><span class="tag'+(x.situacao==="Em produção"||x.situacao==="Entregue"?' g':'')+'">'+esc(x.situacao)+'</span><h3>'+esc(x.nome)+'</h3>'+(desc?'<p>'+esc(desc)+'</p>':'')+'<p class="note">'+esc(meta.join(" · "))+'</p><div class="chips">'+(x.tecnologias||[]).slice(0,4).map(t=>'<span>'+esc(t)+'</span>').join("")+'</div><div class="cta"><a class="btn" href="#/catalogo/'+encodeURIComponent(x.slug)+'">Explorar solução →</a></div></article>';}
function isPublicProject(x){return x.visivel!==false&&!/^A identificar/i.test(x.nome||"");}
function jrShowcaseProject(x){return isPublicProject(x)&&["Em produção","Entregue","Incorporado a outra solução","Em desenvolvimento"].includes(x.situacao)&&x.resumo!=="pendente";}
function jrCommercialCategories(x){return (x.categorias||[x.categoria]).filter(t=>t&&!/aguardando|roadmap|planejado|paralisad/i.test(t));}
function jrCommercialText(s){return String(s||"").split(/(?<=[.!?])\s+/).filter(t=>!/(aguardando|paralisad|pendente de|status documentado|registro único|documento.fonte|conferência documental|epic|roadmap|sem número)/i.test(t)).join(" ").trim();}
function renderCatalog(){
  var q=(document.getElementById('f-q').value||"").toLowerCase(),cat=document.getElementById('f-cat').value,sit=document.getElementById('f-sit').value,tec=document.getElementById('f-tec').value,area=document.getElementById('f-area').value,tipo=document.getElementById('f-tipo').value;
  var out=PROJETOS.filter(function(x){
    if(!jrShowcaseProject(x))return false;
    if(cat&&jrCommercialCategories(x).indexOf(cat)<0)return false;
    if(sit&&x.situacao!==sit)return false;
    if(tec&&(x.tecnologias||[]).indexOf(tec)<0)return false;
    if(area&&x.area_aplicacao!==area)return false;
    if(tipo&&x.tipo_solucao!==tipo)return false;
    if(q){var hay=(x.nome+" "+x.resumo+" "+x.categoria+" "+(x.tecnologias||[]).join(" ")+" "+(x.area_aplicacao||"")+" EPIC "+(x.epic||"")+" "+(x.escopo||"")+" "+(x.resultado_esperado||"")+" "+(x.status_documentado||"")+" "+(x.observacao||"")).toLowerCase();if(hay.indexOf(q)<0)return false;}
    return true;
  });
  document.getElementById('cat-grid').innerHTML=out.length?out.map(projCard).join(''):'<p class="sub">Nenhum projeto encontrado com esses filtros.</p>';
  document.getElementById('cat-count').textContent=out.length+" de "+PROJETOS.filter(jrShowcaseProject).length+" soluções selecionadas.";
}
['f-q','f-cat','f-sit','f-tec','f-area','f-tipo'].forEach(function(id){var el=document.getElementById(id);if(el){el.addEventListener('input',renderCatalog);el.addEventListener('change',renderCatalog);}});
renderCatalog();
function renderProjeto(slug){
var box=document.getElementById("catalogo-detail"),x=PROJETOS.find(p=>p.slug===slug&&jrShowcaseProject(p));if(!x){box.innerHTML='<h1 class="page-title">Explore o portfólio</h1><p class="lead">Este projeto não faz parte da seleção pública atual.</p><a class="btn primary" href="#/projetos">Ver soluções e estudos de caso</a>';return;}
document.title=x.nome+" — Projetos — Jhonathan Ribeiro";var desc=jrCommercialText(x.resumo),detail=jrCommercialText(cleanDetalhes(x.slug,x.detalhes)),scope=jrCommercialText(x.escopo),result=jrCommercialText(x.resultado_esperado);
var out='<div class="crumbs"><a href="#/inicio">Início</a> / <a href="#/projetos">Projetos</a></div><span class="tag">'+esc(x.situacao)+'</span><h1 class="page-title">'+esc(x.nome)+'</h1><p class="lead">'+esc(desc)+'</p>';
if(detail&&detail!=="pendente"&&detail!==desc)out+='<section class="blk"><h2>Sobre a solução</h2><p>'+esc(detail)+'</p></section>';
if(scope&&scope!==detail&&scope!==desc)out+='<section class="blk"><h2>Escopo técnico</h2><p>'+esc(scope)+'</p></section>';
if(result&&result!=="pendente")out+='<section class="blk"><h2>Objetivo de negócio</h2><p>'+esc(result)+'</p></section>';
var items=[["Categoria",jrCommercialCategories(x)[0]],["Área de aplicação",x.area_aplicacao],["Tipo de solução",x.tipo_solucao],["Ecossistema",x.projeto_principal]].filter(r=>r[1]&&r[1]!=="pendente");
if(items.length)out+='<section class="blk"><div class="grid2">'+items.map(r=>'<div class="card mini"><span class="note">'+esc(r[0])+'</span><h3>'+esc(r[1])+'</h3></div>').join("")+'</div></section>';
if(x.tecnologias?.length)out+='<h3>Tecnologias</h3><div class="chips">'+x.tecnologias.map(t=>'<span>'+esc(t)+'</span>').join("")+'</div>';
var cases={"soyvision":"soyvision","universidade-tradicao":"universidade","business-intelligence-dashboards-relatorios":"bi","business-intelligence-dashboards-relatorios-historicos":"bi"},route=cases[x.slug]||(x.projeto_principal==="CooperSoft"?"coopersoft":"");
out+='<div class="cta">'+(route?'<a class="btn" href="#/projeto/'+route+'">Estudo de caso completo →</a>':'')+'<a class="btn primary" href="#/contato">Conversar sobre uma solução</a><a class="btn" href="#/projetos">Voltar aos projetos</a></div>';box.innerHTML=out;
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

