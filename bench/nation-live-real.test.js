import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { NATIONS } from '../src/data/nations.js';
import { NATION_LIVE_BUNDLED_META, NATION_LIVE_BUNDLED_STATES } from '../src/data/nation-live-state.js';
import { lsGet, lsRemove, lsSet } from '../src/core/storage.js';
import {
  NATION_LIVE_CAPITALS, NATION_LIVE_KEY, NATION_LIVE_MAX_EFFECT, NATION_LIVE_REAL_KEY,
  generateNationLiveState, loadNationLiveState, nationLiveAppliedEffect,
  nationLiveBuildRealStates, nationLiveBundledStates, nationLiveCenicientaIds,
  nationLiveChipText, nationLiveEffectFromScore, nationLiveHistory, nationLiveLogText,
  nationLiveOpenMeteoUrl, nationLiveParseOpenMeteo, nationLiveParseState,
  nationLivePhrase, nationLiveResolveState, nationLiveScoreFromDelta,
  refreshNationLiveState
} from '../src/game/nation-live.js';
import { nationLivePanelMarkup } from '../src/ui/nation-live-ui.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fixture = JSON.parse(fs.readFileSync(path.join(root, 'bench/fixtures/open-meteo-2026-12-30.json'), 'utf8'));
const read = rel => fs.readFileSync(path.join(root, rel), 'utf8');

test('la fixture real de Open-Meteo trae las 12 capitales y 8 días sin clave', () => {
  assert.equal(fixture.length, 12);
  const readings = nationLiveParseOpenMeteo(fixture);
  assert.ok(readings);
  assert.deepEqual(Object.keys(readings).sort(), NATIONS.map(n => n.id).sort());
  for (const place of NATION_LIVE_CAPITALS) {
    const reading = readings[place.nationId];
    assert.equal(reading.capital, place.capital);
    assert.equal(reading.days.length, 8, place.nationId);
    assert.equal(reading.days[0].date, '2026-12-23');
    assert.equal(reading.days[7].date, '2026-12-30');
  }
  assert.deepEqual(readings.es.days.map(d => d.temp), [7.2, 6.4, 6.0, 5.6, 5.4, 8.4, 8.1, 6.4]);
  const url = nationLiveOpenMeteoUrl(7);
  assert.match(url, /^https:\/\/api\.open-meteo\.com\/v1\/forecast\?/);
  assert.doesNotMatch(url, /apikey|api_key|key=/i);
  assert.equal(url.split('latitude=')[1].split('&')[0].split(',').length, 12);
  assert.match(url, /timezone=Europe%2FMadrid/);
});

test('parseo rechaza respuestas rotas o incompletas', () => {
  assert.equal(nationLiveParseOpenMeteo(null), null);
  assert.equal(nationLiveParseOpenMeteo([]), null);
  assert.equal(nationLiveParseOpenMeteo(fixture.slice(0, 11)), null);
  const broken = JSON.parse(JSON.stringify(fixture));
  broken[0].daily.temperature_2m_mean[3] = null;
  assert.equal(nationLiveParseOpenMeteo(broken), null);
  const shifted = JSON.parse(JSON.stringify(fixture));
  shifted[4].daily.time[7] = '2026-12-31';
  const states = nationLiveBuildRealStates(nationLiveParseOpenMeteo(shifted), '2026-12-30T01:00:00Z');
  assert.equal(states.length, 6);
  assert.equal(states[states.length - 1].date, '2026-12-29');
});

test('escala de la métrica: 20 puntos por grado, banda neutra y saturación', () => {
  assert.equal(nationLiveScoreFromDelta(0), 0);
  assert.equal(nationLiveScoreFromDelta(1.25), 25);
  assert.equal(nationLiveScoreFromDelta(-1.25), -25);
  assert.equal(nationLiveScoreFromDelta(5), 100);
  assert.equal(nationLiveScoreFromDelta(-13), -100);
  assert.equal(nationLiveEffectFromScore(nationLiveScoreFromDelta(1.25), 'moral', false), 0);
  assert.equal(nationLiveEffectFromScore(nationLiveScoreFromDelta(-1.7), 'moral', true), -1);
});

test('una semana de estados reales: 24 a 30/12/2026, techos y cenicienta', () => {
  const states = nationLiveBuildRealStates(nationLiveParseOpenMeteo(fixture), '2026-12-30T01:33:05.938Z');
  assert.equal(states.length, 7);
  assert.deepEqual(states.map(s => s.date), [
    '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27',
    '2026-12-28', '2026-12-29', '2026-12-30'
  ]);
  assert.deepEqual(states.map(s => s.trait),
    ['moral', 'punteria', 'dano', 'moral', 'punteria', 'dano', 'moral']);
  for (const state of states) {
    assert.equal(state.simulated, false);
    assert.equal(state.metric, 'temperatura-capital');
    assert.equal(state.source, 'Open-Meteo');
    assert.ok(nationLiveParseState(state, state.date), state.date);
    const scores = {};
    for (const nation of NATIONS) scores[nation.id] = state.nations[nation.id].score;
    const cenicientas = nationLiveCenicientaIds(scores);
    assert.equal(cenicientas.length, 3);
    for (const nation of NATIONS) {
      const entry = state.nations[nation.id];
      assert.ok(Math.abs(entry.effect) <= NATION_LIVE_MAX_EFFECT[state.trait], nation.id + ' ' + state.date);
      assert.equal(entry.cenicienta, cenicientas.includes(nation.id), nation.id + ' ' + state.date);
      assert.equal(entry.effect,
        nationLiveEffectFromScore(entry.score, state.trait, entry.cenicienta), nation.id + ' ' + state.date);
      assert.equal(entry.score, nationLiveScoreFromDelta(entry.delta), nation.id + ' ' + state.date);
    }
  }
  const today = states[6];
  assert.deepEqual(
    [today.nations.es.capital, today.nations.es.temp, today.nations.es.delta, today.nations.es.effect],
    ['Madrid', 6.4, -1.7, -1]);
  assert.deepEqual(
    [today.nations.it.temp, today.nations.it.delta, today.nations.it.effect], [8.7, 3.1, 5]);
  assert.deepEqual(
    [today.nations.au.temp, today.nations.au.delta, today.nations.au.effect, today.nations.au.cenicienta],
    [20, -5.8, -5, true]);
});

test('el estado empaquetado en el repo es esa semana real y valida entero', () => {
  assert.equal(NATION_LIVE_BUNDLED_META.source, 'Open-Meteo');
  assert.equal(NATION_LIVE_BUNDLED_STATES.length, 7);
  const bundled = nationLiveBundledStates();
  assert.equal(bundled.length, 7);
  assert.equal(bundled[0].date, '2026-12-24');
  assert.equal(bundled[6].date, '2026-12-30');
  const fromFixture = nationLiveBuildRealStates(nationLiveParseOpenMeteo(fixture), null);
  for (let i = 0; i < 7; i++) {
    assert.deepEqual(bundled[i].nations, fromFixture[i].nations, bundled[i].date);
  }
  lsRemove(NATION_LIVE_REAL_KEY);
  assert.deepEqual(nationLiveHistory().map(s => s.date), bundled.map(s => s.date));
});

test('validación real: un efecto manipulado o una capital falsa se rechaza', () => {
  const state = nationLiveBundledStates()[6];
  const tampered = JSON.parse(JSON.stringify(state));
  tampered.nations.es.effect = 10;
  assert.equal(nationLiveParseState(tampered, '2026-12-30'), null);
  const wrongCapital = JSON.parse(JSON.stringify(state));
  wrongCapital.nations.es.capital = 'Barcelona';
  assert.equal(nationLiveParseState(wrongCapital, '2026-12-30'), null);
  const relabelled = JSON.parse(JSON.stringify(state));
  relabelled.simulated = true;
  assert.equal(nationLiveParseState(relabelled, '2026-12-30'), null);
  assert.equal(nationLiveParseState(state, '2026-12-29'), null);
});

test('resolución: real de hoy manda, luego último real válido, luego respaldo', () => {
  lsRemove(NATION_LIVE_REAL_KEY);
  lsSet(NATION_LIVE_KEY, JSON.stringify(generateNationLiveState('2026-12-30', NATIONS)));
  const today = loadNationLiveState('2026-12-30');
  assert.equal(today.simulated, false);
  assert.equal(today.date, '2026-12-30');
  const stale = loadNationLiveState('2027-01-10');
  assert.equal(stale.simulated, false);
  assert.equal(stale.date, '2026-12-30');
  const before = loadNationLiveState('2026-12-17');
  assert.equal(before.simulated, true);
  assert.equal(before.fallback, true);
  assert.deepEqual(before, generateNationLiveState('2026-12-17', NATIONS));
  const corrupt = nationLiveResolveState('2026-12-30', NATIONS, { cachedReal: '{roto' });
  assert.equal(corrupt.simulated, false);
  assert.equal(corrupt.date, '2026-12-30');
  lsRemove(NATION_LIVE_KEY);
});

test('refresco con fetch inyectado: guarda el parte real y el fallo no rompe', async () => {
  lsRemove(NATION_LIVE_REAL_KEY);
  const okFetch = async () => ({ ok: true, json: async () => fixture });
  const fresh = await refreshNationLiveState({ dateStr: '2026-12-30', fetchFn: okFetch, force: true });
  assert.equal(fresh.simulated, false);
  assert.equal(fresh.date, '2026-12-30');
  assert.deepEqual(JSON.parse(lsGet(NATION_LIVE_REAL_KEY)).nations, fresh.nations);
  const noFetchNeeded = await refreshNationLiveState({
    dateStr: '2026-12-30',
    fetchFn: async () => { throw new Error('no debería llamarse'); }
  });
  assert.equal(noFetchNeeded.date, '2026-12-30');
  lsRemove(NATION_LIVE_REAL_KEY);
  const failed = await refreshNationLiveState({
    dateStr: '2027-01-10',
    fetchFn: async () => { throw new Error('sin red'); }
  });
  assert.equal(failed.simulated, false);
  assert.equal(failed.date, '2026-12-30');
  const garbage = await refreshNationLiveState({
    dateStr: '2027-01-10',
    fetchFn: async () => ({ ok: true, json: async () => ({ error: true }) })
  });
  assert.equal(garbage.date, '2026-12-30');
  assert.equal(lsGet(NATION_LIVE_REAL_KEY), null);
});

test('chip, frase y registro reales sin etiqueta de simulado; respaldo honesto', () => {
  const state = nationLiveBundledStates()[6];
  assert.equal(nationLiveChipText(state, 'es', '2026-12-30'), 'hoy: moral -1');
  assert.equal(nationLiveChipText(state, 'es', '2027-01-10'), 'parte del 30/12/2026: moral -1');
  assert.doesNotMatch(nationLiveChipText(state, 'it', '2026-12-30'), /simulado/);
  assert.equal(nationLivePhrase(state, NATIONS[0]),
    'En Madrid la temperatura media del 30/12/2026 es de 6,4 °C, 1,7 °C menos que el día anterior: España entra con moral -1.');
  const log = nationLiveLogText(state, NATIONS[0], NATIONS[8]);
  assert.doesNotMatch(log, /simulado/);
  assert.match(log, /Madrid/);
  assert.match(log, /Roma/);
  assert.match(log, /Fuente: Open-Meteo/);
  const fallback = generateNationLiveState('2026-12-17', NATIONS);
  assert.match(nationLiveChipText(fallback, 'es', '2026-12-17'), /\(simulado\)/);
  assert.match(nationLiveLogText(fallback, NATIONS[0], NATIONS[3]), /respaldo simulado/);
  assert.match(nationLivePhrase(fallback, NATIONS[0]), /Respaldo simulado/);
});

test('normalización en Guerra, campaña, tutorial e historia; simetría en Nación', () => {
  const state = nationLiveBundledStates()[6];
  for (const mode of ['guerra', 'campana', 'tutorial', 'historia']) {
    assert.equal(nationLiveAppliedEffect(state, 'es',
      { nationWorld: true, mode, isTutorial: false }).effect, 0, mode);
    assert.equal(nationLiveAppliedEffect(state, 'it',
      { nationWorld: true, mode, isTutorial: false }).effect, 0, mode);
  }
  const gate = { nationWorld: true, mode: 'baliza', isTutorial: false };
  assert.equal(nationLiveAppliedEffect(state, 'es', gate).effect, -1);
  assert.equal(nationLiveAppliedEffect(state, 'it', gate).effect, 5);
  assert.equal(nationLiveAppliedEffect(state, 'es',
    { nationWorld: false, mode: 'baliza', isTutorial: false }).effect, 0);
});

test('pantalla real: 12 naciones, valor, efecto, fecha y fuente, sin simulado', () => {
  const state = nationLiveBundledStates()[6];
  const html = nationLivePanelMarkup(state, {
    today: '2026-12-30', myNationId: 'es', history: nationLiveBundledStates()
  });
  assert.match(html, /Datos reales del 30\/12\/2026/);
  assert.doesNotMatch(html, /simulado/i);
  assert.match(html, /Open-Meteo/);
  assert.match(html, /https:\/\/open-meteo\.com\//);
  assert.equal((html.match(/nation-live-card/g) || []).length >= 12, true);
  for (const nation of NATIONS) assert.ok(html.includes(nation.name), nation.name);
  for (const place of NATION_LIVE_CAPITALS) assert.ok(html.includes(place.capital), place.capital);
  assert.match(html, /Madrid:<\/b> 6,4 °C de media · baja 1,7 °C/);
  assert.match(html, /Efecto en partida: <b>moral -1<\/b>/);
  assert.match(html, /Efecto en partida: <b>moral \+5<\/b>/);
  assert.match(html, /Tu nación/);
  assert.match(html, /Cenicienta del día/);
  assert.match(html, /24\/12\/2026/);
  assert.doesNotMatch(html, /[\u{1F300}-\u{1FAFF}]/u);
});

test('pantalla con parte caducado o respaldo no afirma datos de hoy', () => {
  const state = nationLiveBundledStates()[6];
  const stale = nationLivePanelMarkup(state, { today: '2027-01-10', myNationId: 'es', history: [] });
  assert.match(stale, /Último estado real válido: 30\/12\/2026/);
  assert.doesNotMatch(stale, /Datos reales del 10\/01\/2027/);
  const fallback = generateNationLiveState('2026-12-17', NATIONS);
  const html = nationLivePanelMarkup(fallback, { today: '2026-12-17', myNationId: 'es', history: [] });
  assert.match(html, /Respaldo sin datos reales/);
  assert.match(html, /simulado/);
  assert.doesNotMatch(html, /Datos reales del/);
  assert.match(html, /Sin lectura real de capital/);
});

test('entrada, hub, módulos registrados y generador documentado', () => {
  const html = read('index.html');
  assert.match(html, /id="nationLiveOpenBtn"/);
  assert.match(html, /id="nationLiveHub" data-world-nation-only/);
  assert.doesNotMatch(html, /onclick=/);
  for (const file of ['bench/rules.test.js', 'bench/harness.js']) {
    const src = read(file);
    assert.ok(src.includes("'data/nation-live-state'"), file);
    assert.ok(src.includes("'ui/nation-live-ui'"), file);
  }
  assert.match(read('src/main.js'), /wireNationLiveUI/);
  assert.match(read('tools/generar-naciones-vivas.mjs'), /nationLiveOpenMeteoUrl/);
  const docs = read('docs/naciones-vivas.md');
  assert.match(docs, /Open-Meteo/);
  assert.match(docs, /no se ha creado ninguna tarea programada/i);
  assert.match(docs, /acción programada de GitHub/);
  for (const file of ['src/game/nation-live.js', 'src/ui/nation-live-ui.js']) {
    assert.ok(read(file).split('\n').length < 450, file);
  }
});

test('norma UX del panel: 18 px, objetivos 48/56, contraste y movimiento reducido', () => {
  const css = read('styles/cards.css');
  assert.match(css, /\.nation-live-hub\{[^}]*font-size:18px/);
  assert.match(css, /\.nation-live-card p\{[^}]*font-size:18px/);
  assert.match(css, /\.nation-live-btn\{min-height:48px;font-size:18px\}/);
  assert.match(css, /\.nation-live-entry \.btn\{min-height:56px;font-size:18px\}/);
  assert.match(css, /@media\(prefers-reduced-motion:reduce\)\{\.nation-live-hub/);
  const lum = hex => {
    const parts = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map(v => v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
    return 0.2126 * parts[0] + 0.7152 * parts[1] + 0.0722 * parts[2];
  };
  const ratio = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
  for (const bg of ['#23261c', '#191c14', '#2e3224']) {
    assert.ok(ratio('#f2ede4', bg) >= 4.5, 'ink sobre ' + bg);
    assert.ok(ratio('#c2b280', bg) >= 4.5, 'caqui sobre ' + bg);
    assert.ok(ratio('#c9a227', bg) >= 4.5, 'dorado sobre ' + bg);
  }
});
