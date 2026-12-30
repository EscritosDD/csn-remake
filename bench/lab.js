// bench/lab.js — Laboratorio de equilibrio y economía de Nación.
//
// Uso (script pesado, se ejecuta a mano; el gate solo verifica el método y
// los resultados fijados en bench/lab-results.json vía bench/lab.test.js):
//   node bench/lab.js mirror   --pairs 60 --shard 0/2 --out bench/lab-data/mirror-0.json
//   node bench/lab.js ablation --pairs 12 --shard 0/2 --out bench/lab-data/ablation-0.json
//   node bench/lab.js economy  --players 1000 --weeks 12 --out bench/lab-data/economy.json
//   node bench/lab.js report   (fusiona bench/lab-data/*.json en
//                               bench/lab-results.json y bench/lab-report.md)
//
// Método: torneos en espejo con semillas controladas (misma semilla,
// escuadras intercambiadas de bando), mundo original para aislar geometría,
// IA y armas propias del rasgo vivo del día y del bonus de estrella (tier 0
// en un jugador nuevo de todos modos). La economía usa las funciones reales
// de src/game/weapon-progress.js con RNG sembrado.
'use strict';
const fs = require('fs');
const path = require('path');
const { loadEngine, playGame } = require('./engine.js');

const MAPS = ['azotea01', 'sam3d01', 'puerto01', 'desierto01', 'nieve01', 'selva01'];
const MODES = ['eliminacion', 'baliza', 'dominacion', 'escolta'];
const BASE_ROLES = ['Comando', 'Francotirador', 'Médico', 'Ingeniero'];
const LOADOUT_Y = {
  'Comando': 'csn_ak47_commando', 'Francotirador': 'csn_awm_charger',
  'Médico': 'csn_auga3_medic', 'Ingeniero': 'csn_aa12_engineer',
};
const ABLATION_ROTATION = [
  ['azotea01', 'baliza'], ['sam3d01', 'eliminacion'], ['puerto01', 'baliza'],
  ['nieve01', 'eliminacion'], ['desierto01', 'dominacion'], ['selva01', 'baliza'],
];

function wilson(k, n, z) {
  if (!n) return [0, 1];
  const zz = (z || 1.96) ** 2;
  const p = k / n;
  const den = 1 + zz / n;
  const centre = (p + zz / (2 * n)) / den;
  const half = ((z || 1.96) * Math.sqrt((p * (1 - p) + zz / (4 * n)) / n)) / den;
  return [Math.max(0, centre - half), Math.min(1, centre + half)];
}
function meanSd(xs) {
  const n = xs.length;
  if (!n) return { mean: 0, sd: 0, n: 0 };
  const mean = xs.reduce((a, b) => a + b, 0) / n;
  const sd = n > 1 ? Math.sqrt(xs.reduce((a, b) => a + (b - mean) ** 2, 0) / (n - 1)) : 0;
  return { mean, sd, n };
}
function pairedCI(xs) {
  const { mean, sd, n } = meanSd(xs);
  const half = n > 1 ? 1.96 * sd / Math.sqrt(n) : 0;
  return { mean, lo: mean - half, hi: mean + half, sd, n };
}
function quantile(sorted, q) {
  if (!sorted.length) return null;
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos), hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function dominatedWeapons(weapons) {
  const out = [];
  for (const w of weapons) {
    const by = weapons.filter(o => o !== w && o.role === w.role && o.slot === w.slot && o.cat === w.cat
      && o.dmg >= w.dmg && o.rng >= w.rng && o.cost <= w.cost
      && (o.dmg > w.dmg || o.rng > w.rng || o.cost < w.cost));
    if (by.length) out.push({ id: w.id, name: w.name, role: w.role, slot: w.slot, cat: w.cat, dmg: w.dmg, rng: w.rng, cost: w.cost, by: by.map(o => o.name) });
  }
  return out;
}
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

function squadLoadout(g, loadout) {
  return BASE_ROLES.map(r => ({ role: r, weapon: loadout ? loadout[r] : g.defaultNationWeaponForRole(r) }));
}

async function mirror() {
  const pairs = Math.max(1, +arg('pairs', 100));
  const { idx, total } = shardOf();
  const g = loadEngine();
  const configs = [];
  for (const map of MAPS) for (const mode of MODES) configs.push({ map, mode });
  const results = [];
  for (let ci = 0; ci < configs.length; ci++) {
    if (ci % total !== idx) continue;
    const { map, mode } = configs[ci];
    const rec = { map, mode, pairs, winsA: 0, winsB: 0, draws: 0, guard: 0, rounds: [], pairScores: [], heat: null };
    for (let p = 0; p < pairs; p++) {
      const seed = 20261230 + ci * 100003 + p * 7919;
      let score = 0;
      for (const swapped of [false, true]) {
        const r = await playGame(g, {
          mode, map, fmt: 4, seed, world: g.WORLD_ORIGINAL, heat: true,
          squadA: squadLoadout(g, swapped ? LOADOUT_Y : null),
          squadB: squadLoadout(g, swapped ? null : LOADOUT_Y),
        });
        rec.rounds.push(r.rounds);
        if (!r.over) rec.guard++;
        else if (!r.winner || r.winner === 'draw') { rec.draws++; score += 0.25; }
        else if (r.winner === 'A') { rec.winsA++; score += 0.5; }
        else rec.winsB++;
        if (!rec.heat) rec.heat = r.heat;
        else for (const k of Object.keys(rec.heat)) for (const c of Object.keys(r.heat[k])) rec.heat[k][c] = (rec.heat[k][c] || 0) + r.heat[k][c];
      }
      rec.pairScores.push(score);
    }
    results.push(rec);
    console.log(map, mode, 'A', rec.winsA, 'B', rec.winsB, 'emp', rec.draws, 'guard', rec.guard);
  }
  writeOut({ kind: 'mirror', pairs, loadoutY: LOADOUT_Y, results });
}

function ablationEntries(g) {
  return g.ARMAS_PROPIAS.map(w => ({ id: w.id, name: w.name, role: w.role, slot: w.slot, cat: w.cat, dmg: w.dmg, rng: w.rng, cost: w.cost, weapon: w.id }));
}
function defaultWeapons(g) {
  const roles = [...new Set(g.ARMAS_PROPIAS.map(w => w.role))];
  return Object.fromEntries(roles.map(r => [r, g.defaultNationWeaponForRole(r)]));
}
function ablationSquads(g, entry, candidateSide) {
  const roles = BASE_ROLES.includes(entry.role) ? [...BASE_ROLES, 'Espía'] : [...BASE_ROLES, entry.role];
  const mk = (candidate) => roles.map(r => ({
    role: r,
    weapon: candidate && r === entry.role ? entry.weapon : g.defaultNationWeaponForRole(r),
  }));
  return candidateSide === 'A' ? { squadA: mk(true), squadB: mk(false) } : { squadA: mk(false), squadB: mk(true) };
}

async function ablation() {
  const pairs = Math.max(1, +arg('pairs', 20));
  const { idx, total } = shardOf();
  const g = loadEngine();
  const only = arg('only', null) ? String(arg('only', '')).split(',') : null;
  const defaults = defaultWeapons(g);
  const entries = ablationEntries(g).filter(e => !only || only.includes(e.id) || Object.values(defaults).includes(e.id));
  const results = [];
  for (let ei = 0; ei < entries.length; ei++) {
    if (ei % total !== idx) continue;
    const entry = entries[ei];
    const rec = Object.assign({}, entry, { pairs: [] });
    for (let p = 0; p < pairs; p++) {
      const [map, mode] = ABLATION_ROTATION[p % ABLATION_ROTATION.length];
      const seed = 770001 + entry.role.length * 100003 + p * 104729;
      const pair = { p, map, mode, candWins: 0, draws: 0, guard: 0, dmg: 0, kills: 0, acts: 0, rounds: 0 };
      for (const side of ['A', 'B']) {
        const squads = ablationSquads(g, entry, side);
        const r = await playGame(g, { mode, map, fmt: 5, seed, world: g.WORLD_ORIGINAL, ...squads });
        pair.rounds += r.rounds;
        if (!r.over) pair.guard++;
        else if (!r.winner || r.winner === 'draw') pair.draws++;
        else if (r.winner === side) pair.candWins++;
        const k = side + ':' + entry.role + ':' + entry.weapon;
        const st = r.stats[k] || { dmg: 0, kills: 0, acts: 0 };
        pair.dmg += st.dmg; pair.kills += st.kills; pair.acts += st.acts;
      }
      rec.pairs.push(pair);
    }
    results.push(rec);
    const wins = rec.pairs.reduce((a, x) => a + x.candWins, 0);
    console.log(entry.id, 'victorias candidata', wins + '/' + (pairs * 2));
  }
  writeOut({ kind: 'ablation', pairs, defaults, results });
}

async function economy() {
  const players = Math.max(1, +arg('players', 1500));
  const weeks = Math.max(1, +arg('weeks', 12));
  const winProb = +arg('winprob', 0.5);
  const wp = await import('../src/game/weapon-progress.js');
  const { ARMAS_PROPIAS } = await import('../src/data/armas-propias.js');
  const profiles = [2, 5, 15];
  const out = { kind: 'economy', players, weeks, winProb, profiles: {}, oddsCheck: {}, dupByCollection: [], xp: {} };

  for (const perDay of profiles) {
    const firstPackGame = [], firstDupGame = [], firstStarGame = [], firstStarDay = [];
    const droughtDays = [], maxDrought = [], packsPerWeek = [], ownedEnd = [], meaningfulDaysShare = [];
    const lateDroughtDays = [], lateMeaningfulShare = [];
    let draws = 0, principal = 0, dupDraws = 0, pityDraws = 0;
    const roleDraws = {};
    for (let pl = 0; pl < players; pl++) {
      const rng = mulberry32(910000 + perDay * 100000 + pl * 131);
      let state = wp.weaponProgressEmpty();
      let game = 0, packs = 0, lastMeaningfulDay = 0, meaningfulDays = 0, lateMeaningfulDays = 0;
      let seenFirstPack = null, seenFirstDup = null, seenFirstStar = null, seenFirstStarDay = null;
      const myDroughts = [];
      for (let day = 1; day <= weeks * 7; day++) {
        const date = new Date(Date.UTC(2027, 0, day));
        const dayKey = date.toISOString().slice(0, 10);
        let meaningfulToday = false;
        for (let gm = 0; gm < perDay; gm++) {
          game++;
          const winner = rng() < winProb ? 'A' : 'B';
          const award = wp.packAwardForMatch(
            { nationWorld: true, opp: 'ia', mode: 'baliza', winner, day: dayKey }, state);
          state = award.state;
          if (award.awards.length && seenFirstPack === null) seenFirstPack = game;
          for (const a of award.awards) {
            packs++;
            let opened = wp.packOpen(a.type, { state, rng });
            state = opened.state;
            let guard = 0;
            while (opened.status === 'choice' && guard++ < 5) {
              opened = wp.packResolveChoice(opened.pending.options[0], { state, rng });
              state = opened.state;
            }
            for (const res of opened.results || []) {
              draws++;
              roleDraws[res.role] = (roleDraws[res.role] || 0) + 1;
              if (res.slot === 'Principal') principal++;
              if (res.pityDraw) pityDraws++;
              if (res.kind === 'duplicada' || res.kind === 'maxima-xp') {
                dupDraws++;
                if (seenFirstDup === null) seenFirstDup = game;
              }
              if (res.kind === 'nueva' || res.starUp) meaningfulToday = true;
              if (res.starUp && seenFirstStar === null) { seenFirstStar = game; seenFirstStarDay = day; }
            }
          }
        }
        if (meaningfulToday) {
          meaningfulDays++;
          if (day > weeks * 7 - 28) lateMeaningfulDays++;
          if (lastMeaningfulDay > 0) {
            myDroughts.push(day - lastMeaningfulDay - 1);
            if (day > weeks * 7 - 28) lateDroughtDays.push(day - lastMeaningfulDay - 1);
          }
          lastMeaningfulDay = day;
        }
      }
      if (seenFirstPack !== null) firstPackGame.push(seenFirstPack);
      if (seenFirstDup !== null) firstDupGame.push(seenFirstDup);
      if (seenFirstStar !== null) { firstStarGame.push(seenFirstStar); firstStarDay.push(seenFirstStarDay); }
      droughtDays.push(...myDroughts);
      maxDrought.push(myDroughts.length ? Math.max(...myDroughts) : 0);
      packsPerWeek.push(packs / weeks);
      ownedEnd.push(wp.weaponCollectionSummary(state).owned);
      meaningfulDaysShare.push(meaningfulDays / (weeks * 7));
      lateMeaningfulShare.push(lateMeaningfulDays / 28);
    }
    const sum = (xs) => {
      const s = [...xs].sort((a, b) => a - b);
      return { n: s.length, median: quantile(s, 0.5), p90: quantile(s, 0.9), mean: s.length ? s.reduce((a, b) => a + b, 0) / s.length : null };
    };
    out.profiles[perDay] = {
      gamesPerDay: perDay,
      firstPackGame: sum(firstPackGame),
      firstDuplicateGame: sum(firstDupGame),
      firstStarUpGame: sum(firstStarGame),
      firstStarUpDay: sum(firstStarDay),
      starUpReachedShare: firstStarGame.length / players,
      droughtDaysBetweenMeaningful: sum(droughtDays),
      maxDroughtDays: sum(maxDrought),
      packsPerWeek: sum(packsPerWeek),
      ownedAfterWeeks: sum(ownedEnd),
      meaningfulDaysShare: sum(meaningfulDaysShare),
      lateDroughtDays: sum(lateDroughtDays),
      lateMeaningfulDaysShare: sum(lateMeaningfulShare),
      draws, principalShare: draws ? principal / draws : null,
      duplicateShare: draws ? dupDraws / draws : null,
      pityDrawShare: draws ? pityDraws / draws : null,
      roleShares: Object.fromEntries(Object.entries(roleDraws).map(([r, n]) => [r, n / draws])),
    };
    console.log('perfil', perDay, 'partidas/día: primera estrella mediana',
      out.profiles[perDay].firstStarUpGame.median, 'sequía máx mediana',
      out.profiles[perDay].maxDroughtDays.median);
  }

  for (const type of Object.keys(wp.PACK_TYPES)) {
    const rng = mulberry32(555001);
    const empty = wp.weaponProgressEmpty();
    let principal = 0;
    const n = 70000;
    for (let i = 0; i < n; i++) {
      if (wp.packDrawWeapon(type, rng, empty).weapon.slot === 'Principal') principal++;
    }
    out.oddsCheck[type] = { announcedPrincipal: wp.packOdds(type).principal, observedPrincipal: principal / n, draws: n };
  }
  for (const owned of [0, 10, 30, 50, 70, 90, 100, 105]) {
    const state = wp.weaponProgressEmpty();
    ARMAS_PROPIAS.slice(0, owned).forEach(w => { state.weapons[w.progressKey] = { xp: 0, tier: 0, owned: true }; });
    const rng = mulberry32(777000 + owned);
    let dup = 0;
    const n = 20000;
    for (let i = 0; i < n; i++) {
      const { weapon } = wp.packDrawWeapon('academia', rng, state);
      if ((state.weapons[weapon.progressKey] || {}).owned) dup++;
    }
    out.dupByCollection.push({ owned, duplicateShareAcademia: dup / n, draws: n });
  }
  for (const turns of [6, 10, 14, 24]) {
    out.xp['turns' + turns] = Object.fromEntries([10, 25, 50, 75, 100].map(level => [
      'level' + level, Math.ceil(wp.weaponXpForLevel(level) / Math.min(turns, wp.WEAPON_XP_MATCH_CAP)),
    ]));
  }
  out.xp.capPerMatch = wp.WEAPON_XP_MATCH_CAP;
  out.xp.xpPerActiveTurn = wp.WEAPON_XP_PER_ACTIVE_TURN;
  writeOut(out);
}

function topCells(map, n) {
  return Object.entries(map || {}).sort((a, b) => b[1] - a[1]).slice(0, n || 8)
    .map(([cell, v]) => ({ cell, v }));
}
function gridText(map, games) {
  const rows = [];
  let max = 0;
  for (let y = 0; y < 12; y++) for (let x = 0; x < 12; x++) max = Math.max(max, (map || {})[x + ',' + y] || 0);
  const chars = ' .:-=+*#%@';
  for (let y = 0; y < 12; y++) {
    let row = '';
    for (let x = 0; x < 12; x++) {
      const v = (map || {})[x + ',' + y] || 0;
      row += chars[max ? Math.min(9, Math.floor(v / max * 10)) : 0];
    }
    rows.push(row);
  }
  return { games, maxPerCell: max, rows };
}

function report() {
  const dir = path.join(__dirname, 'lab-data');
  const files = fs.readdirSync(dir).filter(f => f.endsWith('.json'));
  const mirrorRecs = [], ablationRecs = [];
  let economyData = null, mirrorPairs = 0, ablationPairs = 0, defaults = {};
  for (const f of files) {
    const data = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
    if (data.kind === 'mirror') { mirrorRecs.push(...data.results); mirrorPairs = data.pairs; }
    if (data.kind === 'ablation') { ablationRecs.push(...data.results); ablationPairs = data.pairs; defaults = data.defaults || defaults; }
    if (data.kind === 'economy') economyData = data;
  }
  mirrorRecs.sort((a, b) => MAPS.indexOf(a.map) - MAPS.indexOf(b.map) || MODES.indexOf(a.mode) - MODES.indexOf(b.mode));

  const mirrorSummary = mirrorRecs.map(r => {
    const decisive = r.winsA + r.winsB;
    const share = decisive ? r.winsA / decisive : null;
    const rounds = [...r.rounds].sort((a, b) => a - b);
    return {
      map: r.map, mode: r.mode, pairs: r.pairs, games: r.pairs * 2,
      winsA: r.winsA, winsB: r.winsB, draws: r.draws, guard: r.guard,
      shareA: share, wilson95: wilson(r.winsA, decisive),
      paired: pairedCI(r.pairScores),
      roundsMedian: quantile(rounds, 0.5), roundsP90: quantile(rounds, 0.9),
      roundsMean: rounds.reduce((a, b) => a + b, 0) / rounds.length,
    };
  });
  const agg = (key) => {
    const groups = {};
    for (const r of mirrorRecs) {
      const k = r[key];
      groups[k] = groups[k] || { winsA: 0, winsB: 0, draws: 0, guard: 0, pairScores: [], rounds: [] };
      groups[k].winsA += r.winsA; groups[k].winsB += r.winsB;
      groups[k].draws += r.draws; groups[k].guard += r.guard;
      groups[k].pairScores.push(...r.pairScores); groups[k].rounds.push(...r.rounds);
    }
    return Object.fromEntries(Object.entries(groups).map(([k, v]) => {
      const decisive = v.winsA + v.winsB;
      const rounds = [...v.rounds].sort((a, b) => a - b);
      return [k, {
        pairs: v.pairScores.length, winsA: v.winsA, winsB: v.winsB, draws: v.draws, guard: v.guard,
        shareA: decisive ? v.winsA / decisive : null, wilson95: wilson(v.winsA, decisive),
        paired: pairedCI(v.pairScores), roundsMedian: quantile(rounds, 0.5),
      }];
    }));
  };

  const heatByMap = {};
  for (const map of MAPS) {
    const recs = mirrorRecs.filter(r => r.map === map);
    const games = recs.reduce((a, r) => a + r.pairs * 2, 0);
    const merged = {};
    for (const r of recs) for (const k of Object.keys(r.heat || {})) {
      merged[k] = merged[k] || {};
      for (const c of Object.keys(r.heat[k])) merged[k][c] = (merged[k][c] || 0) + r.heat[k][c];
    }
    heatByMap[map] = {
      games,
      visit: gridText(merged.visit, games),
      topVisit: topCells(merged.visit), topStall: topCells(merged.stall),
      topDmgFrom: topCells(merged.dmgFrom), topKillFrom: topCells(merged.killFrom),
      topKillNoReply: topCells(merged.killNoReply), topDeathAt: topCells(merged.deathAt),
      stall: gridText(merged.stall, games), killFrom: gridText(merged.killFrom, games),
    };
  }

  const baselines = {};
  for (const r of ablationRecs) if (defaults[r.role] === r.id) baselines[r.role] = r;
  const ablationSummary = ablationRecs.map(r => {
    const base = baselines[r.role];
    const tot = (rec) => rec.pairs.reduce((a, p) => ({
      wins: a.wins + p.candWins, draws: a.draws + p.draws, guard: a.guard + p.guard,
      dmg: a.dmg + p.dmg, kills: a.kills + p.kills, acts: a.acts + p.acts,
    }), { wins: 0, draws: 0, guard: 0, dmg: 0, kills: 0, acts: 0 });
    const t = tot(r), b = base ? tot(base) : null;
    const games = r.pairs.length * 2;
    const decisive = games - t.draws - t.guard;
    const diffs = base ? r.pairs.map((p, i) => (p.candWins - base.pairs[i].candWins) / 2) : [];
    const dmgDiffs = base ? r.pairs.map((p, i) => (p.acts ? p.dmg / p.acts : 0) - (base.pairs[i].acts ? base.pairs[i].dmg / base.pairs[i].acts : 0)) : [];
    return {
      id: r.id, name: r.name, role: r.role, slot: r.slot, cat: r.cat, dmg: r.dmg, rng: r.rng, cost: r.cost,
      games, wins: t.wins, draws: t.draws, guard: t.guard,
      winShare: decisive ? t.wins / decisive : null, wilson95: wilson(t.wins, decisive),
      dmgPerAct: t.acts ? t.dmg / t.acts : 0, killsPerAct: t.acts ? t.kills / t.acts : 0,
      actsPerGame: t.acts / games,
      baseWinShare: b ? b.wins / (games - b.draws - b.guard) : null,
      baseDmgPerAct: b && b.acts ? b.dmg / b.acts : null,
      pairedWinDiff: pairedCI(diffs), pairedDmgDiff: pairedCI(dmgDiffs),
    };
  }).sort((a, b) => b.winShare - a.winShare);

  const results = {
    generated: new Date().toISOString().slice(0, 10),
    method: {
      mirrorPairsPerConfig: mirrorPairs, ablationPairsPerWeapon: ablationPairs,
      world: 'original (aisla rasgo vivo y bonus de estrella)',
      mirrorLoadoutX: 'armas por defecto de Nación', mirrorLoadoutY: LOADOUT_Y,
      ablationRotation: ABLATION_ROTATION,
    },
    mirror: mirrorSummary,
    mirrorByMap: agg('map'), mirrorByMode: agg('mode'),
    heatByMap, ablation: ablationSummary, economy: economyData,
  };
  fs.writeFileSync(path.join(__dirname, 'lab-results.json'), JSON.stringify(results, null, 1));
  fs.writeFileSync(path.join(__dirname, 'lab-report.md'), renderReport(results));
  console.log('escritos bench/lab-results.json y bench/lab-report.md');
}

const pct = (x) => x == null ? '—' : (x * 100).toFixed(1).replace('.', ',') + ' %';
const num = (x, d) => x == null ? '—' : Number(x).toFixed(d == null ? 1 : d).replace('.', ',');

function renderReport(R) {
  const L = [];
  L.push('# Laboratorio de equilibrio y economía — ' + R.generated);
  L.push('');
  L.push('Generado por `node bench/lab.js report` desde los datos crudos de `bench/lab-data/`');
  L.push('(no versionados). Método: espejo con semillas controladas, ' + R.method.mirrorPairsPerConfig +
    ' parejas por mapa y modo (cada pareja: misma semilla, escuadras X/Y intercambiadas de bando;');
  L.push('X = armas por defecto de Nación, Y = AK-47/AWM/AUG A3/AA-12), 4 contra 4, IA normal en ambos');
  L.push('bandos, mundo original para aislar el rasgo vivo del día y el bonus de estrella. En Escolta,');
  L.push('A siempre escolta: mide escolta contra defensa, no solo primer jugador. Ablación: ' +
    R.method.ablationPairsPerWeapon + ' parejas por arma');
  L.push('en 5 contra 5 sustituyendo solo el arma del rol contra rival fijo de armas por defecto,');
  L.push('rotando mapa y modo; la alternativa se equipa como arma única del soldado. Economía: Monte');
  L.push('Carlo con las funciones reales de paquetes, victoria al 50 %, paquetes abiertos al ganarlos,');
  L.push('elección de conversión resuelta con la primera opción ofrecida.');
  L.push('');
  L.push('## Ventaja de A (primer jugador; en Escolta, escolta) por mapa y modo');
  L.push('');
  L.push('| Mapa | Modo | Parejas | A/B | Empates | Cuota A | IC95 Wilson | IC95 pareado | Rondas mediana/p90 |');
  L.push('|---|---|---|---|---|---|---|---|---|');
  for (const r of R.mirror) {
    L.push('| ' + r.map + ' | ' + r.mode + ' | ' + r.pairs + ' | ' + r.winsA + '/' + r.winsB + ' | ' + r.draws +
      ' | ' + pct(r.shareA) + ' | ' + pct(r.wilson95[0]) + '–' + pct(r.wilson95[1]) +
      ' | ' + pct(r.paired.lo) + '–' + pct(r.paired.hi) +
      ' | ' + num(r.roundsMedian, 0) + '/' + num(r.roundsP90, 0) + ' |');
  }
  L.push('');
  L.push('Agregado por modo (todas las parejas de los 6 mapas) y por mapa (los 4 modos):');
  L.push('');
  L.push('| Grupo | Parejas | A/B | Cuota A | IC95 Wilson |');
  L.push('|---|---|---|---|---|');
  for (const [k, v] of Object.entries(R.mirrorByMode)) L.push('| modo ' + k + ' | ' + v.pairs + ' | ' + v.winsA + '/' + v.winsB + ' | ' + pct(v.shareA) + ' | ' + pct(v.wilson95[0]) + '–' + pct(v.wilson95[1]) + ' |');
  for (const [k, v] of Object.entries(R.mirrorByMap)) L.push('| mapa ' + k + ' | ' + v.pairs + ' | ' + v.winsA + '/' + v.winsB + ' | ' + pct(v.shareA) + ' | ' + pct(v.wilson95[0]) + '–' + pct(v.wilson95[1]) + ' |');
  L.push('');
  L.push('## Mapas de calor posicionales por mapa');
  L.push('');
  L.push('Casillas pisadas al cierre de cada turno (rejilla 12×12, filas y=0..11, intensidad relativa');
  L.push('al máximo del mapa), celdas donde más se estanca el combate (turnos sin daño de ningún bando),');
  L.push('desde dónde se abate sin respuesta en el turno siguiente y dónde se muere. Las coordenadas');
  L.push('son x,y con despliegue A a la izquierda y B a la derecha.');
  for (const map of MAPS) {
    const h = R.heatByMap[map];
    if (!h) continue;
    L.push('');
    L.push('### ' + map + ' (' + h.games + ' partidas)');
    L.push('');
    L.push('```');
    for (const row of h.visit.rows) L.push(row);
    L.push('```');
    const fmtCells = (list) => list.map(c => c.cell + ' (' + c.v + ')').join(', ');
    L.push('- Más pisadas: ' + fmtCells(h.topVisit));
    L.push('- Estancamiento: ' + fmtCells(h.topStall));
    L.push('- Daño desde: ' + fmtCells(h.topDmgFrom));
    L.push('- Abates desde: ' + fmtCells(h.topKillFrom));
    L.push('- Abates sin respuesta: ' + fmtCells(h.topKillNoReply));
    L.push('- Muertes en: ' + fmtCells(h.topDeathAt));
  }
  L.push('');
  L.push('## Ablación marginal de las 105 armas');
  L.push('');
  L.push('Cuota de victoria de la escuadra candidata y daño por activación del soldado sustituido,');
  L.push('con diferencia pareada contra el arma por defecto de su rol (misma semilla, mapa y modo).');
  L.push('Ruido: con ' + R.method.ablationPairsPerWeapon + ' parejas la cuota de victoria es gruesa ' +
    '(IC95 de unos ±20 puntos); el daño por activación pareado es la señal fina.');
  L.push('');
  L.push('| Arma | Rol | Slot | Daño/alc/coste | Cuota victoria | Δ pareado vs base (IC95) | Daño/act | Δ daño/act (IC95) |');
  L.push('|---|---|---|---|---|---|---|---|');
  for (const a of R.ablation) {
    L.push('| ' + a.name + ' | ' + a.role + ' | ' + a.slot + ' | ' + a.dmg + '/' + a.rng + '/' + a.cost +
      ' | ' + pct(a.winShare) + ' | ' + num(a.pairedWinDiff.mean * 100, 1) + ' (' + num(a.pairedWinDiff.lo * 100, 1) + ' a ' + num(a.pairedWinDiff.hi * 100, 1) + ')' +
      ' | ' + num(a.dmgPerAct, 1) + ' | ' + num(a.pairedDmgDiff.mean, 1) + ' (' + num(a.pairedDmgDiff.lo, 1) + ' a ' + num(a.pairedDmgDiff.hi, 1) + ') |');
  }
  if (R.economy) {
    const E = R.economy;
    L.push('');
    L.push('## Monte Carlo de economía');
    L.push('');
    L.push(E.players + ' jugadores por perfil, ' + E.weeks + ' semanas, victoria al ' + pct(E.winProb) +
      '. «Pieza que cambia la partida» = arma nueva o subida de estrella (el cambio de metal no');
    L.push('altera el daño). Sequía = días seguidos sin pieza así entre dos días con pieza.');
    L.push('');
    L.push('| Perfil | Paquetes/semana | 1er paquete (partida) | 1ª duplicada med/p90 | 1ª estrella med/p90 (partida) | 1ª estrella med/p90 (día) | Sequía med/p90 días | Sequía máx med/p90 | Armas al final med/p90 |');
    L.push('|---|---|---|---|---|---|---|---|---|');
    for (const [perDay, p] of Object.entries(E.profiles)) {
      L.push('| ' + perDay + '/día | ' + num(p.packsPerWeek.median, 1) +
        ' | ' + num(p.firstPackGame.median, 0) +
        ' | ' + num(p.firstDuplicateGame.median, 0) + '/' + num(p.firstDuplicateGame.p90, 0) +
        ' | ' + num(p.firstStarUpGame.median, 0) + '/' + num(p.firstStarUpGame.p90, 0) +
        ' | ' + num(p.firstStarUpDay.median, 0) + '/' + num(p.firstStarUpDay.p90, 0) +
        ' | ' + num(p.droughtDaysBetweenMeaningful.median, 0) + '/' + num(p.droughtDaysBetweenMeaningful.p90, 0) +
        ' | ' + num(p.maxDroughtDays.median, 0) + '/' + num(p.maxDroughtDays.p90, 0) +
        ' | ' + num(p.ownedAfterWeeks.median, 0) + '/' + num(p.ownedAfterWeeks.p90, 0) + ' |');
    }
    L.push('');
    L.push('Probabilidad anunciada frente a observada (sorteo aislado, colección vacía):');
    for (const [type, o] of Object.entries(E.oddsCheck)) {
      L.push('- ' + type + ': principal anunciada ' + pct(o.announcedPrincipal) + ', observada ' + pct(o.observedPrincipal) + ' en ' + o.draws + ' sorteos.');
    }
    L.push('');
    L.push('Duplicada según tamaño de colección (paquete de academia, sin piedad acumulada):');
    L.push('');
    L.push('| Armas poseídas | 0 | 10 | 30 | 50 | 70 | 90 | 100 | 105 |');
    L.push('|---|---|---|---|---|---|---|---|---|');
    L.push('| P(duplicada) | ' + E.dupByCollection.map(d => pct(d.duplicateShareAcademia)).join(' | ') + ' |');
    L.push('');
    L.push('Nivel por turnos activos: ' + E.xp.xpPerActiveTurn + ' XP por turno activo, tope ' + E.xp.capPerMatch +
      ' por partida. Partidas para alcanzar cada nivel según turnos activos por partida del arma equipada:');
    L.push('');
    L.push('| Turnos activos/partida | Nv. 10 | Nv. 25 | Nv. 50 | Nv. 75 | Nv. 100 |');
    L.push('|---|---|---|---|---|---|');
    for (const turns of [6, 10, 14, 24]) {
      const x = E.xp['turns' + turns];
      L.push('| ' + turns + ' | ' + x.level10 + ' | ' + x.level25 + ' | ' + x.level50 + ' | ' + x.level75 + ' | ' + x.level100 + ' |');
    }
  }
  L.push('');
  L.push('## Ajustes aplicados tras la medición (antes y después, mismas semillas)');
  L.push('');
  L.push('- Escolta: la defensa ganaba el 71,5 % agregado y el dron caía en casi todas las partidas');
  L.push('  de SAM (58 de 60 destruido con escuadras idénticas), porque las armas propias pegan más');
  L.push('  que las originales para las que se calibraron sus 240 PV. Dron a 360 PV solo en Nación');
  L.push('  (el original conserva 240): en el subconjunto de 30 parejas por mapa, la escolta pasa');
  L.push('  en Selva de 13/60 a 32/60, en Puerto de 19/60 a 25/60 y en Ciudad se queda en 5/60');
  L.push('  (allí cae la escuadra escolta, no solo el dron: queda como deuda de mapa e IA).');
  L.push('- VSS Vintorez 46→54 de daño (victorias de ablación 6/24→7/24, daño/act 39,1→41,9) y');
  L.push('  PSG1 Marksman alcance 9→10 (8/24→8/24, daño/act 39,8→42,8): salen del fondo de');
  L.push('  Francotirador y el PSG1 deja de estar estrictamente dominado.');
  L.push('- Med Injector 8→16 de daño (8/24→9/24, daño/act 10,8→13,2) y G18 Auto 22→25');
  L.push('  (2/24→2/24, daño/act 36,6→35,3, sin mejora medible; deja de estar dominada por la VP9).');
  L.push('- Quedan 39 armas estrictamente dominadas dentro de rol, slot y categoría (41 al medir):');
  L.push('  forman una escalera de calidad de colección y aplanarlas es decisión de diseño, no un');
  L.push('  ajuste que los datos impongan por sí solos. La lista completa sale de `dominatedWeapons`');
  L.push('  en bench/lab.js y el gate impide que crezca.');
  L.push('- Sin ajuste: Azotea Eliminación favorece a B (cuota A 20 %, y 13 % con escuadras X');
  L.push('  idénticas) porque la IA que avanza entra en la línea del francotirador apostado; es');
  L.push('  sesgo de IA contra IA y corregirlo por geometría o despliegue es decisión de Dani.');
  L.push('');
  L.push('## Incentivo de alargar partidas y sesgos');
  L.push('');
  L.push('El nivel sube por turnos activos con tope de 24 XP por partida: con rondas medianas de');
  L.push('7 a 15 según mapa y modo, el tope casi nunca ata, así que alargar una partida sí acelera');
  L.push('el nivel del arma equipada (a 14 turnos activos por partida, nivel 50 en 52 partidas;');
  L.push('a 6, en 121). Los paquetes no dependen de la duración. Señalado, sin tocar la regla.');
  L.push('Sesgos: IA contra IA con la misma IA en ambos bandos no es juego humano (la IA avanza');
  L.push('a líneas de tiro que un humano evitaría y no adapta loadouts); mundo original aísla el');
  L.push('rasgo vivo y el bonus de estrella; la alternativa se midió como arma única, no como');
  L.push('secundaria; la economía supone victoria al 50 % y apertura inmediata de paquetes. Que');
  L.push('un paquete se sienta generoso, o que una sequía duela, no es simulable: las cifras dan');
  L.push('la frecuencia, el juicio es de Dani jugando.');
  L.push('');
  return L.join('\n');
}

async function main() {
  const cmd = process.argv[2];
  if (cmd === 'mirror') await mirror();
  else if (cmd === 'ablation') await ablation();
  else if (cmd === 'economy') await economy();
  else if (cmd === 'report') report();
  else {
    console.error('uso: node bench/lab.js mirror|ablation|economy|report [--pairs N] [--shard i/n] [--out fichero]');
    process.exit(2);
  }
  process.exit(0);
}
if (require.main === module) main().catch(e => { console.error('ERROR:', e); process.exit(1); });
module.exports = { wilson, pairedCI, quantile, mulberry32, dominatedWeapons, MAPS, MODES };
