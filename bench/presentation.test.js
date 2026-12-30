'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.dirname(__dirname);
const read = rel => fs.readFileSync(path.join(root, rel), 'utf8');
const size = rel => fs.statSync(path.join(root, rel)).size;

function luminance(hex) {
  const rgb = [0, 2, 4].map(i => parseInt(hex.slice(1 + i, 3 + i), 16) / 255)
    .map(c => c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
}
function ratio(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

test('miniaturas: una por skin, mas ligeras que el arte grande y con presupuesto por pantalla', async () => {
  const { ARMAS_PROPIAS, armaPropiaArtInfo, armasPropiasForRole } = await import('../src/data/armas-propias.js');
  const { ARMAS_PROPIAS_ART } = await import('../src/data/armas-propias-manifest.js');
  const { DEFAULT_SQUADS } = await import('../src/data/roles.js');
  const { defaultNationWeaponForRole } = await import('../src/data/nation-weapons.js');
  let skins = 0;
  for (const weapon of ARMAS_PROPIAS) {
    for (const file of ARMAS_PROPIAS_ART[weapon.id] || []) {
      skins++;
      const thumb = 'assets/armas-propias-mini/' + weapon.id + '/' + file + '.webp';
      const big = 'assets/armas-propias/' + weapon.id + '/' + file + '.jpg';
      assert.ok(fs.existsSync(path.join(root, thumb)), thumb);
      assert.ok(size(thumb) < size(big), thumb + ' debe pesar menos que ' + big);
      assert.ok(size(thumb) <= 20000, thumb + ' supera 20 KB');
    }
  }
  assert.equal(skins, 1465);
  const tier0 = w => size(armaPropiaArtInfo(w.id, 0).thumbPath);
  const apertura = armasPropiasForRole('Francotirador').reduce((s, w) => s + tier0(w), 0);
  const todas = ARMAS_PROPIAS.reduce((s, w) => s + tier0(w), 0);
  const configurador = DEFAULT_SQUADS[4].reduce((s, role) => s + size(armaPropiaArtInfo(defaultNationWeaponForRole(role), 0).thumbPath), 0);
  assert.ok(apertura <= 150000, 'apertura de Armeria por rol: ' + apertura);
  assert.ok(todas <= 1000000, 'Armeria completa en miniaturas: ' + todas);
  assert.ok(configurador <= 60000, 'configurador, 4 armas: ' + configurador);
  const script = read('tools/generar-miniaturas-armas.py');
  assert.match(script, /WIDTH = 480/);
  assert.match(script, /WEBP/);
});

test('cada uso pide su tamano: miniatura en tarjetas y configurador, grande en detalle y paquete', () => {
  const arsenal = read('src/ui/arsenal.js');
  assert.match(arsenal, /arEsc\(art\.thumbPath\)[^>]*loading="lazy"/);
  assert.match(read('src/ui/weapon-detail.js'), /ownWeaponDetailMarkup[\s\S]*?wdEsc\(art\.path\)/);
  assert.match(read('src/ui/setup-preview.js'), /cover:art\.thumbPath/);
  assert.match(read('src/ui/unit-card.js'), /ownArt\.thumbPath/);
  const pack = read('src/ui/pack-opening.js');
  assert.match(pack, /packEsc\(artAfter\.path\)/);
  assert.match(pack, /packEsc\(art\.thumbPath\)/);
});

test('Armeria de Nacion abre por rol y la coleccion dice tengo, falta y proximidad', async () => {
  const arsenal = read('src/ui/arsenal.js');
  assert.match(arsenal, /if\(!original&&!arsNationFilterTouched&&arsFilter==='Todas'\)arsFilter=ROLE_NAMES\[0\]/);
  const { ownWeaponCollectionMarkup } = await import('../src/ui/arsenal.js');
  const { ownWeaponDetailMarkup } = await import('../src/ui/weapon-detail.js');
  const { ARMAS_PROPIAS } = await import('../src/data/armas-propias.js');
  const summary = { roles: [
    { role: 'Francotirador', owned: 14, total: 15, maxed: 0 },
    { role: 'Artillero', owned: 3, total: 15, maxed: 0 },
    { role: 'Espía', owned: 15, total: 15, maxed: 2 }
  ] };
  const html = ownWeaponCollectionMarkup(summary);
  assert.match(html, /Rol más cerca de completarse: Francotirador, te falta 1 arma de 15/);
  assert.match(html, /14\/15/);
  assert.match(html, /aria-label="Francotirador: 14 de 15 registradas, faltan 1"/);
  assert.match(html, /15\/15 · Completo/);
  assert.match(html, /data-collection-role="Artillero"/);
  const detail = ownWeaponDetailMarkup(ARMAS_PROPIAS[0]);
  assert.match(detail, /assets\/armas-propias\/csn_m82_barrett\/(star1-bronce|estandar)\.jpg/);
  assert.match(detail, /peldaño 1 de 16/);
  assert.match(detail, /Volver a la colección/);
});

test('configurador guiado: pasos numerados y resumen visible que se actualiza', async () => {
  const index = read('index.html');
  for (const label of ['1 · Mapa', '2 · Formato de escuadra', '3 · Dificultad de la IA', '4 · Rival', '5 · Skin de tu escuadra', '6 · Tu escuadra']) {
    assert.ok(index.includes(label), label);
  }
  assert.match(index, /id="setupSummary" aria-live="polite"/);
  const { setupSummaryMarkup } = await import('../src/ui/setup-preview.js');
  const html = setupSummaryMarkup({ mode: 'Eliminación', map: 'Azotea', format: '4 contra 4', rival: 'Contra la IA', difficulty: 'IA Normal', skin: 'Nación', squad: [{ role: 'Comando', weapon: 'M4 Carbine' }] });
  assert.match(html, /Resumen antes de desplegar/);
  assert.match(html, /Comando con M4 Carbine/);
  assert.match(read('src/ui/ui-shell.js'), /refreshSetupSummary\(\)/);
});

test('cabecera sin estrella ni moneda heredadas, navegacion con estado y vuelta atras visible', () => {
  const shell = read('src/ui/ui-shell.js');
  const chip = shell.split('export function renderNationChip')[1].split('export function screenStateFor')[0];
  assert.doesNotMatch(chip, /★|🪙/);
  assert.match(chip, /Victorias de Guerra:/);
  assert.match(shell, /setAttribute\('aria-current','page'\)/);
  const index = read('index.html');
  assert.doesNotMatch(index, /class="back-row" hidden/);
  assert.equal((index.match(/data-back/g) || []).length, 3);
  assert.match(index, /1\.360 skins/);
});

test('contraste de Nacion: texto normal 4,5:1 sobre los cuatro fondos reales', () => {
  const css = read('styles/cards.css');
  const block = css.match(/html\[data-world="nation"\]\{([^}]*)\}/)[1];
  const token = name => block.match(new RegExp(name + ':(#[0-9a-f]{6})', 'i'))[1];
  const backgrounds = ['#14160f', '#23261c', '#2e3224', '#3a3f2f'];
  const foregrounds = {
    ink: '#f2ede4', muted: token('--muted'), faint: token('--faint'),
    caqui: '#c2b280', gold: token('--ink-gold'), oliva: token('--ink-oliva'),
    teamB: token('--teamB'), bronce: '#d9a05b', plata: '#c7ccd1', soberano: '#e8c766'
  };
  for (const [name, fg] of Object.entries(foregrounds)) {
    for (const bg of backgrounds) {
      assert.ok(ratio(fg, bg) >= 4.5, name + ' ' + fg + ' sobre ' + bg + ': ' + ratio(fg, bg).toFixed(2));
    }
  }
  assert.ok(ratio('#0d1117', foregrounds.gold) >= 4.5, 'texto oscuro sobre dorado');
  assert.ok(ratio('#f2ede4', '#7a2230') >= 4.5, 'texto claro sobre vino');
});

test('norma UX en Nacion: 18 px, objetivos 48/56, foco visible y movimiento reducido', () => {
  const css = read('styles/cards.css');
  const nation = css.split('html[data-world="nation"]{--muted')[1];
  for (const rule of [
    /body\{font-size:18px/,
    /\.mode-card p,[^{]*\{font-size:18px/,
    /\.seg button,[^{]*\{min-height:48px;font-size:18px\}/,
    /#launchBtn\{min-height:56px/,
    /#cancelSetup\{min-height:48px/,
    /\.own-collection-role\{[^}]*min-height:56px[^}]*font-size:18px/,
    /\.hud-btn\{min-height:48px;font-size:18px\}/,
    /#endTurnBtn\{min-height:56px\}/,
    /\.actions button\{min-height:56px;font-size:18px/,
    /nav\.tabs button,[^{]*\{min-height:48px;font-size:18px\}/,
    /:focus-visible\{outline:3px solid var\(--ink-gold\)/,
    /prefers-reduced-motion:reduce\)\{html\[data-world="nation"\] \*/
  ]) assert.match(nation, rule, String(rule));
});

test('el color nunca informa solo y no hay iconos decorativos nuevos en Nacion', () => {
  assert.match(read('src/ui/unit-card.js'), /Cobertura '\+tileCov\+' \(−'/);
  assert.match(read('src/ui/unit-card.js'), /'J1 · '\+aliveCount\('A'\)/);
  assert.match(read('src/ui/weapon-detail.js'), /Tu registro: /);
  assert.match(read('src/ui/nation-team.js'), /armas registradas/);
  const emoji = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
  for (const file of ['src/ui/pack-opening.js', 'src/ui/story-ui.js', 'src/ui/nation-live-ui.js', 'src/ui/setup-preview.js']) {
    const text = read(file).replace(/[⚡★→←]/g, '');
    assert.doesNotMatch(text, emoji, file);
  }
});

test('cero emojis decorativos en src e index, solo símbolos tipográficos del juego', () => {
  const pictographic = /[\u{1F000}-\u{1FAFF}\u{FE0F}\u{23ED}]/u;
  const allowed = new Set([...'⌂★☆♛⚑⚔⚙⚜⚠⚡✓✔✕✚✠✦✪✶✸⬢']);
  const reasons = {
    '⚡': 'coste de energía, notación del juego', '★': 'estrella de peldaño o veterania', '☆': 'estrella vacía',
    '♛': 'emblema heráldico', '⚔': 'emblema heráldico', '⚜': 'emblema heráldico', '✠': 'emblema heráldico',
    '✪': 'emblema heráldico', '✶': 'emblema heráldico', '✦': 'emblema heráldico', '✸': 'emblema y destello M84',
    '✚': 'salud y reanimación', '⚑': 'baliza', '⬢': 'zona de Dominación', '⚙': 'torreta y ajustes',
    '⚠': 'aviso de elección permanente', '✓': 'misión superada', '✔': 'confirmar', '✕': 'salir o eliminado', '⌂': 'inicio'
  };
  for (const symbol of allowed) assert.ok(reasons[symbol], 'excepción sin justificar: ' + symbol);
  const files = [];
  const walk = dir => { for (const entry of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
    if (entry.isDirectory()) walk(dir + '/' + entry.name);
    else if (entry.name.endsWith('.js')) files.push(dir + '/' + entry.name);
  } };
  walk('src');
  files.push('index.html');
  assert.ok(files.length > 100);
  for (const file of files) {
    const text = read(file);
    assert.doesNotMatch(text, pictographic, file + ' conserva un emoji pictográfico');
    for (const symbol of text.match(/[\u2600-\u27BF\u2B00-\u2BFF\u2300-\u23FF]/g) || []) {
      assert.ok(allowed.has(symbol), file + ' usa un símbolo no justificado: ' + symbol);
    }
  }
  const index = read('index.html');
  for (const label of ['>Sonido: sí</button>', '>Registro</button>', '>Cerrar turno</button>', '>Rendimiento: no</button>']) {
    assert.ok(index.includes(label), 'botón del HUD sin texto claro: ' + label);
  }
});

test('panel de rendimiento: mide FPS y lee renderer.info sin crear otro renderer', async () => {
  const perf = await import('../src/ui/perf-panel.js');
  const tracker = perf.createPerfTracker();
  for (let i = 0; i < 60; i++) perf.recordPerfDt(tracker, 16.7);
  for (let i = 0; i < 30; i++) perf.recordPerfDt(tracker, 40);
  const summary = perf.perfSummary(tracker);
  assert.ok(summary.fps > 35 && summary.fps < 45, 'FPS medio ' + summary.fps);
  assert.ok(summary.worstFps > 24 && summary.worstFps < 26, 'peor tramo ' + summary.worstFps);
  assert.equal(summary.worstMs, 40);
  const fakeRenderer = {
    info: { render: { calls: 123, triangles: 456789, points: 0, lines: 0 }, memory: { geometries: 45, textures: 67 }, programs: [{}, {}, {}] },
    domElement: { width: 1600, height: 1200, clientWidth: 800, clientHeight: 600 },
    getPixelRatio: () => 2
  };
  const snap = perf.perfSnapshot(fakeRenderer, tracker, 50 * 1048576);
  assert.equal(snap.calls, 123);
  assert.equal(snap.triangles, 456789);
  assert.equal(snap.geometries, 45);
  assert.equal(snap.textures, 67);
  assert.equal(snap.pixelRatio, 2);
  assert.equal(snap.heapMb, 50);
  const html = perf.perfPanelMarkup(snap);
  for (const label of ['FPS medio', 'Peor tramo', 'Tiempo por fotograma', 'Draw calls', 'Triángulos', 'Geometrías en GPU', 'Texturas en GPU', 'Lienzo', 'Pixel ratio', 'Memoria JS', '30 FPS estables en tablet modesta']) {
    assert.ok(html.includes(label), 'falta en el panel: ' + label);
  }
  assert.doesNotMatch(read('src/ui/perf-panel.js'), /WebGLRenderer/);
  const srcFiles = [];
  const walk = dir => { for (const entry of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
    if (entry.isDirectory()) walk(dir + '/' + entry.name);
    else if (entry.name.endsWith('.js')) srcFiles.push(dir + '/' + entry.name);
  } };
  walk('src');
  const renderers = srcFiles.reduce((sum, file) => sum + (read(file).match(/new THREE\.WebGLRenderer/g) || []).length, 0);
  assert.equal(renderers, 4, 'no debe crearse un quinto WebGLRenderer');
  const index = read('index.html');
  assert.match(index, /id="perfBtn"[^>]*aria-pressed="false"[^>]*>Rendimiento: no<\/button>/);
  assert.match(index, /<section class="perf-panel" id="perfPanel"[^>]*hidden><\/section>/);
  assert.match(read('src/render3d/runtime.js'), /recordPerfFrame\(t\)/);
  assert.match(read('src/ui/perf-panel.js'), /T3&&T3\.renderer/);
  assert.match(read('src/core/save-game.js'), /csn_perf_panel_v1.*preferencia de medición del dispositivo/);
  for (const registry of ['bench/rules.test.js', 'bench/harness.js']) {
    assert.ok(read(registry).includes("'ui/perf-panel'"), registry + ' sin registrar perf-panel');
  }
});

test('norma UX del panel de rendimiento: 18 px, objetivo 48, contraste y sin tapar el tablero', () => {
  const css = read('styles/game.css');
  const panel = css.match(/\.perf-panel\{([^}]*)\}/)[1];
  assert.match(panel, /font-size:18px/);
  assert.doesNotMatch(panel, /position:(absolute|fixed)/);
  assert.match(css, /#perfBtn\{min-height:48px;font-size:18px\}/);
  assert.match(css, /#perfBtn\[aria-pressed="true"\]\{text-decoration:underline/);
  assert.match(css, /\.perf-grid dd\{[^}]*font-size:18px/);
  assert.ok(ratio('#f2ede4', '#14160f') >= 4.5, 'texto del panel');
  assert.ok(ratio('#e8c766', '#14160f') >= 4.5, 'veredicto del panel');
  assert.ok(ratio('#c2b280', '#23261c') >= 4.5, 'etiquetas del panel');
  assert.ok(ratio('#f2ede4', '#23261c') >= 4.5, 'cifras del panel');
});

test('entradas de ambos mundos inequívocas y sin promesas cruzadas', async () => {
  const index = read('index.html');
  const original = index.split('data-world-choice="original"')[1].split('data-world-choice="nation"')[0];
  const nation = index.split('data-world-choice="nation"')[1].split('</section>')[0];
  assert.match(original, /Archivo original · recreación fiel/);
  assert.match(original, /recreación fiel de RAD Soldiers/);
  assert.match(original, /Operación Londres: 109 misiones/);
  assert.match(original, /Entrar al Archivo original/);
  assert.doesNotMatch(original, /doce naciones|105 armas propias|desafío diario|paquetes y Guerra/);
  assert.match(nation, /Nación · juego propio de Dani/);
  assert.match(nation, /Las siete tropas comparten el cuerpo patrón Tripo y su Antimaterial Barrett M82-Air/);
  assert.doesNotMatch(nation, /representación provisional/);
  assert.match(nation, /rol y bando por rótulo y color/);
  assert.match(nation, /Entrar a Nación/);
  assert.doesNotMatch(nation, /109 misiones|19 personajes originales|23 armas RAD|Tutorial de Hipster Dave/);
  assert.match(index, /Archivo original · recreación fiel de RAD Soldiers/);
  assert.match(index, /Nación · juego propio de Dani/);
  assert.doesNotMatch(index, /Juego original/);
  const { WORLD_META } = await import('../src/data/worlds.js');
  assert.equal(WORLD_META.original.label, 'Archivo original');
  assert.match(WORLD_META.original.subtitle, /Recreación fiel/);
  assert.equal(WORLD_META.nation.label, 'Nación');
  assert.match(WORLD_META.nation.subtitle, /Juego propio de Dani/);
});
