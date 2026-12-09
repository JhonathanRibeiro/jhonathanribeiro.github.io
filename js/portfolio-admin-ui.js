/* Admin shell and optional editor / charts. Auth and Firebase stay in portfolio-admin.js. */
var paCharts=[],paResize=null,paLoad={},paQuill=null;
function adminTheme(){try{return localStorage.getItem("jr-admin-theme")==="dark"?"dark":"light";}catch{return "light";}}
function adminIcon(k){var icons={dashboard:'<path d="M3 12h7V3H3zm11 9h7V12h-7zM3 21h7v-5H3zM14 8h7V3h-7z"/>',article:'<path d="M6 3h9l3 3v15H6zM9 9h6M9 13h6M9 17h4"/>',folder:'<path d="M3 6h7l2 3h9v11H3z"/>',code:'<path d="m8 6-6 6 6 6m8-12 6 6-6 6m-3-14-2 16"/>',image:'<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8" cy="8" r="2"/><path d="m3 18 6-6 4 4 3-3 5 5"/>',person:'<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',briefcase:'<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V3h8v4M3 13h18"/>',school:'<path d="m2 9 10-5 10 5-10 5zm4 2v6l6 3 6-3v-6"/>',contact:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 6 9 7 9-7"/>',chart:'<path d="M3 3v18h18M7 16v-5m5 5V7m5 9V4"/>',history:'<path d="M3 12a9 9 0 1 1 3 7M3 5v7h7m2-5v6l4 2"/>',settings:'<circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/>'};return '<svg class="pa-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(icons[k]||icons.article)+'</svg>';}
function adminAsset(id,url,type){if(paLoad[id])return paLoad[id];paLoad[id]=new Promise((resolve,reject)=>{var e=document.createElement(type==="css"?"link":"script");e.id=id;if(type==="css"){e.rel="stylesheet";e.href=url;}else{e.src=url;e.async=true;}e.onload=resolve;e.onerror=()=>{delete paLoad[id];e.remove();reject(Error("Falha ao carregar "+id));};document.head.appendChild(e);});return paLoad[id];}
function applyAdminShell(){
 var root=adminRoot(),shell=root.querySelector(".pa-shell");if(!shell)return;
 var visit=root.querySelector(".pa-visit");if(visit)visit.addEventListener("click",e=>{if(ADMIN.saving||!confirmArticleLeave())e.preventDefault();else ADMIN.editorDirty=false;});
 root.dataset.adminTheme=adminTheme();document.body.dataset.adminTheme=adminTheme();
 var toggle=root.querySelector("#pa-toggle"),overlay=root.querySelector("#pa-overlay"),theme=root.querySelector("#pa-theme"),search=root.querySelector("#pa-menu-search");
 if(ADMIN.menuCollapsed)shell.classList.add("pa-collapsed");
 function setMenu(){if(innerWidth<850){shell.classList.toggle("pa-open");toggle.setAttribute("aria-expanded",shell.classList.contains("pa-open"));}else{ADMIN.menuCollapsed=!shell.classList.contains("pa-collapsed");shell.classList.toggle("pa-collapsed",ADMIN.menuCollapsed);toggle.setAttribute("aria-expanded",!ADMIN.menuCollapsed);}setTimeout(()=>paCharts.forEach(x=>x.resize()),180);}
 toggle.addEventListener("click",setMenu);overlay.addEventListener("click",()=>{shell.classList.remove("pa-open");toggle.setAttribute("aria-expanded","false");});
 theme.addEventListener("click",()=>{var next=adminTheme()==="dark"?"light":"dark";try{localStorage.setItem("jr-admin-theme",next);}catch{}root.dataset.adminTheme=next;document.body.dataset.adminTheme=next;theme.textContent=next==="dark"?"☀":"☾";mountCharts();});
 search.addEventListener("input",()=>{var q=search.value.toLowerCase();root.querySelectorAll(".pa-nav-item").forEach(b=>b.hidden=!b.textContent.toLowerCase().includes(q));});
}
function disposeAdminWidgets(){if(typeof disposeAnalyticsChart==="function")disposeAnalyticsChart();paCharts.forEach(x=>x.dispose());paCharts=[];if(paResize){window.removeEventListener("resize",paResize);paResize=null;}window.paQuill=null;}
function mountCharts(){
 if(ADMIN.tab!=="dashboard"||!document.getElementById("pa-project-chart"))return;
 adminAsset("pa-echarts","https://cdn.jsdelivr.net/npm/echarts@5.6.0/dist/echarts.min.js","js").then(()=>{
 var x=document.getElementById("pa-project-chart"),y=document.getElementById("pa-article-chart");if(!x||!y||!window.echarts)return;
 paCharts.forEach(z=>z.dispose());paCharts=[];if(paResize)window.removeEventListener("resize",paResize);
 var dark=adminTheme()==="dark",ink=dark?"#d7e0ee":"#435066",line=dark?"#334155":"#e4e7ed",counts=Object.entries(ADMIN.store.projects.reduce((r,p)=>(r[p.situacao]=(r[p.situacao]||0)+1,r),{})).sort((a,b)=>a[1]-b[1]);
 x.parentElement.classList.add("chart-ready");y.parentElement.classList.add("chart-ready");
 var a=echarts.init(x,null,{renderer:"canvas"}),b=echarts.init(y,null,{renderer:"canvas"});paCharts=[a,b];a.setOption({animationDuration:350,aria:{enabled:true},tooltip:{trigger:"axis",axisPointer:{type:"shadow"}},grid:{left:12,right:35,top:10,bottom:20,containLabel:true},xAxis:{type:"value",minInterval:1,axisLabel:{color:ink},splitLine:{lineStyle:{color:line}}},yAxis:{type:"category",data:counts.map(t=>t[0]),axisLabel:{color:ink,width:145,overflow:"truncate"},axisTick:{show:false}},series:[{type:"bar",data:counts.map(t=>t[1]),barMaxWidth:23,itemStyle:{color:"#3867db",borderRadius:[0,4,4,0]},label:{show:true,position:"right",color:ink}}]});
 var pub=ADMIN.store.articles.filter(t=>t.status==="publicado").length,drafts=ADMIN.store.articles.filter(t=>t.status==="rascunho").length;
 b.setOption({animationDuration:350,aria:{enabled:true},tooltip:{trigger:"item"},legend:{bottom:0,textStyle:{color:ink}},color:["#2563eb","#d97706"],series:[{type:"pie",radius:["52%","74%"],center:["50%","45%"],label:{show:false},data:[{name:"Publicados",value:pub},{name:"Rascunhos",value:drafts}]}],graphic:[{type:"text",left:"center",top:"40%",style:{text:String(pub+drafts),fill:ink,font:"bold 30px sans-serif"}}]});
 x.parentElement.classList.add("chart-ready");y.parentElement.classList.add("chart-ready");paResize=()=>paCharts.forEach(z=>z.resize());window.addEventListener("resize",paResize);
 }).catch(()=>{});
}
function confirmArticleLeave(){return !ADMIN.editorDirty||confirm("Descartar alterações não salvas neste artigo?");}
function mountAdminWidgets(){
 mountCharts();if(typeof mountCmsAdmin==="function")mountCmsAdmin();if(typeof mountAnalyticsAdmin==="function")mountAnalyticsAdmin();var form=document.getElementById("article-form");if(!form)return;
 ADMIN.editorDirty=false;ADMIN.editorBodyDirty=false;var v=ADMIN.recoverArticle||ADMIN.store.articles.find(x=>x.id===ADMIN.editing?.id)||{};ADMIN.recoverArticle=null;
 var raw=form.querySelector("#af-conteudo"),host=form.querySelector("#pa-rich-editor"),info=form.querySelector("#pa-editor-info");
 if(v.conteudo_html){raw.value=v.conteudo||articlePlainText(v.conteudo_html);raw.dataset.originalHtml=v.conteudo_html;raw.readOnly=true;}
 form.addEventListener("input",()=>{ADMIN.editorDirty=true;});
 var title=form.querySelector("#af-titulo"),slug=form.querySelector("#af-slug");title.addEventListener("input",()=>{if(!slug.dataset.manual&&!ADMIN.editing?.id)slug.value=slugify(title.value);});slug.addEventListener("input",()=>slug.dataset.manual="1");
 Promise.all([adminAsset("pa-quill-css","https://cdn.jsdelivr.net/npm/quill@2.0.3/dist/quill.snow.css","css"),adminAsset("pa-quill-js","https://cdn.jsdelivr.net/npm/quill@2.0.3/dist/quill.js","js")]).then(()=>{
 if(!form.isConnected||!window.Quill)return;host.hidden=false;raw.hidden=true;
 var q=new Quill(host,{theme:"snow",placeholder:"Comece a escrever seu artigo…",modules:{toolbar:[[{header:[2,3,4,false]}],["bold","italic","underline","strike"],[{list:"ordered"},{list:"bullet"}],["blockquote","code-block","link"],["clean"]],history:{delay:800,maxStack:100,userOnly:true}},formats:["header","bold","italic","underline","strike","list","blockquote","code-block","code","link","image"]});window.paQuill=q;
 q.clipboard.dangerouslyPasteHTML(v.conteudo_html?sanitizeArticleHtml(v.conteudo_html):sanitizeArticleHtml(mdLite(raw.value)),"silent");
 function count(){var words=q.getText().trim().split(/\s+/).filter(Boolean).length;info.textContent=words+" palavras · "+Math.max(1,Math.ceil(words/220))+" min de leitura estimada · Ctrl+Z para desfazer";}count();
 q.on("text-change",(delta,old,source)=>{if(source==="user"){ADMIN.editorDirty=true;ADMIN.editorBodyDirty=true;}count();});
 var img=form.querySelector("#pa-insert-image"),divider=form.querySelector("#pa-insert-divider"),video=form.querySelector("#pa-insert-video");img.disabled=false;divider.disabled=false;if(video){video.disabled=false;video.onclick=()=>{var u=youtubeId(prompt("Cole a URL pública do vídeo do YouTube"));if(!u)return alert("URL do YouTube inválida.");var sel=q.getSelection(true),i=sel?sel.index:q.getLength()-1;q.insertText(i,"Assistir ao vídeo no YouTube", "link","https://www.youtube.com/watch?v="+u,"user");q.insertText(i+27,"\n","user");};}
 img.onclick=()=>{var url=articleImageUrl(prompt("URL HTTPS da imagem (arquivo público autorizado)"));if(!url)return;var sel=q.getSelection(true);q.insertEmbed(sel?sel.index:q.getLength()-1,"image",url,"user");var alt=prompt("Descrição alternativa da imagem")||"";var index=sel?sel.index:q.getLength()-2;if(alt)q.formatText(index,1,"alt",alt,"user");};
 divider.onclick=()=>{var sel=q.getSelection(true);q.insertText(sel?sel.index:q.getLength()-1,"\n──────────\n","user");};
 }).catch(()=>{if(form.isConnected)info.textContent=raw.dataset.originalHtml?"Editor visual indisponível. O conteúdo formatado existente será preservado. Recarregue para editar o texto.":"Editor visual indisponível. Utilize Markdown no campo de texto.";});
 form.querySelector("#pa-preview-current").onclick=()=>{var box=form.querySelector("#pa-live-preview");box.hidden=!box.hidden;if(!box.hidden){var body=window.paQuill?sanitizeArticleHtml(window.paQuill.getSemanticHTML()):(raw.dataset.originalHtml?sanitizeArticleHtml(raw.dataset.originalHtml):sanitizeArticleHtml(mdLite(raw.value)));box.innerHTML='<article class="post"><h1>'+esc(val("af-titulo"))+'</h1><p class="lead">'+esc(val("af-sub"))+'</p><div class="post-body">'+body+'</div></article>';box.scrollIntoView({behavior:"smooth",block:"start"});}};
}
window.addEventListener("beforeunload",e=>{if(ADMIN.editorDirty&&parse().view==="admin"){e.preventDefault();e.returnValue="";}});
