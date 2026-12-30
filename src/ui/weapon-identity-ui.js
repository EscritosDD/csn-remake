import { armaPropiaArtInfo } from '../data/armas-propias.js';
import { isNationWeaponId, weaponDisplayName, weaponTierLabelForIndex } from '../data/nation-weapons.js';
import { WEAPON_FUNCTIONS, editorialCutDecision, editorialCutEnabled, setEditorialCutEnabled, weaponFunctionForWeapon, weaponRarityFrame } from '../data/weapon-identity.js';
import { helpTipMarkup } from './help-tip.js';
const WI_REDUCED_MOTION=typeof window!=='undefined'&&!!(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches);

const wiEsc=value=>String(value==null?'':value).replace(/[&<>"]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[char]));

export function weaponFunctionTagMarkup(weaponId){
  const fn=weaponFunctionForWeapon(weaponId);
  if(!fn)return '';
  return '<span class="weapon-fn-tag" data-fn="'+wiEsc(fn.id)+'" style="--fn:'+wiEsc(fn.color)+'" title="'+wiEsc(fn.label+' · '+fn.shapeLabel)+'">'+
    '<i class="weapon-fn-swatch" aria-hidden="true"></i>'+wiEsc(fn.tag)+'</span>';
}

export function weaponFunctionLegendMarkup(){
  const detail=WEAPON_FUNCTIONS.map(fn=>fn.tag+': '+fn.label+', '+fn.shapeLabel).join('. ')+'.';
  return '<section class="weapon-fn-legend has-help" aria-label="Leyenda de función de las armas en el tablero">'+
    helpTipMarkup('color por función','En el tablero, la malla y la trazadora codifican qué amenaza es el arma; la rareza vive en el marco de metal y en el arte de la tarjeta. '+detail)+
    '<h3>Función, no rareza</h3>'+
    '<ul>'+WEAPON_FUNCTIONS.map(fn=>
      '<li data-fn="'+wiEsc(fn.id)+'"><i class="weapon-fn-swatch" style="--fn:'+wiEsc(fn.color)+'" aria-hidden="true"></i>'+
      '<b>'+wiEsc(fn.tag)+'</b></li>').join('')+
    '</ul></section>';
}

export function weaponCutMarkup(weaponId,tierIndex,reason){
  const fn=weaponFunctionForWeapon(weaponId);
  const art=armaPropiaArtInfo(weaponId,tierIndex);
  const metal=tierIndex>=15?'soberano':['bronce','plata','oro'][Math.max(0,tierIndex)%3];
  const frame=weaponRarityFrame(metal);
  return '<figure class="weapon-cut-art metal-'+wiEsc(metal)+'" style="--frame:'+wiEsc(frame.frameColor)+';--fn:'+wiEsc(fn?fn.color:'#f2ede4')+'">'+
    '<img src="'+wiEsc(art.path)+'" alt="Arte de '+wiEsc(weaponDisplayName(weaponId))+'"/>'+
    '<figcaption><span class="weapon-cut-kicker">'+wiEsc(reason==='baja-decisiva'?'Baja decisiva':'Arma suprema')+'</span>'+
    '<b>'+wiEsc(weaponDisplayName(weaponId))+'</b>'+
    '<span>'+wiEsc(weaponTierLabelForIndex(tierIndex))+(fn?' · '+wiEsc(fn.tag):'')+'</span></figcaption></figure>';
}

let cutTimer=null;

export function showWeaponCut(opts){
  const o=opts||{};
  const decision=editorialCutDecision({
    nationWeapon:isNationWeaponId(o.weaponId),
    tierIndex:o.tierIndex,
    kill:o.kill,
    enabled:o.enabled==null?editorialCutEnabled():o.enabled,
    reducedMotion:o.reducedMotion==null?WI_REDUCED_MOTION:o.reducedMotion
  });
  if(!decision.show)return decision;
  if(typeof document==='undefined')return decision;
  const host=document.getElementById('glOverlay')||document.body;
  if(!host)return decision;
  let el=document.getElementById('weaponCut');
  if(!el){
    el=document.createElement('div');
    el.id='weaponCut';
    el.className='weapon-cut';
    el.setAttribute('aria-hidden','true');
    host.appendChild(el);
  }
  el.innerHTML=weaponCutMarkup(o.weaponId,Number(o.tierIndex)||0,decision.reason);
  el.classList.remove('is-on');
  void el.offsetWidth;
  el.classList.add('is-on');
  if(cutTimer)clearTimeout(cutTimer);
  cutTimer=setTimeout(()=>{el.classList.remove('is-on');el.innerHTML='';},decision.durationMs);
  return decision;
}

export function renderWeaponCutBtn(){
  if(typeof document==='undefined')return;
  const button=document.getElementById('cutBtn');
  if(button)button.textContent='Corte de arma: '+(editorialCutEnabled()?'sí':'no');
}

export function wireWeaponCutToggle(){
  if(typeof document==='undefined')return false;
  const button=document.getElementById('cutBtn');
  if(!button||button._cutBound)return false;
  button._cutBound=true;
  renderWeaponCutBtn();
  button.onclick=()=>{
    setEditorialCutEnabled(!editorialCutEnabled());
    renderWeaponCutBtn();
  };
  return true;
}

wireWeaponCutToggle();
