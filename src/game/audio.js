'use strict';
// Procedural sound: synth voices, ambience and skill sound mapping.

const SND = { ctx: null, on: true, music: true, vol: 0.8, last: {} };

try {
  SND.on = localStorage.getItem('lane_snd') !== '0';
  SND.music = localStorage.getItem('lane_music') !== '0';
  const v = localStorage.getItem('lane_vol');
  if (v !== null && v !== '' && !isNaN(+v)) {
    SND.vol = Math.max(0, Math.min(1, +v / 100));
  }
} catch (e) {}

function sndInit() {
  if (SND.ctx) {
    if (SND.ctx.state === 'suspended' && SND.on) {
      SND.ctx.resume();
    }
    return;
  }
  const A = window.AudioContext || window.webkitAudioContext;
  if (!A) {
    return;
  }
  try {
    const c = (SND.ctx = new A());
    SND.master = c.createGain();
    SND.master.gain.value = 0.5 * SND.vol;
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    SND.master.connect(comp);
    comp.connect(c.destination);
    const n = c.sampleRate,
      b = c.createBuffer(1, n * 2, n),
      d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) {
      d[i] = Math.random() * 2 - 1;
    }
    SND.noise = b;
    // 混响：一段衰减噪声当脉冲响应，让打击声有空间感
    const L = Math.floor(n * 1.1),
      ir = c.createBuffer(2, L, n);
    for (let ch = 0; ch < 2; ch++) {
      const q = ir.getChannelData(ch);
      for (let i = 0; i < L; i++) {
        q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / L, 3.2);
      }
    }
    SND.rev = c.createConvolver();
    SND.rev.buffer = ir;
    const wet = c.createGain();
    wet.gain.value = 0.22;
    SND.rev.connect(wet);
    wet.connect(SND.master);
    ambInit();
    musicInit();
    if (!SND.on) {
      c.suspend();
    }
  } catch (e) {
    SND.ctx = null;
  }
}

function setVol(v) {
  SND.vol = Math.max(0, Math.min(1, v));
  if (SND.master) {
    SND.master.gain.setTargetAtTime(0.5 * SND.vol, SND.ctx.currentTime, 0.05);
  }
}

// 环境声：一路循环噪声（风），只在对局中响；河水声太吵已去掉
function ambInit() {
  const c = SND.ctx,
    loop = (type, f, q) => {
      const s = c.createBufferSource();
      s.buffer = SND.noise;
      s.loop = true;
      const fl = c.createBiquadFilter();
      fl.type = type;
      fl.frequency.value = f;
      fl.Q.value = q;
      const g = c.createGain();
      g.gain.value = 0;
      s.connect(fl);
      fl.connect(g);
      g.connect(SND.master);
      s.start();
      return { g, fl };
    };
  SND.amb = { wind: loop('lowpass', 360, 0.6), birdT: 5 };
}

// ---- Ambient background music, synthesised (no audio files) ----
// A slow minor-key loop: soft detuned pad chords (8 s each, long attack/release, low-passed)
// with an occasional plucked chord tone on top, sent through the shared reverb. Quiet by design
// so effects stay readable; follows the master volume and its own on/off setting.
const MUSIC = {
  // Dm - Bb - F - C, then Dm - Gm - Bb - A (MIDI note numbers)
  chords: [
    [50, 57, 62, 65],
    [46, 53, 58, 62],
    [41, 53, 57, 60],
    [48, 55, 60, 64],
    [50, 57, 62, 65],
    [43, 55, 58, 62],
    [46, 53, 58, 65],
    [45, 52, 57, 61]
  ],
  bar: 8,
  level: 0.07
};
const midiHz = m => 440 * Math.pow(2, (m - 69) / 12);
function musicInit() {
  const c = SND.ctx;
  SND.mus = { gain: c.createGain(), next: 0, i: 0, pluckT: 0 };
  SND.mus.gain.gain.value = 0;
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 1600;
  SND.mus.gain.connect(lp);
  lp.connect(SND.master);
  lp.connect(SND.rev);
}
function musicPad(notes, t0, len) {
  const c = SND.ctx,
    M = SND.mus;
  for (const n of notes) {
    for (const det of [-6, 6]) {
      const o = c.createOscillator(),
        g = c.createGain();
      o.type = n < 52 ? 'sine' : 'triangle';
      o.frequency.value = midiHz(n);
      o.detune.value = det;
      const peak = (n < 52 ? 0.5 : 0.22) / notes.length;
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(peak, t0 + 2.2);
      g.gain.setValueAtTime(peak, t0 + len - 1.5);
      g.gain.linearRampToValueAtTime(0, t0 + len + 1.5);
      o.connect(g);
      g.connect(M.gain);
      o.start(t0);
      o.stop(t0 + len + 1.6);
    }
  }
}
function musicPluck(note, t0) {
  const c = SND.ctx,
    o = c.createOscillator(),
    g = c.createGain();
  o.type = 'sine';
  o.frequency.value = midiHz(note);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(0.12, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0008, t0 + 1.8);
  o.connect(g);
  g.connect(SND.mus.gain);
  o.start(t0);
  o.stop(t0 + 1.9);
}
function musicTick() {
  const M = SND.mus;
  if (!M) {
    return;
  }
  const c = SND.ctx,
    t = c.currentTime;
  M.gain.gain.setTargetAtTime(SND.music ? MUSIC.level : 0, t, 1.2);
  if (!SND.music) {
    M.next = 0;
    return;
  }
  // Schedule one bar ahead; plucks land on a loose half-beat grid inside the current bar.
  if (!M.next || M.next < t) {
    M.next = t + 0.1;
  }
  if (M.next - t < 1) {
    const ch = MUSIC.chords[M.i % MUSIC.chords.length];
    musicPad(ch, M.next, MUSIC.bar);
    for (let k = 0; k < 4; k++) {
      if (Math.random() < 0.55) {
        const note = ch[1 + Math.floor(Math.random() * 3)] + 12 * (Math.random() < 0.5 ? 1 : 2);
        musicPluck(note, M.next + 1 + k * 1.75 + Math.random() * 0.3);
      }
    }
    M.next += MUSIC.bar;
    M.i++;
  }
}

function ambTick(dt, on) {
  const A = SND.amb;
  if (!A || !SND.ctx || SND.ctx.state !== 'running') {
    return;
  }
  musicTick();
  const t = SND.ctx.currentTime;
  let w = 0;
  if (on && G) {
    const T = G.t;
    w = 0.045 + 0.022 * Math.sin(T * 0.23) + 0.012 * Math.sin(T * 0.61);
    A.wind.fl.frequency.setTargetAtTime(300 + 120 * Math.sin(T * 0.4), t, 0.5);
    A.birdT -= dt;
    if (A.birdT <= 0) {
      A.birdT = rnd(7, 16);
      if (!G.ents.some(e => e.type === 'hero' && e.alive && G.t - e.lastHeroDmg < 6)) {
        sfx('bird', V.cam.x + rnd(-1400, 1400), V.cam.z + rnd(-900, 900), 0.8);
      }
    }
  }
  A.wind.g.gain.setTargetAtTime(w, t, 0.4);
}

function _env(g, t0, vol, dur) {
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
}

function _tone(t0, f0, f1, dur, type, vol, dest) {
  const c = SND.ctx,
    o = c.createOscillator(),
    g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t0);
  if (f1 !== f0) {
    o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
  }
  _env(g, t0, vol, dur);
  o.connect(g);
  g.connect(dest);
  o.start(t0);
  o.stop(t0 + dur + 0.03);
}

function _noise(t0, dur, ft, f0, f1, q, vol, dest) {
  const c = SND.ctx,
    s = c.createBufferSource(),
    f = c.createBiquadFilter(),
    g = c.createGain();
  s.buffer = SND.noise;
  f.type = ft;
  f.frequency.setValueAtTime(f0, t0);
  if (f1 !== f0) {
    f.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
  }
  f.Q.value = q;
  _env(g, t0, vol, dur);
  s.connect(f);
  f.connect(g);
  g.connect(dest);
  s.start(t0, Math.random() * (2 - Math.min(1.9, dur)));
  s.stop(t0 + dur + 0.03);
}

// 声音配方：T(延迟, 起始频率, 结束频率, 时长, 波形, 音量)，N(延迟, 时长, 滤波类型, 起始频率, 结束频率, Q, 音量)
const SFX = {
  hit: (T, N) => {
    N(0, 0.08, 'bandpass', 2400, 900, 1.3, 0.55);
    T(0, 170, 70, 0.09, 'sine', 0.55);
  },
  hitH: (T, N) => {
    N(0, 0.2, 'lowpass', 3200, 300, 0.8, 0.8);
    T(0, 130, 40, 0.22, 'sine', 1);
    T(0, 700, 220, 0.07, 'square', 0.1);
  },
  crit: (T, N) => {
    N(0, 0.22, 'lowpass', 4200, 260, 0.8, 0.9);
    T(0, 150, 38, 0.28, 'sine', 1);
    T(0, 1900, 900, 0.09, 'square', 0.08);
    T(0.02, 2600, 1400, 0.12, 'triangle', 0.12);
  },
  mhit: (T, N) => {
    N(0, 0.05, 'bandpass', 1800, 1200, 1.5, 0.25);
  },
  minion: (T, N) => {
    N(0, 0.05, 'bandpass', 1300, 700, 2, 0.18);
    T(0, 240, 160, 0.04, 'square', 0.03);
  },
  minionDie: (T, N) => {
    N(0, 0.18, 'lowpass', 1400, 200, 1, 0.25);
    T(0, 320, 90, 0.18, 'triangle', 0.08);
  },
  proj: (T, N) => {
    T(0, 900, 1500, 0.1, 'sine', 0.06);
    N(0, 0.1, 'highpass', 3000, 5000, 1, 0.08);
  },
  cannon: (T, N) => {
    T(0, 120, 45, 0.18, 'sine', 0.5);
    N(0, 0.22, 'lowpass', 2000, 200, 0.8, 0.45);
  },
  towerShot: (T, N) => {
    T(0, 520, 180, 0.35, 'sawtooth', 0.06);
    T(0, 1040, 360, 0.3, 'sine', 0.08);
    N(0, 0.3, 'bandpass', 2600, 800, 3, 0.18);
  },
  tower: (T, N) => {
    T(0, 240, 90, 0.26, 'sawtooth', 0.13);
    N(0, 0.22, 'lowpass', 1600, 250, 1, 0.45);
  },
  warn: (T, N) => {
    T(0, 880, 880, 0.09, 'square', 0.07);
    T(0.12, 880, 880, 0.09, 'square', 0.07);
  },
  towerDown: (T, N) => {
    N(0, 1.4, 'lowpass', 2200, 80, 0.7, 0.9);
    T(0, 70, 28, 1.2, 'sine', 1);
    [0, 0.18, 0.36, 0.6].forEach((a, i) => N(a, 0.25, 'bandpass', 900 - i * 150, 300, 2, 0.4));
  },
  swish: (T, N) => {
    N(0, 0.2, 'bandpass', 500, 3400, 2.2, 0.45);
  },
  heavy: (T, N) => {
    N(0, 0.32, 'bandpass', 300, 1800, 1.6, 0.55);
    T(0, 140, 60, 0.3, 'sine', 0.25);
  },
  slam: (T, N) => {
    T(0, 95, 32, 0.45, 'sine', 1);
    N(0, 0.45, 'lowpass', 2000, 120, 0.8, 0.75);
    N(0.02, 0.12, 'bandpass', 3000, 1200, 1.2, 0.3);
  },
  axe: (T, N) => {
    N(0, 0.4, 'bandpass', 300, 2000, 1.8, 0.6);
    N(0.15, 0.25, 'bandpass', 2000, 500, 2, 0.4);
    T(0, 120, 50, 0.35, 'sine', 0.3);
  },
  spin: (T, N) => {
    N(0, 0.32, 'bandpass', 600, 2600, 2.5, 0.5);
    N(0.12, 0.2, 'bandpass', 2600, 700, 2.5, 0.35);
  },
  spinTick: (T, N) => {
    N(0, 0.1, 'bandpass', 900, 2600, 2.5, 0.3);
  },
  dash: (T, N) => {
    N(0, 0.28, 'bandpass', 300, 2200, 1.4, 0.5);
    T(0, 180, 90, 0.25, 'sine', 0.15);
  },
  leap: (T, N) => {
    N(0, 0.35, 'bandpass', 400, 2400, 1.2, 0.45);
    T(0, 200, 520, 0.3, 'triangle', 0.08);
  },
  charge: (T, N) => {
    T(0, 110, 330, 0.6, 'sawtooth', 0.06);
    N(0, 0.6, 'bandpass', 300, 2400, 4, 0.25);
  },
  emp: (T, N) => {
    T(0, 600, 1200, 0.12, 'triangle', 0.12);
    T(0.06, 900, 1800, 0.14, 'sine', 0.08);
    N(0, 0.08, 'highpass', 3000, 6000, 1, 0.12);
  },
  grab: (T, N) => {
    N(0, 0.25, 'bandpass', 800, 2600, 3, 0.35);
    T(0, 300, 120, 0.25, 'square', 0.04);
  },
  chain: (T, N) => {
    for (let i = 0; i < 5; i++) {
      T(i * 0.035, 2200 + rnd(-300, 300), 1500, 0.05, 'square', 0.04);
    }
    N(0, 0.2, 'highpass', 2500, 5000, 2, 0.2);
  },
  chainPull: (T, N) => {
    for (let i = 0; i < 4; i++) {
      T(i * 0.05, 1800, 1100, 0.06, 'square', 0.04);
    }
    T(0, 160, 60, 0.3, 'sine', 0.4);
  },
  shield: (T, N) => {
    T(0, 420, 840, 0.4, 'sine', 0.12);
    T(0, 630, 1260, 0.4, 'sine', 0.07);
    N(0, 0.35, 'bandpass', 2000, 4000, 6, 0.12);
  },
  heal: (T, N) => {
    [523, 659, 784].forEach((f, i) => T(i * 0.05, f, f * 1.02, 0.45, 'sine', 0.1));
    N(0, 0.4, 'highpass', 4000, 7000, 1, 0.06);
  },
  roar: (T, N) => {
    T(0, 150, 95, 0.5, 'sawtooth', 0.14);
    T(0, 153, 96, 0.5, 'sawtooth', 0.12);
    N(0, 0.5, 'bandpass', 600, 300, 1.5, 0.4);
  },
  roarBig: (T, N) => {
    T(0, 110, 60, 0.8, 'sawtooth', 0.2);
    T(0, 113, 62, 0.8, 'sawtooth', 0.15);
    N(0, 0.7, 'lowpass', 2400, 200, 0.7, 0.55);
    T(0.05, 330, 660, 0.4, 'triangle', 0.12);
  },
  ult: (T, N) => {
    T(0, 90, 55, 0.6, 'sawtooth', 0.18);
    N(0, 0.5, 'lowpass', 2400, 200, 0.7, 0.5);
    T(0.05, 330, 660, 0.35, 'triangle', 0.12);
  },
  counter: (T, N) => {
    for (let i = 0; i < 6; i++) {
      N(i * 0.07, 0.07, 'bandpass', 1200 + i * 200, 2400, 3, 0.25);
    }
    T(0, 500, 700, 0.4, 'triangle', 0.05);
  },
  parryCast: (T, N) => {
    T(0, 1800, 1800, 0.5, 'sine', 0.08);
    T(0, 2700, 2700, 0.35, 'sine', 0.05);
    N(0, 0.05, 'highpass', 5000, 8000, 1, 0.2);
  },
  parry: (T, N) => {
    T(0, 2400, 2200, 0.6, 'triangle', 0.18);
    T(0, 3600, 3300, 0.4, 'sine', 0.1);
    N(0, 0.08, 'highpass', 3000, 8000, 1, 0.5);
  },
  thrust: (T, N) => {
    N(0, 0.12, 'bandpass', 1500, 5000, 3, 0.45);
    T(0, 800, 300, 0.1, 'square', 0.05);
  },
  vital: (T, N) => {
    [1047, 1319, 1568].forEach((f, i) => T(i * 0.06, f, f, 0.25, 'triangle', 0.08));
  },
  vitalHit: (T, N) => {
    T(0, 1568, 1568, 0.3, 'triangle', 0.14);
    T(0.04, 2093, 2093, 0.35, 'sine', 0.1);
    N(0, 0.06, 'highpass', 4000, 8000, 1, 0.3);
  },
  realm: (T, N) => {
    T(0, 60, 40, 1.4, 'sawtooth', 0.18);
    T(0, 90, 61, 1.4, 'sine', 0.3);
    N(0, 1.2, 'lowpass', 900, 120, 1, 0.4);
    T(0.2, 440, 220, 1, 'triangle', 0.06);
  },
  justice: (T, N) => {
    T(0, 600, 600, 0.15, 'triangle', 0.12);
    N(0, 0.6, 'lowpass', 5000, 200, 0.7, 0.9);
    T(0, 80, 30, 0.7, 'sine', 1);
    T(0.03, 1200, 600, 0.5, 'sawtooth', 0.06);
  },
  execute: (T, N) => {
    N(0, 0.5, 'lowpass', 4000, 150, 0.7, 0.9);
    T(0, 90, 30, 0.6, 'sine', 1);
    T(0, 500, 120, 0.3, 'sawtooth', 0.1);
  },
  stun: (T, N) => {
    [1500, 1800, 2200].forEach((f, i) => T(i * 0.05, f, f * 0.9, 0.25, 'triangle', 0.06));
  },
  knock: (T, N) => {
    T(0, 180, 60, 0.2, 'sine', 0.4);
    N(0, 0.2, 'bandpass', 500, 1500, 1.5, 0.3);
  },
  bloodRage: (T, N) => {
    T(0, 70, 140, 0.5, 'sawtooth', 0.2);
    N(0, 0.4, 'lowpass', 1500, 400, 1, 0.5);
    T(0.1, 220, 110, 0.4, 'square', 0.05);
  },
  drain: (T, N) => {
    T(0, 400, 150, 0.35, 'sine', 0.12);
    N(0, 0.3, 'bandpass', 1500, 500, 3, 0.25);
  },
  dodge: (T, N) => {
    N(0, 0.1, 'highpass', 2000, 6000, 1, 0.25);
  },
  item: (T, N) => {
    T(0, 330, 660, 0.25, 'triangle', 0.1);
    N(0, 0.25, 'bandpass', 800, 3000, 2, 0.3);
  },
  stasis: (T, N) => {
    T(0, 1200, 1200, 1, 'sine', 0.08);
    T(0, 1800, 1790, 1, 'sine', 0.06);
    N(0, 0.15, 'highpass', 4000, 8000, 1, 0.2);
  },
  potion: (T, N) => {
    for (let i = 0; i < 3; i++) {
      T(i * 0.09, 300 + i * 80, 600 + i * 80, 0.08, 'sine', 0.12);
    }
    T(0.3, 700, 900, 0.2, 'sine', 0.06);
  },
  ignite: (T, N) => {
    N(0, 0.5, 'bandpass', 600, 2400, 1.2, 0.45);
    T(0, 180, 90, 0.4, 'sawtooth', 0.06);
  },
  magic: (T, N) => {
    T(0, 260, 820, 0.24, 'sawtooth', 0.07);
    N(0, 0.24, 'bandpass', 1400, 4200, 4, 0.25);
  },
  flash: (T, N) => {
    N(0, 0.16, 'highpass', 2500, 7000, 1, 0.35);
    T(0, 1100, 2600, 0.12, 'sine', 0.1);
  },
  coin: (T, N) => {
    N(0, 0.025, 'highpass', 6500, 6500, 1, 0.12);
    T(0, 1976, 1976, 0.07, 'square', 0.045);
    T(0.065, 2637, 2637, 0.42, 'sine', 0.17);
    T(0.065, 5274, 5274, 0.28, 'sine', 0.035);
  }, // 叮——补刀进账
  // 各英雄普攻命中的声音：按武器区分（剑/斧/锤/拳…）
  aa_renekton: (T, N) => {
    N(0, 0.12, 'bandpass', 900, 380, 1.2, 0.5);
    T(0, 220, 85, 0.1, 'sawtooth', 0.1);
  },
  aa_darius: (T, N) => {
    N(0, 0.16, 'lowpass', 1500, 240, 0.9, 0.6);
    T(0, 140, 52, 0.15, 'sine', 0.6);
    T(0, 420, 190, 0.06, 'square', 0.05);
  },
  aa_aatrox: (T, N) => {
    N(0, 0.17, 'bandpass', 600, 1900, 1.5, 0.35);
    T(0.03, 170, 55, 0.16, 'sawtooth', 0.12);
  },
  aa_mordekaiser: (T, N) => {
    N(0, 0.1, 'lowpass', 1200, 200, 1, 0.4);
    T(0, 310, 295, 0.26, 'triangle', 0.18);
    T(0, 947, 930, 0.2, 'sine', 0.07);
  },
  aa_jax: (T, N) => {
    N(0, 0.06, 'bandpass', 2200, 1500, 3, 0.32);
    T(0, 520, 470, 0.09, 'triangle', 0.24);
  },
  aa_fiora: (T, N) => {
    N(0, 0.08, 'highpass', 3500, 6000, 1, 0.26);
    T(0.02, 2400, 2300, 0.13, 'sine', 0.08);
  },
  aa_tryndamere: (T, N) => {
    N(0, 0.1, 'bandpass', 3000, 1200, 1.4, 0.42);
    T(0, 1500, 1200, 0.08, 'triangle', 0.06);
  },
  aa_garen: (T, N) => {
    N(0, 0.14, 'bandpass', 1800, 600, 1.2, 0.45);
    T(0, 240, 95, 0.12, 'triangle', 0.18);
  },
  aa_sett: (T, N) => {
    N(0, 0.07, 'lowpass', 900, 200, 1, 0.7);
    T(0, 110, 42, 0.11, 'sine', 0.95);
  },
  lvl: (T, N) => {
    [523, 659, 784, 1047].forEach((f, i) => T(i * 0.07, f, f, 0.28, 'triangle', 0.16));
  },
  skillUp: (T, N) => {
    T(0, 880, 1320, 0.12, 'triangle', 0.1);
    T(0.08, 1320, 1320, 0.15, 'sine', 0.08);
  },
  kill: (T, N) => {
    [392, 523, 659, 784].forEach((f, i) => T(i * 0.03, f, f, 0.8, 'triangle', 0.14));
    T(0, 98, 45, 0.5, 'sine', 0.8);
    N(0, 0.35, 'lowpass', 2200, 250, 0.7, 0.5);
  },
  die: (T, N) => {
    [440, 370, 294, 220].forEach((f, i) => T(i * 0.15, f, f * 0.97, 0.4, 'triangle', 0.16));
  },
  win: (T, N) => {
    [
      [523, 0],
      [659, 0.12],
      [784, 0.24],
      [1047, 0.4]
    ].forEach(([f, a]) => {
      T(a, f, f, 0.7, 'triangle', 0.15);
      T(a, f * 2, f * 2, 0.5, 'sine', 0.05);
    });
    T(0.4, 262, 262, 1.2, 'triangle', 0.12);
    T(0.4, 392, 392, 1.2, 'triangle', 0.1);
  },
  lose: (T, N) => {
    [
      [392, 0],
      [349, 0.25],
      [311, 0.5],
      [262, 0.8]
    ].forEach(([f, a]) => T(a, f, f * 0.98, 0.8, 'triangle', 0.14));
    T(0.8, 131, 128, 1.4, 'sine', 0.3);
  },
  wave: (T, N) => {
    T(0, 220, 220, 0.5, 'sawtooth', 0.06);
    T(0, 330, 330, 0.5, 'sawtooth', 0.05);
    T(0.3, 294, 294, 0.7, 'sawtooth', 0.06);
    T(0.3, 440, 440, 0.7, 'sawtooth', 0.05);
  },
  respawn: (T, N) => {
    [392, 523, 784].forEach((f, i) => T(i * 0.08, f, f, 0.4, 'sine', 0.1));
    N(0, 0.5, 'highpass', 3000, 7000, 1, 0.08);
  },
  recall: (T, N) => {
    T(0, 520, 1040, 0.7, 'sine', 0.1);
    T(0.12, 780, 1560, 0.7, 'sine', 0.07);
  },
  port: (T, N) => {
    [784, 1047, 1568].forEach((f, i) => T(i * 0.06, f, f, 0.32, 'sine', 0.12));
  },
  buy: (T, N) => {
    T(0, 880, 880, 0.05, 'square', 0.06);
    T(0.05, 1320, 1320, 0.12, 'square', 0.06);
  },
  sell: (T, N) => {
    T(0, 1320, 1320, 0.05, 'square', 0.05);
    T(0.05, 880, 880, 0.1, 'square', 0.05);
  },
  no: (T, N) => {
    T(0, 170, 150, 0.07, 'square', 0.05);
  },
  ui: (T, N) => {
    T(0, 1400, 1100, 0.035, 'sine', 0.06);
  },
  step: (T, N) => {
    N(0, 0.05, 'lowpass', 500, 200, 1, 0.12);
  },
  heart: (T, N) => {
    T(0, 70, 50, 0.12, 'sine', 0.5);
    T(0.18, 65, 45, 0.14, 'sine', 0.4);
  },
  bird: (T, N) => {
    const f = rnd(2600, 3600),
      k = rnd(1.2, 1.5);
    for (let i = 0; i < 3; i++) {
      T(i * 0.11, f, f * k, 0.07, 'sine', 0.035);
    }
  }
};

const SFX_GAP = { step: 0.12, spinTick: 0.08, heart: 0.4, minion: 0.09, proj: 0.1 }; // 同一种声音的最短间隔

const SFX_WET = {
  ui: 0,
  coin: 0.15,
  step: 0,
  heart: 0,
  no: 0,
  buy: 0,
  sell: 0,
  bird: 0.6,
  towerDown: 0.6,
  justice: 0.5,
  realm: 0.6
}; // 混响比例

function sfx(k, x, y, v) {
  if (SIM) {
    return;
  }
  if (!SND.on || !SND.ctx || SND.ctx.state !== 'running') {
    return;
  }
  const c = SND.ctx,
    now = c.currentTime;
  if (SND.last[k] > now - (SFX_GAP[k] || 0.05)) {
    return;
  }
  let vol = v === undefined ? 1 : v,
    pan = 0;
  if (x !== undefined) {
    const d = Math.hypot(x - V.cam.x, y - V.cam.z);
    vol *= clamp(1.3 - d / 2000, 0, 1);
    if (vol < 0.04) {
      return;
    }
    pan = clamp((x - V.cam.x) / 1500, -0.85, 0.85);
  }
  SND.last[k] = now;
  const g = c.createGain();
  g.gain.value = vol;
  let out = g;
  if (c.createStereoPanner) {
    const p = c.createStereoPanner();
    p.pan.value = pan;
    g.connect(p);
    out = p;
  }
  out.connect(SND.master);
  const wet = SFX_WET[k] === undefined ? 0.35 : SFX_WET[k];
  let s = null;
  if (wet > 0) {
    s = c.createGain();
    s.gain.value = wet;
    out.connect(s);
    s.connect(SND.rev);
  }
  const t = now + 0.004;
  (SFX[k] || (() => {}))(
    (a, f0, f1, d, ty, vv) => _tone(t + a, f0, f1, d, ty, vv, g),
    (a, d, ft, f0, f1, q, vv) => _noise(t + a, d, ft, f0, f1, q, vv, g)
  );
  setTimeout(() => {
    try {
      g.disconnect();
      out.disconnect();
      if (s) {
        s.disconnect();
      }
    } catch (e) {}
  }, 3500);
}

// 技能施放声：[Q,W,E,R]；null 表示施放时不响，等命中瞬间再响
const SKILL_SFX = {
  renekton: ['spin', 'emp', 'dash', 'roarBig'],
  darius: ['charge', 'emp', null, 'leap'],
  aatrox: ['charge', 'heavy', 'dash', 'roarBig'],
  mordekaiser: ['charge', 'shield', null, 'charge'],
  jax: ['leap', 'emp', 'counter', 'charge'],
  fiora: ['dash', 'parryCast', 'emp', 'vital'],
  tryndamere: ['heal', null, 'spin', 'roarBig'],
  garen: ['emp', 'shield', 'spin', 'charge'],
  sett: ['emp', 'charge', 'grab', 'leap']
};

function castSfx(h, i) {
  const v = h.isPlayer ? 1 : 0.6;
  let k = (SKILL_SFX[h.kind] || [])[i];
  if (h.kind === 'mordekaiser' && i === 1 && !(h.w2 > 0)) {
    k = 'heal';
  }
  if (h.kind === 'jax' && i === 2 && !(h.ce > 0)) {
    k = null;
  }
  if (h.kind === 'garen' && i === 2 && !(h.ge > 0)) {
    k = null;
  }
  if (k) {
    sfx(k, h.x, h.y, v);
  }
  if (i === 3 && k !== 'roarBig') {
    sfx('ult', h.x, h.y, v * 0.6);
  }
}

// 脚步、低血心跳、环境声：每帧调用
function sndTick(dt) {
  const on = playing();
  ambTick(dt, on);
  if (!on) {
    return;
  }
  const p = G.player;
  if (p.alive && p.moving && !p.dash) {
    V.stepD = (V.stepD || 0) + speedOf(p) * dt;
    if (V.stepD > 150) {
      V.stepD = 0;
      sfx('step', p.x, p.y, 0.7);
    }
  }
  if (p.alive && p.hp / p.maxHp < 0.25) {
    V.hbT = (V.hbT || 0) - dt;
    if (V.hbT <= 0) {
      V.hbT = 0.6 + (2 * p.hp) / p.maxHp;
      sfx('heart');
    }
  } else {
    V.hbT = 0;
  }
}
