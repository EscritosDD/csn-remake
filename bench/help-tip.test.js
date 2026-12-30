'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.dirname(__dirname);
const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'styles', 'layout.css'), 'utf8');
const theme = fs.readFileSync(path.join(root, 'styles', 'theme.css'), 'utf8');

const visible = html => String(html || '')
  .replace(/<span class="help-banner"[\s\S]*?<\/span>/g, '')
  .replace(/<div class="info-body">[\s\S]*?<\/div>/g, '')
  .replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

function fakeWrap() {
  const button = {
    attrs: {}, focused: false,
    setAttribute(k, v) { this.attrs[k] = v; },
    contains() { return false; },
    focus() { this.focused = true; }
  };
  const banner = { hidden: true, style: {} };
  const wrap = {
    dataset: {},
    querySelector(sel) { return sel === '.help-tip' ? button : banner; },
    contains(el) { return el === button || el === banner || el === wrap; }
  };
  button.closest = () => wrap;
  banner.closest = () => wrap;
  return { wrap, button, banner };
}

test('interrogación: marcado tipográfico con aria completo y texto escapado', async () => {
  const { helpTipMarkup } = await import('../src/ui/help-tip.js');
  const html = helpTipMarkup('modos <b>', 'Explicación & detalle');
  assert.match(html, /<button type="button" class="help-tip" aria-label="Ayuda: modos &lt;b&gt;"/);
  assert.match(html, /aria-expanded="false" aria-controls="helpBanner\d+">\?<\/button>/);
  assert.match(html, /<span class="help-banner" id="helpBanner\d+" role="tooltip" hidden>Explicación &amp; detalle<\/span>/);
  assert.doesNotMatch(html, /ⓘ|¿Qué es esto/);
});

test('interrogación: cursor, toque, foco, fuera y Escape', async () => {
  const { installHelpTips } = await import('../src/ui/help-tip.js');
  const { wrap, button, banner } = fakeWrap();
  const handlers = {};
  const doc = {
    activeElement: null,
    addEventListener(name, fn) { handlers[name] = fn; },
    querySelectorAll() { return [wrap]; }
  };
  assert.equal(installHelpTips(doc), true);
  assert.equal(installHelpTips(doc), false, 'instalar dos veces no duplica');

  handlers.mouseover({ target: button });
  assert.equal(banner.hidden, false, 'hover abre');
  assert.equal(button.attrs['aria-expanded'], 'true');
  handlers.mouseout({ target: button, relatedTarget: null });
  assert.equal(banner.hidden, true, 'salir con el cursor cierra');
  assert.equal(button.attrs['aria-expanded'], 'false');

  handlers.click({ target: button });
  assert.equal(banner.hidden, false, 'toque abre y fija');
  handlers.mouseout({ target: button, relatedTarget: null });
  assert.equal(banner.hidden, false, 'fijada no se cierra al salir el cursor');
  handlers.click({ target: button });
  assert.equal(banner.hidden, true, 'segundo toque en la misma interrogación cierra');

  handlers.click({ target: button });
  handlers.click({ target: { closest: () => null } });
  assert.equal(banner.hidden, true, 'toque fuera cierra');

  handlers.focusin({ target: button });
  assert.equal(banner.hidden, false, 'foco de teclado abre');
  handlers.focusout({ target: button, relatedTarget: null });
  assert.equal(banner.hidden, true, 'perder el foco cierra');

  handlers.focusin({ target: button });
  handlers.keydown({ key: 'Escape', target: button });
  assert.equal(banner.hidden, true, 'Escape cierra');
  assert.equal(button.focused, true, 'Escape devuelve el foco a la interrogación');
});

test('norma UX del banner: 48px, 18px, dentro de pantalla, contraste y movimiento reducido', () => {
  assert.match(css, /\.help-tip\{width:48px;height:48px;min-height:48px/);
  assert.match(css, /\.help-banner\{[^}]*font-size:18px;line-height:1\.5/);
  assert.match(css, /\.help-banner\{[^}]*max-width:calc\(100vw - 32px\)/);
  assert.match(css, /@media\(prefers-reduced-motion:reduce\)\{\.help-tip,\.help-banner\{transition:none!important/);
  const lum = hex => {
    const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map(v => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)));
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };
  const ink = theme.match(/--ink:(#[0-9a-f]{6});/i)[1];
  const bg = theme.match(/--bg-elev:(#[0-9a-f]{6});/i)[1];
  const ratio = (lum(ink) + 0.05) / (lum(bg) + 0.05);
  assert.ok(ratio >= 4.5, 'contraste banner ' + ratio.toFixed(2) + ':1');
});

test('pantallas estáticas: interrogaciones con aria y explicación fuera de la vista', () => {
  const buttons = [...indexHtml.matchAll(/<button type="button" class="help-tip" aria-label="Ayuda: ([^"]+)" aria-expanded="false" aria-controls="([^"]+)">\?<\/button>/g)];
  assert.ok(buttons.length >= 20, 'interrogaciones estáticas: ' + buttons.length);
  for (const [, label, id] of buttons) {
    assert.ok(label.length > 2);
    assert.match(indexHtml, new RegExp('<span class="help-banner" id="' + id + '" role="tooltip" hidden>'));
  }
  assert.doesNotMatch(indexHtml, /ⓘ|¿Qué es esto|¿Qué hacen estos botones/);
  const seen = visible(indexHtml);
  for (const moved of [
    'Dos mundos con promesas distintas',
    'Antes de tu primera partida tienes que alistarte',
    'Esto no es una imagen',
    'Tu escuadra, tu bandera y un arsenal propio que crece contigo',
    'La Gran Guerra en cinco simulaciones de estudio',
    'El tiempo de hoy en las doce capitales mueve',
    'Catálogo compacto: armas originales',
    'Todo lo que necesitas saber para jugar, regla a regla',
    'Arrastra para girar y usa la rueda'
  ]) assert.ok(!seen.includes(moved), 'visible a primer golpe: ' + moved);
  for (const kept of [
    'Elección permanente',
    'Gana quien derribe a toda la escuadra rival',
    'Aguanta 5 turnos la zona central',
    '75 de daño en la casilla',
    'Confirmar mi nación para siempre',
    'Desplegar y jugar',
    'Cerrar turno'
  ]) assert.ok(seen.includes(kept), 'decisión que debe seguir visible: ' + kept);
});

test('paneles dinámicos: explicación tras la interrogación, decisión visible', async () => {
  const fm = await import('../src/ui/first-match-ui.js');
  const dc = await import('../src/ui/daily-challenge-ui.js');
  const sg = await import('../src/ui/save-game-ui.js');
  const pk = await import('../src/ui/pack-opening.js');
  const st = await import('../src/ui/story-ui.js');
  const nl = await import('../src/ui/nation-live-ui.js');
  const wi = await import('../src/ui/weapon-identity-ui.js');
  const daily = await import('../src/game/daily-challenge.js');
  const nlState = await import('../src/game/nation-live.js');

  const first = fm.firstMatchPanelMarkup({ mapName: 'Azotea', squadLine: ['Comando · X'] });
  assert.ok(!visible(first).includes('El resto del menú sigue abierto'));
  assert.ok(first.includes('El resto del menú sigue abierto'), 'el texto vive en el banner');
  assert.ok(visible(first).includes('Aguanta la zona ámbar'), 'objetivo de la primera partida visible sin abrir nada');
  assert.match(first, /id="firstMatchBtn"/);

  const intro = fm.firstMatchNationIntroMarkup({ featured: [] });
  assert.ok(!visible(intro).includes('No necesitas entender las 12 naciones'));
  assert.ok(visible(intro).includes('La elección es permanente'), 'aviso irreversible visible');

  const challenge = dc.dailyPanelMarkup({ challenge: daily.dailyChallengeToday(), entry: null, isNew: false });
  assert.ok(!visible(challenge).includes('semilla de partida vienen fijadas'));
  assert.ok(visible(challenge).includes('paquete de academia al completarlo por primera vez hoy'), 'recompensa visible');
  assert.match(challenge, /id="dailyChallengeBtn"/);

  const save = sg.saveGamePanelMarkup({ summaryLine: 'Nación: España', persistText: sg.saveGamePersistText(null) });
  assert.ok(!visible(save).includes('copia de seguridad interna y suma de comprobación'));
  assert.ok(visible(save).includes('Exportar mi partida'));
  assert.match(save, /id="saveExportBtn"/);

  const packs = pk.packPanelMarkup();
  assert.ok(!visible(packs).includes('Sin compra posible'));
  assert.ok(visible(packs).includes('Probabilidades de cada tecnología'), 'probabilidades visibles antes de abrir');
  assert.match(visible(packs), /\d+,\d+ %/);

  const story = st.storyHubMarkup(null);
  assert.ok(!visible(story).includes('Nota histórica:'));
  assert.ok(story.includes('Nota histórica:'), 'la nota vive en el banner del capítulo');
  assert.ok(visible(story).includes('Objetivo.'), 'objetivo del capítulo visible');
  assert.ok(visible(story).includes('Recompensa anunciada.'), 'recompensa del capítulo visible');

  const live = nl.nationLivePanelMarkup(nlState.loadNationLiveState(), {});
  assert.ok(!visible(live).includes('Cada grado de subida o bajada'));
  assert.ok(visible(live).includes('Efecto en partida:'), 'efecto de hoy visible');
  assert.ok(visible(live).includes('Fuente:'), 'fuente visible');

  const legend = wi.weaponFunctionLegendMarkup();
  assert.ok(!visible(legend).includes('La malla y la trazadora codifican'));
  assert.ok(visible(legend).includes('PRECISIÓN') && visible(legend).includes('CONTACTO'), 'las etiquetas de función siguen visibles');
  assert.ok(!visible(legend).includes('trazadora aguja'), 'la forma de la trazadora vive en el banner');

  for (const html of [first, intro, challenge, save, packs, story, live, legend]) {
    for (const m of html.matchAll(/class="help-tip"[^>]*>/g)) {
      assert.match(m[0], /aria-label="Ayuda: [^"]+"/);
      assert.match(m[0], /aria-expanded="false"/);
      assert.match(m[0], /aria-controls="helpBanner\d+"/);
    }
  }
});

test('HUD y flujos siguen cableados tras la limpieza', () => {
  for (const id of ['roundLabel', 'endTurnBtn', 'firstMatchHint', 'perfPanel', 'unitCard', 'weaponInfo']) {
    assert.ok(indexHtml.includes('id="' + id + '"'), id);
  }
  const wiring = fs.readFileSync(path.join(root, 'src', 'ui', 'wiring.js'), 'utf8');
  assert.match(wiring, /installHelpTips\(\)/);
  const viewer = fs.readFileSync(path.join(root, 'src', 'viewer', 'main.js'), 'utf8');
  assert.match(viewer, /installHelpTips\(\)/);
});

test('interrogación: el scroll cierra el banner fijo, salvo dentro de él', async () => {
  const { installHelpTips } = await import('../src/ui/help-tip.js');
  const { wrap, button, banner } = fakeWrap();
  const handlers = {};
  const doc = {
    activeElement: null,
    addEventListener(name, fn) { handlers[name] = fn; },
    querySelectorAll() { return [wrap]; }
  };
  installHelpTips(doc);
  handlers.click({ target: button });
  assert.equal(banner.hidden, false, 'toque fija el banner');
  banner.classList = { contains: name => name === 'help-banner' };
  handlers.scroll({ target: banner });
  assert.equal(banner.hidden, false, 'scroll dentro del banner no lo cierra');
  handlers.scroll({ target: { classList: { contains: () => false } } });
  assert.equal(banner.hidden, true, 'scroll de la página lo cierra');
  assert.equal(button.attrs['aria-expanded'], 'false');
});
