import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STAR_DMG_STEP, isCsnWeapon, weaponLevelGet, weaponMetalForLevel,
  weaponProgressInfo, weaponProgressLoad, weaponProgressParse,
  weaponProgressSave, weaponStarBonusForLevel, weaponStarsForLevel,
  weaponLevelSet, weaponTierIndexForLevel, weaponTierLabelForLevel,
  weaponTierStartLevel, weaponUpgrade,
  weaponUpgradeCost, weaponUpgradeTotalCost
} from '../src/game/weapon-progress.js';

const CSN = 'CSN-SR-07';

test('peldaños de estrella y metal en los bordes de tramo', () => {
  const bordes = [
    [1, 1, 'bronce', 0], [19, 1, 'oro', 2],
    [20, 2, 'bronce', 3], [39, 2, 'oro', 5],
    [40, 3, 'bronce', 6], [59, 3, 'oro', 8],
    [60, 4, 'bronce', 9], [79, 4, 'oro', 11],
    [80, 5, 'bronce', 12], [99, 5, 'oro', 14],
    [100, 5, 'soberano', 15]
  ];
  for (const [level, stars, metal, tier] of bordes) {
    assert.equal(weaponStarsForLevel(level), stars, 'estrellas nv.' + level);
    assert.equal(weaponMetalForLevel(level), metal, 'metal nv.' + level);
    assert.equal(weaponTierIndexForLevel(level), tier, 'peldaño nv.' + level);
  }
  assert.equal(weaponTierLabelForLevel(47), '3★ Plata · Nv. 47');
  assert.equal(weaponTierLabelForLevel(100), '5★ Soberano · Nv. 100');
});

test('bonus de daño por estrella con techo en 5★ y Soberano sin poder extra', () => {
  assert.equal(STAR_DMG_STEP, 0.01);
  assert.equal(weaponStarBonusForLevel(1), 0);
  assert.equal(weaponStarBonusForLevel(19), 0);
  assert.equal(weaponStarBonusForLevel(20), 0.01);
  assert.equal(weaponStarBonusForLevel(40), 0.02);
  assert.equal(weaponStarBonusForLevel(60), 0.03);
  assert.equal(weaponStarBonusForLevel(80), 0.04);
  assert.equal(weaponStarBonusForLevel(99), 0.04);
  assert.equal(weaponStarBonusForLevel(100), 0.04);
});

test('curva de costes monótona, barata al principio y larga hasta el 100', () => {
  assert.equal(weaponUpgradeCost(1), 5);
  assert.equal(weaponUpgradeCost(2), 10);
  assert.equal(weaponUpgradeCost(5), 25);
  assert.equal(weaponUpgradeCost(9), 50);
  assert.equal(weaponUpgradeCost(19), 115);
  assert.equal(weaponUpgradeCost(39), 285);
  assert.equal(weaponUpgradeCost(59), 505);
  assert.equal(weaponUpgradeCost(79), 770);
  assert.equal(weaponUpgradeCost(99), 1085);
  assert.equal(weaponUpgradeCost(100), null);
  for (let n = 1; n < 99; n++) {
    assert.ok(weaponUpgradeCost(n + 1) > weaponUpgradeCost(n), 'coste creciente en nv.' + n);
  }
  assert.equal(weaponUpgradeTotalCost(1, 14), 500);
  assert.equal(weaponUpgradeTotalCost(1, 20), 1090);
  assert.equal(weaponUpgradeTotalCost(1, 100), 44450);
  assert.equal(weaponUpgradeTotalCost(), 44450);
});

test('persistencia defensiva ante JSON corrupto y niveles fuera de rango', () => {
  assert.deepEqual(weaponProgressParse('{roto'), {});
  assert.deepEqual(weaponProgressParse('[]'), {});
  assert.deepEqual(weaponProgressParse('null'), {});
  assert.deepEqual(weaponProgressParse(''), {});
  assert.deepEqual(weaponProgressParse(null), {});
  const parsed = weaponProgressParse(JSON.stringify({
    [CSN]: 250, 'Arma Futura': 33, 'Otra': 0, 'Rota': 'abc', 'Fraccion': 47.9
  }));
  assert.equal(parsed[CSN], 100);
  assert.equal(parsed['Arma Futura'], 33);
  assert.equal(parsed['Otra'], 1);
  assert.equal(parsed['Fraccion'], 47);
  assert.ok(!('Rota' in parsed));
  weaponProgressSave({ [CSN]: 47, 'Arma Futura': 33 });
  assert.deepEqual(weaponProgressLoad(), { [CSN]: 47, 'Arma Futura': 33 });
  assert.equal(weaponLevelGet(CSN), 47);
  weaponProgressSave({});
});

test('mejora sin monedas suficientes no descuenta ni sube el nivel', () => {
  let balance = 4;
  const coins = { get: () => balance, set: n => { balance = n; } };
  const result = weaponUpgrade(CSN, coins, {});
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'coins');
  assert.equal(result.cost, 5);
  assert.equal(balance, 4);
  assert.equal(weaponLevelGet(CSN, {}), 1);
});

test('mejora con monedas descuenta el coste, sube el nivel y persiste', () => {
  let balance = 500;
  const coins = { get: () => balance, set: n => { balance = n; } };
  const result = weaponUpgrade(CSN, coins, {});
  assert.equal(result.ok, true);
  assert.equal(result.cost, 5);
  assert.equal(balance, 495);
  assert.equal(result.info.level, 2);
  assert.equal(weaponLevelGet(CSN), 2);
  weaponProgressSave({});
});

test('nivel 100 es el máximo y no descuenta monedas', () => {
  let balance = 99999;
  const coins = { get: () => balance, set: n => { balance = n; } };
  const result = weaponUpgrade(CSN, coins, { [CSN]: 100 });
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'max');
  assert.equal(balance, 99999);
  assert.equal(result.info.sovereign, true);
  assert.equal(result.info.nextCost, null);
});

test('las armas originales no tienen progresión', () => {
  assert.equal(isCsnWeapon(CSN), true);
  assert.equal(isCsnWeapon('M4A1'), false);
  assert.equal(weaponLevelGet('M4A1', {}), null);
  assert.equal(weaponProgressInfo('M4A1', {}), null);
  let balance = 500;
  const coins = { get: () => balance, set: n => { balance = n; } };
  const result = weaponUpgrade('M4A1', coins, {});
  assert.equal(result.ok, false);
  assert.equal(result.reason, 'not-csn');
  assert.equal(balance, 500);
});

test('controles de desarrollo: salto de rango y nivel manual sin monedas', () => {
  for (let tier = 0; tier <= 15; tier++) {
    assert.equal(weaponTierIndexForLevel(weaponTierStartLevel(tier)), tier);
  }
  assert.equal(weaponTierStartLevel(0), 1);
  assert.equal(weaponTierStartLevel(15), 100);
  assert.equal(weaponTierStartLevel(-3), 1);
  assert.equal(weaponTierStartLevel(99), 100);
  const info = weaponLevelSet(CSN, 57, {});
  assert.equal(info.level, 57);
  assert.equal(info.tierIndex, weaponTierIndexForLevel(57));
  assert.equal(weaponLevelSet('M4A1', 50, {}), null);
});
