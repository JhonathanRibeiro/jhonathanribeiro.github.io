/* Cinematic J7B — a procedural timeline for photorealistic image assets.
   Real separated components move through an exploded-view assembly. */
(function(){
'use strict';
const root=document.getElementById('jr-film'),home=document.getElementById('view-home'),host=document.getElementById('j7b-cinematic-visual'),label=document.getElementById('jr-film-shot');
if(!root||!home||!host)return;
const reduced=matchMedia('(prefers-reduced-motion: reduce)'),duration=21.4;
const shots=['input','overview','assembly','result'].map(name=>({name,el:host.querySelector('[data-shot="'+name+'"]')}));
const starts=[0,4.8,9.2,15.4],ends=[4.8,9.2,15.4,duration],names=['Processos','Engenharia de software','Construção da solução','Software em ação'];
const canv=host.querySelector('.j7b-film-particles'),ctx=canv?.getContext('2d');
const assembly=shots[2].el,cap=assembly.querySelector('.j7b-assembly-cap'),glass=assembly.querySelector('.j7b-assembly-glass'),base=assembly.querySelector('.j7b-assembly-base'),rig=assembly.querySelector('.j7b-assembly-camera'),shadow=assembly.querySelector('.j7b-assembly-shadow'),halo=assembly.querySelector('.j7b-assembly-halo');
let visible=true,raf=0,last=0,elapsed=0,stage=-1,cw=0,ch=0,frameH=0,wasReduced=false;
root.dataset.renderer='cinematic';
const clamp=v=>Math.max(0,Math.min(1,v)),smooth=v=>{v=clamp(v);return v*v*(3-2*v)};
function active(){return visible&&!document.hidden&&home.classList.contains('active')}
const kpiRoot=document.getElementById('jr-home-kpis');
const kpiIcons=['M7 3v4 M17 3v4 M4 10h16 M6 5h12a2 2 0 0 1 2 2v13a2 2 0 0 1 -2 2H6a2 2 0 0 1 -2 -2V7a2 2 0 0 1 2 -2','M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2 M10 3a4 4 0 1 0 0 8a4 4 0 0 0 0-8 M18 8a3 3 0 0 1 0 6 M20 21v-2a4 4 0 0 0-2-3','M3 7l9-4 9 4-9 4-9-4 M3 12l9 4 9-4 M3 17l9 4 9-4','M5 12l4 4L19 6 M21 12a9 9 0 1 1-9-9','M4 6a8 3 0 1 0 16 0a8 3 0 1 0 -16 0 M4 6v12a8 3 0 0 0 16 0V6 M4 12a8 3 0 0 0 16 0'];
const kpis=[...(kpiRoot?.querySelectorAll('.jr-home-kpi')||[])].map((card,i)=>{
 const value=card.querySelector('strong');if(!value)return null;
 const counter=document.createElement('span');counter.className='jr-kpi-counter';counter.setAttribute('aria-hidden','true');card.insertBefore(counter,value.nextSibling);
 const ns='http://www.w3.org/2000/svg',icon=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path');icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('aria-hidden','true');icon.classList.add('jr-kpi-symbol');path.setAttribute('d',kpiIcons[i]||kpiIcons[2]);path.setAttribute('fill','none');path.setAttribute('stroke','currentColor');path.setAttribute('stroke-width','1.25');path.setAttribute('stroke-linecap','round');path.setAttribute('stroke-linejoin','round');icon.append(path);card.append(icon);
 card.classList.add('jr-kpi-ready');return {card,value,counter,i};
}).filter(Boolean);
let kpiStart=null,kpiDone=false,kpiLast=-1;
function countValue(raw,f){
 const m=raw.match(/^(R\$\s*)(\d+(?:[.,]\d+)?)(\s*(?:mi|mil|bi)\+?)$/i);if(m){const n=Number(m[2].replace(',','.'));if(Number.isFinite(n))return m[1]+(n*f).toLocaleString('pt-BR',{maximumFractionDigits:1})+m[3];}
 const a=raw.match(/^(\d+)(\+?)$/);return a?Math.round(Number(a[1])*f).toLocaleString('pt-BR')+a[2]:raw;
}
function finishKpis(){for(const k of kpis){k.card.classList.remove('jr-kpi-counting');k.counter.textContent='';k.card.style.setProperty('--jr-kpi-energy','0');}kpiDone=true;}
function updateKpis(p){
 if(!kpis.length)return;
 if(reduced.matches){finishKpis();return;}
 const now=performance.now();if(kpiStart===null)kpiStart=now;
 if(!kpiDone&&now-kpiStart>2400){finishKpis();}
 const frame=Math.floor(now/32);if(frame===kpiLast)return;kpiLast=frame;
 for(const k of kpis){
  if(!kpiDone){const t=Math.max(0,Math.min(1,(now-kpiStart-k.i*145)/1550));const f=1-Math.pow(1-t,3);if(t<1){k.card.classList.add('jr-kpi-counting');k.counter.textContent=countValue(k.value.textContent.trim(),f);}else{k.card.classList.remove('jr-kpi-counting');k.counter.textContent='';}}
  // A traveling light sweeps through the cards as the architecture becomes a dashboard.
  const phase=((p-0.68*k.i+duration)%duration);const wave=Math.max(0,1-Math.abs(phase-6.2)/1.65);const idle=.16+.12*Math.sin(p*Math.PI*2/duration+k.i*.8);
  k.card.style.setProperty('--jr-kpi-energy',Math.max(idle,wave).toFixed(3));
  k.card.style.setProperty('--jr-kpi-scan',((phase/8%1)*100).toFixed(1)+'%');
 }
}

function show(index,opacity,z,progress){
 const shot=shots[index];if(!shot?.el)return;
 shot.el.style.visibility='visible';shot.el.style.opacity=opacity.toFixed(4);shot.el.style.zIndex=z;
 const p=clamp(progress);
 if(shot.name==='assembly'){
  // The three alpha-matted titanium parts physically move independently.
  const opened=1-smooth((p-.23)/.60),float=Math.sin(p*Math.PI*2)*opened*.65;
  const h=frameH||host.clientHeight;
  for(const [part,y] of [[base,48+6*opened],[glass,43-15*opened-float*.45],[cap,36-34*opened-float]]){
    if(part.style.top!=='0px')part.style.top='0px';
    part.style.transform='translate3d(0,'+(h*y/100).toFixed(2)+'px,0)';
  }
  rig.style.transform='translateX(-50%) scale('+(1.01+.045*p).toFixed(4)+')';
  shadow.style.transform='scaleX('+(1.05+.13*(1-opened)).toFixed(3)+')';
  shadow.style.opacity=(.6+.28*(1-opened)).toFixed(3);
  halo.style.opacity=(.18+.4*opened).toFixed(3);
 }else{
  const cam=shot.el.querySelector('.j7b-film-camera');const d=shot.name==='input'?1:shot.name==='result'?-1:.55;
  const scale=1.025+.075*p,dx=d*(1.5-2.8*p),dy=.4-.8*p;
  if(cam)cam.style.transform='scale('+scale.toFixed(4)+') translate3d('+dx.toFixed(3)+'%,'+dy.toFixed(3)+'%,0)';
 }
}
function hide(index){const el=shots[index].el;el.style.visibility='hidden';el.style.opacity='0';el.style.zIndex='0'}
function size(){
 const w=host.clientWidth,h=host.clientHeight,dpr=Math.min(window.devicePixelRatio||1,1.5);frameH=h;
 if(!ctx||!canv)return;
 if(!w||!h)return;
 let W=Math.round(w*dpr),H=Math.round(h*dpr);
 if(W!==cw||H!==ch){cw=W;ch=H;canv.width=W;canv.height=H;}
}
const routes=[
 [[.05,.55,.18,.48,.32,.68,.47,.50],[.12,.67,.25,.79,.39,.56,.61,.56]],
 [[.06,.55,.19,.58,.28,.45,.43,.55],[.56,.49,.67,.67,.74,.43,.87,.56]],
 [[.27,.56,.29,.43,.32,.20,.40,.32],[.73,.58,.74,.47,.70,.34,.62,.34]],
 [[.20,.55,.33,.48,.43,.63,.67,.47],[.29,.66,.42,.63,.54,.71,.78,.56]]
];
function point(path,u){const t=1-u,tt=t*t,uu=u*u;return [(tt*t*path[0]+3*tt*u*path[2]+3*t*uu*path[4]+uu*u*path[6])*cw,(tt*t*path[1]+3*tt*u*path[3]+3*t*uu*path[5]+uu*u*path[7])*ch]}
function particles(index,t,fade){
 if(!ctx)return;if(!cw||!ch)size();if(!cw||!ch)return;
 ctx.clearRect(0,0,cw,ch);if(reduced.matches)return;
 const dark=document.documentElement.classList.contains('dark'),strength=(dark?.62:.28)*(1-.42*fade); 
 const rr=Math.max(.68,cw/950),paths=routes[index];
 for(let j=0;j<paths.length;j++){
  for(let i=0;i<13;i++){
   const u=((t*.15+i/13+j*.21)%1+1)%1,q=point(paths[j],u),p=point(paths[j],Math.max(0,u-.018)),a=Math.sin(u*Math.PI)*strength*(.32+.55*((i*7)%13)/13);
   ctx.beginPath();ctx.strokeStyle='rgba(255,255,255,'+(a*.55).toFixed(3)+')';ctx.lineWidth=.6*rr;ctx.moveTo(p[0],p[1]);ctx.lineTo(q[0],q[1]);ctx.stroke();
   ctx.beginPath();ctx.fillStyle='rgba(255,255,255,'+a.toFixed(3)+')';ctx.shadowBlur=3.5*rr;ctx.shadowColor='#fff';ctx.arc(q[0],q[1],(.6+(i%4)*.23)*rr,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;
  }
 }
}
function staticFrame(){
 shots.forEach((_,i)=>hide(i));show(1,1,1,.12);
 if(label)label.textContent='Engenharia de software';if(ctx)ctx.clearRect(0,0,cw,ch);finishKpis();
}
function render(){
 let t=elapsed%duration,index=0;
 for(let i=1;i<starts.length;i++)if(t>=starts[i])index=i;
 const local=t-starts[index],len=ends[index]-starts[index],p=local/len;
 const transition=.98,fade=smooth((local-(len-transition))/transition);
 const next=(index+1)%shots.length;
 shots.forEach((_,i)=>{if(i!==index&&i!==next)hide(i)});
 show(index,1,1,p);
 if(fade>.001)show(next,fade,2,0);else hide(next);
 if(stage!==index){stage=index;if(label)label.textContent=names[index]}
 particles(index,t,fade);updateKpis(t);
 root.style.setProperty('--pipeline-progress',(t/duration).toFixed(4));
}
function fit(){if(!home.classList.contains('active'))return;const top=root.getBoundingClientRect().top+window.scrollY,main=root.closest('.jr-main-content'),bottom=main?parseFloat(getComputedStyle(main).paddingBottom)||12:12;const available=Math.floor((window.visualViewport?.height||window.innerHeight)-top-bottom-1);if(available>220)root.style.setProperty('--pipeline-height',available+'px');size()}
function tick(now){raf=0;if(!active()||reduced.matches){last=0;return;}if(last)elapsed+=Math.max(0,(now-last)/1000);last=now;render();raf=requestAnimationFrame(tick)}
function sync(){
 fit();
 if(reduced.matches){if(raf)cancelAnimationFrame(raf);raf=0;last=0;staticFrame();wasReduced=true;return}
 if(wasReduced){stage=-1;wasReduced=false;}
 if(active()&&!raf){last=0;render();raf=requestAnimationFrame(tick)}else if(!active()&&raf){cancelAnimationFrame(raf);raf=0;last=0}
}
document.addEventListener('visibilitychange',sync);new MutationObserver(sync).observe(home,{attributes:true,attributeFilter:['class']});
if('IntersectionObserver'in window)new IntersectionObserver(es=>{visible=es[0].isIntersecting;sync()}).observe(root);
reduced.addEventListener?.('change',sync);window.addEventListener('resize',sync,{passive:true});window.visualViewport?.addEventListener('resize',sync,{passive:true});
if('ResizeObserver'in window){const ro=new ResizeObserver(fit);ro.observe(host);const layout=root.closest('main');if(layout?.firstElementChild)ro.observe(layout.firstElementChild)}
sync();
})();
