// Girdi: soldaki yön tablası (basılı tutulur, parmak kaydırılarak yön değişir), sağda itme düğmesi, klavye.
import { platform } from './platform.js';

const HOLD = {
  ArrowLeft: 'L', KeyA: 'L', Numpad4: 'L',
  ArrowRight: 'R', KeyD: 'R', Numpad6: 'R',
  ArrowUp: 'U', KeyW: 'U', Numpad8: 'U',
  ArrowDown: 'D', KeyS: 'D', Numpad2: 'D',
};
const TAP = { Space: 'push', KeyZ: 'push', KeyX: 'push', KeyJ: 'push', KeyK: 'push', Enter: 'push', NumpadEnter: 'push', Numpad0: 'push' };

export async function fullscreen() {
  if (platform.isNativeApp()) return;
  try {
    if (document.fullscreenElement || document.webkitFullscreenElement) {
      screen.orientation?.unlock?.();
      await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    } else {
      const root = document.documentElement;
      await (root.requestFullscreen || root.webkitRequestFullscreen).call(root);
      await screen.orientation?.lock?.('landscape');
    }
  } catch {}
}

export class Input {
  /** pad: yön tablası öğesi, digs: { push } düğmesi */
  constructor(pad, digs, back, unlock) {
    this.pad = pad;
    this.digs = digs;
    this.keys = []; // basılı klavye yönleri (son basılan sonda)
    this.touch = null; // yön tablasından gelen yön
    this.queue = [];
    for (const [act, el] of Object.entries(digs)) {
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        unlock();
        el.classList.add('pressed');
        this.tap(act);
      });
      const up = () => el.classList.remove('pressed');
      for (const n of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(n, up);
    }
    // yön tablası: merkeze göre açı -> 4 yön; ortadaki küçük alan boş
    let id = null;
    const read = (e) => {
      const b = pad.getBoundingClientRect();
      const dx = e.clientX - (b.left + b.width / 2),
        dy = e.clientY - (b.top + b.height / 2);
      const dead = b.width * 0.1;
      let d = null;
      if (Math.hypot(dx, dy) > dead) d = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'L' : 'R') : dy < 0 ? 'U' : 'D';
      this.setTouch(d);
    };
    pad.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      unlock();
      id = e.pointerId;
      try {
        pad.setPointerCapture(id);
      } catch {}
      read(e);
    });
    pad.addEventListener('pointermove', (e) => {
      if (e.pointerId === id) read(e);
    });
    const end = (e) => {
      if (e.pointerId !== id) return;
      id = null;
      this.setTouch(null);
    };
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(n, end);

    window.addEventListener('pointerdown', unlock, true);
    window.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      const k = e.code;
      if (k in HOLD || k in TAP) e.preventDefault();
      if (e.repeat) return;
      unlock();
      if (k === 'KeyO') fullscreen();
      if (k === 'Escape' || k === 'KeyP') back();
      if (k in HOLD) {
        this.keys = this.keys.filter((d) => d !== HOLD[k]);
        this.keys.push(HOLD[k]);
      }
      if (k in TAP) {
        this.tap(TAP[k]);
        this.digs[TAP[k]]?.classList.add('pressed');
      }
    });
    window.addEventListener('keyup', (e) => {
      if (e.code in HOLD) this.keys = this.keys.filter((d) => d !== HOLD[e.code]);
      if (e.code in TAP) this.digs[TAP[e.code]]?.classList.remove('pressed');
    });
    window.addEventListener('blur', () => (this.keys = []));
  }
  setTouch(d) {
    if (d === this.touch) return;
    this.touch = d;
    this.pad.dataset.dir = d || '';
  }
  /** Şu an basılı yön: 'L' 'R' 'U' 'D' ya da null */
  dir() {
    return this.touch || this.keys[this.keys.length - 1] || null;
  }
  tap(act) {
    if (this.queue.length < 2) this.queue.push(act);
  }
  take() {
    return this.queue.length ? this.queue.shift() : null;
  }
  reset() {
    this.queue.length = 0;
    this.keys = [];
    this.setTouch(null);
    for (const el of Object.values(this.digs)) el.classList.remove('pressed');
  }
}
