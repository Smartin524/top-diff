'use strict';

function startMatch(playerKind, opponentKind, matchMode) {
  newGame(playerKind, opponentKind, matchMode);
  clogStart();
  resetRender();
  buildHud();
  clearHeldInput();
  V.stop = 0;
  V.shake = 0;
  V.perf = { t: 0, n: 0 };
  $('menu').classList.add('hidden');
  $('end').classList.add('hidden');
  $('pauseM').classList.add('hidden');
  $('shop').classList.remove('hidden');
}

initRender();
if (V.q === 'low') {
  (V.sun.castShadow = false), resize();
}
bindInput();
document.querySelectorAll('[data-pv]').forEach(c => drawPv(c, c.dataset.pv));
if (document.fonts && document.fonts.ready) {
  document.fonts.ready.then(() =>
    document.querySelectorAll('[data-pv]').forEach(c => drawPv(c, c.dataset.pv))
  );
}
let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (playing()) {
    G.tscale = G.ending && G.ending.t > 1.5 ? 0.3 : 1;
    if (V.stop > 0) {
      V.stop -= dt;
    } else {
      update(dt * G.tscale);
    }
    const p = G.player;
    flushBufferedSkill(dt);
    if (!V.qUser && V.q === 'high' && V.perf && V.perf.n < 0) {
    } else if (!V.qUser && V.q === 'high' && V.perf) {
      V.perf.t += dt;
      V.perf.n++;
      if (V.perf.t > 6) {
        if (V.perf.t / V.perf.n > 1 / 32) {
          setQ('low');
          V.qUser = false;
          say('画面偏卡，已换成流畅画质');
        }
        V.perf.n = -1;
      }
    }
    if (V.mouse.down && p.alive && p.intent && p.intent.type === 'move') {
      const mp = mmPoint();
      if (mp) {
        if (V.mmDrag) {
          p.intent.x = mp.x;
          p.intent.y = mp.y;
        }
      } else if (!V.hover && !V.mmDrag) {
        const cp = clampPt(V.mouse.wx, V.mouse.wy);
        p.intent.x = cp.x;
        p.intent.y = cp.y;
      }
    }
  }
  if (G) {
    render(dt);
    updHud();
  }
  sndTick(dt);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
