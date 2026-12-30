import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  NATION_LIVE_METRIC, NATION_LIVE_SOURCE, nationLiveBuildRealStates,
  nationLiveOpenMeteoUrl, nationLiveParseOpenMeteo, nationLiveParseState,
  nationLiveTodayStr
} from '../src/game/nation-live.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
function option(name, fallback) {
  const index = args.indexOf(name);
  return index >= 0 && args[index + 1] ? args[index + 1] : fallback;
}
const days = Math.min(14, Math.max(2, Number(option('--days', '7')) || 7));
const outPath = path.resolve(root, option('--out', 'src/data/nation-live-state.js'));
const rawPath = option('--raw', '');

const url = nationLiveOpenMeteoUrl(days);
const response = await fetch(url, { headers: { 'User-Agent': 'CSN-naciones-vivas/1.0' } });
if (!response.ok) throw new Error('Open-Meteo respondió HTTP ' + response.status);
const raw = await response.json();
const readings = nationLiveParseOpenMeteo(raw);
if (!readings) throw new Error('Respuesta de Open-Meteo no válida para las 12 capitales');
const generatedAt = new Date().toISOString();
const states = nationLiveBuildRealStates(readings, generatedAt).slice(-days);
if (states.length !== days) throw new Error('Se esperaban ' + days + ' estados y llegaron ' + states.length);
for (const state of states) {
  if (!nationLiveParseState(state, state.date)) throw new Error('Estado no válido: ' + state.date);
}
const today = nationLiveTodayStr();
if (states[states.length - 1].date !== today) {
  throw new Error('El último estado es del ' + states[states.length - 1].date + ' y hoy en Europe/Madrid es ' + today);
}
const meta = { generatedAt, source: NATION_LIVE_SOURCE, metric: NATION_LIVE_METRIC, url };
const body = 'export const NATION_LIVE_BUNDLED_META=' + JSON.stringify(meta) + ';\n' +
  'export const NATION_LIVE_BUNDLED_STATES=' + JSON.stringify(states, null, 1) + ';\n';
await writeFile(outPath, body, 'utf8');
if (rawPath) await writeFile(path.resolve(root, rawPath), JSON.stringify(raw, null, 1) + '\n', 'utf8');
console.log('Naciones vivas: ' + states.length + ' estados reales, del ' + states[0].date + ' al ' + states[states.length - 1].date + '.');
for (const state of states) console.log('  ' + state.date + ' · rasgo ' + state.trait);
console.log('Escrito en ' + path.relative(root, outPath) + (rawPath ? ' y respuesta cruda en ' + rawPath : '') + '.');
