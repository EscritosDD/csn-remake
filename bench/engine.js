'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

function moduleList() {
  const src = fs.readFileSync(path.join(__dirname, 'harness.js'), 'utf8');
  const m = src.match(/const modules = \[([\s\S]*?)\];/);
  if (!m) throw new Error('bench/harness.js: no se encontró el array modules');
  return [...m[1].matchAll(/'([^']+)'/g)].map(x => x[1]);
}

function magic() {
  const fn = function () {};
  return new Proxy(fn, {
    get(t, p) {
      if (p === Symbol.toPrimitive) return (h) => (h === 'string' ? '' : 0);
      if (p === 'then' || p === Symbol.iterator || p === 'catch' || p === 'finally') return undefined;
      if (p === 'length') return 0;
      if (p === 'name') return 'stub';
      return magic();
    },
    set() { return true; },
    apply() { return magic(); },
    construct() { return magic(); },
    has() { return true; },
    ownKeys() { return []; },
    getOwnPropertyDescriptor() { return { configurable: true, enumerable: false }; },
  });
}
function makeStore() {
  const s = Object.create(null);
  return { getItem: k => (k in s ? s[k] : null), setItem: (k, v) => { s[k] = String(v); }, removeItem: k => { delete s[k]; }, clear() { for (const k in s) delete s[k]; } };
}

function loadEngine() {
  let code = fs.readFileSync(path.join(__dirname, '..', 'src', 'main.js'), 'utf8')
    .replace(/^\s*import\s+[^;]+;\s*$/gm, '');
  const mark = '/* ================= INIT ================= */';
  const i = code.indexOf(mark);
  if (i >= 0) code = code.slice(0, i);
  code += '\n;globalThis.__g={startGame,runAI,endTurn,aiUnitAct,checkWin,endGame,deployMission:deployCampaignMission,startTutorial,tutorialIndex,setTurnSeed,setWorldMode,WORLD_ORIGINAL,WORLD_NATION,ARMAS_PROPIAS,defaultNationWeaponForRole,armasPropiasForRole,NATION_MAP_ROTATION,'
    + 'get G(){return G;},get setup(){return setup;},set myNation(v){myNation=v;},get myNation(){return myNation;},'
    + 'ROLES,BODIES,WEAPONS,DEFAULT_SQUADS,NATIONS,'
    + 'mkSquad(n){return DEFAULT_SQUADS[n].map(r=>({role:r,weapon:ROLES[r].weapons[0]}));}};';

  const sandbox = {};
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  sandbox.globalThis = sandbox;
  sandbox.console = console;
  sandbox.Math = Math; sandbox.JSON = JSON; sandbox.Object = Object; sandbox.Array = Array;
  sandbox.String = String; sandbox.Number = Number; sandbox.Boolean = Boolean; sandbox.Function = Function;
  sandbox.parseInt = parseInt; sandbox.parseFloat = parseFloat; sandbox.isNaN = isNaN;
  sandbox.Date = Date; sandbox.RegExp = RegExp; sandbox.Error = Error; sandbox.TypeError = TypeError;
  sandbox.Promise = Promise; sandbox.Symbol = Symbol; sandbox.Map = Map; sandbox.Set = Set; sandbox.WeakMap = WeakMap;
  sandbox.Reflect = Reflect; sandbox.Proxy = Proxy;
  sandbox.encodeURIComponent = encodeURIComponent; sandbox.decodeURIComponent = decodeURIComponent;
  sandbox.Infinity = Infinity; sandbox.NaN = NaN; sandbox.undefined = undefined;
  sandbox.document = magic();
  sandbox.localStorage = makeStore();
  sandbox.sessionStorage = makeStore();
  sandbox.navigator = { userAgent: 'node-harness', platform: 'node' };
  sandbox.location = { href: '', search: '', hash: '', host: '', hostname: '', pathname: '/' };
  sandbox.history = { pushState() {}, replaceState() {} };
  sandbox.screen = { width: 1200, height: 1200 };
  sandbox.innerWidth = 1200; sandbox.innerHeight = 1200;
  sandbox.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
  sandbox.requestAnimationFrame = () => 0;
  sandbox.cancelAnimationFrame = () => {};
  sandbox.setTimeout = (fn, ms) => setTimeout(fn, 0);
  sandbox.clearTimeout = clearTimeout;
  sandbox.setInterval = () => 0;
  sandbox.clearInterval = () => {};
  sandbox.performance = { now: () => Date.now() };
  sandbox.fetch = (url) => {
    const clean = String(url || '').split('?')[0].split('#')[0];
    const root = path.resolve(__dirname, '..');
    const file = path.resolve(root, clean);
    if (file.startsWith(root + path.sep) && fs.existsSync(file) && fs.statSync(file).isFile()) {
      const buf = fs.readFileSync(file);
      return Promise.resolve({ ok: true, status: 200, text: async () => buf.toString('utf8'), json: async () => JSON.parse(buf.toString('utf8')), arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) });
    }
    return Promise.resolve({ ok: true, text: async () => '', json: async () => ({}), arrayBuffer: async () => new ArrayBuffer(0) });
  };
  sandbox.Image = function () { return magic(); };
  sandbox.AudioContext = undefined; sandbox.webkitAudioContext = undefined;
  sandbox.scrollTo = () => {}; sandbox.scrollBy = () => {}; sandbox.scroll = () => {};
  sandbox.getComputedStyle = () => magic(); sandbox.getSelection = () => magic();
  sandbox.alert = () => {}; sandbox.confirm = () => true; sandbox.prompt = () => null;
  sandbox.open = () => magic(); sandbox.close = () => {}; sandbox.focus = () => {};
  sandbox.blur = () => {}; sandbox.print = () => {}; sandbox.stop = () => {};
  sandbox.addEventListener = () => {}; sandbox.removeEventListener = () => {};
  sandbox.dispatchEvent = () => true; sandbox.requestIdleCallback = () => 0;
  sandbox.cancelIdleCallback = () => {}; sandbox.btoa = (s) => ''; sandbox.atob = (s) => '';

  vm.createContext(sandbox);
  for (const name of moduleList()) {
    const src = fs.readFileSync(path.join(__dirname, '..', 'src', name + '.js'), 'utf8')
      .replace(/^\s*import\s+[^;]+;\s*$/gm, '')
      .replace(/^export\s+/gm, '');
    const decls = [...src.matchAll(/^(async function|function|let|const|var)\s+([A-Za-z_$][\w$]*)/gm)]
      .map(m => ({ n: m[2], mutable: m[1] === 'let' || m[1] === 'var' }));
    const expose = decls.map(d => d.mutable
      ? 'Object.defineProperty(globalThis,"' + d.n + '",{configurable:true,get:()=>' + d.n + ',set:v=>{' + d.n + '=v;}});'
      : 'globalThis.' + d.n + '=' + d.n + ';').join('');
    vm.runInContext(src + '\n;' + expose, sandbox, { filename: 'src/' + name + '.js' });
  }
  vm.runInContext(code, sandbox, { filename: 'src/main.js' });
  sandbox.__g.__sandbox = sandbox;
  return sandbox.__g;
}

function hpSum(g, team) {
  let s = g.G.units.filter(x => x.alive && x.team === team).reduce((a, x) => a + x.hp, 0);
  if (team === 'A' && g.G.drone && g.G.drone.alive) s += g.G.drone.hp;
  return s;
}
const cell = (x, y) => x + ',' + y;
function bump(map, k, n) { map[k] = (map[k] || 0) + (n == null ? 1 : n); }

const RENDER_STUBS = ['draw', 'updateUI', 'log', 'fxFloat', 'showTurnBanner', 'toast', 'sfx',
  'auPlay', 'auVoice', 'auAmbient', 'auMusicStart', 'auMusicStop', 'auStopAmbient', 'auNationHit',
  'fireWeaponFeedback', 'render3D', 'build3D', 'sync3D', 'animateUnit', 'showModal', 'closeModal'];
function stubRender(g) {
  if (!g.__sandbox || g.__renderStubbed) return;
  g.__renderStubbed = true;
  for (const name of RENDER_STUBS) {
    try { g.__sandbox[name] = () => {}; } catch (e) { /* global de solo lectura */ }
  }
}

async function playGame(g, opts) {
  const o = Object.assign({ mode: 'eliminacion', map: 'almacen', fmt: 4, seed: null, world: null, heat: false }, opts || {});
  if (o.stubRender !== false) stubRender(g);
  if (o.world) g.setWorldMode(o.world);
  const squadA = o.squadA || g.mkSquad(o.fmt);
  const squadB = o.squadB || g.mkSquad(o.fmt);
  const stats = {};
  const heat = o.heat ? { visit: {}, stall: {}, dmgFrom: {}, killFrom: {}, deathAt: {}, killNoReply: {} } : null;
  let pendingKills = [];
  g.myNation = g.NATIONS[0];
  Object.assign(g.setup, { mode: o.mode, fmt: o.fmt, opp: 'local', rivalNation: null, skinA: 'nacion', skinB: 'nacion', map: o.map, difficulty: 'normal', campaignMission: 0 });
  g.startGame(squadA, squadB);
  if (o.seed != null) { g.G.matchSeed = (o.seed >>> 0) || 1; g.setTurnSeed(1, 'A'); }
  let guard = 0;
  while (!g.G.over && guard++ < 400) {
    const team = g.G.turn;
    const foe = team === 'A' ? 'B' : 'A';
    const hpTurn0 = hpSum(g, 'A') + hpSum(g, 'B');
    const foeHp0 = hpSum(g, foe);
    const units = g.G.units.filter(u => u.alive && u.team === team);
    for (const u of units) {
      if (g.G.over) break;
      if (!u.alive) continue;
      const dmg0 = hpSum(g, foe);
      const alive0 = g.G.units.filter(x => x.alive && x.team === foe).length;
      const foeBefore = heat ? g.G.units.filter(x => x.team === foe).map(x => ({ x: x.x, y: x.y, hp: x.hp, alive: x.alive })) : null;
      g.G.selected = u;
      await g.aiUnitAct(u);
      const dmg1 = hpSum(g, foe);
      const alive1 = g.G.units.filter(x => x.alive && x.team === foe).length;
      const k = team + ':' + u.role + ':' + u.weapon;
      stats[k] = stats[k] || { dmg: 0, kills: 0, acts: 0 };
      stats[k].acts++;
      stats[k].dmg += Math.max(0, dmg0 - dmg1);
      stats[k].kills += Math.max(0, alive0 - alive1);
      if (heat) {
        const dealt = Math.max(0, dmg0 - dmg1);
        if (dealt > 0) bump(heat.dmgFrom, cell(u.x, u.y), dealt);
        const foeAfter = g.G.units.filter(x => x.team === foe);
        foeAfter.forEach((x, idx) => {
          const before = foeBefore[idx];
          if (before && before.alive && !x.alive) {
            bump(heat.killFrom, cell(u.x, u.y));
            bump(heat.deathAt, cell(before.x, before.y));
            pendingKills.push({ cell: cell(u.x, u.y), killer: u, replyTeam: foe });
          }
        });
      }
    }
    if (heat) {
      for (const u of g.G.units) if (u.alive) bump(heat.visit, cell(u.x, u.y));
      if (hpSum(g, 'A') + hpSum(g, 'B') >= hpTurn0) {
        for (const u of g.G.units) if (u.alive) bump(heat.stall, cell(u.x, u.y));
      }
      const replied = hpSum(g, foe) < foeHp0;
      const still = [];
      for (const pk of pendingKills) {
        if (pk.replyTeam === team) {
          if (!replied || pk.killer.hp >= pk.hpAtKill) bump(heat.killNoReply, pk.cell);
        } else still.push(pk);
      }
      pendingKills = still;
      for (const pk of pendingKills) if (pk.hpAtKill == null) pk.hpAtKill = pk.killer.hp;
    }
    if (g.G.over) break;
    g.endTurn();
  }
  const G = g.G;
  return {
    winner: G.winner, rounds: G.round, over: G.over,
    hpA: G.units.filter(u => u.team === 'A' && u.alive).reduce((s, u) => s + u.hp, 0),
    hpB: G.units.filter(u => u.team === 'B' && u.alive).reduce((s, u) => s + u.hp, 0),
    domA: G.dom ? G.dom.A : null, domB: G.dom ? G.dom.B : null,
    dronePos: G.drone ? (G.drone.x + ',' + G.drone.y) : null,
    droneDelivered: G.drone ? G.drone.delivered : null,
    droneAlive: G.drone ? G.drone.alive : null,
    log: G.log ? G.log.slice(-80) : null,
    stats, heat,
  };
}

module.exports = { loadEngine, playGame, moduleList };
