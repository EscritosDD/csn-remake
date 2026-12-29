import { nationWeaponGripOffset } from './nation-weapons.js';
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
  const name=un&&(un.charName||un.name||'');const base=WEAPON_POSE_OFFSETS[name];
  const classPos=un?nationWeaponGripOffset(un.weapon):null;
  if(!base&&!classPos)return null;
  const melee=!!clipKey&&/^(idleMelee|melee|melee[A-Z])/.test(clipKey)&&name==='Tree Mendez';
  const pos=[0,0,0];
  if(base&&base.pos)for(let i=0;i<3;i++)pos[i]+=base.pos[i]||0;
  if(classPos)for(let i=0;i<3;i++)pos[i]+=classPos[i]||0;
  return {pos:pos,rotZ:melee?(base.meleeAxisZ||0):0};
}
