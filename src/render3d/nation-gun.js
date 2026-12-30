import { GUN_MESH_CACHE, WEAPON_MESH_FILE, gunSwapWaiters, weaponFileForRef } from './assets-weapons.js';
import { isNationWeaponId, NATION_WEAPON_MESH_FILE } from '../data/nation-weapons.js';
import { weaponFunctionForWeapon } from '../data/weapon-identity.js';

Object.assign(WEAPON_MESH_FILE,NATION_WEAPON_MESH_FILE);

export function nationGunFunctionAccent(un){
  if(!un||!isNationWeaponId(un.weapon))return null;
  const fn=weaponFunctionForWeapon(un.weapon);
  return fn?{fn:fn.id,color:fn.color,mix:0.30,emissiveIntensity:0.22}:null;
}

export function tintNationGunMesh(un,gun){
  if(!un||!gun||!isNationWeaponId(un.weapon))return false;
  if(typeof THREE==='undefined')return false;
  const accent=nationGunFunctionAccent(un);
  if(!accent)return false;
  const target=new THREE.Color(accent.color);
  let painted=0;
  gun.traverse(node=>{
    if(!node||!node.isMesh||!node.material)return;
    if(node.userData&&(node.userData.isFlash||node.userData.isFlashLight))return;
    if(!node.userData.nationTinted){
      node.material=node.material.clone();
      node.userData.nationTinted=true;
    }
    node.userData.weaponFunction=accent.fn;
    const mat=node.material;
    if(mat.color)mat.color.copy(new THREE.Color(0xffffff)).lerp(target,accent.mix);
    if(mat.emissive){mat.emissive.copy(target);mat.emissiveIntensity=accent.emissiveIntensity;}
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
