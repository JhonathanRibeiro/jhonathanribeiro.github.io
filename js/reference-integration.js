/* Reference HTML is the public design; existing editorial data and admin remain intact.
   Public quote intake only: no pricing, hours or simulator access is computed here.
   The private simulator is released manually after a quote request is evaluated. */
const byId=id=>document.getElementById(id),routeMap={home:"inicio",simulator:"contato/orcamento",portfolio:"projetos",demos:"demos",about:"sobre",method:"metodo",blog:"artigos",contact:"contato"};
let contactWidget=null,contactBusy=false,contactInitialized=false,reference=newRef(),quoteRequestMode=false;
let contactTarget="direct";
function contactEl(id){return byId(contactTarget==="quote"?"jr-intake-"+id:id);}
function useContactTarget(target){if(contactTarget===target)return true;if(contactBusy)return false;resetContactChallenge();contactTarget=target;return true;}
function newRef(){return "JR-"+new Date().getFullYear()+"-"+crypto.randomUUID().replaceAll("-","").slice(0,16).toUpperCase();}
function safeText(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
/* Structured quote request reusing the contact form. The Worker refuses
   kind:"quote" on /contact (403, private simulator invite only) and forwards
   only name/company/email/message, so the request is sent as kind:"contact"
   with the structured fields embedded at the top of the message. Extra
   payload fields (requestType, phone) are kept for a future backend that
   forwards them; today they are ignored server-side. */
function jrSetQuoteRequestMode(on){
  quoteRequestMode=!!on;
  const box=contactEl("quote-contact-summary"),button=contactEl("contact-submit"),label=contactEl("contact-message-label"),field=contactEl("contact-message");
  box.classList.toggle("hidden",!quoteRequestMode);box.replaceChildren();
  if(quoteRequestMode){
    const title=document.createElement("p");title.className="font-bold";title.textContent="Solicitação de orçamento";
    const text=document.createElement("p");text.className="mt-1";
    text.textContent="Descreva sua necessidade abaixo. Vou avaliar o pedido e entrar em contato para alinhar escopo, prazo e investimento. O acesso ao simulador não é automático: ele é liberado somente após essa avaliação.";
    const direct=document.createElement("button");direct.type="button";direct.className="text-blue-500 underline mt-2 text-xs";
    direct.textContent="Enviar contato direto em vez disso";direct.onclick=()=>jrSetQuoteRequestMode(false);
    box.append(title,text,direct);
  }
  button.innerHTML='<i data-lucide="send" class="w-4 h-4"></i> '+(quoteRequestMode?"Enviar solicitação de orçamento":"Enviar mensagem");
  if(label)label.textContent=quoteRequestMode?"Descrição da necessidade *":"Mensagem / Desafio técnico *";
  if(field)field.placeholder=quoteRequestMode?"Descreva o que você precisa: problema a resolver, tipo de solução (sistema, aplicativo, site, automação ou consultoria), contexto e prazos desejados...":"Conte brevemente sobre o problema que precisa resolver ou oportunidade de colaboração...";
  if(window.lucide)lucide.createIcons();
}
function jrRequestQuoteAccess(){
  navigateTo("contact");
  jrSetQuoteRequestMode(true);
  byId("contact-name")?.focus({preventScroll:true});
}
const originalNavigate=navigateTo;
navigateTo=function(view){if(view!=="simulator")window.JRQuoteIntake?.leave();originalNavigate(view);if(view==="simulator")window.JRQuoteIntake?.enter();const hash="#/"+routeMap[view];if(location.hash!==hash)history.pushState(null,"",hash);if(view==="blog")loadArticles();if(view==="contact"){jrSetQuoteRequestMode(false);initContact();}};
function readRoute(){let route=location.hash.replace(/^#\/?/,"")||"inicio";const first=route.split("/")[0],slug=route.split("/")[1];if(route!=="contato/orcamento")window.JRQuoteIntake?.leave();if(first==="admin"){location.replace(JRSiteUrl("/detalhes/#/admin"));return;}if(first==="artigo"&&slug){originalNavigate("article");loadArticle(slug);return;}if(first==="projeto"&&slug||first==="catalogo"&&slug||route.startsWith("projeto-")){const key=slug||route.slice(8),alias=key==="universidade-tradicao"?"universidade":key;if(["coopersoft","soyvision","universidade","complementares","bi"].includes(alias)){originalNavigate("projeto-"+alias);window.JRPublic?.applyCase(alias);}else{originalNavigate("project");window.JRPublic?.renderProject(key);}document.querySelectorAll('.nav-item[data-view="portfolio"]').forEach(b=>b.classList.add("active"));return;}const internal={perfil:"perfil",trajetoria:"experiencia",experiencia:"experiencia",formacao:"formacao",pesquisa:"pesquisa",stack:"stack",solucoes:"solucoes",impacto:"impacto","catalogo-completo":"portfolio"};const view=internal[route]||Object.keys(routeMap).find(k=>routeMap[k]===route)||"home";originalNavigate(view);if(["perfil","experiencia","formacao","pesquisa","stack"].includes(view))document.querySelectorAll('.nav-item[data-view="about"]').forEach(b=>b.classList.add("active"));if(["solucoes","impacto"].includes(view))document.querySelectorAll('.nav-item[data-view="portfolio"]').forEach(b=>b.classList.add("active"));if(internal[route])byId("breadcrumb-text").textContent="/ "+(["solucoes","impacto"].includes(view)?"portfólio":"sobre")+" / "+route;if(view==="blog")loadArticles();if(view==="contact")initContact();if(view==="simulator")window.JRQuoteIntake?.enter();}
window.addEventListener("hashchange",readRoute);window.addEventListener("popstate",readRoute);
// The catalog is static HTML: it must not wait for images or 3D initialization.
function initCatalogRoute(){if(location.hash.replace(/^#\/?/,"")==="demos")readRoute();}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",initCatalogRoute,{once:true});else initCatalogRoute();
openCaseModal=function(key){location.hash="/projeto/"+encodeURIComponent(key);};
const API="https://jr-editorial.rjhonathanribeiro.workers.dev";
let contactGeneration=0,turnstileLoad=null;
function loadContactTurnstile(){if(window.turnstile?.render)return Promise.resolve(window.turnstile);if(turnstileLoad)return turnstileLoad;turnstileLoad=new Promise((resolve,reject)=>{const script=document.createElement("script");const finish=()=>{clearTimeout(timer);if(window.turnstile?.render)resolve(window.turnstile);else reject(Error("O serviço de verificação não inicializou."));};const timer=setTimeout(()=>{script.remove();reject(Error("Tempo limite ao carregar a verificação."));},20000);window.jrContactTurnstileReady=finish;script.src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=jrContactTurnstileReady";script.async=true;script.onerror=()=>{clearTimeout(timer);script.remove();reject(Error("Não foi possível carregar a verificação de segurança."));};document.head.append(script);}).catch(e=>{turnstileLoad=null;throw e;});return turnstileLoad;}
let contactWatch=null,contactRetryCount=0,contactTokenReady=false;
function stopContactWatch(){if(contactWatch!==null){clearInterval(contactWatch);contactWatch=null;}}
function setContactStatus(message,retry=false){const status=contactEl("contact-status");status.textContent=message;if(retry){const b=document.createElement("button");b.type="button";b.className="ml-2 underline font-semibold";b.textContent="Refazer verificação";b.onclick=()=>{if(contactBusy)return;contactRetryCount=0;resetContactChallenge();initContact();};status.append(" ",b);}}
function resetContactChallenge(){contactGeneration++;stopContactWatch();contactTokenReady=false;if(contactWidget!==null&&window.turnstile){try{window.turnstile.remove(contactWidget);}catch{}}contactWidget=null;contactEl("contact-challenge").replaceChildren();contactInitialized=false;contactEl("contact-submit").disabled=true;}
function contactVerificationReady(gen){if(gen!==contactGeneration||contactBusy)return;stopContactWatch();contactTokenReady=true;contactRetryCount=0;contactEl("contact-submit").disabled=false;setContactStatus("Verificação concluída. Você já pode enviar.");}
function contactVerificationFailed(gen,message){if(gen!==contactGeneration||contactBusy)return;contactTokenReady=false;contactEl("contact-submit").disabled=true;setContactStatus(message,true);}
function watchContactChallenge(gen){stopContactWatch();const started=Date.now();let warned=false;contactWatch=setInterval(()=>{if(gen!==contactGeneration||contactBusy){stopContactWatch();return;}try{if(contactWidget!==null&&window.turnstile?.getResponse(contactWidget)&&!window.turnstile.isExpired?.(contactWidget)){contactVerificationReady(gen);return;}}catch{}if(!warned&&Date.now()-started>=18000){warned=true;setContactStatus("A verificação está demorando. Se necessário, refaça sem perder os dados.",true);}},1000);}
async function initContact(){if(contactInitialized||contactBusy)return;contactInitialized=true;const gen=++contactGeneration,button=contactEl("contact-submit");button.disabled=true;contactTokenReady=false;setContactStatus("Preparando verificação de segurança…",true);try{
 const r=await fetch(API+"/contact-config",{cache:"no-store",signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error("Serviço de contato retornou HTTP "+r.status+".");const cfg=await r.json();if(!cfg.enabled||!cfg.siteKey)throw Error("Serviço de contato indisponível no momento.");const ts=await loadContactTurnstile();if(gen!==contactGeneration)return;
 // Wait until the existing form has been moved into the visible wizard step and laid out.
 await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));if(gen!==contactGeneration)return;
 const host=contactEl("contact-challenge");if(!host.isConnected||!host.getClientRects().length){contactInitialized=false;setContactStatus("Abra a etapa de envio para iniciar a verificação.",true);return;}
 host.replaceChildren();setContactStatus("Verificação em andamento. Você pode refazê-la sem perder os dados.",true);
 contactWidget=ts.render(host,{sitekey:cfg.siteKey,action:"portfolio_contact",theme:"auto",language:"pt-br",size:contactTarget==="quote"&&(host.clientWidth<310||matchMedia("(max-width: 420px)").matches)?"compact":"normal",appearance:"always",retry:"auto","refresh-expired":"auto",callback:()=>contactVerificationReady(gen),"expired-callback":()=>{contactVerificationFailed(gen,"Verificação expirada. Aguarde a renovação ou refaça a verificação.");if(gen===contactGeneration&&!contactBusy)watchContactChallenge(gen);},"timeout-callback":()=>{contactVerificationFailed(gen,"A verificação excedeu o tempo limite. Tente novamente.");if(gen===contactGeneration&&!contactBusy)watchContactChallenge(gen);},"error-callback":(code)=>{contactVerificationFailed(gen,"Não foi possível concluir a verificação"+(code?" (código "+String(code)+")":"")+". Tente novamente.");if(gen===contactGeneration&&!contactBusy&&!contactWatch)watchContactChallenge(gen);},"unsupported-callback":()=>{if(gen!==contactGeneration)return;stopContactWatch();contactVerificationFailed(gen,"Este navegador não conseguiu realizar a verificação. Tente outro navegador.");}});
 if(!contactTokenReady)watchContactChallenge(gen);
 }catch(e){if(gen!==contactGeneration)return;contactInitialized=false;contactVerificationFailed(gen,e instanceof Error?e.message:"Não foi possível conectar ao serviço de contato.");}}
async function handleDirectContactSubmit(e){
  e.preventDefault();if(contactBusy)return;
  if(contactWidget===null){setContactStatus("Verifique a conexão e conclua o desafio de segurança.",true);return;}
  let token="";try{if(!turnstile.isExpired?.(contactWidget))token=turnstile.getResponse(contactWidget);}catch{}
  if(!token){setContactStatus("Conclua a verificação de segurança antes de enviar.",true);return;}
  const isQuote=quoteRequestMode,button=contactEl("contact-submit"),status=contactEl("contact-status");
  const name=contactEl("contact-name").value.trim(),company=contactEl("contact-company").value.trim(),
        email=contactEl("contact-email").value.trim(),phone=contactEl("contact-phone")?.value.trim()||"",
        description=contactEl("contact-message").value.trim();
  const message=isQuote?[
    "SOLICITAÇÃO DE ORÇAMENTO — avaliação inicial, sem compromisso",
    "Nome: "+name,
    "Empresa: "+(company||"Não informada"),
    "E-mail: "+email,
    "Telefone/WhatsApp: "+(phone||"Não informado"),
    "",
    "Descrição da necessidade:",
    description,
    "",
    "Solicito a avaliação do projeto para definição de escopo, prazo e investimento. Entendo que o acesso ao simulador não é automático e depende dessa avaliação."
  ].join("\n"):(phone?description+"\n\nTelefone/WhatsApp: "+phone:description);
  if(message.length>4000){setContactStatus("Reduza a descrição para que a solicitação completa caiba no envio.");return;}
  /* kind must stay "contact": the Worker answers 403 to kind:"quote" here. */
  const payload={kind:"contact",requestType:isQuote?"quote-request":"contact",reference,name,company,email,phone,message,consent:contactEl("contact-consent").checked,website:contactEl("contact-trap").value,token};
  contactBusy=true;stopContactWatch();button.disabled=true;
  const consent=contactEl("contact-consent"),originalLabel=button.innerHTML;
  consent.disabled=true;button.setAttribute("aria-busy","true");
  button.classList.add("jr-contact-sending");
  button.innerHTML='<span class="jr-contact-spinner" aria-hidden="true"></span><span>'+(isQuote?"Enviando orçamento…":"Enviando mensagem…")+'</span>';
  status.textContent="Enviando sua solicitação. Aguarde a confirmação, não é necessário clicar novamente.";
  const slowNotice=setTimeout(()=>{if(contactBusy)status.textContent="Sua solicitação ainda está sendo processada. Aguarde a confirmação.";},12000);
  let registered=false;
  try{
    const r=await fetch(API+"/contact",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)}),data=await r.json();
    if(!r.ok||!data.ok)throw Error(typeof data.error==="string"?data.error:"Falha no envio (HTTP "+r.status+").");
    registered=true;const sentRef=payload.reference;
    status.textContent=isQuote
      ?(data.mailSent?"Solicitação de orçamento enviada":"Solicitação de orçamento registrada; notificação por e-mail pendente")+" · "+sentRef+". Vou avaliar sua necessidade e entrar em contato para dar continuidade à solicitação."
      :(data.mailSent?"Solicitação enviada":"Solicitação registrada; e-mail pendente")+" · "+sentRef;
    showToast(safeText(status.textContent),data.mailSent?"success":"info");
    if(isQuote&&contactTarget==="quote"){
      document.dispatchEvent(new CustomEvent("jr-quote-intake-result",{detail:{reference:sentRef,registered:true,mailSent:!!data.mailSent}}));
    }else if(data.mailSent){
      e.target.reset();reference=newRef();jrSetQuoteRequestMode(false);
    }
    if(data.mailSent&&isQuote&&typeof confetti==="function"&&!matchMedia("(prefers-reduced-motion: reduce)").matches)confetti({particleCount:90,spread:65,origin:{y:.75}});
  }catch(err){status.textContent="Não foi possível confirmar o envio. "+(err?.message||"Tente novamente.")+" Seus dados foram preservados.";showToast("Não foi possível confirmar o envio. Confira a mensagem.","info");}
  finally{
    clearTimeout(slowNotice);contactBusy=false;consent.disabled=false;
    button.removeAttribute("aria-busy");button.classList.remove("jr-contact-sending");
    button.disabled=true;
    if(registered&&isQuote&&contactTarget==="quote"){
      button.textContent="Solicitação registrada";
      resetContactChallenge();
    }else{
      if(button.querySelector(".jr-contact-spinner"))button.innerHTML=originalLabel;
      if(window.lucide)lucide.createIcons();
      if(contactWidget!==null){contactTokenReady=false;try{turnstile.reset(contactWidget);watchContactChallenge(contactGeneration);}catch{resetContactChallenge();setContactStatus("Renove a verificação para um novo envio.",true);}}
    }
  }
}

// Public article dates: distinguish date-only legacy records from exact publication instants.
const jrArticleZone="America/Sao_Paulo";
const jrArticleDay=new Intl.DateTimeFormat("en-CA",{timeZone:jrArticleZone,year:"numeric",month:"2-digit",day:"2-digit"});
function jrDayIndex(d){const p=Object.fromEntries(jrArticleDay.formatToParts(d).map(v=>[v.type,v.value]));return Date.UTC(+p.year,+p.month-1,+p.day)/86400000;}
function jrArticleDate(raw,now=Date.now()){
 if(!raw)return "";
 const v=String(raw).trim(),m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
 if(m){const d=new Date(Date.UTC(+m[1],+m[2]-1,+m[3]));if(!Number.isFinite(+d)||d.toISOString().slice(0,10)!==v)return "";const days=jrDayIndex(new Date(now))-(+d/86400000);const abs=m[3]+"/"+m[2]+"/"+m[1];return abs+(days<0?"":days===0?" · hoje":days===1?" · há 1 dia":" · há "+days+" dias");}
 const d=new Date(v);if(!Number.isFinite(+d))return "";
 const abs=new Intl.DateTimeFormat("pt-BR",{timeZone:jrArticleZone,dateStyle:"short",timeStyle:"short"}).format(d);
 const sec=Math.floor((now-+d)/1000);if(sec<0)return abs;
 const n=sec>=86400?Math.floor(sec/86400):sec>=3600?Math.floor(sec/3600):Math.floor(sec/60);
 const unit=sec>=86400?"dia":sec>=3600?"hora":"minuto";
 return abs+" · "+(sec<60?"agora":"há "+n+" "+unit+(n===1?"":"s"));
}
function jrArticleTime(a){
 const raw=a.publicado_em||"",v=jrArticleDate(raw);
 if(!v)return "";
 return '<time datetime="'+safeText(raw)+'" data-jr-post-time="'+safeText(raw)+'">'+safeText(v)+'</time>';
}
function jrRefreshPostTimes(){document.querySelectorAll("time[data-jr-post-time]").forEach(e=>{e.textContent=jrArticleDate(e.dataset.jrPostTime);});}
setInterval(jrRefreshPostTimes,15000);
document.addEventListener("visibilitychange",()=>{if(!document.hidden)jrRefreshPostTimes();});

let manifestPromise=null,blogList=[],blogCat="Todos",blogBound=false,articleSeq=0;
function manifest(){if(!manifestPromise)manifestPromise=fetch(JRSiteUrl("/articles/index.json"),{cache:"no-store"}).then(async r=>{if(!r.ok)throw Error("Catálogo indisponível");const m=await r.json();if(!Array.isArray(m.items))throw Error("Catálogo inválido");return m.items.filter(x=>typeof x.slug==="string"&&/^[a-z0-9-]+$/.test(x.slug)&&x.file===x.slug+".html");}).catch(e=>{manifestPromise=null;throw e;});return manifestPromise;}
function articleUrl(v,image){try{if(!v)return "";const u=new URL(JRSiteUrl(v));return ["https:","http:"].includes(u.protocol)||!image&&u.protocol==="mailto:"?u.href:"";}catch{return "";}}
function renderBlog(){const grid=byId("blog-grid"),q=byId("blog-search").value.trim().toLowerCase();const list=blogList.filter(a=>(blogCat==="Todos"||a.categoria===blogCat||blogCat==="SoyVision"&&/soyvision/i.test(a.titulo+" "+a.slug))&&(!q||[a.titulo,a.resumo,a.subtitulo,a.categoria,a.tags].join(" ").toLowerCase().includes(q)));const spotlight=byId("blog-featured"),featuredGrid=byId("blog-featured-grid");const showSpotlight=Boolean(spotlight&&featuredGrid&&blogCat==="Todos"&&!q);const pinned=new Set(showSpotlight?list.filter(a=>Array.isArray(a.tags)&&a.tags.includes("Destaques da trajetória")).map(a=>a.slug):[]);grid.replaceChildren();if(featuredGrid)featuredGrid.replaceChildren();if(spotlight)spotlight.hidden=pinned.size===0;const count=list.length-pinned.size;byId("blog-status").textContent=pinned.size?"Mais publicações · "+count+" artigo(s)":list.length+" artigo(s)";for(const a of list){const card=document.createElement("a");card.href=JRSiteUrl("/#/artigo/"+a.slug);card.className="glass-panel portfolio-card rounded-3xl overflow-hidden flex flex-col";const cover=document.createElement("div");cover.className="jr-blog-cover";const u=articleUrl(a.capa,true);if(u){const img=document.createElement("img");img.src=u;img.alt=a.capa_alt||a.titulo;img.loading="lazy";cover.append(img);}else{const icon=/soyvision|visão/i.test(a.titulo+" "+a.categoria)?"scan-eye":/pesquisa/i.test(a.categoria)?"graduation-cap":"layers";cover.dataset.tone=icon;cover.innerHTML='<span class="jr-cover-orbit"></span><i data-lucide="'+icon+'" class="w-12 h-12"></i>';}const body=document.createElement("div");body.className="p-5 flex-1 flex flex-col space-y-3";body.innerHTML='<span class="font-mono text-[11px] text-blue-500">'+safeText(a.categoria||"Artigo")+'</span><h2 class="text-lg font-extrabold leading-snug">'+safeText(a.titulo)+'</h2><p class="text-sm text-slate-600 dark:text-slate-400 flex-1">'+safeText(a.subtitulo||a.resumo||"")+'</p><div class="flex justify-between gap-2 border-t border-slate-200 dark:border-slate-800 pt-3 text-xs"><span class="text-slate-500">'+(jrArticleTime(a)?jrArticleTime(a)+" · ":"")+safeText(a.leitura_min||1)+' min</span><b class="text-blue-500">Ler artigo →</b></div>';card.append(cover,body);(pinned.has(a.slug)?featuredGrid:grid).append(card);}byId("blog-categories").querySelectorAll("button").forEach(b=>{b.classList.toggle("selected",b.textContent===blogCat);b.setAttribute("aria-pressed",String(b.textContent===blogCat));});if(window.lucide)lucide.createIcons();}
async function loadArticles(){try{byId("blog-status").textContent="Carregando artigos…";blogList=await manifest();if(!blogBound){blogBound=true;for(const cat of new Set(["Todos",...blogList.map(x=>x.categoria).filter(Boolean),"SoyVision"])){const b=document.createElement("button");b.type="button";b.textContent=cat;b.className="glass-panel sim-option-card rounded-xl px-4 py-2 text-xs font-semibold";b.onclick=()=>{blogCat=cat;renderBlog();};byId("blog-categories").append(b);}byId("blog-search").addEventListener("input",renderBlog);}renderBlog();}catch{byId("blog-status").textContent="Não foi possível carregar os artigos. Recarregue a página.";}}
// Strict reconstruction of editorial HTML, without scripts, event attributes or embedded execution.
function cleanArticle(raw){const d=new DOMParser().parseFromString(raw,"text/html"),f=document.createDocumentFragment(),allow=new Set("P H1 H2 H3 H4 H5 H6 UL OL LI STRONG B EM I U S DEL BLOCKQUOTE PRE CODE A IMG FIGURE FIGCAPTION TABLE THEAD TBODY TR TH TD HR BR DIV SPAN DETAILS SUMMARY SUP SUB".split(" ")),deny=new Set("SCRIPT STYLE IFRAME OBJECT EMBED FORM INPUT BUTTON SVG MATH LINK META TEMPLATE".split(" "));function walk(n,p){if(n.nodeType===3){p.append(document.createTextNode(n.textContent));return;}if(n.nodeType!==1||deny.has(n.tagName))return;if(!allow.has(n.tagName)){for(const c of n.childNodes)walk(c,p);return;}const e=document.createElement(n.tagName.toLowerCase());if(n.tagName==="A"){const u=articleUrl(n.getAttribute("href"),false);if(u){e.href=u;e.rel="noopener noreferrer";}}if(n.tagName==="IMG"){const u=articleUrl(n.getAttribute("src"),true);if(!u)return;e.src=u;e.alt=n.getAttribute("alt")||"";e.loading="lazy";}if(["TH","TD"].includes(n.tagName))for(const k of ["rowspan","colspan"]){const v=Number(n.getAttribute(k));if(v>=1&&v<=20)e.setAttribute(k,String(v));}for(const c of n.childNodes)walk(c,e);p.append(e);}for(const n of d.body.childNodes)walk(n,f);for(const p of f.querySelectorAll("p")){const a=p.firstElementChild,text=p.textContent.trim(),u=p.children.length===1&&a.tagName==="A"&&text===a.href?a.href:p.children.length===0?text:"";if(/^https:\/\//i.test(u)&&/\.(?:png|jpe?g|webp|gif|avif|svg|bmp|ico)(?:$|[?#])/i.test(u)){const src=articleUrl(u,true);if(!src)continue;const img=document.createElement("img");img.src=src;img.alt="";img.loading="lazy";p.replaceChildren(img);}}return f;}
function jrArticleShare(a){
  const button=document.createElement("button");
  button.type="button";button.className="inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2 text-sm font-semibold text-blue-500 hover:border-blue-500";
  button.textContent="Compartilhar publicação";button.prepend(Object.assign(document.createElement("span"),{textContent:"↗",ariaHidden:"true"})," ");
  button.onclick=()=>{
    const dialog=document.createElement("dialog");
    dialog.setAttribute("aria-label","Compartilhar publicação");
    dialog.style.cssText="width:min(920px,calc(100% - 24px));max-height:90vh;overflow:auto;margin:auto;padding:0;border:1px solid #687584;border-radius:20px;background:var(--bg-primary,#161b22);color:var(--text-primary,#eee);box-shadow:0 24px 100px #0009;";
    const style=document.createElement("style");style.textContent=".jr-social-dialog::backdrop{background:#000a;backdrop-filter:blur(5px)}.jr-social-dialog button:disabled{opacity:.45;cursor:wait}.jr-social-dialog [hidden]{display:none!important}.jr-social-dialog select{max-width:100%;border:1px solid #78828e66;border-radius:8px;padding:7px;background:var(--bg-secondary);color:inherit;font-size:12px}.jr-social-dialog input[type=file]{font-size:12px;max-width:100%}.jr-social-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:20px}.jr-social-dialog input:not([type=file]),.jr-social-dialog textarea{width:100%;border:1px solid #78828e66;border-radius:9px;padding:9px;background:var(--bg-secondary);color:inherit;font-size:13px}.jr-social-dialog label{display:block;font-size:12px;font-weight:600;margin-top:10px}.jr-social-dialog a,.jr-social-dialog .jr-social-action{display:inline-flex;align-items:center;justify-content:center;gap:6px;border:1px solid #78828e88;border-radius:9px;padding:10px 12px;font-size:12px;font-weight:600;color:inherit;text-decoration:none}.jr-social-dialog .jr-social-action:hover,.jr-social-dialog a:hover{border-color:#0a66c2}.jr-social-dialog .jr-social-primary{background:#0a66c2;color:white;border-color:#0a66c2}@media(max-width:680px){.jr-social-grid{grid-template-columns:1fr}}";
    dialog.className="jr-social-dialog";dialog.append(style);
    const el=(tag,txt,cls)=>{const n=document.createElement(tag);if(txt)n.textContent=txt;if(cls)n.className=cls;return n;};
    const wrap=el("div",null,"p-4 sm:p-6 space-y-4"),head=el("div",null,"flex justify-between items-start gap-4");
    const heading=el("div");heading.append(el("p","PUBLICAÇÃO PARA REDES SOCIAIS","font-mono text-xs text-blue-500"),el("h2","Compartilhar publicação","text-xl font-extrabold mt-1"));
    const close=el("button","✕","rounded-lg border border-slate-500 px-3 py-2 text-sm");close.type="button";close.setAttribute("aria-label","Fechar");close.onclick=()=>dialog.close();head.append(heading,close);
    const grid=el("div",null,"jr-social-grid"),left=el("div",null,"space-y-2"),right=el("div");
    const canvas=el("canvas");canvas.width=canvas.height=1080;canvas.style.cssText="display:block;width:100%;height:auto;border-radius:12px;background:#eef0f3";canvas.setAttribute("role","img");canvas.setAttribute("aria-label","Prévia da arte quadrada para publicação");
    left.append(canvas,el("p","1080 × 1080 px · PNG · identidade visual clara","text-xs opacity-70"));
    const imageLabel=el("label","Imagem lateral da arte"),sideUpload=el("input");sideUpload.type="file";sideUpload.accept="image/png,image/jpeg,image/webp,image/avif";sideUpload.className="block w-full mt-1";imageLabel.append(sideUpload);
    const fitLabel=el("label","Enquadramento"),fit=el("select");fit.className="block w-full mt-1";for(const [value,label] of [["cover","Preencher (recortar)"],["contain","Mostrar imagem inteira"]]){const o=el("option",label);o.value=value;fit.append(o);}fitLabel.append(fit);
    const sideReset=el("button","Restaurar imagem do artigo","text-xs text-blue-500 underline");sideReset.type="button";
    left.append(imageLabel,fitLabel,sideReset);
    const fileLabel=el("label","Substituir a arte inteira (opcional)"),upload=el("input");upload.type="file";upload.accept="image/png,image/jpeg,image/webp";upload.className="block w-full text-xs mt-1";fileLabel.append(upload);
    const reset=el("button","Voltar à arte automática","text-xs text-blue-500 underline");reset.type="button";left.append(fileLabel,reset);
    const link=JRSiteUrl("/#/artigo/"+a.slug);
    const field=(label,value,max)=>{const l=el("label",label),i=el("input");i.type="text";i.value=value||"";i.maxLength=max;l.append(i);right.append(l);return i;};
    const category=field("Categoria da arte",a.social_categoria||a.categoria||"Tecnologia",55);
    const title=field("Título da arte",a.social_titulo||a.seo_titulo||a.titulo,160);
    const desc=field("Texto da arte",a.social_descricao||a.resumo||a.subtitulo||"",230);
    const label=el("label","Legenda para publicação"),caption=el("textarea");caption.rows=5;caption.value=a.social_legenda||[a.titulo,a.subtitulo||a.resumo||"", "Leia o artigo completo: "+link].filter(Boolean).join("\n\n");label.append(caption);right.append(label);
    const actions=el("div",null,"flex flex-wrap gap-2 mt-3");
    const action=(text,primary=false)=>{const n=el("button",text,"jr-social-action"+(primary?" jr-social-primary":""));n.type="button";actions.append(n);return n;};
    const social=el("div",null,"flex flex-wrap gap-2 mt-3");
    const socialButton=(label,color)=>{const n=el("button",label,"jr-social-action jr-social-primary");n.type="button";n.style.background=color;n.style.borderColor=color;social.append(n);return n;};
    const instagram=socialButton("Compartilhar no Instagram","#a52d72"),linkedin=socialButton("Compartilhar no LinkedIn","#0a66c2");
    const download=action("Baixar PNG"),copy=action("Copiar legenda"),native=action("Outros aplicativos");native.hidden=true;
    const status=el("p","","text-xs mt-3 opacity-80");status.setAttribute("role","status");
    right.append(social,actions,el("p","No celular, escolha a rede no compartilhamento do dispositivo. No computador, o botão prepara a imagem e a legenda e abre a rede escolhida; anexe a imagem e cole a legenda para concluir. Nenhuma publicação automática.","text-xs opacity-70 mt-3"),status);
    grid.append(left,right);wrap.append(head,grid);dialog.append(wrap);document.body.append(dialog);
    const ctx=canvas.getContext("2d");let cover=null,sideImage=null,custom=null,blob=null,seq=0,uploadSeq=0,sideSeq=0;
    function rr(x,y,w,h,r){ctx.beginPath();ctx.roundRect(x,y,w,h,r);}
    function crop(img,x,y,w,h){const scale=(fit.value==="contain"?Math.min:Math.max)(w/img.naturalWidth,h/img.naturalHeight),iw=img.naturalWidth*scale,ih=img.naturalHeight*scale;ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();ctx.drawImage(img,x+(w-iw)/2,y+(h-ih)/2,iw,ih);ctx.restore();}
    function lines(text,width){const words=String(text||"").trim().split(/\s+/),out=[];let line="";for(const word of words){const next=line?line+" "+word:word;if(ctx.measureText(next).width>width&&line){out.push(line);line=word;}else line=next;}if(line)out.push(line);return out;}
    function write(text,x,y,width,maxHeight,initial,min,weight,color){let size=initial,ls=[];for(;size>=min;size-=2){ctx.font=weight+" "+size+"px Arial, sans-serif";ls=lines(text,width);if(ls.length*size*1.13<=maxHeight&&ls.every(l=>ctx.measureText(l).width<=width))break;}size=Math.max(size,min);ctx.font=weight+" "+size+"px Arial, sans-serif";const max=Math.max(1,Math.floor(maxHeight/(size*1.13)));ls=lines(text,width).slice(0,max);if(lines(text,width).length>max||ls.some(l=>ctx.measureText(l).width>width)){ls=ls.map((l,i)=>{if(ctx.measureText(l).width<=width&&i!==ls.length-1)return l;while(l.length&&ctx.measureText(l+"…").width>width)l=l.slice(0,-1);return l+"…";});}ctx.fillStyle=color;ctx.textBaseline="top";ls.forEach((l,i)=>ctx.fillText(l,x,y+i*size*1.13,width));return ls.length*size*1.13;}
    function draw(){const id=++seq;blob=null;download.disabled=instagram.disabled=linkedin.disabled=true;native.hidden=true;ctx.clearRect(0,0,1080,1080);
      const bg=ctx.createLinearGradient(0,0,1080,1080);bg.addColorStop(0,"#f5f6f7");bg.addColorStop(1,"#e5e9ee");ctx.fillStyle=bg;ctx.fillRect(0,0,1080,1080);
      if(custom){const scale=Math.min(1080/custom.naturalWidth,1080/custom.naturalHeight);const w=custom.naturalWidth*scale,h=custom.naturalHeight*scale;ctx.drawImage(custom,(1080-w)/2,(1080-h)/2,w,h);}
      else{
        ctx.fillStyle="#263036";for(let row=0;row<4;row++)for(let col=0;col<4;col++){ctx.beginPath();ctx.arc(960+col*17,46+row*17,3,0,Math.PI*2);ctx.fill();}
        let cat=category.value.toLocaleUpperCase("pt-BR");ctx.font="700 29px Arial";while(cat.length&&ctx.measureText(cat).width>820)cat=cat.slice(0,-1);rr(58,104,Math.max(100,ctx.measureText(cat).width+52),68,34);ctx.fillStyle="#222b30";ctx.fill();ctx.fillStyle="#fff";ctx.textBaseline="middle";ctx.fillText(cat,84,138);
        const titleH=write(title.value,58,248,485,350,69,36,"700","#171b1d");
        write(desc.value,58,248+titleH+38,455,Math.max(90,800-(248+titleH+38)),38,24,"400","#30363a");
        const x=565,y=225,w=515,h=630;
        if(sideImage||cover){ctx.fillStyle="#e3e7eb";ctx.fillRect(x,y,w,h);crop(sideImage||cover,x,y,w,h);}
        else{const g=ctx.createLinearGradient(x,y,x+w,y+h);g.addColorStop(0,"#36434e");g.addColorStop(1,"#151c22");ctx.fillStyle=g;rr(x,y,w-26,h,25);ctx.fill();ctx.save();ctx.clip();ctx.strokeStyle="#87929b50";ctx.lineWidth=1;for(let k=-600;k<700;k+=36){ctx.beginPath();ctx.moveTo(x+k,y);ctx.lineTo(x+k+600,y+h);ctx.stroke();}ctx.strokeStyle="#bac6ce";ctx.lineWidth=3;for(let i=0;i<3;i++){const cy=y+160+i*110;rr(x+85,cy,w-195,65,12);ctx.stroke();ctx.beginPath();ctx.moveTo(x+100,cy+32);ctx.lineTo(x+135,cy+32);ctx.stroke();}ctx.restore();}
        for(let r=0;r<43;r++){const d=r/42;for(let x0=-15;x0<1100;x0+=13){const y0=950+53*Math.sin(x0/136+d*2.8)+d*190-34*Math.sin(x0/280);if(y0<865)continue;ctx.fillStyle="rgba(88,102,116,"+(0.10+0.26*Math.sin(d*Math.PI))+")";ctx.beginPath();ctx.ellipse(x0,y0,1.8+d*1.5,1.3+d*.6,0,0,Math.PI*2);ctx.fill();}}
      }
      try{canvas.toBlob(b=>{if(id!==seq)return;blob=b;download.disabled=instagram.disabled=linkedin.disabled=!b;try{native.hidden=!b||!navigator.canShare?.({files:[new File([b],a.slug+".png",{type:"image/png"})]});}catch{native.hidden=true;}if(!b)status.textContent="Não foi possível exportar a imagem."; },"image/png");}catch{status.textContent="Não foi possível exportar a imagem. Use uma arte local.";}
    }
    function image(src){return new Promise((resolve,reject)=>{const im=new Image();if(!src.startsWith("blob:"))im.crossOrigin="anonymous";im.onload=()=>resolve(im);im.onerror=reject;im.src=src;});}
    const src=articleUrl(a.capa,true);if(src)image(src).then(im=>{cover=im;if(dialog.open&&!custom)draw();}).catch(()=>{});
    const approved=articleUrl(a.social_capa,true);if(approved)image(approved).then(im=>{if(dialog.open&&uploadSeq===0){custom=im;draw();}}).catch(()=>{});
    for(const i of [category,title,desc])i.addEventListener("input",()=>{custom=null;uploadSeq++;upload.value="";draw();});
    upload.onchange=async()=>{const f=upload.files[0];if(!f)return;const gen=++uploadSeq;if(f.size>20*1024*1024){status.textContent="Selecione uma imagem de até 20 MB.";return;}const url=URL.createObjectURL(f);try{const im=await image(url);if(gen===uploadSeq&&dialog.open){custom=im;draw();status.textContent="Arte local aplicada.";}}catch{status.textContent="Não foi possível abrir essa imagem.";}finally{URL.revokeObjectURL(url);}};
    sideUpload.onchange=async()=>{const f=sideUpload.files[0];if(!f)return;const gen=++sideSeq;if(f.size>20*1024*1024){status.textContent="Selecione uma imagem de até 20 MB.";return;}const url=URL.createObjectURL(f);try{const im=await image(url);if(gen===sideSeq&&dialog.open){sideImage=im;custom=null;uploadSeq++;upload.value="";draw();status.textContent="Imagem lateral atualizada. Os textos e o layout foram preservados.";}}catch{status.textContent="Não foi possível abrir a imagem lateral.";}finally{URL.revokeObjectURL(url);}};
    fit.onchange=()=>{custom=null;uploadSeq++;upload.value="";draw();};
    sideReset.onclick=()=>{sideSeq++;sideImage=null;sideUpload.value="";custom=null;uploadSeq++;upload.value="";draw();status.textContent="Imagem do artigo restaurada.";};
    reset.onclick=()=>{uploadSeq++;sideSeq++;custom=null;sideImage=null;upload.value="";sideUpload.value="";fit.value="cover";draw();status.textContent="Arte automática restaurada.";};
    function saveArt(){if(!blob)return;const url=URL.createObjectURL(blob),aTag=el("a");aTag.href=url;aTag.download=a.slug+"-social.png";document.body.append(aTag);aTag.click();aTag.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
    download.onclick=saveArt;
    function publishTo(network){
      if(!blob)return;
      const file=new File([blob],a.slug+"-social.png",{type:"image/png"});
      const payload={files:[file],text:caption.value};
      let canShare=false;try{canShare=typeof navigator.share==="function"&&navigator.canShare?.(payload);}catch{}
      if(canShare&&(/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)||navigator.maxTouchPoints>1&&/Macintosh/i.test(navigator.userAgent))){
        status.textContent="Escolha "+network+" no menu de compartilhamento e selecione publicação no feed.";
        navigator.share(payload).catch(e=>{if(e.name!=="AbortError")status.textContent="Não foi possível compartilhar. Use Baixar PNG e Copiar legenda.";});return;
      }
      const text=caption.value;
      let copied;try{copied=navigator.clipboard?.writeText(text);}catch{}
      saveArt();
      const url=network==="LinkedIn"?"https://www.linkedin.com/feed/?shareActive=true":"https://www.instagram.com/";
      window.open(url,"_blank","noopener,noreferrer");
      const step=network==="LinkedIn"?"Anexe a imagem baixada na janela de publicação (ou clique em Iniciar publicação).":"Clique em Criar → Publicação e selecione a imagem baixada.";
      status.textContent=step+" Cole a legenda e confirme.";
      if(copied)copied.then(()=>{status.textContent="Legenda copiada. "+step+" Cole a legenda e confirme.";}).catch(()=>{status.textContent=step+" Use Copiar legenda para concluir.";});
      else status.textContent=step+" Use Copiar legenda para concluir.";
    }
    instagram.onclick=()=>publishTo("Instagram");linkedin.onclick=()=>publishTo("LinkedIn");
    copy.onclick=async()=>{try{await navigator.clipboard.writeText(caption.value);status.textContent="Legenda copiada.";}catch{caption.focus();caption.select();status.textContent="Selecione e copie a legenda manualmente."; }};
    native.onclick=async()=>{if(!blob)return;try{await navigator.share({files:[new File([blob],a.slug+"-social.png",{type:"image/png"})],title:a.titulo,text:caption.value});}catch(e){if(e.name!=="AbortError")status.textContent="Compartilhamento indisponível. Baixe a arte e copie a legenda."; }};
    dialog.addEventListener("close",()=>{dialog.remove();button.focus();},{once:true});dialog.showModal();draw();
  };
  const row=document.createElement("div");row.className="flex justify-end mt-5";row.append(button);return row;
}
// Trusted, repository-owned interactive visual for the SoyVision article only.
function jrMountSoyVisionTimeline(root,body,slug){
  if(slug!=="soyvision-terceiro-lugar-residencia-ia")return;
  const src=JRSiteUrl("/portfolio/soyvision-timeline.html");
  const publicSrc="https://jhonathanribeiro.github.io/portfolio/soyvision-timeline.html";
  const link=Array.from(body.querySelectorAll("a")).find(a=>a.href===src||a.href===publicSrc);
  if(!link)return;
  const parent=link.closest("p")||link;
  const panel=document.createElement("section");
  panel.className="rounded-2xl border border-slate-300 dark:border-slate-700 overflow-hidden mt-5 mb-7";
  panel.style.cssText="min-width:0;width:100%;";
  panel.setAttribute("aria-label","Cronologia interativa do SoyVision");
  const bar=document.createElement("div");
  bar.className="flex flex-wrap items-center justify-between gap-3 p-4";
  const label=document.createElement("div");
  const title=document.createElement("strong");title.textContent="48 marcos · 2024–2026";
  const note=document.createElement("small");note.className="block text-slate-500";note.textContent="Reprodução automática · pausa · visão geral";
  label.append(title,note);
  const actions=document.createElement("div");actions.className="flex flex-wrap gap-2";
  const full=document.createElement("button");
  full.type="button";full.className="rounded-xl border border-emerald-500/40 px-4 py-2 text-sm font-semibold";full.textContent="⛶ Tela cheia";
  const external=document.createElement("a");
  external.href=src;external.target="_blank";external.rel="noopener noreferrer";external.className="rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2 text-sm font-semibold";external.textContent="Abrir em nova aba ↗";
  actions.append(full,external);bar.append(label,actions);
  const frame=document.createElement("iframe");frame.src=src;frame.title="Cronologia visual e interativa do SoyVision";frame.loading="lazy";frame.allowFullscreen=true;frame.setAttribute("allow","fullscreen");frame.style.cssText="display:block;width:100%;height:clamp(540px,70vh,760px);border:0;background:#eff1e8;";
  full.addEventListener("click",async()=>{try{if(frame.requestFullscreen)await frame.requestFullscreen();else window.open(src,"_blank","noopener");}catch{window.open(src,"_blank","noopener");}});
  panel.append(bar,frame);parent.after(panel);
  link.target="_blank";link.rel="noopener noreferrer";
}
async function loadArticle(slug){const seq=++articleSeq,root=byId("article-reader");root.style.maxWidth=slug==="soyvision-terceiro-lugar-residencia-ia"?"1240px":"";root.textContent="Carregando artigo…";try{const list=await manifest(),a=list.find(x=>x.slug===slug);if(!a)throw Error("Artigo não encontrado.");const r=await fetch(JRSiteUrl("/articles/"+a.file),{cache:"no-store"});if(!r.ok)throw Error("Artigo indisponível.");const raw=await r.text();if(seq!==articleSeq||state.currentView!=="article")return;root.replaceChildren();const meta=document.createElement("p");meta.className="font-mono text-xs text-purple-500";meta.append(document.createTextNode((a.categoria||"Artigo")+" · "));if(a.publicado_em&&jrArticleDate(a.publicado_em)){const time=document.createElement("time");time.dateTime=a.publicado_em;time.dataset.jrPostTime=a.publicado_em;time.textContent=jrArticleDate(a.publicado_em);meta.append(time,document.createTextNode(" · "));}meta.append(document.createTextNode((a.leitura_min||1)+" min de leitura"));const h=document.createElement("h1");h.className="mt-4 text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight";h.textContent=a.titulo;const dek=document.createElement("p");dek.className="mt-4 text-lg text-slate-500";dek.textContent=a.subtitulo||a.resumo||"";root.append(meta,h,dek,jrArticleShare(a));const u=articleUrl(a.capa,true);if(u){const img=document.createElement("img");img.src=u;img.alt=a.capa_alt||a.titulo;img.className="w-full rounded-2xl mt-6";root.append(img);}const body=document.createElement("div");body.className="jr-article-body mt-8";body.append(cleanArticle(raw));root.append(body);jrMountSoyVisionTimeline(root,body,slug);document.title=a.titulo+" — Jhonathan Ribeiro";}catch(e){if(seq===articleSeq&&state.currentView==="article")root.textContent=e.message;}}
const oldHero=initHeroThree;initHeroThree=function(){try{oldHero();}catch{byId("hero-three-container").append("Visualização 3D indisponível neste dispositivo.");}};
const oldOnload=window.onload;
window.onload=function(){for(const [id,max] of [["contact-name",120],["contact-company",120],["contact-email",180],["contact-phone",30],["contact-message",4000]])byId(id).maxLength=max;byId("contact-message").minLength=10;oldOnload();readRoute();};
