import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { NATIONS } from '../src/data/nations.js';
import { NATION_MAP_IDS } from '../src/data/nation-maps.js';
import { isNationWeaponId } from '../src/data/nation-weapons.js';
import {
  FIRST_MATCH_ROUTE, firstMatchFeaturedNations, firstMatchHint, firstMatchIsNew,
  firstMatchParse, firstMatchRecordFinish, firstMatchRematch, firstMatchSquadLine,
  firstMatchSquads, firstMatchSummary
} from '../src/game/first-match.js';
import {
  firstMatchDebriefMarkup, firstMatchNationIntroMarkup, firstMatchPanelMarkup
} from '../src/ui/first-match-ui.js';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('primera partida: jugador nuevo sin nación, con nación sin partidas, y veterano', () => {
  assert.equal(firstMatchIsNew({ nationId: null, state: null }), true);
  assert.equal(firstMatchIsNew({ nationId: 'es', state: { finished: 0 } }), true);
  assert.equal(firstMatchIsNew({ nationId: 'es', state: { finished: 1 } }), false);
  assert.equal(firstMatchIsNew({ nationId: 'es', state: { finished: 0 }, veteran: true }), false);
  assert.deepEqual(firstMatchParse('basura'), { started: 0, finished: 0, wins: 0, last: null });
  const after = firstMatchRecordFinish(
    { winner: 'A', mode: 'baliza', map: 'azotea01' },
    { started: 1, finished: 0, wins: 0, last: null });
  assert.equal(after.finished, 1);
  assert.equal(after.wins, 1);
  assert.equal(firstMatchIsNew({ nationId: 'es', state: after }), false);
});

test('primera partida: ruta insignia única y escuadra preparada con armas propias', () => {
  assert.equal(FIRST_MATCH_ROUTE.mode, 'baliza');
  assert.ok(NATION_MAP_IDS.includes(FIRST_MATCH_ROUTE.map));
  assert.equal(FIRST_MATCH_ROUTE.fmt, 4);
  assert.equal(FIRST_MATCH_ROUTE.opp, 'ia');
  assert.equal(FIRST_MATCH_ROUTE.difficulty, 'recluta');
  const squads = firstMatchSquads();
  assert.equal(squads.A.length, 4);
  assert.equal(squads.B.length, 4);
  for (const entry of [...squads.A, ...squads.B]) {
    assert.ok(entry.role, 'rol');
    assert.ok(isNationWeaponId(entry.weapon), entry.role + ' con arma propia: ' + entry.weapon);
  }
  assert.deepEqual(squads.A.map(e => e.role), squads.B.map(e => e.role));
  const line = firstMatchSquadLine(squads.A);
  assert.equal(line.length, 4);
  assert.ok(line.every(text => / con .+/.test(text)));
});

test('primera partida: tres naciones destacadas de hoy, resto accesible y permanencia avisada', () => {
  const featured = firstMatchFeaturedNations(NATIONS, '2026-12-30', 3);
  assert.equal(featured.length, 3);
  assert.equal(new Set(featured.map(n => n.id)).size, 3);
  assert.deepEqual(firstMatchFeaturedNations(NATIONS, '2026-12-30', 3).map(n => n.id),
    featured.map(n => n.id));
  const html = firstMatchNationIntroMarkup({
    featured: featured.map(nation => ({ nation, effectLabel: 'moral +4' }))
  });
  assert.match(html, /Hoy entra con moral \+4/);
  assert.match(html, /La elección es permanente/);
  assert.match(html, /las doce están en la parrilla de abajo/);
  assert.equal((html.match(/data-first-nation=/g) || []).length, 3);
  const index = read('index.html');
  assert.ok(index.indexOf('id="firstNationIntro"') < index.indexOf('id="nationGrid"'));
  assert.match(index, /Elección permanente/);
});

test('primera partida: panel de ruta principal sin esconder el resto del menú', () => {
  const html = firstMatchPanelMarkup({
    modeLabel: 'Captura de baliza', mapName: 'Azotea · Plataforma central',
    squadLine: firstMatchSquadLine(firstMatchSquads().A)
  });
  assert.match(html, /id="firstMatchBtn"/);
  assert.match(html, /Captura de baliza/);
  assert.match(html, /Azotea/);
  assert.match(html, /El resto del menú sigue abierto abajo/);
  const index = read('index.html');
  assert.ok(index.indexOf('id="firstMatchSlot"') < index.indexOf('id="mnuQuick"'));
  assert.ok(index.includes('id="firstMatchHint"'));
  assert.match(read('src/ui/ui-shell.js'), /renderFirstMatchPanel\(\)/);
  assert.match(read('src/ui/ui-shell.js'), /renderFirstMatchNationIntro\(\)/);
  assert.match(read('src/main.js'), /window\.__csnFirstMatchLaunch/);
  assert.match(read('src/main.js'), /firstMatchSquads\(\)/);
  assert.match(read('src/game/combat.js'), /firstMatch:isNationWorld\(\)/);
  assert.match(read('src/ui/unit-card.js'), /renderFirstMatchHint\(G\)/);
  assert.match(read('src/game/missions.js'), /firstMatchRecordFinish/);
});

test('primera partida: ayuda contextual mínima según el estado', () => {
  assert.match(firstMatchHint({ mode: 'baliza', turn: 'A', round: 1, aliveA: 4, aliveB: 4 }),
    /zona ámbar del centro/);
  assert.match(firstMatchHint({ mode: 'baliza', turn: 'A', round: 4, beaconB: 3, aliveA: 4, aliveB: 4 }),
    /romper su racha/);
  assert.match(firstMatchHint({ mode: 'baliza', turn: 'A', round: 4, beaconA: 4, aliveA: 3, aliveB: 4 }),
    /deja un soldado dentro/);
  assert.match(firstMatchHint({ mode: 'baliza', turn: 'B', round: 2 }), /Turno rival/);
  assert.match(firstMatchHint({ mode: 'baliza', turn: 'A', round: 3, selectedEnergy: 0, aliveA: 4, aliveB: 4 }),
    /ya no tiene energía/);
  assert.equal(firstMatchHint({ over: true, turn: 'A' }), '');
});

test('pantalla final: qué pasó, qué ganaste y qué probar distinto', () => {
  const summary = firstMatchSummary({
    winner: 'B', reason: 'La baliza enemiga llegó a 5 turnos.', mode: 'baliza',
    map: 'azotea01', mapName: 'Azotea · Plataforma central', round: 7,
    aliveA: 3, aliveB: 2, totalA: 4, totalB: 4, dmgA: 300, dmgB: 420,
    killsA: 2, killsB: 1, beaconA: 1, beaconB: 5, difficulty: 'recluta',
    awards: [{ type: 'academia', label: 'Racha diaria · día 1' }],
    levelUps: [{ weaponName: 'M4 Carbine', levelAfter: 2 }],
    xpResults: [{ gain: 6 }]
  });
  assert.equal(summary.result.heading, 'Qué pasó');
  assert.match(summary.result.text, /causa fue el objetivo/);
  assert.match(summary.result.score, /Tú: 3 en pie/);
  assert.equal(summary.reward.heading, 'Qué ganaste');
  assert.match(summary.reward.lines.join(' '), /Paquete de academia/);
  assert.match(summary.reward.lines.join(' '), /sube al nivel 2/);
  assert.equal(summary.next.heading, 'Qué probar distinto');
  assert.match(summary.next.text, /antes de la ronda 3/);
  const html = firstMatchDebriefMarkup(summary);
  for (const heading of ['Qué pasó', 'Qué ganaste', 'Qué probar distinto']) {
    assert.ok(html.includes(heading), heading);
  }
  const missions = read('src/game/missions.js');
  assert.match(missions, /firstMatchDebriefMarkup\(debrief\)/);
  assert.match(missions, /id="resRematchVar"/);
  assert.match(missions, /id="resExplore"/);
  assert.match(missions, /Seguir explorando/);
});

test('pantalla final sin paquete: lo dice y explica cómo se gana', () => {
  const summary = firstMatchSummary({
    winner: 'B', reason: 'Tu escuadra ha sido eliminada.', mode: 'eliminacion',
    map: 'sam3d01', round: 5, aliveA: 0, aliveB: 2, totalA: 4, totalB: 4,
    dmgA: 200, dmgB: 700, killsA: 2, killsB: 4, awards: [], levelUps: [],
    xpResults: [{ gain: 4 }]
  });
  assert.match(summary.result.text, /causa fueron las bajas/);
  assert.match(summary.reward.lines.join(' '), /Sin paquete esta vez/);
  assert.match(summary.reward.lines.join(' '), /4 turnos de servicio/);
  assert.match(summary.next.text, /concentra todo el fuego/);
});

test('revancha con variación: cambia modo, mapa y dificultad de Recluta', () => {
  const rematch = firstMatchRematch({ mode: 'baliza', map: 'azotea01', difficulty: 'recluta' });
  assert.notEqual(rematch.mode, 'baliza');
  assert.notEqual(rematch.map, 'azotea01');
  assert.ok(NATION_MAP_IDS.includes(rematch.map));
  assert.equal(rematch.difficulty, 'normal');
  assert.match(rematch.label, /Revancha con variación/);
  assert.match(rematch.change, /IA sube de Recluta a Normal/);
  for (const mode of ['baliza', 'eliminacion', 'dominacion', 'escolta']) {
    for (const map of NATION_MAP_IDS) {
      const next = firstMatchRematch({ mode, map, difficulty: 'normal' });
      assert.notEqual(next.mode, mode);
      assert.notEqual(next.map, map);
    }
  }
});

test('primera partida: norma UX y sin iconos decorativos en los módulos nuevos', () => {
  const css = read('styles/cards.css');
  assert.match(css, /\.first-panel\{[^}]*font-size:18px/);
  assert.match(css, /\.first-main-btn\{min-height:56px/);
  assert.match(css, /\.first-nation-card\{[^}]*min-height:56px[^}]*font-size:18px/);
  assert.match(css, /\.first-hint\{[^}]*font-size:18px/);
  assert.match(css, /\.debrief-block\{[^}]*font-size:18px/);
  assert.match(css, /\.modal-box:has\(\.debrief\) \.result-actions \.btn\{min-height:56px/);
  const emoji = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
  for (const file of ['src/game/first-match.js', 'src/ui/first-match-ui.js']) {
    assert.doesNotMatch(read(file).replace(/[⚡★→←]/g, ''), emoji, file);
    assert.ok(read(file).split('\n').length < 450, file);
  }
  for (const file of ['bench/rules.test.js', 'bench/harness.js']) {
    assert.match(read(file), /'ui\/first-match-ui'/, file);
    assert.match(read(file), /'game\/first-match'/, file);
  }
});
