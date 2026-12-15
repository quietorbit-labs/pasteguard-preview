(()=>{
  // Do not redact account identifiers in sign-in forms.
  if(PasteGuardScope.isAccountPage(location))return;
  'use strict';let enabled=false,detectLikelySecrets=false,aiEnabled=false,customTerms=[],companyPolicy=null,protection;
  chrome.storage.local.get({enabled:false,detectLikelySecrets:false,aiEnabled:false,policy:PasteGuardPolicy.empty(),companyPolicy:null}).then(state=>{companyPolicy=state.companyPolicy;enabled=state.enabled===true;detectLikelySecrets=state.detectLikelySecrets===true;aiEnabled=state.aiEnabled===true;try{customTerms=PasteGuardPolicy.normalize(state.policy).terms;}catch{notice('PasteGuard private phrases could not load. Review your rules.');}}).catch(()=>{});
  chrome.storage.onChanged.addListener((changes,area)=>{if(area==='local'&&changes.companyPolicy){companyPolicy=changes.companyPolicy.newValue;protection?.resetContinuation();}if(area==='local'&&changes.policy){try{customTerms=PasteGuardPolicy.normalize(changes.policy.newValue).terms;}catch{customTerms=[];notice('PasteGuard private phrases are invalid. Review your rules.');}protection?.resetContinuation();}if(area==='local'&&changes.aiEnabled){aiEnabled=changes.aiEnabled.newValue===true;protection?.resetContinuation();}if(area==='local'&&changes.detectLikelySecrets){detectLikelySecrets=changes.detectLikelySecrets.newValue===true;protection?.resetContinuation();}if(area==='local'&&changes.enabled){enabled=changes.enabled.newValue===true;protection?.resetContinuation();if(!enabled)document.getElementById('pasteguard-notice')?.remove();}});
  function notice(message){
    document.getElementById('pasteguard-notice')?.remove();const host=document.createElement('div');host.id='pasteguard-notice';const shadow=host.attachShadow({mode:'closed'}),box=document.createElement('div');
    box.style.cssText='position:fixed;bottom:20px;right:20px;z-index:2147483647;background:#111b2b;color:#f2f5fa;border:1px solid #617087;border-radius:10px;padding:16px;max-width:320px;font:14px/1.5 system-ui;box-shadow:0 12px 48px #0006';
    const p=document.createElement('p');p.textContent=message;const button=document.createElement('button');button.textContent='Dismiss';button.onclick=()=>host.remove();box.append(p,button);shadow.append(box);(document.body||document.documentElement).append(host);
  }
  let warnedUnsupported=false;
  function unsupported(){if(window!==window.top){if(!warnedUnsupported){warnedUnsupported=true;chrome.runtime.sendMessage({type:'pasteguard-frame-unsupported'}).catch(()=>{});}return;}if(!warnedUnsupported){warnedUnsupported=true;notice('This editor does not support automatic redaction. Check text with PasteGuard before inserting it.');}}
  function reviewPaste(redacted){
    if(window!==window.top){chrome.runtime.sendMessage({type:'pasteguard-frame-review',text:redacted}).catch(()=>{});return;}
    const host=document.createElement('div'),shadow=host.attachShadow({mode:'closed'}),box=document.createElement('section');
    box.style.cssText='position:fixed;inset:10% 15%;z-index:2147483647;background:#111b2b;color:#fff;border:1px solid #617087;padding:24px;border-radius:12px;font:16px/1.5 system-ui;overflow:auto';
    const title=document.createElement('h2');title.textContent='Sensitive paste blocked';
    const help=document.createElement('p');help.textContent='This sensitive paste needs review. Copy the redacted text below, close this panel, and paste again. Review before sending.';
    const text=document.createElement('textarea');text.value=redacted;text.readOnly=true;text.style.cssText='width:100%;height:180px;color:#fff;background:#142234';
    const copy=document.createElement('button');copy.textContent='Copy redacted text';copy.onclick=async()=>{try{await navigator.clipboard.writeText(text.value);copy.textContent='Copied — close and paste again';}catch{text.focus();text.select();copy.textContent='Press Ctrl+C to copy selected text';}};
    const close=document.createElement('button');close.textContent='Close';close.onclick=()=>host.remove();box.append(title,help,text,copy,close);shadow.append(box);(document.body||document.documentElement).append(host);
  }
  chrome.runtime.onMessage.addListener((request,sender)=>{if(sender.id!==chrome.runtime.id||window!==window.top)return;if(request?.type==='pasteguard-frame-review'&&typeof request.text==='string'&&request.text.length<=250000)reviewPaste(request.text);if(request?.type==='pasteguard-frame-unsupported')unsupported();});
  protection=PasteGuardProtection.attach({window,document,onUnsupported:unsupported,onBlockedPaste:reviewPaste,isEnabled:()=>enabled||PasteGuardCompany.active(companyPolicy)?.policy.required===true,getScanOptions:()=>({detectLikelySecrets,customTerms:PasteGuardCompany.active(companyPolicy)?.policy.terms||customTerms}),isAIEnabled:()=>aiEnabled,requestAIScan:text=>chrome.runtime.sendMessage({type:'pasteguard-local-ai',text}),onRedact:findings=>notice('PasteGuard redacted '+findings.length+' detected match'+(findings.length===1?'':'es')+'. Review your text before sending.'),onError:message=>notice('PasteGuard could not check this text. '+message)});
})();

