const fs=require('fs');const path=require('path');
const dirs=[
  ['original',path.join(__dirname,'../assets/soldier/bodies'),/_rig\.json$/],
  ['propio',path.join(__dirname,'../assets/personajes_propios'),/_rig\.json$/]
];
function vadd(a,b){return [a[0]+b[0],a[1]+b[1],a[2]+b[2]]}
function vsub(a,b){return [a[0]-b[0],a[1]-b[1],a[2]-b[2]]}
function norm(a){return Math.sqrt(a[0]*a[0]+a[1]*a[1]+a[2]*a[2])}
function chainPos(rig,names){
  const bones=rig.bones||[];const world=[];
  for(let i=0;i<bones.length;i++){
    const b=bones[i];let p=b.pos||[0,0,0];
    if(b.parent>=0&&world[b.parent])p=vadd(world[b.parent],p);
    world[i]=p;
  }
  const byName=Object.fromEntries(bones.map((b,i)=>[b.name,i]));
  const pts={};for(const n of names)if(byName[n]!=null)pts[n]=world[byName[n]];
  const out={};
  if(pts['Bip001 R UpperArm']&&pts['Bip001 R Forearm'])out.rightForearm=norm(vsub(pts['Bip001 R Forearm'],pts['Bip001 R UpperArm']));
  if(pts['Bip001 R Forearm']&&pts['Bip001 R Hand'])out.rightHandReach=norm(vsub(pts['Bip001 R Hand'],pts['Bip001 R Forearm']));
  if(pts['Bip001 L UpperArm']&&pts['Bip001 L Forearm'])out.leftForearm=norm(vsub(pts['Bip001 L Forearm'],pts['Bip001 L UpperArm']));
  if(pts['Bip001 L Forearm']&&pts['Bip001 L Hand'])out.leftHandReach=norm(vsub(pts['Bip001 L Hand'],pts['Bip001 L Forearm']));
  if(pts['Bip001 R Hand']&&pts['Bip001 L Hand'])out.handSpan=norm(vsub(pts['Bip001 R Hand'],pts['Bip001 L Hand']));
  if(pts['Bip001 R UpperArm']&&pts['Bip001 L UpperArm'])out.shoulderSpan=norm(vsub(pts['Bip001 R UpperArm'],pts['Bip001 L UpperArm']));
  return out;
}
console.log('Auditoría numérica de acoplamiento — rigs, no modifica armas protegidas');
for(const [group,dir,re] of dirs){
  for(const name of fs.readdirSync(dir).filter(n=>re.test(n)).sort()){const rig=JSON.parse(fs.readFileSync(path.join(dir,name),'utf8'));const m=chainPos(rig,['Bip001 L UpperArm','Bip001 L Forearm','Bip001 L Hand','Bip001 R UpperArm','Bip001 R Forearm','Bip001 R Hand']);
    console.log(`${group.padEnd(8)} ${name.replace(/_rig\.json$/,'').padEnd(24)} `+Object.entries(m).map(([k,v])=>`${k}=${v.toFixed(4)}`).join(' '));
  }
}
