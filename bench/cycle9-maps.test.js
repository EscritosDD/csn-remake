import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { MAP_DEFS } from '../src/data/maps.js';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const require = createRequire(import.meta.url);
const { loadEngine } = require('./engine.js');
const bc = require('./balance-cycle8.js');

let engine = null;
function getEngine() {
  if (!engine) { engine = loadEngine(); bc.prepare(engine); }
  return engine;
}
function start(g, o) {
  g.setWorldMode(o.world || g.WORLD_NATION);
  g.myNation = g.NATIONS[0];
  Object.assign(g.setup, {
    mode: o.mode, fmt: o.fmt || 4, opp: 'local', rivalNation: null,
    skinA: 'nacion', skinB: 'nacion', map: o.map || 'azotea01',
    difficulty: 'normal', campaignMission: 0,
    dailyChallenge: null, dailyLink: null, dailyReplay: false, matchSeed: null,
  });
  const roles = (o.fmt || 4) === 5 ? bc.ROLES5 : bc.ROLES4;
  g.startGame(bc.squad(g, roles, null), bc.squad(g, roles, null));
  g.G.matchSeed = 20261230; g.setTurnSeed(1, 'A');
  return g.G;
}
const has = (list, x, y) => (list || []).some(([px, py]) => px === x && py === y);

test('Ciclo 9 geometría: cuellos y carriles de los extremos medidos', () => {
  const des = MAP_DEFS.desierto01;
  assert.equal(has(des.shelves, 2, 5), false, 'Desierto: estantería fuera del cuello oeste del dron');
  assert.equal(has(des.shelves, 9, 6), false, 'Desierto: estantería fuera de la boca de extracción');
  assert.ok(has(des.shelves, 3, 3) && has(des.shelves, 8, 8) && has(des.shelves, 4, 5) && has(des.shelves, 7, 6), 'Desierto: parejas 180 recolocadas');
  const nie = MAP_DEFS.nieve01;
  assert.ok(has(nie.shelves, 4, 5) && has(nie.shelves, 7, 6), 'Nieve: estanterías en el carril central');
  for (const id of ['selva01', 'puerto01']) {
    assert.ok(has(MAP_DEFS[id].crates, 9, 5) && has(MAP_DEFS[id].crates, 2, 6),
      id + ': caja ante la extracción y su pareja 180');
  }
  const azo = MAP_DEFS.azotea01;
  assert.equal(azo.heights.length, 14, 'Azotea: dos esquinas de plataforma a ras de suelo');
  for (const [x, y] of [[4, 4], [7, 7]]) {
    assert.equal(azo.heights.some(([hx, hy]) => hx === x && hy === y), false, 'Azotea esquina ' + x + ',' + y);
  }
  const sam = MAP_DEFS.sam3d01;
  assert.ok(has(sam.walls, 3, 6) && has(sam.walls, 8, 5) && has(sam.crates, 6, 4), 'SAM: geometría original, los experimentos se revirtieron');
});

test('Ciclo 9 dron: 300 PV en Nación y 240 en el Archivo', () => {
  const g = getEngine();
  let G = start(g, { mode: 'escolta', map: 'selva01' });
  assert.equal(G.drone.hp, 300);
  assert.equal(G.drone.maxHp, 300);
  G = start(g, { mode: 'escolta', fmt: 5, map: 'selva01' });
  assert.equal(G.drone.hp, 300);
  assert.equal(G.drone.maxHp, 300);
  G = start(g, { mode: 'escolta', map: 'almacen', world: g.WORLD_ORIGINAL });
  assert.equal(G.drone.hp, 240);
  assert.equal(G.drone.maxHp, 240);
  const index = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.match(index, /data-world-nation-only>300 PV<\/span>/);
  assert.match(index, /data-world-original-only>240 PV<\/span>/);
});

test('Ciclo 9 Dominación: primero a 7 en Nación y a 10 en el Archivo', () => {
  const g = getEngine();
  const park = (G) => {
    G.units.filter(u => u.team === 'A').forEach((u, i) => { u.x = 0; u.y = i; });
    G.units.filter(u => u.team === 'B').forEach((u, i) => { u.x = 11; u.y = i; });
    G.round = 5;
  };
  let G = start(g, { mode: 'dominacion', map: 'azotea01' });
  park(G); G.dom.A = 7; G.dom.B = 2;
  g.endTurn(); g.endTurn();
  assert.equal(G.over, true, 'Nación cierra al llegar a 7 al completar la ronda');
  assert.equal(G.winner, 'A');

  G = start(g, { mode: 'dominacion', map: 'almacen', world: g.WORLD_ORIGINAL });
  park(G); G.dom.A = 7; G.dom.B = 2;
  g.endTurn(); g.endTurn();
  assert.equal(G.over, false, 'Archivo no cierra a 7');
  G.dom.A = 10;
  g.endTurn(); g.endTurn();
  assert.equal(G.over, true, 'Archivo cierra a 10');
  assert.equal(G.winner, 'A');

  const shell = fs.readFileSync(path.join(ROOT, 'src', 'ui', 'ui-shell.js'), 'utf8');
  assert.match(shell, /DOM_TARGET=10, DOM_TARGET_NATION=7/);
  assert.match(shell, /export function domTarget\(\)\{return isNationWorld\(\)\?DOM_TARGET_NATION:DOM_TARGET;\}/);
  const index = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.match(index, /data-world-nation-only>7<\/span> puntos/);
  assert.match(index, /data-world-original-only>10<\/span>/);
  const story = fs.readFileSync(path.join(ROOT, 'src', 'data', 'story.js'), 'utf8');
  assert.match(story, /llega a 7 puntos/);
});
