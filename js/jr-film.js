/* Self-contained film: SVG timeline runs immediately, WebGL is an optional
   higher-detail version of the same architecture. Neither uses scroll. */
(function(){
'use strict';
const root=document.getElementById('jr-film'),home=document.getElementById('view-home'),button=document.getElementById('jr-film-pause'),canvas=document.getElementById('jr-film-canvas'),label=document.getElementById('jr-film-shot');
if(!root||!home||!button||!label)return;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let svg=root.querySelector('svg.jr-pipeline-film'),paused=reduced.matches,visible=true,clock=0,last=null,raf=0,stage=-1,render3=null,loading3=false,attempted3=false;
const mobile=matchMedia('(max-width: 767px)');
const duration=14,steps=[[0,'01 / DADOS E REQUISITOS'],[1.6,'02 / ARQUITETURA E INTERFACE'],[3.4,'03 / BACKEND, DADOS E PRODUÇÃO'],[4.75,'04 / TRANSFORMAÇÃO'],[8.54,'05 / SISTEMA WEB EM PRODUÇÃO'],[11.62,'06 / NOVO CICLO']];
function allowed(){return !paused&&visible&&!document.hidden&&home.classList.contains('active')}
function update(t){const p=((t%duration)+duration)%duration;let n=0;for(let i=1;i<steps.length;i++)if(p>=steps[i][0])n=i;if(n!==stage){stage=n;label.textContent=steps[n][1]}root.style.setProperty('--pipeline-progress',(p/duration).toFixed(4));const use3=!!render3&&!mobile.matches&&root.dataset.renderer==='webgl';if(!use3&&svg?.setCurrentTime)svg.setCurrentTime(p);if(use3){try{render3(p)}catch(e){root.dataset.renderer='svg';canvas.hidden=true;render3=null;svg?.setCurrentTime?.(p)}}}
function sync(){fit();start3();if(svg?.pauseAnimations)svg.pauseAnimations();if(allowed()&&!raf){last=null;raf=requestAnimationFrame(tick)}else if(!allowed()&&raf){cancelAnimationFrame(raf);raf=0;last=null}}
function fit(){if(!home.classList.contains('active'))return;const top=root.getBoundingClientRect().top+window.scrollY;const main=root.closest('.jr-main-content');const bottom=Math.max(12,main?parseFloat(getComputedStyle(main).paddingBottom)||0:12);const available=Math.floor((window.visualViewport?.height||window.innerHeight)-top-bottom-1);if(available>300)root.style.setProperty('--pipeline-height',available+'px');}
function start3(){if(loading3||attempted3||render3||!home.classList.contains('active')||!window.JRPipeline3D||!canvas||!canvas.parentElement.clientWidth||matchMedia('(max-width: 767px)').matches||reduced.matches)return;loading3=true;attempted3=true;Promise.resolve(window.JRPipeline3D(root,svg,canvas)).then(fn=>{render3=fn;if(fn)update(clock)}).catch(()=>{root.dataset.renderer='svg';canvas.hidden=true;}).finally(()=>{loading3=false});}
function tick(now){raf=0;if(!allowed()){last=null;return}if(last!==null)clock+=(now-last)/1000;last=now;update(clock);raf=requestAnimationFrame(tick)}
function setPaused(v){paused=v;button.textContent=v?'Animar':'Pausar';button.setAttribute('aria-label',v?'Iniciar animação':'Pausar animação');button.setAttribute('aria-pressed',String(v));sync()}
button.addEventListener('click',()=>setPaused(!paused));reduced.addEventListener?.('change',e=>setPaused(e.matches));document.addEventListener('visibilitychange',sync);new MutationObserver(sync).observe(home,{attributes:true,attributeFilter:['class']});if('IntersectionObserver'in window)new IntersectionObserver(es=>{visible=es[0].isIntersecting;sync()}).observe(root);
mobile.addEventListener?.('change',()=>{sync();update(clock)});window.addEventListener('resize',()=>{sync();update(clock)},{passive:true});window.visualViewport?.addEventListener('resize',sync,{passive:true});setPaused(paused);update(0);
// Reuse the editable impact source, so updates in the CMS reach the compact indicators.
const impact=document.getElementById('home-impact');if(impact){const syncMetrics=()=>{const from=[...impact.querySelectorAll('strong')],to=[...root.querySelectorAll('.jr-pipeline-metrics strong')];to.forEach((e,i)=>{if(from[i]?.textContent.trim()&&e.textContent!==from[i].textContent)e.textContent=from[i].textContent;});};syncMetrics();new MutationObserver(syncMetrics).observe(impact,{subtree:true,childList:true,characterData:true});}
if('ResizeObserver' in window){const layout=root.closest('main');if(layout){const ro=new ResizeObserver(fit);const topbar=layout.firstElementChild;if(topbar)ro.observe(topbar);const mobilebar=document.querySelector('body > header');if(mobilebar)ro.observe(mobilebar);}}
})();