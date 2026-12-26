// Izgara kuralları ve bölüm üretimi (oyun ve Node denetimi ortak kullanır).
// Oyun alanı COLS x ROWS hücre; çevresi buz tutmuş liman duvarı (oyun alanının dışında).
// Hücre: null boş, { kind: 'ice' | 'spin', egg: null | 'pirate' | 'gull' } blok.
export const COLS = 17;
export const ROWS = 11;
export const START = { c: 8, r: 6 };
export const DIRS = { L: [-1, 0], R: [1, 0], U: [0, -1], D: [0, 1] };
export const DLIST = ['L', 'R', 'U', 'D'];

/** Tohumlu rastgele sayı (aynı bölüm hep aynı labirent) */
export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
export const inside = (c, r) => c >= 0 && c < COLS && r >= 0 && r < ROWS;

/** Bölüm ayarları: kaç düşman (yumurtalı blok), aynı anda kaçı sahada, martı oranı, blok kemirme */
export function stageInfo(stage) {
  const s = Math.max(1, stage);
  return {
    eggs: Math.min(4 + Math.floor((s - 1) / 2), 11),
    active: Math.min(2 + Math.floor((s - 1) / 3), 4),
    gulls: s < 4 ? 0 : Math.min(0.15 + (s - 4) * 0.05, 0.5),
    chew: s < 3 ? 0 : Math.min(0.12 + (s - 3) * 0.04, 0.45),
    open: Math.max(0.06, 0.16 - s * 0.006), // labirentte fazladan açılan duvar oranı
  };
}

/**
 * Bölümü üretir: çift koordinatlı hücrelerle labirent (derinlik öncelikli), birkaç ek geçit,
 * yumurtalı bloklar (Popeye'den uzak) ve 3 ıspanak bloğu (başta aynı satır / sütunda değil).
 */
export function makeLevel(stage) {
  const R = rng(stage * 7919 + 104729);
  const info = stageInfo(stage);
  const g = Array.from({ length: ROWS }, () => Array(COLS).fill(1));
  const sc = START.c,
    sr = START.r;
  const seen = new Set([sc + ',' + sr]);
  const stack = [[sc, sr]];
  g[sr][sc] = 0;
  while (stack.length) {
    const [c, r] = stack[stack.length - 1];
    const opts = [];
    for (const d of DLIST) {
      const [dx, dy] = DIRS[d];
      const nc = c + dx * 2,
        nr = r + dy * 2;
      if (inside(nc, nr) && !seen.has(nc + ',' + nr)) opts.push([nc, nr, dx, dy]);
    }
    if (!opts.length) {
      stack.pop();
      continue;
    }
    const [nc, nr, dx, dy] = opts[Math.floor(R() * opts.length)];
    g[r + dy][c + dx] = 0;
    g[nr][nc] = 0;
    seen.add(nc + ',' + nr);
    stack.push([nc, nr]);
  }
  // ek geçitler (döngüler): kaçış yolu olsun
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++) if (g[r][c] && (c % 2 || r % 2) && R() < info.open) g[r][c] = 0;
  // başlangıç çevresi boş
  for (const [dx, dy] of [[0, 0], [-1, 0], [1, 0]]) g[sr + dy][sc + dx] = 0;

  const grid = g.map((row) => row.map((v) => (v ? { kind: 'ice', egg: null } : null)));
  const blocks = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (grid[r][c]) blocks.push({ c, r });
  const shuffle = (a) => {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(R() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  // ıspanak blokları: kenarda değil, farklı satır ve sütunlarda
  const spin = [];
  for (const b of shuffle(blocks.slice())) {
    if (spin.length === 3) break;
    if (b.c < 2 || b.c > COLS - 3 || b.r < 2 || b.r > ROWS - 3) continue;
    if (spin.some((s) => s.c === b.c || s.r === b.r || Math.abs(s.c - b.c) + Math.abs(s.r - b.r) < 4)) continue;
    spin.push(b);
    grid[b.r][b.c].kind = 'spin';
  }
  // yumurtalı bloklar: Popeye'den uzak
  let eggs = 0;
  for (const b of shuffle(blocks.slice())) {
    if (eggs === info.eggs) break;
    const k = grid[b.r][b.c];
    if (k.kind !== 'ice' || Math.abs(b.c - sc) + Math.abs(b.r - sr) < 5) continue;
    k.egg = R() < info.gulls ? 'gull' : 'pirate';
    eggs++;
  }
  return { grid, info, start: { c: sc, r: sr } };
}

/** Üç ıspanak bloğu yan yana mı (satır ya da sütun). Kenara değiyorsa edge = true */
export function spinLine(grid) {
  const s = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (grid[r][c] && grid[r][c].kind === 'spin') s.push({ c, r });
  if (s.length !== 3) return null;
  const rowLine = s.every((p) => p.r === s[0].r);
  const colLine = s.every((p) => p.c === s[0].c);
  if (!rowLine && !colLine) return null;
  const k = s.map((p) => (rowLine ? p.c : p.r)).sort((a, b) => a - b);
  if (k[1] !== k[0] + 1 || k[2] !== k[1] + 1) return null;
  const edge = s.some((p) => p.c === 0 || p.r === 0 || p.c === COLS - 1 || p.r === ROWS - 1);
  return { cells: s, edge };
}

/** BFS: from -> goal, boş hücrelerden; ilk adım yönünü döndürür (yoksa null). blocked(c, r): ek engel */
export function routeTo(grid, from, goal, blocked = () => false) {
  const key = (c, r) => r * COLS + c;
  const first = new Array(COLS * ROWS).fill(null);
  const seen = new Uint8Array(COLS * ROWS);
  const q = [[from.c, from.r]];
  seen[key(from.c, from.r)] = 1;
  let head = 0;
  while (head < q.length) {
    const [c, r] = q[head++];
    if (c === goal.c && r === goal.r) return first[key(c, r)];
    for (const d of DLIST) {
      const nc = c + DIRS[d][0],
        nr = r + DIRS[d][1];
      if (!inside(nc, nr)) continue;
      const k = key(nc, nr);
      if (seen[k] || grid[nr][nc] || (blocked(nc, nr) && !(nc === goal.c && nr === goal.r))) continue;
      seen[k] = 1;
      first[k] = c === from.c && r === from.r ? d : first[key(c, r)];
      q.push([nc, nr]);
    }
  }
  return null;
}
