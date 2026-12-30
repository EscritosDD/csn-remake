import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ARMAS_PROPIAS, ARMAS_PROPIAS_BY_ID, ARMAS_PROPIAS_TIER_KEYS,
  armaPropiaArtInfo, armaPropiaArtPath, armasPropiasForRole
} from '../src/data/armas-propias.js';
import { ARMAS_PROPIAS_ART } from '../src/data/armas-propias-manifest.js';
import { ROLE_NAMES } from '../src/data/roles.js';
import {
  isCsnWeapon, weaponLevelGet, weaponProgressEmpty, weaponProgressInfo,
  weaponProgressLoad, weaponProgressSave, weaponXpGrant
} from '../src/game/weapon-progress.js';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

test('catálogo propio completo: 105 armas, 7 roles y 15 por rol', () => {
  assert.equal(ARMAS_PROPIAS.length, 105);
  assert.equal(new Set(ARMAS_PROPIAS.map(weapon => weapon.id)).size, 105);
  assert.deepEqual(Object.keys(ARMAS_PROPIAS_BY_ID).sort(), ARMAS_PROPIAS.map(weapon => weapon.id).sort());
  for (const role of ROLE_NAMES) {
    const weapons = armasPropiasForRole(role);
    assert.equal(weapons.length, 15, role);
    assert.equal(weapons.filter(weapon => weapon.slot === 'Principal').length, 10, role);
    assert.equal(weapons.filter(weapon => weapon.slot === 'Alternativa').length, 5, role);
  }
});

test('stats y descripciones del catálogo propio quedan en rangos sanos', () => {
  const categories = new Set([
    'Fusiles de asalto', 'Subfusiles', 'Ametralladoras', 'Francotirador',
    'Escopetas', 'Lanzacohetes', 'Lanzagranadas', 'Pistolas',
    'Cuerpo a cuerpo', 'Herramientas', 'Equipo médico'
  ]);
  for (const weapon of ARMAS_PROPIAS) {
    assert.match(weapon.id, /^csn_[a-z0-9_]+$/, weapon.id);
    assert.ok(weapon.name.length >= 3, weapon.id);
    assert.ok(categories.has(weapon.cat), weapon.id + ' ' + weapon.cat);
    assert.ok(Number.isInteger(weapon.dmg) && weapon.dmg >= 8 && weapon.dmg <= 100, weapon.id);
    assert.ok(Number.isInteger(weapon.rng) && weapon.rng >= 1 && weapon.rng <= 10, weapon.id);
    assert.ok(Number.isInteger(weapon.cost) && weapon.cost >= 1 && weapon.cost <= 5, weapon.id);
    assert.ok(weapon.desc.length >= 35 && weapon.desc.length <= 130, weapon.id);
    if (weapon.cat === 'Cuerpo a cuerpo' || weapon.cat === 'Herramientas' || weapon.cat === 'Equipo médico') {
      assert.equal(weapon.rng, 1, weapon.id);
    }
  }
  const tac50 = ARMAS_PROPIAS_BY_ID.csn_tac50_sniper;
  assert.deepEqual([tac50.dmg, tac50.rng, tac50.cost], [92, 10, 4]);
});

test('manifiesto de arte coincide con los JPG integrados', () => {
  assert.deepEqual(Object.keys(ARMAS_PROPIAS_ART).sort(), ARMAS_PROPIAS.map(weapon => weapon.id).sort());
  const expected = [];
  for (const [id, tiers] of Object.entries(ARMAS_PROPIAS_ART)) {
    assert.ok(tiers.includes('estandar'), id);
    assert.equal(new Set(tiers).size, tiers.length, id);
    for (const tier of tiers) {
      assert.ok(tier === 'estandar' || ARMAS_PROPIAS_TIER_KEYS.includes(tier), id + ' ' + tier);
      const relative = path.join('assets', 'armas-propias', id, tier + '.jpg');
      assert.ok(fs.existsSync(path.join(ROOT, relative)), relative);
      expected.push(relative.split(path.sep).join('/'));
    }
  }
  const actual = [];
  const artRoot = path.join(ROOT, 'assets', 'armas-propias');
  for (const weaponDir of fs.readdirSync(artRoot, { withFileTypes: true })) {
    if (!weaponDir.isDirectory()) continue;
    for (const file of fs.readdirSync(path.join(artRoot, weaponDir.name))) {
      actual.push('assets/armas-propias/' + weaponDir.name + '/' + file);
    }
  }
  assert.deepEqual(actual.sort(), expected.sort());
});

test('arte por peldaño usa la skin descargada y respalda a estándar', () => {
  assert.equal(ARMAS_PROPIAS_TIER_KEYS.length, 16);
  assert.equal(armaPropiaArtPath('csn_m82_barrett', 0), 'assets/armas-propias/csn_m82_barrett/star1-bronce.jpg');
  assert.equal(armaPropiaArtPath('csn_m82_barrett', 15), 'assets/armas-propias/csn_m82_barrett/suprema.jpg');
  assert.equal(armaPropiaArtPath('csn_awm_charger', 14), 'assets/armas-propias/csn_awm_charger/star5-oro.jpg');
  const partial = { csn_vss_vintorez: ['estandar', 'star1-bronce', 'suprema'] };
  assert.equal(armaPropiaArtInfo('csn_vss_vintorez', 1, partial).hasTierArt, false);
  assert.equal(armaPropiaArtPath('csn_vss_vintorez', 1, partial), 'assets/armas-propias/csn_vss_vintorez/estandar.jpg');
  assert.equal(armaPropiaArtPath('csn_vss_vintorez', 15, partial), 'assets/armas-propias/csn_vss_vintorez/suprema.jpg');
});

test('progresión acepta el catálogo y conserva el nivel heredado de la TAC-50', () => {
  assert.equal(isCsnWeapon('csn_m82_barrett'), true);
  assert.equal(isCsnWeapon('csn_katana_spy_alt'), true);
  assert.equal(weaponLevelGet('csn_tac50_sniper', { 'CSN-SR-07': 47 }), 47);
  assert.equal(weaponProgressInfo('csn_tac50_sniper', { 'CSN-SR-07': 47 }).tierIndex, 7);
  const granted = weaponXpGrant(['csn_tac50_sniper'], 24, { 'CSN-SR-07': 47 });
  assert.equal(granted.results[0].name, 'CSN-SR-07');
  assert.equal(weaponLevelGet('CSN-SR-07'), 48);
  assert.equal(weaponLevelGet('csn_tac50_sniper'), 48);
  assert.equal(weaponProgressLoad().weapons['CSN-SR-07'].tier, 7);
  weaponProgressSave(weaponProgressEmpty());
});

test('Armería de Nación presenta tarjetas propias y filtros por rol', () => {
  const arsenal = fs.readFileSync(path.join(ROOT, 'src', 'ui', 'arsenal.js'), 'utf8');
  const cardsCss = fs.readFileSync(path.join(ROOT, 'styles', 'cards.css'), 'utf8');
  assert.match(arsenal, /Armas propias/);
  assert.match(arsenal, /own-weapon-card/);
  assert.match(arsenal, /armasPropiasForRole\(role\)\.length/);
  assert.doesNotMatch(arsenal, /data-weapon-tier|data-weapon-level|own-weapon-dev/);
  assert.match(arsenal, /packPanelMarkup/);
  assert.match(arsenal, /own-weapon-collection/);
  assert.doesNotMatch(arsenal, /data-weapon-upgrade/);
  assert.doesNotMatch(arsenal, /Object\.entries\(WEAPONS\)/);
  assert.match(cardsCss, /\.own-weapon-card\.metal-soberano/);
  assert.match(cardsCss, /\.own-weapon-art img/);
  assert.match(cardsCss, /\.own-weapon-progress/);
});
