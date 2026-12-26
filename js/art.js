// Görseller: sprite sayfaları (assets/sprites) + kodla çizilen kuzey limanı manzarası, buz blokları, ıspanak bloğu,
// buzlu liman duvarı ve kapak. Her çizim fonksiyonu tuval döndürür.
import { C, THEMES, board } from './config.js';
import { COLS, ROWS, makeLevel } from './logic.js';

// Sprite sayfaları: 4 sütun x 3 satır, kare hücre (tools/sprites.py üretir)
export const SHEETS = {
  hero: { file: 'hero.webp', cell: 256, base: 244 },
  items: { file: 'items.webp', cell: 256, base: 244 },
};
export const UNIT = 220; // tools/sprites.py: grubun en büyük karesinin boyu
export const F = {
  hero: { stand: 0, push: 1, flex: 2, crouch: 3, back: 4, pushUp: 5, hang: 6, crouchBack: 7, fall: 8, dizzy: 9, spinach: 10, win: 11 },
  ball: 0, spinach: 1, barrel: 2, buoy: 3,
  pirate: { stand: 4, walk: 5, jump: 6, back: 7 },
  gull: { sit: 8, fly: 9, back: 10 },
  coin: 11,
};

export const shade = (hex, k) => {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.max(0, Math.min(255, Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k))));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
};
const rgba = (hex, a) => {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
};
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function canvas(w, h) {
  const cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.ceil(w));
  cv.height = Math.max(1, Math.ceil(h));
  return cv;
}
function rrect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
function grad(g, x0, y0, x1, y1, stops) {
  const gr = g.createLinearGradient(x0, y0, x1, y1);
  stops.forEach((c, i) => gr.addColorStop(i / (stops.length - 1), c));
  return gr;
}

// ---------------- sprite sayfaları ----------------
export async function loadSheets(onProgress) {
  const names = Object.keys(SHEETS);
  const out = {};
  let done = 0;
  await Promise.all(
    names.map(
      (n) =>
        new Promise((res) => {
          const img = new Image();
          const url = './assets/sprites/' + SHEETS[n].file + '?v=' + C.surum;
          const end = () => {
            if (img.naturalWidth) out[n] = img;
            done++;
            onProgress?.(done / names.length);
            res();
          };
          img.onload = end;
          // Test sunucusu (raw.githack) görselleri başka kökenden verir: CORS ile istenmezse tuval kirlenir ve sahne açılmaz.
          img.onerror = () => {
            if (img.crossOrigin) {
              img.crossOrigin = null;
              img.src = url;
            } else end();
          };
          img.crossOrigin = 'anonymous';
          img.src = url;
        }),
    ),
  );
  return out;
}
/** Sprite karesini tuvale çizer: (x, y) = ayak noktası, hh = ekrandaki boy */
export function putFrame(g, img, frame, x, y, hh, { flip = false, rot = 0 } = {}) {
  if (!img) return;
  const cell = 256,
    sx = (frame % 4) * cell,
    sy = Math.floor(frame / 4) * cell,
    k = hh / UNIT;
  g.save();
  g.translate(x, y);
  if (rot) g.rotate(rot);
  if (flip) g.scale(-1, 1);
  g.drawImage(img, sx, sy, cell, cell, -cell * 0.5 * k, -244 * k, cell * k, cell * k);
  g.restore();
}

// ---------------- bloklar (T x T) ----------------
/** Buz bloğu: yarı saydam camgöbeği, eğimli kenar, iç parıltı, ince çatlaklar */
export function iceTex(T, theme, v = 0) {
  const cv = canvas(T, T);
  const g = cv.getContext('2d');
  seed = 17 + v * 31;
  const b = theme.ice,
    m = Math.max(1, T * 0.03),
    r = T * 0.14;
  // gölge
  g.fillStyle = 'rgba(10,30,60,0.35)';
  rrect(g, m + T * 0.03, m + T * 0.05, T - m * 2, T - m * 2, r);
  g.fill();
  // gövde
  g.fillStyle = grad(g, 0, 0, T, T, [shade(b, 0.55), b, shade(b, -0.28)]);
  rrect(g, m, m, T - m * 2 - T * 0.03, T - m * 2 - T * 0.04, r);
  g.fill();
  // iç yüz (daha açık)
  const e = T * 0.14;
  g.fillStyle = grad(g, e, e, T - e, T - e, [rgba('#ffffff', 0.55), rgba(b, 0.15), rgba('#ffffff', 0.25)]);
  rrect(g, e, e, T - e * 2 - T * 0.03, T - e * 2 - T * 0.04, r * 0.6);
  g.fill();
  // üst-sol parlama
  g.fillStyle = 'rgba(255,255,255,0.85)';
  g.beginPath();
  g.ellipse(T * 0.3, T * 0.24, T * 0.16, T * 0.05, -0.5, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,0.7)';
  g.beginPath();
  g.arc(T * 0.17, T * 0.4, T * 0.03, 0, Math.PI * 2);
  g.fill();
  // ince çatlaklar
  g.strokeStyle = 'rgba(255,255,255,0.55)';
  g.lineWidth = Math.max(1, T * 0.02);
  for (let i = 0; i < 2; i++) {
    let x = T * (0.35 + rnd() * 0.4),
      y = T * (0.45 + rnd() * 0.3);
    g.beginPath();
    g.moveTo(x, y);
    for (let j = 0; j < 3; j++) {
      x += (rnd() - 0.5) * T * 0.22;
      y += (rnd() - 0.3) * T * 0.16;
      g.lineTo(x, y);
    }
    g.stroke();
  }
  // kenar çizgisi
  g.strokeStyle = rgba('#0d3a63', 0.55);
  g.lineWidth = Math.max(1.5, T * 0.035);
  rrect(g, m, m, T - m * 2 - T * 0.03, T - m * 2 - T * 0.04, r);
  g.stroke();
  // üst kar
  g.fillStyle = 'rgba(255,255,255,0.92)';
  g.beginPath();
  g.moveTo(m + r, m + 1);
  for (let x = m + r; x <= T - r - T * 0.03; x += T * 0.08) g.lineTo(x, m + T * (0.03 + rnd() * 0.05));
  g.lineTo(T - r - T * 0.03, m + 1);
  g.closePath();
  g.fill();
  return cv;
}
/** Ispanak bloğu: altın çerçeveli buz, içinde ıspanak kutusu */
export function spinTex(T, theme, items) {
  const cv = canvas(T, T);
  const g = cv.getContext('2d');
  const m = Math.max(1, T * 0.03),
    r = T * 0.14;
  g.fillStyle = 'rgba(10,30,60,0.35)';
  rrect(g, m + T * 0.03, m + T * 0.05, T - m * 2, T - m * 2, r);
  g.fill();
  g.fillStyle = grad(g, 0, 0, T, T, ['#fff6b8', '#f2b52b', '#b06b0e']);
  rrect(g, m, m, T - m * 2 - T * 0.03, T - m * 2 - T * 0.04, r);
  g.fill();
  const e = T * 0.1;
  g.fillStyle = grad(g, 0, e, 0, T - e, ['#e6fbff', shade(theme.ice, 0.2), shade(theme.ice, -0.1)]);
  rrect(g, e, e, T - e * 2 - T * 0.03, T - e * 2 - T * 0.04, r * 0.6);
  g.fill();
  if (items) putFrame(g, items, F.spinach, T * 0.485, T * 0.84, T * 0.66);
  g.fillStyle = 'rgba(200,245,255,0.35)';
  rrect(g, e, e, T - e * 2 - T * 0.03, T - e * 2 - T * 0.04, r * 0.6);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,0.85)';
  g.beginPath();
  g.ellipse(T * 0.3, T * 0.22, T * 0.14, T * 0.045, -0.5, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#6a3a06';
  g.lineWidth = Math.max(1.5, T * 0.035);
  rrect(g, m, m, T - m * 2 - T * 0.03, T - m * 2 - T * 0.04, r);
  g.stroke();
  return cv;
}
/** Kırılırken / kemirilirken bloğun üstüne binen çatlak */
export function crackTex(T) {
  const cv = canvas(T, T);
  const g = cv.getContext('2d');
  seed = 9;
  g.strokeStyle = 'rgba(255,255,255,0.95)';
  g.lineWidth = Math.max(1.5, T * 0.04);
  g.lineCap = 'round';
  const cx = T * 0.48,
    cy = T * 0.5;
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + rnd() * 0.5;
    let x = cx,
      y = cy;
    g.beginPath();
    g.moveTo(x, y);
    for (let j = 0; j < 3; j++) {
      const l = T * (0.1 + rnd() * 0.1);
      x += Math.cos(a + (rnd() - 0.5) * 0.8) * l;
      y += Math.sin(a + (rnd() - 0.5) * 0.8) * l;
      g.lineTo(x, y);
    }
    g.stroke();
  }
  g.strokeStyle = 'rgba(20,70,120,0.6)';
  g.lineWidth = Math.max(1, T * 0.015);
  g.stroke();
  return cv;
}
/** Buz kırıntısı */
export function shardTex(theme) {
  const cv = canvas(14, 12);
  const g = cv.getContext('2d');
  g.fillStyle = shade(theme.ice, 0.35);
  g.beginPath();
  g.moveTo(0, 12);
  g.lineTo(5, 0);
  g.lineTo(14, 6);
  g.lineTo(9, 12);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,0.8)';
  g.fillRect(4, 3, 3, 3);
  return cv;
}
/** Kar tozu bulutu */
export function puffTex() {
  const cv = canvas(48, 48);
  const g = cv.getContext('2d');
  const gr = g.createRadialGradient(24, 24, 2, 24, 24, 24);
  gr.addColorStop(0, 'rgba(255,255,255,0.95)');
  gr.addColorStop(1, 'rgba(220,240,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 48, 48);
  return cv;
}
export function glowCanvas(color, size = 96) {
  const cv = canvas(size, size);
  const g = cv.getContext('2d');
  const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gr.addColorStop(0, color);
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, size, size);
  return cv;
}
/** Parıltı yıldızı */
export function sparkTex() {
  const cv = canvas(40, 40);
  const g = cv.getContext('2d');
  g.fillStyle = '#fffbe0';
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2,
      r = i % 2 ? 4 : 19;
    g.lineTo(20 + Math.cos(a) * r, 20 + Math.sin(a) * r);
  }
  g.fill();
  return cv;
}
/** Sersem yıldızı (sarı, beş köşe) */
export function starTex() {
  const cv = canvas(32, 32);
  const g = cv.getContext('2d');
  g.fillStyle = '#ffe04a';
  g.strokeStyle = '#7a4a00';
  g.lineWidth = 2.5;
  g.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i / 10) * Math.PI * 2,
      r = i % 2 ? 6 : 14;
    g.lineTo(16 + Math.cos(a) * r, 16 + Math.sin(a) * r);
  }
  g.closePath();
  g.fill();
  g.stroke();
  return cv;
}
/** Kar tanesi */
export function flakeTex() {
  const cv = canvas(12, 12);
  const g = cv.getContext('2d');
  const gr = g.createRadialGradient(6, 6, 0, 6, 6, 6);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 12, 12);
  return cv;
}

// ---------------- manzara ----------------
/** Gök (kutup ışığı), karlı dağlar, buz tutmuş deniz, liman feneri; oyun alanı zemini (deniz buzu) */
export function backTex(W, theme = THEMES[0]) {
  const cv = canvas(W, 720);
  const g = cv.getContext('2d');
  seed = 3;
  const horizon = 400;
  g.fillStyle = grad(g, 0, 0, 0, horizon, theme.sky);
  g.fillRect(0, 0, W, horizon);
  if (theme.aurora) {
    for (let k = 0; k < 3; k++) {
      g.save();
      g.globalCompositeOperation = 'lighter';
      const col = ['rgba(90,255,170,', 'rgba(110,190,255,', 'rgba(200,120,255,'][k];
      for (let x = 0; x < W; x += 6) {
        const y = 90 + k * 40 + Math.sin(x / (140 + k * 40) + k) * 40 + Math.sin(x / 53) * 8;
        const h = 90 + Math.sin(x / 90 + k * 2) * 40;
        const gr = g.createLinearGradient(0, y - h, 0, y);
        gr.addColorStop(0, col + '0)');
        gr.addColorStop(1, col + (0.16 - k * 0.04) + ')');
        g.fillStyle = gr;
        g.fillRect(x, y - h, 6, h);
      }
      g.restore();
    }
    for (let i = 0; i < 90; i++) {
      g.fillStyle = 'rgba(255,250,230,' + (0.3 + rnd() * 0.7) + ')';
      g.fillRect(rnd() * W, rnd() * horizon * 0.8, 2, 2);
    }
  } else {
    g.fillStyle = theme.sun;
    g.globalAlpha = 0.85;
    g.beginPath();
    g.arc(W * 0.8, 120, 46, 0, Math.PI * 2);
    g.fill();
    g.globalAlpha = 1;
  }
  // karlı dağlar
  for (let layer = 0; layer < 2; layer++) {
    const base = horizon - (layer ? 10 : 40);
    const col = layer ? shade(theme.far, 0.15) : theme.far;
    let x = -60;
    while (x < W + 60) {
      const w = 160 + rnd() * 220,
        h = (layer ? 90 : 160) + rnd() * 80;
      g.fillStyle = col;
      g.beginPath();
      g.moveTo(x, base);
      g.lineTo(x + w / 2, base - h);
      g.lineTo(x + w, base);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.85)';
      g.beginPath();
      g.moveTo(x + w / 2, base - h);
      g.lineTo(x + w / 2 - w * 0.14, base - h * 0.7);
      g.lineTo(x + w / 2 - w * 0.04, base - h * 0.76);
      g.lineTo(x + w / 2 + w * 0.05, base - h * 0.66);
      g.lineTo(x + w / 2 + w * 0.14, base - h * 0.72);
      g.fill();
      x += w * (0.55 + rnd() * 0.3);
    }
  }
  // fener
  const lx = W * 0.1;
  g.fillStyle = '#e9eef5';
  g.fillRect(lx - 15, horizon - 170, 30, 170);
  g.fillStyle = '#c64a3a';
  for (let i = 0; i < 3; i++) g.fillRect(lx - 15, horizon - 150 + i * 50, 30, 18);
  g.fillStyle = '#2a3a55';
  g.fillRect(lx - 19, horizon - 186, 38, 18);
  g.fillStyle = theme.sun;
  g.fillRect(lx - 11, horizon - 202, 22, 16);
  g.fillStyle = 'rgba(255,255,255,0.9)';
  g.beginPath();
  g.moveTo(lx - 22, horizon - 202);
  g.lineTo(lx, horizon - 222);
  g.lineTo(lx + 22, horizon - 202);
  g.fill();
  // buz tutmuş deniz + buzdağları
  g.fillStyle = grad(g, 0, horizon, 0, 720, [shade(theme.sea, 0.25), theme.sea, shade(theme.sea, -0.35)]);
  g.fillRect(0, horizon, W, 720 - horizon);
  for (let i = 0; i < 9; i++) {
    const x = rnd() * W,
      y = horizon + 8 + rnd() * 40,
      w = 30 + rnd() * 70;
    g.fillStyle = 'rgba(255,255,255,0.9)';
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + w * 0.3, y - w * 0.4);
    g.lineTo(x + w * 0.6, y - w * 0.25);
    g.lineTo(x + w, y);
    g.fill();
    g.fillStyle = rgba(theme.ice, 0.5);
    g.fillRect(x, y, w, 4);
  }
  g.strokeStyle = 'rgba(255,255,255,0.35)';
  g.lineWidth = 2;
  for (let i = 0; i < 50; i++) {
    const x = rnd() * W,
      y = horizon + 30 + rnd() * 300;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + 20 + rnd() * 40, y + (rnd() - 0.5) * 8);
    g.stroke();
  }
  // oyun alanı zemini: kalın deniz buzu, kar lekeleri, hafif kareler
  const B = board(W);
  g.save();
  g.beginPath();
  g.rect(B.x, B.y, B.w, B.h);
  g.clip();
  g.fillStyle = grad(g, 0, B.y, 0, B.y + B.h, ['#dff4ff', shade(theme.sea, 0.45), shade(theme.sea, 0.25)]);
  g.fillRect(B.x, B.y, B.w, B.h);
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++)
      if ((r + c) % 2) {
        g.fillStyle = 'rgba(40,90,140,0.06)';
        g.fillRect(B.x + c * B.T, B.y + r * B.T, B.T, B.T);
      }
  for (let i = 0; i < 26; i++) {
    g.fillStyle = 'rgba(255,255,255,' + (0.25 + rnd() * 0.35) + ')';
    g.beginPath();
    g.ellipse(B.x + rnd() * B.w, B.y + rnd() * B.h, 20 + rnd() * 50, 8 + rnd() * 16, rnd() * 3, 0, Math.PI * 2);
    g.fill();
  }
  g.strokeStyle = 'rgba(60,120,170,0.3)';
  g.lineWidth = 1.5;
  for (let i = 0; i < 18; i++) {
    let x = B.x + rnd() * B.w,
      y = B.y + rnd() * B.h;
    g.beginPath();
    g.moveTo(x, y);
    for (let j = 0; j < 4; j++) {
      x += (rnd() - 0.5) * 60;
      y += (rnd() - 0.5) * 40;
      g.lineTo(x, y);
    }
    g.stroke();
  }
  g.restore();
  return cv;
}
/** Oyun alanını saran buzlu liman duvarı (ayrı tuval: itilince sarsılır). Tuvalin sol üstü = (B.x - f, B.y - f) */
export function frameTex(W, theme = THEMES[0]) {
  const B = board(W);
  const f = B.f;
  const cv = canvas(B.w + f * 2, B.h + f * 2 + 12);
  const g = cv.getContext('2d');
  seed = 21;
  const ow = B.w + f * 2,
    oh = B.h + f * 2;
  // taş duvar (çerçeve), içi boş
  g.save();
  g.beginPath();
  rrect(g, 0, 0, ow, oh, 14);
  g.rect(f, f, B.w, B.h);
  g.clip('evenodd');
  g.fillStyle = grad(g, 0, 0, 0, oh, [shade(theme.stone, 0.25), theme.stone, shade(theme.stone, -0.3)]);
  g.fillRect(0, 0, ow, oh);
  // taşlar
  const sw = 34;
  for (let y = 0; y < oh; y += f / 1.5) {
    const off = Math.floor(y / (f / 1.5)) % 2 ? sw / 2 : 0;
    for (let x = -off; x < ow; x += sw) {
      g.fillStyle = shade(theme.stone, (rnd() - 0.5) * 0.25);
      g.fillRect(x + 1.5, y + 1.5, sw - 3, f / 1.5 - 3);
    }
  }
  g.restore();
  // üstte kar
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.moveTo(6, 4);
  for (let x = 6; x <= ow - 6; x += 10) g.lineTo(x, 2 + rnd() * 6);
  g.lineTo(ow - 6, f * 0.6);
  g.lineTo(6, f * 0.6);
  g.fill();
  // iç kenar gölgesi
  g.strokeStyle = 'rgba(10,30,60,0.55)';
  g.lineWidth = 3;
  g.strokeRect(f - 1.5, f - 1.5, B.w + 3, B.h + 3);
  // buz sarkıtları (alt kenar dışında ve üst iç kenarda)
  g.fillStyle = 'rgba(220,245,255,0.95)';
  for (let x = 10; x < ow - 10; x += 14 + rnd() * 18) {
    const h = 6 + rnd() * 12;
    g.beginPath();
    g.moveTo(x, oh - 2);
    g.lineTo(x + 4, oh - 2 + h);
    g.lineTo(x + 8, oh - 2);
    g.fill();
  }
  for (let x = f + 8; x < ow - f - 8; x += 22 + rnd() * 30) {
    const h = 5 + rnd() * 9;
    g.beginPath();
    g.moveTo(x, f);
    g.lineTo(x + 3, f + h);
    g.lineTo(x + 6, f);
    g.fill();
  }
  g.strokeStyle = 'rgba(255,255,255,0.4)';
  g.lineWidth = 2;
  rrect(g, 1, 1, ow - 2, oh - 2, 14);
  g.stroke();
  return cv;
}

// ---------------- kapak / yükleme ekranı ----------------
export function drawCover(width, height, images) {
  const cv = canvas(width, height);
  const g = cv.getContext('2d');
  const theme = THEMES[1];
  g.drawImage(backTex(width, theme), 0, 0);
  const B = board(width);
  const T = B.T;
  g.drawImage(frameTex(width, theme), B.x - B.f, B.y - B.f);
  const lv = makeLevel(3);
  const ice = iceTex(T, theme),
    spin = spinTex(T, theme, images.items);
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++) {
      const k = lv.grid[r][c];
      if (k) g.drawImage(k.kind === 'spin' ? spin : ice, B.x + c * T, B.y + r * T);
    }
  if (images.items) {
    putFrame(g, images.items, F.pirate.walk, B.x + T * 12.5, B.y + T * 5 - 2, T * 1.25, { flip: true });
    putFrame(g, images.items, F.gull.fly, B.x + T * 14.5, B.y + T * 9 - 2, T * 1.2, { flip: true });
  }
  // büyük Popeye
  if (images.hero) {
    const hx = width * 0.3,
      hy = 704;
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.beginPath();
    g.ellipse(hx, hy - 4, 120, 22, 0, 0, Math.PI * 2);
    g.fill();
    putFrame(g, images.hero, F.hero.win, hx, hy, 400);
  }
  // başlık
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const tx = width * 0.3,
    ty = 118;
  g.lineJoin = 'round';
  g.font = '104px Lilita, Arial Black, sans-serif';
  g.lineWidth = 22;
  g.strokeStyle = '#0a1835';
  g.strokeText('POPEYE', tx, ty);
  g.fillStyle = grad(g, 0, ty - 50, 0, ty + 50, ['#fff27a', '#ffb32b', '#f07a1d']);
  g.fillText('POPEYE', tx, ty);
  g.font = '112px Lilita, Arial Black, sans-serif';
  g.lineWidth = 22;
  g.strokeText('ICE', tx, ty + 98);
  g.fillStyle = grad(g, 0, ty + 46, 0, ty + 150, ['#ffffff', '#a8ecff', '#3aa6e0']);
  g.fillText('ICE', tx, ty + 98);
  g.fillStyle = 'rgba(255,255,255,0.9)';
  for (const [dx, dy, s] of [[-150, 70, 9], [160, 76, 7], [120, 150, 6], [-120, 156, 5]]) {
    g.beginPath();
    g.arc(tx + dx, ty + dy, s, 0, Math.PI * 2);
    g.fill();
  }
  return cv;
}

/** Sprite karesinin tek renk silüeti (buzun içindeki gizli düşman için) */
export function silTex(img, frame, color, size = 128) {
  const cv = canvas(size, size);
  const g = cv.getContext('2d');
  if (img) putFrame(g, img, frame, size / 2, size * 0.96, size * 0.9);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color;
  g.fillRect(0, 0, size, size);
  return cv;
}
