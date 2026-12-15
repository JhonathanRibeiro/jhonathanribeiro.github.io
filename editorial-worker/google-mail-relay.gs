// Google Apps Script: deployed as owner, with explicit manifest scopes.
function doPost(e) {
  function result(ok,mailSent){return ContentService.createTextOutput(JSON.stringify({ok:ok,mailSent:mailSent===true})).setMimeType(ContentService.MimeType.JSON);}
  var lock=null;
  try {
    var props=PropertiesService.getScriptProperties(), secret=props.getProperty("CONTACT_SCRIPT_SECRET"), to=props.getProperty("CONTACT_TO");
    if(!secret||secret.length<32||!e.postData||e.postData.contents.length>24000)return result(false);
    var p=JSON.parse(e.postData.contents);
    if(typeof p.secret!=="string"||p.secret.length>256)return result(false);
    var a=Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,p.secret),b=Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,secret),diff=0;
    for(var i=0;i<a.length;i++)diff|=a[i]^b[i];if(diff!==0)return result(false);
    if(p.kind==="quote-mail"){
      // Client e-mail for the private quote flow (invite, access code,
      // confirmation): destination/subject/body come from the Worker.
      // Nothing is persisted or logged here, so codes/links never land in
      // Firestore or execution logs. replyTo is optional.
      var emailRe=/^[A-Za-z0-9.!#$%&'*+\/=?^_`{|}~-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/;
      if(typeof p.to!=="string"||p.to.length>180||!emailRe.test(p.to))return result(false);
      if(p.replyTo!==undefined&&p.replyTo!==null&&(typeof p.replyTo!=="string"||p.replyTo.length>180||!emailRe.test(p.replyTo)))return result(false);
      if(typeof p.subject!=="string"||typeof p.body!=="string")return result(false);
      var mailSubject=p.subject.replace(/[\r\n]+/g," ").trim();
      if(!mailSubject||mailSubject.length>200||!p.body.trim()||p.body.length>8000)return result(false);
      if(MailApp.getRemainingDailyQuota()<1)return result(true,false);
      var mailOptions={to:p.to,subject:mailSubject,body:p.body,name:"Portfólio JR"};
      if(p.replyTo)mailOptions.replyTo=p.replyTo;
      try{MailApp.sendEmail(mailOptions);}catch(err){return result(true,false);}
      return result(true,true);
    }
    if(!to)return result(false);
    if(!/^JR-[A-Z0-9-]{1,36}$/.test(p.reference)||["quote","contact"].indexOf(p.kind)<0||typeof p.name!=="string"||p.name.length>120||typeof p.company!=="string"||p.company.length>120||typeof p.message!=="string"||p.message.length>4000||typeof p.replyTo!=="string"||p.replyTo.length>180||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.replyTo))return result(false);
    if(p.kind==="quote"&&(!p.proposal||!Array.isArray(p.proposal.rows)||p.proposal.rows.length>24))return result(false);
    var subject=p.kind==="quote"?"Portfólio JR — solicitação de proposta":"Portfólio JR — novo contato";
    var safe={reference:p.reference,kind:p.kind,name:p.name,company:p.company,email:p.replyTo,message:p.message,proposal:p.proposal||null};
    var payload=JSON.stringify(safe),hash=Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,payload));
    lock=LockService.getScriptLock();if(!lock.tryLock(10000))return result(false);
    var base="https://firestore.googleapis.com/v1/projects/portfolio-jhonathan-ribe-3e374/databases/(default)/documents/contactRequests";
    var url=base+"/"+encodeURIComponent(p.reference),auth={Authorization:"Bearer "+ScriptApp.getOAuthToken()};
    function request(u,method,body){var opt={method:method,headers:auth,muteHttpExceptions:true};if(body){opt.contentType="application/json";opt.payload=JSON.stringify(body);}return UrlFetchApp.fetch(u,opt);}
    function field(x){if(x===null)return {nullValue:null};if(typeof x==="number")return {integerValue:String(x)};if(Array.isArray(x))return {arrayValue:{values:x.map(field)}};if(typeof x==="object"){var o={};Object.keys(x).forEach(function(k){o[k]=field(x[k]);});return {mapValue:{fields:o}};}return {stringValue:String(x)};}
    var existing=request(url,"get"),code=existing.getResponseCode();
    if(code===200){var old=JSON.parse(existing.getContentText()).fields;if(old.fingerprint.stringValue!==hash)return result(false);if(old.mailStatus.stringValue==="sent")return result(true,true);if(old.mailStatus.stringValue==="sending")return result(true,false);}
    else if(code===404){var fields={};Object.keys(safe).forEach(function(k){fields[k]=field(safe[k]);});fields.fingerprint=field(hash);fields.mailStatus=field("pending");fields.createdAt={timestampValue:new Date().toISOString()};var created=request(base+"?documentId="+encodeURIComponent(p.reference),"post",{fields:fields});if(created.getResponseCode()>=300)return result(false);}
    else return result(false);
    function setStatus(status){return request(url+"?updateMask.fieldPaths=mailStatus&updateMask.fieldPaths=updatedAt","patch",{fields:{mailStatus:field(status),updatedAt:{timestampValue:new Date().toISOString()}}}).getResponseCode()<300;}
    if(MailApp.getRemainingDailyQuota()<1)return result(true,false);
    var body="Referência: "+p.reference+"\nNome: "+p.name+"\nEmpresa: "+p.company+"\nE-mail: "+p.replyTo+"\n\n"+p.message;
    var options={to:to,subject:subject,body:body,replyTo:p.replyTo,name:"Portfólio JR"};
    try {
      if(p.kind==="quote"){var q=p.proposal;body+="\n\nEscopo: "+q.type+"\nInício desejado: "+q.start+"\nEntrega estimada: "+(q.finish||"A combinar")+"\nHoras: "+(q.hours===null?"A combinar":q.hours)+"\nInvestimento: "+(q.total===null?"A combinar":brl(q.total));options.body=body;options.attachments=[HtmlService.createHtmlOutput(proposalDocument(safe)).getAs(MimeType.PDF).setName(p.reference+".pdf")];}
    }catch(err){return result(true,false);}
    if(!setStatus("sending"))return result(true,false);
    try{MailApp.sendEmail(options);}catch(err){setStatus("pending");return result(true,false);}
    return result(true,setStatus("sent"));
  }catch(err){return result(false);}finally{if(lock)try{lock.releaseLock();}catch(ignore){}}
}
function brl(n){return "R$ "+Number(n).toFixed(2).replace(".",",").replace(/\B(?=(\d{3})+(?!\d))/g,".");}
function proposalDocument(p){
  function esc(v){return String(v===null||v===undefined?"A combinar":v).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});}
  function date(s){return s?String(s).split("-").reverse().join("/"):"A combinar";}
  var q=p.proposal,rows=q.rows.map(function(r,i){return "<tr><td>"+(i+1)+"</td><td>"+esc(r.label)+"</td><td>"+esc(r.hours)+" h</td><td>"+esc(brl(r.total))+"</td></tr>";}).join("");
  if(!rows)rows="<tr><td>1</td><td>Diagnóstico e consultoria técnica</td><td>A combinar</td><td>A combinar</td></tr>";
  return '<!doctype html><html lang="pt-BR"><head><meta charset="UTF-8"><style>@page{size:A4;margin:18mm}body{font:12px Arial,sans-serif;color:#1d2d44;line-height:1.45}header{border-bottom:3px solid #2868c7;padding:0 0 16px}h1{font-size:25px;margin:16px 0 6px}h2{font-size:15px;color:#205ba9;margin:22px 0 8px}small{color:#526781}table{width:100%;border-collapse:collapse;font-size:11px}td,th{padding:8px;text-align:left;border-bottom:1px solid #d5e0ed}th{background:#eef4fc}tr{page-break-inside:avoid}.total{background:#eaf3ff;padding:16px;margin-top:16px;page-break-inside:avoid}.total strong{font-size:23px;color:#205ba9}.message{white-space:pre-wrap;word-wrap:break-word}footer{border-top:1px solid #cbd5e1;margin-top:24px;padding-top:12px;color:#526781}</style></head><body><header><b style="font-size:20px;color:#205ba9">JR &nbsp; Jhonathan Ribeiro</b><br><small>Software &amp; AI Architect · Engenharia de produto</small></header><h1>Solicitação de proposta</h1><small>ESTIMATIVA TÉCNICO-COMERCIAL · '+esc(p.reference)+' · '+esc(Utilities.formatDate(new Date(),"America/Sao_Paulo","dd/MM/yyyy"))+'</small><h2>01 / Solicitante</h2><b>'+esc(p.name)+'</b><br>'+esc(p.company||"Empresa não informada")+'<br>'+esc(p.email)+'<h2>02 / Desafio e objetivo</h2><div class="message">'+esc(p.message)+'</div><h2>03 / Escopo técnico</h2><p>'+esc(q.type)+' · '+esc(q.level)+' · '+esc(q.modules)+' módulo(s)/fluxo(s)</p><table><thead><tr><th>#</th><th>Componente de entrega</th><th>Esforço</th><th>Investimento</th></tr></thead><tbody>'+rows+'</tbody></table><div class="total"><small>INVESTIMENTO ESTIMADO</small><br><strong>'+esc(q.total===null?"A combinar":brl(q.total))+'</strong><br>'+esc(q.hours===null?"Consultoria sob negociação":q.hours+" horas · "+(q.developmentHours!=null?(q.developmentHours+"h desenvolvimento sob medida a R$ 60/h · "+q.consultingHours+"h consultoria a R$ 130/h"+(q.packageHours?" · Pacotes de site: "+brl(q.packageTotal):"")):"R$ 130/h"))+'</div><h2>04 / Cronograma e condições</h2><p><b>Início desejado:</b> '+esc(date(q.start))+'<br><b>Entrega estimada:</b> '+esc(date(q.finish))+'<br><b>Dias úteis / corridos:</b> '+esc(q.workdays)+' / '+esc(q.calendarDays)+'<br><b>Pagamento preferido:</b> '+esc(q.payment)+'</p><p>Estimativa sem compromisso. Após o envio, será realizado contato para um alinhamento gratuito de 30 minutos, para refinar a ideia e definir preço e prazo finais. Cronograma de referência: três horas por dia útil, segunda a sexta, sem feriados. Escopo, disponibilidade e condições sujeitos a validação. Infraestrutura, licenças, serviços de terceiros e manutenção não incluídos.</p><footer>Jhonathan Ribeiro · jhonathanribeiro.github.io</footer></body></html>';
}