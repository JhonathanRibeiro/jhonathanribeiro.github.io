/* JR Motion Study 001 — deterministic, self-contained kinetic sculpture.
   Canvas 2D perspective projection, no CDN, no scroll listener. */
(function(){
'use strict';
const root=document.getElementById('jr-film'),canvas=document.getElementById('jr-film-canvas'),home=document.getElementById('view-home'),button=document.getElementById('jr-film-pause');
if(!root||!canvas||!home||!button)return;
const ctx=canvas.getContext('2d',{alpha:false});if(!ctx){canvas.hidden=true;button.hidden=true;return}
const reduced=matchMedia('(prefers-reduced-motion: reduce)'),label=document.getElementById('jr-film-shot'),number=root.querySelector('.jr-film-shot-number');
const N=288,TAU=Math.PI*2,period=5.2,hold=.46,transition=2.8,labels=['ARQUITETURA','DESENVOLVIMENTO','INTEGRAÇÃO','ENGENHARIA DE SOFTWARE'];
const C=[[91,159,209],[45,199,171],[191,214,232],[45,88,125]];
let W=1,H=1,dpr=1,clock=0,last=0,paused=reduced.matches,visible=true,frame=0,dirty=true,previousPhase=-1,px=0,py=0,tx=0,ty=0;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t,ease=t=>t*t*t*(t*(t*6-15)+10),rand=i=>{let v=Math.sin(i*127.1+311.7)*43758.5453123;return v-Math.floor(v)};
const sphere=[],torus=[],wave=[],logo=[];
for(let i=0;i<N;i++){
  const y=1-2*(i+.5)/N,a=i*Math.PI*(3-Math.sqrt(5)),r=Math.sqrt(1-y*y);
  sphere.push([2.52*r*Math.cos(a),2.52*y,2.52*r*Math.sin(a)]);
  const row=Math.floor(i/24),col=i%24,u=col/24*TAU,v=row/12*TAU;
  torus.push([(1.93+.83*Math.cos(v))*Math.cos(u),.83*Math.sin(v),(1.93+.83*Math.cos(v))*Math.sin(u)]);
  const x=(col-11.5)*.235,z=(row-5.5)*.45;
  wave.push([x,.76*Math.sin(x*1.45)+.37*Math.cos(z*1.7),z]);
}
// Original JR mark, drawn into a small mask and sampled into a 3D relief.
const mask=document.createElement('canvas');mask.width=90;mask.height=52;const m=mask.getContext('2d');
m.fillStyle='#fff';m.font='900 45px Arial,sans-serif';m.textAlign='center';m.textBaseline='middle';m.fillText('JR',45,27);
const pixels=m.getImageData(0,0,90,52).data,pts=[];
for(let y=0;y<52;y+=2)for(let x=0;x<90;x+=2)if(pixels[(y*90+x)*4+3]>140)pts.push([(x-45)*.097,(26-y)*.097,0]);
if(!pts.length)pts.push([0,0,0]);
for(let i=0;i<N;i++){const p=pts[Math.floor(i*pts.length/N)],layer=Math.floor(i/Math.max(1,pts.length));logo.push([p[0],p[1],(layer%3-1)*.19])}
const forms=[sphere,torus,wave,logo];
const V=[[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]];
const faces=[{v:[4,5,6,7],n:[0,0,1]},{v:[1,0,3,2],n:[0,0,-1]},{v:[5,1,2,6],n:[1,0,0]},{v:[0,4,7,3],n:[-1,0,0]},{v:[7,6,2,3],n:[0,1,0]},{v:[0,1,5,4],n:[0,-1,0]}];
function rot(x,y,z,ay,ax,az=0){let c=Math.cos(ay),s=Math.sin(ay),X=x*c+z*s,Z=z*c-x*s;c=Math.cos(ax);s=Math.sin(ax);let Y=y*c-Z*s;Z=y*s+Z*c;if(az){c=Math.cos(az);s=Math.sin(az);let q=X*c-Y*s;Y=X*s+Y*c;X=q}return [X,Y,Z]}
function size(){const r=canvas.getBoundingClientRect();if(!r.width||!r.height)return;W=r.width;H=r.height;dpr=Math.min(devicePixelRatio||1,1.6);canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);dirty=true}
function setPaused(v){paused=v;button.textContent=v?'Continuar':'Pausar';button.setAttribute('aria-label',v?'Continuar animação':'Pausar animação');button.setAttribute('aria-pressed',String(v));dirty=true}
button.addEventListener('click',()=>setPaused(!paused));setPaused(paused);
reduced.addEventListener?.('change',e=>setPaused(e.matches));
if('ResizeObserver'in window)new ResizeObserver(size).observe(canvas);else addEventListener('resize',size,{passive:true});
if('IntersectionObserver'in window)new IntersectionObserver(e=>{visible=e[0].isIntersecting;last=0;dirty=true},{rootMargin:'40px'}).observe(root);
new MutationObserver(()=>{last=0;dirty=true;size()}).observe(home,{attributes:true,attributeFilter:['class']});
root.addEventListener('pointermove',e=>{if(e.pointerType==='touch'||reduced.matches)return;const r=root.getBoundingClientRect();tx=clamp((e.clientX-r.left)/r.width-.5,-.5,.5);ty=clamp((e.clientY-r.top)/r.height-.5,-.5,.5)});
root.addEventListener('pointerleave',()=>{tx=ty=0});
function color(base,k,add=0){return 'rgb('+base.map(v=>Math.round(clamp(v*k+add,0,255))).join(',')+')'}
function render(){
const mobile=matchMedia('(max-width: 767px)').matches||W<640, cx=mobile?W*.50:W*.755,cy=mobile?Math.min(W*.38,200):H*.50,scale=mobile?Math.min(W*.143,H*.079):Math.min(W*.108,H*.142);
const cycle=clock%(period*4),phase=Math.floor(cycle/period),local=cycle-phase*period,next=(phase+1)%4;
const raw=clamp((local-hold)/transition,0,1),p=ease(raw);
if(phase!==previousPhase){previousPhase=phase;label.textContent=labels[phase];number.textContent='0'+(phase+1)+' / 04'}
root.style.setProperty('--film-progress',(local/period).toFixed(3));
const tiltX=mix([.18,.62,.56,0][phase],[.18,.62,.56,0][next],p)+py*.16;
const tiltY=mix([-.36,.3,-.52,0][phase],[-.36,.3,-.52,0][next],p)+Math.sin(clock*.55)*.14+px*.23;
const tiltZ=mix([-.15,.28,-.15,0][phase],[-.15,.28,-.15,0][next],p)+Math.sin(clock*.35)*.07;
ctx.fillStyle='#0b1017';ctx.fillRect(0,0,W,H);
let bg=ctx.createRadialGradient(cx,cy,0,cx,cy,scale*4.2);bg.addColorStop(0,'#193847');bg.addColorStop(.42,'#122532');bg.addColorStop(1,'#0b1017');ctx.fillStyle=bg;ctx.fillRect(0,0,W,H);
ctx.save();ctx.strokeStyle='rgba(139,189,224,.085)';ctx.lineWidth=.7;for(let rr=1.5;rr<=3.5;rr+=.65){ctx.beginPath();ctx.ellipse(cx,cy,scale*rr,scale*rr*.69,-.38,0,TAU);ctx.stroke()}
ctx.setLineDash([2,8]);ctx.strokeStyle='rgba(139,189,224,.14)';ctx.beginPath();ctx.arc(cx,cy,scale*3.25,0,TAU);ctx.stroke();ctx.restore();
const pieces=[];
for(let i=0;i<N;i++){
 const a=forms[phase][i],b=forms[next][i],lag=.12*rand(i+2),q=ease(clamp((raw-lag)/(1-lag),0,1)),breathe=1+.017*Math.sin(clock*1.8+i*.13);
 let x=mix(a[0],b[0],q),y=mix(a[1],b[1],q),z=mix(a[2],b[2],q),burst=Math.sin(q*Math.PI)*.24;
 x*=breathe+burst;y*=breathe+burst;z*=breathe+burst;
 const center=rot(x,y,z,tiltY,tiltX,tiltZ);
 const size0=mix([.155,.162,.152,.125][phase],[.155,.162,.152,.125][next],q),sz=size0*(.86+.24*rand(i+19));
 pieces.push({i,center,sz,q});
}
pieces.sort((a,b)=>a.center[2]-b.center[2]);
function project(v){const d=9.5/(9.5-v[2]);return [cx+v[0]*scale*d,cy-v[1]*scale*d]}
for(const it of pieces){
 const {i,center,sz,q}=it,ax=(rand(i+4)-.5)*.45,ay=(rand(i+7)-.5)*.45;
 const localRot=(v)=>{const l=rot(v[0],v[1],v[2],ay,ax);return rot(l[0],l[1],l[2],tiltY,tiltX,tiltZ)};
 const vertices=V.map(v=>{let u=localRot(v);return project([center[0]+u[0]*sz,center[1]+u[1]*sz,center[2]+u[2]*sz])});
 const base=C[i%13===0?2:i%5===0?1:i%7===0?3:0],depth=clamp(.8+center[2]*.085,.55,1.16),flash=(Math.sin(clock*2.0-i*.094)+1)*.5;
 const ff=faces.map(f=>({f,n:localRot(f.n)})).filter(o=>o.n[2]>.015).sort((a,b)=>a.n[2]-b.n[2]);
 for(const {f,n} of ff){
  const light=.55+.64*Math.max(0,n[0]*-.35+n[1]*.74+n[2]*.56),k=light*depth,add=i%11===0?flash*22:0;
  ctx.beginPath();f.v.forEach((j,k)=>k?ctx.lineTo(...vertices[j]):ctx.moveTo(...vertices[j]));ctx.closePath();ctx.fillStyle=color(base,k,add);ctx.fill();
  ctx.strokeStyle=color(base,k*1.12,10);ctx.lineWidth=.45;ctx.stroke();
 }
}
ctx.fillStyle='rgba(176,221,246,.55)';for(let i=0;i<36;i++){const a=i*2.399+clock*.035,r=scale*(3.1+rand(i+200)*.7);ctx.beginPath();ctx.arc(cx+Math.cos(a)*r,cy+Math.sin(a)*r*.76, i%6===0?1.25:.55,0,TAU);ctx.fill()}
}
function loop(now){frame=requestAnimationFrame(loop);if(document.hidden||!visible||!home.classList.contains('active')){last=0;return}const dt=last?Math.min(.05,(now-last)/1000):0;last=now;if(!paused){clock+=dt;px+=(tx-px)*.07;py+=(ty-py)*.07;dirty=true}if(dirty){render();dirty=false}}
size();frame=requestAnimationFrame(loop);
})();