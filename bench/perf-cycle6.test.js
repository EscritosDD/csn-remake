'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(ROOT, file), 'utf8');
const size = file => fs.statSync(path.join(ROOT, file)).size;

test('ciclo 6: las miniaturas 3D esperan a entrar en pantalla y el patrón se renderiza una vez', () => {
  const stage = read('src/viewer/card-stage.js');
  const observed = [];
  let ioCallback = null;
  class FakeIO {
    constructor(cb) { ioCallback = cb; }
    observe(box) { observed.push(box); }
    unobserve() {}
  }
  const box = { isConnected: true, id: '', dataset: { cardSpec: JSON.stringify({ kind: 'roles', key: 'patron:francotirador', pattern: true, weapon: 'csn_m82_barrett' }) },
    addEventListener() {}, querySelector: () => null };
  const sandbox = { THREE: {}, console, Date, Math, Number, Object, Array, Map, Set, Promise, setTimeout,
    IntersectionObserver: FakeIO,
    document: { querySelectorAll: () => [box] } };
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(stage.replace(/\bexport\s+/g, '') +
    '\n;globalThis.__probe={queue,thumbKey,scan:scanCardBoxes};', sandbox);
  sandbox.__probe.scan();
  assert.equal(observed.length, 1, 'la tarjeta se observa');
  assert.equal(sandbox.__probe.queue.length, 0, 'sin encolar miniatura fuera de pantalla: el LOD alto no baja al arrancar');
  ioCallback([{ isIntersecting: true, target: box }]);
  assert.equal(sandbox.__probe.queue.length, 1, 'al entrar en pantalla se encola');
  const keyA = sandbox.__probe.thumbKey({ kind: 'roles', key: 'patron:francotirador', pattern: true, weapon: 'csn_m82_barrett' });
  const keyB = sandbox.__probe.thumbKey({ kind: 'roles', key: 'patron:capitan', pattern: true, weapon: 'csn_m82_barrett' });
  assert.equal(keyA, keyB, 'los 7 roles patrón comparten miniatura');
  assert.match(read('src/viewer/troop-cards.js'), /pattern:!!entry\.pattern/);
});

test('ciclo 6: anillo de energía instanciado y liberación sin tocar compartidos', async () => {
  class FakeGeo { constructor() { this.userData = {}; } }
  class FakeMat { constructor(opts) { Object.assign(this, opts); this.userData = {}; } }
  class FakeInstanced {
    constructor(geo, mat, n) { this.geometry = geo; this.material = mat; this.count = n; this.userData = {}; this.instanceMatrix = {}; }
    setMatrixAt() {}
  }
  globalThis.THREE = {
    BoxGeometry: FakeGeo, MeshToonMaterial: FakeMat, MeshStandardMaterial: FakeMat,
    InstancedMesh: FakeInstanced,
    Matrix4: class { compose() {} }, Quaternion: class { setFromEuler() {} }, Color: class { constructor(c) { this.c = c; } },
    Euler: class { set() {} }, Vector3: class { constructor(x, y, z) { this.x = x; this.y = y; this.z = z; } set(x, y, z) { this.x = x; this.y = y; this.z = z; } }
  };
  try {
    const scene = await import('../src/render3d/scene.js');
    const segs = scene.makeEnergySegs3(14);
    assert.equal(segs.count, 14);
    scene.updateEnergySegs3(segs, 5, '#f2b234', true);
    assert.equal(segs.count, 5, 'solo se dibujan los puntos con energía');
    assert.equal(segs.visible, true);
    scene.updateEnergySegs3(segs, 0, null, false);
    assert.equal(segs.visible, false);
    assert.equal(segs.castShadow, false, 'sin sombra por punto de energía');

    const { disposeObject3D } = await import('../src/render3d/asset-cache.js');
    let disposed = 0;
    const item = shared => ({ userData: shared ? { sharedAsset: true } : {}, dispose() { disposed++; } });
    const sharedGeo = item(true), ownGeo = item(false), ownMat = item(false), sharedTex = item(true);
    sharedTex.isTexture = true; ownMat.map = sharedTex;
    const gunChild = { geometry: item(false), material: item(false), children: [], userData: {} };
    const root = { children: [
      { geometry: sharedGeo, material: ownMat, children: [], userData: {} },
      { geometry: ownGeo, material: null, children: [], userData: {} },
      { children: [gunChild], userData: { isRealGun: true } }
    ], userData: {} };
    disposeObject3D(root);
    assert.equal(disposed, 2, 'se libera lo propio y no lo compartido ni el arma bloqueada');
  } finally {
    /* No se borra: env.js ya cacheó HAS_THREE=true y clips.js lo
       evalúa al importarse en el test siguiente. */
  }
});

test('ciclo 6: manos del patrón en el arma y estados sin arrastrar el rifle', async () => {
  const motion = await import('../src/render3d/pattern-motion.js');
  const sub = (a, b) => a.map((v, i) => v - b[i]);
  const add = (a, b) => a.map((v, i) => v + b[i]);
  const palm = (p, w, f) => { const d = sub(p[w], p[f]); const l = Math.hypot(...d); return add(p[w], d.map(v => v / l * 0.075)); };
  for (const [state, t, phase] of [['idle', 1, 0], ['walk', 0, 0.25], ['fire', 0.32, 0]]) {
    const p = motion.patternFk(motion.patternPose(state, t, phase, 1)).pos;
    const rp = palm(p, 13, 12), lp = palm(p, 9, 8);
    const want = add(rp, [0, -0.18, -0.059 + 0.0662]);
    const err = Math.hypot(...sub(lp, want));
    assert.ok(err < 0.06, state + ': palma de apoyo a ' + err.toFixed(3) + ' del guardamanos');
  }
  const throwPose = motion.patternFk(motion.patternPose('throw', 0.4, 0, 1)).pos;
  assert.ok(throwPose[9][2] > 1.0, 'lanza con la izquierda');
  assert.ok(throwPose[13][2] < 0.9 && throwPose[13][1] < -0.1, 'la derecha no suelta la empuñadura');
  const deploy = motion.patternFk(motion.patternPose('deploy', 0.42, 0, 1)).pos;
  assert.ok(deploy[9][2] < 0.55, 'la izquierda trabaja abajo');
  assert.ok(deploy[13][2] > 0.45 && deploy[13][2] < 0.75, 'la derecha baja el rifle sin soltarlo');
  const victory = motion.patternFk(motion.patternPose('victory', 0.5, 0, 1)).pos;
  assert.ok(victory[9][2] > 1.05 && victory[13][2] < 0.85, 'victoria: izquierda arriba, rifle bajo');
  const src = read('src/render3d/pattern-motion.js');
  assert.match(src, /gripState=!ud\._patternState\|\|\['idle','walk','turn','fire'\]/);
  assert.match(src, /_patternState==='death'\)origin\.y=Math\.min\(origin\.y,0\.07\)/);
});

test('ciclo 6: peso de arranque, fogonazo y panel coherente', async () => {
  assert.ok(size('assets/ui/portada_arte.webp') < 130000, 'portada WebP');
  assert.ok(size('assets/ui/logo_csn.webp') < 50000, 'logo WebP');
  for (const file of fs.readdirSync(path.join(ROOT, 'assets/ui'))) {
    if (file.startsWith('nacion_')) assert.ok(size('assets/ui/' + file) < 15000, file);
    if (file.startsWith('modo_')) assert.ok(size('assets/ui/' + file) < 25000, file);
    assert.ok(!/^(nacion_|modo_|portada_arte).*\.png$/.test(file), 'sin PNG sustituido: ' + file);
  }
  const index = read('index.html');
  assert.match(index, /loading="lazy" decoding="async" src="assets\/maps\/skirmish03_top\.jpg"/);
  assert.match(index, /id="setupArt" loading="lazy"/);
  assert.match(read('src/render3d/soldiers.js'), /flashLight\.parent\.remove\(flashLight\)/);
  assert.match(read('src/render3d/assets-pattern.js'), /mesh\.castShadow=false/);
  assert.match(read('src/render3d/runtime.js'), /renderer\.render\(T3\.scene,T3\.camera\);\s*\/\* El panel mide[\s\S]*?recordPerfFrame\(t\);/);
  const perf = await import('../src/ui/perf-panel.js');
  const tex = { isTexture: true, image: { width: 1024, height: 1024 }, generateMipmaps: true };
  const geo = { attributes: { position: { array: new Float32Array(3000) } }, index: { array: new Uint32Array(3000) } };
  const scene = { traverse(fn) { fn({ geometry: geo, material: { map: tex, normalMap: tex } }); fn({ geometry: geo, material: { map: tex } }); } };
  const mem = perf.perfSceneMemoryMb(scene);
  assert.equal(mem.sceneTextures, 1, 'textura compartida contada una vez');
  assert.equal(mem.sceneGeometries, 1, 'geometría compartida contada una vez');
  assert.ok(mem.textureMb > 5 && mem.textureMb < 6, '1024 RGBA con mipmaps: ' + mem.textureMb);
  const snap = perf.perfSnapshot(null, null, null, scene);
  assert.match(perf.perfPanelMarkup(snap), /pase de sombras incluido/);
  assert.match(perf.perfPanelMarkup(snap), /Memoria de texturas/);
});
