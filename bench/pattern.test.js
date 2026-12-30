'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..');
const html = require('./source');

function readPack(name) {
  const file = path.join(ROOT, 'assets', 'patron', name + '.csnm');
  const buffer = fs.readFileSync(file);
  assert.equal(buffer.slice(0, 6).toString(), 'CSNM1\n', name + ' debe ser un paquete CSNM1');
  const headerLength = buffer.readUInt32LE(6);
  const header = JSON.parse(buffer.slice(10, 10 + headerLength).toString());
  const bodyBytes = buffer.length - 10 - headerLength;
  const streamBytes = Object.values(header.streams).reduce((total, stream) => total + stream.length, 0);
  assert.equal(bodyBytes, streamBytes, name + ': los streams meshopt deben cuadrar con el fichero');
  return { header, bytes: buffer.length };
}

function jpegSize(file) {
  const buffer = fs.readFileSync(file);
  assert.equal(buffer[0], 0xff);
  assert.equal(buffer[1], 0xd8);
  let offset = 2;
  while (offset < buffer.length) {
    assert.equal(buffer[offset], 0xff);
    const marker = buffer[offset + 1];
    const length = buffer.readUInt16BE(offset + 2);
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { height: buffer.readUInt16BE(offset + 5), width: buffer.readUInt16BE(offset + 7), bytes: buffer.length };
    }
    offset += 2 + length;
  }
  throw new Error('JPEG sin marco: ' + file);
}

const LODS = [
  { name: 'francotirador-alto', kind: 'body', tris: 60000, tex: 2048, orm: 1024, normal: 2048, maxBytes: 850000, maxTotal: 2300000 },
  { name: 'francotirador-partida', kind: 'body', tris: 20000, tex: 1024, orm: 512, normal: 1024, maxBytes: 400000, maxTotal: 950000 },
  { name: 'arma-alto', kind: 'weapon', tris: 30000, tex: 2048, orm: 1024, normal: 2048, maxBytes: 400000, maxTotal: 2100000 },
  { name: 'arma-partida', kind: 'weapon', tris: 10000, tex: 1024, orm: 512, normal: 1024, maxBytes: 200000, maxTotal: 850000 }
];

test('LOD del patrón dentro de presupuesto de triángulos, peso y texturas', () => {
  for (const lod of LODS) {
    const { header, bytes } = readPack(lod.name);
    assert.equal(header.kind, lod.kind, lod.name);
    assert.ok(header.tris <= lod.tris && header.tris > lod.tris * 0.9, lod.name + ' triángulos: ' + header.tris);
    assert.ok(bytes <= lod.maxBytes, lod.name + ' pesa ' + bytes + ' bytes');
    assert.ok(header.verts > lod.tris / 3, lod.name + ' vértices');
    for (const stream of ['position', 'normal', 'uv', 'index']) {
      assert.ok(header.streams[stream], lod.name + ' sin stream ' + stream);
    }
    const tex = jpegSize(path.join(ROOT, 'assets', 'patron', lod.name + '_tex.jpg'));
    assert.deepEqual([tex.width, tex.height], [lod.tex, lod.tex], lod.name + ' textura');
    const normal = jpegSize(path.join(ROOT, 'assets', 'patron', lod.name + '_normal.jpg'));
    assert.deepEqual([normal.width, normal.height], [lod.normal, lod.normal], lod.name + ' normal');
    const orm = jpegSize(path.join(ROOT, 'assets', 'patron', lod.name + '_orm.jpg'));
    assert.deepEqual([orm.width, orm.height], [lod.orm, lod.orm], lod.name + ' orm');
    const total = bytes + tex.bytes + normal.bytes + orm.bytes;
    assert.ok(total <= lod.maxTotal, lod.name + ' total ' + total + ' bytes');
    assert.equal(header.uvOrigin, 'gltf-top-left', lod.name + ' atlas UV original Tripo');
    assert.ok(header.material && header.material.roughness === 1, lod.name + ' PBR con ORM');
  }
});

test('rig propio del patrón con 20 huesos, bind identidad y sin cruce de piernas', () => {
  const expected = ['Bip001', 'Bip001 Pelvis', 'Bip001 Spine', 'Bip001 Spine1', 'Bip001 Neck', 'Bip001 Head',
    'Bip001 L Clavicle', 'Bip001 L UpperArm', 'Bip001 L Forearm', 'Bip001 L Hand',
    'Bip001 R Clavicle', 'Bip001 R UpperArm', 'Bip001 R Forearm', 'Bip001 R Hand',
    'Bip001 L Thigh', 'Bip001 L Calf', 'Bip001 L Foot',
    'Bip001 R Thigh', 'Bip001 R Calf', 'Bip001 R Foot'];
  for (const name of ['francotirador-alto', 'francotirador-partida']) {
    const { header } = readPack(name);
    assert.deepEqual(header.rig.bones.map(bone => bone.name), expected, name);
    assert.deepEqual(header.rig.skinBones, expected.map((_, index) => index), name);
    assert.equal(header.rig.boneInverses.length, 20, name);
    for (const inverse of header.rig.boneInverses) assert.equal(inverse.length, 16, name);
    assert.ok(header.streams.skinIndex && header.streams.skinWeight, name + ' sin skinning');
    assert.ok(Math.abs(header.bounds.max[2] - 1.14) < 0.01, name + ' altura de soldado: ' + header.bounds.max[2]);
    assert.ok(Math.abs(header.bounds.min[2]) < 0.01, name + ' pies en el suelo');
    for (const bone of header.rig.bones) assert.deepEqual(bone.quat, [0, 0, 0, 1], name + ' bind identidad ' + bone.name);
    assert.equal(header.rig.skinStats.crossSideWeight, 0, name + ' peso del lado contrario');
    assert.equal(header.rig.skinStats.legCrossWeight, 0, name + ' peso cruzado entre piernas');
    const thighL = header.rig.bones[14], thighR = header.rig.bones[17];
    assert.equal(thighL.parent, 1, name + ' muslo izquierdo cuelga de la pelvis');
    assert.equal(thighR.parent, 1, name + ' muslo derecho cuelga de la pelvis');
  }
});

test('movimiento propio del patrón sin clips del original y piernas separadas', async () => {
  const motion = await import('../src/render3d/pattern-motion.js');
  const src = fs.readFileSync(path.join(ROOT, 'src/render3d/pattern-motion.js'), 'utf8');
  assert.doesNotMatch(src, /soldier_clips|CLIPLIB|retargetPoseToRig|baseRestQ/);
  for (const [state, t, phase] of [['idle', 1, 0], ['walk', 0, 0], ['walk', 0, 0.25],
      ['walk', 0, 0.5], ['walk', 0, 0.75], ['fire', 0.32, 0], ['hit', 0.22, 0],
      ['throw', 0.5, 0], ['interact', 0.42, 0], ['victory', 0.5, 0], ['turn', 0, 0.25]]) {
    const fk = motion.patternFk(motion.patternPose(state, t, phase, 1));
    const footL = fk.pos[16], footR = fk.pos[19];
    assert.ok(footL[0] > 0.05, state + ' pie izquierdo en su lado: ' + footL[0]);
    assert.ok(footR[0] < -0.05, state + ' pie derecho en su lado: ' + footR[0]);
    assert.ok(footL[0] - footR[0] > 0.15, state + ' separación de pies');
    assert.ok(footL[2] > -0.02 && footR[2] > -0.02, state + ' pies sobre el suelo');
  }
  const idle = motion.patternFk(motion.patternPose('idle', 1, 0, 1));
  assert.ok(idle.pos[13][1] < -0.1 && idle.pos[13][2] > 0.78, 'mano derecha en el agarre');
  assert.ok(idle.pos[9][1] < -0.24 && idle.pos[9][2] > 0.76, 'mano izquierda en el apoyo');
  const walkA = motion.patternFk(motion.patternPose('walk', 0, 0.25, 1));
  const walkB = motion.patternFk(motion.patternPose('walk', 0, 0.75, 1));
  assert.ok(walkA.pos[16][1] < walkA.pos[19][1] - 0.2, 'marcha: izquierda adelantada');
  assert.ok(walkB.pos[19][1] < walkB.pos[16][1] - 0.2, 'marcha: derecha adelantada');
  const death = motion.patternFk(motion.patternPose('death', 1.2, 0, 1));
  assert.ok(death.pos[5][2] < 0.45 && death.pos[16][2] > -0.02, 'muerte tendida sin hundirse');
  assert.equal(motion.PATTERN_FIRE_MS, 320);
});

test('catálogo de Nación con cuerpo patrón y arma equipable por rol', async () => {
  const { PATTERN_CAST, OWN_CAST } = await import('../src/data/cast.js');
  const { ROLES } = await import('../src/data/roles.js');
  const { CSN_WEAPONS, CSN_WEAPON_MESH_FILE } = await import('../src/data/weapons-csn.js');
  assert.equal(PATTERN_CAST.length, 7, 'una tropa patrón por rol');
  assert.deepEqual(PATTERN_CAST.map(c => c.role).sort(), Object.keys(ROLES).sort());
  for (const entry of PATTERN_CAST) {
    assert.equal(entry.patternBody, 'francotirador', entry.name);
    assert.equal(entry.weapon, 'csn_m82_barrett', entry.name);
    assert.equal(entry.defaultWeapon, 'csn_m82_barrett', entry.name);
  }
  assert.equal(OWN_CAST.length, 0, 'sin genéricos sobre cuerpos IPA en Nación');
  assert.equal(CSN_WEAPON_MESH_FILE['csn_m82_barrett'], 'csn_m82_barrett');
  const { ARMAS_PROPIAS_BY_ID } = await import('../src/data/armas-propias.js');
  assert.equal(ARMAS_PROPIAS_BY_ID['csn_m82_barrett'].name, 'Antimaterial Barrett M82-Air');
  assert.deepEqual([ARMAS_PROPIAS_BY_ID['csn_m82_barrett'].dmg,ARMAS_PROPIAS_BY_ID['csn_m82_barrett'].rng,ARMAS_PROPIAS_BY_ID['csn_m82_barrett'].cost],[100,10,5]);
  const calibration = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets', 'weapons', 'weapon_calibrations_csn.json'), 'utf8'));
  assert.ok(calibration['csn_m82_barrett'].gripOffset, 'agarre calibrado en fichero CSN');
  assert.ok(calibration['CSN-SR-07'], 'la CSN-SR-07 sigue calibrada');
});

test('visor y tarjetas muestran el patrón en LOD alto y partida usa LOD reducido', () => {
  assert.match(html, /loadPatternModel\('francotirador-alto'\)/);
  assert.match(html, /loadPatternModel\('arma-alto'\)/);
  assert.match(html, /drivePatternSoldier/);
  assert.match(html, /posePatternViewer/);
  assert.match(html, /texture\.flipY=false/);
  assert.match(html, /roughnessMap:model\.ormTex/);
  assert.match(html, /PATTERN_MODELS\['francotirador-partida'\]/);
  assert.match(html, /attachPatternGun\(un,gun,'partida'\)/);
  assert.match(html, /Antimaterial Barrett M82-Air · 5 estrellas · nivel 100/);
  assert.match(html, /Cuerpo patrón de Nación en LOD alto/);
  assert.match(html, /MeshoptDecoder/);
  assert.doesNotMatch(html, /personajes_propios|MESHY_CAST|loadMeshyModel/);
});
