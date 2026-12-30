'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.dirname(__dirname);
const SPA = [[0,3],[0,5],[1,6],[0,7],[0,6]];
const SPB = [[11,8],[11,6],[10,5],[11,4],[11,5]];
const BEACON = [[5,5],[6,5],[5,6],[6,6]];
const DOM = [[3,4],[8,7]];
const EXT = [[10,5],[11,5],[10,6],[11,6]];

async function loadData() {
  const maps = await import('../src/data/maps.js');
  const nation = await import('../src/data/nation-maps.js');
  return { MAP_DEFS: maps.MAP_DEFS, ...nation };
}

test('la rotación de Nación son 6 mapas con teatro propio y los 4 modos', async () => {
  const { MAP_DEFS, NATION_MAP_ROTATION, NATION_MAP_IDS } = await loadData();
  assert.equal(NATION_MAP_ROTATION.length, 6);
  assert.deepEqual(NATION_MAP_IDS, ['azotea01','sam3d01','puerto01','desierto01','nieve01','selva01']);
  assert.equal(new Set(NATION_MAP_ROTATION.map(m => m.theatre)).size, 6);
  for (const entry of NATION_MAP_ROTATION) {
    assert.ok(MAP_DEFS[entry.id], 'sin definición ' + entry.id);
    assert.deepEqual(entry.modes, ['eliminacion','baliza','dominacion','escolta'], entry.id);
    assert.ok(entry.desc.length > 20, entry.id);
  }
});

test('cada mapa de la rotación es válido: simetría, conexión y objetivos alcanzables', async () => {
  const { MAP_DEFS, NATION_MAP_IDS } = await loadData();
  for (const id of NATION_MAP_IDS) {
    const def = MAP_DEFS[id];
    const occ = new Map();
    for (const k of ['walls','shelves','crates','barrels','medkits','stairs']) {
      const list = def[k] || [];
      const s = new Set(list.map(p => p.join(',')));
      assert.equal(s.size, list.length, id + ' duplicados en ' + k);
      for (const [x, y] of list) {
        assert.ok(s.has((11-x) + ',' + (11-y)), id + ' sin pareja 180 en ' + k + ' ' + x + ',' + y);
        assert.ok(!occ.has(x + ',' + y), id + ' solape en ' + x + ',' + y);
        occ.set(x + ',' + y, k);
      }
    }
    const hgt = new Map((def.heights || []).map(([x,y,h]) => [x + ',' + y, h]));
    for (const [x, y, h] of def.heights || []) {
      assert.equal(hgt.get((11-x) + ',' + (11-y)), h, id + ' altura sin pareja ' + x + ',' + y);
      assert.ok(!occ.has(x + ',' + y), id + ' pieza sobre altura ' + x + ',' + y);
    }
    for (const [x, y] of def.stairs || []) {
      const nearHeight = [[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy]) => hgt.has((x+dx) + ',' + (y+dy)));
      assert.ok(nearHeight, id + ' escalera sin altura al lado ' + x + ',' + y);
    }
    for (const [x, y] of [...SPA, ...SPB, ...BEACON, ...DOM, ...EXT, [1,5]]) {
      assert.ok(!occ.has(x + ',' + y), id + ' casilla clave ocupada ' + x + ',' + y);
    }
    for (const [x, y] of [...SPA, ...SPB, [1,5], ...EXT]) {
      assert.ok(!hgt.has(x + ',' + y), id + ' despliegue o extracción en altura ' + x + ',' + y);
    }
    const blocked = (x, y) => { const t = occ.get(x + ',' + y); return t && t !== 'medkits' && t !== 'stairs'; };
    const canStep = (x0, y0, x1, y1) => {
      if (x1 < 0 || y1 < 0 || x1 > 11 || y1 > 11 || blocked(x1, y1)) return false;
      const dh = (hgt.get(x1 + ',' + y1) || 0) - (hgt.get(x0 + ',' + y0) || 0);
      if (Math.abs(dh) > 1) return false;
      if (dh > 0 && occ.get(x0 + ',' + y0) !== 'stairs' && occ.get(x1 + ',' + y1) !== 'stairs') return false;
      return true;
    };
    const bfs = (sx, sy) => {
      const seen = new Map([[sx + ',' + sy, 0]]);
      const q = [{ x: sx, y: sy, d: 0 }];
      while (q.length) {
        const c = q.shift();
        for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
          const nx = c.x + dx, ny = c.y + dy, k = nx + ',' + ny;
          if (seen.has(k) || !canStep(c.x, c.y, nx, ny)) continue;
          seen.set(k, c.d + 1); q.push({ x: nx, y: ny, d: c.d + 1 });
        }
      }
      return seen;
    };
    let free = 0;
    for (let y = 0; y < 12; y++) for (let x = 0; x < 12; x++) if (!blocked(x, y)) free++;
    assert.equal(bfs(0, 0).size, free, id + ' casillas libres no conectadas');
    const minTo = (from, to) => Math.min(...from.flatMap(([sx, sy]) => {
      const m = bfs(sx, sy);
      return to.map(([x, y]) => m.get(x + ',' + y) ?? 99);
    }));
    assert.equal(minTo(SPA, BEACON), minTo(SPB, BEACON), id + ' baliza desigual');
    assert.ok(minTo(SPA, BEACON) < 99, id + ' baliza inalcanzable');
    assert.ok(minTo([[1,5]], EXT) < 99, id + ' ruta del dron inalcanzable');
    for (const [x, y] of [...BEACON, ...DOM, ...EXT]) {
      assert.ok(minTo(SPA, [[x,y]]) < 99 && minTo(SPB, [[x,y]]) < 99, id + ' objetivo inalcanzable ' + x + ',' + y);
    }
  }
});

test('el configurador ofrece la rotación con teatro y modos y conserva los compartidos', async () => {
  const { NATION_MAP_ROTATION } = await loadData();
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const shell = fs.readFileSync(path.join(root, 'src', 'ui', 'ui-shell.js'), 'utf8');
  const css = fs.readFileSync(path.join(root, 'styles', 'layout.css'), 'utf8');
  assert.match(html, /id="mapNationHead">Rotación de Nación · 6 mapas propios</);
  assert.match(html, />Tableros compartidos</);
  for (const entry of NATION_MAP_ROTATION) {
    const re = new RegExp('<button data-map="' + entry.id + '" data-nation-map="1" title="[^"]*' + entry.theatre + '[^"]*Eliminación · Baliza · Dominación · Escolta">[^<]*' + entry.theatre);
    assert.match(html, re, 'botón de rotación ' + entry.id);
  }
  for (const shared of ['almacen','patio','skirmish01','skirmish02','skirmish','skirmish04','skirmish05','skirmish06','skirmish07','skirmish08','skirmish09','skirmish10','skirmish11']) {
    assert.match(html, new RegExp('data-map="' + shared + '"'), 'compartido perdido ' + shared);
  }
  assert.match(shell, /const nacionOnly=new Set\(NATION_MAP_IDS\)/);
  assert.match(shell, /nationMapModesText\(mapId\)/);
  assert.match(css, /button\[data-nation-map\]\{font-size:18px;[^}]*min-height:56px/);
  assert.match(css, /\.map-group-head\{[^}]*font-size:18px/);
});

test('la IA valora la altura según el alcance y defiende la baliza con tiro limpio', async () => {
  const { aiHeightAdjust, aiObjectiveHold } = await import('../src/game/ai-height.js');
  assert.ok(aiHeightAdjust(1, 0, 9) < aiHeightAdjust(1, 0, 5));
  assert.ok(aiHeightAdjust(1, 0, 5) < aiHeightAdjust(1, 0, 3));
  assert.ok(aiHeightAdjust(1, 0, 3) < 0);
  assert.equal(aiHeightAdjust(0, 0, 9), 0);
  assert.equal(aiHeightAdjust(1, 1, 9), 0);
  assert.ok(aiHeightAdjust(0, 1, 9) > 0);
  assert.equal(aiObjectiveHold('baliza', true, true), true);
  assert.equal(aiObjectiveHold('baliza', true, false), false);
  assert.equal(aiObjectiveHold('baliza', false, true), false);
  assert.equal(aiObjectiveHold('eliminacion', true, true), false);
  const ai = fs.readFileSync(path.join(root, 'src', 'game', 'ai.js'), 'utf8');
  assert.match(ai, /aiHeightAdjust\(heightAt\(x,y\)/);
  assert.match(ai, /aiObjectiveHold\(effMode\(G\),inBeacon\(u\.x,u\.y\),hasCleanShot\)/);
});
