'use strict';
const aiToggle=document.getElementById('ai-toggle'),toggle=document.getElementById('protection-toggle'),status=document.getElementById('protection-status'),companyStatus=document.getElementById('company-status');
let settings={enabled:false,detectLikelySecrets:false,aiEnabled:false,companyPolicy:null};
function render(){
 const team=PasteGuardCompany.active(settings.companyPolicy),required=team?.policy.required===true,enabled=settings.enabled||required;
 toggle.checked=enabled;toggle.disabled=required;likelyToggle.checked=settings.detectLikelySecrets;likelyToggle.disabled=false;aiToggle.checked=settings.aiEnabled;aiToggle.disabled=false;
 status.textContent=required?'ON — requested by company policy.':enabled?'ON — redacts recognized patterns in supported fields.':'OFF — leaves new text alone.';
 if(companyStatus)companyStatus.textContent=team?'Connected to '+team.name+' · v'+team.version+'. Keep the dashboard open to sync.':settings.companyPolicy?'Company rules expired or invalid. Open the dashboard and reconnect.':'No company connected.';
}
chrome.storage.local.get(settings).then(state=>{settings=state;render();}).catch(()=>{status.textContent='Settings could not load. Protection remains off.';});
chrome.storage.onChanged.addListener((changes,area)=>{if(area!=='local')return;for(const k of Object.keys(settings))if(changes[k])settings[k]=changes[k].newValue;render();});
async function save(key,element){element.disabled=true;try{await chrome.storage.local.set({[key]:element.checked});settings[key]=element.checked;}catch{status.textContent='Could not save settings.';}finally{render();}}
toggle.addEventListener('change',()=>save('enabled',toggle));likelyToggle.addEventListener('change',()=>save('detectLikelySecrets',likelyToggle));aiToggle.addEventListener('change',()=>save('aiEnabled',aiToggle));
document.getElementById('disconnect-company')?.addEventListener('click',async()=>{if(PasteGuardCompany.active(settings.companyPolicy)?.policy.required){companyStatus.textContent='Company requests ON. Ask the owner to change policy before disconnecting.';return;}await chrome.storage.local.remove('companyPolicy');settings.companyPolicy=null;render();});

