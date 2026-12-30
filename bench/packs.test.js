import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ARMAS_PROPIAS } from '../src/data/armas-propias.js';
import {
  PACK_PITY_LIMIT, PACK_TYPES, packAwardForMatch, packCounts, packDrawWeapon,
  packGrant, packOdds, packOpen, packResolveChoice, weaponCollectionSummary,
  weaponProgressEmpty, weaponProgressInfo, weaponProgressSave
} from '../src/game/weapon-progress.js';
import { packOddsMarkup, packPanelMarkup, packRevealMarkup } from '../src/ui/pack-opening.js';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const seq = values => {
  let i = 0;
  return () => values[Math.min(i++, values.length - 1)];
};
const stateWith = (weapons, packs, meta) => Object.assign(weaponProgressEmpty(), {
  weapons: weapons || {},
  packs: packs || { academia: 0, guerra: 0 },
  meta: Object.assign(weaponProgressEmpty().meta, meta || {})
});

test('probabilidades declaradas suman lo que dicen en ambos paquetes', () => {
  for (const type of Object.keys(PACK_TYPES)) {
    const odds = packOdds(type);
    assert.equal(odds.roles.length, 7);
    assert.ok(Math.abs(odds.roles.reduce((sum, r) => sum + r.chance, 0) - 1) < 1e-12);
    assert.ok(Math.abs(odds.principal + odds.alternativa - 1) < 1e-12);
    const total = 70 * odds.perPrincipalWeapon + 35 * odds.perAlternativaWeapon;
    assert.ok(Math.abs(total - 1) < 1e-12, type + ' suma ' + total);
  }
  assert.equal(packOdds('academia').principal, 0.75);
  assert.equal(packOdds('academia').draws, 1);
  assert.equal(packOdds('guerra').alternativa, 0.40);
  assert.equal(packOdds('guerra').draws, 2);
  assert.equal(packOdds('inventado'), null);
});

test('el sorteo respeta las probabilidades declaradas por rol y rareza', () => {
  let seed = 123456789;
  const rng = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  const empty = weaponProgressEmpty();
  const roles = {};
  let principal = 0;
  const draws = 70000;
  for (let i = 0; i < draws; i++) {
    const { weapon } = packDrawWeapon('academia', rng, empty);
    roles[weapon.role] = (roles[weapon.role] || 0) + 1;
    if (weapon.slot === 'Principal') principal++;
  }
  assert.ok(Math.abs(principal / draws - 0.75) < 0.01, 'principal ' + principal / draws);
  for (const role of Object.keys(roles)) {
    assert.ok(Math.abs(roles[role] / draws - 1 / 7) < 0.01, role + ' ' + roles[role] / draws);
  }
});

test('fuentes de paquetes: victoria, Guerra y racha diaria con hito de 7 días', () => {
  const base = { nationWorld: true, opp: 'ia', mode: 'baliza', winner: 'A', day: '2026-12-30' };
  let award = packAwardForMatch(base, weaponProgressEmpty());
  assert.deepEqual(award.awards.map(a => a.type + ':' + a.source), ['academia:racha', 'academia:victoria']);
  assert.equal(award.streak, 1);
  award = packAwardForMatch(base, award.state);
  assert.deepEqual(award.awards.map(a => a.source), ['victoria']);
  award = packAwardForMatch(Object.assign({}, base, { winner: 'B', day: '2026-12-31' }), award.state);
  assert.deepEqual(award.awards.map(a => a.source), ['racha']);
  assert.equal(award.streak, 2);
  const guerra = packAwardForMatch(
    Object.assign({}, base, { mode: 'guerra', day: '2027-01-01' }), award.state);
  assert.deepEqual(guerra.awards.map(a => a.type + ':' + a.source), ['academia:racha', 'guerra:guerra']);
  let streakState = weaponProgressEmpty();
  let last = null;
  for (let day = 1; day <= 7; day++) {
    last = packAwardForMatch(
      { nationWorld: true, opp: 'ia', mode: 'eliminacion', winner: 'B', day: '2027-02-0' + day },
      streakState);
    streakState = last.state;
  }
  assert.equal(last.streak, 7);
  assert.deepEqual(last.awards.map(a => a.type + ':' + a.source), ['academia:racha', 'guerra:racha-7']);
  const gap = packAwardForMatch(
    { nationWorld: true, opp: 'ia', mode: 'eliminacion', winner: 'B', day: '2027-02-20' }, streakState);
  assert.equal(gap.streak, 1);
  for (const bad of [
    { nationWorld: false, opp: 'ia', mode: 'baliza', winner: 'A' },
    { nationWorld: true, opp: 'local', mode: 'baliza', winner: 'A' },
    { nationWorld: true, opp: 'ia', mode: 'campana', winner: 'A' },
    { nationWorld: true, opp: 'ia', mode: 'tutorial', winner: 'A' }
  ]) {
    const denied = packAwardForMatch(Object.assign({ day: '2027-03-01' }, bad), weaponProgressEmpty());
    assert.equal(denied.eligible, false);
    assert.deepEqual(denied.awards, []);
  }
  weaponProgressSave(weaponProgressEmpty());
});

test('abrir registra arma nueva y la duplicada eleva metal y estrella', () => {
  const granted = packGrant('academia', 'victoria', weaponProgressEmpty());
  assert.equal(granted.packs.academia, 1);
  const opened = packOpen('academia', { state: granted.state, rng: seq([0, 0, 0]) });
  assert.equal(opened.ok, true);
  assert.equal(opened.results[0].weaponId, 'csn_m82_barrett');
  assert.equal(opened.results[0].kind, 'nueva');
  assert.equal(weaponProgressInfo('csn_m82_barrett', opened.state).owned, true);
  assert.equal(opened.packs.academia, 0);
  const dupState = stateWith(
    { csn_m82_barrett: { xp: 0, tier: 2, owned: true } }, { academia: 1, guerra: 0 });
  const dup = packOpen('academia', { state: dupState, rng: seq([0, 0, 0]) });
  assert.equal(dup.results[0].kind, 'duplicada');
  assert.equal(dup.results[0].tierBefore, 2);
  assert.equal(dup.results[0].tierAfter, 3);
  assert.equal(dup.results[0].starsBefore, 1);
  assert.equal(dup.results[0].starsAfter, 2);
  assert.equal(dup.results[0].starUp, true);
  assert.equal(dup.state.meta.pity, 1);
  const empty = packOpen('guerra', { state: dup.state, rng: seq([0]) });
  assert.equal(empty.ok, false);
  assert.equal(empty.reason, 'empty');
  weaponProgressSave(weaponProgressEmpty());
});

test('paquete de Guerra trae dos tecnologías y la segunda ve a la primera', () => {
  const state = stateWith({}, { academia: 0, guerra: 1 });
  const opened = packOpen('guerra', { state, rng: seq([0, 0, 0, 0, 0, 0]) });
  assert.equal(opened.results.length, 2);
  assert.equal(opened.results[0].kind, 'nueva');
  assert.equal(opened.results[1].kind, 'duplicada');
  assert.equal(opened.results[1].tierAfter, 1);
  weaponProgressSave(weaponProgressEmpty());
});

test('garantía anti frustración: la décima tecnología sin arma nueva es nueva', () => {
  const weapons = {};
  for (const weapon of ARMAS_PROPIAS) {
    if (weapon.id !== 'csn_katana_spy_alt') {
      weapons[weapon.progressKey] = { xp: 0, tier: 0, owned: true };
    }
  }
  const state = stateWith(weapons, { academia: 1, guerra: 0 }, { pity: PACK_PITY_LIMIT - 1 });
  const opened = packOpen('academia', { state, rng: seq([0, 0, 0]) });
  assert.equal(opened.results[0].weaponId, 'csn_katana_spy_alt');
  assert.equal(opened.results[0].kind, 'nueva');
  assert.equal(opened.results[0].pityDraw, true);
  assert.equal(opened.state.meta.pity, 0);
  assert.equal(weaponCollectionSummary(opened.state).owned, 105);
  weaponProgressSave(weaponProgressEmpty());
});

test('duplicada de arma al máximo: elección entre tres del mismo rol sin perderla', () => {
  const state = stateWith(
    { csn_m82_barrett: { xp: 0, tier: 15, owned: true } }, { academia: 1, guerra: 0 });
  const opened = packOpen('academia', { state, rng: seq([0, 0, 0, 0, 0, 0]) });
  assert.equal(opened.status, 'choice');
  assert.equal(opened.pending.from, 'csn_m82_barrett');
  assert.equal(opened.pending.options.length, 3);
  for (const id of opened.pending.options) {
    assert.equal(ARMAS_PROPIAS.find(w => w.id === id).role, 'Francotirador');
    assert.notEqual(id, 'csn_m82_barrett');
  }
  const blocked = packOpen('academia', { state: opened.state, rng: seq([0]) });
  assert.equal(blocked.ok, false);
  assert.equal(blocked.reason, 'pending-choice');
  const invalid = packResolveChoice('csn_katana_spy_alt', { state: opened.state });
  assert.equal(invalid.ok, false);
  assert.equal(invalid.reason, 'invalid-choice');
  const resolved = packResolveChoice(opened.pending.options[0], { state: opened.state, rng: seq([0]) });
  assert.equal(resolved.ok, true);
  assert.equal(resolved.status, 'done');
  assert.equal(resolved.results[0].convertedFrom, 'csn_m82_barrett');
  assert.equal(resolved.results[0].kind, 'nueva');
  assert.equal(resolved.state.pending, null);
  weaponProgressSave(weaponProgressEmpty());
});

test('colección entera al máximo: la tecnología se convierte en turnos de servicio', () => {
  const weapons = {};
  for (const weapon of ARMAS_PROPIAS) {
    weapons[weapon.progressKey] = { xp: 0, tier: 15, owned: true };
  }
  const state = stateWith(weapons, { academia: 1, guerra: 0 });
  const opened = packOpen('academia', { state, rng: seq([0, 0, 0]) });
  assert.equal(opened.status, 'done');
  assert.equal(opened.results[0].kind, 'maxima-xp');
  assert.equal(weaponProgressInfo('csn_m82_barrett', opened.state).xp, 25);
  assert.equal(packCounts(opened.state).total, 0);
  weaponProgressSave(weaponProgressEmpty());
});

test('presentación: probabilidades visibles, desarrollo fuera de la colección y norma UX', () => {
  weaponProgressSave(stateWith({}, { academia: 2, guerra: 1 }, { streak: 3, pity: 4 }));
  const panel = packPanelMarkup();
  assert.match(panel, /Probabilidades de cada tecnología/);
  assert.match(panel, /75,00 %/);
  assert.match(panel, /40,00 %/);
  assert.match(panel, /data-pack-open="academia"/);
  assert.match(panel, /Disponibles: <b>2<\/b>/);
  assert.match(packOddsMarkup('guerra'), /cada arma alternativa, 1,14 %/);
  const reveal = packRevealMarkup({
    weaponId: 'csn_m82_barrett', name: 'M82 Barrett', role: 'Francotirador',
    slot: 'Principal', cat: 'Francotirador', kind: 'duplicada',
    tierBefore: 2, tierAfter: 3, starsBefore: 1, starsAfter: 2,
    metalBefore: 'oro', metalAfter: 'bronce',
    tierLabelBefore: '1★ Oro', tierLabelAfter: '2★ Bronce', starUp: true
  }, 0, 1);
  assert.match(reveal, /Antes · 1★ Oro/);
  assert.match(reveal, /Después · 2★ Bronce/);
  assert.match(reveal, /Siguiente paso/);
  const arsenal = fs.readFileSync(path.join(ROOT, 'src', 'ui', 'arsenal.js'), 'utf8');
  assert.doesNotMatch(arsenal, /data-weapon-tier|data-weapon-level|own-weapon-dev|◀|▶/);
  const team = fs.readFileSync(path.join(ROOT, 'src', 'ui', 'nation-team.js'), 'utf8');
  assert.match(team, /packPanelMarkup\(\)/);
  assert.match(arsenal, /own-collection/);
  const opening = fs.readFileSync(path.join(ROOT, 'src', 'ui', 'pack-opening.js'), 'utf8');
  assert.match(opening, /pack-seal/);
  assert.match(opening, /Señal del sobre/);
  assert.doesNotMatch(opening, /setTimeout/);
  const css = fs.readFileSync(path.join(ROOT, 'styles', 'cards.css'), 'utf8');
  assert.match(css, /\.pack-panel\{[^}]*font-size:18px/);
  assert.match(css, /\.pack-main-btn\{min-height:56px/);
  assert.match(css, /\.pack-choice\{[^}]*min-height:48px/);
  assert.match(css, /prefers-reduced-motion:reduce\)\{\.pack-ritual\{animation:none\}/);
  weaponProgressSave(weaponProgressEmpty());
});
