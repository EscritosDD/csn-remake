'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.dirname(__dirname);
globalThis.G = null;
globalThis.W = 12;
globalThis.H = 12;
globalThis.BEACON = [];
globalThis.TURRET_POS = { x: 5, y: 5 };
globalThis.NATIVE_GRID = null;
globalThis.SPAWNS_A = [{x:0,y:3},{x:0,y:5},{x:1,y:6},{x:0,y:7},{x:0,y:6}];
globalThis.SPAWNS_B = [{x:11,y:8},{x:11,y:6},{x:10,y:5},{x:11,y:4},{x:11,y:5}];

let boardPromise;
function loadBoard() {
  if (!boardPromise) boardPromise = import('../src/game/board.js');
  return boardPromise;
}
async function loadMap(mapId) {
  const board = await loadBoard();
  const map = board.buildMap(mapId);
  globalThis.G = { map, units: [], deployed: [], drone: null, smoke: [] };
  return { board, map };
}

test('heightAt es 0 en mapas planos y la plataforma de azotea01 vale 1', async () => {
  const { board, map } = await loadMap('almacen');
  assert.deepEqual(map.heights, {});
  assert.equal(map.stairs.size, 0);
  for (let y = 0; y < 12; y++) for (let x = 0; x < 12; x++) assert.equal(board.heightAt(x, y), 0);
  const az = await loadMap('azotea01');
  for (let y = 4; y <= 7; y++) for (let x = 4; x <= 7; x++) assert.equal(az.board.heightAt(x, y), (x === 4 && y === 4) || (x === 7 && y === 7) ? 0 : 1, x + ',' + y);
  assert.equal(az.board.heightAt(5, 3), 0);
  assert.equal(az.board.heightAt(0, 5), 0);
  assert.ok(az.board.stairAt(5, 3) && az.board.stairAt(6, 8) && az.board.stairAt(3, 5) && az.board.stairAt(8, 6));
  assert.equal(az.board.tileWorldY(5, 5), az.board.HEIGHT_WORLD_Y);
  assert.equal(az.board.tileWorldY(0, 0), 0);
});

test('canStep sube solo por escalera, baja libre y prohíbe saltos de más de 1', async () => {
  const { board } = await loadMap('azotea01');
  assert.equal(board.canStep(5, 3, 5, 4, true), true);
  assert.equal(board.canStep(3, 5, 4, 5, true), true);
  assert.equal(board.canStep(8, 6, 7, 6, true), true);
  assert.equal(board.canStep(6, 8, 6, 7, true), true);
  assert.equal(board.canStep(7, 3, 7, 4, true), false);
  assert.equal(board.canStep(3, 4, 4, 4, true), true);
  assert.equal(board.canStep(8, 4, 7, 4, true), false);
  assert.equal(board.canStep(4, 8, 4, 7, true), false);
  assert.equal(board.canStep(7, 4, 7, 3, true), true);
  assert.equal(board.canStep(4, 4, 3, 4, true), true);
  assert.equal(board.canStep(5, 4, 5, 3, true), true);
  assert.equal(board.canStep(5, 3, 5, 2, true), true);
  const dest = await loadMap('azotea01');
  dest.map.stairs.add('7,4');
  assert.equal(dest.board.canStep(7, 3, 7, 4, true), true);
  const jump = await loadMap('azotea01');
  jump.map.heights['5,4'] = 2;
  assert.equal(jump.board.canStep(5, 3, 5, 4, true), false);
  assert.equal(jump.board.canStep(5, 4, 5, 3, true), false);
});

test('reachable cobra doble el paso que sube', async () => {
  const { board } = await loadMap('azotea01');
  const espia = { x: 3, y: 5, role: 'Espía', team: 'A' };
  const reach = board.reachable(espia, 3);
  assert.equal(reach.get('2,5'), 1);
  assert.equal(reach.get('4,5'), 2);
  assert.equal(reach.get('5,5'), 3);
  assert.equal(reach.get('4,4'), 2);
  const short = board.reachable({ x: 2, y: 5, role: 'Espía', team: 'A' }, 2);
  assert.equal(short.get('3,5'), 1);
  assert.equal(short.has('4,5'), false);
  const comando = board.reachable({ x: 3, y: 5, role: 'Comando', team: 'A' }, 6);
  assert.equal(comando.get('4,5'), 4);
  assert.equal(comando.get('5,5'), 6);
});

test('reachable en mapas planos coincide con el BFS de coste uniforme anterior', async () => {
  const board = await loadBoard();
  const oldReachable = (unit, budget) => {
    const mc = board.moveCostOf(unit);
    const dirs = (unit && unit.team === 'B') ? [[-1,0],[1,0],[0,-1],[0,1]] : [[1,0],[-1,0],[0,1],[0,-1]];
    const seen = new Map(); const key = (x, y) => x + ',' + y;
    const q = [{ x: unit.x, y: unit.y, d: 0 }]; seen.set(key(unit.x, unit.y), 0);
    while (q.length) { const c = q.shift(); if (c.d + mc > budget) continue;
      dirs.forEach(([dx, dy]) => { const nx = c.x + dx, ny = c.y + dy, k = key(nx, ny);
        if (nx < 0 || ny < 0 || nx >= 12 || ny >= 12 || seen.has(k)) return;
        if (!board.canStep(c.x, c.y, nx, ny, false)) return;
        seen.set(k, c.d + mc); q.push({ x: nx, y: ny, d: c.d + mc }); }); }
    seen.delete(key(unit.x, unit.y)); return seen;
  };
  for (const mapId of ['almacen', 'patio', 'sam3d01']) {
    await loadMap(mapId);
    for (const unit of [
      { x: 0, y: 5, role: 'Espía', team: 'A' },
      { x: 11, y: 6, role: 'Comando', team: 'B' },
      { x: 0, y: 3, role: 'Artillero', team: 'A' },
      { x: 5, y: 5, role: 'Médico', team: 'B' },
    ]) {
      for (const budget of [1, 3, 6, 12, 18]) {
        assert.deepEqual(
          [...board.reachable(unit, budget).entries()],
          [...oldReachable(unit, budget).entries()],
          mapId + ' ' + unit.role + ' ' + budget);
      }
    }
  }
});

test('hasLOS: la plataforma tapa entre suelos y desde arriba se ve por encima', async () => {
  const { board } = await loadMap('azotea01');
  assert.equal(board.hasLOS({ x: 2, y: 5 }, { x: 9, y: 5 }), false);
  assert.equal(board.hasLOS({ x: 5, y: 2 }, { x: 6, y: 9 }), false);
  assert.equal(board.hasLOS({ x: 5, y: 5 }, { x: 2, y: 5 }), true);
  assert.equal(board.hasLOS({ x: 6, y: 6 }, { x: 9, y: 6 }), true);
  assert.equal(board.hasLOS({ x: 2, y: 5 }, { x: 5, y: 5 }), true);
  assert.equal(board.hasLOS({ x: 5, y: 5 }, { x: 6, y: 6 }), true);
  assert.equal(board.hasLOS({ x: 1, y: 2 }, { x: 10, y: 2 }), false);
  assert.equal(board.hasLOS({ x: 5, y: 4 }, { x: 5, y: 0 }), false);
});

test('coverLevel baja un nivel disparando desde arriba', async () => {
  const { board, map } = await loadMap('azotea01');
  map.obstacles = map.obstacles.filter(o => o.type !== 'shelf');
  map.obstacles.push({ x: 4, y: 4, type: 'crate', hp: 50, maxHp: 50 });
  assert.equal(board.coverLevel({ x: 3, y: 4 }, { x: 5, y: 3 }), 2);
  assert.equal(board.coverLevel({ x: 3, y: 4 }, { x: 5, y: 4 }), 1);
  const clean = await loadMap('azotea01');
  assert.equal(clean.board.coverLevel({ x: 3, y: 4 }, { x: 5, y: 4 }), 0);
  assert.equal(clean.board.coverLevel({ x: 3, y: 4 }, { x: 1, y: 4 }), 2);
});

test('hitChance suma 8 desde arriba y resta 8 desde abajo', async () => {
  const { board } = await loadMap('azotea01');
  const weapon = { rng: 9, cat: 'Fusil' };
  assert.equal(board.hitChance({ x: 7, y: 6 }, { x: 0, y: 6 }, weapon), 85);
  assert.equal(board.hitChance({ x: 0, y: 6 }, { x: 7, y: 6 }, weapon), 69);
  const flat = await loadMap('almacen');
  assert.equal(flat.board.hitChance({ x: 0, y: 0 }, { x: 3, y: 0 }, weapon), 92);
});

test('azotea01: simetría 180 en todas las familias, sin solapes y baliza pareja', async () => {
  const { MAP_DEFS } = await import('../src/data/maps.js');
  const def = MAP_DEFS.azotea01;
  assert.equal(def.theme, 'yard');
  const sym = (list, withH) => {
    const s = new Set(list.map(p => p.join(',')));
    assert.equal(s.size, list.length, 'duplicados');
    for (const p of list) {
      const mirror = withH ? [11 - p[0], 11 - p[1], p[2]] : [11 - p[0], 11 - p[1]];
      assert.ok(s.has(mirror.join(',')), 'sin pareja ' + p);
    }
  };
  for (const k of ['walls', 'shelves', 'crates', 'barrels', 'medkits', 'stairs']) sym(def[k], false);
  sym(def.heights, true);
  assert.equal(def.heights.length, 14);
  assert.ok(def.heights.every(([x, y, h]) => x >= 4 && x <= 7 && y >= 4 && y <= 7 && h === 1));
  assert.deepEqual(def.stairs.slice().sort(), [[3,5],[5,3],[6,8],[8,6]].sort());
  const occupied = new Set();
  for (const k of ['walls', 'shelves', 'crates', 'barrels', 'medkits', 'stairs']) {
    for (const [x, y] of def[k]) {
      assert.ok(!occupied.has(x + ',' + y), 'solape ' + x + ',' + y);
      occupied.add(x + ',' + y);
      assert.ok(!(x >= 4 && x <= 7 && y >= 4 && y <= 7), 'pieza sobre la plataforma ' + x + ',' + y);
    }
  }
  const free = [[5,5],[6,5],[5,6],[6,6],[3,4],[8,7],[1,5],[10,5],[11,5],[10,6],[11,6],
    ...globalThis.SPAWNS_A.map(s => [s.x, s.y]), ...globalThis.SPAWNS_B.map(s => [s.x, s.y])];
  for (const [x, y] of free) assert.ok(!occupied.has(x + ',' + y), 'casilla clave ocupada ' + x + ',' + y);
  const { board } = await loadMap('azotea01');
  const beacon = [{x:5,y:5},{x:6,y:5},{x:5,y:6},{x:6,y:6}];
  const minTo = spawns => Math.min(...spawns.flatMap(s => beacon.map(b => board.pathDist(s, b))));
  assert.equal(minTo(globalThis.SPAWNS_A), minTo(globalThis.SPAWNS_B));
  assert.ok(minTo(globalThis.SPAWNS_A) < 99);
  for (const s of [...globalThis.SPAWNS_A, ...globalThis.SPAWNS_B]) {
    assert.equal(board.heightAt(s.x, s.y), 0);
    assert.ok(beacon.some(b => board.pathDist(s, b) < 99), 'spawn sin ruta ' + s.x + ',' + s.y);
  }
  assert.ok(board.pathDist({ x: 1, y: 5 }, { x: 10, y: 6 }) < 99);
});

test('el selector ofrece azotea01 en la rotación y el mundo original oculta la rotación', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const shell = fs.readFileSync(path.join(root, 'src', 'ui', 'ui-shell.js'), 'utf8');
  assert.match(html, /<button data-map="azotea01" data-nation-map="1" title="Azotea · Plataforma central — Eliminación · Baliza · Dominación · Escolta">Azotea · Plataforma central<\/button>/);
  assert.match(shell, /const nacionOnly=new Set\(NATION_MAP_IDS\)/);
  assert.match(shell, /if\(original&&nacionOnly\.has\(setup\.map\)\)setup\.map='almacen'/);
});
