'use strict';
// Pause, end screen, settings and saved options.

function playing() {
  return G && !G.over && !G.paused && $('menu').classList.contains('hidden');
}

function replayMatch() {
  startMatch(G.player.kind, G.ai.kind, G.mode);
}

function returnToSelection() {
  G = null;
  clearHeldInput();
  $('pauseM').classList.add('hidden');
  $('pauseBtn').classList.remove('on');
  $('end').classList.add('hidden');
  $('shop').classList.add('hidden');
  $('tip').classList.add('hidden');
  V.skHover = null;
  $('menu').classList.remove('hidden');
}

function bindInterface() {
  buildSelection();
  const group = (sel, fn) =>
    document.querySelectorAll(sel).forEach(
      b =>
        (b.onclick = () => {
          fn(b);
          document.querySelectorAll(sel).forEach(x => x.classList.toggle('sel', x === b));
        })
    );
  group('.card', b => {
    pick = b.dataset.hero;
    renderSelection();
  });
  group('[data-foe]', b => (foePick = b.dataset.foe));
  group('[data-diff]', b => (diff = +b.dataset.diff));
  $('hardBtn').onclick = () => {
    hard = !hard;
    $('hardBtn').classList.toggle('sel', hard);
    $('hardBtn').setAttribute('aria-pressed', hard);
  };
  group('[data-mode]', b => (mode = b.dataset.mode));
  $('startBtn').onclick = () => startMatch(pick, foePick, mode);
  $('againBtn').onclick = replayMatch;
  $('changeHeroBtn').onclick = returnToSelection;
  $('shopBtn').onclick = () => $('shop').classList.toggle('hidden');
  $('shopClose').onclick = () => $('shop').classList.add('hidden');
  $('keysBtn').onclick = () => {
    $('keys').classList.toggle('hidden');
    $('setPanel').classList.add('hidden');
    $('setBtn').classList.remove('on');
    $('keysBtn').blur();
  };
  $('setBtn').onclick = () => {
    const o = $('setPanel').classList.toggle('hidden');
    $('setBtn').classList.toggle('on', !o);
    $('keys').classList.add('hidden');
    $('setBtn').blur();
  };
  $('pauseBtn').onclick = () => {
    if (G && !G.over && $('menu').classList.contains('hidden')) {
      clearHeldInput();
      G.paused = !G.paused;
    }
    $('pauseBtn').blur();
  };
  $('pmResume').onclick = () => {
    G.paused = false;
  };
  $('pmRestart').onclick = replayMatch;
  $('pmMenu').onclick = returnToSelection;
  $('copyLogBtn').onclick = () => copyCombatLog($('copyLogBtn'));
  $('pmCopyLog').onclick = () => copyCombatLog($('pmCopyLog'));
  $('keys').onclick = () => $('keys').classList.add('hidden');
  $('keys').style.cursor = 'pointer';
  $('sndBtn').onclick = () => {
    toggleSnd();
    $('sndBtn').blur();
  };
  $('musicBtn').onclick = () => {
    SND.music = !SND.music;
    saveOpt('lane_music', SND.music ? '1' : '0');
    optLabels();
    $('musicBtn').blur();
  };
  $('vol').value = Math.round(SND.vol * 100);
  $('volV').textContent = $('vol').value + '%';
  $('vol').oninput = e => {
    setVol(e.target.value / 100);
    $('volV').textContent = e.target.value + '%';
  };
  $('vol').onchange = e => {
    saveOpt('lane_vol', e.target.value);
    sfx('ui');
    e.target.blur();
  };
  $('bri').value = V.bri;
  setBri(V.bri);
  $('bri').oninput = e => setBri(+e.target.value);
  $('bri').onchange = e => {
    saveOpt('lane_bri', e.target.value);
    e.target.blur();
  };
  $('qBtn').onclick = () => {
    V.qUser = true;
    setQ(V.q === 'high' ? 'low' : 'high');
    $('qBtn').blur();
  };
  $('lhBtn').onclick = () => {
    V.lh = !V.lh;
    saveOpt('lane_lh', V.lh ? '1' : '0');
    optLabels();
    $('lhBtn').blur();
  };
  optLabels();
}

function saveOpt(k, v) {
  try {
    localStorage.setItem(k, v);
  } catch (e) {}
}

function optLabels() {
  $('sndBtn').textContent = SND.on ? '开' : '关';
  $('sndBtn').classList.toggle('off', !SND.on);
  $('musicBtn').textContent = SND.music ? '开' : '关';
  $('musicBtn').classList.toggle('off', !SND.music);
  $('qBtn').textContent = V.q === 'high' ? '高' : '流畅';
  $('lhBtn').textContent = V.lh ? '开' : '关';
  $('lhBtn').classList.toggle('off', !V.lh);
}

function setBri(v) {
  V.bri = v;
  $('dim').style.opacity = (1 - v / 100).toFixed(2);
  $('briV').textContent = v + '%';
}

function toggleSnd() {
  SND.on = !SND.on;
  saveOpt('lane_snd', SND.on ? '1' : '0');
  if (SND.on) {
    sndInit();
  } else if (SND.ctx) {
    SND.ctx.suspend();
  }
  optLabels();
}

function setQ(q) {
  V.q = q;
  saveOpt('lane_q', q);
  V.sun.castShadow = q === 'high';
  resize();
  optLabels();
}

try {
  const b = +localStorage.getItem('lane_bri');
  if (b >= 20 && b <= 100) {
    V.bri = b;
  }
} catch (e) {}

try {
  const q = localStorage.getItem('lane_q');
  if (q) {
    V.q = q;
    V.qUser = true;
  }
  V.lh = localStorage.getItem('lane_lh') !== '0';
} catch (e) {}

// Copy this match's combat log (src/game/combatlog.js) for a bug report. file:// pages may lack
// the async clipboard API, so fall back to a selected textarea + execCommand, and finally to
// showing the text selected for a manual Ctrl+C.
function copyCombatLog(btn) {
  const text = clogText(),
    label = btn.textContent;
  const done = ok => {
    btn.textContent = ok ? '已复制 ✓' : '复制失败，已选中文本';
    setTimeout(() => (btn.textContent = label), 1600);
  };
  const fallback = () => {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.cssText = 'position:fixed;left:2%;top:10%;width:96%;height:70%;z-index:99;font:12px monospace';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch (e) {}
    if (ok) {
      ta.remove();
    } else {
      ta.onblur = () => ta.remove();
    }
    done(ok);
  };
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text).then(() => done(true), fallback);
  } else {
    fallback();
  }
}
