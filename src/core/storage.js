export const MEM_STORE={};
const LS_WRITE_HOOKS=[];

export function lsGet(k){try{const v=localStorage.getItem(k);if(v!==null&&v!==undefined)return v;}catch(e){}return Object.prototype.hasOwnProperty.call(MEM_STORE,k)?MEM_STORE[k]:null;}

export function lsSet(k,v){MEM_STORE[k]=String(v);try{localStorage.setItem(k,String(v));}catch(e){}lsNotifyWrite(k);}

export function lsRemove(k){delete MEM_STORE[k];try{localStorage.removeItem(k);}catch(e){}lsNotifyWrite(k);}

export function lsOnWrite(fn){if(typeof fn==='function'&&!LS_WRITE_HOOKS.includes(fn))LS_WRITE_HOOKS.push(fn);}

function lsNotifyWrite(k){for(const fn of LS_WRITE_HOOKS){try{fn(k);}catch(e){}}}
