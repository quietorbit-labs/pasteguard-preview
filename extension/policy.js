(function(root){
 'use strict';
 const MAX_TERMS=32,MAX_LENGTH=128,MAX_FILE_BYTES=16000;
 function normalize(input){
  if(!input||typeof input!=='object'||Array.isArray(input)||input.schema!=='pasteguard-policy-v1')throw new Error('Choose a PasteGuard policy file.');
  if(Object.keys(input).some(k=>!['schema','name','terms'].includes(k)))throw new Error('Policy contains unsupported fields.');
  if(typeof input.name!=='string'||input.name.trim().length<1||input.name.length>80)throw new Error('Use a policy name from 1 to 80 characters.');
  if(!Array.isArray(input.terms)||input.terms.length>MAX_TERMS)throw new Error('Use at most 32 private phrases.');
  const terms=[];
  for(const raw of input.terms){
   if(typeof raw!=='string')throw new Error('Each phrase must be text.');
   const value=raw.trim();
   if(value.length<3||value.length>MAX_LENGTH||/[\r\n\x00-\x1f\x7f]/.test(value)||value.includes('[REDACTED]'))throw new Error('Each phrase must be 3–128 characters on one line.');
   if(!terms.includes(value))terms.push(value);
  }
  return {schema:'pasteguard-policy-v1',name:input.name.trim(),terms};
 }
 function parse(text){if(typeof text!=='string'||new TextEncoder().encode(text).length>MAX_FILE_BYTES)throw new Error('Policy file is too large (16 KB maximum).');return normalize(JSON.parse(text));}
 const empty=()=>({schema:'pasteguard-policy-v1',name:'My local policy',terms:[]});
 root.PasteGuardPolicy=Object.freeze({normalize,parse,empty,MAX_TERMS,MAX_LENGTH,MAX_FILE_BYTES});
})(globalThis);
