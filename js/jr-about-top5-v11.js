/* Public About page animation controller. The SVG motion runs in CSS. */
(function(){
"use strict";
const page=document.getElementById("view-about");
if(!page)return;
const button=page.querySelector("#ab-motion-toggle"),targets=[...page.querySelectorAll("[data-ab-count]")];
let frame=0,start=0,played=false,paused=false;

const final=()=>targets.forEach(e=>{e.textContent=e.dataset.abFinal;});
const active=()=>page.classList.contains("active")&&!document.hidden;
function draw(t){
 frame=0;if(!active()||paused){final();return;}
 if(!start)start=t;
 const k=Math.min(1,(t-start)/1750),ease=1-Math.pow(1-k,3);
 for(const e of targets){const n=Math.round(Number(e.dataset.abCount)*ease),f=e.dataset.abFinal;e.textContent=f.replace(/\d+/,String(n));}
 if(k<1)frame=requestAnimationFrame(draw);else final();
}
function sync(){
 if(!active()){if(frame)cancelAnimationFrame(frame);frame=0;start=0;played=false;final();return;}
 if(paused||played)return;
 played=true;start=0;frame=requestAnimationFrame(draw);
}
page.classList.add("ab-force-motion");
if(button)button.addEventListener("click",()=>{paused=!paused;page.classList.toggle("ab-paused",paused);button.textContent=paused?"Reproduzir animações":"Pausar animações";button.setAttribute("aria-pressed",String(paused));if(paused){if(frame)cancelAnimationFrame(frame);frame=0;final();}else{played=false;sync();}});
new MutationObserver(sync).observe(page,{attributes:true,attributeFilter:["class"]});
document.addEventListener("visibilitychange",sync);sync();
})();

/* Three.js live podium with an Anime.js timeline. */
(function(){
"use strict";
const page=document.getElementById("view-about"),host=document.getElementById("ab-podium-stage"),canvas=document.getElementById("ab-podium-webgl");
if(!page||!host||!canvas)return;

/* Prepare real alpha-channel brand textures; no white plates or checkerboards. */
const brandSources={
 coasul:{url:"./assets/jr-cooperativas-logos.png",tile:0},
 lar:{url:"./assets/jr-cooperativas-logos.png",tile:1},
 tradicao:{url:"./assets/top5-tradicao-nitida-v11.png",mode:"native-alpha"},
 senai:{url:"./assets/top5-senai.webp",crop:[.012,.375,.976,.252],mode:"white"},
 sescoop:{url:"./assets/top5-sescoop.webp"},
 unimed:{url:"./assets/top5-unimed.webp",crop:[.215,.408,.57,.19],mode:"white"},
 cvale:{url:"./assets/top5-cvale.webp"}
};
const brandCache={};
function loadBrandImage(url){return new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=reject;i.src=url;});}
const brandImages={};
function brandCanvas(key){
 if(brandCache[key])return brandCache[key];
 const spec=brandSources[key];
 const promise=(brandImages[spec.url]||(brandImages[spec.url]=loadBrandImage(spec.url))).then(img=>{
 let sx=0,sy=0,sw=img.naturalWidth,sh=img.naturalHeight;
 if(Number.isInteger(spec.tile)){sw=img.naturalWidth/3;sx=spec.tile*sw;}
 if(spec.crop){const [x,y,w,h]=spec.crop;sx=x*img.naturalWidth;sy=y*img.naturalHeight;sw=w*img.naturalWidth;sh=h*img.naturalHeight;}
 const c=document.createElement("canvas");c.width=Math.round(sw);c.height=Math.round(sh);const ctx=c.getContext("2d",{willReadFrequently:true});ctx.drawImage(img,sx,sy,sw,sh,0,0,c.width,c.height);
 if(spec.mode==="native-alpha")return c; // Preserve supplied transparent artwork and original colors.
 const d=ctx.getImageData(0,0,c.width,c.height),p=d.data;let x0=c.width,y0=c.height,x1=-1,y1=-1;
 for(let k=0;k<p.length;k+=4){
  const r=p[k],g=p[k+1],b=p[k+2],hi=Math.max(r,g,b),lo=Math.min(r,g,b),sat=hi-lo;
  if(spec.mode==="white"){
    // Keep only the white lettering and marks, not the colored brand plate.
    const a=Math.max(0,Math.min(1,(lo-155)/75))*Math.max(0,Math.min(1,(65-sat)/45));
    p[k]=p[k+1]=p[k+2]=245;p[k+3]=Math.round(p[k+3]*a);
  }else{
    // Unmatte near-neutral white pixels, including antialiased white edges.
    const a=Math.max(0,Math.min(1,Math.max((247-lo)/100,(sat-8)/45)));
    if(a<=.025){p[k+3]=0;continue;}
    for(let z=0;z<3;z++){const unmatte=Math.max(0,Math.min(255,(p[k+z]-247*(1-a))/a));p[k+z]=Math.round(unmatte);}
    p[k+3]=Math.round(p[k+3]*a);
    // Dark lettering needs a light-compatible variant on the dark stage.
    const high=Math.max(p[k],p[k+1],p[k+2]);
    if(high<180){const lift=key==="lar"&&sat<35?0.72:0.37;for(let z=0;z<3;z++)p[k+z]=Math.round(p[k+z]+(255-p[k+z])*lift);}
  }
  if(p[k+3]>45){const n=k/4,x=n%c.width,y=Math.floor(n/c.width);x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}
 }
 ctx.putImageData(d,0,0);
 const out=document.createElement("canvas");const ow=Math.max(1,x1-x0+1),oh=Math.max(1,y1-y0+1);out.width=ow+12;out.height=oh+12;out.getContext("2d").drawImage(c,x0,y0,ow,oh,6,6,ow,oh);return out;
 });
 brandCache[key]=promise;return promise;
}
document.querySelectorAll("#view-about [data-top5-logo]").forEach(el=>{
 brandCanvas(el.dataset.top5Logo).then(c=>{el.src=c.toDataURL("image/png");el.classList.add("ab-logo-ready");}).catch(()=>{el.classList.add("ab-logo-unavailable");});
});

let renderer,scene,camera,timeline,failed=false,visible=true;
const active=()=>page.classList.contains("active")&&!page.classList.contains("ab-paused")&&!document.hidden&&visible;
function init(){
if(renderer||failed||!window.THREE||typeof window.anime!=="function"||!host.clientWidth)return;
const T=window.THREE;
try{
renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:"low-power"});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.8));renderer.setClearColor(0x09141b,0);renderer.outputEncoding=T.sRGBEncoding;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.88;
scene=new T.Scene();camera=new T.OrthographicCamera(-4.8,4.8,4,-4,.1,80);camera.position.set(0,3,18);camera.lookAt(0,.5,0);
scene.add(new T.HemisphereLight(0xc9d6dc,0x161016,.48));
function light(color,i,x,y,z){const l=new T.DirectionalLight(color,i);l.position.set(x,y,z);scene.add(l);return l;}
light(0xd9e4ec,1.15,-4,5,5);light(0x219d9e,.55,0,4,-4);const goldLight=new T.PointLight(0xffa047,1.1,6);goldLight.position.set(3,3,2);scene.add(goldLight);
const mesh=(geo,mat,p,x=0,y=0,z=0)=>{const o=new T.Mesh(geo,mat);o.position.set(x,y,z);p.add(o);return o;};
const metal=(color,rough=.27,metalness=.48)=>new T.MeshStandardMaterial({color,roughness:rough,metalness});
const basic=(color,opacity=1)=>new T.MeshBasicMaterial({color,transparent:opacity<1,opacity,depthWrite:opacity>=1});
function tex(w,h,paint){const c=document.createElement("canvas");c.width=w;c.height=h;paint(c.getContext("2d"),w,h);const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;return t;}
function sprite(texture,w,h,p,x,y,z){const o=new T.Sprite(new T.SpriteMaterial({map:texture,transparent:true,depthWrite:false,depthTest:false,toneMapped:false}));o.scale.set(w,h,1);o.position.set(x,y,z);p.add(o);return o;}
function round(x,a,b,w,h,r){x.beginPath();x.moveTo(a+r,b);x.arcTo(a+w,b,a+w,b+h,r);x.arcTo(a+w,b+h,a,b+h,r);x.arcTo(a,b+h,a,b,r);x.arcTo(a,b,a+w,b,r);x.closePath();}
// A finite, faded, unlit floor texture, with no bright horizon.
// The alpha mask makes its edges merge into the dark background.
const floorMap=tex(1024,1024,(x,w,h)=>{
 x.clearRect(0,0,w,h);
 const fill=x.createRadialGradient(w*.5,h*.49,0,w*.5,h*.49,w*.51);
 fill.addColorStop(0,"#10262d");fill.addColorStop(.5,"#0c1d24");fill.addColorStop(1,"#08141b");
 x.fillStyle=fill;x.fillRect(0,0,w,h);
 x.strokeStyle="rgba(55,137,145,.28)";x.lineWidth=1.4;
 for(let k=0;k<=w;k+=64){x.beginPath();x.moveTo(k,0);x.lineTo(k,h);x.stroke();x.beginPath();x.moveTo(0,k);x.lineTo(w,k);x.stroke();}
 x.globalCompositeOperation="destination-in";
 const mask=x.createRadialGradient(w*.5,h*.5,w*.14,w*.5,h*.5,w*.50);mask.addColorStop(0,"#fff");mask.addColorStop(.55,"rgba(255,255,255,.86)");mask.addColorStop(1,"rgba(255,255,255,0)");
 x.fillStyle=mask;x.fillRect(0,0,w,h);x.globalCompositeOperation="source-over";
});
const floor=mesh(new T.PlaneGeometry(15,16),new T.MeshBasicMaterial({map:floorMap,transparent:true,depthWrite:false,toneMapped:false}),scene,0,-1.67,1.2);floor.rotation.x=-Math.PI/2;floor.renderOrder=-10;
// Baked metallic gradients keep the podium colors independent of exposure.
const palettes=[
 ["#142a34","#416876","#203a45","#8db8c7","#233d48"],
 ["#092b32","#176a72","#0f3c45","#4cf3e5","#153e46"],
 ["#402416","#a76331","#60371d","#ffc184","#714020"]
];
function podiumMaterial(i,cap=false){
 const p=palettes[i];
 const map=cap?tex(512,512,(x,w,h)=>{
  const g=x.createRadialGradient(w*.5,h*.5,0,w*.5,h*.5,w*.5);
  g.addColorStop(0,p[4]);g.addColorStop(.72,p[0]);g.addColorStop(.92,p[1]);g.addColorStop(1,p[3]);
  x.fillStyle=g;x.fillRect(0,0,w,h);
 }):tex(1024,256,(x,w,h)=>{
  const g=x.createLinearGradient(0,0,w,0);
  [[0,p[0]],[.055,p[1]],[.15,p[0]],[.25,p[2]],[.5,p[0]],[.75,p[2]],[.85,p[0]],[.945,p[1]],[1,p[0]]].forEach(([a,b])=>g.addColorStop(a,b));
  x.fillStyle=g;x.fillRect(0,0,w,h);
  const vertical=x.createLinearGradient(0,0,0,h);vertical.addColorStop(0,"rgba(255,255,255,.12)");vertical.addColorStop(.17,"rgba(255,255,255,0)");vertical.addColorStop(.77,"rgba(0,0,0,.05)");vertical.addColorStop(1,"rgba(0,0,0,.40)");
  x.fillStyle=vertical;x.fillRect(0,0,w,h);
 });
 return new T.MeshBasicMaterial({map,toneMapped:false});
}
const glow=tex(128,128,x=>{const g=x.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,"rgba(255,255,255,.65)");g.addColorStop(.32,"rgba(255,255,255,.3)");g.addColorStop(1,"rgba(255,255,255,0)");x.fillStyle=g;x.fillRect(0,0,128,128);});
const waves=[];for(let i=0;i<12;i++){const pts=[];for(let k=0;k<=90;k++){const xx=-6+k*.135;pts.push(new T.Vector3(xx,1.45+Math.sin(xx*1.25+i*.04)*.62+i*.055,-2.4));}const l=new T.Line(new T.BufferGeometry().setFromPoints(pts),new T.LineBasicMaterial({color:0x10a1b9,transparent:true,opacity:.09+i*.012}));scene.add(l);waves.push(l);}
function rankTex(rank,col){return tex(256,192,x=>{x.fillStyle="#f1fcff";x.shadowColor=col;x.shadowBlur=10;x.font="bold 98px Arial";x.textAlign="center";x.textBaseline="middle";x.fillText(rank+"º",128,94);x.shadowBlur=0;x.fillStyle=col;for(const s of [-1,1])for(let j=0;j<10;j++){const ang=.25+j*.115,px=128+s*(43+49*Math.sin(ang)),py=151-j*10;x.save();x.translate(px,py);x.rotate(s*(-.8+j*.13));x.beginPath();x.ellipse(0,0,4,10,0,0,Math.PI*2);x.fill();x.restore();}});}
function labelTex(lines,col){return tex(512,128,x=>{round(x,15,15,482,98,49);x.fillStyle="#041821";x.fill();x.strokeStyle=col;x.lineWidth=4;x.shadowColor=col;x.shadowBlur=15;x.stroke();x.shadowBlur=0;x.fillStyle="#f2fcff";x.font="bold "+(lines.length===2?34:39)+"px Arial";x.textAlign="center";x.textBaseline="middle";lines.forEach((l,i)=>x.fillText(l,256,lines.length===2?47+i*40:64));});}
function logoTex(i,col,brand){return tex(i===2?1536:768,i===2?768:384,(x,w,h)=>{if(brand){const scale=Math.min(w*(i===2?.98:.88)/brand.width,h*.82/brand.height),bw=brand.width*scale,bh=brand.height*scale;x.imageSmoothingQuality="high";x.drawImage(brand,(w-bw)/2,(h-bh)/2,bw,bh);}else{x.fillStyle=col;x.font="bold 72px Arial";x.textAlign="center";x.textBaseline="middle";x.fillText(["Coasul","Lar","Tradição"][i],w/2,h/2);}});}
const specs=[{x:-2.75,h:1.48,r:1.12,rank:"2",col:"#8ab9c9",body:0x20343e,y:1.40,label:["Coasul"]},{x:0,h:2.18,r:1.32,rank:"1",col:"#38dfd2",body:0x123f44,y:2.14,label:["Lar Cooperativa"]},{x:2.75,h:1.08,r:1.12,rank:"3",col:"#ffb66b",body:0x744322,y:1.52,label:["Jhonathan Ribeiro","Tradição"]}];
const podiums=[],logos=[],base=-1.62;
specs.forEach((v,i)=>{
const g=new T.Group();g.position.set(v.x,base,0);scene.add(g);
const side=podiumMaterial(i),top=podiumMaterial(i,true);mesh(new T.CylinderGeometry(v.r,v.r,v.h,96),[side,top,side],g,0,v.h/2,0);
for(const y of [.035,v.h]){const ring=mesh(new T.TorusGeometry(v.r,.024,12,96),new T.MeshBasicMaterial({color:new T.Color(v.col),toneMapped:false}),g,0,y,0);ring.rotation.x=Math.PI/2;}
const makeGlow=(p,x,y,size)=>{const o=mesh(new T.PlaneGeometry(size,size),new T.MeshBasicMaterial({map:glow,color:new T.Color(v.col),transparent:true,opacity:.22,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}),p,x,y,0);o.rotation.x=-Math.PI/2;return o;};
const topGlow=makeGlow(g,0,v.h+.009,v.r*2.15),bottomGlow=makeGlow(scene,v.x,base+.009,v.r*3);
sprite(rankTex(v.rank,v.col),v.r*1.8,v.r*1.35,g,0,v.h*.49,v.r+.04);
sprite(labelTex(v.label,v.col),i===1?2.75:2.55,.67,scene,v.x,base-.29,1.4);
const logo=sprite(logoTex(i,v.col,null),i===1?2.72:2.65,i===1?1.36:1.325,scene,v.x,v.y,.05);logos.push({o:logo,v,i});podiums.push({g,v,topGlow,bottomGlow});
});
logos.forEach(({o,v,i})=>{brandCanvas(["coasul","lar","tradicao"][i]).then(brand=>{const old=o.material.map;o.material.map=logoTex(i,v.col,brand);o.material.needsUpdate=true;old.dispose();renderer?.render(scene,camera);}).catch(()=>{});});
const trophy=new T.Group();trophy.position.set(specs[2].x,base+specs[2].h+.03,0);scene.add(trophy);
// Sculpted bronze cup: weighted pedestal, slender stem, broad lip and curved handles.
const gold=new T.MeshPhongMaterial({color:0xa96a34,emissive:0x251006,specular:0xffd29a,shininess:105}),bright=new T.MeshPhongMaterial({color:0xde9c54,specular:0xffe3b1,shininess:120,emissive:0x2a1407}),darkGold=new T.MeshPhongMaterial({color:0x51301e,specular:0xc88b52,shininess:65});
const profile=[[0,.16],[.16,.16],[.26,.20],[.24,.25],[.13,.30],[.085,.40],[.078,.53],[.12,.59],[.20,.63],[.29,.70],[.36,.82],[.41,.99],[.43,1.10],[.43,1.14],[.40,1.14],[.39,1.09],[.37,.99],[.32,.86],[.26,.75],[.19,.69],[.12,.67],[0,.67]].map(p=>new T.Vector2(...p));
mesh(new T.LatheGeometry(profile,96),gold,trophy);
mesh(new T.CylinderGeometry(.35,.40,.14,64),darkGold,trophy,0,.07,0);
mesh(new T.CylinderGeometry(.35,.35,.035,64),bright,trophy,0,.153,0);
for(const [r,y] of [[.43,1.135],[.31,.19],[.108,.55]]){const ring=mesh(new T.TorusGeometry(r,.018,12,96),bright,trophy,0,y,0);ring.rotation.x=Math.PI/2;}
for(const sign of [-1,1]){const curve=new T.CubicBezierCurve3(new T.Vector3(sign*.41,1.06,0),new T.Vector3(sign*.94,1.25,0),new T.Vector3(sign*.83,.63,0),new T.Vector3(sign*.26,.72,0));mesh(new T.TubeGeometry(curve,48,.028,12,false),bright,trophy);}
const plaque=mesh(new T.BoxGeometry(.39,.086,.018),bright,trophy,0,.072,.354);
sprite(tex(256,128,x=>{x.fillStyle="#fff0d0";x.font="bold 65px Arial";x.textAlign="center";x.textBaseline="middle";x.fillText("3º",128,64);}),.38,.19,trophy,0,.87,.41);
const beam=mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:tex(128,256,(x,w,h)=>{const g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,"rgba(255,160,60,.30)");g.addColorStop(1,"rgba(255,148,46,0)");x.fillStyle=g;x.beginPath();x.moveTo(54,0);x.lineTo(100,0);x.lineTo(126,h);x.lineTo(0,h);x.closePath();x.fill();}),transparent:true,opacity:.6,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide}),scene,3.2,1.78,-.5);beam.scale.set(2.65,5.8,1);beam.rotation.z=-.28;
const confetti=[];const cols=[0xffb651,0xffd99c,0xf29137,0xffedbb];for(let i=0;i<46;i++){const o=mesh(new T.PlaneGeometry(.05+(i%4)*.018,.09+(i%3)*.024),new T.MeshBasicMaterial({color:cols[i%4],side:T.DoubleSide,transparent:true,depthWrite:false}),scene);confetti.push({o,i});}
const state={t:0,award:.35,beam:.35,r0:.68,r1:.68,r2:.68};
const clamp=n=>Math.max(0,Math.min(1,n));
function render(){if(!renderer)return;const t=state.t;
waves.forEach((w,i)=>{w.position.y=.12*Math.sin(t*.95+i*.18);w.position.x=.19*Math.sin(t*.57+i*.04);});
logos.forEach(({o,v,i})=>{o.position.y=v.y+.035*Math.sin(t*1.4+i*.8);});
podiums.forEach(({g,topGlow,bottomGlow},i)=>{g.scale.y=Math.max(.02,state["r"+i]);const p=.24+.07*Math.sin(t*2+i);topGlow.material.opacity=p*(i===2?.8:.55);bottomGlow.material.opacity=p*.85;});
trophy.visible=state.award>.005;trophy.scale.setScalar(Math.max(.001,state.award));trophy.position.y=base+specs[2].h*state.r2+.03+(1-state.award)*.85;trophy.rotation.y=.24*Math.sin(t*1.6);goldLight.intensity=.65+state.beam*1.25;beam.material.opacity=state.beam*.36;
confetti.forEach(({o,i})=>{const p=((t*.42+i*.618033)%1+1)%1;o.visible=state.beam>.04;o.position.set(2.75+Math.sin(i*2.399)*1.46+.14*Math.sin(t+i),3.9-p*4.5,.7+Math.cos(i*1.8));o.rotation.set(t*2+i,t*1.8+i*.37,t*1.1+i);o.material.opacity=state.beam*clamp(p*9)*clamp((1-p)*8);});renderer.render(scene,camera);}
timeline=window.anime.timeline({autoplay:false,loop:true,update:render});
timeline.add({targets:state,t:[0,5.6],duration:5600,easing:"linear"},0).add({targets:state,r0:[.68,1],duration:400,easing:"easeOutCubic"},0).add({targets:state,r1:[.68,1],duration:400,easing:"easeOutCubic"},70).add({targets:state,r2:[.68,1],duration:400,easing:"easeOutCubic"},140).add({targets:state,award:[.35,1],beam:[.35,1],duration:540,easing:"easeOutCubic"},250).add({targets:state,award:.35,beam:.35,r0:.68,r1:.68,r2:.68,duration:480,easing:"easeInOutSine"},5120);
function resize(){if(!renderer||!host.clientWidth||!host.clientHeight)return;const w=host.clientWidth,h=host.clientHeight,ratio=w/h;renderer.setSize(w,h,false);const v=Math.max(2.95,4.75/ratio);camera.left=-v*ratio;camera.right=v*ratio;camera.top=v;camera.bottom=-v;camera.updateProjectionMatrix();render();}
if("ResizeObserver" in window)new ResizeObserver(resize).observe(host);else window.addEventListener("resize",resize);
resize();timeline.seek(180);host.dataset.renderer="three";
}catch(e){console.warn("Pódio 3D: alternativa visual ativa.",e);failed=true;host.dataset.renderer="fallback";try{timeline?.pause();renderer?.dispose();}catch{}renderer=null;}
}
function sync(){if(!active()){timeline?.pause();return;}init();if(timeline&&renderer)timeline.play();}
new MutationObserver(sync).observe(page,{attributes:true,attributeFilter:["class"]});
if("IntersectionObserver" in window)new IntersectionObserver(e=>{visible=e[0].isIntersecting;sync();}).observe(host);
canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();timeline?.pause();failed=true;host.dataset.renderer="fallback";renderer=null;});
document.addEventListener("visibilitychange",sync);window.addEventListener("load",sync,{once:true});sync();
})();
