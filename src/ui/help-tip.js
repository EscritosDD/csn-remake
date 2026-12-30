const helpEsc=value=>String(value==null?'':value)
  .replace(/[&<>"]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[char]));
let helpSeq=0;

export function helpTipMarkup(label,text,opts){
  const o=opts||{};
  helpSeq+=1;
  const id=o.id||('helpBanner'+helpSeq);
  const cls='help-tip-wrap'+(o.inline?' help-tip-inline':'');
  return '<span class="'+cls+'">'+
    '<button type="button" class="help-tip" aria-label="Ayuda: '+helpEsc(label)+'" '+
    'aria-expanded="false" aria-controls="'+helpEsc(id)+'">?</button>'+
    '<span class="help-banner" id="'+helpEsc(id)+'" role="tooltip" hidden>'+helpEsc(text)+'</span>'+
    '</span>';
}

function helpParts(wrap){
  if(!wrap||!wrap.querySelector)return {};
  return {button:wrap.querySelector('.help-tip'),banner:wrap.querySelector('.help-banner')};
}

function positionHelpBanner(wrap){
  const {button,banner}=helpParts(wrap);
  if(!button||!banner||typeof window==='undefined'||!button.getBoundingClientRect)return;
  const rect=button.getBoundingClientRect();
  const width=Math.min(340,window.innerWidth-32);
  banner.style.width=width+'px';
  const left=Math.max(16,Math.min(rect.right-width,window.innerWidth-width-16));
  banner.style.left=left+'px';
  const height=banner.offsetHeight||120;
  const below=rect.bottom+8;
  banner.style.top=(below+height<=window.innerHeight-16?below:Math.max(16,rect.top-height-8))+'px';
}

export function openHelpTip(wrap,pinned){
  const {button,banner}=helpParts(wrap);
  if(!button||!banner)return false;
  if(pinned)wrap.dataset.helpPinned='1';
  wrap.dataset.helpOpen='1';
  banner.hidden=false;
  button.setAttribute('aria-expanded','true');
  positionHelpBanner(wrap);
  return true;
}

export function closeHelpTip(wrap){
  const {button,banner}=helpParts(wrap);
  if(!button||!banner)return false;
  delete wrap.dataset.helpOpen;
  delete wrap.dataset.helpPinned;
  banner.hidden=true;
  button.setAttribute('aria-expanded','false');
  return true;
}

export function closeAllHelpTips(root,except){
  const scope=root&&root.querySelectorAll?root:(typeof document!=='undefined'?document:null);
  if(!scope)return 0;
  let closed=0;
  scope.querySelectorAll('.help-tip-wrap').forEach(wrap=>{
    if(wrap!==except&&wrap.dataset.helpOpen==='1'&&closeHelpTip(wrap))closed+=1;
  });
  return closed;
}

function helpWrapOf(target){
  return target&&target.closest?target.closest('.help-tip-wrap'):null;
}

export function installHelpTips(root){
  const doc=root||(typeof document!=='undefined'?document:null);
  if(!doc||doc.__csnHelpTipsInstalled)return false;
  doc.__csnHelpTipsInstalled=true;
  doc.addEventListener('mouseover',event=>{
    const wrap=helpWrapOf(event.target);
    if(wrap&&wrap.dataset.helpOpen!=='1'){closeAllHelpTips(doc,wrap);openHelpTip(wrap,false);}
  });
  doc.addEventListener('mouseout',event=>{
    const wrap=helpWrapOf(event.target);
    if(!wrap||wrap.dataset.helpPinned==='1')return;
    if(event.relatedTarget&&wrap.contains&&wrap.contains(event.relatedTarget))return;
    if(doc.activeElement&&wrap.contains&&wrap.contains(doc.activeElement))return;
    closeHelpTip(wrap);
  });
  doc.addEventListener('focusin',event=>{
    const wrap=helpWrapOf(event.target);
    if(wrap){closeAllHelpTips(doc,wrap);openHelpTip(wrap,false);}
  });
  doc.addEventListener('focusout',event=>{
    const wrap=helpWrapOf(event.target);
    if(!wrap||wrap.dataset.helpPinned==='1')return;
    if(event.relatedTarget&&wrap.contains&&wrap.contains(event.relatedTarget))return;
    closeHelpTip(wrap);
  });
  doc.addEventListener('click',event=>{
    const wrap=helpWrapOf(event.target);
    if(!wrap){closeAllHelpTips(doc,null);return;}
    const {button}=helpParts(wrap);
    if(event.target!==button&&!(button.contains&&button.contains(event.target)))return;
    if(wrap.dataset.helpPinned==='1'){closeHelpTip(wrap);return;}
    closeAllHelpTips(doc,wrap);
    openHelpTip(wrap,true);
  });
  doc.addEventListener('keydown',event=>{
    if(event.key!=='Escape')return;
    const wrap=helpWrapOf(event.target);
    closeAllHelpTips(doc,null);
    if(wrap){
      const {button}=helpParts(wrap);
      if(button&&button.focus)button.focus();
    }
  });
  if(typeof window!=='undefined'&&window.addEventListener){
    window.addEventListener('resize',()=>closeAllHelpTips(doc,null),{passive:true});
  }
  /* El banner es fijo: al desplazar la página o un contenedor quedaría
     flotando lejos de su «?». Se cierra, salvo scroll dentro del banner. */
  doc.addEventListener('scroll',event=>{
    const target=event&&event.target;
    if(target&&target.classList&&target.classList.contains('help-banner'))return;
    closeAllHelpTips(doc,null);
  },{passive:true,capture:true});
  return true;
}
