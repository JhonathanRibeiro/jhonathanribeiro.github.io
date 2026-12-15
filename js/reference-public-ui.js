/* Public route sync and theme persistence. The quote page is a presentation
   plus a structured request form (see reference-integration.js); there is no
   public pricing wizard to bind here. */
let jrLastView="";
function jrSyncRoute(){
  const v=state.currentView;if(v===jrLastView)return;jrLastView=v;
  if(v==="contact")initContact();
  if(v==="article")document.querySelectorAll('[data-view="blog"]').forEach(b=>b.classList.add("active"));
}
for(const sec of document.querySelectorAll(".view-section"))new MutationObserver(jrSyncRoute).observe(sec,{attributes:true,attributeFilter:["class"]});
window.addEventListener("load",jrSyncRoute);
try{const t=localStorage.getItem("jr-public-theme");if(t==="dark"||t==="light"){document.documentElement.classList.toggle("dark",t==="dark");state.theme=t;}}catch{}
const jrOldTheme=toggleTheme;toggleTheme=function(){jrOldTheme();try{localStorage.setItem("jr-public-theme",state.theme);}catch{}};
