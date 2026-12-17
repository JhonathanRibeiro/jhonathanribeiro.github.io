/* Public route sync. Theme is chosen for the current page, light on opening. The quote page is a presentation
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
// Legacy saved dark themes must not override the light default.
try{localStorage.removeItem("jr-public-theme");localStorage.removeItem("j7b-theme");}catch{}
