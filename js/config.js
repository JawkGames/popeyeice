// Popeye Ice — tüm ayarlar tek yerde.
import { deviceLanguage } from './lang/index.js';
import { COLS, ROWS } from './logic.js';
export const DEFAULT_SETTINGS = { lang: deviceLanguage(), musicOff: false, muted: false };

// AdMob kimlikleri (tek merkez). appId Android manifestine scripts/hazirla.js ile yazılır.
export const AD_CONFIG = {
  appId: 'ca-app-pub-7983529419004158~5869648899',
  interstitialId: 'ca-app-pub-7983529419004158/7482113466',
  rewardedId: 'ca-app-pub-7983529419004158/9934208952',
  rewardedInterstitialId: 'ca-app-pub-7983529419004158/6799587180',
  isTestMode: false,
  interstitialCooldown: 100, // sn: iki geçiş reklamı arası en az
  afterRewardQuiet: 60, // sn: ödüllü reklamdan sonra geçiş reklamı yok
};

// Ekran: yükseklik 720 sabit, en W 960..1720. Üstte HUD, iki yanda dokunmatik düğme sütunları, ortada oyun alanı.
// Oyun alanının çevresinde FRAME kalınlığında buzlu liman duvarı.
export const LAYOUT = { hud: 78, side: 214, bottom: 10, frame: 18 };
/** Oyun alanı ölçüsü: karo boyu T ve sol üst köşe (duvar hariç) */
export function board(W) {
  const f = LAYOUT.frame;
  const T = Math.floor(Math.min((W - LAYOUT.side * 2 - f * 2) / COLS, (720 - LAYOUT.hud - LAYOUT.bottom - f * 2) / ROWS));
  const x = Math.round((W - T * COLS) / 2);
  const y = Math.round(LAYOUT.hud + f + (720 - LAYOUT.hud - LAYOUT.bottom - f * 2 - T * ROWS) / 2);
  return { T, x, y, w: T * COLS, h: T * ROWS, f };
}

export const C = {
  surum: '0.03',
  lives: 3,
  maxLives: 9,
  lifeEvery: 30000, // her bu kadar puanda +1 can
  // hızlar: karo / sn
  walk: 4.4,
  slide: 13,
  gullK: 1.22, // martı, korsandan bu kadar hızlı
  angryAt: 80, // sn: bu süreden sonra düşmanlar hızlanır
  angryK: 1.28,
  pushT: 0.16, // itme pozu süresi
  breakT: 0.22, // kırılan blok çatlama süresi
  hatchT: 1.1, // yumurtadan çıkış (bu sürede zararsız)
  hatchGap: 1.6, // iki çıkış arası en az
  chewT: 1.5, // korsanın bloğu kemirme süresi
  stun: 4.5, // duvar sarsıntısı sersemletme
  lineStun: 9, // ıspanak çizgisi sersemletme
  graceT: 2.2, // yeniden doğunca dokunulmazlık
  intro: 2.4, // yumurtalı bloklar bu sürede yanıp söner
  deathPause: 1.9,
  clearPause: 1.8,
  scores: { crush: [400, 1600, 3200, 6400], egg: 500, kick: 100, ice: 30, line: 10000, lineEdge: 5000 },
  // bölüm süresi -> zaman bonusu
  timeBonus: [
    [30, 5000],
    [45, 2000],
    [60, 1000],
    [80, 500],
    [100, 100],
  ],
};
/** Düşman hızı (Popeye'ye oran): bölüm ilerledikçe artar */
export function enemySpeed(stage) {
  return Math.min(0.92, 0.52 + Math.min(stage, 30) * 0.014);
}
/** Sersemletme süresi bölüm ilerledikçe kısalır */
export function stunTime(stage, base = C.stun) {
  return Math.max(base * 0.55, base - stage * 0.08);
}

// Bölüm temaları (sırayla döner): gök, deniz buzu, uzak kıyı, buz rengi, duvar taşı, ışık
export const THEMES = [
  { name: 'dawn', sky: ['#7d8fd6', '#f7c6b4'], sea: '#9fc8e0', far: '#6f7fae', ice: '#8fe3ff', stone: '#8d97a8', sun: '#fff1d0', aurora: 0 },
  { name: 'aurora', sky: ['#061235', '#163f6b'], sea: '#3c6f94', far: '#14284f', ice: '#7fd6ff', stone: '#5f6c82', sun: '#e9f3ff', aurora: 1 },
  { name: 'noon', sky: ['#5db8ef', '#d8f1ff'], sea: '#b8e2f4', far: '#7aa6c2', ice: '#9becff', stone: '#97a2b1', sun: '#fffbe0', aurora: 0 },
  { name: 'blizzard', sky: ['#4d5d73', '#a8b8c8'], sea: '#8eaec4', far: '#56677d', ice: '#a6e2f5', stone: '#7b8696', sun: '#e4ecf3', aurora: 0, snow: 1 },
];
