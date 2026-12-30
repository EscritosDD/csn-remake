import { ROLES, DEFAULT_SQUADS } from '../data/roles.js';
import { MAP_DEFS } from '../data/maps.js';
import { VIEW_MODE, setViewMode3 } from '../render3d/index.js';
import { toast } from '../ui/index.js';
import { preloadNativeGrids } from './board.js';
import { startGame, selectUnit } from './index.js';
import { isNationWorld } from '../data/worlds.js';
import { nationAiWeaponForRole, nationLoadoutWeapon } from '../data/nation-weapons.js';
import { NATION_MAP_IDS } from '../data/nation-maps.js';

const quickWeapon=(team,role)=>isNationWorld()?(team==='B'?nationAiWeaponForRole(role):nationLoadoutWeapon('A',role)):ROLES[role].weapons[0];

export async function quickStart(mapId,ctx){
  await preloadNativeGrids();
  const {myNation,setup}=ctx;
  if(isNationWorld()&&!myNation){toast('Primero elige una nación aquí abajo y confírmala: en cuanto entres, este mismo botón te despliega en 3D.');return;}
  setup.mode='baliza';setup.campaignMission=0;setup.isTutorial=false;setup.campaignId=null;setup.fmt=4;setup.opp='ia';setup.map=isNationWorld()?(NATION_MAP_IDS.includes(mapId)?mapId:'azotea01'):(NATION_MAP_IDS.includes(mapId)||!MAP_DEFS[mapId]?'almacen':mapId);setup.skinA=isNationWorld()?'nacion':'estandar';setup.skinB=isNationWorld()?'nacion':'estandar';setup.rivalNation=null;setup.difficulty='normal';setup.dailyChallenge=null;setup.dailyLink=null;setup.dailyReplay=false;setup.matchSeed=null;
  const mk=role=>({role:role,weapon:quickWeapon('A',role)});
  const mkB=role=>({role:role,weapon:quickWeapon('B',role)});
  const squad=DEFAULT_SQUADS[4].map(mk);
  setViewMode3('3d');
  document.querySelectorAll('#viewSeg button').forEach(b=>b.classList.toggle('on',b.dataset.view==='3d'));
  startGame(squad,DEFAULT_SQUADS[4].map(mkB));
  if(VIEW_MODE!=='3d')toast('La vista 3D no ha arrancado en este dispositivo: juegas en la vista clásica, con la misma partida.');
}
export async function quickSmoke(ctx){
  await preloadNativeGrids();
  const {myNation,setup}=ctx;
  if(isNationWorld()&&!myNation){toast('Primero elige una nación aquí abajo y confírmala: en cuanto entres, este mismo botón te despliega con tu Espía listo.');return;}
  setup.mode='baliza';setup.campaignMission=0;setup.isTutorial=false;setup.campaignId=null;setup.fmt=5;setup.opp='ia';setup.map=isNationWorld()?'azotea01':'almacen';setup.skinA=isNationWorld()?'nacion':'estandar';setup.skinB=isNationWorld()?'nacion':'estandar';setup.rivalNation=null;setup.difficulty='normal';setup.dailyChallenge=null;setup.dailyLink=null;setup.dailyReplay=false;setup.matchSeed=null;
  const mk=role=>({role:role,weapon:quickWeapon('A',role)});
  const mkB=role=>({role:role,weapon:quickWeapon('B',role)});
  setViewMode3('3d');
  document.querySelectorAll('#viewSeg button').forEach(b=>b.classList.toggle('on',b.dataset.view==='3d'));
  startGame(DEFAULT_SQUADS[5].map(mk),DEFAULT_SQUADS[5].map(mkB));
  const spy=ctx.G?ctx.G.units.find(u=>u.team==='A'&&u.role==='Espía'&&u.alive):null;
  if(spy)selectUnit(spy);
  toast(isNationWorld()?'Tu Espía va seleccionado y lleva 2 granadas de humo de academia: acércalo al centro, pulsa «Humo de academia» y tapa la línea entre los dos bandos. A través de la cortina, el indicador dirá «Sin tiro · humo de academia».':'Tu Espía va seleccionado y lleva 2 granadas M18: acércalo al centro, pulsa «Humo M18» y tapa la línea entre los dos bandos. A través de la cortina, el indicador dirá «Sin tiro · humo M18».');
  if(VIEW_MODE!=='3d')toast('La vista 3D no ha arrancado en este dispositivo: la prueba del humo se juega igual en la vista clásica.');
}
export async function quickFlash(ctx){
  await preloadNativeGrids();
  const {myNation,setup}=ctx;
  if(isNationWorld()&&!myNation){toast('Primero elige una nación aquí abajo y confírmala: en cuanto entres, este mismo botón te despliega con tu Comando listo.');return;}
  setup.mode='baliza';setup.campaignMission=0;setup.isTutorial=false;setup.campaignId=null;setup.fmt=4;setup.opp='ia';setup.map=isNationWorld()?'sam3d01':'almacen';setup.skinA=isNationWorld()?'nacion':'estandar';setup.skinB=isNationWorld()?'nacion':'estandar';setup.rivalNation=null;setup.difficulty='normal';setup.dailyChallenge=null;setup.dailyLink=null;setup.dailyReplay=false;setup.matchSeed=null;
  const mk=role=>({role:role,weapon:quickWeapon('A',role)});
  const mkB=role=>({role:role,weapon:quickWeapon('B',role)});
  setViewMode3('3d');
  document.querySelectorAll('#viewSeg button').forEach(b=>b.classList.toggle('on',b.dataset.view==='3d'));
  startGame(DEFAULT_SQUADS[4].map(mk),DEFAULT_SQUADS[4].map(mkB));
  const cmd=ctx.G?ctx.G.units.find(u=>u.team==='A'&&u.role==='Comando'&&u.alive):null;
  if(cmd)selectUnit(cmd);
  toast(isNationWorld()?'Tu Comando va seleccionado y lleva 2 aturdidoras de academia: acércalo al enemigo, pulsa «Aturdidora de academia» y deja caer el fogonazo sobre un grupo. Los aturdidos llevarán la marca ATURDIDO encima, no devolverán el fuego y empezarán su turno con −6 ⚡ y −25 de puntería.':'Tu Comando va seleccionado y lleva 2 aturdidoras M84: acércalo al enemigo, pulsa «Aturdidora M84» y deja caer el fogonazo sobre un grupo. Los aturdidos llevarán la marca ATURDIDO encima, no devolverán el fuego y empezarán su turno con −6 ⚡ y −25 de puntería.');
  if(VIEW_MODE!=='3d')toast(isNationWorld()?'La vista 3D no ha arrancado en este dispositivo: la prueba de la aturdidora de academia se juega igual en la vista clásica.':'La vista 3D no ha arrancado en este dispositivo: la prueba de la M84 se juega igual en la vista clásica.');
}
