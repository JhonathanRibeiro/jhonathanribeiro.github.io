/* J7B Software — genuine cinematic video, rendered from a local MP4. */
(function(){
'use strict';
const root=document.getElementById('jr-film'),home=document.getElementById('view-home'),host=document.getElementById('j7b-video-visual'),video=document.getElementById('j7b-hero-video');
if(!root||!home||!host||!video)return;
const reduced=matchMedia('(prefers-reduced-motion: reduce)'),duration=10;
let visible=true,raf=0;
root.dataset.renderer='video';
video.muted=true;video.defaultMuted=true;video.loop=true;video.playsInline=true;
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


function fit(){
 if(!home.classList.contains('active'))return;
 const top=root.getBoundingClientRect().top+window.scrollY,main=root.closest('.jr-main-content'),bottom=main?parseFloat(getComputedStyle(main).paddingBottom)||12:12;
 const available=Math.floor((window.visualViewport?.height||window.innerHeight)-top-bottom-1);
 if(available>220)root.style.setProperty('--pipeline-height',available+'px');
}
function tick(){
 raf=0;if(!active()||reduced.matches)return;
 const t=video.currentTime||0;
 updateKpis(t%duration);
 root.style.setProperty('--pipeline-progress',(t/(video.duration||duration)).toFixed(4));
 raf=requestAnimationFrame(tick);
}
function sync(){
 fit();
 if(reduced.matches){video.autoplay=false;video.pause();if(raf)cancelAnimationFrame(raf);raf=0;finishKpis();return;}
 if(active()){
  video.autoplay=true;
  if(video.paused)video.play().catch(()=>{});
  if(!raf)raf=requestAnimationFrame(tick);
 }else{
  video.autoplay=false;video.pause();if(raf)cancelAnimationFrame(raf);raf=0;
 }
}
document.addEventListener('visibilitychange',sync);
new MutationObserver(sync).observe(home,{attributes:true,attributeFilter:['class']});
if('IntersectionObserver'in window)new IntersectionObserver(es=>{visible=es[0].isIntersecting;sync()}).observe(host);
reduced.addEventListener?.('change',sync);
window.addEventListener('resize',fit,{passive:true});window.visualViewport?.addEventListener('resize',fit,{passive:true});
if('ResizeObserver'in window){const ro=new ResizeObserver(fit);ro.observe(host);const layout=root.closest('main');if(layout?.firstElementChild)ro.observe(layout.firstElementChild)}
sync();
})();
