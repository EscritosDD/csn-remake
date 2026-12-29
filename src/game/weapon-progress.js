import { CSN_WEAPONS } from '../data/weapons-csn.js';
import { ARMAS_PROPIAS, ARMAS_PROPIAS_BY_ID } from '../data/armas-propias.js';
import { lsGet, lsSet } from '../core/storage.js';

export const WEAPON_PROGRESS_KEY='csn_weapon_progress_v1';
export const WEAPON_LEVEL_MIN=1;
export const WEAPON_LEVEL_MAX=100;
export const STAR_DMG_STEP=0.01;
export const WEAPON_METALS=['bronce','plata','oro'];
export const WEAPON_METAL_LABELS={bronce:'Bronce',plata:'Plata',oro:'Oro',soberano:'Soberano'};

const WEAPON_PROGRESS_KEYS=new Set([
  ...Object.keys(CSN_WEAPONS),
  ...ARMAS_PROPIAS.map(weapon=>weapon.progressKey)
]);

export function weaponProgressKey(name){
  if(typeof name!=='string')return null;
  if(ARMAS_PROPIAS_BY_ID[name])return ARMAS_PROPIAS_BY_ID[name].progressKey;
  return WEAPON_PROGRESS_KEYS.has(name)?name:null;
}

export function isCsnWeapon(name){
  return weaponProgressKey(name)!==null;
}

export function clampWeaponLevel(value){
  const n=Math.floor(Number(value));
  if(!Number.isFinite(n))return WEAPON_LEVEL_MIN;
  return Math.min(WEAPON_LEVEL_MAX,Math.max(WEAPON_LEVEL_MIN,n));
}

export function weaponStarsForLevel(level){
  const n=clampWeaponLevel(level);
  if(n>=100)return 5;
  return Math.min(5,Math.floor(n/20)+1);
}

export function weaponMetalForLevel(level){
  const n=clampWeaponLevel(level);
  if(n>=100)return 'soberano';
  const stars=weaponStarsForLevel(n);
  const start=stars===1?1:(stars-1)*20;
  const end=stars*20-1;
  const third=Math.min(2,Math.floor((n-start)*3/(end-start+1)));
  return WEAPON_METALS[third];
}

export function weaponTierIndexForLevel(level){
  const n=clampWeaponLevel(level);
  if(n>=100)return 15;
  return (weaponStarsForLevel(n)-1)*3+WEAPON_METALS.indexOf(weaponMetalForLevel(n));
}

export function weaponTierLabelForLevel(level){
  const n=clampWeaponLevel(level);
  return weaponStarsForLevel(n)+'★ '+WEAPON_METAL_LABELS[weaponMetalForLevel(n)]+' · Nv. '+n;
}

export function weaponTierStartLevel(tierIndex){
  const tier=Math.min(15,Math.max(0,Math.floor(Number(tierIndex))||0));
  for(let level=WEAPON_LEVEL_MIN;level<=WEAPON_LEVEL_MAX;level++){
    if(weaponTierIndexForLevel(level)===tier)return level;
  }
  return WEAPON_LEVEL_MAX;
}

export function weaponLevelSet(name,level,progress){
  const key=weaponProgressKey(name);
  if(!key)return null;
  const data=progress?weaponProgressParse(progress):weaponProgressLoad();
  data[key]=clampWeaponLevel(level);
  const saved=weaponProgressSave(data);
  return weaponProgressInfo(name,saved);
}

export function weaponStarBonusForLevel(level){
  return (weaponStarsForLevel(level)-1)*STAR_DMG_STEP;
}

export function weaponStarBonusApplies(gate){
  if(!gate||gate.team!=='A'||!gate.nationWorld)return false;
  if(gate.mode==='guerra'||gate.mode==='campana'||gate.mode==='tutorial'||gate.isTutorial)return false;
  return isCsnWeapon(gate.weapon);
}

export function weaponStarBonusForUnit(gate,progress){
  if(!weaponStarBonusApplies(gate))return 0;
  return weaponStarBonusForLevel(weaponLevelGet(gate.weapon,progress));
}

export function weaponUpgradeCost(level){
  const n=clampWeaponLevel(level);
  if(n>=WEAPON_LEVEL_MAX)return null;
  return Math.max(5,Math.round((5*n+0.06*n*n)/5)*5);
}

export function weaponUpgradeTotalCost(fromLevel,toLevel){
  const from=clampWeaponLevel(fromLevel==null?WEAPON_LEVEL_MIN:fromLevel);
  const to=clampWeaponLevel(toLevel==null?WEAPON_LEVEL_MAX:toLevel);
  let total=0;
  for(let n=from;n<to;n++)total+=weaponUpgradeCost(n);
  return total;
}

export function weaponProgressParse(raw){
  let data=raw;
  if(typeof raw==='string'){
    if(!raw)return {};
    try{data=JSON.parse(raw);}catch(e){return {};}
  }
  if(!data||typeof data!=='object'||Array.isArray(data))return {};
  const out={};
  for(const name of Object.keys(data)){
    const value=Number(data[name]);
    if(Number.isFinite(value))out[name]=clampWeaponLevel(value);
  }
  return out;
}

export function weaponProgressLoad(){
  return weaponProgressParse(lsGet(WEAPON_PROGRESS_KEY));
}

export function weaponProgressSave(progress){
  const clean=weaponProgressParse(progress);
  lsSet(WEAPON_PROGRESS_KEY,JSON.stringify(clean));
  return clean;
}

export function weaponLevelGet(name,progress){
  const key=weaponProgressKey(name);
  if(!key)return null;
  const data=progress?weaponProgressParse(progress):weaponProgressLoad();
  return clampWeaponLevel(data[key]==null?WEAPON_LEVEL_MIN:data[key]);
}

export function weaponProgressInfo(name,progress){
  const level=weaponLevelGet(name,progress);
  if(level===null)return null;
  return {
    name:weaponProgressKey(name),
    level:level,
    stars:weaponStarsForLevel(level),
    metal:weaponMetalForLevel(level),
    metalLabel:WEAPON_METAL_LABELS[weaponMetalForLevel(level)],
    sovereign:level>=WEAPON_LEVEL_MAX,
    tierIndex:weaponTierIndexForLevel(level),
    label:weaponTierLabelForLevel(level),
    bonus:weaponStarBonusForLevel(level),
    nextCost:weaponUpgradeCost(level)
  };
}

export function weaponUpgrade(name,coins,progress){
  const key=weaponProgressKey(name);
  if(!key)return {ok:false,reason:'not-csn',name:name};
  if(!coins||typeof coins.get!=='function'||typeof coins.set!=='function')return {ok:false,reason:'coins-unavailable',name:name};
  const data=progress?weaponProgressParse(progress):weaponProgressLoad();
  const info=weaponProgressInfo(name,data);
  if(info.nextCost===null)return {ok:false,reason:'max',name:name,info:info};
  const balance=Math.max(0,Math.floor(Number(coins.get()))||0);
  if(balance<info.nextCost)return {ok:false,reason:'coins',name:name,info:info,cost:info.nextCost,balance:balance};
  coins.set(balance-info.nextCost);
  data[key]=info.level+1;
  const saved=weaponProgressSave(data);
  return {ok:true,reason:'upgraded',name:key,cost:info.nextCost,balance:balance-info.nextCost,info:weaponProgressInfo(name,saved)};
}
