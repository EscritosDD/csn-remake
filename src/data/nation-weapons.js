import { ARMAS_PROPIAS, ARMAS_PROPIAS_BY_ID, armasPropiasForRole } from './armas-propias.js';
import { WEAPONS } from './weapons.js';
import { lsGet, lsSet } from '../core/storage.js';

export const LS_NATION_LOADOUT='csn_nation_loadout_v1';

export const NATION_WEAPON_COMBAT_CAT={
  'Herramientas':'Cuerpo a cuerpo',
  'Equipo médico':'Cuerpo a cuerpo'
};

export function nationWeaponCombatCat(cat){
  return NATION_WEAPON_COMBAT_CAT[cat]||cat;
}

export function isNationWeaponId(id){
  return !!(id&&ARMAS_PROPIAS_BY_ID[id]);
}

export function weaponDisplayName(weapon){
  const own=weapon&&ARMAS_PROPIAS_BY_ID[weapon];
  if(own)return own.name;
  const entry=weapon&&WEAPONS[weapon];
  return (entry&&entry.name)||weapon||'';
}

function nationMeshFileFor(weapon){
  if(weapon.id==='csn_tac50_sniper')return 'CSN-SR-07';
  if(weapon.id==='csn_vulcan_minigun')return 'Minigun';
  const name=weapon.name.toLowerCase();
  switch(weapon.cat){
    case 'Francotirador':return weapon.dmg>=68?'M95':'SniperRifle_weapon';
    case 'Ametralladoras':return 'LightMachineGun';
    case 'Subfusiles':return name.includes('p90')?'Uzi':'MP5K';
    case 'Fusiles de asalto':return /^(ak|galil|fal|hk417|scar-h)/.test(name)?'Rifle':'AssaultRifle';
    case 'Escopetas':return /spas|aa-12|origin|vepr/.test(name)?'RiotShotgun':'Shotgun';
    case 'Lanzacohetes':return 'RPG';
    case 'Lanzagranadas':return 'RPG';
    case 'Pistolas':return /revolver|1911|desert eagle/.test(name)?'Revolver':'Pistol';
    case 'Cuerpo a cuerpo':
      if(/katana|saber/.test(name))return 'Katana';
      if(/sledgehammer/.test(name))return 'SledgeHammer';
      if(/tomahawk|axe/.test(name))return 'WoodAxe';
      if(/baton/.test(name))return 'SpikedClub_weapon';
      return 'Knife';
    case 'Herramientas':return 'SpikedClub_weapon';
    case 'Equipo médico':return /baton/.test(name)?'SpikedClub_weapon':'Knife';
    default:return 'AssaultRifle';
  }
}

export const NATION_WEAPON_MESH_FILE=Object.fromEntries(
  ARMAS_PROPIAS.map(weapon=>[weapon.id,nationMeshFileFor(weapon)])
);

export function nationWeaponMeshFile(id){
  return NATION_WEAPON_MESH_FILE[id]||null;
}

export const NATION_WEAPON_TIER_TINT={
  bronce:{color:'#c98a4b',mix:0.42,emissive:'#3a1e08',emissiveIntensity:0.18,metalness:0.35,roughness:0.55},
  plata:{color:'#d7dde6',mix:0.30,emissive:'#20262e',emissiveIntensity:0.14,metalness:0.55,roughness:0.38},
  oro:{color:'#f0c040',mix:0.45,emissive:'#4a2f04',emissiveIntensity:0.28,metalness:0.65,roughness:0.32},
  soberano:{color:'#b18cff',mix:0.48,emissive:'#2c1454',emissiveIntensity:0.45,metalness:0.70,roughness:0.26}
};

export function nationWeaponTierTint(metal){
  return NATION_WEAPON_TIER_TINT[metal]||NATION_WEAPON_TIER_TINT.bronce;
}

export const NATION_WEAPON_GRIP_OFFSETS={
  'Francotirador':[0,0.004,0],
  'Ametralladoras':[0,-0.004,0],
  'Subfusiles':[0,0.002,0],
  'Fusiles de asalto':[0,0,0],
  'Escopetas':[0,-0.002,0],
  'Lanzacohetes':[0,0.010,0],
  'Lanzagranadas':[0,0.006,0],
  'Pistolas':[0,0.002,0],
  'Cuerpo a cuerpo':[0,0.004,0]
};

export function nationWeaponGripOffset(weapon){
  const own=weapon&&ARMAS_PROPIAS_BY_ID[weapon];
  if(!own)return null;
  const pos=NATION_WEAPON_GRIP_OFFSETS[nationWeaponCombatCat(own.cat)];
  return pos?pos.slice():null;
}

export const NATION_WEAPON_SOUND_PROFILES={
  'Francotirador':{shots:1,noiseDur:0.42,noiseVol:0.30,filterFrom:5200,filterTo:220,thumpFreq:110,thumpDur:0.34,thumpVol:0.22,spacing:0},
  'Ametralladoras':{shots:5,noiseDur:0.10,noiseVol:0.20,filterFrom:3800,filterTo:500,thumpFreq:130,thumpDur:0.09,thumpVol:0.13,spacing:0.085},
  'Subfusiles':{shots:4,noiseDur:0.07,noiseVol:0.16,filterFrom:4600,filterTo:700,thumpFreq:170,thumpDur:0.06,thumpVol:0.09,spacing:0.065},
  'Fusiles de asalto':{shots:3,noiseDur:0.11,noiseVol:0.20,filterFrom:4200,filterTo:450,thumpFreq:140,thumpDur:0.10,thumpVol:0.12,spacing:0.095},
  'Escopetas':{shots:1,noiseDur:0.30,noiseVol:0.32,filterFrom:3000,filterTo:180,thumpFreq:85,thumpDur:0.28,thumpVol:0.24,spacing:0},
  'Lanzacohetes':{shots:1,noiseDur:0.70,noiseVol:0.26,filterFrom:2400,filterTo:120,thumpFreq:60,thumpDur:0.55,thumpVol:0.20,spacing:0},
  'Lanzagranadas':{shots:1,noiseDur:0.22,noiseVol:0.22,filterFrom:1800,filterTo:200,thumpFreq:95,thumpDur:0.20,thumpVol:0.16,spacing:0},
  'Pistolas':{shots:1,noiseDur:0.12,noiseVol:0.20,filterFrom:5000,filterTo:600,thumpFreq:190,thumpDur:0.08,thumpVol:0.10,spacing:0},
  'Cuerpo a cuerpo':{shots:1,noiseDur:0.16,noiseVol:0.10,filterFrom:2600,filterTo:500,thumpFreq:240,thumpDur:0.10,thumpVol:0.06,spacing:0}
};

export function nationWeaponSoundProfile(cat,weapon){
  const own=weapon&&ARMAS_PROPIAS_BY_ID[weapon];
  const key=nationWeaponCombatCat(own?own.cat:cat);
  const base=NATION_WEAPON_SOUND_PROFILES[key]||NATION_WEAPON_SOUND_PROFILES['Fusiles de asalto'];
  let hash=0;
  const seed=String(weapon||key);
  for(let i=0;i<seed.length;i++)hash=(hash*31+seed.charCodeAt(i))>>>0;
  const pitch=0.92+(hash%17)/100;
  return Object.assign({},base,{cat:key,pitch:pitch});
}

function nationWeaponCombatEntry(weapon){
  const cat=nationWeaponCombatCat(weapon.cat);
  const entry={
    name:weapon.name,
    dmg:weapon.dmg,
    rng:weapon.rng,
    cost:weapon.cost,
    cat:cat,
    real:weapon.slot+' · '+weapon.cat+' · arma propia de Nación',
    note:weapon.desc,
    nation:true,
    role:weapon.role,
    slot:weapon.slot
  };
  if(cat==='Ametralladoras')entry.supp=true;
  if(cat==='Lanzacohetes'){entry.aoe=true;entry.kb=1;}
  if(cat==='Lanzagranadas')entry.aoe=true;
  if(cat==='Escopetas')entry.kb=1;
  if(cat==='Cuerpo a cuerpo'&&weapon.dmg>=52)entry.kb=1;
  return entry;
}

export function registerNationWeapons(){
  for(const weapon of ARMAS_PROPIAS){
    if(!WEAPONS[weapon.id])WEAPONS[weapon.id]=nationWeaponCombatEntry(weapon);
  }
  return ARMAS_PROPIAS.length;
}

registerNationWeapons();

export function nationWeaponsForRole(role){
  return armasPropiasForRole(role);
}

export const NATION_DEFAULT_WEAPON={
  'Francotirador':'csn_tac50_sniper',
  'Artillero':'csn_m249_saw',
  'Espía':'csn_vityaz_spy',
  'Médico':'csn_g36c_medic',
  'Ingeniero':'csn_spas12_engineer',
  'Comando':'csn_m4_carbine',
  'Capitán':'csn_hk417_officer'
};

export function defaultNationWeaponForRole(role){
  const chosen=NATION_DEFAULT_WEAPON[role];
  if(chosen&&ARMAS_PROPIAS_BY_ID[chosen]&&ARMAS_PROPIAS_BY_ID[chosen].role===role)return chosen;
  const list=armasPropiasForRole(role);
  const main=list.find(weapon=>weapon.slot==='Principal');
  return main?main.id:(list[0]?list[0].id:null);
}

export function nationAiWeaponForRole(role,rngFn){
  const list=armasPropiasForRole(role).filter(weapon=>weapon.slot==='Principal');
  if(!list.length)return defaultNationWeaponForRole(role);
  const roll=typeof rngFn==='function'?rngFn():Math.random();
  const index=Math.min(list.length-1,Math.max(0,Math.floor(roll*list.length)));
  return list[index].id;
}

export function nationLoadoutParse(raw){
  let data=raw;
  if(typeof raw==='string'){
    if(!raw)return {A:{},B:{}};
    try{data=JSON.parse(raw);}catch(e){return {A:{},B:{}};}
  }
  const out={A:{},B:{}};
  if(!data||typeof data!=='object'||Array.isArray(data))return out;
  for(const team of ['A','B']){
    const side=data[team];
    if(!side||typeof side!=='object'||Array.isArray(side))continue;
    for(const role of Object.keys(side)){
      const own=ARMAS_PROPIAS_BY_ID[side[role]];
      if(own&&own.role===role)out[team][role]=own.id;
    }
  }
  return out;
}

export function nationLoadoutLoad(){
  return nationLoadoutParse(lsGet(LS_NATION_LOADOUT));
}

export function nationLoadoutSave(loadout){
  const clean=nationLoadoutParse(loadout);
  lsSet(LS_NATION_LOADOUT,JSON.stringify(clean));
  return clean;
}

export function nationLoadoutWeapon(team,role,loadout){
  const data=loadout?nationLoadoutParse(loadout):nationLoadoutLoad();
  const side=data[team==='B'?'B':'A']||{};
  return side[role]||defaultNationWeaponForRole(role);
}

export function nationLoadoutSet(team,role,id){
  const own=ARMAS_PROPIAS_BY_ID[id];
  if(!own||own.role!==role)return null;
  const data=nationLoadoutLoad();
  data[team==='B'?'B':'A'][role]=id;
  nationLoadoutSave(data);
  return id;
}

export function weaponTierLabelForIndex(tierIndex){
  const tier=Math.max(0,Math.min(15,Math.floor(Number(tierIndex))||0));
  if(tier>=15)return '5★ Soberano';
  const stars=Math.floor(tier/3)+1;
  const metal=['Bronce','Plata','Oro'][tier%3];
  return stars+'★ '+metal;
}
