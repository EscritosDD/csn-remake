import { NATIONS } from '../data/nations.js';
import {
  NATION_LIVE_MAX_EFFECT, NATION_LIVE_SOURCE, NATION_LIVE_SOURCE_URL,
  NATION_LIVE_TRAIT_LABELS, loadNationLiveState, nationLiveDateLabel,
  nationLiveEffectLabel, nationLiveFormatNumber, nationLiveHistory,
  nationLivePhrase, nationLiveTodayStr, refreshNationLiveState
} from '../game/nation-live.js';

import { helpTipMarkup } from './help-tip.js';
import { isNationWorld } from '../data/worlds.js';

const nlEsc=value=>String(value==null?'':value)
  .replace(/[&<>\"]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[char]));
let nationLiveCtx=null;

export function nationLiveFlagStripes(nation){
  const colors=nation&&Array.isArray(nation.colors)?nation.colors:['#7a2230','#c9a227','#8a9a5b'];
  const dir=nation&&nation.dir==='v'?'90deg':'180deg';
  const stops=colors.map((color,i)=>color+' '+(i*100/colors.length)+'% '+((i+1)*100/colors.length)+'%').join(',');
  return '<span class="nation-live-flag" style="background:linear-gradient('+dir+','+stops+')" aria-hidden="true"></span>';
}

function nlStatusText(state,today){
  if(state.simulated!==false){
    return '<b>Respaldo sin datos reales.</b> Hoy no hay un parte válido de la fuente, así que se aplica el '+
      'estado determinista simulado del '+nlEsc(nationLiveDateLabel(state.date))+'. No son datos del tiempo.';
  }
  if(state.date!==today){
    return '<b>Último estado real válido: '+nlEsc(nationLiveDateLabel(state.date))+'.</b> Todavía no hay datos '+
      'nuevos para hoy, así que se aplica este parte y se muestra su fecha, sin disfrazarlo de hoy.';
  }
  return '<b>Datos reales del '+nlEsc(nationLiveDateLabel(state.date))+'.</b> Temperatura media del día en cada '+
    'capital, comparada con el día anterior, con la fecha de referencia de Europe/Madrid.';
}

function nlStatusShort(state,today){
  if(state.simulated!==false)return '<b>Respaldo sin datos reales</b> · '+nlEsc(nationLiveDateLabel(state.date));
  if(state.date!==today)return '<b>Último parte real válido</b> · '+nlEsc(nationLiveDateLabel(state.date));
  return '<b>Datos reales</b> · '+nlEsc(nationLiveDateLabel(state.date));
}

function nlCardMarkup(state,nation,myNationId){
  const entry=state.nations[nation.id]||{};
  const mine=nation.id===myNationId;
  const effect=nationLiveEffectLabel(state.trait,entry.effect||0);
  let weather='';
  if(state.simulated===false){
    const delta=Number(entry.delta)||0;
    const movement=delta>0?'sube '+nationLiveFormatNumber(delta)+' °C':
      delta<0?'baja '+nationLiveFormatNumber(Math.abs(delta))+' °C':'sin cambio';
    weather='<p class="nation-live-weather"><b>'+nlEsc(entry.capital)+':</b> '+
      nationLiveFormatNumber(entry.temp)+' °C de media · '+movement+'</p>';
  }else{
    weather='<p class="nation-live-weather">Sin lectura real de capital en este respaldo.</p>';
  }
  const cenicienta=entry.cenicienta?
    '<p class="nation-live-cenicienta"><b>Cenicienta del día:</b> castigo a la mitad'+
    (state.trait==='punteria'?' y +2 de puntería':'')+'.</p>':'';
  return '<article class="nation-live-card'+(mine?' nation-live-mine':'')+'">'+
    nationLiveFlagStripes(nation)+'<div class="nation-live-card-body">'+
    '<h3>'+nlEsc(nation.name)+(mine?' <span class="nation-live-tag">Tu nación</span>':'')+'</h3>'+
    weather+
    '<p class="nation-live-effect">Efecto en partida: <b>'+nlEsc(effect)+'</b></p>'+
    cenicienta+'</div></article>';
}

function nlHistoryMarkup(history,myNationId){
  if(!history||!history.length)return '';
  const rows=history.slice().reverse().map(state=>{
    const entry=myNationId&&state.nations?state.nations[myNationId]:null;
    const mine=entry&&state.simulated===false?
      ' · tu capital, '+nationLiveFormatNumber(entry.temp)+' °C ('+
      (Number(entry.delta)>0?'+':'')+nationLiveFormatNumber(entry.delta)+' °C) → '+
      nationLiveEffectLabel(state.trait,entry.effect):'';
    return '<li><b>'+nlEsc(nationLiveDateLabel(state.date))+'</b> · rasgo, '+
      nlEsc(NATION_LIVE_TRAIT_LABELS[state.trait]||state.trait)+nlEsc(mine)+'</li>';
  }).join('');
  return '<section class="nation-live-history" aria-label="Últimos partes reales">'+
    '<h3>Últimos partes reales</h3><ul>'+rows+'</ul></section>';
}

export function nationLivePanelMarkup(state,options){
  const opts=options||{};
  const today=opts.today||nationLiveTodayStr();
  const myNationId=opts.myNationId||null;
  const myNation=NATIONS.find(nation=>nation.id===myNationId)||null;
  const traitLabel=NATION_LIVE_TRAIT_LABELS[state.trait]||state.trait;
  const phrase=myNation?'<p class="nation-live-phrase">'+nlEsc(nationLivePhrase(state,myNation))+'</p>':'';
  const source='<p class="nation-live-source">Fuente: <a href="'+NATION_LIVE_SOURCE_URL+'" target="_blank" rel="noopener">'+
    NATION_LIVE_SOURCE+'</a></p>';
  return '<div class="nation-live-inner">'+
    '<header class="nation-live-head has-help">'+helpTipMarkup('naciones vivas',nlStatusText(state,today).replace(/<[^>]+>/g,'')+' El rasgo de este parte es la '+traitLabel+'. Cada grado de subida o bajada de la temperatura media de la capital vale 20 puntos; entre −1,25 °C y +1,25 °C no hay efecto. Los techos son pequeños: moral ±'+NATION_LIVE_MAX_EFFECT.moral+' PV, puntería ±'+NATION_LIVE_MAX_EFFECT.punteria+' y daño ±'+NATION_LIVE_MAX_EFFECT.dano+' %. Las tres naciones con peor variación son las cenicientas: su castigo se reduce a la mitad y, en días de puntería, suman +2. El efecto se aplica igual a tu escuadra y a la rival en los modos de Nación, y se normaliza a cero en Guerra de Naciones, campaña, tutorial, historia y desafío diario. La métrica es solo el tiempo de la capital: nunca castiga una desgracia, una guerra o un desastre. Fuente: temperatura media diaria a 2 metros en la capital de cada nación; el parte se renueva solo al abrir el juego cada día y, si la fuente falla, se usa el último parte real válido y, en última instancia, el respaldo determinista, siempre etiquetado como tal.')+'<div>'+
    '<p class="nation-live-kicker">Ejercicio Nación · Parte diario de la academia</p>'+
    '<h2>Naciones vivas</h2>'+
    '<p class="nation-live-status">'+nlStatusShort(state,today)+'</p>'+
    '<p>Rasgo de hoy: <b>'+nlEsc(traitLabel)+'</b></p>'+
    phrase+'</div>'+
    '<button type="button" class="btn ghost nation-live-btn" id="nationLiveBack">Volver a modos</button></header>'+
    '<div class="nation-live-grid">'+NATIONS.map(nation=>nlCardMarkup(state,nation,myNationId)).join('')+'</div>'+
    nlHistoryMarkup(opts.history,myNationId)+source+'</div>';
}

function nlMenuSiblings(){
  return Array.prototype.slice.call(document.querySelectorAll(
    '#menuArea > .grid3, #menuArea > .panel, #menuArea > .menu-dossier, #origMenu, #demoSlotPlay, #campaignHub, #storyHub'));
}

export function showNationLiveView(){
  if(!isNationWorld())return;
  const hub=document.getElementById('nationLiveHub');
  if(!hub)return;
  nlMenuSiblings().forEach(el=>{el.dataset.csnPrevDisplay=el.style.display;el.style.display='none';});
  hub.style.display='block';
  document.body.classList.add('nation-live-mode');
  hub.scrollIntoView({behavior:'smooth',block:'start'});
}

export function hideNationLiveView(){
  const hub=document.getElementById('nationLiveHub');
  if(!hub||hub.style.display!=='block')return;
  hub.style.display='none';
  document.body.classList.remove('nation-live-mode');
  const storyHub=document.getElementById('storyHub');
  const campaignHub=document.getElementById('campaignHub');
  if((!storyHub||storyHub.style.display!=='block')&&(!campaignHub||campaignHub.style.display!=='block')){
    nlMenuSiblings().forEach(el=>{
      if(el.id!=='campaignHub'&&el.id!=='storyHub')el.style.display=el.dataset.csnPrevDisplay||'';
    });
  }
}

export function renderNationLivePanel(){
  const hub=document.getElementById('nationLiveHub');
  if(!hub)return;
  const myNation=nationLiveCtx&&nationLiveCtx.getMyNation?nationLiveCtx.getMyNation():null;
  hub.innerHTML=nationLivePanelMarkup(loadNationLiveState(),{
    today:nationLiveTodayStr(),
    myNationId:myNation?myNation.id:null,
    history:nationLiveHistory()
  });
  const back=document.getElementById('nationLiveBack');
  if(back)back.onclick=()=>hideNationLiveView();
}

let nationLiveRefreshing=false;
export function showNationLivePanel(){
  renderNationLivePanel();
  showNationLiveView();
  /* Si la app cruzó la medianoche abierta, el parte en pantalla puede ser
     el de ayer sin que nadie haya reintentado la fuente: al abrir el
     panel se refresca una vez y se repinta con lo que haya. */
  const state=loadNationLiveState();
  if(!nationLiveRefreshing&&(state.simulated!==false||state.date!==nationLiveTodayStr())){
    nationLiveRefreshing=true;
    refreshNationLiveState().then(()=>{
      nationLiveRefreshing=false;
      renderNationLivePanel();
      if(nationLiveCtx&&nationLiveCtx.onState)nationLiveCtx.onState();
    }).catch(()=>{nationLiveRefreshing=false;});
  }
}

export function wireNationLiveUI(ctx){
  nationLiveCtx=ctx||null;
  const open=document.getElementById('nationLiveOpenBtn');
  if(open)open.onclick=()=>showNationLivePanel();
  renderNationLivePanel();
  refreshNationLiveState().then(()=>{
    renderNationLivePanel();
    if(nationLiveCtx&&nationLiveCtx.onState)nationLiveCtx.onState();
  }).catch(()=>{});
}
