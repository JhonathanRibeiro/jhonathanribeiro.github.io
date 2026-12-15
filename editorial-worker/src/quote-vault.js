// Private commercial workflow. All state lives in one strongly consistent Durable Object.
const TTL=48*60*60*1000;
const json=(data,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"no-store"}});
const validEmail=s=>typeof s==="string"&&s.length<=180&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
const clean=(s,max)=>typeof s==="string"?s.trim().slice(0,max):"";
const hex=bytes=>Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,"0")).join("");
const hash=async s=>hex(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s)));
const token=()=>hex(crypto.getRandomValues(new Uint8Array(32)));
const integer=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const own=(o,k)=>Object.hasOwn(o,k);
export function validatePricing(c){
 if(!c||!integer(c.rates?.development,1,100000)||!integer(c.rates?.consulting,1,100000)||!integer(c.minimums?.development,1,1000)||!integer(c.minimums?.consulting,1,100)||!c.products||Object.keys(c.products).length<1||Object.keys(c.products).length>30)throw Error("Configuração de preços inválida.");
 for(const [id,p] of Object.entries(c.products)){if(!/^[a-z][a-z0-9_-]{0,39}$/.test(id)||!clean(p.label,120)||!integer(p.base,1,20000)||!p.options||Object.keys(p.options).length>40)throw Error("Serviço inválido.");for(const [k,v] of Object.entries(p.options)){if(!/^[a-z][a-z0-9_-]{0,39}$/.test(k)||!Array.isArray(v)||!clean(v[0],160)||!integer(v[1],1,20000)||!integer(v[2],1,100))throw Error("Extra inválido.");}if(p.packages&&(!Array.isArray(p.packages)||!p.packages.length||p.packages.length>10||p.packages.some(x=>!clean(x.label,120)||!integer(x.price,1,10000000))))throw Error("Pacote inválido.");}return c;
}
export function publicCatalog(c){return Object.entries(c.products).map(([id,p])=>({id,label:p.label,description:p.description||"",packages:p.packages?.map((x,i)=>({id:i+1,label:x.label,description:x.description||""})),options:Object.entries(p.options).map(([id,x])=>({id,label:x[0],max:x[2]})),min:id==="consulting"?c.minimums.consulting:1,max:id==="consulting"?100:1}));}
export function calculate(c,selection,start,now=new Date()){
 if(!Array.isArray(selection)||!selection.length||selection.length>30)throw Error("Selecione serviços.");
 const rows=[],seen=new Set();let hours=0,total=0;
 function add(label,h,price){if(!integer(h,1,20000)||!integer(price,1,2000000000))throw Error("Escopo inválido.");hours+=h;total+=price;rows.push({label,hours:h,total:price});}
 for(const x of selection){if(!x||!own(c.products,x.id)||seen.has(x.id))throw Error("Serviço inválido.");seen.add(x.id);const p=c.products[x.id],o=x.options??{};if(typeof o!=="object"||Array.isArray(o))throw Error("Extras inválidos.");
 if(x.id==="consulting"){if(!integer(x.quantity,c.minimums.consulting,100)||Object.keys(o).length)throw Error("Quantidade de consultoria inválida.");add(p.label,x.quantity,x.quantity*c.rates.consulting);continue;}
 if(x.quantity!==1)throw Error("Quantidade inválida.");
 if(p.packages){const i=o.package??1;if(!integer(i,1,p.packages.length)||Object.keys(o).some(k=>k!=="package"))throw Error("Pacote inválido.");const v=p.packages[i-1];add(p.label+" — "+v.label,Math.ceil(v.price/c.rates.development),v.price);continue;}
 const h=Math.max(c.minimums.development,p.base);add(p.label,h,h*c.rates.development);
 for(const [k,n] of Object.entries(o)){if(!own(p.options,k)||!integer(n,1,p.options[k][2]))throw Error("Extra inválido.");const v=p.options[k],h=v[1]*n;add(p.label+" — "+v[0],h,h*c.rates.development);}
 }
 if(rows.length>24||hours>20000)throw Error("Escopo excede o limite.");
 const today=new Intl.DateTimeFormat("sv-SE",{timeZone:"America/Sao_Paulo",year:"numeric",month:"2-digit",day:"2-digit"}).format(now);
 if(typeof start!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(start)||start<today)throw Error("Data inicial inválida.");
 const d=new Date(start+"T12:00:00Z");if(!Number.isFinite(+d)||d.toISOString().slice(0,10)!==start||+d>+now+366*86400000)throw Error("Data inicial inválida.");
 const days=Math.ceil(hours/3);let remaining=days;while(remaining){if(d.getUTCDay()!==0&&d.getUTCDay()!==6)remaining--;if(remaining)d.setUTCDate(d.getUTCDate()+1);}
 return {rows,hours,total,days,start,finish:d.toISOString().slice(0,10)};
}
export class QuoteVault {
 constructor(ctx,env){this.db=ctx.storage;this.env=env;}
 async fetch(req){try{
 const action=new URL(req.url).pathname.slice(1),p=await req.json(),now=Date.now();
 if(action==="pricing"){validatePricing(p);await this.db.put("pricing",p);return json({ok:true});}
 if(action==="list"){const all=await this.db.list({prefix:"invite:",limit:250,reverse:true});return json({configured:!!await this.db.get("pricing"),items:[...all.values()].map(x=>({id:x.id,name:x.name,email:x.email,company:x.company,created:x.created,expires:x.expires,revoked:x.revoked,accesses:x.accesses||0,lastAccess:x.lastAccess||null,events:x.events||[],submission:x.submission||null}))});}
 if(action==="issue"){
 if(!await this.db.get("pricing"))return json({error:"Configure a precificação privada primeiro."},503);
 if(!validEmail(p.email)||!clean(p.name,120))return json({error:"Informe nome e e-mail válidos."},400);
 const secret=token(),digest=await hash(secret),id=crypto.randomUUID(),record={id,name:clean(p.name,120),email:p.email.trim().toLowerCase(),company:clean(p.company,120),created:now,expires:now+TTL,revoked:false,accesses:0,events:[]};
 await this.db.transaction(async tx=>{await tx.put("invite:"+id,record);await tx.put("token:"+digest,id);});
 return json({id,expires:record.expires,link:"https://jhonathanribeiro.github.io/simulador/privado.html#"+secret});
 }
 if(action==="revoke"){if(typeof p.id!=="string")return json({error:"Convite inválido."},400);return this.db.transaction(async tx=>{const x=await tx.get("invite:"+p.id);if(!x)return json({error:"Convite inexistente."},404);x.revoked=true;x.revokedAt=now;await tx.put("invite:"+p.id,x);return json({ok:true});});}
 if(!["open","estimate","submit"].includes(action))return json({error:"Rota inválida."},404);
 if(typeof p.secret!=="string"||!/^[a-f0-9]{64}$/.test(p.secret))return json({error:"Convite inválido."},403);
 const id=await this.db.get("token:"+await hash(p.secret));if(!id)return json({error:"Convite inválido."},403);
 return this.db.transaction(async tx=>{
 const key="invite:"+id,x=await tx.get(key);if(!x||x.revoked||x.expires<=now||!validEmail(p.email)||p.email.trim().toLowerCase()!==x.email)return json({error:"Convite inválido, expirado ou revogado."},403);
 const c=await tx.get("pricing");if(!c)return json({error:"Simulador indisponível."},503);
 if(action==="submit"&&x.submission)return json({ok:true,reference:x.id,alreadySubmitted:true});
 if(action==="open"){x.accesses++;x.lastAccess=now;}
 const event={action,at:now};let result;
 if(action==="open")result={catalog:publicCatalog(c),expires:x.expires};
 else{let e;try{e=calculate(c,p.selection,p.start);}catch(err){return json({error:err.message},400);}if(action==="estimate")result={estimate:e};else{if(p.consent!==true)return json({error:"Autorização necessária."},400);x.submission={estimate:e,brief:clean(p.brief,1500),at:now};result={ok:true,reference:x.id};}}
 x.events=[...(x.events||[]),event].slice(-100);await tx.put(key,x);return json(result);
 });
 }catch(e){return json({error:"Operação inválida ou indisponível."},400);}}
}
