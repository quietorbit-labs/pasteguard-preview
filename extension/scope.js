(function(root){
  'use strict';
  const accountPath=/(?:^|\/)(?:login|log-in|signin|sign-in|signup|sign-up|auth|oauth|accounts|checkout|payment|billing)(?:\/|$)/i;
  const privatePurpose=/^(?:username|current-password|new-password|one-time-code|cc-.+)$/i;
  function isAccountPage(location){return accountPath.test(location.pathname||'')||/^(?:accounts|login|signin|auth)\./i.test(location.hostname||'');}
  function isPrivateField(el){
    if(el.readOnly||el.disabled||el.closest?.('[data-pasteguard-ignore]'))return true;
    const autocomplete=(el.getAttribute?.('autocomplete')||'').split(/\s+/);
    if(autocomplete.some(x=>privatePurpose.test(x)))return true;
    return Boolean(el.form?.querySelector('input[type="password"]'));
  }
  function isUnsupported(el,win){
    if(el.closest?.('.monaco-editor,.CodeMirror,.cm-editor,.kix-appview,.ace_editor'))return true;
    try{if(win.frameElement?.matches('.docs-texteventtarget-iframe'))return true;}catch{}
    // Hidden event sinks do not represent the document's actual text model.
    const style=win.getComputedStyle?.(el);
    return Boolean(el.isContentEditable&&style&&(style.opacity==='0'||style.visibility==='hidden'||style.display==='none'));
  }
  root.PasteGuardScope=Object.freeze({isAccountPage,isPrivateField,isUnsupported});
})(globalThis);
