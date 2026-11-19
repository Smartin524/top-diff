'use strict';
// Combat log for bug reports: a compact, copyable record of one real match (player vs AI).
// Only browser matches log (startMatch calls clogStart); AI rollouts (SIM) and the headless
// tools never do. Nothing is stored: a new match starts a fresh log.
//
// Sources: two hooks (damage, kill) for who hurt/killed whom, and a per-tick observer
// (clogTick, called from update) that diffs hero state for casts, summoners, recall, levels,
// items, crowd control and the AI's intent/retreat/plan changes.

const CLOG = { on: false, lines: [], prev: null, trade: null, nextSnap: 60, ended: false };
const CLOG_INTENT = { safe: '稳住', farm: '补刀', pressure: '压制', allin: '击杀', push: '推线' };
const CLOG_MODE = { std: '经典', tower: '推塔', lv6: '六级', zone: '缩圈' };
const CLOG_BUILD = '__BUILD__'; // replaced by build.mjs with date + commit

const clogTime = t => {
  const m = Math.floor(t / 60),
    s = t - m * 60;
  return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1);
};
const clogWho = h => (h === G.player ? '你' : '电脑');
const clogHp = h => Math.round((Math.max(0, h.hp) / h.maxHp) * 100) + '%';
const clogBoth = () => `你${clogHp(G.player)} 电脑${clogHp(G.ai)}`;
// Entries are {t, s}; trade summaries arrive late, so lines are sorted by time when copied.
function clogLine(text) {
  CLOG.lines.push({ t: G.t, s: clogTime(G.t) + ' ' + text });
}

function clogStart() {
  const p = G.player,
    a = G.ai;
  CLOG.on = true;
  CLOG.head = [
    `【Top Diff 战斗日志】${CLOG_BUILD === '__BUILD__' ? '开发版' : CLOG_BUILD} 模式:${CLOG_MODE[G.mode] || G.mode}${G.hard ? '(困难)' : ''} 你:${HEROES[p.kind].name}(${p.kind}) 电脑:${HEROES[a.kind].name}(${a.kind})`,
    '格式：时间 事件｜血量为当前生命百分比；换血行汇总一次交手双方造成的伤害'
  ];
  CLOG.lines = [];
  CLOG.lastCast = {};
  CLOG.prev = null;
  CLOG.trade = null;
  CLOG.pendingKill = null;
  CLOG.nextSnap = 60;
  CLOG.ended = false;
}

function clogSnapshot(label) {
  const f = h =>
    `${clogWho(h)} Lv${h.lvl} ${h.cs}刀 金${Math.round(h.gold)} 血${clogHp(h)}${h.alive ? '' : '(阵亡)'}`;
  CLOG.lines.push({ t: G.t, s: `— ${label} ${f(G.player)}｜${f(G.ai)}` });
}

// ---- trades: hero<->hero (or tower->hero) damage grouped until 2.5 s of quiet ----
function clogDamage(src, tgt, amt, type) {
  if (!CLOG.on || SIM || !(amt > 0)) {
    return;
  }
  const heroHit = src.type === 'hero' && tgt.type === 'hero' && src !== tgt;
  const towerHit = src.type === 'tower' && tgt.type === 'hero';
  if (!heroHit && !towerHit && !(CLOG.trade && tgt.type === 'hero' && src.type === 'minion')) {
    return;
  }
  const T = (CLOG.trade ||= { t0: G.t, last: G.t, out: {}, inc: {}, minion: [0, 0], tower: [0, 0] });
  if (heroHit || towerHit) {
    T.last = G.t;
  }
  const side = tgt === G.player ? 0 : 1;
  if (heroHit) {
    const bucket = src === G.player ? T.out : T.inc;
    bucket[type] = (bucket[type] || 0) + amt;
  } else if (towerHit) {
    T.tower[side] += amt;
  } else {
    T.minion[side] += amt;
  }
}
function clogFlushTrade() {
  const T = CLOG.trade;
  CLOG.trade = null;
  const sum = b => Object.values(b).reduce((s, v) => s + v, 0);
  const parts = b =>
    Object.entries(b)
      .map(([k, v]) => ({ phys: '物', magic: '魔', true: '真' })[k] + Math.round(v))
      .join(' ');
  let s = `${clogTime(T.t0)}–${clogTime(T.last)} 换血 你→电脑 ${Math.round(sum(T.out))}`;
  if (sum(T.out)) {
    s += `(${parts(T.out)})`;
  }
  s += ` 电脑→你 ${Math.round(sum(T.inc))}`;
  if (sum(T.inc)) {
    s += `(${parts(T.inc)})`;
  }
  const extra = [];
  if (T.minion[0] >= 1) {
    extra.push('兵→你 ' + Math.round(T.minion[0]));
  }
  if (T.minion[1] >= 1) {
    extra.push('兵→电脑 ' + Math.round(T.minion[1]));
  }
  if (T.tower[0] >= 1) {
    extra.push('塔→你 ' + Math.round(T.tower[0]));
  }
  if (T.tower[1] >= 1) {
    extra.push('塔→电脑 ' + Math.round(T.tower[1]));
  }
  if (extra.length) {
    s += ' ' + extra.join(' ');
  }
  CLOG.lines.push({ t: T.last, s: s + `｜结束时 ${clogBoth()}` });
}

// ---- per-tick observer ----
function clogHeroState(h) {
  return {
    cds: h.cds.slice(),
    sums: h.sums.slice(),
    recall: h.recall,
    lvl: h.lvl,
    items: h.items.slice(),
    potions: h.potions,
    alive: h.alive,
    stun: h.stun || 0,
    slow: h.slow || 0
  };
}
function clogObserve(h, before) {
  const who = clogWho(h),
    foe = h === G.player ? G.ai : G.player;
  for (let i = 0; i < 4; i++) {
    if (h.cds[i] > before.cds[i] + 0.05) {
      const sk = HEROES[h.kind].skills?.[i];
      const d = foe.alive ? Math.round(dist(h, foe)) : '-',
        key = who + i,
        again = G.t - (CLOG.lastCast[key] ?? -9) < 3 ? '（再按）' : '';
      CLOG.lastCast[key] = G.t;
      clogLine(`${who} ${'QWER'[i]}${sk ? ' ' + sk.name : ''}${again}（距离${d}｜${clogBoth()}）`);
    }
  }
  ['闪现', '点燃'].forEach((name, i) => {
    if (h.sums[i] > before.sums[i] + 0.05) {
      clogLine(`${who} ${name}（${clogBoth()}）`);
    }
  });
  if (h.recall > 0 && !(before.recall > 0)) {
    clogLine(`${who} 开始回城（${clogBoth()}）`);
  } else if (!(h.recall > 0) && before.recall > 0) {
    clogLine(atFountain(h) ? `${who} 回城完成` : `${who} 回城被打断`);
  }
  if (h.lvl > before.lvl) {
    clogLine(`${who} 升到 ${h.lvl} 级`);
  }
  const bought = h.items.filter(id => !before.items.includes(id));
  if (bought.length) {
    clogLine(`${who} 买 ${bought.map(id => ITEMS[id]?.name || id).join('、')}`);
  }
  if (h.potions > before.potions) {
    clogLine(`${who} 买药 ×${h.potions - before.potions}`);
  }
  if (h.stun > before.stun + 0.05) {
    clogLine(`${who} 被控 ${h.stun.toFixed(2)}s`);
  }
  if (h.slow > before.slow + 0.05 && h.slowF < 1) {
    clogLine(`${who} 被减速 ${Math.round((1 - h.slowF) * 100)}% ${h.slow.toFixed(1)}s`);
  }
  if (!h.alive && before.alive && !CLOG.killNoted) {
    clogLine(`${who} 阵亡`);
  }
}
function clogTick() {
  if (!CLOG.on || SIM) {
    return;
  }
  const P = G.player,
    A = G.ai,
    prev = CLOG.prev;
  if (prev) {
    clogObserve(P, prev.p);
    clogObserve(A, prev.a);
    // The AI's reasoning: lane intent, retreat state and its rollout plan.
    if (A.aiIntent !== prev.intent && A.aiIntent) {
      clogLine(
        `电脑 意图 ${CLOG_INTENT[prev.intent] || prev.intent || '-'}→${CLOG_INTENT[A.aiIntent] || A.aiIntent}（${clogBoth()}）`
      );
    }
    if (A.retreat !== prev.retreat && A.alive) {
      clogLine(
        A.retreat === 'recall'
          ? `电脑 决定回城（${clogBoth()}）`
          : A.retreat === 'back'
            ? `电脑 后撤（${clogBoth()}）`
            : '电脑 回到线上'
      );
    }
    const plan = PLANS.get(A)?.best || null,
      fightish = p => p === 'fight' || p === 'allin' || p === 'trade';
    if (plan !== prev.plan && plan && (fightish(plan) !== fightish(prev.plan) || plan === 'back')) {
      const name =
        { fight: '开打', allin: '梭哈', trade: '短换', back: '后撤', hold: '卡距离' }[plan] || plan;
      clogLine(`电脑 预演选择 ${name}（距离${Math.round(dist(A, P))}｜${clogBoth()}）`);
    }
  }
  clogKillFlush();
  CLOG.killNoted = false;
  if (CLOG.trade && G.t - CLOG.trade.last > 2.5) {
    clogFlushTrade();
  }
  if (G.t >= CLOG.nextSnap) {
    clogSnapshot(clogTime(CLOG.nextSnap).replace(/\.0$/, ''));
    CLOG.nextSnap += 60;
  }
  if (G.ending && !CLOG.ended) {
    CLOG.ended = true;
    if (CLOG.trade) {
      clogFlushTrade();
    }
    clogLine(`结束：${G.ending.win ? '你胜' : '你负'}（${G.ending.why}）`);
    clogSnapshot('终局');
  }
  CLOG.prev = {
    p: clogHeroState(P),
    a: clogHeroState(A),
    intent: A.aiIntent,
    retreat: A.retreat,
    plan: PLANS.get(A)?.best || null
  };
}

function clogText() {
  const lines = (CLOG.head || []).concat(
    CLOG.lines
      .slice()
      .sort((a, b) => a.t - b.t)
      .map(e => e.s)
  );
  if (CLOG.on && !CLOG.ended && G) {
    if (CLOG.trade) {
      lines.push('（进行中的交手未结束）');
    }
    lines.push(`— 复制时 ${clogTime(G.t)}`);
  }
  return lines.join('\n');
}

// Hooks. Both wrap the real functions; behaviour and return values are unchanged.
const clogDamageRaw = damage;
damage = function (src, tgt, amt, type, opt) {
  const dealt = clogDamageRaw(src, tgt, amt, type, opt);
  if (CLOG.on && !SIM) {
    clogDamage(src, tgt, dealt, type);
    clogKillFlush(); // a killing blow: count it in the trade first, then log the kill
  }
  return dealt;
};
const clogKillRaw = kill;
kill = function (src, tgt) {
  if (CLOG.on && !SIM && tgt.type === 'hero') {
    const by = src.type === 'hero' ? clogWho(src) : src.type === 'tower' ? '塔' : '小兵';
    CLOG.pendingKill = { t: G.t, s: `${clogWho(tgt)} 被 ${by} 击杀` };
    CLOG.killNoted = true;
  }
  return clogKillRaw(src, tgt);
};
function clogKillFlush() {
  const k = CLOG.pendingKill;
  if (!k) {
    return;
  }
  CLOG.pendingKill = null;
  if (CLOG.trade) {
    clogFlushTrade();
  }
  CLOG.lines.push({ t: k.t, s: clogTime(k.t) + ' ' + k.s });
}
