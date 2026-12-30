import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  SAVE_GAME_EXCLUDED, SAVE_GAME_KEYS, SAVE_GAME_SCHEMA, SAVE_GAME_SLOT_A, SAVE_GAME_SLOT_B,
  saveGameApply, saveGameBoot, saveGameCollect, saveGameExport, saveGameParse,
  saveGamePersistRequest, saveGamePersistState, saveGameReadSlots, saveGameSeal,
  saveGameSummary, saveGameSync
} from '../src/core/save-game.js';
import { lsGet, lsSet } from '../src/core/storage.js';
import { saveGameConfirmMarkup, saveGamePanelMarkup } from '../src/ui/save-game-ui.js';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const NOW = '2026-12-30T10:00:00.000Z';
const LATER = '2026-12-30T11:00:00.000Z';

function fakeStore(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    map,
    get: key => (map.has(key) ? map.get(key) : null),
    set: (key, value) => { map.set(key, String(value)); },
    remove: key => { map.delete(key); }
  };
}

function veteranData() {
  return {
    csn_world_mode_v1: 'nacion',
    radsoldiers_nation: 'es',
    radsoldiers_guerra_wins: '7',
    radsoldiers_guerra_games: '11',
    csn_weapon_progress_v2: JSON.stringify({ v: 2, packs: { academia: 2, guerra: 1 },
      meta: { pity: 3, streak: 2, lastDay: '2026-12-30', opened: 9, earned: 12 }, pending: null,
      weapons: { csn_m4_carbine: { xp: 400, tier: 3, owned: true },
        'CSN-SR-07': { xp: 90, tier: 1, owned: true },
        csn_vss_vintorez: { xp: 40, tier: 0, owned: false } } }),
    csn_nation_story_v1: JSON.stringify({ v: 1, completed: { 'el-relevo': true, 'barro-y-alambre': true }, rewards: { chapters: {}, eras: {} } }),
    csn_first_match_v1: JSON.stringify({ started: 12, finished: 11, wins: 6, last: null }),
    csn_nation_loadout_v1: JSON.stringify({ Comando: 'csn_m4_carbine' }),
    csn_chars_v1: JSON.stringify({ Comando: 'Tito' }),
    radsoldiers_campaign_v1: JSON.stringify({ next: 3, tutorialDone: true }),
    radsoldiers_coins: '825',
    radsoldiers_tutorial_v1: '1',
    radsoldiers_tut: '1'
  };
}

test('guardado: inventario completo de claves reales, incluidas y excluidas con motivo', () => {
  const declared = new Set([...SAVE_GAME_KEYS, ...SAVE_GAME_EXCLUDED.map(entry => entry.key)]);
  assert.equal(declared.size, SAVE_GAME_KEYS.length + SAVE_GAME_EXCLUDED.length);
  for (const entry of SAVE_GAME_EXCLUDED) assert.ok(entry.reason.length > 10, entry.key);
  const found = new Set();
  const walk = dir => {
    for (const name of fs.readdirSync(dir)) {
      const full = path.join(dir, name);
      if (fs.statSync(full).isDirectory()) walk(full);
      else if (name.endsWith('.js')) {
        const src = fs.readFileSync(full, 'utf8');
        for (const match of src.matchAll(/(?:^|[\s,;])(?:const\s+|let\s+|var\s+)?[A-Z][A-Z0-9_]*\s*=\s*'((?:csn|radsoldiers)_[a-z0-9_]+)'/gm)) found.add(match[1]);
        for (const match of src.matchAll(/ls(?:Get|Set|Remove)\('((?:csn|radsoldiers)_[a-z0-9_]+)'\)/g)) found.add(match[1]);
      }
    }
  };
  walk(path.join(ROOT, 'src'));
  assert.ok(found.size >= 16, 'claves encontradas en src: ' + [...found].join(', '));
  for (const key of found) assert.ok(declared.has(key), 'clave sin declarar en el sobre: ' + key);
  for (const key of ['csn_weapon_progress_v2', 'radsoldiers_nation', 'csn_first_match_v1',
    'radsoldiers_campaign_v1', 'radsoldiers_coins', 'csn_nation_story_v1']) {
    assert.ok(SAVE_GAME_KEYS.includes(key), key + ' debe entrar en el sobre');
  }
  for (const key of ['radsoldiers_sound', 'csn_nation_live_v1', 'csn_nation_live_real_v2']) {
    assert.ok(!SAVE_GAME_KEYS.includes(key), key + ' no debe entrar en el sobre');
  }
});

test('guardado: un byte cambiado en datos, secuencia o suma se detecta', () => {
  const env = saveGameSeal(veteranData(), 4, NOW);
  const text = JSON.stringify(env);
  assert.equal(saveGameParse(text).ok, true);
  const inData = text.replace('"radsoldiers_coins":"825"', '"radsoldiers_coins":"826"');
  assert.notEqual(inData, text);
  assert.deepEqual(saveGameParse(inData), { ok: false, reason: 'integridad' });
  const inSeq = text.replace('"seq":4', '"seq":5');
  assert.deepEqual(saveGameParse(inSeq), { ok: false, reason: 'integridad' });
  const inNation = text.replace('"radsoldiers_nation":"es"', '"radsoldiers_nation":"fr"');
  assert.deepEqual(saveGameParse(inNation), { ok: false, reason: 'integridad' });
  const truncated = text.slice(0, text.length - 30);
  assert.equal(saveGameParse(truncated).ok, false);
});

test('guardado: doble ranura alterna y una escritura interrumpida conserva la copia íntegra', () => {
  const store = fakeStore(veteranData());
  const first = saveGameSync(store, NOW);
  assert.equal(first.ok, true);
  assert.equal(first.slot, SAVE_GAME_SLOT_A);
  assert.equal(first.envelope.seq, 1);
  store.set('radsoldiers_coins', '900');
  const second = saveGameSync(store, LATER);
  assert.equal(second.slot, SAVE_GAME_SLOT_B);
  assert.equal(second.envelope.seq, 2);
  const unchanged = saveGameSync(store, LATER);
  assert.equal(unchanged.unchanged, true);
  assert.equal(unchanged.envelope.seq, 2);
  store.set(SAVE_GAME_SLOT_B, store.get(SAVE_GAME_SLOT_B).slice(0, 40));
  const readBack = saveGameReadSlots(store);
  assert.equal(readBack.newest.envelope.seq, 1);
  assert.equal(readBack.newest.envelope.data.radsoldiers_coins, '825');
  store.remove('radsoldiers_nation');
  const boot = saveGameBoot(store, LATER);
  assert.deepEqual(boot.restored, ['radsoldiers_nation']);
  assert.equal(store.get('radsoldiers_nation'), 'es');
  assert.equal(store.get('radsoldiers_coins'), '900');
});

test('guardado: si la escritura de la ranura nueva falla, la anterior sigue válida', () => {
  const store = fakeStore(veteranData());
  saveGameSync(store, NOW);
  const broken = {
    get: store.get, remove: store.remove,
    set: (key, value) => {
      if (key === SAVE_GAME_SLOT_B) store.map.set(key, value.slice(0, 25));
      else store.set(key, value);
    }
  };
  broken.set('radsoldiers_coins', '901');
  const result = saveGameSync(broken, LATER);
  assert.equal(result.ok, false);
  assert.equal(result.envelope.seq, 1);
  assert.equal(saveGameReadSlots(store).newest.envelope.data.radsoldiers_coins, '825');
});

test('guardado: migración desde el formato actual sin sobre, sin perder nada', () => {
  const data = veteranData();
  const store = fakeStore({ ...data, radsoldiers_sound: '0', csn_nation_live_v1: '{"cache":true}' });
  const boot = saveGameBoot(store, NOW);
  assert.equal(boot.migrated, true);
  assert.deepEqual(boot.restored, []);
  assert.equal(boot.envelope.schema, SAVE_GAME_SCHEMA);
  assert.deepEqual(boot.envelope.data, data);
  for (const [key, value] of Object.entries(data)) assert.equal(store.get(key), value);
  assert.equal(store.get('radsoldiers_sound'), '0');
});

test('guardado: migración entre versiones del sobre y rechazo de versión futura o ajena', () => {
  const v0 = { app: 'csn-chess-soldier-nation', kind: 'guardado', schema: 0, savedAt: NOW, data: veteranData() };
  const migrated = saveGameParse(JSON.stringify(v0));
  assert.equal(migrated.ok, true);
  assert.equal(migrated.migratedFrom, 0);
  assert.equal(migrated.envelope.schema, SAVE_GAME_SCHEMA);
  assert.deepEqual(migrated.envelope.data, veteranData());
  assert.equal(saveGameParse(JSON.stringify(migrated.envelope)).ok, true);
  const future = { ...saveGameSeal(veteranData(), 1, NOW), schema: SAVE_GAME_SCHEMA + 1 };
  assert.deepEqual(saveGameParse(JSON.stringify(future)), { ok: false, reason: 'version-futura' });
  const foreign = { app: 'otro-juego', kind: 'guardado', schema: 1, seq: 1, savedAt: NOW, data: {}, checksum: 'x' };
  assert.deepEqual(saveGameParse(JSON.stringify(foreign)), { ok: false, reason: 'no-es-guardado' });
  const alienKeys = saveGameSeal(veteranData(), 1, NOW);
  alienKeys.data = { ...alienKeys.data, clave_inyectada: '1' };
  assert.deepEqual(saveGameParse(JSON.stringify(alienKeys)), { ok: false, reason: 'claves-ajenas' });
  assert.equal(saveGameParse('esto no es json').ok, false);
  assert.equal(saveGameParse('').ok, false);
  assert.equal(saveGameParse('{"app":1}').ok, false);
});

test('guardado: exportar e importar en otro almacén reproduce la partida idéntica', () => {
  const origin = fakeStore(veteranData());
  const exported = saveGameExport(origin, NOW);
  assert.equal(exported.filename, 'csn-guardado-es-2026-12-30.json');
  const parsed = saveGameParse(exported.text);
  assert.equal(parsed.ok, true);
  const destination = fakeStore({ radsoldiers_coins: '500', radsoldiers_sound: '1' });
  const applied = saveGameApply(destination, parsed.envelope, LATER);
  assert.equal(applied.ok, true);
  assert.deepEqual(saveGameCollect(destination), veteranData());
  assert.equal(destination.get('radsoldiers_sound'), '1');
  const reexported = saveGameExport(destination, LATER);
  assert.deepEqual(saveGameParse(reexported.text).envelope.data, veteranData());
});

test('guardado: importación corrupta o ajena se rechaza sin tocar el guardado actual', () => {
  const store = fakeStore(veteranData());
  saveGameSync(store, NOW);
  const before = new Map(store.map);
  const corrupted = saveGameExport(fakeStore(veteranData()), NOW).text
    .replace('"radsoldiers_guerra_wins": "7"', '"radsoldiers_guerra_wins": "99"');
  const parsed = saveGameParse(corrupted);
  assert.equal(parsed.ok, false);
  assert.deepEqual(store.map, before);
  const alien = { data: { clave_inyectada: '1' } };
  assert.equal(saveGameApply(store, alien, LATER).ok, false);
  assert.deepEqual(store.map, before);
});

test('guardado: arranque sin sobre, con ranuras corruptas y con clave JSON dañada', () => {
  const empty = fakeStore();
  const bootEmpty = saveGameBoot(empty, NOW);
  assert.equal(bootEmpty.envelope, null);
  assert.deepEqual(bootEmpty.restored, []);
  const corruptSlots = fakeStore({ ...veteranData(),
    [SAVE_GAME_SLOT_A]: '{"roto"', [SAVE_GAME_SLOT_B]: 'basura' });
  const bootCorrupt = saveGameBoot(corruptSlots, NOW);
  assert.equal(bootCorrupt.envelope.seq, 1);
  assert.deepEqual(bootCorrupt.envelope.data, veteranData());
  const damaged = fakeStore(veteranData());
  saveGameSync(damaged, NOW);
  damaged.set('csn_weapon_progress_v2', '{"v":2,"weapons":{');
  const bootDamaged = saveGameBoot(damaged, LATER);
  assert.deepEqual(bootDamaged.restored, ['csn_weapon_progress_v2']);
  assert.equal(damaged.get('csn_weapon_progress_v2'), veteranData().csn_weapon_progress_v2);
});

test('guardado: el resumen dice nación, colección y progreso sin inventar', () => {
  const summary = saveGameSummary(veteranData());
  assert.equal(summary.nationId, 'es');
  assert.equal(summary.weaponsOwned, 2);
  assert.equal(summary.tiers, 4);
  assert.equal(summary.packs, 3);
  assert.equal(summary.guerraWins, 7);
  assert.equal(summary.storyCompleted, 2);
  assert.equal(summary.campaignNext, 3);
  assert.equal(summary.coins, 825);
  assert.equal(summary.matchesFinished, 11);
  const empty = saveGameSummary({});
  assert.equal(empty.nationId, null);
  assert.equal(empty.weaponsOwned, 0);
  assert.equal(empty.coins, null);
});

test('guardado: persistencia solicitada sin bloquear y estado honesto', async () => {
  assert.deepEqual(await saveGamePersistState({}), { supported: false, persisted: false });
  assert.deepEqual(await saveGamePersistRequest(null), { supported: false, persisted: false });
  let asked = 0;
  const granted = { storage: { persisted: async () => false, persist: async () => { asked++; return true; } } };
  assert.deepEqual(await saveGamePersistRequest(granted), { supported: true, persisted: true });
  assert.equal(asked, 1);
  const already = { storage: { persisted: async () => true, persist: async () => { asked++; return true; } } };
  assert.deepEqual(await saveGamePersistRequest(already), { supported: true, persisted: true });
  assert.equal(asked, 1);
  const denied = { storage: { persisted: async () => false, persist: async () => false } };
  assert.deepEqual(await saveGamePersistRequest(denied), { supported: true, persisted: false });
});

test('guardado: cada escritura de progreso actualiza el sobre y el sonido no', async () => {
  saveGameBoot(undefined, NOW);
  lsSet('radsoldiers_coins', '777');
  await new Promise(resolve => setTimeout(resolve, 550));
  const afterCoins = saveGameReadSlots().newest;
  assert.ok(afterCoins, 'sobre creado tras escribir progreso');
  assert.equal(afterCoins.envelope.data.radsoldiers_coins, '777');
  const seq = afterCoins.envelope.seq;
  lsSet('radsoldiers_sound', '0');
  await new Promise(resolve => setTimeout(resolve, 550));
  assert.equal(saveGameReadSlots().newest.envelope.seq, seq);
  assert.equal(lsGet('radsoldiers_sound'), '0');
});

test('guardado: panel visible en el menú, confirmación clara y norma UX', () => {
  const panel = saveGamePanelMarkup({ savedAtText: '30/12/2026', persistText: 'Persistencia concedida.',
    summaryLine: 'España · 2 armas en propiedad' });
  assert.match(panel, /id="saveExportBtn"/);
  assert.match(panel, /id="saveImportBtn"/);
  assert.match(panel, /id="saveImportFile"[^>]*type="file"/);
  assert.match(panel, /Exportar mi partida/);
  assert.match(panel, /Importar una partida/);
  assert.match(panel, /Persistencia concedida/);
  assert.doesNotMatch(panel, /[\u{1F300}-\u{1FAFF}]/u);
  const confirm = saveGameConfirmMarkup({
    current: { nation: 'España', world: 'nation', weaponsOwned: 2, tiers: 4, packs: 3, guerraWins: 7, storyCompleted: 2, coins: 825 },
    incoming: { nation: 'Francia', world: 'original', weaponsOwned: 5, tiers: 9, packs: 0, guerraWins: 1, storyCompleted: 0, coins: 500 },
    savedAtText: '29/12/2026'
  });
  assert.match(confirm, /España/);
  assert.match(confirm, /Francia/);
  assert.match(confirm, /id="saveImportConfirm"/);
  assert.match(confirm, /id="saveImportCancel"/);
  assert.match(confirm, /sustituir/i);
  const index = read('index.html');
  assert.match(index, /id="saveGameSlot"/);
  assert.match(index, /Tu partida guardada/);
  const css = read('styles/layout.css');
  assert.match(css, /\.save-game \.btn\{[^}]*min-height:48px[^}]*font-size:18px/);
  assert.match(css, /#saveExportBtn\{[^}]*min-height:56px/);
  assert.match(css, /\.save-game p[^{]*\{[^}]*font-size:18px/);
  const main = read('src/main.js');
  assert.ok(main.indexOf('saveGameBoot()') > -1, 'arranque del sobre en main');
  assert.ok(main.indexOf('saveGameBoot()') < main.indexOf('loadWorldMode();'),
    'el sobre se recupera antes de leer el mundo guardado');
  assert.match(main, /wireSaveGameUI\(/);
  assert.doesNotMatch(read('src/ui/save-game-ui.js'), /onclick=/);
});
