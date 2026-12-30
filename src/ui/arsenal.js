import { BODIES, ROLES, ROLE_NAMES, roleLook } from '../data/roles.js';
import { WEAPONS_ORIGINAL } from '../render3d/assets-weapons.js';
import { auWeaponFile, auDeployable } from '../audio/sound.js';
import { DEPLOYABLES } from '../data/deployables.js';
import { scanCardBoxes } from '../viewer/card-stage.js';
import { $, rolePortraitURL, toast } from './ui-shell.js';
import { getWorldMode, isNationWorld, WORLD_ORIGINAL } from '../data/worlds.js';
import { kitName, kitText } from '../data/nation-kit.js';
import { CSN_WEAPONS } from '../data/weapons-csn.js';
import { weaponCollectionSummary, weaponProgressInfo } from '../game/weapon-progress.js';
import { openPackFlow, packPanelMarkup, resumePackFlow } from './pack-opening.js';
import { ARMAS_PROPIAS, armaPropiaArtInfo, armasPropiasForRole } from '../data/armas-propias.js';
import { nationLoadoutSet, nationLoadoutWeapon } from '../data/nation-weapons.js';
import { weaponFunctionLegendMarkup, weaponFunctionTagMarkup } from './weapon-identity-ui.js';
import { openOwnWeaponDetail } from './weapon-detail.js';
import { helpTipMarkup } from './help-tip.js';

export const CATS=['Todas','Fusiles de asalto','Subfusiles','Ametralladoras','Francotirador','Escopetas','Lanzacohetes','Lanzagranadas','Pistolas','Cuerpo a cuerpo','Consumible'];
export const ORIGINS=['Todas','Archivo original','CSN'];
export let arsFilter='Todas';
export let arsOrigin='Todas';
export let arsSection='weapons';
let arsNationFilterTouched=false;
let nationArmorySelected='csn_m82_barrett';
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

export function ownWeaponCardMarkup(weapon){
  const info=weaponProgressInfo(weapon.id);
  const art=armaPropiaArtInfo(weapon.id,info.tierIndex);
  const stars='★'.repeat(info.stars)+'☆'.repeat(5-info.stars);
  const tierName=info.sovereign?'Suprema · '+info.tierLabel:info.tierLabel;
  return '<article class="catalog-card own-weapon-card metal-'+arEsc(info.metal)+'" data-weapon-id="'+arEsc(weapon.id)+'" data-weapon-open="'+arEsc(weapon.id)+'">'+
    '<header><span class="tag own-weapon-role">'+arEsc(weapon.role)+'</span><span class="catalog-count">'+arEsc(weapon.slot)+'</span></header>'+
    '<figure class="own-weapon-art"><img src="'+arEsc(art.thumbPath)+'" width="480" height="359" alt="Arte de '+arEsc(weapon.name)+'" loading="lazy" decoding="async"/><figcaption><b>'+arEsc(tierName)+'</b>'+(art.hasTierArt?'':'<span>Arte estándar</span>')+'</figcaption></figure>'+
    '<div class="card-body">'+weaponFunctionTagMarkup(weapon.id)+
    '<div class="own-weapon-title"><h3>'+arEsc(weapon.name)+'</h3><span class="own-weapon-stars" role="img" aria-label="Tu registro: '+info.stars+' estrellas">'+stars+'</span></div>'+
    '<div class="wstats own-weapon-stats own-weapon-stats-3"><div><b>'+weapon.dmg+'</b><span>Daño</span></div><div><b>'+weapon.rng+'</b><span>Alcance</span></div><div><b>'+weapon.cost+' ⚡</b><span>Coste</span></div></div>'+
    '<div class="card-actions">'+(weapon.id==='csn_m82_barrett'?'<button type="button" class="btn primary" data-own-3d>Ver 3D</button>':'')+
    '<button type="button" class="btn ghost" data-weapon-detail="'+arEsc(weapon.id)+'" aria-label="Ver ficha de '+arEsc(weapon.name)+'">Ver ficha</button></div>'+
    '</div></article>';
}

function renderNationArmory(grid,weapons){
  const weapon=weapons.find(item=>item.id===nationArmorySelected)||weapons[0];
  if(!weapon){grid.innerHTML='<p class="sub">No hay fichas para este filtro.</p>';return;}
  nationArmorySelected=weapon.id;
  const info=weaponProgressInfo(weapon.id);
  const art=armaPropiaArtInfo(weapon.id,info.tierIndex);
  const metrics=[['Daño',weapon.dmg,'dmg'],['Alcance',weapon.rng,'rng'],['Coste',weapon.cost,'cost']];
  const tiles=weapons.map(item=>{
    const progress=weaponProgressInfo(item.id);
    const image=armaPropiaArtInfo(item.id,progress.tierIndex);
    return '<button type="button" class="nation-armory-tile" data-armory-select="'+arEsc(item.id)+'" aria-pressed="'+(item.id===weapon.id)+'">'+
      '<span class="nation-armory-thumb"><img src="'+arEsc(image.thumbPath)+'" alt="" loading="lazy"/></span>'+
      '<span>'+arEsc(item.name)+'</span></button>';
  }).join('');
  grid.innerHTML='<section class="nation-armory-studio" aria-label="Armería de Nación">'+
    '<div class="nation-studio nation-armory-hero"><div class="nation-studio-stage nation-armory-stage">'+
      '<span class="nation-studio-stamp">CSN · ARMERÍA / '+arEsc(weapon.slot)+'</span>'+
      '<img class="nation-armory-art" src="'+arEsc(art.path)+'" alt="Arte de '+arEsc(weapon.name)+'"/>'+
      '<span class="nation-studio-stage-foot">Ficha visual</span></div>'+
    '<div class="nation-studio-info"><span class="nation-studio-kicker">'+arEsc(weapon.role)+'</span>'+
      '<h2>'+arEsc(weapon.name)+'</h2><p class="nation-studio-sub">'+arEsc(info.tierLabel)+'</p>'+weaponFunctionTagMarkup(weapon.id)+
      '<div class="nation-armory-metrics">'+metrics.map(([label,value,key])=>{
        const max=Math.max(...ARMAS_PROPIAS.map(item=>item[key]));
        return '<div><span>'+label+'</span><b>'+arEsc(value)+'</b><i aria-hidden="true"><em style="width:'+Math.round(value/max*100)+'%"></em></i></div>';
      }).join('')+'</div><div class="nation-studio-actions">'+
      (weapon.id==='csn_m82_barrett'?'<button type="button" class="btn primary" data-own-3d>Ver 3D</button>':'')+
      '<button type="button" class="btn ghost" data-weapon-detail="'+arEsc(weapon.id)+'">Ver ficha</button></div></div></div>'+
    '<div class="nation-armory-rail-title"><h3>Armas propias</h3><span>'+weapons.length+' fichas</span></div>'+
    '<div class="nation-armory-rail" aria-label="Elegir ficha">'+tiles+'</div>'+
    '<details class="nation-catalog-legend"><summary>Funciones</summary>'+weaponFunctionLegendMarkup()+'</details></section>';
  grid.querySelectorAll('[data-armory-select]').forEach(button=>{button.onclick=()=>{
    const rail=grid.querySelector('.nation-armory-rail');const left=rail?rail.scrollLeft:0;
    nationArmorySelected=button.dataset.armorySelect;
    renderNationArmory(grid,weapons);arBindCards(grid);
    const next=grid.querySelector('.nation-armory-rail');if(next)next.scrollLeft=left;
    const selected=grid.querySelector('[data-armory-select="'+nationArmorySelected+'"]');if(selected)selected.focus({preventScroll:true});
  };});
}

export function ownWeaponCollectionMarkup(summary){
  const roles=summary.roles.map(r=>({role:r.role,owned:r.owned,total:r.total,missing:r.total-r.owned,maxed:r.maxed}));
  const open=roles.filter(r=>r.missing>0).sort((a,b)=>a.missing-b.missing||b.owned-a.owned);
  const nearest=open[0]||null;
  const nearestText=nearest
    ?'Rol más cerca de completarse: '+nearest.role+', te '+(nearest.missing===1?'falta 1 arma':'faltan '+nearest.missing+' armas')+' de '+nearest.total+'.'
    :'Colección completa: los 7 roles están registrados enteros.';
  return '<section class="own-collection has-help" style="grid-column:1/-1" aria-label="Tu colección por rol">'+
    helpTipMarkup('colección por rol',nearestText+' Toca un rol para filtrar la colección por él. Cada rol tiene 10 armas principales y 5 alternativas; las que faltan salen en paquetes ganados jugando.')+
    '<div class="own-collection-head"><h3>Colección</h3></div>'+
    '<div class="own-collection-roles">'+roles.map(r=>
      '<button type="button" class="own-collection-role'+(r.missing===0?' is-complete':'')+'" data-collection-role="'+arEsc(r.role)+'" aria-pressed="'+(arsFilter===r.role)+'" aria-label="'+arEsc(r.role)+': '+r.owned+' de '+r.total+' registradas'+(r.missing===0?', rol completo':', faltan '+r.missing)+'">'+
      '<b>'+arEsc(r.role)+'</b><span>'+r.owned+'/'+r.total+(r.missing===0?' · Completo':'')+'</span>'+
      '<span class="own-collection-bar" aria-hidden="true"><i style="width:'+Math.round(r.owned/r.total*100)+'%"></i></span>'+
      '</button>').join('')+'</div></section>';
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
  grid.querySelectorAll('[data-equip-nation]').forEach(button=>{button.onclick=event=>{event.stopPropagation();const id=nationLoadoutSet('A',button.dataset.equipRole,button.dataset.equipNation);if(id){toast('Arma equipada para '+button.dataset.equipRole+' en el configurador de Nación.');arRebuildKeepScroll();}};});
  grid.querySelectorAll('[data-weapon-detail]').forEach(button=>{button.onclick=event=>{event.stopPropagation();const weapon=ARMAS_PROPIAS.find(w=>w.id===button.dataset.weaponDetail);if(weapon)openOwnWeaponDetail(weapon,arRebuildKeepScroll);};});
  grid.querySelectorAll('[data-own-3d]').forEach(button=>{button.onclick=event=>{
    event.stopPropagation();
    arOpen({kind:'weapons',key:'csn_m82_barrett',file:'csn_m82_barrett',label:'Antimaterial Barrett M82-Air',pattern:true,inspect:true});
  };});
  grid.querySelectorAll('[data-collection-role]').forEach(button=>{button.onclick=()=>{arsNationFilterTouched=true;arsFilter=button.dataset.collectionRole;buildArsenal();};});
  grid.querySelectorAll('[data-pack-open]').forEach(button=>{button.onclick=event=>{event.stopPropagation();if(!button.disabled)openPackFlow(button.dataset.packOpen,arRebuildKeepScroll);};});
  grid.querySelectorAll('[data-pack-resume]').forEach(button=>{button.onclick=event=>{event.stopPropagation();resumePackFlow(arRebuildKeepScroll);};});
  grid.querySelectorAll('.catalog-card').forEach(card=>{
    card.onclick=event=>{
      if(event.target&&event.target.closest&&event.target.closest('button'))return;
      if(card.dataset.weaponOpen){
        const weapon=ARMAS_PROPIAS.find(w=>w.id===card.dataset.weaponOpen);
        if(weapon)openOwnWeaponDetail(weapon,arRebuildKeepScroll);
        return;
      }
      const box=card.querySelector('[data-card-spec]');
      const raw=card.dataset.cardSpec||(box&&box.dataset.cardSpec);
      if(raw){try{arOpen(JSON.parse(raw));}catch(error){}}
    };
  });
}

function arBuildFilters(cats){
  const f=$('#arsFilters');if(!f)return;
  const row=document.createElement('div');row.className='weapon-filter-row';
  row.innerHTML=cats.map(([cat,count])=>'<button type="button" data-filter-value="'+arEsc(cat)+'" aria-pressed="'+(cat===arsFilter)+'"'+(cat===arsFilter?' class="on"':'')+'>'+arEsc(cat)+(isNationWorld()?'':' ('+count+')')+'</button>').join('');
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
  if(!original&&!arsNationFilterTouched&&arsFilter==='Todas')arsFilter=ROLE_NAMES[0];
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
      const own=ARMAS_PROPIAS.filter(weapon=>arsFilter==='Todas'||weapon.role===arsFilter);
      renderNationArmory(grid,own);
    }
    arBindCards(grid);
  }
  if(isNationWorld()){
    const grid=document.getElementById('deployableGrid');if(grid)grid.innerHTML='';
    const kitPanel=document.getElementById('nationKitPanel');if(kitPanel)kitPanel.innerHTML='';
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
    return '<div style="display:flex;gap:10px;padding:9px 0;border-bottom:1px dashed var(--line);flex-wrap:wrap;align-items:center"><span class="role-dot" style="background:'+ROLES[role].color+';margin-top:5px"></span>'+(rolePortraitURL(role)?'<img class="role-thumb" src="'+rolePortraitURL(role)+'" alt="Retrato del '+role+'"/>':'')+'<b style="min-width:120px">'+role+'</b><span class="mono" style="font-size:18px">'+(original?body.name+' · '+roleLook(role).silueta:'Cuerpo patrón Tripo · Antimaterial Barrett M82-Air')+' · '+body.hp+' PV · '+body.energy+' ⚡ · mover '+body.moveCost+' ⚡/casilla</span><span style="flex:1;min-width:220px" class="sub">Armas: '+arEsc(weapons)+'.</span>'+helpTipMarkup('rol: '+role,kitText(ROLES[role].desc),{inline:true})+'</div>';
  }).join('');
}

export function buildNationKitPanel(){
  const panel=document.getElementById('nationKitPanel');if(!panel)return;
  /* Todo el kit que la partida da de verdad, con rol, cargas y coste
     tomados de makeUnit y de las constantes de gadgets/missions. */
  const rows=[
    [kitName('grenade'),'Comando 2, resto 1 · 75 centro y 35 adyacentes · lanza 3 · 2 ⚡'],
    [kitName('smoke'),'Espía 2 · cruz 2 rondas · lanza 4 · 2 ⚡'],
    [kitName('flash'),'Comando 2 · radio 1: −6 ⚡ y −25 puntería · lanza 4 · 2 ⚡'],
    [kitName('cover'),'Ingeniero 2 · 60 PV · adyacente · 3 ⚡'],
    [kitName('gas'),'Artillero 2 · 12 por turno, 2 rondas · lanza 3 · 3 ⚡'],
    [kitName('molotov'),'Artillero 2 · 15 por turno, 2 rondas · lanza 3 · 3 ⚡'],
    [kitName('bees'),'Espía 1 · 8 por turno, 2 turnos · alcance 4 · 2 ⚡'],
    [kitName('tranq'),'Espía 1 · aturde sin daño · alcance 3 · 2 ⚡'],
    [kitName('water'),'Comando 2 · empuja 2 sin daño · alcance 3 · 3 ⚡'],
    [kitName('shield'),'Comando 1 · recibe el 55 % del daño · 3 ⚡'],
    [kitName('arty'),'Artillero 2 · 60 centro y 35 en radio 1 · alcance 3 · 4 ⚡'],
    [kitName('orbital'),'Artillero 1 · 80 en una casilla · alcance 6 · 4 ⚡'],
    [kitName('teleport'),'Espía 1 · salta hasta 4 casillas · 3 ⚡'],
    [kitName('sweep'),'Espía 1 · revela invisibles en radio 3 · 2 ⚡'],
    [kitName('toolkit'),'Ingeniero 2 · repara 80 PV · alcance 2 · 3 ⚡'],
    [kitName('crate'),'Médico 2 · +75 PV a quien la recoja · adyacente · 3 ⚡'],
    [kitName('mine'),'Ingeniero 2 · oculta · 60 al pisarla · adyacente · 3 ⚡'],
    [kitName('turret'),'Ingeniero · 120 PV · adyacente · 5 ⚡'],
    [kitName('rocketTurret'),'Ingeniero · 100 PV · adyacente · 60 y 30 en radio 1 · 5 ⚡'],
    [kitName('medkit'),'Médico · cura 80 PV o repara el dron · 3 ⚡ · reanimación 4 ⚡'],
    [kitName('secondary'),'Todos · 22 daño · alcance 3 · 1 ⚡']
  ];
  panel.classList.add('has-help');
  panel.innerHTML=helpTipMarkup('equipo de Nación','Kit de academia completo de la escuadra: las 21 piezas que la partida da de verdad, con rol, cargas, daño, alcance y coste. En partida cada soldado lleva el cuerpo patrón Tripo y la Antimaterial Barrett M82-Air; el arma equipada manda en daño, alcance y coste.')+
    '<details class="kit-details"><summary>Equipo de Nación · 21 piezas</summary>'+
    rows.map(row=>'<div style="display:flex;gap:10px;padding:7px 0;border-bottom:1px dashed var(--line);flex-wrap:wrap"><b style="min-width:220px">'+row[0]+'</b><span class="sub">'+row[1]+'</span></div>').join('')+'</details>';
}

export function openDeployable3D(key){
  if(isNationWorld())return false;
  const prop=DEPLOYABLES.find(item=>item.key===key);
  if(!prop)return false;
  arOpen({kind:'props',key:prop.key,file:prop.file,label:prop.label,inspect:true});
  return true;
}

if(typeof window!=='undefined'&&!window.openDeployable3D)window.openDeployable3D=openDeployable3D;
