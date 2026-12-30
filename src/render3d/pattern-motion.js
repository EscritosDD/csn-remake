import { clipPulse, fireWeaponFeedback, releasePendingVisualHit, _hitWhite } from './clips.js';
import { updateEnergySegs3 } from './scene.js';

/* Movimiento propio del patrón Tripo de Nación (frente 2, 30/12/2026).
   Orden de Dani: el cuerpo nuestro no se fuerza en el esqueleto, la pose
   ni los clips del juego original. Este módulo es su lógica completa:
   rig medido sobre el modelo (tools/patron-tripo.py), pose de reposo y
   apuntado propias, brazos por IK de dos huesos con objetivos de mano
   calculados para estas proporciones, piernas por FK con separación
   garantizada y animación por código. Nada aquí lee los clips heredados
   ni el rig del Archivo original, que conserva su lógica intacta.
   Espacio del patrón: x lateral (izquierda +), y profundidad (frente -),
   z arriba. Bind con orientación identidad en los 20 huesos. */

export const PATTERN_BONES=[
  ['Bip001',-1,[0,0,0]],['Bip001 Pelvis',0,[0,0,0.545]],
  ['Bip001 Spine',1,[0,0,0.660]],['Bip001 Spine1',2,[0,0,0.790]],
  ['Bip001 Neck',3,[0,0,0.905]],['Bip001 Head',4,[0,-0.010,0.965]],
  ['Bip001 L Clavicle',3,[0.070,0,0.875]],['Bip001 L UpperArm',6,[0.160,0.010,0.845]],
  ['Bip001 L Forearm',7,[0.315,0.015,0.735]],['Bip001 L Hand',8,[0.440,0.010,0.665]],
  ['Bip001 R Clavicle',3,[-0.070,0,0.875]],['Bip001 R UpperArm',10,[-0.160,0.010,0.845]],
  ['Bip001 R Forearm',11,[-0.315,0.015,0.735]],['Bip001 R Hand',12,[-0.440,0.010,0.665]],
  ['Bip001 L Thigh',1,[0.085,0,0.530]],['Bip001 L Calf',14,[0.090,0,0.300]],
  ['Bip001 L Foot',15,[0.085,-0.010,0.075]],['Bip001 R Thigh',1,[-0.085,0,0.530]],
  ['Bip001 R Calf',17,[-0.090,0,0.300]],['Bip001 R Foot',18,[-0.085,-0.010,0.075]]
];
export const PATTERN_FIRE_MS=320;
export const PATTERN_ONCE_MS={throw:900,deploy:850,interact:850,pickup:800};

const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const mul=(a,s)=>[a[0]*s,a[1]*s,a[2]*s];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const len=a=>Math.hypot(a[0],a[1],a[2])||1e-9;
const norm=a=>mul(a,1/len(a));
const lerp3=(a,b,k)=>[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k,a[2]+(b[2]-a[2])*k];
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const smooth=k=>{k=clamp(k,0,1);return k*k*(3-2*k);};

function qAxis(axis,ang){
  const s=Math.sin(ang/2);
  return [axis[0]*s,axis[1]*s,axis[2]*s,Math.cos(ang/2)];
}
function qMul(a,b){
  return [a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],
          a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],
          a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],
          a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
}
const qConj=q=>[-q[0],-q[1],-q[2],q[3]];
function qRot(q,v){
  const u=[q[0],q[1],q[2]];
  return add(add(v,mul(cross(u,v),2*q[3])),mul(cross(u,cross(u,v)),2));
}
function qFromTo(a,b){
  const d=clamp(dot(a,b),-1,1);
  if(d>0.99999)return [0,0,0,1];
  if(d<-0.99999){
    const axis=norm(cross(a,Math.abs(a[0])<0.9?[1,0,0]:[0,1,0]));
    return qAxis(axis,Math.PI);
  }
  const axis=cross(a,b),s=Math.sqrt((1+d)*2);
  return [axis[0]/s,axis[1]/s,axis[2]/s,s/2];
}
const AX=[1,0,0],AY=[0,1,0],AZ=[0,0,1];

/* IK de brazo: objetivo de muñeca en espacio del patrón, codo hacia
   abajo, fuera y atrás. Devuelve rotaciones locales de brazo y antebrazo. */
function armIk(side,target){
  const sIdx=side>0?7:11,eIdx=side>0?8:12,wIdx=side>0?9:13;
  const S=PATTERN_BONES[sIdx][2],E0=PATTERN_BONES[eIdx][2],W0=PATTERN_BONES[wIdx][2];
  const l1=len(sub(E0,S)),l2=len(sub(W0,E0));
  let toT=sub(target,S),d=len(toT);
  const dClamped=clamp(d,Math.abs(l1-l2)+0.02,l1+l2-0.004);
  toT=mul(toT,dClamped/d);d=dClamped;
  const dir=mul(toT,1/d);
  const a=(l1*l1-l2*l2+d*d)/(2*d),h=Math.sqrt(Math.max(0,l1*l1-a*a));
  const pole=norm([side*0.55,0.60,-1]);
  const poleOrtho=norm(sub(pole,mul(dir,dot(pole,dir))));
  const E=add(add(S,mul(dir,a)),mul(poleOrtho,h));
  const T=add(S,toT);
  const qUpper=qFromTo(norm(sub(E0,S)),norm(sub(E,S)));
  const qForeWorld=qFromTo(norm(sub(W0,E0)),norm(sub(T,E)));
  return {upper:qUpper,fore:qMul(qConj(qUpper),qForeWorld),elbow:E,wrist:T};
}

function legPose(side,swing,knee,abd){
  return {
    thigh:qMul(qAxis(AY,-side*abd),qAxis(AX,swing)),
    calf:qAxis(AX,knee),
    foot:qAxis(AX,-(swing+knee)*0.62)
  };
}

/* Pose completa por estado. t en segundos dentro del estado, phase es
   la fase de marcha en ciclos. Todo continuo para poder fundir. */
export function patternPose(state,t,phase,seed){
  const ph=phase||0,sd=seed||0;
  const rot={};
  let root=[0,0,0],rootQ=[0,0,0,1];
  const breath=Math.sin(t*1.5+sd*1.7);
  let lean=0.07+0.018*breath,roll=0.012*Math.sin(t*0.9+sd),yaw=0,headPitch=0.03+0.02*Math.sin(t*1.1+sd);
  let handR=[-0.115,-0.145,0.860],handL=[-0.040,-0.285,0.915];
  let legL=legPose(1,0.02,0.05,0.035),legR=legPose(-1,-0.02,0.05,0.035);
  const bob=0.004*breath;
  handR[2]+=bob;handL[2]+=bob;
  if(state==='walk'){
    const s=Math.sin(ph*Math.PI*2),c=Math.cos(ph*Math.PI*2);
    legL=legPose(1,-0.44*s,0.14+0.46*Math.max(0,Math.sin(ph*Math.PI*2-2.1)),0.03);
    legR=legPose(-1,0.44*s,0.14+0.46*Math.max(0,Math.sin(ph*Math.PI*2+Math.PI-2.1)),0.03);
    lean=0.13;roll=0.045*c;yaw=0.05*s;
    root=[0.012*c,0,0.016*Math.abs(c)-0.004];
    handR=[-0.12,-0.15,0.845+0.012*c];handL=[-0.04,-0.28,0.90-0.012*c];
  }else if(state==='turn'){
    const s=Math.sin(ph*Math.PI*2);
    legL=legPose(1,-0.28*s,0.30,0.05);legR=legPose(-1,0.28*s,0.30,0.05);
    lean=0.10;roll=0.06;yaw=0.10;root=[0,0,0.008];
  }else if(state==='fire'){
    const e=t<0.32?smooth(t/0.32):Math.exp(-(t-0.32)*5.5);
    const kick=t<0.32?0:Math.exp(-(t-0.32)*9);
    lean=0.07+0.05*e-0.10*kick;headPitch=0.03+0.04*e-0.05*kick;
    handR=[-0.115,-0.145+0.035*kick,0.860+0.012*e+0.018*kick];
    handL=[-0.040,-0.285+0.030*kick,0.915+0.012*e+0.022*kick];
    legL=legPose(1,-0.10,0.14,0.055);legR=legPose(-1,0.08,0.12,0.055);
    root=[0,0.020*kick,-0.006*e];
  }else if(state==='hit'){
    const e=Math.sin(Math.PI*clamp(t/0.45,0,1));
    lean=0.07-0.22*e;roll=0.14*e;headPitch=0.03-0.20*e;
    handR=[-0.16,-0.10,0.78-0.05*e];handL=[0.10,-0.20,0.78-0.05*e];
    legL=legPose(1,0.06*e,0.16*e,0.05);legR=legPose(-1,-0.04*e,0.14*e,0.05);
    root=[0.02*e,0.025*e,-0.01*e];
  }else if(state==='death'){
    const e=smooth(clamp(t/0.85,0,1));
    rootQ=qAxis(AX,-1.38*e);
    root=[0,0.08*e,0.17*e];
    lean=0.07*(1-e);headPitch=-0.25*e;
    handR=lerp3(handR,[-0.34,0.02,0.72],e);
    handL=lerp3(handL,[0.34,0.02,0.72],e);
    legL=legPose(1,0.22*e,0.42*e,0.07*e);
    legR=legPose(-1,0.14*e,0.32*e,0.07*e);
  }else if(state==='throw'){
    /* Lanza con la izquierda y la derecha no suelta la empuñadura:
       antes el rifle seguía a la mano que lanzaba y se agitaba. */
    const p=clamp(t/0.9,0,1);
    const back=[0.30,0.06,1.04],rel=[0.04,-0.36,0.99];
    handL=p<0.45?lerp3(handL,back,smooth(p/0.45))
      :p<0.62?lerp3(back,rel,smooth((p-0.45)/0.17))
      :lerp3(rel,[-0.040,-0.285,0.915],smooth((p-0.62)/0.38));
    handR=[-0.13,-0.17,0.78];
    lean=0.07-0.10*Math.sin(Math.PI*clamp(p/0.62,0,1))+0.12*smooth(clamp((p-0.45)/0.3,0,1));
    yaw=0.18*Math.sin(Math.PI*p);
  }else if(state==='deploy'||state==='interact'||state==='pickup'){
    const dur=state==='pickup'?0.8:0.85,p=clamp(t/dur,0,1),e=Math.sin(Math.PI*p);
    /* Una mano trabaja y la otra baja el rifle sin soltarlo: con las
       dos manos abajo el arma quedaba vertical entre las piernas. */
    handR=lerp3(handR,[-0.14,-0.20,0.66],e);
    handL=lerp3(handL,[0.10,-0.32,0.46],e);
    lean=0.07+0.30*e;headPitch=0.03+0.22*e;
    legL=legPose(1,-0.12*e,0.24*e,0.05);legR=legPose(-1,0.10*e,0.22*e,0.05);
    root=[0,0,-0.004*e];
  }else if(state==='victory'){
    const bounce=Math.abs(Math.sin(t*3.2+sd));
    handL=[0.30,-0.04,1.10+0.03*bounce];
    handR=[-0.15,-0.19,0.72];
    lean=0.02;headPitch=-0.06;roll=0.05*Math.sin(t*3.2+sd);
    root=[0,0,0.035*bounce];
    legL=legPose(1,-0.08,0.12,0.05);legR=legPose(-1,0.08,0.12,0.05);
  }
  rot[0]=rootQ;
  rot[1]=qMul(qAxis(AZ,roll),qAxis(AX,lean*0.35));
  rot[2]=qMul(qAxis(AZ,yaw*0.5),qAxis(AX,lean*0.35));
  rot[3]=qMul(qAxis(AZ,yaw*0.5),qAxis(AX,lean*0.30));
  rot[4]=qAxis(AX,headPitch*0.4);
  rot[5]=qMul(qAxis(AZ,-yaw*0.6),qAxis(AX,headPitch*0.6));
  const ikL=armIk(1,handL),ikR=armIk(-1,handR);
  rot[6]=qAxis(AY,-0.07);rot[7]=ikL.upper;rot[8]=ikL.fore;rot[9]=[0,0,0,1];
  rot[10]=qAxis(AY,0.07);rot[11]=ikR.upper;rot[12]=ikR.fore;rot[13]=[0,0,0,1];
  rot[14]=legL.thigh;rot[15]=legL.calf;rot[16]=legL.foot;
  rot[17]=legR.thigh;rot[18]=legR.calf;rot[19]=legR.foot;
  return {rot,root,handL:ikL.wrist,handR:ikR.wrist,elbowL:ikL.elbow,elbowR:ikR.elbow};
}

/* Cinemática directa pura para tests y verificación sin navegador. */
export function patternFk(pose){
  const worldQ=[],worldP=[];
  for(let i=0;i<PATTERN_BONES.length;i++){
    const parent=PATTERN_BONES[i][1],bind=PATTERN_BONES[i][2];
    const local=pose.rot[i]||[0,0,0,1];
    if(parent<0){
      worldQ[i]=local;
      worldP[i]=add(bind,pose.root||[0,0,0]);
    }else{
      worldQ[i]=qMul(worldQ[parent],local);
      const offset=sub(bind,PATTERN_BONES[parent][2]);
      worldP[i]=add(worldP[parent],qRot(worldQ[parent],offset));
    }
  }
  return {pos:worldP,quat:worldQ};
}

function applyPose(ud,pose,k){
  for(let i=0;i<ud.bones.length;i++){
    const q=pose.rot[i]||[0,0,0,1];
    if(!ud.curQ[i])ud.curQ[i]=new THREE.Quaternion();
    ud.curQ[i].slerp(new THREE.Quaternion(q[0],q[1],q[2],q[3]),k);
    ud.bones[i].quaternion.copy(ud.curQ[i]);
  }
  if(!ud._patternRoot)ud._patternRoot=new THREE.Vector3();
  ud._patternRoot.lerp(new THREE.Vector3(pose.root[0],pose.root[1],pose.root[2]),k);
  const base=ud.bindPos[0];
  ud.bones[0].position.set(base.x+ud._patternRoot.x,base.y+ud._patternRoot.y,base.z+ud._patternRoot.z);
}

/* Agarre calculado sobre este cuerpo: palmas desde muñeca y dirección
   del antebrazo, arma hacia el frente del grupo con el apoyo bajo el
   guardamanos. No usa la calibración ni los sockets del original. */
export function fitPatternGun(grp){
  if(typeof THREE==='undefined')return false;
  const ud=grp&&grp.userData;
  if(!ud||!ud.gun||!ud.bones||!ud.byName)return false;
  const parent=ud.gun.parent;
  if(!parent)return false;
  grp.updateWorldMatrix(true,true);
  const palm=(handName,foreName)=>{
    const hand=ud.bones[ud.byName[handName]],fore=ud.bones[ud.byName[foreName]];
    if(!hand||!fore)return null;
    const hp=new THREE.Vector3().setFromMatrixPosition(hand.matrixWorld);
    const fp=new THREE.Vector3().setFromMatrixPosition(fore.matrixWorld);
    const scale=new THREE.Vector3().setFromMatrixScale(hand.matrixWorld).x||1;
    const dir=hp.clone().sub(fp).normalize();
    return hp.addScaledVector(dir,0.075*scale);
  };
  const rPalm=palm('Bip001 R Hand','Bip001 R Forearm');
  const lPalm=palm('Bip001 L Hand','Bip001 L Forearm');
  if(!rPalm)return false;
  const rLocal=parent.worldToLocal(rPalm.clone());
  const grip=(ud.gun.userData&&ud.gun.userData.grip)||{x:0,y:0};
  const kick=ud._firePulse||0;
  const pitch=0.035*kick-(ud._patternPitch||0);
  const dir=new THREE.Vector3(Math.cos(pitch),Math.sin(pitch),0);
  const up=new THREE.Vector3(-Math.sin(pitch),Math.cos(pitch),0);
  let origin=rLocal.clone().addScaledVector(dir,-(grip.x||0)).addScaledVector(up,-(grip.y||0));
  origin.addScaledVector(dir,-0.05*kick);
  /* La corrección por la mano de apoyo solo vale con las dos manos en
     el arma. En lanzamiento, despliegue, victoria, impacto y muerte
     esa mano está en otra cosa y arrastraba el rifle fuera de la
     empuñadura (hasta 29 cm en muerte, medido en el ciclo 6). */
  const gripState=!ud._patternState||['idle','walk','turn','fire'].includes(ud._patternState);
  if(lPalm&&gripState){
    const lLocal=parent.worldToLocal(lPalm.clone());
    const support=(ud.gun.userData&&ud.gun.userData.support)||null;
    if(support){
      const want=origin.clone().addScaledVector(dir,support.x||0)
        .addScaledVector(up,support.y||0);
      want.z+=support.z||0;
      const err=lLocal.clone().sub(want);
      origin.addScaledVector(err,0.35);
    }
  }
  if(ud._patternState==='death')origin.y=Math.min(origin.y,0.07);
  const zAxis=new THREE.Vector3().crossVectors(dir,up).normalize();
  const yAxis=new THREE.Vector3().crossVectors(zAxis,dir).normalize();
  const m=new THREE.Matrix4().makeBasis(dir,yAxis,zAxis);
  ud.gun.position.copy(origin);
  ud.gun.quaternion.setFromRotationMatrix(m);
  return true;
}

export function patternStateFor(un,t,moving,walking){
  if(!un||!un.alive)return {state:'death',t:un&&un._deathT!=null?(t-un._deathT)/1000:9};
  if(un._onceKey&&PATTERN_ONCE_MS[un._onceKey]&&(t-un._onceT)<PATTERN_ONCE_MS[un._onceKey])
    return {state:un._onceKey,t:(t-un._onceT)/1000};
  if(un._shootT!=null&&(t-un._shootT)<1400)return {state:'fire',t:(t-un._shootT)/1000};
  if(un._hitT!=null&&(t-un._hitT)<500)return {state:'hit',t:(t-un._hitT)/1000};
  if(typeof G!=='undefined'&&G&&G.over&&G.winner===un.team)return {state:'victory',t:t/1000};
  if(un._turning)return {state:'turn',t:t/1000};
  if(walking||moving)return {state:'walk',t:t/1000};
  return {state:'idle',t:t/1000};
}

export function drivePatternSoldier(un,mesh,t,moving){
  const ud=mesh.userData;
  if(un._pendingHit&&t-un._pendingHit.t>1200)releasePendingVisualHit(un,t);
  if(un._shootT!=null&&un._resolveShot&&t-un._shootT>=PATTERN_FIRE_MS){
    fireWeaponFeedback(un,ud,true);
    const resolve=un._resolveShot;un._resolveShot=null;resolve();
  }
  if(un._shootT!=null&&t-un._shootT>3200&&un._resolveShot){
    const resolve=un._resolveShot;un._resolveShot=null;resolve();
  }
  const dtMs=(ud._patternLastT!=null&&(t-ud._patternLastT)>0)?Math.min(100,t-ud._patternLastT):16.7;
  ud._patternLastT=t;
  ud._firePulse=clipPulse(ud._firePulse,180,dtMs);
  ud._flashPulse=clipPulse(ud._flashPulse,90,dtMs);
  ud._hitPulse=clipPulse(ud._hitPulse,260,dtMs);
  ud._deathPulse=clipPulse(ud._deathPulse,420,dtMs);
  const gx=un.dx!=null?un.dx:un.x,gy=un.dy!=null?un.dy:un.y;
  const step=Math.hypot(gx-(ud._patternX!=null?ud._patternX:gx),gy-(ud._patternY!=null?ud._patternY:gy));
  const speed=step/(dtMs/1000);
  ud._patternX=gx;ud._patternY=gy;
  const reduced=typeof REDUCED_MOTION!=='undefined'&&REDUCED_MOTION;
  if(!reduced){
    if(un._turning)ud._patternPhase=(ud._patternPhase||0)+dtMs/900;
    else if(step>0.0005)ud._patternPhase=(ud._patternPhase||0)+step/0.42;
    if(ud._patternPhase>10000)ud._patternPhase%=1;
  }
  const walking=!reduced&&(speed>0.15||moving||un._turning);
  const sel=reduced?{state:un.alive?'idle':'death',t:un.alive?0:9}
    :patternStateFor(un,t,moving,walking);
  ud._clipKey='pattern:'+sel.state;
  ud._patternState=sel.state;
  const pose=patternPose(sel.state,sel.t,ud._patternPhase||0,(un.id||0)%7);
  const baseK=sel.state==='death'?0.5:sel.state==='hit'?0.55:0.42;
  const k=reduced?1:1-Math.pow(1-baseK,dtMs/16.7);
  applyPose(ud,pose,k);
  if(ud.gun&&ud.gun.userData&&ud.gun.userData.flash){
    const f=Math.min(0.95,(ud._flashPulse||0)*0.95);
    ud.gun.userData.flash.visible=f>0.01;
    if(f>0.01)ud.gun.userData.flash.traverse(o=>{
      if(o.isMesh&&o.material)o.material.opacity=f;
      else if(o.isPointLight)o.intensity=f*1.5;
    });
  }
  if(ud.hitColor&&_hitWhite&&ud.mesh3.material.color)
    ud.mesh3.material.color.copy(ud.hitColor).lerp(_hitWhite,Math.min(0.55,(ud._hitPulse||0)*0.55));
  ud.mesh3.material.opacity=un.invisible?0.45:1;
  ud.mesh3.material.transparent=!!un.invisible;
  if(un.alive){
    const ratio=un.maxHp?un.hp/un.maxHp:1;
    const col=ratio>0.5?'#69d66f':ratio>0.25?'#f2b234':'#ff6b5e';
    updateEnergySegs3(ud.segs,un.energy,col,true);
    if(ud.selRing){
      ud.selRing.visible=(typeof G!=='undefined'&&G&&G.selected===un);
      if(ud.selRing.visible&&!reduced)ud.selRing.rotation.z=t/900;
    }
  }else{
    updateEnergySegs3(ud.segs,0,null,false);
    if(ud.selRing)ud.selRing.visible=false;
  }
  fitPatternGun(mesh);
}

export function posePatternViewer(model,t,fireElapsed){
  const ud=model&&model.userData;
  if(!ud||!ud.bones)return false;
  const firing=fireElapsed!=null&&fireElapsed<1.4;
  const pose=patternPose(firing?'fire':'idle',firing?fireElapsed:t,0,1);
  applyPose(ud,pose,0.5);
  ud._clipKey='pattern:'+(firing?'fire':'idle');
  model.updateMatrixWorld(true);
  fitPatternGun(model);
  return true;
}

export function posePatternStatic(grp){
  const ud=grp&&grp.userData;
  if(!ud||!ud.bones)return false;
  applyPose(ud,patternPose('idle',0.9,0,1),1);
  grp.updateMatrixWorld(true);
  fitPatternGun(grp);
  return true;
}
