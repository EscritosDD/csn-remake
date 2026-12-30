'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.dirname(__dirname);
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const visible = html => String(html || '')
  .replace(/<span class="help-banner"[\s\S]*?<\/span>/g, '')
  .replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

async function resetProgress() {
  const progress = await import('../src/game/weapon-progress.js');
  const storage = await import('../src/core/storage.js');
  const dev = await import('../src/game/weapon-dev.js');
  progress.weaponProgressSave(progress.weaponProgressEmpty());
  storage.lsRemove(dev.WEAPON_DEV_BACKUP_KEY);
  return { progress, storage, dev };
}

test('vista previa: 16 peldaños y nivel 1-100 sin tocar la progresión guardada', async () => {
  const { progress, dev } = await resetProgress();
  const labels = [];
  for (let tier = 0; tier < 16; tier++) labels.push(dev.weaponDevTierLabel(tier));
  assert.deepEqual(labels, [
    '1★ Bronce', '1★ Plata', '1★ Oro', '2★ Bronce', '2★ Plata', '2★ Oro',
    '3★ Bronce', '3★ Plata', '3★ Oro', '4★ Bronce', '4★ Plata', '4★ Oro',
    '5★ Bronce', '5★ Plata', '5★ Oro', 'Suprema · 5★ Soberano'
  ]);
  let preview = dev.weaponDevPreviewInit('csn_awm_charger');
  assert.deepEqual(
    { tier: preview.tierIndex, level: preview.level, owned: preview.owned },
    { tier: 0, level: 1, owned: false }
  );
  preview = dev.weaponDevPreviewSet(preview, { tierDelta: 99 });
  assert.equal(preview.tierIndex, 15, 'la flecha se detiene en Suprema');
  preview = dev.weaponDevPreviewSet(preview, { tierDelta: -99, level: 500 });
  assert.equal(preview.tierIndex, 0);
  assert.equal(preview.level, 100, 'el nivel se detiene en 100');
  preview = dev.weaponDevPreviewSet(preview, { levelDelta: -500 });
  assert.equal(preview.level, 1, 'el nivel se detiene en 1');
  const view = dev.weaponDevPreviewInfo(
    dev.weaponDevPreviewSet(preview, { tierIndex: 15, level: 100 })
  );
  assert.equal(view.stars, 5);
  assert.equal(view.metal, 'soberano');
  assert.equal(view.bonus, 0.04);
  assert.equal(view.levelTitle, 'Centenaria de servicio');
  assert.equal(view.differs, true);
  const info = progress.weaponProgressInfo('csn_awm_charger');
  assert.equal(info.tierIndex, 0, 'explorar no sobrescribe el peldaño real');
  assert.equal(info.level, 1, 'explorar no sobrescribe el nivel real');
  assert.equal(info.owned, false);
  assert.equal(dev.weaponDevBackup('csn_awm_charger'), null, 'explorar no crea copia');
});

test('aplicar es explícito y reversible: restaura xp, peldaño y registro exactos', async () => {
  const { progress, dev } = await resetProgress();
  const state = progress.weaponProgressEmpty();
  state.weapons.csn_awm_charger = { xp: 37, tier: 4, owned: true };
  progress.weaponProgressSave(state);
  let preview = dev.weaponDevPreviewInit('csn_awm_charger');
  preview = dev.weaponDevPreviewSet(preview, { tierIndex: 15, level: 100 });
  const applied = dev.weaponDevApply('csn_awm_charger', preview);
  assert.equal(applied.ok, true);
  assert.equal(applied.info.tierIndex, 15);
  assert.equal(applied.info.level, 100);
  assert.equal(applied.info.owned, true);
  assert.deepEqual(dev.weaponDevBackup('csn_awm_charger').entry, { xp: 37, tier: 4, owned: true });
  const again = dev.weaponDevApply(
    'csn_awm_charger',
    dev.weaponDevPreviewSet(dev.weaponDevPreviewInit('csn_awm_charger'), { tierIndex: 3, level: 10 })
  );
  assert.equal(again.ok, true);
  assert.deepEqual(
    dev.weaponDevBackup('csn_awm_charger').entry,
    { xp: 37, tier: 4, owned: true },
    'aplicar dos veces conserva la copia del registro original'
  );
  const other = dev.weaponDevApply(
    'csn_vss_vintorez',
    dev.weaponDevPreviewSet(dev.weaponDevPreviewInit('csn_vss_vintorez'), { tierIndex: 9, level: 50 })
  );
  assert.equal(other.ok, false, 'una sola copia sin revertir');
  assert.equal(other.reason, 'backup-pending');
  assert.equal(progress.weaponProgressInfo('csn_vss_vintorez').owned, false);
  const reverted = dev.weaponDevRevert('csn_awm_charger');
  assert.equal(reverted.ok, true);
  const info = progress.weaponProgressInfo('csn_awm_charger');
  assert.equal(info.xp, 37);
  assert.equal(info.tierIndex, 4);
  assert.equal(info.owned, true);
  assert.equal(dev.weaponDevBackup('csn_awm_charger'), null);
  assert.equal(dev.weaponDevRevert('csn_awm_charger').ok, false, 'sin copia no hay reversión');
});

test('aplicar sobre un arma sin registrar la registra y revertir la desregistra', async () => {
  const { progress, dev } = await resetProgress();
  const preview = dev.weaponDevPreviewSet(
    dev.weaponDevPreviewInit('csn_katana_spy_alt'),
    { tierIndex: 8, level: 25 }
  );
  assert.equal(dev.weaponDevApply('csn_katana_spy_alt', preview).ok, true);
  let info = progress.weaponProgressInfo('csn_katana_spy_alt');
  assert.equal(info.owned, true);
  assert.equal(info.tierIndex, 8);
  assert.equal(info.level, 25);
  assert.equal(dev.weaponDevRevert('csn_katana_spy_alt').ok, true);
  info = progress.weaponProgressInfo('csn_katana_spy_alt');
  assert.equal(info.owned, false);
  assert.equal(info.tierIndex, 0);
  assert.equal(info.level, 1);
  assert.equal(info.xp, 0);
});

test('detalle grande: arte por peldaño, visor 3D solo con modelo y controles marcados', async () => {
  await resetProgress();
  const { ARMAS_PROPIAS } = await import('../src/data/armas-propias.js');
  const { ownWeaponDetailMarkup } = await import('../src/ui/weapon-detail.js');
  const { weaponDevPreviewInit, weaponDevPreviewSet } = await import('../src/game/weapon-dev.js');
  const barrett = ARMAS_PROPIAS[0];
  const detail = ownWeaponDetailMarkup(barrett);
  assert.match(detail, /Desarrollo · vista previa/);
  assert.match(detail, /data-wd-3d>Ver 3D/, 'visor 3D directo');
  assert.doesNotMatch(detail, /data-wd-3d-slot|data-card-spec=/, 'sin caja 3D incrustada');
  assert.match(detail, /<details class="own-weapon-dev has-help"><summary>/, 'desarrollo plegado');
  assert.equal((detail.match(/<option value=/g) || []).length, 16, '16 peldaños navegables');
  assert.match(detail, /16\/16 · Suprema · 5★ Soberano/);
  assert.match(detail, /data-wd-tier-step="-1"[^>]*>◀</);
  assert.match(detail, /data-wd-tier-step="1"[^>]*>▶</);
  assert.match(detail, /type="range"[^>]*min="1" max="100"/);
  assert.match(detail, /type="number"[^>]*min="1" max="100"/);
  assert.match(detail, /Aplicar a mi colección/);
  assert.match(detail, /Revertir al registro anterior/);
  assert.match(detail, /Tu registro: sin registrar · 1★ Bronce · Nv\. 1/);
  assert.match(detail, /Vista: peldaño 1 de 16 · 1★ Bronce · Nv\. 1/);
  assert.ok(detail.includes('tu nivel y tu estrella guardados no se tocan'), 'la protección se declara');
  const other = ownWeaponDetailMarkup(ARMAS_PROPIAS[1]);
  assert.doesNotMatch(other, /data-wd-3d/, 'sin modelo no hay acceso 3D');
  const preview = weaponDevPreviewSet(weaponDevPreviewInit('csn_awm_charger'), { tierIndex: 14, level: 75 });
  const explored = ownWeaponDetailMarkup(ARMAS_PROPIAS[1], preview);
  assert.match(explored, /assets\/armas-propias\/csn_awm_charger\/star5-oro\.jpg/, 'el arte 2D sigue al peldaño');
  assert.match(explored, /Vista: peldaño 15 de 16 · 5★ Oro · Nv\. 75/);
  assert.match(explored, /Tu registro: sin registrar · 1★ Bronce · Nv\. 1/, 'el registro real sigue a la vista');
});

test('colección escaneable: decisión visible y explicación tras la interrogación', async () => {
  await resetProgress();
  const { ARMAS_PROPIAS } = await import('../src/data/armas-propias.js');
  const { ownWeaponCardMarkup, ownWeaponCollectionMarkup } = await import('../src/ui/arsenal.js');
  const { weaponFunctionLegendMarkup } = await import('../src/ui/weapon-identity-ui.js');
  const { packPanelMarkup } = await import('../src/ui/pack-opening.js');
  const weapon = ARMAS_PROPIAS[1];
  const card = ownWeaponCardMarkup(weapon);
  const seen = visible(card);
  for (const kept of [weapon.name, '1★ Bronce', String(weapon.dmg), 'Daño', 'Alcance', 'Coste', 'Ver ficha']) {
    assert.ok(seen.includes(kept), 'decisión visible en tarjeta: ' + kept);
  }
  assert.doesNotMatch(seen, /Equipar|Sin registrar|Tu registro: Nv/);
  assert.ok(!seen.includes(weapon.desc), 'la descripción vive en el banner');
  const { ownWeaponDetailMarkup } = await import('../src/ui/weapon-detail.js');
  assert.ok(ownWeaponDetailMarkup(weapon).includes(weapon.desc), 'la descripción queda en la ficha');
  assert.doesNotMatch(card, /data-wd-|own-weapon-dev|◀|▶/, 'sin controles de desarrollo en la tarjeta');
  assert.ok(seen.length < 170, 'tarjeta sobria: ' + seen.length + ' caracteres visibles');
  const collection = ownWeaponCollectionMarkup({
    roles: [{ role: 'Francotirador', owned: 14, total: 15, maxed: 0 }]
  });
  assert.ok(visible(collection).includes('14/15'));
  assert.ok(!visible(collection).includes('Rol más cerca'), 'la proximidad vive en el banner');
  assert.ok(collection.includes('Rol más cerca de completarse: Francotirador'));
  const legend = weaponFunctionLegendMarkup();
  assert.ok(visible(legend).length < 130, 'leyenda sobria: ' + visible(legend).length);
  const packs = packPanelMarkup();
  assert.ok(visible(packs).includes('Probabilidades de cada tecnología'));
  assert.match(visible(packs), /75,00 %/);
  assert.ok(visible(packs).length < 520, 'paquetes sobrios: ' + visible(packs).length);
  assert.ok(!visible(packs).includes('Sin compra posible'));
  assert.ok(packs.includes('Sin compra posible'), 'la mecánica vive en el banner');
});

test('norma UX del detalle y registro de módulos nuevos', () => {
  const css = read('styles/cards.css');
  assert.match(css, /\.own-weapon-dev-step\{width:56px;height:56px/);
  assert.match(css, /\.own-weapon-dev-select\{[^}]*min-height:56px[^}]*font-size:18px/);
  assert.match(css, /\.own-weapon-dev-number\{[^}]*min-height:56px[^}]*font-size:18px/);
  assert.match(css, /\.own-weapon-dev-range\{[^}]*height:56px/);
  assert.match(css, /\.own-weapon-dev\{[^}]*font-size:18px/);
  assert.match(css, /\.own-weapon-dev-actions \.btn\{min-height:56px/);
  assert.match(css, /\.modal-box:has\(\.own-weapon-detail\)\{max-width:880px/);
  for (const registry of ['bench/rules.test.js', 'bench/harness.js']) {
    assert.ok(read(registry).includes("'ui/weapon-detail'"), registry + ' sin weapon-detail');
    assert.ok(read(registry).includes("'game/weapon-dev'"), registry + ' sin weapon-dev');
  }
  const pkg = JSON.parse(read('package.json'));
  assert.ok(pkg.scripts.test.includes('bench/weapon-dev.test.js'), 'gate incluye weapon-dev');
});
