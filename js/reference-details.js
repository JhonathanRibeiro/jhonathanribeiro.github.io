(function(){
  const primary=new Set(["inicio","sobre","perfil","experiencia","formacao","pesquisa","stack","solucoes","impacto","projetos","projeto","catalogo","artigos","artigo","contato","metodo"]);
  const route=()=>location.hash.replace(/^#\/?/,"")||"inicio";
  function redirect(){if(primary.has(route().split("/")[0])||route().startsWith("projeto-")){location.replace("/"+location.search+"#/"+route());return true;}return false;}
  if(redirect())return;
  const admin=()=>route().split("/")[0]==="admin";
  const paths=[["inicio","Início","compass","01"],["contato/orcamento","Orçamento","cpu","3D"],["projetos","Portfólio","layers","86"],["sobre","Sobre mim","git-branch",""],["artigos","Blog","book-open",""],["contato","Contato","send",""]];
  const icons={compass:'<circle cx="12" cy="12" r="9"/><path d="m15 9-2 6-6 2 2-6Z"/>',cpu:'<rect x="5" y="5" width="14" height="14" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3"/>',layers:'<path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5"/>',"git-branch":'<circle cx="6" cy="5" r="2"/><circle cx="18" cy="6" r="2"/><circle cx="6" cy="19" r="2"/><path d="M6 7v10m12-9c0 5-5 5-12 5"/>',"book-open":'<path d="M12 6v15M3 4c4-1 7 0 9 2 2-2 5-3 9-2v15c-4-1-7 0-9 2-2-2-5-3-9-2Z"/>',send:'<path d="m22 2-7 20-4-9-9-4 20-7ZM22 2 11 13"/>'};
  const svg=k=>'<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[k]+'</svg>';
  function theme(){if(admin())return;try{const t=localStorage.getItem("jr-public-theme");if(t==="dark"||t==="light")document.documentElement.setAttribute("data-theme",t);}catch{}const b=document.getElementById("themeBtn");if(b){b.innerHTML='<span>☼ &nbsp; '+(document.documentElement.dataset.theme==="dark"?"Modo Escuro (Deep Navy)":"Modo Claro (Slate Clean)")+'</span><small>ALTERNAR</small>';}}
  function nav(){
    if(admin())return;const el=document.querySelector(".side-nav");if(!el)return;
    const v=parse().view,group=v==="catalogo"||v.startsWith("projeto-")||["projetos","solucoes","impacto"].includes(v)?"projetos": ["sobre","experiencia","formacao","pesquisa","stack"].includes(v)?"sobre":v;
    const en=document.documentElement.lang==="en";
    el.replaceChildren(...paths.map(([r,label,icon,badge],i)=>{const a=document.createElement("a");a.href="/#/"+r;a.dataset.route=r;if(r===group){a.classList.add("active");a.setAttribute("aria-current","page");}const iconEl=document.createElement("span");iconEl.className="jr-shared-nav-icon";iconEl.innerHTML=svg(icon);const txt=document.createElement("span");txt.textContent=en?["Home","Estimate","Portfolio","About","Blog","Contact"][i]:label;a.append(iconEl,txt);if(badge){const b=document.createElement("small");b.textContent=badge;b.className=r==="contato/orcamento"?"jr-shared-badge":"jr-shared-number";a.append(b);}return a;}));
    document.querySelector(".jr-side-cta")?.remove();
    const foot=document.querySelector(".side-foot .socials");if(foot){const all=[...foot.children];const l=all.find(a=>a.href.includes("linkedin.com")),g=all.find(a=>a.href.includes("github.com")),k=all.find(a=>a.href.includes("kaggle.com"));[l,g,k].filter(Boolean).forEach(a=>foot.append(a));}
    const role=document.querySelector(".side-role");if(role&&/Software\s*&\s*AI Architect|Full Stack Engineer\s*\|\s*Computer Vision/i.test(role.textContent)){role.replaceChildren(document.createTextNode(en?"Full Stack Developer":"Desenvolvedor Full Stack"),document.createElement("br"),document.createTextNode(en?"Web systems and applications":"Sistemas web e aplicativos"));}
    const bc=document.getElementById("jr-detail-breadcrumb");if(bc)bc.textContent="/ "+(group==="projetos"?"portfólio":group==="sobre"?"sobre":"conteúdo")+" / "+(v.startsWith("projeto-")?v.replace("projeto-",""):({"projetos":"catálogo completo","sobre":"trajetória","impacto":"impacto econômico","stack":"tecnologias","formacao":"formação","pesquisa":"pesquisa e IA","experiencia":"experiência","solucoes":"soluções"})[v]||v);
  }
  function links(){
    if(admin())return;
    document.querySelectorAll(".jr-route-list a").forEach(a=>{const r=a.getAttribute("href");if(r==="#/sobre")a.href="/detalhes/#/perfil";else if(r==="#/projetos")a.href="/#/projetos";});
    document.querySelectorAll(".view:not([data-view=admin]) a[href^='#/']").forEach(a=>{const r=a.getAttribute("href").slice(2).split("/")[0];if(primary.has(r))a.href="/"+a.getAttribute("href");});
    theme();
  }
  // Override only the public navigation renderer; the CMS/admin DOM and IDs remain intact.
  jrSimpleNav=nav;
  const oldTabs=jrStudioTabs;jrStudioTabs=function(){oldTabs();links();};
  const oldShow=show;show=function(){oldShow();if(!admin()){nav();links();}};
  const oldCollection=applyPublicCollection;applyPublicCollection=function(k,v){oldCollection(k,v);if(!admin()){nav();links();}};
  document.getElementById("themeBtn")?.addEventListener("click",()=>{if(!admin()){try{localStorage.setItem("jr-public-theme",document.documentElement.getAttribute("data-theme"));}catch{}theme();}});
  window.addEventListener("hashchange",redirect);
  document.addEventListener("click",e=>{if(admin())return;const a=e.target.closest?.("a"),href=a?.getAttribute("href");if(href&&href.startsWith("#/")&&primary.has(href.slice(2).split("/")[0])){e.preventDefault();location.href="/"+href;}},true);
  theme();nav();links();
})();