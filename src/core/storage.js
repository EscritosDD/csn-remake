export const MEM_STORE={};
const LS_WRITE_HOOKS=[];
/* Claves cuya escritura en localStorage falló (cuota o bloqueo): la copia
   en memoria manda sobre el valor viejo persistido, porque si no la
   escritura se perdía en silencio y la siguiente lectura resucitaba el
   estado anterior. En cuanto una escritura vuelve a entrar, la clave
   deja de estar sucia y localStorage vuelve a mandar. */
const LS_DIRTY=new Set();

export function lsGet(k){
  if(LS_DIRTY.has(k))return Object.prototype.hasOwnProperty.call(MEM_STORE,k)?MEM_STORE[k]:null;
  try{const v=localStorage.getItem(k);if(v!==null&&v!==undefined)return v;}catch(e){}
  return Object.prototype.hasOwnProperty.call(MEM_STORE,k)?MEM_STORE[k]:null;
}

export function lsSet(k,v){
  MEM_STORE[k]=String(v);
  try{localStorage.setItem(k,String(v));LS_DIRTY.delete(k);}catch(e){LS_DIRTY.add(k);}
  lsNotifyWrite(k);
}

export function lsRemove(k){
  delete MEM_STORE[k];
  try{localStorage.removeItem(k);LS_DIRTY.delete(k);}catch(e){LS_DIRTY.add(k);}
  lsNotifyWrite(k);
}

export function lsOnWrite(fn){if(typeof fn==='function'&&!LS_WRITE_HOOKS.includes(fn))LS_WRITE_HOOKS.push(fn);}

function lsNotifyWrite(k){for(const fn of LS_WRITE_HOOKS){try{fn(k);}catch(e){}}}
