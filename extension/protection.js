(function(root){
  'use strict';
  function attach({window:win,document:doc,isEnabled,getScanOptions=()=>({}),isAIEnabled=()=>false,requestAIScan=null,onRedact=()=>{},onError=()=>{},onUnsupported=()=>{},onBlockedPaste=()=>{}}){
    let editing=false,continuation=null,aiTimer,aiEpoch=0;
    function richModel(el){
      let text='';const spans=[],blocks=new Set(['DIV','P','LI','PRE','BLOCKQUOTE','H1','H2','H3','H4','H5','H6']);
      function add(value,from,to,node){const start=text.length;text+=value;spans.push({start,end:text.length,from,to,node});}
      function walk(parent){for(let i=0;i<parent.childNodes.length;i++){
        const node=parent.childNodes[i],from=[parent,i],to=[parent,i+1];
        if(node.nodeType===3){add(node.data.replace(/\u00a0/g,' '),[node,0],[node,node.length],node);continue;}
        if(node.nodeType!==1)continue;
        if(node.tagName==='BR'){add('\n',from,to);continue;}
        const block=blocks.has(node.tagName);
        if(block&&text&&!text.endsWith('\n'))add('\n',from,from);
        walk(node);
        if(block&&node.nextSibling&&!text.endsWith('\n'))add('\n',to,to);
      }}
      walk(el);
      const point=offset=>{for(const span of spans){if(offset<=span.end){if(span.node)return [span.node,Math.max(0,offset-span.start)];return offset<=span.start?span.from:span.to;}}return spans.at(-1)?.to||[el,0];};
      const offsetAt=(node,offset)=>{
        const probe=doc.createRange();probe.setStart(node,offset);probe.collapse(true);
        for(const span of spans){if(span.node===node)return span.start+Math.min(offset,node.length);const edge=doc.createRange();edge.setStart(...span.to);edge.collapse(true);if(probe.compareBoundaryPoints(win.Range.START_TO_START,edge)<=0)return span.start;}
        return text.length;
      };
      return {text,point,offsetAt};
    }
    function target(event){
      const origin=event.composedPath().find(n=>n instanceof win.Element);if(!origin||root.PasteGuardScope?.isPrivateField(origin))return;
      if(origin.matches('textarea,input'))return !origin.readOnly&&!origin.disabled&&(origin.matches('textarea')||['text','search','url','email','tel'].includes(origin.type))?origin:undefined;
      if(!origin.isContentEditable)return;
      let host=origin;while(host.parentElement?.isContentEditable)host=host.parentElement;
      return root.PasteGuardScope?.isPrivateField(host)?undefined:host;
    }
    function selection(el){
      if(el.matches('textarea,input'))return {text:el.value,start:el.selectionStart??el.value.length,end:el.selectionEnd??el.value.length};
      const model=richModel(el),text=model.text,s=el.getRootNode()?.getSelection?.()||win.getSelection();if(!s?.rangeCount||!el.contains(s.anchorNode)||!el.contains(s.focusNode))return {text,start:text.length,end:text.length};
      const range=s.getRangeAt(0);return {text,start:model.offsetAt(range.startContainer,range.startOffset),end:model.offsetAt(range.endContainer,range.endOffset)};
    }
    function write(el,text,caret,inputType){
      editing=true;
      let needsInputEvent=true;
      try{
        if(el.matches('textarea,input')){const proto=el.matches('textarea')?win.HTMLTextAreaElement.prototype:win.HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(proto,'value').set.call(el,text);if(el.selectionStart!==null)el.setSelectionRange(caret,caret);}
        else{
          needsInputEvent=false;
          // Replace only the changed range, leaving unrelated markup in place.
          let previous=richModel(el).text;
          const point=offset=>richModel(el).point(offset);
          const replace=(from,to,value)=>{
            const before=richModel(el).text,expected=before.slice(0,from)+value+before.slice(to),r=doc.createRange();r.setStart(...point(from));r.setEnd(...point(to));
            const sel=el.getRootNode()?.getSelection?.()||win.getSelection();sel.removeAllRanges();sel.addRange(r);
            // Native editing lets editor frameworks update their own text model
            // and undo stack. Direct DOM changes alone can be discarded by them.
            if(typeof doc.execCommand==='function'){
              doc.execCommand('insertText',false,value);
              const after=richModel(el).text;if(after===expected)return;
              if(after!==before)throw new Error('The editor changed this replacement. Review the text before sharing.');
            }
            needsInputEvent=true;r.deleteContents();if(value){const fragment=doc.createDocumentFragment();value.split('\n').forEach((line,i)=>{if(i)fragment.append(doc.createElement('br'));fragment.append(doc.createTextNode(line));});r.insertNode(fragment);}
          };
          // Existing matches are replaced independently so formatting between
          // multiple secrets survives. Then apply the pending insertion delta.
          const existing=root.PasteGuard.scan(previous,getScanOptions());
          if(existing.findings.length>100)throw new Error('Too many rich-editor matches. Use the manual checker before pasting.');
          for(const f of [...existing.findings].reverse())replace(f.start,f.end,f.replacement);
          previous=richModel(el).text;
          let left=0,right=0;
          while(left<previous.length&&left<text.length&&previous[left]===text[left])left++;
          while(right<previous.length-left&&right<text.length-left&&previous[previous.length-1-right]===text[text.length-1-right])right++;
          const inserted=text.slice(left,text.length-right);if(left!==previous.length-right||inserted)replace(left,previous.length-right,inserted);
          const sel=el.getRootNode()?.getSelection?.()||win.getSelection(),pos=point(caret),cursor=doc.createRange();cursor.setStart(...pos);cursor.collapse(true);sel.removeAllRanges();sel.addRange(cursor);
        }
        if(needsInputEvent)el.dispatchEvent(new win.InputEvent('input',{bubbles:true,composed:true,inputType:inputType||'insertText',data:null}));
      }finally{editing=false;}
    }
    function clean(el,text,caret,inputType){
      const scan=root.PasteGuard.scan(text,getScanOptions());if(!scan.findings.length)return false;
      if(el.isContentEditable&&scan.findings.length>100)throw new Error('Too many rich-editor matches. Use the manual checker before pasting.');
      let adjusted=caret;
      for(const f of scan.findings){if(caret>=f.end)adjusted+=f.replacement.length-(f.end-f.start);else if(caret>f.start)adjusted+=f.replacement.length-(caret-f.start);}
      write(el,scan.redacted,Math.max(0,Math.min(scan.redacted.length,adjusted)),inputType);onRedact(scan.findings);return true;
    }
    function before(event){
      if(!isEnabled()||editing||event.isComposing||!event.cancelable||event.inputType!=='insertText'||typeof event.data!=='string')return;
      const el=target(event);if(!el)return;if(root.PasteGuardScope?.isUnsupported(el,win)){onUnsupported();return;}
      if(el.matches("input")&&el.selectionStart===null)return;
      const s=selection(el);
      let insertion=event.data,consumed=false;
      if(continuation?.el===el&&s.start===s.end&&s.start===continuation.caret){
        let boundary=insertion.search(/[\s"'`,;<>]/);
        if(continuation.quoteDelimiter){
          boundary=-1;
          for(let i=0;i<insertion.length;i++){
            const ch=insertion[i];
            if(ch==='\n'||ch==='\r'){boundary=i;break;}
            if(continuation.escaped){continuation.escaped=false;continue;}
            if(ch==='\\'){continuation.escaped=true;continue;}
            if(ch===continuation.quoteDelimiter){boundary=i;break;}
          }
        }
        if(boundary===-1){event.preventDefault();event.stopImmediatePropagation();return;}
        if(boundary>0){insertion=insertion.slice(boundary);consumed=true;}
      }
      continuation=null;
      const candidate=s.text.slice(0,s.start)+insertion+s.text.slice(s.end),caret=s.start+insertion.length;
      try{const scan=root.PasteGuard.scan(candidate,getScanOptions());if(!scan.findings.length&&!consumed)return;event.preventDefault();event.stopImmediatePropagation();if(scan.findings.length)clean(el,candidate,caret,event.inputType);else write(el,candidate,caret,event.inputType);const current=scan.findings.find(f=>caret>f.start&&caret<=f.end);if(current){const tail=candidate.slice(current.start,caret).match(/\\+$/)?.[0].length||0;continuation={el,caret:selection(el).start,quoteDelimiter:current.quoteDelimiter,escaped:tail%2===1};}}catch(error){event.preventDefault();event.stopImmediatePropagation();onError(error.message);}
    }
    function paste(event){
      if(!isEnabled()||editing||!event.cancelable||!event.clipboardData)return;
      continuation=null;const el=target(event),text=event.clipboardData.getData('text/plain');if(!el||!text)return;
      const unsupported=root.PasteGuardScope?.isUnsupported(el,win),frameworkPaste=el.isContentEditable&&el.matches('[data-lexical-editor],[data-slate-editor],.ProseMirror');
      if(unsupported||frameworkPaste){
        try{const scan=root.PasteGuard.scan(text,getScanOptions());if(scan.findings.length){event.preventDefault();event.stopImmediatePropagation();onBlockedPaste(scan.redacted);}else if(unsupported)onUnsupported();}catch(error){event.preventDefault();event.stopImmediatePropagation();onError(error.message);}return;
      }
      const s=selection(el),candidate=s.text.slice(0,s.start)+text+s.text.slice(s.end);
      try{const scan=root.PasteGuard.scan(candidate,getScanOptions());if(!scan.findings.length)return;event.preventDefault();event.stopImmediatePropagation();clean(el,candidate,s.start+text.length,'insertFromPaste');}catch(error){event.preventDefault();event.stopImmediatePropagation();onError(error.message);}
    }
    function fallback(event){if(!isEnabled()||editing||event.isComposing)return;continuation=null;const el=target(event);if(!el)return;if(root.PasteGuardScope?.isUnsupported(el,win)){onUnsupported();return;}const s=selection(el);try{clean(el,s.text,s.start,event.inputType);}catch(error){onError(error.message);}}
    function cancelAI(){aiEpoch++;win.clearTimeout(aiTimer);}
    function scheduleAI(event){
      cancelAI();if(!requestAIScan||!isEnabled()||!isAIEnabled()||event.isComposing)return;
      const el=target(event);if(!el||root.PasteGuardScope?.isUnsupported(el,win))return;
      const stamp=aiEpoch;
      aiTimer=win.setTimeout(async()=>{
        if(!isEnabled()||!isAIEnabled()||stamp!==aiEpoch)return;
        const snapshot=selection(el).text;if(!snapshot.trim())return;
        if(snapshot.length>2000){onError('AI text limit exceeded. Shorten to 2,000 characters.');return;}
        try{
          const result=await requestAIScan(snapshot);
          if(stamp!==aiEpoch||!isEnabled()||!isAIEnabled()||selection(el).text!==snapshot||!(doc.activeElement===el||el.contains(doc.activeElement)))return;
          if(result.error)throw new Error(result.error);
          if(!Array.isArray(result.findings)||typeof result.redacted!=='string')throw new Error('Invalid AI result.');
          if(!result.findings.length)return;
          const originalCaret=selection(el).start;let caret=originalCaret;
          for(const f of result.findings){if(originalCaret>=f.end)caret+=10-(f.end-f.start);else if(originalCaret>f.start)caret+=10-(originalCaret-f.start);}
          // Do not schedule an endless scan of our own replacement event.
          write(el,result.redacted,Math.max(0,Math.min(result.redacted.length,caret)),'insertReplacementText');
          cancelAI();onRedact(result.findings);
        }catch(error){if(stamp===aiEpoch&&isEnabled()&&isAIEnabled())onError(error.message);}
      },300);
    }
    function resetContinuation(){continuation=null;cancelAI();}
    function navigation(event){if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End','PageUp','PageDown','Tab','Escape','Backspace','Delete'].includes(event.key)||event.ctrlKey||event.metaKey)resetContinuation();}
    win.addEventListener('beforeinput',before,true);win.addEventListener('paste',paste,true);win.addEventListener('input',fallback,true);win.addEventListener('input',scheduleAI,true);win.addEventListener('compositionend',fallback,true);win.addEventListener('compositionend',scheduleAI,true);win.addEventListener('keydown',navigation,true);win.addEventListener('pointerdown',resetContinuation,true);win.addEventListener('focusout',resetContinuation,true);
    const detach=()=>{cancelAI();win.removeEventListener('beforeinput',before,true);win.removeEventListener('paste',paste,true);win.removeEventListener('input',fallback,true);win.removeEventListener('input',scheduleAI,true);win.removeEventListener('compositionend',fallback,true);win.removeEventListener('compositionend',scheduleAI,true);win.removeEventListener('keydown',navigation,true);win.removeEventListener('pointerdown',resetContinuation,true);win.removeEventListener('focusout',resetContinuation,true);};
    detach.resetContinuation=resetContinuation;return detach;
  }
  root.PasteGuardProtection=Object.freeze({attach});
})(globalThis);
