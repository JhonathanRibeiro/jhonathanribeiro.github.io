export { QuoteVault } from "./quote-vault.js";
import { createPublicKey, createPrivateKey, sign, verify } from "node:crypto";
import sanitizeHtml from "sanitize-html";
import "./quote-model.js";
import "../../js/quote-catalog.js";

const ORIGIN="https://jhonathanribeiro.github.io", PROJECT="portfolio-jhonathan-ribe-3e374",
 UID="ibQjk6fcWsN4aldowO01UaGYmGc2", REPO="JhonathanRibeiro/jhonathanribeiro.github.io",
 API="https://api.github.com", BASE=API+"/repos/"+REPO, BRANCH="master";
const enc=new TextEncoder(), maxBody=2*1024*1024;
class HttpError extends Error {constructor(status,message){super(message);this.status=status;}}
let certificates={keys:{},until:0}, installation={token:"",until:0};
function fail(status,msg){throw new HttpError(status,msg);}
function response(data,status=200){return new Response(JSON.stringify(data),{status,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","Access-Control-Allow-Origin":ORIGIN,"Vary":"Origin","Access-Control-Allow-Methods":"GET, POST, OPTIONS","Access-Control-Allow-Headers":"Authorization, Content-Type","X-Content-Type-Options":"nosniff"}});}
function decode(s){return JSON.parse(Buffer.from(s,"base64url").toString("utf8"));}
async function auth(request,env){
 const raw=request.headers.get("Authorization")||"";if(!raw.startsWith("Bearer ")||raw.length>16000)fail(401,"Sessão Firebase necessária.");
 const token=raw.slice(7),p=token.split(".");if(p.length!==3)fail(401,"Token inválido.");
 let header,c;try{header=decode(p[0]);c=decode(p[1]);}catch{fail(401,"Token inválido.");}
 const now=Math.floor(Date.now()/1000);
 if(header.alg!=="RS256"||typeof header.kid!=="string"||c.aud!==PROJECT||c.iss!=="https://securetoken.google.com/"+PROJECT||c.sub!==UID||!Number.isInteger(c.exp)||c.exp<=now||!Number.isInteger(c.iat)||c.iat>now+30||!Number.isInteger(c.auth_time)||c.auth_time>now||now-c.auth_time>=86400||c.email_verified!==true||c.firebase?.sign_in_provider!=="google.com"||c.firebase?.sign_in_second_factor!=="totp")fail(403,"Login Google + TOTP autorizado, com menos de 24 horas, necessário.");
 if(Date.now()>=certificates.until){const r=await fetch("https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com");if(!r.ok)fail(503,"Validação Firebase indisponível.");const max=Number(r.headers.get("cache-control")?.match(/max-age=(\d+)/)?.[1]||60);certificates={keys:await r.json(),until:Date.now()+Math.max(0,Math.min(max,3600))*1000};}
 if(!Object.hasOwn(certificates.keys,header.kid))fail(401,"Chave de assinatura desconhecida. Reautentique.");
 let valid=false;try{valid=verify("RSA-SHA256",Buffer.from(p[0]+"."+p[1]),createPublicKey(certificates.keys[header.kid]),Buffer.from(p[2],"base64url"));}catch{}if(!valid)fail(401,"Assinatura Firebase inválida.");
 // Online account lookup additionally checks that the account is still usable.
 const lookup=await fetch("https://identitytoolkit.googleapis.com/v1/accounts:lookup?key="+encodeURIComponent(env.FIREBASE_WEB_API_KEY),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({idToken:token})});
 if(!lookup.ok)fail(401,"Sessão revogada, inválida ou não confirmada pelo Firebase.");
 const u=(await lookup.json()).users?.[0];if(!u||u.localId!==UID||u.disabled===true||u.emailVerified!==true||(u.validSince&&Number(u.validSince)>c.auth_time))fail(403,"Conta não autorizada.");
 return c;
}
async function gh(url,token,method="GET",data){const r=await fetch(url,{method,headers:{Authorization:"Bearer "+token,Accept:"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28","User-Agent":"JR-Editorial-Worker",...(data?{"Content-Type":"application/json"}:{})},...(data?{body:JSON.stringify(data)}:{})});if(!r.ok){if(r.status===409||r.status===422)fail(409,"Conflito no GitHub. Atualize o catálogo e tente novamente.");fail(r.status===401||r.status===403?503:502,"GitHub recusou a operação ("+r.status+"). Confira a instalação e as permissões da GitHub App.");}return r.json();}
async function githubToken(env){
 if(installation.token&&Date.now()<installation.until-120000)return installation.token;
 if(!env.GITHUB_APP_ID||!env.GITHUB_APP_PRIVATE_KEY)fail(503,"GitHub App não configurada no servidor.");
 const now=Math.floor(Date.now()/1000),b64=x=>Buffer.from(JSON.stringify(x)).toString("base64url");
 const head=b64({alg:"RS256",typ:"JWT"})+"."+b64({iat:now-60,exp:now+540,iss:env.GITHUB_APP_ID});
 const jwt=head+"."+sign("RSA-SHA256",Buffer.from(head),createPrivateKey(env.GITHUB_APP_PRIVATE_KEY)).toString("base64url");
 const inst=await gh(BASE+"/installation",jwt);if(!inst.id)fail(503,"GitHub App não instalada no repositório.");
 const token=await gh(API+"/app/installations/"+inst.id+"/access_tokens",jwt,"POST",{repositories:[REPO.split("/")[1]],permissions:{contents:"write"}});
 installation={token:token.token,until:Date.parse(token.expires_at)};return token.token;
}
const slug=s=>typeof s==="string"&&/^[a-z0-9][a-z0-9-]{0,179}$/.test(s);
const str=(v,n)=>typeof v==="string"&&v.length<=n;
function url(v){if(!v)return "";try{const u=new URL(v,ORIGIN);return u.protocol==="https:"?u.href:"";}catch{return "";}}
function meta(x){
 if(!x||!str(x.id,180)||!x.id||!slug(x.slug)||x.file!==x.slug+".html"||!str(x.titulo,500)||!x.titulo.trim())fail(400,"Metadados inválidos.");
 const m={id:x.id,slug:x.slug,file:x.file,titulo:x.titulo};for(const k of ["subtitulo","resumo","categoria","capa_alt","seo_titulo","seo_descricao","publicado_em","atualizado_em"]){const v=x[k]||"";if(!str(v,20000))fail(400,"Campo inválido: "+k);m[k]=v;}
 if(!Array.isArray(x.tags)||x.tags.length>100||x.tags.some(t=>!str(t,500)))fail(400,"Tags inválidas.");m.tags=x.tags;m.leitura_min=Math.max(0,Math.min(120,Number(x.leitura_min)||0));m.capa=url(x.capa);return m;
}
function clean(html){return sanitizeHtml(html,{allowedTags:["p","div","h1","h2","h3","h4","h5","h6","strong","b","em","i","u","s","del","blockquote","pre","code","ul","ol","li","br","hr","a","img","figure","figcaption","table","thead","tbody","tr","th","td","span","sub","sup"],allowedAttributes:{a:["href","rel"],img:["src","alt","loading","referrerpolicy"],ol:["start"]},allowedSchemes:["https","mailto"],allowedSchemesByTag:{img:["https"]},allowProtocolRelative:false,transformTags:{a:(_tag,attrs)=>({tagName:"a",attribs:{href:attrs.href||"",rel:"noopener noreferrer"}}),img:(_tag,attrs)=>({tagName:"img",attribs:{src:url(attrs.src),alt:attrs.alt||"",loading:"lazy",referrerpolicy:"no-referrer"}})},exclusiveFilter:f=>f.tag==="img"&&!f.attribs.src});}
async function catalog(token){
 const ref=await gh(BASE+"/git/ref/heads/"+BRANCH,token),head=ref.object.sha;
 const f=await gh(BASE+"/contents/articles/index.json?ref="+encodeURIComponent(head),token);
 let manifest;try{manifest=JSON.parse(Buffer.from(f.content,"base64").toString("utf8"));}catch{fail(502,"Índice GitHub inválido.");}
 if(manifest?.format!=="jr-articles-v1"||manifest.active!==true||!Array.isArray(manifest.items)||typeof manifest.revision!=="string")fail(409,"Catálogo não está ativo.");
 const names=new Set(),ids=new Set();manifest.items.forEach(x=>{meta(x);if(names.has(x.file)||ids.has(x.id))fail(409,"Catálogo inconsistente.");names.add(x.file);ids.add(x.id);});return {head,manifest};
}
async function readJson(request){
 if(!request.body)fail(400,"Corpo obrigatório.");const reader=request.body.getReader();let length=0,parts=[];
 try{while(true){const r=await reader.read();if(r.done)break;length+=r.value.length;if(length>maxBody){await reader.cancel();fail(413,"Artigo excede 2 MiB por operação.");}parts.push(r.value);}}finally{reader.releaseLock();}
 const all=new Uint8Array(length);let i=0;for(const p of parts){all.set(p,i);i+=p.length;}try{return JSON.parse(new TextDecoder().decode(all));}catch{fail(400,"JSON inválido.");}
}
async function publish(request,token){
 const p=await readJson(request);if(p?.format!=="jr-publication-v1"||p.operation!=="patch"||!str(p.baseRevision,200)||!Array.isArray(p.entries)||!Array.isArray(p.remove)||p.entries.length+p.remove.length!==1)fail(400,"Operação editorial inválida.");
 const entries=p.entries.map(x=>{const m=meta(x);if(!str(x.body,2000000))fail(413,"Conteúdo excede o limite.");const body=clean(x.body);if(!body.trim()||(!sanitizeHtml(body,{allowedTags:[],allowedAttributes:{}}).trim()&&!body.includes("<img")))fail(400,"Conteúdo vazio.");return {...m,body};});
 if(p.remove.some(x=>!str(x,180)||!x))fail(400,"ID inválido.");
 const {head,manifest}=await catalog(token);if(manifest.revision!==p.baseRevision)fail(409,"Catálogo atualizado por outra operação. Recarregue antes de publicar.");
 const old=manifest.items,next=new Map(old.map(x=>[x.id,x])),changes=[];
 for(const id of p.remove){if(!next.has(id))fail(409,"Artigo não encontrado.");next.delete(id);}
 for(const {body,...m} of entries){next.set(m.id,m);changes.push({path:"articles/"+m.file,mode:"100644",type:"blob",content:body+"\n"});}
 const items=[...next.values()],names=new Set();for(const x of items){if(names.has(x.file))fail(409,"Slug já utilizado.");names.add(x.file);}
 for(const x of old){if(!names.has(x.file))changes.push({path:"articles/"+x.file,mode:"100644",type:"blob",sha:null});}
 const updated={format:"jr-articles-v1",active:true,revision:crypto.randomUUID(),items};
 changes.push({path:"articles/index.json",mode:"100644",type:"blob",content:JSON.stringify(updated,null,2)+"\n"});
 const parent=await gh(BASE+"/git/commits/"+head,token),tree=await gh(BASE+"/git/trees",token,"POST",{base_tree:parent.tree.sha,tree:changes}),co=await gh(BASE+"/git/commits",token,"POST",{message:"Atualizar artigos pelo painel JR",tree:tree.sha,parents:[head]});
 await gh(BASE+"/git/refs/heads/"+BRANCH,token,"PATCH",{sha:co.sha,force:false});
 return {commit:co.sha,manifest:updated,entries,removed:p.remove};
}

const contactReady=e=>Boolean(e.TURNSTILE_SITE_KEY&&e.TURNSTILE_SECRET_KEY&&e.CONTACT_SCRIPT_URL&&e.CONTACT_SCRIPT_SECRET);
async function sendContact(request,env){
 if(!contactReady(env))fail(503,"Envio direto ainda indisponível. Use o LinkedIn.");
 if(!request.headers.get("content-type")?.startsWith("application/json"))fail(415,"Formato inválido.");
 const reader=request.body?.getReader();if(!reader)fail(400,"Corpo obrigatório.");let size=0,parts=[];try{while(true){const r=await reader.read();if(r.done)break;size+=r.value.length;if(size>24000){await reader.cancel();fail(413,"Mensagem muito longa.");}parts.push(r.value);}}finally{reader.releaseLock();}
 let p;try{p=JSON.parse(Buffer.concat(parts.map(x=>Buffer.from(x))).toString("utf8"));}catch{fail(400,"JSON inválido.");}
 if(!p||!["contact","quote"].includes(p.kind)||p.consent!==true||p.website||!str(p.name,120)||!p.name.trim()||!str(p.email,180)||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email)||!str(p.message,4000)||p.message.trim().length<10||!str(p.token,2048)||!p.token)fail(400,"Confira os campos e a autorização.");
 if(p.kind==="quote")fail(403,"Solicite um convite para utilizar o simulador privado.");
 let challenge=await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({secret:env.TURNSTILE_SECRET_KEY,response:p.token,remoteip:request.headers.get("CF-Connecting-IP")||undefined})});
 if(!challenge.ok)fail(503,"Verificação temporariamente indisponível.");let verified=await challenge.json();if(!verified.success||verified.hostname!=="jhonathanribeiro.github.io"||verified.action!=="portfolio_contact")fail(403,"Verificação inválida. Tente novamente.");
 const q=globalThis.JRQuote;const payments={negociar:"A combinar",marcos:"Por marcos de entrega",mensal:"Faturamento mensal",avista:"À vista"};if(!str(p.reference,40)||!/^JR-[A-Z0-9-]+$/.test(p.reference)||!str(p.company,120))fail(400,"Referência inválida.");
 let proposal=null;if(p.kind==="quote"&&p.version===globalThis.JRCatalog.version){if(!Object.hasOwn(payments,p.payment)||typeof p.start!=="string")fail(400,"Confira a data e as condições.");let e;try{e=globalThis.JRCatalog.estimate(p.catalog,p.start);if(e.low!==p.hours)throw Error("Horas divergentes");}catch{fail(400,"Escopo, horas ou data inválidos.");}proposal={type:e.title,level:"Escopo personalizado",modules:p.catalog.length,payment:payments[p.payment],start:e.start,finish:e.finish,workdays:e.workdays,calendarDays:e.calendarDays,hours:e.low,rate:e.rate,total:e.priceLow,rows:e.rows.map(r=>({label:r.label,hours:r.low,rate:r.rate,total:r.total})),developmentHours:e.dev,consultingHours:e.consult,packageHours:e.packageHours,packageTotal:e.packageTotal};}else if(p.kind==="quote"){if(p.version!==q.version)fail(409,"Atualize a página e simule novamente.");if(!Object.hasOwn(payments,p.payment)||typeof p.start!=="string"||(p.type!=="consulting"&&!Number.isInteger(p.hours)))fail(400,"Confira horas e data de início.");let e;try{e=q.estimate(p.type,p.level,p.features,q.rate,p.modules,p.hours,p.start);q.calendar(p.start,1);}catch{fail(400,"Escopo, horas ou data inválidos.");}proposal={type:q.types[p.type].label,level:q.levels[p.level].label,modules:p.modules,payment:payments[p.payment],start:p.start,finish:e?.finish??null,workdays:e?.workdays??null,calendarDays:e?.calendarDays??null,hours:e?.low??null,rate:e?.rate??null,total:e?.priceLow??null,rows:e?.rows.map(r=>({label:r.label,hours:r.low,total:r.low*e.rate}))??[]};}
 const subject=p.kind==="quote"?"Portfólio JR — solicitação de proposta":"Portfólio JR — novo contato";
 if(!/^https:\/\/script\.google\.com\/macros\/s\/[a-zA-Z0-9_-]+\/exec$/.test(env.CONTACT_SCRIPT_URL))fail(503,"Envio temporariamente indisponível.");
 const payload={secret:env.CONTACT_SCRIPT_SECRET,subject,kind:p.kind,reference:p.reference,name:p.name.trim(),company:p.company.trim(),replyTo:p.email,message:p.message.trim(),proposal};
 const r=await fetch(env.CONTACT_SCRIPT_URL,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});let sent;try{sent=await r.json();}catch{}if(!r.ok||sent?.ok!==true)fail(502,"Não foi possível registrar a solicitação. Use o LinkedIn ou tente novamente.");return {ok:true,mailSent:sent.mailSent===true};
}

export default {async fetch(request,env){try{
 if(request.headers.get("Origin")!==ORIGIN)return response({error:"Origem não permitida."},403);
 const path=new URL(request.url).pathname;if(path.startsWith("/quote-private/")){const action=path.slice(15);if(!["pricing","list","issue","revoke","open","estimate","submit"].includes(action))return response({error:"Rota desconhecida."},404);if(request.method==="OPTIONS")return response({});if(request.method!=="POST")return response({error:"Método não permitido."},405);if(["pricing","list","issue","revoke"].includes(action))await auth(request,env);if(!env.QUOTE_VAULT)return response({error:"Simulador privado ainda não implantado."},503);const raw=await request.text();if(raw.length>100000)return response({error:"Corpo excede o limite."},413);const stub=env.QUOTE_VAULT.get(env.QUOTE_VAULT.idFromName("commercial-v1"));const r=await stub.fetch("https://quote-vault.internal/"+action,{method:"POST",headers:{"Content-Type":"application/json"},body:raw});return response(await r.json(),r.status);}if(["/contact","/contact-config"].includes(path)){if(request.method==="OPTIONS")return response({},200);if(path==="/contact-config"&&request.method==="GET")return response({enabled:contactReady(env),siteKey:contactReady(env)?env.TURNSTILE_SITE_KEY:null,catalogVersion:globalThis.JRCatalog.version});if(path==="/contact"&&request.method==="POST")return response(await sendContact(request,env));return response({error:"Método não permitido."},405);}if(!["/catalog","/publish"].includes(path))return response({error:"Rota desconhecida."},404);
 if(request.method==="OPTIONS")return response({},200);
 if((path==="/catalog"&&request.method!=="GET")||(path==="/publish"&&request.method!=="POST"))return response({error:"Método não permitido."},405);
 await auth(request,env);const token=await githubToken(env);
 return response(path==="/catalog"?await catalog(token):await publish(request,token));
 }catch(e){return response({error:e instanceof HttpError?e.message:"Serviço editorial indisponível. Confira a configuração do servidor."},e instanceof HttpError?e.status:500);}}};
