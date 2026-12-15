(()=>{
 'use strict';let connected=null,syncing=false;
 function status(text){const node=document.getElementById('pg-extension-status');if(node)node.textContent=text;window.dispatchEvent(new Event('pasteguard-extension-status'));}
 async function sync(explicit=false){
  const node=document.getElementById('pg-company-policy');if(!node){if(explicit)status('Select a company first.');return;}
  if(syncing)return;
  try{const target=JSON.parse(node.textContent);if(!explicit&&connected!==target.company)return;syncing=true;const response=await fetch('/api/company?company='+encodeURIComponent(target.company),{credentials:'same-origin',cache:'no-store'});if(response.status===401||response.status===403){await chrome.storage.local.remove('companyPolicy');connected=null;status('Company access revoked or signed out.');return;}if(!response.ok)throw Error('Sync unavailable.');const fresh=(await response.json()).company;const policy=PasteGuardCompany.normalize({company:fresh.id,name:fresh.name,version:fresh.version,policy:fresh.policy});if(policy.company!==target.company)throw Error('Wrong company response.');await chrome.storage.local.set({companyPolicy:policy});connected=policy.company;status('Connected to '+policy.name+' · policy v'+policy.version+(policy.policy.required?' · protection required ON':''));}
  catch{status('Could not sync company rules. Check your account.');}
  finally{syncing=false;}
 }
 chrome.storage.local.get({companyPolicy:null}).then(s=>{connected=PasteGuardCompany.active(s.companyPolicy)?.company||null;sync();}).catch(()=>status('Could not load extension connection.'));
 window.addEventListener('pasteguard-connect',()=>sync(true));
 window.addEventListener('pasteguard-company-invalid',()=>{if(connected)sync();});
 const timer=setInterval(()=>sync(),15000);window.addEventListener('pagehide',()=>clearInterval(timer),{once:true});
})();
