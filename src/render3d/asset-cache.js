/* Liberación real (ciclo 6): antes solo se liberaba lo marcado glbOwned
   y cada reconstrucción del mundo dejaba en GPU las geometrías,
   materiales y texturas de la anterior (rótulos de rol, suelo, anillos).
   Ahora se libera todo lo no compartido. Lo compartido lleva
   userData.sharedAsset (cachés de scene.js, patrón, rótulos, suelo
   procedural) y el arma del Archivo cuelga de un subárbol isRealGun
   cuyo original vive en la caché bloqueada de assets-weapons.js: ese
   subárbol no se toca. Liberar de más solo costaría re-subir a GPU,
   porque Three conserva los datos en CPU; liberar de menos filtra. */
export function disposeObject3D(root){
  const geometries=new Set(),materials=new Set(),textures=new Set(),skeletons=new Set();
  const collectTexture=value=>{if(value&&value.isTexture)textures.add(value);};
  const collectMaterial=material=>{
    if(!material||materials.has(material))return;
    materials.add(material);
    for(const key in material){
      const value=material[key];
      if(Array.isArray(value))value.forEach(collectTexture);
      else collectTexture(value);
    }
    if(material.uniforms)for(const key in material.uniforms)collectTexture(material.uniforms[key]&&material.uniforms[key].value);
  };
  const walk=object=>{
    if(!object)return;
    if(object.userData&&object.userData.isRealGun&&!object.userData.pattern)return;
    if(object.geometry)geometries.add(object.geometry);
    if(object.isSkinnedMesh&&object.skeleton)skeletons.add(object.skeleton);
    const material=object.material;
    if(Array.isArray(material))material.forEach(collectMaterial);
    else collectMaterial(material);
    (object.children||[]).forEach(walk);
  };
  walk(root);
  let disposed=0;
  const release=(set,keepShared)=>{
    set.forEach(item=>{
      if(keepShared&&item.userData&&item.userData.sharedAsset)return;
      if(item.userData&&item.userData.glbOwned===false)return;
      if(typeof item.dispose==='function'){item.dispose();disposed++;}
    });
  };
  release(textures,true);
  release(materials,true);
  release(geometries,true);
  skeletons.forEach(skeleton=>{if(typeof skeleton.dispose==='function')skeleton.dispose();});
  return {geometries:geometries.size,materials:materials.size,textures:textures.size,disposed:disposed};
}

export class AssetCache{
  constructor(options={}){
    this.maxEntries=Math.max(1,options.maxEntries||16);
    this.entries=new Map();
    this.pending=new Map();
  }
  get(key,loader){
    if(this.entries.has(key)){
      const entry=this.entries.get(key);
      this.entries.delete(key);this.entries.set(key,entry);
      return Promise.resolve(entry.value);
    }
    if(this.pending.has(key))return this.pending.get(key);
    const task=Promise.resolve().then(loader).then(value=>{
      this.pending.delete(key);
      this.set(key,value);
      return value;
    },error=>{this.pending.delete(key);throw error;});
    this.pending.set(key,task);
    return task;
  }
  set(key,value){
    if(this.entries.has(key))this.entries.delete(key);
    this.entries.set(key,{value});
    while(this.entries.size>this.maxEntries){
      const oldest=this.entries.keys().next().value;
      const entry=this.entries.get(oldest);
      this.entries.delete(oldest);
      if(entry&&entry.value&&entry.value.scene)disposeObject3D(entry.value.scene);
      else if(entry&&entry.value&&typeof entry.value.dispose==='function')entry.value.dispose();
    }
    return value;
  }
  has(key){return this.entries.has(key)||this.pending.has(key);}
  delete(key){
    this.pending.delete(key);
    const entry=this.entries.get(key);
    if(!entry)return false;
    this.entries.delete(key);
    if(entry.value&&entry.value.scene)disposeObject3D(entry.value.scene);
    else if(entry.value&&typeof entry.value.dispose==='function')entry.value.dispose();
    return true;
  }
  clear(){
    const keys=[...this.entries.keys()];
    keys.forEach(key=>this.delete(key));
    this.pending.clear();
    return keys.length;
  }
  get size(){return this.entries.size+this.pending.size;}
}

export const COMPETITIVE_ASSETS=new AssetCache({maxEntries:16});
