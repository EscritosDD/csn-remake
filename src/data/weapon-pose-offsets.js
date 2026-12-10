export const WEAPON_POSE_OFFSETS={
  'Tree Mendez':{pos:[0,-0.015,0],meleeAxisZ:-0.28},
  'Tito Tesla':{pos:[0,0.01,-0.018]},
  'Diseño Meshy 09':{pos:[0,0.035,0.018]},
  'Diseño Meshy 10':{pos:[0,0.035,0.018]},
  'Diseño Meshy 11':{pos:[0,0.035,0.018]},
  'Diseño Meshy 12':{pos:[0,0.035,0.018]},
  'Diseño Meshy 13':{pos:[0,0.035,0.018]},
  'Francotirador de España':{pos:[0,0.018,0.012]}
};
export function weaponPoseOffsetFor(un,clipKey){
  const name=un&&(un.charName||un.name||'');const base=WEAPON_POSE_OFFSETS[name];if(!base)return null;
  const melee=!!clipKey&&/^(idleMelee|melee|melee[A-Z])/.test(clipKey)&&name==='Tree Mendez';
  return {pos:base.pos||[0,0,0],rotZ:melee?(base.meleeAxisZ||0):0};
}
