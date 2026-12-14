/* Self-contained film: SVG timeline runs immediately, WebGL is an optional
   higher-detail version of the same architecture. Neither uses scroll. */
(function(){
'use strict';
const root=document.getElementById('jr-film'),home=document.getElementById('view-home'),button=document.getElementById('jr-film-pause'),canvas=document.getElementById('jr-film-canvas'),label=document.getElementById('jr-film-shot');
if(!root||!home||!button||!label)return;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let svg=root.querySelector('svg.jr-pipeline-film'),paused=reduced.matches,visible=true,clock=0,last=null,raf=0,stage=-1,render3=null;
const duration=14,steps=[[0,'01 / DADOS E REQUISITOS'],[1.6,'02 / ARQUITETURA E INTERFACE'],[3.4,'03 / BACKEND, DADOS E PRODUÇÃO'],[4.75,'04 / TRANSFORMAÇÃO'],[8.54,'05 / SISTEMA WEB EM PRODUÇÃO'],[11.62,'06 / NOVO CICLO']];
function allowed(){return !paused&&visible&&!document.hidden&&home.classList.contains('active')}
function update(t){const p=((t%duration)+duration)%duration;let n=0;for(let i=1;i<steps.length;i++)if(p>=steps[i][0])n=i;if(n!==stage){stage=n;label.textContent=steps[n][1]}root.style.setProperty('--pipeline-progress',(p/duration).toFixed(4));if(svg?.setCurrentTime){svg.setCurrentTime(p)}render3?.(p)}
function sync(){if(svg?.pauseAnimations)svg.pauseAnimations();if(allowed()&&!raf){last=null;raf=requestAnimationFrame(tick)}else if(!allowed()&&raf){cancelAnimationFrame(raf);raf=0;last=null}}
function tick(now){raf=0;if(!allowed()){last=null;return}if(last!==null)clock+=(now-last)/1000;last=now;update(clock);raf=requestAnimationFrame(tick)}
function setPaused(v){paused=v;button.textContent=v?'Animar':'Pausar';button.setAttribute('aria-label',v?'Iniciar animação':'Pausar animação');button.setAttribute('aria-pressed',String(v));sync()}
button.addEventListener('click',()=>setPaused(!paused));reduced.addEventListener?.('change',e=>setPaused(e.matches));document.addEventListener('visibilitychange',sync);new MutationObserver(sync).observe(home,{attributes:true,attributeFilter:['class']});if('IntersectionObserver'in window)new IntersectionObserver(es=>{visible=es[0].isIntersecting;sync()}).observe(root);
setPaused(paused);update(0);
})();