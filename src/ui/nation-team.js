import { ROLE_NAMES } from '../data/roles.js';
import { PATTERN_CAST } from '../data/cast.js';
import { NATION_SKINS, nationSkinLoad, nationSkinSet } from '../data/nation-skins.js';
import { nationWeaponsForRole, nationLoadoutWeapon, nationLoadoutSet, nationPatternWeaponId } from '../data/nation-weapons.js';
import { weaponCollectionSummary } from '../game/weapon-progress.js';
import { packPanelMarkup, openPackFlow, resumePackFlow } from './pack-opening.js';
import { getCardStage, renderStage, setCardStagePaused, snapshotStage } from '../viewer/card-stage.js';
import { armaPropiaArtInfo } from '../data/armas-propias.js';
import { weaponProgressInfo } from '../game/weapon-progress.js';

let teamRole=ROLE_NAMES[0];
let teamPreviewToken=0;
const skinPreviews=new Map();
const teamEsc=value=>String(value==null?'':value).replace(/[&<>"]/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[ch]));

function teamSkinThumbnail(){
  const stage=getCardStage();
  if(!stage)return null;
  try{
    renderStage();
    const source=stage.renderer.domElement;
    const sample=document.createElement('canvas');
    sample.width=256;sample.height=Math.max(1,Math.round(256*source.height/source.width));
    const ctx=sample.getContext('2d',{willReadFrequently:true});
    ctx.drawImage(source,0,0,sample.width,sample.height);
    const pixels=ctx.getImageData(0,0,sample.width,sample.height).data;
    let left=sample.width,top=sample.height,right=-1,bottom=-1;
    for(let y=0;y<sample.height;y++)for(let x=0;x<sample.width;x++){
      if(pixels[(y*sample.width+x)*4+3]<24)continue;
      left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
    }
    if(right<left||bottom<top)return snapshotStage();
    const out=document.createElement('canvas');out.width=out.height=128;
    const w=right-left+1,h=bottom-top+1,scale=116/Math.max(w,h);
    out.getContext('2d').drawImage(sample,left,top,w,h,(128-w*scale)/2,(128-h*scale)/2,w*scale,h*scale);
    return out.toDataURL('image/png');
  }catch(error){return snapshotStage();}
}

export function closeNationTeamPreview(){
  teamPreviewToken++;
  const viewer=window.__csnViewer;
  if(viewer&&viewer.state.teamPreview){
    viewer.state.teamPreview=false;
    viewer.unmount();
    setCardStagePaused(false);
  }
}

export function renderNationTeam(root){
  if(!root)return;
  closeNationTeamPreview();
  const skins=nationSkinLoad();
  const role=teamRole;
  const entry=PATTERN_CAST.find(item=>item.role===role);
  const weapon=nationLoadoutWeapon('A',role);
  const options=nationWeaponsForRole(role);
  const skinList=NATION_SKINS[role]||[];
  const skin=skinList.find(item=>item.id===skins[role]);
  const hasModel=!!(skin&&skin.model==='francotirador'&&entry);
  const previewKey=role+'|'+(skin&&skin.id);
  const weaponInfo=options.find(item=>item.id===weapon);
  const weaponArt=weaponInfo?armaPropiaArtInfo(weapon,weaponProgressInfo(weapon).tierIndex):null;
  const skinImage=skinPreviews.get(previewKey)||'';
  root.innerHTML='<section class="nation-team">'+
    '<div class="nation-team-roles" role="group" aria-label="Roles">'+ROLE_NAMES.map(name=>
      '<button type="button" data-team-role="'+teamEsc(name)+'" aria-pressed="'+(name===role)+'">'+teamEsc(name)+'</button>').join('')+'</div>'+
    '<div class="nation-team-layout"><div class="nation-team-visual">'+
      '<div class="nation-team-stage" aria-label="Vista del personaje">'+
      (hasModel?'':'<p>Modelo 3D pendiente</p>')+'</div>'+
      (hasModel?'<div class="nation-team-views" role="group" aria-label="Ángulo del personaje">'+
      [['front','Frente'],['side','Perfil'],['back','Espalda']].map(([key,label])=>
        '<button type="button" data-team-view="'+key+'" aria-pressed="false">'+label+'</button>').join('')+'</div>':'')+
      '<p class="nation-team-caption">'+teamEsc(role)+' · '+teamEsc(skin&&skin.label)+'</p>'+
      (hasModel&&weapon!==nationPatternWeaponId?'<p class="nation-team-note">El arma equipada aún no tiene modelo 3D.</p>':'')+
    '</div><div class="nation-team-options"><h2>'+teamEsc(role)+'</h2>'+
    '<label>Arma equipada<span class="team-weapon-picker">'+
    (weaponArt?'<img src="'+teamEsc(weaponArt.thumbPath)+'" alt="" class="team-weapon-thumb"/>':'')+
    '<select data-team-weapon>'+options.map(item=>'<option value="'+teamEsc(item.id)+'"'+(item.id===weapon?' selected':'')+'>'+teamEsc(item.name)+'</option>').join('')+'</select></span></label>'+
    '<h3>Skins</h3><div class="nation-team-skins">'+skinList.map(item=>
      '<button type="button" data-team-skin="'+teamEsc(item.id)+'" aria-pressed="'+(item.id===skins[role])+'"'+(item.id!=='base'&&!item.model?' disabled':'')+'>'+
      '<span class="team-skin-thumb" data-skin-thumb="'+teamEsc(item.id)+'">'+
      (item.id===skins[role]&&skinImage?'<img src="'+teamEsc(skinImage)+'" alt=""/>':'<span aria-hidden="true">◇</span>')+'</span>'+
      '<span><b>'+teamEsc(item.label)+'</b><small>'+(item.id===skins[role]?'Equipada':item.model?'Disponible':'Pendiente')+'</small></span></button>').join('')+'</div>'+
    '</div></div><details class="nation-team-packs"><summary>Colección y paquetes</summary>'+
    '<p class="nation-team-note">'+weaponCollectionSummary().owned+'/'+weaponCollectionSummary().total+' armas registradas</p>'+
    packPanelMarkup()+'</details></section>';
  root.querySelectorAll('[data-team-role]').forEach(button=>button.onclick=()=>{
    teamRole=button.dataset.teamRole;
    renderNationTeam(root);
    Array.from(root.querySelectorAll('[data-team-role]')).find(item=>item.dataset.teamRole===teamRole)?.focus();
  });
  root.querySelector('[data-team-weapon]').onchange=event=>{
    nationLoadoutSet('A',role,event.target.value);
    renderNationTeam(root);
    root.querySelector('[data-team-weapon]')?.focus();
  };
  root.querySelectorAll('[data-team-skin]').forEach(button=>button.onclick=()=>{
    if(nationSkinSet(role,button.dataset.teamSkin)){
      const id=button.dataset.teamSkin;
      renderNationTeam(root);
      Array.from(root.querySelectorAll('[data-team-skin]')).find(item=>item.dataset.teamSkin===id)?.focus();
    }
  });
  root.querySelectorAll('[data-pack-open]').forEach(button=>button.onclick=()=>{
    if(!button.disabled)openPackFlow(button.dataset.packOpen,()=>renderNationTeam(root));
  });
  root.querySelectorAll('[data-pack-resume]').forEach(button=>button.onclick=()=>resumePackFlow(()=>renderNationTeam(root)));
  if(!hasModel)return;
  const stage=root.querySelector('.nation-team-stage');
  const viewer=window.__csnViewer;
  if(!viewer||!viewer.preview){stage.textContent='Visor 3D no disponible';return;}
  root.querySelectorAll('[data-team-view]').forEach(button=>button.onclick=()=>{
    const spin=viewer.state.spin;
    if(!spin)return;
    const angles={front:-Math.PI/2,side:0,back:Math.PI/2};
    spin.rotation.set(0,angles[button.dataset.teamView],0);
    viewer.state.dragVel=0;
    root.querySelectorAll('[data-team-view]').forEach(item=>item.setAttribute('aria-pressed',String(item===button)));
  });
  setCardStagePaused(true);
  const token=++teamPreviewToken;
  const visualWeapon=weapon===nationPatternWeaponId?weapon:'';
  viewer.preview(stage,{kind:'roles',key:entry.key,pattern:true,weapon:visualWeapon}).then(ok=>{
    if(token===teamPreviewToken&&!ok)stage.textContent='No se pudo cargar el modelo 3D';
    if(token===teamPreviewToken&&ok&&!skinPreviews.has(previewKey)){
      const url=teamSkinThumbnail();
      if(url){
        skinPreviews.set(previewKey,url);
        const thumb=root.querySelector('[data-skin-thumb="'+skin.id+'"]');
        if(thumb){const image=document.createElement('img');image.src=url;image.alt='';thumb.replaceChildren(image);}
      }
    }
  }).catch(()=>{
    if(token===teamPreviewToken)stage.textContent='No se pudo cargar el modelo 3D';
  });
  let drag=null;
  stage.addEventListener('pointerdown',event=>{
    if(event.button!==0)return;
    drag=event.clientX;stage.setPointerCapture(event.pointerId);
  });
  stage.addEventListener('pointermove',event=>{
    if(drag===null||!viewer.state.spin)return;
    viewer.state.spin.rotation.y+=(event.clientX-drag)*0.008;drag=event.clientX;
    root.querySelectorAll('[data-team-view]').forEach(item=>item.setAttribute('aria-pressed','false'));
  });
  const end=()=>{drag=null;};
  stage.addEventListener('pointerup',end);
  stage.addEventListener('pointercancel',end);
}
