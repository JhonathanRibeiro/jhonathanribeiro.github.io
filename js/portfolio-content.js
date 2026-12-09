/* Read public projections only. Never query administrative collections. */
function safeUrl(v){try{let u=new URL(v,location.origin);return ["https:","mailto:"].includes(u.protocol)||u.origin===location.origin&&u.protocol==="http:"?u.href:"";}catch{return "";}}
function updatePublicProfile(v){
  var name=document.querySelector(".side-name"),role=document.querySelector(".side-role"),loc=document.querySelector(".side-loc"),avatar=document.querySelector(".avatar");
  if(v.nome)name.textContent=v.nome;if(v.titulo)role.textContent=v.titulo;
  if(v.localizacao)loc.textContent=v.localizacao+" · "+(v.idiomas||[]).map(x=>x.idioma+" "+x.nivel).join(" · ");
  if(v.foto&&safeUrl(v.foto))avatar.src=safeUrl(v.foto);
  if(v.bio)document.querySelector('[data-view="sobre"] .lead').textContent=v.bio;
  if(v.resumo)document.querySelector('[data-view="inicio"] [data-i18n="heroSub2"]').textContent=v.resumo;
}
function updatePublicTimeline(v){document.querySelector('[data-view="experiencia"] .timeline').innerHTML=v.map(x=>'<div class="tl"><time>'+esc(x.periodo)+'</time><div><h3>'+esc(x.cargo)+'</h3><div class="co">'+esc(x.empresa)+'</div><p>'+esc(x.descricao)+'</p></div></div>').join("");}
function updatePublicEducation(v){document.querySelector('[data-view="formacao"] .grid2').innerHTML=v.map(x=>'<article class="card mini"><span class="tag">'+esc(x.periodo)+'</span><h3>'+esc(x.curso)+'</h3><p>'+esc(x.instituicao)+'</p><p>'+esc(x.descricao)+'</p></article>').join("");}
function updatePublicContacts(v){var grid=document.querySelector('[data-view="contato"] .grid2');grid.innerHTML=v.map(x=>{var raw=x.valor||"",url=safeUrl(raw.includes("@")&&!raw.includes("://")?"mailto:"+raw:raw);return '<div class="card"><h3>'+esc(x.canal)+'</h3>'+(url?'<a class="btn" href="'+esc(url)+'" rel="noopener noreferrer">'+esc(x.canal)+' →</a>':'<p>'+esc(raw)+'</p>')+'</div>';}).join("");}
function updatePublicIndicators(v){
var stats=document.querySelectorAll('[data-view="inicio"] .stat strong'), values=[brl(v.economia_estimada_anual)+"/ano",brl(v.potencial_portfolio)+"+/ano",v.projetos_portfolio,v.entregas_12m,v.usuarios_recorrentes,v.residencia_posicao];values.forEach((x,i)=>{if(stats[i]&&x!=null)stats[i].textContent=x;});
}
function applyPublicCollection(k,v){
if(k==="articles"){ARTICLES=v.map(x=>({id:x.slug||x.id,title:x.titulo,dek:x.subtitulo||x.resumo,cat:x.categoria,tag:(x.tags||[])[0]||x.categoria,mins:x.leitura_min||0,html:articleBody(x),capa:articleImageUrl(x.capa),alt:x.capa_alt||"",seoTitle:x.seo_titulo||"",seoDescription:x.seo_descricao||"",date:x.publicado_em||""}));document.getElementById("articles-list").innerHTML=ARTICLES.map(card).join("");document.getElementById("home-articles").innerHTML=ARTICLES.slice(0,3).map(card).join("");}
if(k==="projects"){PROJETOS=v.map(x=>({...x,categorias:[x.categoria],area_aplicacao:x.area,tipo_solucao:x.tipo}));renderCatalog();}
if(k==="repos"){REPOS=v.map(x=>({...x,url:safeUrl(x.url),descricao:x.descricao_personalizada||x.descricao}));renderGH();}
if(k==="profile")updatePublicProfile(v);
if(k==="experiences")updatePublicTimeline(v);
if(k==="education")updatePublicEducation(v);
if(k==="contacts")updatePublicContacts(v);
if(k==="indicators")updatePublicIndicators(v);
if(k==="settings"){if(v.curriculo_url&&safeUrl(v.curriculo_url))document.querySelector('[data-i18n="bCv"]').href=safeUrl(v.curriculo_url);}
}
async function refreshPublicContent(){
  var appMod=await import(firebaseCdnUrl("app")),fs=await import(firebaseCdnUrl("firestore"));
  var app=appMod.getApps().length?appMod.getApp():appMod.initializeApp(FIREBASE_CONFIG),db=fs.getFirestore(app);
  var result=await Promise.allSettled(CONTENT_KEYS.map(k=>fs.getDoc(fs.doc(db,"publicContent",k))));
  result.forEach((r,i)=>{if(r.status==="fulfilled"&&r.value.exists())applyPublicCollection(CONTENT_KEYS[i],r.value.data().value);});
  var route=parse();if(route.view==="artigo")renderPost(route.id);if(route.view==="catalogo")renderProjeto(route.id);
}
