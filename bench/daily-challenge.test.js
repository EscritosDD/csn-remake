import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { NATIONS } from '../src/data/nations.js';
import { NATION_MAP_IDS, NATION_MAP_ROTATION } from '../src/data/nation-maps.js';
import { ARMAS_PROPIAS_BY_ID } from '../src/data/armas-propias.js';
import { SAVE_GAME_KEYS } from '../src/core/save-game.js';
import {
  LS_DAILY_CHALLENGE, dailyCardText, dailyChallengeForDate, dailyChallengeToday,
  dailyDateKeyUTC, dailyEntryFor, dailyLinkDecode, dailyLinkEncode, dailyMovesDecode,
  dailyMovesEncode, dailyRecordFinish, dailyRegistryParse, dailyScore, dailySquads
} from '../src/game/daily-challenge.js';
import {
  dailyLinkBlockMarkup, dailyLinkWorldNoticeMarkup, dailyPanelMarkup, dailyResultMarkup
} from '../src/ui/daily-challenge-ui.js';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const require = createRequire(import.meta.url);

function dates(count) {
  const out = [];
  for (let i = 0; i < count; i++) out.push(dailyDateKeyUTC(new Date(Date.UTC(2027, 0, 1 + i))));
  return out;
}

test('desafío diario: misma fecha UTC, mismo desafío completo', () => {
  const a = dailyChallengeForDate('2026-12-30');
  const b = dailyChallengeForDate('2026-12-30');
  assert.deepEqual(a, b);
  assert.ok(NATION_MAP_IDS.includes(a.map));
  assert.ok(NATION_MAP_ROTATION.find(m => m.id === a.map).modes.includes(a.mode));
  assert.ok(NATIONS.some(n => n.id === a.rivalNationId));
  assert.equal(a.playerRoles.length, 4);
  assert.equal(a.rivalRoles.length, 4);
  assert.equal(a.playerWeapons.length, 4);
  assert.equal(a.rivalWeapons.length, 4);
  assert.ok(a.matchSeed > 0);
  assert.equal(dailyChallengeForDate('2026-02-30'), null);
  assert.equal(dailyChallengeForDate('basura'), null);
  const squads1 = dailySquads(a);
  const squads2 = dailySquads(b);
  assert.deepEqual(squads1, squads2);
  for (const entry of [...squads1.A, ...squads1.B]) {
    assert.ok(ARMAS_PROPIAS_BY_ID[entry.weapon], entry.weapon);
    assert.equal(ARMAS_PROPIAS_BY_ID[entry.weapon].role, entry.role);
  }
});

test('desafío diario: la restricción se cumple en las armas de los dos bandos', () => {
  for (const date of dates(120)) {
    const c = dailyChallengeForDate(date);
    if (c.restriction.slot) {
      for (const id of [...c.playerWeapons, ...c.rivalWeapons]) {
        assert.equal(ARMAS_PROPIAS_BY_ID[id].slot, c.restriction.slot, date + ' ' + id);
      }
    }
    if (c.restriction.id === 'sin-francotirador') assert.ok(!c.playerRoles.includes('Francotirador'));
    if (c.restriction.id === 'sin-medico') assert.ok(!c.playerRoles.includes('Médico'));
    if (c.restriction.id === 'sin-pesados') assert.ok(!c.playerRoles.includes('Artillero'));
    if (c.restriction.id === 'capitan-al-mando') assert.ok(c.playerRoles.includes('Capitán'));
  }
});

test('desafío diario: fechas distintas varían de verdad', () => {
  const challenges = dates(90).map(dailyChallengeForDate);
  const combos = new Set(challenges.map(c => [c.map, c.mode, c.rivalNationId, c.restriction.id].join('|')));
  assert.ok(combos.size >= 70, 'combinaciones distintas en 90 días: ' + combos.size);
  assert.ok(new Set(challenges.map(c => c.map)).size >= 5);
  assert.ok(new Set(challenges.map(c => c.mode)).size >= 4);
  assert.ok(new Set(challenges.map(c => c.restriction.id)).size >= 5);
  assert.ok(new Set(challenges.map(c => c.rivalNationId)).size >= 8);
  assert.ok(new Set(challenges.map(c => c.matchSeed)).size >= 85);
  assert.notDeepEqual(dailyChallengeForDate('2026-12-30'), dailyChallengeForDate('2026-12-31'));
});

test('desafío diario: el día cambia a las 00:00 UTC en cualquier zona horaria', () => {
  assert.equal(dailyDateKeyUTC(new Date('2026-12-30T23:59:59Z')), '2026-12-30');
  assert.equal(dailyDateKeyUTC(new Date('2026-12-31T00:00:00Z')), '2026-12-31');
  assert.equal(dailyDateKeyUTC(new Date('2026-12-30T23:30:00-05:00')), '2026-12-31');
  assert.equal(dailyDateKeyUTC(new Date('2026-12-31T00:30:00+05:00')), '2026-12-30');
  assert.equal(dailyChallengeToday(new Date('2026-12-30T23:59:59Z')).date, '2026-12-30');
  assert.equal(dailyChallengeToday(new Date('2026-12-31T00:00:00Z')).date, '2026-12-31');
  const panel = dailyPanelMarkup({ challenge: dailyChallengeForDate('2026-12-30'), entry: null, isNew: false });
  assert.match(panel, /00:00 UTC/);
  assert.match(panel, /no pierdes nada/);
  assert.doesNotMatch(panel, /racha se rompe|cuenta atrás|última oportunidad/i);
});

test('desafío diario: registro de resultado y recompensa no repetida el mismo día', () => {
  const result = { date: '2027-03-04', winner: 'A', rounds: 9, killsA: 4, killsB: 2, dmgA: 812, dmgB: 500, aliveA: 2, score: 1742, moves: 'm034E---' };
  const first = dailyRecordFinish(result, { v: 1, days: {} });
  assert.equal(first.ok, true);
  assert.equal(first.firstToday, true);
  assert.equal(first.reward, true);
  assert.equal(first.entry.plays, 1);
  assert.equal(first.entry.best, 1742);
  const second = dailyRecordFinish({ ...result, winner: 'B', score: 900 }, first.state);
  assert.equal(second.firstToday, false);
  assert.equal(second.reward, false);
  assert.equal(second.entry.plays, 2);
  assert.equal(second.entry.best, 1742);
  assert.equal(second.entry.last.winner, 'B');
  const nextDay = dailyRecordFinish({ ...result, date: '2027-03-05' }, second.state);
  assert.equal(nextDay.reward, true);
  assert.equal(dailyEntryFor('2027-03-04', nextDay.state).plays, 2);
  assert.equal(dailyEntryFor('2027-03-06', nextDay.state), null);
  assert.deepEqual(dailyRegistryParse('basura'), { v: 1, days: {} });
  assert.deepEqual(dailyRegistryParse('{"days":{"2027-02-30":{"last":{"winner":"A"}}}}'), { v: 1, days: {} });
  assert.ok(SAVE_GAME_KEYS.includes(LS_DAILY_CHALLENGE), 'la clave entra en el sobre de guardado');
});

test('desafío diario: puntuación ordena victoria, empate y derrota', () => {
  const base = { rounds: 10, killsA: 2, dmgA: 500, aliveA: 2 };
  assert.ok(dailyScore({ ...base, winner: 'A' }) > dailyScore({ ...base, winner: 'draw' }));
  assert.ok(dailyScore({ ...base, winner: 'draw' }) > dailyScore({ ...base, winner: 'B' }));
  assert.ok(dailyScore({ ...base, winner: 'A', rounds: 6 }) > dailyScore({ ...base, winner: 'A', rounds: 16 }));
});

test('desafío diario: tarjeta tipográfica con sus datos y sin emojis', () => {
  const challenge = dailyChallengeForDate('2026-12-30');
  const card = dailyCardText(challenge,
    { winner: 'A', rounds: 9, killsA: 4, killsB: 2, dmgA: 812, score: 1742 },
    'https://ejemplo.test/?reto=abc');
  assert.match(card, /CSN · Desafío diario/);
  assert.match(card, /Fecha: 30\/12\/2026 \(UTC\)/);
  assert.match(card, new RegExp(challenge.mapName));
  assert.match(card, /Resultado: Victoria en 9 rondas/);
  assert.match(card, /Bajas: 4 a 2/);
  assert.match(card, /Puntuación: 1\.742/);
  assert.match(card, /Reto diferido: https:\/\/ejemplo\.test\/\?reto=abc/);
  assert.doesNotMatch(card, /\p{Extended_Pictographic}/u);
});

test('desafío diario: jugadas codificadas ida y vuelta', () => {
  const moves = [
    { a: 'move', u: 0, x: 3, y: 4 }, { a: 'shoot', u: 1, x: 11, y: 0 },
    { a: 'grenade', u: 0, x: 5, y: 5 }, { a: 'special', u: 2, x: null, y: null },
    { a: 'special', u: 2, x: 2, y: 6 }, { a: 'deploy', u: 3, x: null, y: null },
    { a: 'deploy', u: 3, x: 1, y: 6 }, { a: 'overwatch', u: 1, x: null, y: null },
    { a: 'drone', u: 0, x: 4, y: 6 }, { a: 'undo', u: null, x: null, y: null },
    { a: 'end', u: null, x: null, y: null }
  ];
  const encoded = dailyMovesEncode(moves);
  assert.equal(encoded.length, moves.length * 4);
  assert.deepEqual(dailyMovesDecode(encoded), moves);
  assert.deepEqual(dailyMovesDecode(''), []);
  assert.equal(dailyMovesDecode('m03'), null);
  assert.equal(dailyMovesDecode('zzzz'), null);
  assert.equal(dailyMovesDecode('m9--'), null);
  assert.equal(dailyMovesDecode('m0--'), null);
  assert.equal(dailyMovesDecode('k011'), null, 'el tronco del Archivo no viaja en retos de Nación');
  assert.equal(dailyMovesEncode([{ a: 'trunk', u: 0, x: 1, y: 1 }]), '');
});

test('desafío diario: enlace ida y vuelta y enlace corrupto rechazado', () => {
  const challenge = dailyChallengeForDate('2026-12-30');
  const moves = [{ a: 'move', u: 0, x: 3, y: 4 }, { a: 'end', u: null, x: null, y: null }];
  const param = dailyLinkEncode(challenge,
    { winner: 'A', rounds: 9, killsA: 4, killsB: 2, dmgA: 812, aliveA: 2, score: 1742 }, moves);
  assert.ok(param);
  const decoded = dailyLinkDecode('https://ejemplo.test/juego?reto=' + param);
  assert.equal(decoded.ok, true);
  assert.deepEqual(decoded.challenge, challenge);
  assert.deepEqual(decoded.moves, moves);
  assert.deepEqual(decoded.mark, { winner: 'A', rounds: 9, killsA: 4, killsB: 2, score: 1742, date: '2026-12-30' });
  const tampered = param.replace('.1742.', '.9999.');
  assert.equal(dailyLinkDecode(tampered).ok, false);
  assert.equal(dailyLinkDecode(param.slice(0, -1) + '0').ok, false);
  assert.equal(dailyLinkDecode('basura').ok, false);
  assert.equal(dailyLinkDecode('').ok, false);
  assert.equal(dailyLinkDecode('?reto=' + 'x'.repeat(7000)).ok, false);
  assert.equal(dailyLinkDecode('https://ejemplo.test/?reto=no-es-un-reto').ok, false);
});

test('desafío diario: panel describe hoy, resultado y primera partida primero', () => {
  const challenge = dailyChallengeForDate('2026-12-30');
  const panel = dailyPanelMarkup({ challenge, entry: null, isNew: false });
  assert.match(panel, /El desafío de hoy/);
  assert.match(panel, new RegExp(challenge.modeLabel));
  assert.match(panel, new RegExp(challenge.mapName));
  assert.match(panel, new RegExp(challenge.rivalNationName));
  assert.match(panel, new RegExp(challenge.restriction.label));
  assert.match(panel, /paquete de academia al completarlo por primera vez hoy, ganes o pierdas/);
  assert.match(panel, /Todavía no lo has jugado hoy/);
  assert.match(panel, /id="dailyChallengeBtn"/);
  assert.doesNotMatch(panel, /onclick=/);
  const played = dailyPanelMarkup({
    challenge, isNew: false,
    entry: { plays: 1, best: 1742, rewarded: true, last: { winner: 'A', rounds: 9, killsA: 4, killsB: 2, score: 1742 } }
  });
  assert.match(played, /Ya lo jugaste hoy: Victoria en 9 rondas/);
  assert.match(played, /Rejugar el desafío de hoy/);
  const fresh = dailyPanelMarkup({ challenge, entry: null, isNew: true });
  assert.match(fresh, /Primero tu primera partida/);
  assert.match(fresh, /id="dailyChallengeBtn" type="button" disabled/);
  const index = read('index.html');
  assert.ok(index.indexOf('id="firstMatchSlot"') < index.indexOf('id="dailyChallengeSlot"'),
    'la primera partida va antes que el desafío en el menú');
});

test('desafío diario: bloque de reto diferido y enlace inválido sin romper', () => {
  const challenge = dailyChallengeForDate('2026-12-30');
  const param = dailyLinkEncode(challenge,
    { winner: 'B', rounds: 12, killsA: 1, killsB: 4, score: 640 }, []);
  const block = dailyLinkBlockMarkup(dailyLinkDecode(param), false);
  assert.match(block, /Marca a batir: 640 puntos/);
  assert.match(block, /Jugar este reto/);
  assert.match(block, /Ver la repetición/);
  assert.match(block, /no da la recompensa diaria/);
  const notice = dailyLinkWorldNoticeMarkup(dailyLinkDecode(param));
  assert.match(notice, /Este reto es del mundo Nación/);
  assert.match(notice, /640 puntos/);
  assert.doesNotMatch(notice, /dailyLinkPlayBtn/);
  const bad = dailyLinkBlockMarkup(dailyLinkDecode('basura'), false);
  assert.match(bad, /Enlace de reto no válido/);
  assert.match(bad, /sin tocar tu partida/);
});

test('desafío diario: tarjeta final con copiar y alternativa visible', () => {
  const challenge = dailyChallengeForDate('2026-12-30');
  const html = dailyResultMarkup({
    challenge,
    result: { winner: 'A', rounds: 9, killsA: 4, killsB: 2, dmgA: 812, score: 1742 },
    record: { reward: true }, linked: false, replay: false, mark: null,
    card: 'CSN · Desafío diario\nPuntuación: 1.742',
    url: 'https://ejemplo.test/?reto=abc'
  });
  assert.match(html, /Victoria · 1\.742 puntos/);
  assert.match(html, /paquete de academia, entregado una sola vez hoy/);
  assert.match(html, /id="dailyCardText"[^>]*readonly/);
  assert.match(html, /id="dailyLinkText"[^>]*readonly/);
  assert.match(html, /Copiar tarjeta/);
  assert.match(html, /Copiar enlace del reto/);
  assert.match(html, /selecciona el texto/);
  assert.doesNotMatch(html, /onclick=/);
  const replay = dailyResultMarkup({
    challenge,
    result: { winner: 'A', rounds: 9, killsA: 4, killsB: 2, dmgA: 812, score: 1742 },
    record: null, linked: true, replay: true, mark: { score: 1742 }, card: 'x', url: null
  });
  assert.match(replay, /no da recompensas ni toca tu progreso/);
});

test('desafío diario: módulos registrados y norma UX en estilos', () => {
  for (const file of ['bench/rules.test.js', 'bench/harness.js']) {
    assert.match(read(file), /'game\/daily-challenge'/, file);
    assert.match(read(file), /'ui\/daily-challenge-ui'/, file);
  }
  const css = read('styles/cards.css');
  assert.match(css, /\.daily-panel,\.daily-link\{[^}]*font-size:18px/);
  assert.match(css, /\.daily-main-btn\{min-height:56px/);
  assert.match(css, /\.daily-btn\{min-height:48px/);
  assert.match(css, /\.daily-card,\.daily-link-input\{[^}]*font-size:18px/);
  for (const file of ['src/game/daily-challenge.js', 'src/ui/daily-challenge-ui.js']) {
    assert.ok(read(file).split('\n').length < 450, file);
  }
});

test('desafío diario: la partida real fija semilla, rival y escuadras, y registra jugadas', async () => {
  const { loadEngine } = require('./engine.js');
  const g = loadEngine();
  const sb = g.__sandbox;
  g.setWorldMode(g.WORLD_NATION);
  g.myNation = g.NATIONS[0];
  const challenge = sb.dailyChallengeForDate('2026-12-30');
  Object.assign(g.setup, {
    mode: challenge.mode, map: challenge.map, fmt: 4, opp: 'ia',
    difficulty: challenge.difficulty, skinA: 'nacion', skinB: 'nacion',
    rivalNation: g.NATIONS.find(n => n.id === challenge.rivalNationId),
    campaignMission: 0, isTutorial: false, dailyChallenge: challenge,
    dailyLink: null, dailyReplay: false, matchSeed: challenge.matchSeed
  });
  const squads = sb.dailySquads(challenge);
  g.startGame(squads.A, squads.B);
  assert.equal(g.G.matchSeed, challenge.matchSeed);
  assert.equal(g.G.rivalNation.id, challenge.rivalNationId);
  assert.deepEqual(g.G.units.filter(u => u.team === 'A').map(u => u.role), challenge.playerRoles);
  assert.deepEqual(g.G.units.filter(u => u.team === 'B').map(u => u.role), challenge.rivalRoles);
  assert.deepEqual(g.G.units.filter(u => u.team === 'A').map(u => u.weapon), challenge.playerWeapons);
  assert.ok(g.G.units.every(u => !u.weaponStarDmg), 'sin bonus de estrellas');
  assert.ok(g.G.units.every(u => u.liveAim == null && u.liveDmg == null), 'sin parte de naciones vivas');
  assert.equal(g.G.firstMatch, false);
  const unit = g.G.units.find(u => u.team === 'A' && u.alive);
  sb.selectUnit(unit);
  const reach = sb.reachable(unit, unit.energy);
  const target = [...reach.keys()].map(k => k.split(',').map(Number))
    .find(([x, y]) => x !== unit.x || y !== unit.y);
  assert.ok(target, 'casilla alcanzable para mover');
  g.G.actionMode = 'move';
  sb.boardTileClick({ x: target[0], y: target[1] });
  assert.equal(g.G.dailyMoves.length, 1);
  assert.equal(g.G.dailyMoves[0].a, 'move');
  sb.endTurn();
  assert.equal(g.G.dailyMoves[1].a, 'end');
  let guard = 0;
  while (g.G && !g.G.over && (g.G.aiBusy || g.G.turn === 'B') && guard < 200) {
    await new Promise(resolve => setTimeout(resolve, 25));
    guard++;
  }
  assert.ok(g.G.over || g.G.turn === 'A', 'la IA cierra su turno');
  const encoded = sb.dailyMovesEncode(g.G.dailyMoves);
  assert.equal(sb.dailyMovesDecode(encoded).length, g.G.dailyMoves.length);
});
