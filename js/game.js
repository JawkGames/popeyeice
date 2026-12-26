// Oyun mantığı + çizim (Phaser sahnesi).
// Popeye buz tutmuş limanda, buz bloklarından labirentte yürür. Önündeki bloğu iter: önü boşsa blok
// bir engele çarpana kadar kayar ve yolundaki korsanları / martıları ezer; önü doluysa blok kırılır.
// Düşmanlar buz bloklarının içinden çıkar (yumurtalı blok). Yumurtalı bloğu kırmak düşmanı içinde yok eder.
// Duvara (oyun alanı kenarı) itince duvar sarsılır, o kenara değen düşmanlar sersemler; sersem düşmana dokunmak onu yok eder.
// Üç ıspanak bloğunu yan yana getirmek büyük bonus verir ve tüm düşmanları sersemletir.
// Tüm düşmanlar (yumurtalar dahil) bitince bölüm biter; hızlı bitirene zaman bonusu.
import { C, THEMES, board, enemySpeed, stunTime } from './config.js';
import { COLS, ROWS, DIRS, DLIST, inside, makeLevel, spinLine, routeTo } from './logic.js';
import { SHEETS, F, UNIT, iceTex, spinTex, crackTex, shardTex, puffTex, glowCanvas, sparkTex, starTex, flakeTex, backTex, frameTex, silTex } from './art.js';

const rand = (a, b) => a + Math.random() * (b - a);
const OPP = { L: 'R', R: 'L', U: 'D', D: 'U' };
const HERO = 1.3; // karo boyuna göre çizim boyu
const PIR = 1.22;
const GULL = 1.12;
// derinlik: satıra göre (alttaki önde)
const depthOf = (row, add = 0) => 100 + row * 10 + add;
const Z = { back: 0, frame: 50, fx: 500, text: 600 };

export class GameScene extends Phaser.Scene {
  constructor(hooks) {
    super('game');
    this.hooks = hooks; // { input, audio, save, images, t, ui(state), ready(scene) }
    this.state = 'menu';
    this.score = 0;
    this.stage = 1;
    this.lives = C.lives;
    this.left = 0;
    this.level = null;
  }

  // ---------- kurulum ----------
  create() {
    const { images } = this.hooks;
    for (const k of Object.keys(SHEETS))
      if (images[k] && !this.textures.exists(k))
        this.textures.addSpriteSheet(k, images[k], { frameWidth: SHEETS[k].cell, frameHeight: SHEETS[k].cell });
    this.tex('puff', puffTex);
    this.tex('spark', sparkTex);
    this.tex('star', starTex);
    this.tex('flake', flakeTex);
    this.tex('glowG', () => glowCanvas('rgba(140,255,110,0.85)', 160));
    this.tex('glowB', () => glowCanvas('rgba(150,230,255,0.8)', 160));
    this.tex('sil_pirate', () => silTex(images.items, F.pirate.stand, '#1b3f6a'));
    this.tex('sil_gull', () => silTex(images.items, F.gull.sit, '#1b3f6a'));
    this.back = this.add.image(0, 0, '__DEFAULT').setOrigin(0, 0).setDepth(Z.back);
    this.frame = this.add.image(0, 0, '__DEFAULT').setOrigin(0, 0).setDepth(Z.frame);
    this.blocks = [];
    this.slides = [];
    this.enemies = [];
    this.fx = [];
    this.flakes = [];
    this.heroGlow = this.add.image(0, 0, 'glowG').setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
    this.hero = this.sprite('hero').setVisible(false);
    this.p = null;
    this.loadLevel(1);
    this.layout();
    this.scale.on('resize', () => this.layout());
    this.hooks.ready(this);
  }
  tex(name, make) {
    if (!this.textures.exists(name)) this.textures.addCanvas(name, make());
    return name;
  }
  sprite(sheet) {
    const im = this.add.image(0, 0, this.textures.exists(sheet) ? sheet : '__DEFAULT');
    im.setOrigin(0.5, SHEETS[sheet].base / SHEETS[sheet].cell);
    return im;
  }

  // ---------- bölüm / yerleşim ----------
  get theme() {
    return THEMES[(this.stage - 1) % THEMES.length];
  }
  /** Bölümü üretir, blokları ve Popeye'yi baştan kurar */
  loadLevel(stage) {
    this.stage = stage;
    for (const b of this.blocks) this.dropBlockImg(b);
    for (const e of this.enemies) this.dropEnemy(e);
    for (const f of this.fx) f.img.destroy();
    this.fx = [];
    this.slides = [];
    this.enemies = [];
    const lv = (this.level = makeLevel(stage));
    this.info = lv.info;
    this.grid = lv.grid;
    this.blocks = [];
    this.eggsLeft = 0;
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++) {
        const b = this.grid[r][c];
        if (!b) continue;
        Object.assign(b, { c, r, img: null, egg2: null, crackImg: null, breakT: 0, sliding: false, chew: 0 });
        this.blocks.push(b);
        if (b.egg) this.eggsLeft++;
      }
    this.p = { c: lv.start.c, r: lv.start.r, tc: 0, tr: 0, t: 0, moving: false, face: 'D', hface: 1, mode: 'stand', anim: 0, pushT: 0, pend: false, pendT: 0, grace: 0, eat: 0 };
    this.speedK = enemySpeed(stage);
    this.lineDone = false;
    this.playT = 0;
    this.crushedN = 0;
    this.eggsBroken = 0;
    this.hatchCd = 0;
    this.showEggs = 0;
    this.shake = null;
    this.updateLeft();
  }
  /** Ekran boyu ya da bölüm değişince dokuları ve görüntüleri yeniden kurar */
  layout() {
    const W = (this.W = this.scale.width);
    this.B = board(W);
    const T = this.B.T;
    const th = this.theme;
    const key = 'back_' + th.name + '_' + W;
    this.tex(key, () => backTex(W, th));
    this.back.setTexture(key);
    const fk = 'frame_' + th.name + '_' + W;
    this.tex(fk, () => frameTex(W, th));
    this.frame.setTexture(fk).setPosition(this.B.x - this.B.f, this.B.y - this.B.f);
    const s = '_' + T + '_' + th.name;
    this.K = {
      ice: [0, 1, 2].map((v) => this.tex('ice' + v + s, () => iceTex(T, th, v))),
      spin: this.tex('spin' + s, () => spinTex(T, th, this.hooks.images.items)),
      crack: this.tex('crack_' + T, () => crackTex(T)),
      shard: this.tex('shard_' + th.name, () => shardTex(th)),
    };
    for (const b of this.blocks) {
      this.dropBlockImg(b);
      this.blockImg(b);
    }
    for (const e of this.enemies) e.img.setScale(this.charScale(e));
    this.hero.setScale((T * HERO) / UNIT);
    this.heroGlow.setScale((T * 3) / 160);
    this.makeFlakes();
  }
  charScale(e) {
    return (this.B.T * (e.type === 'gull' ? GULL : PIR)) / UNIT;
  }
  blockImg(b) {
    const { T, x, y } = this.B;
    const k = b.kind === 'spin' ? this.K.spin : this.K.ice[(b.c * 7 + b.r * 3) % 3];
    b.img = this.add.image(x + b.c * T, y + b.r * T, k).setOrigin(0, 0).setDepth(depthOf(b.r));
    if (b.egg) {
      b.egg2 = this.add.image(0, 0, 'sil_' + b.egg).setDisplaySize(T * 0.78, T * 0.78).setAlpha(0);
    }
    this.placeBlock(b, b.c, b.r);
  }
  placeBlock(b, cx, cy) {
    const { T, x, y } = this.B;
    b.img.setPosition(x + cx * T, y + cy * T).setDepth(depthOf(cy));
    if (b.egg2) b.egg2.setPosition(x + (cx + 0.47) * T, y + (cy + 0.48) * T).setDepth(depthOf(cy, 1));
    if (b.crackImg) b.crackImg.setPosition(x + cx * T, y + cy * T).setDepth(depthOf(cy, 2));
  }
  dropBlockImg(b) {
    if (b.img) b.img.destroy();
    if (b.egg2) b.egg2.destroy();
    if (b.crackImg) b.crackImg.destroy();
    b.img = b.egg2 = b.crackImg = null;
  }
  removeBlock(b) {
    if (this.grid[b.r][b.c] === b) this.grid[b.r][b.c] = null;
    this.dropBlockImg(b);
    this.blocks.splice(this.blocks.indexOf(b), 1);
  }
  makeFlakes() {
    for (const f of this.flakes) f.img.destroy();
    this.flakes = [];
    const th = this.theme;
    const n = th.snow ? 46 : th.aurora ? 14 : 8;
    for (let i = 0; i < n; i++) {
      const img = this.add.image(rand(0, this.W), rand(0, 720), 'flake').setDepth(Z.fx - 1).setAlpha(rand(0.5, 0.95));
      img.setScale(rand(0.5, 1.2));
      this.flakes.push({ img, vx: th.snow ? rand(-90, -40) : rand(-12, 12), vy: th.snow ? rand(60, 120) : rand(18, 40), ph: rand(0, 6) });
    }
  }
  updateLeft() {
    this.left = this.eggsLeft + this.enemies.filter((e) => e.mode !== 'dead').length;
  }

  // ---------- oyun akışı ----------
  start(stage = 1) {
    this.score = 0;
    this.lives = C.lives;
    this.nextLife = C.lifeEvery;
    this.used = false;
    this.beginStage(stage);
  }
  next() {
    this.beginStage(this.stage + 1);
  }
  /** Oyun bitti ekranından reklamla devam: aynı labirentte 1 canla sürer */
  continueGame() {
    this.used = true;
    this.lives = 1;
    this.respawn();
    this.mode('play');
  }
  beginStage(stage) {
    this.livesAtStart = this.lives;
    this.loadLevel(stage);
    this.layout();
    this.result = null;
    this.mode('intro');
    this.timer = C.intro;
    this.showEggs = C.intro + 0.8;
    this.hooks.input.reset();
  }
  /** Duraklat menüsünden: can harcayıp bölümü baştan başlat */
  restartLevel() {
    if (this.state === 'menu') return;
    this.lives--;
    if (this.lives <= 0) {
      this.lives = 0;
      this.mode('over');
      return;
    }
    const keep = this.lives;
    this.beginStage(this.stage);
    this.livesAtStart = keep;
  }
  mode(s) {
    this.state = s;
    this.hooks.ui(s);
  }
  addScore(n, c, r, color) {
    if (!n) return;
    this.score += n;
    this.hooks.save.setHiScore(this.score);
    if (c !== undefined) this.popup('+' + n, c, r, color);
    while (this.score >= this.nextLife) {
      this.nextLife += C.lifeEvery;
      if (this.lives < C.maxLives) {
        this.lives++;
        this.hooks.audio.play('life', 0.8);
        this.popup(this.hooks.t('extraLife'), this.p.c, Math.max(0, this.p.r - 1), '#9dff7a', 32);
      }
    }
  }
  /** Hücre üstünde yükselen yazı */
  popup(text, c, r, color = '#ffe27a', size = 28) {
    const { T, x, y } = this.B;
    const img = this.add
      .text(x + (c + 0.5) * T, y + r * T, text, { fontFamily: 'Lilita, Arial', fontSize: size + 'px', color, stroke: '#0a1835', strokeThickness: 6 })
      .setOrigin(0.5)
      .setDepth(Z.text);
    this.fx.push({ img, vy: -50, life: 1.2, t: 0, text: true });
  }
  puff(px, py, n = 3, scale = 0.8) {
    for (let i = 0; i < n; i++) {
      const img = this.add.image(px + rand(-10, 10), py + rand(-6, 6), 'puff').setDepth(Z.fx).setScale(scale * rand(0.6, 1.1)).setAlpha(0.8);
      this.fx.push({ img, vx: rand(-30, 30), vy: rand(-40, -10), life: rand(0.4, 0.7), t: 0, grow: 1.2 });
    }
  }
  shards(px, py, n = 8) {
    for (let i = 0; i < n; i++) {
      const img = this.add.image(px + rand(-12, 12), py + rand(-10, 10), this.K.shard).setDepth(Z.fx).setScale(rand(0.7, 1.4));
      this.fx.push({ img, vx: rand(-160, 160), vy: rand(-280, -80), g: 900, spin: rand(-10, 10), life: rand(0.5, 0.8), t: 0 });
    }
  }
  sparks(px, py, n = 5) {
    for (let i = 0; i < n; i++) {
      const img = this.add.image(px, py, 'spark').setDepth(Z.fx).setScale(rand(0.4, 0.8)).setBlendMode(Phaser.BlendModes.ADD);
      const a = rand(0, Math.PI * 2),
        v = rand(60, 170);
      this.fx.push({ img, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(0.35, 0.6), t: 0, spin: rand(-6, 6) });
    }
  }
  cellXY(c, r) {
    const { T, x, y } = this.B;
    return [x + (c + 0.5) * T, y + (r + 0.5) * T];
  }

  // ---------- döngü ----------
  update(_, delta) {
    const dt = Math.min(0.05, delta / 1000);
    if (['play', 'intro', 'dying', 'clearing'].includes(this.state)) this.tick(dt);
    else this.fxTick(dt);
    if (this.level) this.draw(dt);
  }
  tick(dt) {
    this.fxTick(dt);
    this.showEggs = Math.max(0, this.showEggs - dt);
    if (this.shake) {
      this.shake.t -= dt;
      if (this.shake.t <= 0) this.shake = null;
    }
    if (this.state === 'intro') {
      this.timer -= dt;
      if (this.timer <= 0 || this.hooks.input.dir()) this.mode('play');
      return;
    }
    if (this.state === 'dying') {
      this.timer -= dt;
      this.p.anim += dt;
      for (const e of this.enemies) if (e.mode === 'dead') this.enemyTick(e, dt);
      if (this.timer <= 0) {
        this.lives--;
        if (this.lives <= 0) this.mode('over');
        else {
          this.respawn();
          this.mode('play');
        }
      }
      return;
    }
    if (this.state === 'clearing') {
      this.timer -= dt;
      this.p.anim += dt;
      if (this.timer <= 0) this.mode('clear');
      return;
    }
    this.playT += dt;
    this.heroTick(dt);
    if (this.state !== 'play') return;
    this.slideTick(dt);
    this.breakTick(dt);
    for (const e of this.enemies.slice()) this.enemyTick(e, dt);
    this.hatchTick(dt);
    this.touchTick();
    if (this.state === 'play' && this.eggsLeft === 0 && this.enemies.every((e) => e.mode === 'dead') && !this.slides.length) this.beginClear();
  }

  // ---------- ortak hareket ----------
  pos(e) {
    return e.moving ? [e.c + (e.tc - e.c) * e.t, e.r + (e.tr - e.r) * e.t] : [e.c, e.r];
  }
  go(e, d) {
    const [dx, dy] = DIRS[d];
    e.tc = e.c + dx;
    e.tr = e.r + dy;
    e.t = 0;
    e.moving = true;
    e.face = d;
    if (dx) e.hface = dx;
  }
  /** e'yi dt kadar yürütür; hücreye varınca arrive, yeni karar için decide (false = dur) */
  advance(e, dt, v, decide, arrive) {
    let left = dt;
    for (let guard = 0; left > 0 && guard < 4; guard++) {
      if (!e.moving && !decide()) break;
      const need = (1 - e.t) / v;
      if (left < need) {
        e.t += left * v;
        e.anim += left * v;
        left = 0;
      } else {
        left -= need;
        e.anim += need * v;
        e.c = e.tc;
        e.r = e.tr;
        e.t = 0;
        e.moving = false;
        if (arrive) arrive();
        if (this.state !== 'play') return;
      }
    }
  }
  /** (c, r) hücresine bir kayan blok giriyor mu */
  slideAt(c, r) {
    return this.slides.some((s) => (s.c === c && s.r === r) || (s.c + s.dx === c && s.r + s.dy === r && s.f > 0));
  }
  /** Boş ve kayan bloksuz hücre */
  free(c, r) {
    return inside(c, r) && !this.grid[r][c] && !this.slideAt(c, r);
  }

  // ---------- Popeye ----------
  heroTick(dt) {
    const p = this.p,
      inp = this.hooks.input;
    p.grace = Math.max(0, p.grace - dt);
    p.eat = Math.max(0, p.eat - dt);
    while (inp.take()) {
      p.pend = true;
      p.pendT = 0.32;
    }
    p.pendT -= dt;
    if (p.pendT <= 0) p.pend = false;
    if (p.pushT > 0) {
      p.pushT -= dt;
      if (p.pushT > 0) return;
      p.mode = 'stand';
    }
    // yürürken ters yöne basınca hemen döner
    const d = inp.dir();
    if (p.moving && d && d === OPP[p.face]) {
      [p.c, p.tc] = [p.tc, p.c];
      [p.r, p.tr] = [p.tr, p.r];
      p.t = 1 - p.t;
      p.face = d;
      if (DIRS[d][0]) p.hface = DIRS[d][0];
    }
    this.advance(p, dt, C.walk, () => this.heroDecide(), null);
  }
  heroDecide() {
    const p = this.p;
    if (p.pend) {
      p.pend = false;
      this.push();
      return false;
    }
    const d = this.hooks.input.dir();
    p.mode = 'stand';
    if (!d) return false;
    p.face = d;
    if (DIRS[d][0]) p.hface = DIRS[d][0];
    const nc = p.c + DIRS[d][0],
      nr = p.r + DIRS[d][1];
    if (!this.free(nc, nr)) return false;
    this.go(p, d);
    p.mode = 'walk';
    return true;
  }
  /** Popeye önündeki bloğu iter: kaydırır ya da kırar; kenardaysa duvarı sarsar */
  push() {
    const p = this.p,
      d = p.face,
      [dx, dy] = DIRS[d];
    p.mode = 'push';
    p.pushT = C.pushT;
    p.anim = 0;
    const fc = p.c + dx,
      fr = p.r + dy;
    if (!inside(fc, fr)) {
      this.wallShake(d);
      return;
    }
    const b = this.grid[fr][fc];
    if (!b || b.breakT > 0) return;
    this.hooks.audio.play('push', 0.6, 1.1);
    const bc = fc + dx,
      br = fr + dy;
    if (this.free(bc, br) && !this.heroIn(bc, br)) {
      this.startSlide(b, d);
      return;
    }
    if (b.kind === 'spin') {
      this.hooks.audio.play('clink', 0.7);
      const [px, py] = this.cellXY(fc, fr);
      this.sparks(px, py, 4);
      return;
    }
    this.breakBlock(b);
  }
  heroIn(c, r) {
    const p = this.p;
    return (p.c === c && p.r === r) || (p.moving && p.tc === c && p.tr === r);
  }
  wallShake(d) {
    const [dx, dy] = DIRS[d];
    this.shake = { dx, dy, t: 0.35 };
    this.hooks.audio.play('rumble', 0.9);
    const side = (e) => {
      const cells = e.moving ? [[e.c, e.r], [e.tc, e.tr]] : [[e.c, e.r]];
      return cells.some(([c, r]) => (d === 'L' && c === 0) || (d === 'R' && c === COLS - 1) || (d === 'U' && r === 0) || (d === 'D' && r === ROWS - 1));
    };
    let n = 0;
    for (const e of this.enemies)
      if ((e.mode === 'walk' || e.mode === 'chew' || e.mode === 'stun') && side(e)) {
        this.stunEnemy(e, stunTime(this.stage));
        n++;
      }
    if (n) this.hooks.audio.play('stun', 0.8);
    // duvardan kar dökülür
    const { T, x, y, w, h } = this.B;
    for (let i = 0; i < 6; i++) {
      const px = d === 'L' ? x + 4 : d === 'R' ? x + w - 4 : x + rand(0, w);
      const py = d === 'U' ? y + 4 : d === 'D' ? y + h - 4 : y + rand(0, h);
      this.puff(px, py, 1, 0.6);
    }
  }

  // ---------- bloklar ----------
  startSlide(b, d) {
    const [dx, dy] = DIRS[d];
    this.grid[b.r][b.c] = null;
    b.sliding = true;
    b.chew = 0;
    if (b.crackImg) b.crackImg.destroy(), (b.crackImg = null);
    this.slides.push({ b, c: b.c, r: b.r, dx, dy, f: 0, n: 0, dist: 0 });
    this.hooks.audio.play('slide', 0.8);
  }
  slideTick(dt) {
    for (const s of this.slides.slice()) {
      let left = C.slide * dt;
      let stopped = false;
      while (left > 0) {
        if (s.f === 0) {
          const nc = s.c + s.dx,
            nr = s.r + s.dy;
          const other = this.slides.some((o) => o !== s && ((o.c === nc && o.r === nr) || (o.c + o.dx * Math.ceil(o.f) === nc && o.r + o.dy * Math.ceil(o.f) === nr)));
          if (!inside(nc, nr) || this.grid[nr][nc] || this.heroIn(nc, nr) || other) {
            stopped = true;
            break;
          }
        }
        const step = Math.min(left, 1 - s.f);
        s.f += step;
        left -= step;
        if (s.f >= 1) {
          s.c += s.dx;
          s.r += s.dy;
          s.f = 0;
          s.dist++;
        }
      }
      this.crushTick(s);
      if (stopped) this.endSlide(s);
    }
  }
  /** Kayan bloğun önündeki düşmanlar ezilir */
  crushTick(s) {
    const bx = s.c + s.dx * s.f,
      by = s.r + s.dy * s.f;
    for (const e of this.enemies) {
      if (e.mode === 'dead') continue;
      const [ex, ey] = this.pos(e);
      const along = s.dx ? (ex - bx) * s.dx : (ey - by) * s.dy;
      const across = s.dx ? Math.abs(ey - by) : Math.abs(ex - bx);
      if (across < 0.55 && along > -0.05 && along < 0.95) {
        s.n++;
        this.crushedN++;
        this.killEnemy(e, 'crush', s.dx, s.dy);
      }
    }
  }
  endSlide(s) {
    this.slides.splice(this.slides.indexOf(s), 1);
    const b = s.b;
    b.c = s.c;
    b.r = s.r;
    b.sliding = false;
    this.grid[b.r][b.c] = b;
    this.placeBlock(b, b.c, b.r);
    if (s.dist) this.hooks.audio.play('thud', 0.7);
    if (s.n) {
      const sc = C.scores.crush[Math.min(s.n, 4) - 1];
      this.addScore(sc, b.c, b.r, '#9dd8ff');
      this.hooks.audio.play('angry', 0.8);
    }
    this.checkLine();
  }
  breakBlock(b) {
    b.breakT = C.breakT;
    if (!b.crackImg) {
      const { T, x, y } = this.B;
      b.crackImg = this.add.image(x + b.c * T, y + b.r * T, this.K.crack).setOrigin(0, 0).setDepth(depthOf(b.r, 2));
    }
    this.hooks.audio.play('crack', 0.8);
  }
  breakTick(dt) {
    for (const b of this.blocks.slice()) {
      if (b.breakT <= 0) continue;
      b.breakT -= dt;
      if (b.crackImg) b.crackImg.setAlpha(1);
      if (b.breakT > 0) continue;
      this.shatter(b);
      if (b.egg) {
        this.eggsLeft--;
        this.eggsBroken++;
        this.addScore(C.scores.egg, b.c, b.r, '#ffe27a');
        this.hooks.audio.play('pickup', 0.7);
      } else this.addScore(C.scores.ice);
      this.removeBlock(b);
      this.updateLeft();
    }
  }
  shatter(b) {
    const [px, py] = this.cellXY(b.c, b.r);
    this.shards(px, py, 10);
    this.puff(px, py, 3, 0.9);
    this.hooks.audio.play('shatter', 0.8);
  }
  checkLine() {
    if (this.lineDone) return;
    const line = spinLine(this.grid);
    if (!line) return;
    this.lineDone = true;
    const bonus = line.edge ? C.scores.lineEdge : C.scores.line;
    const mid = line.cells.slice().sort((a, b) => a.c - b.c || a.r - b.r)[1];
    this.addScore(bonus, mid.c, mid.r, '#9dff7a');
    this.popup(this.hooks.t('line'), mid.c, Math.max(0, mid.r - 1), '#9dff7a', 36);
    for (const e of this.enemies) if (e.mode !== 'dead') this.stunEnemy(e, C.lineStun);
    for (const cl of line.cells) {
      const [px, py] = this.cellXY(cl.c, cl.r);
      this.sparks(px, py, 10);
      const img = this.add.image(px, py, 'glowG').setBlendMode(Phaser.BlendModes.ADD).setDepth(Z.fx).setScale((this.B.T * 2.4) / 160);
      this.fx.push({ img, life: 1.4, t: 0, vy: 0 });
    }
    this.p.eat = 1.1;
    this.hooks.audio.play('pickup');
    this.hooks.audio.play('register', 0.8);
    this.hooks.audio.play('applause', 0.5);
  }

  // ---------- düşmanlar ----------
  /** Yumurtalı bloktan düşman çıkar (sahadaki sayı info.active'den azsa) */
  hatchTick(dt) {
    this.hatchCd -= dt;
    const alive = this.enemies.filter((e) => e.mode !== 'dead').length;
    if (alive >= this.info.active || this.eggsLeft <= 0 || this.hatchCd > 0) return;
    const p = this.p;
    const eggs = this.blocks.filter((b) => b.egg && !b.sliding && b.breakT <= 0);
    if (!eggs.length) return;
    const far = eggs.filter((b) => Math.abs(b.c - p.c) + Math.abs(b.r - p.r) >= 4);
    const list = far.length ? far : eggs;
    const b = list[Math.floor(Math.random() * list.length)];
    this.hatchCd = alive === 0 && this.playT < 3 ? 0.5 : C.hatchGap;
    this.eggsLeft--;
    this.shatter(b);
    this.removeBlock(b);
    this.addEnemy(b.c, b.r, b.egg);
    this.hooks.audio.play('hatch', 0.8);
  }
  addEnemy(c, r, type) {
    const img = this.sprite('items').setScale((this.B.T * (type === 'gull' ? GULL : PIR)) / UNIT);
    const stars = [0, 1, 2].map(() => this.add.image(0, 0, 'star').setVisible(false).setDepth(Z.fx - 2));
    const e = { type, c, r, tc: c, tr: r, t: 0, moving: false, face: 'D', hface: -1, mode: 'hatch', timer: C.hatchT, anim: Math.random(), img, stars, wait: 0, chewB: null };
    this.enemies.push(e);
    this.updateLeft();
    return e;
  }
  dropEnemy(e) {
    e.img.destroy();
    for (const s of e.stars) s.destroy();
  }
  stunEnemy(e, t) {
    if (e.moving) {
      if (e.t > 0.5) (e.c = e.tc), (e.r = e.tr);
      e.moving = false;
      e.t = 0;
    }
    if (e.chewB) {
      e.chewB.chew = 0;
      if (e.chewB.crackImg && e.chewB.breakT <= 0) e.chewB.crackImg.destroy(), (e.chewB.crackImg = null);
      e.chewB = null;
    }
    e.mode = 'stun';
    e.timer = Math.max(e.timer || 0, t);
  }
  killEnemy(e, how, dx = 0, dy = 0) {
    if (e.chewB) {
      e.chewB.chew = 0;
      if (e.chewB.crackImg && e.chewB.breakT <= 0) e.chewB.crackImg.destroy(), (e.chewB.crackImg = null);
      e.chewB = null;
    }
    const [x, y] = this.pos(e);
    e.mode = 'dead';
    e.timer = 0.7;
    e.how = how;
    e.dx = dx;
    e.dy = dy;
    e.dc = x;
    e.dr = y;
    for (const s of e.stars) s.setVisible(false);
    const [px, py] = this.cellXY(x, y);
    this.sparks(px, py, 6);
    this.puff(px, py, 3, 0.8);
    this.updateLeft();
  }
  speedOf(e) {
    return C.walk * this.speedK * (e.type === 'gull' ? C.gullK : 1) * (this.playT > C.angryAt ? C.angryK : 1);
  }
  enemyTick(e, dt) {
    e.anim += dt;
    if (e.mode === 'dead') {
      e.timer -= dt;
      if (e.timer <= 0) {
        this.dropEnemy(e);
        this.enemies.splice(this.enemies.indexOf(e), 1);
        this.updateLeft();
      }
      return;
    }
    if (e.mode === 'hatch' || e.mode === 'stun') {
      e.timer -= dt;
      if (e.timer <= 0) (e.mode = 'walk'), (e.wait = 0.15);
      return;
    }
    if (e.mode === 'chew') {
      const b = e.chewB;
      if (!b || b.sliding || this.grid[b.r][b.c] !== b) {
        e.mode = 'walk';
        e.chewB = null;
        return;
      }
      b.chew += dt;
      if (Math.random() < dt * 6) {
        const [px, py] = this.cellXY(b.c, b.r);
        this.shards(px, py, 1);
      }
      if (b.chew >= C.chewT) {
        e.chewB = null;
        e.mode = 'walk';
        this.shatter(b);
        this.removeBlock(b);
      }
      return;
    }
    if (e.wait > 0 && !e.moving) {
      e.wait -= dt;
      return;
    }
    this.advance(e, dt, this.speedOf(e), () => this.enemyDecide(e), null);
  }
  /** (c, r) hücresinde (ya da oraya giden) başka düşman var mı */
  enemyAt(c, r, self) {
    return this.enemies.some((o) => o !== self && o.mode !== 'dead' && ((o.c === c && o.r === r) || (o.moving && o.tc === c && o.tr === r)));
  }
  enemyDecide(e) {
    const p = this.p;
    const goal = p.moving && p.t > 0.5 ? { c: p.tc, r: p.tr } : { c: p.c, r: p.r };
    const ok = (d) => {
      const nc = e.c + DIRS[d][0],
        nr = e.r + DIRS[d][1];
      return this.free(nc, nr) && !this.enemyAt(nc, nr, e);
    };
    let d = null;
    if (Math.random() > 0.18) d = routeTo(this.grid, e, goal, (c, r) => this.enemyAt(c, r, e) || this.slideAt(c, r));
    if (d && !ok(d)) d = null;
    if (!d) {
      // yol yok: Popeye'ye doğru bloğu kemir (korsan) ya da rastgele yürü
      const toward = [];
      if (Math.abs(p.c - e.c) >= Math.abs(p.r - e.r)) toward.push(p.c < e.c ? 'L' : 'R', p.r < e.r ? 'U' : 'D');
      else toward.push(p.r < e.r ? 'U' : 'D', p.c < e.c ? 'L' : 'R');
      if (e.type === 'pirate' && Math.random() < this.info.chew * 0.5) {
        for (const td of toward) {
          const nc = e.c + DIRS[td][0],
            nr = e.r + DIRS[td][1];
          const b = inside(nc, nr) && this.grid[nr][nc];
          if (b && b.kind === 'ice' && !b.egg && b.breakT <= 0 && !b.chew) {
            e.mode = 'chew';
            e.chewB = b;
            e.face = td;
            if (DIRS[td][0]) e.hface = DIRS[td][0];
            b.chew = 0.001;
            const { T, x, y } = this.B;
            if (!b.crackImg) b.crackImg = this.add.image(x + b.c * T, y + b.r * T, this.K.crack).setOrigin(0, 0).setDepth(depthOf(b.r, 2)).setAlpha(0);
            this.hooks.audio.play('crack', 0.4, 0.8);
            return false;
          }
        }
      }
      const opts = DLIST.filter(ok);
      if (!opts.length) {
        e.wait = 0.3;
        return false;
      }
      const keep = opts.includes(e.face) && Math.random() < 0.6 ? e.face : null;
      d = keep || opts[Math.floor(Math.random() * opts.length)];
    }
    this.go(e, d);
    return true;
  }

  /** Popeye ile düşman çarpışması */
  touchTick() {
    const p = this.p;
    const [hx, hy] = this.pos(p);
    for (const e of this.enemies) {
      if (e.mode === 'dead' || e.mode === 'hatch') continue;
      const [ex, ey] = this.pos(e);
      if (Math.abs(ex - hx) < 0.6 && Math.abs(ey - hy) < 0.6) {
        if (e.mode === 'stun') {
          this.addScore(C.scores.kick, Math.round(ex), Math.round(ey), '#9dff7a');
          this.hooks.audio.play('push', 1, 1.3);
          this.hooks.audio.play('angry', 0.6, 1.4);
          this.killEnemy(e, 'kick', DIRS[p.face][0], DIRS[p.face][1]);
        } else if (p.grace <= 0) {
          this.die();
          return;
        }
      }
    }
  }
  die() {
    if (this.state !== 'play') return;
    const p = this.p;
    p.mode = 'dead';
    p.anim = 0;
    this.hooks.audio.play('die');
    this.mode('dying');
    this.timer = C.deathPause;
  }
  /** Ölünce: labirent aynen kalır, Popeye düşmanlardan uzak boş bir hücrede belirir */
  respawn() {
    const p = this.p;
    let best = null,
      bestK = -1e9;
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++) {
        if (!this.free(c, r) || this.enemyAt(c, r)) continue;
        let near = 99;
        for (const e of this.enemies) if (e.mode !== 'dead') near = Math.min(near, Math.abs(e.c - c) + Math.abs(e.r - r));
        const k = Math.min(near, 6) * 10 - (Math.abs(c - 8) + Math.abs(r - 6));
        if (k > bestK) (bestK = k), (best = { c, r });
      }
    Object.assign(p, { c: best.c, r: best.r, tc: best.c, tr: best.r, t: 0, moving: false, mode: 'stand', anim: 0, pushT: 0, pend: false, grace: C.graceT, face: 'D' });
    for (const e of this.enemies) if (e.mode === 'walk' || e.mode === 'chew') e.wait = 0.8;
    this.hooks.input.reset();
  }
  beginClear() {
    const tm = this.playT;
    let tb = 0;
    for (const [lim, v] of C.timeBonus)
      if (tm <= lim) {
        tb = v;
        break;
      }
    this.clearBonus = tb;
    this.result = { time: Math.round(tm), crushed: this.crushedN, eggs: this.eggsBroken };
    this.addScore(tb);
    this.hooks.save.unlock(this.stage + 1);
    this.hooks.audio.play('clear');
    this.hooks.audio.play(this.stage % 4 === 0 ? 'victory' : 'applause', 0.6);
    this.p.mode = 'win';
    this.p.anim = 0;
    this.mode('clearing');
    this.timer = C.clearPause;
  }

  // ---------- efektler ----------
  fxTick(dt) {
    for (const f of this.fx) {
      f.t += dt;
      const k = Math.min(1, f.t / f.life);
      f.vy = (f.vy || 0) + (f.g || 0) * dt;
      f.img.x += (f.vx || 0) * dt;
      f.img.y += f.vy * dt;
      if (f.spin) f.img.rotation += f.spin * dt;
      if (f.grow) f.img.setScale(f.img.scale * (1 + f.grow * dt));
      if (!f.text) f.img.setAlpha(1 - k);
      else if (k > 0.6) f.img.setAlpha(1 - (k - 0.6) / 0.4);
    }
    const dead = this.fx.filter((f) => f.t >= f.life);
    for (const f of dead) f.img.destroy();
    if (dead.length) this.fx = this.fx.filter((f) => f.t < f.life);
    for (const f of this.flakes) {
      f.ph += dt;
      f.img.x += (f.vx + Math.sin(f.ph * 1.3) * 12) * dt;
      f.img.y += f.vy * dt;
      if (f.img.y > 730) (f.img.y = -10), (f.img.x = rand(0, this.W + 60));
      if (f.img.x < -20) f.img.x = this.W + 10;
      if (f.img.x > this.W + 20) f.img.x = -10;
    }
  }

  // ---------- çizim ----------
  draw(dt) {
    const { T, x, y } = this.B;
    const now = this.time.now / 1000;
    const play = this.state !== 'menu';
    // duvar sarsıntısı
    let sx = 0,
      sy = 0;
    if (this.shake) {
      const k = this.shake.t / 0.35;
      sx = this.shake.dx * Math.sin(now * 70) * 6 * k;
      sy = this.shake.dy * Math.sin(now * 70) * 6 * k;
    }
    this.frame.setPosition(this.B.x - this.B.f + sx, this.B.y - this.B.f + sy);
    // bloklar
    const eggOn = this.showEggs > 0 && Math.floor(this.showEggs * 5) % 2 === 0;
    for (const b of this.blocks) {
      if (!b.img) continue;
      if (b.sliding) {
        const s = this.slides.find((o) => o.b === b);
        if (s) this.placeBlock(b, s.c + s.dx * s.f, s.r + s.dy * s.f);
      }
      if (b.egg2) b.egg2.setAlpha(eggOn ? 0.75 : 0);
      if (b.crackImg && b.breakT <= 0) b.crackImg.setAlpha(Math.min(1, b.chew / C.chewT));
      if (b.chew > 0 && b.breakT <= 0) b.img.x = x + b.c * T + Math.sin(now * 50) * T * 0.03;
      if (b.kind === 'spin' && this.lineDone) b.img.setTint(Math.floor(now * 8) % 2 ? 0xffffff : 0xd8ffb0);
    }
    // düşmanlar
    for (const e of this.enemies) {
      const im = e.img;
      let [px, py] = this.pos(e);
      if (e.mode === 'dead') (px = e.dc), (py = e.dr);
      let fx = x + (px + 0.5) * T,
        fy = y + (py + 1) * T - T * 0.05,
        flip = e.hface < 0,
        rot = 0,
        sy2 = 1,
        alpha = 1,
        frame;
      const gull = e.type === 'gull';
      const m = e.mode;
      if (gull) {
        frame = e.face === 'U' ? F.gull.back : F.gull.fly;
        fy -= Math.abs(Math.sin(e.anim * 6)) * T * 0.08;
      } else if (e.face === 'U' && e.moving) frame = F.pirate.back;
      else frame = e.moving ? (Math.floor(e.anim * 2.4) % 2 ? F.pirate.walk : F.pirate.stand) : F.pirate.stand;
      if (m === 'hatch') {
        const k = 1 - e.timer / C.hatchT;
        sy2 = 0.4 + 0.6 * k;
        alpha = 0.4 + 0.6 * k;
        fx += Math.sin(now * 40) * T * 0.04 * (1 - k);
        frame = gull ? F.gull.sit : F.pirate.jump;
      } else if (m === 'stun') {
        frame = gull ? F.gull.sit : F.pirate.jump;
        rot = Math.sin(now * 6) * 0.12;
      } else if (m === 'chew') {
        frame = F.pirate.walk;
        fx += Math.sin(now * 45) * T * 0.04;
      } else if (m === 'dead') {
        const k = 1 - e.timer / 0.7;
        frame = gull ? F.gull.sit : F.pirate.jump;
        if (e.how === 'crush') {
          sy2 = Math.max(0.15, 1 - k * 1.6);
          fx += e.dx * T * k * 0.6;
          fy += e.dy * T * k * 0.6;
        } else {
          rot = k * 6 * (e.dx || 1);
          fy -= Math.sin(k * Math.PI) * T * 0.8;
          fx += (e.dx || 0) * T * k * 1.5;
        }
        alpha = 1 - k * k;
      } else if (e.moving && !gull) fy -= Math.abs(Math.sin(e.anim * Math.PI * 2.4)) * T * 0.05;
      const base = (this.charScale(e));
      im.setFrame(frame).setFlipX(flip).setPosition(fx, fy).setRotation(rot).setAlpha(alpha);
      im.setScale(base, base * sy2);
      im.setDepth(depthOf(py, 6));
      if (this.playT > C.angryAt && m === 'walk') im.setTint(Math.floor(now * 6) % 2 ? 0xffb0a0 : 0xffffff);
      else im.clearTint();
      const showStars = m === 'stun';
      e.stars.forEach((s, i) => {
        s.setVisible(showStars);
        if (!showStars) return;
        const a = now * 4 + (i * Math.PI * 2) / 3;
        s.setPosition(fx + Math.cos(a) * T * 0.38, fy - T * 1.12 + Math.sin(a) * T * 0.12).setScale(T / 70);
        s.setDepth(depthOf(py, 8));
        if (e.timer < 1) s.setAlpha(Math.floor(now * 10) % 2 ? 1 : 0.3);
        else s.setAlpha(1);
      });
    }
    // Popeye
    const p = this.p;
    if (p) {
      const [px, py] = this.pos(p);
      let fx = x + (px + 0.5) * T,
        fy = y + (py + 1) * T - T * 0.04,
        frame = F.hero.stand,
        flip = p.hface < 0,
        rot = 0;
      const m = p.mode;
      if (p.eat > 0) frame = F.hero.spinach;
      else if (m === 'push') {
        frame = p.face === 'U' ? F.hero.pushUp : p.face === 'D' ? F.hero.crouch : F.hero.push;
        if (p.face === 'L') flip = true;
        if (p.face === 'R') flip = false;
        if (p.face === 'L' || p.face === 'R') fx += DIRS[p.face][0] * T * 0.12;
        else fy += DIRS[p.face][1] * T * 0.08;
      } else if (m === 'dead') {
        frame = F.hero.dizzy;
        rot = Math.sin(p.anim * 14) * 0.15;
      } else if (m === 'win') {
        frame = F.hero.win;
        fy -= Math.abs(Math.sin(p.anim * 6)) * T * 0.25;
      } else if (p.face === 'U') {
        frame = F.hero.back;
        if (p.moving) flip = Math.floor(p.anim * 2.4) % 2 === 1;
      } else if (p.moving) {
        fy -= Math.abs(Math.sin(p.anim * Math.PI * 2.2)) * T * 0.07;
        rot = Math.sin(p.anim * Math.PI * 2.2) * 0.07;
      }
      this.hero.setFrame(frame).setFlipX(flip).setPosition(fx, fy).setRotation(rot).setDepth(depthOf(py, 7));
      const blink = p.grace > 0 && Math.floor(now * 10) % 2 === 0;
      this.hero.setVisible(play).setAlpha(blink ? 0.35 : 1);
      const glow = this.lineDone && this.enemies.some((e) => e.mode === 'stun');
      this.heroGlow.setVisible(play && glow).setPosition(fx, fy - T * 0.6).setDepth(depthOf(py, 5));
    }
  }
}
