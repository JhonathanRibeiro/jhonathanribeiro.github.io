/* Motion loop: native SVG/CSS always plays, WebGL upgrades when available. */
(function(){
'use strict';
const root=document.getElementById('jr-film'),canvas=document.getElementById('jr-film-canvas'),home=document.getElementById('view-home'),button=document.getElementById('jr-film-pause');
if(!root||!canvas||!home||!button)return;
const mq=matchMedia('(prefers-reduced-motion: reduce)');let paused=mq.matches,visible=true,engine=null,initialized=false;
function setPaused(v){paused=v;root.dataset.motion=v?'paused':'playing';button.textContent=v?'Animar':'Pausar';button.setAttribute('aria-label',v?'Iniciar animação':'Pausar animação');button.setAttribute('aria-pressed',String(v));engine?.sync();}
button.addEventListener('click',()=>setPaused(!paused));mq.addEventListener?.('change',e=>setPaused(e.matches));setPaused(paused);
if('IntersectionObserver' in window)new IntersectionObserver(es=>{visible=es[0].isIntersecting;engine?.sync()}).observe(root);
new MutationObserver(()=>{start();engine?.sync()}).observe(home,{attributes:true,attributeFilter:['class']});
document.addEventListener('visibilitychange',()=>engine?.sync());
function start(){if(initialized||!window.THREE||!home.classList.contains('active')||!canvas.parentElement.clientWidth)return;initialized=true;
try{
const T=THREE,scene=new T.Scene(),camera=new T.PerspectiveCamera(36,1,.1,80),renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.6));renderer.outputEncoding=T.sRGBEncoding;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.22;
const env=document.createElement('canvas');env.width=512;env.height=256;const ec=env.getContext('2d');ec.fillStyle='#1a2838';ec.fillRect(0,0,512,256);let gradient=ec.createLinearGradient(0,0,0,256);gradient.addColorStop(0,'#a5c6df');gradient.addColorStop(.3,'#456275');gradient.addColorStop(.58,'#111c2b');gradient.addColorStop(1,'#233d48');ec.fillStyle=gradient;ec.fillRect(0,0,512,256);ec.fillStyle='#edfaff';ec.fillRect(45,25,68,110);ec.fillStyle='#9de1dd';ec.fillRect(275,45,37,130);ec.fillStyle='#b5d0ee';ec.fillRect(400,20,18,150);
const et=new T.CanvasTexture(env);et.mapping=T.EquirectangularReflectionMapping;et.encoding=T.sRGBEncoding;const pm=new T.PMREMGenerator(renderer);const reflection=pm.fromEquirectangular(et);scene.environment=reflection.texture;et.dispose();pm.dispose();
scene.add(new T.HemisphereLight(0xcdeaff,0x14232d,.8));const key=new T.DirectionalLight(0xd7f1ff,2.1);key.position.set(3,7,7);scene.add(key);const rim=new T.DirectionalLight(0x42d9dc,1.6);rim.position.set(-7,-2,-3);scene.add(rim);
const world=new T.Group();scene.add(world);
const mat=(color,metalness=.8,roughness=.28)=>new T.MeshStandardMaterial({color,metalness,roughness});
const steel=mat(0x8799a7,.9,.23),dark=mat(0x182732,.85,.31),silver=mat(0xc0c9cf,.87,.22),black=mat(0x101b24,.65,.4),blue=mat(0x2e657c,.7,.23),brass=mat(0x987e50,.8,.31),glow=new T.MeshBasicMaterial({color:0x7fffe0}),line=new T.MeshBasicMaterial({color:0x377e97});
function mesh(g,m,p,x=0,y=0,z=0){const q=new T.Mesh(g,m);q.position.set(x,y,z);p.add(q);return q}
function ring(p,ro,ri,depth,m,z=0){const s=new T.Shape();s.absarc(0,0,ro,0,Math.PI*2,false);const hole=new T.Path();hole.absarc(0,0,ri,0,Math.PI*2,true);s.holes.push(hole);const g=new T.ExtrudeGeometry(s,{depth,bevelEnabled:true,bevelSize:.025,bevelThickness:.025,bevelSegments:2,curveSegments:64,steps:1});g.translate(0,0,-depth/2);return mesh(g,m,p,0,0,z)}
function torus(p,r,t,m,z=0){return mesh(new T.TorusGeometry(r,t,10,84),m,p,0,0,z)}
function disk(p,r,d,m,z=0){const q=mesh(new T.CylinderGeometry(r,r,d,64),m,p,0,0,z);q.rotation.x=Math.PI/2;return q}
const layers=[],parts=[];function layer(z,travel){const g=new T.Group();g.position.z=z;world.add(g);layers.push({g,z,travel});return g}
function screws(p,r,n,z){for(let i=0;i<n;i++){const a=i/n*Math.PI*2,x=Math.cos(a)*r,y=Math.sin(a)*r;const q=mesh(new T.CylinderGeometry(.064,.064,.055,8),silver,p,x,y,z);q.rotation.x=Math.PI/2;const slot=mesh(new T.BoxGeometry(.068,.018,.012),black,p,x,y,z+.032);slot.rotation.z=a}}
function ticks(p,r,n,z){for(let i=0;i<n;i++){const a=i/n*Math.PI*2,l=i%5===0?.15:.075;const q=mesh(new T.BoxGeometry(l,.025,.022),i%5===0?silver:line,p,Math.cos(a)*r,Math.sin(a)*r,z);q.rotation.z=a}}
function fins(p,r,n,z){const g=new T.BoxGeometry(.18,.09,.23);for(let i=0;i<n;i++){const a=i/n*Math.PI*2,q=mesh(g,i%6===0?silver:dark,p,Math.cos(a)*r,Math.sin(a)*r,z);q.rotation.z=a}}
const rear=layer(-1.38,-1.05);ring(rear,1.91,1.27,.32,dark);ring(rear,1.96,1.83,.1,steel,.2);torus(rear,1.9,.032,silver,-.21);fins(rear,1.95,48,0);screws(rear,1.68,8,.19);
const collar=layer(-.92,-.65);ring(collar,2.12,1.67,.32,steel);ring(collar,2.15,2.03,.13,dark,.23);ring(collar,1.75,1.58,.15,blue,.2);ticks(collar,1.95,60,.2);screws(collar,1.82,8,.23);
const lens=layer(-.44,-.28);ring(lens,1.82,1.51,.19,dark);torus(lens,1.65,.055,steel,.12);const glass=new T.MeshPhysicalMaterial({color:0x378ba4,metalness:.25,roughness:.12,transparent:true,opacity:.68,clearcoat:1,clearcoatRoughness:.13,side:T.DoubleSide,depthWrite:false});const glassMesh=mesh(new T.SphereGeometry(1.49,48,32),glass,lens);glassMesh.scale.z=.27;torus(lens,1.46,.022,glow,.14);disk(lens,.58,.12,blue,.09);torus(lens,.55,.038,glow,.18);
const rotor=layer(0,0);ring(rotor,2.05,1.62,.25,dark);ring(rotor,2.1,1.97,.08,silver,.16);torus(rotor,1.88,.035,glow,.165);const turn=new T.Group();rotor.add(turn);parts.push({g:turn,k:1});for(let i=0;i<12;i++){let a=i*Math.PI/6;const q=mesh(new T.BoxGeometry(.30,.13,.055),i%3===0?brass:steel,turn,Math.cos(a)*1.74,Math.sin(a)*1.74,.18);q.rotation.z=a+.45;}
const iris=layer(.47,.37);ring(iris,1.96,1.55,.20,steel);torus(iris,1.78,.032,blue,.14);const aperture=new T.Group();iris.add(aperture);parts.push({g:aperture,k:-1});const blades=[];for(let i=0;i<9;i++){const pivot=new T.Group();pivot.rotation.z=i*Math.PI*2/9;aperture.add(pivot);const s=new T.Shape();s.moveTo(.21,-1.39);s.quadraticCurveTo(1.07,-1.29,1.52,-.49);s.lineTo(.48,.08);s.quadraticCurveTo(.35,-.35,.21,-1.39);const g=new T.ExtrudeGeometry(s,{depth:.038,bevelEnabled:true,bevelSize:.018,bevelThickness:.015,bevelSegments:1,steps:1,curveSegments:16});const b=mesh(g,i%2?steel:dark,pivot,0,0,.12+i*.002);blades.push(b)}
const face=layer(.94,.78);ring(face,2.11,1.67,.28,dark);ring(face,2.13,1.96,.08,silver,.17);ring(face,1.92,1.77,.09,blue,.17);ticks(face,1.86,48,.23);screws(face,2.02,6,.23);torus(face,1.75,.025,glow,.23);
const bezel=layer(1.29,1.12);ring(bezel,2.07,1.88,.11,steel);torus(bezel,2.07,.026,silver,.09);torus(bezel,1.89,.019,line,.09);const sweep=new T.Group();bezel.add(sweep);parts.push({g:sweep,k:2});mesh(new T.TorusGeometry(2.03,.03,8,32,Math.PI*.52),glow,sweep,0,0,.12);
const dust=new T.BufferGeometry(),points=new Float32Array(90*3);for(let i=0;i<90;i++){points[i*3]=Math.sin(i*17.23)*5;points[i*3+1]=Math.cos(i*41.9)*3.5;points[i*3+2]=Math.sin(i*9.3)*3;}dust.setAttribute('position',new T.BufferAttribute(points,3));scene.add(new T.Points(dust,new T.PointsMaterial({color:0x8dc7df,size:.025,transparent:true,opacity:.45})));
let elapsed=0,last=0,raf=0,animation=null,state={phase:0},running=false;const TAU=Math.PI*2;
function smooth(x){return x*x*(3-2*x)}
function paint(p){const angle=p*TAU,exploded=smooth((1-Math.cos(angle))/2);world.rotation.set(.23+.12*Math.sin(angle),-.66-.17*Math.sin(angle),-.26+.075*Math.cos(angle));layers.forEach(({g,z,travel})=>{g.position.z=z+travel*exploded;g.rotation.z=.055*Math.sin(angle+z)});parts.forEach(({g,k})=>g.rotation.z=angle*k);blades.forEach((b,i)=>{b.rotation.z=.17*Math.sin(angle)-.14*exploded;b.position.x=.07*exploded});renderer.render(scene,camera);}
function size(){const host=canvas.parentElement,w=host.clientWidth,h=host.clientHeight;if(!w||!h)return false;renderer.setSize(w,h,false);camera.aspect=w/h;const vertical=2.65,horizontal=4.05;const half=Math.max(vertical,horizontal/camera.aspect);camera.position.set(0,0,half/Math.tan(T.MathUtils.degToRad(camera.fov*.5))*1.04);camera.lookAt(0,0,0);camera.updateProjectionMatrix();paint(state.phase);return true}
function allowed(){return !paused&&visible&&!document.hidden&&home.classList.contains('active')}
function tick(now){raf=0;if(!allowed()){last=0;return}if(last)elapsed+=(now-last);last=now;state.phase=(elapsed%7200)/7200;paint(state.phase);raf=requestAnimationFrame(tick)}
function sync(){const play=allowed();if(animation){if(play&&!running)animation.play();if(!play&&running)animation.pause()}else if(play&&!raf){last=0;raf=requestAnimationFrame(tick)}else if(!play&&raf){cancelAnimationFrame(raf);raf=0;last=0}running=play;}
function upgradeAnime(){if(!engine||!window.anime?.animate||animation)return;try{const a=window.anime.animate(state,{phase:[0,1],duration:7200,ease:'linear',loop:true,autoplay:false,onUpdate:()=>paint(state.phase)});a.seek((elapsed%7200));animation=a;if(raf){cancelAnimationFrame(raf);raf=0}running=false;sync();root.dataset.motionEngine='animejs'}catch(e){console.warn('Anime.js indisponível, usando loop nativo',e)}}
if('ResizeObserver'in window)new ResizeObserver(size).observe(canvas.parentElement);else addEventListener('resize',size,{passive:true});
canvas.hidden=false;if(!size()){canvas.hidden=true;renderer.dispose();initialized=false;return}root.dataset.renderer='webgl';root.dataset.motionEngine='native';engine={sync};sync();
const lib=document.createElement('script');lib.src='https://cdn.jsdelivr.net/npm/animejs@4/dist/bundles/anime.umd.min.js';lib.async=true;lib.onload=upgradeAnime;document.head.append(lib);
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();if(raf)cancelAnimationFrame(raf);animation?.pause();engine=null;canvas.hidden=true;root.dataset.renderer='svg';root.dataset.motionEngine='css'});
}catch(e){canvas.hidden=true;root.dataset.renderer='svg';root.dataset.motionEngine='css';console.warn('Visualização 3D indisponível: SVG animado ativo',e);}
}
start();
})();