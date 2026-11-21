'use strict';
// In-game HUD.

function buildHud() {
  const p = G.player,
    d = p.def;
  drawPv($('port'), p.kind);
  let h = '';
  d.skills.forEach((s, i) => {
    h += `<div class="sk" id="sk${i}" data-tip="s${i}"><kbd>${s.key}</kbd>${ico(p.kind + i)}<i id="ci${i}"></i><em id="cd${i}"></em><div class="pips" id="pp${i}"></div><button class="plus hidden" id="pl${i}">+</button></div>`;
  });
  h +=
    '<div class="sep"></div><div class="sk sm" id="su0" data-tip="d"><kbd>D</kbd>' +
    ico('flash') +
    '<i id="si0"></i><em id="sd0"></em></div><div class="sk sm" id="su1" data-tip="f"><kbd>F</kbd>' +
    ico('ignite') +
    '<i id="si1"></i><em id="sd1"></em></div><div class="sk sm" id="rc" data-tip="b"><kbd>B</kbd>' +
    ico('recall') +
    '</div>';
  $('skills').innerHTML = h;
  for (let i = 0; i < 4; i++) {
    $('pl' + i).onclick = ev => {
      ev.stopPropagation();
      levelSkill(G.player, i);
    };
    $('sk' + i).onclick = () => aimCast(i);
  }
  $('su0').onclick = () => castSum(G.player, 0, V.mouse.wx, V.mouse.wy);
  $('su1').onclick = () => castSum(G.player, 1);
  $('rc').onclick = () => startRecall(G.player);
  document.querySelectorAll('[data-tip]').forEach(el => {
    el.onmouseenter = () => {
      const k = el.dataset.tip;
      let t = '';
      V.skHover = k[0] === 's' ? +k[1] : k === 'd' ? 'd' : k === 'f' ? 'f' : null;
      if (k[0] === 's') {
        const i = +k[1],
          s = d.skills[i];
        t =
          `<b>${s.key} ${s.name}</b>　冷却 ${s.cd.join('/')} 秒${s.cost ? '　法力 ' + s.cost.join('/') : ''}<br>${s.desc}` +
          (i === 0 ? '<br><br>' + d.passive : '');
      } else {
        t = {
          d: '<b>D 闪现</b>　冷却 150 秒<br>向鼠标方向瞬移 400 距离',
          f: '<b>F 点燃</b>　冷却 90 秒<br>点燃 600 内的敌方英雄，5 秒内造成 70 + 20×等级 真实伤害，并降低其 40% 治疗效果',
          b: '<b>B 回城</b><br>引导 8 秒后回到泉水，受到伤害或移动会打断'
        }[k];
      }
      $('tip').innerHTML = t;
      $('tip').classList.remove('hidden');
    };
    el.onmouseleave = () => {
      $('tip').classList.add('hidden');
      V.skHover = null;
    };
  });
  buildShop();
  $('inv').onclick = ev => {
    const el = ev.target.closest('[data-gear]');
    if (el && $('shop').classList.contains('hidden')) {
      activateItem(G.player, +el.dataset.gear);
    }
  };
  $('inv').oncontextmenu = ev => {
    const el = ev.target.closest('[data-id]');
    if (!el || $('shop').classList.contains('hidden')) {
      return;
    }
    ev.preventDefault();
    const why = sellItem(G.player, el.dataset.id);
    sfx(why ? 'no' : 'sell');
    V.shopMsg = why || '已卖出 ' + ITEMS[el.dataset.id].name;
  };
}

function aimCast(i) {
  const h = G.player,
    e = enemyHero(h);
  let t = e.alive && e.seen && dist(e, h) < 900 ? e : nearestFoe(h, 900, true);
  requestPlayerSkill(i, t ? t.x : h.x + Math.cos(h.face) * 200, t ? t.y : h.y + Math.sin(h.face) * 200);
}

function setW(el, pct) {
  el.style.width = pct + '%';
}

function updHud() {
  renderTabBoard();
  const p = G.player,
    d = p.def;
  $('plvl').textContent = p.lvl;
  setW($('hpFill'), clamp((p.hp / p.maxHp) * 100, 0, 100));
  setW($('hpLag'), clamp((Math.max(p.hp, p.hpLag || 0) / p.maxHp) * 100, 0, 100));
  $('hpTxt').textContent = Math.ceil(p.hp) + ' / ' + Math.round(p.maxHp);
  if (p.kind === 'renekton') {
    setW($('resFill'), p.rage);
    $('resFill').style.background = p.rage >= 50 ? 'var(--rage)' : '#a8663a';
    $('resTxt').textContent = '怒气 ' + Math.floor(p.rage) + (p.rage >= 50 ? ' · 下个技能强化' : '');
  } else if (p.maxMp) {
    setW($('resFill'), (p.mp / p.maxMp) * 100);
    $('resFill').style.background = 'var(--mana)';
    $('resTxt').textContent = '法力 ' + Math.floor(p.mp) + ' / ' + Math.round(p.maxMp);
  } else if (p.kind === 'sett') {
    setW($('resFill'), (p.grit / (p.maxHp * 0.5)) * 100);
    $('resFill').style.background = p.grit > p.maxHp * 0.4 ? '#fff0b1' : '#d5b56c';
    $('resTxt').textContent = '豪意 ' + Math.round(p.grit) + ' / ' + Math.round(p.maxHp * 0.5);
  } else if (p.kind === 'garen') {
    const wait = Math.max(0, 8 - (G.t - p.gLastHit));
    setW($('resFill'), (1 - wait / 8) * 100);
    $('resFill').style.background = '#9fbf85';
    $('resTxt').textContent = wait > 0 ? '坚韧 ' + wait.toFixed(1) + ' 秒' : '坚韧 · 持续回复';
  } else if (p.kind === 'tryndamere') {
    setW($('resFill'), p.fury);
    $('resFill').style.background = '#e5523a';
    $('resTxt').textContent = '狂怒 ' + Math.floor(p.fury) + ' · 暴击 ' + Math.round(p.fury * 0.5) + '%';
  } else if (p.kind === 'aatrox') {
    const cd = 24 - (12 * (p.lvl - 1)) / 17;
    setW($('resFill'), clamp(1 - p.pasT / cd, 0, 1) * 100);
    $('resFill').style.background = p.pasT <= 0 ? '#e5383b' : '#7a2a2a';
    $('resTxt').textContent = p.pasT <= 0 ? '被动就绪' : '被动 ' + p.pasT.toFixed(1);
  } else {
    setW($('resFill'), clamp(p.pot / (p.maxHp * 0.3), 0, 1) * 100);
    $('resFill').style.background = '#4f8f78';
    $('resTxt').textContent = p.shield > 0 ? '护盾 ' + Math.round(p.shield) : '护盾储备 ' + Math.round(p.pot);
  }
  // Vertical XP bar beside the portrait: fills bottom-up.
  $('xpFill').style.height = (p.lvl >= 18 ? 100 : clamp((p.xp / need(p.lvl)) * 100, 0, 100)) + '%';
  for (let i = 0; i < 4; i++) {
    const cd = p.cds[i],
      rk = p.ranks[i],
      max = i === 3 ? 3 : 5,
      full = skillCd(p, i),
      noMp = p.mp < skillCost(p, i);
    $('sk' + i).className =
      'sk' +
      (rk < 1
        ? ' off'
        : cd > 0
          ? ' cding'
          : noMp
            ? ''
            : p.kind === 'renekton' && p.rage >= 50 && i < 3 && !(i === 2 && p.e2 <= 0)
              ? ' emp'
              : ' ready');
    $('ci' + i).style.height = (rk < 1 ? 0 : clamp((cd / full) * 100, 0, 100)) + '%';
    $('cd' + i).textContent =
      rk < 1
        ? ''
        : cd > 0
          ? cd < 10
            ? cd.toFixed(1)
            : Math.ceil(cd)
          : i === 0 && p.qN > 0
            ? p.qN + 1 + ' 段'
            : i === 1 && p.w2 > 0
              ? '回血'
              : i === 2 && (p.e2 > 0 || p.ce > 0)
                ? '再按'
                : i === 1 && p.jw > 0
                  ? '就绪'
                  : i === 2 && p.fe > 0
                    ? p.fe + ' 下'
                    : i === 1 && p.wBuff > 0
                      ? '就绪'
                      : noMp
                        ? '没蓝'
                        : '';
    let s = '';
    for (let k = 0; k < max; k++) {
      s += '<u' + (k < rk ? ' class="on"' : '') + '></u>';
    }
    if ($('pp' + i).dataset.v !== s) {
      $('pp' + i).innerHTML = s;
      $('pp' + i).dataset.v = s;
    }
    $('pl' + i).classList.toggle('hidden', !canLevel(p, i));
  }
  for (let i = 0; i < 2; i++) {
    const cd = p.sums[i];
    $('su' + i).className = 'sk sm' + (cd > 0 ? ' cding' : ' ready');
    $('si' + i).style.height = clamp((cd / (i ? 90 : 150)) * 100, 0, 100) + '%';
    $('sd' + i).textContent = cd > 0 ? Math.ceil(cd) : '';
  }
  const stv = `${ico('sword')}<b>${Math.round(AD(p))}</b>${ico('armor')}<b>${Math.round(p.armor)}</b>${ico('as')}<b>${ASP(p).toFixed(2)}</b>${ico('boots')}<b>${Math.round(speedOf(p))}</b>${p.ap ? ico('tome') + '<b>' + Math.round(p.ap) + '</b>' : ''}`;
  if ($('stats').dataset.v !== stv) {
    $('stats').innerHTML = stv;
    $('stats').dataset.v = stv;
  }
  const gv = Math.floor(p.gold);
  if ($('gold').dataset.v != gv) {
    $('gold').innerHTML = ico('coin') + gv;
    $('gold').dataset.v = gv;
  }
  let inv = '',
    n = 0;
  if (p.potions > 0) {
    inv += `<div class="slot" data-id="potion" title="生命药水（1）">${ico('potion')}<u>${p.potions}</u></div>`;
    n++;
  }
  for (const [gearIndex, id] of p.items.entries()) {
    inv += `<div class="slot" data-id="${id}" data-gear="${gearIndex}" title="${ITEMS[id].name}：${ITEMS[id].txt}">${ico(id)}${ITEM_RULES[id]?.active ? '<kbd>' + (gearIndex + 2) + '</kbd>' : ''}${p.itemCD[id] > 0 ? '<span class="item-cd">' + Math.ceil(p.itemCD[id]) + '</span>' : ''}</div>`;
    n++;
  }
  for (; n < 6; n++) {
    inv += '<div class="slot"></div>';
  }
  if ($('inv').dataset.v !== inv) {
    $('inv').innerHTML = inv;
    $('inv').dataset.v = inv;
  }
  if (!$('shop').classList.contains('hidden')) {
    renderShop();
  }
  if (G.over && $('end').classList.contains('hidden')) {
    const r = G.result;
    $('endTitle').textContent = r.win ? '胜利' : '失败';
    $('endTitle').style.color = r.win ? '#f2c14e' : '#ff5d5d';
    $('endStats').textContent =
      (r.win ? '你' : '电脑') +
      r.why +
      '。用时 ' +
      fmt(G.t) +
      '，击杀 ' +
      p.kills +
      '，死亡 ' +
      p.deaths +
      '，补刀 ' +
      p.cs +
      (p.missCs ? '（漏 ' + p.missCs + '）' : '') +
      '，' +
      p.lvl +
      ' 级。';
    $('end').classList.remove('hidden');
    $('shop').classList.add('hidden');
  }
}

// ---- Tab scoreboard: hold Tab to compare both champions (League habit) ----
let tabShown = false,
  tabHtml = '';
function showTabBoard(on) {
  tabShown = !!on && !!G && !G.over;
  $('tabBoard').classList.toggle('hidden', !tabShown);
  if (tabShown) {
    renderTabBoard();
  }
}
function tabRow(h, mine) {
  const items = h.items.slice(0, 6);
  let slots = '';
  for (let i = 0; i < 6; i++) {
    const id = items[i];
    slots += id
      ? `<span class="tb-slot" title="${ITEMS[id].name}">${ico(id)}</span>`
      : '<span class="tb-slot"></span>';
  }
  slots +=
    h.potions > 0 ? `<span class="tb-slot" title="生命药水">${ico('potion')}<u>${h.potions}</u></span>` : '';
  // Summoner spells: your own show their cooldown; the opponent's are just icons, as in League.
  const sum = (name, i) => {
    const cd = mine && h.sums[i] > 0 ? `<em>${Math.ceil(h.sums[i])}</em>` : '';
    return `<span class="tb-sum${mine && h.sums[i] > 0 ? ' cd' : ''}">${ico(name)}${cd}</span>`;
  };
  const dead = h.alive ? '' : `<b class="tb-dead">复活 ${Math.ceil(h.resp || 0)}</b>`;
  return `<div class="tb-row ${mine ? 'me' : 'foe'}">
    <span class="tb-port">${heroBadge(h.kind)}<i>${h.lvl}</i></span>
    <span class="tb-name"><b>${HEROES[h.kind].name}</b><small>${mine ? '你' : '电脑'} · ${HERO_META[h.kind].title}</small>${dead}</span>
    <span class="tb-sums">${sum('flash', 0)}${sum('ignite', 1)}</span>
    <span class="tb-kda">${h.kills} / ${h.deaths}</span>
    <span class="tb-cs">${h.cs}</span>
    <span class="tb-items">${slots}</span>
  </div>`;
}
function renderTabBoard() {
  if (!tabShown || !G) {
    return;
  }
  const m = Math.floor(G.t / 60),
    s = Math.floor(G.t % 60);
  const html = `<div class="tb-head"><span>${m}:${s < 10 ? '0' : ''}${s}</span><span>击杀 / 死亡</span><span>补刀</span><span>装备</span></div>${tabRow(G.player, true)}${tabRow(G.ai, false)}`;
  if (html !== tabHtml) {
    tabHtml = html;
    $('tabBoard').innerHTML = html;
  }
}

// Short notice in the upper middle of the screen; a new one replaces the current one.
let toastTimer = 0;
function toast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.style.opacity = '1';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.style.opacity = '0'), 1800);
}
