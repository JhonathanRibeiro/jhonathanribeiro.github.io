/* Public About page animation controller. The SVG motion runs in CSS. */
(function(){
"use strict";
const page=document.getElementById("view-about");
if(!page)return;
const button=page.querySelector("#ab-motion-toggle"),targets=[...page.querySelectorAll("[data-ab-count]")];
let frame=0,start=0,played=false,paused=false;
const podium=page.querySelector("#ab-podium-gif"),still=page.querySelector("#ab-podium-still");
function pausePodium(value){
 if(!podium||!still)return;
 if(value&&podium.complete&&podium.naturalWidth){try{still.getContext("2d").drawImage(podium,0,0,still.width,still.height);podium.hidden=true;podium.style.display="none";still.hidden=false;still.style.display="block";}catch{}}
 else if(!value){still.hidden=true;still.style.display="none";podium.hidden=false;podium.style.display="block";}
}
podium?.addEventListener("load",()=>{if(paused)pausePodium(true);});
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
if(button)button.addEventListener("click",()=>{paused=!paused;pausePodium(paused);page.classList.toggle("ab-paused",paused);button.textContent=paused?"Reproduzir animações":"Pausar animações";button.setAttribute("aria-pressed",String(paused));if(paused){if(frame)cancelAnimationFrame(frame);frame=0;final();}else{played=false;sync();}});
new MutationObserver(sync).observe(page,{attributes:true,attributeFilter:["class"]});
document.addEventListener("visibilitychange",sync);sync();
})();