import { ROLES } from './roles.js';
import { lsGet, lsSet } from '../core/storage.js';

export const NATION_SKINS_KEY='csn_nation_skins_v1';
export const NATION_SKINS=Object.fromEntries(Object.keys(ROLES).map(role=>[
  role,[
    {id:'base',label:role==='Francotirador'?'España · base':'Base',model:role==='Francotirador'?'francotirador':null},
    {id:'camuflaje',label:'Camuflaje',model:null},
    {id:'operaciones',label:'Operaciones',model:null}
  ]
]));

export function nationSkinForRole(role,id){
  const skins=NATION_SKINS[role]||[];
  return skins.find(skin=>skin.id===id&&(skin.id==='base'||skin.model))||skins[0]||null;
}

export function nationSkinLoad(){
  let saved={};
  try{saved=JSON.parse(lsGet(NATION_SKINS_KEY)||'{}')||{};}catch(error){}
  return Object.fromEntries(Object.keys(NATION_SKINS).map(role=>[role,nationSkinForRole(role,saved[role]).id]));
}

export function nationSkinSet(role,id){
  const skin=(NATION_SKINS[role]||[]).find(item=>item.id===id&&(item.id==='base'||item.model));
  if(!skin)return false;
  const saved=nationSkinLoad();
  saved[role]=id;
  lsSet(NATION_SKINS_KEY,JSON.stringify(saved));
  return true;
}
