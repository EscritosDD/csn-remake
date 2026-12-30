import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ARMAS_PROPIAS, armaPropiaArtInfo } from '../src/data/armas-propias.js';
import {
  NATION_WEAPON_MESH_FILE, NATION_WEAPON_SOUND_PROFILES, NATION_WEAPON_TIER_TINT,
  defaultNationWeaponForRole, isNationWeaponId, nationAiWeaponForRole,
  nationLoadoutLoad, nationLoadoutParse, nationLoadoutSet, nationLoadoutWeapon,
  nationWeaponGripOffset, nationWeaponMeshFile, nationWeaponSoundProfile,
  nationWeaponTierTint, nationWeaponsForRole, weaponDisplayName, weaponTierLabelForIndex
} from '../src/data/nation-weapons.js';
import { WEAPONS } from '../src/data/weapons.js';
import { ROLE_NAMES } from '../src/data/roles.js';
import { weaponStarBonusForUnit } from '../src/game/weapon-progress.js';
import { fireClipFor } from '../src/game/combat.js';
import { fillSquadSelects, squadCardMarkup, updateSquadCard } from '../src/ui/setup-preview.js';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

test('las 105 armas propias son equipables por rol y están en el motor', () => {
  let total = 0;
  for (const role of ROLE_NAMES) {
    const list = nationWeaponsForRole(role);
    assert.equal(list.length, 15, role);
    total += list.length;
    for (const weapon of list) {
      const entry = WEAPONS[weapon.id];
      assert.ok(entry, weapon.id + ' sin entrada en WEAPONS');
      assert.equal(entry.nation, true, weapon.id);
      assert.equal(entry.name, weapon.name, weapon.id);
      assert.deepEqual([entry.dmg, entry.rng, entry.cost], [weapon.dmg, weapon.rng, weapon.cost], weapon.id);
      assert.equal(entry.role, role, weapon.id);
      assert.ok(isNationWeaponId(weapon.id), weapon.id);
      assert.equal(weaponDisplayName(weapon.id), weapon.name, weapon.id);
    }
    const fallback = defaultNationWeaponForRole(role);
    assert.ok(list.some(weapon => weapon.id === fallback && weapon.slot === 'Principal'), role);
  }
  assert.equal(total, 105);
  assert.equal(ARMAS_PROPIAS.filter(weapon => WEAPONS[weapon.id] && WEAPONS[weapon.id].nation).length, 105);
});

test('la IA rival equipa armas principales del catálogo en cada rol', () => {
  for (const role of ROLE_NAMES) {
    for (const roll of [0, 0.25, 0.5, 0.75, 0.999]) {
      const id = nationAiWeaponForRole(role, () => roll);
      const weapon = nationWeaponsForRole(role).find(item => item.id === id);
      assert.ok(weapon, role + ' ' + roll);
      assert.equal(weapon.slot, 'Principal', role + ' ' + id);
    }
  }
});

test('la elección del configurador persiste por rol y bando', () => {
  assert.equal(nationLoadoutSet('A', 'Espía', 'csn_katana_spy_alt'), 'csn_katana_spy_alt');
  assert.equal(nationLoadoutWeapon('A', 'Espía'), 'csn_katana_spy_alt');
  assert.equal(nationLoadoutLoad().A['Espía'], 'csn_katana_spy_alt');
  assert.equal(nationLoadoutSet('B', 'Espía', 'csn_mp7_stealth'), 'csn_mp7_stealth');
  assert.equal(nationLoadoutWeapon('A', 'Espía'), 'csn_katana_spy_alt');
  assert.equal(nationLoadoutWeapon('B', 'Espía'), 'csn_mp7_stealth');
  assert.equal(nationLoadoutSet('A', 'Espía', 'csn_m82_barrett'), null);
  assert.equal(nationLoadoutSet('A', 'Espía', 'arma_inventada'), null);
  assert.equal(nationLoadoutWeapon('A', 'Espía'), 'csn_katana_spy_alt');
  const parsed = nationLoadoutParse(JSON.stringify({
    A: { 'Espía': 'csn_m82_barrett', 'Médico': 'csn_p90_medic', 'Rol falso': 'csn_p90_medic' },
    B: 'roto'
  }));
  assert.deepEqual(parsed, { A: { 'Médico': 'csn_p90_medic' }, B: {} });
  assert.deepEqual(nationLoadoutParse('{roto'), { A: {}, B: {} });
  assert.equal(nationLoadoutWeapon('A', 'Capitán', {}), defaultNationWeaponForRole('Capitán'));
});

test('bonus de estrella aplicado solo a tu escuadra en Nación y normalizado fuera', () => {
  const progress = { csn_m82_barrett: 80, 'CSN-SR-07': 60, csn_katana_spy_alt: 100 };
  const gate = extra => Object.assign(
    { team: 'A', nationWorld: true, mode: 'baliza', isTutorial: false, weapon: 'csn_m82_barrett' }, extra);
  assert.equal(weaponStarBonusForUnit(gate(), progress), 0.04);
  assert.equal(weaponStarBonusForUnit(gate({ mode: 'eliminacion' }), progress), 0.04);
  assert.equal(weaponStarBonusForUnit(gate({ mode: 'dominacion' }), progress), 0.04);
  assert.equal(weaponStarBonusForUnit(gate({ mode: 'escolta' }), progress), 0.04);
  assert.equal(weaponStarBonusForUnit(gate({ mode: 'guerra' }), progress), 0);
  assert.equal(weaponStarBonusForUnit(gate({ mode: 'campana' }), progress), 0);
  assert.equal(weaponStarBonusForUnit(gate({ mode: 'tutorial' }), progress), 0);
  assert.equal(weaponStarBonusForUnit(gate({ isTutorial: true }), progress), 0);
  assert.equal(weaponStarBonusForUnit(gate({ team: 'B' }), progress), 0);
  assert.equal(weaponStarBonusForUnit(gate({ nationWorld: false }), progress), 0);
  assert.equal(weaponStarBonusForUnit(gate({ weapon: 'M4A1' }), progress), 0);
  assert.equal(weaponStarBonusForUnit(gate({ weapon: 'csn_tac50_sniper' }), progress), 0.03);
  assert.equal(weaponStarBonusForUnit(gate({ weapon: 'csn_katana_spy_alt' }), progress), 0.04);
  for (const weapon of ARMAS_PROPIAS) {
    const bonus = weaponStarBonusForUnit(gate({ weapon: weapon.id }), { [weapon.progressKey]: 100 });
    assert.equal(bonus, 0.04, weapon.id);
    assert.equal(weaponStarBonusForUnit(gate({ weapon: weapon.id, mode: 'guerra' }), { [weapon.progressKey]: 100 }), 0, weapon.id);
  }
});

test('arte de skin por peldaño con respaldo al arte estándar en las 105', () => {
  for (const weapon of ARMAS_PROPIAS) {
    for (let tier = 0; tier < 16; tier++) {
      const art = armaPropiaArtInfo(weapon.id, tier);
      assert.ok(fs.existsSync(path.join(ROOT, art.path)), weapon.id + ' peldaño ' + tier + ' ' + art.path);
      if (!art.hasTierArt) assert.equal(art.file, 'estandar', weapon.id);
    }
  }
  const captain = nationWeaponsForRole('Capitán')[0];
  assert.equal(armaPropiaArtInfo(captain.id, 15).file, 'estandar');
  assert.equal(weaponTierLabelForIndex(0), '1★ Bronce');
  assert.equal(weaponTierLabelForIndex(14), '5★ Oro');
  assert.equal(weaponTierLabelForIndex(15), '5★ Soberano');
});

test('malla genérica por clase existente y calibrada para las 105', () => {
  assert.equal(Object.keys(NATION_WEAPON_MESH_FILE).length, 105);
  const cal = Object.assign({},
    JSON.parse(fs.readFileSync(path.join(ROOT, 'assets', 'weapons', 'weapon_calibrations.json'), 'utf8')),
    JSON.parse(fs.readFileSync(path.join(ROOT, 'assets', 'weapons', 'weapon_calibrations_csn.json'), 'utf8')));
  for (const weapon of ARMAS_PROPIAS) {
    const file = nationWeaponMeshFile(weapon.id);
    assert.ok(file, weapon.id);
    assert.ok(fs.existsSync(path.join(ROOT, 'assets', 'weapons', file + '.obj')), file);
    assert.ok(fs.existsSync(path.join(ROOT, 'assets', 'weapons', file + '_tex.png')), file);
    assert.ok(cal[file], file + ' sin calibración de agarre');
    assert.ok(Array.isArray(nationWeaponGripOffset(weapon.id)), weapon.id);
  }
  assert.equal(nationWeaponMeshFile('csn_tac50_sniper'), 'CSN-SR-07');
  const tints = ['bronce', 'plata', 'oro', 'soberano'].map(metal => nationWeaponTierTint(metal).color);
  assert.equal(new Set(tints).size, 4);
  assert.deepEqual(Object.keys(NATION_WEAPON_TIER_TINT).sort(), ['bronce', 'oro', 'plata', 'soberano']);
});

test('sonido sintetizado por clase sin ficheros del original en Nación', () => {
  const cats = Object.keys(NATION_WEAPON_SOUND_PROFILES);
  assert.deepEqual(cats.sort(), [
    'Ametralladoras', 'Cuerpo a cuerpo', 'Escopetas', 'Francotirador',
    'Fusiles de asalto', 'Lanzacohetes', 'Lanzagranadas', 'Pistolas', 'Subfusiles'
  ]);
  for (const weapon of ARMAS_PROPIAS) {
    const profile = nationWeaponSoundProfile(null, weapon.id);
    assert.ok(profile.shots >= 1 && profile.noiseDur > 0 && profile.noiseVol > 0, weapon.id);
    assert.ok(profile.pitch >= 0.92 && profile.pitch <= 1.08, weapon.id);
  }
  assert.ok(nationWeaponSoundProfile(null, 'csn_vulcan_minigun').shots > 1);
  assert.equal(nationWeaponSoundProfile(null, 'csn_m82_barrett').shots, 1);
  const sound = fs.readFileSync(path.join(ROOT, 'src', 'audio', 'sound.js'), 'utf8');
  assert.match(sound, /if\(isNationWeaponId\(weaponName\)\|\|isNationWorld\(\)\)return auNationWeapon/);
  for (const file of ['src/game/combat.js', 'src/game/gadgets.js', 'src/game/missions.js', 'src/render3d/clips.js']) {
    const src = fs.readFileSync(path.join(ROOT, file), 'utf8');
    for (const line of src.split('\n')) {
      if (line.includes("auPlay('sfx/weapons/") || line.includes("auPlay('sfx/abilities/")) {
        assert.ok(line.includes('isNationWorld()'), file + ': ' + line.trim());
      }
    }
  }
});

test('clip de disparo por clase para armas propias', () => {
  assert.equal(fireClipFor('csn_katana_spy_alt'), 'fireMelee');
  assert.equal(fireClipFor('csn_scalpel_medic_alt'), 'fireMelee');
  assert.equal(fireClipFor('csn_vulcan_minigun'), 'fireMini');
  assert.equal(fireClipFor('csn_m82_barrett'), 'fireHeavy');
  assert.equal(fireClipFor('csn_vss_vintorez'), 'fire2h');
  assert.equal(fireClipFor('csn_cg84_launcher'), 'fireShoulder');
  assert.equal(fireClipFor('csn_milkor_mgl'), 'fireShoulder');
  assert.equal(fireClipFor('csn_spas12_engineer'), 'fireHeavy');
  assert.equal(fireClipFor('csn_deserteagle_artillery_alt'), 'fire1hHeavy');
  assert.equal(fireClipFor('csn_vp9_sniper_alt'), 'fire1h');
  assert.equal(fireClipFor('csn_vityaz_spy'), 'fireBurst');
  assert.equal(fireClipFor('csn_m4_carbine'), 'fire2h');
});

test('configurador: tarjeta y selector con las 15 armas, arte y peldaño', () => {
  const card = squadCardMarkup({
    team: 'A', i: 0, role: 'Francotirador', weapon: 'csn_m82_barrett',
    ROLES: { Francotirador: { body: 'ligero', weapons: [] } },
    BODIES: { ligero: { name: 'Ligero', hp: 200, energy: 12, moveCost: 1 } },
    WEAPONS, portraitURL: () => 'assets/ui/retrato_francotirador.png', weaponURL: () => null
  });
  assert.match(card, /Antimaterial Barrett M82-Air/);
  assert.match(card, /assets\/armas-propias-mini\/csn_m82_barrett\/(star1-bronce|estandar)\.webp/);
  assert.match(card, /1★ Bronce/);
  assert.doesNotMatch(card, /csn_m82_barrett</);

  const fields = {};
  const mk = () => ({ innerHTML: '', value: '', hidden: false, src: '', style: {},
    classList: { toggle() {} }, textContent: '' });
  for (const kind of ['role', 'weapon', 'char']) fields[kind] = mk();
  const row = {
    dataset: {},
    querySelector: sel => {
      const kind = (sel.match(/data-kind="(\w+)"/) || [])[1];
      if (kind) return fields[kind];
      if (sel === '.sq-weapon-cover') return fields.cover || (fields.cover = mk());
      if (sel === '.sq-ico') return fields.ico || (fields.ico = mk());
      return fields[sel] || (fields[sel] = mk());
    }
  };
  const options = nationWeaponsForRole('Espía').map(weapon => ({ value: weapon.id, label: weapon.name }));
  const picked = fillSquadSelects(row, {
    role: 'Espía', weaponOptions: options, selectedWeapon: 'csn_katana_spy_alt',
    chars: [], characterKey: c => c.key, ROLES: { 'Espía': { weapons: [] } }, selectedCharKey: ''
  });
  assert.equal(picked.weapon, 'csn_katana_spy_alt');
  assert.equal((fields.weapon.innerHTML.match(/<option/g) || []).length, 15);
  assert.match(fields.weapon.innerHTML, /Katana/);

  fields.role.value = 'Espía';
  fields.weapon.value = 'csn_katana_spy_alt';
  fields.char.value = '';
  updateSquadCard(row, {
    role: 'Espía', weapon: 'csn_katana_spy_alt', chars: [], characterKey: c => c.key,
    ROLES: { 'Espía': { body: 'ligero' } },
    BODIES: { ligero: { name: 'Ligero', hp: 200, energy: 12, moveCost: 1 } },
    WEAPONS, portraitURL: () => 'assets/ui/retrato_espia.png', weaponURL: () => null
  });
  assert.equal(fields['.sq-weapon-name'].textContent, 'Katana');
  assert.match(fields.cover.src, /assets\/armas-propias-mini\/csn_katana_spy_alt\//);
  assert.equal(row.dataset.weapon, 'csn_katana_spy_alt');
});
