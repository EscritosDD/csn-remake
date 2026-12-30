import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PATTERN_CAST, OWN_CAST, ORIG_CAST } from '../src/data/cast.js';
import { ROLE_NAMES } from '../src/data/roles.js';
import { ARMAS_PROPIAS } from '../src/data/armas-propias.js';
import { nationWeaponVisualId } from '../src/data/nation-weapons.js';
import { NATION_KIT_NAMES, kitName, kitText, roleTeamLabel, secondaryWeaponId } from '../src/data/nation-kit.js';
import { setWorldMode, WORLD_NATION, WORLD_ORIGINAL } from '../src/data/worlds.js';
import { NATION_MAP_IDS } from '../src/data/nation-maps.js';
import { WEAPONS } from '../src/data/weapons.js';
import { NATION_SKINS, nationSkinForRole, nationSkinLoad, nationSkinSet } from '../src/data/nation-skins.js';
import { lsRemove } from '../src/core/storage.js';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('Tropas de Nación abre el cuerpo sin equipamiento y Armería selecciona fichas', () => {
  const troops = read('src/viewer/troop-cards.js');
  const studio = troops.slice(troops.indexOf('function tcNationStudio'), troops.indexOf('function tcBuildFilters'));
  assert.match(studio, /weapon:'',bodyOnly:true/);
  assert.doesNotMatch(studio, /defaultWeapon|weaponDisplayName|data-weapon-select/);
  assert.match(studio, /Modelo en preparación/);
  assert.match(read('src/viewer/main.js'), /const rawWanted=viewer\.bodyOnly\?'':viewer\.weapon/);
  const armory = read('src/ui/arsenal.js');
  assert.match(armory, /data-armory-select/);
  assert.match(armory, /aria-pressed=/);
  assert.match(armory, /nation-armory-art/);
});

test('Nación: skins base disponibles y variantes pendientes sin selección', () => {
  for (const role of ROLE_NAMES) {
    assert.ok(NATION_SKINS[role].length > 1);
    assert.equal(nationSkinForRole(role, 'inexistente').id, 'base');
    assert.equal(nationSkinSet(role, 'camuflaje'), false);
    assert.equal(nationSkinSet(role, 'base'), true);
    assert.equal(nationSkinLoad()[role], 'base');
  }
  assert.equal(NATION_SKINS.Francotirador[0].model, 'francotirador');
  assert.equal(NATION_SKINS.Artillero[0].model, null);
  lsRemove('csn_nation_skins_v1');
});

test('Nación: 7 tropas patrón, una por rol, sin cuerpos IPA', () => {
  assert.equal(PATTERN_CAST.length, 7);
  assert.deepEqual(PATTERN_CAST.map(c => c.role).sort(), [...ROLE_NAMES].sort());
  assert.equal(OWN_CAST.length, 0);
  for (const entry of PATTERN_CAST) {
    assert.equal(entry.patternBody, 'francotirador', entry.name);
    assert.equal(entry.weapon, 'csn_m82_barrett', entry.name);
    assert.ok(!/Soldier_|Agent_|Medic|Engineer|Commander/.test(entry.body), entry.name);
  }
  assert.equal(ORIG_CAST.length, 19, 'el Archivo original conserva sus 19 personajes');
});

test('Nación: representación de arma única y secundaria propia', () => {
  setWorldMode(WORLD_NATION);
  assert.equal(ARMAS_PROPIAS.length, 105);
  for (const weapon of ARMAS_PROPIAS) {
    assert.equal(nationWeaponVisualId(weapon.id), 'csn_m82_barrett', weapon.id);
  }
  const secondary = secondaryWeaponId();
  assert.notEqual(secondary, 'M9');
  assert.deepEqual(
    [WEAPONS[secondary].dmg, WEAPONS[secondary].rng, WEAPONS[secondary].cost],
    [22, 3, 1], 'la secundaria de academia conserva las cifras de la M9');
  setWorldMode(WORLD_ORIGINAL);
  assert.equal(secondaryWeaponId(), 'M9', 'el Archivo original conserva la M9');
  setWorldMode(WORLD_NATION);
});

test('Nación: kit de academia sin nombres del original y rótulos rol/bando', () => {
  setWorldMode(WORLD_NATION);
  const names = Object.values(NATION_KIT_NAMES).join(' ');
  assert.doesNotMatch(names, /M67|M18|M84|Claymore|M2 Browning|IFAK|Trunkquilizer|M9/);
  assert.equal(kitName('grenade'), 'Granada de academia');
  assert.equal(kitName('mine'), 'Mina de proximidad de academia');
  assert.equal(kitText('Humo M18 y Claymore M18A1 con la M9'),
    'Humo de academia y Mina de proximidad de academia con la secundaria de academia');
  assert.equal(roleTeamLabel('Médico', 'A'), 'MÉDICO · J1');
  assert.equal(roleTeamLabel('Espía', 'B'), 'ESPÍA · RIVAL');
  setWorldMode(WORLD_ORIGINAL);
  assert.equal(kitName('grenade'), 'Granada M67');
  assert.equal(kitText('Humo M18'), 'Humo M18', 'el Archivo original no se renombra');
  setWorldMode(WORLD_NATION);
});

test('Nación: armería, cuartel e inspector sin contenido del original', () => {
  const arsenal = read('src/ui/arsenal.js');
  assert.match(arsenal, /if\(isNationWorld\(\)\)\{\s*\n\s*const grid=document\.getElementById\('deployableGrid'\);if\(grid\)grid\.innerHTML='';/);
  assert.match(arsenal, /buildNationKitPanel\(\)/);
  assert.match(arsenal, /export function openDeployable3D\(key\)\{\s*\n\s*if\(isNationWorld\(\)\)return false;/);
  const barracks = read('src/ui/barracks.js');
  assert.match(barracks, /if\(isNationWorld\(\)\)\{el\.innerHTML='';return;\}/,
    'el catálogo de 52 habilidades no se construye en Nación');
  assert.doesNotMatch(barracks, /OWN_CAST/);
  const inspector = read('src/viewer/inspector.js');
  assert.match(inspector, /if\(spec\.kind==='props'\)return false;/);
  assert.match(inspector, /filter\(entry=>!isNationWorld\(\)\|\|entry\.own\)/);
  assert.match(inspector, /Arma de representación/);
  const index = read('index.html');
  assert.match(index, /id="nationKitPanel" data-world-nation-only/);
  assert.match(index, /data-world-original-only style="margin-top:16px"><span class="help-tip-wrap"><button type="button" class="help-tip" aria-label="Ayuda: granadas, torretas y equipo"/);
});

test('Nación: partida con patrón, rótulos y sonido sintetizado', () => {
  const soldiers = read('src/render3d/soldiers.js');
  assert.match(soldiers, /if\(nation&&!PATTERN_MODELS\['francotirador-partida'\]\)return makeSoldier3\(un\);/,
    'sin patrón cargado no se cae a un cuerpo IPA en Nación');
  assert.match(soldiers, /if\(nation\|\|un\.weapon===PATTERN_WEAPON_ID\)attachPatternGun/);
  assert.match(soldiers, /makeRoleTeamLabel\(un\)/);
  const combat = read('src/game/combat.js');
  assert.match(combat, /patternBody:nationWorld\?'francotirador'/);
  assert.match(combat, /charAbilities:nationWorld\?\[\]/);
  assert.match(combat, /!NATION_MAP_IDS\.includes\(setup\.map\)\)setup\.map='azotea01'/);
  const sprites = read('src/render2d/sprites.js');
  assert.match(sprites, /export function getSpriteImage\(un\)\{\s*\n\s*if\(isNationWorld\(\)\)return null;/);
  assert.match(sprites, /drawRoleTeamPill\(un,cx,cy,S\)/);
  const sound = read('src/audio/sound.js');
  assert.match(sound, /export function auPlay\(path,vol,loop\)\{\s*\n\s*if\(isNationWorld\(\)\)return null;/,
    'ningún asset de audio del original suena en Nación');
  assert.match(sound, /NATION_VOICE_BASE/);
  assert.match(sound, /nationLoop\('music'\)/);
  const card = read('src/ui/unit-card.js');
  assert.match(card, /assets\\\/ui\\\/orig\\\//, 'la tarjeta retira los iconos del original en Nación');
  assert.match(card, /!isNationWorld\(\)&&unitHasAction\(u,'trunk'\)/);
});

test('Nación: solo los 6 mapas propios en configurador e historia', () => {
  assert.deepEqual([...NATION_MAP_IDS].sort(),
    ['azotea01', 'desierto01', 'nieve01', 'puerto01', 'sam3d01', 'selva01']);
  const shell = read('src/ui/ui-shell.js');
  assert.match(shell, /\(!original&&!nacionOnly\.has\(x\.dataset\.map\)\)/);
  assert.match(shell, /if\(!original&&!nacionOnly\.has\(setup\.map\)\)setup\.map='azotea01';/);
  const story = read('src/data/story.js');
  for (const match of story.matchAll(/map: '([^']+)'/g)) {
    assert.ok(NATION_MAP_IDS.includes(match[1]), 'capítulo de historia con mapa no propio: ' + match[1]);
  }
  const quick = read('src/game/quick.js');
  assert.match(quick, /NATION_MAP_IDS\.includes\(mapId\)\?mapId:'azotea01'/);
});

test('Archivo original completo: personajes, armas, desplegables y campaña', () => {
  assert.equal(ORIG_CAST.filter(c => c.play).length, 19);
  const index = read('index.html');
  assert.match(index, /Desplegables y objetos \(10\)/);
  assert.match(index, /Habilidades del original \(52\)/);
  assert.match(index, /Operación Londres/);
  const viewer = read('src/viewer/main.js');
  const weapons = viewer.split('const viewerWeaponFiles=[')[1].split('];')[0];
  assert.equal((weapons.match(/'/g) || []).length / 2, 23, 'las 23 armas del original siguen en el visor');
  const missions = read('src/game/missions.js');
  assert.match(missions, /if\(!isNationWorld\(\)&&winner==='A'&&G\.opp==='ia'/,
    'las monedas solo se conceden fuera de Nación');
});

test('Ciclo 4: kitText renombra también el kit genérico heredado', () => {
  setWorldMode(WORLD_NATION);
  const out = kitText('Escudo antidisturbios, cóctel molotov, Teletransporte, Barrido detector, ' +
    'Kit de herramientas, Caja de salud, Granada de gas, Bomba de abejas, Tranquilizante, ' +
    'Cañón de agua, Artillería, Láser orbital y Cobertura desplegable. Sin Claymores. Tree Mendez.');
  assert.doesNotMatch(out, /antidisturbios|molotov|Teletransporte|detector|Tree Mendez|Claymores/);
  assert.match(out, /Escudo de academia/);
  assert.match(out, /incendiaria de academia/);
  assert.match(out, /Salto de academia/);
  assert.match(out, /Sin minas de proximidad de academia/);
  assert.doesNotMatch(kitText('Kit de herramientas de academia'), /de academia de academia/);
  setWorldMode(WORLD_ORIGINAL);
  assert.equal(kitText('Escudo antidisturbios'), 'Escudo antidisturbios');
  setWorldMode(WORLD_NATION);
});

test('Ciclo 4: panel Equipo de Nación completo y con cifras reales', () => {
  const arsenal = read('src/ui/arsenal.js');
  assert.doesNotMatch(arsenal, /heavyTurret/, 'la clave rota no vuelve');
  const panel = arsenal.split('export function buildNationKitPanel()')[1];
  assert.equal((panel.match(/\[kitName\(/g) || []).length, 21, 'las 21 piezas del kit real');
  assert.match(panel, /kitName\('rocketTurret'\)[^\n]*100 PV[^\n]*5 ⚡/);
  assert.match(panel, /kitName\('mine'\)[^\n]*60 al pisarla[^\n]*3 ⚡/);
  assert.match(arsenal, /Cuerpo patrón Tripo · Antimaterial Barrett M82-Air/,
    'la tabla de roles no describe siluetas del original en Nación');
});

test('Ciclo 4: guardas de mundo y Archivo sin nación', () => {
  const main = read('src/main.js');
  assert.match(main, /async function deployMissionData\(mission,mode,idx\)\{\s*\n\s*if\(getWorldMode\(\)!==WORLD_ORIGINAL\)/);
  assert.match(main, /async function launchFirstMatch\(spec\)\{\s*\n\s*if\(getWorldMode\(\)!==WORLD_NATION\)/);
  const shell = read('src/ui/ui-shell.js');
  assert.match(shell, /export function showCampaignView\(\)\{\s*\n\s*if\(getWorldMode\(\)!==WORLD_ORIGINAL\)return;/);
  assert.match(shell, /export function showStoryView\(\)\{\s*\n\s*if\(getWorldMode\(\)!==WORLD_NATION\)return;/);
  assert.match(shell, /isNationWorld\(\)&&\(mode==='campana'\|\|mode==='tutorial'\)/);
  const quick = read('src/game/quick.js');
  assert.equal((quick.match(/isNationWorld\(\)&&!myNation/g) || []).length, 3,
    'el rápido solo exige nación en Nación');
  const combat = read('src/game/combat.js');
  assert.match(combat, /myNation\|\|NATIONS\[0\]/, 'startGame no revienta sin nación en el Archivo');
  assert.match(combat, /isNationWorld\(\)&&\(setup\.mode==='campana'/,
    'un modo del Archivo no despliega en Nación');
  const gadgets = read('src/game/gadgets.js');
  assert.match(gadgets, /export function throwTrunk\(u,x,y\)\{\s*\n\s*if\(isNationWorld\(\)\)/);
});

test('Ciclo 4: Nación no descarga el IPA ni las rejillas del Archivo', () => {
  const assets = read('src/render3d/assets-real.js');
  assert.match(assets, /export function loadNationPatternAssets/);
  assert.match(assets, /return isNationWorld\(\)\?loadNationPatternAssets\(ctx\):loadOriginalSoldierAssets\(ctx\);/);
  const nationFn = assets.split('export function loadNationPatternAssets')[1].split('export function loadOriginalSoldierAssets')[0];
  assert.doesNotMatch(nationFn, /soldier_clips|assets\/soldier|cast\//,
    'la carga de Nación no toca ficheros del original');
  const board = read('src/game/board.js');
  assert.match(board, /export function preloadNativeGrids\(\)\{[\s\S]*?if\(isNationWorld\(\)\)return Promise\.resolve\(\);/);
  const sprites = read('src/render3d/real-sprites.js');
  assert.match(sprites, /PATTERN_MODELS\['francotirador-partida'\]/,
    'el retrato del patrón no espera al IPA');
});

test('Ciclo 4: cómo se juega con cifras por mundo', () => {
  const index = read('index.html');
  assert.match(index, /<details class="rule" data-world-nation-only><summary><b>8 · Guerra de Naciones<\/b>/);
  assert.doesNotMatch(index, /en los trece tableros/);
  assert.match(index, /data-world-nation-only>300 PV<\/span>/);
  assert.match(index, /109 misiones en orden/);
  assert.doesNotMatch(index, /Seis misiones en orden/);
});
