import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { STORY_CHAPTERS, STORY_ERAS, STORY_MODES } from '../src/data/story.js';
import { NATIONS } from '../src/data/nations.js';
import { ROLE_NAMES } from '../src/data/roles.js';
import { MAP_DEFS } from '../src/data/maps.js';
import { NATION_MAP_IDS, NATION_MAP_ROTATION } from '../src/data/nation-maps.js';
import { defaultNationWeaponForRole, nationLoadoutWeapon } from '../src/data/nation-weapons.js';
import { ARMAS_PROPIAS_BY_ID } from '../src/data/armas-propias.js';
import {
  STORY_PROGRESS_KEY, STORY_RIVAL_FACTION, storyCanPlay, storyChapterState,
  storyCompleteChapter, storyEraState, storyObjectiveOutcome, storyPlayableChapters,
  storyProgressEmpty, storyProgressLoad, storyProgressParse, storyProgressSave,
  storyProgressSummary
} from '../src/game/story-progress.js';
import {
  packAwardForMatch, packCounts, weaponProgressEmpty, weaponProgressSave,
  weaponStarBonusApplies
} from '../src/game/weapon-progress.js';
import { nationLiveAppliesToMatch } from '../src/game/nation-live.js';
import { storyBriefingMarkup, storyHubMarkup } from '../src/ui/story-ui.js';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read = file => fs.readFileSync(path.join(ROOT, file), 'utf8');

test('primera era: 5 capítulos en rotación de Nación con los 4 modos y escuadras válidas', () => {
  const chapters = storyPlayableChapters();
  assert.equal(chapters.length, 5);
  assert.deepEqual(chapters.map(c => c.nations[0]), ['fr', 'ca', 'au', 'gb', 'us']);
  assert.deepEqual(new Set(chapters.map(c => c.mode)), new Set(STORY_MODES));
  const nationNames = new Set(NATIONS.map(n => n.name));
  for (const chapter of chapters) {
    assert.ok(NATION_MAP_IDS.includes(chapter.map), chapter.id + ' fuera de rotación: ' + chapter.map);
    assert.ok(MAP_DEFS[chapter.map], chapter.id + ' mapa inexistente');
    assert.ok(NATION_MAP_ROTATION.find(m => m.id === chapter.map).modes.includes(chapter.mode));
    assert.ok(chapter.theatre && chapter.objective && chapter.rivalName, chapter.id + ' ficha incompleta');
    assert.ok(!nationNames.has(chapter.rivalName), chapter.id + ' rival con nombre de país real');
    assert.ok(['recluta', 'normal', 'veterano', 'elite'].includes(chapter.difficulty));
    assert.equal(chapter.squad.length, 4, chapter.id + ' escuadra');
    assert.ok(chapter.rival.length >= 3 && chapter.rival.length <= 5, chapter.id + ' rival');
    for (const role of [...chapter.squad, ...chapter.rival]) {
      assert.ok(ROLE_NAMES.includes(role), chapter.id + ' rol desconocido ' + role);
      const own = ARMAS_PROPIAS_BY_ID[defaultNationWeaponForRole(role)];
      assert.ok(own && own.role === role, chapter.id + ' arma rival inválida para ' + role);
      const loadout = ARMAS_PROPIAS_BY_ID[nationLoadoutWeapon('A', role, { A: {}, B: {} })];
      assert.ok(loadout && loadout.role === role, chapter.id + ' arma propia inválida para ' + role);
    }
  }
  assert.ok(!nationNames.has(STORY_RIVAL_FACTION.name));
});

test('desbloqueo en orden, rejugable y eras anunciadas sin jugar', () => {
  const chapters = storyPlayableChapters();
  let state = storyProgressEmpty();
  assert.equal(storyChapterState(chapters[0].id, state), 'disponible');
  for (const chapter of chapters.slice(1)) {
    assert.equal(storyChapterState(chapter.id, state), 'bloqueado', chapter.id);
    assert.equal(storyCanPlay(chapter.id, state), false);
  }
  const locked = storyCompleteChapter(chapters[2].id, 'A',
    { state, weaponState: weaponProgressEmpty() });
  assert.equal(locked.ok, false);
  assert.equal(locked.reason, 'locked');
  assert.deepEqual(locked.awards, []);
  let weaponState = weaponProgressEmpty();
  for (const chapter of chapters) {
    assert.equal(storyCanPlay(chapter.id, state), true, chapter.id + ' debería estar abierto');
    const done = storyCompleteChapter(chapter.id, 'A', { state, weaponState });
    assert.equal(done.ok, true);
    assert.equal(done.firstCompletion, true);
    state = done.state;
    weaponState = done.weaponState;
    assert.equal(storyChapterState(chapter.id, state), 'completado');
    assert.equal(storyCanPlay(chapter.id, state), true, chapter.id + ' rejugable');
  }
  assert.equal(storyEraState('gran-guerra', state), 'cerrada');
  for (const era of STORY_ERAS.slice(1)) {
    assert.equal(storyEraState(era.id, state), 'anunciada', era.id);
  }
  assert.equal(storyProgressSummary(state).completed, 5);
  weaponProgressSave(weaponProgressEmpty());
  storyProgressSave(storyProgressEmpty());
});

test('recompensa única: academia por capítulo, Guerra al cerrar la era y nada al repetir', () => {
  const chapters = storyPlayableChapters();
  let state = storyProgressEmpty();
  let weaponState = weaponProgressEmpty();
  const loss = storyCompleteChapter(chapters[0].id, 'B', { state, weaponState });
  assert.equal(loss.won, false);
  assert.deepEqual(loss.awards, []);
  assert.deepEqual(packCounts(weaponState), { academia: 0, guerra: 0, total: 0 });
  const awardTypes = [];
  for (const chapter of chapters) {
    const done = storyCompleteChapter(chapter.id, 'A', { state, weaponState });
    awardTypes.push(...done.awards.map(a => a.type));
    state = done.state;
    weaponState = done.weaponState;
  }
  assert.deepEqual(awardTypes, ['academia', 'academia', 'academia', 'academia', 'academia', 'guerra']);
  assert.deepEqual(packCounts(weaponState), { academia: 5, guerra: 1, total: 6 });
  for (const chapter of chapters) {
    const replay = storyCompleteChapter(chapter.id, 'A', { state, weaponState });
    assert.equal(replay.firstCompletion, false);
    assert.deepEqual(replay.awards, [], chapter.id + ' repetición con paquete nuevo');
    state = replay.state;
    weaponState = replay.weaponState;
  }
  assert.deepEqual(packCounts(weaponState), { academia: 5, guerra: 1, total: 6 });
  const generic = packAwardForMatch(
    { nationWorld: true, opp: 'ia', mode: 'historia', winner: 'A', day: '2026-12-30' },
    weaponProgressEmpty());
  assert.equal(generic.eligible, false, 'historia no farmea el paquete genérico de victoria ni racha');
  assert.equal(nationLiveAppliesToMatch({ nationWorld: true, mode: 'historia' }), false,
    'el presente no tiñe la simulación histórica');
  assert.equal(weaponStarBonusApplies(
    { team: 'A', nationWorld: true, mode: 'historia', weapon: 'csn_m4_carbine' }), true);
  weaponProgressSave(weaponProgressEmpty());
  storyProgressSave(storyProgressEmpty());
});

test('persistencia propia y separación de mundos', () => {
  const chapters = storyPlayableChapters();
  const dirty = {
    v: 1,
    completed: { [chapters[0].id]: true, 'capitulo-inventado': true, [chapters[1].id]: 'sí' },
    rewards: { chapters: { [chapters[0].id]: true }, eras: { 'gran-guerra': false, inventada: true } }
  };
  const clean = storyProgressParse(JSON.stringify(dirty));
  assert.deepEqual(clean.completed, { [chapters[0].id]: true });
  assert.deepEqual(clean.rewards.chapters, { [chapters[0].id]: true });
  assert.deepEqual(clean.rewards.eras, {});
  assert.deepEqual(storyProgressParse('no es json'), storyProgressEmpty());
  storyProgressSave(clean);
  assert.deepEqual(storyProgressLoad(), clean);
  assert.equal(STORY_PROGRESS_KEY, 'csn_nation_story_v1');
  const shell = read('src/ui/ui-shell.js');
  assert.match(shell, /LS_CAMPAIGN='radsoldiers_campaign_v1'/);
  assert.ok(!shell.includes(STORY_PROGRESS_KEY), 'la campaña original no comparte clave con Historia');
  const index = read('index.html');
  assert.match(index, /id="storyOpenBtn"[^>]*|story-entry[^>]*data-world-nation-only/);
  assert.match(index, /<div class="story-hub" id="storyHub" data-world-nation-only/);
  assert.match(index, /<div class="campaign-hub" id="campaignHub" data-world-original-only/);
  assert.doesNotMatch(index, /storyOpenBtn[^>]*onclick/);
  storyProgressSave(storyProgressEmpty());
});

test('cierre simulado de cada capítulo con la lógica de objetivos', () => {
  const winning = {
    eliminacion: { aliveA: 2, aliveB: 0 },
    baliza: { aliveA: 3, aliveB: 2, beaconA: 5, beaconB: 0 },
    dominacion: { aliveA: 3, aliveB: 3, domA: 10, domB: 6, round: 9 },
    escolta: { aliveA: 3, aliveB: 2, droneDelivered: true, droneAlive: true, round: 8 }
  };
  const losing = {
    eliminacion: { aliveA: 0, aliveB: 2 },
    baliza: { aliveA: 2, aliveB: 3, beaconA: 0, beaconB: 5 },
    dominacion: { aliveA: 3, aliveB: 3, domA: 4, domB: 10, round: 9 },
    escolta: { aliveA: 3, aliveB: 2, droneDelivered: false, droneAlive: false, round: 8 }
  };
  for (const chapter of storyPlayableChapters()) {
    assert.equal(storyObjectiveOutcome(chapter, winning[chapter.mode]), 'A', chapter.id + ' ganable');
    assert.equal(storyObjectiveOutcome(chapter, losing[chapter.mode]), 'B', chapter.id + ' perdible');
    assert.equal(storyObjectiveOutcome(chapter, { aliveA: 4, aliveB: 4, round: 1 }), null,
      chapter.id + ' no se cierra solo al desplegar');
  }
  assert.equal(STORY_CHAPTERS.length, 29);
});

test('pantalla de academia: 6 eras, estados con texto, nota, música y norma UX', () => {
  const state = storyProgressEmpty();
  const hub = storyHubMarkup(state);
  for (const era of STORY_ERAS) assert.ok(hub.includes(era.name), 'falta era ' + era.name);
  assert.match(hub, /Estado: Jugable/);
  assert.equal((hub.match(/Estado: Anunciada · en preparación/g) || []).length, 5);
  assert.match(hub, /no se promete fecha/);
  assert.match(hub, /Estado: Disponible/);
  assert.equal((hub.match(/Estado: Bloqueado/g) || []).length, 4);
  for (const chapter of storyPlayableChapters()) {
    assert.ok(hub.includes(chapter.title), chapter.id);
    assert.ok(hub.includes(chapter.objective), chapter.id + ' objetivo');
    assert.ok(hub.includes(chapter.note), chapter.id + ' nota');
    assert.ok(hub.includes(chapter.music), chapter.id + ' música');
    assert.ok(hub.includes(chapter.rivalName), chapter.id + ' rival');
  }
  assert.match(hub, /story-flag/);
  assert.match(hub, /story-seal/);
  assert.match(hub, /1 paquete de Guerra al completar la era/);
  const briefing = storyBriefingMarkup(storyPlayableChapters()[0], state);
  assert.match(briefing, /Nota histórica/);
  assert.match(briefing, /Dirección musical/);
  assert.match(briefing, /Recompensa anunciada/);
  assert.match(briefing, /id="storyDeploy"/);
  const css = read('styles/cards.css');
  assert.match(css, /\.story-hub\{[^}]*font-size:18px/);
  assert.match(css, /\.story-main-btn\{min-height:56px/);
  assert.match(css, /\.story-btn\{min-height:48px/);
  assert.match(css, /prefers-reduced-motion:reduce\)\{\.story-briefing\{animation:none\}/);
  const ui = read('src/ui/story-ui.js');
  assert.doesNotMatch(ui, /[\u{1F300}-\u{1FAFF}]/u, 'sin emojis nuevos en la UI de Historia');
});

test('módulos registrados y flujo conectado sin mezclar campaña original', () => {
  for (const file of ['bench/rules.test.js', 'bench/harness.js']) {
    const src = read(file);
    assert.ok(src.includes("'game/story-progress'"), file + ' sin story-progress');
    assert.ok(src.includes("'ui/story-ui'"), file + ' sin story-ui');
  }
  const main = read('src/main.js');
  assert.match(main, /async function deployStoryChapter/);
  assert.match(main, /mode:'historia',storyChapter:chapter\.id/);
  assert.match(main, /wireStoryUI\(\{deployChapter:deployStoryChapter\}\)/);
  assert.match(main, /openPackFlow\(type/);
  const missions = read('src/game/missions.js');
  assert.match(missions, /storyCompleteChapter\(G\.storyChapter,winner\)/);
  assert.match(missions, /resStoryHub/);
  const combat = read('src/game/combat.js');
  assert.match(combat, /STORY_RIVAL_FACTION/);
  assert.match(combat, /storyObjective:storyChapter\?storyChapter\.mode:null/);
});
