'use strict';
// Lane knowledge: advantage, intents, level spikes, wave state.

/* ---------- 电脑：对线知识与预演搜索（legacy 为真时走旧打法，评测场用来对比） ---------- */
// 强势期：各英雄 1~5 级 / 6~10 级 / 11 级以后的相对强度（1 为平均）
const POWER = {
  renekton: [1.25, 1.05, 0.9],
  darius: [1.2, 1.1, 0.95],
  aatrox: [0.95, 1.1, 1.05],
  mordekaiser: [0.9, 1.05, 1.1],
  jax: [0.85, 1, 1.25],
  fiora: [0.95, 1.05, 1.15],
  tryndamere: [0.85, 1, 1.25],
  garen: [1.05, 1.05, 0.95],
  sett: [1.15, 1.05, 0.95]
};

const INTENT_ORDER = { safe: 0, farm: 1, pressure: 2, allin: 3, push: 1 };

const INTENT_HOLD = { safe: 0.08, farm: 0.05, pressure: 0, allin: -0.04, push: 0.05 }; // 预演里“卡距离补刀”的额外加分

const INTENT_FIGHT = { safe: 0.45, farm: 0.3, pressure: 0.12, allin: 0, push: 0.3 }; // 启发式里不在交战时开打的门槛

// Defensive / trade-winning skills whose cooldown is the opening a real player waits for:
// Jax E (Counter Strike), Fiora W (Riposte), Sett W (Haymaker shield), Garen W (Courage).
const KEY_SKILL = { jax: 2, fiora: 1, sett: 1, garen: 1 };
// Is h's key skill on cooldown (and not active right now)? Returns false for heroes without one.
function keySkillDown(h) {
  const i = KEY_SKILL[h.kind];
  return i !== undefined && h.ranks[i] > 0 && h.cds[i] > 1.5 && !(h.ce > 0) && !(h.parry > 0);
}
function laneAdvantage(me, foe) {
  const hpP = me.hp / me.maxHp,
    fP = foe.hp / foe.maxHp;
  let a =
    hpP -
    fP +
    (powerAt(me) - powerAt(foe)) * TN(me, 'powerW') +
    (me.lvl - foe.lvl) * TN(me, 'lvlW') +
    levelEdge(me, foe);
  for (let i = 0; i < 4; i++) {
    if (foe.ranks[i] > 0 && foe.cds[i] > 3) {
      a += i === 3 ? 0.12 : 0.05;
    }
    if (me.ranks[i] > 0 && me.cds[i] > 3) {
      a -= i === 3 ? 0.12 : 0.05;
    }
  }
  // keyCd: weigh the opponent's key skill cooldown far more than an ordinary skill (and our own too).
  const keyW = TN(me, 'keyCd') || 0;
  if (keyW && keySkillDown(foe)) {
    a += keyW;
  }
  if (keyW && keySkillDown(me)) {
    a -= keyW;
  }
  if (foe.sums[0] > 0) {
    a += 0.1;
  }
  if (me.sums[0] > 0) {
    a -= 0.1;
  }
  const worth = h => h.items.reduce((s, id) => s + (ITEMS[id]?.cost || 0), 0);
  a += (worth(me) - worth(foe)) / 2500;
  if (me.lvl < 6 && foe.lvl < 6 && me.lvl >= 5 && totalXp(me) > totalXp(foe) + 60) {
    a += 0.08;
  } // 快先到 6
  return a + AITEST.aggro;
}

// 对面回城时，我能不能在读条结束前走到攻击距离（顺带避开对面塔）
function recallChase(me, foe, seen) {
  if (!seen || !foe.alive || !(foe.recall > 0) || me.hp / me.maxHp < 0.25) {
    return false;
  }
  const enT = G.towers[1 - me.team],
    gap = dist(me, foe) - atkRange(me) - foe.r;
  if (enT.alive && dist(foe, enT) < enT.range - 40) {
    return false;
  }
  return gap < speedOf(me) * (foe.recall - 0.4);
}

function laneIntent(me, foe, seen) {
  const hpP = me.hp / me.maxHp,
    catchRecall = recallChase(me, foe, seen),
    away = !foe.alive || (foe.recall > 0 && !catchRecall) || (!seen && me.lastFoe && G.t - me.lastFoe.t > 6);
  let want;
  if (away) {
    want = 'push';
  } else if (catchRecall) {
    want = 'allin';
  } // 对面在我够得着的地方回城：上去打断
  else {
    const a = laneAdvantage(me, foe),
      fP = foe.hp / foe.maxHp;
    if (hpP < 0.3 && a < 0) {
      want = 'safe';
    } else if (a > TN(me, 'allinT') || (fP < 0.3 && hpP > fP + 0.2)) {
      want = 'allin';
    } else if (a > TN(me, 'pressT')) {
      want = 'pressure';
    } else if (a < -TN(me, 'safeT')) {
      want = 'safe';
    } else {
      want = 'farm';
    }
  }
  const cur = me.aiIntent;
  // 承诺：没到期就不换，除非局面剧变（对面离线、或者从稳到凶跨了两档）
  const keyOpen = TN(me, 'keyCd') && keySkillDown(foe) && INTENT_ORDER[want] > INTENT_ORDER[cur || 'farm'];
  if (
    cur &&
    cur !== want &&
    !keyOpen &&
    G.t < (me.aiIntentUntil || 0) &&
    want !== 'push' &&
    cur !== 'push' &&
    Math.abs(INTENT_ORDER[want] - INTENT_ORDER[cur]) < 2
  ) {
    return cur;
  }
  if (cur !== want) {
    me.aiIntent = want;
    me.aiIntentUntil = G.t + 4 + Math.random() * 3;
  }
  return want;
}

// 最近一秒多挨了多少伤害（随时间衰减）
const recentDmg = h => (h.rd || 0) * Math.exp(-(G.t - (h.rdT || G.t)) * 1.5);

// 兵线状态：自家兵不比对面少，或者刚把兵推进对面塔，回城才不亏兵
function waveOK(me) {
  const enT = G.towers[1 - me.team];
  let my = 0,
    en = 0,
    crash = false;
  for (const m of G.ents) {
    if (!m.alive || m.type !== 'minion') {
      continue;
    }
    if (m.team === me.team) {
      my++;
      if (dist(m, enT) < enT.range + 150) {
        crash = true;
      }
    } else {
      en++;
    }
  }
  return crash || my >= en - 1;
}

// 塔下补刀：塔下一击打不死、打完我又补不掉的兵，先 A 一下，让“我一下 + 塔一下”后正好能补
function towerPrep(me, list, tw) {
  if (me.atkT > 0.25) {
    return null;
  }
  let best = null;
  for (const m of list) {
    if (dist(m, tw) > tw.range + m.r || (tw.target && tw.target !== m && tw.target.type !== 'minion')) {
      continue;
    }
    const th = towerMinionHit(m),
      hit = lhHit(me, m) * 0.97,
      hp = m.hp;
    if (
      hp > th &&
      hp - th > hit &&
      hp - hit - th <= hit &&
      hp - hit - th > 0 &&
      (!best || dist(m, me) < dist(best, me))
    ) {
      best = m;
    }
  }
  return best;
}

const SHORT_TRADE = new Set(['renekton', 'fiora', 'aatrox', 'jax', 'tryndamere']); // 打一套就走的英雄；瑟提、莫德、诺手、蛮王、盖伦靠持续作战

const powerAt = h => {
  const p = POWER[h.kind] || [1, 1, 1];
  return h.lvl < 6 ? p[0] : h.lvl < 11 ? p[1] : p[2];
};

const totalXp = h => {
  let s = h.xp;
  for (let l = 1; l < h.lvl; l++) {
    s += need(l);
  }
  return s;
};
/* 抢等级：2、3、6 级是强势点（多一个技能 / 技能升级 / 大招）。
   同级、下一级就是强势点时算谁先到：我先到 → 先压住对面吃经验，升上去那一刻就打；对面先到 → 提前往后让，别在它升级时吃一套。
   已经差了一级（对面卡在强势点前）就按领先程度压人，大招等级差最狠。 */

const SPIKE = { 2: 0.3, 3: 0.22, 6: 0.4 };

function levelEdge(me, foe) {
  if (AIOFF.xpedge) {
    return 0;
  }
  const d = me.lvl - foe.lvl;
  if (d > 0 && SPIKE[foe.lvl + 1] && foe.lvl + 1 <= me.lvl) {
    return (
      TN(me, 'spikeK') *
      SPIKE[foe.lvl + 1] *
      (foe.lvl + 1 === 6 && me.ranks[3] > 0 && me.cds[3] > 3 ? 0.4 : 1)
    );
  } // 我已到强势点、对面没到
  if (d < 0 && SPIKE[me.lvl + 1] && me.lvl + 1 <= foe.lvl) {
    return (
      -TN(me, 'spikeK') *
      SPIKE[me.lvl + 1] *
      (me.lvl + 1 === 6 && foe.ranks[3] > 0 && foe.cds[3] > 3 ? 0.4 : 1)
    );
  }
  if (d === 0 && SPIKE[me.lvl + 1] && me.lvl < 18) {
    const mine = need(me.lvl) - me.xp,
      theirs = need(foe.lvl) - foe.xp;
    if (mine <= 60 && mine + 30 < theirs) {
      return TN(me, 'raceLead');
    } // 再一个近战兵就升，对面还差得多：往前压，挡它吃经验
    if (theirs <= 60 && theirs + 30 < mine) {
      return -TN(me, 'raceBack');
    }
  } // 对面马上升：先往后让一步
  return 0;
}

// Can this hero not be killed right now? Tryndamere's Undying Rage (R) ready: any all-in has to
// outlast its 5 seconds, so burst that "kills" him does not.
function cheatsDeath(h) {
  return h.kind === 'tryndamere' && h.ranks[3] > 0 && h.cds[3] <= 0 && !(h.ud > 0);
}

// Is the opponent standing near their own (living) tower? Ulting there means fighting under it.
function nearOwnTower(h) {
  const t = G.towers[h.team];
  return !!t && t.alive && dist(h, t) < t.range + 200;
}
