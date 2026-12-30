import { MeshoptDecoder } from './meshopt-decoder.js';
import { positionGunFlash } from './assets-weapons.js';

export const PATTERN_MODELS={};
export const PATTERN_LOADING={};
export const PATTERN_ASSETS={
  'francotirador-alto':{file:'assets/patron/francotirador-alto',kind:'body'},
  'francotirador-partida':{file:'assets/patron/francotirador-partida',kind:'body'},
  'arma-alto':{file:'assets/patron/arma-alto',kind:'weapon'},
  'arma-partida':{file:'assets/patron/arma-partida',kind:'weapon'}
};
export const PATTERN_WEAPON_ID=['csn_m82_barrett'][0];

function decodeStream(buffer,header,name){
  const meta=header.streams[name];
  const source=new Uint8Array(buffer,meta.offset,meta.length);
  const target=new Uint8Array(meta.count*meta.stride);
  if(meta.mode==='TRIANGLES')MeshoptDecoder.decodeIndexBuffer(target,meta.count,meta.stride,source);
  else MeshoptDecoder.decodeVertexBuffer(target,meta.count,meta.stride,source);
  return target;
}

export function patternHeadInfluence(x,y,z){
  const smooth=(a,b,v)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
  const radius=Math.hypot(x/0.145,(y+0.035)/0.175);
  return smooth(0.915,0.987,z)*(1-smooth(0.95,1.50,radius));
}

export function stabilizePatternHead(position,indices,weights){
  for(let v=0;v<position.length/3;v++){
    const h=patternHeadInfluence(position[v*3],position[v*3+1],position[v*3+2]);
    if(h<=0)continue;
    const start=v*4;
    let head=-1,smallest=0,total=0;
    for(let k=0;k<4;k++){
      const i=start+k,w=weights[i];total+=w;
      if(indices[i]===5)head=k;
      if(w<weights[start+smallest])smallest=k;
    }
    const current=head<0?0:weights[start+head];
    const target=Math.min(1,h)*total;
    if(target<=current)continue;
    if(head<0)head=smallest;
    const rest=total-weights[start+head];
    const scale=rest>1e-8?(total-target)/rest:0;
    for(let k=0;k<4;k++)if(k!==head)weights[start+k]*=scale;
    indices[start+head]=5;weights[start+head]=rest>1e-8?target:total;
  }
}

export function stabilizePatternBody(position,indices,weights){
  const smooth=(a,b,v)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
  const values=new Float64Array(24);
  for(let v=0;v<position.length/3;v++){
    const x=position[v*3],y=position[v*3+1],z=position[v*3+2],ax=Math.abs(x);
    const upper=smooth(0.46,0.61,z);
    if(!upper)continue;
    values.fill(0);
    const start=v*4;
    const along=((ax-0.160)*0.280+(z-0.845)*(-0.180))/(0.280**2+0.180**2);
    const radial=Math.hypot(y-0.010,ax-0.160-along*0.280,z-0.845+along*0.180);
    const arm=smooth(0.035,0.16,ax)*smooth(-0.12,0.38,along)*
      (1-smooth(0.04,0.33,radial))*(1-smooth(0.91,1.015,z));
    const head=Math.max(patternHeadInfluence(x,y,z),smooth(1.015,1.085,z));
    const neck=(1-head)*smooth(0.855,0.965,z)*(1-smooth(0.145,0.265,ax));
    const body=1-arm;
    values[5]=body*head;
    values[4]=body*neck;
    const trunk=body*(1-head-neck);
    const spine=smooth(0.585,0.72,z),chest=smooth(0.70,0.85,z);
    values[1]=trunk*(1-spine);
    values[2]=trunk*spine*(1-chest);
    values[3]=trunk*spine*chest;
    const clav=x>=0?6:10,shoulder=smooth(-0.05,0.22,along);
    const fore=smooth(0.32,0.72,along),hand=smooth(0.80,1.08,along);
    values[clav]=arm*(1-shoulder);
    values[clav+1]=arm*shoulder*(1-fore);
    values[clav+2]=arm*shoulder*fore*(1-hand);
    values[clav+3]=arm*shoulder*fore*hand;
    const originalArm=smooth(0.29,0.44,ax)*(1-smooth(0.73,0.82,z))*
      (1-smooth(0.06,0.13,Math.abs(y-0.01)));
    const fingers=smooth(0.435,0.48,ax)*(1-smooth(0.72,0.80,z));
    for(let k=0;k<24;k++)values[k]*=upper*(1-originalArm);
    for(let k=0;k<4;k++){
      const j=indices[start+k];
      if(j>=20) {
        const w=Math.min(values[clav+3],weights[start+k]*fingers*upper*(1-originalArm));
        values[clav+3]-=w;values[j]+=w;
      }
    }
    for(let k=0;k<4;k++)values[indices[start+k]]+=weights[start+k]*(1-upper+upper*originalArm);
    const best=[-1,-1,-1,-1,-1];
    for(let k=0;k<24;k++){
      for(let j=0;j<5;j++)if(best[j]<0||values[k]>values[best[j]]){
        for(let n=4;n>j;n--)best[n]=best[n-1];
        best[j]=k;break;
      }
    }
    const floor=values[best[4]],out=best.slice(0,4).map(k=>Math.max(0,values[k]-floor));
    const sum=out.reduce((a,b)=>a+b,0);
    if(sum<1e-10)continue;
    for(let k=0;k<4;k++){indices[start+k]=best[k];weights[start+k]=out[k]/sum;}
  }
  for(let v=0;v<position.length/3;v++){
    const x=position[v*3],z=position[v*3+2],mix=1-smooth(0.48,0.67,z);
    if(!mix)continue;
    values.fill(0);
    const width=0.002+0.045*smooth(0.42,0.58,z);
    const leg=1-smooth(0.43,0.64,z),left=smooth(-width,width,x);
    const thigh=smooth(0.23,0.38,z),foot=1-smooth(0.045,0.15,z);
    values[1]=(1-leg)*mix;
    for(let side=0;side<2;side++){
      const base=side?17:14,w=leg*(side?1-left:left)*mix;
      values[base]=w*thigh;
      values[base+1]=w*(1-thigh)*(1-foot);
      values[base+2]=w*(1-thigh)*foot;
    }
    const start=v*4;
    for(let k=0;k<4;k++)values[indices[start+k]]+=weights[start+k]*(1-mix);
    const best=[-1,-1,-1,-1,-1];
    for(let k=0;k<24;k++){
      for(let j=0;j<5;j++)if(best[j]<0||values[k]>values[best[j]]){
        for(let n=4;n>j;n--)best[n]=best[n-1];
        best[j]=k;break;
      }
    }
    const floor=values[best[4]],out=best.slice(0,4).map(k=>Math.max(0,values[k]-floor));
    const sum=out.reduce((a,b)=>a+b,0);
    if(sum<1e-10)continue;
    for(let k=0;k<4;k++){indices[start+k]=best[k];weights[start+k]=out[k]/sum;}
  }
}

export function parsePatternPack(arrayBuffer){
  const bytes=new Uint8Array(arrayBuffer);
  const magic=String.fromCharCode(...bytes.slice(0,6));
  if(magic!=='CSNM1\n')throw new Error('Paquete de modelo patrón no reconocido.');
  const headerLength=new DataView(arrayBuffer).getUint32(6,true);
  const header=JSON.parse(new TextDecoder().decode(bytes.slice(10,10+headerLength)));
  const body=arrayBuffer.slice(10+headerLength);
  return {header,body};
}

function geometryFromPack(header,body){
  const verts=header.verts;
  const rawPos=decodeStream(body,header,'position');
  const posView=new DataView(rawPos.buffer,rawPos.byteOffset,rawPos.byteLength);
  const position=new Float32Array(verts*3);
  for(let i=0;i<verts;i++){
    for(let axis=0;axis<3;axis++){
      const q=posView.getInt16(i*8+axis*2,true);
      position[i*3+axis]=header.posOffset[axis]+(q+32767)*header.posScale[axis];
    }
  }
  const rawNormal=decodeStream(body,header,'normal');
  const normal=new Float32Array(verts*3);
  for(let i=0;i<verts*3;i++){
    const byte=rawNormal[Math.floor(i/3)*4+(i%3)];
    normal[i]=(byte>127?byte-256:byte)/127;
  }
  const rawUv=decodeStream(body,header,'uv');
  const uvView=new DataView(rawUv.buffer,rawUv.byteOffset,rawUv.byteLength);
  const uv=new Float32Array(verts*2);
  for(let i=0;i<verts*2;i++)uv[i]=uvView.getUint16(i*2,true)/65535;
  const rawIndex=decodeStream(body,header,'index');
  const index=new Uint32Array(rawIndex.buffer,rawIndex.byteOffset,header.tris*3);
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(position,3));
  geometry.setAttribute('normal',new THREE.Float32BufferAttribute(normal,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  if(header.streams.skinIndex){
    const skinIndex=new Uint8Array(decodeStream(body,header,'skinIndex'));
    const skinWeightRaw=decodeStream(body,header,'skinWeight');
    const skinWeight=new Float32Array(verts*4);
    for(let v=0;v<verts;v++){
      const start=v*4;
      const sum=skinWeightRaw[start]+skinWeightRaw[start+1]+skinWeightRaw[start+2]+skinWeightRaw[start+3];
      if(!sum){skinWeight[start]=1;continue;}
      for(let k=0;k<4;k++)skinWeight[start+k]=skinWeightRaw[start+k]/sum;
    }
    if(header.kind==='body'&&header.rig&&header.rig.bones[5].name==='Bip001 Head'){
      stabilizePatternBody(position,skinIndex,skinWeight);
      stabilizePatternHead(position,skinIndex,skinWeight);
    }
    geometry.setAttribute('skinIndex',new THREE.Float32BufferAttribute(new Float32Array(skinIndex),4));
    geometry.setAttribute('skinWeight',new THREE.Float32BufferAttribute(skinWeight,4));
  }
  geometry.setIndex(new THREE.BufferAttribute(index,1));
  geometry.computeBoundingBox();
  return geometry;
}

/* Atlas UV original de Tripo con origen glTF (v=0 arriba): flipY=false
   en color, ORM y normal. Con flipY=true cada isla muestreaba su
   simétrica vertical y la textura salía moteada y parcheada. */
function loadTexture(path,srgb){
  return new Promise(resolve=>{
    new THREE.TextureLoader().load(path,texture=>{
      if(srgb)texture.colorSpace=THREE.SRGBColorSpace;
      texture.flipY=false;
      texture.generateMipmaps=true;
      texture.minFilter=THREE.LinearMipmapLinearFilter;
      texture.magFilter=THREE.LinearFilter;
      texture.wrapS=THREE.ClampToEdgeWrapping;
      texture.wrapT=THREE.ClampToEdgeWrapping;
      texture.anisotropy=8;
      texture.needsUpdate=true;
      resolve(texture);
    },undefined,()=>resolve(null));
  });
}

export function patternMaterial(model,side){
  const mat=model.header.material||{};
  const material=new THREE.MeshStandardMaterial({
    map:model.tex,normalMap:model.normalTex,
    roughnessMap:model.ormTex,metalnessMap:model.ormTex,aoMap:model.ormTex,
    roughness:mat.roughness!=null?mat.roughness:1,
    metalness:mat.metalness!=null?mat.metalness:0.7,
    transparent:false,opacity:1,depthWrite:true,
    side:side||THREE.FrontSide
  });
  if(model.normalTex)material.normalScale=new THREE.Vector2(
    mat.normalScale||1,mat.normalScale||1);
  material.aoMapIntensity=mat.aoIntensity!=null?mat.aoIntensity:1;
  return material;
}

export function loadPatternModel(name){
  if(PATTERN_MODELS[name])return Promise.resolve(PATTERN_MODELS[name]);
  if(PATTERN_LOADING[name])return PATTERN_LOADING[name];
  const spec=PATTERN_ASSETS[name];
  if(!spec||typeof THREE==='undefined')return Promise.resolve(null);
  PATTERN_LOADING[name]=(async()=>{
    await MeshoptDecoder.ready;
    const response=await fetch(spec.file+'.csnm');
    if(!response.ok)return null;
    const {header,body}=parsePatternPack(await response.arrayBuffer());
    const geo=geometryFromPack(header,body);
    const [tex,normalTex,ormTex]=await Promise.all([
      loadTexture(spec.file+'_tex.jpg',true),
      loadTexture(spec.file+'_normal.jpg',false),
      loadTexture(spec.file+'_orm.jpg',false)
    ]);
    const data=header.rig?Object.assign({},header.rig,{
      skinIndex:null,skinWeight:null
    }):null;
    [geo,tex,normalTex,ormTex].forEach(item=>{if(item)item.userData.sharedAsset=true;});
    const model={name,kind:header.kind,geo,data,tex,normalTex,ormTex,header,
      tris:header.tris,verts:header.verts,calibration:header.calibration||null,
      pattern:true};
    PATTERN_MODELS[name]=model;
    return model;
  })().catch(()=>null).finally(()=>{delete PATTERN_LOADING[name];});
  return PATTERN_LOADING[name];
}

export function makePatternGunHolder(model){
  if(!model||model.kind!=='weapon')return null;
  /* Material del arma compartido entre los 8-10 patrones: no se muta
     por soldado (el fogonazo va en su propio material). Sin sombra
     propia: el cañón fino aportaba 10.000 triángulos al pase de
     sombras por soldado y la sombra del cuerpo ya sitúa al soldado. */
  if(!model._gunMaterial){model._gunMaterial=patternMaterial(model,THREE.FrontSide);model._gunMaterial.userData.sharedAsset=true;}
  const mesh=new THREE.Mesh(model.geo,model._gunMaterial);
  mesh.castShadow=false;
  const holder=new THREE.Group();
  holder.add(mesh);
  const cal=model.calibration||{scale:0.72};
  holder.scale.setScalar(cal.scale||0.72);
  holder.rotation.x=-Math.PI/2;
  holder.userData={file:PATTERN_WEAPON_ID,meta:null,calibration:cal,pivot:[0,0,0],
    rot:{x:0,y:0,z:0},grip:cal.grip||{x:0,y:0},support:cal.support||null,butt:cal.butt||null,scope:cal.scope||null,
    texReady:Promise.resolve(model.tex),pattern:true};
  return holder;
}

export function attachPatternGun(un,gun,lod){
  if(!gun)return false;
  const name=lod==='alto'?'arma-alto':'arma-partida';
  const apply=model=>{
    if(!model||!gun.parent)return;
    gun.children.forEach(child=>{
      if(child!==gun.userData.flash&&!(child.userData&&child.userData.isFlash))child.visible=false;
    });
    const holder=makePatternGunHolder(model);
    holder.userData.isRealGun=true;
    gun.add(holder);
    gun.scale.setScalar(1);
    gun.visible=true;
    gun.userData.scale=1;
    gun.userData.file=PATTERN_WEAPON_ID;
    gun.userData.grip=holder.userData.grip;
    gun.userData.support=holder.userData.support;
    gun.userData.butt=holder.userData.butt;
    gun.userData.scope=holder.userData.scope;
    gun.userData.calibration=holder.userData.calibration;
    if(gun.userData.flash)positionGunFlash(gun,holder,'Francotirador');
  };
  if(PATTERN_MODELS[name])apply(PATTERN_MODELS[name]);
  else loadPatternModel(name).then(apply);
  return true;
}

export async function attachPatternViewerGun(model,entry,makeGunAnchor,fitViewerGun){
  const patternModel=await loadPatternModel('arma-alto');
  if(!patternModel)throw new Error('El arma patrón todavía no está disponible.');
  if(!model.userData||!model.userData.grip)return false;
  const holder=makePatternGunHolder(patternModel);
  const group=makeGunAnchor({role:entry.role,weapon:PATTERN_WEAPON_ID});
  group.userData.isViewerGun=true;
  group.add(holder);
  group.userData.grip=holder.userData.grip;
  group.userData.support=holder.userData.support;
  group.userData.butt=holder.userData.butt;
  group.userData.scope=holder.userData.scope;
  positionGunFlash(group,holder,group.userData.cat);
  group.userData.file=PATTERN_WEAPON_ID;
  group.userData.meta=null;
  model.add(group);
  model.userData.viewerGun=group;
  model.userData.viewerGunWeapon=PATTERN_WEAPON_ID;
  model.userData.gun=group;
  model.userData.gripUnit={role:entry.role,weapon:PATTERN_WEAPON_ID};
  fitViewerGun(model);
  return true;
}
