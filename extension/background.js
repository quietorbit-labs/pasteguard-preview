'use strict';
importScripts('policy.js','company-policy.js');
chrome.runtime.onMessage.addListener((request,sender,reply)=>{
  if(sender.id!==chrome.runtime.id)return;
  if(request?.type==='pasteguard-frame-review'||request?.type==='pasteguard-frame-unsupported'){
    let origin;try{origin=new URL(sender.origin||sender.url).origin;}catch{return;}
    if(!/^https?:\/\//.test(origin)||!sender.tab||!Number.isInteger(sender.frameId)||sender.frameId<=0)return;
    if(request.type==='pasteguard-frame-review'&&(typeof request.text!=='string'||request.text.length>250000))return;
    const message={type:request.type,text:request.type==='pasteguard-frame-review'?request.text:undefined};
    chrome.tabs.sendMessage(sender.tab.id,message,{frameId:0}).then(()=>reply({ok:true})).catch(()=>reply({error:'Open PasteGuard and check the text manually.'}));
    return true;
  }
  if(request?.type!=='pasteguard-local-ai')return;
  let origin;try{origin=new URL(sender.origin || sender.url).origin;}catch{return;}
  if(!/^https?:\/\//.test(origin)||typeof request.text!=='string'||request.text.length>2000){reply({error:'Unsupported AI request.'});return;}
  (async()=>{
    try{
      const state=await chrome.storage.local.get({enabled:false,aiEnabled:false,companyPolicy:null});
      if(!(state.enabled||PasteGuardCompany.active(state.companyPolicy)?.policy.required===true)||!state.aiEnabled){reply({error:'Local AI is OFF.'});return;}
      const response=await fetch('http://127.0.0.1:4322/scan',{method:'POST',headers:{'Content-Type':'application/json','X-PasteGuard':'local-test'},body:JSON.stringify({text:request.text}),signal:AbortSignal.timeout(5000)});
      if(!response.ok){reply({error:'Local AI rejected this scan. Shorten the text.'});return;}
      reply(await response.json());
    }catch{reply({error:'Local AI unavailable. Start the local AI program. Pattern protection remains active.'});}
  })();
  return true;
});
