import { STORY_ERAS, storyChaptersByEra } from '../data/story.js';
import { NATIONS } from '../data/nations.js';
import { nationMapInfo } from '../data/nation-maps.js';
import {
  STORY_STATE_LABELS, storyCanPlay, storyChapterById, storyChapterState,
  storyEraState, storyPlayableChapters, storyProgressLoad, storyProgressSummary,
  storyRewardText
} from '../game/story-progress.js';
import { hideStoryView, showStoryView } from './ui-shell.js';
import { closeModal, showModal } from '../game/turn.js';
import { helpTipMarkup } from './help-tip.js';

const storyEsc=value=>String(value==null?'':value)
  .replace(/[&<>"]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[char]));
const STORY_MODE_LABELS={
  eliminacion:'Eliminación',baliza:'Captura de baliza',
  dominacion:'Dominación',escolta:'Escolta'
};
const STORY_DIFFICULTY_LABELS={
  recluta:'Recluta',normal:'Normal',veterano:'Veterano',elite:'Élite'
};
let storyCtx=null;

function storyNation(id){
  return NATIONS.find(nation=>nation.id===id)||null;
}
function storyNationNames(chapter){
  return chapter.nations.map(id=>{
    const nation=storyNation(id);
    return nation?nation.name:id;
  }).join(' y ');
}
export function storyFlagStripes(nation){
  const colors=nation&&Array.isArray(nation.colors)?nation.colors:['#7a2230','#c9a227','#8a9a5b'];
  const dir=nation&&nation.dir==='v'?'90deg':'180deg';
  const stops=colors.map((color,i)=>color+' '+(i*100/colors.length)+'% '+((i+1)*100/colors.length)+'%').join(',');
  return '<span class="story-flag" style="background:linear-gradient('+dir+','+stops+')" aria-hidden="true"></span>';
}
function storyEraYears(era){
  return era.to?era.from+'–'+era.to:'desde '+era.from;
}
function storyEraProtagonists(eraId){
  const seen=[];
  for(const chapter of storyChaptersByEra(eraId)){
    for(const id of chapter.nations){
      const nation=storyNation(id);
      if(nation&&!seen.includes(nation.name))seen.push(nation.name);
    }
  }
  return seen.length?seen.join(' · '):'Las doce naciones';
}
function storyChapterMarkup(chapter,index,state){
  const status=storyChapterState(chapter.id,state);
  const nation=storyNation(chapter.nations[0]);
  const map=nationMapInfo(chapter.map);
  const playable=storyCanPlay(chapter.id,state);
  const buttonText=status==='completado'?'Repetir capítulo':status==='disponible'?'Ver ficha y desplegar':'Bloqueado';
  if(!playable){
    return '<article class="story-chapter story-state-'+status+' has-help">'+
    helpTipMarkup('capítulo: '+chapter.title,'Teatro de estudio: '+chapter.theatre+'. Rival de ejercicio: '+chapter.rivalName+'. Objetivo. '+chapter.objective+' Idea táctica. '+chapter.mechanic+' Nota histórica: '+chapter.note+' Dirección musical. '+chapter.music+' Se desbloquea al completar el capítulo anterior.')+storyFlagStripes(nation)+
    '<div class="story-chapter-body">'+
    '<p class="story-kicker">Capítulo '+(index+1)+' de 5 · Estado: '+storyEsc(STORY_STATE_LABELS[status])+'</p>'+
    '<h4>'+storyEsc(chapter.title)+'</h4>'+
    '<p class="story-locked">Bloqueado · completa el capítulo anterior.</p>'+
    '<button type="button" class="btn primary story-main-btn" data-story-chapter="'+storyEsc(chapter.id)+'" disabled aria-disabled="true">Bloqueado</button>'+
    '</div></article>';
  }
  return '<article class="story-chapter story-state-'+status+' has-help">'+
    helpTipMarkup('capítulo: '+chapter.title,'Teatro de estudio: '+chapter.theatre+'. Tu escuadra de cadetes: '+chapter.squad.join(' · ')+'. Rival de ejercicio: '+chapter.rivalName+' ('+chapter.rival.join(' · ')+'). Idea táctica. '+chapter.mechanic+' Nota histórica: '+chapter.note+' Dirección musical. '+chapter.music)+storyFlagStripes(nation)+
    '<div class="story-chapter-body">'+
    '<p class="story-kicker">Capítulo '+(index+1)+' de 5 · Estado: '+storyEsc(STORY_STATE_LABELS[status])+'</p>'+
    '<h4>'+storyEsc(chapter.title)+'</h4>'+
    '<p class="story-meta"><b>Protagonista:</b> '+storyEsc(storyNationNames(chapter))+'</p>'+
    '<p class="story-meta"><b>Simulación:</b> '+storyEsc(STORY_MODE_LABELS[chapter.mode]||chapter.mode)+
    ' en '+storyEsc(map?map.theatre:chapter.map)+' · <b>Dificultad:</b> '+
    storyEsc(STORY_DIFFICULTY_LABELS[chapter.difficulty]||chapter.difficulty)+'</p>'+
    '<p><b>Objetivo.</b> '+storyEsc(chapter.objective)+'</p>'+
    '<p class="story-reward"><b>Recompensa anunciada.</b> '+storyEsc(storyRewardText(chapter,state))+'</p>'+
    '<button type="button" class="btn primary story-main-btn" data-story-chapter="'+storyEsc(chapter.id)+'"'+
    (playable?'':' disabled aria-disabled="true"')+'>'+buttonText+'</button>'+
    '</div></article>';
}
function storyEraMarkup(era,state){
  const status=storyEraState(era.id,state);
  const chapters=storyChaptersByEra(era.id);
  const head='<header class="story-era-head has-help">'+helpTipMarkup('era: '+era.name,era.summary+' Dirección musical de la era. '+era.music+' Protagonistas: '+storyEraProtagonists(era.id)+'.')+'<div>'+
    '<p class="story-kicker">'+storyEsc(storyEraYears(era))+' · Estado: '+storyEsc(STORY_STATE_LABELS[status])+'</p>'+
    '<h3>'+storyEsc(era.name)+'</h3>'+
    '</div>'+
    '<span class="story-seal" aria-hidden="true">'+storyEsc(era.name.slice(0,1))+'</span></header>';
  if(status==='anunciada'){
    return '<section class="story-era story-era-announced" aria-label="'+storyEsc(era.name)+'">'+head+
      '<p><b>Arco anunciado:</b> '+chapters.length+' capítulos · aún no jugable y no se promete fecha</p>'+
      '</section>';
  }
  const summary=storyProgressSummary(state);
  return '<section class="story-era" aria-label="'+storyEsc(era.name)+'">'+head+
    '<p class="story-era-progress"><b>Progreso:</b> '+summary.completed+' de '+summary.total+
    ' capítulos.'+(summary.eraComplete?' Era cerrada.':' Siguiente: «'+storyEsc(summary.nextChapter.title)+'».')+'</p>'+
    '<div class="story-chapters">'+
    storyPlayableChapters().map((chapter,index)=>storyChapterMarkup(chapter,index,state)).join('')+
    '</div></section>';
}
export function storyHubMarkup(state){
  const data=state||storyProgressLoad();
  const summary=storyProgressSummary(data);
  return '<div class="story-hub-inner">'+
    '<header class="story-hub-head has-help">'+helpTipMarkup('Historia de Nación','Cada capítulo es una simulación de estudio con cadetes de hoy: una operación ficticia inspirada en un teatro real, con su nota histórica y su dirección musical. Ningún país real hace de villano; el rival es una facción de ejercicio. Recompensas: 1 paquete de academia la primera vez que cierras cada capítulo y 1 paquete de Guerra al completar la era, cada uno una sola vez y con el ritual de apertura de la Armería.')+'<div>'+
    '<p class="story-kicker">Ejercicio Nación · Academia de historia militar</p>'+
    '<h2>Historia de Nación</h2>'+
    '<p><b>La Gran Guerra:</b> '+summary.completed+' de '+summary.total+' capítulos · paquete por capítulo y 1 paquete de Guerra al completar la era</p></div>'+
    '<button type="button" class="btn ghost story-btn" id="storyHubBack">Volver a modos</button></header>'+
    STORY_ERAS.map(era=>storyEraMarkup(era,data)).join('')+
    '</div>';
}
export function storyBriefingMarkup(chapter,state){
  const data=state||storyProgressLoad();
  const nation=storyNation(chapter.nations[0]);
  const map=nationMapInfo(chapter.map);
  const status=storyChapterState(chapter.id,data);
  return '<section class="story-briefing has-help" aria-label="Ficha del capítulo">'+
    helpTipMarkup('ficha del capítulo','Nota histórica: '+chapter.note+' Dirección musical. '+chapter.music)+storyFlagStripes(nation)+
    '<div class="story-briefing-body">'+
    '<p class="story-kicker">La Gran Guerra · Estado: '+storyEsc(STORY_STATE_LABELS[status])+'</p>'+
    '<h2>'+storyEsc(chapter.title)+'</h2>'+
    '<p class="story-meta"><b>Protagonista:</b> '+storyEsc(storyNationNames(chapter))+
    ' · <b>Teatro de estudio:</b> '+storyEsc(chapter.theatre)+'</p>'+
    '<p><b>Objetivo.</b> '+storyEsc(chapter.objective)+'</p>'+
    '<p class="story-meta"><b>Simulación:</b> '+storyEsc(STORY_MODE_LABELS[chapter.mode]||chapter.mode)+
    ' en el mapa de rotación '+storyEsc(map?map.theatre:chapter.map)+
    ' · <b>Dificultad:</b> '+storyEsc(STORY_DIFFICULTY_LABELS[chapter.difficulty]||chapter.difficulty)+'</p>'+
    '<p class="story-meta"><b>Tu escuadra:</b> '+storyEsc(chapter.squad.join(' · '))+
    ' con las armas propias que tengas equipadas por rol.<br>'+
    '<b>Rival de ejercicio:</b> '+storyEsc(chapter.rivalName)+' ('+storyEsc(chapter.rival.join(' · '))+')</p>'+
    '<p class="story-reward"><b>Recompensa anunciada.</b> '+storyEsc(storyRewardText(chapter,data))+'</p>'+
    '<div class="story-actions">'+
    '<button type="button" class="btn primary story-main-btn" id="storyDeploy">Desplegar en la simulación</button>'+
    '<button type="button" class="btn ghost story-btn" id="storyBriefBack">Volver a la academia</button>'+
    '</div></div></section>';
}
export function renderStoryHub(state){
  const hub=document.getElementById('storyHub');
  if(!hub)return;
  hub.innerHTML=storyHubMarkup(state);
  const back=document.getElementById('storyHubBack');
  if(back)back.onclick=()=>hideStoryView();
  hub.querySelectorAll('[data-story-chapter]').forEach(button=>{
    button.onclick=()=>{
      if(button.disabled)return;
      showStoryBriefing(button.dataset.storyChapter);
    };
  });
}
export function showStoryHub(){
  renderStoryHub();
  showStoryView();
}
export function showStoryBriefing(chapterId){
  const chapter=storyChapterById(chapterId);
  if(!chapter||!storyCanPlay(chapterId))return false;
  showModal(storyBriefingMarkup(chapter));
  const back=document.getElementById('storyBriefBack');
  if(back)back.onclick=()=>closeModal();
  const deploy=document.getElementById('storyDeploy');
  if(deploy)deploy.onclick=()=>{
    closeModal();
    if(storyCtx&&storyCtx.deployChapter)storyCtx.deployChapter(chapterId);
  };
  return true;
}
export function wireStoryUI(ctx){
  storyCtx=ctx||null;
  const open=document.getElementById('storyOpenBtn');
  if(open)open.onclick=()=>showStoryHub();
  renderStoryHub();
}
