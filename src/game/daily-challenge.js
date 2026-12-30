import { NATIONS } from '../data/nations.js';
import { NATION_MAP_ROTATION } from '../data/nation-maps.js';
import { armasPropiasForRole } from '../data/armas-propias.js';
import { weaponDisplayName } from '../data/nation-weapons.js';
import { lsGet, lsSet } from '../core/storage.js';
import { charsForRole, characterKey } from './chars.js';

export const LS_DAILY_CHALLENGE='csn_daily_challenge_v1';
export const DAILY_CHALLENGE_PARAM='reto';
export const DAILY_CHALLENGE_MAX_MOVES=600;

export const DAILY_MODE_LABELS={eliminacion:'Eliminación',baliza:'Captura de baliza',dominacion:'Dominación',escolta:'Escolta del dron'};

export const DAILY_RESTRICTIONS=[
  {id:'sin-francotirador',label:'Sin Francotirador',slot:null,roles:['Comando','Médico','Ingeniero','Espía'],
    desc:'Tu escuadra entra sin Francotirador: Comando, Médico, Ingeniero y Espía.'},
  {id:'sin-medico',label:'Sin Médico',slot:null,roles:['Comando','Francotirador','Ingeniero','Artillero'],
    desc:'Tu escuadra entra sin Médico: nadie cura ni reanima, cada baja es definitiva.'},
  {id:'sin-pesados',label:'Sin pesados',slot:null,roles:['Comando','Francotirador','Médico','Espía'],
    desc:'Tu escuadra entra sin Artillero: nada de cuerpo pesado ni fuego de área.'},
  {id:'capitan-al-mando',label:'Capitán al mando',slot:null,roles:['Capitán','Comando','Médico','Francotirador'],
    desc:'El Capitán manda la escuadra de hoy, con su orden de mando de energía.'},
  {id:'solo-principales',label:'Solo armas principales',slot:'Principal',roles:['Comando','Francotirador','Médico','Ingeniero'],
    desc:'Los dos bandos entran solo con armas principales de su rol.'},
  {id:'solo-alternativas',label:'Solo armas alternativas',slot:'Alternativa',roles:['Comando','Francotirador','Médico','Ingeniero'],
    desc:'Los dos bandos entran solo con armas alternativas de su rol: pistolas, escopetas cortas y cuerpo a cuerpo.'}
];

const DC_RIVAL_SQUADS=[
  ['Comando','Francotirador','Médico','Ingeniero'],
  ['Artillero','Comando','Médico','Espía'],
  ['Francotirador','Espía','Ingeniero','Capitán'],
  ['Comando','Artillero','Francotirador','Médico'],
  ['Espía','Comando','Ingeniero','Médico'],
  ['Capitán','Artillero','Espía','Médico'],
  ['Ingeniero','Francotirador','Comando','Espía'],
  ['Médico','Capitán','Artillero','Francotirador']
];

const dcNum=value=>Math.max(0,Math.floor(Number(value)||0));
const dcPad=value=>String(value).padStart(2,'0');

export function dailyDateKeyUTC(date){
  const d=date instanceof Date?date:new Date(date==null?Date.now():date);
  if(Number.isNaN(d.getTime()))return null;
  return d.getUTCFullYear()+'-'+dcPad(d.getUTCMonth()+1)+'-'+dcPad(d.getUTCDate());
}

export function dailyDateKeyValid(key){
  if(typeof key!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(key))return false;
  const parts=key.split('-').map(Number);
  if(parts[0]<2020||parts[0]>2100)return false;
  const d=new Date(Date.UTC(parts[0],parts[1]-1,parts[2]));
  return dailyDateKeyUTC(d)===key;
}

export function dailyDateLabel(key){
  if(!dailyDateKeyValid(key))return String(key||'');
  const parts=key.split('-');
  return parts[2]+'/'+parts[1]+'/'+parts[0];
}

function dcHash(text){
  let h=0x811c9dc5;
  for(let i=0;i<text.length;i++){
    h^=text.charCodeAt(i);
    h=Math.imul(h,0x01000193);
  }
  h^=h>>>16;h=Math.imul(h,0x85ebca6b);h^=h>>>13;
  return h>>>0;
}

function dcRng(seed){
  let state=seed>>>0||1;
  return ()=>{
    state=(state+0x6d2b79f5)>>>0;
    let t=state;
    t=Math.imul(t^(t>>>15),t|1);
    t^=t+Math.imul(t^(t>>>7),t|61);
    return ((t^(t>>>14))>>>0)/4294967296;
  };
}

function dcPick(rng,list){
  return list[Math.min(list.length-1,Math.floor(rng()*list.length))];
}

function dcWeaponFor(rng,role,slot){
  const pool=armasPropiasForRole(role).filter(w=>slot?w.slot===slot:w.slot==='Principal');
  const list=pool.length?pool:armasPropiasForRole(role);
  return dcPick(rng,list).id;
}

export function dailyChallengeForDate(dateKey){
  if(!dailyDateKeyValid(dateKey))return null;
  const rng=dcRng(dcHash('csn-desafio-diario-v1|'+dateKey));
  const map=dcPick(rng,NATION_MAP_ROTATION);
  const mode=dcPick(rng,map.modes);
  const rival=dcPick(rng,NATIONS);
  const restriction=dcPick(rng,DAILY_RESTRICTIONS);
  const rivalRoles=dcPick(rng,DC_RIVAL_SQUADS).slice();
  const difficulty=dcPick(rng,['normal','normal','veterano']);
  const playerRoles=restriction.roles.slice();
  const playerWeapons=playerRoles.map(role=>dcWeaponFor(rng,role,restriction.slot));
  const rivalWeapons=rivalRoles.map(role=>dcWeaponFor(rng,role,restriction.slot));
  const matchSeed=(dcHash('csn-desafio-partida-v1|'+dateKey+'|'+map.id+'|'+mode)&0x7fffffff)||1;
  return {
    date:dateKey,
    map:map.id,mapName:map.theatre,mapDesc:map.desc,
    mode:mode,modeLabel:DAILY_MODE_LABELS[mode]||mode,
    rivalNationId:rival.id,rivalNationName:rival.name,
    restriction:{id:restriction.id,label:restriction.label,desc:restriction.desc,slot:restriction.slot},
    playerRoles:playerRoles,rivalRoles:rivalRoles,
    playerWeapons:playerWeapons,rivalWeapons:rivalWeapons,
    difficulty:difficulty,difficultyLabel:difficulty==='veterano'?'Veterano':'Normal',
    matchSeed:matchSeed,fmt:4,opp:'ia'
  };
}

export function dailyChallengeToday(now){
  return dailyChallengeForDate(dailyDateKeyUTC(now==null?new Date():now));
}

export function dailyChallengeLine(challenge){
  if(!challenge)return '';
  return challenge.modeLabel+' en '+challenge.mapName+' contra '+challenge.rivalNationName+
    ' · '+challenge.restriction.label+' · IA '+challenge.difficultyLabel;
}

export function dailySquadLine(roles,weapons){
  return (roles||[]).map((role,i)=>role+' con '+weaponDisplayName((weapons||[])[i]));
}

export function dailySquads(challenge){
  const build=(roles,weapons)=>(roles||[]).map((role,i)=>{
    const opts=charsForRole(role,false);
    const ch=opts.length?opts[i%opts.length]:null;
    return {role:role,weapon:weapons[i],charKey:ch?characterKey(ch):null};
  });
  return {
    A:build(challenge.playerRoles,challenge.playerWeapons),
    B:build(challenge.rivalRoles,challenge.rivalWeapons)
  };
}

export function dailyScore(result){
  const r=result||{};
  const base=r.winner==='A'?1000:r.winner==='draw'?400:150;
  const speed=r.winner==='A'?Math.max(0,20-dcNum(r.rounds))*25:0;
  return base+dcNum(r.killsA)*120+Math.round(dcNum(r.dmgA)/5)+dcNum(r.aliveA)*80+speed;
}

export function dailyResultLabel(winner){
  return winner==='A'?'Victoria':winner==='draw'?'Empate':'Derrota';
}

function dcCleanResult(raw){
  if(!raw||typeof raw!=='object'||Array.isArray(raw))return null;
  if(!['A','B','draw'].includes(raw.winner))return null;
  return {
    winner:raw.winner,
    rounds:Math.max(1,Math.min(99,dcNum(raw.rounds)||1)),
    killsA:Math.min(5,dcNum(raw.killsA)),killsB:Math.min(5,dcNum(raw.killsB)),
    dmgA:dcNum(raw.dmgA),dmgB:dcNum(raw.dmgB),
    aliveA:Math.min(4,dcNum(raw.aliveA)),
    score:Math.min(99999,dcNum(raw.score)),
    moves:typeof raw.moves==='string'&&raw.moves.length<=DAILY_CHALLENGE_MAX_MOVES*4?raw.moves:''
  };
}

export function dailyRegistryParse(raw){
  let data=raw;
  if(typeof raw==='string'){
    if(!raw)return {v:1,days:{}};
    try{data=JSON.parse(raw);}catch(e){return {v:1,days:{}};}
  }
  if(!data||typeof data!=='object'||Array.isArray(data))return {v:1,days:{}};
  const days={};
  const source=data.days&&typeof data.days==='object'&&!Array.isArray(data.days)?data.days:{};
  for(const key of Object.keys(source)){
    if(!dailyDateKeyValid(key))continue;
    const entry=source[key];
    if(!entry||typeof entry!=='object'||Array.isArray(entry))continue;
    const last=dcCleanResult(entry.last);
    if(!last)continue;
    days[key]={
      plays:Math.max(1,dcNum(entry.plays)||1),
      best:Math.min(99999,dcNum(entry.best)),
      rewarded:entry.rewarded===true,
      last:last
    };
  }
  return {v:1,days:days};
}

export function dailyRegistryLoad(){
  return dailyRegistryParse(lsGet(LS_DAILY_CHALLENGE));
}

export function dailyRegistrySave(state){
  const clean=dailyRegistryParse(state);
  const keys=Object.keys(clean.days).sort();
  while(keys.length>90)delete clean.days[keys.shift()];
  lsSet(LS_DAILY_CHALLENGE,JSON.stringify(clean));
  return clean;
}

export function dailyEntryFor(dateKey,state){
  const registry=state?dailyRegistryParse(state):dailyRegistryLoad();
  return registry.days[dateKey]||null;
}

export function dailyRecordFinish(result,state){
  const r=result||{};
  const registry=state?dailyRegistryParse(state):dailyRegistryLoad();
  const clean=dcCleanResult(r);
  if(!dailyDateKeyValid(r.date)||!clean){
    return {ok:false,firstToday:false,reward:false,entry:null,state:registry};
  }
  const existing=registry.days[r.date]||null;
  const firstToday=!existing;
  const entry={
    plays:(existing?existing.plays:0)+1,
    best:Math.max(existing?existing.best:0,clean.score),
    rewarded:true,
    last:clean
  };
  registry.days[r.date]=entry;
  const saved=dailyRegistrySave(registry);
  /* Si la poda de 90 días se llevó el registro recién escrito (fecha
     antigua contra un registro lleno de fechas posteriores), no hay
     recompensa que entregar por un día que no quedó guardado. */
  const kept=!!saved.days[r.date];
  return {ok:true,firstToday:firstToday,reward:firstToday&&kept,entry:saved.days[r.date]||null,state:saved};
}

const DC_MOVE_CODES={
  move:'m',shoot:'s',pistol:'p',grenade:'g',smoke:'h',mine:'n',flash:'f',cover:'c',
  gas:'a',sweep:'w',molotov:'o',crate:'r',teleport:'t',arty:'y',
  deployRocket:'d',orbital:'b',drone:'i',bees:'e',tranq:'q',water:'j',deploy:'v',
  special:'x',overwatch:'O',shield:'S',toolkit:'T',capture:'C',end:'E',undo:'U'
};
const DC_MOVE_ACTIONS=Object.fromEntries(Object.entries(DC_MOVE_CODES).map(([a,c])=>[c,a]));
const DC_TILE_ACTIONS=new Set(['move','shoot','pistol','grenade','smoke','mine','flash','cover','gas',
  'sweep','molotov','crate','teleport','arty','deployRocket','orbital','drone','bees',
  'tranq','water','deploy','special']);

export function dailyRecordMove(game,move){
  if(!game||!game.dailyChallenge||game.dailyReplay||!move)return false;
  if(!DC_MOVE_CODES[move.a])return false;
  if(!Array.isArray(game.dailyMoves))game.dailyMoves=[];
  if(game.dailyMoves.length>=DAILY_CHALLENGE_MAX_MOVES)return false;
  game.dailyMoves.push({
    a:move.a,
    u:move.u==null?null:Math.max(0,Math.min(4,dcNum(move.u))),
    x:move.x==null?null:Math.max(0,Math.min(11,dcNum(move.x))),
    y:move.y==null?null:Math.max(0,Math.min(11,dcNum(move.y)))
  });
  return true;
}

export function dailyMovesEncode(moves){
  const list=Array.isArray(moves)?moves.slice(0,DAILY_CHALLENGE_MAX_MOVES):[];
  let out='';
  for(const move of list){
    const code=move&&DC_MOVE_CODES[move.a];
    if(!code)continue;
    const u=move.u==null?'-':String(Math.max(0,Math.min(4,dcNum(move.u))));
    const tile=DC_TILE_ACTIONS.has(move.a)&&move.x!=null&&move.y!=null;
    const x=tile?Math.max(0,Math.min(11,dcNum(move.x))).toString(36):'-';
    const y=tile?Math.max(0,Math.min(11,dcNum(move.y))).toString(36):'-';
    out+=code+u+x+y;
  }
  return out;
}

export function dailyMovesDecode(text){
  if(text===''||text==='-')return [];
  if(typeof text!=='string'||text.length%4!==0||text.length>DAILY_CHALLENGE_MAX_MOVES*4)return null;
  const moves=[];
  for(let i=0;i<text.length;i+=4){
    const action=DC_MOVE_ACTIONS[text[i]];
    if(!action)return null;
    const u=text[i+1]==='-'?null:/^[0-4]$/.test(text[i+1])?Number(text[i+1]):undefined;
    if(u===undefined)return null;
    let x=null,y=null;
    if(text[i+2]!=='-'||text[i+3]!=='-'){
      if(!/^[0-9a-b]$/.test(text[i+2])||!/^[0-9a-b]$/.test(text[i+3]))return null;
      x=parseInt(text[i+2],36);y=parseInt(text[i+3],36);
    }
    if(DC_TILE_ACTIONS.has(action)&&action!=='special'&&action!=='deploy'&&(x===null||y===null))return null;
    /* Las acciones sin casilla nunca la llevan en una grabación legítima:
       un enlace manipulado no puede colar coordenadas en un «end». */
    if(!DC_TILE_ACTIONS.has(action)&&(x!==null||y!==null))return null;
    moves.push({a:action,u:u,x:x,y:y});
  }
  return moves;
}

function dcChecksum(text){
  return dcHash('csn-reto-v1|'+text).toString(16).padStart(8,'0');
}

export function dailyLinkEncode(challenge,result,moves){
  const clean=dcCleanResult(Object.assign({},result,{moves:dailyMovesEncode(moves)}));
  if(!challenge||!dailyDateKeyValid(challenge.date)||!clean)return null;
  const winnerCode=clean.winner==='A'?'v':clean.winner==='draw'?'e':'d';
  const payload=[challenge.date,clean.score,winnerCode,clean.rounds,
    clean.killsA+'-'+clean.killsB,clean.moves||'-'].join('.');
  return payload+'.'+dcChecksum(payload);
}

export function dailyLinkDecode(raw,now){
  let text=typeof raw==='string'?raw.trim():'';
  if(!text||text.length>6000)return {ok:false,reason:'formato'};
  const param=text.match(/[?&#]reto=([^&#\s]+)/);
  if(param){
    try{text=decodeURIComponent(param[1]);}catch(e){return {ok:false,reason:'formato'};}
  }
  const parts=text.split('.');
  if(parts.length!==7)return {ok:false,reason:'formato'};
  const payload=parts.slice(0,6).join('.');
  if(parts[6]!==dcChecksum(payload))return {ok:false,reason:'integridad'};
  const date=parts[0];
  if(!dailyDateKeyValid(date))return {ok:false,reason:'fecha'};
  /* Un reto legítimo nunca es de un día UTC que aún no ha llegado: la
     suma es pública, así que sin esta puerta cualquiera se fabricaba el
     desafío de mañana y lo jugaba hoy. */
  const today=dailyDateKeyUTC(now==null?new Date():now);
  if(today&&date>today)return {ok:false,reason:'fecha'};
  if(!/^\d{1,5}$/.test(parts[1])||!/^\d{1,2}$/.test(parts[3]))return {ok:false,reason:'formato'};
  const winner=parts[2]==='v'?'A':parts[2]==='e'?'draw':parts[2]==='d'?'B':null;
  if(!winner)return {ok:false,reason:'formato'};
  const kills=parts[4].match(/^([0-5])-([0-5])$/);
  if(!kills)return {ok:false,reason:'formato'};
  const rounds=Number(parts[3]);
  if(rounds<1||rounds>99)return {ok:false,reason:'formato'};
  const moves=dailyMovesDecode(parts[5]);
  if(!moves)return {ok:false,reason:'jugadas'};
  const challenge=dailyChallengeForDate(date);
  if(!challenge)return {ok:false,reason:'fecha'};
  return {
    ok:true,challenge:challenge,moves:moves,
    mark:{winner:winner,rounds:rounds,killsA:Number(kills[1]),killsB:Number(kills[2]),
      score:Number(parts[1]),date:date}
  };
}

export function dailyNumberText(value){
  const text=String(dcNum(value));
  return text.replace(/\B(?=(\d{3})+(?!\d))/g,'.');
}

export function dailyCardText(challenge,result,link){
  const r=result||{};
  const lines=[
    'CSN · Desafío diario',
    'Fecha: '+dailyDateLabel(challenge?challenge.date:r.date)+' (UTC)',
    'Desafío: '+dailyChallengeLine(challenge),
    'Resultado: '+dailyResultLabel(r.winner)+' en '+Math.max(1,dcNum(r.rounds)||1)+' rondas',
    'Bajas: '+dcNum(r.killsA)+' a '+dcNum(r.killsB)+' · Daño: '+dailyNumberText(r.dmgA),
    'Puntuación: '+dailyNumberText(r.score)
  ];
  if(link)lines.push('Reto diferido: '+link);
  return lines.join('\n');
}
