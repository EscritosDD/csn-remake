'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.dirname(__dirname);
const read = rel => fs.readFileSync(path.join(root, rel), 'utf8');
const visible = html => String(html || '')
  .replace(/<span class="help-banner"[\s\S]*?<\/span>/g, ' ')
  .replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const lum = hex => {
  const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(v => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const ratio = (a, b) => {
  const x = lum(a), y = lum(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

test('ciclo 5: nación decide antes que la demo y confirmar queda a la vista', () => {
  const index = read('index.html');
  assert.ok(index.indexOf('id="nationGrid"') < index.indexOf('id="demoSlotNation"'),
    'la parrilla de naciones va antes que el tablero demo');
  assert.ok(index.indexOf('id="confirmNation"') < index.indexOf('id="demoSlotNation"'));
  assert.match(index, /class="nation-confirm-row"/);
  const css = read('styles/cards.css');
  assert.match(css, /\.nation-confirm-row\{position:sticky;bottom:12px/);
  assert.match(css, /\.nation-confirm-row #confirmNation\{min-height:56px/);
  const shell = read('src/ui/ui-shell.js');
  assert.doesNotMatch(shell, /Personalidad solo visual: no altera el equilibrio/,
    'la frase no se repite en las 12 tarjetas');
  assert.match(shell, /aria-pressed/);
});

test('ciclo 5: texto visible reducido con la decisión intacta', async () => {
  const fm = await import('../src/ui/first-match-ui.js');
  const dc = await import('../src/ui/daily-challenge-ui.js');
  const sg = await import('../src/ui/save-game-ui.js');
  const st = await import('../src/ui/story-ui.js');
  const daily = await import('../src/game/daily-challenge.js');
  const first = visible(fm.firstMatchPanelMarkup({
    modeLabel: 'Captura de baliza', mapName: 'Azotea · Plataforma central',
    squadLine: ['Comando con X', 'Francotirador con Y', 'Médico con Z', 'Ingeniero con W']
  }));
  assert.ok(first.length < 330, 'primera partida: ' + first.length + ' caracteres');
  assert.ok(first.includes('Aguanta la zona ámbar 5 turnos'));
  assert.ok(first.includes('Jugar mi primera partida'));
  const locked = visible(dc.dailyPanelMarkup({
    challenge: daily.dailyChallengeToday(), entry: null, isNew: true
  }));
  assert.ok(locked.length < 300, 'desafío bloqueado: ' + locked.length);
  assert.ok(!locked.includes('Tu escuadra'), 'sin escuadras mientras está bloqueado');
  assert.ok(locked.includes('Primero tu primera partida'));
  const save = visible(sg.saveGamePanelMarkup({
    summaryLine: 'España · 3 armas en propiedad',
    persistText: sg.saveGamePersistText(null)
  }));
  assert.ok(save.length < 220, 'guardado: ' + save.length);
  assert.ok(save.includes('Exportar mi partida'));
  const story = visible(st.storyHubMarkup(null));
  assert.ok(story.length < 2200, 'historia: ' + story.length);
  assert.ok(story.includes('Objetivo.'));
  assert.ok(story.includes('Bloqueado · completa el capítulo anterior.'));
  const arsenal = read('src/ui/arsenal.js');
  assert.match(arsenal, /<details class="kit-details"><summary>Equipo de Nación · 21 piezas<\/summary>/);
});

test('ciclo 5: objetivos 48/56 y texto 18 en Nación', () => {
  const css = read('styles/cards.css');
  for (const pattern of [
    /\.troop-filters button,html\[data-world="nation"\] \.weapon-filter-row button\{min-height:48px;font-size:18px\}/,
    /\.inspector-open\{min-height:56px;font-size:18px\}/,
    /\.inspector-close\{width:48px;height:48px\}/,
    /\.glb-lab-actions \.btn,html\[data-world="nation"\] \.glb-lab-open\{min-height:48px;font-size:18px\}/,
    /\.btn\.big\{min-height:56px;font-size:19px\}/,
    /#saveExportBtn\{min-height:56px\}/,
    /details\.more>summary\{min-height:56px/,
    /\.kit-details>summary\{min-height:56px/
  ]) assert.match(css, pattern);
});

test('ciclo 5: contraste Nación sobre la superficie más clara', () => {
  const css = read('styles/cards.css');
  const nation = css.split('html[data-world="nation"]{')[1].split('}')[0];
  const token = name => nation.match(new RegExp(name + ':(#[0-9a-f]{6})', 'i'))[1];
  for (const name of ['--muted', '--faint', '--ink-oliva', '--ink-gold', '--teamB', '--danger']) {
    const r = ratio(token(name), '#3a3f2f');
    assert.ok(r >= 4.5, name + ' ' + r.toFixed(2) + ':1 sobre surface-2');
  }
  assert.ok(ratio('#f2ede4', '#23261c') >= 4.5, 'banner de ayuda');
  assert.ok(ratio('#0d1117', '#d9b23a') >= 4.5, 'acción principal dorada');
});

test('ciclo 5: el color no informa solo', () => {
  const css = read('styles/cards.css');
  assert.match(css, /\.nation-card\.sel::after\{content:'Elegida'/);
  assert.match(css, /\.hud-vital\.sel \.hud-vital-name b\{text-decoration:underline/);
  assert.match(css, /\.actions button\.on\{text-decoration:underline/);
  const unit = read('src/ui/unit-card.js');
  assert.match(unit, /J1 '\+G\.beacon\.A\+'\/5/);
  assert.match(unit, /Rival '\+G\.beacon\.B\+'\/5/);
  const barracks = read('src/ui/barracks.js');
  assert.match(barracks, /aria-pressed/);
});
