/* Shared field mapping for the new public layout and existing CMS. */
(function(g){
 const pages={"public-home":["home","Início (novo layout)","inicio"],"public-about":["about","Sobre mim (novo layout)","sobre"],"public-portfolio":["portfolio","Portfólio (novo layout)","projetos"],"public-blog":["blog","Blog (novo layout)","artigos"],"public-contact":["contact","Contato (novo layout)","contato"],"public-simulator":["simulator","Orçamento e simulador","contato/orcamento"],"public-method":["method","Método de desenvolvimento","metodo"]};
 function fields(doc,key){const root=doc.getElementById("view-"+pages[key][0]);if(!root)return [];return [...root.querySelectorAll("h1,h2,h3,h4,p")].filter(e=>!e.closest("#portfolio-grid,#blog-grid,#article-reader,#printable-proposal,#direct-contact-form,#sim-loading-box,#sim-success-box,#workflow-all-steps,#quote-form-slot,[aria-live]")&&!e.id&&e.textContent.trim()&&!e.querySelector("button,input,select")).map((el,i)=>({el,key:key+"-t"+i,label:el.tagName==="P"?"Parágrafo":"Título",text:el.textContent.trim(),html:el.innerHTML}));}
 g.JRPageSchema={pages,fields};
})(globalThis);
