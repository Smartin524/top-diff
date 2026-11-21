'use strict';
// Hero pose layer: cast recording, procedural motion, weapon trails.

// Reference timestamps and coverage are shipped in 动画参考与校对.html.
// Clip-local timing is retargeted to this game's simulation hit clocks.
const MOTION_IDLE = {
  sett: { rR: 1.05, rL: 1.15, sR: -0.3, sL: 0.35, eR: 1.5, eL: 1.55, wy: 0, wz: 0, twist: -0.15, lean: 0.08 },
  garen: { rR: 0.85, rL: 0.5, sR: -0.3, sL: 0.5, eR: 0.35, eL: 0.5, wy: -0.45, wz: 0.25, lean: 0.04 },
  renekton: { rR: 0.72, rL: 0.54, sR: -0.5, sL: 0.5, eR: 0.35, eL: 0.5, wy: -0.4, wz: -0.12, lean: 0.18 },
  darius: {
    grip: 1,
    rR: 0.9,
    rL: 0.8,
    sR: -0.26,
    sL: 0.35,
    eR: 0.4,
    eL: 0.6,
    wy: -0.45,
    wz: 0.3,
    lean: 0.04
  },
  aatrox: { rR: 0.65, rL: 0.45, sR: -0.3, sL: 0.5, eR: 0.25, eL: 0.4, wy: -0.52, wz: -0.3, lean: 0.08 },
  mordekaiser: { rR: 0.65, rL: 0.45, sR: -0.26, sL: 0.5, eR: 0.35, eL: 0.5, wy: -0.45, wz: -0.4, lean: 0.03 },
  jax: { rR: 1.1, rL: 1.1, sR: 0, sL: 0, eR: 0.7, eL: 0.7, wy: -1.18, wz: 0.46, lean: 0.1, grip: 1 },
  fiora: { rR: 1.2, rL: 0.2, sR: -0.28, sL: 0.9, eR: 0.2, eL: 1, wy: 0, wz: 0.08, twist: -0.3, lean: 0.08 },
  tryndamere: {
    rR: -0.28,
    rL: 0.3,
    sR: -0.12,
    sL: 0.45,
    eR: 0.12,
    eL: 0.5,
    wy: Math.PI - 0.12,
    wz: -0.3,
    lean: 0.12
  }
};

const JAX_R_IMPACT = 0.28;

const HERO_GAIT = {
  sett: { pace: 0.034, stride: 0.57, bob: 4 },
  garen: { pace: 0.033, stride: 0.55, bob: 3 },
  renekton: { pace: 0.033, stride: 0.48, bob: 5 },
  darius: { pace: 0.031, stride: 0.5, bob: 3 },
  aatrox: { pace: 0.034, stride: 0.58, bob: 4 },
  mordekaiser: { pace: 0.025, stride: 0.42, bob: 2 },
  jax: { pace: 0.042, stride: 0.67, bob: 6 },
  fiora: { pace: 0.046, stride: 0.46, bob: 2 },
  tryndamere: { pace: 0.036, stride: 0.64, bob: 5 }
};

const MOTION_ZERO = {
  twist: 0,
  lean: 0,
  fwd: 0,
  crouch: 0,
  rL: 0.7,
  rR: 0.7,
  sL: 0.35,
  sR: -0.25,
  wy: 0,
  wz: 0,
  wx: 0,
  st: 0,
  eL: 0.3,
  eR: 0.3,
  nod: 0,
  lift: 0,
  turn: 0,
  grip: 0
};

const motionEase = t => {
  t = clamp(t, 0, 1);
  return t * t * (3 - 2 * t);
};

function motionMix(a, b, t) {
  const out = { ...a };
  for (const k in b) {
    out[k] = (a[k] || 0) + (b[k] - (a[k] || 0)) * t;
  }
  return out;
}

function motionTrack(keys, time, base) {
  let a = { ...base, ...keys[0][1] },
    at = keys[0][0];
  for (let i = 1; i < keys.length; i++) {
    const [bt, value] = keys[i],
      b = { ...base, ...value };
    if (time <= bt) {
      return motionMix(a, b, motionEase((time - at) / Math.max(0.001, bt - at)));
    }
    a = b;
    at = bt;
  }
  return a;
}

function recordHeroCast(h, i, before) {
  if (h.kind === 'garen' && i !== 3) {
    return;
  }
  if (h.kind === 'sett' && i === 0) {
    return;
  }
  // Aatrox E can reposition a live Q without replacing its swing animation.
  if (h.kind === 'aatrox' && i === 2 && h._motionCast?.i === 0 && G.t - h._motionCast.start < 0.82) {
    return;
  }
  // Attack empowers should not interrupt a current cast or attack.
  if (i === 1 && ['renekton', 'darius', 'jax'].includes(h.kind)) {
    return;
  }
  if (i === 2 && h.kind === 'fiora') {
    return;
  }
  // Riot Q/R clips: these buffs retain locomotion and attack poses.
  if (h.kind === 'fiora' && i === 3) {
    return;
  }
  const times = {
    sett: [0, 0.95, 0.55, 0.85],
    garen: [0, 0, 3, 0.8],
    renekton: [0.32, 0, 0.3, 0.65],
    darius: [1.05, 0, 0.65, 0.64],
    aatrox: [0.88, 0.55, 0.25, 0.7],
    mordekaiser: [0.82, 0.45, 0.6, 0.7],
    jax: [0.65, 0, 2.3, 0.68],
    fiora: [0.45, 1, 0, 0.45],
    tryndamere: [0.4, 0.55, 0.6, 0.65]
  };
  let hit = 0,
    duration = times[h.kind][i];
  if (h.kind === 'sett') {
    hit = [0, SETT.wWindup, 0.2, SETT.grabDuration][i];
  }
  if (h.kind === 'jax' && i === 3) {
    hit = JAX_R_IMPACT;
  }
  if (h.kind === 'garen' && i === 3) {
    hit = 0.45;
  }
  if (h.kind === 'darius') {
    hit = [0.75, 0, 0.25, 0.3667][i];
  }
  if (h.kind === 'aatrox') {
    hit = [0.6, 0.25, 0, 0][i];
  }
  if (h.kind === 'mordekaiser') {
    hit = [0.5, 0, 0.5, 0.5][i];
  }
  if ((h.kind === 'jax' || h.kind === 'fiora') && i === 0) {
    hit = h.dash?.t || 0.2;
    duration = hit + 0.25;
  }
  if (h.kind === 'fiora' && i === 1) {
    hit = 0.75;
  }
  if ((h.kind === 'tryndamere' || h.kind === 'renekton') && i === 2) {
    duration = h.dash?.t || 0.5;
  }
  if (h.kind === 'jax' && i === 2) {
    duration = h.ce > 0 ? 2.3 : 0.32;
    hit = h.ce > 0 ? 2 : 0;
  }
  h._motionCast = {
    i,
    start: G.t,
    duration,
    hit,
    stage: before.stage || 0,
    release: h.kind === 'jax' && i === 2 && !(h.ce > 0)
  };
}

function heroMotion(e, c) {
  const base = { ...MOTION_ZERO, ...MOTION_IDLE[e.kind] },
    a = e._motionCast;
  let p = { ...base },
    active = false;
  if (e.kind === 'garen' && e.gq > 0) {
    p = { ...p, rR: 1.4, eR: 0.5, wy: 0, wz: 1.1 };
  }
  // Auto attacks: windup ends at the damage frame, then the blade follows through.
  if (e.wind > 0 || e.swing > 0) {
    active = true;
    const charge = e.wind > 0 ? motionEase(1 - e.wind / (e.windD || 0.2)) : 0;
    const recovery = e.swing > 0 ? clamp(1 - e.swing / (e.swingD || 0.3), 0, 1) : 0;
    let prep = { rR: 1.5, wy: -1.5, twist: -0.5, eR: 0.55, wz: 0.35, st: 0.6 },
      hit = { rR: 1.3, wy: 0.65, twist: 0.45, eR: 0.1, wz: -0.15, fwd: 12, st: 0.8 };
    if (e.kind === 'sett') {
      const right = e.wind > 0 ? e.settRight : e._motionAttack?.right;
      prep = right ? { rR: 0.65, eR: 1.9, twist: -0.45 } : { rL: 0.65, eL: 1.9, twist: 0.35 };
      hit = right ? { rR: 1.5, eR: 0.03, twist: 0.4, fwd: 18 } : { rL: 1.5, eL: 0.03, twist: -0.4, fwd: 18 };
    } else if (e.kind === 'fiora') {
      prep = { rR: 0.7, eR: 1.1, wy: 0, wz: 0.1, twist: -0.6, fwd: -8, st: 0.4 };
      hit = { rR: 1.55, eR: 0.03, wy: 0, wz: 0, twist: 0.18, fwd: 24, crouch: -7, st: 0.8 };
    } else if (e.kind === 'aatrox' && (e.wind > 0 ? e.pasT <= 0 : e._motionAttack?.passive)) {
      // Deathbringer Stance: a straight thrust, not a regular cleave.
      prep = { rR: 0.8, eR: 1.25, wy: 0, wz: 0.03, twist: -0.48, fwd: -12, st: 0.7 };
      hit = { rR: 1.5, eR: 0.02, wy: 0, wz: -0.04, twist: 0.1, fwd: 28, lean: 0.18, st: 1 };
    } else if (
      (e.kind === 'garen' && (e.wind > 0 ? e.gq > 0 : e._motionAttack?.emp)) ||
      e.kind === 'mordekaiser' ||
      (e.kind === 'tryndamere' && e.critA) ||
      (e.kind === 'darius' && (e.wind > 0 ? e.wBuff > 0 : e._motionAttack?.emp))
    ) {
      prep = { rR: 2.5, eR: 0.65, wy: -0.1, wz: 1.65, twist: -0.2, lean: -0.15, st: 0.8 };
      hit = { rR: 1.3, eR: 0.12, wy: 0.1, wz: -0.6, lean: 0.3, crouch: -9, fwd: 13, st: 1 };
    } else if (e.kind === 'aatrox') {
      prep = { rR: 1.6, eR: 0.7, wy: -1.7, wz: 0.55, twist: -0.65, st: 0.8 };
      hit = { rR: 1.3, eR: 0.15, wy: 0.8, wz: -0.25, twist: 0.5, lean: 0.2, st: 0.9 };
    } else if (e.kind === 'jax') {
      prep = { rR: 1.8, eR: 0.7, wy: -1, wz: 1.1, twist: -0.5, st: 0.7 };
      hit = { rR: 1.3, eR: 0.1, wy: 0.5, wz: -0.3, twist: 0.4, st: 0.9 };
    }
    if (e.kind === 'tryndamere' && e.critA) {
      prep.grip = 1;
      hit.grip = 1;
      prep.lift = 14;
      hit.crouch = -16;
    }
    if (e.kind === 'renekton' && (e.swingN || 1) > 1 && e.swing > 0) {
      const phase = (recovery * e.swingN) % 1;
      p = motionMix({ ...base, ...hit }, { ...base, ...prep }, Math.sin(phase * Math.PI) * 0.8);
    } else {
      p =
        e.wind > 0
          ? motionMix(base, { ...base, ...prep }, charge)
          : motionMix({ ...base, ...hit }, base, motionEase(recovery));
    }
  }
  const t = a ? G.t - a.start : Infinity;
  if (a && t >= 0 && t < a.duration && !(e.stun > 0)) {
    active = true;
    const d = a.duration,
      H = a.hit,
      q = a.i,
      kind = e.kind;
    const sample = keys => motionTrack(keys, t, base);
    const chop = (height = 0) =>
      sample([
        [0, {}],
        [
          Math.max(0.02, H * 0.65),
          { rR: 2.6, eR: 0.65, wz: 1.9, wy: -0.12, lean: -0.2, lift: height, st: 1, grip: 1 }
        ],
        [H, { rR: 1.35, eR: 0.05, wz: -0.48, wy: 0.08, lean: 0.32, crouch: -18, fwd: 22, st: 1, grip: 1 }],
        [H + 0.07, { rR: 1.1, eR: 0.12, wz: -0.65, lean: 0.35, crouch: -20, fwd: 20, st: 1, grip: 1 }],
        [d, {}]
      ]);
    if (kind === 'sett') {
      if (q === 1) {
        p = sample([
          [0, {}],
          [0.45, { rR: 0.5, eR: 1.8, rL: 1, eL: 1.2, twist: -0.6, crouch: -20, lean: 0.2 }],
          [0.65, { rR: 1.55, eR: 0.02, rL: 0.5, eL: 1.1, twist: 0.5, fwd: 30, lean: 0.3, st: 1 }],
          [d, {}]
        ]);
      } else if (q === 2) {
        p = sample([
          [0, { rR: 1.5, rL: 1.5, eR: 0.08, eL: 0.08, sR: -1.2, sL: 1.2 }],
          [0.2, { rR: 1.3, rL: 1.3, eR: 1.6, eL: 1.6, sR: -0.1, sL: 0.1, crouch: -12 }],
          [d, {}]
        ]);
      } else {
        p = sample([
          [0, { rR: 1.5, rL: 1.5, eR: 0.2, eL: 0.2 }],
          [0.3, { rR: 2.4, rL: 2.4, eR: 0.8, eL: 0.8, lean: -0.2 }],
          [0.65, { rR: 1.4, rL: 1.4, eR: 0.1, eL: 0.1, crouch: -30, lean: 0.45 }],
          [d, {}]
        ]);
      }
    } else if (kind === 'garen' && q === 3) {
      p = chop();
    } else if (kind === 'renekton' && q === 0) {
      p = sample([
        [0, { rR: 1.4, wy: -1.2, st: 1 }],
        [d * 0.6, { rR: 1.5, wy: 1.2, twist: 0.5, st: 1 }],
        [d, {}]
      ]);
      p.turn = -Math.PI * 2 * motionEase(t / d);
      p.crouch = -13 * Math.sin((Math.PI * t) / d);
    } else if (kind === 'darius' && q === 0) {
      p = sample([
        [0, {}],
        [0.5, { rR: 1.4, eR: 0.45, wy: -1.9, twist: -0.65, st: 0.8, grip: 1 }],
        [0.75, { rR: 1.45, eR: 0.1, wy: 0.35, twist: 0.35, st: 1, grip: 1 }],
        [0.9, { rR: 1.2, wy: 2.5, twist: 0.7, st: 0.7, grip: 1 }],
        [d, {}]
      ]);
    } else if (kind === 'aatrox' && q === 0) {
      if (a.stage === 1) {
        p = sample([
          [0, {}],
          [0.43, { rR: 1.65, eR: 0.55, wy: -2, wz: 0.05, twist: -0.8, crouch: -8, grip: 1, st: 1 }],
          [0.6, { rR: 1.4, eR: 0.1, wy: 0.65, wz: 0, twist: 0.5, grip: 1, st: 1 }],
          [0.7, { rR: 1.2, wy: 1.65, twist: 0.65, grip: 1, st: 1 }],
          [d, {}]
        ]);
      } else {
        p = chop(a.stage === 2 ? 90 : 0);
      }
    } else if (
      (kind === 'mordekaiser' && q === 0) ||
      (kind === 'darius' && q === 3) ||
      (kind === 'jax' && q === 0)
    ) {
      p = chop();
    } else if (kind === 'darius' && q === 2) {
      p = sample([
        [0, {}],
        [0.19, { rR: 1.55, eR: 0.05, wy: -0.1, wz: 0.05, fwd: 16, grip: 1, st: 0.8 }],
        [0.25, { rR: 0.6, eR: 1.1, wy: 0.15, wz: 0.3, fwd: -12, lean: -0.15, grip: 1, st: 0.9 }],
        [d, {}]
      ]);
    } else if (kind === 'fiora' && (q === 0 || q === 1)) {
      const block = {
        rR: 1.3,
        eR: 0.85,
        wy: 1.15,
        wz: 0.4,
        wx: 1.3,
        rL: 0.3,
        sL: 1.1,
        twist: -0.55,
        crouch: -6,
        st: 0.7
      };
      p = sample([
        [0, q === 1 ? block : {}],
        [
          Math.max(0.01, H - 0.08),
          q === 1 ? block : { rR: 0.9, eR: 0.75, wy: 0, wz: 0.02, lean: 0.22, crouch: -10, st: 0.8 }
        ],
        [H, { rR: 1.57, eR: 0.02, wy: 0, wz: 0, wx: 0, fwd: 27, lean: 0.2, twist: 0.1, st: 1 }],
        [H + 0.07, { rR: 1.5, eR: 0.1, wy: 0, wz: 0, fwd: 18, st: 0.8 }],
        [d, {}]
      ]);
    } else if (kind === 'jax' && q === 2) {
      if (e.ce > 0) {
        p = { ...base, rR: 2.8, eR: 0.15, rL: 1.1, eL: 0.9, wy: t * 17, wz: 0, wx: 0, st: 0.5 };
      } else {
        p = sample([
          [0, { rR: 1.7, wy: -1.5, wz: 0.1, st: 1 }],
          [d * 0.4, { rR: 1.5, wy: 1.2, twist: 0.5, st: 1 }],
          [d, {}]
        ]);
      }
    } else if (kind === 'tryndamere' && q === 2) {
      p = {
        ...base,
        rR: 1.45,
        eR: 0.05,
        wy: -0.2,
        wz: 0,
        rL: 1.4,
        sL: 1.1,
        crouch: -14,
        lean: 0.1,
        st: 1,
        turn: (-Math.PI * 4 * t) / d
      };
    } else if (kind === 'renekton' && q === 2) {
      p = {
        ...base,
        rR: 1.2,
        eR: 0.2,
        wy: -0.1,
        wz: 0,
        rL: 1.1,
        sL: 0.9,
        crouch: -18,
        st: 0.9,
        turn: (-Math.PI * 2 * t) / d
      };
    } else if (q === 2 && kind === 'aatrox') {
      p = { ...base, rR: 0.35, eR: 0.2, wy: -1.3, wz: -0.12, rL: -0.4, lean: 0.45, crouch: -15, st: 0.7 };
    } else if (kind === 'jax' && q === 3) {
      // Riot R video 3.52–4.30: coil, airborne overhead strike, landing.
      p = sample([
        [0, { crouch: -12, st: 0.6 }],
        [0.12, { rR: 2.6, eR: 0.55, wz: 1.75, wy: -0.08, crouch: -5, lift: 48, st: 1, grip: 1 }],
        [0.2, { rR: 2.5, eR: 0.45, wz: 1.4, wy: 0, lift: 62, st: 1, grip: 1 }],
        [H, { rR: 1.25, eR: 0.08, wz: -0.7, wy: 0.08, crouch: -24, lean: 0.3, st: 1, grip: 1 }],
        [0.38, { rR: 1.05, eR: 0.3, wz: -0.55, crouch: -16, lean: 0.18, st: 0.7 }],
        [d, {}]
      ]);
    } else if (kind === 'aatrox' && q === 1) {
      // Infernal Chains launches from a low sword strike (Riot W .2–1.1).
      p = sample([
        [0, {}],
        [H * 0.6, { rR: 1.75, eR: 0.6, wy: -0.35, wz: 0.95, twist: -0.45, grip: 1, st: 0.8 }],
        [H, { rR: 1.35, eR: 0.05, wy: 0, wz: -0.4, lean: 0.25, fwd: 18, grip: 1, st: 1 }],
        [d, {}]
      ]);
    } else if (kind === 'tryndamere' && q === 1) {
      // Mocking Shout: short chest/head gesture, sword stays behind him.
      p = sample([
        [0, {}],
        [
          0.14,
          {
            rR: -0.2,
            eR: 0.18,
            wy: Math.PI - 0.12,
            wz: -0.3,
            rL: 0.85,
            eL: 0.65,
            sL: 0.8,
            lean: -0.08,
            nod: -0.18,
            twist: -0.12
          }
        ],
        [d, {}]
      ]);
    } else if (kind === 'mordekaiser' && q === 3) {
      // Realm of Death: challenge with the mace aimed at the opponent.
      p = sample([
        [0, {}],
        [0.18, { rR: 1.55, eR: 0.05, wy: 0, wz: 0.08, rL: 0.65, eL: 0.7, twist: -0.12, st: 0.5 }],
        [H, { rR: 1.55, eR: 0.05, wy: 0, wz: 0.08, rL: 0.65, eL: 0.7, twist: -0.12, st: 0.5 }],
        [d, {}]
      ]);
    } else if (kind === 'mordekaiser' && q === 2) {
      p = sample([
        [0, {}],
        [Math.max(0.06, H * 0.6), { rL: 1.55, eL: 0.05, sL: 0, rR: 0.65, wy: -0.5, twist: 0.3, st: 0.6 }],
        [Math.max(0.1, H), { rL: 0.6, eL: 1.2, sL: 0.35, twist: -0.25, st: 0.7 }],
        [d, {}]
      ]);
    } else if (kind === 'renekton' && q === 3) {
      p = sample([
        [0, {}],
        [
          d * 0.35,
          {
            rR: 1.2,
            rL: 1.1,
            sR: -0.8,
            sL: 0.8,
            eR: 0.4,
            eL: 0.5,
            wz: 0.6,
            wy: -0.4,
            lean: -0.18,
            nod: -0.22,
            st: 0.7
          }
        ],
        [d, {}]
      ]);
    } else if (kind === 'aatrox' && q === 3) {
      p = sample([
        [0, {}],
        [
          d * 0.4,
          {
            rR: 1.75,
            rL: 1.45,
            sR: -1,
            sL: 1.2,
            eR: 0.25,
            eL: 0.15,
            wz: 0.8,
            wy: -0.5,
            lean: -0.13,
            nod: -0.15,
            st: 0.7
          }
        ],
        [d, {}]
      ]);
    } else if (kind === 'mordekaiser' && q === 1) {
      p = sample([
        [0, {}],
        [d * 0.35, { rL: 1.4, eL: 1.3, sL: -0.2, nod: 0.15, lean: 0.1, st: 0.4 }],
        [d, {}]
      ]);
    } else {
      p = sample([
        [0, {}],
        [d * 0.35, { rL: 1.5, eL: 0.1, wy: 0, wz: 0.15, twist: -0.2, st: 0.5 }],
        [d, {}]
      ]);
    }
  }
  if (e.kind === 'garen' && e.ge > 0) {
    p = {
      ...base,
      rR: 1.4,
      eR: 0.05,
      rL: 1.25,
      sL: 1,
      wy: 0,
      wz: 0,
      st: 1,
      crouch: -10,
      turn: -(3 - e.ge) * Math.PI * 5
    };
    active = true;
  }
  // Counter Strike may end automatically, without another cast call.
  if (e.kind === 'jax' && e.ce > 0) {
    p = { ...base, rR: 2.8, eR: 0.15, rL: 1.1, eL: 0.9, wy: G.t * 17, wz: 0, st: 0.5 };
    active = true;
  }
  if (e.kind === 'jax' && e.anim?.k === 'spin' && !(e.ce > 0) && !(a?.i === 3 && t < a.duration)) {
    const f = clamp(e.anim.t / e.anim.d, 0, 1);
    p = { ...base, rR: 1.5, wy: -1.8 + 3.6 * f, twist: -0.5 + f, st: 1 };
    active = true;
  }
  if (e.stun > 0) {
    return null;
  }
  if (e.recall > 0) {
    // Recall poses: observed default-skin model viewer, 2026-11-17. Timings are retargeted to the eight-second channel, not frame-exact imports.
    const rt = clamp(8 - e.recall, 0, 8);
    if (e.kind === 'tryndamere') {
      p = motionTrack(
        [
          [0, {}],
          [0.7, { rR: 0.45, eR: 0.5, wy: 0, wz: 1.4, rL: 1.5, eL: 0.08, sL: 0.1, nod: -0.12 }],
          [8, { rR: 0.45, eR: 0.5, wy: 0, wz: 1.4, rL: 1.5, eL: 0.08, sL: 0.1, nod: -0.12 }]
        ],
        rt,
        base
      );
    } else if (e.kind === 'darius') {
      p = motionTrack(
        [
          [0, {}],
          [1.1, { rR: 2.3, eR: 0.25, wz: 1.35, wy: 0, rL: 0.2, nod: -0.28, lean: -0.08 }],
          [8, { rR: 2.3, eR: 0.25, wz: 1.35, wy: 0, rL: 0.2, nod: -0.28, lean: -0.08 }]
        ],
        rt,
        base
      );
    } else if (e.kind === 'jax') {
      p = motionTrack(
        [
          [0, {}],
          [1, { rR: 1.5, wz: 1.2, wy: -0.5, twist: -0.3 }],
          [2.7, { rR: 2.4, eR: 0.3, wz: 0.4, wy: 1.2, twist: 0.6 }],
          [4.2, { rR: 1.1, wz: 1.5, eR: 0.3, crouch: -12 }],
          [6.2, { rR: 2.7, wz: 1.3, eR: 0.1, rL: 1.3, nod: -0.25 }],
          [7.7, { rR: 1, wz: 0.6, crouch: -24, lean: 0.2 }],
          [8, {}]
        ],
        rt,
        base
      );
    } else if (e.kind === 'garen') {
      p = motionTrack(
        [
          [0, {}],
          [0.8, { rR: 0.2, eR: 0.15, sR: -0.2, rL: 0.2, eL: 0.25, wz: -1.3, wy: 0.1, grip: 0 }],
          [7.8, { rR: 0.2, eR: 0.15, sR: -0.2, rL: 0.2, eL: 0.25, wz: -1.3, wy: 0.1, grip: 0 }],
          [8, {}]
        ],
        rt,
        base
      );
    } else if (e.kind === 'fiora') {
      p = motionTrack(
        [
          [0, {}],
          [0.8, { rR: 1.4, eR: 1.1, wz: 1.5, wy: 0, rL: 0.15, eL: 0.9, twist: -0.3, nod: -0.1 }],
          [7.7, { rR: 1.4, eR: 1.1, wz: 1.5, wy: 0, rL: 0.15, eL: 0.9, twist: -0.3, nod: -0.1 }],
          [8, {}]
        ],
        rt,
        base
      );
    } else if (e.kind === 'mordekaiser') {
      p = motionTrack(
        [
          [0, {}],
          [1.4, { rR: 1.05, eR: 0.5, wz: -1.55, wy: 0, rL: 0.2, eL: 0.3, crouch: -32, lean: 0.2, grip: 0 }],
          [4, { rR: 0.9, eR: 0.6, wz: -1.55, wy: 0, rL: 0.2, eL: 0.3, crouch: -12, lean: 0.08, grip: 0 }],
          [7.8, { rR: 0.9, eR: 0.6, wz: -1.55, wy: 0, rL: 0.2, eL: 0.3, crouch: -12, grip: 0 }],
          [8, {}]
        ],
        rt,
        base
      );
    } else if (e.kind === 'aatrox') {
      p = motionTrack(
        [
          [0, {}],
          [1.5, { rR: 2.8, eR: 0.1, wz: 0.1, wy: 1.3, rL: 0.8, eL: 1.4, nod: -0.25, grip: 0 }],
          [3.6, { rR: 1.3, eR: 0.65, wz: -1.55, wy: 0, crouch: -34, lean: 0.15, rL: 0.4, grip: 0 }],
          [7.5, { rR: 1.3, eR: 0.65, wz: -1.55, wy: 0, crouch: -34, lean: 0.15, rL: 0.4, grip: 0 }],
          [8, {}]
        ],
        rt,
        base
      );
    } else if (e.kind === 'renekton') {
      p = motionTrack(
        [
          [0, {}],
          [0.8, { rR: 1.8, eR: 1.4, wy: 2.3, wz: 0.45, rL: 1.7, eL: 0.2, sL: 0.45, nod: -0.15, lean: -0.1 }],
          [7.8, { rR: 1.8, eR: 1.4, wy: 2.3, wz: 0.45, rL: 1.7, eL: 0.2, sL: 0.45, nod: -0.15, lean: -0.1 }],
          [8, {}]
        ],
        rt,
        base
      );
    } else if (e.kind === 'sett') {
      p = motionTrack(
        [
          [0, {}],
          [1.6, { rR: 0.8, rL: 0.8, eR: 0.5, eL: 0.5, sR: -0.8, sL: 0.8, twist: 0, lean: -0.08 }],
          [4.5, { rR: 1.1, rL: 1.1, eR: 1.4, eL: 1.4, sR: -0.3, sL: 0.3, twist: -0.4 }],
          [7.5, { rR: 1.1, rL: 1.1, eR: 1.4, eL: 1.4, sR: -0.3, sL: 0.3, twist: -0.4 }],
          [8, {}]
        ],
        rt,
        base
      );
    }
    return { pose: p, active: true, trail: false };
  }
  return { pose: p, active };
}

function solveWeaponHand(arm, weapon, socket, side) {
  // Weapon and shoulder share the torso parent. Solve in its current local
  // frame even before the renderer updates world matrices for this tick.
  weapon.updateMatrix();
  arm.s.updateMatrix();
  const target = new THREE.Vector3(socket, 0, 0)
    .applyMatrix4(weapon.matrix)
    .applyMatrix4(new THREE.Matrix4().copy(arm.s.matrix).invert());
  const upper = arm.h,
    lower = arm.h + arm.handOffset;
  const distance = clamp(target.length(), Math.abs(upper - lower) + 0.001, upper + lower - 0.001);
  const direction = target.clone().normalize();
  const pole = new THREE.Vector3(-0.15, -1, side * 0.5)
    .addScaledVector(direction, -new THREE.Vector3(-0.15, -1, side * 0.5).dot(direction))
    .normalize();
  const along = (upper * upper - lower * lower + distance * distance) / (2 * distance);
  const elbow = direction
    .clone()
    .multiplyScalar(along)
    .addScaledVector(pole, Math.sqrt(Math.max(0, upper * upper - along * along)));
  arm.a.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), elbow.clone().normalize());
  const forearm = direction
    .multiplyScalar(distance)
    .sub(elbow)
    .normalize()
    .applyQuaternion(arm.a.quaternion.clone().invert());
  arm.f.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), forearm);
}

// Grounded recall props: during recall the weapon rests on the floor and the hand holds it, so
// sampled recall clips never swing it through the body or into the ground.
//   start  seconds into recall when it starts sliding into place (0.4 s ease)
//   dir    weapon direction in the hero's root space (+X forward, +Y up, +Z right)
//   ground point along the weapon (+X from the grip) that touches the floor (default: the tip)
//   at     root-space [x, z] of that floor point (default [80, 25]: in front, toward the weapon hand)
//   grip   point along the weapon the right hand holds (default 0, the hilt)
//   end    seconds into recall when it lifts back out (eases out over 0.4 s; default: never)
const PLANT_RECALL = {
  garen: { dir: [0.15, -1, 0.1] },
  aatrox: { dir: [0.15, -1, 0.15] },
  // the slam lands at 1.1 s; planting then keeps the mace head from sinking below the floor
  mordekaiser: { start: 1.1, dir: [0.2, -1, 0.15], at: [100, 30] },
  // channel pose would hold the blade level through his chest: stand it on its tip instead
  renekton: { start: 0.6, dir: [0.25, -1, 0.3] },
  // the rapier stays point-down in front through the channel wind-up
  fiora: { start: 0.1, dir: [0.2, -1, 0.15] },
  // lean on the lamppost: base on the floor at his side, lamp up, hand halfway up the pole
  // the clip stabs the sword into the ground for a moment: rest it point-down there instead
  tryndamere: { start: 1.55, end: 4.45, dir: [0.2, -1, 0.15] },
  jax: { start: 0.2, dir: [0.12, 1, 0.1], ground: -60, at: [30, 55], grip: 150 }
};
const plantQuat = new THREE.Quaternion(),
  plantAxis = new THREE.Vector3(1, 0, 0),
  plantDir = new THREE.Vector3(),
  plantPoint = new THREE.Vector3(),
  plantQm = new THREE.Quaternion(),
  plantQup = new THREE.Quaternion();
// dir and the floor point are in the hero's own (root) space, so a twisting torso in the
// recall clip does not swing the planted weapon around with it.
function posePlantedRecall(e, u, m) {
  const cfg = PLANT_RECALL[e.kind];
  const start = cfg?.start ?? 1.5,
    elapsed = 8 - e.recall;
  if (!(e.recall > 0) || !cfg || elapsed < start || elapsed > (cfg.end ?? 99)) {
    return;
  }
  const ground = cfg.ground ?? TRAIL_TIPS[e.kind];
  // Slide from the hand-held position to the planted one instead of snapping (0.4 s).
  const held = u.wp.position.clone(),
    k = Math.min(motionEase((elapsed - start) / 0.4), motionEase(((cfg.end ?? 99) - elapsed) / 0.4));
  m.updateWorldMatrix(true, true);
  m.getWorldQuaternion(plantQm);
  u.up.getWorldQuaternion(plantQup);
  plantQup.invert();
  // Direction: root space -> torso space.
  plantDir.set(...cfg.dir).normalize();
  const rootDir = plantDir.clone();
  plantDir.applyQuaternion(plantQm).applyQuaternion(plantQup);
  plantQuat.setFromUnitVectors(plantAxis, plantDir);
  u.wp.quaternion.slerp(plantQuat, k);
  // Origin = floor point minus `ground` units along the weapon (weapon scale included).
  const [ax, az] = cfg.at || [80, 25];
  plantPoint.set(ax, 8, az).addScaledVector(rootDir, -ground * u.wp.scale.x);
  u.up.worldToLocal(m.localToWorld(plantPoint));
  u.wp.position.lerpVectors(held, plantPoint, k);
  keepWeaponAboveFloor(e, u); // the slide-in can dip the head below the floor for a few frames
  u.up.updateWorldMatrix(true, true);
  solveWeaponHand(u.aR, u.wp, (cfg.grip || 0) * k, 1);
  u.up.updateWorldMatrix(true, true);
}

function finishHeroMotion(e, u, m, motion, dt) {
  m.position.y += motion?.pose?.lift || 0;
  applyLowPolyPose(e, u);
  posePlantedRecall(e, u, m);
  if (u.axeGlow) {
    const on = e.alive && (e.wBuff > 0 || (e.swing > 0 && e._motionAttack?.emp));
    u.axeGlow.g.visible = on;
    if (on) {
      u.axeGlow.m.opacity = 0.45 + 0.25 * Math.sin(G.t * 12);
    }
  }
  if (u.tail) {
    u.tail.rotation.y = Math.sin((u.ph || 0) * 0.5) * 0.12 + Math.sin(G.t * 1.7) * 0.07;
  }
  if (u.wings) {
    const target = e.we > 0 || e.recall > 0 ? 1 : 0;
    u.wingOpen = (u.wingOpen || 0) + (target - (u.wingOpen || 0)) * (1 - Math.exp(-dt * 7));
    u.wings.forEach((wing, i) => {
      wing.scale.setScalar(0.36 + 0.64 * u.wingOpen);
      wing.rotation.y = (i ? 1 : -1) * (0.1 + u.wingOpen * 1.05);
      wing.rotation.x = (i ? 1 : -1) * (0.1 + Math.sin(G.t * 3) * 0.05 * u.wingOpen);
    });
  }
  updateWeaponTrail(e, u, m, !!motion?.active && motion.trail !== false, dt);
}

// A small, reused ribbon follows the real weapon tip instead of a generic ground arc.
const TRAIL_COLORS = {
  garen: 0xf2d284,
  renekton: 0xdfc58b,
  darius: 0xc8d2de,
  aatrox: 0xe65050,
  mordekaiser: 0x54d6b4,
  jax: 0xeac46c,
  fiora: 0xb2def2,
  tryndamere: 0xe1c9a0
};

const TRAIL_TIPS = {
  garen: 283,
  renekton: 230,
  darius: 290,
  aatrox: 290,
  mordekaiser: 306,
  jax: 352,
  fiora: 280,
  tryndamere: 290
};

function updateWeaponTrail(e, u, m, active, dt) {
  if (!u.wp) {
    return;
  }
  if (!u.trail) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(6 * 6 * 3), 3));
    const mesh = new THREE.Mesh(geometry, basic(TRAIL_COLORS[e.kind], 0.35));
    mesh.frustumCulled = false;
    m.add(mesh);
    u.trail = { mesh, samples: [], tip: new THREE.Vector3(), root: new THREE.Vector3() };
  }
  const T = u.trail;
  T.mesh.visible = active && e.alive;
  if (!T.mesh.visible) {
    T.samples.length = 0;
    return;
  }
  u.wp.updateWorldMatrix(true, false);
  m.updateWorldMatrix(true, false);
  T.tip.set(TRAIL_TIPS[e.kind], 0, 0);
  u.wp.localToWorld(T.tip);
  m.worldToLocal(T.tip);
  // Tip path over the last ~0.45 s (hero-local), used to aim basic-attack slashes (effects.js).
  const H = (T.hist ||= []);
  H.push({ t: G.t, x: T.tip.x, y: T.tip.y, z: T.tip.z });
  while (H.length && H[0].t < G.t - 0.45) {
    H.shift();
  }
  T.root.set(TRAIL_TIPS[e.kind] * 0.62, 0, 0);
  u.wp.localToWorld(T.root);
  m.worldToLocal(T.root);
  // Clearing old samples prevents a ribbon bridging an interrupted animation.
  const previous = T.samples[0];
  if (previous && previous.tip.distanceTo(T.tip) > 180) {
    T.samples.length = 0;
  }
  T.samples.unshift({ tip: T.tip.clone(), root: T.root.clone(), age: 0 });
  for (const s of T.samples) {
    s.age += dt;
  }
  T.samples = T.samples.filter(s => s.age < 0.085).slice(0, 7);
  const attr = T.mesh.geometry.attributes.position;
  let n = 0;
  for (let i = 0; i < T.samples.length - 1; i++) {
    const a = T.samples[i],
      b = T.samples[i + 1];
    for (const v of [a.root, a.tip, b.tip, a.root, b.tip, b.root]) {
      attr.setXYZ(n++, v.x, v.y, v.z);
    }
  }
  T.mesh.geometry.setDrawRange(0, n);
  attr.needsUpdate = true;
}
