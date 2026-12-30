import { NATIONS } from '../data/nations.js';
import { NATION_LIVE_BUNDLED_STATES } from '../data/nation-live-state.js';
import { lsGet, lsSet } from '../core/storage.js';

export const NATION_LIVE_KEY='csn_nation_live_v1';
export const NATION_LIVE_REAL_KEY='csn_nation_live_real_v2';
export const NATION_LIVE_TRAITS=['moral','punteria','dano'];
export const NATION_LIVE_TRAIT_LABELS={moral:'moral',punteria:'puntería',dano:'daño'};
export const NATION_LIVE_MAX_EFFECT={moral:10,punteria:3,dano:2};
export const NATION_LIVE_NEUTRAL_BAND=25;
export const NATION_LIVE_SCORE_MIN=-100;
export const NATION_LIVE_SCORE_MAX=100;
export const NATION_LIVE_CENICIENTA_COUNT=3;
export const NATION_LIVE_CENICIENTA_NEGATIVE_FACTOR=0.5;
export const NATION_LIVE_CENICIENTA_AIM_BONUS=2;
export const NATION_LIVE_EXCLUDED_MODES=['guerra','campana','tutorial','historia'];
export const NATION_LIVE_METRIC='temperatura-capital';
export const NATION_LIVE_SOURCE='Open-Meteo';
export const NATION_LIVE_SOURCE_URL='https://open-meteo.com/';
export const NATION_LIVE_TIMEZONE='Europe/Madrid';
export const NATION_LIVE_SCORE_PER_DEGREE=20;
export const NATION_LIVE_CAPITALS=[
  {nationId:'es',capital:'Madrid',latitude:40.4168,longitude:-3.7038},
  {nationId:'us',capital:'Washington',latitude:38.8951,longitude:-77.0363},
  {nationId:'gb',capital:'Londres',latitude:51.5074,longitude:-0.1278},
  {nationId:'fr',capital:'París',latitude:48.8566,longitude:2.3522},
  {nationId:'de',capital:'Berlín',latitude:52.52,longitude:13.405},
  {nationId:'ru',capital:'Moscú',latitude:55.7558,longitude:37.6173},
  {nationId:'cn',capital:'Pekín',latitude:39.9042,longitude:116.4074},
  {nationId:'jp',capital:'Tokio',latitude:35.6762,longitude:139.6503},
  {nationId:'it',capital:'Roma',latitude:41.9028,longitude:12.4964},
  {nationId:'br',capital:'Brasilia',latitude:-15.7939,longitude:-47.8828},
  {nationId:'ca',capital:'Ottawa',latitude:45.4215,longitude:-75.6972},
  {nationId:'au',capital:'Canberra',latitude:-35.2809,longitude:149.13}
];

export function nationLiveTodayStr(now){
  const d=now instanceof Date?now:new Date();
  try{
    const parts=new Intl.DateTimeFormat('en-CA',{timeZone:NATION_LIVE_TIMEZONE,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(d);
    const bag={};
    for(const part of parts)bag[part.type]=part.value;
    if(bag.year&&bag.month&&bag.day)return bag.year+'-'+bag.month+'-'+bag.day;
  }catch(e){}
  const pad=n=>String(n).padStart(2,'0');
  return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
}

export function nationLiveIsValidDateStr(dateStr){
  if(typeof dateStr!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(dateStr))return false;
  const parts=dateStr.split('-').map(Number);
  const d=new Date(Date.UTC(parts[0],parts[1]-1,parts[2]));
  return d.getUTCFullYear()===parts[0]&&d.getUTCMonth()===parts[1]-1&&d.getUTCDate()===parts[2];
}

export function nationLiveTraitForDate(dateStr){
  const date=nationLiveIsValidDateStr(dateStr)?dateStr:nationLiveTodayStr();
  const parts=date.split('-').map(Number);
  const days=Math.floor(Date.UTC(parts[0],parts[1]-1,parts[2])/86400000);
  const idx=((days%NATION_LIVE_TRAITS.length)+NATION_LIVE_TRAITS.length)%NATION_LIVE_TRAITS.length;
  return NATION_LIVE_TRAITS[idx];
}

export function nationLiveHash(str){
  let h=0x811c9dc5;
  const s=String(str);
  for(let i=0;i<s.length;i++){
    h^=s.charCodeAt(i);
    h=Math.imul(h,0x01000193);
  }
  return h>>>0;
}

export function nationLiveRng(seed){
  let a=seed>>>0;
  return function(){
    a=(a+0x6D2B79F5)>>>0;
    let t=a;
    t=Math.imul(t^(t>>>15),t|1);
    t^=t+Math.imul(t^(t>>>7),t|61);
    return ((t^(t>>>14))>>>0)/4294967296;
  };
}

export function nationLiveScoreFor(dateStr,nationId){
  const rng=nationLiveRng(nationLiveHash(dateStr+'|'+nationId));
  const avg=(rng()+rng()+rng())/3;
  const score=Math.round((avg*2-1)*100);
  return Math.min(NATION_LIVE_SCORE_MAX,Math.max(NATION_LIVE_SCORE_MIN,score));
}

export function nationLiveRoundEffect(value,trait){
  const factor=trait==='dano'?100:1;
  const rounded=Math.sign(value)*Math.round(Math.abs(value)*factor)/factor;
  return rounded===0?0:rounded;
}

export function nationLiveEffectFromScore(score,trait,isCenicienta){
  const max=NATION_LIVE_MAX_EFFECT[trait];
  if(max==null||!Number.isFinite(Number(score)))return 0;
  const s=Math.min(NATION_LIVE_SCORE_MAX,Math.max(NATION_LIVE_SCORE_MIN,Number(score)));
  let effect=0;
  if(Math.abs(s)>NATION_LIVE_NEUTRAL_BAND){
    effect=Math.sign(s)*max*(Math.abs(s)-NATION_LIVE_NEUTRAL_BAND)/(NATION_LIVE_SCORE_MAX-NATION_LIVE_NEUTRAL_BAND);
  }
  if(isCenicienta){
    if(effect<0)effect*=NATION_LIVE_CENICIENTA_NEGATIVE_FACTOR;
    if(trait==='punteria')effect+=NATION_LIVE_CENICIENTA_AIM_BONUS;
  }
  effect=Math.min(max,Math.max(-max,effect));
  return nationLiveRoundEffect(effect,trait);
}

export function nationLiveCenicientaIds(scores){
  return Object.keys(scores)
    .sort((a,b)=>(scores[a]-scores[b])||(a<b?-1:a>b?1:0))
    .slice(0,NATION_LIVE_CENICIENTA_COUNT);
}

export function generateNationLiveState(dateStr,nations){
  const date=nationLiveIsValidDateStr(dateStr)?dateStr:nationLiveTodayStr();
  const list=Array.isArray(nations)&&nations.length?nations:NATIONS;
  const trait=nationLiveTraitForDate(date);
  const scores={};
  for(const nation of list)scores[nation.id]=nationLiveScoreFor(date,nation.id);
  const cenicientas=new Set(nationLiveCenicientaIds(scores));
  const state={date:date,metric:'simulada',simulated:true,fallback:true,trait:trait,nations:{}};
  for(const nation of list){
    state.nations[nation.id]={
      score:scores[nation.id],
      effect:nationLiveEffectFromScore(scores[nation.id],trait,cenicientas.has(nation.id)),
      cenicienta:cenicientas.has(nation.id)
    };
  }
  return state;
}

export function nationLiveScoreFromDelta(delta){
  const value=Number(delta);
  if(!Number.isFinite(value))return null;
  return Math.min(NATION_LIVE_SCORE_MAX,Math.max(NATION_LIVE_SCORE_MIN,Math.round(value*NATION_LIVE_SCORE_PER_DEGREE)));
}

export function nationLiveCapitalFor(nationId){
  return NATION_LIVE_CAPITALS.find(entry=>entry.nationId===nationId)||null;
}

export function nationLiveOpenMeteoUrl(pastDays){
  const days=Number.isFinite(Number(pastDays))?Math.min(14,Math.max(1,Math.round(Number(pastDays)))):7;
  const latitudes=NATION_LIVE_CAPITALS.map(entry=>entry.latitude).join(',');
  const longitudes=NATION_LIVE_CAPITALS.map(entry=>entry.longitude).join(',');
  return 'https://api.open-meteo.com/v1/forecast?latitude='+latitudes+'&longitude='+longitudes+
    '&daily=temperature_2m_mean&past_days='+days+'&forecast_days=1&timezone='+encodeURIComponent(NATION_LIVE_TIMEZONE);
}

export function nationLiveParseOpenMeteo(raw){
  let data=raw;
  if(typeof raw==='string'){
    try{data=JSON.parse(raw);}catch(e){return null;}
  }
  if(!Array.isArray(data)||data.length!==NATION_LIVE_CAPITALS.length)return null;
  const readings={};
  for(let i=0;i<NATION_LIVE_CAPITALS.length;i++){
    const place=NATION_LIVE_CAPITALS[i];
    const entry=data[i];
    if(!entry||typeof entry!=='object'||!entry.daily)return null;
    const times=entry.daily.time;
    const temps=entry.daily.temperature_2m_mean;
    if(!Array.isArray(times)||!Array.isArray(temps)||times.length!==temps.length||times.length<2)return null;
    const days=[];
    for(let j=0;j<times.length;j++){
      if(!nationLiveIsValidDateStr(times[j])||typeof temps[j]!=='number'||!Number.isFinite(temps[j]))return null;
      if(Number(temps[j])<-70||Number(temps[j])>60)return null;
      if(j>0&&times[j]<=times[j-1])return null;
      days.push({date:times[j],temp:Math.round(Number(temps[j])*10)/10});
    }
    readings[place.nationId]={capital:place.capital,days:days};
  }
  return readings;
}

export function nationLiveBuildRealStates(readings,generatedAt){
  if(!readings||typeof readings!=='object')return [];
  const first=readings[NATION_LIVE_CAPITALS[0].nationId];
  if(!first||!Array.isArray(first.days))return [];
  const states=[];
  for(let i=1;i<first.days.length;i++){
    const date=first.days[i].date;
    const trait=nationLiveTraitForDate(date);
    const scores={};
    const entries={};
    let valid=true;
    for(const place of NATION_LIVE_CAPITALS){
      const reading=readings[place.nationId];
      const today=reading&&reading.days.find(day=>day.date===date);
      const index=reading?reading.days.findIndex(day=>day.date===date):-1;
      const yesterday=index>0?reading.days[index-1]:null;
      /* La comparación es contra el día anterior de calendario, no
         contra la lectura anterior si la serie trae un hueco. */
      const parts=date.split('-').map(Number);
      const prevDate=new Date(Date.UTC(parts[0],parts[1]-1,parts[2]-1));
      const pad=n=>String(n).padStart(2,'0');
      const prevKey=prevDate.getUTCFullYear()+'-'+pad(prevDate.getUTCMonth()+1)+'-'+pad(prevDate.getUTCDate());
      if(!today||!yesterday||yesterday.date!==prevKey){valid=false;break;}
      const delta=Math.round((today.temp-yesterday.temp)*10)/10;
      const score=nationLiveScoreFromDelta(delta);
      scores[place.nationId]=score;
      entries[place.nationId]={capital:place.capital,temp:today.temp,delta:delta,score:score,effect:0,cenicienta:false};
    }
    if(!valid)continue;
    const cenicientas=new Set(nationLiveCenicientaIds(scores));
    for(const place of NATION_LIVE_CAPITALS){
      const entry=entries[place.nationId];
      entry.cenicienta=cenicientas.has(place.nationId);
      entry.effect=nationLiveEffectFromScore(entry.score,trait,entry.cenicienta);
    }
    states.push({
      date:date,metric:NATION_LIVE_METRIC,simulated:false,fallback:false,
      source:NATION_LIVE_SOURCE,sourceUrl:NATION_LIVE_SOURCE_URL,timezone:NATION_LIVE_TIMEZONE,
      generatedAt:generatedAt||null,trait:trait,nations:entries
    });
  }
  return states;
}

function nationLiveParseRaw(raw){
  let data=raw;
  if(typeof raw==='string'){
    if(!raw)return null;
    try{data=JSON.parse(raw);}catch(e){return null;}
  }
  if(!data||typeof data!=='object'||Array.isArray(data))return null;
  return data;
}

export function nationLiveParseState(raw,dateStr,nations){
  const data=nationLiveParseRaw(raw);
  if(!data)return null;
  if(!nationLiveIsValidDateStr(data.date))return null;
  if(dateStr&&data.date!==dateStr)return null;
  if(!NATION_LIVE_TRAITS.includes(data.trait)||data.trait!==nationLiveTraitForDate(data.date))return null;
  if(!data.nations||typeof data.nations!=='object'||Array.isArray(data.nations))return null;
  const list=Array.isArray(nations)&&nations.length?nations:NATIONS;
  const max=NATION_LIVE_MAX_EFFECT[data.trait];
  const scores={};
  for(const nation of list){
    const entry=data.nations[nation.id];
    if(!entry||typeof entry!=='object')return null;
    if(!Number.isFinite(Number(entry.score))||Number(entry.score)<NATION_LIVE_SCORE_MIN||Number(entry.score)>NATION_LIVE_SCORE_MAX)return null;
    if(!Number.isFinite(Number(entry.effect))||Math.abs(Number(entry.effect))>max)return null;
    scores[nation.id]=Number(entry.score);
  }
  const cenicientas=new Set(nationLiveCenicientaIds(scores));
  if(data.metric==='simulada'&&data.simulated===true){
    for(const nation of list){
      const entry=data.nations[nation.id];
      /* El respaldo es determinista: puntuación, cenicienta y efecto
         tienen que ser exactamente los que la fecha genera. */
      if(scores[nation.id]!==nationLiveScoreFor(data.date,nation.id))return null;
      if(!!entry.cenicienta!==cenicientas.has(nation.id))return null;
      const expected=nationLiveEffectFromScore(scores[nation.id],data.trait,cenicientas.has(nation.id));
      if(Number(entry.effect)!==expected)return null;
    }
    return data;
  }
  if(data.metric!==NATION_LIVE_METRIC||data.simulated!==false)return null;
  if(data.source!==NATION_LIVE_SOURCE||data.timezone!==NATION_LIVE_TIMEZONE)return null;
  for(const nation of list){
    const entry=data.nations[nation.id];
    const place=nationLiveCapitalFor(nation.id);
    if(!place||entry.capital!==place.capital)return null;
    if(typeof entry.temp!=='number'||!Number.isFinite(entry.temp)||entry.temp<-70||entry.temp>60)return null;
    if(typeof entry.delta!=='number'||!Number.isFinite(entry.delta)||entry.delta<-35||entry.delta>35)return null;
    if(nationLiveScoreFromDelta(Number(entry.delta))!==scores[nation.id])return null;
    if(!!entry.cenicienta!==cenicientas.has(nation.id))return null;
    const expected=nationLiveEffectFromScore(scores[nation.id],data.trait,cenicientas.has(nation.id));
    if(Number(entry.effect)!==expected)return null;
  }
  return data;
}

export function nationLiveIsRealState(state){
  return !!nationLiveParseState(state,null,NATIONS)&&state.simulated===false;
}

export function nationLiveBundledStates(nations){
  const list=Array.isArray(nations)&&nations.length?nations:NATIONS;
  return (Array.isArray(NATION_LIVE_BUNDLED_STATES)?NATION_LIVE_BUNDLED_STATES:[])
    .map(state=>nationLiveParseState(state,null,list))
    .filter(state=>state&&state.simulated===false)
    .sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0);
}

export function nationLiveResolveState(dateStr,nations,sources){
  const date=nationLiveIsValidDateStr(dateStr)?dateStr:nationLiveTodayStr();
  const list=Array.isArray(nations)&&nations.length?nations:NATIONS;
  const bag=sources||{};
  const cachedReal=nationLiveParseState(bag.cachedReal,null,list);
  const bundled=Array.isArray(bag.bundledStates)?bag.bundledStates:nationLiveBundledStates(list);
  const realStates=bundled
    .map(state=>nationLiveParseState(state,null,list))
    .filter(state=>state&&state.simulated===false);
  if(cachedReal&&cachedReal.simulated===false)realStates.push(cachedReal);
  const exact=realStates.filter(state=>state.date===date);
  if(exact.length)return exact[exact.length-1];
  const previous=realStates.filter(state=>state.date<date).sort((a,b)=>a.date<b.date?-1:1);
  if(previous.length)return previous[previous.length-1];
  const cachedSimulated=nationLiveParseState(bag.cachedSimulated,date,list);
  if(cachedSimulated&&cachedSimulated.simulated===true)return cachedSimulated;
  return generateNationLiveState(date,list);
}

export function loadNationLiveState(dateStr,nations){
  const date=nationLiveIsValidDateStr(dateStr)?dateStr:nationLiveTodayStr();
  const state=nationLiveResolveState(date,nations,{
    cachedReal:lsGet(NATION_LIVE_REAL_KEY),
    cachedSimulated:lsGet(NATION_LIVE_KEY)
  });
  if(state.simulated===true)lsSet(NATION_LIVE_KEY,JSON.stringify(state));
  return state;
}

export function nationLiveHistory(nations){
  const list=Array.isArray(nations)&&nations.length?nations:NATIONS;
  const byDate={};
  for(const state of nationLiveBundledStates(list))byDate[state.date]=state;
  const cached=nationLiveParseState(lsGet(NATION_LIVE_REAL_KEY),null,list);
  if(cached&&cached.simulated===false)byDate[cached.date]=cached;
  return Object.keys(byDate).sort().map(date=>byDate[date]);
}

export async function refreshNationLiveState(options){
  const opts=options||{};
  const date=nationLiveIsValidDateStr(opts.dateStr)?opts.dateStr:nationLiveTodayStr();
  const current=loadNationLiveState(date);
  if(!opts.force&&current.simulated===false&&current.date===date)return current;
  const fetchFn=typeof opts.fetchFn==='function'?opts.fetchFn:(typeof fetch==='function'?fetch:null);
  if(!fetchFn)return current;
  try{
    const response=await fetchFn(nationLiveOpenMeteoUrl(7));
    if(!response||response.ok===false)return current;
    const raw=typeof response.json==='function'?await response.json():response;
    const readings=nationLiveParseOpenMeteo(raw);
    const states=nationLiveBuildRealStates(readings,new Date().toISOString());
    const fresh=states.find(state=>state.date===date);
    if(!fresh||!nationLiveParseState(fresh,date))return current;
    lsSet(NATION_LIVE_REAL_KEY,JSON.stringify(fresh));
    return fresh;
  }catch(e){
    return current;
  }
}

export function nationLiveEffectFor(state,nationId){
  if(!state||!NATION_LIVE_TRAITS.includes(state.trait)||!state.nations)return null;
  const entry=state.nations[nationId];
  if(!entry||!Number.isFinite(Number(entry.effect)))return null;
  return {trait:state.trait,effect:Number(entry.effect)};
}

export function nationLiveAppliesToMatch(gate){
  if(!gate||!gate.nationWorld||gate.isTutorial||gate.dailyChallenge)return false;
  return !NATION_LIVE_EXCLUDED_MODES.includes(gate.mode);
}

export function nationLiveAppliedEffect(state,nationId,gate){
  if(!nationLiveAppliesToMatch(gate)){
    return {trait:state&&NATION_LIVE_TRAITS.includes(state.trait)?state.trait:null,effect:0};
  }
  return nationLiveEffectFor(state,nationId);
}

export function nationLiveFormatNumber(value,decimals){
  const places=Number.isFinite(Number(decimals))?Number(decimals):1;
  return Number(value).toFixed(places).replace('.',',');
}

export function nationLiveEffectLabel(trait,effect){
  const label=NATION_LIVE_TRAIT_LABELS[trait]||trait;
  const value=Number(effect)||0;
  const text=String(Math.abs(value)).replace('.',',');
  const sign=value>0?'+':value<0?'-':'';
  return label+' '+sign+text+(trait==='dano'?' %':'');
}

export function nationLiveDateLabel(dateStr){
  if(!nationLiveIsValidDateStr(dateStr))return String(dateStr||'');
  const parts=dateStr.split('-');
  return parts[2]+'/'+parts[1]+'/'+parts[0];
}

export function nationLivePhrase(state,nation){
  if(!state||!nation||!state.nations)return '';
  const entry=state.nations[nation.id];
  if(!entry)return '';
  const effect=nationLiveEffectLabel(state.trait,entry.effect);
  if(state.simulated!==false){
    return 'Respaldo simulado del '+nationLiveDateLabel(state.date)+': '+nation.name+' entra con '+effect+'.';
  }
  const delta=Number(entry.delta);
  const movement=delta>0?nationLiveFormatNumber(delta)+' °C más que el día anterior':
    delta<0?nationLiveFormatNumber(Math.abs(delta))+' °C menos que el día anterior':
    'la misma temperatura media que el día anterior';
  return 'En '+entry.capital+' la temperatura media del '+nationLiveDateLabel(state.date)+' es de '+
    nationLiveFormatNumber(entry.temp)+' °C, '+movement+': '+nation.name+' entra con '+effect+'.';
}

export function nationLiveChipText(state,nationId,todayStr){
  const live=nationLiveEffectFor(state,nationId);
  if(!live)return '';
  if(state.simulated!==false)return 'hoy: '+nationLiveEffectLabel(live.trait,live.effect)+' (simulado)';
  const today=nationLiveIsValidDateStr(todayStr)?todayStr:nationLiveTodayStr();
  if(state.date===today)return 'hoy: '+nationLiveEffectLabel(live.trait,live.effect);
  return 'parte del '+nationLiveDateLabel(state.date)+': '+nationLiveEffectLabel(live.trait,live.effect);
}

export function nationLiveLogText(state,nationA,nationB){
  const liveA=nationA?nationLiveEffectFor(state,nationA.id):null;
  const liveB=nationB?nationLiveEffectFor(state,nationB.id):null;
  if(!liveA&&!liveB)return '';
  const traitLabel=NATION_LIVE_TRAIT_LABELS[state.trait]||state.trait;
  if(state.simulated!==false){
    let detail='';
    if(nationA&&nationB&&nationA.id===nationB.id&&liveA){
      detail=nationA.name+' (ambas escuadras): '+nationLiveEffectLabel(liveA.trait,liveA.effect);
    }else{
      const parts=[];
      if(liveA)parts.push(nationA.name+': '+nationLiveEffectLabel(liveA.trait,liveA.effect));
      if(liveB)parts.push(nationB.name+': '+nationLiveEffectLabel(liveB.trait,liveB.effect));
      detail=parts.join(' · ');
    }
    return 'Naciones vivas (respaldo simulado): rasgo de hoy, '+traitLabel+'. '+detail+'.';
  }
  const phrases=[];
  if(liveA)phrases.push(nationLivePhrase(state,nationA));
  if(liveB&&(!nationA||nationB.id!==nationA.id))phrases.push(nationLivePhrase(state,nationB));
  return 'Naciones vivas: rasgo del parte, '+traitLabel+'. '+phrases.join(' ')+' Fuente: '+NATION_LIVE_SOURCE+'.';
}
