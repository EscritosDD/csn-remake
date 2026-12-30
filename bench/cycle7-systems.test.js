import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import {
  storyCompleteChapter, storyPlayableChapters, storyProgressEmpty, storyProgressParse
} from '../src/game/story-progress.js';
import {
  dailyChallengeForDate, dailyDateKeyUTC, dailyLinkDecode, dailyLinkEncode,
  dailyMovesDecode, dailyRecordFinish
} from '../src/game/daily-challenge.js';
import {
  PACK_PITY_LIMIT, packAwardForMatch, packCounts, packDrawWeapon, packOdds, packOpen,
  weaponCollectionSummary, weaponProgressEmpty, weaponProgressLoad, weaponProgressParse,
  weaponStarBonusApplies, WEAPON_PROGRESS_KEY, WEAPON_PROGRESS_LEGACY_KEY
} from '../src/game/weapon-progress.js';
import { ARMAS_PROPIAS } from '../src/data/armas-propias.js';
import {
  saveGameApply, saveGameBoot, saveGameExport, saveGameSeal, saveGameSummary,
  saveGameSync, saveGameWriteEnvelope
} from '../src/core/save-game.js';
import {
  generateNationLiveState, nationLiveBuildRealStates, nationLiveParseState,
  NATION_LIVE_CAPITALS
} from '../src/game/nation-live.js';
import { lsRemove, lsSet } from '../src/core/storage.js';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const require = createRequire(import.meta.url);

function fakeStore(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    map,
    get: key => (map.has(key) ? map.get(key) : null),
    set: (key, value) => { map.set(key, String(value)); },
    remove: key => { map.delete(key); }
  };
}

test('Ciclo 7 historia: era 1 completa da 5 academias y 1 Guerra, sin repetir', () => {
  let state = storyProgressEmpty();
  let weapons = weaponProgressEmpty();
  const awards = [];
  for (const chapter of storyPlayableChapters()) {
    const result = storyCompleteChapter(chapter.id, 'A', { state, weaponState: weapons });
    assert.equal(result.ok, true, chapter.id);
    assert.equal(result.firstCompletion, true, chapter.id);
    state = result.state;
    weapons = result.weaponState;
    awards.push(...result.awards.map(a => a.type));
  }
  assert.deepEqual(awards, ['academia', 'academia', 'academia', 'academia', 'academia', 'guerra']);
  assert.deepEqual(packCounts(weapons), { academia: 5, guerra: 1, total: 6 });
  const repeat = storyCompleteChapter(storyPlayableChapters()[4].id, 'A',
    { state, weaponState: weapons });
  assert.equal(repeat.awards.length, 0, 'repetir no vuelve a entregar');
  const locked = storyCompleteChapter(storyPlayableChapters()[2].id, 'A',
    { state: storyProgressEmpty(), weaponState: weaponProgressEmpty() });
  assert.equal(locked.ok, false);
  assert.equal(locked.reason, 'locked');
});

test('Ciclo 7 diario: enlace futuro, jugadas imposibles y poda sin premio fantasma', () => {
  const future = dailyChallengeForDate('2099-01-01');
  const link = dailyLinkEncode(future,
    { winner: 'A', rounds: 3, killsA: 4, killsB: 0, dmgA: 900, aliveA: 4, score: 5000 },
    [{ a: 'end', u: null, x: null, y: null }]);
  assert.equal(dailyLinkDecode(link, new Date('2026-12-30T12:00:00Z')).ok, false,
    'un reto de mañana no se juega hoy');
  const today = dailyChallengeForDate('2026-12-30');
  const todayLink = dailyLinkEncode(today,
    { winner: 'A', rounds: 3, killsA: 4, killsB: 0, dmgA: 900, aliveA: 4, score: 5000 },
    [{ a: 'end', u: null, x: null, y: null }]);
  assert.equal(dailyLinkDecode(todayLink, new Date('2026-12-30T12:00:00Z')).ok, true);
  assert.equal(dailyMovesDecode('E011'), null, 'un end no lleva casilla');
  assert.equal(dailyMovesDecode('O011'), null, 'una vigilancia no lleva casilla');
  const days = {};
  for (let i = 0; i < 90; i++) {
    const date = dailyDateKeyUTC(new Date(Date.UTC(2027, 0, 1 + i)));
    days[date] = { plays: 1, best: 100, rewarded: true,
      last: { winner: 'A', rounds: 5, killsA: 1, killsB: 0, dmgA: 10, dmgB: 0, aliveA: 2, score: 100, moves: '' } };
  }
  lsSet('csn_daily_challenge_v1', JSON.stringify({ v: 1, days }));
  const pruned = dailyRecordFinish(
    { date: '2026-01-01', winner: 'A', rounds: 5, killsA: 1, killsB: 0, dmgA: 10, dmgB: 0, aliveA: 2, score: 100 });
  assert.equal(pruned.entry, null);
  assert.equal(pruned.reward, false, 'sin registro guardado no hay recompensa');
  lsRemove('csn_daily_challenge_v1');
});

test('Ciclo 7 paquetes: el diario no suma el genérico y las probabilidades cuadran', () => {
  const dailyAward = packAwardForMatch(
    { winner: 'A', mode: 'baliza', opp: 'ia', nationWorld: true, day: '2026-12-30',
      dailyChallenge: { date: '2026-12-30' } }, weaponProgressEmpty());
  assert.equal(dailyAward.eligible, false);
  assert.deepEqual(dailyAward.awards, []);
  let seed = 12345;
  const rng = () => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let t = seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const state = weaponProgressEmpty();
  const slots = { Principal: 0, Alternativa: 0 };
  const n = 70000;
  for (let i = 0; i < n; i++) slots[packDrawWeapon('academia', rng, state).weapon.slot]++;
  const odds = packOdds('academia');
  assert.ok(Math.abs(slots.Principal / n - odds.principal) < 0.01,
    'principal simulada ' + (slots.Principal / n) + ' frente a anunciada ' + odds.principal);
  assert.ok(Math.abs(slots.Alternativa / n - odds.alternativa) < 0.01);
  const almost = weaponProgressEmpty();
  almost.packs.academia = 1;
  almost.meta.pity = PACK_PITY_LIMIT - 1;
  ARMAS_PROPIAS.slice(1).forEach(w => {
    almost.weapons[w.progressKey] = { xp: 0, tier: 0, owned: true };
  });
  const pity = packOpen('academia', { state: almost, rng: () => 0.99 });
  assert.equal(pity.results[0].kind, 'nueva');
  assert.equal(pity.results[0].weaponId, ARMAS_PROPIAS[0].id);
  assert.equal(pity.state.meta.pity, 0);
});

test('Ciclo 7 progresión: hotseat normalizado, alias TAC-50 y clave corrupta', () => {
  assert.equal(weaponStarBonusApplies(
    { team: 'A', nationWorld: true, mode: 'baliza', opp: 'local', weapon: 'csn_m82_barrett' }), false);
  assert.equal(weaponStarBonusApplies(
    { team: 'A', nationWorld: true, mode: 'baliza', opp: 'ia', weapon: 'csn_m82_barrett' }), true);
  const folded = weaponProgressParse({ v: 2, weapons: {
    csn_tac50_sniper: { xp: 90, tier: 1, owned: true },
    'CSN-SR-07': { xp: 40, tier: 3, owned: false }
  } });
  assert.deepEqual(folded.weapons['CSN-SR-07'], { xp: 90, tier: 3, owned: true });
  assert.ok(!('csn_tac50_sniper' in folded.weapons));
  const unownedMaxed = weaponProgressParse({ v: 2, weapons: {
    csn_m82_barrett: { xp: 0, tier: 15, owned: false }
  } });
  assert.equal(weaponCollectionSummary(unownedMaxed).maxed, 0,
    'sin registrar no cuenta como máxima de la colección');
  lsSet(WEAPON_PROGRESS_LEGACY_KEY, JSON.stringify({ csn_m82_barrett: 50 }));
  lsSet(WEAPON_PROGRESS_KEY, '{corrupto');
  assert.equal(weaponProgressLoad().weapons.csn_m82_barrett.tier, 7,
    'la clave actual corrupta cae a la migración antigua');
  lsRemove(WEAPON_PROGRESS_KEY);
  lsRemove(WEAPON_PROGRESS_LEGACY_KEY);
  const pending = weaponProgressParse({ v: 2,
    weapons: { csn_m82_barrett: { xp: 0, tier: 15, owned: true } },
    pending: { type: 'academia', remaining: 0, from: 'csn_m82_barrett',
      options: ['csn_m82_barrett', 'csn_tac50_sniper', 'csn_m4_carbine'], results: [] } });
  assert.deepEqual(pending.pending.options, ['csn_tac50_sniper'],
    'la elección solo ofrece armas del mismo rol, sin la máxima misma');
});

test('Ciclo 7 guardado: sin resurrecciones, importación atómica y resumen honesto', () => {
  const store = fakeStore();
  saveGameWriteEnvelope(store,
    { csn_weapon_dev_backup_v1: '{"key":"x"}', csn_weapon_progress_v2: '{"v":2,"weapons":{}}' },
    '2026-12-30T00:00:00.000Z');
  store.set('csn_weapon_progress_v2', '{"v":2,"weapons":{},"revertido":true}');
  const boot = saveGameBoot(store, '2026-12-30T01:00:00.000Z');
  assert.ok(!boot.restored.includes('csn_weapon_dev_backup_v1'));
  assert.equal(store.get('csn_weapon_dev_backup_v1'), null,
    'el backup borrado al revertir no resucita');
  const origin = fakeStore({ radsoldiers_nation: 'es' });
  saveGameSync(origin, '2026-12-30T00:00:00.000Z');
  const broken = {
    get: origin.get, remove: origin.remove,
    set: (key, value) => {
      if (key.startsWith('csn_save_slot')) throw new Error('cuota');
      origin.set(key, value);
    }
  };
  const applied = saveGameApply(broken,
    saveGameSeal({ radsoldiers_nation: 'fr' }, 5, '2026-12-30T00:00:00.000Z'));
  assert.equal(applied.ok, false);
  assert.equal(origin.get('radsoldiers_nation'), 'es',
    'si el sobre no se sella, la importación se deshace');
  origin.set('radsoldiers_nation', 'fr');
  const exported = saveGameExport(broken, '2026-12-30T02:00:00.000Z');
  assert.equal(exported.envelope.data.radsoldiers_nation, 'fr',
    'exportar no sale con la foto vieja de la ranura');
  const summary = saveGameSummary({
    radsoldiers_nation: 'es',
    csn_weapon_progress_v2: JSON.stringify({ v: 2, weapons: {
      inventada: { owned: true, tier: 15 },
      csn_m4_carbine: { owned: false, tier: 15 },
      'CSN-SR-07': { owned: true, tier: 2 }
    }, packs: { academia: 1, guerra: 0 } }),
    csn_nation_story_v1: JSON.stringify({ completed: { inventado: true, 'el-relevo': true } })
  });
  assert.equal(summary.weaponsOwned, 1);
  assert.equal(summary.tiers, 2);
  assert.equal(summary.storyCompleted, 1);
});

test('Ciclo 7 naciones vivas: respaldo verificado y delta sin huecos', () => {
  const state = generateNationLiveState('2026-12-30');
  assert.ok(nationLiveParseState(state, '2026-12-30'));
  const tampered = JSON.parse(JSON.stringify(state));
  Object.values(tampered.nations).forEach(entry => { entry.cenicienta = !entry.cenicienta; });
  assert.equal(nationLiveParseState(tampered, '2026-12-30'), null);
  const readings = {};
  for (const place of NATION_LIVE_CAPITALS) {
    readings[place.nationId] = { capital: place.capital, days: [
      { date: '2026-12-28', temp: 10 }, { date: '2026-12-30', temp: 15 }] };
  }
  assert.deepEqual(nationLiveBuildRealStates(readings, 'x'), [],
    'sin día anterior de calendario no hay parte');
});

test('Ciclo 7 motor: historia en orden, diario con un paquete y Guerra idempotente', async () => {
  const { loadEngine } = require('./engine.js');
  const g = loadEngine();
  const sb = g.__sandbox;
  g.setWorldMode(g.WORLD_NATION);
  g.myNation = g.NATIONS[0];
  let modal = '';
  for (const name of ['draw', 'updateUI', 'toast', 'closeModal']) {
    try { sb[name] = () => {}; } catch (e) { /* global de solo lectura */ }
  }
  try { sb.showModal = html => { modal = html; }; } catch (e) { /* idem */ }
  for (const chapter of sb.storyPlayableChapters()) {
    Object.assign(g.setup, { mode: 'historia', storyChapter: chapter.id,
      storyObjective: chapter.mode, map: chapter.map, fmt: chapter.squad.length,
      opp: 'ia', difficulty: chapter.difficulty, skinA: 'nacion', skinB: 'nacion',
      rivalNation: null, campaignMission: 0, isTutorial: false,
      dailyChallenge: null, dailyLink: null, dailyReplay: false, matchSeed: null,
      squadChars: { A: {}, B: {} } });
    g.startGame(
      chapter.squad.map(role => ({ role, weapon: sb.nationLoadoutWeapon('A', role) })),
      chapter.rival.map(role => ({ role, weapon: sb.defaultNationWeaponForRole(role) })));
    g.G.units.filter(u => u.team === 'B').forEach(u => { u.alive = false; u.hp = 0; });
    g.checkWin();
    assert.equal(g.G.over, true, chapter.id);
  }
  assert.equal(JSON.stringify(sb.packCounts()), JSON.stringify({ academia: 5, guerra: 1, total: 6 }));
  assert.equal(sb.lsGet('csn_first_match_v1'), null,
    'la historia no cierra la primera partida guiada');
  const challenge = sb.dailyChallengeForDate('2026-12-30');
  for (let attempt = 0; attempt < 2; attempt++) {
    Object.assign(g.setup, { mode: challenge.mode, map: challenge.map, fmt: 4, opp: 'ia',
      difficulty: challenge.difficulty, skinA: 'nacion', skinB: 'nacion',
      rivalNation: g.NATIONS.find(n => n.id === challenge.rivalNationId),
      campaignMission: 0, isTutorial: false, dailyChallenge: challenge,
      dailyLink: null, dailyReplay: false, matchSeed: challenge.matchSeed,
      storyChapter: null, squadChars: { A: {}, B: {} } });
    const squads = sb.dailySquads(challenge);
    g.startGame(squads.A, squads.B);
    g.G.units.filter(u => u.team === 'B').forEach(u => { u.alive = false; u.hp = 0; });
    g.checkWin();
  }
  assert.equal(JSON.stringify(sb.packCounts()),
    JSON.stringify({ academia: 6, guerra: 1, total: 7 }),
    'el diario suma exactamente su paquete anunciado, una vez');
  const weaponA = sb.nationLoadoutWeapon('A', 'Comando');
  sb.weaponDevApply(weaponA,
    sb.weaponDevPreviewSet(sb.weaponDevPreviewInit(weaponA), { tierIndex: 15, level: 100 }));
  const roles = ['Comando', 'Francotirador', 'Médico', 'Ingeniero'];
  Object.assign(g.setup, { mode: 'baliza', map: 'azotea01', fmt: 4, opp: 'local',
    difficulty: 'normal', skinA: 'nacion', skinB: 'nacion', rivalNation: null,
    campaignMission: 0, isTutorial: false, dailyChallenge: null, dailyLink: null,
    dailyReplay: false, matchSeed: null, storyChapter: null, squadChars: { A: {}, B: {} } });
  g.startGame(roles.map(role => ({ role, weapon: sb.nationLoadoutWeapon('A', role) })),
    roles.map(role => ({ role, weapon: sb.nationLoadoutWeapon('A', role) })));
  const hotA = g.G.units.find(u => u.team === 'A' && u.role === 'Comando');
  const hotB = g.G.units.find(u => u.team === 'B' && u.role === 'Comando');
  assert.equal(hotA.weaponStarDmg, 0);
  assert.equal(hotB.weaponStarDmg, 0);
  assert.equal(hotA.maxHp, hotB.maxHp, 'naciones vivas simétricas en hotseat');
  Object.assign(g.setup, { mode: 'guerra', opp: 'ia', rivalNation: g.NATIONS[1] });
  g.startGame(roles.map(role => ({ role, weapon: sb.nationLoadoutWeapon('A', role) })),
    roles.map(role => ({ role, weapon: sb.defaultNationWeaponForRole(role) })));
  g.G.over = true;
  g.endGame('draw', 'Empate de prueba');
  assert.match(modal, /ninguna nación se lleva el punto/);
  const wins = sb.lsGet('radsoldiers_guerra_wins');
  g.endGame('A', 'segunda llamada');
  assert.equal(sb.lsGet('radsoldiers_guerra_wins'), wins,
    'cerrar dos veces no cuenta otra victoria');
});

test('Ciclo 7: la suite está registrada en el gate', () => {
  const pkg = JSON.parse(read('package.json'));
  assert.match(pkg.scripts.lint, /cycle7-systems\.test\.js/);
  assert.match(pkg.scripts.test, /cycle7-systems\.test\.js/);
});
