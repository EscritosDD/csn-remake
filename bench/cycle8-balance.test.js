import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { aiHeightAdjust, aiObjectiveHold, aiBeaconApproach, aiTurretSpot } from '../src/game/ai-height.js';
import { ROLES, BODIES, NATION_ROLE_CAP, nationRoleCapExceeded } from '../src/data/roles.js';
import { ARMAS_PROPIAS } from '../src/data/armas-propias.js';
import { defaultNationWeaponForRole } from '../src/data/nation-weapons.js';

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
  g.setWorldMode(g.WORLD_NATION);
  g.myNation = g.NATIONS[0];
  Object.assign(g.setup, {
    mode: o.mode, fmt: o.fmt || 4, opp: o.opp || 'local', rivalNation: null,
    skinA: 'nacion', skinB: 'nacion', map: o.map || 'azotea01',
    difficulty: o.difficulty || 'normal', campaignMission: 0,
    dailyChallenge: null, dailyLink: null, dailyReplay: false, matchSeed: null,
  });
  const roles = (o.fmt || 4) === 5 ? bc.ROLES5 : bc.ROLES4;
  g.startGame(bc.squad(g, roles, null), bc.squad(g, roles, null));
  g.G.matchSeed = 20261230; g.setTurnSeed(1, 'A');
  return g.G;
}

test('Ciclo 8 IA: altura, aguante de baliza y aproximación por rol', () => {
  assert.ok(aiHeightAdjust(1, 0, 10) < aiHeightAdjust(1, 0, 6));
  assert.ok(aiHeightAdjust(1, 0, 6) < 0);
  assert.ok(aiHeightAdjust(0, 1, 10) > 0);
  assert.equal(aiObjectiveHold('baliza', true), true);
  assert.equal(aiObjectiveHold('baliza', false), false);
  assert.equal(aiObjectiveHold('eliminacion', true), false);
  assert.equal(aiBeaconApproach(10, 3), 3);
  assert.equal(aiBeaconApproach(10, 0), 0);
  assert.equal(aiBeaconApproach(6, 3), 0);
  assert.equal(aiBeaconApproach(2, 3), 0);
});

test('Ciclo 8 roles: el patrón único no aplana cuerpo, arma ni kit', () => {
  const bodies = Object.values(BODIES);
  assert.equal(new Set(bodies.map(b => b.hp)).size, 3);
  assert.equal(new Set(bodies.map(b => b.energy)).size, 3);
  assert.equal(new Set(bodies.map(b => b.moveCost)).size, 3);
  const defaults = Object.keys(ROLES).map(role => {
    const w = ARMAS_PROPIAS.find(x => x.id === defaultNationWeaponForRole(role));
    assert.ok(w && w.role === role, role);
    return role + ':' + w.dmg + '/' + w.rng + '/' + w.cost;
  });
  assert.equal(new Set(defaults).size, Object.keys(ROLES).length);
  const g = getEngine();
  const G = start(g, { mode: 'baliza', fmt: 5, map: 'puerto01' });
  const byRole = Object.fromEntries(G.units.filter(u => u.team === 'A').map(u => [u.role, u]));
  assert.ok(byRole['Comando'].flashes > 0 && byRole['Comando'].grenades === 2);
  assert.ok(byRole['Espía'].smokes > 0 && byRole['Espía'].tranqs > 0);
  assert.ok(byRole['Ingeniero'].mines > 0 && byRole['Ingeniero'].covers > 0);
  assert.ok(byRole['Médico'].heals > 0 && byRole['Médico'].crates > 0);
  assert.ok(G.units.every(u => u.patternBody === 'francotirador'));
});

test('Ciclo 8 combinaciones: en Nación caben dos por rol, no cinco', () => {
  assert.equal(NATION_ROLE_CAP, 2);
  assert.equal(nationRoleCapExceeded(['Comando', 'Comando', 'Médico']), null);
  assert.equal(nationRoleCapExceeded(['Francotirador', 'Francotirador', 'Francotirador']), 'Francotirador');
  assert.equal(nationRoleCapExceeded([]), null);
  const ui = fs.readFileSync(path.join(ROOT, 'src', 'ui', 'ui-shell.js'), 'utf8');
  assert.match(ui, /nationRoleCapExceeded\(roles\)/);
});

test('Ciclo 8 dificultad: perfiles coherentes solo para la escuadra IA', () => {
  const g = getEngine();
  const seen = {};
  for (const difficulty of ['recluta', 'normal', 'veterano', 'elite']) {
    const G = start(g, { mode: 'eliminacion', map: 'puerto01', opp: 'ia', difficulty });
    const a = G.units.find(u => u.team === 'A' && u.role === 'Comando');
    const b = G.units.find(u => u.team === 'B' && u.role === 'Comando');
    seen[difficulty] = { aEn: a.maxEnergy, bEn: b.maxEnergy, aHp: a.maxHp, bHp: b.maxHp };
  }
  assert.equal(seen.recluta.bEn, seen.recluta.aEn);
  assert.equal(seen.normal.bEn, seen.normal.aEn);
  assert.equal(seen.veterano.bEn, seen.veterano.aEn + 1);
  assert.equal(seen.elite.bEn, seen.elite.aEn + 2);
  assert.equal(seen.elite.bHp, seen.elite.aHp + 25);
  assert.equal(seen.veterano.bHp, seen.veterano.aHp);
});

test('Ciclo 8 IA baliza veterano: sale del despliegue y la partida se resuelve', async () => {
  const g = getEngine();
  const G = start(g, { mode: 'baliza', map: 'azotea01', opp: 'ia', difficulty: 'veterano' });
  const comando = G.units.find(u => u.team === 'A' && u.role === 'Comando');
  const x0 = comando.x, y0 = comando.y;
  await g.aiUnitAct(comando);
  assert.ok(comando.x !== x0 || comando.y !== y0, 'el Comando veterano no se congela en el despliegue');
  const r = await bc.playTelemetry(g, {
    mode: 'baliza', map: 'azotea01', fmt: 4, seed: 880001, opp: 'ia', difficulty: 'veterano',
    squadA: bc.squad(g, bc.ROLES4, null), squadB: bc.squad(g, bc.ROLES4, null),
  });
  assert.equal(r.over, true);
  assert.ok(r.rounds < 25, 'rondas ' + r.rounds);
  assert.equal(r.tele.idle, 0);
});

test('Ciclo 8 IA sin enemigos visibles: actúa sobre el objetivo', async () => {
  const g = getEngine();
  const G = start(g, { mode: 'baliza', map: 'puerto01' });
  G.units.filter(u => u.team === 'B').forEach(u => { u.invisible = true; });
  const comando = G.units.find(u => u.team === 'A' && u.role === 'Comando');
  const x0 = comando.x, y0 = comando.y;
  await g.aiUnitAct(comando);
  assert.ok(comando.x !== x0 || comando.y !== y0 || comando.overwatch,
    'sin visibles no se queda bloqueado');
});

test('Ciclo 8 IA escolta: la defensa se planta en la extracción', async () => {
  const g = getEngine();
  const G = start(g, { mode: 'escolta', fmt: 5, map: 'nieve01' });
  const comando = G.units.find(u => u.team === 'B' && u.role === 'Comando');
  await g.aiUnitAct(comando);
  assert.ok(comando.x >= 9, 'la defensa no abandona el este persiguiendo el dron: x=' + comando.x);
});

test('Ciclo 8 IA torreta: no encierra al Ingeniero en su bolsillo', async () => {
  const blockedPocket = (x, y) => !(x === 2 && y === 7);
  assert.equal(aiTurretSpot({ x: 2, y: 8 }, [{ x: 2, y: 7 }], blockedPocket), null);
  const g = getEngine();
  const r = await bc.playTelemetry(g, {
    mode: 'eliminacion', map: 'puerto01', fmt: 4, seed: 880001 + 74 * 104729,
    opp: 'ia', difficulty: 'veterano',
    squadA: bc.squad(g, bc.ROLES4, null), squadB: bc.squad(g, bc.ROLES4, null),
  });
  assert.equal(r.over, true, 'la partida del bolsillo se resuelve');
  assert.ok(r.rounds < 60, 'rondas ' + r.rounds);
});

test('Ciclo 8 laboratorio: los empates no cuentan como victoria de B', () => {
  const lab = fs.readFileSync(path.join(ROOT, 'bench', 'lab.js'), 'utf8');
  assert.match(lab, /r\.winner === 'draw'/);
  assert.doesNotMatch(lab, /else if \(!r\.winner\) \{ rec\.draws/);
});
