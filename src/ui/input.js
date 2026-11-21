'use strict';

// Use the current projected hero silhouette for both hover and clicks.
function pointerTarget() {
  if (!G || !V.mouse.inside || mmPoint()) {
    return null;
  }
  const { x, y, wx, wy } = V.mouse;
  const candidates = foes(G.player.team);
  let nearest = null,
    best = Infinity;
  for (const e of candidates) {
    if (e.type !== 'hero') {
      continue;
    }
    const feet = proj(e.x, 0, e.y),
      head = proj(e.x, 190, e.y);
    const dx = head.x - feet.x,
      dy = head.y - feet.y;
    const t = clamp(((x - feet.x) * dx + (y - feet.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    const distance = Math.hypot(x - feet.x - t * dx, y - feet.y - t * dy);
    if ((distance < 38 || Math.hypot(e.x - wx, e.y - wy) < e.r + 80) && distance < best) {
      nearest = e;
      best = distance;
    }
  }
  if (nearest) {
    return nearest;
  }
  for (const e of candidates) {
    if (e.type === 'hero') {
      continue;
    }
    const distance = Math.hypot(e.x - wx, e.y - wy);
    if (distance < e.r + 55 && distance < best) {
      nearest = e;
      best = distance;
    }
  }
  return nearest;
}

const enemyTargetUltimates = new Set(['darius', 'sett', 'mordekaiser', 'garen', 'fiora']);
function requestPlayerSkill(i, x, y) {
  if (!playing()) {
    return;
  }
  const h = G.player;
  if (castSkill(h, i, x, y)) {
    V.buf = null;
    return;
  }
  const nearReady = h.cds[i] < 0.5 || h.lock > 0 || h.dash || (h.stun > 0 && h.stun < 0.5);
  if (!h.alive || !h.ranks[i] || !nearReady) {
    sfx('no');
    return;
  }
  let target;
  if (h.kind === 'jax' && i === 0) {
    target = leapTargetAt(h, x, y);
  }
  if (i === 3 && enemyTargetUltimates.has(h.kind)) {
    target = enemyHero(h);
  }
  if (target !== undefined && (!target || !target.alive || !target.seen)) {
    sfx('no');
    return;
  }
  V.buf = { i, x, y, target, t: 0.5 };
}
function flushBufferedSkill(dt) {
  const cast = V.buf;
  if (!cast) {
    return;
  }
  cast.t -= dt;
  if (cast.t <= 0 || !G.player.alive || (cast.target && (!cast.target.alive || !cast.target.seen))) {
    V.buf = null;
    return;
  }
  if (castSkill(G.player, cast.i, cast.x, cast.y, cast.target)) {
    V.buf = null;
  }
}
function clearHeldInput() {
  V.buf = null;
  V.mouse.down = false;
  V.mmDrag = false;
  V.space = false;
  if (G) {
    G.amove = false;
  }
}

function command(attackMove) {
  if (!playing()) {
    return;
  }
  const p = G.player;
  if (!p.alive) {
    return;
  }
  const mp = mmPoint();
  if (mp) {
    p.hold = false;
    p.recall = 0;
    p.intent = { type: attackMove ? 'amove' : 'move', x: mp.x, y: mp.y };
    p.wind = 0;
    p.sub = null;
    fx('click', { x: mp.x, y: mp.y, c: 0x7dff9a, life: 0.35 });
    V.mmDrag = true;
    return;
  }
  V.mmDrag = false;
  const t = pointerTarget(),
    cp = clampPt(V.mouse.wx, V.mouse.wy),
    wx = cp.x,
    wy = cp.y;
  p.hold = false;
  p.recall = 0;
  if (t) {
    if (!(p.intent && p.intent.type === 'attack' && p.intent.target === t)) {
      p.intent = { type: 'attack', target: t };
      if (p.windT !== t) {
        p.wind = 0;
      }
    }
    fx('click', { x: t.x, y: t.y, c: 0xff5d5d, life: 0.3 });
  } else if (attackMove) {
    p.intent = { type: 'amove', x: wx, y: wy };
    p.sub = null;
    fx('click', { x: wx, y: wy, c: 0xff5d5d, life: 0.35 });
  } else {
    p.intent = { type: 'move', x: wx, y: wy };
    p.wind = 0;
    fx('click', { x: wx, y: wy, c: 0x7dff9a, life: 0.35 });
  }
}
function mmPoint() {
  const m = V.mm,
    x = V.mouse.x,
    y = V.mouse.y;
  if (!m || x < m.mx || y < m.my || x > m.mx + m.ms || y > m.my + m.ms) {
    return null;
  }
  return clampPt((x - m.mx) / m.k - 300, (y - m.my) / m.k - 150);
}
function setMouse(ev) {
  const r = $('gl').getBoundingClientRect();
  V.mouse.x = clamp(((ev.clientX - r.left) / r.width) * 1280, 0, 1280);
  V.mouse.y = clamp(((ev.clientY - r.top) / r.height) * 720, 0, 720);
  V.mouse.nx = (V.mouse.x / 1280) * 2 - 1;
  V.mouse.ny = -((V.mouse.y / 720) * 2 - 1);
  V.mouse.inside = true;
}
function bindInput() {
  const gl = $('gl');
  gl.addEventListener('pointerdown', e => {
    e.preventDefault();
    if (!playing()) {
      return;
    }
    setMouse(e);
    updMouseWorld();
    V.mouse.down = true;
    const attackMove = G.amove;
    G.amove = false;
    command(attackMove);
  });
  window.addEventListener('pointermove', setMouse);
  window.addEventListener('pointerup', () => (V.mouse.down = false));
  document.addEventListener('mouseleave', () => (V.mouse.inside = false));
  window.addEventListener('contextmenu', e => e.preventDefault());
  gl.addEventListener(
    'wheel',
    e => {
      e.preventDefault();
      V.cam.zoom = clamp(V.cam.zoom + Math.sign(e.deltaY) * 0.08, 0.6, 1.35);
    },
    { passive: false }
  );
  window.addEventListener('keydown', e => {
    if (!G || G.over || !$('menu').classList.contains('hidden')) {
      return;
    }
    if (e.key === 'Tab') {
      // Hold Tab for the scoreboard (and keep the browser from moving focus).
      e.preventDefault();
      showTabBoard(true);
      return;
    }
    const k = e.key.toLowerCase(),
      p = G.player;
    if (k === 'escape' && G.paused) {
      if (!e.repeat) {
        G.paused = false;
      }
      return;
    }
    if (e.target instanceof HTMLElement && e.target.matches('input,textarea')) {
      if (k === 'escape') {
        e.target.blur();
        $('shop').classList.add('hidden');
      }
      return;
    }
    if (k === 'escape') {
      if (e.repeat) {
        return;
      }
      if (!$('setPanel').classList.contains('hidden')) {
        $('setPanel').classList.add('hidden');
        $('setBtn').classList.remove('on');
      } else if (!$('keys').classList.contains('hidden')) {
        $('keys').classList.add('hidden');
      } else if (!$('shop').classList.contains('hidden')) {
        $('shop').classList.add('hidden');
      } else {
        clearHeldInput();
        G.paused = true;
      }
      return;
    }
    if (k === ' ') {
      V.space = !G.paused;
      e.preventDefault();
      return;
    }
    if (k === 'm' && !e.repeat) {
      toggleSnd();
      return;
    }
    if (e.repeat || G.paused) {
      return;
    }
    if (k === 'alt') {
      e.preventDefault();
      return;
    }
    const i = ['KeyQ', 'KeyW', 'KeyE', 'KeyR'].indexOf(e.code);
    if (i >= 0) {
      e.preventDefault();
      if (e.shiftKey || e.ctrlKey || e.altKey) {
        levelSkill(p, i);
      } else {
        updMouseWorld();
        requestPlayerSkill(i, V.mouse.wx, V.mouse.wy);
      }
    } else if (k === 'd') {
      updMouseWorld();
      castSum(p, 0, V.mouse.wx, V.mouse.wy);
    } else if (k === 'f') {
      castSum(p, 1);
    } else if (k === 'b') {
      startRecall(p);
    } else if (k === 'a') {
      G.amove = true;
    } else if (k === 's') {
      V.buf = null;
      p.intent = null;
      p.wind = 0;
      p.hold = true;
      G.amove = false;
    } else if (k === 'p' || k === 'v') {
      $('shop').classList.toggle('hidden');
    } else if (k === 'y') {
      V.cam.lock = !V.cam.lock;
    } else if (k === '1') {
      usePotion(p);
    } else if (/^[2-7]$/.test(k)) {
      activateItem(p, +k - 2);
    }
  });
  window.addEventListener('keyup', e => {
    if (e.key === 'Tab') {
      e.preventDefault();
      showTabBoard(false);
    }
    if (e.key === ' ') {
      V.space = false;
    }
    if (e.key === 'Alt') {
      e.preventDefault();
    }
  });
  window.addEventListener('blur', () => showTabBoard(false));
  window.addEventListener('resize', resize);
  bindInterface();
  // 第一次点击或按键时才能开声音（浏览器规定）
  const unlock = () => sndInit();
  window.addEventListener('pointerdown', unlock, true);
  document.addEventListener(
    'click',
    e => {
      if (e.target.closest && e.target.closest('button')) {
        sfx('ui', undefined, undefined, 0.7);
      }
    },
    true
  );
  window.addEventListener('keydown', unlock, true);
  function pauseOnLeave() {
    clearHeldInput();
    if (playing()) {
      G.paused = true;
      $('pauseM').classList.remove('hidden');
    }
  }
  window.addEventListener('blur', pauseOnLeave);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      pauseOnLeave();
    }
  });
}
