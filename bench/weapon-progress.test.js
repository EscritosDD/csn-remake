import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STAR_DMG_STEP, WEAPON_LEVEL_MILESTONES, WEAPON_PROGRESS_KEY,
  WEAPON_PROGRESS_LEGACY_KEY, WEAPON_XP_MATCH_CAP, isCsnWeapon,
  weaponCreditActiveTurn, weaponLegacyTierForLevel, weaponLevelForXp,
  weaponLevelGet, weaponLevelTitle, weaponMetalForTier, weaponProgressEmpty,
  weaponProgressInfo, weaponProgressLoad, weaponProgressParse,
  weaponProgressSave, weaponStarBonusForTier, weaponStarBonusForUnit,
  weaponStarsForTier, weaponTierLabel, weaponXpForLevel, weaponXpGrant
} from '../src/game/weapon-progress.js';
import { lsGet, lsRemove, lsSet } from '../src/core/storage.js';

const CSN = 'CSN-SR-07';

test('peldaños de estrella y metal: el metal subdivide la estrella en 16 peldaños', () => {
  const bordes = [
    [0, 1, 'bronce'], [2, 1, 'oro'], [3, 2, 'bronce'], [5, 2, 'oro'],
    [6, 3, 'bronce'], [8, 3, 'oro'], [9, 4, 'bronce'], [11, 4, 'oro'],
    [12, 5, 'bronce'], [14, 5, 'oro'], [15, 5, 'soberano']
  ];
  for (const [tier, stars, metal] of bordes) {
    assert.equal(weaponStarsForTier(tier), stars, 'estrellas peldaño ' + tier);
    assert.equal(weaponMetalForTier(tier), metal, 'metal peldaño ' + tier);
  }
  assert.equal(weaponTierLabel(7), '3★ Plata');
  assert.equal(weaponTierLabel(15), '5★ Soberano');
  assert.equal(weaponTierLabel(99), '5★ Soberano');
  assert.equal(weaponTierLabel(-2), '1★ Bronce');
});

test('bonus de daño por estrella con techo en 5★ y Soberano sin poder extra', () => {
  assert.equal(STAR_DMG_STEP, 0.01);
  assert.equal(weaponStarBonusForTier(0), 0);
  assert.equal(weaponStarBonusForTier(2), 0);
  assert.equal(weaponStarBonusForTier(3), 0.01);
  assert.equal(weaponStarBonusForTier(6), 0.02);
  assert.equal(weaponStarBonusForTier(9), 0.03);
  assert.equal(weaponStarBonusForTier(12), 0.04);
  assert.equal(weaponStarBonusForTier(15), 0.04);
});

test('nivel y estrella desacoplados: prestigio sin bonus y bonus sin nivel', () => {
  const veterana = { v: 2, weapons: { [CSN]: { xp: weaponXpForLevel(100), tier: 0, owned: true } } };
  const infoVeterana = weaponProgressInfo(CSN, veterana);
  assert.equal(infoVeterana.level, 100);
  assert.equal(infoVeterana.stars, 1);
  assert.equal(infoVeterana.bonus, 0);
  const estrellada = { v: 2, weapons: { [CSN]: { xp: 0, tier: 12, owned: true } } };
  const infoEstrellada = weaponProgressInfo(CSN, estrellada);
  assert.equal(infoEstrellada.level, 1);
  assert.equal(infoEstrellada.stars, 5);
  assert.equal(infoEstrellada.bonus, 0.04);
  assert.equal(infoEstrellada.label, '5★ Bronce · Nv. 1');
});

test('curva de nivel 1-100 por turnos de servicio con hitos visibles', () => {
  assert.equal(weaponXpForLevel(1), 0);
  assert.equal(weaponXpForLevel(2), 4);
  assert.equal(weaponXpForLevel(10), 54);
  assert.equal(weaponXpForLevel(25), 223);
  assert.equal(weaponXpForLevel(50), 724);
  assert.equal(weaponXpForLevel(75), 1501);
  assert.equal(weaponXpForLevel(100), 2552);
  for (let level = 1; level < 100; level++) {
    assert.ok(weaponXpForLevel(level + 1) > weaponXpForLevel(level), 'curva creciente en ' + level);
    assert.equal(weaponLevelForXp(weaponXpForLevel(level)), level);
    assert.equal(weaponLevelForXp(weaponXpForLevel(level + 1) - 1), level);
  }
  assert.equal(weaponLevelForXp(999999), 100);
  assert.deepEqual(WEAPON_LEVEL_MILESTONES.map(m => m.level), [1, 10, 25, 50, 75, 100]);
  assert.equal(weaponLevelTitle(1), 'Dotación de academia');
  assert.equal(weaponLevelTitle(24), 'Veterana de academia');
  assert.equal(weaponLevelTitle(25), 'Curtida en campaña');
  assert.equal(weaponLevelTitle(100), 'Centenaria de servicio');
  const info = weaponProgressInfo(CSN, { v: 2, weapons: { [CSN]: { xp: 50, tier: 0, owned: false } } });
  assert.equal(info.level, 9);
  assert.equal(info.xpToNext, 4);
  assert.equal(info.nextMilestone.level, 10);
});

test('migración del guardado v1: nivel guardado conserva nivel, peldaño y bonus equivalentes', () => {
  const casos = [
    [1, 0, false, 0], [19, 2, true, 0], [20, 3, true, 0.01],
    [47, 7, true, 0.02], [80, 12, true, 0.04], [100, 15, true, 0.04]
  ];
  for (const [level, tier, owned, bonus] of casos) {
    assert.equal(weaponLegacyTierForLevel(level), tier, 'peldaño heredado nv.' + level);
    const info = weaponProgressInfo(CSN, { [CSN]: level });
    assert.equal(info.level, level, 'nivel migrado ' + level);
    assert.equal(info.tierIndex, tier, 'peldaño migrado nv.' + level);
    assert.equal(info.owned, owned, 'registro migrado nv.' + level);
    assert.equal(info.bonus, bonus, 'bonus migrado nv.' + level);
  }
  const parsed = weaponProgressParse(JSON.stringify({ [CSN]: 250, 'Arma Futura': 33, Otra: 0, Rota: 'abc' }));
  assert.equal(parsed.weapons[CSN].tier, 15);
  assert.equal(parsed.weapons['Arma Futura'].xp, weaponXpForLevel(33));
  assert.equal(parsed.weapons.Otra.owned, false);
  assert.ok(!('Rota' in parsed.weapons));
});

test('carga migra v1 a v2 sin borrar el guardado antiguo y parsea corrupción', () => {
  lsRemove(WEAPON_PROGRESS_KEY);
  lsSet(WEAPON_PROGRESS_LEGACY_KEY, JSON.stringify({ [CSN]: 47 }));
  const loaded = weaponProgressLoad();
  assert.equal(loaded.weapons[CSN].tier, 7);
  assert.equal(weaponLevelGet(CSN), 47);
  assert.ok(lsGet(WEAPON_PROGRESS_KEY).includes('"v":2'));
  assert.equal(lsGet(WEAPON_PROGRESS_LEGACY_KEY), JSON.stringify({ [CSN]: 47 }));
  assert.deepEqual(weaponProgressParse('{roto'), weaponProgressEmpty());
  assert.deepEqual(weaponProgressParse('[]'), weaponProgressEmpty());
  assert.deepEqual(weaponProgressParse(''), weaponProgressEmpty());
  assert.deepEqual(weaponProgressParse(null), weaponProgressEmpty());
  weaponProgressSave(weaponProgressEmpty());
  lsRemove(WEAPON_PROGRESS_LEGACY_KEY);
});

test('xp por turnos activos: solo escuadra propia, contra IA y sin farmeo pasivo', () => {
  const gate = { nationWorld: true, mode: 'baliza', opp: 'ia', counts: {} };
  const units = [
    { team: 'A', weapon: 'csn_m82_barrett', movedThisTurn: true },
    { team: 'A', weapon: 'csn_mp7_stealth', energy: 10, _wpEnergyStart: 10 },
    { team: 'A', weapon: 'csn_m82_barrett', hasShot: true },
    { team: 'B', weapon: 'csn_katana_spy_alt', movedThisTurn: true },
    { team: 'A', weapon: 'M4A1', movedThisTurn: true },
    { team: 'A', weapon: 'csn_tac50_sniper', energy: 6, _wpEnergyStart: 10 }
  ];
  const credited = weaponCreditActiveTurn(units, gate, weaponProgressEmpty());
  assert.deepEqual(credited.credited.sort(), ['CSN-SR-07', 'csn_m82_barrett']);
  assert.equal(weaponProgressInfo('csn_m82_barrett', credited.state).xp, 1);
  assert.equal(weaponProgressInfo('csn_mp7_stealth', credited.state).xp, 0);
  for (const bad of [
    { nationWorld: false, mode: 'baliza', opp: 'ia' },
    { nationWorld: true, mode: 'campana', opp: 'ia' },
    { nationWorld: true, mode: 'tutorial', opp: 'ia' },
    { nationWorld: true, mode: 'baliza', opp: 'local' }
  ]) {
    assert.deepEqual(weaponCreditActiveTurn(units, Object.assign({ counts: {} }, bad), weaponProgressEmpty()).credited, []);
  }
  const guerra = weaponCreditActiveTurn(units,
    { nationWorld: true, mode: 'guerra', opp: 'ia', counts: {} }, weaponProgressEmpty());
  assert.equal(guerra.credited.length, 2);
  const counts = { csn_m82_barrett: WEAPON_XP_MATCH_CAP };
  const capped = weaponCreditActiveTurn(units,
    { nationWorld: true, mode: 'baliza', opp: 'ia', counts }, weaponProgressEmpty());
  assert.ok(!capped.credited.includes('csn_m82_barrett'));
  weaponProgressSave(weaponProgressEmpty());
});

test('concesión de xp sube de nivel y anuncia hitos sin tocar la estrella', () => {
  const granted = weaponXpGrant(['csn_tac50_sniper', 'csn_tac50_sniper'], 54, weaponProgressEmpty());
  assert.equal(granted.results.length, 1);
  assert.equal(granted.results[0].levelBefore, 1);
  assert.equal(granted.results[0].levelAfter, 10);
  assert.deepEqual(granted.results[0].milestones.map(m => m.level), [10]);
  const info = weaponProgressInfo('csn_tac50_sniper', granted.state);
  assert.equal(info.tierIndex, 0);
  assert.equal(info.owned, false);
  weaponProgressSave(weaponProgressEmpty());
});

test('bonus normalizado en Guerra, campaña, tutorial, rival y mundo original', () => {
  const state = { v: 2, weapons: { csn_m82_barrett: { xp: 0, tier: 15, owned: true } } };
  const gate = extra => Object.assign(
    { team: 'A', nationWorld: true, mode: 'baliza', isTutorial: false, weapon: 'csn_m82_barrett' }, extra);
  assert.equal(weaponStarBonusForUnit(gate(), state), 0.04);
  assert.equal(weaponStarBonusForUnit(gate({ mode: 'guerra' }), state), 0);
  assert.equal(weaponStarBonusForUnit(gate({ mode: 'campana' }), state), 0);
  assert.equal(weaponStarBonusForUnit(gate({ mode: 'tutorial' }), state), 0);
  assert.equal(weaponStarBonusForUnit(gate({ isTutorial: true }), state), 0);
  assert.equal(weaponStarBonusForUnit(gate({ team: 'B' }), state), 0);
  assert.equal(weaponStarBonusForUnit(gate({ nationWorld: false }), state), 0);
  assert.equal(weaponStarBonusForUnit(gate({ weapon: 'M4A1' }), state), 0);
  assert.equal(isCsnWeapon('M4A1'), false);
  assert.equal(weaponProgressInfo('M4A1', state), null);
});

test('Ciclo 4: guardado manipulado no resucita el Archivo ni cuelga paquetes', () => {
  const parsed = weaponProgressParse(JSON.stringify({
    v: 2,
    weapons: {
      M4A1: { xp: 999, tier: 15, owned: true },
      '__proto__': { xp: 1, tier: 1, owned: true },
      'Arma Futura': { xp: 10, tier: 2, owned: true }
    },
    packs: { academia: 1, guerra: 1 },
    pending: {
      type: 'academia', remaining: 999999, from: 'M4A1',
      options: ['csn_m4_carbine', 'csn_m4_carbine', 'M4A1'],
      results: [{ weaponId: 'M4A1', name: '<b>inyectado</b>' },
        { weaponId: 'csn_m4_carbine', name: '<b>inyectado</b>', kind: 'rara', tierBefore: 99, tierAfter: -5 }]
    }
  }));
  assert.ok(!('M4A1' in parsed.weapons), 'clave del Archivo fuera');
  assert.equal(Object.prototype.xp, undefined, 'prototipo intacto');
  assert.ok(parsed.weapons['Arma Futura'], 'arma futura conservada');
  assert.equal(parsed.pending.remaining, 0, 'academia no deja resto tras elegir');
  assert.deepEqual(parsed.pending.options, ['csn_m4_carbine']);
  assert.equal(parsed.pending.from, null);
  assert.equal(parsed.pending.results.length, 1);
  assert.doesNotMatch(parsed.pending.results[0].name, /inyectado/);
  assert.equal(parsed.pending.results[0].tierBefore, 15);
  assert.equal(parsed.pending.results[0].tierAfter, 0);
});
