/* Isometric software delivery workflow. Isolated from quote, CMS and auth. */
(function () {
  "use strict";
  const byId = id => document.getElementById(id);
  const host = byId("workflow-three");
  if (!host || typeof methodSteps === "undefined") return;
  const phases = [
    {name:"Descoberta", start:0, end:1, color:0x38bdf8, pos:[-4, -2.05], symbol:"01"},
    {name:"Arquitetura", start:2, end:5, color:0x818cf8, pos:[0, -2.05], symbol:"02"},
    {name:"Planejamento", start:6, end:6, color:0xc084fc, pos:[4, -2.05], symbol:"03"},
    {name:"Construção + QA", start:7, end:8, color:0x2dd4bf, pos:[4, 2.05], symbol:"04"},
    {name:"Implantação", start:9, end:9, color:0x34d399, pos:[0, 2.05], symbol:"05"},
    {name:"Evolução", start:10, end:10, color:0x60a5fa, pos:[-4, 2.05], symbol:"06"}
  ];
  const outputs = ["Problema e objetivo definidos","Requisitos e prioridades","Mapa de sistemas e restrições","Decisão técnica fundamentada","Arquitetura e contratos de integração","Modelo de dados","Roadmap e entregas incrementais","Critérios de aceite e estratégia de testes","Software funcional e validado","Produto implantado e monitorado","Melhorias orientadas a feedback"];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let index=0, playing=!reduced.matches, phaseButtons=[], stepButtons=[], scene, camera, renderer, stations=[], packets=[], route, frame=0, last=0, elapsed=0, visualTime=0, failed=false;
  const phaseIndex=i=>phases.findIndex(p=>i>=p.start&&i<=p.end);
  function setStep(n, manual) {
    index=(n+methodSteps.length)%methodSteps.length;
    if(manual) playing=false;
    elapsed=0;
    const p=phaseIndex(index), step=methodSteps[index];
    byId("workflow-step-number").textContent=String(index+1).padStart(2,"0")+" / "+methodSteps.length;
    byId("workflow-phase-label").textContent=phases[p].name;
    byId("workflow-step-title").textContent=step.title;
    byId("workflow-step-description").textContent=step.desc;
    byId("workflow-output").textContent="ENTREGÁVEL → "+outputs[index];
    byId("workflow-progress").style.width=((index+1)/methodSteps.length*100)+"%";
    phaseButtons.forEach((b,i)=>{b.setAttribute("aria-pressed",String(i===p));b.style.borderColor=i===p?"#60a5fa":"#253249";b.style.background=i===p?"#1e3a5f":"#0b1526";b.style.color=i===p?"#eff6ff":"#94a3b8";});
    stepButtons.forEach((b,i)=>{b.setAttribute("aria-pressed",String(i===index));b.classList.toggle("bg-blue-600",i===index);b.classList.toggle("text-white",i===index);b.classList.toggle("border-blue-500",i===index);});
    const play=byId("workflow-play");play.textContent=playing?"Pausar":"Reproduzir";play.setAttribute("aria-pressed",String(playing));
    draw();
  }
  phases.forEach((p,i)=>{
    const b=document.createElement("button");b.type="button";b.className="rounded-lg border px-2 py-2.5 text-[11px] font-semibold text-center transition-colors";
    b.textContent=p.symbol+" · "+p.name;b.onclick=()=>setStep(p.start,true);byId("workflow-phase-buttons").append(b);phaseButtons.push(b);
  });
  methodSteps.forEach((s,i)=>{
    const b=document.createElement("button");b.type="button";b.className="rounded-lg border border-slate-300 dark:border-slate-700 py-2 text-xs font-mono font-semibold";b.textContent=s.num;b.setAttribute("aria-label",s.num+" "+s.title);b.onclick=()=>setStep(i,true);byId("workflow-steps").append(b);stepButtons.push(b);
    const li=document.createElement("li");const strong=document.createElement("strong");strong.textContent=s.num+" · "+s.title+": ";li.append(strong,document.createTextNode(s.desc));byId("workflow-all-steps").append(li);
  });
  byId("workflow-prev").onclick=()=>setStep(index-1,true);
  byId("workflow-next").onclick=()=>setStep(index+1,true);
  byId("workflow-play").onclick=()=>{playing=!playing;elapsed=0;setStep(index,false);};
  reduced.addEventListener?.("change",e=>{if(e.matches){playing=false;setStep(index,false);}});
  setStep(0,false);
  function material(c,em=0){return new THREE.MeshStandardMaterial({color:c,metalness:.28,roughness:.34,emissive:c,emissiveIntensity:em});}
  function mesh(g,m,parent,x=0,y=0,z=0){const a=new THREE.Mesh(g,m);a.position.set(x,y,z);a.castShadow=true;a.receiveShadow=true;parent.add(a);return a;}
  function box(parent,w,h,d,x,y,z,c,em=0){return mesh(new THREE.BoxGeometry(w,h,d),material(c,em),parent,x,y,z);}
  function line(points,c,parent,opacity=.6){const a=new THREE.Line(new THREE.BufferGeometry().setFromPoints(points),new THREE.LineBasicMaterial({color:c,transparent:true,opacity}));parent.add(a);return a;}
  function sphere(parent,r,x,y,z,c){return mesh(new THREE.SphereGeometry(r,12,10),material(c,.65),parent,x,y,z);}
  function label(p,parent){
    const cv=document.createElement("canvas");cv.width=640;cv.height=128;const ctx=cv.getContext("2d");
    ctx.fillStyle="#071326";ctx.fillRect(4,4,632,120);ctx.strokeStyle="#253d59";ctx.lineWidth=3;ctx.strokeRect(5,5,630,118);
    ctx.font="bold 27px monospace";ctx.textAlign="center";ctx.fillStyle="#"+p.color.toString(16).padStart(6,"0");ctx.fillText("ESTAÇÃO "+p.symbol,320,38);
    ctx.font="bold 41px sans-serif";ctx.fillStyle="#e2e8f0";ctx.fillText(p.name,320,94);
    const t=new THREE.CanvasTexture(cv);t.minFilter=THREE.LinearFilter;
    const s=new THREE.Sprite(new THREE.SpriteMaterial({map:t,transparent:true,depthTest:false}));s.position.set(0,.45,1.33);s.scale.set(2.85,.57,1);s.renderOrder=5;parent.add(s);
  }
  function buildStation(p,i){
    const g=new THREE.Group();g.position.set(p.pos[0],0,p.pos[1]);scene.add(g);
    box(g,2.75,.18,2.5,0,.12,0,0xa5b6c2);
    const slab=box(g,2.45,.1,2.2,0,.26,0,0xdbe5ea);
    const rim=new THREE.LineSegments(new THREE.EdgesGeometry(slab.geometry),new THREE.LineBasicMaterial({color:p.color,transparent:true,opacity:.9}));rim.position.copy(slab.position);g.add(rim);
    const obj=new THREE.Group();obj.position.y=.33;g.add(obj);
    const c=p.color, dark=0x203a57, bright=0x96b5d8;
    if(i===0){ // interview notes / requirements
      box(obj,1.32,.12,.86,-.22,.19,.12,dark);box(obj,1.2,.10,.78,-.13,.33,.04,bright);
      box(obj,.98,.10,.70,-.05,.45,-.03,0xb8d5eb);
      for(let n=0;n<3;n++)box(obj,.65-n*.07,.025,.035,-.07,.513,-.23+n*.18,c,.3);
      const lens=mesh(new THREE.TorusGeometry(.37,.07,10,32),material(c,.35),obj,.55,.73,.15);lens.rotation.x=Math.PI/2;
      const handle=box(obj,.14,.12,.55,.82,.73,.53,c,.2);handle.rotation.y=-.65;
    }else if(i===1){ // layered architecture: UI, API, data
      for(let n=0;n<3;n++){box(obj,1.48-n*.12,.14,1.06-n*.06,0,.22+n*.39,0,n===1?c:dark,.15);for(const x of [-.48,.48])for(const z of [-.34,.34])sphere(obj,.055,x,.32+n*.39,z,c);}
      for(const x of [-.55,.55])line([new THREE.Vector3(x,.3,0),new THREE.Vector3(x,1.15,0)],c,obj);
    }else if(i===2){ // kanban board, three columns
      box(obj,1.75,1.15,.12,0,.76,-.18,dark);box(obj,1.6,.93,.06,0,.77,-.10,0x101d31);
      for(let col=0;col<3;col++){const x=(col-1)*.49;box(obj,.36,.08,.08,x,1.12,-.045,c,.4);for(let row=0;row<3-col%2;row++)box(obj,.32,.14,.07,x,.9-row*.21,-.035,row===0?c:bright,.13);}
      box(obj,1.5,.08,.7,0,.06,.12,0x253c58);
    }else if(i===3){ // code terminal and automated checks
      box(obj,1.65,1.03,.12,-.18,.76,-.25,dark);box(obj,1.48,.83,.06,-.18,.76,-.17,0x071424);
      for(let n=0;n<5;n++)box(obj,.70+(n%3)*.17,.035,.05,-.35,.99-n*.115,-.12,n%2?c:0x60a5fa,.5);
      box(obj,.13,.3,.14,-.18,.15,-.23,bright);box(obj,1.15,.09,.63,-.18,.07,.02,dark);
      const check=new THREE.Group();check.position.set(.67,.46,.5);obj.add(check);box(check,.44,.6,.1,0,0,0,0x145b50);line([new THREE.Vector3(-.13,0,.061),new THREE.Vector3(-.035,-.09,.061),new THREE.Vector3(.15,.13,.061)],0x9dfcda,check,1);
    }else if(i===4){ // production servers and database
      for(let n=0;n<3;n++){box(obj,.94,.25,.76,-.4,.21+n*.3,-.03,dark);box(obj,.7,.035,.025,-.4,.23+n*.3,.36,c,.5);sphere(obj,.045,-.72,.3+n*.3,.37,c);}
      const db=mesh(new THREE.CylinderGeometry(.38,.38,.85,24),material(0x165a51,.16),obj,.55,.45,.1);
      for(let n=0;n<3;n++){const ring=mesh(new THREE.TorusGeometry(.38,.027,8,32),material(c,.5),obj,.55,.15+n*.32,.1);ring.rotation.x=Math.PI/2;}
    }else{ // observability and feedback
      box(obj,1.55,1.05,.10,0,.75,-.18,dark);box(obj,1.38,.86,.05,0,.75,-.115,0x0a1c30);
      const points=[[-.56,.43],[-.33,.6],[-.12,.52],[.12,.84],[.33,.73],[.58,1.05]].map(([x,y])=>new THREE.Vector3(x,y,-.075));line(points,c,obj,1);points.forEach(v=>sphere(obj,.045,v.x,v.y,v.z,c));
      for(let n=0;n<4;n++)box(obj,.15,.14+n*.11,.18,-.52+n*.35,.07+( .14+n*.11)/2,.48,c,.2);
    }
    const light=mesh(new THREE.CylinderGeometry(.09,.09,.04,16),material(c,1),g,-1.05,.34,1.04);
    label(p,g);stations.push({g,obj,rim,light});
  }
  function init(){
    if(renderer||failed)return;
    if(!window.THREE){failed=true;return;}
    try{
      scene=new THREE.Scene();camera=new THREE.OrthographicCamera(-7,7,4,-4,.1,100);
      camera.position.set(5.2,10.4,12.8);camera.lookAt(0,0,0);
      renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:"low-power"});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.6));renderer.setClearColor(0x050b17,1);
      renderer.domElement.style.display="block";renderer.domElement.setAttribute("aria-hidden","true");host.appendChild(renderer.domElement);
      scene.add(new THREE.HemisphereLight(0xd8edff,0x15203a,1.45));const key=new THREE.DirectionalLight(0xcce6ff,1.15);key.position.set(-4,10,6);scene.add(key);const fill=new THREE.DirectionalLight(0x409bff,.75);fill.position.set(7,5,-6);scene.add(fill);
      const grid=new THREE.GridHelper(16,32,0x24476b,0x14283e);grid.position.y=-.03;scene.add(grid);
      box(scene,13.3,.44,7.7,0,-.30,0,0x67594a);box(scene,13.2,.13,7.6,0,-.04,0,0xc6d2d9);box(scene,12.9,.12,7.4,0,.03,0,0x536575);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;key.castShadow=true;key.shadow.mapSize.set(1024,1024);Object.assign(key.shadow.camera,{left:-9,right:9,top:9,bottom:-9});
      phases.forEach(buildStation);
      const pts=phases.map(p=>new THREE.Vector3(p.pos[0],.31,p.pos[1]));
      const spans=[];for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length];const d=b.clone().sub(a);const start=a.clone().addScaledVector(d.clone().normalize(),1.23),end=b.clone().addScaledVector(d.clone().normalize(),-1.23);
        // Raised illuminated rails convey direction between the actual workstations.
        const rail=mesh(new THREE.CylinderGeometry(.055,.055,start.distanceTo(end),8),material(0x3c7094,.4),scene);rail.position.copy(start).lerp(end,.5);rail.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),end.clone().sub(start).normalize());
        const mid=start.clone().lerp(end,.5);const arrow=mesh(new THREE.ConeGeometry(.12,.26,12),material(0x60a5fa,.7),scene,mid.x,.42,mid.z);arrow.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.clone().normalize());spans.push([start,end]);
      }
      route=spans;
      for(let i=0;i<route.length;i++){const pkt=mesh(new THREE.BoxGeometry(.17,.15,.17),material(0x7fffe0,1.1),scene);packets.push(pkt);}
      byId("workflow-fallback").hidden=true;byId("workflow-fallback").style.display="none";
      renderer.domElement.addEventListener("webglcontextlost",e=>{e.preventDefault();failed=true;renderer.domElement.style.display="none";byId("workflow-fallback").style.display="flex";});
      resize();
    }catch(e){failed=true;renderer?.domElement?.remove();renderer=null;byId("workflow-fallback").style.display="flex";}
  }
  function resize(){
    if(!renderer||failed||!host.clientWidth)return;
    const w=host.clientWidth,h=host.clientHeight||320,a=w/h;
    const half=Math.max(4.55,6.9/a);
    camera.left=-half*a;camera.right=half*a;camera.top=half;camera.bottom=-half;camera.updateProjectionMatrix();renderer.setSize(w,h);draw();
  }
  function draw(){
    if(!renderer||failed||!scene||!camera||!host.clientWidth)return;
    const p=phaseIndex(index);
    stations.forEach((s,i)=>{const active=i===p;s.rim.material.opacity=active?1:.85;s.light.material.emissiveIntensity=active?1.6:.22;s.obj.position.y=.33+(active&&playing?.055*Math.sin(visualTime*2.2):0);});
    packets.forEach((m,i)=>{const [a,b]=route[i];const u=playing?(visualTime*.65+i*.17)%1:.5;m.position.copy(a).lerp(b,u);m.position.y=.46;m.rotation.y=visualTime*1.1;m.material.emissiveIntensity=i===p?1.7:.38;});
    renderer.render(scene,camera);
  }
  function visible(){return !document.hidden&&!!host.closest(".view-section.active")&&host.clientWidth>0;}
  function tick(now){
    if(!visible()){frame=0;last=0;return;}
    if(!renderer&&!failed)init();
    const dt=last?Math.min((now-last)/1000,.08):0;last=now;
    if(playing){elapsed+=dt;visualTime+=dt;if(elapsed>=3.2)setStep(index+1,false);draw();}
    frame=requestAnimationFrame(tick);
  }
  function wake(){if(visible()&&!frame){if(renderer)resize();frame=requestAnimationFrame(tick);}else if(!visible()&&frame){cancelAnimationFrame(frame);frame=0;last=0;}}
  const section=host.closest(".view-section");new MutationObserver(wake).observe(section,{attributes:true,attributeFilter:["class"]});
  if(window.ResizeObserver)new ResizeObserver(()=>{if(visible()){resize();wake();}}).observe(host);
  document.addEventListener("visibilitychange",wake);window.addEventListener("resize",()=>{if(visible())resize();});wake();
})();