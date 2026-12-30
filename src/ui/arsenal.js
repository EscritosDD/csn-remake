import { BODIES, ROLES, ROLE_NAMES, roleLook } from '../data/roles.js';
import { WEAPONS_ORIGINAL } from '../render3d/assets-weapons.js';
import { auWeaponFile, auDeployable, auNationWeapon } from '../audio/sound.js';
import { DEPLOYABLES } from '../data/deployables.js';
import { scanCardBoxes } from '../viewer/card-stage.js';
import { $, rolePortraitURL, toast } from './ui-shell.js';
import { getWorldMode, isNationWorld, WORLD_ORIGINAL } from '../data/worlds.js';
import { kitName, kitText } from '../data/nation-kit.js';
import { CSN_WEAPONS } from '../data/weapons-csn.js';
import { weaponCollectionSummary, weaponProgressInfo } from '../game/weapon-progress.js';
import { openPackFlow, packPanelMarkup, resumePackFlow } from './pack-opening.js';
import { ARMAS_PROPIAS, armaPropiaArtInfo, armasPropiasForRole } from '../data/armas-propias.js';
import { ARMAS_PROPIAS_ART } from '../data/armas-propias-manifest.js';
import { nationLoadoutSet, nationLoadoutWeapon } from '../data/nation-weapons.js';
import { closeModal, showModal } from '../game/turn.js';
import { weaponFunctionLegendMarkup, weaponFunctionTagMarkup } from './weapon-identity-ui.js';
import { helpTipMarkup } from './help-tip.js';

export const CATS=['Todas','Fusiles de asalto','Subfusiles','Ametralladoras','Francotirador','Escopetas','Lanzacohetes','Lanzagranadas','Pistolas','Cuerpo a cuerpo','Consumible'];
export const ORIGINS=['Todas','Archivo original','CSN'];
export let arsFilter='Todas';
export let arsOrigin='Todas';
export let arsSection='weapons';
let arsNationFilterTouched=false;
const arEsc=value=>String(value==null?'':value).replace(/[&<>"]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[char]));

export function setArsFilter(v){arsFilter=v;}
export function setArsOrigin(v){arsOrigin=v;}
export function setArsSection(v){arsSection=v==='deployables'?'deployables':v==='abilities'?'abilities':'weapons';}

const arScan=()=>{if(typeof scanCardBoxes==='function')scanCardBoxes();};
const arSpecAttr=spec=>'data-card-spec=\''+JSON.stringify(spec).replace(/'/g,'&#39;')+'\'';
const arCategoryHit=(cat,filter)=>filter==='Todas'||cat===filter||(filter==='Consumible'&&cat==='Consumibles')||(filter==='Consumibles'&&cat==='Consumible');
const arOpen=spec=>{if(window.__csnInspector&&window.__csnInspector.open)window.__csnInspector.open(spec);};

function arCard3dBox(spec,label){
  return '<div class="card-3d-box" '+arSpecAttr(spec)+' aria-label="Modelo 3D de '+arEsc(label)+'"><img class="card-3d-thumb is-loading" alt="" hidden/><span class="card-3d-badge">3D</span></div>';
}

function arOriginalCardHTML(file){
  const info=WEAPONS_ORIGINAL[file]||{};
  const spec={kind:'weapons',key:file,file,label:info.name||file,inspect:true};
  return '<article class="catalog-card weapon-original has-help">'+helpTipMarkup('arma original: '+(info.name||file),info.roles||'Sin asignación específica en el original.')+'<header><span class="tag amber">Archivo original</span><span class="catalog-count">'+arEsc(info.cat||'Arma')+'</span></header>'+
    arCard3dBox(spec,info.name||file)+
    '<div class="card-body"><h3>'+arEsc(info.name||file)+'</h3><p class="real">'+arEsc((info.uses||[]).join(' · ')||'Sin equivalente CSN')+'</p>'+
    '<div class="wstats"><div><b>'+arEsc(info.verts||'?')+'</b><span>Vértices</span></div><div><b>'+arEsc((info.texSize||[]).join('×'))+'</b><span>Textura</span></div><div><b>'+arEsc((info.dims||[]).join(' × '))+'</b><span>Medidas</span></div></div>'+
    '<div class="card-actions"><button type="button" class="btn ghost" data-au-file="'+arEsc(file)+'">Escuchar sonido original</button><button type="button" class="btn ghost" data-inspector-open>Ampliar</button></div></div></article>';
}

function arOwnWeaponCardHTML(weapon){
  const info=weaponProgressInfo(weapon.id);
  const art=armaPropiaArtInfo(weapon.id,info.tierIndex);
  const stars='★'.repeat(info.stars)+'☆'.repeat(5-info.stars);
  const tierName=info.stars+'★ '+info.metalLabel;
  const artBadge=art.hasTierArt?'Skin '+tierName:'Arte estándar';
  const collection='<div class="own-weapon-collection">'+
    '<span class="own-weapon-seal '+(info.owned?'is-owned':'is-missing')+'">'+(info.owned?'Tecnología registrada':'Sin registrar · sale en paquetes')+'</span>'+
    '<p class="own-weapon-level-line">Nivel <b>'+info.level+'</b> · '+arEsc(info.title)+'</p>'+
    '<div class="own-weapon-bar" role="img" aria-label="Progreso al siguiente nivel: '+info.progressPct+' por ciento"><i style="width:'+info.progressPct+'%"></i></div>'+
    '<p class="own-weapon-next">'+(info.xpToNext===null?'Nivel máximo de servicio.':'Faltan '+info.xpToNext+' turnos de servicio para el nivel '+(info.level+1)+
      (info.nextMilestone?'; hito en el nivel '+info.nextMilestone.level+': '+arEsc(info.nextMilestone.title)+'.':'.'))+'</p>'+
    '</div>';
  return '<article class="catalog-card own-weapon-card metal-'+arEsc(info.metal)+' has-help" data-weapon-id="'+arEsc(weapon.id)+'">'+
    helpTipMarkup('arma: '+weapon.name,weapon.desc+' El nivel sube con turnos activos con el arma equipada contra la IA. La estrella sube con tecnologías duplicadas de paquetes.'+(weapon.id==='csn_m82_barrett'?' Modelo 3D patrón en LOD alto: Antimaterial Barrett M82-Air al máximo, 5 estrellas y nivel 100. El arte 2D del peldaño suprema se conserva en la colección.':''))+
    '<header><span class="tag own-weapon-role">'+arEsc(weapon.role)+'</span><span class="catalog-count">'+arEsc(weapon.slot)+' · '+arEsc(weapon.cat)+'</span></header>'+
    '<figure class="own-weapon-art"><img src="'+arEsc(art.thumbPath)+'" width="480" height="359" alt="Arte de '+arEsc(weapon.name)+'" loading="lazy" decoding="async"/><figcaption><span>'+arEsc(artBadge)+'</span><b>'+arEsc(tierName)+'</b></figcaption></figure>'+
    (weapon.id==='csn_m82_barrett'?arCard3dBox({kind:'weapons',key:weapon.id,file:weapon.id,label:'Antimaterial Barrett M82-Air · 5 estrellas · nivel 100',pattern:true,inspect:true},weapon.id):'')+
    '<div class="card-body">'+weaponFunctionTagMarkup(weapon.id)+'<div class="own-weapon-title"><h3>'+arEsc(weapon.name)+'</h3><span class="own-weapon-stars" aria-label="'+info.stars+' estrellas">'+stars+'</span></div>'+
    '<div class="wstats own-weapon-stats"><div><b>'+weapon.dmg+'</b><span>Daño</span></div><div><b>'+weapon.rng+'</b><span>Alcance</span></div><div><b>'+weapon.cost+' ⚡</b><span>Coste</span></div><div><b>+'+Math.round(info.bonus*100)+' %</b><span>Bonus</span></div></div>'+
    '<div class="card-actions"><button type="button" class="btn ghost" data-weapon-detail="'+arEsc(weapon.id)+'">Ver skin grande</button><button type="button" class="btn ghost" data-au-nation="'+arEsc(weapon.id)+'">Escuchar sonido</button><button type="button" class="btn ghost" data-equip-nation="'+arEsc(weapon.id)+'" data-equip-role="'+arEsc(weapon.role)+'">'+(nationLoadoutWeapon('A',weapon.role)===weapon.id?'Equipada en tu escuadra':'Equipar en mi escuadra')+'</button></div>'+
    '<div class="own-weapon-progress"><div class="own-weapon-progress-head"><b>'+arEsc(info.label)+'</b><span>'+(info.sovereign?'Peldaño supremo':'Peldaño '+(info.tierIndex+1)+' de 16')+'</span></div>'+
    collection+'</div></div></article>';
}

export function ownWeaponCollectionMarkup(summary){
  const roles=summary.roles.map(r=>({role:r.role,owned:r.owned,total:r.total,missing:r.total-r.owned,maxed:r.maxed}));
  const open=roles.filter(r=>r.missing>0).sort((a,b)=>a.missing-b.missing||b.owned-a.owned);
  const nearest=open[0]||null;
  const nearestText=nearest
    ?'Rol más cerca de completarse: <b>'+arEsc(nearest.role)+'</b>, te '+(nearest.missing===1?'falta 1 arma':'faltan '+nearest.missing+' armas')+' de '+nearest.total+'.'
    :'Colección completa: los 7 roles están registrados enteros.';
  return '<section class="own-collection" style="grid-column:1/-1" aria-label="Tu colección por rol">'+
    '<div class="own-collection-head"><h3>Tu colección por rol</h3><p>'+nearestText+'</p></div>'+
    '<div class="own-collection-roles">'+roles.map(r=>
      '<button type="button" class="own-collection-role'+(r.missing===0?' is-complete':'')+'" data-collection-role="'+arEsc(r.role)+'" aria-pressed="'+(arsFilter===r.role)+'">'+
      '<b>'+arEsc(r.role)+'</b><span>'+r.owned+' de '+r.total+' registradas</span>'+
      '<span>'+(r.missing===0?'Rol completo':'Faltan '+r.missing)+'</span>'+
      '<span class="own-collection-bar" role="img" aria-label="'+r.owned+' de '+r.total+' armas de '+arEsc(r.role)+' registradas"><i style="width:'+Math.round(r.owned/r.total*100)+'%"></i></span>'+
      '</button>').join('')+'</div></section>';
}

export function ownWeaponDetailMarkup(weapon){
  const info=weaponProgressInfo(weapon.id);
  const art=armaPropiaArtInfo(weapon.id,info.tierIndex);
  const tierName=info.stars+'★ '+info.metalLabel;
  return '<section class="own-weapon-detail metal-'+arEsc(info.metal)+' has-help" aria-label="Detalle de '+arEsc(weapon.name)+'">'+
    helpTipMarkup('arma: '+weapon.name,weapon.desc)+
    '<p class="pack-kicker">'+arEsc(weapon.role)+' · '+arEsc(weapon.slot)+' · '+arEsc(weapon.cat)+'</p>'+
    '<h2>'+arEsc(weapon.name)+'</h2>'+weaponFunctionTagMarkup(weapon.id)+
    '<figure class="own-weapon-detail-art"><img src="'+arEsc(art.path)+'" alt="Arte grande de '+arEsc(weapon.name)+' en '+arEsc(tierName)+'"/>'+
    '<figcaption>'+(art.hasTierArt?'Skin '+arEsc(tierName):'Arte estándar, aún sin skin de este peldaño')+' · peldaño '+(info.tierIndex+1)+' de 16</figcaption></figure>'+
    '<div class="wstats own-weapon-stats"><div><b>'+weapon.dmg+'</b><span>Daño</span></div><div><b>'+weapon.rng+'</b><span>Alcance</span></div><div><b>'+weapon.cost+' ⚡</b><span>Coste</span></div><div><b>+'+Math.round(info.bonus*100)+' %</b><span>Bonus</span></div></div>'+
    '<p>'+(info.owned?'Tecnología registrada en tu colección.':'Sin registrar: sale en paquetes ganados jugando.')+
    ' Nivel <b>'+info.level+'</b> · '+arEsc(info.title)+
    (info.xpToNext===null?'. Nivel máximo de servicio.':'; faltan '+info.xpToNext+' turnos de servicio para el nivel '+(info.level+1)+'.')+'</p>'+
    '<div class="pack-actions"><button type="button" class="btn primary pack-main-btn" id="ownWeaponDetailClose">Volver a la colección</button></div></section>';
}

function arDeployableCardHTML(prop){
  const spec={kind:'props',key:prop.key,file:prop.file,label:prop.label,inspect:true};
  return '<article class="catalog-card has-help">'+helpTipMarkup('desplegable: '+prop.label,prop.note+' Malla '+prop.file+' · Textura '+prop.tex+'.')+'<header><span class="tag amber">Archivo original</span><span class="catalog-count">'+arEsc(prop.key)+'</span></header>'+
    arCard3dBox(spec,prop.label)+
    '<div class="card-body"><h3>'+arEsc(prop.label)+'</h3><button type="button" class="btn ghost" data-au-deployable="'+arEsc(prop.key)+'">Escuchar sonido</button> <button type="button" class="inspector-open" data-inspector-open>Ver en 3D ampliado →</button></div></article>';
}

function arBindCards(grid){
  const lab=grid.querySelector('[data-glb-lab-open]');
  if(lab)lab.onclick=()=>{if(window.__csnGlbLab&&window.__csnGlbLab.open)window.__csnGlbLab.open('weapons');};
  grid.querySelectorAll('[data-au-file]').forEach(button=>{button.onclick=event=>{event.stopPropagation();auWeaponFile(button.dataset.auFile);};});
  grid.querySelectorAll('[data-au-deployable]').forEach(button=>{button.onclick=event=>{event.stopPropagation();auDeployable(button.dataset.auDeployable);};});
  const arRebuildKeepScroll=()=>{const y=window.scrollY;buildArsenal();window.scrollTo(0,y);};
  grid.querySelectorAll('[data-au-nation]').forEach(button=>{button.onclick=event=>{event.stopPropagation();auNationWeapon(null,button.dataset.auNation);};});
  grid.querySelectorAll('[data-equip-nation]').forEach(button=>{button.onclick=event=>{event.stopPropagation();const id=nationLoadoutSet('A',button.dataset.equipRole,button.dataset.equipNation);if(id){toast('Arma equipada para '+button.dataset.equipRole+' en el configurador de Nación.');arRebuildKeepScroll();}};});
  grid.querySelectorAll('[data-weapon-detail]').forEach(button=>{button.onclick=event=>{event.stopPropagation();const weapon=ARMAS_PROPIAS.find(w=>w.id===button.dataset.weaponDetail);if(!weapon)return;showModal(ownWeaponDetailMarkup(weapon));const close=document.getElementById('ownWeaponDetailClose');if(close)close.onclick=()=>closeModal();};});
  grid.querySelectorAll('[data-collection-role]').forEach(button=>{button.onclick=()=>{arsNationFilterTouched=true;arsFilter=button.dataset.collectionRole;buildArsenal();};});
  grid.querySelectorAll('[data-pack-open]').forEach(button=>{button.onclick=event=>{event.stopPropagation();if(!button.disabled)openPackFlow(button.dataset.packOpen,arRebuildKeepScroll);};});
  grid.querySelectorAll('[data-pack-resume]').forEach(button=>{button.onclick=event=>{event.stopPropagation();resumePackFlow(arRebuildKeepScroll);};});
  grid.querySelectorAll('.catalog-card').forEach(card=>{
    card.onclick=()=>{
      const box=card.querySelector('[data-card-spec]');
      const raw=card.dataset.cardSpec||(box&&box.dataset.cardSpec);
      if(raw){try{arOpen(JSON.parse(raw));}catch(error){}}
    };
  });
}

function arBuildFilters(cats){
  const f=$('#arsFilters');if(!f)return;
  const row=document.createElement('div');row.className='weapon-filter-row';
  row.innerHTML=cats.map(([cat,count])=>'<button type="button" data-filter-value="'+arEsc(cat)+'" aria-pressed="'+(cat===arsFilter)+'"'+(cat===arsFilter?' class="on"':'')+'>'+arEsc(cat)+' ('+count+')</button>').join('');
  row.querySelectorAll('button').forEach(button=>{button.onclick=()=>{arsNationFilterTouched=true;arsFilter=button.dataset.filterValue;buildArsenal();};});
  f.replaceChildren(row);
}

export function buildDeployables(){
  const grid=$('#deployableGrid');if(!grid)return;
  grid.innerHTML=DEPLOYABLES.map(arDeployableCardHTML).join('');
  arBindCards(grid);arScan();
}

function arSetSection(section){
  arsSection=getWorldMode()!==WORLD_ORIGINAL?'weapons':(section==='deployables'?'deployables':section==='abilities'?'abilities':'weapons');
  const sectionSeg=$('#arsSectionSeg');if(sectionSeg)sectionSeg.querySelectorAll('button').forEach(button=>button.classList.toggle('on',button.dataset.arssec===arsSection));
  const weapons=$('#arsenalGrid'),deployables=$('#deployablePanel'),filters=$('#arsFilters'),abilityPanel=$('#abilityPanel');
  if(weapons)weapons.style.display=arsSection==='weapons'?'':'none';
  if(deployables)deployables.style.display=arsSection==='deployables'?'':'none';
  if(filters)filters.style.display=arsSection==='weapons'?'':'none';
  if(abilityPanel)abilityPanel.style.display=arsSection==='abilities'?'':'none';
}

export function buildArsenal(){
  const original=getWorldMode()===WORLD_ORIGINAL;
  const sectionSeg=$('#arsSectionSeg');
  if(sectionSeg&&!sectionSeg._bound){
    sectionSeg._bound=true;
    sectionSeg.querySelectorAll('button[data-arssec]').forEach(button=>{button.onclick=()=>arSetSection(button.dataset.arssec);});
  }
  const originalFiles=Object.keys(WEAPONS_ORIGINAL);
  const filters=original
    ?CATS.map(cat=>[cat,originalFiles.filter(file=>arCategoryHit((WEAPONS_ORIGINAL[file]||{}).cat||'Otros',cat)).length])
    :[['Todas',ARMAS_PROPIAS.length],...ROLE_NAMES.map(role=>[role,armasPropiasForRole(role).length])];
  if(!filters.some(([filter])=>filter===arsFilter))arsFilter='Todas';
  arBuildFilters(filters);
  const grid=$('#arsenalGrid');
  if(grid){
    if(original){
      const originals=originalFiles.filter(file=>arCategoryHit((WEAPONS_ORIGINAL[file]||{}).cat||'Otros',arsFilter));
      grid.innerHTML='<div class="catalog-head" style="grid-column:1/-1"><h2>Armas</h2><span class="catalog-count">'+originalFiles.length+' originales</span>'+
        '<button type="button" class="btn ghost glb-lab-open" data-glb-lab-open>Probar arma .glb</button></div>'+
        originals.map(arOriginalCardHTML).join('');
    }else{
      if(!arsNationFilterTouched&&arsFilter==='Todas')arsFilter=ROLE_NAMES[0];
      const own=ARMAS_PROPIAS.filter(weapon=>arsFilter==='Todas'||weapon.role===arsFilter);
      const skins=Object.values(ARMAS_PROPIAS_ART).reduce((total,tiers)=>total+tiers.filter(tier=>tier!=='estandar').length,0);
      const collection=weaponCollectionSummary();
      grid.innerHTML='<div class="catalog-head own-weapons-head" style="grid-column:1/-1"><div><h2>Armas propias</h2><p>105 armas de Nación · 7 roles · '+skins+' skins integradas</p></div><span class="catalog-count">Colección '+collection.owned+' de '+collection.total+' · Paquetes '+collection.packs.total+'</span></div>'+
        weaponFunctionLegendMarkup()+ownWeaponCollectionMarkup(collection)+packPanelMarkup()+own.map(arOwnWeaponCardHTML).join('');
    }
    arBindCards(grid);
  }
  if(isNationWorld()){
    const grid=document.getElementById('deployableGrid');if(grid)grid.innerHTML='';
    buildNationKitPanel();
  }else{
    buildDeployables();
    const kitPanel=document.getElementById('nationKitPanel');if(kitPanel)kitPanel.innerHTML='';
  }
  arSetSection(arsSection);arScan();
  const rt=$('#rolesTable');
  if(rt)rt.innerHTML=ROLE_NAMES.map(role=>{
    const body=BODIES[ROLES[role].body];
    const weapons=original
      ?ROLES[role].weapons.filter(name=>!CSN_WEAPONS[name]).join(', ')
      :armasPropiasForRole(role).map(weapon=>weapon.name).join(', ');
    return '<div style="display:flex;gap:10px;padding:9px 0;border-bottom:1px dashed var(--line);flex-wrap:wrap;align-items:center"><span class="role-dot" style="background:'+ROLES[role].color+';margin-top:5px"></span>'+(rolePortraitURL(role)?'<img class="role-thumb" src="'+rolePortraitURL(role)+'" alt="Retrato del '+role+'"/>':'')+'<b style="min-width:120px">'+role+'</b><span class="mono" style="font-size:18px">'+body.name+' · '+roleLook(role).silueta+' · '+body.hp+' PV · '+body.energy+' ⚡ · mover '+body.moveCost+' ⚡/casilla</span><span style="flex:1;min-width:220px" class="sub">Armas: '+arEsc(weapons)+'.</span>'+helpTipMarkup('rol: '+role,kitText(ROLES[role].desc),{inline:true})+'</div>';
  }).join('');
}

export function buildNationKitPanel(){
  const panel=document.getElementById('nationKitPanel');if(!panel)return;
  const rows=[
    [kitName('grenade'),'75 de daño en área · lanza a 3 · 2 ⚡'],
    [kitName('smoke'),'Cortina en cruz 2 rondas · lanza a 4 · 2 ⚡'],
    [kitName('flash'),'Aturde radio 1: −6 ⚡ y −25 de puntería · lanza a 4 · 2 ⚡'],
    [kitName('turret'),'Desplegable de 120 PV · casilla adyacente · 5 ⚡'],
    [kitName('heavyTurret'),'Desplegable pesado de 150 PV · casilla adyacente · 6 ⚡'],
    [kitName('mine'),'Oculta al enemigo · 60 de daño al pisarla · 2 ⚡'],
    [kitName('medkit'),'Cura 80 PV a un aliado adyacente'],
    [kitName('secondary'),'22 de daño · alcance 3 · 1 ⚡']
  ];
  panel.innerHTML='<h3 style="margin-top:0">Equipo de Nación</h3><p class="sub">Kit de academia compartido por la escuadra. En partida cada soldado lleva el cuerpo patrón Tripo y la Antimaterial Barrett M82-Air; el arma equipada manda en daño, alcance y coste.</p>'+
    rows.map(row=>'<div style="display:flex;gap:10px;padding:7px 0;border-bottom:1px dashed var(--line);flex-wrap:wrap"><b style="min-width:220px">'+row[0]+'</b><span class="sub">'+row[1]+'</span></div>').join('');
}

export function openDeployable3D(key){
  if(isNationWorld())return false;
  const prop=DEPLOYABLES.find(item=>item.key===key);
  if(!prop)return false;
  arOpen({kind:'props',key:prop.key,file:prop.file,label:prop.label,inspect:true});
  return true;
}

if(typeof window!=='undefined'&&!window.openDeployable3D)window.openDeployable3D=openDeployable3D;
