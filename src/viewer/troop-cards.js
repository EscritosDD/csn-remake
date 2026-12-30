import { WEAPONS_ORIGINAL, originalWeaponProfile, weaponFileForRef } from '../render3d/assets-weapons.js';
import { prettySkinName } from '../data/skin-names.js';
import { CHARACTER_ABILITIES, ABILITY_OBJECTS } from '../data/cast.js';
import { scanCardBoxes } from './card-stage.js';
import { getWorldMode, WORLD_ORIGINAL } from '../data/worlds.js';
import { helpTipMarkup } from '../ui/help-tip.js';
import { weaponDisplayName } from '../data/nation-weapons.js';

let tcRoster=[];
let tcWeaponFiles=[];
const tcState={role:'Todas',cards:{}};
const tcEsc=value=>String(value==null?'':value).replace(/[&<>"]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[char]));
const tcScan=()=>{if(typeof scanCardBoxes==='function')scanCardBoxes();};
const tcSpecAttr=spec=>'data-card-spec=\''+JSON.stringify(spec).replace(/'/g,'&#39;')+'\'';
const tcCardState=entry=>tcState.cards[entry.key]||(tcState.cards[entry.key]={skinIndex:0,weapon:entry.defaultWeapon||entry.weapon||''});

function tcCard3dBox(spec,label){
  return '<div class="card-3d-box" '+tcSpecAttr(spec)+' aria-label="Modelo 3D de '+tcEsc(label)+'"><img class="card-3d-thumb is-loading" alt="" hidden/><span class="card-3d-badge">3D</span></div>';
}

function tcAbilitiesHTML(entry){
  const list=CHARACTER_ABILITIES[entry.name]||[];
  if(!list.length)return '';
  return '<div class="ability-mini">'+list.slice(0,4).map(ability=>{
    const obj=ability.obj?ABILITY_OBJECTS[ability.obj]:null;
    return '<img src="assets/ui/ability/'+tcEsc(ability.icon)+'.png" alt="" title="'+tcEsc(ability.n)+(obj?' · '+tcEsc(obj.name):'')+'"/>';
  }).join('')+'</div>';
}

function tcTroopCardHTML(entry,index){
  const csn=!!entry.own;
  const saved=tcCardState(entry);
  const origin=entry.pattern?'CSN patrón':csn?'CSN':'Archivo original';
  const weapon=saved.weapon||entry.defaultWeapon||entry.weapon||'';
  const weaponFile=weaponFileForRef(weapon);
  const profile=originalWeaponProfile(weaponFile);
  const skinIndex=Math.min(saved.skinIndex||0,Math.max(0,(entry.skins||[]).length-1));
  const skin=entry.skins&&entry.skins[skinIndex];
  const spec={kind:'roles',key:entry.key,skinIndex,weapon,file:entry.file||'',label:entry.label,inspect:true,pattern:!!entry.pattern};
  return '<article class="catalog-card troop-card has-help" data-origin="'+origin+'" data-role="'+tcEsc(entry.role||'')+'" data-troop-key="'+tcEsc(entry.key)+'">'+
    helpTipMarkup('tropa: '+entry.label,(entry.bio||'')+(entry.pattern?' Cuerpo patrón de Nación en LOD alto.':csn?' Cuerpo patrón Tripo compartido en testeo, con su Antimaterial Barrett M82-Air.':''))+
    '<header><span class="tag'+(csn?'':' amber')+'">'+origin+'</span><span class="catalog-count">'+String(index+1).padStart(2,'0')+'</span></header>'+
    tcCard3dBox(spec,entry.label)+
    '<div class="card-body"><h3>'+tcEsc(entry.label)+'</h3>'+
    '<div class="card-meta"><span class="tag">'+tcEsc(entry.role||'Sin rol')+'</span><span class="tag">'+(entry.pattern||csn?'Cuerpo patrón Tripo':tcEsc(prettySkinName(skin&&skin.key&&skin.key.indexOf('cast:')===0?skin.key.slice(5):skin&&skin.label,skinIndex)))+'</span></div>'+
    '<p class="note sub">Arma: '+tcEsc(entry.pattern||csn?weaponDisplayName(weapon):((WEAPONS_ORIGINAL[weapon]||{}).name||weapon||'sin arma'))+(entry.pattern||csn?'':' · '+(profile&&profile.actionLabel||'Sin acción'))+'.</p>'+
    tcAbilitiesHTML(entry)+
    '<button type="button" class="inspector-open" data-inspector-open>Abrir en 3D</button></div></article>';
}

function tcOpenCard(card){
  const box=card.querySelector('.card-3d-box[data-card-spec]');
  if(!box)return;
  try{
    const spec=JSON.parse(box.dataset.cardSpec);
    if(window.__csnInspector&&window.__csnInspector.open)window.__csnInspector.open(spec);
  }catch(error){}
}

function tcBuildFilters(){
  const container=document.getElementById('troopFilters');if(!container)return;
  const roles=['Todas','Francotirador','Artillero','Espía','Médico','Ingeniero','Comando','Capitán'];
  container.innerHTML='<div class="weapon-filter-row" data-group="role">'+roles.map(value=>'<button type="button" data-value="'+tcEsc(value)+'"'+(value===tcState.role?' class="on"':'')+'>'+tcEsc(value==='Todas'?'Todos los roles':value)+'</button>').join('')+'</div>';
  container.querySelectorAll('[data-group="role"] button').forEach(button=>{button.onclick=()=>{tcState.role=button.dataset.value;renderTroopCards();};});
}

export function renderTroopCards(characters,files){
  if(Array.isArray(characters))tcRoster=characters;
  if(Array.isArray(files))tcWeaponFiles=files;
  tcBuildFilters();
  const grid=document.getElementById('troopGrid');if(!grid)return;
  const original=getWorldMode()===WORLD_ORIGINAL;
  const worldRoster=tcRoster.filter(entry=>original?!entry.own:!!entry.own);
  const visible=worldRoster.map((entry,index)=>({entry,index})).filter(({entry})=>
    (tcState.role==='Todas'||(entry.role||'Sin rol')===tcState.role));
  grid.innerHTML='<div class="catalog-head" style="grid-column:1/-1"><h2>Personajes</h2><span class="catalog-count">'+worldRoster.length+' tropas'+(original?' · '+tcWeaponFiles.length+' armas':'')+'</span>'+
    '<button type="button" class="btn ghost glb-lab-open" data-glb-lab-open>Probar personaje .glb</button></div>'+
    (visible.length?visible.map(({entry,index})=>tcTroopCardHTML(entry,index)).join(''):'<p class="sub" style="grid-column:1/-1">No hay tropas para este filtro.</p>');
  visible.forEach(({entry})=>{const card=grid.querySelector('[data-troop-key="'+tcEsc(entry.key)+'"]');if(card){
    const open=card.querySelector('[data-inspector-open]');if(open)open.onclick=event=>{event.stopPropagation();tcOpenCard(card);};
    card.onclick=()=>tcOpenCard(card);
  }});
  const lab=grid.querySelector('[data-glb-lab-open]');
  if(lab)lab.onclick=()=>{if(window.__csnGlbLab&&window.__csnGlbLab.open)window.__csnGlbLab.open('chars');};
  tcScan();
}

export function setTroopOrigin(){renderTroopCards();}
export function setTroopRole(value){tcState.role=value||'Todas';renderTroopCards();}

if(typeof window!=='undefined'&&!window.__csnTroopCards)window.__csnTroopCards={render:renderTroopCards,setOrigin:setTroopOrigin,setRole:setTroopRole,getRoster:()=>tcRoster,getWeaponFiles:()=>tcWeaponFiles};
