/* Same public profile projection as the data-driven pages; no admin credentials. */
(async function(){try{
const res=await fetch("https://firestore.googleapis.com/v1/projects/portfolio-jhonathan-ribe-3e374/databases/(default)/documents/publicContent/profile");
if(!res.ok)return;const data=await res.json();const fields=data.fields?.value?.mapValue?.fields;if(!fields)return;
const name=fields.nome?.stringValue,photo=fields.foto?.stringValue;
if(name&&name.length<=160)document.querySelectorAll("[data-jr-public-name]").forEach(e=>e.textContent=name);
if(photo){const u=new URL(photo,location.origin);if(u.protocol==="https:"||u.origin===location.origin){document.querySelectorAll("[data-jr-public-photo]").forEach(e=>{e.src=u.href; if(name)e.alt=name;});}}
}catch{ /* Keep local profile image if public content is unavailable. */ }})();