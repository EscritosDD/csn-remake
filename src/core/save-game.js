import { lsGet, lsSet, lsRemove, lsOnWrite } from './storage.js';
import { ARMAS_PROPIAS } from '../data/armas-propias.js';
import { storyChaptersByEra } from '../data/story.js';

export const SAVE_GAME_APP='csn-chess-soldier-nation';
export const SAVE_GAME_KIND='guardado';
export const SAVE_GAME_SCHEMA=1;
export const SAVE_GAME_SLOT_A='csn_save_slot_a_v1';
export const SAVE_GAME_SLOT_B='csn_save_slot_b_v1';
export const SAVE_GAME_MAX_BYTES=2097152;

export const SAVE_GAME_KEYS=[
  'csn_world_mode_v1',
  'radsoldiers_nation',
  'radsoldiers_guerra_wins',
  'radsoldiers_guerra_games',
  'csn_weapon_progress_v2',
  'csn_weapon_progress_v1',
  'csn_weapon_dev_backup_v1',
  'csn_nation_story_v1',
  'csn_first_match_v1',
  'csn_daily_challenge_v1',
  'csn_nation_loadout_v1',
  'csn_nation_skins_v1',
  'csn_chars_v1',
  'radsoldiers_campaign_v1',
  'radsoldiers_coins',
  'radsoldiers_tutorial_v1',
  'radsoldiers_tut'
];

export const SAVE_GAME_EXCLUDED=[
  {key:'radsoldiers_sound',reason:'preferencia de sonido del dispositivo, no progreso'},
  {key:'csn_editorial_cut_v1',reason:'preferencia de presentación del dispositivo, no progreso'},
  {key:'csn_perf_panel_v1',reason:'preferencia de medición del dispositivo, no progreso'},
  {key:'csn_nation_live_v1',reason:'caché simulada de naciones vivas, se regenera con la fecha'},
  {key:'csn_nation_live_real_v2',reason:'caché de naciones vivas reales, se regenera con la fecha'},
  {key:SAVE_GAME_SLOT_A,reason:'ranura del propio sobre de guardado'},
  {key:SAVE_GAME_SLOT_B,reason:'ranura del propio sobre de guardado'}
];

const SAVE_GAME_JSON_KEYS=new Set([
  'csn_weapon_progress_v2','csn_weapon_progress_v1','csn_weapon_dev_backup_v1','csn_nation_story_v1',
  'csn_first_match_v1','csn_daily_challenge_v1','csn_nation_loadout_v1','csn_nation_skins_v1','csn_chars_v1','radsoldiers_campaign_v1'
]);

export function saveGameChecksum(text){
  let h1=0xdeadbeef,h2=0x41c6ce57;
  for(let i=0;i<text.length;i++){
    const ch=text.charCodeAt(i);
    h1=Math.imul(h1^ch,2654435761);
    h2=Math.imul(h2^ch,1597334677);
  }
  h1=Math.imul(h1^(h1>>>16),2246822507)^Math.imul(h2^(h2>>>13),3266489909);
  h2=Math.imul(h2^(h2>>>16),2246822507)^Math.imul(h1^(h1>>>13),3266489909);
  return (h2>>>0).toString(16).padStart(8,'0')+(h1>>>0).toString(16).padStart(8,'0');
}

function saveGameCanonical(env){
  const parts=[env.app,env.kind,String(env.schema),String(env.seq),String(env.savedAt)];
  for(const key of Object.keys(env.data).sort()){
    const value=env.data[key];
    parts.push(key.length+':'+key+value.length+':'+value);
  }
  return parts.join('\n');
}

export function saveGameSeal(data,seq,savedAt){
  const clean={};
  for(const key of SAVE_GAME_KEYS){
    if(typeof data[key]==='string')clean[key]=data[key];
  }
  const env={app:SAVE_GAME_APP,kind:SAVE_GAME_KIND,schema:SAVE_GAME_SCHEMA,
    seq:Math.max(1,Math.floor(Number(seq))||1),
    savedAt:typeof savedAt==='string'&&savedAt?savedAt:new Date().toISOString(),
    data:clean,checksum:''};
  env.checksum=saveGameChecksum(saveGameCanonical(env));
  return env;
}

function saveGameDataCheck(data){
  if(!data||typeof data!=='object'||Array.isArray(data))return 'formato';
  for(const key of Object.keys(data)){
    if(!SAVE_GAME_KEYS.includes(key))return 'claves-ajenas';
    if(typeof data[key]!=='string')return 'formato';
  }
  return null;
}

export function saveGameParse(raw){
  let obj=raw;
  if(typeof raw==='string'){
    if(!raw||raw.length>SAVE_GAME_MAX_BYTES)return {ok:false,reason:'formato'};
    try{obj=JSON.parse(raw);}catch(e){return {ok:false,reason:'formato'};}
  }
  if(!obj||typeof obj!=='object'||Array.isArray(obj))return {ok:false,reason:'formato'};
  if(obj.app!==SAVE_GAME_APP||obj.kind!==SAVE_GAME_KIND)return {ok:false,reason:'no-es-guardado'};
  if(typeof obj.schema!=='number'||!Number.isInteger(obj.schema)||obj.schema<0)return {ok:false,reason:'formato'};
  if(obj.schema>SAVE_GAME_SCHEMA)return {ok:false,reason:'version-futura'};
  const bad=saveGameDataCheck(obj.data);
  if(bad)return {ok:false,reason:bad};
  if(obj.schema===0){
    const migrated=saveGameSeal(obj.data,1,typeof obj.savedAt==='string'?obj.savedAt:undefined);
    return {ok:true,envelope:migrated,migratedFrom:0};
  }
  if(typeof obj.seq!=='number'||!Number.isInteger(obj.seq)||obj.seq<1)return {ok:false,reason:'formato'};
  if(typeof obj.savedAt!=='string'||!obj.savedAt)return {ok:false,reason:'formato'};
  if(typeof obj.checksum!=='string'||!obj.checksum)return {ok:false,reason:'integridad'};
  const expected=saveGameChecksum(saveGameCanonical(obj));
  if(expected!==obj.checksum)return {ok:false,reason:'integridad'};
  const clean={};
  for(const key of SAVE_GAME_KEYS){
    if(typeof obj.data[key]==='string')clean[key]=obj.data[key];
  }
  return {ok:true,envelope:{app:obj.app,kind:obj.kind,schema:obj.schema,seq:obj.seq,
    savedAt:obj.savedAt,data:clean,checksum:obj.checksum},migratedFrom:null};
}

function saveGameStore(store){
  if(store&&typeof store.get==='function')return store;
  return {get:lsGet,set:lsSet,remove:lsRemove};
}

export function saveGameCollect(store){
  const s=saveGameStore(store);
  const data={};
  for(const key of SAVE_GAME_KEYS){
    const value=s.get(key);
    if(typeof value==='string')data[key]=value;
  }
  return data;
}

export function saveGameReadSlots(store){
  const s=saveGameStore(store);
  const slots=[SAVE_GAME_SLOT_A,SAVE_GAME_SLOT_B].map(key=>{
    const raw=s.get(key);
    if(typeof raw!=='string'||!raw)return {key:key,envelope:null,present:false};
    const parsed=saveGameParse(raw);
    return {key:key,envelope:parsed.ok?parsed.envelope:null,present:true};
  });
  let newest=null;
  for(const slot of slots){
    if(slot.envelope&&(!newest||slot.envelope.seq>newest.envelope.seq))newest=slot;
  }
  return {slots:slots,newest:newest};
}

function saveGameSameData(a,b){
  const keysA=Object.keys(a),keysB=Object.keys(b);
  if(keysA.length!==keysB.length)return false;
  return keysA.every(key=>a[key]===b[key]);
}

export function saveGameWriteEnvelope(store,data,now){
  const s=saveGameStore(store);
  const read=saveGameReadSlots(s);
  const seq=read.newest?read.newest.envelope.seq+1:1;
  const target=read.newest&&read.newest.key===SAVE_GAME_SLOT_A?SAVE_GAME_SLOT_B:SAVE_GAME_SLOT_A;
  const env=saveGameSeal(data,seq,now);
  try{s.set(target,JSON.stringify(env));}catch(e){return {ok:false,reason:'escritura',envelope:read.newest?read.newest.envelope:null};}
  const check=saveGameParse(s.get(target));
  if(!check.ok||check.envelope.seq!==seq||!saveGameSameData(check.envelope.data,env.data)){
    return {ok:false,reason:'verificacion',envelope:read.newest?read.newest.envelope:null};
  }
  return {ok:true,slot:target,envelope:env};
}

export function saveGameSync(store,now){
  const s=saveGameStore(store);
  const data=saveGameCollect(s);
  const read=saveGameReadSlots(s);
  if(read.newest&&saveGameSameData(read.newest.envelope.data,data)){
    return {ok:true,unchanged:true,envelope:read.newest.envelope};
  }
  if(!read.newest&&Object.keys(data).length===0){
    return {ok:true,unchanged:true,envelope:null};
  }
  return saveGameWriteEnvelope(s,data,now);
}

let saveGameHookArmed=false;
let saveGameSyncTimer=null;

export function saveGameFlush(){
  if(saveGameSyncTimer!==null){clearTimeout(saveGameSyncTimer);saveGameSyncTimer=null;}
  try{return saveGameSync();}catch(e){return {ok:false,reason:'escritura',envelope:null};}
}

function saveGameArmHook(){
  if(saveGameHookArmed)return;
  saveGameHookArmed=true;
  lsOnWrite(key=>{
    if(!SAVE_GAME_KEYS.includes(key))return;
    if(saveGameSyncTimer!==null)clearTimeout(saveGameSyncTimer);
    saveGameSyncTimer=setTimeout(()=>{saveGameSyncTimer=null;try{saveGameSync();}catch(e){}},400);
  });
}

export function saveGameBoot(store,now){
  const s=saveGameStore(store);
  const usingDefault=!store;
  const read=saveGameReadSlots(s);
  const loose=saveGameCollect(s);
  const restored=[];
  let migrated=false;
  if(read.newest){
    for(const key of SAVE_GAME_KEYS){
      const saved=read.newest.envelope.data[key];
      if(typeof saved!=='string')continue;
      /* La copia de desarrollo se borra a propósito al revertir: si el
         cierre pilló la sincronización a medias, resucitarla dejaría un
         «revertir» fantasma sobre un registro ya revertido. Su ausencia
         se respeta; sigue viajando en el sobre y en la exportación. */
      if(key==='csn_weapon_dev_backup_v1'&&typeof loose[key]!=='string')continue;
      if(typeof loose[key]!=='string'){
        s.set(key,saved);restored.push(key);
      }else if(SAVE_GAME_JSON_KEYS.has(key)){
        let looseOk=true,savedOk=true;
        try{JSON.parse(loose[key]);}catch(e){looseOk=false;}
        try{JSON.parse(saved);}catch(e){savedOk=false;}
        if(!looseOk&&savedOk){s.set(key,saved);restored.push(key);}
      }
    }
  }else if(Object.keys(loose).length>0){
    migrated=true;
  }
  const synced=saveGameSync(s,now);
  if(usingDefault)saveGameArmHook();
  return {restored:restored,migrated:migrated,envelope:synced.envelope||null};
}

export function saveGameApply(store,envelope,now){
  const s=saveGameStore(store);
  if(!envelope||typeof envelope!=='object')return {ok:false,reason:'formato'};
  const bad=saveGameDataCheck(envelope.data);
  if(bad)return {ok:false,reason:bad};
  const before=saveGameCollect(s);
  for(const key of SAVE_GAME_KEYS){
    if(typeof envelope.data[key]==='string')s.set(key,envelope.data[key]);
    else s.remove(key);
  }
  const written=saveGameWriteEnvelope(s,envelope.data,now);
  if(!written.ok){
    /* Si el sobre no se pudo sellar, la importación no queda aplicada a
       medias: se devuelve el almacén suelto a como estaba. */
    for(const key of SAVE_GAME_KEYS){
      if(typeof before[key]==='string')s.set(key,before[key]);
      else s.remove(key);
    }
    return {ok:false,reason:written.reason};
  }
  return {ok:true,envelope:written.envelope};
}

export function saveGameExport(store,now){
  const s=saveGameStore(store);
  const synced=saveGameSync(s,now);
  /* La exportación es la foto del progreso suelto actual, no la última
     ranura que cupo: si la sincronización interna falló, el fichero no
     puede salir con datos viejos disfrazados de actuales. */
  const loose=saveGameCollect(s);
  const env=synced.ok&&synced.envelope&&saveGameSameData(synced.envelope.data,loose)
    ?synced.envelope
    :saveGameSeal(loose,(synced.envelope?synced.envelope.seq:0)+1,now);
  const day=env.savedAt.slice(0,10);
  const nation=typeof env.data['radsoldiers_nation']==='string'&&/^[a-z0-9-]+$/i.test(env.data['radsoldiers_nation'])
    ?'-'+env.data['radsoldiers_nation'].toLowerCase():'';
  return {filename:'csn-guardado'+nation+'-'+day+'.json',
    text:JSON.stringify(env,null,2)+'\n',envelope:env};
}

function saveGameJsonField(data,key){
  if(typeof data[key]!=='string')return null;
  try{const parsed=JSON.parse(data[key]);return parsed&&typeof parsed==='object'?parsed:null;}catch(e){return null;}
}

function saveGameCount(value){
  const n=Math.floor(Number(value));
  return Number.isFinite(n)&&n>0?n:0;
}

const SAVE_GAME_WEAPON_KEYS=new Set(ARMAS_PROPIAS.map(weapon=>weapon.progressKey));
const SAVE_GAME_STORY_IDS=new Set(storyChaptersByEra('gran-guerra').map(chapter=>chapter.id));

export function saveGameSummary(data){
  const clean=data&&typeof data==='object'?data:{};
  const progress=saveGameJsonField(clean,'csn_weapon_progress_v2');
  let weaponsOwned=0,weaponsTouched=0,tiers=0,packs=0;
  if(progress&&progress.weapons&&typeof progress.weapons==='object'){
    /* Solo cuentan las armas conocidas por su clave de progreso: la
       vista previa de importación no puede prometer armas inventadas
       que la colección luego no enseña. */
    for(const key of Object.keys(progress.weapons)){
      if(!SAVE_GAME_WEAPON_KEYS.has(key))continue;
      const entry=progress.weapons[key];
      if(!entry||typeof entry!=='object')continue;
      weaponsTouched++;
      if(entry.owned===true){
        weaponsOwned++;
        tiers+=Math.min(15,saveGameCount(entry.tier));
      }
    }
  }
  if(progress&&progress.packs&&typeof progress.packs==='object'){
    packs=saveGameCount(progress.packs.academia)+saveGameCount(progress.packs.guerra);
  }
  const story=saveGameJsonField(clean,'csn_nation_story_v1');
  const storyCompleted=story&&story.completed&&typeof story.completed==='object'
    ?Object.keys(story.completed).filter(id=>SAVE_GAME_STORY_IDS.has(id)&&story.completed[id]===true).length:0;
  const campaign=saveGameJsonField(clean,'radsoldiers_campaign_v1');
  const firstMatch=saveGameJsonField(clean,'csn_first_match_v1');
  return {
    nationId:typeof clean['radsoldiers_nation']==='string'&&clean['radsoldiers_nation']?clean['radsoldiers_nation']:null,
    world:typeof clean['csn_world_mode_v1']==='string'?clean['csn_world_mode_v1']:null,
    guerraWins:saveGameCount(clean['radsoldiers_guerra_wins']),
    guerraGames:saveGameCount(clean['radsoldiers_guerra_games']),
    weaponsOwned:weaponsOwned,weaponsTouched:weaponsTouched,tiers:tiers,packs:packs,
    storyCompleted:storyCompleted,
    campaignNext:campaign&&typeof campaign.next==='number'?campaign.next:null,
    coins:typeof clean['radsoldiers_coins']==='string'?saveGameCount(clean['radsoldiers_coins']):null,
    matchesFinished:firstMatch?saveGameCount(firstMatch.finished):0,
    keys:Object.keys(clean).filter(key=>SAVE_GAME_KEYS.includes(key)).length
  };
}

export async function saveGamePersistState(nav){
  const target=nav||(typeof navigator!=='undefined'?navigator:null);
  if(!target||!target.storage||typeof target.storage.persisted!=='function'){
    return {supported:false,persisted:false};
  }
  try{return {supported:true,persisted:await target.storage.persisted()};}catch(e){
    return {supported:true,persisted:false};
  }
}

export async function saveGamePersistRequest(nav){
  const target=nav||(typeof navigator!=='undefined'?navigator:null);
  if(!target||!target.storage||typeof target.storage.persist!=='function'){
    return {supported:false,persisted:false};
  }
  try{
    const already=typeof target.storage.persisted==='function'?await target.storage.persisted():false;
    if(already)return {supported:true,persisted:true};
    return {supported:true,persisted:await target.storage.persist()};
  }catch(e){return {supported:true,persisted:false};}
}
