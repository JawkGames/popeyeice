// Node'da sahte Phaser ile oyun mantığı denemesi: node tools/sim.mjs [saniye] [başlangıç bölümü] [only]
// Bot yumurtalı bloklara gidip kırar, düşmanla aynı hizadaki bloğu iter, duvara değen düşmanı sarsar.
// Çökme, takılma, ölüm ve bölüm bitirme sayılır.
const noop = () => {};
function chain() {
  const t = { x: 0, y: 0, scale: 1, rotation: 0, alpha: 1, visible: true };
  const px = new Proxy(t, {
    get(o, k) {
      if (k in o) return o[k];
      return (...a) => {
        if (k === 'setPosition') (o.x = a[0]), (o.y = a[1]);
        if (k === 'setVisible') o.visible = a[0];
        if (k === 'setAlpha') o.alpha = a[0];
        if (k === 'setScale') o.scale = a[0];
        return px;
      };
    },
    set(o, k, v) {
      o[k] = v;
      return true;
    },
  });
  return px;
}
const ctx = new Proxy({}, { get: (t, k) => (k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop: noop }) : noop), set: () => true });
globalThis.document = { createElement: () => ({ getContext: () => ctx, width: 0, height: 0 }) };
globalThis.window = globalThis;
globalThis.Phaser = {
  Scene: class {
    constructor() {
      this.textures = { set: new Set(), exists: (k) => this.textures.set.has(k), addCanvas: (k) => this.textures.set.add(k), addSpriteSheet: (k) => this.textures.set.add(k) };
      this.add = { image: () => chain(), text: () => chain(), rectangle: () => chain() };
      this.scale = { width: 1280, on: noop };
      this.time = { now: 0 };
    }
  },
  BlendModes: { ADD: 1 },
};
const { GameScene } = await import('../js/game.js');
const { COLS, ROWS, DIRS, DLIST, inside } = await import('../js/logic.js');

const inp = {
  d: null,
  q: [],
  dir() {
    return this.d;
  },
  take() {
    return this.q.shift() || null;
  },
  reset() {
    this.q = [];
  },
};
const stats = { clear: 0, die: 0, over: 0, line: 0, crushed: 0, eggs: 0, times: [] };
const only = process.argv.includes('only');
const s = new GameScene({
  input: inp,
  audio: { play: noop },
  save: { setHiScore: noop, unlock: noop, seen: () => true, mark: noop },
  images: {},
  t: (k) => k,
  ui: (st) => {
    if (st === 'clear') {
      stats.clear++;
      stats.times.push(s.stage + ':' + s.result.time);
      stats.crushed += s.result.crushed;
      stats.eggs += s.result.eggs;
      if (s.lineDone) stats.line++;
      if (only) s.start(s.stage);
      else s.next();
    }
    if (st === 'dying') stats.die++;
    if (st === 'over') {
      stats.over++;
      s.start(s.stage);
    }
  },
  ready: noop,
});
s.create();
s.start(+process.argv[3] || 1);
const secs = +process.argv[2] || 600;

// bot yardımcıları
const free = (c, r) => s.free(c, r);
function bfs(from, isGoal, avoid) {
  const prev = new Map([[from.c + ',' + from.r, null]]);
  const q = [[from.c, from.r]];
  for (let h = 0; h < q.length; h++) {
    const [c, r] = q[h];
    if (isGoal(c, r)) {
      let k = c + ',' + r,
        first = null;
      while (prev.get(k)) {
        first = prev.get(k);
        k = first.from;
      }
      return first ? first.d : 'here';
    }
    for (const d of DLIST) {
      const nc = c + DIRS[d][0],
        nr = r + DIRS[d][1];
      const k = nc + ',' + nr;
      if (!free(nc, nr) || prev.has(k) || avoid(nc, nr)) continue;
      prev.set(k, { from: c + ',' + r, d });
      q.push([nc, nr]);
    }
  }
  return null;
}
const live = () => s.enemies.filter((e) => e.mode === 'walk' || e.mode === 'chew' || e.mode === 'hatch');
/** d yönündeki blok itilirse yolunda düşman var mı */
function laneHit(c, r, d) {
  const [dx, dy] = DIRS[d];
  const b = inside(c + dx, r + dy) && s.grid[r + dy][c + dx];
  if (!b) return false;
  if (b.egg) return true;
  let x = c + dx * 2,
    y = r + dy * 2;
  if (!free(x, y)) return false;
  while (inside(x, y) && !s.grid[y][x]) {
    if (s.enemies.some((e) => e.mode !== 'dead' && e.mode !== 'stun' && ((e.c === x && e.r === y) || (e.tc === x && e.tr === y)))) return true;
    x += dx;
    y += dy;
  }
  return false;
}
let want = null,
  stuck = 0,
  lastKey = '';
for (let f = 0; f < secs * 60; f++) {
  s.time.now += 1000 / 60;
  if (s.state === 'play' && !s.p.moving && s.p.pushT <= 0) {
    const p = s.p;
    const danger = (c, r) => live().some((e) => Math.abs(e.c - c) + Math.abs(e.r - r) <= 1 || Math.abs(e.tc - c) + Math.abs(e.tr - r) <= 1);
    inp.d = null;
    let act = null;
    if (want && p.face === want) {
      inp.q.push('push');
      want = null;
    } else {
      want = null;
      for (const d of DLIST) if (laneHit(p.c, p.r, d)) act = act || { push: d };
      // duvar sarsma
      for (const d of DLIST) {
        const [dx, dy] = DIRS[d];
        if (inside(p.c + dx, p.r + dy)) continue;
        if (live().some((e) => (d === 'L' && e.c === 0) || (d === 'R' && e.c === COLS - 1) || (d === 'U' && e.r === 0) || (d === 'D' && e.r === ROWS - 1))) act = act || { push: d };
      }
      if (act) {
        if (p.face === act.push) inp.q.push('push');
        else (inp.d = act.push), (want = act.push);
      } else {
        // hedef: sersem düşman > yumurtalı blok yanı > düşmanla aynı hizada bloğun arkası > dolaş
        const stun = s.enemies.filter((e) => e.mode === 'stun');
        let d = null;
        if (stun.length) d = bfs(p, (c, r) => stun.some((e) => e.c === c && e.r === r), () => false);
        if (!d) d = bfs(p, (c, r) => DLIST.some((k) => laneHit(c, r, k)), danger);
        if (!d || d === 'here') d = DLIST[Math.floor(f / 50) % 4];
        if (danger(p.c + DIRS[d][0], p.r + DIRS[d][1])) d = DLIST.find((k) => free(p.c + DIRS[k][0], p.r + DIRS[k][1]) && !danger(p.c + DIRS[k][0], p.r + DIRS[k][1])) || d;
        inp.d = d;
      }
    }
    const key = p.c + ',' + p.r + ',' + s.left + ',' + s.blocks.length;
    stuck = key === lastKey ? stuck + 1 : 0;
    lastKey = key;
    if (stuck > 60 * 20) {
      stats.stuck = (stats.stuck || 0) + 1;
      s.restartLevel();
      stuck = 0;
    }
  }
  if (s.state === 'pause' || s.state === 'menu') s.start(1);
  s.update(0, 1000 / 60);
}
console.log(JSON.stringify({ ...stats, times: stats.times.slice(0, 30).join(' ') }), 'son bölüm', s.stage, 'skor', s.score);
