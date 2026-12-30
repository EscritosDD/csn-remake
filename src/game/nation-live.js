import { NATIONS } from '../data/nations.js';
import { lsGet, lsSet } from '../core/storage.js';

export const NATION_LIVE_KEY='csn_nation_live_v1';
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

export function nationLiveTodayStr(now){
  const d=now instanceof Date?now:new Date();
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
  const state={date:date,metric:'simulada',simulated:true,trait:trait,nations:{}};
  for(const nation of list){
    state.nations[nation.id]={
      score:scores[nation.id],
      effect:nationLiveEffectFromScore(scores[nation.id],trait,cenicientas.has(nation.id))
    };
  }
  return state;
}

export function nationLiveParseState(raw,dateStr,nations){
  let data=raw;
  if(typeof raw==='string'){
    if(!raw)return null;
    try{data=JSON.parse(raw);}catch(e){return null;}
  }
  if(!data||typeof data!=='object'||Array.isArray(data))return null;
  if(data.date!==dateStr||data.metric!=='simulada'||data.simulated!==true)return null;
  if(!NATION_LIVE_TRAITS.includes(data.trait))return null;
  if(!data.nations||typeof data.nations!=='object'||Array.isArray(data.nations))return null;
  const list=Array.isArray(nations)&&nations.length?nations:NATIONS;
  const max=NATION_LIVE_MAX_EFFECT[data.trait];
  for(const nation of list){
    const entry=data.nations[nation.id];
    if(!entry||typeof entry!=='object')return null;
    if(!Number.isFinite(Number(entry.score))||Number(entry.score)<NATION_LIVE_SCORE_MIN||Number(entry.score)>NATION_LIVE_SCORE_MAX)return null;
    if(!Number.isFinite(Number(entry.effect))||Math.abs(Number(entry.effect))>max)return null;
  }
  return data;
}

export function loadNationLiveState(dateStr,nations){
  const date=nationLiveIsValidDateStr(dateStr)?dateStr:nationLiveTodayStr();
  const cached=nationLiveParseState(lsGet(NATION_LIVE_KEY),date,nations);
  if(cached)return cached;
  const state=generateNationLiveState(date,nations);
  lsSet(NATION_LIVE_KEY,JSON.stringify(state));
  return state;
}

export function nationLiveEffectFor(state,nationId){
  if(!state||!NATION_LIVE_TRAITS.includes(state.trait)||!state.nations)return null;
  const entry=state.nations[nationId];
  if(!entry||!Number.isFinite(Number(entry.effect)))return null;
  return {trait:state.trait,effect:Number(entry.effect)};
}

export function nationLiveAppliesToMatch(gate){
  if(!gate||!gate.nationWorld||gate.isTutorial)return false;
  return !NATION_LIVE_EXCLUDED_MODES.includes(gate.mode);
}

export function nationLiveAppliedEffect(state,nationId,gate){
  if(!nationLiveAppliesToMatch(gate)){
    return {trait:state&&NATION_LIVE_TRAITS.includes(state.trait)?state.trait:null,effect:0};
  }
  return nationLiveEffectFor(state,nationId);
}

export function nationLiveEffectLabel(trait,effect){
  const label=NATION_LIVE_TRAIT_LABELS[trait]||trait;
  const value=Number(effect)||0;
  const text=String(Math.abs(value)).replace('.',',');
  const sign=value>0?'+':value<0?'-':'';
  return label+' '+sign+text+(trait==='dano'?' %':'');
}

export function nationLiveChipText(state,nationId){
  const live=nationLiveEffectFor(state,nationId);
  if(!live)return '';
  return 'hoy: '+nationLiveEffectLabel(live.trait,live.effect)+' (simulado)';
}

export function nationLiveLogText(state,nationA,nationB){
  const liveA=nationA?nationLiveEffectFor(state,nationA.id):null;
  const liveB=nationB?nationLiveEffectFor(state,nationB.id):null;
  if(!liveA&&!liveB)return '';
  const traitLabel=NATION_LIVE_TRAIT_LABELS[state.trait]||state.trait;
  let detail='';
  if(nationA&&nationB&&nationA.id===nationB.id&&liveA){
    detail=nationA.name+' (ambas escuadras): '+nationLiveEffectLabel(liveA.trait,liveA.effect);
  }else{
    const parts=[];
    if(liveA)parts.push(nationA.name+': '+nationLiveEffectLabel(liveA.trait,liveA.effect));
    if(liveB)parts.push(nationB.name+': '+nationLiveEffectLabel(liveB.trait,liveB.effect));
    detail=parts.join(' · ');
  }
  return '🌍 Naciones vivas (simulado): rasgo de hoy, '+traitLabel+'. '+detail+'.';
}
