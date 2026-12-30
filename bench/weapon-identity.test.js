import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ARMAS_PROPIAS } from '../src/data/armas-propias.js';
import {
  WEAPON_FUNCTIONS, WEAPON_RARITY_FRAME, WEAPON_SIGNATURES,
  editorialCutDecision, editorialCutEnabled, setEditorialCutEnabled,
  weaponFunctionForCat, weaponFunctionForWeapon, weaponRarityFrame,
  weaponSignatureForCat, weaponSignatureForWeapon
} from '../src/data/weapon-identity.js';
import { nationGunFunctionAccent } from '../src/render3d/nation-gun.js';
import { weaponFunctionLegendMarkup, weaponFunctionTagMarkup, weaponCutMarkup, showWeaponCut } from '../src/ui/weapon-identity-ui.js';
import { packRevealMarkup } from '../src/ui/pack-opening.js';
import { squadCardMarkup } from '../src/ui/setup-preview.js';
import { WEAPONS } from '../src/data/weapons.js';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');

function contrast(hex, bg) {
  const lum = h => {
    const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255)
      .map(v => v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };
  const [a, b] = [lum(hex), lum(bg)].sort((x, y) => y - x);
  return (a + 0.05) / (b + 0.05);
}

test('leyenda de función: ocho funciones, color legible y segunda señal siempre', () => {
  assert.equal(WEAPON_FUNCTIONS.length, 8);
  assert.equal(new Set(WEAPON_FUNCTIONS.map(fn => fn.color)).size, 8);
  assert.equal(new Set(WEAPON_FUNCTIONS.map(fn => fn.shape)).size, 8);
  assert.equal(new Set(WEAPON_FUNCTIONS.map(fn => fn.tag)).size, 8);
  for (const fn of WEAPON_FUNCTIONS) {
    assert.ok(contrast(fn.color, '#14160f') >= 4.5, fn.id + ' contraste ' + contrast(fn.color, '#14160f').toFixed(2));
    assert.ok(fn.label && fn.tag && fn.shapeLabel, fn.id + ' sin segunda señal');
    for (const cat of fn.cats) assert.equal(weaponFunctionForCat(cat).id, fn.id, cat);
  }
  for (const weapon of ARMAS_PROPIAS) {
    const fn = weaponFunctionForWeapon(weapon.id);
    assert.ok(fn, weapon.id);
    assert.ok(fn.cats.includes(weapon.cat), weapon.id + ' ' + weapon.cat);
  }
  const legend = weaponFunctionLegendMarkup();
  assert.match(legend, /Función, no rareza/);
  for (const fn of WEAPON_FUNCTIONS) {
    assert.match(legend, new RegExp('data-fn="' + fn.id + '"'));
    assert.ok(legend.includes(fn.tag) && legend.includes(fn.shapeLabel), fn.id);
  }
});

test('tres clases de prueba: cerrojo, automática y área se leen y se sienten distintas', () => {
  const bolt = weaponSignatureForWeapon('csn_awm_charger');
  const auto = weaponSignatureForWeapon('csn_m249_saw');
  const area = weaponSignatureForWeapon('csn_milkor_mgl');
  assert.equal(weaponFunctionForWeapon('csn_awm_charger').id, 'precision');
  assert.equal(weaponFunctionForWeapon('csn_m249_saw').id, 'supresion');
  assert.equal(weaponFunctionForWeapon('csn_milkor_mgl').id, 'area');
  assert.equal(bolt.count, 1);
  assert.ok(bolt.thickness < auto.thickness && bolt.length > auto.length);
  assert.ok(bolt.holdMs > auto.holdMs && bolt.recoil > auto.recoil);
  assert.ok(auto.count >= 5 && auto.staggerMs > 0 && auto.arc === 0);
  assert.ok(area.arc > 0.8 && area.lifeMs > bolt.lifeMs && area.thickness > auto.thickness);
  assert.equal(new Set([bolt.envelope, auto.envelope, area.envelope]).size, 3);
  assert.ok(bolt.crackFreq > auto.crackFreq && auto.crackFreq > area.crackFreq);
});

test('firmas por clase distintas y medibles en las nueve categorías', () => {
  const cats = Object.keys(WEAPON_SIGNATURES);
  assert.deepEqual(cats.sort(), [
    'Ametralladoras', 'Cuerpo a cuerpo', 'Escopetas', 'Francotirador',
    'Fusiles de asalto', 'Lanzacohetes', 'Lanzagranadas', 'Pistolas', 'Subfusiles'
  ]);
  const tuples = cats.map(cat => {
    const sig = weaponSignatureForCat(cat);
    for (const key of ['count', 'lifeMs', 'thickness', 'length', 'holdMs', 'recoil', 'crackFreq', 'crackDur', 'tailDur']) {
      assert.ok(Number.isFinite(sig[key]) && sig[key] > 0, cat + ' ' + key);
    }
    return [sig.count, sig.staggerMs, sig.lifeMs, sig.thickness, sig.arc, sig.spread, sig.holdMs, sig.recoil, sig.envelope].join('|');
  });
  assert.equal(new Set(tuples).size, 9);
  for (const weapon of ARMAS_PROPIAS) assert.ok(weaponSignatureForWeapon(weapon.id), weapon.id);
  assert.equal(weaponSignatureForWeapon('M4A1'), null);
  assert.equal(weaponFunctionForWeapon('M4A1'), null);
});

test('rareza fuera de la malla: el acento depende de la función y no del metal', () => {
  for (const metal of ['bronce', 'plata', 'oro', 'soberano']) {
    const accent = nationGunFunctionAccent({ weapon: 'csn_awm_charger', weaponMetal: metal, weaponTier: 15 });
    assert.equal(accent.fn, 'precision');
    assert.equal(accent.color, weaponFunctionForWeapon('csn_awm_charger').color);
  }
  assert.equal(nationGunFunctionAccent({ weapon: 'M4A1', weaponMetal: 'oro' }), null);
  const nationGun = read('src/render3d/nation-gun.js');
  const gun = read('src/render3d/gun.js');
  for (const src of [nationGun, gun]) {
    assert.doesNotMatch(src, /weaponMetal|TierTint|TIER_TINT/);
    assert.match(src, /weaponFunctionForWeapon/);
  }
  assert.doesNotMatch(read('src/data/nation-weapons.js'), /TIER_TINT|nationWeaponTierTint/);
});

test('rareza dentro del marco: metal, ancho y estilo en tarjetas y recompensa', () => {
  assert.deepEqual(Object.keys(WEAPON_RARITY_FRAME).sort(), ['bronce', 'oro', 'plata', 'soberano']);
  const widths = ['bronce', 'plata', 'oro', 'soberano'].map(metal => weaponRarityFrame(metal).frameWidth);
  assert.deepEqual(widths, [1, 2, 3, 4]);
  const arsenal = read('src/ui/arsenal.js');
  assert.match(arsenal, /own-weapon-card metal-/);
  assert.match(arsenal, /weaponFunctionLegendMarkup\(\)/);
  assert.match(arsenal, /weaponFunctionTagMarkup\(weapon\.id\)/);
  const reveal = packRevealMarkup({
    weaponId: 'csn_m82_barrett', name: 'Antimaterial Barrett M82-Air', role: 'Francotirador',
    slot: 'Principal', cat: 'Francotirador', kind: 'nueva', tierBefore: 14, tierAfter: 15,
    tierLabelBefore: '5★ Oro', tierLabelAfter: '5★ Soberano', metalAfter: 'soberano', pityDraw: false
  }, 0, 1);
  assert.match(reveal, /pack-reveal metal-soberano/);
  assert.match(reveal, /weapon-fn-tag" data-fn="precision"/);
  assert.match(reveal, /PRECISIÓN/);
  const card = squadCardMarkup({
    team: 'A', i: 0, role: 'Francotirador', weapon: 'csn_m82_barrett',
    ROLES: { Francotirador: { body: 'ligero', weapons: [] } },
    BODIES: { ligero: { name: 'Ligero', hp: 200, energy: 12, moveCost: 1 } },
    WEAPONS, portraitURL: () => '', weaponURL: () => null
  });
  assert.match(card, /weapon-fn-tag" data-fn="precision"/);
  assert.match(weaponFunctionTagMarkup('csn_spas12_engineer'), /data-fn="dispersion"[^>]*title="Dispersión · abanico de perdigones"[\s\S]*>DISPERSIÓN<\/span>/);
  assert.equal(weaponFunctionTagMarkup('M4A1'), '');
});

test('corte editorial: baja decisiva o suprema, desactivable y con movimiento reducido', () => {
  const base = { nationWeapon: true, tierIndex: 3, kill: false, enabled: true, reducedMotion: false };
  assert.deepEqual(editorialCutDecision(base), { show: false, reason: 'sin-baja-ni-suprema', durationMs: 0 });
  assert.equal(editorialCutDecision({ ...base, kill: true }).reason, 'baja-decisiva');
  assert.equal(editorialCutDecision({ ...base, tierIndex: 15 }).reason, 'suprema');
  assert.equal(editorialCutDecision({ ...base, tierIndex: 15, kill: true }).durationMs, 500);
  assert.equal(editorialCutDecision({ ...base, kill: true, enabled: false }).show, false);
  assert.equal(editorialCutDecision({ ...base, kill: true, reducedMotion: true }).show, false);
  assert.equal(editorialCutDecision({ ...base, kill: true, nationWeapon: false }).show, false);
  setEditorialCutEnabled(false);
  assert.equal(editorialCutEnabled(), false);
  assert.equal(showWeaponCut({ weaponId: 'csn_m82_barrett', tierIndex: 15, kill: true }).show, false);
  setEditorialCutEnabled(true);
  assert.equal(editorialCutEnabled(), true);
  assert.equal(showWeaponCut({ weaponId: 'csn_m82_barrett', tierIndex: 15, kill: false, reducedMotion: true }).show, false);
  const markup = weaponCutMarkup('csn_m82_barrett', 15, 'suprema');
  assert.match(markup, /Antimaterial Barrett M82-Air/);
  assert.match(markup, /metal-soberano/);
  assert.match(markup, /assets\/armas-propias\/csn_m82_barrett\//);
  assert.match(read('index.html'), /id="cutBtn"/);
  assert.match(read('styles/game.css'), /prefers-reduced-motion:reduce\)\{\.weapon-cut/);
  assert.match(read('styles/game.css'), /\.weapon-cut\{[^}]*pointer-events:none/);
});

test('el mundo original no cambia: sin firma, sin corte y con su sonido', () => {
  const fx = read('src/render3d/fx-arcade.js');
  assert.match(fx, /if\(!sig\|\|!fn\)\{/);
  assert.match(fx, /SELECT_LIME_HEX/);
  const sound = read('src/audio/sound.js');
  assert.match(sound, /if\(isNationWeaponId\(weaponName\)\|\|isNationWorld\(\)\)return auNationWeapon/);
  assert.match(sound, /weaponSfxFile\(cat,weaponName\)/);
  const combat = read('src/game/combat.js');
  assert.match(combat, /isNationWorld\(\)&&isNationWeaponId\(weaponName\)/);
  assert.equal(showWeaponCut({ weaponId: 'Barrett M82', tierIndex: 15, kill: true }).show, false);
  const clips = read('src/render3d/clips.js');
  assert.match(clips, /fx3Shot\(shooter,target,cat,shooter\._shootW\)/);
  assert.match(clips, /sig\?sig\.recoil:1/);
});
