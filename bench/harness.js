// bench/harness.js — Harness IA contra IA sobre el motor real del juego.
//
// Carga el motor sin navegador (bench/engine.js) y juega partidas automáticas
// llamando a las funciones reales startGame / aiUnitAct / endTurn / checkWin.
// No reimplementa la lógica: usa el motor. El laboratorio de equilibrio
// (bench/lab.js) comparte el mismo cargador y driver.
//
// Uso:
//   node bench/harness.js <modo> <mapa> <partidas> <formato>
//   modo: eliminacion | baliza | dominacion | escolta
//   mapa: almacen | patio | skirmish | azotea01 | ... (claves de MAP_DEFS)
//   partidas: número de simulaciones (def. 10)
//   formato: 2 | 4 | 5 (def. 4)
'use strict';
const { loadEngine, playGame } = require('./engine.js');

// Registro de módulos de src/ que carga el motor sin navegador. Todo módulo
// nuevo de src/ debe añadirse aquí y en bench/rules.test.js.
const modules = [
  'data/nations', 'data/weapons', 'data/armas-propias-manifest', 'data/armas-propias', 'data/nation-weapons', 'data/nation-kit', 'data/weapon-identity', 'data/weapons-csn', 'data/roles', 'data/cast', 'data/worlds', 'data/weapon-pose-offsets', 'data/campaign', 'data/maps', 'data/nation-maps', 'data/map-pieces', 'data/deployables', 'data/ui-copy', 'data/skin-names', 'data/catalog-competitive', 'data/story', 'data/nation-skins', 'data/nation-live-state', 'bridge', 'ui/arcade-hud', 'ui/campaign-tally', 'ui/campaign-ui', 'ui/setup-preview', 'ui/ui-shell', 'ui/abilities', 'ui/unit-card', 'ui/arsenal', 'ui/weapon-detail', 'ui/pack-opening', 'ui/weapon-identity-ui', 'ui/perf-panel', 'ui/barracks', 'ui/wiring', 'ui/glb-lab', 'ui/nation-theme', 'game/board', 'game/weapon-progress', 'game/weapon-dev', 'game/story-progress', 'game/nation-live', 'game/combat', 'game/gadgets', 'game/missions', 'game/turn', 'ui/story-ui', 'ui/nation-team', 'ui/nation-live-ui', 'ui/first-match-ui', 'ui/save-game-ui', 'ui/daily-challenge-ui', 'ui/help-tip', 'game/ai-height', 'game/ai-escort', 'game/ai', 'game/tutorial', 'game/input', 'game/chars', 'game/demo', 'game/keyboard', 'game/quick', 'game/first-match', 'game/daily-challenge',
  'core/storage', 'core/save-game', 'core/rng', 'core/time', 'core/geometry', 'audio/sound',
  'render2d/tiles', 'render2d/board', 'render2d/sprites', 'render2d/fx', 'render3d/runtime', 'render3d/env', 'render3d/fx-arcade',
  'render3d/scene', 'render3d/gun', 'render3d/fallback-soldier', 'render3d/assets-real', 'render3d/assets-geo', 'render3d/assets-rig', 'render3d/assets-weapons', 'render3d/meshopt-decoder', 'render3d/assets-pattern', 'render3d/pattern-motion', 'render3d/nation-gun', 'render3d/gltf-loader', 'render3d/asset-cache', 'render3d/actor-glb', 'render3d/gun-pose', 'render3d/clips', 'render3d/retarget', 'render3d/role-label', 'render3d/soldiers', 'render3d/real-sprites', 'render3d/world-props', 'render3d/world', 'render3d/fx3d', 'render3d/camera3d', 'viewer/body-loader', 'viewer/card-stage', 'viewer/troop-cards', 'viewer/inspector'
];

async function main() {
  const g = loadEngine();
  const mode = process.argv[2] || 'eliminacion';
  const map = process.argv[3] || 'almacen';
  const games = Math.max(1, +(process.argv[4] || 10));
  const fmt = [2, 4, 5].includes(+(process.argv[5])) ? +(process.argv[5]) : 4;
  const wins = { A: 0, B: 0, draw: 0, guard: 0 };
  const roleTotals = {};
  let totalRounds = 0;
  console.log(`Harness IA-vs-IA · modo=${mode} mapa=${map} formato=${fmt}v${fmt} partidas=${games}`);
  for (let n = 1; n <= games; n++) {
    const r = await playGame(g, { mode, map, fmt, stubRender: false });
    const w = r.over ? (r.winner || 'draw') : 'guard';
    wins[w] = (wins[w] || 0) + 1;
    totalRounds += r.rounds;
    if (r.stats) for (const k in r.stats) {
      const rk = k.split(':').slice(0, 2).join(':');
      const t = roleTotals[rk] = roleTotals[rk] || { dmg: 0, kills: 0, acts: 0 };
      t.dmg += r.stats[k].dmg; t.kills += r.stats[k].kills; t.acts += r.stats[k].acts;
    }
    if (process.argv[6] === 'log' && r.log) {
      const drones = r.log.filter(l => /dron|escolta|Dron|Escolta/i.test(l));
      if (drones.length) console.log('   LOG DRON:\n    ' + drones.join('\n    '));
    }
    console.log(`  #${String(n).padStart(3)} ${String(w).padEnd(6)} rondas=${String(r.rounds).padEnd(3)} hpA=${String(r.hpA).padEnd(4)} hpB=${String(r.hpB).padEnd(4)}${r.domA != null ? ` domA=${r.domA} domB=${r.domB}` : ''}${r.dronePos != null ? ` dron=${r.dronePos} entregado=${r.droneDelivered} vivo=${r.droneAlive}` : ''}`);
  }
  console.log('---');
  console.log(`  Victorias A: ${wins.A} · B: ${wins.B} · empates: ${wins.draw} · sin resolver: ${wins.guard || 0}`);
  console.log(`  Rondas medias por partida: ${(totalRounds / games).toFixed(1)}`);
  if (process.argv[6] === 'roles' || process.argv[7] === 'roles') {
    console.log('  --- efectividad por rol (dano total / kills / acciones) ---');
    Object.entries(roleTotals).sort((a, b) => b[1].dmg - a[1].dmg).forEach(([k, v]) => console.log(`    ${k.padEnd(22)} dmg=${String(v.dmg).padEnd(6)} kills=${String(v.kills).padEnd(3)} act=${v.acts} media=${(v.dmg / Math.max(1, v.acts)).toFixed(1)}`));
  }
}

if (require.main === module) {
  main().then(() => process.exit(0)).catch(e => { console.error('ERROR:', e); process.exit(1); });
}
module.exports = { modules };
