/* Public academic celebration. No commercial or administrative data. */
(function(){
"use strict";
const page=document.getElementById("view-formacao"),host=document.getElementById("acad-visual"),canvas=document.getElementById("acad-canvas");
if(!page||!host||!canvas)return;
const reduced=matchMedia("(prefers-reduced-motion: reduce)");
let scene,camera,renderer,podium=[],trophy,halo,spot,confetti=[],raf=0,visible=true,failed=false,last=0,elapsed=0,played=false;
const active=()=>page.classList.contains("active")&&!document.hidden;
const clamp=x=>Math.max(0,Math.min(1,x)),smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
const ease=x=>1-Math.pow(1-clamp(x),3);
const glyphs={
degree:'<path d="M15 38l35-17 35 17-35 17z"/><path d="M30 47v18q20 17 40 0V47M85 38v25"/><circle cx="85" cy="67" r="3"/>',
post:'<rect x="33" y="33" width="34" height="34" rx="5"/><rect x="42" y="42" width="16" height="16" rx="2"/><path d="M41 33V22M50 33V17M59 33V22M41 67v11M50 67v16M59 67v11M33 41H22M33 50H17M33 59H22M67 41h11M67 50h16M67 59h11"/>',
master:'<ellipse cx="50" cy="50" rx="32" ry="13"/><ellipse cx="50" cy="50" rx="32" ry="13" transform="rotate(60 50 50)"/><ellipse cx="50" cy="50" rx="32" ry="13" transform="rotate(-60 50 50)"/><circle cx="50" cy="50" r="5" fill="currentColor"/>',
trophy:'<path d="M34 25h32v20q0 17-16 20-16-3-16-20zM34 31H21v9q0 13 16 14M66 31h13v9q0 13-16 14M50 65v13M34 81h32"/>',
show:'<rect x="19" y="22" width="62" height="44" rx="4"/><path d="M50 66v16M34 82h32M28 53l13-13 10 8 17-16"/><circle cx="68" cy="32" r="3"/>',
users:'<circle cx="50" cy="34" r="11"/><circle cx="24" cy="45" r="8"/><circle cx="76" cy="45" r="8"/><path d="M31 79V68q0-16 19-16t19 16v11M10 78V67q0-12 14-12h4M90 78V67q0-12-14-12h-4"/>',
career:'<path d="M17 78h66M22 70V59h13v11M44 70V46h13v24M66 70V30h13v40M19 48l22-13 15 3 24-20M67 18h13v13"/>',
research:'<path d="M17 50q33-42 66 0-33 42-66 0z"/><circle cx="50" cy="50" r="14"/><circle cx="50" cy="50" r="5"/><path d="M19 29V17h12M69 17h12v12M19 71v12h12M69 83h12V71"/>'
};
function decorate(){
 const cards=page.querySelectorAll(".acad-education > .card, .acad-achievements > .card");
 cards.forEach((card,i)=>{
  const edu=card.parentElement.classList.contains("acad-education"),title=card.querySelector("h3")?.textContent||"";
  const kind=edu?(/mestrado|PPGEEC/i.test(title)?"master":/pós|residência|inteligência artificial/i.test(title)?"post":"degree"):["trophy","show","users","career","research"][[...card.parentElement.children].indexOf(card)]||"research";
  if(card.dataset.acadKind===kind&&card.querySelector(".acad-mini-scene"))return;
  card.querySelector(".acad-mini-scene")?.remove();card.querySelector(".acad-icon")?.remove();
  card.dataset.acadKind=kind;card.style.setProperty("--acad-delay",(-i*0.63)+"s");
  const art=document.createElement("div");art.className="acad-mini-scene";art.setAttribute("aria-hidden","true");
  art.innerHTML='<svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg"><circle cx="50" cy="50" r="43" class="acad-mini-ring"/><circle cx="50" cy="50" r="36" class="acad-mini-dash"/><g class="acad-mini-orbit"><circle cx="50" cy="7" r="2.7" fill="currentColor"/></g><g class="acad-mini-symbol" stroke="currentColor" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round">'+glyphs[kind]+'</g><path class="acad-mini-scan" d="M13 50h74" stroke="currentColor" stroke-width=".8"/></svg>';
  card.prepend(art);
 });
}
function reveal(){
 if(played||reduced.matches||!active())return;played=true;const targets=page.querySelectorAll(".acad-intro > *, .acad-education > .card, .acad-achievements > .card");
 if(typeof window.anime==="function")try{window.anime({targets,opacity:[.35,1],translateY:[18,0],delay:window.anime.stagger(80),duration:720,easing:"easeOutCubic",complete:()=>targets.forEach(x=>{x.style.removeProperty("opacity");x.style.removeProperty("transform")})});}catch{}
}
function init(){
 if(renderer||failed||reduced.matches||!window.THREE||!host.clientWidth)return;
 const T=window.THREE;
 try{
 renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:"low-power"});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.7));renderer.setClearColor(0x000000,0);renderer.outputEncoding=T.sRGBEncoding;
 scene=new T.Scene();camera=new T.OrthographicCamera(-4,4,3,-3,.1,60);camera.position.set(1.15,3.05,10);camera.lookAt(0,.15,0);
 scene.add(new T.AmbientLight(0xb5d6ef,1.15));const key=new T.DirectionalLight(0xcbe4ff,2.1);key.position.set(-4,5,6);scene.add(key);
 const rim=new T.DirectionalLight(0x40e1d8,1.5);rim.position.set(-3,3,-4);scene.add(rim);
 spot=new T.PointLight(0xffb36b,2,9);spot.position.set(1.85,2.7,2);scene.add(spot);
 const metal=(c,e=0)=>new T.MeshStandardMaterial({color:c,metalness:.48,roughness:.29,emissive:e,emissiveIntensity:.25});
 const bronze=metal(0xd29254,0x6c2d09),dark=metal(0x152b39),steel=metal(0x334e61),teal=new T.MeshBasicMaterial({color:0x3fc9c7,transparent:true,opacity:.65}),warm=new T.MeshBasicMaterial({color:0xffb66f,transparent:true,opacity:.85});
 const mesh=(g,m,p,x=0,y=0,z=0)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);p.add(o);return o;};
 const label=(n,color)=>{const c=document.createElement("canvas");c.width=256;c.height=256;const x=c.getContext("2d");if(!x)return null;x.font="bold 172px Arial";x.textAlign="center";x.textBaseline="middle";x.fillStyle=color;x.fillText(n,128,130);const tex=new T.CanvasTexture(c);return new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false});};
 mesh(new T.CylinderGeometry(3.4,3.5,.14,80),dark,scene,0,-1.66,0);mesh(new T.TorusGeometry(3.26,.025,10,100),teal,scene,0,-1.56,0).rotation.x=Math.PI/2;
 for(const [x,h,n] of [[-1.83,1.08,"2"],[0,1.62,"1"],[1.83,.82,"3"]]){
 const g=new T.Group();g.position.set(x,-1.58,0);scene.add(g);const third=n==="3";
 const mat=third?metal(0x784426,0x53230c):steel;
 mesh(new T.CylinderGeometry(.84,.87,h,64),mat,g,0,h/2,0);
 mesh(new T.CylinderGeometry(.85,.85,.055,64),third?bronze:steel,g,0,h,0);
 const ring=mesh(new T.TorusGeometry(.85,.024,12,72),third?warm:teal,g,0,h+.034,0);ring.rotation.x=Math.PI/2;
 const txt=label(n,third?"#ffcf93":"#e0ebf4");if(txt)mesh(new T.PlaneGeometry(.76,.76),txt,g,0,h*.47,.86);
 podium.push({g,h});
 }
 trophy=new T.Group();podium[2].g.add(trophy);trophy.position.y=.85;
 const pts=[[0,0],[.34,0],[.36,.08],[.28,.13],[.13,.16],[.11,.36],[.20,.42],[.31,.48],[.43,.60],[.48,.78],[.49,.98],[.45,1.02],[.40,.99],[.40,.83],[.34,.65],[.25,.53],[.14,.46],[0,.45]].map(([x,y])=>new T.Vector2(x,y));
 mesh(new T.LatheGeometry(pts,64),bronze,trophy);
 for(const sign of [-1,1]){const curve=new T.CubicBezierCurve3(new T.Vector3(sign*.42,.89,0),new T.Vector3(sign*1.02,1.14,0),new T.Vector3(sign*.86,.46,0),new T.Vector3(sign*.31,.52,0));mesh(new T.TubeGeometry(curve,32,.047,10,false),bronze,trophy);}
 mesh(new T.CylinderGeometry(.42,.44,.12,48),metal(0x392d26),trophy,0,.025,0);
 const med=label("3","#ffe0a8");if(med)mesh(new T.PlaneGeometry(.36,.36),med,trophy,0,.75,.46);
 halo=mesh(new T.TorusGeometry(1.03,.025,10,72),warm,scene,1.83,-1.50,0);halo.rotation.x=Math.PI/2;
 const colors=[0xffba70,0xfbe1b7,0x58d8d2,0x8fbce9,0xc5e7e6];
 for(let i=0;i<100;i++){const g=new T.PlaneGeometry(.045+(i%3)*.025,.09+(i%4)*.02);const m=new T.MeshBasicMaterial({color:colors[i%colors.length],side:T.DoubleSide,transparent:true,opacity:.95});const p=mesh(g,m,scene);confetti.push({p,x:Math.sin(i*2.399)*3.1,z:Math.cos(i*2.399)*1.3,phase:(i*.618033)%1,speed:.42+(i%7)*.07});}
 resize();animateScene(elapsed);renderer.render(scene,camera);host.dataset.renderer="webgl";
 }catch(e){failed=true;host.dataset.renderer="svg";renderer?.dispose();renderer=null;}
}
function resize(){if(!renderer||!camera)return;const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);const a=w/h,v=Math.max(2.30,3.75/a);camera.left=-v*a;camera.right=v*a;camera.top=v;camera.bottom=-v;camera.updateProjectionMatrix();}
function animateScene(t){
 const phase=t%12,reset=smooth((phase-10.4)/1.6);
 podium.forEach(({g},i)=>{const rise=ease((phase-.25-i*.36)/1.2)*(1-reset);g.scale.y=.06+.94*rise;});
 const appear=ease((phase-2.0)/1.1)*(1-reset);trophy.visible=appear>.015;trophy.scale.setScalar(Math.max(.001,appear));trophy.position.y=.85+(1-appear)*.75;trophy.rotation.y=Math.sin(t*.85)*.16;
 halo.scale.setScalar(1+.07*Math.sin(t*2));spot.intensity=.6+appear*(2.8+.5*Math.sin(t*2));
 confetti.forEach(({p,x,z,phase:offset,speed},i)=>{const life=(phase*speed+offset)%1;p.visible=phase>2.55&&phase<10.7;p.position.set(x+.28*Math.sin(t+i),2.6-life*4.5,z+.15*Math.cos(t+i));p.rotation.set(t*(1+i%3)*.9+i,t*.8+i,t*.65);p.material.opacity=Math.min(1,life*12,(1-life)*9)*.95;});
}
function frame(t){raf=0;if(!active()||!visible||reduced.matches||!renderer){last=0;return;}elapsed+=last?Math.min(.05,(t-last)/1000):0;last=t;animateScene(elapsed);renderer.render(scene,camera);raf=requestAnimationFrame(frame);}
function sync(){const on=active();const running=on&&!reduced.matches;if(page.classList.contains("acad-running")!==running)page.classList.toggle("acad-running",running);if(!on||!visible||reduced.matches){if(raf)cancelAnimationFrame(raf);raf=0;last=0;if(reduced.matches)host.dataset.renderer="svg";return;}decorate();reveal();init();if(renderer){host.dataset.renderer="webgl";resize();if(!raf)raf=requestAnimationFrame(frame);}}
decorate();new MutationObserver(()=>{decorate();}).observe(page.querySelector(".acad-education"),{childList:true});
new MutationObserver(sync).observe(page,{attributes:true,attributeFilter:["class"]});
canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();failed=true;if(raf)cancelAnimationFrame(raf);raf=0;host.dataset.renderer="svg";renderer=null;});
if("IntersectionObserver" in window)new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;sync();}).observe(host);
if("ResizeObserver" in window)new ResizeObserver(()=>{resize();}).observe(host);else window.addEventListener("resize",resize);
document.addEventListener("visibilitychange",sync);reduced.addEventListener?.("change",sync);window.addEventListener("load",sync,{once:true});window.JRPublic?.contentReady?.then(()=>{decorate();sync();}).catch(()=>{});sync();
})();