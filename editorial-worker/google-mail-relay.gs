// Deploy as the owner, public web app. Only the Worker knows the shared secret.
function doPost(e) {
  function result(ok){return ContentService.createTextOutput(JSON.stringify({ok:ok})).setMimeType(ContentService.MimeType.JSON);}
  try {
    var props=PropertiesService.getScriptProperties(), secret=props.getProperty("CONTACT_SCRIPT_SECRET"), to=props.getProperty("CONTACT_TO");
    if(!secret||secret.length<32||!to||!e.postData||e.postData.contents.length>16000)return result(false);
    var p=JSON.parse(e.postData.contents);
    if(typeof p.secret!=="string"||p.secret.length>256)return result(false);
    var a=Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,p.secret),b=Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,secret),diff=0;
    for(var i=0;i<a.length;i++)diff|=a[i]^b[i];if(diff!==0)return result(false);
    if(["Portfólio JR — solicitação de proposta","Portfólio JR — novo contato"].indexOf(p.subject)<0||typeof p.body!=="string"||p.body.length>10000||typeof p.replyTo!=="string"||p.replyTo.length>180||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.replyTo)||MailApp.getRemainingDailyQuota()<1)return result(false);
    MailApp.sendEmail({to:to,subject:p.subject,body:p.body,replyTo:p.replyTo,name:"Portfólio JR"});
    return result(true);
  }catch(err){return result(false);}
}
