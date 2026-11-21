'use strict';
// Hooks the simulation uses to request effects, floating text and screen shake.

/* ---------- 打击反馈：顿帧 + 震屏 ---------- */
function impact(s) {
  if (SIM) {
    return;
  }
  V.stop = Math.max(V.stop || 0, 0.022 + 0.07 * s);
}

function say(t) {
  if (SIM) {
    return;
  }
  G.announce = { txt: t, t: 3 };
}

function fx(k, o) {
  if (SIM) {
    return;
  }
  o.k = k;
  G.fxq.push(o);
}

function text(e, txt, col, dy) {
  if (SIM) {
    return;
  }
  G.texts.push({
    x: e.x + rnd(-30, 30),
    y: e.y,
    h: (e.type === 'hero' ? 260 : e.type === 'tower' ? 480 : 120) + (dy || 0),
    txt,
    col,
    t: 0.9
  });
}
