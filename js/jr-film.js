/* Native SVG clock begins at parse time and loops autonomously.
   No click, no pause state, no scroll dependency. WebGL follows the same clock. */
(function(){
'use strict';
const root=document.getElementById('jr-film'),home=document.getElementById('view-home'),canvas=document.getElementById('jr-film-canvas'),label=document.getElementById('jr-film-shot');
if(!root||!home)return;
const svg=root.querySelector('svg.jr-pipeline-film'),mobile=matchMedia('(max-width: 1023px)'),reduced=matchMedia('(prefers-reduced-motion: reduce)');
const duration=16.8,steps=[[0,'01 / DADOS E REQUISITOS'],[1.92,'02 / ARQUITETURA E INTERFACE'],[4.08,'03 / BACKEND, DADOS E PRODUÇÃO'],[5.7,'04 / TRANSFORMAÇÃO'],[10.248,'05 / RESULTADOS EM PRODUÇÃO'],[13.944,'06 / NOVO CICLO']];
let visible=true,raf=0,stage=-1,render3=null,loading3=false,attempted3=false,startTime=performance.now();
root.dataset.renderer='svg';
function active(){return visible&&!document.hidden&&home.classList.contains('active')}
function time(){const t=svg?.getCurrentTime?.();return Number.isFinite(t)?t:(performance.now()-startTime)/1000}
function update(){const p=((time()%duration)+duration)%duration;let n=0;for(let i=1;i<steps.length;i++)if(p>=steps[i][0])n=i;if(n!==stage){stage=n;if(label)label.textContent=steps[n][1]}root.style.setProperty('--pipeline-progress',(p/duration).toFixed(4));const use3=!!render3&&!mobile.matches&&!reduced.matches&&root.dataset.renderer==='webgl';if(use3){try{render3(p*14/duration)}catch(e){root.dataset.renderer='svg';if(canvas)canvas.hidden=true;render3=null}}}
function fit(){if(!home.classList.contains('active'))return;const top=root.getBoundingClientRect().top+window.scrollY,main=root.closest('.jr-main-content'),bottom=main?parseFloat(getComputedStyle(main).paddingBottom)||12:12;const available=Math.floor((window.visualViewport?.height||window.innerHeight)-top-bottom-1);if(available>220)root.style.setProperty('--pipeline-height',available+'px')}
function start3(){if(!label||loading3||attempted3||render3||!active()||!window.JRPipeline3D||!canvas||!canvas.parentElement.clientWidth||mobile.matches||reduced.matches)return;loading3=true;attempted3=true;Promise.resolve(window.JRPipeline3D(root,svg,canvas)).then(fn=>{render3=fn;if(fn){fn.refresh?.();if(mobile.matches||reduced.matches){root.dataset.renderer='svg';canvas.hidden=true;}update()}}).catch(()=>{root.dataset.renderer='svg';canvas.hidden=true}).finally(()=>{loading3=false})}
function tick(){raf=0;if(!active())return;update();raf=requestAnimationFrame(tick)}
function sync(){fit();if(svg?.unpauseAnimations)svg.unpauseAnimations();if(root.dataset.renderer==='failed'){render3=null;attempted3=true;root.dataset.renderer='svg';if(canvas)canvas.hidden=true}if(render3&&canvas){const show=!mobile.matches&&!reduced.matches&&root.dataset.renderer!=='failed';root.dataset.renderer=show?'webgl':'svg';canvas.hidden=!show}start3();if(active()&&!raf){update();raf=requestAnimationFrame(tick)}else if(!active()&&raf){cancelAnimationFrame(raf);raf=0}}
const impact=document.getElementById('jr-home-kpis')||document.getElementById('home-impact');
if(impact&&svg){const syncMetrics=()=>{const source=[...impact.querySelectorAll('strong')];let changed=false;svg.querySelectorAll('[data-impact-value]').forEach(e=>{const i=Number(e.getAttribute('data-impact-value')),v=source[i]?.textContent.trim();if(v&&e.textContent!==v){e.textContent=v;changed=true}});if(changed)render3?.refresh?.()};syncMetrics();new MutationObserver(syncMetrics).observe(impact,{subtree:true,childList:true,characterData:true})}
document.addEventListener('visibilitychange',sync);new MutationObserver(sync).observe(home,{attributes:true,attributeFilter:['class']});if('IntersectionObserver'in window)new IntersectionObserver(es=>{visible=es[0].isIntersecting;sync()}).observe(root);
mobile.addEventListener?.('change',sync);reduced.addEventListener?.('change',sync);window.addEventListener('resize',sync,{passive:true});window.visualViewport?.addEventListener('resize',sync,{passive:true});
if('ResizeObserver'in window){const layout=root.closest('main');if(layout){const ro=new ResizeObserver(fit);if(layout.firstElementChild)ro.observe(layout.firstElementChild);const top=document.querySelector('body > header');if(top)ro.observe(top)}}
sync();
})();
