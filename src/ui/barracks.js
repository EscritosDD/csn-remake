import { getWorldMode, isNationWorld, WORLD_ORIGINAL } from '../data/worlds.js';
import { weaponDisplayName } from '../data/nation-weapons.js';
import { kitText } from '../data/nation-kit.js';
import { CSN_WEAPONS } from '../data/weapons-csn.js';
import { ARMAS_PROPIAS, armasPropiasForRole } from '../data/armas-propias.js';
import { BODIES, ROLES } from '../data/roles.js';
import { WEAPONS } from '../data/weapons.js';
import { ORIG_CAST, PATTERN_CAST } from '../data/cast.js';
import { lsGet, lsSet } from '../core-and-audio.js';
import { CAST_BODIES, CHAR_PREFS, charsForRole, loadChars, setCHAR_PREFS } from '../game/chars.js';
import { rolePortraitURL, showScreen } from './ui-shell.js';
import { ABILITY_CATALOG, ABILITY_IMPL, CLASS_LABEL } from './abilities.js';
import { setArsSection } from './arsenal.js';
import { helpTipMarkup } from './help-tip.js';
import { renderNationTeam } from './nation-team.js';

export const COINS_KEY='radsoldiers_coins';

export function armTab(which){
  setArsSection(which==='habilidades'?'abilities':'weapons');
}

export function renderAbilityCatalog(){
  const el=document.getElementById('abilityCatalog');if(!el)return;
  if(isNationWorld()){el.innerHTML='';return;}
  el.innerHTML=ABILITY_CATALOG.map(a=>{
    const imp=ABILITY_IMPL[a.f];
    return '<div class="ab-card'+(imp?' on':'')+'"><img src="assets/ui/ability/'+a.f+'.png" alt=""/><b>'+a.n+'</b><small>'+(imp?('en juego · '+imp):'pendiente')+'</small></div>';
  }).join('');
}

export function renderBarracks(){
  const el=document.getElementById('barrContent'),nt=document.getElementById('barrNation');
  if(!el)return;
  if(isNationWorld()){
    if(nt)nt.textContent='';
    renderNationTeam(el);
    return;
  }
  const originalWorld=getWorldMode()===WORLD_ORIGINAL;
  if(nt)nt.innerHTML=originalWorld
    ?(myNation?('<b>'+myNation.name+'</b>'+(myNation.pers?' · '+myNation.pers.name:'')+' · Monedas: '+coinsGet()+' · skins: Estándar, Camuflaje, Clase y Nación'):('Sin nación elegida · Monedas: '+coinsGet()))
    :(myNation?('<b>'+myNation.name+'</b>'+(myNation.pers?' · '+myNation.pers.name:'')+' · 7 tropas patrón · 105 armas propias'):'Sin nación elegida · 7 tropas patrón · 105 armas propias');
  const roles=Object.keys(ROLES);
  const original=getWorldMode()===WORLD_ORIGINAL;
  const castCount=original?ORIG_CAST.filter(c=>c.play).length:PATTERN_CAST.length;
  const weaponEntries=Object.entries(WEAPONS).filter(([name])=>!CSN_WEAPONS[name]);
  const catOrder=[];const byCat={};
  if(original){
    weaponEntries.forEach(([name,w])=>{if(!byCat[w.cat]){byCat[w.cat]=[];catOrder.push(w.cat);}byCat[w.cat].push(name+' ('+w.dmg+'/'+w.rng+')');});
  }else{
    roles.forEach(role=>{catOrder.push(role);byCat[role]=armasPropiasForRole(role).map(weapon=>weapon.name+' ('+weapon.dmg+'/'+weapon.rng+')');});
  }
  const weaponCount=original?weaponEntries.length:ARMAS_PROPIAS.length;
  setCHAR_PREFS(loadChars());
  /* Héroe: un solo personaje grande y centrado (el del rol elegido),
     como el Barracks del original. Los botones circulares cambian el rol;
     la rejilla de abajo es el selector compacto. */
  const heroRole=(window.__csnBarracksHero&&roles.includes(window.__csnBarracksHero))?window.__csnBarracksHero:roles[0];
  const heroBody=BODIES[ROLES[heroRole].body];
  const heroOpts=charsForRole(heroRole);
  const heroCur=(CHAR_PREFS[heroRole]||(heroOpts[0]&&heroOpts[0].name)||'');
  const hero=heroOpts.find(o=>o.name===heroCur)||heroOpts[0];
  const heroWeapon=hero?(hero.defaultWeapon||hero.weapon||''):'';
  const heroBtns=roles.map(r=>'<button type="button" class="barrack-hero-btn'+(r===heroRole?' on':'')+'" data-herorole="'+r+'" aria-label="'+r+'" aria-pressed="'+(r===heroRole)+'" title="'+r+'">'+r.slice(0,1)+'</button>').join('');
  const heroHTML=hero?('<section class="panel barrack-hero"><div class="barrack-hero-top"><span class="tag">Cuartel</span>'+(original?'<span class="barrack-hero-coins">Monedas: '+coinsGet()+'</span>':'<span class="barrack-hero-coins">Cuerpo patrón Tripo</span>')+'</div><img class="barrack-hero-portrait" src="'+(rolePortraitURL(heroRole,hero)||'')+'" alt="Retrato de '+hero.name+'"/><h2 class="barrack-hero-name">'+hero.name+'</h2><p class="sub barrack-hero-role">'+heroRole+' · '+heroBody.name+' · '+(heroWeapon?weaponDisplayName(heroWeapon):'sin arma')+(original?'':' · representación compartida en testeo')+'</p><p class="sub tiny barrack-hero-special">'+ROLES[heroRole].special+'</p><div class="barrack-hero-btns" role="group" aria-label="Elegir rol">'+heroBtns+'</div></section>'):'';
  /* Tropas: selector compacto por rol (rejilla de tarjetas). */
  const troops=roles.map(r=>{
    const body=BODIES[ROLES[r].body];
    const opts=charsForRole(r);
    const cur=(CHAR_PREFS[r]||(opts[0]&&opts[0].name)||'');
    const current=opts.find(o=>o.name===cur)||opts[0];
    const sel=original?'<select data-charrole="'+r+'" class="barrack-sel">'+opts.map(o=>'<option'+(o.name===cur?' selected':'')+'>'+o.name+'</option>').join('')+'</select>':'<p class="sub" style="margin:4px 0 0"><b>'+(current?current.name:r+' patrón')+'</b> · cuerpo patrón Tripo</p>';
    return '<div class="panel barrack-card"><img class="barrack-portrait" src="'+(rolePortraitURL(r,current)||'')+'" alt="Retrato de '+r+'"/><div class="barrack-info"><h3>'+r+'</h3><p class="sub" style="margin:0">'+body.name+(original?'':' · patrón Tripo')+' · '+(original?ROLES[r].weapons.filter(name=>!CSN_WEAPONS[name]).length:armasPropiasForRole(r).length)+' armas</p>'+sel+(original?'<p class="sub tiny">'+ROLES[r].special+'</p>':'')+'</div></div>';
  }).join('');
  const cast=original?CAST_BODIES().map(body=>{
    const list=ORIG_CAST.filter(c=>c.body===body);
    if(!list.length)return '';
    return '<h3 style="margin:12px 0 4px;font-size:18px">'+(CLASS_LABEL[body]||body)+' <span class="sub" style="font-size:18px">· '+list.length+'</span></h3><div class="grid3">'+
      list.map(c=>'<div class="panel has-help" style="'+(c.play?'border-color:var(--amber)':'opacity:.75')+'">'+(c.bio?helpTipMarkup('personaje: '+c.name,c.bio):'')+'<b style="font-size:18px">'+c.name+'</b><p class="sub" style="margin:2px 0 0;font-size:18px">'+c.body+' · '+c.outfit+'</p>'+(c.play?'<span class="tag amber" style="margin-top:4px">jugable · '+c.role+'</span>':'<span class="tag" style="margin-top:4px">pendiente</span>')+'</div>').join('')+
      '</div>';
  }).join(''):roles.map(role=>{
    const list=PATTERN_CAST.filter(c=>c.role===role);
    return '<h3 style="margin:12px 0 4px;font-size:18px">'+role+' <span class="sub" style="font-size:18px">· '+list.length+'</span></h3><div class="grid3">'+
      list.map(c=>'<div class="panel has-help" style="border-color:var(--amber)">'+(c.bio?helpTipMarkup('personaje: '+c.name,c.bio):'')+'<b style="font-size:18px">'+c.name+'</b><p class="sub" style="margin:2px 0 0;font-size:18px">Cuerpo patrón Tripo · '+c.outfit+' · '+weaponDisplayName(c.weapon)+'</p><span class="tag amber" style="margin-top:4px">jugable · '+c.role+' · propio</span></div>').join('')+
      '</div>';
  }).join('');
  el.innerHTML=
    heroHTML+
    '<div class="panel has-help" style="margin-top:12px">'+helpTipMarkup('tus tropas',original
      ?'Un personaje por rol. El retrato es el modelo del juego con su uniforme. Desbloqueos: skins Estándar, Camuflaje, Clase y Nación, ninguna con pasivas. Monedas: '+coinsGet()+' (25 por victoria contra la IA; ya no mejoran armas). Armas: todas disponibles al configurar la partida.'
      :'Siete tropas patrón, una por rol. En testeo todas comparten el cuerpo patrón Tripo y la Antimaterial Barrett M82-Air; el rol y el bando se leen por el rótulo y el color. El arma equipada manda en daño, alcance y coste, y su nivel sube con turnos activos y las estrellas con tecnologías duplicadas de paquetes ganados jugando, en la Armería.')+'<h2>Tus tropas</h2><div class="barrack-grid">'+troops+'</div></div>'+
    '<details class="more" style="margin-top:12px"><summary>Reparto completo · '+castCount+' personajes</summary>'+cast+'</details>'+
    '<details class="more" style="margin-top:12px"><summary>Arsenal · '+weaponCount+' armas '+(original?'por categoría':'propias por rol')+'</summary>'+
      catOrder.map(c=>'<p class="sub" style="margin:6px 0 0"><b>'+c+'</b>: '+byCat[c].join(' · ')+'</p>').join('')+
    '</details>'+
    '';
  el.querySelectorAll('[data-herorole]').forEach(btn=>btn.addEventListener('click',()=>{window.__csnBarracksHero=btn.getAttribute('data-herorole');renderBarracks();}));
}

export function openBarracks(){renderBarracks();showScreen('scr-barracks');}

export function coinsGet(){return Math.max(0,parseInt(lsGet(COINS_KEY)||'500',10)||0);}

export function coinsSet(n){lsSet(COINS_KEY,String(Math.max(0,n)));const t=document.getElementById('coinsTag');if(t)t.textContent='Monedas: '+coinsGet();}
