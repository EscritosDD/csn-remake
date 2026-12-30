'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { wilson, pairedCI, quantile, mulberry32, dominatedWeapons, MAPS, MODES } = require('./lab.js');
const { loadEngine, playGame } = require('./engine.js');

test('laboratorio: intervalos y cuantiles del método', () => {
  const [lo, hi] = wilson(50, 100);
  assert.ok(Math.abs(lo - 0.4038) < 0.001 && Math.abs(hi - 0.5962) < 0.001, lo + '-' + hi);
  assert.deepEqual(wilson(0, 0), [0, 1]);
  const ci = pairedCI([0, 0.5, 1, 0.5]);
  assert.equal(ci.mean, 0.5);
  assert.ok(ci.lo < 0.5 && ci.hi > 0.5);
  assert.equal(quantile([1, 2, 3, 4], 0.5), 2.5);
  const rng = mulberry32(42);
  const seq = [rng(), rng(), rng()];
  const rng2 = mulberry32(42);
  assert.deepEqual(seq, [rng2(), rng2(), rng2()]);
});

test('laboratorio: misma semilla reproduce la partida y el espejo intercambia bandos', async () => {
  const g = loadEngine();
  const squad = () => ['Comando', 'Francotirador', 'Médico', 'Ingeniero']
    .map(r => ({ role: r, weapon: g.defaultNationWeaponForRole(r) }));
  const opts = { mode: 'baliza', map: 'azotea01', fmt: 4, seed: 424242, world: g.WORLD_ORIGINAL };
  const a = await playGame(g, { ...opts, squadA: squad(), squadB: squad(), heat: true });
  const b = await playGame(g, { ...opts, squadA: squad(), squadB: squad(), heat: true });
  assert.equal(a.winner, b.winner);
  assert.equal(a.rounds, b.rounds);
  assert.equal(a.hpA, b.hpA);
  assert.ok(Object.keys(a.heat.visit).length > 10, 'mapa de calor con casillas pisadas');
  assert.ok(a.over, 'la partida termina');
});

test('laboratorio: detección de armas estrictamente dominadas', async () => {
  const { ARMAS_PROPIAS } = await import('../src/data/armas-propias.js');
  assert.equal(ARMAS_PROPIAS.length, 105);
  const fake = [
    { id: 'a', name: 'A', role: 'R', slot: 'Principal', cat: 'C', dmg: 10, rng: 3, cost: 2 },
    { id: 'b', name: 'B', role: 'R', slot: 'Principal', cat: 'C', dmg: 12, rng: 3, cost: 2 },
    { id: 'c', name: 'C', role: 'R', slot: 'Principal', cat: 'C', dmg: 9, rng: 5, cost: 2 },
    { id: 'd', name: 'D', role: 'R', slot: 'Alternativa', cat: 'C', dmg: 20, rng: 5, cost: 1 },
  ];
  assert.deepEqual(dominatedWeapons(fake).map(w => w.id), ['a']);
  const dominated = dominatedWeapons(ARMAS_PROPIAS);
  assert.ok(dominated.length <= 39,
    'dominadas ' + dominated.length + ' > 39 tras el ajuste del laboratorio (41 medidas): ' + dominated.map(w => w.name).join(', '));
});

test('laboratorio: dron de Escolta reforzado solo en Nación e imports reales', () => {
  const root = path.join(__dirname, '..');
  const shell = fs.readFileSync(path.join(root, 'src/ui/ui-shell.js'), 'utf8');
  const combat = fs.readFileSync(path.join(root, 'src/game/combat.js'), 'utf8');
  const turn = fs.readFileSync(path.join(root, 'src/game/turn.js'), 'utf8');
  assert.match(shell, /ESCORT_DRONE_HP=240/);
  assert.match(shell, /ESCORT_DRONE_HP_NATION=300/);
  assert.match(combat, /import \{[^}]*ESCORT_DRONE_HP_NATION[^}]*\} from '\.\.\/ui\/ui-shell\.js'/);
  assert.match(combat, /isNationWorld\(\)\?ESCORT_DRONE_HP_NATION:ESCORT_DRONE_HP/);
  assert.match(turn, /ESCORT_GUIDES_PER_ROUND \} from '\.\.\/ui\/ui-shell\.js'/);
});

test('laboratorio: resultados fijados con muestra y umbrales declarados', () => {
  const file = path.join(__dirname, 'lab-results.json');
  if (!fs.existsSync(file)) return;
  const R = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.equal(R.mirror.length, MAPS.length * MODES.length);
  for (const r of R.mirror) {
    assert.ok(r.pairs >= 60, r.map + ' ' + r.mode + ' parejas ' + r.pairs);
    assert.equal(r.guard, 0, r.map + ' ' + r.mode + ' sin resolver');
    assert.ok(r.shareA >= 0.05 && r.shareA <= 0.85, r.map + ' ' + r.mode + ' cuota A ' + r.shareA);
    assert.ok(r.wilson95[0] <= r.shareA && r.shareA <= r.wilson95[1]);
  }
  for (const mode of MODES) assert.ok(R.mirrorByMode[mode].pairs >= 360, 'modo ' + mode);
  assert.equal(R.ablation.length, 105);
  for (const a of R.ablation) {
    assert.ok(a.games >= 24, a.name + ' partidas ' + a.games);
    assert.equal(a.guard, 0, a.name + ' sin resolver');
  }
  assert.ok(R.economy && R.economy.players >= 500, 'Monte Carlo con muestra');
  for (const type of ['academia', 'guerra']) {
    const o = R.economy.oddsCheck[type];
    assert.ok(Math.abs(o.observedPrincipal - o.announcedPrincipal) < 0.01,
      type + ' anunciado ' + o.announcedPrincipal + ' observado ' + o.observedPrincipal);
  }
  for (const map of MAPS) {
    assert.equal(R.heatByMap[map].visit.rows.length, 12, map);
    assert.ok(R.heatByMap[map].topVisit.length > 0, map);
  }
});
