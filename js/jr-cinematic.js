(function(){'use strict';
const story=document.getElementById('jr-cinematic-story'), stage=story?.querySelector('.jr-cine-stage'), home=document.getElementById('view-home');
const motion=matchMedia('(prefers-reduced-motion: reduce)');
if(story&&stage&&home){
const controls=[...story.querySelectorAll('[data-cine-jump]')];
let scheduled=false,current=0,manual=false;
function show(p,phase){p=Math.max(0,Math.min(1,p));story.style.setProperty('--cine-p',p.toFixed(4));stage.dataset.phase=String(phase);current=phase;controls.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===phase)));}
function bounds(){const sticky=story.querySelector('.jr-cine-sticky'),top=parseFloat(getComputedStyle(sticky).top)||0;return {top,range:Math.max(0,story.offsetHeight-sticky.offsetHeight),rect:story.getBoundingClientRect()};}
function update(){scheduled=false;if(!home.classList.contains('active')||motion.matches)return;const {top,range,rect}=bounds();if(range<10)return;let p=Math.max(0,Math.min(1,(top-rect.top)/range));show(p,Math.min(2,Math.floor(p*3)));}
function schedule(){if(!scheduled){scheduled=true;requestAnimationFrame(update);}}
window.addEventListener('scroll',schedule,{passive:true});window.addEventListener('resize',schedule,{passive:true});
new MutationObserver(schedule).observe(home,{attributes:true,attributeFilter:['class']});
controls.forEach((b,i)=>b.addEventListener('click',()=>{const {top,range,rect}=bounds();if(motion.matches||range<10){show(i/2,i);return;}window.scrollTo({top:window.scrollY+rect.top-top+range*(i===0?.03:i===1?.5:.92),behavior:'smooth'});}));
motion.addEventListener?.('change',schedule);schedule();
}
const grid=document.getElementById('demos-grid'),filters=[...document.querySelectorAll('[data-demo-filter]')];
if(grid){filters.forEach(b=>b.addEventListener('click',()=>{const key=b.dataset.demoFilter;filters.forEach(x=>x.setAttribute('aria-pressed',String(x===b)));grid.querySelectorAll('[data-demo-category]').forEach(c=>c.hidden=key!=='all'&&c.dataset.demoCategory!==key);}));}
})();