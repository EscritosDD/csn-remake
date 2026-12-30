// bench/balance-cycle8.js — Medición del Ciclo 8: equilibrio e IA con el
// patrón único. Script pesado, se ejecuta a mano (el gate solo verifica el
// método con bench/cycle8-balance.test.js).
//
// Uso:
//   node bench/balance-cycle8.js mirror --pairs 25 --shard 0/4 --out /tmp/c8-mirror-0.json
//   node bench/balance-cycle8.js difficulty --games 96 --shard 0/4 --out /tmp/c8-diff-0.json
//   node bench/balance-cycle8.js combos --pairs 8 --shard 0/4 --out /tmp/c8-combos-0.json
//
// Método: mundo Nación, hotseat (sin bonus de estrella ni XP), naciones
// vivas neutralizadas para aislar geometría, IA y armas; misma semilla por
// pareja con las escuadras X/Y intercambiadas de bando. X = armas por
// defecto de Nación; Y = carga alternativa fija. En Escolta, A siempre
// escolta: mide escolta contra defensa, no solo primer jugador.
'use strict';
const fs = require('fs');
const path = require('path');
const { loadEngine } = require('./engine.js');

const MAPS = ['azotea01', 'sam3d01', 'puerto01', 'desierto01', 'nieve01', 'selva01'];
const MODES = ['eliminacion', 'baliza', 'dominacion', 'escolta'];
const ROLES4 = ['Comando', 'Francotirador', 'Médico', 'Ingeniero'];
const ROLES5 = ROLES4.concat(['Espía']);
const ALL_ROLES = ['Comando', 'Francotirador', 'Médico', 'Ingeniero', 'Espía', 'Artillero', 'Capitán'];
const LOADOUT_Y = {
  'Comando': 'csn_ak47_commando', 'Francotirador': 'csn_awm_charger',
  'Médico': 'csn_auga3_medic', 'Ingeniero': 'csn_aa12_engineer',
  'Espía': 'csn_mp7_stealth', 'Artillero': 'csn_negev_artillery',
  'Capitán': 'csn_galil_captain',
};
const KIT_KEYS = ['grenades', 'flashes', 'smokes', 'mines', 'covers', 'gases', 'sweeps',
  'molotovs', 'crates', 'teleports', 'shields', 'arty', 'bees', 'tranqs', 'water',
  'toolkits', 'orbitals', 'heals', 'revives'];

function arg(name, def) {
  const i = process.argv.indexOf('--' + name);
  return i >= 0 ? process.argv[i + 1] : def;
}
function shardOf() {
  const s = String(arg('shard', '0/1')).split('/').map(Number);
  return { idx: s[0] || 0, total: s[1] || 1 };
}
function writeOut(data) {
  const out = arg('out', null);
  if (out) {
    fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
    fs.writeFileSync(out, JSON.stringify(data));
    console.log('escrito', out);
  } else console.log(JSON.stringify(data, null, 1));
}
function squad(g, roles, loadout) {
  return roles.map(r => ({ role: r, weapon: loadout ? loadout[r] : g.defaultNationWeaponForRole(r) }));
}
function bump(map, k, n) { map[k] = (map[k] || 0) + (n == null ? 1 : n); }

function prepare(g) {
  // Aislar geometría/IA/armas del parte de naciones vivas del día.
  if (g.__sandbox) g.__sandbox.loadNationLiveState = () => null;
  const stubs = ['draw', 'updateUI', 'log', 'fxFloat', 'showTurnBanner', 'toast', 'sfx',
    'auPlay', 'auVoice', 'auAmbient', 'auMusicStart', 'auMusicStop', 'auStopAmbient', 'auNationHit',
    'fireWeaponFeedback', 'render3D', 'build3D', 'sync3D', 'animateUnit', 'showModal', 'closeModal'];
  for (const name of stubs) { try { g.__sandbox[name] = () => {}; } catch (e) { /* solo lectura */ } }
  // Con opp:'ia', endTurn lanzaría runAI en paralelo al driver y el bando B
  // actuaría dos veces: el driver manda y runAI queda neutralizado.
  try { g.__sandbox.runAI = () => Promise.resolve(); } catch (e) { /* solo lectura */ }
}

// Juega una partida IA contra IA con telemetría de objetivo, kit y altura.
async function playTelemetry(g, o) {
  g.setWorldMode(g.WORLD_NATION);
  g.myNation = g.NATIONS[0];
  Object.assign(g.setup, {
    mode: o.mode, fmt: o.fmt, opp: o.opp || 'local', rivalNation: null,
    skinA: 'nacion', skinB: 'nacion', map: o.map,
    difficulty: o.difficulty || 'normal', campaignMission: 0,
    dailyChallenge: null, dailyLink: null, dailyReplay: false, matchSeed: null,
  });
  g.startGame(o.squadA, o.squadB);
  if (o.seed != null) { g.G.matchSeed = (o.seed >>> 0) || 1; g.setTurnSeed(1, 'A'); }
  const sb = g.__sandbox;
  const tele = {
    activations: 0, idle: 0, idleByRole: {}, moved: 0, shotActs: 0, overwatch: 0,
    friendlyDmg: 0, friendlyEvents: 0, barrelEnd: 0, oscillate: 0,
    kit: {}, kitByRole: {}, turrets: 0, captures: 0, invis: 0, snipeSpecial: 0,
    heightUnitTurns: { A: 0, B: 0 }, heightByRole: {}, unitTurns: { A: 0, B: 0 },
    beaconSamples: { A: 0, B: 0, contested: 0, none: 0 },
    domSamples: { A: 0, B: 0, none: 0 }, domZoneSamples: {},
    roleStats: {}, stallTurns: 0, turns: 0,
  };
  const lastPos = {};
  let guard = 0;
  while (!g.G.over && guard++ < 400) {
    const team = g.G.turn;
    const foe = team === 'A' ? 'B' : 'A';
    const hp0 = g.G.units.filter(u => u.alive).reduce((s, u) => s + u.hp, 0)
      + (g.G.drone && g.G.drone.alive ? g.G.drone.hp : 0);
    tele.turns++;
    const units = g.G.units.filter(u => u.alive && u.team === team);
    for (const u of units) {
      if (g.G.over) break;
      if (!u.alive) continue;
      const before = {
        x: u.x, y: u.y, energy: u.energy, overwatch: !!u.overwatch, invisible: !!u.invisible,
        kit: Object.fromEntries(KIT_KEYS.map(k => [k, u[k] || 0])),
        foeHp: g.G.units.filter(x => x.alive && x.team === foe).reduce((s, x) => s + x.hp, 0)
          + (foe === 'A' && g.G.drone && g.G.drone.alive ? g.G.drone.hp : 0),
        allyHp: g.G.units.filter(x => x.alive && x.team === team && x !== u).reduce((s, x) => s + x.hp, 0),
        allyAlive: g.G.units.filter(x => x.alive && x.team === team && x !== u).length,
        turrets: g.G.deployed.length,
        turretOwner: g.G.map.turret.owner,
        hasShot: !!u.hasShot,
      };
      g.G.selected = u;
      await g.aiUnitAct(u);
      tele.activations++;
      const moved = u.alive && (u.x !== before.x || u.y !== before.y);
      if (moved) tele.moved++;
      const foeHp1 = g.G.units.filter(x => x.alive && x.team === foe).reduce((s, x) => s + x.hp, 0)
        + (foe === 'A' && g.G.drone && g.G.drone.alive ? g.G.drone.hp : 0);
      const dmg = Math.max(0, before.foeHp - foeHp1);
      const allyHp1 = g.G.units.filter(x => x.alive && x.team === team && x !== u).reduce((s, x) => s + x.hp, 0);
      const allyAlive1 = g.G.units.filter(x => x.alive && x.team === team && x !== u).length;
      // Daño amigo: caída de PV aliada sin bajas (una baja mezcla el PV
      // restante del caído; se cuenta aparte como evento).
      if (allyAlive1 === before.allyAlive && allyHp1 < before.allyHp) {
        tele.friendlyDmg += before.allyHp - allyHp1; tele.friendlyEvents++;
      } else if (allyAlive1 < before.allyAlive) tele.friendlyEvents++;
      let kitUsed = 0;
      for (const k of KIT_KEYS) {
        const used = Math.max(0, before.kit[k] - (u[k] || 0));
        if (used) { bump(tele.kit, k, used); bump(tele.kitByRole, u.role + ':' + k, used); kitUsed += used; }
      }
      if (g.G.deployed.length > before.turrets) { tele.turrets += g.G.deployed.length - before.turrets; kitUsed++; }
      if (g.G.map.turret.owner === team && before.turretOwner !== team) tele.captures++;
      if (!before.invisible && u.invisible) tele.invis++;
      const shot = u.hasShot && !before.hasShot;
      if (shot) tele.shotActs++;
      const ow = !!u.overwatch && !before.overwatch;
      if (ow) tele.overwatch++;
      const idle = u.alive && !moved && dmg === 0 && kitUsed === 0 && !ow && !shot
        && before.energy >= 3 && g.G.units.some(x => x.alive && x.team === foe);
      if (idle) { tele.idle++; bump(tele.idleByRole, u.role); }
      if (u.alive && g.G.map.barrels.some(b => b.alive && Math.max(Math.abs(b.x - u.x), Math.abs(b.y - u.y)) <= 1)) tele.barrelEnd++;
      const pk = team + ':' + u.role + ':' + u.slotIndex;
      if (lastPos[pk] && lastPos[pk].prev && lastPos[pk].prev.x === u.x && lastPos[pk].prev.y === u.y
        && (lastPos[pk].last.x !== u.x || lastPos[pk].last.y !== u.y)) tele.oscillate++;
      lastPos[pk] = { prev: lastPos[pk] ? lastPos[pk].last : null, last: { x: u.x, y: u.y } };
      const rk = team + ':' + u.role;
      const rs = tele.roleStats[rk] = tele.roleStats[rk] || { dmg: 0, acts: 0, idle: 0 };
      rs.dmg += dmg; rs.acts++; if (idle) rs.idle++;
    }
    // Muestreo de objetivo y altura al cierre del turno de cada bando.
    for (const t of ['A', 'B']) {
      const alive = g.G.units.filter(u => u.alive && u.team === t);
      tele.unitTurns[t] += alive.length;
      for (const u of alive) {
        const h = sb.heightAt ? sb.heightAt(u.x, u.y) : 0;
        if (h > 0) { tele.heightUnitTurns[t]++; bump(tele.heightByRole, u.role); }
      }
    }
    if (sb.inBeacon) {
      const inA = g.G.units.some(u => u.alive && u.team === 'A' && sb.inBeacon(u.x, u.y));
      const inB = g.G.units.some(u => u.alive && u.team === 'B' && sb.inBeacon(u.x, u.y));
      tele.beaconSamples[inA && inB ? 'contested' : inA ? 'A' : inB ? 'B' : 'none']++;
    }
    if (o.mode === 'dominacion' && sb.domZones && sb.domControl) {
      for (const z of sb.domZones()) {
        const c = sb.domControl(z);
        bump(tele.domZoneSamples, z.id + ':' + (c || 'none'));
        tele.domSamples[c || 'none']++;
      }
    }
    const hp1 = g.G.units.filter(u => u.alive).reduce((s, u) => s + u.hp, 0)
      + (g.G.drone && g.G.drone.alive ? g.G.drone.hp : 0);
    if (hp1 >= hp0) tele.stallTurns++;
    if (g.G.over) break;
    g.endTurn();
  }
  const G = g.G;
  return {
    winner: G.over ? (G.winner || 'draw') : null, over: !!G.over, rounds: G.round,
    hpA: G.units.filter(u => u.team === 'A' && u.alive).reduce((s, u) => s + u.hp, 0),
    hpB: G.units.filter(u => u.team === 'B' && u.alive).reduce((s, u) => s + u.hp, 0),
    aliveA: G.units.filter(u => u.team === 'A' && u.alive).length,
    aliveB: G.units.filter(u => u.team === 'B' && u.alive).length,
    beaconA: G.beacon ? G.beacon.A : 0, beaconB: G.beacon ? G.beacon.B : 0,
    domA: G.dom ? G.dom.A : 0, domB: G.dom ? G.dom.B : 0,
    droneHp: G.drone ? Math.max(0, G.drone.hp) : null,
    droneDelivered: G.drone ? !!G.drone.delivered : null,
    droneAlive: G.drone ? !!G.drone.alive : null,
    droneX: G.drone ? G.drone.x : null,
    tele,
  };
}

function emptyAgg() {
  return {
    games: 0, winsA: 0, winsB: 0, draws: 0, guard: 0, rounds: [],
    beaconA: 0, beaconB: 0, domA: 0, domB: 0,
    droneDelivered: 0, droneDestroyed: 0, droneTimeoutOrElim: 0, droneHpSum: 0, droneXSum: 0,
    tele: null,
  };
}
function mergeTele(dst, src) {
  if (!dst) return JSON.parse(JSON.stringify(src));
  for (const k of ['activations', 'idle', 'moved', 'shotActs', 'overwatch', 'friendlyDmg',
    'friendlyEvents', 'barrelEnd', 'oscillate', 'turrets', 'captures', 'invis', 'stallTurns', 'turns']) dst[k] += src[k];
  for (const k of ['idleByRole', 'kit', 'kitByRole', 'heightByRole', 'domZoneSamples']) {
    for (const key of Object.keys(src[k])) bump(dst[k], key, src[k][key]);
  }
  for (const t of ['A', 'B']) {
    dst.heightUnitTurns[t] += src.heightUnitTurns[t];
    dst.unitTurns[t] += src.unitTurns[t];
  }
  for (const k of Object.keys(src.beaconSamples)) dst.beaconSamples[k] += src.beaconSamples[k];
  for (const k of Object.keys(src.domSamples)) dst.domSamples[k] += src.domSamples[k];
  for (const key of Object.keys(src.roleStats)) {
    const d = dst.roleStats[key] = dst.roleStats[key] || { dmg: 0, acts: 0, idle: 0 };
    d.dmg += src.roleStats[key].dmg; d.acts += src.roleStats[key].acts; d.idle += src.roleStats[key].idle;
  }
  return dst;
}
function addGame(agg, r) {
  agg.games++;
  if (!r.over) agg.guard++;
  else if (r.winner === 'A') agg.winsA++;
  else if (r.winner === 'B') agg.winsB++;
  else agg.draws++;
  agg.rounds.push(r.rounds);
  agg.beaconA += r.beaconA; agg.beaconB += r.beaconB;
  agg.domA += r.domA; agg.domB += r.domB;
  if (r.droneHp != null) {
    agg.droneHpSum += r.droneHp; agg.droneXSum += r.droneX;
    if (r.droneDelivered) agg.droneDelivered++;
    else if (!r.droneAlive) agg.droneDestroyed++;
    else agg.droneTimeoutOrElim++;
  }
  agg.tele = mergeTele(agg.tele, r.tele);
  return r;
}

async function mirror() {
  const pairs = Math.max(1, +arg('pairs', 25));
  const { idx, total } = shardOf();
  const g = loadEngine(); prepare(g);
  const configs = [];
  const onlyMode = arg('mode', null);
  const onlyFmt = arg('fmt', null) ? +arg('fmt', null) : null;
  for (const fmt of [4, 5]) for (const map of MAPS) for (const mode of MODES) {
    if (onlyMode && mode !== onlyMode) continue;
    if (onlyFmt && fmt !== onlyFmt) continue;
    configs.push({ fmt, map, mode });
  }
  const results = [];
  for (let ci = 0; ci < configs.length; ci++) {
    if (ci % total !== idx) continue;
    const { fmt, map, mode } = configs[ci];
    const roles = fmt === 5 ? ROLES5 : ROLES4;
    const agg = emptyAgg(); agg.map = map; agg.mode = mode; agg.fmt = fmt; agg.pairs = pairs;
    agg.pairScores = [];
    for (let p = 0; p < pairs; p++) {
      const seed = 20261230 + ((fmt === 5 ? 24 : 0) + MAPS.indexOf(map) * 4 + MODES.indexOf(mode)) * 100003 + p * 7919;
      let score = 0;
      for (const swapped of [false, true]) {
        const r = await playTelemetry(g, {
          mode, map, fmt, seed,
          squadA: squad(g, roles, swapped ? LOADOUT_Y : null),
          squadB: squad(g, roles, swapped ? null : LOADOUT_Y),
        });
        addGame(agg, r);
        if (r.over && r.winner === 'A') score += 0.5;
        else if (r.over && r.winner === 'draw') score += 0.25;
      }
      agg.pairScores.push(score);
    }
    results.push(agg);
    console.log(fmt + 'v' + fmt, map, mode, 'A', agg.winsA, 'B', agg.winsB, 'emp', agg.draws, 'guard', agg.guard);
  }
  writeOut({ kind: 'cycle8-mirror', pairs, loadoutY: LOADOUT_Y, results });
}

async function difficulty() {
  const games = Math.max(4, +arg('games', 96));
  const { idx, total } = shardOf();
  const g = loadEngine(); prepare(g);
  const diffs = ['recluta', 'normal', 'veterano', 'elite'];
  const results = [];
  // Cada semilla/config se juega en las 4 dificultades (pareado): B es la IA
  // con perfil, A la escuadra proxy sin bonus. Rotación mapa/modo 4v4.
  for (let i = 0; i < games; i++) {
    if (i % total !== idx) continue;
    const map = MAPS[i % MAPS.length];
    const mode = MODES[Math.floor(i / MAPS.length) % MODES.length];
    const seed = 880001 + i * 104729;
    for (const d of diffs) {
      let agg = results.find(r => r.difficulty === d);
      if (!agg) { agg = emptyAgg(); agg.difficulty = d; agg.byMode = {}; results.push(agg); }
      const r = await playTelemetry(g, {
        mode, map, fmt: 4, seed, opp: 'ia', difficulty: d,
        squadA: squad(g, ROLES4, null), squadB: squad(g, ROLES4, null),
      });
      addGame(agg, r);
      const bm = agg.byMode[mode] = agg.byMode[mode] || { games: 0, winsA: 0, winsB: 0, draws: 0, guard: 0 };
      bm.games++;
      if (!r.over) bm.guard++; else if (r.winner === 'A') bm.winsA++;
      else if (r.winner === 'B') bm.winsB++; else bm.draws++;
    }
    console.log('semilla', i, map, mode, results.map(r => r.difficulty + ' B=' + r.winsB + '/' + r.games).join(' '));
  }
  writeOut({ kind: 'cycle8-difficulty', games, results });
}

async function combos() {
  const pairs = Math.max(1, +arg('pairs', 8));
  const { idx, total } = shardOf();
  const g = loadEngine(); prepare(g);
  // Combinaciones extremas contra la escuadra por defecto 5v5, en espejo de
  // bando con la misma semilla: mono-rol (5 del mismo rol, arma por defecto)
  // y escuadra por defecto con el arma de mayor daño/alcance de cada rol.
  const entries = ALL_ROLES.map(role => ({ id: 'mono-' + role, roles: [role, role, role, role, role], loadout: null }));
  const maxLoadout = {};
  for (const role of ROLES5) {
    const list = g.ARMAS_PROPIAS.filter(w => w.role === role && w.slot === 'Principal');
    list.sort((a, b) => (b.dmg / b.cost) - (a.dmg / a.cost) || b.dmg - a.dmg);
    maxLoadout[role] = list[0].id;
  }
  entries.push({ id: 'doble-francotirador', roles: ['Francotirador', 'Francotirador', 'Comando', 'Médico', 'Espía'], loadout: null });
  entries.push({ id: 'max-dano-por-energia', roles: ROLES5, loadout: maxLoadout });
  const altLoadout = {};
  for (const role of ROLES5) {
    const list = g.ARMAS_PROPIAS.filter(w => w.role === role && w.slot === 'Alternativa');
    list.sort((a, b) => (b.dmg / b.cost) - (a.dmg / a.cost) || b.dmg - a.dmg);
    altLoadout[role] = list[0].id;
  }
  entries.push({ id: 'alternativas-max', roles: ROLES5, loadout: altLoadout });
  const rotation = [['azotea01', 'baliza'], ['sam3d01', 'eliminacion'], ['puerto01', 'dominacion'],
    ['nieve01', 'escolta'], ['desierto01', 'baliza'], ['selva01', 'eliminacion']];
  const results = [];
  for (let ei = 0; ei < entries.length; ei++) {
    if (ei % total !== idx) continue;
    const e = entries[ei];
    const agg = emptyAgg(); agg.id = e.id; agg.roles = e.roles; agg.loadout = e.loadout; agg.pairs = pairs;
    agg.candWins = 0; agg.candDraws = 0;
    for (let p = 0; p < pairs; p++) {
      const [map, mode] = rotation[p % rotation.length];
      const seed = 550001 + ei * 100003 + p * 104729;
      for (const side of ['A', 'B']) {
        const cand = squad(g, e.roles, e.loadout);
        const base = squad(g, ROLES5, null);
        const r = await playTelemetry(g, {
          mode, map, fmt: 5, seed,
          squadA: side === 'A' ? cand : base,
          squadB: side === 'B' ? cand : base,
        });
        addGame(agg, r);
        if (r.over && r.winner === side) agg.candWins++;
        else if (r.over && r.winner === 'draw') agg.candDraws++;
      }
    }
    results.push(agg);
    console.log(e.id, 'candidata', agg.candWins + '/' + agg.games, 'emp', agg.candDraws, 'guard', agg.guard);
  }
  writeOut({ kind: 'cycle8-combos', pairs, results });
}

async function main() {
  const cmd = process.argv[2] || 'mirror';
  if (cmd === 'mirror') return mirror();
  if (cmd === 'difficulty') return difficulty();
  if (cmd === 'combos') return combos();
  throw new Error('subcomando desconocido: ' + cmd);
}
if (require.main === module) {
  main().then(() => process.exit(0)).catch(e => { console.error('ERROR:', e); process.exit(1); });
}
module.exports = { MAPS, MODES, ROLES4, ROLES5, ALL_ROLES, LOADOUT_Y, playTelemetry, prepare, squad };
