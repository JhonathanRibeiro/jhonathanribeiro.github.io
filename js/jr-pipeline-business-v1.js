/* The original software-diorama vocabulary: workstations, server racks, data
   cylinders, architecture plates and deployment. Six physical assemblies
   fly into six live dashboard tiles. Native frame time; no network assets. */
(function(){
'use strict';
window.JRPipeline3D=async function(root,svg,canvas){
 if(!window.THREE||!canvas||!svg||matchMedia('(max-width: 1023px)').matches||matchMedia('(prefers-reduced-motion: reduce)').matches)return null;
 const T=THREE,host=canvas.parentElement,scene=new T.Scene(),camera=new T.OrthographicCamera(-7,7,5,-5,.1,100);
 let renderer;try{renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'})}catch{return null}
 renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.6));renderer.outputEncoding=T.sRGBEncoding;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.88;renderer.setClearColor(0x0b1420,0);
 const ambient=new T.HemisphereLight(0x91b6e0,0x050d19,.48),key=new T.DirectionalLight(0xc7dcff,1.28),rim=new T.DirectionalLight(0x45cde8,.88);key.position.set(-6,10,8);rim.position.set(7,5,-4);scene.add(ambient,key,rim);
 // Procedural studio reflection map: softboxes, no external assets or postprocessing dependency.
 try{const ec=document.createElement('canvas');ec.width=512;ec.height=256;const ex=ec.getContext('2d');const sky=ex.createLinearGradient(0,0,0,256);sky.addColorStop(0,'#38516b');sky.addColorStop(.45,'#162538');sky.addColorStop(.7,'#080f1d');sky.addColorStop(1,'#050a12');ex.fillStyle=sky;ex.fillRect(0,0,512,256);for(const [x,y,w,h,col] of [[84,38,120,38,'#c2dfff'],[318,62,85,24,'#54bedf'],[420,115,56,11,'#4884aa']]){ex.save();ex.shadowBlur=17;ex.shadowColor=col;ex.fillStyle=col;ex.fillRect(x,y,w,h);ex.restore()}const env=new T.CanvasTexture(ec);env.encoding=T.sRGBEncoding;env.mapping=T.EquirectangularReflectionMapping;const pm=new T.PMREMGenerator(renderer);const target=pm.fromEquirectangular(env);scene.environment=target.texture;env.dispose();pm.dispose()}catch(e){/* Lighting still works without reflections. */}
 const V=(x,y,z)=>new T.Vector3(x,y,z),colors=[0x168bff,0x329bff,0x19dbb8,0xa16aff,0x00cce7,0x25e789];
 const metal=0x253d56,body=0x142c46,side=0x0a192d,blue=0x234866;
 const mats=new Map(),geos=new Map();function mat(color,e=0){const k=color+':'+e;if(!mats.has(k))mats.set(k,new T.MeshStandardMaterial({color,metalness:.36,roughness:.30,envMapIntensity:.65,emissive:color,emissiveIntensity:e}));return mats.get(k)}
 function geo(w,h,d){const k=[w,h,d].join(',');if(!geos.has(k))geos.set(k,new T.BoxGeometry(w,h,d));return geos.get(k)}
 function box(g,x,y,z,w,h,d,color,e=0){const o=new T.Mesh(geo(w,h,d),mat(color,e));o.position.set(x,y,z);g.add(o);return o}
 function cyl(g,x,y,z,r,h,color){const o=new T.Mesh(new T.CylinderGeometry(r,r,h,32),mat(color));o.position.set(x,y,z);g.add(o);return o}
 const base=new T.Group();scene.add(base);box(base,0,-.34,0,10.9,.35,6.9,0x102137);box(base,0,-.10,0,10.78,.12,6.78,0x23435d);box(base,0,0,0,10.55,.08,6.55,0x15293c);
 function neonBox(g,x,y,z,w,h,d,c){const o=new T.Mesh(geo(w,h,d),new T.MeshBasicMaterial({color:c,transparent:true,toneMapped:false}));o.position.set(x,y,z);g.add(o);return o;}
 function outline(g,y,w,d,c,th=.024){neonBox(g,0,y,d/2,w,th,th,c);neonBox(g,0,y,-d/2,w,th,th,c);neonBox(g,w/2,y,0,th,th,d,c);neonBox(g,-w/2,y,0,th,th,d,c);}
 outline(base,-.16,10.82,6.82,0x20baff,.035);
 outline(base,-.38,10.90,6.90,0x1969ad,.016);
 const glowCanvas=document.createElement('canvas');glowCanvas.width=glowCanvas.height=128;const gc=glowCanvas.getContext('2d');const gradient=gc.createRadialGradient(64,64,3,64,64,64);gradient.addColorStop(0,'rgba(255,255,255,.92)');gradient.addColorStop(.30,'rgba(255,255,255,.48)');gradient.addColorStop(1,'rgba(255,255,255,0)');gc.fillStyle=gradient;gc.fillRect(0,0,128,128);const glowTexture=new T.CanvasTexture(glowCanvas);
 function glow(g,c){const m=new T.MeshBasicMaterial({map:glowTexture,color:c,transparent:true,opacity:.70,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false});const o=new T.Mesh(new T.PlaneGeometry(3.9,3.4),m);o.rotation.x=-Math.PI/2;o.position.y=.159;g.add(o);return m;}
 // A feathered light strip gives each platform edge a visible halo, even without bloom.
 const stripCanvas=document.createElement('canvas');stripCanvas.width=16;stripCanvas.height=64;const sx=stripCanvas.getContext('2d'),sg=sx.createLinearGradient(0,0,0,64);sg.addColorStop(0,'rgba(255,255,255,0)');sg.addColorStop(.42,'rgba(255,255,255,.18)');sg.addColorStop(.5,'rgba(255,255,255,.95)');sg.addColorStop(.58,'rgba(255,255,255,.18)');sg.addColorStop(1,'rgba(255,255,255,0)');sx.fillStyle=sg;sx.fillRect(0,0,16,64);const stripTexture=new T.CanvasTexture(stripCanvas);
 function edgeHalo(g,y,w,d,c,opacity=.5){const m=new T.MeshBasicMaterial({map:stripTexture,color:c,transparent:true,opacity,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false,side:T.DoubleSide});for(const z of [-d/2,d/2]){const o=new T.Mesh(new T.PlaneGeometry(w,.34),m);o.rotation.x=-Math.PI/2;o.position.set(0,y,z);g.add(o)}for(const x of [-w/2,w/2]){const o=new T.Mesh(new T.PlaneGeometry(d,.34),m);o.rotation.set(-Math.PI/2,0,Math.PI/2);o.position.set(x,y,0);g.add(o)}}
 edgeHalo(base,.061,10.50,6.50,0x159fff,.40);
 const grid=new T.GridHelper(10.5,21,0x3a6b83,0x335062);grid.position.y=.052;grid.material.transparent=true;grid.material.opacity=.30;grid.scale.z=.62;base.add(grid);
 const data=[
  {name:'SUA EMPRESA',p:[-3.45,.11,1.55],e:[-5.2,2.7,1.5],f:[334,214,202,116]},
  {name:'PROCESSOS',p:[-3.45,.11,-1.55],e:[-4.8,4,-2.2],f:[548,214,202,116]},
  {name:'SISTEMAS E APPS',p:[0,.11,-1.55],e:[0,4.8,-2.6],f:[762,214,202,116]},
  {name:'AUTOMAÇÕES',p:[0,.11,1.55],e:[-1.9,-.1,3.7],f:[334,346,202,116]},
  {name:'DADOS E IA',p:[3.45,.11,1.55],e:[3.7,-.3,3.8],f:[548,346,202,116]},
  {name:'RESULTADOS',p:[3.45,.11,-1.55],e:[5.7,3.3,-1.7],f:[762,346,202,116]}
 ];
 function textureFrom(el,view){return new Promise((resolve,reject)=>{if(!el){reject(Error('missing tile'));return}const copy=el.cloneNode(true);copy.setAttribute('opacity','1');copy.querySelectorAll('animate,animateTransform,animateMotion').forEach(n=>n.remove());const ns='http://www.w3.org/2000/svg',s=document.createElementNS(ns,'svg');s.setAttribute('xmlns',ns);s.setAttribute('viewBox',view.join(' '));s.setAttribute('width',String(Math.round(view[2]*2)));s.setAttribute('height',String(Math.round(view[3]*2)));s.setAttribute('font-family','Arial,sans-serif');const defs=svg.querySelector('defs');if(defs)s.append(defs.cloneNode(true));s.append(copy);const image=new Image();image.onload=()=>{const t=new T.Texture(image);t.encoding=T.sRGBEncoding;t.needsUpdate=true;resolve(t)};image.onerror=reject;image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(s))})}
 function label(text,color){const c=document.createElement('canvas');c.width=512;c.height=100;const x=c.getContext('2d');const ink='#'+color.toString(16).padStart(6,'0');const rounded=(x0,y,w,h,r)=>{x.beginPath();x.moveTo(x0+r,y);x.arcTo(x0+w,y,x0+w,y+h,r);x.arcTo(x0+w,y+h,x0,y+h,r);x.arcTo(x0,y+h,x0,y,r);x.arcTo(x0,y,x0+w,y,r);x.closePath()};rounded(12,12,488,76,17);x.fillStyle='#091725';x.fill();x.strokeStyle=ink;x.shadowColor=ink;x.shadowBlur=17;x.lineWidth=4;x.stroke();x.shadowBlur=0;x.fillStyle='#dcecf8';x.font='bold 35px Arial';x.textAlign='center';x.textBaseline='middle';x.fillText(text,256,52,472);const t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;const m=new T.SpriteMaterial({map:t,transparent:true,depthTest:false,toneMapped:false});const o=new T.Sprite(m);o.scale.set(2.66,.52,1);o.position.set(0,2.16,0);return o}
 function screen(g,c){box(g,0,1.08,-.18,1.95,1.13,.13,body);box(g,0,1.08,-.095,1.76,.96,.035,0x0e2338);box(g,-.62,1.07,-.066,.35,.78,.025,0x2d536c);for(let k=0;k<3;k++)box(g,.24,1.42-k*.20,-.064,1.18-k*.10,.065,.021,k===0?c:0x6b93aa,.35);for(let k=0;k<5;k++)box(g,-.27+k*.22,.90+(k%3)*.095,-.055,.14,.25+(k%3)*.19,.024,c,.22);box(g,0,.30,-.18,.15,.43,.22,metal);box(g,0,.11,.04,.86,.12,.46,metal);box(g,0,.08,.71,1.35,.075,.38,0x9bb4c4);for(let j=0;j<8;j++)box(g,-.55+j*.145,.127,.71,.11,.018,.29,0x45677c)}
 function rack(g,x,z,c,scale=1){const q=new T.Group();q.position.set(x,0,z);q.scale.setScalar(scale);g.add(q);box(q,0,.80,0,.84,1.55,.87,body);box(q,0,1.61,0,.88,.08,.90,metal);for(let k=0;k<5;k++){box(q,0,.27+k*.27,.445,.73,.19,.055,side);neonBox(q,-.09,.27+k*.27,.48,.43,.036,.018,c);box(q,.26,.27+k*.27,.48,.075,.065,.023,c,.8)}return q}
 function board(g,c){box(g,0,.16,0,2.05,.20,1.73,0x3b6078);box(g,0,.30,0,1.95,.06,1.62,0x213e55);for(let i=0;i<4;i++){box(g,-.72+i*.47,.36,-.55,.24,.08,.28,c,.45);box(g,-.72+i*.47,.36,.54,.24,.08,.28,c,.45)}box(g,0,.59,0,.95,.43,.82,metal);box(g,0,.83,0,.78,.045,.65,c,.25);for(let k=0;k<6;k++){box(g,-.36+k*.145,.48,.54,.055,.06,.31,metal);box(g,-.36+k*.145,.48,-.54,.055,.06,.31,metal)}}
 function phone(g,c){box(g,1.03,.78,.44,.40,1.04,.10,body);box(g,1.03,.78,.503,.32,.84,.025,0x102838);for(let k=0;k<4;k++)box(g,1.03,1.07-k*.15,.523,.24,.055,.015,c,.35);}
 function flow(g,c){for(let k=0;k<3;k++){box(g,(k-1)*.66,.52,0,.48,.60,.46,body);box(g,(k-1)*.66,.85,0,.48,.065,.46,c,.3);for(let j=0;j<2;j++)neonBox(g,(k-1)*.66,.39+j*.15,.245,.34,.035,.03,c);}for(let k=0;k<2;k++)box(g,(k-.5)*.66,.37,0,.26,.06,.09,c,.7);}
 function chart(g,c){box(g,0,.75,-.15,1.95,1.2,.15,body);box(g,0,.75,-.06,1.75,1.0,.04,0x102838);for(let j=0;j<5;j++){const h=.17+j*.13;box(g,-.63+j*.31,.27+h/2,-.025,.20,h,.025,c,.65);}box(g,0,.16,-.13,.7,.10,.47,metal);}
 const groups=data.map((d,i)=>{const group=new T.Group(),model=new T.Group(),c=colors[i];group.add(model);scene.add(group);group.position.copy(V(...d.p));const tint=new T.Color(c).multiplyScalar(.16).getHex(),mid=new T.Color(c).multiplyScalar(.32).getHex();box(model,0,.02,0,2.9,.12,2.35,0x172b40);box(model,0,.10,0,2.8,.055,2.25,tint,.12);outline(model,.145,2.73,2.18,c,.038);edgeHalo(model,.158,2.73,2.18,c,.72);const halo=glow(model,c);
 if(i===0){rack(model,0,0,c,.88);for(let k=0;k<4;k++)box(model,-.95,.27+k*.20,.42,.48,.12,.48,0x5a839f,.1)}
 if(i===1)flow(model,c);
 if(i===2){screen(model,c);phone(model,c);}
 if(i===3){flow(model,c);board(model,c);model.children.slice(-20).forEach(o=>{if(o.position.z<-.25)o.position.y+=.08;});}
 if(i===4){for(let j=0;j<2;j++)for(let k=0;k<3;k++){cyl(model,-.57+j*1.14,.27+k*.39,0,.48,.35,0x12516d);const band=cyl(model,-.57+j*1.14,.45+k*.39,0,.49,.045,c);band.material=k===2?mat(new T.Color(c).multiplyScalar(.48).getHex(),.10):new T.MeshBasicMaterial({color:c,toneMapped:false});const ring=new T.Mesh(new T.TorusGeometry(.49,.012,8,40),new T.MeshBasicMaterial({color:c,toneMapped:false}));ring.rotation.x=Math.PI/2;ring.position.set(-.57+j*1.14,.45+k*.39,0);model.add(ring)}}
 if(i===5)chart(model,c);
 // Tint the neutral metal assemblies without washing out their illuminated details.
 model.traverse(o=>{if(o.isMesh&&o.material.isMeshStandardMaterial&&o.material.emissiveIntensity===0){const old=o.material;o.material=old.clone();o.material.color.lerp(new T.Color(mid),.68);o.material.emissive.setHex(c);o.material.emissiveIntensity=.055;}});
 const tag=label(d.name,c);group.add(tag);const stem=neonBox(model,0,1.88,0,.024,.32,.024,c);const tip=new T.Mesh(new T.SphereGeometry(.045,10,8),new T.MeshBasicMaterial({color:c}));tip.position.set(0,2.04,0);model.add(tip);
 // Independent materials permit a clean dissolve while the same group moves.
 const own=[];model.traverse(o=>{if(o.isMesh){o.material=o.material.clone();o.material.transparent=true;own.push({m:o.material,opacity:o.material.opacity})}});
 return {d,group,model,tag,own,ui:null}
 });
 const paths=[],particles=[],route=[[-5.2,.23,2.6],data[0].p,data[1].p,data[2].p,data[3].p,data[4].p,data[5].p,[5.2,.23,-2.6]].map(p=>V(p[0],.25,p[2]));
 for(let i=0;i<route.length-1;i++){const a=route[i],b=route[i+1],mid=V(b.x,.25,a.z);const curve=new T.CatmullRomCurve3([a.clone(),mid.clone().add(V(.025,0,.025)),b.clone()]);paths.push(curve);const m=new T.MeshBasicMaterial({color:0x52d9dc,transparent:true,opacity:.62});const line=new T.Mesh(new T.TubeGeometry(curve,24,.026,6,false),m);base.add(line)}
 const dotGeo=new T.SphereGeometry(.08,9,7);for(let i=0;i<14;i++){const o=new T.Mesh(dotGeo,new T.MeshBasicMaterial({color:i%3===0?0xc1fff2:0x62e1dc,transparent:true}));scene.add(o);particles.push(o)}
 const sparkGeo=new T.BoxGeometry(.055,.055,.055);const sparks=Array.from({length:44},(_,i)=>{const o=new T.Mesh(sparkGeo,new T.MeshBasicMaterial({color:i%2?0x74e6d7:0x79bfff,transparent:true,opacity:0}));scene.add(o);return o});
 const units=75,center=[480,275.5],shellBounds=[62,39,836,473];
 function target(d){return V((d.f[0]-center[0])/units,(center[1]-d.f[1])/units,.06)}
 let shell;try{const maps=await Promise.all([textureFrom(svg.querySelector('[data-pipeline-shell]'),shellBounds),...groups.map(({d},i)=>textureFrom(svg.querySelector('[data-pipeline-ui="'+(i+1)+'"]'),[-d.f[2]/2,-d.f[3]/2,d.f[2],d.f[3]]))]);const shellMat=new T.MeshBasicMaterial({map:maps[0],transparent:true,opacity:0,depthWrite:false,toneMapped:false});shell=new T.Mesh(new T.PlaneGeometry(shellBounds[2]/units,shellBounds[3]/units),shellMat);shell.position.set(0,0,-.10);scene.add(shell);groups.forEach((g,i)=>{const m=new T.MeshBasicMaterial({map:maps[i+1],transparent:true,opacity:0,depthWrite:false,toneMapped:false});g.ui=new T.Mesh(new T.PlaneGeometry(g.d.f[2]/units,g.d.f[3]/units),m);g.group.add(g.ui);g.ui.visible=false})}catch(e){renderer.dispose();return null}
 const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)},lerp=(a,b,u)=>a+(b-a)*u,front=V(0,0,17),iso=V(11,10,16),look=V(0,0,0);let width=0,height=0;
 const originals=base.children.map(o=>({o,opacity:o.material?.opacity??1}));originals.forEach(({o})=>{if(o.material){o.material=o.material.clone();o.material.transparent=true}});
 function size(){const w=host.clientWidth,h=host.clientHeight;if(!w||!h)return false;if(w!==width||h!==height){width=w;height=h;renderer.setSize(w,h,false);const half=Math.max(3.95,6.65/(w/h));camera.left=-half*w/h;camera.right=half*w/h;camera.top=half;camera.bottom=-half;camera.updateProjectionMatrix()}return true}
 function paint(t){if(!size())return;let blast=smooth((t-4.6)/1.5),build=smooth((t-6.1)/2.45),back=smooth((t-11.55)/2.45);const ui=build*(1-back),explode=blast*(1-build)+back*(1-back)*2,fade=smooth((t-6.0)/2.35)*(1-smooth((t-11.6)/2.2)),cameraBlend=smooth((t-5.6)/2.75)*(1-back);
 camera.position.copy(iso.clone().lerp(front,cameraBlend));camera.position.x+=Math.sin(t/14*Math.PI*2)*.48*(1-cameraBlend);camera.lookAt(look);camera.zoom=1-.10*explode;camera.updateProjectionMatrix();
 const boardOpacity=(1-fade)*(1-explode*.60);base.visible=boardOpacity>.025;originals.forEach(({o,opacity})=>{if(o.material)o.material.opacity=boardOpacity*opacity});
 shell.visible=ui>.015;shell.material.opacity=ui;
 groups.forEach((g,i)=>{const start=V(...g.d.p),out=V(...g.d.e),dest=target(g.d);const pos=start.clone().lerp(out,blast).lerp(dest,build);if(back>0)pos.lerp(out,Math.sin(back*Math.PI)*.8).lerp(start,back);g.group.position.copy(pos);g.model.scale.setScalar(Math.max(.02,1-fade*.97));g.model.rotation.set(explode*.45*(i%2?-1:1),explode*(i%2?1.2:-.9),explode*.23);const pulse=.76+.24*Math.sin(t*2.1-i*.82);g.own.forEach(({m,opacity})=>{m.opacity=(1-fade)*opacity*(m.blending===T.AdditiveBlending?pulse:1)});g.model.visible=fade<.985;g.tag.visible=fade<.9;g.tag.material.opacity=(1-fade)*(1-explode*.75);g.ui.visible=ui>.01;g.ui.material.opacity=ui;g.ui.scale.setScalar(.35+.65*build);g.ui.rotation.set(0,0,0);});
 particles.forEach((o,i)=>{const p=(t*.71+i/particles.length*paths.length)%paths.length,j=Math.floor(p);o.position.copy(paths[j].getPointAt(p-j));o.material.opacity=(1-fade)*(1-explode*.8);o.visible=o.material.opacity>.02});
 sparks.forEach((o,i)=>{const a=i*2.39996,r=1.2+4.5*explode;o.position.set(Math.cos(a)*r,Math.sin(a)*r*.55+1.3,Math.sin(a*1.8)*r*.5);o.rotation.set(t+i,t*.7+i,0);o.material.opacity=explode*.85;o.visible=explode>.02});
 renderer.render(scene,camera);
 }
 canvas.hidden=false;try{paint(0);if(!width){canvas.hidden=true;renderer.dispose();return null}}catch(e){canvas.hidden=true;renderer.dispose();return null}
 root.dataset.renderer='webgl';canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();canvas.hidden=true;root.dataset.renderer='failed'});
 const draw=t=>{if(root.dataset.renderer==='webgl')paint(t)};draw.refresh=()=>{groups.forEach((g,i)=>textureFrom(svg.querySelector('[data-pipeline-ui="'+(i+1)+'"]'),[-g.d.f[2]/2,-g.d.f[3]/2,g.d.f[2],g.d.f[3]]).then(map=>{const old=g.ui.material.map;g.ui.material.map=map;g.ui.material.needsUpdate=true;old?.dispose()}).catch(()=>{}))};return draw;
};
})();