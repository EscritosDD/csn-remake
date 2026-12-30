import { MeshoptDecoder } from './meshopt-decoder.js';
import { sameRigBoneOrder } from './assets-rig.js';
import { weaponGrips, positionGunFlash } from './assets-weapons.js';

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
    const skinIndex=decodeStream(body,header,'skinIndex');
    const skinWeightRaw=decodeStream(body,header,'skinWeight');
    const skinWeight=new Float32Array(verts*4);
    for(let i=0;i<verts*4;i++)skinWeight[i]=skinWeightRaw[i]/255;
    geometry.setAttribute('skinIndex',new THREE.Float32BufferAttribute(new Float32Array(skinIndex),4));
    geometry.setAttribute('skinWeight',new THREE.Float32BufferAttribute(skinWeight,4));
  }
  geometry.setIndex(new THREE.BufferAttribute(index,1));
  geometry.computeBoundingBox();
  return geometry;
}

function loadTexture(path,srgb){
  return new Promise(resolve=>{
    new THREE.TextureLoader().load(path,texture=>{
      if(srgb)texture.colorSpace=THREE.SRGBColorSpace;
      texture.generateMipmaps=true;
      texture.minFilter=THREE.LinearMipmapLinearFilter;
      texture.magFilter=THREE.LinearFilter;
      texture.wrapS=THREE.ClampToEdgeWrapping;
      texture.wrapT=THREE.ClampToEdgeWrapping;
      texture.anisotropy=4;
      texture.needsUpdate=true;
      resolve(texture);
    },undefined,()=>resolve(null));
  });
}

export function loadPatternModel(name,real){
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
    const [tex,normalTex]=await Promise.all([
      loadTexture(spec.file+'_tex.jpg',true),
      loadTexture(spec.file+'_normal.jpg',false)
    ]);
    const data=header.rig?Object.assign({},header.rig,{
      skinIndex:null,skinWeight:null
    }):null;
    let baseRestQ=null,baseRestParents=null;
    if(data&&real){
      const started=Date.now();
      while(!(real.ready&&real.data&&real.data.bones)&&Date.now()-started<5000)
        await new Promise(resolve=>setTimeout(resolve,50));
      if(sameRigBoneOrder(real.data&&real.data.bones,data.bones)){
        baseRestQ=real.data.bones.map(b=>new THREE.Quaternion(b.quat[0],b.quat[1],b.quat[2],b.quat[3]));
        baseRestParents=real.data.bones.map(b=>b.parent);
      }
    }
    const model={name,kind:header.kind,geo,data,tex,normalTex,header,
      tris:header.tris,verts:header.verts,calibration:header.calibration||null,
      baseRestQ,baseRestParents};
    PATTERN_MODELS[name]=model;
    return model;
  })().catch(()=>null).finally(()=>{delete PATTERN_LOADING[name];});
  return PATTERN_LOADING[name];
}

export function makePatternGunHolder(model){
  if(!model||model.kind!=='weapon')return null;
  const material=new THREE.MeshStandardMaterial({
    map:model.tex,normalMap:model.normalTex,roughness:0.62,metalness:0.18,
    transparent:false,opacity:1,depthWrite:true,side:THREE.FrontSide
  });
  const mesh=new THREE.Mesh(model.geo,material);
  mesh.castShadow=true;
  const holder=new THREE.Group();
  holder.add(mesh);
  const cal=model.calibration||{scale:0.72};
  holder.scale.setScalar(cal.scale||0.72);
  holder.rotation.x=-Math.PI/2;
  const grips=weaponGrips(PATTERN_WEAPON_ID);
  holder.userData={file:PATTERN_WEAPON_ID,meta:null,calibration:cal,pivot:[0,0,0],
    rot:{x:0,y:0,z:0},grip:grips.grip,support:grips.support,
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
