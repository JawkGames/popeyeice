// Kayıt (localStorage): ayarlar ve rekor.

import { DEFAULT_SETTINGS } from './config.js';

const KEY = 'popeyeice.v1';

export class Save {
  constructor() {
    this.data = { settings: { ...DEFAULT_SETTINGS }, hiScore: 0, unlocked: 1, seen: {} };
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (raw && typeof raw === 'object') {
        Object.assign(this.data, raw);
        this.data.settings = { ...DEFAULT_SETTINGS, ...(raw.settings || {}) };
      }
    } catch (_) {
      /* bozuk kayıt: varsayılanlarla devam */
    }
    this._timer = null;
  }

  get settings() {
    return this.data.settings;
  }
  get hiScore() {
    return this.data.hiScore;
  }

  /** Diske yazmayı kısa süre erteler (sık çağrılsa da tek yazım) */
  touch() {
    if (this._timer) return;
    this._timer = setTimeout(() => {
      this._timer = null;
      this.flush();
    }, 400);
  }

  flush() {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.data));
    } catch (_) {
      /* depolama kapalıysa kayıtsız oynanır */
    }
  }

  get unlocked() {
    return Math.max(1, this.data.unlocked | 0);
  }
  /** n. bölüme kadar açık */
  unlock(n) {
    if (n > this.unlocked) {
      this.data.unlocked = n;
      this.touch();
    }
  }
  seen(k) {
    return Boolean(this.data.seen && this.data.seen[k]);
  }
  mark(k) {
    this.data.seen = this.data.seen || {};
    if (!this.data.seen[k]) {
      this.data.seen[k] = 1;
      this.touch();
    }
  }

  setHiScore(score) {
    if (score > this.data.hiScore) {
      this.data.hiScore = score;
      this.touch();
    }
  }
}
