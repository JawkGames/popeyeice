// Ekranlar, menüler, HUD, bölüm seçimi ve açılış (yükleme) ekranı.
import { platform } from './platform.js';
import { ads } from './ads.js';
import { Save } from './save.js';
import { Localization } from './i18n.js';
import { LANGUAGES } from './lang/index.js';
import { AudioManager } from './audio.js';
import { C, THEMES, board } from './config.js';
import { loadSheets, drawCover, putFrame, iceTex, F } from './art.js';
import { GameScene } from './game.js';
import { Input, fullscreen } from './input.js';

platform.applyBodyClass();
const $ = (id) => document.getElementById(id);
const native = platform.isNativeApp();
const save = new Save(),
  loc = new Localization(save.settings.lang),
  audio = new AudioManager(save.settings),
  t = (k, v) => loc.t(k, v);
const input = new Input($('dpad'), { push: $('push') }, back, () => audio.unlock());
const panel = $('panel'),
  shade = $('shade');
let scene = null,
  phaser = null,
  images = {},
  selecting = false,
  busy = false,
  prior = 'play';

// ---- ekran boyu: yükseklik 720 sabit, en ekran oranına göre (kenarlarda boşluk yok) ----
let W = 1280;
function resize() {
  const a = innerWidth / innerHeight;
  W = Math.round(Math.max(960, Math.min(1720, 720 * a)));
  const zoom = Math.min(innerWidth / W, innerHeight / 720);
  const s = $('screen').style;
  s.setProperty('--w', W + 'px');
  s.setProperty('--zoom', zoom);
  s.setProperty('--side', board(W).x + 'px');
  if (phaser) phaser.scale.resize(W, 720);
  paintCover();
}
window.addEventListener('resize', resize);

// ---- yükleme / kapak (siyah-beyazdan soldan sağa renklenir) ----
let coverPos = 0;
function paintCover() {
  if (!images.hero) return;
  const art = drawCover(W, 720, images);
  for (const id of ['cover', 'tint']) {
    const cv = $(id);
    cv.width = W;
    cv.height = 720;
    cv.getContext('2d').drawImage(art, 0, 0);
  }
  $('tint').style.clipPath = 'inset(0 ' + (100 - coverPos * 100) + '% 0 0)';
}

// ---- yazılar ----
function soundIcon() {
  const n = audio.soundState;
  $('sound').innerHTML =
    '<svg viewBox="0 0 50 50"><path d="M3 18H12L25 7V43L12 32H3Z" fill="currentColor"/><path d="' +
    (n === 2 ? 'M31 17L46 33 M31 33L46 17' : n ? 'M32 18Q39 25 32 32' : 'M31 17Q40 25 31 33 M39 10Q54 25 39 40') +
    '" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/></svg>';
}
function words() {
  for (const el of document.querySelectorAll('[data-word]')) el.textContent = t(el.dataset.word);
  $('best').textContent = '★  ' + t('best') + '  ' + save.hiScore;
  $('language').textContent = loc.info().flag + '  ' + loc.info().name;
  $('play').textContent = save.unlocked > 1 ? t('play') + '  ·  ' + t('stage') + ' ' + save.unlocked : t('play');
  soundIcon();
}
function draw(id, fn) {
  const cv = $(id);
  const g = cv.getContext('2d');
  g.clearRect(0, 0, cv.width, cv.height);
  fn(g, cv.width);
}
let last = {};
function hud() {
  if (!scene || !scene.level) return;
  if (last.score !== scene.score) $('score').textContent = last.score = scene.score;
  const shown = Math.max(0, scene.lives - (scene.state === 'menu' ? 0 : 1));
  if (last.lives !== shown) $('livesN').textContent = '×' + (last.lives = shown);
  if (last.stage !== scene.stage) $('stage').textContent = last.stage = scene.stage;
  if (last.left !== scene.left) $('leftN').textContent = '×' + (last.left = scene.left);
  const tm = Math.floor(scene.playT || 0);
  if (last.tm !== tm) $('timeN').textContent = (last.tm = tm) + 's';
  const pw = Boolean(scene.lineDone);
  if (last.pw !== pw) $('hudC').classList.toggle('power', (last.pw = pw));
}

// ---- panel ----
function button(label, fn, primary = false) {
  const el = document.createElement('button');
  el.textContent = label;
  if (primary) el.className = 'primary';
  el.onclick = () => {
    if (!busy) fn();
  };
  panel.append(el);
  return el;
}
function line(text, cls) {
  const p = document.createElement('p');
  p.textContent = text;
  if (cls) p.className = cls;
  panel.append(p);
  return p;
}
function title(text, light = false) {
  const h = document.createElement('h1');
  h.textContent = text;
  panel.replaceChildren(h);
  shade.hidden = false;
  shade.classList.toggle('light', light);
}
function stats(rows) {
  const box = document.createElement('div');
  box.className = 'stats';
  for (const [k, v, cls] of rows) {
    const a = document.createElement('span'),
      b = document.createElement('b');
    a.textContent = k;
    b.textContent = v;
    if (cls) b.className = cls;
    box.append(a, b);
  }
  panel.append(box);
}
function languages() {
  selecting = true;
  title(t('language'));
  button('×', back).className = 'close';
  const group = document.createElement('div');
  group.className = 'langs';
  panel.append(group);
  for (const l of LANGUAGES) {
    const el = button(l.flag + ' ' + l.name, async () => {
      busy = true;
      if (await loc.setLanguage(l.code)) {
        save.settings.lang = l.code;
        save.flush();
        words();
      }
      busy = false;
      back();
    });
    if (l.code === loc.lang) el.className = 'cur';
    group.append(el);
  }
}
/** Bölüm seçimi: açılmış bölümler */
function levels() {
  selecting = true;
  title(t('levels'));
  button('×', back).className = 'close';
  const group = document.createElement('div');
  group.className = 'langs lv';
  panel.append(group);
  const n = Math.max(20, Math.min(save.unlocked + 4, 99));
  for (let i = 1; i <= n; i++) {
    const open = i <= save.unlocked;
    const el = button(open ? String(i) : '🔒', () => {
      if (!open) return;
      selecting = false;
      scene.start(i);
    });
    if (!open) el.disabled = true;
    if (i === save.unlocked) el.className = 'cur';
    group.append(el);
  }
}

// Bölümde ilk kez çıkan şeyin ipucu (harita içeriğine göre)
function tipFor(s) {
  const tips = [];
  if (s.stage === 1) tips.push('howto', 'tipPush', 'tipBreak');
  if (s.stage === 2) tips.push('tipWall', 'tipStun');
  if (s.stage === 3) tips.push('tipSpinach');
  if (s.info.chew > 0 && !save.seen('chew')) tips.push('tipChew');
  if (s.info.gulls > 0 && !save.seen('gull')) tips.push('tipGull');
  if (s.stage === 5) tips.push('tipTime');
  return tips;
}
function resultRows(r) {
  return [
    [t('time'), r.time + 's'],
    [t('crushed'), String(r.crushed), r.crushed ? 'good' : ''],
    [t('eggs'), String(r.eggs), r.eggs ? 'good' : ''],
    [t('timeB'), '+' + scene.clearBonus, scene.clearBonus ? 'good' : ''],
  ];
}

function display(state) {
  const home = state === 'menu';
  $('match').hidden = home;
  $('home').hidden = !home;
  $('loading').hidden = !home;
  shade.hidden = true;
  if (state !== 'play') input.reset();
  last = {};
  if (home) {
    words();
    return;
  }
  hud();
  const menu = () => scene.mode('menu');
  switch (state) {
    case 'intro': {
      title(t('stage') + ' ' + scene.stage, true);
      line(t('goal', { n: scene.left }));
      const tips = scene.lives === scene.livesAtStart ? tipFor(scene) : [];
      for (const k of tips) line(t(k), 'tip');
      if (tips.length) {
        scene.timer = C.intro + tips.length * 2.3;
        scene.showEggs = scene.timer + 0.8;
      }
      if (scene.info.chew > 0) save.mark('chew');
      if (scene.info.gulls > 0) save.mark('gull');
      break;
    }
    case 'pause':
      title(t('paused'));
      button(t('resume'), back, true);
      button(t('restart'), () => {
        shade.hidden = true;
        scene.restartLevel();
      });
      button(t('menu'), menu);
      break;
    case 'clear': {
      const r = scene.result;
      title(t('clear'));
      stats(resultRows(r));
      line(t('score') + '  ' + scene.score);
      button(
        t('next'),
        async () => {
          busy = true;
          await ads.maybeInterstitial();
          busy = false;
          scene.next();
          if (document.hidden) pause();
        },
        true,
      );
      button(t('menu'), menu);
      break;
    }
    case 'over': {
      audio.play('gameover');
      title(t('gameover'));
      line(t('score') + '  ' + scene.score + '   ★  ' + t('best') + '  ' + save.hiScore);
      if (!scene.used) {
        const msg = line(t('extraLife'));
        button(
          (native ? '▶  ' : '') + t('continue'),
          async () => {
            busy = true;
            const ok =
              native && !ads.ready.rewarded && ads.ready.rewardedInterstitial
                ? await ads.showRewardedInterstitial()
                : await ads.showRewarded();
            busy = false;
            if (ok) {
              scene.continueGame();
              if (document.hidden) pause();
            } else msg.textContent = t('adFail');
          },
          true,
        );
      }
      button(t('retry'), () => scene.start(scene.stage), scene.used);
      button(t('menu'), menu);
      break;
    }
  }
}

function pause() {
  if (!scene) return;
  input.reset();
  if (['play', 'intro', 'dying', 'clearing'].includes(scene.state)) {
    prior = scene.state;
    scene.mode('pause');
  }
}
function back() {
  if (busy || !scene) return;
  if (selecting) {
    selecting = false;
    shade.hidden = true;
  } else if (scene.state === 'pause') {
    scene.state = prior;
    display(prior === 'intro' ? 'intro' : 'play');
  } else if (scene.state === 'over' || scene.state === 'clear') scene.mode('menu');
  else if (scene.state === 'menu') {
    // Android: menüde geri tuşu iki kez basılınca çıkar
    const now = Date.now();
    const exit = now - (back.at || 0) < 2000;
    back.at = now;
    return exit ? 'exit' : '';
  } else pause();
}
function background(hidden) {
  if (hidden) {
    pause();
    save.flush();
  }
  audio.setBackground(hidden || ads.busy);
}
window.addEventListener('blur', pause);
window.iceBack = () => back() || '';
window.addEventListener('pagehide', () => background(true));
window.addEventListener('pageshow', () => background(document.hidden));
document.addEventListener('visibilitychange', () => background(document.hidden));
$('pause').onclick = pause;
$('full').onclick = fullscreen;
$('play').onclick = () => scene && scene.start(save.unlocked);
$('levels').onclick = levels;
$('language').onclick = languages;
$('sound').onclick = () => {
  audio.cycleSound();
  save.flush();
  soundIcon();
};
document.addEventListener('click', (e) => {
  if (e.target.closest('button') && !e.target.closest('.dig')) audio.play('click', 0.6);
});
document.addEventListener('contextmenu', (e) => e.preventDefault());
// Tarayıcıda ilk dokunuşta tam ekran + yatay
if (!native)
  window.addEventListener(
    'pointerdown',
    (e) => {
      if (!document.fullscreenElement && !e.target.closest('#full') && matchMedia('(pointer:coarse)').matches) fullscreen();
    },
    { once: true },
  );

// ---- açılış ----
async function boot() {
  resize();
  $('version').textContent = 'v' + C.surum;
  let sounds = 0;
  const pics = loadSheets().then((x) => Object.assign(images, x));
  const snd = audio.preload((v) => (sounds = v));
  await Promise.all([pics, document.fonts.load('100px Lilita').catch(() => {})]);
  paintCover();
  draw('head', (g, s) => putFrame(g, images.hero, F.hero.stand, s / 2, s * 0.98, s * 0.95));
  draw('leftI', (g, s) => putFrame(g, images.items, F.pirate.stand, s / 2, s * 0.98, s * 0.95));
  draw('pushI', (g, s) => {
    g.drawImage(iceTex(s * 0.5, THEMES[0]), s * 0.47, s * 0.3);
    putFrame(g, images.hero, F.hero.push, s * 0.36, s * 0.86, s * 0.66);
  });
  await new Promise((resolve) => {
    let prev = performance.now();
    (function frame(now) {
      coverPos = Math.min(0.15 + sounds * 0.85, coverPos + (now - prev) / 900);
      prev = now;
      $('tint').style.clipPath = 'inset(0 ' + (100 - coverPos * 100) + '% 0 0)';
      if (coverPos < 1) requestAnimationFrame(frame);
      else resolve();
    })(prev);
  });
  await Promise.all([snd, loc.init()]);
  phaser = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'board',
    width: W,
    height: 720,
    transparent: false,
    backgroundColor: '#0b1a3d',
    scale: { mode: Phaser.Scale.NONE },
    scene: new GameScene({
      input,
      audio,
      save,
      images,
      t,
      ui: display,
      ready(s) {
        scene = s;
        window.__scene = s;
        $('tools').hidden = false;
        display('menu');
        ads.init(audio);
      },
    }),
    audio: { noAudio: true },
    input: { keyboard: false, mouse: false, touch: false },
    banner: false,
  });
  (function loop() {
    hud();
    requestAnimationFrame(loop);
  })();
}
boot();
