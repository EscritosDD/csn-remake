import { clipPulse, fireWeaponFeedback, releasePendingVisualHit, _hitWhite } from './clips.js';
import { updateEnergySegs3 } from './scene.js';

/* Movimiento propio del patrón Tripo de Nación. Orden de Dani
   (30/12/2026): el cuerpo nuestro no se fuerza en el esqueleto, la
   pose ni los clips del original, y el arma debe leerse equipada:
   culata en el hombro, manos cerradas sobre empuñadura y guardamanos
   y mira alineada con el ojo, en reposo, movimiento y tiro.
   Método: manda el marco del arma, medido sobre su malla (culata,
   empuñadura, apoyo, ocular). La pose coloca ese marco contra el
   hombro derecho con el torso de perfil y las manos van por IK de
   dos huesos a la empuñadura y el guardamanos, con muñeca orientada
   y dedos cerrados por sus huesos propios. Antes el arma seguía a
   unas palmas estimadas desde la muñeca, con la mano sin orientar,
   el torso cuadrado y el apoyo fuera del alcance del brazo: de ahí
   que flotara ante el pecho. Espacio del patrón: x lateral
   (izquierda +), y profundidad (frente -), z arriba. */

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
  ['Bip001 R Calf',17,[-0.090,0,0.300]],['Bip001 R Foot',18,[-0.085,-0.010,0.075]],
  ['Bip001 L Fingers',9,[0.463,-0.001,0.658]],['Bip001 R Fingers',13,[-0.463,-0.001,0.658]],
  ['Bip001 L Index',9,[0.460,-0.020,0.660]],['Bip001 R Index',13,[-0.460,-0.020,0.660]]
];
export const PATTERN_FIRE_MS=320;
/* Ángulo inicial del visor: tres cuartos desde el lado de apoyo, con
   la mano del guardamanos, la empuñadura y la mira legibles sin
   girar. El anterior (-0,55) enseñaba el lado del gatillo con el
   arma cruzada ante el pecho. */
export const PATTERN_VIEW_SPIN_Y=-2.35;
export const PATTERN_ONCE_MS={throw:900,deploy:850,interact:850,pickup:800};

/* Anatomía de la Barrett en coordenadas de su malla normalizada
   (longitud 1, boca +x, arriba +z, eje del cañón z=0), medida por
   secciones en tools/patron-tripo.py. Escala a espacio del patrón:
   holder 0,72 en unidades del modelo y malla del cuerpo a 0,95. */
export const PATTERN_GUN={
  scale:0.72/0.95,
  butt:[-0.276,-0.039],grip:[-0.045,-0.095],support:[0.215,-0.122],
  scope:[-0.075,0.082],muzzle:[0.724,0]
};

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
const AX=[1,0,0],AY=[0,1,0],AZ=[0,0,1];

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
function limitedRotation(q,maxAngle){
  const sign=q[3]<0?-1:1;
  const w=clamp(q[3]*sign,-1,1),angle=2*Math.acos(w);
  if(angle<=maxAngle||angle<1e-6)return q;
  const scale=Math.sin(maxAngle/2)/Math.max(1e-8,Math.sin(angle/2))*sign;
  return [q[0]*scale,q[1]*scale,q[2]*scale,Math.cos(maxAngle/2)];
}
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
function qFromMat(m){
  const t=m[0][0]+m[1][1]+m[2][2];
  if(t>0){
    const s=Math.sqrt(t+1)*2;
    return [(m[2][1]-m[1][2])/s,(m[0][2]-m[2][0])/s,(m[1][0]-m[0][1])/s,s/4];
  }
  const i=m[0][0]>m[1][1]?(m[0][0]>m[2][2]?0:2):(m[1][1]>m[2][2]?1:2);
  const j=(i+1)%3,k=(i+2)%3,s=Math.sqrt(1+m[i][i]-m[j][j]-m[k][k])*2;
  const q=[0,0,0,0];
  q[i]=s/4;q[j]=(m[j][i]+m[i][j])/s;q[k]=(m[k][i]+m[i][k])/s;q[3]=(m[k][j]-m[j][k])/s;
  return q;
}
/* Orientación de mano: en bind los dedos van lateral-frente-abajo y
   la palma mira atrás. Se construye el giro que lleva ese marco al
   marco deseado (dirección de dedos y normal de palma). */
function handFrameQ(side,fingerDir,palmNormal){
  const fb=norm([side*0.88,-0.41,-0.28]),pb=[0,1,0];
  const basis=(f,p)=>{
    const ff=norm(f),pp=norm(sub(p,mul(ff,dot(p,ff)))),nn=cross(ff,pp);
    return [ff,pp,nn];
  };
  const B=basis(fb,pb),D=basis(fingerDir,palmNormal);
  const m=[[0,0,0],[0,0,0],[0,0,0]];
  for(let r=0;r<3;r++)for(let c=0;c<3;c++)
    m[r][c]=D[0][r]*B[0][c]+D[1][r]*B[1][c]+D[2][r]*B[2][c];
  return qFromMat(m);
}
const fingerCurlAxis=side=>{
  const fb=norm([side*0.88,-0.41,-0.28]);
  return norm(cross(fb,[0,1,0]));
};

/* Marco del arma desde la culata: dir hacia la boca, up del arma y
   puntos medidos de empuñadura, apoyo, ocular y boca. */
export function patternGunFrame(butt,pitch,yaw){
  const q=qMul(qAxis(AZ,yaw||0),qAxis(AX,pitch||0));
  const dir=qRot(q,[0,-1,0]),up=qRot(q,[0,0,1]),latR=qRot(q,[-1,0,0]);
  const s=PATTERN_GUN.scale;
  const origin=sub(sub(butt,mul(dir,PATTERN_GUN.butt[0]*s)),mul(up,PATTERN_GUN.butt[1]*s));
  const at=p=>add(add(origin,mul(dir,p[0]*s)),mul(up,p[1]*s));
  return {butt:butt.slice(),origin,dir,up,latR,pitch:pitch||0,yaw:yaw||0,
    grip:at(PATTERN_GUN.grip),support:at(PATTERN_GUN.support),
    scope:at(PATTERN_GUN.scope),muzzle:at(PATTERN_GUN.muzzle)};
}

function fkPartial(rot,root){
  const pos=[],quat=[];
  for(let i=0;i<PATTERN_BONES.length;i++){
    const parent=PATTERN_BONES[i][1],bind=PATTERN_BONES[i][2];
    const local=rot[i]||[0,0,0,1];
    if(parent<0){quat[i]=local;pos[i]=add(bind,root);}
    else{
      quat[i]=qMul(quat[parent],local);
      pos[i]=add(pos[parent],qRot(quat[parent],sub(bind,PATTERN_BONES[parent][2])));
    }
  }
  return {pos,quat};
}

/* IK de brazo con el hombro real tras girar el torso (antes se
   calculaba contra el hombro en bind y la muñeca caía donde no
   debía). Objetivo de muñeca, polo de codo y marco de mano en
   espacio del patrón; devuelve rotaciones locales. */
function armIk(side,fk,target,pole,fingerDir,palmNormal){
  const clav=side>0?6:10,upper=side>0?7:11,fore=side>0?8:12,hand=side>0?9:13;
  const S=fk.pos[upper],E0=PATTERN_BONES[fore][2],W0=PATTERN_BONES[hand][2];
  const S0=PATTERN_BONES[upper][2];
  const l1=len(sub(E0,S0)),l2=len(sub(W0,E0));
  let toT=sub(target,S),d=len(toT);
  const dClamped=clamp(d,0.11,l1+l2-0.016);
  toT=mul(toT,dClamped/d);d=dClamped;
  const dir=mul(toT,1/d);
  const a=(l1*l1-l2*l2+d*d)/(2*d),h=Math.sqrt(Math.max(0,l1*l1-a*a));
  const poleOrtho=norm(sub(pole,mul(dir,dot(pole,dir))));
  const E=add(add(S,mul(dir,a)),mul(poleOrtho,h));
  const T=add(S,toT);
  const parentQ=fk.quat[clav];
  const upperRest=qRot(parentQ,norm(sub(E0,S0)));
  const qUpperW=qMul(qFromTo(upperRest,norm(sub(E,S))),parentQ);
  const foreRest=qRot(qUpperW,norm(sub(W0,E0)));
  const qForeW=qMul(qFromTo(foreRest,norm(sub(T,E))),qUpperW);
  const wantedHand=handFrameQ(side,fingerDir,palmNormal);
  const wristLocal=limitedRotation(qMul(qConj(qForeW),wantedHand),1.15);
  const qHandW=qMul(qForeW,wristLocal);
  return {
    upper:qMul(qConj(fk.quat[clav]),qUpperW),
    fore:qMul(qConj(qUpperW),qForeW),
    hand:wristLocal,
    handWorld:qHandW,elbow:E,wrist:T,
    elbowAngle:Math.acos(clamp(dot(norm(sub(S,E)),norm(sub(T,E))),-1,1))
  };
}

function contactArmIk(side,fk,wrist,pole,fingers,palm,contact){
  const bindF=norm([side*0.88,-0.41,-0.28]);
  const bindP=norm(sub([0,1,0],mul(bindF,bindF[1])));
  const offset=add(mul(bindF,0.028),mul(bindP,0.012));
  let result;
  for(let i=0;i<5;i++){
    result=armIk(side,fk,wrist,pole,fingers,palm);
    if(!contact)break;
    const error=sub(contact,add(result.wrist,qRot(result.handWorld,offset)));
    if(len(error)<0.0005)break;
    wrist=add(wrist,mul(error,Math.min(1,0.025/len(error))));
  }
  return result;
}

function legPose(side,swing,knee,abd,toeYaw,ankle){
  return {
    thigh:qMul(qAxis(AZ,toeYaw),qMul(qAxis(AY,-side*abd),qAxis(AX,swing))),
    calf:qAxis(AX,knee),
    foot:qMul(qAxis(AZ,toeYaw*0.35),qAxis(AX,ankle))
  };
}

/* Pose completa por estado. Reposo, marcha y tiro comparten el mismo
   agarre sobre el marco del arma; cambia el marco y el cuerpo. */
export function patternPose(state,t,phase,seed){
  const ph=phase||0,sd=seed||0;
  const rot={};
  const breath=Math.sin(t*1.5+sd*1.7);
  /* Base de apuntado: torso de perfil, culata al hombro derecho. */
  let butt=[-0.102,0.058,0.872+0.002*breath],pitch=0.004*breath,frameYaw=0;
  let torsoYaw=-0.70,lean=0.04+0.008*breath,roll=0.03;
  let headYaw=0.32,headPitch=0.20,headRoll=-0.40;
  let root=[0,0,0.004];
  let legL=legPose(1,-0.14,0.16,0.080,0.30,0.02);
  let legR=legPose(-1,0.12,0.14,0.100,-0.55,-0.02);
  let leftOn=true,rightOn=true,leftFree=null,rightFree=null;
  let curlL=1.55,curlR=1.70,indexCurl=0.35;
  let clavL=-0.20,clavR=0.16;
  if(state==='showcase'||state==='unarmed'){
    butt=[-0.140,0.025,0.780+0.002*breath];
    pitch=0.48+0.008*breath;frameYaw=0.08;
    torsoYaw=-0.16;lean=0.015+0.006*breath;roll=0.01;
    headYaw=0.10+0.025*breath;headPitch=-0.015;headRoll=0;
    root=[0,0,0.002];
    legL=legPose(1,-0.05,0.08,0.045,0.12,0);
    legR=legPose(-1,0.05,0.08,0.045,-0.16,0);
    leftOn=false;curlL=0.24;curlR=0.65;clavL=0;clavR=0;
    leftFree={wrist:[0.205,-0.025,0.595],
      fingers:[0.04,-0.10,-0.99],palm:[-0.85,0.45,0]};
    if(state==='unarmed'){
      rightOn=false;curlR=0.24;
      rightFree={wrist:[-0.205,-0.025,0.595],
        fingers:[-0.04,-0.10,-0.99],palm:[0.85,0.45,0]};
    }else{
      butt=[-0.080,0.080,0.820+0.002*breath];pitch=0.20;frameYaw=0;
      torsoYaw=-0.45;lean=0.025+0.006*breath;
      headYaw=0.10;headPitch=0.01;headRoll=-0.02;
      leftOn=true;curlL=1.55;curlR=1.70;clavL=-0.16;clavR=0.12;
    }
  }else if(state==='walk'||state==='run'||state==='run-free'){
    const s=Math.sin(ph*Math.PI*2),c=Math.cos(ph*Math.PI*2);
    const run=state!=='walk';
    const liftL=smooth(Math.sin(ph*Math.PI*2-2.0)),liftR=smooth(Math.sin(ph*Math.PI*2+Math.PI-2.0));
    const bob=0.014*c*c-0.010;
    butt=[-0.106,0.056,0.840+bob];
    pitch=0.15+0.020*s;frameYaw=0.045*s;
    torsoYaw=-0.62+0.07*s;lean=run?0.17:0.11;roll=(run?0.075:0.055)*c;
    headYaw=0.24;headPitch=0.04;headRoll=-0.10;clavL=-0.30;clavR=0.18;
    root=[(run?0.014:0.010)*c,0,-0.002+(run?0.025:0.012)*c*c];
    legL=legPose(1,-(run?0.70:0.46)*s,0.16+(run?0.78:0.52)*liftL,0.035,0.18,
      (run?0.40:0.30)*s-0.10*liftL);
    legR=legPose(-1,(run?0.70:0.46)*s,0.16+(run?0.78:0.52)*liftR,0.035,-0.30,
      -(run?0.40:0.30)*s-0.10*liftR);
  }else if(state==='turn'){
    const s=Math.sin(ph*Math.PI*2);
    butt=[-0.110,0.050,0.838];pitch=0.10;frameYaw=0.20*s;
    torsoYaw=-0.56+0.16*s;lean=0.10;roll=0.05;
    headYaw=0.44;headPitch=0.10;headRoll=-0.16;
    root=[0,0,0.002];
    legL=legPose(1,-0.30*s,0.34,0.05,0.30,0.06);
    legR=legPose(-1,0.30*s,0.34,0.05,-0.45,0.06);
  }else if(state==='fire'){
    const aim=smooth(clamp(t/0.32,0,1));
    const kick=t<0.32?0:Math.exp(-(t-0.32)*7.5);
    butt=[-0.102,0.058+0.010*kick,0.872+0.004*aim];
    pitch=-0.055*kick+0.004*breath;
    torsoYaw=-0.72;lean=0.06-0.055*kick;roll=0.03+0.02*kick;
    headYaw=0.34;headPitch=0.21-0.05*kick;headRoll=-0.41;
    root=[0,0.012*kick,0.002-0.004*aim];
    legL=legPose(1,-0.18,0.20,0.07,0.30,0.04);
    legR=legPose(-1,0.16,0.18,0.09,-0.55,-0.02);
    curlR=1.80;indexCurl=0.85;
  }else if(state==='hit'){
    const e=Math.sin(Math.PI*clamp(t/0.45,0,1));
    butt=[-0.112,0.048,0.868-0.048*e];pitch=0.22*e;frameYaw=0.14*e;
    torsoYaw=-0.55;lean=0.10-0.24*e;roll=0.03+0.16*e;
    headYaw=0.45;headPitch=0.17-0.24*e;headRoll=-0.10;
    root=[0.018*e,0.022*e,0.016-0.012*e];
    legL=legPose(1,-0.10,0.26,0.06,0.30,0.08);
    legR=legPose(-1,0.10,0.24,0.06,-0.50,0.02);
  }else if(state==='death'){
    const e=smooth(clamp(t/0.85,0,1));
    butt=[-0.112,0.052,0.848];
    pitch=0.15;torsoYaw=-0.40*(1-e);lean=0.08*(1-e);roll=0.02;
    headYaw=0.30*(1-e);headPitch=-0.22*e;headRoll=-0.08;
    root=[0,0.085*e,0.165*e];
    rot[0]=qAxis(AX,-1.38*e);
    legL=legPose(1,0.20*e,0.40*e,0.07*e,0.2*e,0.1*e);
    legR=legPose(-1,0.12*e,0.30*e,0.07*e,-0.3*e,0.1*e);
    leftOn=false;curlL=0.30;curlR=0.55;
    leftFree={wrist:lerp3([0,0,0],[0.34,0.03,0.70],e),
      fingers:[0.55,-0.25,-0.80],palm:[0,1,0.2]};
  }else if(state==='throw'){
    const p=clamp(t/0.9,0,1);
    butt=[-0.132,0.035,0.720];pitch=0.34;frameYaw=0.06;
    torsoYaw=-0.42+0.22*Math.sin(Math.PI*p);lean=0.08;roll=0.04;
    headYaw=0.34;headPitch=0.06;headRoll=-0.06;
    root=[0,0,0.010];
    legL=legPose(1,-0.18,0.22,0.05,0.30,0.04);
    legR=legPose(-1,0.14,0.20,0.05,-0.50,-0.02);
    leftOn=false;curlL=0.25;
    const back=[0.30,0.08,1.05],rel=[0.05,-0.38,1.00],rest=[-0.02,-0.30,0.80];
    const wrist=p<0.45?lerp3(rest,back,smooth(p/0.45))
      :p<0.62?lerp3(back,rel,smooth((p-0.45)/0.17))
      :lerp3(rel,rest,smooth((p-0.62)/0.38));
    leftFree={wrist,fingers:p<0.62?[0.25,0.35,0.90]:[0.1,-0.85,-0.35],palm:[0,1,0]};
  }else if(state==='deploy'||state==='interact'||state==='pickup'){
    const dur=state==='pickup'?0.8:0.85,p=clamp(t/dur,0,1),e=Math.sin(Math.PI*p);
    butt=[-0.132,0.035,0.848-0.140*e];pitch=0.12+0.42*e;
    torsoYaw=-0.55;lean=0.10+0.34*e;roll=0.04;
    headYaw=0.42;headPitch=0.14+0.30*e;headRoll=-0.08;
    root=[0,0,0.020-0.010*e];
    legL=legPose(1,-0.16-0.10*e,0.22+0.18*e,0.05,0.30,0.05);
    legR=legPose(-1,0.14+0.08*e,0.20+0.16*e,0.06,-0.50,0.0);
    leftOn=e<0.25;curlL=0.35;
    leftFree={wrist:lerp3([0,0,0],[0.10,-0.34,0.44],e),
      fingers:[0.15,-0.55,-0.82],palm:[0,0.4,-1]};
  }else if(state==='victory'){
    const bounce=Math.abs(Math.sin(t*3.2+sd));
    butt=[-0.132,0.035,0.720+0.020*bounce];pitch=0.38;
    torsoYaw=-0.38;lean=0.03;roll=0.06*Math.sin(t*3.2+sd);
    headYaw=0.30;headPitch=-0.07;headRoll=-0.04;
    root=[0,0,-0.006+0.030*bounce];
    legL=legPose(1,-0.10,0.16,0.05,0.30,0.04);
    legR=legPose(-1,0.10,0.16,0.05,-0.50,0.0);
    leftOn=false;curlL=0.20;
    leftFree={wrist:[0.31,-0.05,1.12+0.03*bounce],
      fingers:[0.35,-0.15,0.92],palm:[0,-1,0.1]};
  }
  if(!rot[0])rot[0]=[0,0,0,1];
  const torsoQ=f=>qMul(qAxis(AZ,torsoYaw*f),
    qMul(qAxis(AX,lean*f),qAxis(AY,roll*f)));
  rot[1]=torsoQ(0.34);rot[2]=torsoQ(0.33);rot[3]=torsoQ(0.33);
  const headQ=f=>qMul(qAxis(AZ,headYaw*f),
    qMul(qAxis(AX,headPitch*f),qAxis(AY,headRoll*f)));
  rot[4]=headQ(0.45);rot[5]=headQ(0.55);
  rot[6]=qAxis(AZ,clavL);rot[10]=qAxis(AZ,clavR);
  rot[14]=legL.thigh;rot[15]=legL.calf;rot[16]=legL.foot;
  rot[17]=legR.thigh;rot[18]=legR.calf;rot[19]=legR.foot;
  const fk=fkPartial(rot,root);
  const gun=patternGunFrame(butt,pitch,frameYaw);
  if(state==='run-free'){
    const s=Math.sin(ph*Math.PI*2);
    leftOn=false;rightOn=false;curlL=0.45;curlR=0.45;
    const freeHand=(side,forward)=>({
      wrist:add(fk.pos[side>0?7:11],[side*0.018,0.12*forward,-0.20+0.025*Math.abs(s)]),
      fingers:[side*0.08,-0.25,-0.96],palm:[-side*0.85,0.45,0]
    });
    leftFree=freeHand(1,s);rightFree=freeHand(-1,-s);
  }
  if(state==='death'){
    /* El rifle cae al suelo junto al cuerpo, no queda en el aire
       girando con él. */
    const e=smooth(clamp(t/0.85,0,1));
    const ground=patternGunFrame([-0.30,0.16,0.055],0.03,0.55);
    for(const key of ['butt','origin','grip','support','scope','muzzle'])
      gun[key]=lerp3(gun[key],ground[key],e);
    gun.dir=norm(lerp3(gun.dir,ground.dir,e));
    gun.up=norm(lerp3(gun.up,ground.up,e));
    gun.latR=norm(cross(gun.dir,gun.up));
    gun.up=norm(cross(gun.latR,gun.dir));
    rightOn=e<0.55;
    rightFree={wrist:lerp3(gun.grip,[-0.36,0.10,0.42],smooth(clamp((e-0.4)/0.6,0,1))),
      fingers:[-0.55,-0.25,-0.80],palm:[0,1,0.2]};
  }
  /* Muñecas resueltas desde el contacto de palma: la palma derecha
     contra la cara trasera-derecha de la empuñadura y la izquierda
     bajo el guardamanos. El desplazamiento muñeca-palma sale del
     marco de mano deseado, no de una constante a ojo. */
  const fingersR=rightOn
    ?norm(add(add(mul(gun.latR,-0.98),mul(gun.dir,0.28)),mul(gun.up,-0.14)))
    :rightFree.fingers;
  const palmR=rightOn
    ?norm(add(add(mul(gun.latR,-0.55),mul(gun.dir,0.75)),mul(gun.up,0.20)))
    :rightFree.palm;
  const fingersL=leftOn
    ?norm(add(add(mul(gun.latR,0.62),mul(gun.up,0.68)),mul(gun.dir,0.22)))
    :leftFree.fingers;
  const palmL=leftOn
    ?norm(add(add(mul(gun.up,0.82),mul(gun.latR,-0.42)),mul(gun.dir,0.10)))
    :leftFree.palm;
  const palmOffset=(fingers,palm)=>{
    const f=norm(fingers),p=norm(sub(palm,mul(f,dot(palm,f))));
    return add(mul(f,0.028),mul(p,0.012));
  };
  const contactR=add(add(gun.grip,mul(gun.latR,0.010)),mul(gun.dir,-0.004));
  const contactL=add(add(gun.support,mul(gun.up,0.004)),mul(gun.latR,-0.008));
  const wristR=rightOn?sub(contactR,palmOffset(fingersR,palmR)):rightFree.wrist;
  const wristL=leftOn?sub(contactL,palmOffset(fingersL,palmL)):leftFree.wrist;
  const ikR=contactArmIk(-1,fk,wristR,
    norm(add(add(mul(gun.latR,0.55),[0,0.45,0]),[0,0,-1])),fingersR,palmR,rightOn?contactR:null);
  const ikL=contactArmIk(1,fk,wristL,
    norm(add(add(mul(gun.latR,-0.38),[0,0.30,0]),[0,0,-1])),fingersL,palmL,leftOn?contactL:null);
  rot[7]=ikL.upper;rot[8]=ikL.fore;rot[9]=ikL.hand;
  rot[11]=ikR.upper;rot[12]=ikR.fore;rot[13]=ikR.hand;
  rot[20]=qAxis(fingerCurlAxis(1),curlL);
  rot[21]=qAxis(fingerCurlAxis(-1),curlR);
  rot[22]=qAxis(fingerCurlAxis(1),curlL*0.92);
  if(rightOn){
    const indexWorld=handFrameQ(-1,
      norm(add(mul(gun.dir,0.94),mul(gun.up,-0.30))),
      norm(add(mul(gun.latR,0.85),mul(gun.up,0.35))));
    rot[23]=qMul(qConj(ikR.handWorld),qMul(indexWorld,
      qAxis(fingerCurlAxis(-1),indexCurl*0.4)));
  }else rot[23]=qAxis(fingerCurlAxis(-1),curlR*0.8);
  const palmCenter=(ik,side)=>{
    const fb=norm([side*0.88,-0.41,-0.28]);
    const pb=norm(sub([0,1,0],mul(fb,fb[1])));
    return add(ik.wrist,qRot(ik.handWorld,add(mul(fb,0.028),mul(pb,0.012))));
  };
  const fkAll=fkPartial(rot,root);
  const eye=add(fkAll.pos[5],qRot(fkAll.quat[5],[-0.035,-0.10,0.045]));
  return {rot,root,gun,eye,
    handL:ikL.wrist,handR:ikR.wrist,elbowL:ikL.elbow,elbowR:ikR.elbow,
    elbowAngleL:ikL.elbowAngle,elbowAngleR:ikR.elbowAngle,
    palmL:palmCenter(ikL,1),palmR:palmCenter(ikR,-1),
    leftOn,rightOn};
}

/* Cinemática directa pura para tests y verificación sin navegador. */
export function patternFk(pose){
  const fk=fkPartial(pose.rot,pose.root||[0,0,0]);
  return {pos:fk.pos,quat:fk.quat};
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
  const g=pose.gun,cur=ud._patternFrameCur;
  if(!cur||k>=1){
    ud._patternFrameCur={origin:g.origin.slice(),dir:g.dir.slice(),
      up:g.up.slice(),latR:g.latR.slice()};
  }else{
    cur.origin=lerp3(cur.origin,g.origin,k);
    cur.dir=norm(lerp3(cur.dir,g.dir,k));
    cur.up=norm(lerp3(cur.up,g.up,k));
    cur.latR=norm(cross(cur.dir,cur.up));
    cur.up=norm(cross(cur.latR,cur.dir));
  }
}

/* El arma se coloca por su marco medido, transformado desde el
   espacio del patrón (malla del cuerpo) al padre del grupo del arma:
   igual en visor de tarjeta, detalle de Armería y partida. */
export function fitPatternGun(grp){
  if(typeof THREE==='undefined')return false;
  const ud=grp&&grp.userData;
  if(!ud||!ud.gun||!ud.mesh3)return false;
  const parent=ud.gun.parent;
  if(!parent)return false;
  if(!ud._patternFrameCur)applyPose(ud,patternPose('idle',0.9,0,1),1);
  grp.updateWorldMatrix(true,true);
  const frame=ud._patternFrameCur;
  const toParent=new THREE.Matrix4().copy(parent.matrixWorld).invert()
    .multiply(ud.mesh3.matrixWorld);
  const origin=new THREE.Vector3(...frame.origin).applyMatrix4(toParent);
  const rotM=new THREE.Matrix3().setFromMatrix4(toParent);
  const dir=new THREE.Vector3(...frame.dir).applyMatrix3(rotM).normalize();
  const up=new THREE.Vector3(...frame.up).applyMatrix3(rotM).normalize();
  const latR=new THREE.Vector3().crossVectors(dir,up).normalize();
  const upOrtho=new THREE.Vector3().crossVectors(latR,dir).normalize();
  const m=new THREE.Matrix4().makeBasis(dir,upOrtho,latR);
  ud.gun.position.copy(origin);
  ud.gun.quaternion.setFromRotationMatrix(m);
  const unit=new THREE.Vector3(1,0,0).applyMatrix3(rotM).length();
  ud.gun.scale.setScalar(unit/0.95);
  return true;
}

export function patternStateFor(un,t,moving,walking,running=false){
  if(!un||!un.alive)return {state:'death',t:un&&un._deathT!=null?(t-un._deathT)/1000:9};
  if(un._onceKey&&PATTERN_ONCE_MS[un._onceKey]&&(t-un._onceT)<PATTERN_ONCE_MS[un._onceKey])
    return {state:un._onceKey,t:(t-un._onceT)/1000};
  if(un._shootT!=null&&(t-un._shootT)<1400)return {state:'fire',t:(t-un._shootT)/1000};
  if(un._hitT!=null&&(t-un._hitT)<500)return {state:'hit',t:(t-un._hitT)/1000};
  if(typeof G!=='undefined'&&G&&G.over&&G.winner===un.team)return {state:'victory',t:t/1000};
  if(un._turning)return {state:'turn',t:t/1000};
  if(running)return {state:'run',t:t/1000};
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
  const running=!reduced&&step>0.0005&&speed>0.85&&!un._turning;
  if(!reduced){
    if(un._turning)ud._patternPhase=(ud._patternPhase||0)+dtMs/900;
    else if(step>0.0005)ud._patternPhase=(ud._patternPhase||0)+step/(running?0.56:0.42);
    if(ud._patternPhase>10000)ud._patternPhase%=1;
  }
  const walking=!reduced&&(speed>0.15||moving||un._turning);
  const sel=reduced?{state:un.alive?'idle':'death',t:un.alive?0:9}
    :patternStateFor(un,t,moving,walking,running);
  ud._clipKey='pattern:'+sel.state;
  ud._patternState=sel.state;
  const phase=(ud._patternPhase||0)*(sel.state==='turn'&&un._turnDelta<0?-1:1);
  const pose=patternPose(sel.state,sel.t,phase,(un.id||0)%7);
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

export function posePatternViewer(model,t,fireElapsed,presentation,previewTime=0){
  const ud=model&&model.userData;
  if(!ud||!ud.bones)return false;
  const firing=fireElapsed!=null&&fireElapsed<1.4;
  const previewFire=presentation==='fire-preview'?previewTime%2.1:null;
  const state=firing?'fire':presentation==='run-preview'?'run-free':
    previewFire!=null?(previewFire<1.4?'fire':'unarmed'):
    presentation==='unarmed'?'unarmed':presentation==='showcase'?'showcase':'idle';
  const time=firing?fireElapsed:previewFire!=null?previewFire:t;
  const pose=patternPose(state,time,presentation==='run-preview'?previewTime*1.65:0,1);
  applyPose(ud,pose,0.5);
  ud._clipKey='pattern:'+state;
  ud._patternState=state;
  model.updateMatrixWorld(true);
  fitPatternGun(model);
  return true;
}

export function posePatternStatic(grp,presentation){
  const ud=grp&&grp.userData;
  if(!ud||!ud.bones)return false;
  applyPose(ud,patternPose(presentation==='unarmed'?'unarmed':presentation==='showcase'?'showcase':'idle',0.9,0,1),1);
  ud._patternState='idle';
  grp.updateMatrixWorld(true);
  fitPatternGun(grp);
  return true;
}
