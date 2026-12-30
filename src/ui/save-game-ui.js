import { NATIONS } from '../data/nations.js';
import {
  saveGameApply, saveGameCollect, saveGameExport, saveGameFlush, saveGameParse,
  saveGamePersistRequest, saveGamePersistState, saveGameReadSlots, saveGameSummary
} from '../core/save-game.js';

import { helpTipMarkup } from './help-tip.js';
import { isNationWorld } from '../data/worlds.js';

const saveGameEsc=value=>String(value==null?'':value).replace(/[&<>"]/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[ch]));

export function saveGameNationLabel(nationId){
  if(!nationId)return 'Sin nación elegida';
  const nation=NATIONS.find(entry=>entry.id===nationId);
  return nation?nation.name:'Nación desconocida ('+nationId+')';
}

export function saveGameWorldLabel(world){
  if(world==='nation')return 'Nación';
  if(world==='original')return 'Archivo original';
  return 'Selector de mundo';
}

export function saveGameDateText(iso){
  if(typeof iso!=='string'||!iso)return 'sin fecha';
  const date=new Date(iso);
  if(Number.isNaN(date.getTime()))return 'sin fecha';
  return date.toLocaleDateString('es-ES',{day:'2-digit',month:'2-digit',year:'numeric'})+
    ' a las '+date.toLocaleTimeString('es-ES',{hour:'2-digit',minute:'2-digit'});
}

export function saveGameSummaryLine(summary){
  const s=summary||{};
  const parts=[saveGameNationLabel(s.nationId),
    (s.weaponsOwned||0)+' armas en propiedad',
    (s.tiers||0)+' peldaños de arma',
    (s.packs||0)+' paquetes sin abrir',
    (s.guerraWins||0)+' victorias de Guerra'];
  return parts.join(' · ');
}

export function saveGamePersistText(state){
  if(!state||state.supported!==true){
    return 'Este navegador no ofrece almacenamiento persistente: el guardado vive en este dispositivo y puede borrarse si limpias los datos del navegador. Exporta tu partida para tener una copia tuya.';
  }
  if(state.persisted===true){
    return 'Almacenamiento persistente concedido: el navegador se compromete a no borrar el guardado por falta de espacio. Aun así, si limpias los datos del navegador se pierde: exporta tu partida para tener una copia tuya.';
  }
  return 'Almacenamiento persistente aún no concedido: el navegador podría borrar el guardado si necesita espacio o si limpias sus datos. Exporta tu partida para tener una copia tuya.';
}

export function saveGamePersistShort(text){
  const t=String(text||'');
  if(t.indexOf('persistente concedido')>=0)return 'Almacenamiento persistente: concedido. Exporta para tener tu copia.';
  if(t.indexOf('aún no concedido')>=0)return 'Almacenamiento persistente: aún no. Exporta para tener tu copia.';
  if(t.indexOf('no ofrece')>=0)return 'Sin almacenamiento persistente. Exporta para tener tu copia.';
  return t;
}
export function saveGamePanelMarkup(input){
  const o=input||{};
  return helpTipMarkup('guardado seguro','Tu progreso de los dos mundos se guarda en este navegador, con copia de seguridad interna y suma de comprobación. Sin cuenta y sin servidor: si cambias de navegador o de dispositivo, la partida solo viaja si la exportas en un fichero y la importas allí. Exportar descarga un fichero JSON con fecha. Importar comprueba primero que el fichero es un guardado de CSN íntegro y te enseña qué va a sustituir antes de tocar nada. '+(o.persistText||''))+
    '<p class="save-game-state"><b>Guardado actual:</b> '+saveGameEsc(o.summaryLine||'')+
    (o.savedAtText?'<br/><b>Última copia interna:</b> '+saveGameEsc(o.savedAtText):'')+'</p>'+
    '<p class="save-game-persist">'+saveGameEsc(saveGamePersistShort(o.persistText))+'</p>'+
    '<div class="save-game-actions">'+
    '<button class="btn primary big" id="saveExportBtn" type="button">Exportar mi partida</button>'+
    '<button class="btn big" id="saveImportBtn" type="button">Importar una partida</button>'+
    '<input id="saveImportFile" type="file" accept=".json,application/json" hidden/>'+
    '</div>'+
    '';
}

function saveGameCompareRow(label,current,incoming){
  return '<tr><th scope="row">'+saveGameEsc(label)+'</th><td>'+saveGameEsc(current)+'</td><td>'+saveGameEsc(incoming)+'</td></tr>';
}

export function saveGameConfirmMarkup(input){
  const o=input||{};
  const current=o.current||{},incoming=o.incoming||{};
  return '<div class="save-game-confirm">'+
    '<h2>Sustituir tu partida guardada</h2>'+
    '<p>El fichero es un guardado de CSN íntegro, del '+saveGameEsc(o.savedAtText||'sin fecha')+
    '. Si confirmas, tu partida actual de este navegador se sustituye entera por la del fichero y el juego se recarga. No se puede deshacer: si quieres conservar la actual, cancela y expórtala antes.</p>'+
    '<table class="save-game-table"><thead><tr><th scope="col"></th><th scope="col">Tu partida actual</th><th scope="col">La del fichero</th></tr></thead><tbody>'+
    saveGameCompareRow('Nación',current.nation,incoming.nation)+
    saveGameCompareRow('Mundo al recargar',saveGameWorldLabel(current.world),saveGameWorldLabel(incoming.world))+
    saveGameCompareRow('Armas en propiedad',current.weaponsOwned,incoming.weaponsOwned)+
    saveGameCompareRow('Peldaños de arma',current.tiers||0,incoming.tiers||0)+
    saveGameCompareRow('Paquetes sin abrir',current.packs,incoming.packs)+
    saveGameCompareRow('Victorias de Guerra',current.guerraWins,incoming.guerraWins)+
    saveGameCompareRow('Capítulos de historia',current.storyCompleted,incoming.storyCompleted)+
    (isNationWorld()?'':saveGameCompareRow('Monedas del original',current.coins==null?'sin registro':current.coins,incoming.coins==null?'sin registro':incoming.coins))+
    '</tbody></table>'+
    '<div class="result-actions save-game-actions">'+
    '<button class="btn primary big" id="saveImportConfirm" type="button">Sustituir y recargar</button>'+
    '<button class="btn big" id="saveImportCancel" type="button">Cancelar</button>'+
    '</div></div>';
}

export function saveGameRejectText(reason){
  if(reason==='integridad')return 'El fichero está dañado o modificado: su suma de comprobación no cuadra. Tu partida actual no se ha tocado.';
  if(reason==='version-futura')return 'El fichero es de una versión más nueva del juego que esta. Actualiza el juego antes de importarlo. Tu partida actual no se ha tocado.';
  if(reason==='no-es-guardado')return 'Ese fichero no es un guardado de CSN. Tu partida actual no se ha tocado.';
  if(reason==='claves-ajenas')return 'El fichero contiene datos que no pertenecen a una partida de CSN. Tu partida actual no se ha tocado.';
  return 'No se ha podido leer ese fichero como guardado de CSN. Tu partida actual no se ha tocado.';
}

function saveGameDownload(filename,text){
  const blob=new Blob([text],{type:'application/json'});
  const url=URL.createObjectURL(blob);
  const link=document.createElement('a');
  link.href=url;link.download=filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),4000);
}

export function wireSaveGameUI(ctx){
  const slot=document.getElementById('saveGameSlot');
  if(!slot)return;
  const toast=ctx&&typeof ctx.toast==='function'?ctx.toast:()=>{};
  const showModal=ctx&&typeof ctx.showModal==='function'?ctx.showModal:()=>{};
  const closeModal=ctx&&typeof ctx.closeModal==='function'?ctx.closeModal:()=>{};
  let persistState=null;
  function render(){
    const read=saveGameReadSlots();
    const summary=saveGameSummary(saveGameCollect());
    slot.innerHTML=saveGamePanelMarkup({
      summaryLine:saveGameSummaryLine(summary),
      savedAtText:read.newest?saveGameDateText(read.newest.envelope.savedAt):'',
      persistText:persistState?saveGamePersistText(persistState):'Comprobando el estado del almacenamiento…'
    });
    const exportBtn=document.getElementById('saveExportBtn');
    const importBtn=document.getElementById('saveImportBtn');
    const fileInput=document.getElementById('saveImportFile');
    if(exportBtn)exportBtn.addEventListener('click',()=>{
      saveGameFlush();
      const exported=saveGameExport();
      saveGameDownload(exported.filename,exported.text);
      toast('Partida exportada: '+exported.filename);
      saveGamePersistRequest().then(state=>{persistState=state;render();}).catch(()=>{});
    });
    if(importBtn&&fileInput)importBtn.addEventListener('click',()=>fileInput.click());
    if(fileInput)fileInput.addEventListener('change',()=>{
      const file=fileInput.files&&fileInput.files[0];
      fileInput.value='';
      if(!file)return;
      file.text().then(text=>{
        const parsed=saveGameParse(text);
        if(!parsed.ok){
          showModal('<div class="save-game-confirm"><h2>Importación rechazada</h2><p>'+
            saveGameEsc(saveGameRejectText(parsed.reason))+'</p>'+
            '<div class="result-actions save-game-actions"><button class="btn primary big" id="saveImportClose" type="button">Entendido</button></div></div>');
          const closeBtn=document.getElementById('saveImportClose');
          if(closeBtn)closeBtn.addEventListener('click',closeModal);
          return;
        }
        const current=saveGameSummary(saveGameCollect());
        const incoming=saveGameSummary(parsed.envelope.data);
        showModal(saveGameConfirmMarkup({
          current:Object.assign({},current,{nation:saveGameNationLabel(current.nationId)}),
          incoming:Object.assign({},incoming,{nation:saveGameNationLabel(incoming.nationId)}),
          savedAtText:saveGameDateText(parsed.envelope.savedAt)
        }));
        const cancelBtn=document.getElementById('saveImportCancel');
        if(cancelBtn)cancelBtn.addEventListener('click',closeModal);
        const confirmBtn=document.getElementById('saveImportConfirm');
        if(confirmBtn)confirmBtn.addEventListener('click',()=>{
          const applied=saveGameApply(undefined,parsed.envelope);
          if(!applied.ok){
            showModal('<div class="save-game-confirm"><h2>Importación rechazada</h2><p>'+
              saveGameEsc(saveGameRejectText(applied.reason))+'</p>'+
              '<div class="result-actions save-game-actions"><button class="btn primary big" id="saveImportClose" type="button">Entendido</button></div></div>');
            const closeBtn=document.getElementById('saveImportClose');
            if(closeBtn)closeBtn.addEventListener('click',closeModal);
            return;
          }
          toast('Partida importada. Recargando el juego…');
          setTimeout(()=>window.location.reload(),600);
        });
      }).catch(()=>{
        showModal('<div class="save-game-confirm"><h2>Importación rechazada</h2><p>'+
          saveGameEsc(saveGameRejectText('formato'))+'</p>'+
          '<div class="result-actions save-game-actions"><button class="btn primary big" id="saveImportClose" type="button">Entendido</button></div></div>');
        const closeBtn=document.getElementById('saveImportClose');
        if(closeBtn)closeBtn.addEventListener('click',closeModal);
      });
    });
  }
  render();
  saveGamePersistState().then(state=>{persistState=state;render();}).catch(()=>{});
  window.addEventListener('pagehide',()=>{saveGameFlush();});
  document.addEventListener('visibilitychange',()=>{
    if(document.visibilityState==='hidden')saveGameFlush();
    else render();
  });
}
