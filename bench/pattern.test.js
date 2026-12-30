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

test('la cabeza conserva una influencia rígida en ambos LOD sin alterar el resto', async () => {
  const { MeshoptDecoder } = await import('../src/render3d/meshopt-decoder.js');
  const { patternHeadInfluence, stabilizePatternHead } = await import('../src/render3d/assets-pattern.js');
  await MeshoptDecoder.ready;
  assert.equal(patternHeadInfluence(0, -0.13, 1.03), 1);
  assert.equal(patternHeadInfluence(0.35, 0, 0.95), 0);
  assert.equal(patternHeadInfluence(0, 0, 0.7), 0);
  for (const name of ['francotirador-alto', 'francotirador-partida']) {
    const b = fs.readFileSync(path.join(ROOT, 'assets', 'patron', name + '.csnm'));
    const length = b.readUInt32LE(6), header = JSON.parse(b.subarray(10, 10 + length));
    const decode = key => {
      const s = header.streams[key], out = new Uint8Array(s.count * s.stride);
      MeshoptDecoder.decodeVertexBuffer(out, s.count, s.stride, b.subarray(10 + length + s.offset, 10 + length + s.offset + s.length));
      return out;
    };
    const raw = decode('position'), view = new DataView(raw.buffer), indices = decode('skinIndex');
    const weights = Float32Array.from(decode('skinWeight'), w => w / 255);
    const positions = new Float32Array(header.verts * 3);
    for (let v = 0; v < header.verts; v++) for (let a = 0; a < 3; a++)
      positions[v * 3 + a] = header.posOffset[a] + (view.getInt16(v * 8 + a * 2, true) + 32767) * header.posScale[a];
    const original = weights.slice();
    stabilizePatternHead(positions, indices, weights);
    const once = weights.slice();
    stabilizePatternHead(positions, indices, weights);
    let face = 0;
    for (let v = 0; v < header.verts; v++) {
      const i = v * 4, xyz = positions.subarray(v * 3, v * 3 + 3);
      const sum = w => w[i] + w[i + 1] + w[i + 2] + w[i + 3];
      assert.ok(Math.abs(sum(weights) - sum(original)) < 1e-5, name + ' suma');
      for (let k = 0; k < 4; k++) assert.ok(Math.abs(weights[i + k] - once[i + k]) < 1e-5, name + ' idempotencia');
      if (patternHeadInfluence(...xyz) === 1) {
        face++;
        let head = 0;
        for (let k = 0; k < 4; k++) if (indices[i + k] === 5) head += weights[i + k];
        assert.ok(Math.abs(head - sum(weights)) < 1e-5, name + ' cabeza rígida');
      }
    }
    assert.ok(face > 100, name + ' zona de cabeza cubierta');
  }
});

test('carrera y previsualización libre conservan rotaciones válidas y alternancia', async () => {
  const { patternPose, patternFk, patternStateFor } = await import('../src/render3d/pattern-motion.js');
  const a = patternPose('run-free', 0, 0.25, 1), b = patternPose('run-free', 0, 0.75, 1);
  assert.equal(a.leftOn, false);
  assert.equal(a.rightOn, false);
  assert.ok(patternFk(a).pos[16][1] < patternFk(a).pos[19][1]);
  assert.ok(patternFk(b).pos[19][1] < patternFk(b).pos[16][1]);
  assert.equal(patternStateFor({ alive: true }, 100, true, true, true).state, 'run');
  assert.equal(patternStateFor({ alive: true, _shootT: 50 }, 100, true, true, true).state, 'fire');
  for (const pose of [a, b]) for (const q of Object.values(pose.rot))
    assert.ok(Math.abs(Math.hypot(...q) - 1) < 1e-5);
});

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

test('rig propio del patrón con 24 huesos, bind identidad y sin cruce de piernas', () => {
  const expected = ['Bip001', 'Bip001 Pelvis', 'Bip001 Spine', 'Bip001 Spine1', 'Bip001 Neck', 'Bip001 Head',
    'Bip001 L Clavicle', 'Bip001 L UpperArm', 'Bip001 L Forearm', 'Bip001 L Hand',
    'Bip001 R Clavicle', 'Bip001 R UpperArm', 'Bip001 R Forearm', 'Bip001 R Hand',
    'Bip001 L Thigh', 'Bip001 L Calf', 'Bip001 L Foot',
    'Bip001 R Thigh', 'Bip001 R Calf', 'Bip001 R Foot',
    'Bip001 L Fingers', 'Bip001 R Fingers', 'Bip001 L Index', 'Bip001 R Index'];
  for (const name of ['francotirador-alto', 'francotirador-partida']) {
    const { header } = readPack(name);
    assert.deepEqual(header.rig.bones.map(bone => bone.name), expected, name);
    assert.deepEqual(header.rig.skinBones, expected.map((_, index) => index), name);
    assert.equal(header.rig.boneInverses.length, 24, name);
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

test('calibración de la Barrett medida sobre su malla', () => {
  for (const name of ['arma-alto', 'arma-partida']) {
    const { header } = readPack(name);
    const cal = header.calibration;
    assert.ok(Math.abs(cal.grip.x - -0.045 * 0.72) < 0.001, name + ' empuñadura x');
    assert.ok(Math.abs(cal.grip.y - -0.095 * 0.72) < 0.001, name + ' empuñadura y');
    assert.ok(Math.abs(cal.support.x - 0.215 * 0.72) < 0.001, name + ' apoyo x');
    assert.ok(Math.abs(cal.support.y - -0.122 * 0.72) < 0.001, name + ' apoyo y');
    assert.ok(Math.abs(cal.butt.x - -0.276 * 0.72) < 0.001, name + ' culata x');
    assert.ok(Math.abs(cal.scope.x - -0.075 * 0.72) < 0.001, name + ' ocular x');
    assert.ok(Math.abs(cal.scope.y - 0.082 * 0.72) < 0.001, name + ' ocular y');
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
    const sep = Math.hypot(footL[0] - footR[0], footL[1] - footR[1]);
    assert.ok(sep > 0.14, state + ' separación de pies ' + sep.toFixed(3));
    assert.ok(footL[2] > 0.03 && footR[2] > 0.03, state + ' huesos de pie sobre la suela');
  }
  const idlePose = motion.patternPose('idle', 1, 0, 1);
  const idle = motion.patternFk(idlePose);
  assert.ok(idle.pos[16][0] > 0.08 && idle.pos[19][0] < -0.03, 'postura de tiro: pies separados por lado');
  assert.ok(idle.pos[16][1] < idle.pos[19][1] - 0.1, 'postura de tiro: izquierdo adelantado');
  const walkA = motion.patternFk(motion.patternPose('walk', 0, 0.25, 1));
  const walkB = motion.patternFk(motion.patternPose('walk', 0, 0.75, 1));
  assert.ok(walkA.pos[16][1] < walkA.pos[19][1] - 0.2, 'marcha: izquierda adelantada');
  assert.ok(walkB.pos[19][1] < walkB.pos[16][1] - 0.2, 'marcha: derecha adelantada');
  const death = motion.patternFk(motion.patternPose('death', 1.2, 0, 1));
  assert.ok(death.pos[5][2] < 0.45 && death.pos[16][2] > -0.02, 'muerte tendida sin hundirse');
  assert.equal(motion.PATTERN_FIRE_MS, 320);
});

test('el tablero de Nación selecciona el cuerpo propio sin esperar al Archivo original', () => {
  const world=fs.readFileSync(path.join(ROOT,'src/render3d/world.js'),'utf8');
  assert.match(world,/\(isNationWorld\(\)\|\|REAL\.ready\)\?makeRealSoldier3\(un\):makeSoldier3\(un\)/);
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
  assert.match(html, /Antimaterial Barrett M82-Air · Modelo patrón 5 estrellas · nivel 100/);
  assert.match(html, /data-own-3d>Ver 3D/, 'acceso directo desde la tarjeta');
  assert.match(html, /data-wd-3d>Ver 3D/, 'acceso directo desde la ficha');
  assert.doesNotMatch(html, /data-weapon-3d-slot|data-wd-3d-slot/, 'sin visor incrustado');
  assert.match(html, /Tu registro: /, 'el detalle conserva el registro de colección');
  assert.match(html, /PATTERN_VIEW_SPIN_Y/, 'ángulo inicial de apoyo en el visor');
  assert.match(html, /Cuerpo patrón de Nación en LOD alto/);
  assert.match(html, /MeshoptDecoder/);
  assert.doesNotMatch(html, /personajes_propios|MESHY_CAST|loadMeshyModel/);
});

test('equipamiento medido: culata, mira y contacto en reposo, marcha y tiro', async () => {
  const motion = await import('../src/render3d/pattern-motion.js');
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  for (const [state, t, phase] of [['idle', 0.9, 0], ['walk', 0, 0.25], ['fire', 0.32, 0]]) {
    const pose = motion.patternPose(state, t, phase, 1);
    const fk = motion.patternFk(pose);
    assert.ok(dist(pose.palmR, pose.gun.grip) < 0.02, state + ' palma-empuñadura');
    assert.ok(dist(pose.palmL, pose.gun.support) < 0.02, state + ' palma-guardamanos');
    assert.ok(dist(pose.gun.butt, fk.pos[11]) < 0.07, state + ' culata junto al hombro derecho');
  }
  for (const [state, t] of [['idle', 0.9], ['fire', 0.1], ['fire', 0.32]]) {
    const pose = motion.patternPose(state, t, 0, 1);
    const rel = pose.eye.map((v, i) => v - pose.gun.scope[i]);
    const relief = rel[0] * pose.gun.dir[0] + rel[1] * pose.gun.dir[1] + rel[2] * pose.gun.dir[2];
    const axisDist = Math.hypot(rel[0] - pose.gun.dir[0] * relief,
      rel[1] - pose.gun.dir[1] * relief, rel[2] - pose.gun.dir[2] * relief);
    assert.ok(axisDist < 0.02, state + ' ojo en el eje de la mira: ' + axisDist.toFixed(3));
    assert.ok(Math.abs(relief) < 0.02, state + ' ojo a la altura del ocular: ' + relief.toFixed(3));
  }
  const idle = motion.patternPose('idle', 0.9, 0, 1);
  const walk = motion.patternPose('walk', 0, 0.25, 1);
  const fire = motion.patternPose('fire', 0.32, 0, 1);
  assert.ok(walk.gun.dir[2] < -0.12, 'marcha: boca baja en avance táctico');
  assert.ok(fire.gun.dir[2] > idle.gun.dir[2] + 0.04, 'tiro: la boca sube con el retroceso');
  assert.ok(fire.gun.butt[1] > idle.gun.butt[1], 'tiro: la culata presiona el hombro');
  assert.equal(motion.PATTERN_VIEW_SPIN_Y, -2.35);
});

test('presentación relajada y rotaciones de muñeca limitadas', async () => {
  const { patternPose, patternFk }=await import('../src/render3d/pattern-motion.js');
  const neutral=patternPose('showcase',1,0,1);
  const bones=patternFk(neutral).pos;
  assert.equal(neutral.leftOn,true);
  assert.equal(neutral.rightOn,true);
  assert.ok(bones[9][2]<bones[7][2], 'brazos por debajo de los hombros');
  assert.ok(neutral.gun.dir[2]<-0.10, 'modelo presentado en posición baja');
  const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
  assert.ok(distance(neutral.palmL,neutral.gun.support)<0.02,'mano izquierda visible junto al equipo');
  assert.ok(distance(neutral.palmR,neutral.gun.grip)<0.02,'mano derecha junto al equipo');
  for(const state of ['showcase','idle','walk','run','run-free','fire','hit','throw','victory','death']){
    for(const phase of [0,0.25,0.5,0.75]){
      const pose=patternPose(state,0.32,phase,1);
      for(const index of [9,13]){
        const q=pose.rot[index];
        const angle=2*Math.acos(Math.min(1,Math.abs(q[3])));
        assert.ok(angle<=1.15001,state+' muñeca '+index);
        assert.ok(Math.abs(Math.hypot(...q)-1)<1e-5,state+' rotación unitaria');
      }
    }
  }
});
