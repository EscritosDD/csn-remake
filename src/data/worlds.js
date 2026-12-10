export const WORLD_ORIGINAL='original';
export const WORLD_NATION='nation';
export const LS_WORLD='csn_world_mode_v1';

let activeWorld=WORLD_NATION;

export function setWorldMode(mode){
  activeWorld=mode===WORLD_ORIGINAL?WORLD_ORIGINAL:WORLD_NATION;
  if(typeof document!=='undefined')document.documentElement.dataset.world=activeWorld;
  return activeWorld;
}

export function getWorldMode(){return activeWorld;}
export function isOriginalWorld(){return activeWorld===WORLD_ORIGINAL;}
export function isNationWorld(){return activeWorld===WORLD_NATION;}

export const WORLD_META={
  original:{id:WORLD_ORIGINAL,label:'Juego original',subtitle:'RAD Soldiers',tag:'Modo Historia · IPA'},
  nation:{id:WORLD_NATION,label:'Nación',subtitle:'CSN propio',tag:'Modo competitivo'}
};
