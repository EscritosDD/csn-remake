import { worldRotationsFromLocal } from './clips.js';

export function validatedRigBoneInverses(data,bones,provided){
  const inverses=provided||data.boneInverses.map(a=>new THREE.Matrix4().set(
    a[0],a[1],a[2],a[3],a[4],a[5],a[6],a[7],
    a[8],a[9],a[10],a[11],a[12],a[13],a[14],a[15]
  ));
  if(inverses.length!==data.skinBones.length)
    throw new Error('El rig no tiene una matriz bind por cada hueso de piel.');
  data.bones.forEach((bone,i)=>{if(bone.parent<0)bones[i].updateMatrixWorld(true);});
  const identity=new THREE.Matrix4();
  let maxError=0;
  data.skinBones.forEach((boneIndex,i)=>{
    const bind=bones[boneIndex].matrixWorld.clone().multiply(inverses[i]);
    bind.elements.forEach((value,j)=>{maxError=Math.max(maxError,Math.abs(value-identity.elements[j]));});
  });
  if(maxError<=0.001)return inverses;
  return data.skinBones.map(boneIndex=>{
    const bind=bones[boneIndex].matrixWorld;
    const determinant=bind.determinant();
    if(!Number.isFinite(determinant)||Math.abs(determinant)<1e-12)
      throw new Error('El rig contiene una bind pose singular.');
    return bind.clone().invert();
  });
}

export function sameRigBoneOrder(source,target){
  return !!source&&!!target&&source.length===target.length&&source.every((bone,i)=>bone.name===target[i].name);
}

export function makeSkinnedModel(geometry,data,texture,options={}){
  const model=new THREE.Group();
  const restQ=data.bones.map(b=>new THREE.Quaternion(b.quat[0],b.quat[1],b.quat[2],b.quat[3]).normalize());
  const bones=data.bones.map((b,i)=>{
    const bone=new THREE.Bone();
    bone.name=b.name;
    bone.position.fromArray(b.pos);
    bone.quaternion.copy(restQ[i]);
    if(b.scale)bone.scale.fromArray(b.scale);
    return bone;
  });
  data.bones.forEach((b,i)=>{if(b.parent>=0)bones[b.parent].add(bones[i]);});
  const inverses=validatedRigBoneInverses(data,bones);
  const skeleton=new THREE.Skeleton(data.skinBones.map(i=>bones[i]),inverses);
  if(texture){texture.colorSpace=THREE.SRGBColorSpace;texture.generateMipmaps=false;texture.minFilter=THREE.LinearFilter;texture.magFilter=THREE.LinearFilter;texture.wrapS=THREE.ClampToEdgeWrapping;texture.wrapT=THREE.ClampToEdgeWrapping;texture.needsUpdate=true;}
  const mesh=new THREE.SkinnedMesh(geometry,new THREE.MeshStandardMaterial({
    map:texture,roughness:0.85,metalness:0.02,transparent:false,opacity:1,depthWrite:true,alphaTest:0,
    side:THREE.FrontSide
  }));
  mesh.add(bones[0]);
  mesh.bind(skeleton,new THREE.Matrix4());
  mesh.frustumCulled=false;
  mesh.castShadow=true;
  model.add(mesh);
  const parents=data.bones.map(b=>b.parent);
  const bindLocal=restQ.map(q=>q.clone());
  const bindWorldQ=worldRotationsFromLocal(bindLocal,parents);
  const baseRestQ=options.baseRestQ||null;
  const sourceParents=baseRestQ?(options.baseParents||parents):parents;
  model.userData={
    bones,bindLocal,
    curQ:restQ.map(q=>q.clone()),
    bindPos:data.bones.map(b=>new THREE.Vector3(b.pos[0],b.pos[1],b.pos[2])),
    curDelta:new THREE.Vector3(),mesh3:mesh,
    animatable:!!options.animatable,idleClipKey:options.idleClipKey||'idle2h',idleRole:options.idleRole,
    baseRestQ,baseRestWorldQ:baseRestQ?worldRotationsFromLocal(baseRestQ,sourceParents):null,
    bindWorldQ,parents,sourceParents,
    sourcePoseQ:data.bones.map(()=>new THREE.Quaternion()),
    sourceWorldQ:data.bones.map(()=>new THREE.Quaternion()),
    targetWorldQ:data.bones.map(()=>new THREE.Quaternion()),
    targetLocalQ:data.bones.map(()=>new THREE.Quaternion()),
    isClassRig:!!baseRestQ,grip:!!options.grip,role:options.role||'',gun:null,
    byName:Object.fromEntries(bones.map((bone,index)=>[bone.name,index]))
  };
  return model;
}
