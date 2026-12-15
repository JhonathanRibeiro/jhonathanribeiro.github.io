/* Academic showcase: one decorative WebGL scene, responsive and route-aware. */
(function(){
"use strict";
const page=document.getElementById("view-formacao"),host=document.getElementById("acad-visual"),canvas=document.getElementById("acad-canvas");
if(!page||!host||!canvas)return;
const reduced=matchMedia("(prefers-reduced-motion: reduce)");
let scene,camera,renderer,medal,orbit,particles,raf=0,visible=true,failed=false,played=false,animeInstance=null,lastTime=0,elapsed=0;
const active=()=>page.classList.contains("active")&&!document.hidden&&visible;
function reveal(){
 if(played||reduced.matches||!active())return;played=true;
 const targets=page.querySelectorAll(".acad-intro > *, .acad-education > .card, .acad-achievements > .card");
 if(typeof window.anime==="function"){
  try{animeInstance=window.anime({targets,opacity:[.25,1],translateY:[14,0],delay:window.anime.stagger(75),duration:650,easing:"easeOutCubic",complete:()=>{targets.forEach(x=>{x.style.removeProperty("opacity");x.style.removeProperty("transform");});}});return;}catch{}
 }
 targets.forEach((x,i)=>{if(x.animate)x.animate([{opacity:.35,transform:"translateY(12px)"},{opacity:1,transform:"translateY(0)"}],{duration:550,delay:i*45,easing:"ease-out"});});
}
function init(){
 if(renderer||failed||reduced.matches||!window.THREE)return;
 const T=window.THREE;
 try{
  renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:"low-power"});
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.65));renderer.setClearColor(0x000000,0);renderer.outputEncoding=T.sRGBEncoding;
  scene=new T.Scene();camera=new T.OrthographicCamera(-4,4,3,-3,.1,50);camera.position.set(5.1,3.5,7.3);camera.lookAt(0,.2,0);
  scene.add(new T.AmbientLight(0xc1dcff,.85));
  const key=new T.DirectionalLight(0xffdfb1,2.0);key.position.set(-3,6,5);scene.add(key);
  const rim=new T.DirectionalLight(0x55bbff,1.65);rim.position.set(5,3,-4);scene.add(rim);
  const metal=(c,rough=.32)=>new T.MeshStandardMaterial({color:c,metalness:.65,roughness:rough});
  const blue=metal(0x234866),gold=metal(0xd69c60),dark=metal(0x16293c,.52);
  const glow=new T.MeshBasicMaterial({color:0x62c9ed,transparent:true,opacity:.65});
  const mesh=(geo,mat,parent,x,y,z)=>{const m=new T.Mesh(geo,mat);m.position.set(x,y,z);parent.add(m);return m;};
  const base=new T.Group();scene.add(base);
  mesh(new T.CylinderGeometry(2.35,2.5,.17,64),dark,base,0,-1.62,0);
  mesh(new T.CylinderGeometry(2.28,2.28,.035,64),glow,base,0,-1.52,0);
  mesh(new T.CylinderGeometry(2.19,2.24,.09,64),blue,base,0,-1.46,0);
  for(const [x,h,z,c] of [[-1.29,.55,0,0x385772],[0,1.02,-.24,0x79543c],[1.29,.38,0,0x304c63]]){
   const pedestal=mesh(new T.BoxGeometry(1.03,h,.93),metal(c),base,x,-1.4+h/2,z);
   const top=mesh(new T.BoxGeometry(1.05,.055,.95),x===0?gold:blue,base,x,-1.4+h,z);
   const edges=new T.LineSegments(new T.EdgesGeometry(pedestal.geometry),new T.LineBasicMaterial({color:x===0?0xe5b17b:0x70a7d1,transparent:true,opacity:.48}));pedestal.add(edges);
  }
  medal=new T.Group();medal.position.set(0,.55,-.18);scene.add(medal);
  const disc=mesh(new T.CylinderGeometry(.9,.9,.14,80),gold,medal,0,0,0);disc.rotation.x=Math.PI/2;
  const inset=mesh(new T.CylinderGeometry(.73,.73,.155,72),metal(0x684327,.48),medal,0,0,0);inset.rotation.x=Math.PI/2;
  for(const z of [-.09,.09])mesh(new T.TorusGeometry(.80,.035,12,80),gold,medal,0,0,z);
  // A dimensional numeral, on both faces, made from a tiny local canvas texture.
  const texCanvas=document.createElement("canvas");texCanvas.width=256;texCanvas.height=256;const ctx=texCanvas.getContext("2d");
  if(ctx){ctx.clearRect(0,0,256,256);ctx.textAlign="center";ctx.textBaseline="middle";ctx.font="bold 150px Arial";ctx.fillStyle="#f5cc94";ctx.fillText("3º",128,126);const tex=new T.CanvasTexture(texCanvas);const mat=new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false});mesh(new T.PlaneGeometry(1.33,1.33),mat,medal,0,0,.083);const rear=mesh(new T.PlaneGeometry(1.33,1.33),mat,medal,0,0,-.083);rear.rotation.y=Math.PI;}
  orbit=new T.Group();scene.add(orbit);
  const ringMat=new T.MeshBasicMaterial({color:0x6ebaf4,transparent:true,opacity:.23});
  for(const [rad,rot] of [[1.48,.28],[1.88,-.32]]){const ring=mesh(new T.TorusGeometry(rad,.012,8,100),ringMat,orbit,0,.44,-.17);ring.rotation.set(Math.PI/2+rot,rot,0);}
  const arr=[];for(let i=0;i<72;i++){const a=i*2.3999632,r=2.3+(i%7)*.13;arr.push(Math.cos(a)*r,-.85+(i%13)*.20,Math.sin(a)*r);}
  const g=new T.BufferGeometry();g.setAttribute("position",new T.Float32BufferAttribute(arr,3));particles=new T.Points(g,new T.PointsMaterial({color:0x80cefa,size:.037,transparent:true,opacity:.6}));scene.add(particles);
  resize();renderer.render(scene,camera);host.dataset.renderer="webgl";
 }catch(e){failed=true;host.dataset.renderer="svg";try{renderer?.dispose();}catch{}renderer=null;}
}
function resize(){
 if(!renderer||!camera)return;
 const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;
 renderer.setSize(w,h,false);const aspect=w/h,vertical=Math.max(2.75,3.0/aspect);camera.left=-vertical*aspect;camera.right=vertical*aspect;camera.top=vertical;camera.bottom=-vertical;camera.updateProjectionMatrix();
}
function frame(t){
 raf=0;if(!active()||reduced.matches||!renderer)return;
 elapsed+=lastTime?Math.min(.05,(t-lastTime)/1000):0;lastTime=t;
 medal.rotation.y=Math.sin(elapsed*.6)*.52;medal.rotation.z=Math.sin(elapsed*.8)*.045;medal.position.y=.55+Math.sin(elapsed*1.25)*.13;
 orbit.rotation.y=elapsed*.16;particles.rotation.y=-elapsed*.07;
 renderer.render(scene,camera);raf=requestAnimationFrame(frame);
}
function sync(){
 if(!active()||reduced.matches){if(raf)cancelAnimationFrame(raf);raf=0;lastTime=0;if(reduced.matches){host.dataset.renderer="svg";if(animeInstance)animeInstance.pause();page.querySelectorAll(".acad-intro > *, .acad-education > .card, .acad-achievements > .card").forEach(x=>{x.style.removeProperty("opacity");x.style.removeProperty("transform");});}return;}
 reveal();init();if(renderer){host.dataset.renderer="webgl";resize();if(!raf)raf=requestAnimationFrame(frame);}
}
canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();failed=true;if(raf)cancelAnimationFrame(raf);raf=0;host.dataset.renderer="svg";renderer=null;});
new MutationObserver(sync).observe(page,{attributes:true,attributeFilter:["class"]});
if("IntersectionObserver" in window)new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;sync();},{threshold:0}).observe(host);
if("ResizeObserver" in window)new ResizeObserver(()=>{resize();}).observe(host);else window.addEventListener("resize",resize);
document.addEventListener("visibilitychange",sync);reduced.addEventListener?.("change",sync);
window.addEventListener("load",sync,{once:true});sync();
})();
