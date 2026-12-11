/* Shared editorial renderer. Strict HTML allowlist; no event attributes, embedded scripts, iframe or inline styles. */
function articleImageUrl(value){try{if(!value||typeof value!=="string"||!/^(https:\/\/|\/(?!\/))/i.test(value.trim()))return "";var u=new URL(value,location.origin);return u.protocol==="https:"?u.href:"";}catch{return "";}}
function articleLinkUrl(value){try{var u=new URL(value,location.origin);return ["https:","mailto:"].includes(u.protocol)?u.href:"";}catch{return "";}}
function sanitizeArticleHtml(input){
 var doc=new DOMParser().parseFromString(String(input||""),"text/html"),out=document.createElement("div");
 var allowed=new Set(["P","DIV","H1","H2","H3","H4","H5","H6","STRONG","B","EM","I","U","S","DEL","BLOCKQUOTE","PRE","CODE","UL","OL","LI","BR","HR","A","IMG","FIGURE","FIGCAPTION","TABLE","THEAD","TBODY","TR","TH","TD","SPAN","SUB","SUP"]);
 var deny=new Set(["SCRIPT","STYLE","IFRAME","OBJECT","EMBED","SVG","MATH","TEMPLATE","NOSCRIPT","FORM","INPUT","BUTTON"]);
 function walk(src,dst){for(var node of src.childNodes){if(node.nodeType===3){dst.appendChild(document.createTextNode(node.textContent));continue;}if(node.nodeType!==1||deny.has(node.tagName))continue;if(!allowed.has(node.tagName)){walk(node,dst);continue;}var el=document.createElement(node.tagName.toLowerCase());
 if(node.tagName==="A"){var href=articleLinkUrl(node.getAttribute("href")||"");if(href){el.href=href;el.rel="noopener noreferrer";el.target="_blank";}}
 if(node.tagName==="IMG"){var url=articleImageUrl(node.getAttribute("src"));if(!url)continue;el.src=url;el.alt=node.getAttribute("alt")||"";el.loading="lazy";el.referrerPolicy="no-referrer";}
 if(node.tagName==="OL"&&node.getAttribute("start")&&/^\d{1,5}$/.test(node.getAttribute("start")))el.setAttribute("start",node.getAttribute("start"));
 if(node.tagName==="LI"&&node.getAttribute("data-list")==="bullet"&&dst.tagName!=="UL"){var ul=document.createElement("ul");var li=document.createElement("li");walk(node,li);ul.appendChild(li);dst.appendChild(ul);continue;}
 walk(node,el);dst.appendChild(el);}}
 walk(doc.body,out);for(const p of out.querySelectorAll("p")){const text=p.textContent.trim(),link=p.children.length===1&&p.firstElementChild.tagName==="A"?p.firstElementChild.href:"",u=link&&text===link?link:p.children.length===0?text:"";if(/^https:\/\//i.test(u)&&/\.(?:png|jpe?g|webp|gif|avif|svg|bmp|ico)(?:$|[?#])/i.test(u)){const src=articleImageUrl(u);if(!src)continue;const img=document.createElement("img");img.src=src;img.alt="";img.loading="lazy";img.referrerPolicy="no-referrer";p.replaceChildren(img);}}return out.innerHTML;
}
function articleBody(a){return sanitizeArticleHtml(a.conteudo_html||mdLite(a.conteudo||""));}
function articlePlainText(html){return new DOMParser().parseFromString(String(html||""),"text/html").body.textContent||"";}

function youtubeId(input){try{var u=new URL(input||""),id=u.hostname==="youtu.be"?u.pathname.split("/")[1]:["youtube.com","www.youtube.com","m.youtube.com"].includes(u.hostname)?(u.searchParams.get("v")||u.pathname.match(/^\/(?:shorts|embed)\/([^/]+)/)?.[1]):"";return /^[A-Za-z0-9_-]{11}$/.test(id||"")?id:"";}catch{return "";}}
function mountArticleVideos(root){if(!root)return;root.querySelectorAll(".post-body a").forEach(a=>{var id=youtubeId(a.href);if(!id||a.dataset.videoReady)return;a.dataset.videoReady="1";var box=document.createElement("div"),button=document.createElement("button");box.className="article-video";button.className="btn";button.textContent="▶ Reproduzir vídeo do YouTube";button.onclick=()=>{var frame=document.createElement("iframe");frame.src="https://www.youtube-nocookie.com/embed/"+id;frame.title="Vídeo do YouTube";frame.loading="lazy";frame.allowFullscreen=true;frame.referrerPolicy="strict-origin-when-cross-origin";frame.setAttribute("allow","encrypted-media; picture-in-picture; fullscreen");box.replaceChildren(frame);};box.append(button);var parent=a.closest("p")||a;parent.after(box);});}
