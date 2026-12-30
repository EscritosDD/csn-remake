export function aiHeightAdjust(height,targetHeight,weaponRng){
  const dh=(height||0)-(targetHeight||0);
  if(dh>0)return -dh*(weaponRng>=8?2:weaponRng>=5?1.5:1);
  if(dh<0)return -dh*0.5;
  return 0;
}

export function aiObjectiveHold(mode,inObjective){
  return mode==='baliza'&&!!inObjective;
}

export function aiBeaconApproach(weaponRng,alliesAlive){
  if(weaponRng>=8&&alliesAlive>0)return 3;
  return 0;
}
export function aiTurretSpot(unit,spots,isBlocked){
  const dirs=[[1,0],[-1,0],[0,1],[0,-1]];
  const exits=dirs.map(d=>({x:unit.x+d[0],y:unit.y+d[1]})).filter(p=>!isBlocked(p.x,p.y));
  const safe=(spots||[]).filter(p=>exits.some(e=>e.x!==p.x||e.y!==p.y));
  if(!safe.length)return null;
  return safe.slice().sort((a,b)=>{
    const exitsAfter=p=>exits.filter(e=>e.x!==p.x||e.y!==p.y).length;
    return exitsAfter(b)-exitsAfter(a);
  })[0];
}
