'use strict';
// Champion selection screen.

function renderSelection() {
  const m = HERO_META[pick],
    h = HEROES[pick];
  $('pickTitle').textContent = m.title;
  $('pickName').textContent = h.name;
  $('pickRole').textContent = HERO_STYLE[pick].join(' / ');
  $('pickPassive').textContent = h.passive;
  $('pickSkills').innerHTML = h.skills
    .map(
      (s, i) =>
        `<div class="pick-skill" tabindex="0" title="${s.desc.replace(/<[^>]*>/g, '')}">${ico(pick + i)}<span><small>${s.key}</small>${s.name}</span></div>`
    )
    .join('');
  $('pickBuild').innerHTML = HERO_BUILD[pick]
    .map(id => `<span title="${ITEMS[id].name}">${ico(id)}</span>`)
    .join('');
  document.querySelectorAll('[data-hero]').forEach(b => {
    b.classList.toggle('sel', b.dataset.hero === pick);
    b.setAttribute('aria-pressed', b.dataset.hero === pick);
  });
  $('pickOpponent').textContent = foePick === 'rand' ? '随机对手' : HEROES[foePick].name;
}

// Roster order on the selection screen (grouped by region); unlisted heroes follow.
const HERO_ORDER = [
  'garen',
  'fiora',
  'darius',
  'mordekaiser',
  'renekton',
  'aatrox',
  'sett',
  'tryndamere',
  'jax'
];
const heroKeys = () => [
  ...HERO_ORDER.filter(k => HEROES[k]),
  ...Object.keys(HEROES).filter(k => !HERO_ORDER.includes(k))
];
function buildSelection() {
  $('heroRoster').innerHTML = heroKeys()
    .map(
      k =>
        `<button class="card" data-hero="${k}">${heroBadge(k)}<span><b>${HEROES[k].name}</b><small>${HERO_META[k].title}</small></span></button>`
    )
    .join('');
  $('foeSelect').innerHTML =
    '<option value="rand">随机对手</option>' +
    heroKeys()
      .map(k => `<option value="${k}">${HEROES[k].name} · ${HERO_META[k].title}</option>`)
      .join('');
  $('foeSelect').onchange = e => {
    foePick = e.target.value;
    renderSelection();
  };
  renderSelection();
}

const PV_IMG = {};

function drawPv(cv, kind) {
  const c = cv.getContext('2d'),
    w = cv.width,
    h = cv.height;
  let img = PV_IMG[kind];
  if (!img) {
    img = PV_IMG[kind] = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(heroPortrait(kind));
  }
  if (!img.complete || !img.naturalWidth) {
    img.addEventListener(
      'load',
      () => {
        if (cv.dataset.pvKind === kind) {
          drawPv(cv, kind);
        }
      },
      { once: true }
    );
  }
  cv.dataset.pvKind = kind;
  c.clearRect(0, 0, w, h);
  c.fillStyle = PV[kind][1];
  c.fillRect(0, 0, w, h);
  if (img.complete && img.naturalWidth) {
    c.drawImage(img, 0, 0, w, h);
  }
}
