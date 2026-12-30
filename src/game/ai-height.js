export function aiHeightAdjust(height,targetHeight,weaponRng){
  const dh=(height||0)-(targetHeight||0);
  if(dh>0)return -dh*(weaponRng>=8?2:weaponRng>=5?1.5:1);
  if(dh<0)return -dh*0.5;
  return 0;
}

export function aiObjectiveHold(mode,inObjective,hasCleanShot){
  return mode==='baliza'&&!!inObjective&&!!hasCleanShot;
}
