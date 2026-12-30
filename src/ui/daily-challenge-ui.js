import { isNationWorld } from '../data/worlds.js';
import {
  DAILY_CHALLENGE_PARAM, dailyChallengeLine, dailyChallengeToday, dailyDateLabel,
  dailyEntryFor, dailyLinkDecode, dailyNumberText, dailyResultLabel, dailySquadLine
} from '../game/daily-challenge.js';
import { firstMatchIsNew, firstMatchLoad, firstMatchVeteranSignals } from '../game/first-match.js';
import { helpTipMarkup } from './help-tip.js';

const dcEsc=value=>String(value==null?'':value).replace(/[&<>"]/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[ch]));

function dcSquadList(title,roles,weapons){
  return '<div class="daily-squad"><h3>'+dcEsc(title)+'</h3><ul>'+
    dailySquadLine(roles,weapons).map(line=>'<li>'+dcEsc(line)+'</li>').join('')+'</ul></div>';
}

export function dailyEntryText(entry){
  if(!entry)return 'Todavía no lo has jugado hoy.';
  const last=entry.last||{};
  return 'Ya lo jugaste hoy: '+dailyResultLabel(last.winner)+' en '+last.rounds+' rondas, '+
    'bajas '+last.killsA+' a '+last.killsB+', puntuación '+dailyNumberText(last.score)+
    (entry.plays>1?' · mejor marca del día: '+dailyNumberText(entry.best)+' en '+entry.plays+' intentos':'')+
    '. Puedes rejugarlo para mejorar la marca; la recompensa de hoy ya está entregada y no se repite.';
}

export function dailyLinkBlockMarkup(linkState,isNew){
  if(!linkState)return '';
  if(!linkState.ok){
    return '<section class="daily-link daily-link-bad" aria-label="Enlace de reto no válido">'+
      '<h3>Enlace de reto no válido</h3>'+
      '<p>El enlace que has abierto está dañado o no es un reto de CSN, así que se ha ignorado sin tocar tu partida. El desafío de hoy sigue aquí abajo.</p></section>';
  }
  const challenge=linkState.challenge,mark=linkState.mark;
  return '<section class="daily-link" aria-label="Reto diferido de un amigo">'+
    '<span class="daily-kicker">Reto diferido · '+dcEsc(dailyDateLabel(challenge.date))+' (UTC)</span>'+
    '<h3>Marca a batir: '+dcEsc(dailyNumberText(mark.score))+' puntos</h3>'+
    '<p>'+dcEsc(dailyChallengeLine(challenge))+'. Quien te lo manda cerró con '+
      dcEsc(dailyResultLabel(mark.winner).toLowerCase())+' en '+mark.rounds+' rondas y bajas '+
      mark.killsA+' a '+mark.killsB+'. Puedes ver su repetición jugada a jugada o jugar el mismo desafío en las mismas condiciones: mismo mapa, modo, escuadras, armas y semilla. El reto diferido no da la recompensa diaria ni pisa tu registro de hoy.</p>'+
    '<div class="daily-actions">'+
      '<button class="btn primary big daily-main-btn" id="dailyLinkPlayBtn" type="button"'+(isNew?' disabled':'')+'>Jugar este reto</button>'+
      '<button class="btn big daily-btn" id="dailyReplayBtn" type="button">Ver la repetición</button>'+
    '</div>'+
    (isNew?'<p class="daily-note">Primero tu primera partida, que está preparada arriba: el reto te espera en este enlace cuando la termines.</p>':'')+
  '</section>';
}

export function dailyLinkWorldNoticeMarkup(linkState){
  if(!linkState)return '';
  if(!linkState.ok)return dailyLinkBlockMarkup(linkState,false);
  return '<section class="daily-link" aria-label="Reto diferido de Nación">'+
    '<span class="daily-kicker">Reto diferido · mundo Nación</span>'+
    '<h3>Este reto es del mundo Nación</h3>'+
    '<p>Estás en el Archivo original. Cambia al mundo Nación desde el botón de cambio de mundo y el reto te esperará en el menú, con su marca a batir de '+
    dcEsc(dailyNumberText(linkState.mark.score))+' puntos. El enlace no se ha perdido: sigue en la dirección de esta página.</p></section>';
}

export function dailyPanelMarkup(input){
  const o=input||{};
  const challenge=o.challenge;
  if(!challenge)return '';
  const entry=o.entry||null;
  const isNew=o.isNew===true;
  const help=helpTipMarkup('desafío diario','Escuadras, armas y semilla de partida vienen fijadas por la fecha, sin servidor: quien abra el juego hoy juega exactamente este desafío. Sin parte de naciones vivas y sin bonus de estrellas, para que las condiciones sean las mismas; tus armas sí suman turnos de servicio como en cualquier partida. La puntuación suma resultado, bajas, daño, supervivientes y rapidez si ganas. Es una cita, no una obligación: si hoy no juegas, no pierdes nada ni se rompe ninguna racha. El desafío cambia a las 00:00 UTC.');
  if(isNew){
    return dailyLinkBlockMarkup(o.linkState,isNew)+
    '<section class="daily-panel has-help" aria-label="Desafío diario de Nación">'+help+
    '<span class="daily-kicker">Desafío diario · '+dcEsc(dailyDateLabel(challenge.date))+' (UTC)</span>'+
    '<h2>Desafío de hoy</h2>'+
    '<p><b>Recompensa:</b> un paquete de academia al completarlo por primera vez hoy.</p>'+
    '<p class="daily-note"><b>Primero tu primera partida</b>, preparada arriba. El desafío te espera después.</p>'+
    '<div class="daily-actions"><button class="btn primary big daily-main-btn" id="dailyChallengeBtn" type="button" disabled>Jugar el desafío de hoy</button></div>'+
    '</section>';
  }
  return dailyLinkBlockMarkup(o.linkState,isNew)+
  '<section class="daily-panel has-help" aria-label="Desafío diario de Nación">'+help+
    '<span class="daily-kicker">Desafío diario · '+dcEsc(dailyDateLabel(challenge.date))+' (UTC)</span>'+
    '<h2>El desafío de hoy, igual para todo el mundo</h2>'+
    '<p class="daily-line"><b>'+dcEsc(dailyChallengeLine(challenge))+'.</b> '+
      dcEsc(challenge.restriction.desc)+' '+dcEsc(challenge.mapDesc)+'</p>'+
    '<div class="daily-squads">'+
      dcSquadList('Tu escuadra',challenge.playerRoles,challenge.playerWeapons)+
      dcSquadList('Escuadra rival de '+challenge.rivalNationName,challenge.rivalRoles,challenge.rivalWeapons)+
    '</div>'+
    '<p><b>Recompensa:</b> un paquete de academia al completarlo por primera vez hoy, ganes o pierdas.</p>'+
    '<p class="daily-state"><b>'+dcEsc(dailyEntryText(entry))+'</b></p>'+
    '<div class="daily-actions">'+
      '<button class="btn primary big daily-main-btn" id="dailyChallengeBtn" type="button">'+
        (entry?'Rejugar el desafío de hoy':'Jugar el desafío de hoy')+'</button>'+
    '</div>'+
  '</section>';
}

export function dailyResultMarkup(daily){
  const d=daily||{};
  const result=d.result||{};
  const challenge=d.challenge||{};
  let rewardLine='';
  if(d.replay){
    rewardLine='Repetición terminada: así se cerró la marca de '+dailyNumberText(d.mark?d.mark.score:result.score)+
      ' puntos. La repetición no da recompensas ni toca tu progreso.';
  }else if(d.linked&&d.mark){
    const verdict=result.score>d.mark.score?'Superas la marca de tu amigo.':
      result.score===d.mark.score?'Igualas la marca de tu amigo.':'No alcanzas la marca de tu amigo esta vez.';
    rewardLine=verdict+' Marca a batir: '+dailyNumberText(d.mark.score)+' puntos; tu puntuación: '+
      dailyNumberText(result.score)+'. El reto diferido no da la recompensa diaria.';
  }else if(d.record&&d.record.reward){
    rewardLine='Recompensa del desafío: un paquete de academia, entregado una sola vez hoy. Ábrelo en Armería, en Armas propias; no caduca.';
  }else if(d.record){
    rewardLine='Desafío rejuguado: la recompensa de hoy ya estaba entregada y no se repite. Tu mejor marca del día queda guardada.';
  }
  const heading=d.replay?'Repetición del desafío':d.linked?'Reto diferido cerrado':'Desafío diario completado';
  return '<section class="daily-result" aria-label="Tarjeta del desafío diario">'+
    '<span class="daily-kicker">'+dcEsc(heading)+' · '+dcEsc(dailyDateLabel(challenge.date))+' (UTC)</span>'+
    '<h3>'+dcEsc(dailyResultLabel(result.winner))+' · '+dcEsc(dailyNumberText(result.score))+' puntos</h3>'+
    '<p>'+dcEsc(dailyChallengeLine(challenge))+'. Rondas: '+result.rounds+' · Bajas: '+
      result.killsA+' a '+result.killsB+' · Daño: '+dcEsc(dailyNumberText(result.dmgA))+'.</p>'+
    '<p>'+dcEsc(rewardLine)+'</p>'+
    '<label class="daily-card-label" for="dailyCardText">Tarjeta para compartir</label>'+
    '<textarea class="daily-card" id="dailyCardText" rows="7" readonly>'+dcEsc(d.card||'')+'</textarea>'+
    (d.url?'<label class="daily-card-label" for="dailyLinkText">Enlace con tus jugadas codificadas</label>'+
      '<input class="daily-link-input" id="dailyLinkText" type="text" readonly value="'+dcEsc(d.url)+'"/>':'')+
    '<div class="daily-actions">'+
      '<button class="btn big daily-btn" id="dailyCopyCardBtn" type="button">Copiar tarjeta</button>'+
      (d.url?'<button class="btn big daily-btn" id="dailyCopyLinkBtn" type="button">Copiar enlace del reto</button>':'')+
    '</div>'+
    '<p class="daily-copy-status" id="dailyCopyStatus" aria-live="polite">Si copiar no funciona en tu navegador, selecciona el texto de la tarjeta o del enlace y cópialo a mano: queda visible para eso.</p>'+
  '</section>';
}

async function dcCopyText(text,field,status,okText){
  const done=message=>{if(status)status.textContent=message;};
  try{
    if(typeof navigator!=='undefined'&&navigator.clipboard&&navigator.clipboard.writeText){
      await navigator.clipboard.writeText(text);
      done(okText);
      return true;
    }
    throw new Error('sin portapapeles');
  }catch(e){
    try{
      if(field){field.focus();field.select();field.setSelectionRange(0,field.value.length);}
      if(typeof document!=='undefined'&&document.execCommand&&document.execCommand('copy')){
        done(okText);
        return true;
      }
    }catch(e2){}
    done('No se ha podido copiar automáticamente: el texto queda seleccionado y visible para copiarlo a mano.');
    return false;
  }
}

export function wireDailyResult(daily){
  const d=daily||{};
  const status=document.getElementById('dailyCopyStatus');
  const cardField=document.getElementById('dailyCardText');
  const linkField=document.getElementById('dailyLinkText');
  const cardBtn=document.getElementById('dailyCopyCardBtn');
  const linkBtn=document.getElementById('dailyCopyLinkBtn');
  if(cardBtn)cardBtn.onclick=()=>{dcCopyText(d.card||'',cardField,status,'Tarjeta copiada: pégala donde quieras.');};
  if(linkBtn)linkBtn.onclick=()=>{dcCopyText(d.url||'',linkField,status,'Enlace del reto copiado: quien lo abra verá tu marca, tu repetición y podrá jugar el mismo desafío.');};
}

export function dailyLinkStateFromLocation(search){
  try{
    const params=new URLSearchParams(search||'');
    const raw=params.get(DAILY_CHALLENGE_PARAM);
    if(raw===null)return null;
    return dailyLinkDecode(raw);
  }catch(e){
    return {ok:false,reason:'formato'};
  }
}

export function renderDailyChallengePanel(){
  const slot=document.getElementById('dailyChallengeSlot');
  if(!slot)return;
  if(!isNationWorld()){
    const linkState=dailyLinkStateFromLocation(typeof window!=='undefined'&&window.location?window.location.search:'');
    if(linkState){slot.hidden=false;slot.innerHTML=dailyLinkWorldNoticeMarkup(linkState);}
    else{slot.innerHTML='';slot.hidden=true;}
    return;
  }
  const challenge=dailyChallengeToday();
  const nationId=typeof globalThis!=='undefined'&&globalThis.myNation?globalThis.myNation.id:null;
  const isNew=firstMatchIsNew({nationId:nationId,state:firstMatchLoad(),veteran:firstMatchVeteranSignals()});
  const linkState=dailyLinkStateFromLocation(typeof window!=='undefined'&&window.location?window.location.search:'');
  slot.hidden=false;
  slot.innerHTML=dailyPanelMarkup({
    challenge:challenge,
    entry:challenge?dailyEntryFor(challenge.date):null,
    isNew:isNew,
    linkState:linkState
  });
  const playBtn=document.getElementById('dailyChallengeBtn');
  if(playBtn)playBtn.onclick=()=>{
    if(typeof window!=='undefined'&&window.__csnDailyLaunch)window.__csnDailyLaunch();
  };
  const linkPlayBtn=document.getElementById('dailyLinkPlayBtn');
  if(linkPlayBtn)linkPlayBtn.onclick=()=>{
    if(typeof window!=='undefined'&&window.__csnDailyLinkPlay)window.__csnDailyLinkPlay();
  };
  const replayBtn=document.getElementById('dailyReplayBtn');
  if(replayBtn)replayBtn.onclick=()=>{
    if(typeof window!=='undefined'&&window.__csnDailyReplay)window.__csnDailyReplay();
  };
}

export async function runDailyReplay(moves,ctx){
  const list=Array.isArray(moves)?moves:[];
  const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  const game=()=>ctx.getGame();
  const waitAi=async()=>{
    let guard=0;
    while(game()&&!game().over&&game().aiBusy&&guard<240){await sleep(250);guard++;}
  };
  for(const move of list){
    await waitAi();
    const g=game();
    if(!g||g.over)return;
    g._dailyReplayApplying=true;
    try{
      if(move.a==='end')ctx.endTurn();
      else if(move.a==='undo')ctx.undoLastMove();
      else{
        const unit=g.units.find(u=>u.team==='A'&&u.slotIndex===move.u)||null;
        if(unit&&unit.alive)ctx.selectUnit(unit);
        if(move.x==null||move.y==null){
          if(unit&&move.a==='overwatch')ctx.setOverwatch(unit);
          else if(unit&&move.a==='shield')ctx.useShield(unit);
          else if(unit&&move.a==='toolkit')ctx.useToolkit(unit);
          else if(unit&&move.a==='capture')ctx.captureTurret(unit);
          else if(unit&&(move.a==='special'||move.a==='deploy'))ctx.useSpecial(unit,null);
        }else{
          g.actionMode=move.a;
          ctx.boardTileClick({x:move.x,y:move.y});
        }
      }
    }finally{
      if(game())game()._dailyReplayApplying=false;
    }
    await sleep(650);
  }
  await waitAi();
  if(game()&&!game().over)ctx.toast('La repetición ha terminado sin cerrar la partida: las jugadas codificadas no reproducen el final en este dispositivo. La marca y las condiciones del reto siguen siendo las del enlace.');
}
