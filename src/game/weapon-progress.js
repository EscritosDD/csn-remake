import { CSN_WEAPONS } from '../data/weapons-csn.js';
import { WEAPONS } from '../data/weapons.js';
import { ARMAS_PROPIAS, ARMAS_PROPIAS_BY_ID } from '../data/armas-propias.js';
import { lsGet, lsSet } from '../core/storage.js';

export const WEAPON_PROGRESS_KEY='csn_weapon_progress_v2';
export const WEAPON_PROGRESS_LEGACY_KEY='csn_weapon_progress_v1';
export const WEAPON_LEVEL_MIN=1;
export const WEAPON_LEVEL_MAX=100;
export const WEAPON_TIER_MIN=0;
export const WEAPON_TIER_MAX=15;
export const STAR_DMG_STEP=0.01;
export const WEAPON_METALS=['bronce','plata','oro'];
export const WEAPON_METAL_LABELS={bronce:'Bronce',plata:'Plata',oro:'Oro',soberano:'Soberano'};
export const WEAPON_XP_PER_ACTIVE_TURN=1;
export const WEAPON_XP_MATCH_CAP=24;
export const WEAPON_LEVEL_MILESTONES=[
  {level:1,title:'Dotación de academia'},{level:10,title:'Veterana de academia'},
  {level:25,title:'Curtida en campaña'},{level:50,title:'Emblema de escuadra'},
  {level:75,title:'Leyenda de academia'},{level:100,title:'Centenaria de servicio'}
];
export const PACK_TYPES={
  academia:{id:'academia',name:'Paquete de academia',draws:1,principal:0.75,alternativa:0.25},
  guerra:{id:'guerra',name:'Paquete de Guerra',draws:2,principal:0.60,alternativa:0.40}
};
export const PACK_PITY_LIMIT=10;
export const PACK_MAXED_XP=25;

const WP_KEYS=new Set([...Object.keys(CSN_WEAPONS),...ARMAS_PROPIAS.map(w=>w.progressKey)]);
/* Un guardado de una versión futura puede traer armas propias aún no
   conocidas y se conserva; lo que nunca se conserva es una clave del
   Archivo original ni una clave que toque el prototipo. */
const WP_ORIGINAL_KEYS=new Set(Object.keys(WEAPONS).filter(key=>!WP_KEYS.has(key)));
const wpKeyConservable=key=>typeof key==='string'&&key.length>0&&key.length<=80&&
  !WP_ORIGINAL_KEYS.has(key)&&key!=='__proto__'&&key!=='constructor'&&key!=='prototype';
const WP_ROLES=[...new Set(ARMAS_PROPIAS.map(w=>w.role))];
const WP_BY_KEY=Object.fromEntries(ARMAS_PROPIAS.map(w=>[w.progressKey,w]));

export function weaponProgressKey(name){
  if(typeof name!=='string')return null;
  if(ARMAS_PROPIAS_BY_ID[name])return ARMAS_PROPIAS_BY_ID[name].progressKey;
  return WP_KEYS.has(name)?name:null;
}
export function isCsnWeapon(name){return weaponProgressKey(name)!==null;}
export function clampWeaponLevel(value){
  const n=Math.floor(Number(value));
  return Number.isFinite(n)?Math.min(WEAPON_LEVEL_MAX,Math.max(WEAPON_LEVEL_MIN,n)):WEAPON_LEVEL_MIN;
}
export function clampWeaponTier(value){
  const n=Math.floor(Number(value));
  return Number.isFinite(n)?Math.min(WEAPON_TIER_MAX,Math.max(WEAPON_TIER_MIN,n)):WEAPON_TIER_MIN;
}
export function weaponXpForLevel(level){
  const n=clampWeaponLevel(level)-1;return Math.round(4*n+0.22*n*n);
}
export function weaponLevelForXp(xp){
  const total=Math.max(0,Math.floor(Number(xp))||0);
  let level=WEAPON_LEVEL_MIN;
  while(level<WEAPON_LEVEL_MAX&&weaponXpForLevel(level+1)<=total)level++;
  return level;
}
export function weaponLevelTitle(level){
  const n=clampWeaponLevel(level);
  let title=WEAPON_LEVEL_MILESTONES[0].title;
  for(const milestone of WEAPON_LEVEL_MILESTONES)if(n>=milestone.level)title=milestone.title;
  return title;
}
export function weaponNextMilestone(level){
  return WEAPON_LEVEL_MILESTONES.find(m=>m.level>clampWeaponLevel(level))||null;
}
export function weaponStarsForTier(tier){
  const n=clampWeaponTier(tier);return n>=15?5:Math.floor(n/3)+1;
}
export function weaponMetalForTier(tier){
  const n=clampWeaponTier(tier);return n>=15?'soberano':WEAPON_METALS[n%3];
}
export function weaponTierLabel(tier){
  const n=clampWeaponTier(tier);return weaponStarsForTier(n)+'★ '+WEAPON_METAL_LABELS[weaponMetalForTier(n)];
}
export function weaponStarBonusForTier(tier){return (weaponStarsForTier(tier)-1)*STAR_DMG_STEP;}
export function weaponLegacyTierForLevel(level){
  const n=clampWeaponLevel(level);
  if(n>=100)return 15;
  const stars=Math.min(5,Math.floor(n/20)+1);
  const start=stars===1?1:(stars-1)*20;
  const end=stars*20-1;
  const third=Math.min(2,Math.floor((n-start)*3/(end-start+1)));
  return (stars-1)*3+third;
}
export function weaponStarBonusApplies(gate){
  if(!gate||gate.team!=='A'||!gate.nationWorld)return false;
  /* En hotseat los dos bandos son humanos y la colección es de uno solo:
     el bonus se normaliza a cero en ambos, como en Guerra y en el diario,
     para que J1 no entre con hasta +4 % que J2 no puede tener. */
  if(gate.opp==='local')return false;
  if(gate.mode==='guerra'||gate.mode==='campana'||gate.mode==='tutorial'||gate.isTutorial||gate.dailyChallenge)return false;
  return isCsnWeapon(gate.weapon);
}
export function weaponStarBonusForUnit(gate,state){
  if(!weaponStarBonusApplies(gate))return 0;
  const info=weaponProgressInfo(gate.weapon,state);
  return info?info.bonus:0;
}

export function weaponProgressEmpty(){
  return {v:2,weapons:{},packs:{academia:0,guerra:0},
    meta:{pity:0,streak:0,lastDay:null,opened:0,earned:0},pending:null};
}
function wpEntry(raw){
  if(!raw||typeof raw!=='object'||Array.isArray(raw))return null;
  return {xp:Math.max(0,Math.floor(Number(raw.xp))||0),tier:clampWeaponTier(raw.tier),owned:raw.owned===true};
}
/* La TAC-50 guarda su progreso bajo la clave histórica CSN-SR-07; un
   guardado que la traiga por su id propio se pliega sobre esa clave
   conservando lo mejor de cada entrada, en vez de quedar huérfano. */
function wpFoldKey(key){
  const own=ARMAS_PROPIAS_BY_ID[key];
  return own?own.progressKey:key;
}
function wpMergeEntry(state,key,entry){
  const prev=state.weapons[key];
  if(!prev){state.weapons[key]=entry;return;}
  state.weapons[key]={
    xp:Math.max(prev.xp,entry.xp),
    tier:Math.max(prev.tier,entry.tier),
    owned:prev.owned||entry.owned
  };
}
export function weaponProgressMigrateLegacy(legacy){
  const state=weaponProgressEmpty();
  if(!legacy||typeof legacy!=='object'||Array.isArray(legacy))return state;
  for(const key of Object.keys(legacy)){
    if(!wpKeyConservable(key))continue;
    const level=Number(legacy[key]);
    if(!Number.isFinite(level))continue;
    const clamped=clampWeaponLevel(level);
    wpMergeEntry(state,wpFoldKey(key),
      {xp:weaponXpForLevel(clamped),tier:weaponLegacyTierForLevel(clamped),owned:clamped>1});
  }
  return state;
}
function wpPendingResults(raw){
  if(!Array.isArray(raw))return [];
  const out=[];
  for(const item of raw.slice(0,2)){
    if(!item||typeof item!=='object')continue;
    const weapon=ARMAS_PROPIAS_BY_ID[item.weaponId];
    if(!weapon)continue;
    const tierBefore=clampWeaponTier(item.tierBefore);
    const tierAfter=clampWeaponTier(item.tierAfter);
    out.push({
      weaponId:weapon.id,name:weapon.name,role:weapon.role,slot:weapon.slot,cat:weapon.cat,
      kind:['nueva','duplicada','maxima-xp'].includes(item.kind)?item.kind:'duplicada',
      tierBefore:tierBefore,tierAfter:tierAfter,
      starsBefore:weaponStarsForTier(tierBefore),starsAfter:weaponStarsForTier(tierAfter),
      metalBefore:weaponMetalForTier(tierBefore),metalAfter:weaponMetalForTier(tierAfter),
      tierLabelBefore:weaponTierLabel(tierBefore),tierLabelAfter:weaponTierLabel(tierAfter),
      levelBefore:clampWeaponLevel(item.levelBefore),levelAfter:clampWeaponLevel(item.levelAfter),
      starUp:weaponStarsForTier(tierAfter)>weaponStarsForTier(tierBefore),
      pity:Math.max(0,Math.floor(Number(item.pity))||0)
    });
  }
  return out;
}
export function weaponProgressParse(raw){
  let data=raw;
  if(typeof raw==='string'){
    if(!raw)return weaponProgressEmpty();
    try{data=JSON.parse(raw);}catch(e){return weaponProgressEmpty();}
  }
  if(!data||typeof data!=='object'||Array.isArray(data))return weaponProgressEmpty();
  if(data.v!==2&&!data.weapons)return weaponProgressMigrateLegacy(data);
  const state=weaponProgressEmpty();
  const weapons=data.weapons&&typeof data.weapons==='object'&&!Array.isArray(data.weapons)?data.weapons:{};
  for(const key of Object.keys(weapons)){
    if(!wpKeyConservable(key))continue;
    const entry=wpEntry(weapons[key]);
    if(entry)wpMergeEntry(state,wpFoldKey(key),entry);
  }
  const packs=data.packs&&typeof data.packs==='object'?data.packs:{};
  for(const type of Object.keys(PACK_TYPES)){
    state.packs[type]=Math.max(0,Math.floor(Number(packs[type]))||0);
  }
  const meta=data.meta&&typeof data.meta==='object'?data.meta:{};
  state.meta.pity=Math.max(0,Math.floor(Number(meta.pity))||0);
  state.meta.streak=Math.max(0,Math.floor(Number(meta.streak))||0);
  state.meta.lastDay=typeof meta.lastDay==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(meta.lastDay)?meta.lastDay:null;
  state.meta.opened=Math.max(0,Math.floor(Number(meta.opened))||0);
  state.meta.earned=Math.max(0,Math.floor(Number(meta.earned))||0);
  const pending=data.pending;
  if(pending&&typeof pending==='object'&&PACK_TYPES[pending.type]&&Array.isArray(pending.options)){
    /* Las opciones legítimas son armas del mismo rol que la máxima, sin
       ser ella misma y sin estar ya al máximo; un guardado manipulado no
       puede convertir la elección en otra cosa. */
    const from=ARMAS_PROPIAS_BY_ID[pending.from]?pending.from:null;
    const options=[...new Set(pending.options.filter(id=>{
      const weapon=ARMAS_PROPIAS_BY_ID[id];
      if(!weapon||id===from)return false;
      if(from&&weapon.role!==ARMAS_PROPIAS_BY_ID[from].role)return false;
      const entry=state.weapons[weapon.progressKey];
      return !(entry&&entry.owned&&entry.tier>=WEAPON_TIER_MAX);
    }))].slice(0,3);
    if(options.length)state.pending={
      type:pending.type,
      /* Tras una elección pendiente queda como mucho el resto del
         paquete: 0 en academia y 1 en Guerra. */
      remaining:Math.min(PACK_TYPES[pending.type].draws-1,Math.max(0,Math.floor(Number(pending.remaining))||0)),
      from:from,
      options:options,
      results:wpPendingResults(pending.results).slice(0,1)
    };
  }
  return state;
}
export function weaponProgressLoad(){
  const current=lsGet(WEAPON_PROGRESS_KEY);
  if(current!==null&&current!==undefined){
    let readable=true;
    try{JSON.parse(current);}catch(e){readable=false;}
    if(readable)return weaponProgressParse(current);
    /* Clave actual corrupta: antes de dar la colección por vacía se
       intenta la migración desde la clave antigua, si aún existe. */
  }
  const legacy=lsGet(WEAPON_PROGRESS_LEGACY_KEY);
  if(legacy!==null&&legacy!==undefined){
    const migrated=weaponProgressParse(legacy);
    lsSet(WEAPON_PROGRESS_KEY,JSON.stringify(migrated));
    return migrated;
  }
  return current!==null&&current!==undefined?weaponProgressParse(current):weaponProgressEmpty();
}
export function weaponProgressSave(state){
  const clean=weaponProgressParse(state);
  lsSet(WEAPON_PROGRESS_KEY,JSON.stringify(clean));
  return clean;
}
function wpState(state){return state?weaponProgressParse(state):weaponProgressLoad();}
function wpWeaponEntry(state,key){
  if(!state.weapons[key])state.weapons[key]={xp:0,tier:0,owned:false};
  return state.weapons[key];
}
export function weaponProgressInfo(name,state){
  const key=weaponProgressKey(name);
  if(!key)return null;
  const data=wpState(state);
  const entry=data.weapons[key]||{xp:0,tier:0,owned:false};
  const level=weaponLevelForXp(entry.xp);
  const levelXp=weaponXpForLevel(level);
  const nextXp=level>=WEAPON_LEVEL_MAX?null:weaponXpForLevel(level+1);
  const metal=weaponMetalForTier(entry.tier);
  const own=WP_BY_KEY[key]||null;
  return {
    name:key,
    id:own?own.id:key,
    level:level,
    xp:entry.xp,
    xpInLevel:entry.xp-levelXp,
    xpForNextLevel:nextXp===null?null:nextXp-levelXp,
    xpToNext:nextXp===null?null:nextXp-entry.xp,
    progressPct:nextXp===null?100:Math.round((entry.xp-levelXp)/(nextXp-levelXp)*100),
    title:weaponLevelTitle(level),
    nextMilestone:weaponNextMilestone(level),
    stars:weaponStarsForTier(entry.tier),
    metal:metal,
    metalLabel:WEAPON_METAL_LABELS[metal],
    sovereign:entry.tier>=WEAPON_TIER_MAX,
    tierIndex:entry.tier,
    tierLabel:weaponTierLabel(entry.tier),
    owned:entry.owned,
    label:weaponTierLabel(entry.tier)+' · Nv. '+level,
    bonus:weaponStarBonusForTier(entry.tier)
  };
}
export function weaponLevelGet(name,state){
  const info=weaponProgressInfo(name,state);return info?info.level:null;
}
export function weaponXpGrant(names,amount,state){
  const data=wpState(state);
  const gain=Math.max(0,Math.floor(Number(amount))||0);
  const seen=new Set();
  const results=[];
  for(const name of Array.isArray(names)?names:[names]){
    const key=weaponProgressKey(name);
    if(!key||seen.has(key))continue;
    seen.add(key);
    const before=weaponProgressInfo(key,data);
    const entry=wpWeaponEntry(data,key);
    entry.xp+=gain;
    const after=weaponProgressInfo(key,data);
    results.push({name:key,id:after.id,weaponName:WP_BY_KEY[key]?WP_BY_KEY[key].name:key,gain:gain,levelBefore:before.level,levelAfter:after.level,
      milestones:WEAPON_LEVEL_MILESTONES.filter(m=>m.level>before.level&&m.level<=after.level)});
  }
  const saved=weaponProgressSave(data);
  return {results:results,state:saved};
}
export function weaponTurnCreditEligible(gate){
  if(!gate||!gate.nationWorld||gate.opp!=='ia')return false;
  return gate.mode!=='campana'&&gate.mode!=='tutorial'&&!gate.isTutorial;
}
export function weaponCreditActiveTurn(units,gate,state){
  if(!weaponTurnCreditEligible(gate))return {results:[],state:wpState(state),credited:[]};
  const counts=gate.counts&&typeof gate.counts==='object'?gate.counts:{};
  const names=[];
  for(const unit of Array.isArray(units)?units:[]){
    if(!unit||unit.team!=='A'||unit.isDrone||!isCsnWeapon(unit.weapon))continue;
    const acted=unit.actedThisTurn===true||unit.movedThisTurn===true||unit.hasShot===true||
      unit.overwatch===true||(unit._wpEnergyStart!=null&&unit.energy<unit._wpEnergyStart);
    if(!acted)continue;
    const key=weaponProgressKey(unit.weapon);
    if(names.includes(key))continue;
    if((counts[key]||0)>=WEAPON_XP_MATCH_CAP)continue;
    counts[key]=(counts[key]||0)+1;
    names.push(key);
  }
  const granted=weaponXpGrant(names,WEAPON_XP_PER_ACTIVE_TURN,state);
  return {results:granted.results,state:granted.state,credited:names,counts:counts};
}

export function packOdds(type){
  const pack=PACK_TYPES[type];
  if(!pack)return null;
  const roleChance=1/WP_ROLES.length;
  return {
    type:pack.id,name:pack.name,draws:pack.draws,
    roles:WP_ROLES.map(role=>({role:role,chance:roleChance})),
    principal:pack.principal,alternativa:pack.alternativa,
    perPrincipalWeapon:roleChance*pack.principal/10,
    perAlternativaWeapon:roleChance*pack.alternativa/5,
    pityLimit:PACK_PITY_LIMIT
  };
}
export function packCounts(state){
  const data=wpState(state);
  return {academia:data.packs.academia,guerra:data.packs.guerra,total:data.packs.academia+data.packs.guerra};
}
export function weaponCollectionSummary(state){
  const data=wpState(state);
  const roles=WP_ROLES.map(role=>{
    const weapons=ARMAS_PROPIAS.filter(w=>w.role===role);
    const owned=weapons.filter(w=>(data.weapons[w.progressKey]||{}).owned).length;
    const maxed=weapons.filter(w=>{
      const entry=data.weapons[w.progressKey]||{};
      return entry.owned===true&&entry.tier>=WEAPON_TIER_MAX;
    }).length;
    return {role:role,owned:owned,total:weapons.length,maxed:maxed};
  });
  return {
    owned:roles.reduce((sum,r)=>sum+r.owned,0),
    total:ARMAS_PROPIAS.length,
    maxed:roles.reduce((sum,r)=>sum+r.maxed,0),
    roles:roles,
    pity:data.meta.pity,
    pityLimit:PACK_PITY_LIMIT,
    streak:data.meta.streak,
    packs:packCounts(data),
    pending:!!data.pending
  };
}
export function packDayKey(date){
  const d=date instanceof Date?date:new Date(date||Date.now());
  const pad=n=>String(n).padStart(2,'0');
  return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
}
function wpPreviousDay(day){
  const parts=String(day).split('-').map(Number);
  const d=new Date(Date.UTC(parts[0],parts[1]-1,parts[2]-1));
  const pad=n=>String(n).padStart(2,'0');
  return d.getUTCFullYear()+'-'+pad(d.getUTCMonth()+1)+'-'+pad(d.getUTCDate());
}
export function packGrant(type,source,state){
  const pack=PACK_TYPES[type];
  if(!pack)return {ok:false,reason:'unknown-pack',state:wpState(state)};
  const data=wpState(state);
  data.packs[type]++;
  data.meta.earned++;
  const saved=weaponProgressSave(data);
  return {ok:true,type:type,source:source||'manual',packs:packCounts(saved),state:saved};
}
export function packAwardForMatch(result,state){
  const data=wpState(state);
  const gate=result||{};
  /* Historia y desafío diario tienen su recompensa propia anunciada
     (paquete por capítulo y paquete del día): no suman además el
     genérico de victoria ni el de racha, y el reto diferido y la
     repetición tampoco, porque viajan con dailyChallenge puesto. */
  const eligible=!!gate.nationWorld&&gate.opp==='ia'&&gate.mode!=='campana'&&
    gate.mode!=='historia'&&gate.mode!=='tutorial'&&!gate.isTutorial&&!gate.dailyChallenge;
  if(!eligible)return {eligible:false,awards:[],streak:data.meta.streak,packs:packCounts(data),state:data};
  const day=typeof gate.day==='string'?gate.day:packDayKey(gate.now);
  const awards=[];
  const grant=(type,source,label)=>{
    data.packs[type]++;
    data.meta.earned++;
    awards.push({type:type,source:source,label:label});
  };
  if(data.meta.lastDay!==day){
    data.meta.streak=data.meta.lastDay===wpPreviousDay(day)?data.meta.streak+1:1;
    data.meta.lastDay=day;
    grant('academia','racha','Racha diaria · día '+data.meta.streak);
    if(data.meta.streak%7===0)grant('guerra','racha-7','Racha de 7 días');
  }
  if(gate.winner==='A'){
    if(gate.mode==='guerra')grant('guerra','guerra','Victoria en Guerra de Naciones');
    else grant('academia','victoria','Victoria en Nación');
  }
  const saved=weaponProgressSave(data);
  return {eligible:true,awards:awards,streak:saved.meta.streak,packs:packCounts(saved),state:saved};
}
function wpRandom(rng){
  const value=typeof rng==='function'?Number(rng()):Math.random();
  return Number.isFinite(value)?Math.min(0.999999999,Math.max(0,value)):0;
}
export function packDrawWeapon(type,rng,state){
  const pack=PACK_TYPES[type];
  if(!pack)return null;
  const data=wpState(state);
  const unowned=ARMAS_PROPIAS.filter(w=>!(data.weapons[w.progressKey]||{}).owned);
  if(data.meta.pity>=PACK_PITY_LIMIT-1&&unowned.length){
    const picked=unowned[Math.floor(wpRandom(rng)*unowned.length)];
    return {weapon:picked,pity:true};
  }
  const role=WP_ROLES[Math.floor(wpRandom(rng)*WP_ROLES.length)];
  const slot=wpRandom(rng)<pack.principal?'Principal':'Alternativa';
  const pool=ARMAS_PROPIAS.filter(w=>w.role===role&&w.slot===slot);
  return {weapon:pool[Math.floor(wpRandom(rng)*pool.length)],pity:false};
}
function wpChoiceOptions(data,weapon,rng){
  const pool=ARMAS_PROPIAS.filter(w=>w.role===weapon.role&&w.id!==weapon.id)
    .filter(w=>(data.weapons[w.progressKey]||{}).tier===undefined||
      (data.weapons[w.progressKey]||{}).tier<WEAPON_TIER_MAX);
  const ranked=pool.slice().sort((a,b)=>{
    const ea=data.weapons[a.progressKey]||{tier:0,owned:false};
    const eb=data.weapons[b.progressKey]||{tier:0,owned:false};
    if(ea.owned!==eb.owned)return ea.owned?1:-1;
    return ea.tier-eb.tier;
  });
  const head=ranked.slice(0,6);
  const options=[];
  while(head.length&&options.length<3){
    options.push(head.splice(Math.floor(wpRandom(rng)*head.length),1)[0].id);
  }
  return options;
}
function wpApplyTechnology(data,weapon,extra){
  const key=weapon.progressKey;
  const before=weaponProgressInfo(weapon.id,data);
  const entry=wpWeaponEntry(data,key);
  let kind;
  if(!entry.owned){
    entry.owned=true;
    kind='nueva';
    data.meta.pity=0;
  }else if(entry.tier<WEAPON_TIER_MAX){
    entry.tier++;
    kind='duplicada';
    data.meta.pity++;
  }else{
    entry.xp+=PACK_MAXED_XP;
    kind='maxima-xp';
    data.meta.pity++;
  }
  const after=weaponProgressInfo(weapon.id,data);
  return Object.assign({
    weaponId:weapon.id,name:weapon.name,role:weapon.role,slot:weapon.slot,cat:weapon.cat,
    kind:kind,tierBefore:before.tierIndex,tierAfter:after.tierIndex,
    starsBefore:before.stars,starsAfter:after.stars,
    metalBefore:before.metal,metalAfter:after.metal,
    tierLabelBefore:before.tierLabel,tierLabelAfter:after.tierLabel,
    levelBefore:before.level,levelAfter:after.level,
    starUp:after.stars>before.stars,pity:data.meta.pity
  },extra||{});
}
function wpDrawAndApply(data,type,rng,results,count){
  let remaining=count==null?PACK_TYPES[type].draws:count;
  while(remaining>0){
    const draw=packDrawWeapon(type,rng,data);
    const weapon=draw.weapon;
    const entry=data.weapons[weapon.progressKey];
    remaining--;
    if(entry&&entry.owned&&entry.tier>=WEAPON_TIER_MAX){
      const options=wpChoiceOptions(data,weapon,rng);
      if(options.length){
        data.pending={type:type,remaining:remaining,from:weapon.id,options:options,results:results};
        return {status:'choice',results:results,pending:data.pending};
      }
    }
    results.push(wpApplyTechnology(data,weapon,{pityDraw:draw.pity}));
  }
  data.pending=null;
  return {status:'done',results:results,pending:null};
}
export function packOpen(type,options){
  const opts=options||{};
  const pack=PACK_TYPES[type];
  const data=wpState(opts.state);
  if(!pack)return {ok:false,reason:'unknown-pack',state:data};
  if(data.pending)return {ok:false,reason:'pending-choice',pending:data.pending,state:data};
  if(data.packs[type]<=0)return {ok:false,reason:'empty',packs:packCounts(data),state:data};
  data.packs[type]--;
  data.meta.opened++;
  const outcome=wpDrawAndApply(data,type,opts.rng,[]);
  const saved=weaponProgressSave(data);
  return {ok:true,type:type,status:outcome.status,results:outcome.results,
    pending:saved.pending,packs:packCounts(saved),state:saved};
}
export function packResolveChoice(weaponId,options){
  const opts=options||{};
  const data=wpState(opts.state);
  if(!data.pending)return {ok:false,reason:'no-pending',state:data};
  if(!data.pending.options.includes(weaponId)){
    return {ok:false,reason:'invalid-choice',pending:data.pending,state:data};
  }
  const pending=data.pending;
  const chosen=ARMAS_PROPIAS_BY_ID[weaponId];
  const results=pending.results.slice();
  results.push(wpApplyTechnology(data,chosen,{convertedFrom:pending.from}));
  data.pending=null;
  let outcome={status:'done',results:results,pending:null};
  if(pending.remaining>0)outcome=wpDrawAndApply(data,pending.type,opts.rng,results,pending.remaining);
  const saved=weaponProgressSave(data);
  return {ok:true,type:pending.type,status:outcome.status,results:outcome.results,
    pending:saved.pending,packs:packCounts(saved),state:saved};
}
