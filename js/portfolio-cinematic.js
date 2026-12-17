/* Motion system and public contact / quote-request studio. Public UI only. */
(function(){
const reduced=matchMedia("(prefers-reduced-motion: reduce)");
const icons={ai:"M9 3v4M15 3v4M9 17v4M15 17v4M3 9h4M3 15h4M17 9h4M17 15h4M7 7h10v10H7z M10 10h4v4h-4z",check:"M5 12l4 4L19 6",send:"M22 2 2 9l8 4 4 9 8-20z M10 13 22 2",spark:"M12 2l2.6 7.4L22 12l-7.4 2.6L12 22l-2.6-7.4L2 12l7.4-2.6z"};
const ico=k=>jrLineIcon(icons[k]||icons.spark);
const neural=[[-8,3,0],[-3,6,2],[-3,-4,-2],[3,5,-1],[3,-3,2],[8,1,0],[0,1,3],[-6,-2,2],[6,-4,-2]];
function geometry(kind,count){let nodes=[],edges=[];if(kind==="neural"){nodes=neural.map((p,i)=>({p,green:i===0||i===5,r:.45}));for(let i=0;i<nodes.length;i++)for(let j=i+1;j<nodes.length;j++){if(Math.hypot(...nodes[i].p.map((v,k)=>v-nodes[j].p[k]))<9.5)edges.push([i,j]);}}else{for(let i=0;i<count;i++){let a=i*Math.PI*2/count,r=6.5+i%2*2.2;nodes.push({p:[Math.cos(a)*r,((i%3)-1)*2.5,Math.sin(a)*r],green:true,r:.38+(i%3)*.09});edges.push([-1,i]);}}return {nodes,edges};}
function sceneCard(host,kind,count=6){
 let stage=jrEl("div","jr-neural-stage"),canvas=jrEl("canvas","jr-neural-canvas");stage.append(canvas);host.prepend(stage);let ctx=canvas.getContext("2d"),model=geometry(kind,count),visible=false,paused=reduced.matches,drag=false,last=0,angle=.45,prev=0,raf=0,W=0,H=0,three=null,disposed=false,webglFailed=false,loading=false;
 let toggle=jrEl("button","jr-scene-pause","Pausar");toggle.type="button";toggle.setAttribute("aria-label","Pausar animação 3D");host.append(toggle);
 function setPause(){toggle.textContent=paused?"Animar":"Pausar";toggle.setAttribute("aria-pressed",String(paused));toggle.setAttribute("aria-label",paused?"Iniciar animação 3D":"Pausar animação 3D");}
 function project(p){let [x,y,z]=p,c=Math.cos(angle),s=Math.sin(angle),xx=x*c-z*s,zz=x*s+z*c,yy=y*Math.cos(.14)-zz*Math.sin(.14),depth=y*Math.sin(.14)+zz*Math.cos(.14),scale=Math.min(W,H)*.039*26/(26-depth);return [W/2+xx*scale,H/2+yy*scale,depth,scale];}
 function stroke(a,b,alpha=.45){ctx.beginPath();ctx.strokeStyle="rgba(96,165,250,"+alpha+")";ctx.lineWidth=1.1;ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.stroke();}
 function draw(t=0){if(!W||!H)return;if(three){three.group.rotation.y=angle;three.group.rotation.x=kind==="neural"?.08:Math.sin(angle*1.2)*.15;three.renderer.render(three.scene,three.camera);return;}if(!ctx)return;ctx.clearRect(0,0,W,H);let pts=model.nodes.map(n=>project(n.p)),center=project([0,0,0]);if(kind!=="neural"){let core=[[2.2,0,0],[-2.2,0,0],[0,2.2,0],[0,-2.2,0],[0,0,2.2],[0,0,-2.2]].map(project);for(let i=0;i<6;i++)for(let j=i+1;j<6;j++)if(Math.floor(i/2)!==Math.floor(j/2))stroke(core[i],core[j],.85);}
 model.edges.forEach(([i,j],k)=>{let a=i<0?center:pts[i],b=pts[j];stroke(a,b);let u=paused?.45:(t/2300+k*.173)%1;ctx.beginPath();ctx.fillStyle="#93c5fd";ctx.arc(a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u,1.4,0,Math.PI*2);ctx.fill();});pts.map((p,i)=>({p,i})).sort((a,b)=>a.p[2]-b.p[2]).forEach(({p,i})=>{let n=model.nodes[i],r=Math.max(3,n.r*p[3]);ctx.beginPath();ctx.fillStyle=n.green?"#10b981":"#3b82f6";ctx.arc(p[0],p[1],r,0,Math.PI*2);ctx.fill();});}
 function clearGroup(){if(!three)return;let g=three.group;while(g.children.length){let child=g.children[0];g.remove(child);child.geometry?.dispose();if(Array.isArray(child.material))child.material.forEach(m=>m.dispose());else child.material?.dispose();}}
 function rebuild(){if(!three)return;const T=window.THREE;clearGroup();let g=three.group;if(kind!=="neural"){g.add(new T.Mesh(new T.OctahedronGeometry(2.2,1),new T.MeshBasicMaterial({color:0x3b82f6,wireframe:true})));}for(const n of model.nodes){let mesh=new T.Mesh(new T.SphereGeometry(n.r,16,16),new T.MeshBasicMaterial({color:n.green?0x10b981:0x3b82f6}));mesh.position.set(...n.p);g.add(mesh);}for(const [i,j] of model.edges){let a=i<0?[0,0,0]:model.nodes[i].p,b=model.nodes[j].p;g.add(new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(...a),new T.Vector3(...b)]),new T.LineBasicMaterial({color:0x60a5fa,transparent:true,opacity:.43})));}}
 function resize(){let rect=stage.getBoundingClientRect();W=rect.width;H=rect.height;if(!W||!H)return;let d=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(W*d);canvas.height=Math.round(H*d);ctx?.setTransform(d,0,0,d,0,0);if(three){three.camera.aspect=W/H;three.camera.updateProjectionMatrix();three.renderer.setSize(W,H,false);}draw();}
 function frame(t){raf=0;if(disposed||!visible||document.hidden||paused||!host.getClientRects().length)return;if(!drag)angle+=Math.min(t-(prev||t),40)*(kind==="neural"?.00030:.00048);prev=t;draw(t);raf=requestAnimationFrame(frame);}
 function sync(){let run=!disposed&&visible&&!document.hidden&&!paused&&host.getClientRects().length;if(run&&!raf){prev=0;raf=requestAnimationFrame(frame);}else if(!run&&raf){cancelAnimationFrame(raf);raf=0;}draw();}
 async function loadThree(){if(three||loading||webglFailed||disposed||!visible||reduced.matches)return;loading=true;await jrLoad("jr-three-r128","https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js");if(disposed||!window.THREE){webglFailed=true;return;}try{let T=window.THREE,scene=new T.Scene(),camera=new T.PerspectiveCamera(50,(W||350)/(H||220),.1,1000);camera.position.z=kind==="neural"?26:24;let renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:"low-power"});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.6));renderer.setClearColor(0x000000,0);renderer.domElement.className="jr-neural-canvas jr-webgl-canvas";renderer.domElement.addEventListener("webglcontextlost",e=>{e.preventDefault();if(!three)return;let old=three;clearGroup();three=null;old.renderer.domElement.remove();old.renderer.dispose();canvas.hidden=false;webglFailed=true;draw();});let group=new T.Group();scene.add(group);three={scene,camera,renderer,group};rebuild();stage.append(renderer.domElement);canvas.hidden=true;resize();}catch{webglFailed=true;three=null;canvas.hidden=false;draw();}}
 const ro=new ResizeObserver(resize),io=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;if(visible)loadThree();sync();});ro.observe(stage);io.observe(stage);
 function preference(e){paused=e.matches;setPause();sync();}function activity(){sync();}
 reduced.addEventListener?.("change",preference);document.addEventListener("visibilitychange",activity);window.addEventListener("hashchange",activity);
 stage.addEventListener("pointerdown",e=>{drag=true;last=e.clientX;stage.setPointerCapture(e.pointerId);});stage.addEventListener("pointermove",e=>{if(drag){angle+=(e.clientX-last)*.012;last=e.clientX;draw(performance.now());}});["pointerup","pointercancel","lostpointercapture"].forEach(n=>stage.addEventListener(n,()=>drag=false));
 toggle.onclick=()=>{paused=!paused;setPause();sync();};setPause();resize();
 return {update(n){n=Math.max(2,Math.min(22,n));if(n===count)return;count=n;model=geometry(kind,count);rebuild();draw();},dispose(){disposed=true;cancelAnimationFrame(raf);ro.disconnect();io.disconnect();document.removeEventListener("visibilitychange",activity);window.removeEventListener("hashchange",activity);reduced.removeEventListener?.("change",preference);if(three){clearGroup();three.renderer.dispose();}}};
}
jrOrbit=function(){let host=jrRoot("inicio")?.querySelector(".jr-hero-visual");if(!host||host.dataset.cinematic)return;host.dataset.cinematic="1";host.classList.add("jr-neural-home");host.querySelectorAll(".jr-visual-label,.jr-architecture-fallback,.jr-webgl-stage,.jr-stage-caption,.jr-stage-controls,.jr-visual-foot,.jr-orbit").forEach(x=>x.remove());let header=jrEl("div","jr-neural-badge");header.innerHTML=ico("ai")+"<span>ARQUITETURA NEURAL & SISTEMAS 3D</span>";let foot=jrEl("div","jr-neural-footer");foot.innerHTML="<span>01. Diagnóstico</span><b>→</b><span>02. Engenharia + IA</span><b>→</b><span>03. Produção</span>";host.append(header,foot);sceneCard(host,"neural",9);};
// Public contact / quote request. No public simulator or pricing: a quote
// request is a direct message; any simulator access is by private invite only.
jrStudioContact=function(){
 let root=jrRoot("contato");if(!root||root.querySelector(".jr-studio"))return;root.querySelector(".jr-contact-panel")?.remove();
 let panel=jrEl("section","jr-studio jr-cinematic-studio");
 panel.innerHTML='<div class="jr-studio-top"><div class="jr-studio-copy"><span>ESTÚDIO DE ENGENHARIA / VAMOS CONSTRUIR</span><h2>Do desafio à solução.</h2><p class="jr-studio-lead"></p><div class="jr-studio-modes"><a data-mode="contact" href="#/contato">Contato direto</a><a data-mode="quote" href="#/contato/orcamento">Solicitar orçamento</a><a href="https://www.linkedin.com/in/jhonathan-ribeiro" target="_blank" rel="noopener noreferrer">LinkedIn ↗</a></div></div><div class="jr-studio-deco" aria-hidden="true"><i></i><i></i><i></i><span>J7B / ENGINEERING</span></div></div><div class="jr-contact-form-slot"></div>';
 let first=root.querySelector(":scope > section.blk");if(first)first.before(panel);else root.append(panel);
 const form=jrEl("form","jr-contact-form jr-studio-form jr-cinematic-form");
 form.innerHTML='<div class="jr-form-grid"><label>Nome do responsável<input name="name" required maxlength="120" autocomplete="name" placeholder="Seu nome"></label><label>Empresa (opcional)<input name="company" maxlength="120" autocomplete="organization" placeholder="Sua organização"></label></div><label>E-mail para retorno<input name="email" type="email" required maxlength="180" autocomplete="email" placeholder="voce@empresa.com.br"></label><label>Desafio / objetivo<textarea name="message" required minlength="10" maxlength="3960" rows="4" placeholder="Qual problema precisa resolver? Quais resultados espera?"></textarea></label><label class="jr-consent"><input name="consent" type="checkbox" required> Autorizo o uso dos meus dados para responder a esta solicitação. Não inclua informações sensíveis.</label><input name="website" tabindex="-1" autocomplete="off" class="jr-trap" aria-hidden="true"><div class="jr-challenge"></div><button class="btn primary jr-send" type="submit" disabled>'+ico("send")+' Enviar mensagem</button><p class="note jr-send-status" role="status">Verificando disponibilidade do envio…</p>';
 panel.querySelector(".jr-contact-form-slot").append(form);
 const status=form.querySelector(".jr-send-status"),submit=form.querySelector(".jr-send"),lead=panel.querySelector(".jr-studio-lead");
 const newReference=()=>"JR-"+new Date().getFullYear()+"-"+crypto.randomUUID().replaceAll("-","").slice(0,16).toUpperCase();
 let mode="contact",busy=false,reference=newReference();
 function render(){
  panel.dataset.mode=mode;
  panel.querySelectorAll("[data-mode]").forEach(a=>{
   const on=a.dataset.mode===mode;
   a.setAttribute("aria-pressed",String(on));
   if(on)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current");
   a.style.background=on?"#a1ead5":"";a.style.color=on?"#112f30":"";a.style.borderColor=on?"#a1ead5":"";
  });
  lead.textContent=mode==="quote"
   ?"Descreva o projeto e o resultado esperado. Eu avalio o pedido e, fazendo sentido, conversamos em um alinhamento gratuito de 30 minutos para definir escopo, prazo e investimento. O simulador é reservado a potenciais clientes e liberado somente após essa avaliação."
   :"Conte o desafio ou a oportunidade. Respondo pelo e-mail informado; se preferir, fale comigo pelo LinkedIn.";
  submit.innerHTML=ico("send")+(mode==="quote"?" Solicitar orçamento":" Enviar mensagem");
 }
 panel.jrSetMode=()=>{mode=location.hash.includes("/orcamento")?"quote":"contact";render();};
 form.addEventListener("submit",async e=>{
  e.preventDefault();if(busy||!jrContactConfig||jrContactWidget===null)return;
  let token=window.turnstile?.getResponse(jrContactWidget);if(!token)return;
  let f=new FormData(form),message=String(f.get("message")||"").trim();
  if(mode==="quote")message="[Solicitação de orçamento] "+message;
  busy=true;submit.disabled=true;submit.classList.add("jr-busy");status.textContent="Enviando sua solicitação…";
  try{
   // Public requests always use kind "contact": the Worker rejects public
   // "quote" submissions (private simulator is invite-only).
   let r=await fetch(JR_CONTACT_API+"/contact",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({kind:"contact",name:String(f.get("name")||""),email:String(f.get("email")||""),company:String(f.get("company")||""),message,website:f.get("website"),consent:f.get("consent")==="on",token,reference})}),result=await r.json();
   if(!r.ok||!result.ok)throw Error(result.error||"Falha no envio");
   status.textContent=result.mailSent===false?"Solicitação registrada · e-mail pendente · "+reference:"Solicitação enviada com sucesso · "+reference;
   if(window.Swal)Swal.fire({icon:result.mailSent===false?"info":"success",title:result.mailSent===false?"Solicitação registrada":"Solicitação enviada",text:"Obrigado pelo contato. Referência: "+reference});
   if(result.mailSent===true){form.reset();reference=newReference();}
  }catch(err){status.textContent=err.message||"Não foi possível enviar. Tente novamente ou use o LinkedIn.";}
  finally{busy=false;submit.classList.remove("jr-busy");submit.disabled=true;window.turnstile?.reset(jrContactWidget);}
 });
 jrConnectForm(form);
 panel.jrSetMode();
};
// Motion accents are scoped to public content and animate only when visible.
const motionObserver=new IntersectionObserver(entries=>entries.forEach(e=>e.target.classList.toggle("jr-live",e.isIntersecting)),{threshold:.12});
function motionScan(){if(parse().view==="admin")return;let active=document.querySelector("main.view.active");if(!active)return;active.querySelectorAll(".jr-cap-card,.jr-editor-card,.jr-case-banner,.jr-delivery-visual,.jr-reach-bar,.jr-studio-deco,.stat").forEach(el=>{if(!el.dataset.motionObserved){el.dataset.motionObserved="1";motionObserver.observe(el);}});}
const showMotion=show;show=function(){showMotion();motionScan();};const collectionMotion=applyPublicCollection;applyPublicCollection=function(k,v){collectionMotion(k,v);motionScan();};const blogMotion=jrBlog;jrBlog=function(){blogMotion();motionScan();};
})();
