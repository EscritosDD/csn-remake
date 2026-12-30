import { DEFAULT_SQUADS } from '../data/roles.js';
import { NATION_MAP_ROTATION } from '../data/nation-maps.js';
import { defaultNationWeaponForRole, nationLoadoutWeapon, weaponDisplayName } from '../data/nation-weapons.js';
import { lsGet, lsSet } from '../core/storage.js';
import { weaponProgressLoad } from './weapon-progress.js';
import { storyProgressLoad } from './story-progress.js';

export const LS_FIRST_MATCH='csn_first_match_v1';

export const FIRST_MATCH_ROUTE={mode:'baliza',map:'azotea01',fmt:4,opp:'ia',difficulty:'recluta',skinA:'nacion',skinB:'nacion'};

export const FIRST_MATCH_MODE_LABELS={eliminacion:'Eliminación',baliza:'Captura de baliza',dominacion:'Dominación',escolta:'Escolta del dron',guerra:'Guerra de Naciones'};

export const FIRST_MATCH_MODE_CYCLE=['baliza','eliminacion','dominacion','escolta'];

const fmNum=value=>Math.max(0,Math.floor(Number(value)||0));

export function firstMatchParse(raw){
  let data=raw;
  if(typeof raw==='string'){
    if(!raw)return {started:0,finished:0,wins:0,last:null};
    try{data=JSON.parse(raw);}catch(e){return {started:0,finished:0,wins:0,last:null};}
  }
  if(!data||typeof data!=='object'||Array.isArray(data))return {started:0,finished:0,wins:0,last:null};
  const last=data.last&&typeof data.last==='object'&&!Array.isArray(data.last)
    ?{mode:String(data.last.mode||''),map:String(data.last.map||''),winner:String(data.last.winner||'')}
    :null;
  return {started:fmNum(data.started),finished:fmNum(data.finished),wins:fmNum(data.wins),last:last};
}

export function firstMatchLoad(){
  return firstMatchParse(lsGet(LS_FIRST_MATCH));
}

export function firstMatchSave(state){
  const clean=firstMatchParse(state);
  lsSet(LS_FIRST_MATCH,JSON.stringify(clean));
  return clean;
}

export function firstMatchIsNew(input){
  const o=input||{};
  if(!o.nationId)return true;
  if(o.veteran)return false;
  return firstMatchParse(o.state).finished===0;
}

export function firstMatchVeteranSignals(){
  try{
    if(+(lsGet('radsoldiers_guerra_games')||0)>0)return true;
    const progress=weaponProgressLoad();
    if(progress&&progress.meta&&(progress.meta.earned>0||progress.meta.streak>0))return true;
    if(progress&&progress.packs&&(progress.packs.academia>0||progress.packs.guerra>0))return true;
    const story=storyProgressLoad();
    if(story&&story.completed&&Object.keys(story.completed).length)return true;
  }catch(e){}
  return false;
}

export function firstMatchMarkStarted(state){
  const data=firstMatchParse(state||firstMatchLoad());
  data.started++;
  return firstMatchSave(data);
}

export function firstMatchRecordFinish(result,state){
  const data=firstMatchParse(state||firstMatchLoad());
  const r=result||{};
  data.finished++;
  if(r.winner==='A')data.wins++;
  data.last={mode:String(r.mode||''),map:String(r.map||''),winner:String(r.winner||'')};
  return firstMatchSave(data);
}

export function firstMatchFeaturedNations(nations,dateStr,count){
  const list=Array.isArray(nations)?nations.filter(n=>n&&n.id):[];
  if(!list.length)return [];
  const wanted=Math.max(1,Math.min(list.length,Math.floor(Number(count)||3)));
  const seed=String(dateStr||'');
  let hash=0;
  for(let i=0;i<seed.length;i++)hash=(hash*31+seed.charCodeAt(i))>>>0;
  const start=list.length?hash%list.length:0;
  const step=Math.max(1,Math.floor(list.length/wanted));
  const picked=[];
  for(let i=0;picked.length<wanted&&i<list.length*2;i++){
    const nation=list[(start+i*step)%list.length];
    if(!picked.some(n=>n.id===nation.id))picked.push(nation);
  }
  return picked;
}

export function firstMatchSquads(){
  const roles=DEFAULT_SQUADS[FIRST_MATCH_ROUTE.fmt]||DEFAULT_SQUADS[4];
  return {
    A:roles.map(role=>({role:role,weapon:nationLoadoutWeapon('A',role)})),
    B:roles.map(role=>({role:role,weapon:defaultNationWeaponForRole(role)}))
  };
}

export function firstMatchSquadLine(squad){
  return (Array.isArray(squad)?squad:[]).map(entry=>entry.role+' con '+weaponDisplayName(entry.weapon));
}

export function firstMatchHint(input){
  const o=input||{};
  if(o.over)return '';
  if(o.turn&&o.turn!=='A')return o.mode==='baliza'?'Turno rival: la IA juega su escuadra entera. Vigila el contador de la baliza sobre el tablero.':'Turno rival: la IA juega su escuadra entera.';
  const beaconA=fmNum(o.beaconA),beaconB=fmNum(o.beaconB);
  if(o.mode==='baliza'&&beaconB>=3)return 'El rival lleva '+beaconB+' de 5 turnos de baliza: mete un soldado en la zona ámbar este turno para romper su racha.';
  if(o.mode==='baliza'&&beaconA>=3)return 'Llevas '+beaconA+' de 5 turnos de baliza: deja un soldado dentro de la zona ámbar y protege a ese, no persigas bajas.';
  if(fmNum(o.round)<=1)return 'Primer turno: avanza hacia la zona ámbar del centro y termina el movimiento pegado a una caja o un muro, que la cobertura resta puntería al rival.';
  const energy=o.selectedEnergy==null?null:Number(o.selectedEnergy);
  if(energy!==null&&energy<=0)return 'Ese soldado ya no tiene energía: elige otro de tu escuadra o pulsa «Cerrar turno».';
  const aliveA=fmNum(o.aliveA),aliveB=fmNum(o.aliveB);
  if(aliveA>0&&aliveB>aliveA)return 'Vas por detrás en soldados: concentra el fuego de varios en el mismo rival y cura con el Médico antes de avanzar.';
  if(o.mode==='baliza')return 'Objetivo: aguanta la zona ámbar 5 turnos con un soldado dentro y ningún rival dentro. Dispara solo con buena probabilidad y termina tras cobertura.';
  if(o.mode==='dominacion')return 'Objetivo: controla Depósito, Centro y Muelle al empezar tu turno para sumar puntos. No dejes las tres zonas al rival.';
  if(o.mode==='escolta')return 'Objetivo: pega un soldado al dron y usa «Guiar dron» para llevarlo a la extracción del este, dos casillas por ronda como máximo.';
  return 'Objetivo: derriba a toda la escuadra rival. Muévete de cobertura en cobertura y concentra el fuego en un solo enemigo cada turno.';
}

export function firstMatchRematch(current){
  const o=current||{};
  const modeIndex=FIRST_MATCH_MODE_CYCLE.indexOf(o.mode);
  const mode=FIRST_MATCH_MODE_CYCLE[(modeIndex+1)%FIRST_MATCH_MODE_CYCLE.length]||'eliminacion';
  const maps=NATION_MAP_ROTATION.map(m=>m.id);
  const mapIndex=maps.indexOf(o.map);
  const map=maps[(mapIndex+1)%maps.length]||maps[0];
  const info=NATION_MAP_ROTATION.find(m=>m.id===map);
  const theatre=info?info.theatre:map;
  const difficulty=o.difficulty==='recluta'?'normal':(o.difficulty||'normal');
  return {
    mode:mode,map:map,fmt:4,opp:'ia',difficulty:difficulty,skinA:'nacion',skinB:'nacion',
    label:'Revancha con variación: '+(FIRST_MATCH_MODE_LABELS[mode]||mode)+' en '+theatre,
    change:'Cambia el modo a '+(FIRST_MATCH_MODE_LABELS[mode]||mode)+' y el mapa a '+theatre+(o.difficulty==='recluta'?', y la IA sube de Recluta a Normal':'')+': la misma escuadra preparada, otro problema táctico.'
  };
}

function fmCause(o){
  const winner=o.winner,mode=o.mode;
  if(winner==='draw')return 'Nadie cerró el objetivo: la partida quedó en tablas y el marcador lo dice todo.';
  if(mode==='baliza'&&fmNum(o.beaconB)>=5)return 'La causa fue el objetivo, no las bajas: el rival aguantó la baliza 5 turnos sin que nadie entrara a disputarla.';
  if(mode==='baliza'&&fmNum(o.beaconA)>=5)return 'Ganaste por el objetivo: aguantaste la baliza 5 turnos, que es la vía corta de este modo.';
  if(mode==='dominacion'&&winner==='B')return 'La causa fue el objetivo: el rival sumó más puntos de zona ('+fmNum(o.domB)+' a '+fmNum(o.domA)+') al empezar sus turnos.';
  if(mode==='dominacion'&&winner==='A')return 'Ganaste por el objetivo: tus zonas sumaron '+fmNum(o.domA)+' puntos contra '+fmNum(o.domB)+' del rival.';
  if(mode==='escolta'&&winner==='B')return 'La escolta no llegó: el dron necesita un soldado pegado para avanzar y para recibir la mitad de daño.';
  if(mode==='escolta'&&winner==='A')return 'La escolta cumplió: el dron llegó a la extracción con su guardia pegada.';
  if(winner==='B'&&fmNum(o.aliveA)===0)return 'La causa fueron las bajas: tu escuadra cayó entera ('+fmNum(o.killsB)+' derribos del rival contra '+fmNum(o.killsA)+' tuyos).';
  if(winner==='A'&&fmNum(o.aliveB)===0)return 'Ganaste por eliminación: derribaste a los '+fmNum(o.totalB)+' rivales y te quedaron '+fmNum(o.aliveA)+' soldados en pie.';
  if(winner==='B'&&fmNum(o.dmgB)>fmNum(o.dmgA)*1.3)return 'Recibiste mucho más daño del que hiciste ('+fmNum(o.dmgB)+' contra '+fmNum(o.dmgA)+'): probablemente disparaste desde descubierto o repartiste el fuego.';
  if(winner==='A')return 'Ganaste el intercambio: '+fmNum(o.dmgA)+' de daño y '+fmNum(o.killsA)+' derribos contra '+fmNum(o.dmgB)+' y '+fmNum(o.killsB)+' del rival.';
  return 'El rival cerró la partida en la ronda '+Math.max(1,fmNum(o.round))+': revisa el marcador de abajo y qué objetivo se te escapó.';
}

function fmSuggestion(o){
  const winner=o.winner,mode=o.mode;
  if(winner!=='A'&&mode==='baliza')return 'En la revancha mete un soldado en la zona ámbar antes de la ronda 3 y déjalo dentro aunque no dispare: disputar la zona rompe la racha rival.';
  if(winner!=='A'&&mode==='dominacion')return 'En la revancha reparte la escuadra: un soldado por zona al cerrar tu turno, porque los puntos se cuentan al empezar el siguiente.';
  if(winner!=='A'&&mode==='escolta')return 'En la revancha deja siempre un soldado pegado al dron y gasta los dos guiados de cada ronda: el dron quieto es un blanco.';
  if(winner!=='A')return 'En la revancha mueve de cobertura en cobertura, concentra todo el fuego en el mismo rival y usa al Médico antes de que un herido caiga.';
  if(mode==='baliza')return 'Ya dominas la baliza: la revancha cambia a Eliminación, donde solo cuentan las bajas y la cobertura manda.';
  if(mode==='eliminacion')return 'Ya ganas el intercambio: la revancha cambia a Dominación, donde repartir la escuadra vale más que perseguir bajas.';
  return 'La revancha cambia de modo y de mapa con la misma escuadra: comprueba si tu plan aguanta otro problema táctico.';
}

export function firstMatchSummary(input){
  const o=input||{};
  const awards=Array.isArray(o.awards)?o.awards:[];
  const levelUps=Array.isArray(o.levelUps)?o.levelUps:[];
  const xpResults=Array.isArray(o.xpResults)?o.xpResults:[];
  const rewardLines=[];
  awards.forEach(a=>{
    rewardLines.push((a.type==='guerra'?'Paquete de Guerra':'Paquete de academia')+' · '+a.label+'. Ábrelo ahora o luego en Armería, en Armas propias: las probabilidades se ven antes de abrir y no caduca.');
  });
  const seenLevel={};
  levelUps.forEach(r=>{if(r&&r.weaponName)seenLevel[r.weaponName]=r;});
  Object.values(seenLevel).forEach(r=>{
    rewardLines.push(r.weaponName+' sube al nivel '+r.levelAfter+' por turnos de servicio: el nivel crece jugando, sin pagar nada.');
  });
  if(!rewardLines.length){
    const credited=xpResults.reduce((sum,r)=>sum+fmNum(r&&r.gain),0);
    if(credited>0)rewardLines.push('Sin paquete esta vez. Tus armas sumaron '+credited+' turnos de servicio hacia su siguiente nivel; la victoria y la primera partida de cada día dan paquete de academia.');
    else rewardLines.push('Sin paquete esta vez: la victoria y la primera partida de cada día dan paquete de academia, ganado jugando y con probabilidades visibles.');
  }
  const title=o.winner==='A'?'Victoria':o.winner==='draw'?'Empate':'Derrota';
  return {
    title:title,
    modeLabel:FIRST_MATCH_MODE_LABELS[o.mode]||o.mode||'Nación',
    mapName:o.mapName||'',
    round:Math.max(1,fmNum(o.round)),
    result:{
      heading:'Qué pasó',
      text:(o.reason?o.reason+' ':'')+fmCause(o),
      score:'Tú: '+fmNum(o.aliveA)+' en pie · '+fmNum(o.dmgA)+' de daño · '+fmNum(o.killsA)+' derribos. Rival: '+fmNum(o.aliveB)+' en pie · '+fmNum(o.dmgB)+' de daño · '+fmNum(o.killsB)+' derribos.'
    },
    reward:{heading:'Qué ganaste',lines:rewardLines},
    next:{heading:'Qué probar distinto',text:fmSuggestion(o)},
    rematch:firstMatchRematch({mode:o.mode,map:o.map,difficulty:o.difficulty})
  };
}
