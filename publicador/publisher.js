"use strict";
(() => {
const API="https://api.github.com/repos/JhonathanRibeiro/jhonathanribeiro.github.io", BRANCH="master";
const $=id=>document.getElementById(id), file=$("package"), tokenInput=$("token"), confirmBox=$("confirm"), publish=$("publish"), status=$("status"), summary=$("summary");
let pack=null,busy=false;
const slug=s=>typeof s==="string"&&/^[a-z0-9][a-z0-9-]{0,179}$/.test(s);
const str=(s,max)=>typeof s==="string"&&s.length<=max;
function validUrl(s,image){if(!s)return "";try{let u=new URL(s,"https://jhonathanribeiro.github.io");return (u.protocol==="https:"||(!image&&u.protocol==="mailto:"))?u.href:"";}catch{return "";}}
function sanitize(input){
 const doc=new DOMParser().parseFromString(input,"text/html"),root=document.createElement("div"),allow=new Set(["P","DIV","H1","H2","H3","H4","H5","H6","STRONG","B","EM","I","U","S","DEL","BLOCKQUOTE","PRE","CODE","UL","OL","LI","BR","HR","A","IMG","FIGURE","FIGCAPTION","TABLE","THEAD","TBODY","TR","TH","TD","SPAN","SUB","SUP"]),deny=new Set(["SCRIPT","STYLE","IFRAME","OBJECT","EMBED","SVG","MATH","TEMPLATE","NOSCRIPT","FORM","INPUT","BUTTON"]);
 function walk(src,dst){for(const n of src.childNodes){if(n.nodeType===3){dst.append(document.createTextNode(n.textContent));continue;}if(n.nodeType!==1||deny.has(n.tagName))continue;if(!allow.has(n.tagName)){walk(n,dst);continue;}const el=document.createElement(n.tagName.toLowerCase());if(n.tagName==="A"){const url=validUrl(n.getAttribute("href"),false);if(url){el.href=url;el.rel="noopener noreferrer";}}if(n.tagName==="IMG"){const url=validUrl(n.getAttribute("src"),true);if(!url)continue;el.src=url;el.alt=n.getAttribute("alt")||"";el.loading="lazy";el.referrerPolicy="no-referrer";}if(n.tagName==="OL"&&/^\d{1,5}$/.test(n.getAttribute("start")||""))el.setAttribute("start",n.getAttribute("start"));walk(n,el);dst.append(el);}}
 walk(doc.body,root);return root.innerHTML;
}
function metadata(x){
 if(!x||!str(x.id,180)||!x.id||!slug(x.slug)||x.file!==x.slug+".html"||!str(x.titulo,500)||!x.titulo.trim())throw Error("Metadados de artigo inválidos.");
 const out={id:x.id,slug:x.slug,titulo:x.titulo,file:x.file};
 for(const k of ["subtitulo","resumo","categoria","capa_alt","seo_titulo","seo_descricao","publicado_em","atualizado_em"]){const v=x[k]||"";if(!str(v,20000))throw Error("Campo inválido: "+k);out[k]=v;}
 if(!Array.isArray(x.tags)||x.tags.length>100||x.tags.some(t=>!str(t,500)))throw Error("Tags inválidas.");out.tags=x.tags;out.leitura_min=Math.max(0,Number(x.leitura_min)||0);out.capa=validUrl(x.capa,true);return out;
}
function verifyPackage(j){if(j?.format!=="jr-publication-v1"||!str(j.baseRevision,200)||!["activate","patch"].includes(j.operation)||!Array.isArray(j.entries)||!Array.isArray(j.remove)||j.entries.length>1000||j.remove.length>1000)throw Error("Formato de pacote inválido.");const ids=new Set(),slugs=new Set();let entries=j.entries.map(x=>{const m=metadata(x);if(ids.has(m.id)||slugs.has(m.slug)||!str(x.body,5*1024*1024))throw Error("Artigo duplicado ou acima de 5 MB.");ids.add(m.id);slugs.add(m.slug);const body=sanitize(x.body);if(!body.trim())throw Error("Artigo vazio: "+m.titulo);return {...m,body};});if(j.remove.some(x=>!str(x,180)||!x||ids.has(x)))throw Error("Remoção inválida.");return {...j,entries,remove:[...new Set(j.remove)]};}
function gate(){publish.disabled=busy||!pack||!confirmBox.checked||!tokenInput.value.trim().startsWith("github_pat_");}
file.onchange=async()=>{pack=null;gate();try{let f=file.files[0];if(!f)return;if(f.size>25*1024*1024)throw Error("Pacote acima de 25 MB; divida as alterações.");pack=verifyPackage(JSON.parse(await f.text()));summary.textContent=(pack.operation==="activate"?"ATIVAÇÃO INICIAL — substitui o catálogo estático pelo catálogo revisado":"ALTERAÇÕES EDITORIAIS")+"\n"+pack.entries.map(e=>"+ "+e.titulo+" ("+e.file+")").join("\n")+"\n"+pack.remove.map(id=>"− "+id).join("\n")+"\nRevisão base: "+pack.baseRevision;}catch(e){summary.textContent="Pacote rejeitado: "+e.message;}gate();};
tokenInput.oninput=gate;confirmBox.onchange=gate;
function decode64(s){return new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g,"")),c=>c.charCodeAt(0)));}
publish.onclick=async()=>{
 if(busy||!pack||!confirmBox.checked)return;let token=tokenInput.value.trim();if(!token.startsWith("github_pat_"))return;tokenInput.value="";busy=true;gate();status.textContent="Validando revisão e autorização…";
 async function api(path,method="GET",data){let response=await fetch(API+path,{method,cache:"no-store",headers:{Authorization:"Bearer "+token,Accept:"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28",...(data?{"Content-Type":"application/json"}:{})},...(data?{body:JSON.stringify(data)}:{})});let j=await response.json();if(!response.ok)throw Error("GitHub "+response.status+": "+String(j.message||"requisição recusada"));return j;}
 try{
  const ref=await api("/git/ref/heads/"+BRANCH),head=ref.object.sha,commit=await api("/git/commits/"+head),tree=commit.tree.sha;
  const index=await api("/contents/articles/index.json?ref="+encodeURIComponent(head)),current=JSON.parse(decode64(index.content));
  if(current.format!=="jr-articles-v1"||!Array.isArray(current.items)||current.revision!==pack.baseRevision)throw Error("O catálogo mudou. Gere um novo pacote no painel após atualizar a página.");
  if(pack.operation==="activate"&&current.active)throw Error("O catálogo já foi ativado.");if(pack.operation==="patch"&&!current.active)throw Error("Ative o catálogo antes de alterar artigos.");
  const old=current.items.map(metadata),next=new Map((pack.operation==="activate"?[]:old).map(x=>[x.id,x]));for(const id of pack.remove){if(!next.has(id))throw Error("Artigo a remover não encontrado: "+id);next.delete(id);}
  const changes=pack.entries.map(x=>{const {body,...m}=x;next.set(m.id,m);return {path:"articles/"+m.file,mode:"100644",type:"blob",content:body+"\n"};});
  const items=Array.from(next.values()),names=new Set();for(const x of items){if(names.has(x.file))throw Error("Nome de arquivo duplicado: "+x.file);names.add(x.file);}
  const deletions=old.filter(x=>!names.has(x.file)).map(x=>({path:"articles/"+x.file,mode:"100644",type:"blob",sha:null}));
  const newIndex={format:"jr-articles-v1",active:true,revision:crypto.randomUUID(),items};
  changes.push(...deletions,{path:"articles/index.json",mode:"100644",type:"blob",content:JSON.stringify(newIndex,null,2)+"\n"});
  status.textContent="Criando commit com "+changes.length+" alterações de arquivos…";
  const t=await api("/git/trees","POST",{base_tree:tree,tree:changes});
  const co=await api("/git/commits","POST",{message:"Atualizar artigos do portfólio",tree:t.sha,parents:[head]});
  await api("/git/refs/heads/"+BRANCH,"PATCH",{sha:co.sha,force:false});
  status.textContent="Commit confirmado: "+co.sha+"\nO GitHub Pages publicará o novo catálogo. Acompanhe em Actions e recarregue o painel após o deploy.";pack=null;file.value="";confirmBox.checked=false;summary.textContent="Pacote processado.";
 }catch(e){status.textContent="Não foi possível confirmar a publicação: "+e.message+"\nSe a conexão caiu durante a última etapa, confira a branch no GitHub antes de repetir.";}finally{token="";busy=false;gate();}
};
})();