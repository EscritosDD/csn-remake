import { getWorldMode, WORLD_ORIGINAL } from '../data/worlds.js';
import { CSN_WEAPONS } from '../data/weapons-csn.js';
import { ARMAS_PROPIAS, armasPropiasForRole } from '../data/armas-propias.js';
import { BODIES, ROLES } from '../data/roles.js';
import { WEAPONS } from '../data/weapons.js';
import { ORIG_CAST, OWN_CAST, PATTERN_CAST } from '../data/cast.js';
import { lsGet, lsSet } from '../core-and-audio.js';
import { CAST_BODIES, CHAR_PREFS, charsForRole, loadChars, setCHAR_PREFS } from '../game/chars.js';
import { rolePortraitURL, showScreen } from './ui-shell.js';
import { ABILITY_CATALOG, ABILITY_IMPL, CLASS_LABEL } from './abilities.js';
import { setArsSection } from './arsenal.js';

export const COINS_KEY='radsoldiers_coins';

export function armTab(which){
  setArsSection(which==='habilidades'?'abilities':'weapons');
}

export function renderAbilityCatalog(){
  const el=document.getElementById('abilityCatalog');if(!el)return;
  el.innerHTML=ABILITY_CATALOG.map(a=>{
    const imp=ABILITY_IMPL[a.f];
    return '<div class="ab-card'+(imp?' on':'')+'"><img src="assets/ui/ability/'+a.f+'.png" alt=""/><b>'+a.n+'</b><small>'+(imp?('en juego · '+imp):'pendiente')+'</small></div>';
  }).join('');
}

export function renderBarracks(){
  const el=document.getElementById('barrContent'),nt=document.getElementById('barrNation');
  if(!el)return;
  if(nt)nt.innerHTML=myNation?('<b>'+myNation.name+'</b>'+(myNation.pers?' · '+myNation.pers.name:'')+' · Monedas: '+coinsGet()+' · skins: Estándar, Camuflaje, Clase y Nación'):('Sin nación elegida · Monedas: '+coinsGet());
  const roles=Object.keys(ROLES);
  const original=getWorldMode()===WORLD_ORIGINAL;
  const castCount=original?ORIG_CAST.filter(c=>c.play).length:(OWN_CAST.length+PATTERN_CAST.length);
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
  const heroBtns=roles.map(r=>'<button type="button" class="barrack-hero-btn'+(r===heroRole?' on':'')+'" data-herorole="'+r+'" aria-label="'+r+'" title="'+r+'">'+r.slice(0,1)+'</button>').join('');
  const heroHTML=hero?('<section class="panel barrack-hero"><div class="barrack-hero-top"><span class="tag">Cuartel</span><span class="barrack-hero-coins">Monedas: '+coinsGet()+'</span></div><img class="barrack-hero-portrait" src="'+(rolePortraitURL(heroRole,hero)||'assets/ui/retrato_capitan.png')+'" alt="Retrato de '+hero.name+'"/><h2 class="barrack-hero-name">'+hero.name+'</h2><p class="sub barrack-hero-role">'+heroRole+' · '+heroBody.name+' · '+(heroWeapon||'sin arma')+'</p><p class="sub tiny barrack-hero-special">'+ROLES[heroRole].special+'</p><div class="barrack-hero-btns" role="group" aria-label="Elegir rol">'+heroBtns+'</div></section>'):'';
  /* Tropas: selector compacto por rol (rejilla de tarjetas). */
  const troops=roles.map(r=>{
    const body=BODIES[ROLES[r].body];
    const opts=charsForRole(r);
    const cur=(CHAR_PREFS[r]||(opts[0]&&opts[0].name)||'');
    const current=opts.find(o=>o.name===cur)||opts[0];
    const sel='<select data-charrole="'+r+'" class="barrack-sel">'+opts.map(o=>'<option'+(o.name===cur?' selected':'')+'>'+o.name+'</option>').join('')+'</select>';
    return '<div class="panel barrack-card"><img class="barrack-portrait" src="'+(rolePortraitURL(r,current)||'assets/ui/retrato_capitan.png')+'" alt="Retrato de '+r+'"/><div class="barrack-info"><h3>'+r+'</h3><p class="sub" style="margin:0">'+body.name+' · '+(original?ROLES[r].weapons.filter(name=>!CSN_WEAPONS[name]).length:armasPropiasForRole(r).length)+' armas</p>'+sel+'<p class="sub tiny">'+ROLES[r].special+'</p></div></div>';
  }).join('');
  const cast=CAST_BODIES().map(body=>{
    const source=original?ORIG_CAST:PATTERN_CAST.concat(OWN_CAST);
    const list=source.filter(c=>c.body===body);
    if(!list.length)return '';
    return '<h3 style="margin:12px 0 4px;font-size:18px">'+(CLASS_LABEL[body]||body)+' <span class="sub" style="font-size:18px">· '+list.length+'</span></h3><div class="grid3">'+
      list.map(c=>'<div class="panel" style="'+(c.play?'border-color:var(--amber)':'opacity:.75')+'"><b style="font-size:18px">'+(c.own?'★ ':'')+c.name+'</b><p class="sub" style="margin:2px 0 0;font-size:18px">'+c.body+' · '+c.outfit+'</p>'+(c.bio?'<p class="sub" style="margin:3px 0 0;font-size:18px;opacity:.9">'+c.bio+'</p>':'')+(c.play?'<span class="tag amber" style="margin-top:4px">jugable · '+c.role+(c.own?' · propio':'')+'</span>':'<span class="tag" style="margin-top:4px">pendiente</span>')+'</div>').join('')+
      '</div>';
  }).join('');
  el.innerHTML=
    heroHTML+
    '<div class="panel" style="margin-top:12px"><h2>Tus tropas</h2><p class="sub" style="margin:0 0 6px">Un personaje por rol. El retrato es el modelo del juego con su uniforme.</p>'+(original?'':'<p class="sub" style="margin:0 0 6px">El francotirador ya tiene cuerpo patrón propio; el resto de roles usa representación genérica provisional hasta su modelo definitivo.</p>')+'<div class="barrack-grid">'+troops+'</div></div>'+
    '<details class="more" style="margin-top:12px"><summary>Reparto completo · '+castCount+' personajes</summary>'+cast+'</details>'+
    '<details class="more" style="margin-top:12px"><summary>Arsenal · '+weaponCount+' armas '+(original?'por categoría':'propias por rol')+'</summary>'+
      catOrder.map(c=>'<p class="sub" style="margin:6px 0 0"><b>'+c+'</b>: '+byCat[c].join(' · ')+'</p>').join('')+
    '</details>'+
    '<details class="more" style="margin-top:12px"><summary>Desbloqueos</summary><p class="sub" style="margin:6px 0 0">Skins: <b>Estándar</b>, <b>Camuflaje</b>, <b>Clase</b> y <b>Nación</b> (ninguna tiene pasivas). Monedas: <b>'+coinsGet()+'</b> (25 por victoria contra la IA; ya no mejoran armas). En Nación, el nivel de cada arma sube con turnos activos y las estrellas con tecnologías duplicadas de paquetes ganados jugando, en la Armería. Armas: todas disponibles al configurar la partida.</p></details>';
  el.querySelectorAll('[data-herorole]').forEach(btn=>btn.addEventListener('click',()=>{window.__csnBarracksHero=btn.getAttribute('data-herorole');renderBarracks();}));
}

export function openBarracks(){renderBarracks();showScreen('scr-barracks');}

export function coinsGet(){return Math.max(0,parseInt(lsGet(COINS_KEY)||'500',10)||0);}

export function coinsSet(n){lsSet(COINS_KEY,String(Math.max(0,n)));const t=document.getElementById('coinsTag');if(t)t.textContent='Monedas: '+coinsGet();}
