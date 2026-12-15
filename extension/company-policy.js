(function(root){
 'use strict';const MAX_AGE=24*60*60*1000;
 function normalize(value){
  if(!value||typeof value.company!=='string'||value.company.length>80||typeof value.name!=='string'||value.name.length>80||!Number.isInteger(value.version)||value.version<1||typeof value.policy?.required!=='boolean')throw Error('Invalid company policy.');
  const p=PasteGuardPolicy.normalize({schema:'pasteguard-policy-v1',name:value.name,terms:value.policy.terms});
  return {company:value.company,name:p.name,version:value.version,policy:{terms:p.terms,required:value.policy.required},updatedAt:Date.now()};
 }
 function active(value,time=Date.now()){try{if(!Number.isFinite(value?.updatedAt)||value.updatedAt>time||time-value.updatedAt>MAX_AGE)return null;const clean=normalize(value);clean.updatedAt=value.updatedAt;return clean;}catch{return null;}}
 root.PasteGuardCompany=Object.freeze({normalize,active,MAX_AGE});
})(globalThis);
