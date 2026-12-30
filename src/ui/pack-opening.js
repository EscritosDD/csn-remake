import { ARMAS_PROPIAS_BY_ID, armaPropiaArtInfo } from '../data/armas-propias.js';
import {
  PACK_PITY_LIMIT, PACK_TYPES, packCounts, packOdds, packOpen, packResolveChoice,
  weaponCollectionSummary, weaponProgressInfo, weaponProgressLoad
} from '../game/weapon-progress.js';
import { closeModal, showModal } from '../game/turn.js';
import { weaponFunctionTagMarkup } from './weapon-identity-ui.js';
import { helpTipMarkup } from './help-tip.js';

const packEsc=value=>String(value==null?'':value).replace(/[&<>"]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[char]));
const packPct=value=>(value*100).toFixed(2).replace('.',',')+' %';
let packFlow=null;

function packNation(){
  return typeof globalThis!=='undefined'&&globalThis.myNation?globalThis.myNation:null;
}
function packFlagStripes(nation){
  const colors=nation&&Array.isArray(nation.colors)?nation.colors:['#7a2230','#c9a227','#8a9a5b'];
  const dir=nation&&nation.dir==='v'?'90deg':'180deg';
  const stops=colors.map((color,i)=>color+' '+(i*100/colors.length)+'% '+((i+1)*100/colors.length)+'%').join(',');
  return '<span class="pack-flag" style="background:linear-gradient('+dir+','+stops+')" aria-hidden="true"></span>';
}
export function packOddsMarkup(type){
  const odds=packOdds(type);
  if(!odds)return '';
  return '<div class="pack-odds"><h4>Probabilidades de cada tecnología</h4><ul>'+
    '<li>Rol: cada uno de los 7 roles, '+packPct(1/7)+'.</li>'+
    '<li>Principal: '+packPct(odds.principal)+' · cada arma principal, '+packPct(odds.perPrincipalWeapon)+'.</li>'+
    '<li>Alternativa especial: '+packPct(odds.alternativa)+' · cada arma alternativa, '+packPct(odds.perAlternativaWeapon)+'.</li>'+
    '<li>Si salen '+(PACK_PITY_LIMIT-1)+' tecnologías seguidas sin arma nueva, la siguiente garantiza un arma que aún no tienes, elegida al azar entre las que faltan.</li>'+
    '<li>Arma nueva: se registra en tu colección. Duplicada: eleva un peldaño de metal, y de estrella al completar el metal. Si ya está en 5★ Soberano, eliges a qué arma del mismo rol pasa la tecnología.</li>'+
    '</ul></div>';
}
function packOddsCompactMarkup(type){
  const odds=packOdds(type);
  if(!odds)return '';
  return '<ul class="pack-odds-compact">'+
    '<li>Principal <b>'+packPct(odds.principal)+'</b> · cada una '+packPct(odds.perPrincipalWeapon)+'</li>'+
    '<li>Alternativa <b>'+packPct(odds.alternativa)+'</b> · cada una '+packPct(odds.perAlternativaWeapon)+'</li>'+
    '</ul>';
}
export function packPanelMarkup(){
  const summary=weaponCollectionSummary();
  const counts=summary.packs;
  const nation=packNation();
  const pityText=summary.owned>=summary.total
    ?'Colección completa'
    :'Garantía de nueva: '+summary.pity+'/'+(PACK_PITY_LIMIT-1)+
      (summary.pity>=PACK_PITY_LIMIT-1?' · la siguiente es nueva':'');
  const pending=summary.pending
    ?'<div class="pack-pending"><p>Una tecnología espera tu elección. No se ha perdido.</p>'+
      '<button type="button" class="btn primary pack-main-btn" data-pack-resume>Retomar la elección</button></div>'
    :'';
  const packCard=type=>{
    const pack=PACK_TYPES[type];
    return '<article class="pack-card pack-card-'+type+'">'+packFlagStripes(nation)+
      '<div class="pack-card-body"><h3>'+packEsc(pack.name)+'</h3>'+
      '<p class="pack-count">Disponibles: <b>'+counts[type]+'</b> · '+
      (type==='guerra'?'2 tecnologías':'1 tecnología')+'</p>'+
      packOddsCompactMarkup(type)+
      '<button type="button" class="btn primary pack-main-btn" data-pack-open="'+type+'" aria-label="Abrir '+packEsc(pack.name.toLowerCase())+'"'+
      (counts[type]<=0||summary.pending?' disabled':'')+'>Abrir paquete</button>'+
      '</div></article>';
  };
  return '<section class="pack-panel" style="grid-column:1/-1" aria-label="Paquetes de tecnologías">'+
    '<header class="pack-panel-head has-help">'+helpTipMarkup('paquetes','Victoria en Nación contra la IA: 1 paquete de academia. Victoria en Guerra de Naciones: 1 paquete de Guerra. Primera partida completada de cada día: 1 paquete de academia por racha, y 1 de Guerra al llegar a 7 días seguidos. El desafío diario y la historia dan sus paquetes propios anunciados y no suman además el genérico de victoria ni el de racha. Sin compra posible: los paquetes solo se ganan en partida. Cada tecnología elige rol al azar entre los 7 y después principal o alternativa con las probabilidades de su tarjeta. Arma nueva: se registra en tu colección. Duplicada: eleva un peldaño de metal, y de estrella al completar el metal. Si ya está en Suprema, eliges a qué arma del mismo rol pasa la tecnología. Si salen '+(PACK_PITY_LIMIT-1)+' tecnologías seguidas sin arma nueva, la siguiente garantiza un arma que aún no tienes.')+
    '<h3>Paquetes</h3>'+
    '<p class="pack-summary">Racha <b>'+summary.streak+' '+(summary.streak===1?'día':'días')+'</b> · '+packEsc(pityText)+'</p></header>'+
    '<p class="pack-odds-head">Probabilidades de cada tecnología · rol al azar, '+packPct(1/7)+' cada uno</p>'+
    pending+
    '<div class="pack-cards">'+packCard('academia')+packCard('guerra')+'</div></section>';
}
function packSealedMarkup(type){
  const pack=PACK_TYPES[type];
  const nation=packNation();
  const counts=packCounts();
  return '<section class="pack-ritual has-help" aria-label="Sobre sellado">'+
    helpTipMarkup('sobre sellado','Te quedan '+counts[type]+' sobres de este tipo, incluido este. Nada caduca y no hay prisa: puedes cerrarlo y abrirlo cuando quieras.')+
    '<p class="pack-kicker">Sobre sellado de la academia</p>'+
    '<div class="pack-envelope">'+packFlagStripes(nation)+
    '<span class="pack-seal" aria-hidden="true">'+packEsc(nation?nation.emblem:'★')+'</span>'+
    '<h2>'+packEsc(pack.name)+'</h2>'+
    '<p>'+(nation?'Sello de '+packEsc(nation.name)+' · ':'')+
    (pack.draws===2?'Dos tecnologías dentro':'Una tecnología dentro')+'</p></div>'+
    packOddsMarkup(type)+
    '<div class="pack-actions"><button type="button" class="btn primary pack-main-btn" id="packTear">Rasgar el sobre</button>'+
    '<button type="button" class="btn ghost pack-btn" id="packLater">Ahora no</button></div></section>';
}
function packSignalMarkup(result,index,total){
  const metalLabel=result.tierLabelAfter;
  const kind=result.slot==='Alternativa'?'Tecnología alternativa especial':'Tecnología principal';
  return '<section class="pack-ritual pack-signal has-help metal-'+packEsc(result.metalAfter)+'" aria-label="Señal de rareza">'+
    helpTipMarkup('señal de rareza','El metal se ve antes que el nombre, como en la academia. La tecnología ya está guardada en tu colección aunque cierres ahora.')+
    '<p class="pack-kicker">Señal del sobre · tecnología '+(index+1)+' de '+total+'</p>'+
    '<div class="pack-metal-band"><span>Metal</span><b>'+packEsc(metalLabel)+'</b></div>'+
    '<p class="pack-signal-kind">'+packEsc(kind)+' · rol '+packEsc(result.role)+'</p>'+
    '<div class="pack-actions"><button type="button" class="btn primary pack-main-btn" id="packReveal">Ver la tecnología</button></div></section>';
}
function packNextLoopMarkup(result){
  const summary=weaponCollectionSummary();
  const role=summary.roles.find(r=>r.role===result.role);
  const info=weaponProgressInfo(result.weaponId);
  const missing=role?role.total-role.owned:0;
  const tierText=result.tierAfter>=15
    ?result.name+' está en el peldaño supremo, 5★ Soberano.'
    :'A '+result.name+' le '+(15-result.tierAfter===1?'falta 1 duplicada':'faltan '+(15-result.tierAfter)+' duplicadas')+
      ' para 5★ Soberano; la próxima la lleva a '+(result.tierAfter+1)+'/16.';
  const roleText=missing>0
    ?'Rol '+result.role+': '+role.owned+' de '+role.total+' registradas; faltan '+missing+'.'
    :'Rol '+result.role+' completo: '+role.total+' de '+role.total+' registradas.';
  const levelText=info.xpToNext===null
    ?'Nivel '+info.level+' máximo · '+info.title+'.'
    :'Nivel '+info.level+' · '+info.title+'; faltan '+info.xpToNext+' turnos de servicio para el nivel '+(info.level+1)+'.';
  return '<div class="pack-next"><h4>Siguiente paso</h4><p>'+packEsc(roleText)+'</p><p>'+
    packEsc(tierText)+'</p><p>'+packEsc(levelText)+'</p></div>';
}
export function packRevealMarkup(result,index,total){
  const weapon=ARMAS_PROPIAS_BY_ID[result.weaponId];
  const artAfter=armaPropiaArtInfo(result.weaponId,result.tierAfter);
  const artBefore=armaPropiaArtInfo(result.weaponId,result.tierBefore);
  const headline=result.kind==='nueva'?'Tecnología nueva registrada'
    :result.kind==='maxima-xp'?'Arma al máximo: reserva de servicio'
    :result.starUp?'Duplicada: sube de estrella':'Duplicada: sube de metal';
  const detail=result.kind==='nueva'
    ?'Entra en tu colección en '+result.tierLabelAfter+'. La próxima copia que salga la elevará un peldaño.'
    :result.kind==='maxima-xp'
      ?'Ya estaba en 5★ Soberano y todo su rol también: la tecnología se convierte en 25 turnos de servicio de nivel.'
      :'De '+result.tierLabelBefore+' a '+result.tierLabelAfter+
        (result.convertedFrom?' · tecnología traspasada desde un arma ya al máximo.':'.');
  const art=result.kind==='duplicada'
    ?'<div class="pack-before-after"><figure><img src="'+packEsc(artBefore.path)+'" alt="Arte anterior de '+packEsc(result.name)+'"/>'+
      '<figcaption>Antes · '+packEsc(result.tierLabelBefore)+'</figcaption></figure>'+
      '<span class="pack-arrow" aria-hidden="true">→</span>'+
      '<figure><img src="'+packEsc(artAfter.path)+'" alt="Arte nuevo de '+packEsc(result.name)+'"/>'+
      '<figcaption>Después · '+packEsc(result.tierLabelAfter)+'</figcaption></figure></div>'
    :'<figure class="pack-art"><img src="'+packEsc(artAfter.path)+'" alt="Arte de '+packEsc(result.name)+'"/>'+
      '<figcaption>'+packEsc(result.tierLabelAfter)+(artAfter.hasTierArt?'':' · arte estándar')+'</figcaption></figure>';
  const last=index>=total-1;
  return '<section class="pack-ritual pack-reveal metal-'+packEsc(result.metalAfter)+'" aria-label="Tecnología revelada">'+
    '<p class="pack-kicker">'+packEsc(headline)+' · tecnología '+(index+1)+' de '+total+'</p>'+
    '<h2>'+packEsc(result.name)+'</h2>'+weaponFunctionTagMarkup(result.weaponId)+
    '<p class="pack-reveal-meta">'+packEsc(result.role)+' · '+packEsc(result.slot)+' · '+packEsc(weapon?weapon.cat:result.cat)+
    ' · <b>'+packEsc(result.tierLabelAfter)+'</b></p>'+art+
    '<p class="pack-detail">'+packEsc(detail)+'</p>'+
    (result.pityDraw?'<p class="pack-note">Arma nueva garantizada por la regla de las '+PACK_PITY_LIMIT+' tecnologías.</p>':'')+
    packNextLoopMarkup(result)+
    '<div class="pack-actions"><button type="button" class="btn primary pack-main-btn" id="packNext">'+
    (last?'Cerrar y volver a la colección':'Siguiente tecnología')+'</button></div></section>';
}
function packChoiceMarkup(pending){
  const from=ARMAS_PROPIAS_BY_ID[pending.from];
  const options=pending.options.map(id=>{
    const weapon=ARMAS_PROPIAS_BY_ID[id];
    const info=weaponProgressInfo(id);
    const art=armaPropiaArtInfo(id,info.tierIndex);
    return '<button type="button" class="pack-choice" data-pack-choice="'+packEsc(id)+'">'+
      '<img src="'+packEsc(art.thumbPath)+'" alt="Arte de '+packEsc(weapon.name)+'" loading="lazy" decoding="async"/>'+
      '<b>'+packEsc(weapon.name)+'</b><span>'+packEsc(weapon.slot)+' · '+
      (info.owned?packEsc(info.tierLabel):'sin registrar')+'</span>'+
      '<span>'+(info.owned?'La duplicada la eleva un peldaño':'Se registra como arma nueva')+'</span></button>';
  }).join('');
  return '<section class="pack-ritual" aria-label="Elección de tecnología">'+
    '<p class="pack-kicker">Duplicada de un arma al máximo</p>'+
    '<h2>'+packEsc(from?from.name:'Arma')+' ya es 5★ Soberano</h2>'+
    '<p class="pack-detail">La tecnología no se pierde: elige a qué arma de '+
    packEsc(from?from.role:'su rol')+' pasa. La elección queda guardada aunque cierres y vuelvas luego.</p>'+
    '<div class="pack-choices">'+options+'</div></section>';
}
function packFinish(){
  const done=packFlow&&packFlow.onDone;
  packFlow=null;
  closeModal();
  if(done)done();
}
function packShowSignal(){
  const result=packFlow.results[packFlow.index];
  showModal(packSignalMarkup(result,packFlow.index,packFlow.results.length));
  const button=document.getElementById('packReveal');
  if(button)button.onclick=packShowReveal;
}
function packShowReveal(){
  const result=packFlow.results[packFlow.index];
  showModal(packRevealMarkup(result,packFlow.index,packFlow.results.length));
  const button=document.getElementById('packNext');
  if(!button)return;
  button.onclick=()=>{
    if(packFlow.index<packFlow.results.length-1){
      packFlow.index++;
      packShowSignal();
    }else if(packFlow.pending){
      packShowChoice();
    }else packFinish();
  };
}
function packShowChoice(){
  const pending=weaponProgressLoad().pending||packFlow.pending;
  if(!pending){packFinish();return;}
  packFlow.pending=pending;
  showModal(packChoiceMarkup(pending));
  document.querySelectorAll('[data-pack-choice]').forEach(button=>{
    button.onclick=()=>{
      const before=packFlow.results.length;
      const resolved=packResolveChoice(button.dataset.packChoice);
      if(!resolved.ok)return;
      packFlow.results=resolved.results;
      packFlow.pending=resolved.pending;
      packFlow.index=before;
      packShowSignal();
    };
  });
}
export function openPackFlow(type,onDone){
  const state=weaponProgressLoad();
  packFlow={type:type,results:[],index:0,pending:state.pending,onDone:onDone||null};
  if(state.pending){packShowChoice();return true;}
  if(!PACK_TYPES[type]||state.packs[type]<=0){packFlow=null;return false;}
  showModal(packSealedMarkup(type));
  const later=document.getElementById('packLater');
  if(later)later.onclick=packFinish;
  const tear=document.getElementById('packTear');
  if(tear)tear.onclick=()=>{
    const opened=packOpen(type);
    if(!opened.ok){packFinish();return;}
    packFlow.results=opened.results;
    packFlow.pending=opened.pending;
    packFlow.index=0;
    if(opened.results.length)packShowSignal();
    else packShowChoice();
  };
  return true;
}
export function resumePackFlow(onDone){
  const state=weaponProgressLoad();
  if(!state.pending)return false;
  packFlow={type:state.pending.type,results:state.pending.results||[],index:0,
    pending:state.pending,onDone:onDone||null};
  packShowChoice();
  return true;
}
