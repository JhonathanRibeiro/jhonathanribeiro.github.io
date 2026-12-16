/* Native SVG clock begins at parse time and loops autonomously.
   No click, no pause state, no scroll dependency. WebGL follows the same clock. */
(function(){
'use strict';
const root=document.getElementById('jr-film'),home=document.getElementById('view-home'),canvas=document.getElementById('jr-film-canvas'),label=document.getElementById('jr-film-shot');
if(!root||!home)return;
const svg=root.querySelector('svg.jr-pipeline-film'),mobile=matchMedia('(max-width: 1023px)'),reduced=matchMedia('(prefers-reduced-motion: reduce)');
const duration=16.8,steps=[[0,'01 / NECESSIDADES DA EMPRESA'],[1.92,'02 / ORGANIZAÇÃO E SISTEMAS'],[4.08,'03 / AUTOMAÇÕES, DADOS E IA'],[5.7,'04 / TRANSFORMAÇÃO'],[10.248,'05 / IMPACTO NO NEGÓCIO'],[13.944,'06 / NOVO CICLO']];
let visible=true,raf=0,stage=-1,render3=null,loading3=false,attempted3=false,startTime=performance.now();
root.dataset.renderer='svg';
function active(){return visible&&!document.hidden&&home.classList.contains('active')}
function time(){const t=svg?.getCurrentTime?.();return Number.isFinite(t)?t:(performance.now()-startTime)/1000}
/* The KPIs share the maquette clock; the source numbers remain unchanged for CMS and accessibility. */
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
function update(){const p=((time()%duration)+duration)%duration;updateKpis(p);let n=0;for(let i=1;i<steps.length;i++)if(p>=steps[i][0])n=i;if(n!==stage){stage=n;if(label)label.textContent=steps[n][1]}root.style.setProperty('--pipeline-progress',(p/duration).toFixed(4));const use3=!!render3&&!mobile.matches&&!reduced.matches&&root.dataset.renderer==='webgl';if(use3){try{render3(p*14/duration)}catch(e){root.dataset.renderer='svg';if(canvas)canvas.hidden=true;render3=null}}}
function fit(){if(!home.classList.contains('active'))return;const top=root.getBoundingClientRect().top+window.scrollY,main=root.closest('.jr-main-content'),bottom=main?parseFloat(getComputedStyle(main).paddingBottom)||12:12;const available=Math.floor((window.visualViewport?.height||window.innerHeight)-top-bottom-1);if(available>220)root.style.setProperty('--pipeline-height',available+'px')}
function start3(){if(loading3||attempted3||render3||!active()||!window.JRPipeline3D||!canvas||!canvas.parentElement.clientWidth||mobile.matches||reduced.matches)return;loading3=true;attempted3=true;Promise.resolve(window.JRPipeline3D(root,svg,canvas)).then(fn=>{render3=fn;if(fn){fn.refresh?.();if(mobile.matches||reduced.matches){root.dataset.renderer='svg';canvas.hidden=true;}update()}}).catch(()=>{root.dataset.renderer='svg';canvas.hidden=true}).finally(()=>{loading3=false})}
function tick(){raf=0;if(!active())return;update();raf=requestAnimationFrame(tick)}
function sync(){if(reduced.matches)finishKpis();fit();if(svg?.unpauseAnimations)svg.unpauseAnimations();if(root.dataset.renderer==='failed'){render3=null;attempted3=true;root.dataset.renderer='svg';if(canvas)canvas.hidden=true}if(render3&&canvas){const show=!mobile.matches&&!reduced.matches&&root.dataset.renderer!=='failed';root.dataset.renderer=show?'webgl':'svg';canvas.hidden=!show}start3();if(active()&&!raf){update();raf=requestAnimationFrame(tick)}else if(!active()&&raf){cancelAnimationFrame(raf);raf=0}}
const impact=document.getElementById('jr-home-kpis')||document.getElementById('home-impact');
if(impact&&svg){const syncMetrics=()=>{const source=[...impact.querySelectorAll('strong')];let changed=false;svg.querySelectorAll('[data-impact-value]').forEach(e=>{const i=Number(e.getAttribute('data-impact-value')),v=source[i]?.textContent.trim();if(v&&e.textContent!==v){e.textContent=v;changed=true}});if(changed)render3?.refresh?.()};syncMetrics();const metricObserver=new MutationObserver(syncMetrics);for(const value of impact.querySelectorAll('strong'))metricObserver.observe(value,{subtree:true,childList:true,characterData:true})}
document.addEventListener('visibilitychange',sync);new MutationObserver(sync).observe(home,{attributes:true,attributeFilter:['class']});if('IntersectionObserver'in window)new IntersectionObserver(es=>{visible=es[0].isIntersecting;sync()}).observe(root);
mobile.addEventListener?.('change',sync);reduced.addEventListener?.('change',sync);window.addEventListener('resize',sync,{passive:true});window.visualViewport?.addEventListener('resize',sync,{passive:true});
if('ResizeObserver'in window){const layout=root.closest('main');if(layout){const ro=new ResizeObserver(fit);if(layout.firstElementChild)ro.observe(layout.firstElementChild);const top=document.querySelector('body > header');if(top)ro.observe(top)}}
sync();
})();
