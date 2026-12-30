import { lsGet, lsRemove, lsSet } from '../core/storage.js';
import { saveGameFlush } from '../core/save-game.js';
import {
  WEAPON_LEVEL_MAX, WEAPON_LEVEL_MIN, WEAPON_TIER_MAX, WEAPON_TIER_MIN,
  clampWeaponLevel, clampWeaponTier, weaponLevelTitle, weaponMetalForTier,
  weaponProgressInfo, weaponProgressKey, weaponProgressLoad, weaponProgressParse,
  weaponProgressSave, weaponStarBonusForTier, weaponStarsForTier, weaponTierLabel,
  weaponXpForLevel, WEAPON_METAL_LABELS
} from './weapon-progress.js';

export const WEAPON_DEV_BACKUP_KEY='csn_weapon_dev_backup_v1';

export function weaponDevTierLabel(tierIndex){
  const tier=clampWeaponTier(tierIndex);
  return tier>=WEAPON_TIER_MAX?'Suprema · '+weaponTierLabel(tier):weaponTierLabel(tier);
}

export function weaponDevPreviewInit(weaponId,state){
  const info=weaponProgressInfo(weaponId,state);
  if(!info)return null;
  return {
    weaponId:info.id,
    tierIndex:info.tierIndex,
    level:info.level,
    realTierIndex:info.tierIndex,
    realLevel:info.level,
    owned:info.owned
  };
}

export function weaponDevPreviewSet(preview,patch){
  if(!preview)return null;
  const next=Object.assign({},preview);
  const p=patch||{};
  if(p.tierIndex!==undefined)next.tierIndex=clampWeaponTier(p.tierIndex);
  if(p.tierDelta!==undefined)next.tierIndex=clampWeaponTier(next.tierIndex+Math.floor(Number(p.tierDelta)||0));
  if(p.level!==undefined)next.level=clampWeaponLevel(p.level);
  if(p.levelDelta!==undefined)next.level=clampWeaponLevel(next.level+Math.floor(Number(p.levelDelta)||0));
  return next;
}

export function weaponDevPreviewInfo(preview){
  if(!preview)return null;
  const tier=clampWeaponTier(preview.tierIndex);
  const level=clampWeaponLevel(preview.level);
  const metal=weaponMetalForTier(tier);
  return {
    tierIndex:tier,
    tierCount:WEAPON_TIER_MAX-WEAPON_TIER_MIN+1,
    tierLabel:weaponDevTierLabel(tier),
    stars:weaponStarsForTier(tier),
    metal:metal,
    metalLabel:WEAPON_METAL_LABELS[metal],
    bonus:weaponStarBonusForTier(tier),
    level:level,
    levelMin:WEAPON_LEVEL_MIN,
    levelMax:WEAPON_LEVEL_MAX,
    levelTitle:weaponLevelTitle(level),
    differs:tier!==preview.realTierIndex||level!==preview.realLevel
  };
}

function wdState(state){return state?weaponProgressParse(state):weaponProgressLoad();}

function wdBackupRaw(){
  let data=null;
  try{data=JSON.parse(lsGet(WEAPON_DEV_BACKUP_KEY)||'null');}catch(e){data=null;}
  return data&&typeof data.key==='string'?data:null;
}

export function weaponDevBackup(weaponId){
  const key=weaponProgressKey(weaponId);
  if(!key)return null;
  const data=wdBackupRaw();
  return data&&data.key===key?data:null;
}

export function weaponDevApply(weaponId,preview,state){
  const key=weaponProgressKey(weaponId);
  if(!key||!preview)return {ok:false,reason:'unknown-weapon'};
  const data=wdState(state);
  const previous=data.weapons[key]?Object.assign({},data.weapons[key]):null;
  const raw=wdBackupRaw();
  if(raw&&raw.key!==key)return {ok:false,reason:'backup-pending',backup:raw};
  const existing=raw;
  const backup=existing||{weaponId:preview.weaponId,key:key,entry:previous};
  if(!existing)lsSet(WEAPON_DEV_BACKUP_KEY,JSON.stringify(backup));
  data.weapons[key]={
    xp:weaponXpForLevel(preview.level),
    tier:clampWeaponTier(preview.tierIndex),
    owned:true
  };
  const saved=weaponProgressSave(data);
  try{saveGameFlush();}catch(e){}
  return {ok:true,backup:backup,info:weaponProgressInfo(weaponId,saved),state:saved};
}

export function weaponDevRevert(weaponId,state){
  const key=weaponProgressKey(weaponId);
  const backup=weaponDevBackup(weaponId);
  if(!key||!backup)return {ok:false,reason:'no-backup'};
  const data=wdState(state);
  if(backup.entry)data.weapons[key]=Object.assign({},backup.entry);
  else delete data.weapons[key];
  const saved=weaponProgressSave(data);
  lsRemove(WEAPON_DEV_BACKUP_KEY);
  try{saveGameFlush();}catch(e){}
  return {ok:true,info:weaponProgressInfo(weaponId,saved),state:saved};
}
