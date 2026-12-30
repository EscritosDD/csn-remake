import { STORY_CHAPTERS, STORY_ERAS, storyChaptersByEra } from '../data/story.js';
import { lsGet, lsSet } from '../core/storage.js';
import { packGrant } from './weapon-progress.js';

export const STORY_PROGRESS_KEY='csn_nation_story_v1';
export const STORY_PLAYABLE_ERA='gran-guerra';
export const STORY_CHAPTER_PACK='academia';
export const STORY_ERA_PACK='guerra';
export const STORY_STATE_LABELS={
  bloqueado:'Bloqueado',
  disponible:'Disponible',
  completado:'Completado',
  jugable:'Jugable',
  cerrada:'Era completada',
  anunciada:'Anunciada · en preparación'
};
export const STORY_RIVAL_FACTION={
  id:'faccion-de-ejercicio',name:'Facción de ejercicio',
  colors:['#3a3f2f','#14160f','#c2b280'],dir:'h',emblem:'◆',
  emblemName:'Distintivo de la facción rival de ejercicio'
};

export function storyChapterById(chapterId){
  return STORY_CHAPTERS.find(chapter=>chapter.id===chapterId)||null;
}
export function storyPlayableChapters(){
  return storyChaptersByEra(STORY_PLAYABLE_ERA);
}
export function storyIsPlayableChapter(chapterId){
  const chapter=storyChapterById(chapterId);
  return !!chapter&&chapter.era===STORY_PLAYABLE_ERA;
}
export function storyProgressEmpty(){
  return {v:1,completed:{},rewards:{chapters:{},eras:{}}};
}
export function storyProgressParse(raw){
  let data=raw;
  if(typeof raw==='string'){
    if(!raw)return storyProgressEmpty();
    try{data=JSON.parse(raw);}catch(e){return storyProgressEmpty();}
  }
  if(!data||typeof data!=='object'||Array.isArray(data))return storyProgressEmpty();
  const state=storyProgressEmpty();
  const playable=new Set(storyPlayableChapters().map(chapter=>chapter.id));
  const completed=data.completed&&typeof data.completed==='object'?data.completed:{};
  for(const id of Object.keys(completed)){
    if(playable.has(id)&&completed[id]===true)state.completed[id]=true;
  }
  const rewards=data.rewards&&typeof data.rewards==='object'?data.rewards:{};
  const chapterRewards=rewards.chapters&&typeof rewards.chapters==='object'?rewards.chapters:{};
  for(const id of Object.keys(chapterRewards)){
    if(playable.has(id)&&chapterRewards[id]===true)state.rewards.chapters[id]=true;
  }
  const eraRewards=rewards.eras&&typeof rewards.eras==='object'?rewards.eras:{};
  for(const era of STORY_ERAS){
    if(eraRewards[era.id]===true)state.rewards.eras[era.id]=true;
  }
  return state;
}
export function storyProgressLoad(){
  return storyProgressParse(lsGet(STORY_PROGRESS_KEY));
}
export function storyProgressSave(state){
  const clean=storyProgressParse(state);
  lsSet(STORY_PROGRESS_KEY,JSON.stringify(clean));
  return clean;
}
function storyState(state){
  return state?storyProgressParse(state):storyProgressLoad();
}
export function storyChapterState(chapterId,state){
  const chapter=storyChapterById(chapterId);
  if(!chapter||chapter.era!==STORY_PLAYABLE_ERA)return 'bloqueado';
  const data=storyState(state);
  if(data.completed[chapterId])return 'completado';
  const chapters=storyPlayableChapters();
  const index=chapters.findIndex(item=>item.id===chapterId);
  if(index<=0)return 'disponible';
  return data.completed[chapters[index-1].id]?'disponible':'bloqueado';
}
export function storyCanPlay(chapterId,state){
  const status=storyChapterState(chapterId,state);
  return status==='disponible'||status==='completado';
}
export function storyNextChapter(chapterId){
  const chapters=storyPlayableChapters();
  const index=chapters.findIndex(chapter=>chapter.id===chapterId);
  return index>=0&&index<chapters.length-1?chapters[index+1]:null;
}
export function storyEraComplete(eraId,state){
  if(eraId!==STORY_PLAYABLE_ERA)return false;
  const data=storyState(state);
  return storyPlayableChapters().every(chapter=>data.completed[chapter.id]);
}
export function storyEraState(eraId,state){
  if(eraId!==STORY_PLAYABLE_ERA)return 'anunciada';
  return storyEraComplete(eraId,state)?'cerrada':'jugable';
}
export function storyProgressSummary(state){
  const data=storyState(state);
  const chapters=storyPlayableChapters();
  const completed=chapters.filter(chapter=>data.completed[chapter.id]).length;
  const next=chapters.find(chapter=>!data.completed[chapter.id])||null;
  return {
    era:STORY_PLAYABLE_ERA,completed:completed,total:chapters.length,
    eraComplete:completed===chapters.length,nextChapter:next,
    chapterPackClaimed:chapters.filter(chapter=>data.rewards.chapters[chapter.id]).length,
    eraPackClaimed:!!data.rewards.eras[STORY_PLAYABLE_ERA]
  };
}
export function storyObjectiveOutcome(chapter,snapshot){
  if(!chapter||!snapshot)return null;
  const aliveA=Math.max(0,Number(snapshot.aliveA)||0);
  const aliveB=Math.max(0,Number(snapshot.aliveB)||0);
  if(chapter.mode==='escolta'&&snapshot.droneDelivered)return 'A';
  if(chapter.mode==='escolta'&&snapshot.droneAlive===false)return 'B';
  if(aliveA===0&&aliveB===0)return 'draw';
  if(aliveB===0)return 'A';
  if(aliveA===0)return 'B';
  if(chapter.mode==='baliza'){
    if((Number(snapshot.beaconA)||0)>=5)return 'A';
    if((Number(snapshot.beaconB)||0)>=5)return 'B';
  }
  if(chapter.mode==='dominacion'){
    const domA=Number(snapshot.domA)||0;
    const domB=Number(snapshot.domB)||0;
    const target=Number(snapshot.domTarget)||10;
    const maxRounds=Number(snapshot.domMaxRounds)||15;
    const round=Number(snapshot.round)||1;
    if((domA>=target||domB>=target||round>maxRounds)&&domA!==domB)return domA>domB?'A':'B';
    if(round>maxRounds&&domA===domB)return 'draw';
  }
  if(chapter.mode==='escolta'&&(Number(snapshot.round)||1)>(Number(snapshot.escortMaxRounds)||15))return 'B';
  return null;
}
export function storyCompleteChapter(chapterId,winner,options){
  const opts=options||{};
  const chapter=storyChapterById(chapterId);
  const data=storyState(opts.state);
  if(!chapter||chapter.era!==STORY_PLAYABLE_ERA){
    return {ok:false,reason:'unknown-chapter',state:data,awards:[]};
  }
  if(!storyCanPlay(chapterId,data)){
    return {ok:false,reason:'locked',state:data,awards:[]};
  }
  if(winner!=='A'){
    return {ok:true,won:false,firstCompletion:false,eraClosed:storyEraComplete(chapter.era,data),
      state:data,awards:[],nextChapter:storyNextChapter(chapterId)};
  }
  const firstCompletion=!data.completed[chapterId];
  data.completed[chapterId]=true;
  const awards=[];
  let weaponState=opts.weaponState;
  if(!data.rewards.chapters[chapterId]){
    const granted=packGrant(STORY_CHAPTER_PACK,'historia-capitulo-'+chapterId,weaponState);
    if(granted.ok){
      data.rewards.chapters[chapterId]=true;
      weaponState=granted.state;
      awards.push({type:STORY_CHAPTER_PACK,source:'historia-capitulo-'+chapterId,
        label:'Primera vez que cierras «'+chapter.title+'»'});
    }
  }
  const eraClosed=storyEraComplete(chapter.era,data);
  if(eraClosed&&!data.rewards.eras[chapter.era]){
    const granted=packGrant(STORY_ERA_PACK,'historia-era-'+chapter.era,weaponState);
    if(granted.ok){
      data.rewards.eras[chapter.era]=true;
      weaponState=granted.state;
      awards.push({type:STORY_ERA_PACK,source:'historia-era-'+chapter.era,
        label:'Era completada: La Gran Guerra'});
    }
  }
  const saved=storyProgressSave(data);
  return {ok:true,won:true,firstCompletion:firstCompletion,eraClosed:eraClosed,
    state:saved,awards:awards,weaponState:weaponState,nextChapter:storyNextChapter(chapterId)};
}
export function storyRewardText(chapter,state){
  const data=storyState(state);
  if(!chapter||chapter.era!==STORY_PLAYABLE_ERA)return '';
  const chapterReward=data.rewards.chapters[chapter.id]
    ?'Paquete de academia de este capítulo: ya entregado.'
    :'Al cerrarlo por primera vez: 1 paquete de academia, una sola vez.';
  const eraReward=data.rewards.eras[STORY_PLAYABLE_ERA]
    ?'Paquete de Guerra de la era: ya entregado.'
    :'Al completar los 5 capítulos de la era: 1 paquete de Guerra, una sola vez.';
  return chapterReward+' '+eraReward+
    ' Repetir capítulos no da paquetes nuevos; el nivel de tus armas sí sube con los turnos jugados.';
}
