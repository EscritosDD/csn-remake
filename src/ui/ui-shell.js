import { NATIONS, NATION_ART } from '../data/nations.js';
import { ROLES, ROLE_NAMES, BODIES, DEFAULT_SQUADS, ROLE_PORTRAIT, NATION_ROLE_CAP, nationRoleCapExceeded } from '../data/roles.js';
import { WEAPONS } from '../data/weapons.js';
import { CAMPAIGN_MISSIONS, TUTORIAL_MISSION, SKIRMISH_GEO, MAP_DEFS, rosterKey } from '../data/maps.js';
import { NATION_MAP_IDS, nationMapInfo, nationMapModesText } from '../data/nation-maps.js';
import { renderCampaignRadio, showMissionBriefing, renderCampaignMap } from './campaign-ui.js';
import { campaignProgressLabel, campaignTallyMarkup, campaignDaveLine } from './campaign-tally.js';
import { mapPreviewURL, squadCardMarkup, fillSquadSelects, updateSquadCard, setupSummaryMarkup } from './setup-preview.js';
import { applyNationTheme } from './nation-theme.js';
import { charsForRole, characterKey, loadChars, setCHAR_PREFS } from '../game/chars.js';
import { STEP_META, AUX_LABELS, AUX_HINTS } from '../data/ui-copy.js';
import { closeNationTeamPreview } from './nation-team.js';
import { closeNationTroopPreview } from '../viewer/troop-cards.js';
import { lsGet, lsSet } from '../core/storage.js';
import { LS_WORLD, WORLD_ORIGINAL, WORLD_NATION, getWorldMode, setWorldMode, isNationWorld } from '../data/worlds.js';
import { loadNationLiveState, nationLiveChipText } from '../game/nation-live.js';
import { hideNationLiveView } from './nation-live-ui.js';
import { renderFirstMatchNationIntro, renderFirstMatchPanel } from './first-match-ui.js';
import { renderDailyChallengePanel } from './daily-challenge-ui.js';
import { nationAiWeaponForRole, nationLoadoutSet, nationLoadoutWeapon, nationWeaponsForRole } from '../data/nation-weapons.js';
import { weaponProgressInfo } from '../game/weapon-progress.js';
import { REAL } from '../render3d/assets-real.js';
import { weaponCoverURL } from '../render3d/assets-weapons.js';
import { realSpriteUnit, renderRealSprite } from '../render3d/real-sprites.js';
import { kitText } from '../data/nation-kit.js';

export const $=s=>document.querySelector(s);

export function nationById(id){return NATIONS.find(n=>n.id===id)||null;}

export function flagHTML(n,cls){return '<span class="flag '+(n.dir==='v'?'vert':'horiz')+' '+(cls||'')+'">'+n.colors.map(c=>'<i style="background:'+c+'"></i>').join('')+'</span>';}

export function emblemHTML(n){return '<span class="emblem" title="'+n.emblemName+'">'+n.emblem+'</span>';}

export const LEAF_SVG='<svg viewBox="0 0 24 24" style="position:absolute;left:50%;top:50%;width:46%;transform:translate(-50%,-50%)" aria-hidden="true"><path d="M12 1 L14.5 6 L18 4 L16.8 8.5 L21 8 L17.5 11.5 L20 14 L15.5 14.5 L16.5 19 L13 16.5 L13 22 L11 22 L11 16.5 L7.5 19 L8.5 14.5 L4 14 L6.5 11.5 L3 8 L7.2 8.5 L6 4 L9.5 6 Z" fill="#FF0000"/></svg>';

export function flagArtHTML(n,sm){
  let inner='';
  if(n.id==='cn')inner='<b class="fsym" style="color:#FFDE00;left:10%;top:4%;font-size:'+(sm?8:12)+'px">★</b>';
  if(n.id==='us')inner='<b class="fsym" style="color:#fff;left:13%;top:0;font-size:'+(sm?7:10)+'px">★</b>';
  if(n.id==='br')inner='<span class="fdia"><span class="fcirc"></span></span>';
  if(n.id==='ca')inner=LEAF_SVG;
  return '<span class="flagart flagart-'+n.id+(sm?' sm':'')+'" role="img" aria-label="Bandera de '+n.name+'">'+inner+'</span>';
}

export const PORTRAIT_CACHE={};

/* Retratos 2D del original, recortados de la rejilla de la promo (assets/ui/portraits/).
   Sin retrato aquí, la cara se renderiza desde el modelo 3D como antes. */
export const CHAR_PORTRAIT={
 'Hipster Dave':'portraits/dave.png',
 'Archie Fletcher':'portraits/fletcher.png',
 'Soap':'portraits/soap.png',
 'Megan McNick':'portraits/megan.png',
 'Commander (F)':'portraits/commander_f.png',
 'Commander (M)':'original/portrait.png',
 'Sister Florence':'portraits/florence.png',
 'Sneaky Pete':'portraits/pete.png',
 'Spud':'portraits/spud.png',
 'Ivan Tkilya':'portraits/ivan.png',
 'Big Time Taschmann':'portraits/taschmann.png',
 'Riot Agent':'portraits/riot_agent.png',
 'Riot Medic':'portraits/riot_medic.png',
 'Tree Mendez':'portraits/tree.png',
 'Carlito Grosso':'portraits/grosso.png'
};

export function portraitKey(role,char,skin,nation){
  const id=(char&&(char.key||char.charKey||char.charName||char.name))||'';
  const tex=(char&&(char.charTexture||char.texture))||'';
  return role+'|'+skin+'|'+(skin==='nacion'&&nation?nation.id:'std')+'|'+id+'|'+tex;
}

export function rolePortraitURL(role,char,explicitSkin,opts){
  try{
    const o=opts||{};
    const skin=explicitSkin||o.skin||(myNation?'nacion':'estandar');
    const nation=o.nation||myNation;
    const pkey=portraitKey(role,char,skin,nation);
    if(PORTRAIT_CACHE[pkey])return PORTRAIT_CACHE[pkey];
    const cname=typeof char==='string'?char:(char&&(char.charName||char.name));
    if(!isNationWorld()&&cname&&CHAR_PORTRAIT[cname]){
      const url='assets/ui/'+CHAR_PORTRAIT[cname];
      PORTRAIT_CACHE[pkey]=url;
      return url;
    }
    if(typeof realSpriteUnit==='function'&&typeof renderRealSprite==='function'){
      const r=ROLES[role];
      if(r){
         const u=realSpriteUnit(role,r.weapons[0],skin,nation,char);

        const e=renderRealSprite(u,{authored:isNationWorld()||!!o.authored});
        if(e&&e.url){
          /* Busto: recorte de la parte alta del render de cuerpo entero. */
          const im=new Image();
          im.onload=()=>{
            try{
              const cv=document.createElement('canvas');cv.width=128;cv.height=128;
              const cx=cv.getContext('2d');
              const sw=im.width*0.76, sh=im.height*0.44;
              cx.drawImage(im, im.width*0.12, im.height*0.08, sw, sh, 0, 0, 128, 128);
              PORTRAIT_CACHE[pkey]=cv.toDataURL('image/png');
            }catch(err){PORTRAIT_CACHE[pkey]=e.url;}
            try{document.querySelectorAll('[data-portrait-key]').forEach(el=>{if(el.dataset.portraitKey!==pkey)return;if(el.tagName==='IMG')el.src=PORTRAIT_CACHE[pkey];else el.style.backgroundImage='url('+PORTRAIT_CACHE[pkey]+')';});}catch(err){}
            if(typeof o.onReady==='function')o.onReady(pkey,PORTRAIT_CACHE[pkey]);
          };
          im.onerror=()=>{delete PORTRAIT_CACHE[pkey];};
          im.src=e.url;
          PORTRAIT_CACHE[pkey]=e.url;

          return e.url;
        }
      }
    }
  }catch(e){}
  if(isNationWorld()){
    const col=(ROLES[role]&&ROLES[role].color)||'#8a9a5b';
    const initial=String(role||'?').slice(0,1);
    const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><rect width="128" height="128" fill="#20261a"/><rect width="128" height="14" fill="'+col+'"/><text x="64" y="88" font-family="Barlow, sans-serif" font-size="64" font-weight="800" fill="#f4f1e6" text-anchor="middle">'+initial+'</text></svg>';
    return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
  }
  const f=ROLE_PORTRAIT[role];return f?('assets/ui/'+f):null;
}

export function setStep(step,detail){
  if(step&&STEP_META[step])flowStep=step;
  const meta=STEP_META[flowStep];
  const label=step&&!STEP_META[step]?step:meta.label;
  const text=detail||meta.hint;
  const chip=$('#stepHint'),count=$('#stepCount'),lbl=$('#stepLabel'),desc=$('#stepDetail');
  if(chip){chip.dataset.step=flowStep;chip.setAttribute('aria-label','Paso '+meta.n+' de '+Object.keys(STEP_META).length+': '+label+'. '+text);}
  if(count)count.textContent=meta.n+'/'+Object.keys(STEP_META).length;
  if(lbl)lbl.textContent=label;
  if(desc)desc.textContent=text;
  document.body.dataset.step=flowStep;
  const inBattle=!!(G&&!G.over);
  document.querySelectorAll('[data-back]').forEach(b=>b.textContent=inBattle?'← Volver a la partida':'← Volver al menú');
}

export const LS_CAMPAIGN='radsoldiers_campaign_v1';

export const DOM_ZONES=[
 {id:'norte',name:'Depósito',tiles:[{x:3,y:4}]},
 {id:'centro',name:'Centro',tiles:[{x:5,y:5},{x:6,y:5},{x:5,y:6},{x:6,y:6}]},
 {id:'sur',name:'Muelle',tiles:[{x:8,y:7}]}
];

export const DOM_TARGET=10, DOM_TARGET_NATION=7, DOM_MAX_ROUNDS=15;

export function domTarget(){return isNationWorld()?DOM_TARGET_NATION:DOM_TARGET;}

export const ESCORT_START={x:1,y:5};

export const ESCORT_EXT=[{x:10,y:5},{x:11,y:5},{x:10,y:6},{x:11,y:6}];

export const ESCORT_MAX_ROUNDS=15, ESCORT_DRONE_MAXHP=240, ESCORT_DRONE_HP=240, ESCORT_DRONE_HP_NATION=300, ESCORT_GUIDES_PER_ROUND=2;

export function isExtraction(x,y){return escortExt().some(t=>t.x===x&&t.y===y);}

export function domZones(){
  if(!NATIVE_GRID)return DOM_ZONES;
  const c=boardCenter();
  return [
    {id:'norte',name:'Depósito',tiles:[{x:Math.floor(W*0.25),y:Math.floor(H*0.33)}]},
    {id:'centro',name:'Centro',tiles:BEACON.map(b=>({x:b.x,y:b.y}))},
    {id:'sur',name:'Muelle',tiles:[{x:Math.floor(W*0.75),y:Math.floor(H*0.67)}]}
  ];
}

export function escortStart(){return NATIVE_GRID?{x:1,y:Math.floor(H/2)}:ESCORT_START;}

export function escortExt(){
  if(!NATIVE_GRID)return ESCORT_EXT;
  const y=Math.floor(H/2);
  return [{x:W-2,y},{x:W-1,y},{x:W-2,y:y+1},{x:W-1,y:y+1}].filter(t=>t.x<W&&t.y<H);
}

function normalizeCampaign(p){
  const base=p&&typeof p==='object'?p:{};
  return {
    next:Math.max(0,Math.min(CAMPAIGN_MISSIONS.length,Number(base.next)||0)),
    vet:Array.isArray(base.vet)?base.vet:[],
    done:!!base.done,tutorialDone:!!base.tutorialDone,
    medals:CAMPAIGN_MISSIONS.map((m,i)=>Math.max(0,Math.min(3,Number(base.medals&&base.medals[i])||0)))
  };
}

export function loadCampaign(){try{const raw=lsGet(LS_CAMPAIGN);if(raw){const p=JSON.parse(raw);if(p&&typeof p.next==='number')return normalizeCampaign(p);}}catch(e){}return normalizeCampaign(null);}

export function saveCampaign(c){try{lsSet(LS_CAMPAIGN,JSON.stringify(normalizeCampaign(c)));}catch(e){}}

export function activeOriginalMission(){
  if(!setup)return null;
  if(setup.mode==='tutorial'||setup.isTutorial)return TUTORIAL_MISSION;
  if(setup.mode==='campana')return CAMPAIGN_MISSIONS[setup.campaignMission||0]||null;
  return null;
}

export function effSetupMode(){
  if(!setup)return 'eliminacion';
  const m=activeOriginalMission();
  if(m)return m.objective;
  if(setup.mode==='historia')return setup.storyObjective||'eliminacion';
  return setup.mode;
}

export function effMode(g){if(!g)return 'eliminacion';if(g.mode==='tutorial'||g.isTutorial||g.mode==='campana')return g.campaignObjective||'eliminacion';if(g.mode==='historia')return g.storyObjective||'eliminacion';if(g.mode==='guerra')return 'baliza';return g.mode;}

export function inDomZone(x,y,zone){return zone.tiles.some(t=>t.x===x&&t.y===y);}

export function domControl(zone){if(!G)return null;const a=G.units.some(u=>u.alive&&u.team==='A'&&inDomZone(u.x,u.y,zone));const b=G.units.some(u=>u.alive&&u.team==='B'&&inDomZone(u.x,u.y,zone));if(a&&!b)return 'A';if(b&&!a)return 'B';return null;}

export const LS_NATION='radsoldiers_nation', LS_WINS='radsoldiers_guerra_wins', LS_GAMES='radsoldiers_guerra_games';

export function loadWorldMode(){
  const saved=lsGet(LS_WORLD);
  return setWorldMode(saved===WORLD_ORIGINAL?WORLD_ORIGINAL:WORLD_NATION);
}
export function saveWorldMode(mode){
  const next=setWorldMode(mode);
  lsSet(LS_WORLD,next);
  return next;
}
export function syncWorldChrome(){
  const nation=isNationWorld();
  const brandSub=document.getElementById('brandSub');
  if(brandSub)brandSub.textContent=nation?'Táctica por turnos en cuadrícula · 6 mapas propios · 105 armas propias':'Táctica por turnos en cuadrícula · 13 tableros 12×12 + 6 de campaña';
  document.querySelectorAll('link[rel="icon"][type="image/png"], link[rel="apple-touch-icon"]').forEach(link=>{
    link.href=nation?'assets/ui/logo_csn.png':'assets/ui/icono_original.png';
  });
  const quick=document.getElementById('mnuQuick');
  if(quick)quick.innerHTML=nation?'<b>PARTIDA RÁPIDA 3D</b><small>Baliza 4 contra 4 en la Azotea</small>':'<b>PARTIDA RÁPIDA 3D</b><small>Baliza 4 contra 4 en el Almacén</small>';
  const hero=document.getElementById('heroSkirmishBtn');
  if(hero)hero.innerHTML=nation?'<b>CIUDAD 3D</b><small>Patio de maniobras de Nación sin configurar</small>':'<b>SKIRMISH LONDRES 3D</b><small>Calles de Skirmish_03 sin configurar</small>';
  const barracks=document.getElementById('mnuBarracks');
  if(barracks)barracks.innerHTML=nation?'<b>CUARTEL</b><small>Tropas patrón y arsenal propio</small>':'<b>CUARTEL</b><small>Tropas, skins y arsenal</small>';
  const demoCity=document.getElementById('quickSkirmishBtn');
  if(demoCity)demoCity.textContent=nation?'▶ Ciudad en 3D':'▶ Skirmish Londres en 3D';
  const demoSmoke=document.getElementById('quickSmokeBtn');
  if(demoSmoke)demoSmoke.textContent=nation?'Probar humo · 5 contra 5':'Probar humo M18 · 5 contra 5';
  const demoFlash=document.getElementById('quickFlashBtn');
  if(demoFlash)demoFlash.textContent=nation?'Probar aturdidora · Comando listo':'Probar aturdidora M84 · Comando listo';
  const badge=document.querySelector('.gl-badge');
  if(badge)badge.textContent=nation?'3D · cuerpo patrón de Nación + cámara táctica':'3D · soldado original + cámara táctica';
}

export function enterWorld(mode){
  saveWorldMode(mode);
  if(typeof window!=='undefined'&&window.__csnLoadWorldAssets)window.__csnLoadWorldAssets(mode);
  const savedNation=mode===WORLD_ORIGINAL?null:lsGet(LS_NATION);
  const foundNation=savedNation?nationById(savedNation):null;
  myNation=foundNation;
  setCHAR_PREFS(loadChars());
  const setupArea=$('#setupArea'),menuArea=$('#menuArea'),gameArea=$('#gameArea');
  if(setupArea)setupArea.style.display='none';
  if(gameArea)gameArea.style.display='none';
  if(menuArea)menuArea.style.display='block';
  hideCampaignView();
  hideStoryView();
  hideNationLiveView();
  if(typeof buildArsenal==='function')buildArsenal();
  if(typeof renderBarracks==='function')renderBarracks();
  if(typeof window!=='undefined'&&window.__csnTroopCards&&window.__csnTroopCards.render)window.__csnTroopCards.render();
  syncMapSeg();
  syncSkinSegs();
  syncWorldChrome();
  if(typeof rebuildDemo==='function')rebuildDemo();
  if(mode===WORLD_ORIGINAL){
    if(typeof loadSkirmishTop==='function'){loadSkirmishTop('skirmish03');loadSkirmishTop('skirmish04');}
    renderNationChip();
    $('#mainTabs').style.display='flex';
    showScreen('scr-play');
    renderCampaignPanel();
    if(typeof buildSpriteStrip==='function')buildSpriteStrip();
    refreshGuerra();
    toast('Archivo original: recreación fiel de RAD Soldiers, con Operación Londres y sus tropas y mapas.');
    return;
  }
  if(foundNation){enterApp();return;}
  renderNationChip();
  $('#mainTabs').style.display='none';
  showScreen('scr-nation');
}

export function toast(msg){const t=$('#toast');t.textContent=kitText(msg);t.classList.add('on');clearTimeout(t._h);t._h=setTimeout(()=>t.classList.remove('on'),2600);}

export function buildNationGrid(){
  try{renderFirstMatchNationIntro();}catch(e){}
  const grid=$('#nationGrid');grid.innerHTML='';
  NATIONS.forEach(n=>{
    const b=document.createElement('button');b.className='nation-card';b.dataset.id=n.id;b.dataset.dir=n.dir;
    n.colors.forEach((c,i)=>b.style.setProperty('--card-'+(i+1),c));
    b.setAttribute('aria-pressed','false');b.title=n.name+(n.pers?' · '+n.pers.name+': '+n.pers.desc+' (solo visual)':'');b.setAttribute('aria-label',b.title);b.innerHTML='<img class="nation-art" loading="lazy" decoding="async" src="assets/ui/nacion_'+NATION_ART[n.id]+'.webp" alt=""/><span style="display:flex;gap:8px;align-items:center">'+flagArtHTML(n)+emblemHTML(n)+'</span><span>'+n.name+'</span><small style="color:var(--muted);font-weight:500;font-size:18px">'+n.emblemName+'</small>'+(n.pers?'<small style="color:var(--ink);font-weight:600;font-size:18px">'+n.pers.name+'</small>':'');
    b.onclick=()=>{pickedNation=n;setStep('nation',n.name+' seleccionada · confirma abajo');document.querySelectorAll('.nation-card').forEach(c=>{c.classList.toggle('sel',c.dataset.id===n.id);c.setAttribute('aria-pressed',c.dataset.id===n.id?'true':'false');});$('#confirmNation').disabled=false;$('#nationPickLabel').innerHTML='<b>'+n.name+'</b> elegida · confirma para siempre.';};
    grid.appendChild(b);
  });
  $('#confirmNation').onclick=()=>{
    if(!pickedNation)return;
    lsSet(LS_NATION,pickedNation.id);
    myNation=pickedNation;
    /* Entrar al juego nunca debe depender de que el almacenamiento o un
       panel secundario funcione: si algo falla dentro de enterApp, se
       fuerza igualmente el paso a la pantalla de juego. */
    try{enterApp();}
    catch(e){try{renderNationChip();}catch(e2){} $('#mainTabs').style.display='flex'; showScreen('scr-play');}
    toast('Alistado en '+myNation.name+'. Sus colores van en tus soldados.');
  };
}

export function charNameFor(role){
  try{const c=(typeof CHAR_PREFS!=='undefined'&&CHAR_PREFS&&CHAR_PREFS[role])||((typeof charsForRole==='function'&&charsForRole(role)[0]||{}).name);return c||'';}catch(e){return '';}
}

export function renderNationChip(){
  applyNationTheme(myNation);
  const chip=$('#nationChip');
  if(!myNation){chip.style.display='none';return;}
  const wins=+(lsGet(LS_WINS)||0);
  const liveState=isNationWorld()?loadNationLiveState():null;
  const liveTxt=liveState?nationLiveChipText(liveState,myNation.id):'';
  const liveTitle=liveState?(liveState.simulated===false?'Parte diario de naciones vivas: temperatura de las capitales, fuente Open-Meteo':'Parte diario de naciones vivas: respaldo simulado, sin datos reales hoy'):'';
  const liveHtml=liveTxt?'<span class="nation-chip-live" title="'+liveTitle+'">· '+liveTxt.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')+'</span>':'';
  chip.style.display='flex';
  const scoreHtml=isNationWorld()
    ?'<span class="nation-chip-score">Victorias de Guerra: <b>'+wins+'</b></span>'
    :'<span class="nation-chip-score">Monedas: <b>'+coinsGet()+'</b></span>';
  chip.innerHTML=flagArtHTML(myNation,true)+emblemHTML(myNation)+'<span title="'+(myNation.pers?myNation.pers.name+': '+myNation.pers.desc:'')+'">'+myNation.name+'</span>'+scoreHtml+liveHtml;
}

export function screenStateFor(id,game=G){
  if(id==='scr-nation')return 'nation';
  if(id==='scr-play'){
    if(game)return game.over?'gameover':'playing';
    const sa=document.getElementById('setupArea');
    return sa&&sa.style.display==='block'?'setup':'menu';
  }
  return 'menu';
}

export function syncPlayingViewport(){
  const root=document.documentElement;
  root.classList.toggle('is-playing',document.body.dataset.state==='playing');
  const playing=document.body.dataset.state==='playing';
  const header=document.querySelector(playing?'.hud-topbar':'.topbar');
  const bar=document.getElementById('actionBar');
  const headerHeight=header?header.getBoundingClientRect().height:68;
  const footerHeight=bar&&document.body.dataset.state==='playing'?bar.getBoundingClientRect().height:0;
  root.style.setProperty('--csn-play-header',Math.ceil(headerHeight)+'px');
  root.style.setProperty('--csn-play-footer',Math.ceil(footerHeight)+'px');
}

export function showScreen(id){
  if(id!=='scr-viewer')closeNationTroopPreview();
  if(id!=='scr-barracks')closeNationTeamPreview();
  const worldSwitchBtn=document.getElementById('worldSwitchBtn');
  if(worldSwitchBtn)worldSwitchBtn.style.display=id==='scr-world'?'none':'';
  document.querySelectorAll('.screen').forEach(s=>s.classList.remove('on'));
  $('#'+id).classList.add('on');
  document.body.dataset.state=screenStateFor(id);
  syncPlayingViewport();
  /* El escenario 3D en vivo acompaña a la pantalla principal que esté
     abierta (selección de nación o menú de juego), para que lo nuevo se
     vea nada más abrir la página y no solo dentro de una partida. */
  const dp=document.getElementById('demoPanel');
  const slot=document.getElementById(id==='scr-nation'?'demoSlotNation':(id==='scr-play'?'demoSlotPlay':''));
  if(dp&&slot&&dp.parentNode!==slot)slot.appendChild(dp);
  if(typeof buildDemo==='function')buildDemo();
  document.querySelectorAll('#mainTabs button').forEach(b=>{const on=b.dataset.tab===id.replace('scr-','');b.classList.toggle('on',on);if(on)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
  if(id!=='scr-play'||$('#setupArea')?.style.display!=='block')hideCampaignView();
  if(id!=='scr-play'){hideStoryView();hideNationLiveView();}
  if(id==='scr-play'){try{renderFirstMatchPanel();}catch(e){}try{renderDailyChallengePanel();}catch(e){}}
  if(id==='scr-world'){applyNationTheme(null);setStep('world');}
  else if(id==='scr-nation')setStep('nation');
  else if(id==='scr-play')setStep($('#setupArea')?.style.display==='block'?'squad':(G&&!G.over?'battle':'mode'));
  else setStep(isNationWorld()&&id==='scr-barracks'?'Equipo':AUX_LABELS[id]||null,(isNationWorld()?{'scr-barracks':'Roles, skins y equipamiento','scr-arsenal':'Fichas de armas','scr-viewer':'Fichas de tropas','scr-how':'Reglas rápidas · opcional'}:AUX_HINTS)[id]||null);
  window.scrollTo({top:0});
}

export function enterApp(){
  renderNationChip();
  if(myNation){
    $('#skinNationName').textContent='· '+myNation.name;
    $('#skinNationSwatch').innerHTML=myNation.colors.map(c=>'<i style="background:'+c+'"></i>').join('')+'<span style="align-self:center">'+emblemHTML(myNation)+'</span>';
    $('#skinNationDesc').textContent='Los colores de la bandera de '+myNation.name+' en el uniforme y el casco, con su emblema en el pecho: '+myNation.emblemName+'.';
  }
  $('#mainTabs').style.display='flex';
  showScreen('scr-play');
  refreshGuerra();
  if(typeof renderCampaignPanel==='function')renderCampaignPanel();
  if(typeof buildSpriteStrip==='function')buildSpriteStrip();
}

export function refreshGuerra(){
  const wk=isWeekend();
  const wins=+(lsGet(LS_WINS)||0), games=+(lsGet(LS_GAMES)||0);
  $('#guerraScore').innerHTML=myNation?('Tu nación, <b>'+myNation.name+'</b> · Victorias en este dispositivo: <b class="mono">'+wins+'</b> · Partidas de evento: <b class="mono">'+games+'</b>'):'';
  $('#guerraLock').style.display=wk?'none':'block';
  $('#guerraBtn').disabled=!wk;
  $('#guerraTag').textContent=wk?'Evento abierto · fin de semana':'Bloqueado · solo sáb y dom';
  $('#guerraTag').className='tag '+(wk?'amber':'lock');
  $('#guerraDesc').innerHTML=wk?'Evento <b>abierto</b> · baliza 4 contra 4':'Baliza 4 contra 4 · sáb y dom';
}

export function syncDiffSeg(){document.querySelectorAll('#diffSeg button').forEach(x=>x.classList.toggle('on',x.dataset.diff===setup.difficulty));}

export function renderCampaignPanel(){
  const c=loadCampaign();
  const summary=(c.tutorialDone?'Dave listo. ':'Pendiente: instrucción de Dave. ')+(c.done?'Operación completada.':(c.next+' de '+CAMPAIGN_MISSIONS.length+' misiones superadas.'));
  const s=document.getElementById('campaignHubSummary');if(s)s.textContent=summary;
  const detail=document.getElementById('campaignHubSummaryDetail');if(detail)detail.textContent=summary;
  const prog=document.getElementById('campaignProgress');if(prog)prog.innerHTML=campaignProgressLabel(c,CAMPAIGN_MISSIONS);
  const tally=document.getElementById('campaignTally');if(tally)tally.innerHTML=campaignTallyMarkup(c,CAMPAIGN_MISSIONS);
  const dave=document.getElementById('campaignDaveLine');if(dave)dave.textContent=campaignDaveLine(c,CAMPAIGN_MISSIONS);
  const radioMission=CAMPAIGN_MISSIONS[Math.min(c.next,CAMPAIGN_MISSIONS.length-1)]||CAMPAIGN_MISSIONS[0];
  renderCampaignRadio('campaignRadio',radioMission);
  const list=document.getElementById('campaignList');if(!list)return;
  renderCampaignMap(c);
}

function menuSiblings(){return Array.prototype.slice.call(document.querySelectorAll('#menuArea > .grid3, #menuArea > .panel, #menuArea > .menu-dossier, #origMenu, #demoSlotPlay'));}

export function showCampaignView(){
  if(getWorldMode()!==WORLD_ORIGINAL)return;
  hideNationLiveView();
  const hub=document.getElementById('campaignHub');if(!hub)return;
  menuSiblings().forEach(el=>{el.dataset.csnPrevDisplay=el.style.display;el.style.display='none';});
  hub.style.display='block';
  document.body.classList.add('campaign-mode');
  renderCampaignPanel();
  hub.scrollIntoView({behavior:'smooth',block:'start'});
}

export function hideCampaignView(){
  const hub=document.getElementById('campaignHub');if(!hub)return;
  hub.style.display='none';
  const storyHub=document.getElementById('storyHub');
  if(!storyHub||storyHub.style.display!=='block')menuSiblings().forEach(el=>{el.style.display=el.dataset.csnPrevDisplay||'';});
  document.body.classList.remove('campaign-mode');
}

export function showStoryView(){
  if(getWorldMode()!==WORLD_NATION)return;
  hideNationLiveView();
  const hub=document.getElementById('storyHub');if(!hub)return;
  menuSiblings().forEach(el=>{el.dataset.csnPrevDisplay=el.style.display;el.style.display='none';});
  hub.style.display='block';
  document.body.classList.add('story-mode');
  hub.scrollIntoView({behavior:'smooth',block:'start'});
}

export function hideStoryView(){
  const hub=document.getElementById('storyHub');if(!hub)return;
  const wasOpen=hub.style.display==='block';
  hub.style.display='none';
  if(wasOpen)menuSiblings().forEach(el=>{el.style.display=el.dataset.csnPrevDisplay||'';});
  document.body.classList.remove('story-mode');
}

export function refreshSetupPreview(){
  const el=document.getElementById('setupMapPreview');if(!el)return;
  const mission=activeOriginalMission();
  const mapId=mission?mission.map:setup.map;
  const def=MAP_DEFS[mapId]||{};
  const src=mapPreviewURL(mapId,MAP_DEFS,SKIRMISH_GEO);
  const nInfo=nationMapInfo(mapId);
  const sub=mission?mission.brief:(nInfo?('Teatro: '+nInfo.theatre+' · Modos: '+nationMapModesText(mapId)):(setup.mode==='guerra'?'Captura de baliza por nación':'Mapa y objetivo de esta partida'));
  el.innerHTML='<img src="'+src+'" alt="Vista de '+def.name+'"/><div><b>'+(mission?mission.title:def.name||mapId)+'</b><span'+(nInfo&&!mission?' title="'+nInfo.desc+'"':'')+'>'+sub+'</span></div>';
}


export function refreshSetupSummary(){
  const el=document.getElementById('setupSummary');if(!el)return;
  const titles={eliminacion:'Eliminación',baliza:'Captura de baliza',guerra:'Guerra de Naciones',dominacion:'Dominación',campana:'Campaña · Operación Londres',tutorial:'Instrucción de Dave',escolta:'Escolta del dron'};
  const diffs={recluta:'Recluta',normal:'Normal',veterano:'Veterano',elite:'Élite'};
  const skins={estandar:'Estándar',camuflaje:'Camuflaje',clase:'Clase',nacion:'Nación'};
  const squad=[];
  document.querySelectorAll('#squadA .squad-row').forEach(row=>{
    const role=row.querySelector('select[data-kind="role"]');
    const weapon=row.querySelector('select[data-kind="weapon"]');
    if(role&&weapon)squad.push({role:role.value,weapon:weapon.options[weapon.selectedIndex]?weapon.options[weapon.selectedIndex].textContent.split(' · ')[0]:weapon.value});
  });
  el.innerHTML=setupSummaryMarkup({
    mode:titles[setup.mode]||setup.mode,
    map:(MAP_DEFS[setup.map]||{}).name||setup.map,
    format:setup.fmt+' contra '+setup.fmt,
    rival:setup.mode==='guerra'&&setup.rivalNation?setup.rivalNation.name+' (IA)':setup.opp==='local'?'2 jugadores, mismo dispositivo':'Contra la IA',
    difficulty:setup.opp==='local'?'Sin IA':'IA '+ (diffs[setup.difficulty]||setup.difficulty),
    skin:isNationWorld()?'':(skins[setup.skinA]||setup.skinA),
    squad:squad
  });
}

export function openSetup(mode,missionIdx){
  if(isNationWorld()&&(mode==='campana'||mode==='tutorial')){toast('Ese modo vive en el Archivo original: cambia de mundo para jugarlo.');return;}
  if(!isNationWorld()&&(mode==='historia'||mode==='guerra')){toast('Ese modo vive en Nación: cambia de mundo para jugarlo.');return;}
  if(mode==='guerra'&&!myNation){toast('Elige primero tu nación para jugar la Guerra de Naciones.');return;}
  if(mode==='guerra'&&!isWeekend()){toast('Guerra de Naciones solo se juega sábado y domingo.');return;}
  setup.mode=mode;
  setup.dailyChallenge=null;setup.dailyLink=null;setup.dailyReplay=false;setup.matchSeed=null;
  setup.campaignId=null;
  setup.isTutorial=mode==='tutorial';
  const banner=$('#campaignBanner');
  if(mode==='campana'){
    const c=loadCampaign();
    setup.campaignMission=(typeof missionIdx==='number')?missionIdx:(c.done?0:c.next);
    const m=CAMPAIGN_MISSIONS[setup.campaignMission];
    setup.map=m.map;setup.fmt=m.fmt;setup.opp='ia';setup.difficulty=m.difficulty;setup.skinA='nacion';setup.rivalNation=null;
    if(banner){banner.style.display='block';banner.innerHTML='<b style="font-family:\'Barlow Condensed\';text-transform:uppercase;font-size:19px">Campaña · Misión '+(setup.campaignMission+1)+' de '+CAMPAIGN_MISSIONS.length+' · '
 +m.title+'</b><br><span class="sub">'+m.brief+'</span>'+(c.vet&&c.vet[setup.campaignMission]!==undefined?'':'')+((c.vet&&c.vet.some(v=>v>0))?'<br><span class="sub">Veterania que entra en esta misión, por posición de escuadra: '+c.vet.map((v,i)=>v>0?('Pos. '+(i+1)+': +'+(v*25)+' PV y +'+v+' ⚡'):null).filter(Boolean).join(' · ')+'</span>':'');}
  } else if(mode==='tutorial'){
    const m=TUTORIAL_MISSION;
    setup.campaignMission=0;setup.map=m.map;setup.fmt=m.fmt;setup.opp='ia';setup.difficulty=m.difficulty;setup.skinA='nacion';setup.rivalNation=null;
    if(banner){banner.style.display='block';banner.innerHTML='<b style="font-family:\'Barlow Condensed\';text-transform:uppercase;font-size:19px">Instrucción de Dave · 6 pasos</b><br><span class="sub">'+m.brief+'</span>';}
  } else {setup.campaignMission=0;if(banner)banner.style.display='none';}
  if(mode==='guerra'){setup.fmt=4;setup.opp='ia';setup.skinA='nacion';const others=NATIONS.filter(n=>n.id!==myNation.id);setup.rivalNation=others[Math.floor(Math.random()*others.length)];}
  else if(mode!=='campana'&&mode!=='tutorial') setup.rivalNation=null;
  if(mode==='dominacion'){/* mapa y formato libres, objetivo fijo */}
  hideCampaignView();
  hideStoryView();
  hideNationLiveView();
  $('#menuArea').style.display='none';$('#gameArea').style.display='none';$('#setupArea').style.display='block';
  document.body.dataset.state='setup';
  const titles={eliminacion:'Eliminación',baliza:'Captura de baliza',guerra:'Guerra de Naciones',dominacion:'Dominación',campana:'Campaña · Operación Londres',tutorial:'Instrucción de Dave',escolta:'Escolta del dron'};
  $('#setupTitle').textContent='Configurar partida · '+(titles[mode]||mode);
  try{const art=$('#setupArt');if(art)art.src=(mode==='campana'||mode==='tutorial')?mapPreviewURL(setup.map,MAP_DEFS,SKIRMISH_GEO):'assets/ui/'+({eliminacion:'modo_eliminacion',baliza:'modo_baliza',guerra:'modo_baliza',dominacion:'modo_dominacion',escolta:'modo_escolta'}[mode]||'modo_eliminacion')+'.webp';}catch(e){}
  $('#setupSub').textContent=mode==='guerra'
    ? 'Evento de fin de semana: '+myNation.name+' contra '+setup.rivalNation.name+' (IA). 4 contra 4, captura de baliza.'
    : mode==='dominacion' ? 'Dominación: tres zonas (Depósito, Centro y Muelle), primero a '+domTarget()+' puntos.'
    : mode==='escolta' ? 'Escolta: lleva el dron al este con la escolta pegada; el rival intenta pararlo.'
    : mode==='campana' ? 'Misión '+(setup.campaignMission+1)+' · '+CAMPAIGN_MISSIONS[setup.campaignMission].title+' — mapa, formato y dificultad fijos.'
    : mode==='tutorial' ? TUTORIAL_MISSION.brief
    : '';
  $('#setupSub').title=mode==='campana'?CAMPAIGN_MISSIONS[setup.campaignMission].brief:(mode==='tutorial'?TUTORIAL_MISSION.brief:'');
  setStep('squad',(titles[mode]||mode)+' · revisa tu escuadra');
  const locked=(mode==='guerra'||mode==='campana'||mode==='tutorial');
  document.querySelectorAll('#fmtSeg button').forEach(x=>{x.classList.toggle('on',+x.dataset.fmt===setup.fmt);x.disabled=locked;});
  document.querySelectorAll('#oppSeg button').forEach(x=>{x.classList.toggle('on',x.dataset.opp===setup.opp);x.disabled=locked;});
  document.querySelectorAll('#mapSeg button').forEach(x=>{x.disabled=(mode==='campana'||mode==='tutorial');});
  document.querySelectorAll('#diffSeg button').forEach(x=>{x.disabled=(mode==='campana'||mode==='tutorial'||setup.opp==='local');});
  syncDiffSeg();
  syncMapSeg();
  syncSkinSegs();
  refreshSetupPreview();
  buildSquads();
  refreshSetupSummary();
  window.scrollTo({top:0,behavior:'smooth'});
}

export function syncMapSeg(){
  const original=getWorldMode()===WORLD_ORIGINAL;
  const nacionOnly=new Set(NATION_MAP_IDS);
  const nationHead=document.getElementById('mapNationHead');
  if(nationHead)nationHead.style.display=original?'none':'';
  document.querySelectorAll('#mapSeg button').forEach(x=>{
    x.style.display=(original&&nacionOnly.has(x.dataset.map))||(!original&&!nacionOnly.has(x.dataset.map))?'none':'';
  });
  const sharedHead=document.getElementById('mapSharedHead');
  if(sharedHead)sharedHead.style.display=original?'':'none';
  if(original&&nacionOnly.has(setup.map))setup.map='almacen';
  if(!original&&!nacionOnly.has(setup.map))setup.map='azotea01';
  document.querySelectorAll('#mapSeg button').forEach(x=>x.classList.toggle('on',x.dataset.map===setup.map));
}

export function wireSkinSeg(segId,key){
  document.querySelectorAll('#'+segId+' button').forEach(b=>b.onclick=()=>{setup[key]=b.dataset.skin;document.querySelectorAll('#'+segId+' button').forEach(x=>x.classList.toggle('on',x===b));if(typeof buildSquads==='function')buildSquads();});
}

export function syncSkinSegs(){
  if(getWorldMode()===WORLD_ORIGINAL){
    if(setup.skinA==='nacion')setup.skinA='estandar';
    if(setup.skinB==='nacion')setup.skinB='estandar';
  }else{
    setup.skinA='nacion';setup.skinB='nacion';
  }
  document.querySelectorAll('#skinSegA button, #skinSegB button').forEach(x=>{
    x.style.display=isNationWorld()&&x.dataset.skin!=='nacion'?'none':'';
  });
  const skinLabel=document.getElementById('skinALabel'),skinSeg=document.getElementById('skinSegA');
  if(skinLabel)skinLabel.style.display=isNationWorld()?'none':'';
  if(skinSeg)skinSeg.style.display=isNationWorld()?'none':'';
  document.querySelectorAll('#skinSegA button').forEach(x=>{x.classList.toggle('on',x.dataset.skin===setup.skinA);x.disabled=(setup.mode==='guerra');});
  document.querySelectorAll('#skinSegB button').forEach(x=>x.classList.toggle('on',x.dataset.skin===setup.skinB));
  $('#skinBWrap').style.display=setup.opp==='local'?'block':'none';
}

export function squadRows(containerId,team){
  const el=$('#'+containerId);el.innerHTML='';
  const def=DEFAULT_SQUADS[setup.fmt];
  const mission=activeOriginalMission();
  const origOnly=!!mission;
  const fixed=mission?(team==='A'?mission.playerRoster:mission.enemyRoster):null;
  const progress=loadCampaign();
  const nation=isNationWorld()&&!origOnly;
  const aiRival=team==='B'&&setup.opp==='ia';
  const weaponFor=r=>nation?(aiRival?nationAiWeaponForRole(r):nationLoadoutWeapon(team,r)):ROLES[r].weapons[0];
  for(let i=0;i<setup.fmt;i++){
    const fixedDef=fixed&&fixed[i];
    const role=fixedDef?fixedDef.role:def[i];
    const weapon=fixedDef?fixedDef.weapon:weaponFor(role);
    const bonus=team==='A'&&setup.mode==='campana'?(progress.vet[i]||0):0;
    const skin=team==='A'?(myNation?setup.skinA:'estandar'):(setup.opp==='local'?setup.skinB:'estandar');
    const row=document.createElement('div');row.className='squad-row';
    row.innerHTML=squadCardMarkup({team,i,role,weapon,fixedDef,origOnly,skin,weaponTierIndex:nation&&aiRival?0:null,bonusHp:bonus*25,bonusEnergy:bonus,ROLES,BODIES,WEAPONS,ROLE_NAMES,portraitURL:rolePortraitURL,weaponURL:weaponCoverURL});
    el.appendChild(row);
    const rsel=row.querySelector('[data-kind="role"]');
    const wsel=row.querySelector('[data-kind="weapon"]');
    const csel=row.querySelector('[data-kind="char"]');
    let opts=[];
    const paint=()=>{updateSquadCard(row,{role:rsel.value||role,weapon:wsel.value||weapon,fixedDef,skin,weaponTierIndex:nation&&aiRival?0:null,bonusHp:bonus*25,bonusEnergy:bonus,chars:opts,characterKey,ROLES,BODIES,WEAPONS,portraitURL:rolePortraitURL,weaponURL:weaponCoverURL});refreshSetupSummary();};
    const fill=()=>{
      const r=rsel.value||role;
      const chosen=fixedDef?rosterKey(fixedDef.charName):(setup.squadChars[team]&&setup.squadChars[team][i])||'';
      const weaponOptions=nation&&!fixedDef?nationWeaponsForRole(r).map(w=>({value:w.id,label:aiRival?w.name:w.name+' · '+weaponProgressInfo(w.id).label})):null;
      const picked=fillSquadSelects(row,{role:r,weapon,fixedDef,weaponOptions,selectedWeapon:fixedDef?fixedDef.weapon:weaponFor(r),fixedCharKey:fixedDef?rosterKey(fixedDef.charName):'',chars:charsForRole(r,origOnly),characterKey,ROLES,selectedCharKey:chosen});
      if(nation&&aiRival)wsel.disabled=true;
      opts=picked.chars;
      if(!setup.squadChars[team])setup.squadChars[team]={};
      setup.squadChars[team][i]=picked.charKey;
      paint();
    };
    csel.onchange=()=>{if(!setup.squadChars[team])setup.squadChars[team]={};setup.squadChars[team][i]=csel.value;paint();};
    wsel.onchange=()=>{if(nation&&!fixedDef&&!aiRival)nationLoadoutSet(team,rsel.value||role,wsel.value);paint();};
    let lastRole=rsel.value||role;
    rsel.onchange=()=>{
      if(nation&&!fixedDef){
        const roles=[...el.querySelectorAll('select[data-kind="role"]')].map(x=>x.value);
        if(nationRoleCapExceeded(roles)){
          rsel.value=lastRole;
          toast('En Nación caben como máximo '+NATION_ROLE_CAP+' soldados del mismo rol por escuadra.');
          return;
        }
      }
      lastRole=rsel.value;
      fill();
    };
    fill();
  }
}


export function buildSquads(){
  syncSkinSegs();
  $('#squadALabel').innerHTML=(isNationWorld()?'5':'6')+' · Tu escuadra · '+(myNation?myNation.name:'')+' '+ (myNation?flagHTML(myNation):'');
  squadRows('squadA','A');
  const rivalName=setup.mode==='guerra'?setup.rivalNation.name:(setup.opp==='ia'?'la IA':'Jugador 2');
  $('#squadBLabel').textContent='Escuadra rival · '+rivalName;
  squadRows('squadB','B');
  const bw=$('#squadBWrap');
  if(bw){
    const soloIA=(setup.opp==='ia'&&setup.mode!=='guerra');
    bw.style.opacity='1';
    /* Contra la IA no se enseña la escuadra rival: la pantalla queda para
       la tuya, como en el original. */
    bw.style.display=soloIA?'none':'';
  }
}

export function readSquad(team){
  const out=[];
  document.querySelectorAll('select[data-team="'+team+'"]').forEach(()=>{});
  for(let i=0;i<setup.fmt;i++){
    const role=document.querySelector('select[data-team="'+team+'"][data-slot="'+i+'"][data-kind="role"]').value;
    const weapon=document.querySelector('select[data-team="'+team+'"][data-slot="'+i+'"][data-kind="weapon"]').value;
    const charKey=document.querySelector('select[data-team="'+team+'"][data-slot="'+i+'"][data-kind="char"]').value;
    out.push({role,weapon,charKey});
  }
  return out;
}
