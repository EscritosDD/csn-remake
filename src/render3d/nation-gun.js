import { GUN_MESH_CACHE, WEAPON_MESH_FILE, gunSwapWaiters, weaponFileForRef } from './assets-weapons.js';
import { isNationWeaponId, NATION_WEAPON_MESH_FILE, nationWeaponTierTint } from '../data/nation-weapons.js';

Object.assign(WEAPON_MESH_FILE,NATION_WEAPON_MESH_FILE);

export function tintNationGunMesh(un,gun){
  if(!un||!gun||!isNationWeaponId(un.weapon))return false;
  if(typeof THREE==='undefined')return false;
  const tint=nationWeaponTierTint(un.weaponMetal||'bronce');
  const target=new THREE.Color(tint.color);
  const emissive=new THREE.Color(tint.emissive);
  let painted=0;
  gun.traverse(node=>{
    if(!node||!node.isMesh||!node.material)return;
    if(node.userData&&(node.userData.isFlash||node.userData.isFlashLight))return;
    if(!node.userData.nationTinted){
      node.material=node.material.clone();
      node.userData.nationTinted=true;
    }
    const mat=node.material;
    if(mat.color)mat.color.copy(new THREE.Color(0xffffff)).lerp(target,tint.mix);
    if(mat.emissive){mat.emissive.copy(emissive);mat.emissiveIntensity=tint.emissiveIntensity;}
    if('metalness' in mat)mat.metalness=tint.metalness;
    if('roughness' in mat)mat.roughness=tint.roughness;
    mat.needsUpdate=true;
    painted++;
  });
  return painted>0;
}

function syncNationGunTexture(un,gun){
  const file=weaponFileForRef(un.weapon);
  const holder=file&&GUN_MESH_CACHE[file];
  if(!holder)return;
  let sourceMap=null;
  holder.traverse(node=>{if(!sourceMap&&node&&node.isMesh&&node.material&&node.material.map)sourceMap=node.material.map;});
  if(sourceMap){
    gun.traverse(node=>{
      if(node&&node.isMesh&&node.material&&node.userData&&node.userData.nationTinted&&!node.material.map){
        node.material.map=sourceMap;
        node.material.needsUpdate=true;
      }
    });
  }
  tintNationGunMesh(un,gun);
}

export function attachNationGunTint(un,gun){
  if(!un||!gun||!isNationWeaponId(un.weapon))return false;
  tintNationGunMesh(un,gun);
  const file=weaponFileForRef(un.weapon);
  const armTextureSync=()=>{
    const holder=file&&GUN_MESH_CACHE[file];
    if(holder&&holder.userData&&holder.userData.texReady&&holder.userData.texReady.then){
      holder.userData.texReady.then(()=>syncNationGunTexture(un,gun));
    }else syncNationGunTexture(un,gun);
  };
  if(file&&GUN_MESH_CACHE[file]===null){
    if(!gunSwapWaiters[file])gunSwapWaiters[file]=[];
    gunSwapWaiters[file].push(()=>{tintNationGunMesh(un,gun);armTextureSync();});
  }else armTextureSync();
  return true;
}
