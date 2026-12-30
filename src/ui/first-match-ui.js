import { NATIONS } from '../data/nations.js';
import { MAP_DEFS } from '../data/maps.js';
import { isNationWorld } from '../data/worlds.js';
import {
  FIRST_MATCH_MODE_LABELS, FIRST_MATCH_ROUTE, firstMatchFeaturedNations,
  firstMatchHint, firstMatchIsNew, firstMatchLoad, firstMatchSquadLine, firstMatchSquads, firstMatchVeteranSignals
} from '../game/first-match.js';
import { loadNationLiveState, nationLiveEffectLabel } from '../game/nation-live.js';
import { helpTipMarkup } from './help-tip.js';

const fmEsc=value=>String(value==null?'':value).replace(/[&<>"]/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[ch]));

export function firstMatchFlagStripes(nation){
  const colors=nation&&Array.isArray(nation.colors)?nation.colors:['#7a2230','#c9a227','#8a9a5b'];
  const dir=nation&&nation.dir==='v'?'90deg':'180deg';
  const stops=colors.map((color,i)=>color+' '+(i*100/colors.length)+'% '+((i+1)*100/colors.length)+'%').join(',');
  return '<span class="first-flag" style="background:linear-gradient('+dir+','+stops+')" aria-hidden="true"></span>';
}

export function firstMatchPanelMarkup(input){
  const o=input||{};
  const squad=Array.isArray(o.squadLine)?o.squadLine:[];
  return '<section class="first-panel has-help" aria-label="Primera partida de Nación">'+
    helpTipMarkup('primera partida','Durante la partida verás una ayuda breve de qué hacer ahora. Al terminar, un resumen te dirá qué pasó, qué ganaste y qué probar distinto, con revancha de otro modo y otro mapa. El resto del menú sigue abierto abajo: modos, historia, Armería y configurador.')+
    '<span class="first-kicker">Primera partida · ruta corta</span>'+
    '<h2>Tu primera partida, sin configurar nada</h2>'+
    '<p>Un solo modo y un solo mapa para empezar: <b>'+fmEsc(o.modeLabel||FIRST_MATCH_MODE_LABELS[FIRST_MATCH_ROUTE.mode])+'</b> en <b>'+fmEsc(o.mapName||'')+'</b>, 4 contra 4 contra la IA en Recluta. Aguanta la zona ámbar del centro 5 turnos o derriba a la escuadra rival.</p>'+
    '<p><b>Escuadra preparada</b> con armas propias ya equipadas por rol:</p>'+
    '<ul class="first-squad">'+squad.map(line=>'<li>'+fmEsc(line)+'</li>').join('')+'</ul>'+
    '<div class="first-actions"><button class="btn primary big first-main-btn" id="firstMatchBtn" type="button">Jugar mi primera partida</button>'+
    '</div>'+
  '</section>';
}

export function firstMatchNationIntroMarkup(input){
  const o=input||{};
  const featured=Array.isArray(o.featured)?o.featured:[];
  const cards=featured.map(entry=>{
    const nation=entry.nation||{};
    return '<button class="first-nation-card" type="button" data-first-nation="'+fmEsc(nation.id)+'" aria-pressed="false">'+
      firstMatchFlagStripes(nation)+
      '<b>'+fmEsc(nation.name)+'</b>'+
      (nation.pers?'<span>'+fmEsc(nation.pers.name)+': '+fmEsc(nation.pers.desc)+'</span>':'')+
      (entry.effectLabel?'<span class="first-nation-today">Hoy entra con '+fmEsc(entry.effectLabel)+' por el parte de naciones vivas.</span>':'')+
      '<span class="first-nation-pick">Elegir '+fmEsc(nation.name)+'</span>'+
    '</button>';
  }).join('');
  return '<section class="first-nation-intro has-help" aria-label="Primera partida: elige nación">'+
    helpTipMarkup('elegir nación','No necesitas entender las 12 naciones ni las 105 armas antes de jugar. Estas tres destacan hoy, con su rasgo del parte diario; las doce están en la parrilla de abajo y valen igual en equilibrio.')+
    '<span class="first-kicker">Primera partida · paso único</span>'+
    '<h2>Elige nación y juega: lo demás viene preparado</h2>'+
    '<div class="first-nation-grid">'+cards+'</div>'+
    '<p><b>La elección es permanente</b> en este dispositivo y no se puede cambiar después. Al confirmar, tu primera partida te espera preparada en el menú: un modo, un mapa y la escuadra equipada.</p>'+
  '</section>';
}

export function firstMatchDebriefMarkup(summary){
  const s=summary||{};
  const block=(cls,data)=>'<section class="debrief-block '+cls+'"><h3>'+fmEsc(data&&data.heading)+'</h3><p>'+fmEsc(data&&data.text)+'</p></section>';
  const rewardLines=s.reward&&Array.isArray(s.reward.lines)?s.reward.lines:[];
  return '<div class="debrief" aria-label="Resumen de la partida">'+
    block('debrief-result',s.result)+
    (s.result&&s.result.score?'<p class="debrief-score">'+fmEsc(s.result.score)+'</p>':'')+
    '<section class="debrief-block debrief-reward"><h3>'+fmEsc(s.reward&&s.reward.heading)+'</h3>'+
      rewardLines.map(line=>'<p>'+fmEsc(line)+'</p>').join('')+'</section>'+
    block('debrief-next',s.next)+
    (s.rematch?'<p class="debrief-rematch"><b>'+fmEsc(s.rematch.label)+'.</b> '+fmEsc(s.rematch.change)+'</p>':'')+
  '</div>';
}

export function firstMatchHintMarkup(text){
  if(!text)return '';
  return '<b>Qué hacer ahora.</b> '+fmEsc(text);
}

export function renderFirstMatchNationIntro(){
  const slot=document.getElementById('firstNationIntro');
  if(!slot)return;
  let featured=[];
  try{
    const live=loadNationLiveState();
    featured=firstMatchFeaturedNations(NATIONS,live&&live.date,3).map(nation=>{
      const entry=live&&live.nations?live.nations[nation.id]:null;
      return {nation:nation,effectLabel:entry?nationLiveEffectLabel(live.trait,entry.effect||0)+(live.simulated!==false?' (respaldo simulado, sin datos reales hoy)':''):''};
    });
  }catch(e){
    featured=firstMatchFeaturedNations(NATIONS,'',3).map(nation=>({nation:nation,effectLabel:''}));
  }
  slot.innerHTML=firstMatchNationIntroMarkup({featured:featured});
  slot.querySelectorAll('[data-first-nation]').forEach(button=>{
    button.onclick=()=>{
      const card=document.querySelector('.nation-card[data-id="'+button.dataset.firstNation+'"]');
      if(card){card.click();card.scrollIntoView({behavior:'smooth',block:'center'});}
      slot.querySelectorAll('[data-first-nation]').forEach(other=>{
        other.setAttribute('aria-pressed',other===button?'true':'false');
      });
    };
  });
}

export function renderFirstMatchPanel(){
  const slot=document.getElementById('firstMatchSlot');
  if(!slot)return;
  const nationId=typeof globalThis!=='undefined'&&globalThis.myNation?globalThis.myNation.id:null;
  const isNew=isNationWorld()&&firstMatchIsNew({nationId:nationId,state:firstMatchLoad(),veteran:firstMatchVeteranSignals()});
  if(!isNew){slot.innerHTML='';slot.hidden=true;return;}
  slot.hidden=false;
  const mapDef=MAP_DEFS[FIRST_MATCH_ROUTE.map]||{};
  slot.innerHTML=firstMatchPanelMarkup({
    modeLabel:FIRST_MATCH_MODE_LABELS[FIRST_MATCH_ROUTE.mode],
    mapName:mapDef.name||FIRST_MATCH_ROUTE.map,
    squadLine:firstMatchSquadLine(firstMatchSquads().A)
  });
  const button=document.getElementById('firstMatchBtn');
  if(button)button.onclick=()=>{
    if(typeof window!=='undefined'&&window.__csnFirstMatchLaunch)window.__csnFirstMatchLaunch();
  };
}

export function renderFirstMatchHint(game){
  const slot=document.getElementById('firstMatchHint');
  if(!slot)return;
  if(!game||!game.firstMatch||game.over){slot.hidden=true;slot.innerHTML='';return;}
  const selected=game.selected;
  const text=firstMatchHint({
    mode:game.mode,turn:game.turn,round:game.round,over:game.over,
    beaconA:game.beacon?game.beacon.A:0,beaconB:game.beacon?game.beacon.B:0,
    aliveA:game.units.filter(u=>u.alive&&u.team==='A').length,
    aliveB:game.units.filter(u=>u.alive&&u.team==='B').length,
    selectedEnergy:selected&&selected.team==='A'?selected.energy:null
  });
  slot.hidden=!text;
  slot.innerHTML=firstMatchHintMarkup(text);
}
