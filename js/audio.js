const SOUNDS = 'register push applause angry pickup die clear gameover click life victory harbor'.split(' ');
// Kodla üretilen kısa sesler (dosya gerekmez): buz kayması, çatlama, kırılma, duvar sarsıntısı, sersemleme, yumurtadan çıkış, çınlama
function noise(ctx, dur) {
  const b = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = ctx.createBufferSource();
  s.buffer = b;
  return s;
}
function env(ctx, out, vol, a, dur) {
  const g = ctx.createGain();
  const t = ctx.currentTime;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  g.connect(out);
  return g;
}
function filtered(ctx, out, dur, type, f0, f1, vol, a = 0.005) {
  const n = noise(ctx, dur),
    f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.setValueAtTime(f0, ctx.currentTime);
  f.frequency.exponentialRampToValueAtTime(f1, ctx.currentTime + dur);
  n.connect(f);
  f.connect(env(ctx, out, vol, a, dur));
  n.start();
}
function tone(ctx, out, type, f0, f1, vol, dur, delay = 0) {
  const o = ctx.createOscillator(),
    g = ctx.createGain(),
    t = ctx.currentTime + delay;
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, ctx.currentTime);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  g.connect(out);
  o.start(ctx.currentTime);
  o.stop(t + dur + 0.05);
}
const SYNTH = {
  // buz bloğu kayar: yüksek sürtünme hışırtısı
  slide(ctx, out, vol) {
    filtered(ctx, out, 0.45, 'bandpass', 3800, 1400, 0.5 * vol, 0.02);
    filtered(ctx, out, 0.3, 'highpass', 6000, 3000, 0.18 * vol, 0.01);
  },
  // çatlama: kısa kuru tıkırtılar
  crack(ctx, out, vol) {
    for (let i = 0; i < 3; i++) filtered(ctx, out, 0.05, 'highpass', 2500, 1800, 0.6 * vol, 0.002 + i * 0.0001);
    tone(ctx, out, 'square', 1800, 900, 0.08 * vol, 0.06, 0.03);
  },
  // kırılma: cam gibi dağılan buz
  shatter(ctx, out, vol) {
    filtered(ctx, out, 0.4, 'highpass', 5000, 1500, 0.7 * vol);
    for (let i = 0; i < 6; i++) tone(ctx, out, 'triangle', 2200 + Math.random() * 2400, 1400 + Math.random() * 800, 0.12 * vol, 0.12 + Math.random() * 0.1, i * 0.03 + Math.random() * 0.02);
  },
  // duvar sarsıntısı: alçak gümbürtü
  rumble(ctx, out, vol) {
    filtered(ctx, out, 0.5, 'lowpass', 400, 80, 1.1 * vol, 0.01);
    tone(ctx, out, 'sine', 70, 40, 0.8 * vol, 0.45);
  },
  // sersemleme: aşağı inen cıvıltı
  stun(ctx, out, vol) {
    for (let i = 0; i < 3; i++) tone(ctx, out, 'sine', 1400 - i * 260, 900 - i * 200, 0.22 * vol, 0.12, i * 0.09);
  },
  // yumurtadan çıkış: çatlama + yukarı çıkan ses
  hatch(ctx, out, vol) {
    filtered(ctx, out, 0.25, 'highpass', 4000, 2000, 0.5 * vol);
    tone(ctx, out, 'square', 220, 520, 0.12 * vol, 0.25, 0.05);
  },
  // ıspanak bloğu kırılmaz: metal çınlama
  clink(ctx, out, vol) {
    tone(ctx, out, 'triangle', 2600, 2500, 0.35 * vol, 0.35);
    tone(ctx, out, 'sine', 3900, 3800, 0.15 * vol, 0.25);
  },
  // blok durur: tok çarpma
  thud(ctx, out, vol) {
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(160, ctx.currentTime);
    o.frequency.exponentialRampToValueAtTime(50, ctx.currentTime + 0.25);
    o.connect(env(ctx, out, 0.9 * vol, 0.004, 0.28));
    o.start();
    o.stop(ctx.currentTime + 0.3);
    filtered(ctx, out, 0.18, 'lowpass', 900, 200, 0.4 * vol);
  },
};
const format = new Audio().canPlayType('audio/ogg; codecs="vorbis"') ? 'ogg' : 'mp3';
export class AudioManager {
  constructor(settings) {
    this.settings = settings;
    this.ctx = null;
    this.raw = new Map();
    this.buffers = new Map();
    this.track = null;
    this.hidden = false;
  }

  /** Efekt dosyalarını indirir; her dosyada onProgress(0..1) çağrılır */
  async preload(onProgress) {
    let done = 0;
    await Promise.all(
      SOUNDS.map(async (name) => {
        try {
          const res = await fetch(`./assets/audio/${name}.${format}`);
          if (res.ok) this.raw.set(name, await res.arrayBuffer());
        } catch (_) {
          /* ses inemezse oyun sessiz devam eder */
        }
        done++;
        if (onProgress) onProgress(done / SOUNDS.length);
      }),
    );
    if (this.ctx) this._decode();
  }

  _decode() {
    for (const [name, ab] of this.raw) {
      if (this.buffers.has(name)) continue;
      this.buffers.set(name, null);
      try {
        this.ctx.decodeAudioData(
          ab.slice(0),
          (buf) => {
            this.buffers.set(name, buf);
            if (name === 'harbor') this.music(buf);
          },
          () => {},
        );
      } catch (_) {
        /* yok say */
      }
    }
  }

  /** İlk dokunuşta ses motorunu açar */
  unlock() {
    if (this.hidden) return;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.sfxGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain.connect(this.ctx.destination);
      this.musicGain.connect(this.ctx.destination);
      this.applyVolumes();
      this._decode();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  }

  applyVolumes() {
    if (!this.ctx) return;
    this.sfxGain.gain.value = this.settings.muted ? 0 : 0.9;
    this.musicGain.gain.value = this.settings.muted || this.settings.musicOff ? 0 : 0.29;
  }

  /** 0 = hepsi açık, 1 = müzik kapalı, 2 = hepsi kapalı */
  get soundState() {
    return this.settings.muted ? 2 : this.settings.musicOff ? 1 : 0;
  }

  cycleSound() {
    const s = (this.soundState + 1) % 3;
    this.settings.musicOff = s >= 1;
    this.settings.muted = s === 2;
    this.applyVolumes();
    return s;
  }

  setBackground(hidden) {
    this.hidden = hidden;
    if (!this.ctx) return;
    try {
      if (hidden) this.ctx.suspend();
      else this.ctx.resume();
    } catch (_) {
      /* yok say */
    }
  }

  play(name, vol = 1, rate = 1) {
    if (!this.ctx || this.settings.muted || this.hidden) return;
    if (SYNTH[name]) return SYNTH[name](this.ctx, this.sfxGain, vol);
    const buf = this.buffers.get(name);
    if (!buf) return;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rate;
    const g = this.ctx.createGain();
    g.gain.value = vol;
    src.connect(g);
    g.connect(this.sfxGain);
    src.start();
  }

  music(buf) {
    if (this.track) return;
    const s = (this.track = this.ctx.createBufferSource());
    s.buffer = buf;
    s.loop = true;
    s.connect(this.musicGain);
    s.start();
  }
}
