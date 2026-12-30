import { armaPropiaArtInfo } from '../data/armas-propias.js';
import { nationLoadoutSet, nationLoadoutWeapon } from '../data/nation-weapons.js';
import { auNationWeapon } from '../audio/sound.js';
import { weaponProgressInfo } from '../game/weapon-progress.js';
import {
  weaponDevApply, weaponDevBackup, weaponDevPreviewInfo, weaponDevPreviewInit,
  weaponDevPreviewSet, weaponDevRevert, weaponDevTierLabel
} from '../game/weapon-dev.js';
import { closeModal, showModal } from '../game/turn.js';
import { scanCardBoxes } from '../viewer/card-stage.js';
import { toast } from './ui-shell.js';
import { weaponFunctionTagMarkup } from './weapon-identity-ui.js';
import { helpTipMarkup } from './help-tip.js';

const wdEsc=value=>String(value==null?'':value).replace(/[&<>"]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[char]));
const wdSpecAttr=spec=>'data-card-spec=\''+JSON.stringify(spec).replace(/'/g,'&#39;')+'\'';

function wdRealLine(info){
  return 'Tu registro: '+(info.owned?'registrada':'sin registrar')+' · '+info.tierLabel+
    ' · Nv. '+info.level+' · '+info.title+
    (info.xpToNext===null?' · nivel máximo':'' )+'.';
}
function wdStateLine(view){
  return 'Vista: peldaño '+(view.tierIndex+1)+' de '+view.tierCount+' · '+view.tierLabel+
    ' · Nv. '+view.level+' · '+view.levelTitle+' · bonus +'+Math.round(view.bonus*100)+' %.';
}
function wdTierOptions(selected){
  let html='';
  for(let tier=0;tier<16;tier++){
    html+='<option value="'+tier+'"'+(tier===selected?' selected':'')+'>'+
      (tier+1)+'/16 · '+wdEsc(weaponDevTierLabel(tier))+'</option>';
  }
  return html;
}

export function ownWeaponDetailMarkup(weapon,preview){
  const info=weaponProgressInfo(weapon.id);
  const view=weaponDevPreviewInfo(preview||weaponDevPreviewInit(weapon.id));
  const art=armaPropiaArtInfo(weapon.id,view.tierIndex);
  const backup=weaponDevBackup(weapon.id);
  const isBarrett=weapon.id==='csn_m82_barrett';
  const help=weapon.desc+' El nivel sube con turnos activos con el arma equipada contra la IA; la estrella, con tecnologías duplicadas de paquetes.'+
    (isBarrett?' El modelo 3D es la Antimaterial Barrett M82-Air del patrón Tripo, en LOD alto, representada a 5 estrellas y nivel 100; tu registro guardado es el de la línea «Tu registro» y el arte 2D cambia con el peldaño que explores. El visor 3D va plegado tras su banner para no compactarse con el arte 2D.':'');
  return '<section class="own-weapon-detail metal-'+wdEsc(view.metal)+' has-help" data-weapon-detail-root aria-label="Detalle de '+wdEsc(weapon.name)+'">'+
    helpTipMarkup('arma: '+weapon.name,help)+
    '<p class="pack-kicker">'+wdEsc(weapon.role)+' · '+wdEsc(weapon.slot)+' · '+wdEsc(weapon.cat)+'</p>'+
    '<h2>'+wdEsc(weapon.name)+'</h2>'+weaponFunctionTagMarkup(weapon.id)+
    '<figure class="own-weapon-detail-art"><img data-wd-art src="'+wdEsc(art.path)+'" alt="Arte grande de '+wdEsc(weapon.name)+' en '+wdEsc(view.tierLabel)+'"/>'+
    '<figcaption><b data-wd-tierlabel>'+wdEsc(view.tierLabel)+'</b> <span data-wd-artnote'+(art.hasTierArt?' hidden':'')+'>· arte estándar, sin skin de este peldaño</span></figcaption></figure>'+
    (isBarrett?'<button type="button" class="weapon-3d-banner" data-wd-3d-banner aria-expanded="false"><span>Visor 3D · Modelo patrón 5 estrellas · nivel 100</span><b>Abrir</b></button>'+
      '<div class="weapon-3d-slot" data-wd-3d-slot hidden></div>':'')+
    '<div class="wstats own-weapon-stats"><div><b>'+weapon.dmg+'</b><span>Daño</span></div><div><b>'+weapon.rng+'</b><span>Alcance</span></div><div><b>'+weapon.cost+' ⚡</b><span>Coste</span></div><div><b data-wd-bonus>+'+Math.round(view.bonus*100)+' %</b><span>Bonus</span></div></div>'+
    '<p class="own-weapon-real" data-wd-real>'+wdEsc(wdRealLine(info))+'</p>'+
    '<div class="own-weapon-dev has-help">'+
    helpTipMarkup('desarrollo: vista previa','Herramienta de testeo. Explorar peldaños y niveles solo cambia esta vista y su arte 2D: tu nivel y tu estrella guardados no se tocan. «Aplicar a mi colección» sí escribe ese peldaño y nivel en tu registro, guardando antes una copia del registro anterior para poder revertirlo con «Revertir al registro anterior», también tras cerrar y volver. Solo puede haber un cambio de desarrollo sin revertir. Si juegas partidas entre aplicar y revertir, revertir restaura la copia y descarta lo ganado con esa arma desde la aplicación.')+
    '<h3>Desarrollo · vista previa</h3>'+
    '<p class="own-weapon-dev-note" data-wd-note>Solo vista previa: tu registro no cambia hasta aplicar.</p>'+
    '<div class="own-weapon-dev-row"><span class="own-weapon-dev-label">Peldaño</span>'+
    '<button type="button" class="own-weapon-dev-step" data-wd-tier-step="-1" aria-label="Peldaño anterior">◀</button>'+
    '<select class="own-weapon-dev-select" data-wd-tier aria-label="Peldaño de estrella y metal">'+wdTierOptions(view.tierIndex)+'</select>'+
    '<button type="button" class="own-weapon-dev-step" data-wd-tier-step="1" aria-label="Peldaño siguiente">▶</button></div>'+
    '<div class="own-weapon-dev-row"><label class="own-weapon-dev-label" for="wdLevelRange">Nivel</label>'+
    '<button type="button" class="own-weapon-dev-step" data-wd-level-step="-1" aria-label="Nivel anterior">◀</button>'+
    '<input type="range" class="own-weapon-dev-range" id="wdLevelRange" data-wd-level min="'+view.levelMin+'" max="'+view.levelMax+'" step="1" value="'+view.level+'"/>'+
    '<input type="number" class="own-weapon-dev-number" data-wd-level-num min="'+view.levelMin+'" max="'+view.levelMax+'" step="1" value="'+view.level+'" aria-label="Nivel exacto, de 1 a 100"/>'+
    '<button type="button" class="own-weapon-dev-step" data-wd-level-step="1" aria-label="Nivel siguiente">▶</button></div>'+
    '<p class="own-weapon-dev-state" aria-live="polite" data-wd-state>'+wdEsc(wdStateLine(view))+'</p>'+
    '<div class="own-weapon-dev-actions">'+
    '<button type="button" class="btn ghost" data-wd-apply'+(view.differs||!info.owned?'':' disabled')+'>Aplicar a mi colección</button>'+
    '<button type="button" class="btn ghost" data-wd-revert'+(backup?'':' hidden')+'>Revertir al registro anterior</button>'+
    '<button type="button" class="btn ghost" data-wd-reset>Mi registro</button>'+
    '</div></div>'+
    '<div class="pack-actions">'+
    '<button type="button" class="btn ghost pack-btn" data-wd-equip>'+(nationLoadoutWeapon('A',weapon.role)===weapon.id?'Equipada en tu escuadra':'Equipar en mi escuadra')+'</button>'+
    '<button type="button" class="btn ghost pack-btn" data-wd-sound>Escuchar sonido</button>'+
    '<button type="button" class="btn primary pack-main-btn" id="ownWeaponDetailClose">Volver a la colección</button>'+
    '</div></section>';
}

export function openOwnWeaponDetail(weapon,onChange){
  if(!weapon)return false;
  let preview=weaponDevPreviewInit(weapon.id);
  showModal(ownWeaponDetailMarkup(weapon,preview));
  const root=document.querySelector('[data-weapon-detail-root]');
  if(!root)return false;
  if(typeof scanCardBoxes==='function')scanCardBoxes(document.getElementById('modalBox')||root);
  const q=sel=>root.querySelector(sel);
  const banner3d=q('[data-wd-3d-banner]');
  if(banner3d)banner3d.onclick=()=>{
    const slot=q('[data-wd-3d-slot]');
    if(!slot)return;
    const open=slot.hidden;
    if(open&&!slot.firstChild){
      slot.innerHTML='<div class="card-3d-box own-weapon-3d" '+wdSpecAttr({kind:'weapons',key:weapon.id,file:weapon.id,label:'Antimaterial Barrett M82-Air · Modelo patrón 5 estrellas · nivel 100',pattern:true,inspect:true})+' aria-label="Modelo 3D de la Antimaterial Barrett M82-Air"><img class="card-3d-thumb is-loading" alt="" hidden/><span class="card-3d-badge">3D</span></div>'+
        '<p class="own-weapon-3d-note">Modelo patrón 5 estrellas · nivel 100 · toca para ampliar y girar</p>';
    }
    slot.hidden=!open;
    banner3d.setAttribute('aria-expanded',String(open));
    banner3d.querySelector('b').textContent=open?'Cerrar':'Abrir';
    if(open&&typeof scanCardBoxes==='function')scanCardBoxes(root);
  };
  const note=q('[data-wd-note]');
  let applied=false;
  function update(){
    const view=weaponDevPreviewInfo(preview);
    const info=weaponProgressInfo(weapon.id);
    const art=armaPropiaArtInfo(weapon.id,view.tierIndex);
    root.className='own-weapon-detail metal-'+view.metal+' has-help';
    const img=q('[data-wd-art]');
    img.src=art.path;
    img.alt='Arte grande de '+weapon.name+' en '+view.tierLabel;
    q('[data-wd-tierlabel]').textContent=view.tierLabel;
    q('[data-wd-artnote]').hidden=art.hasTierArt;
    q('[data-wd-bonus]').textContent='+'+Math.round(view.bonus*100)+' %';
    q('[data-wd-real]').textContent=wdRealLine(info);
    q('[data-wd-state]').textContent=wdStateLine(view);
    q('[data-wd-tier]').value=String(view.tierIndex);
    q('[data-wd-level]').value=String(view.level);
    q('[data-wd-level-num]').value=String(view.level);
    root.querySelectorAll('[data-wd-tier-step]').forEach(btn=>{
      btn.disabled=(Number(btn.dataset.wdTierStep)<0&&view.tierIndex<=0)||
        (Number(btn.dataset.wdTierStep)>0&&view.tierIndex>=15);
    });
    root.querySelectorAll('[data-wd-level-step]').forEach(btn=>{
      btn.disabled=(Number(btn.dataset.wdLevelStep)<0&&view.level<=view.levelMin)||
        (Number(btn.dataset.wdLevelStep)>0&&view.level>=view.levelMax);
    });
    q('[data-wd-apply]').disabled=!(view.differs||!info.owned);
    q('[data-wd-revert]').hidden=!weaponDevBackup(weapon.id);
    if(!applied){
      note.textContent=view.differs
        ?'Vista previa distinta de tu registro: aún no se ha guardado nada.'
        :'Solo vista previa: tu registro no cambia hasta aplicar.';
    }
  }
  root.querySelectorAll('[data-wd-tier-step]').forEach(btn=>{
    btn.onclick=()=>{applied=false;preview=weaponDevPreviewSet(preview,{tierDelta:Number(btn.dataset.wdTierStep)});update();};
  });
  q('[data-wd-tier]').onchange=event=>{applied=false;preview=weaponDevPreviewSet(preview,{tierIndex:Number(event.target.value)});update();};
  root.querySelectorAll('[data-wd-level-step]').forEach(btn=>{
    btn.onclick=()=>{applied=false;preview=weaponDevPreviewSet(preview,{levelDelta:Number(btn.dataset.wdLevelStep)});update();};
  });
  q('[data-wd-level]').oninput=event=>{applied=false;preview=weaponDevPreviewSet(preview,{level:Number(event.target.value)});update();};
  q('[data-wd-level-num]').onchange=event=>{applied=false;preview=weaponDevPreviewSet(preview,{level:Number(event.target.value)});update();};
  q('[data-wd-reset]').onclick=()=>{applied=false;preview=weaponDevPreviewInit(weapon.id);update();};
  q('[data-wd-apply]').onclick=()=>{
    const result=weaponDevApply(weapon.id,preview);
    if(!result.ok){
      note.textContent=result.reason==='backup-pending'
        ?'Hay un cambio de desarrollo sin revertir en otra arma: revierte allí antes de aplicar aquí.'
        :'No se ha podido aplicar; tu registro sigue como estaba.';
      return;
    }
    applied=true;
    preview=weaponDevPreviewInit(weapon.id);
    update();
    note.textContent='Aplicado a tu colección. «Revertir al registro anterior» lo deshace.';
    toast('Desarrollo: '+weapon.name+' aplicado a tu colección.');
    if(onChange)onChange();
  };
  q('[data-wd-revert]').onclick=()=>{
    const result=weaponDevRevert(weapon.id);
    if(!result.ok)return;
    applied=false;
    preview=weaponDevPreviewInit(weapon.id);
    update();
    note.textContent='Revertido: tu registro anterior está restaurado.';
    toast('Desarrollo: registro anterior de '+weapon.name+' restaurado.');
    if(onChange)onChange();
  };
  q('[data-wd-equip]').onclick=event=>{
    const id=nationLoadoutSet('A',weapon.role,weapon.id);
    if(id){
      event.target.textContent='Equipada en tu escuadra';
      toast('Arma equipada para '+weapon.role+' en el configurador de Nación.');
      if(onChange)onChange();
    }
  };
  q('[data-wd-sound]').onclick=()=>auNationWeapon(null,weapon.id);
  q('#ownWeaponDetailClose').onclick=()=>closeModal();
  update();
  const select=q('[data-wd-tier]');
  if(select&&select.focus)select.focus();
  return true;
}
