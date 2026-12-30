import { WEAPONS_ORIGINAL, WEAPON_MESH_FILE, weaponFileForRef, originalWeaponProfile } from '../render3d/assets-weapons.js';
import { prettySkinName } from '../data/skin-names.js';
import { CHARACTER_ABILITIES, ABILITY_OBJECTS } from '../data/cast.js';
import { DEPLOYABLES } from '../data/deployables.js';
import { auWeaponFile, auDeployable, auVoice } from '../core-and-audio.js';
import { getCardStage, setCardStagePaused, setStageZoom, stageZoom, renderStage, snapshotStage, scanCardBoxes } from './card-stage.js';
import { helpTipMarkup } from '../ui/help-tip.js';
import { isNationWorld } from '../data/worlds.js';
import { ROLES } from '../data/roles.js';
import { kitText } from '../data/nation-kit.js';
import { PATTERN_VIEW_SPIN_Y } from '../render3d/pattern-motion.js';

const insEsc=value=>String(value==null?'':value).replace(/[&<>"]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[char]));
let insRoot=null;
let insStage=null;
let insPanel=null;
let insTitle=null;
let insKicker=null;
let insFire=null;
let insAuto=null;
let insPrev=null;
let insNext=null;
let insCurrent=null;
let insBound=false;

export function isInspectorOpen(){return !!(insRoot&&!insRoot.hidden);}

function insElements(){
  if(insRoot)return true;
  insRoot=document.getElementById('inspectorRoot');
  if(!insRoot)return false;
  insStage=document.getElementById('inspectorStage');
  insPanel=document.getElementById('inspectorPanel');
  insTitle=document.getElementById('inspectorTitle');
  insKicker=document.getElementById('inspectorKicker');
  insFire=document.getElementById('inspectorFire');
  insAuto=document.getElementById('inspectorAuto');
  insPrev=document.getElementById('inspectorPrev');
  insNext=document.getElementById('inspectorNext');
  return true;
}

function insViewer(){return typeof window!=='undefined'?window.__csnViewer:null;}
function insEngine(){return typeof window!=='undefined'?window.__csnCardEngine:null;}

function insWriteSpec(spec){
  insCurrent={...spec,inspect:false};
  if(insCurrent.kind==='roles')insCurrent.weapon=insCurrent.weapon?weaponFileForRef(insCurrent.weapon)||insCurrent.weapon:'';
  if(insStage)insStage.dataset.cardSpec=JSON.stringify(insCurrent);
}

function insSkinLabel(skin,index){
  const file=skin&&skin.key&&skin.key.indexOf('cast:')===0?skin.key.slice(5):skin&&skin.label;
  return prettySkinName(file,index);
}

function insWeaponOptions(current){
  if(isNationWorld())return '<optgroup label="CSN patrón"><option value="csn_m82_barrett" selected>Antimaterial Barrett M82-Air · Modelo patrón 5 estrellas · nivel 100</option></optgroup>';
  const groups=new Map();
  (insViewer()&&insViewer().getWeaponFiles()||[]).forEach(file=>{
    const cat=(WEAPONS_ORIGINAL[file]||{}).cat||'Otros';
    if(!groups.has(cat))groups.set(cat,[]);
    groups.get(cat).push(file);
  });
  const patternOption='<optgroup label="CSN patrón"><option value="csn_m82_barrett"'+(current==='csn_m82_barrett'?' selected':'')+'>Antimaterial Barrett M82-Air · Modelo patrón 5 estrellas · nivel 100</option></optgroup>';
  return '<option value="">Sin arma (solo personaje)</option>'+patternOption+[...groups.entries()].map(([cat,files])=>
    '<optgroup label="'+insEsc(cat)+'">'+files.map(file=>'<option value="'+insEsc(file)+'"'+(file===current?' selected':'')+'>'+insEsc((WEAPONS_ORIGINAL[file]||{}).name||file)+'</option>').join('')+'</optgroup>').join('');
}

function insAbilities(entry){
  const list=CHARACTER_ABILITIES[entry.name]||[];
  if(entry.pattern)return '<p class="note sub">Cuerpo patrón de Nación: sin habilidades del original.</p>';
  if(entry.own)return '<p class="note sub">Cuerpo patrón Tripo compartido en testeo: sin habilidades del original.</p>';
  if(!list.length)return '<p class="note sub">Sin habilidades legibles del original.</p>';
  return list.map(ability=>{
    const obj=ability.obj?ABILITY_OBJECTS[ability.obj]:null;
    const link=obj&&obj.model?'<button type="button" class="inspector-link" data-inspector-prop="'+insEsc(obj.model)+'">Inspeccionar desplegable: '+insEsc(obj.name||ability.n)+' →</button>':'';
    return '<div class="inspector-ability"><img src="assets/ui/ability/'+insEsc(ability.icon)+'.png" alt=""/><div><b>'+insEsc(ability.n)+'</b><small>'+insEsc(ability.d)+'</small>'+link+'</div></div>';
  }).join('');
}

function insRolePanel(spec,entry){
  const csn=!!entry.own;
  const entries=entry.skins||[];
  const labels=entries.map(insSkinLabel);
  const skinIndex=Number(spec.skinIndex)||0;
  const skinName=labels[skinIndex]||'Estándar';
  const skins='<button type="button" class="inspector-skin-step" data-inspector-skin-step="-1" aria-label="Skin anterior"'+(entries.length<2?' disabled':'')+'>‹</button>'+
    '<span class="inspector-skin-name" data-inspector-skin-name="'+skinIndex+'">'+insEsc(skinName)+'</span>'+
    '<button type="button" class="inspector-skin-step" data-inspector-skin-step="1" aria-label="Skin siguiente"'+(entries.length<2?' disabled':'')+'>›</button>';
  if(isNationWorld()){
    const roleInfo=ROLES[entry.role]||{};
    if(spec.bodyOnly)return '<div class="inspector-tags"><span class="tag">Nación</span><span class="tag">'+insEsc(entry.role||'Sin rol')+'</span></div>'+
      '<h3>Animación</h3><div class="pattern-preview-controls" role="group" aria-label="Animación del cuerpo">'+
      [['unarmed','Reposo'],['run-preview','Carrera'],['fire-preview','Tiro']].map(([key,label])=>
        '<button type="button" data-pattern-preview="'+key+'" aria-pressed="'+(key==='unarmed')+'">'+label+'</button>').join('')+'</div>'+
      '<h3>Especial del rol</h3><div class="inspector-abilities"><p class="note sub"><b>'+insEsc(kitText(roleInfo.special||''))+'</b> · '+insEsc(kitText(roleInfo.sdesc||''))+'</p></div>';
    return '<div class="inspector-tags has-help">'+helpTipMarkup('personaje: '+(entry.label||entry.name||''),(entry.bio||'')+' Cuerpo patrón de Nación en LOD alto con la Antimaterial Barrett M82-Air.')+'<span class="tag">Nación · patrón Tripo</span><span class="tag">'+insEsc(entry.role||'Sin rol')+'</span></div>'+
      '<h3>Especial del rol</h3><div class="inspector-abilities"><p class="note sub"><b>'+insEsc(kitText(roleInfo.special||''))+'</b> · '+insEsc(kitText(roleInfo.sdesc||''))+'</p></div>'+
      '<details class="nation-inspector-info"><summary>Arma de representación</summary><p class="note sub">Antimaterial Barrett M82-Air · Modelo patrón 5 estrellas · nivel 100. Las tropas de Nación comparten el cuerpo patrón en testeo.</p></details>';
  }
  const weaponBlock=''+
    '<label class="inspector-select"><span>Arma del original · '+((insViewer()&&insViewer().getWeaponFiles()||[]).length)+' disponibles</span><select data-inspector-weapon>'+insWeaponOptions(spec.weapon)+'</select></label>';
  return '<div class="inspector-tags has-help">'+helpTipMarkup('personaje: '+(entry.label||entry.name||''),(entry.bio||'')+(entry.pattern?' Cuerpo patrón de Nación en LOD alto con la Antimaterial Barrett M82-Air.':csn?' Cuerpo patrón Tripo compartido en testeo.':''))+'<span class="tag'+(csn?'':' amber')+'">'+(csn?'Nación · patrón Tripo':'Archivo original')+'</span><span class="tag">'+insEsc(entry.role||'Sin rol')+'</span></div>'+
    '<h3>Skin</h3><div class="inspector-skins">'+skins+'</div>'+weaponBlock+
    '<h3>Habilidades del original</h3><div class="inspector-abilities">'+insAbilities(entry)+'</div>';
}

function insWeaponPanel(spec){
  const info=WEAPONS_ORIGINAL[spec.file]||{};
  const csn=spec.csn||null;
  const profile=originalWeaponProfile(spec.file)||{};
  const stats=csn?'<div class="wstats"><div><b>'+insEsc(csn.dmg)+'</b><span>Daño</span></div><div><b>'+insEsc(csn.rng)+'</b><span>Casillas</span></div><div><b>'+insEsc(csn.cost)+' ⚡</b><span>Coste</span></div></div>':'';
  const data=spec.pattern?'<p class="note sub">Daño 100 · Alcance 10 · Coste 5 ⚡ · Modelo patrón 5 estrellas · nivel 100</p>':csn?stats:
    '<p class="note sub">'+insEsc((info.dims||[]).join(' × '))+' m · '+insEsc(info.verts||'?')+' vértices</p>';
  return '<div class="inspector-tags has-help">'+helpTipMarkup('arma: '+(info.name||spec.label||''),spec.pattern?'Arma patrón de Nación en LOD alto: rifle de precisión con bípode y óptica.':csn?('Ficha real: '+(csn.real||'')+' Roles: '+(csn.roles||'')+'. Modelo 3D CSN pendiente · '+(csn.note||'')):((info.note||'')+' '+(info.cat||'Arma')+' · '+(info.roles||'Sin asignación específica')+'. '+(info.uses&&info.uses.join(', ')||'Sin equivalente CSN')+'. Presentación 3D del arma de referencia'+(profile.actionLabel?' · '+profile.actionLabel:'')+'.'))+'<span class="tag'+(csn||spec.pattern?'':' amber')+'">'+(spec.pattern?'CSN patrón':csn?'CSN':'Archivo original')+'</span><span class="tag">'+insEsc(info.cat||(csn&&csn.cat)||'Francotirador')+'</span></div>'+data;
}

function insGlbPanel(spec){
  return '<div class="inspector-tags has-help">'+helpTipMarkup('modelo competitivo',(spec.label||'Modelo competitivo')+'. Modelo: '+(spec.glbUrl||'sin cargar')+'.')+'<span class="tag amber">Competitivo</span><span class="tag">.glb</span></div>';
}

function insPropPanel(spec){
  const prop=DEPLOYABLES.find(item=>item.key===spec.key)||{};
  return '<div class="inspector-tags has-help">'+helpTipMarkup('desplegable: '+(prop.label||spec.label||''),(prop.note||prop.label||spec.label||'')+' Malla '+(prop.file||'')+' · Textura '+(prop.tex||'')+'.')+'<span class="tag amber">Archivo original</span><span class="tag">Objeto desplegable</span></div>';
}

function insRenderPanel(){
  if(!insPanel||!insCurrent)return;
  const viewer=insViewer();
  const entry=insCurrent.kind==='roles'&&viewer?viewer.getEntry(insCurrent.key):null;
  insKicker.textContent=insCurrent.kind==='roles'?'Personaje':insCurrent.kind==='props'?'Desplegable':insCurrent.kind==='glb'?'Laboratorio .glb':'Arma';
  insTitle.textContent=entry?entry.label:insCurrent.label||'Modelo 3D';
  insPanel.innerHTML=entry?insRolePanel(insCurrent,entry):insCurrent.kind==='glb'?insGlbPanel(insCurrent):insCurrent.kind==='props'?insPropPanel(insCurrent):insWeaponPanel(insCurrent);
  insPanel.querySelectorAll('[data-pattern-preview]').forEach(button=>{button.onclick=()=>{
    if(!viewer||!viewer.state)return;
    viewer.state.patternPreview=button.dataset.patternPreview;
    viewer.state.patternPreviewStart=performance.now()/1000;
    insPanel.querySelectorAll('[data-pattern-preview]').forEach(item=>item.setAttribute('aria-pressed',String(item===button)));
  };});
  const oldLab=insPanel.querySelector('.glb-lab');if(oldLab)oldLab.remove();
  if(insCurrent.kind==='glb'&&window.__csnGlbLab&&window.__csnGlbLab.mount)window.__csnGlbLab.mount(insPanel,{kind:insCurrent.labKind||'chars',url:insCurrent.glbUrl,label:insCurrent.label});
  insPanel.querySelectorAll('[data-inspector-skin-step]').forEach(button=>{button.onclick=()=>{
    const entry=viewer&&insCurrent.kind==='roles'?viewer.getEntry(insCurrent.key):null;
    const count=entry&&entry.skins?entry.skins.length:0;
    if(count<2)return;
    const step=+button.dataset.inspectorSkinStep;
    const skinIndex=((Number(insCurrent.skinIndex)||0)+step+count)%count;
    const spec={...insCurrent,skinIndex};
    insWriteSpec(spec);
    if(insEngine()&&insStage)insEngine().activate(insStage,spec);
    insRenderPanel();
  };});
  const weaponSelect=insPanel.querySelector('[data-inspector-weapon]');
  if(weaponSelect)weaponSelect.onchange=()=>{
    const spec={...insCurrent,weapon:weaponSelect.value};
    insWriteSpec(spec);
    if(insEngine()&&insStage)insEngine().activate(insStage,spec);
    insUpdateFire();
  };
  insPanel.querySelectorAll('[data-inspector-prop]').forEach(button=>{button.onclick=()=>{closeInspector();if(window.openDeployable3D)window.openDeployable3D(button.dataset.inspectorProp);};});
  insUpdateFire();
}

function insUpdateFire(){
  if(!insFire||!insCurrent)return;
  insFire.disabled=false;
  const viewer=insViewer();
  if(insCurrent.kind==='glb'){
    insFire.hidden=false;
    insFire.textContent='▶ Probar animación de disparo';
    insFire.onclick=()=>{if(window.__csnGlbLab&&window.__csnGlbLab.play)window.__csnGlbLab.play('fire');};
    return;
  }
  if(insCurrent.kind==='roles'){
    const entry=viewer&&viewer.getEntry(insCurrent.key);
    const file=weaponFileForRef(insCurrent.weapon||'');
    const profile=file&&originalWeaponProfile(file);
    insFire.hidden=false;
    if(insCurrent.bodyOnly){insFire.hidden=true;insFire.onclick=null;return;}
    if(isNationWorld()){
      insFire.textContent='▶ Probar disparo patrón';
      insFire.onclick=()=>{if(viewer&&viewer.fire){const label=insFire.textContent;insFire.textContent='▶ Reproduciendo…';setTimeout(()=>{insFire.textContent=label;},900);viewer.fire({...insCurrent,weapon:'csn_m82_barrett'});}};
      return;
    }
    if(!file){insFire.disabled=true;insFire.textContent='Elige un arma para probar disparo';insFire.onclick=null;return;}
    insFire.textContent='▶ '+(profile&&profile.actionLabel||'Probar disparo');
    insFire.onclick=()=>{if(viewer&&viewer.fire){const label=insFire.textContent;insFire.textContent='▶ Reproduciendo…';setTimeout(()=>{insFire.textContent=label;},900);viewer.fire(insCurrent);}};
    return;
  }
  if(insCurrent.kind==='weapons'){
    if(insCurrent.csn||insCurrent.pattern){insFire.hidden=true;return;}
    insFire.hidden=false;insFire.textContent='Escuchar sonido original';
    insFire.onclick=()=>auWeaponFile(weaponFileForRef(insCurrent.weapon||insCurrent.file)||insCurrent.file);
    return;
  }
  if(insCurrent.kind==='props'){
    const prop=DEPLOYABLES.find(item=>item.key===insCurrent.key);
    if(!prop||!prop.sfx){insFire.hidden=true;return;}
    insFire.hidden=false;insFire.textContent='Escuchar sonido del desplegable';
    insFire.onclick=()=>auDeployable(insCurrent.key);
    return;
  }
  insFire.hidden=true;
}

function insNavEntries(){
  const viewer=insViewer();
  if(!viewer||!insCurrent)return [];
  if(insCurrent.bodyOnly)return [];
  if(insCurrent.kind==='roles')return (viewer.getRoster()||[]).filter(entry=>!isNationWorld()||entry.own).map(entry=>({
    kind:'roles',key:entry.key,skinIndex:0,weapon:'',
    file:entry.file||'',label:entry.label
  }));
  if(insCurrent.kind==='weapons'&&isNationWorld())return [{kind:'weapons',key:'csn_m82_barrett',file:'csn_m82_barrett',weapon:'csn_m82_barrett',label:'Antimaterial Barrett M82-Air',pattern:true}];
  if(insCurrent.kind==='weapons')return (viewer.getWeaponFiles()||[]).map(file=>({
    kind:'weapons',key:file,file,weapon:file,label:(WEAPONS_ORIGINAL[file]||{}).name||file
  }));
  if(insCurrent.kind==='props')return isNationWorld()?[]:DEPLOYABLES.map(prop=>({...prop,kind:'props',key:prop.key}));
  return [];
}

async function insOpen(spec){return openInspector(spec);}

function insNavigate(delta){
  if(!insCurrent||insCurrent.kind==='glb')return;
  const entries=insNavEntries();
  if(entries.length<2)return;
  const index=entries.findIndex(entry=>entry.key===insCurrent.key);
  const next=index<0?0:(index+delta+entries.length)%entries.length;
  insOpen(entries[next]);
}

function insBindDrag(){
  if(!insStage||insStage.dataset.csnDragBound==='1')return;
  insStage.dataset.csnDragBound='1';
  let drag=null,dragVel=0;
  const state=()=>insViewer()&&insViewer().state;
  insStage.addEventListener('pointerdown',event=>{
    if(event.button!==undefined&&event.button!==0)return;
    if(!getCardStage())return;
    drag={x:event.clientX,y:event.clientY,t:event.timeStamp};
    if(state()){state().drag=drag;state().dragVel=0;}
    try{insStage.setPointerCapture(event.pointerId);}catch(error){}
  });
  insStage.addEventListener('pointermove',event=>{
    if(!drag)return;
    const stage=getCardStage();if(!stage)return;
    const dx=event.clientX-drag.x,dy=event.clientY-drag.y;
    const dt=Math.max(0.008,Math.min(0.05,(event.timeStamp-drag.t)/1000));
    drag={x:event.clientX,y:event.clientY,t:event.timeStamp};
    stage.spin.rotation.y+=dx*0.008;
    stage.spin.rotation.x=Math.max(-0.65,Math.min(0.65,stage.spin.rotation.x+dy*0.006));
    dragVel=Math.max(-3,Math.min(3,dx*0.008/dt));
    if(state()){state().drag=drag;state().dragVel=dragVel;}
    renderStage();
  });
  const end=()=>{if(!drag)return;drag=null;if(state()){state().drag=null;state().dragVel=dragVel;}snapshotStage();};
  insStage.addEventListener('pointerup',end);
  insStage.addEventListener('pointercancel',end);
  insStage.addEventListener('wheel',event=>{
    event.preventDefault();
    setStageZoom(stageZoom()+(event.deltaY<0?0.12:-0.12));
    renderStage();
  },{passive:false});
}

function insBind(){
  if(insBound)return;
  insBound=true;
  insBindDrag();
  const close=document.getElementById('inspectorClose');
  if(close)close.onclick=closeInspector;
  const backdrop=insRoot.querySelector('[data-inspector-close]');
  if(backdrop)backdrop.onclick=closeInspector;
  document.addEventListener('keydown',event=>{
    if(!isInspectorOpen())return;
    const tag=event.target&&event.target.tagName;
    if(tag==='INPUT'||tag==='TEXTAREA'||tag==='SELECT')return;
    if(event.key==='Escape')closeInspector();
    else if(event.key==='ArrowLeft'){event.preventDefault();insNavigate(-1);}
    else if(event.key==='ArrowRight'){event.preventDefault();insNavigate(1);}
  });
  document.querySelectorAll('[data-inspector-zoom]').forEach(button=>{button.onclick=()=>{setStageZoom(stageZoom()+(+button.dataset.inspectorZoom||0),false);renderStage();};});
  const reset=document.getElementById('inspectorReset');
  if(reset)reset.onclick=()=>{const stage=getCardStage();if(stage)stage.spin.rotation.set(0,insCurrent&&insCurrent.pattern?PATTERN_VIEW_SPIN_Y:-0.55,0);setStageZoom(1,false);renderStage();};
  if(insAuto)insAuto.onclick=()=>{
    const viewer=insViewer();const next=!(viewer&&viewer.state&&viewer.state.inspectorAutoSpin);
    if(viewer&&viewer.state)viewer.state.inspectorAutoSpin=next;
    insAuto.setAttribute('aria-pressed',next?'true':'false');
    insAuto.classList.toggle('on',next);
  };
  if(insPrev)insPrev.onclick=()=>insNavigate(-1);
  if(insNext)insNext.onclick=()=>insNavigate(1);
}

export async function openInspector(spec){
  if(!insElements()||!spec||typeof spec!=='object'||!['roles','weapons','props','glb'].includes(spec.kind))return false;
  if(isNationWorld()){
    if(spec.kind==='props')return false;
    if(spec.kind==='weapons'&&!spec.pattern&&spec.file!=='csn_m82_barrett'&&spec.key!=='csn_m82_barrett'&&!spec.csn)return false;
    if(spec.kind==='roles'){
      const viewer0=insViewer();
      const entry0=viewer0&&viewer0.getEntry?viewer0.getEntry(spec.key):null;
      if(!entry0||!entry0.own)return false;
      spec={...spec,weapon:spec.bodyOnly?'':'csn_m82_barrett',skinIndex:0};
    }
  }
  insBind();
  setCardStagePaused(true);
  const viewer=insViewer();
  if(viewer&&viewer.state){viewer.state.inspectorOpen=true;viewer.state.inspectorAutoSpin=false;
    viewer.state.patternPreview='unarmed';viewer.state.patternPreviewStart=performance.now()/1000;}
  if(insAuto){insAuto.setAttribute('aria-pressed','false');insAuto.classList.remove('on');}
  insRoot.hidden=false;
  document.body.classList.add('inspector-open');
  insWriteSpec({...spec});
  insRenderPanel();
  scanCardBoxes(insRoot);
  const engine=insEngine();
  if(insStage)insStage.setAttribute('aria-busy','true');
  if(engine&&insStage)await engine.activate(insStage,insCurrent);
  if(insStage)insStage.removeAttribute('aria-busy');
  if(!isInspectorOpen()||!insCurrent||insCurrent.key!==spec.key)return false;
  if(spec.kind==='weapons'&&spec.pattern){setStageZoom(1.35,false);renderStage();}
  insRenderPanel();
  const navCount=insNavEntries().length;
  if(insPrev)insPrev.hidden=navCount<2;
  if(insNext)insNext.hidden=insPrev.hidden;
  renderStage();
  return true;
}

export function closeInspector(){
  if(!isInspectorOpen())return;
  const restoreTroops=!!(insCurrent&&insCurrent.bodyOnly);
  insRoot.hidden=true;
  document.body.classList.remove('inspector-open');
  const viewer=insViewer();
  if(viewer&&viewer.state){viewer.state.inspectorOpen=false;viewer.state.inspectorAutoSpin=false;}
  if(viewer&&viewer.unmount)viewer.unmount();
  setStageZoom(1,false);
  setCardStagePaused(false);
  scanCardBoxes();
  if(restoreTroops&&document.getElementById('scr-viewer')?.classList.contains('on'))window.__csnTroopCards?.render();
}

if(typeof window!=='undefined')window.__csnInspector={open:openInspector,close:closeInspector,isOpen:isInspectorOpen,zoom:()=>stageZoom()};
