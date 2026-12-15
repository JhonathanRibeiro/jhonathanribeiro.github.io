/* Academic cards; main celebration runs natively in SVG/CSS even if this script is unavailable. */
(function(){
"use strict";
const page=document.getElementById("view-formacao");
if(!page)return;
const motionButton=document.getElementById("acad-motion-toggle");
if(motionButton){motionButton.addEventListener("click",()=>{const paused=page.classList.toggle("acad-paused");motionButton.textContent=paused?"Reproduzir animações":"Pausar animações";motionButton.setAttribute("aria-pressed",String(paused));});}
const reduced=matchMedia("(prefers-reduced-motion: reduce)");
const active=()=>page.classList.contains("active")&&!document.hidden;
let played=false;
const glyphs={
degree:'<path d="M15 38l35-17 35 17-35 17z"/><path d="M30 47v18q20 17 40 0V47M85 38v25"/><circle cx="85" cy="67" r="3"/>',
post:'<rect x="33" y="33" width="34" height="34" rx="5"/><rect x="42" y="42" width="16" height="16" rx="2"/><path d="M41 33V22M50 33V17M59 33V22M41 67v11M50 67v16M59 67v11M33 41H22M33 50H17M33 59H22M67 41h11M67 50h16M67 59h11"/>',
master:'<ellipse cx="50" cy="50" rx="32" ry="13"/><ellipse cx="50" cy="50" rx="32" ry="13" transform="rotate(60 50 50)"/><ellipse cx="50" cy="50" rx="32" ry="13" transform="rotate(-60 50 50)"/><circle cx="50" cy="50" r="5" fill="currentColor"/>',
trophy:'<path d="M34 25h32v20q0 17-16 20-16-3-16-20zM34 31H21v9q0 13 16 14M66 31h13v9q0 13-16 14M50 65v13M34 81h32"/>',
show:'<rect x="19" y="22" width="62" height="44" rx="4"/><path d="M50 66v16M34 82h32M28 53l13-13 10 8 17-16"/><circle cx="68" cy="32" r="3"/>',
users:'<circle cx="50" cy="34" r="11"/><circle cx="24" cy="45" r="8"/><circle cx="76" cy="45" r="8"/><path d="M31 79V68q0-16 19-16t19 16v11M10 78V67q0-12 14-12h4M90 78V67q0-12-14-12h-4"/>',
career:'<path d="M17 78h66M22 70V59h13v11M44 70V46h13v24M66 70V30h13v40M19 48l22-13 15 3 24-20M67 18h13v13"/>',
research:'<path d="M17 50q33-42 66 0-33 42-66 0z"/><circle cx="50" cy="50" r="14"/><circle cx="50" cy="50" r="5"/><path d="M19 29V17h12M69 17h12v12M19 71v12h12M69 83h12V71"/>'
};
function decorate(){
 const cards=page.querySelectorAll(".acad-education > .card, .acad-achievements > .card");
 cards.forEach((card,i)=>{
  const edu=card.parentElement.classList.contains("acad-education"),title=card.querySelector("h3")?.textContent||"";
  const kind=edu?(/mestrado|PPGEEC/i.test(title)?"master":/pós|residência|inteligência artificial/i.test(title)?"post":"degree"):["trophy","show","users","career","research"][[...card.parentElement.children].indexOf(card)]||"research";
  if(card.dataset.acadKind===kind&&card.querySelector(".acad-mini-scene"))return;
  card.querySelector(".acad-mini-scene")?.remove();card.querySelector(".acad-icon")?.remove();
  card.dataset.acadKind=kind;card.style.setProperty("--acad-delay",(-i*0.63)+"s");
  const art=document.createElement("div");art.className="acad-mini-scene";art.setAttribute("aria-hidden","true");
  art.innerHTML='<svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg"><circle cx="50" cy="50" r="43" class="acad-mini-ring"/><circle cx="50" cy="50" r="36" class="acad-mini-dash"/><g class="acad-mini-orbit"><circle cx="50" cy="7" r="2.7" fill="currentColor"/></g><g class="acad-mini-symbol" stroke="currentColor" stroke-width="2.8" stroke-linejoin="round" stroke-linecap="round">'+glyphs[kind]+'</g><path class="acad-mini-scan" d="M13 50h74" stroke="currentColor" stroke-width=".8"/></svg>';
  card.prepend(art);
 });
}

function sync(){
 decorate();
 if(!active()){played=false;return;}
 if(played||reduced.matches)return;
 played=true;
 if(typeof window.anime==="function"){
 const targets=page.querySelectorAll(".acad-intro > *, .acad-education > .card, .acad-achievements > .card");
 try{window.anime({targets,opacity:[.7,1],translateY:[10,0],delay:window.anime.stagger(65),duration:550,easing:"easeOutCubic",complete:()=>targets.forEach(x=>{x.style.removeProperty("opacity");x.style.removeProperty("transform")})});}catch{}
 }
}
const edu=page.querySelector(".acad-education"),ach=page.querySelector(".acad-achievements");
if(edu)new MutationObserver(decorate).observe(edu,{childList:true});
if(ach)new MutationObserver(decorate).observe(ach,{childList:true});
new MutationObserver(sync).observe(page,{attributes:true,attributeFilter:["class"]});
document.addEventListener("visibilitychange",sync);
window.JRPublic?.contentReady?.then(sync).catch(()=>{});
sync();
})();