import test from 'node:test';
import assert from 'node:assert/strict';
import { NATIONS } from '../src/data/nations.js';
import { lsGet, lsRemove, lsSet } from '../src/core/storage.js';
import {
  NATION_LIVE_KEY, NATION_LIVE_MAX_EFFECT, NATION_LIVE_TRAITS,
  generateNationLiveState, loadNationLiveState, nationLiveAppliedEffect,
  nationLiveCenicientaIds, nationLiveChipText, nationLiveEffectFor,
  nationLiveEffectFromScore, nationLiveLogText, nationLiveTraitForDate
} from '../src/game/nation-live.js';

test('estado determinista por fecha con formato y etiqueta de simulado', () => {
  const a = generateNationLiveState('2026-12-17', NATIONS);
  const b = generateNationLiveState('2026-12-17', NATIONS);
  assert.deepEqual(a, b);
  assert.equal(a.date, '2026-12-17');
  assert.equal(a.metric, 'simulada');
  assert.equal(a.simulated, true);
  assert.ok(NATION_LIVE_TRAITS.includes(a.trait));
  assert.deepEqual(Object.keys(a.nations).sort(), NATIONS.map(n => n.id).sort());
});

test('fechas distintas dan estados distintos', () => {
  const a = generateNationLiveState('2026-12-17', NATIONS);
  const b = generateNationLiveState('2026-12-18', NATIONS);
  assert.notDeepEqual(a.nations, b.nations);
});

test('puntuaciones en rango y sin extremos masivos', () => {
  let total = 0;
  let extreme = 0;
  for (let i = 0; i < 365; i++) {
    const date = new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10);
    const state = generateNationLiveState(date, NATIONS);
    for (const nation of NATIONS) {
      const entry = state.nations[nation.id];
      total++;
      assert.ok(entry.score >= -100 && entry.score <= 100, nation.id + ' ' + date);
      assert.ok(Math.abs(entry.effect) <= NATION_LIVE_MAX_EFFECT[state.trait], nation.id + ' ' + date);
      if (Math.abs(entry.score) > 75) extreme++;
    }
  }
  assert.ok(extreme / total < 0.05, 'extremos ' + extreme + '/' + total);
});

test('zona neutra sin efecto y techos y suelos exactos en los extremos', () => {
  for (const trait of NATION_LIVE_TRAITS) {
    const max = NATION_LIVE_MAX_EFFECT[trait];
    assert.equal(nationLiveEffectFromScore(0, trait, false), 0, trait);
    assert.equal(nationLiveEffectFromScore(25, trait, false), 0, trait);
    assert.equal(nationLiveEffectFromScore(-25, trait, false), 0, trait);
    assert.equal(nationLiveEffectFromScore(100, trait, false), max, trait);
    assert.equal(nationLiveEffectFromScore(-100, trait, false), -max, trait);
  }
  assert.equal(nationLiveEffectFromScore(70, 'moral', false), 6);
  assert.equal(nationLiveEffectFromScore(-70, 'moral', false), -6);
  assert.equal(nationLiveEffectFromScore(75, 'punteria', false), 2);
  assert.equal(nationLiveEffectFromScore(70, 'dano', false), 1.2);
  assert.equal(nationLiveEffectFromScore(-70, 'dano', false), -1.2);
});

test('cenicienta reduce el negativo a la mitad y suma puntería extra', () => {
  assert.equal(nationLiveEffectFromScore(-100, 'moral', true), -5);
  assert.equal(nationLiveEffectFromScore(-100, 'dano', true), -1);
  assert.equal(nationLiveEffectFromScore(-100, 'punteria', true), 1);
  assert.equal(nationLiveEffectFromScore(0, 'punteria', true), 2);
  assert.equal(nationLiveEffectFromScore(100, 'punteria', true), 3);
  const state = generateNationLiveState('2026-12-17', NATIONS);
  const scores = {};
  for (const nation of NATIONS) scores[nation.id] = state.nations[nation.id].score;
  const cenicientas = nationLiveCenicientaIds(scores);
  assert.equal(cenicientas.length, 3);
  for (const nation of NATIONS) {
    assert.equal(
      state.nations[nation.id].effect,
      nationLiveEffectFromScore(scores[nation.id], state.trait, cenicientas.includes(nation.id)),
      nation.id
    );
  }
});

test('el rasgo rota con la fecha en ciclo de tres días', () => {
  const traits = ['2026-12-17', '2026-12-18', '2026-12-19'].map(nationLiveTraitForDate);
  assert.deepEqual([...traits].sort(), [...NATION_LIVE_TRAITS].sort());
  assert.equal(nationLiveTraitForDate('2026-12-20'), traits[0]);
});

test('caché del día se respeta y la corrupta o caducada regenera', () => {
  lsRemove(NATION_LIVE_KEY);
  const loaded = loadNationLiveState('2026-12-17');
  assert.deepEqual(loaded, generateNationLiveState('2026-12-17', NATIONS));
  assert.deepEqual(JSON.parse(lsGet(NATION_LIVE_KEY)), loaded);
  lsSet(NATION_LIVE_KEY, '{roto');
  assert.deepEqual(loadNationLiveState('2026-12-17'), loaded);
  assert.deepEqual(JSON.parse(lsGet(NATION_LIVE_KEY)), loaded);
  const next = loadNationLiveState('2026-12-18');
  assert.equal(next.date, '2026-12-18');
  assert.deepEqual(JSON.parse(lsGet(NATION_LIVE_KEY)), next);
  lsRemove(NATION_LIVE_KEY);
});

test('fuera de Nación o en Guerra, campaña y tutorial el efecto aplicado es 0', () => {
  const state = generateNationLiveState('2026-12-17', NATIONS);
  const gates = [
    { nationWorld: false, mode: 'baliza', isTutorial: false },
    { nationWorld: true, mode: 'guerra', isTutorial: false },
    { nationWorld: true, mode: 'campana', isTutorial: false },
    { nationWorld: true, mode: 'tutorial', isTutorial: false },
    { nationWorld: true, mode: 'baliza', isTutorial: true }
  ];
  for (const gate of gates) {
    assert.equal(nationLiveAppliedEffect(state, 'de', gate).effect, 0, JSON.stringify(gate));
  }
  const applied = nationLiveAppliedEffect(state, 'de', { nationWorld: true, mode: 'baliza', isTutorial: false });
  assert.deepEqual(applied, nationLiveEffectFor(state, 'de'));
  assert.equal(nationLiveEffectFor(state, 'xx'), null);
});

test('chip y log nombran el rasgo, el efecto y que es simulado', () => {
  const state = {
    date: '2026-12-17', metric: 'simulada', simulated: true, trait: 'moral',
    nations: { es: { score: 70, effect: 6 }, fr: { score: -70, effect: -6 } }
  };
  assert.equal(nationLiveChipText(state, 'es'), 'hoy: moral +6 (simulado)');
  const log = nationLiveLogText(state, NATIONS[0], NATIONS[3]);
  assert.match(log, /simulado/);
  assert.match(log, /España: moral \+6/);
  assert.match(log, /Francia: moral -6/);
});
