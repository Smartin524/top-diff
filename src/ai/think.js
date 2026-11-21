'use strict';
// aiThink: the per-tick AI decision function (per-hero combos live here).

const HERO_AI_COMBO = {
  renekton: aiComboRenekton,
  darius: aiComboDarius,
  aatrox: aiComboAatrox,
  mordekaiser: aiComboMordekaiser,
  jax: aiComboJax,
  fiora: aiComboFiora,
  tryndamere: aiComboTryndamere,
  garen: aiComboGaren,
  sett: aiComboSett
};

// Human reaction time: the AI sees a human player's position and velocity 0.15–0.2 s late,
// so it cannot mirror every step instantly. Casts, HP and cooldowns are seen at once. Only for a
// real player (AI-vs-AI tools and SIM rollouts are unaffected); positions are swapped in for the
// duration of the think and always restored.
const PERCEIVE = { hist: [] };
const PERCEIVE_LAG = [0.15, 0.2]; // seconds
function recordPlayerTrack() {
  const p = G.player;
  if (SIM || !p?.isPlayer) {
    return;
  }
  const h = PERCEIVE.hist;
  if (h.length && h[h.length - 1].t > G.t) {
    h.length = 0; // new match
  }
  h.push({ t: G.t, x: p.x, y: p.y, vx: p.vx || 0, vy: p.vy || 0 });
  while (h.length > 2 && h[1].t <= G.t - 1) {
    h.shift();
  }
}
function aiThinkPerceiving(me) {
  const foe = enemyHero(me),
    hist = PERCEIVE.hist;
  if (SIM || !foe.isPlayer || !foe.alive || !hist.length) {
    return aiThink(me);
  }
  // 0.15–0.2 s, a little different every think, like a quick human.
  const lag = PERCEIVE_LAG[0] + Math.random() * (PERCEIVE_LAG[1] - PERCEIVE_LAG[0]);
  let seen = hist[0];
  for (const s of hist) {
    if (s.t <= G.t - lag) {
      seen = s;
    }
  }
  // A teleport (recall, respawn, flash) is not smoothed over: it is seen as it happens.
  if (Math.hypot(seen.x - foe.x, seen.y - foe.y) > 450) {
    return aiThink(me);
  }
  const real = { x: foe.x, y: foe.y, vx: foe.vx, vy: foe.vy };
  Object.assign(foe, { x: seen.x, y: seen.y, vx: seen.vx, vy: seen.vy });
  try {
    return aiThink(me);
  } finally {
    Object.assign(foe, real);
  }
}

function aiThink(me) {
  hardModeGift(me, heroShoppingList(me)); // 困难模式：开局免费中间件、6 级免费大装备
  const NEW = !me.legacy;
  const foe = enemyHero(me),
    myT = G.towers[me.team],
    enT = G.towers[1 - me.team],
    fw = me.team ? -1 : 1,
    D = DIFF[G.diff],
    BL = heroShoppingList(me);
  while (me.sp > 0) {
    const i = me.def.order[me.lvl - me.sp];
    if (levelSkill(me, i)) {
      continue;
    }
    let ok = false;
    for (const j of [3, 0, 2, 1]) {
      if (levelSkill(me, j)) {
        ok = true;
        break;
      }
    }
    if (!ok) {
      break;
    }
  }
  const atF = atFountain(me);
  if (atF) {
    aiShop(me);
    me.lastRecallT = G.t;
  }
  if (!atF && enemyHero(me).alive && dist(me, enemyHero(me)) < 450) {
    for (let i = 0; i < me.items.length; i++) {
      const id = me.items[i];
      if (id === 'i3157' || id === 'i2420') {
        if (me.hp / me.maxHp < 0.2) {
          activateItem(me, i);
        }
      } else {
        activateItem(me, i);
      }
    }
  }
  const L = locate(me.x, me.y),
    sMe = L.s,
    myOff = clamp(L.off, -260, 260);
  const goS = (s, off) => {
    const p = ptAt(sMe + clamp(s - sMe, -650, 650), off === undefined ? myOff : off);
    me.intent = { type: 'move', x: p.x, y: p.y };
  };
  const seen = foe.alive && foe.seen,
    d = seen ? dist(me, foe) : 9999,
    hpP = me.hp / me.maxHp,
    fP = foe.hp / foe.maxHp;
  if (seen) {
    me.lastFoe = { x: foe.x, y: foe.y, t: G.t };
  }
  const intent = NEW && !AIOFF.intent ? (SIM ? me.aiIntent || 'farm' : laneIntent(me, foe, seen)) : 'farm'; // 预演里沿用当前意图，不重新拍板
  const fog =
    !seen &&
    foe.alive &&
    me.lastFoe &&
    G.t - me.lastFoe.t < 4 &&
    nearBush(me.lastFoe.x, me.lastFoe.y, 120) >= 0
      ? me.lastFoe
      : null; // 对面刚钻进草：那片草先当危险区
  const jukeTo = () => {
    if (!seen || d > 800 || me.bush >= 0) {
      return null;
    }
    for (let i = 0; i < 3; i++) {
      const ds = (BUSH[i] - sMe) * -fw;
      if (ds < -200 || ds > 650) {
        continue;
      } // 撤退路上有草就先钻进去断视野
      const q = ptAt(BUSH[i], HW - 135);
      if (Math.hypot(q.x - me.x, q.y - me.y) < 560) {
        return q;
      }
    }
    return null;
  };
  // 预演：交手距离内每 0.45 秒比较三种打法（全力打 / 卡距离不打 / 后撤）
  if (!SIM && seen && d < 1100 && foe.alive && !atFountain(me) && !(me.recall > 0)) {
    let PL = PLANS.get(me);
    if (!PL) {
      PL = { q: [], res: {}, next: 0, best: null, until: 0, kill: false };
      PLANS.set(me, PL);
    }
    if (PL.batch && G.t - PL.batch.time > 0.6) {
      PL.q = [];
      PL.batch = null;
    }
    // 对面交了技能 / 召唤师技能（或刚转好）：局面变了，不等下一轮 0.45 秒，马上重新预演
    const sig = foe.cds.map(c => (c > 0 ? 1 : 0)).join('') + foe.sums.map(c => (c > 0 ? 1 : 0)).join('');
    if (TN(me, 'react') && PL.sig !== undefined && sig !== PL.sig && G.t - (PL.started ?? -9) > 0.15) {
      PL.q = [];
      PL.batch = null;
      PL.next = G.t;
    }
    PL.sig = sig;
    if (!PL.q.length && G.t >= PL.next) {
      const modern = NEW && !AIOFF.search;
      PL.q = modern ? planOptions(me, foe) : ['fight', 'hold', 'back'];
      PL.res = {};
      PL.started = G.t;
      PL.batch = {
        start: snapshotMatch(),
        seed: 1 + Math.floor(Math.random() * 2e9),
        time: G.t,
        modern,
        steps: rolloutSteps(me, modern && !(PL.slow > G.t || AIOFF.horizon))
      };
    }
    if (PL.q.length && ROLL.t !== G.t) {
      ROLL.t = G.t;
      const md = PL.q.shift(),
        t0 = performance.now();
      PL.res[md] = evaluatePlan(me, md, PL.batch);
      const cost = performance.now() - t0;
      if (cost > (NEW ? 9 : 6)) {
        PL.slow = G.t + 5;
      }
      if (!PL.q.length) {
        PL.batch = null;
        const R = PL.res;
        // 补兵的额外加分由当前意图决定（原来固定 +0.16，几乎压掉了所有换血）；上一次的选择再加一点粘性，分差很小时不来回换
        const holdBias =
            NEW && !AIOFF.patient
              ? AIOFF.intent
                ? 0.16
                : (intent === 'farm' ? TN(me, 'holdFarm') : INTENT_HOLD[intent]) - AITEST.aggro * 0.15
              : 0.05,
          stick = NEW && !AIOFF.intent ? 0.03 : 0;
        const backTax = NEW && !AIOFF.intent && me.hp / me.maxHp > 0.4 ? 0.08 : 0; // 血量还行时，后撤要明显更好才选，别一掉血就跑
        const adj = k =>
          R[k].score +
          (k === 'hold' ? holdBias : 0) +
          (k === PL.best ? stick : 0) -
          (k === 'back' ? backTax : 0);
        let best = 'hold',
          bs = adj('hold');
        for (const k in R) {
          if (k !== 'hold' && adj(k) > bs) {
            bs = adj(k);
            best = k;
          }
        }
        if (!(best === 'trade' && PL.best === 'trade' && G.t - PL.bestAt < 1.6)) {
          PL.bestAt = G.t;
        } // 连续选短换时沿用开始时间：打 0.7 秒、撤到 1.6 秒，再开下一轮
        PL.best = best;
        PL.until = G.t + 0.6;
        PL.next = G.t + (PL.slow > G.t ? 0.9 : 0.45);
        PL.kill = ['fight', 'allin'].some(k => R[k] && R[k].fd && !R[k].md);
      }
    }
  }
  const PL0 = PLANS.get(me),
    plan0 = SIM ? me.force : PL0 && PL0.until > G.t ? PL0.best : null,
    simKill = !SIM && !!PL0 && PL0.until > G.t && PL0.kill;
  let allIn = false,
    plan = plan0;
  // Fiora's ultimate only pays off if she stays to strike the vitals: no backing off mid-ult.
  if (
    me.kind === 'fiora' &&
    me.vit?.ult &&
    me.vit.sides.length &&
    me.hp / me.maxHp > 0.2 &&
    foe.alive &&
    seen
  ) {
    plan = 'fight';
  }
  if (plan === 'trade') {
    plan = G.t - (SIM ? me.planT0 || 0 : PL0 ? PL0.bestAt : G.t) < 0.7 ? 'fight' : 'back';
  }
  if (plan === 'allin') {
    plan = 'fight';
    allIn = true;
  }
  const use = () => Math.random() < D.skill,
    ld = G.diff ? 1 : 0,
    ax = t => foe.x + clamp(foe.vx || 0, -450, 450) * t * ld,
    ay = t => foe.y + clamp(foe.vy || 0, -450, 450) * t * ld;
  const cast = (i, t) => castSkill(me, i, ax(t || 0), ay(t || 0)),
    castAt = (i, x, y) => castSkill(me, i, x, y);
  const ready = i => me.ranks[i] > 0 && me.cds[i] <= 0,
    fready = i => foe.ranks[i] > 0 && foe.cds[i] <= 0;
  const garenR = () =>
    me.kind === 'garen' && me.ranks[3] > 0
      ? spellValue(me, 'GarenR', 'BaseDamage', me.ranks[3]) +
        R5([0.25, 0.3, 0.35], me.ranks[3]) * (foe.maxHp - foe.hp)
      : 0; // 和 castGaren 用同一套数值
  const settE = () => {
    const E = settEAng(me, foe);
    return castAt(2, me.x + Math.cos(E.a) * 300, me.y + Math.sin(E.a) * 300);
  };
  // 撤退时用来保命的技能（a：往自家方向撤的点）
  const escapeSkills = a => {
    if (me.kind === 'renekton') {
      if (d < 400) {
        cast(0);
      }
      castAt(2, a.x, a.y);
    } else if (me.kind === 'aatrox') {
      castAt(2, a.x, a.y);
      if (d < 700) {
        cast(1, 0.15);
      }
    } else if (me.kind === 'mordekaiser') {
      if (me.w2 <= 0 && me.pot > 0) {
        cast(1);
      } else if (me.w2 > 0 && me.shieldT < 0.7) {
        cast(1);
      }
    } else if (me.kind === 'jax') {
      if (d < 330 && (!(NEW && TN(me, 'jaxE')) || jaxFoeHitsBack(me, foe, d))) {
        cast(2);
      }
    } else if (me.kind === 'tryndamere') {
      if (hpP < 0.15 && d < 700) {
        cast(3);
      }
      if (hpP < 0.3 && me.fury >= 40) {
        cast(0);
      }
      castAt(2, a.x, a.y);
    } else if (me.kind === 'fiora') {
      castAt(0, a.x, a.y);
      if (d < 400 && fioraParryWorth(me, foe, d)) {
        cast(1);
      }
    } else if (me.kind === 'darius') {
      const st = foe.bleed ? foe.bleed.s : 0;
      if (foe.hp < (R5([125, 250, 375], me.ranks[3]) + 0.75 * bAD(me)) * (1 + 0.2 * st)) {
        cast(3);
      }
      if (d < 200) {
        cast(1);
      }
    } else if (me.kind === 'garen') {
      // 盖伦：Q 解减速加速跑，贴脸了开 W 减伤
      if (ready(3) && d < 400 + foe.r && foe.hp + (foe.shield || 0) < garenR()) {
        cast(3);
      }
      if (ready(0) && (me.slow > 0 || d < 550)) {
        castAt(0, a.x, a.y);
      }
      if (ready(1) && d < 420) {
        cast(1);
      }
    } else if (me.kind === 'sett') {
      // 瑟提：对面贴上来就 E 拉晕/减速，豪意够就开 W 吃盾
      if (ready(2) && me.lock <= 0 && d < 400 + foe.r) {
        settE();
      } else if (ready(1) && me.lock <= 0 && d < 450 && settWWorth(me, foe)) {
        cast(1, SETT.wWindup * 0.5);
      }
    }
  };
  // 对面的关键技能（突进、拉人、控制、保命）。全交了就是我方窗口；还在就别站进它的射程
  const KEY = {
    garen: [0, 3],
    sett: [2, 1],
    renekton: [2, 1],
    darius: [2, 0],
    aatrox: [0, 1],
    mordekaiser: [2, 0],
    jax: [0, 2],
    fiora: [0, 1],
    tryndamere: [2, 3]
  }[foe.kind] || [0, 2];
  const fKeyDown = KEY.every(i => foe.ranks[i] < 1 || foe.cds[i] > 2.5),
    fKeyUp = KEY.filter(i => foe.ranks[i] > 0 && foe.cds[i] <= 0.4).length;
  const fThreat = threatRange(foe, me) + 60; // 对面的突进距离也算进去
  const myReach = threatRange(me, foe);
  if (me.potions > 0 && me.potT <= 0 && hpP < 0.55 && !atF) {
    usePotion(me);
  }
  // 躲技能
  if (G.diff > 0 && me.stun <= 0 && !atF) {
    const z = aiZone(me);
    if (z) {
      z.d._ai = true;
      if (
        me.kind === 'fiora' &&
        ready(1) &&
        z.d.t < 0.6 &&
        seen &&
        d < 850 &&
        G.diff > 0 &&
        fioraParryZone(me, z)
      ) {
        castAt(1, foe.x, foe.y);
        return;
      }
      if (z.d._ai) {
        const p = clampPt(z.tx, z.ty);
        me.recall = 0;
        if (
          z.need > speedOf(me) * z.d.t + 10 &&
          (me.kind === 'aatrox' || (me.kind === 'renekton' && me.e2 <= 0))
        ) {
          castAt(2, p.x, p.y);
        }
        if (z.need > speedOf(me) * z.d.t + 120 && G.diff === 2 && hpP < 0.35) {
          castSum(me, 0, p.x, p.y);
        }
        me.intent = { type: 'move', x: p.x, y: p.y, dodge: true };
        me.wind = 0;
        return;
      }
    }
  }
  // 对面当着面钻进草：记住它在哪，别当它凭空消失。我占优就追进那片草（进了同一片草就互相看得见），不占优就交给下面的“别贴着草走”
  if (
    NEW &&
    !AIOFF.mem &&
    G.diff > 0 &&
    !seen &&
    foe.alive &&
    me.lastFoe &&
    G.t - me.lastFoe.t < 5 &&
    !atF &&
    !me.retreat &&
    !(me.recall > 0) &&
    me.bush < 0
  ) {
    const bi = nearBush(me.lastFoe.x, me.lastFoe.y, 120);
    if (bi >= 0) {
      const bp = ptAt(BUSH[bi], HW - 135),
        db = Math.hypot(me.x - bp.x, me.y - bp.y);
      const ahead =
        hpP > 0.5 &&
        hpP >= fP - 0.03 &&
        dist(bp, enT) > enT.range + 150 &&
        G.ents.filter(
          e =>
            e.alive && e.type === 'minion' && e.team !== me.team && Math.hypot(e.x - bp.x, e.y - bp.y) < 500
        ).length < 3;
      if (ahead && db < 1100) {
        me.intent = { type: 'move', x: bp.x, y: bp.y };
        me.wind = 0;
        return;
      }
    }
  }
  const allyM = G.ents.filter(e => e.alive && e.type === 'minion' && e.team === me.team);
  const minsAtEnT = allyM.filter(e => dist(e, enT) < enT.range).length;
  const inEnT = dist(me, enT) < enT.range + me.r + 70;
  if (me.recall > 0) {
    if (seen && d < 900) {
      me.recall = 0;
    } else {
      return;
    }
  }
  // 盖伦大招斩杀、瑟提 E 后接 W：不管打不打、撤不撤都要做
  if (
    me.kind === 'garen' &&
    seen &&
    foe.alive &&
    ready(3) &&
    d < 400 + foe.r &&
    foe.hp + (foe.shield || 0) < garenR()
  ) {
    castAt(3, foe.x, foe.y);
  }
  if (
    me.kind === 'sett' &&
    seen &&
    foe.alive &&
    G.t - (me.eT || -9) < 1 &&
    ready(1) &&
    me.lock <= 0 &&
    settWWorth(me, foe)
  ) {
    const st = foe.stun >= SETT.wWindup - 0.1,
      lt = st ? 0 : SETT.wWindup * 0.55;
    if (castAt(1, st ? foe.x : ax(lt), st ? foe.y : ay(lt))) {
      me.eT = -9;
    }
  } // E 后的 W：对面被晕住就打正中真伤
  // 估算双方爆发
  const arF = 100 / (100 + foe.armor),
    arM = 100 / (100 + me.armor);
  // 兵堆代价：我到对面英雄的路上、和对面英雄身边的敌方小兵，冲进去打英雄会被它们集火
  let wall = 0,
    minionDps = 0;
  const inAAnow = seen && d < atkRange(me) + foe.r + me.r * 0.3 + 60;
  if (seen && foe.alive) {
    const vx = foe.x - me.x,
      vy = foe.y - me.y,
      L2 = vx * vx + vy * vy || 1;
    for (const m of G.ents) {
      if (!m.alive || m.type !== 'minion' || m.team === me.team || m.realm) {
        continue;
      }
      const t = ((m.x - me.x) * vx + (m.y - me.y) * vy) / L2,
        px = me.x + vx * clamp(t, 0, 1),
        py = me.y + vy * clamp(t, 0, 1);
      const onPath = t > -0.1 && t < 1.1 && Math.hypot(m.x - px, m.y - py) < 260,
        nearFoe = dist(m, foe) < 560;
      if (onPath && t < 0.9) {
        wall++;
      }
      if (onPath || nearFoe || m.target === me) {
        minionDps += (m.ad / m.atkCd) * 0.6 * arM;
      }
    }
  }
  const tApproach = inAAnow ? 0 : Math.max(0, d - (atkRange(me) + foe.r)) / Math.max(200, speedOf(me));
  let minionTax = minionDps * (tApproach + 2.5); // 打一波换血大概要挨的小兵伤害
  if (NEW && !AIOFF.hero && me.kind === 'jax' && (me.ce > 0 || ready(2))) {
    minionTax *= 0.5;
  } // 武器 E 闪避普攻，兵堆里反而好打
  // “别碰”状态：反击风暴转着、开着格挡、不灭、大护盾、盖伦 W 减伤 —— 不硬打，等状态过去
  const noTouch =
    NEW &&
    !AIOFF.notouch &&
    seen &&
    foe.alive &&
    // Backing off only helps before contact; once they are on top of us, trading back beats
    // eating free damage (Jax E still blocks autos, Garen W only reduces damage).
    ((foe.ce > 0 && d < 560 && d > 230) ||
      foe.parry > 0 ||
      foe.ud > 0.6 ||
      ((foe.shield || 0) > foe.maxHp * 0.15 && d > 230) ||
      (foe.gwGuard > 1 && d > 230));
  // 抢级：同级时看双方经验条，谁会先到 2/3/6 级（1 我先，-1 对面先）
  let lvlEdge = 0;
  if (NEW && !AIOFF.lvl && seen && me.lvl === foe.lvl && [1, 2, 5].includes(me.lvl)) {
    const a = need(me.lvl) - me.xp,
      b = need(foe.lvl) - foe.xp;
    if (a < 90 && b - a > 40) {
      lvlEdge = 1;
    } else if (b < 90 && a - b > 40) {
      lvlEdge = -1;
    }
  }
  let burst = AD(me) * 2 * arF,
    fb = AD(foe) * 2 * arM,
    nR = 0,
    nF = 0;
  for (let i = 0; i < 4; i++) {
    if (ready(i)) {
      nR++;
      burst +=
        i === 3
          ? me.kind === 'garen'
            ? garenR()
            : me.kind === 'darius'
              ? R5([125, 250, 375], me.ranks[3]) * (1 + 0.2 * (foe.bleed ? foe.bleed.s : 0))
              : 100 * arF
          : (45 + 35 * me.ranks[i] + AD(me) * 0.6) * arF;
    }
    if (fready(i)) {
      nF++;
      fb +=
        (i === 3
          ? NEW && !AIOFF.hero && foe.kind === 'garen'
            ? (spellValue(foe, 'GarenR', 'BaseDamage', foe.ranks[3]) +
                R5([0.25, 0.3, 0.35], foe.ranks[3]) * (me.maxHp - me.hp)) /
              arM
            : 120
          : 45 + 35 * foe.ranks[i] + AD(foe) * 0.6) * arM;
    }
  } // 盖伦大招按已损生命算真实伤害，别当成固定 120
  if (me.sums[1] <= 0) {
    burst += 70 + 20 * me.lvl;
  }
  if (foe.sums[1] <= 0) {
    fb += 70 + 20 * foe.lvl;
  }
  if (
    NEW &&
    !AIOFF.trynR &&
    me.kind === 'tryndamere' &&
    seen &&
    foe.alive &&
    ready(3) &&
    !(me.ud > 0) &&
    d < fThreat + 300
  ) {
    // 蛮王：对面这一套能把我打死就提前开大（诺手闪现 R 这类斩杀要看对面能打出多少，不能等到血量很低才反应）
    const fSt = me.bleed ? me.bleed.s : 0,
      exec =
        foe.kind === 'darius' && (fready(3) || foe.ult > 0)
          ? (R5([125, 250, 375], Math.max(1, foe.ranks[3])) + 0.75 * bAD(foe)) * (1 + 0.2 * fSt)
          : 0,
      reach = foe.kind === 'darius' ? d < 475 + foe.r + (foe.sums[0] <= 0 ? 400 : 0) : d < fThreat;
    if (reach && (exec >= me.hp * 0.85 || (fb >= me.hp * 0.9 && d < fThreat + 100))) {
      cast(3);
    }
  }
  const killable =
      G.diff > 0 &&
      seen &&
      // Burst estimates ignore Tryndamere's Undying Rage; only trust a rollout kill while it is up.
      ((burst > foe.hp * 1.05 && !cheatsDeath(foe)) || simKill) &&
      (inAAnow || minionTax < me.hp * 0.4 || simKill),
    danger = G.diff > 0 && seen && d < fThreat + 250 && fb + minionTax * 0.6 > me.hp;
  const nextCost = me.buildI < BL.length ? itemCost(me, BL[me.buildI]) : 1e9;
  const minsAtMyT = G.ents.filter(
    e => e.alive && e.type === 'minion' && e.team !== me.team && dist(e, myT) < myT.range + 150
  ).length;
  const laneSafe = (!foe.alive || !seen || d > 1600) && minsAtMyT === 0,
    noPot = me.potions < 1 && me.potT <= 0;
  // 对面回城或阵亡 = 它下一轮满血、带着新装备回来。看到它读条结束（或阵亡）后，
  // 我血量不满或有钱可花就跟着回家；只有一大波兵正压向我方塔（走了会少吃一波兵）才留下。
  if (seen && foe.recall > 0) {
    me.foeRecallEnd = G.t + foe.recall;
  } else if (seen && foe.alive && me.foeRecallEnd > G.t) {
    me.foeRecallEnd = 0; // 回城被打断
  }
  const foeReset =
    NEW &&
    TN(me, 'syncRecall') &&
    (!foe.alive ||
      (me.foeRecallEnd > 0 && G.t >= me.foeRecallEnd && G.t - me.foeRecallEnd < 30 && !(seen && d < 1500)));
  // 撤退分两档：'back' 只退到塔后、状态好了就回来；'recall' 才真的回城
  if (!me.retreat) {
    if (!killable && (hpP < 0.15 || (hpP < 0.25 && noPot))) {
      me.retreat = 'recall';
    } else if (!killable && ((danger && hpP < 0.45) || (hpP < 0.4 && seen && d < 1000 && fP > hpP + 0.15))) {
      me.retreat = 'back';
      me.backT0 = G.t;
    } else if (
      foeReset &&
      !atF &&
      (hpP < 0.8 || aiSpend(me) >= 600) &&
      minsAtMyT <= 1 &&
      (AIOFF.wave || waveOK(me))
    ) {
      me.retreat = 'recall';
    } else if (
      !atF &&
      (laneSafe ||
        (!G.ents.some(e => e.alive && e.type === 'minion' && e.team !== me.team && dist(e, me) < 1300) &&
          (!seen || d > 900))) &&
      aiSpend(me) >= Math.min(1100, nextCost) &&
      (hpP < (NEW && !AIOFF.recallT ? 0.4 : 0.75) || me.gold >= 1800 || minsAtEnT >= 2) &&
      (!NEW || AIOFF.recallT || G.t - (me.lastRecallT || -999) > 220 || me.gold >= 2400) &&
      (!NEW || AIOFF.wave || waveOK(me))
    ) {
      me.retreat = 'recall';
    } // 线推进塔或清干净再回家   // 钱够、兵线安全才回家买装备
    else if (!atF && laneSafe && me.maxMp && me.mp < 45 && hpP < 0.5) {
      me.retreat = 'recall';
    }
  } else if (killable && hpP > 0.3 && d < 700 && !atF) {
    me.retreat = false;
  }
  // 推塔模式：对面死了、我血量还行，就别回家，先拆塔
  if (me.retreat === 'recall' && G.mode === 'tower' && !foe.alive && hpP > 0.3 && enT.alive) {
    me.retreat = false;
  }
  if (AITEST.noRecall && me.retreat === 'recall' && !atF) {
    me.retreat = 'back';
    me.backT0 = G.t;
  } // 压测：不回城，只在塔后回血
  if (plan === 'back' && !me.retreat && !killable) {
    if (!NEW || AIOFF.intent || hpP < 0.4) {
      me.retreat = 'back';
      me.backT0 = G.t;
    } else {
      me.disT = Math.max(me.disT || 0, G.t + 1.5);
    }
  } // 血量还行：只拉开 1.5 秒再回线上，不退到塔后等回满else if(plan==='fight'&&me.retreat==='back'&&hpP>.2)me.retreat=false;   // 预演说该退就退，说能打就别退
  if (me.retreat === 'back') {
    if (
      !AITEST.noRecall &&
      ((hpP < 0.2 && noPot) ||
        (hpP < 0.45 && G.t - (me.backT0 || G.t) > 8) ||
        (hpP < 0.35 && minsAtMyT === 0 && (!seen || d > 1000)))
    ) {
      me.retreat = 'recall';
    } // 塔下等了 8 秒还没回上来，或者身边安全且血量很低，就回城
    else if (
      !foe.alive ||
      hpP > 0.6 ||
      (seen && d > 1300 && hpP > 0.45) ||
      (!seen && hpP > 0.45) ||
      (seen && fP < hpP - 0.05 && hpP > 0.3)
    ) {
      me.retreat = false;
    } else {
      if (d < 450) {
        if (d < Math.max(600, fThreat + 80) && use()) {
          const a = ptAt(sMe - fw * 520, myOff);
          escapeSkills(a);
          if (G.diff > 0 && hpP < 0.15 && d < 450) {
            castSum(me, 0, a.x, a.y);
          }
        }
      }
      // 在自家塔下补安全的刀，否则站到塔后
      {
        const q = jukeTo();
        if (q && dist(me, myT) > myT.range) {
          me.intent = { type: 'move', x: q.x, y: q.y };
          me.wind = 0;
          return;
        }
      }
      if (me.wind > 0 && me.windT && me.windT.type === 'minion' && me.windT.alive) {
        return;
      } // 补刀抬手中，别取消
      const lh = lhPick(
        me,
        G.ents.filter(
          e =>
            e.alive &&
            e.type === 'minion' &&
            e.team !== me.team &&
            dist(e, myT) < myT.range + 60 &&
            (!seen || dist(foe, e) > 380)
        )
      );
      if (lh) {
        me.intent = { type: 'attack', target: lh };
        return;
      }
      goS(myT.s - fw * 260, myOff);
      return;
    }
  }
  if (me.retreat === 'recall' && !atF && hpP > 0.5 && !laneSafe && seen && d < 1300) {
    me.retreat = false;
  } // 回家买装备时被人贴脸：先不回了
  if (me.retreat) {
    if (atF) {
      if (hpP > 0.92 && (!me.maxMp || me.mp > me.maxMp * 0.8)) {
        me.retreat = false;
      } else {
        me.intent = null;
        return;
      }
    } else {
      if (d < Math.max(600, fThreat + 80) && use()) {
        const a = ptAt(sMe - fw * 520, myOff);
        escapeSkills(a);
        if (G.diff > 0 && hpP < 0.15 && d < 450) {
          castSum(me, 0, a.x, a.y);
        }
      }
      const hunted = minionThreat(me, 60).length > 0; // 回城前先离开小兵的索敌范围，不然一被打就断
      const safe =
        (!seen || d > 1300 || (me.bush >= 0 && !me.seen && d > 650 && foe.bush !== me.bush)) &&
        !hunted &&
        dist(me, enT) > enT.range + 300 &&
        (!NEW ||
          (G.t - (me.hurtAt || -9) > 0.8 && !me.ignite && !(me.bleed && me.bleed.s > 0) && !me.itemBurn)); // 草里没被看见也能回；新打法：还在掉血（流血、点燃、被打）就先走，别反复回城被打断
      if (!safe) {
        const q = jukeTo();
        if (q) {
          me.intent = { type: 'move', x: q.x, y: q.y };
          me.wind = 0;
          return;
        }
      }
      if (safe) {
        startRecall(me);
        return;
      }
      goS(FS[me.team], 0);
      return;
    }
  }
  const foeSafe = seen && dist(foe, enT) < enT.range + 80,
    canDive = killable && minsAtEnT >= 1 && hpP > 0.45 && enT.target !== me;
  if (enT.target === me || (inEnT && minsAtEnT < 1 && !canDive)) {
    goS(enT.s - fw * (enT.range + 300));
    return;
  }
  // 对面刚突进到脸上：交反制技能
  const engaged =
    seen && d < 380 && foe.lastDash && G.t - foe.lastDash < 0.7 && G.t - foe.lastDash >= REACT - 0.1;
  if (engaged && !me.retreat) {
    if (me.kind === 'jax' && me.ce <= 0) {
      cast(2);
    } else if (me.kind === 'fiora' && ready(1) && fioraParryWorth(me, foe, d)) {
      cast(1, 0.05);
    } else if (me.kind === 'renekton' && ready(1) && d < atkRange(me) + foe.r + 40) {
      cast(1);
    } else if (me.kind === 'mordekaiser' && me.w2 <= 0 && me.pot > me.maxHp * 0.08) {
      cast(1);
    } else if (me.kind === 'tryndamere' && hpP < 0.25) {
      cast(3);
    } else if (me.kind === 'garen' && ready(1)) {
      cast(1);
    } else if (me.kind === 'sett' && ready(2) && me.lock <= 0 && d < 400 + foe.r) {
      settE();
    } else if (me.kind === 'darius' && ready(0) && me.qHold <= 0 && cast(0)) {
      me.spaceT = G.t + 0.75;
    }
    me.counterT = G.t + 1.5;
  }
  // 盖伦开 E 转圈时走出旋转范围（他转圈时不能普攻），除非我能杀或者正在梭哈
  if (
    NEW &&
    !AIOFF.hero &&
    seen &&
    foe.kind === 'garen' &&
    foe.ge > 0 &&
    d < GAREN.radius + foe.r + 120 &&
    !killable &&
    !allIn &&
    plan !== 'fight' &&
    me.stun <= 0 &&
    (speedOf(me) > speedOf(foe) + 15 || d > GAREN.radius - 40) &&
    // still inside the spin after 0.6 s of running: he is keeping up, so fight back instead
    G.t - (me.spinFleeT ??= G.t) < 0.6
  ) {
    // 预演明确说“打”就打；走不出去（他更快、我在圈中间）就别白挨，正常还手
    const q = clampPt(me.x + ((me.x - foe.x) / (d || 1)) * 320, me.y + ((me.y - foe.y) / (d || 1)) * 320);
    me.intent = { type: 'move', x: q.x, y: q.y };
    me.wind = 0;
    return;
  }
  if (!(foe.ge > 0)) {
    me.spinFleeT = undefined;
  }
  // 打不打：血量、技能冷却、兵线、等级、对方状态
  const nearE = G.ents.filter(
      e => e.alive && e.type === 'minion' && e.team !== me.team && dist(e, me) < 650
    ).length,
    nearA = allyM.filter(e => dist(e, me) < 650).length;
  let fight;
  if (G.diff === 0) {
    fight = seen && d < D.aggro && !foeSafe && hpP >= fP - 0.1;
  } else {
    let sc =
      hpP -
      fP +
      D.bold +
      (nR - nF) * 0.1 +
      (nearA - nearE) * (me.lvl < 6 ? 0.05 : 0.02) +
      (me.lvl - foe.lvl) * 0.08;
    if (me.bleed && me.bleed.s >= 3) {
      sc -= 0.2;
    }
    if (foe.might > 0) {
      sc -= 0.3;
    }
    if (foe.ult > 0 || foe.we > 0) {
      sc -= 0.15;
    }
    if (me.ult > 0 || me.we > 0 || me.might > 0 || me.dr > 0) {
      sc += 0.2;
    }
    const lastHitting = foe.wind > 0 && foe.windT && foe.windT.type === 'minion';
    if (lastHitting && d < myReach + 60) {
      sc += 0.4;
    } // 抓补刀：对面抬手打兵时上去换血
    if (fKeyDown) {
      sc += 0.32;
    } else if (fKeyUp >= 2) {
      sc -= 0.12;
    } // 抓技能：关键技能都交了就打，还在就谨慎
    if (foe.sums[0] > 0) {
      sc += 0.12;
    }
    if (me.sums[0] > 0) {
      sc -= 0.05;
    } // 对面没闪现更敢打
    if (foe.sums[1] <= 0 && hpP < 0.45) {
      sc -= 0.1;
    } // 对面点燃在手，自己残血别硬拼
    {
      const mm = G.ents.filter(
        e => e.alive && e.type === 'minion' && e.team === me.team && dist(e, foe) < 550
      ).length;
      if (G.t - foe.lastHeroDmg < 2) {
        sc += 0.04 * Math.min(5, mm);
      }
    } // 对面在我方兵堆里打我会吃兵仇恨
    if (G.t - me.lastHeroDmg < 1.5) {
      sc += 0.15;
    } // 被打了就还手
    if (foe.stun > 0 || foe.slow > 0) {
      sc += 0.15;
    }
    if (me.bush >= 0 && !me.seen && d < 520) {
      sc += 0.15;
    } // 蹲草：对面看不到我，先手占便宜
    const midCombo =
      (me.kind === 'aatrox' && me.qN > 0) ||
      me.qHold > 0 ||
      me.lock > 0 ||
      me.ce > 0 ||
      me.fe > 0 ||
      (me.kind === 'renekton' && me.wBuff > 0) ||
      (me.kind === 'garen' && (me.ge > 0 || me.gq > 0)) ||
      (me.kind === 'sett' && me.sq > 0);
    if (midCombo) {
      sc += 0.35;
    }
    if (me.counterT > G.t) {
      sc += 0.2;
    } // 刚反制完，接着打                                              // 连招没打完不撤
    else if (!ready(0) && !ready(1) && !ready(2)) {
      sc -= 0.25;
    } // 技能全在冷却就先拉开
    if (me.kind === 'darius' && foe.bleed && foe.bleed.s >= 3) {
      sc += 0.2;
    }
    if (me.might > 0) {
      sc += 0.25;
    } // 诺手：流血叠得越多越想打，血怒时最凶
    if (!inAAnow) {
      sc -= Math.min(0.9, (minionTax / me.hp) * 1.6) + (wall >= 3 ? 0.15 : 0);
    } // 隔着兵堆不硬冲
    if (killable) {
      sc += 1;
    } else if (danger) {
      sc -= 0.35;
    }
    if (me.disT > G.t && !killable) {
      sc = Math.min(sc, -0.3);
    } // 刚换完血，先撤
    if (NEW && !AIOFF.power) {
      sc += (powerAt(me) - powerAt(foe)) * 0.6; // 强势期
      if (me.lvl >= 6 && ready(3) && foe.ranks[3] < 1) {
        sc += 0.3;
      } else if (me.lvl === 2 && foe.lvl === 1) {
        sc += 0.15;
      } // 先到 6 级、先到 2 级
      if (foe.lvl >= 6 && fready(3) && me.ranks[3] < 1) {
        sc -= 0.25;
      }
      if (allIn) {
        sc += 0.3;
      }
    }
    if (NEW) {
      if (!AIOFF.triangle) {
        const cdA = fKeyDown || nR - nF >= 2,
          mnA = nearA >= nearE && minionTax < me.hp * 0.12,
          posA = lastHitting || foe.stun > 0 || (d < myReach && d > fThreat - 60);
        const n = cdA + mnA + posA;
        sc += n >= 2 ? 0.15 : n === 0 ? -0.15 : 0;
      } // 冷却、兵线、站位凑够两项才打
      sc += lvlEdge * 0.2;
      if (noTouch) {
        sc -= 0.5;
      }
      if (!AIOFF.hero) {
        if (
          foe.kind === 'garen' &&
          G.t - (foe.gLastHit ?? -99) > 5 &&
          fP < 0.85 &&
          d < atkRange(me) + foe.r + me.r + 120
        ) {
          sc += 0.15;
        } // 时不时 A 盖伦一下，打断被动回血
        if (me.kind === 'tryndamere' && me.fury < 30 && !killable) {
          sc -= 0.15;
        } // 蛮王先攒怒气再打
        if (me.kind === 'mordekaiser' && me.dr > 1 && d < 520) {
          sc += 0.25;
        }
      }
    } // 铁男被动开着：贴上去持续烧
    if (NEW && !AIOFF.intent && intent === 'allin') {
      sc += 0.15;
    }
    const patient = NEW && !AIOFF.patient && !killable && !lastHitting && !fKeyDown && !(foe.stun > 0),
      thr = patient
        ? AIOFF.intent
          ? 0.3
          : (intent === 'farm'
              ? TN(me, 'fightFarm')
              : intent === 'pressure'
                ? TN(me, 'fightPress')
                : intent === 'safe'
                  ? TN(me, 'fightSafe')
                  : INTENT_FIGHT[intent]) -
            AITEST.aggro * 0.5
        : 0.14;
    me.sc = sc;
    fight =
      seen && d < D.aggro + (killable ? 300 : 0) && sc > (me.fighting ? -0.12 : thr) && (!foeSafe || canDive);
  } // 补兵为主：对面没空档、我也没斩杀时，要明显占优才去换血
  if (plan === 'fight') {
    fight = seen && d < 1300 && (SIM || !foeSafe || canDive || simKill);
  } // 不越塔，除非预演能杀
  else if (plan === 'back') {
    fight = false;
  } // 预演的结论优先；hold 交给下面的启发式判断
  // 兵堆硬门槛：冲过去光挨小兵就要掉三成以上血，又不在普攻范围，就不冲（预演里照常模拟）
  if (fight && !SIM && !inAAnow && !simKill && (minionTax > me.hp * 0.25 || wall >= 3)) {
    fight = false;
  }
  // 短换：小技能都交完、短时间回不来，对面还有关键技能，就打完这一套先撤，等冷却回来再上
  if (
    NEW &&
    !AIOFF.trade &&
    fight &&
    seen &&
    !killable &&
    !simKill &&
    !allIn &&
    me.fighting &&
    G.t - foe.lastHeroDmg < 1 &&
    ![0, 1, 2].some(i => me.ranks[i] > 0 && me.cds[i] < 1.2) &&
    fKeyUp >= 1 &&
    !(me.kind === 'aatrox' && me.qN > 0) &&
    SHORT_TRADE.has(me.kind) &&
    !(me.qHold > 0) &&
    !(me.ce > 0) &&
    // only step out if we can actually get away; a faster or chasing opponent (Garen Q/E)
    // just gets free hits on our back
    speedOf(foe) <= speedOf(me) + 10 &&
    !(foe.ge > 0 || foe.gq > 0)
  ) {
    me.disT = G.t + 1.8;
  }
  if (
    NEW &&
    !AIOFF.hero &&
    me.kind === 'garen' &&
    fight &&
    !killable &&
    !simKill &&
    me.fighting &&
    G.t - foe.lastHeroDmg < 1 &&
    !ready(0) &&
    !(me.ge > 0) &&
    !(me.gq > 0) &&
    hpP < 0.8 &&
    fKeyUp >= 1
  ) {
    me.disT = G.t + 3;
  } // 盖伦：打完一套退开几秒，让被动回血
  if (NEW && me.disT > G.t && !killable && !simKill && !allIn && !(plan === 'fight' && hpP > fP + 0.1)) {
    fight = false;
  }
  if (NEW && noTouch && !killable && !simKill) {
    fight = false;
  }
  // 撤出换血：有位移就用位移拉开（只在这次撤退开始时用一次）
  if (NEW && !AIOFF.trade && !fight && me.disT > G.t && me.disDashT !== me.disT && seen && d < 520) {
    me.disDashT = me.disT;
    const a = ptAt(sMe - fw * 520, myOff);
    if (me.kind === 'tryndamere' && ready(2)) {
      castAt(2, a.x, a.y);
    } else if (me.kind === 'fiora' && ready(0)) {
      castAt(0, a.x, a.y);
    } else if (me.kind === 'renekton' && me.e2 > 0) {
      castAt(2, a.x, a.y);
    }
  }
  // 追击：对面在跑、我追不上或者对面先进塔，就放弃；追了 2 秒距离没缩短也放弃
  if (seen && foe.alive) {
    const reachNow = myReach + 60 + (killable && me.sums[0] <= 0 && G.diff === 2 ? 400 : 0),
      igniteKill = me.sums[1] <= 0 && foe.hp < (70 + 20 * me.lvl) * 0.85 && d < 620 + foe.r;
    if (fight && d > reachNow && !(foe.stun > 0) && !igniteKill) {
      const ag = Math.atan2(foe.y - me.y, foe.x - me.x),
        fv = (foe.vx || 0) * Math.cos(ag) + (foe.vy || 0) * Math.sin(ag); // 对面远离我的速度
      const close = speedOf(me) - Math.max(0, fv),
        tCatch = close > 25 ? (d - reachNow + escapeRange(foe) * 0.8) / close : 99; // 对面还有位移/闪现能再拉开
      const tSafe = Math.max(0, dist(foe, enT) - enT.range - 60) / Math.max(150, speedOf(foe)); // 对面跑进塔要多久
      const hunt = NEW && !AIOFF.intent && fP < 0.25 && hpP > fP + 0.15; // 对面残血、我更健康：多追一会儿
      if (fv > 60 && (tCatch > tSafe + (hunt ? 0.6 : 0) || tCatch > (hunt ? TN(me, 'huntT') : 2.2))) {
        me.giveUpT = G.t + 2.5;
      }
      if (!me.chase) {
        me.chase = { t: G.t, d };
      } else if (G.t - me.chase.t > 2) {
        if (d > me.chase.d - 90) {
          me.giveUpT = G.t + 2.5;
        }
        me.chase = { t: G.t, d };
      }
    } else {
      me.chase = null;
    }
    if (me.giveUpT > G.t && d > reachNow && !(foe.stun > 0) && !igniteKill) {
      fight = false;
    }
  }
  if (NEW && !AIOFF.intent && !fight && !me.retreat && recallChase(me, foe, seen)) {
    fight = true;
  } // 打断回城
  me.fighting = fight;
  if (fight) {
    me.intent = { type: 'attack', target: foe };
    if (use()) {
      const inAA = d < atkRange(me) + foe.r + 30,
        justHit = me.atkT > 0 && me.wind <= 0,
        sc = me.sc || 0,
        ultOK =
          NEW && !AIOFF.ultWait
            ? killable ||
              (!nearOwnTower(foe) && (hpP < 0.5 || (sc > 0.4 && fP < 0.65 && G.t - foe.lastHeroDmg < 5)))
            : null; // 大招：能秒、自己危险、或换血占优且对面已掉到 65% 以下才开（被晕住/交了技能不再单独算）；对面在自家塔边只为击杀开
      if ((killable || fP < 0.35 || allIn) && d < 600 + foe.r) {
        castSum(me, 1);
      }
      // Each hero's fight combo lives in src/heroes/<champion>.js as aiCombo<Kind>.
      HERO_AI_COMBO[me.kind](me, foe, {
        d,
        ultOK,
        killable,
        hpP,
        sc,
        ready,
        inAA,
        justHit,
        NEW,
        cast,
        sMe,
        fw,
        myOff,
        castAt,
        fP,
        garenR
      });
      if (G.diff === 2 && me.sums[0] <= 0 && hpP > 0.25) {
        const fl = want => {
          const k = Math.min(400, d - want);
          if (k < 110) {
            return false;
          }
          const a = Math.atan2(foe.y - me.y, foe.x - me.x);
          return castSum(me, 0, me.x + Math.cos(a) * k, me.y + Math.sin(a) * k);
        };
        const st = foe.bleed ? foe.bleed.s : 0;
        if (
          me.kind === 'darius' &&
          me.qHold > 0 &&
          me.qHold < 0.42 &&
          d > 455 + foe.r * 0.5 &&
          d < 770 &&
          (killable || fP < 0.45 || st >= 3)
        ) {
          fl(345);
        } // 诺手闪 Q：蓄力快好时闪进去，让对面落在外圈
        else if (
          me.kind === 'darius' &&
          ready(3) &&
          d > 475 + foe.r &&
          d < 840 &&
          foe.hp <= (R5([125, 250, 375], me.ranks[3]) + 0.75 * bAD(me)) * (1 + 0.2 * st) &&
          fl(380)
        ) {
          cast(3);
        } // 闪 R 斩杀
        else if (
          me.kind === 'garen' &&
          ready(3) &&
          d > 400 + foe.r &&
          d < 780 &&
          foe.hp + (foe.shield || 0) < garenR() &&
          fl(320)
        ) {
          cast(3);
        } // 盖伦闪大
        else if (
          me.kind === 'sett' &&
          ready(2) &&
          ready(1) &&
          d > 480 &&
          d < 830 &&
          (killable || fP < 0.35) &&
          fl(260)
        ) {
          const E = settEAng(me, foe);
          if (castAt(2, me.x + Math.cos(E.a) * 300, me.y + Math.sin(E.a) * 300)) {
            me.eT = G.t;
          }
        } // 闪 E 接 W
        else if (
          me.kind === 'renekton' &&
          ready(1) &&
          me.rage >= 50 &&
          killable &&
          d > atkRange(me) + foe.r + 60 &&
          d < 560 &&
          fl(120)
        ) {
          cast(1);
        } // 鳄鱼闪 W 晕
        else if ((killable || (allIn && fP < 0.5)) && d > 480 && d < 850) {
          castSum(me, 0, foe.x, foe.y);
        }
      }
    }
    if (
      me.kind === 'fiora' &&
      G.diff > 0 &&
      me.vit &&
      me.vit.t === foe &&
      me.vit.act <= 0 &&
      me.vit.sides.length &&
      me.lock <= 0 &&
      !me.dash &&
      d < 560 &&
      // only in the gap between autos: never cancel a swing that is about to land
      me.wind <= 0 &&
      me.atkT > 0.15
    ) {
      // 绕到要害一侧（要害在背面、要绕大半圈时就不绕了，直接打）
      const a = Math.atan2(me.y - foe.y, me.x - foe.x);
      let bs = 0,
        bd = 9;
      for (const sd of me.vit.sides) {
        let da = a - (sd * Math.PI) / 2;
        da = Math.abs(Math.atan2(Math.sin(da), Math.cos(da)));
        if (da < bd) {
          bd = da;
          bs = sd;
        }
      }
      if (bd > 0.7 && bd < 2.2) {
        const R = atkRange(me) + foe.r - 10,
          an = (bs * Math.PI) / 2,
          q = clampPt(foe.x + Math.cos(an) * R, foe.y + Math.sin(an) * R);
        me.intent = { type: 'move', x: q.x, y: q.y };
      }
    }
    if (
      me.intent &&
      me.intent.type === 'attack' &&
      me.intent.target === foe &&
      d < atkRange(me) + foe.r + 30 &&
      me.atkT > 0.32 &&
      me.wind <= 0 &&
      me.lock <= 0 &&
      !me.dash &&
      fKeyUp &&
      me.kind !== 'darius'
    ) {
      // 普攻间隙横移：方向一次选定、持续 1~2 秒，只偶尔换边；靠近路边时优先往路中间走，别左一下右一下地抽
      if (!(me.sideT > G.t)) {
        const keep = me.sideS && Math.random() < 0.72;
        me.sideT = G.t + 1 + Math.random();
        let s = keep ? me.sideS : me.sideS ? -me.sideS : Math.random() < 0.5 ? 1 : -1;
        if (Math.abs(myOff) > 150) {
          const toC = a => {
            const aa = Math.atan2(foe.y - me.y, foe.x - me.x) + (a * Math.PI) / 2,
              q = clampPt(me.x + Math.cos(aa) * 90, me.y + Math.sin(aa) * 90);
            return Math.abs(locate(q.x, q.y).off);
          };
          if (toC(-s) + 20 < toC(s)) {
            s = -s;
          }
        }
        me.sideS = s;
      }
      const ag = Math.atan2(foe.y - me.y, foe.x - me.x) + (me.sideS * Math.PI) / 2,
        q = clampPt(me.x + Math.cos(ag) * 90, me.y + Math.sin(ag) * 90);
      me.intent = { type: 'move', x: q.x, y: q.y };
    }
    if (me.kind === 'darius' && G.diff > 0 && me.spaceT > G.t && d < 290) {
      me.intent = {
        type: 'move',
        x: me.x + ((me.x - foe.x) / d) * 220,
        y: me.y + ((me.y - foe.y) / d) * 220
      };
      me.wind = 0;
    } // 蓄力时退半步，让对方落在外圈
    return;
  }
  // 跟住残血：追不上也别放他在线上回城——保持一小段距离贴着走，不进对面塔；他一停下回城就会被上面的打断规则接上
  if (
    NEW &&
    !AIOFF.intent &&
    seen &&
    foe.alive &&
    fP < 0.3 &&
    hpP > 0.45 &&
    hpP > fP + TN(me, 'shadowGap') &&
    !me.retreat &&
    d < 1400 &&
    d > 300
  ) {
    const sd = TN(me, 'shadowD'),
      q = clampPt(foe.x + ((me.x - foe.x) / d) * sd, foe.y + ((me.y - foe.y) / d) * sd);
    if (Math.hypot(q.x - enT.x, q.y - enT.y) > enT.range + 120) {
      me.intent = { type: 'move', x: q.x, y: q.y };
      me.wind = 0;
      return;
    }
  }
  // 卡距离：站在对面技能射程边缘；占优时往前压，劣势或对面关键技能在手时往后退
  const ahead = (me.sc || 0) > 0.2 && !fKeyUp,
    Rd = Math.min(900, ahead ? Math.max(atkRange(foe) + foe.r + me.r + 40, fThreat - 120) : fThreat + 50); // 封顶，免得为了躲突进连兵都不补
  const backPt = () => {
    const ag = Math.atan2(me.y - foe.y, me.x - foe.x),
      q = clampPt(foe.x + Math.cos(ag) * (RdUse + 40), foe.y + Math.sin(ag) * (RdUse + 40)),
      lq = locate(q.x, q.y);
    return (me.team ? lq.s < locate(foe.x, foe.y).s + 1 : lq.s > locate(foe.x, foe.y).s - 1)
      ? q
      : ptAt(locate(foe.x, foe.y).s - fw * (RdUse + 40), myOff);
  };
  // 不落下风时正常站位补刀：只躲对面普攻范围，不再为躲突进站到兵线外（真被抓了交给换血和预演）
  const riskOK =
      NEW &&
      !AIOFF.farm &&
      seen &&
      foe.alive &&
      !noTouch &&
      lvlEdge >= 0 &&
      hpP > 0.3 &&
      (me.sc || 0) > -0.6 &&
      !danger &&
      !(me.disT > G.t),
    aaZone = atkRange(foe) + foe.r + me.r + 90;
  let RdUse =
    riskOK ||
    (NEW && !AIOFF.farm && seen && hpP > 0.5 && hpP >= fP - 0.2 && !danger) ||
    (NEW && !AIOFF.farm && seen && fKeyDown && hpP > 0.35 && !danger)
      ? aaZone
      : Rd;
  const inDanger =
    seen && foe.alive && d < RdUse + (me.inDng ? 70 : 0) && !killable && dist(me, myT) > myT.range - 80;
  me.inDng = inDanger; // 退出危险区要多退一点，不在边界上来回进出
  if (G.t > (me.wanT || 0)) {
    me.wanT = G.t + rnd(2.5, 4.5);
    me.wanO = clamp((me.wanO || 0) + rnd(-90, 90), -130, 130);
  } // 站位的横向偏移：隔几秒小幅漂移，再平滑过去，别每秒随机跳一次
  me.wanOs = (me.wanOs || 0) + ((me.wanO || 0) - (me.wanOs || 0)) * 0.06;
  const mins = G.ents.filter(
    e =>
      e.alive &&
      e.seen &&
      e.type === 'minion' &&
      e.team !== me.team &&
      dist(e, me) < 1000 &&
      (minsAtEnT >= 1 || dist(e, enT) + atkRange(me) + e.r - 30 > enT.range + me.r)
  ); // 塔前的兵：我方兵在塔下扛塔，或者站在塔外就够得着，都能补
  const safeM = m =>
    (!fog || ahead || Math.hypot(m.x - fog.x, m.y - fog.y) > 430) &&
    (!seen ||
      !foe.alive ||
      ahead ||
      dist(m, foe) >
        (riskOK || (NEW && !AIOFF.farm && hpP > 0.5 && hpP >= fP - 0.2)
          ? 200
          : Math.min(fThreat * 0.8, 650)) ||
      dist(m, myT) < myT.range); // 对面关键技能在手时，不去它脸前补刀
  if (fog && !ahead && Math.hypot(me.x - fog.x, me.y - fog.y) < 420 && dist(me, myT) > myT.range) {
    goS(locate(fog.x, fog.y).s - fw * 520, -150);
    return;
  } // 别贴着对面消失的草走
  if (NEW && !AIOFF.trade && me.disT > G.t && seen && d < 900) {
    const q = jukeTo();
    if (q) {
      me.intent = { type: 'move', x: q.x, y: q.y };
      me.wind = 0;
      return;
    }
  } // 换完血钻草，甩掉小兵仇恨和对面视野
  if (mins.length) {
    const wantBuy = hpP > 0.35 && aiSpend(me) >= Math.min(1100, nextCost),
      waveMine = mins.every(m => dist(m, myT) < dist(m, enT));
    const atMyT = mins.some(m => dist(m, myT) < myT.range + 100);
    let push = !foe.alive || d > 1900 || atMyT || nearE > nearA + 3 || wantBuy;
    if (
      NEW &&
      ((seen && foe.recall > 0) || (!seen && foe.alive && me.lastFoe && G.t - me.lastFoe.t > 6 && hpP > 0.5))
    ) {
      push = true;
    } // 对面回城或不在线上：把线推进塔
    if (intent === 'push' && hpP > 0.3) {
      push = true;
    }
    if (ahead && waveMine && !atMyT && !wantBuy) {
      push = false;
    } // 占优且兵线在我方一侧：只补刀不推，把线冻住
    if (
      me.wind > 0 &&
      me.windT &&
      me.windT.type === 'minion' &&
      me.windT.alive &&
      me.intent &&
      me.intent.target === me.windT
    ) {
      return;
    } // 补刀抬手中，别取消
    const safeMins = mins.filter(safeM),
      kl = lhPick(me, safeMins);
    if (kl) {
      me.intent = { type: 'attack', target: kl };
      return;
    }
    // 推线时对面不在：有自家兵扛塔就拆塔（推塔模式里这就是赢法）
    if (
      intent === 'push' &&
      enT.alive &&
      minsAtEnT >= 1 &&
      enT.target !== me &&
      dist(me, enT) < enT.range + 500 &&
      (!seen || !foe.alive || d > 1100) &&
      (G.mode === 'tower' || !lhSoon(me, safeMins, 1))
    ) {
      me.intent = { type: 'attack', target: enT };
      return;
    }
    if (NEW && !AIOFF.wave && dist(me, myT) < myT.range + 250) {
      const pre = towerPrep(me, safeMins, myT);
      if (pre) {
        me.intent = { type: 'attack', target: pre };
        return;
      }
    }
    // 骗技能：状态好、自己有技能能反打时，隔几秒往前踩半步再退，诱导对面交位移
    if (
      NEW &&
      !AIOFF.bait &&
      riskOK &&
      hpP > 0.6 &&
      fKeyUp >= 1 &&
      [0, 1, 2].some(i => ready(i)) &&
      d < fThreat + 250
    ) {
      if (!me.baitNext) {
        me.baitNext = G.t + rnd(3, 6);
      }
      if (G.t >= me.baitNext) {
        me.baitNext = G.t + rnd(5, 9);
        me.baitEnd = G.t + 0.5;
      }
      if (me.baitEnd > G.t) {
        const bR = Math.max(aaZone + 20, fThreat - 150),
          ag = Math.atan2(me.y - foe.y, me.x - foe.x),
          q = clampPt(foe.x + Math.cos(ag) * bR, foe.y + Math.sin(ag) * bR);
        me.intent = { type: 'move', x: q.x, y: q.y };
        me.wind = 0;
        return;
      }
    }
    {
      const th = minionThreat(me);
      if (th.length && dist(me, myT) > myT.range - 100) {
        // 自家兵没了、对面兵打过来：先退，不管对面英雄在不在   // 对面英雄在场时交给换血/预演逻辑   // 没有兵线掩护被小兵追着打：先退开，把兵拉到自家塔下再补
        const soonT = lhSoon(me, safeMins, 0.6);
        if (!soonT || !th.includes(soonT)) {
          goS(sMe - fw * 450, myOff);
          me.wind = 0;
          return;
        }
      }
    }
    if (inDanger) {
      const q = backPt();
      me.intent = { type: 'move', x: q.x, y: q.y };
      me.wind = 0;
      return;
    }
    // 补刀压制：占优时，对面去补的兵附近就是我的换血点
    if (ahead && seen) {
      const bait = G.ents.find(
        e =>
          e.alive && e.type === 'minion' && e.team === me.team && e.hp < AD(foe) * 1.1 && dist(e, foe) < 500
      );
      if (bait) {
        const ag = Math.atan2(bait.y - foe.y, bait.x - foe.x),
          q = clampPt(
            foe.x + Math.cos(ag) * Math.min(Rd, myReach - 20),
            foe.y + Math.sin(ag) * Math.min(Rd, myReach - 20)
          );
        me.intent = { type: 'move', x: q.x, y: q.y };
        me.wind = 0;
        return;
      }
    }
    if (push) {
      const soon = lhSoon(me, safeMins, 1.2),
        pm = safeMins.filter(m => m !== soon || safeMins.length === 1);
      if (pm.length) {
        pm.sort((a, b) => b.hp - a.hp); // 推线打血多的兵，残血兵留着自己补
        me.intent = { type: 'attack', target: pm[0] };
        if (use() && me.kind !== 'sett' && (!me.maxMp || me.mp > me.maxMp * 0.5)) {
          const near = pm.filter(
            m => dist(m, me) < (me.kind === 'renekton' ? 390 : me.kind === 'garen' ? 325 : 440)
          ).length;
          if (near >= 3) {
            castAt(me.kind === 'garen' ? 2 : 0, pm[0].x, pm[0].y);
          }
        }
        return;
      }
    }
    // A 兵：补不到刀时别干站着——普攻磨血量最低的安全小兵，把兵线清掉，也把下一刀的时机提前（冻线时除外）
    if (NEW && !AIOFF.aminion && !(ahead && waveMine && !atMyT && !wantBuy) && !lhSoon(me, safeMins, 0.9)) {
      const hitD = AD(me) + (me.minionDmg || 0),
        cand = safeMins
          .filter(m => dist(m, me) < atkRange(me) + me.r + m.r + 25 && m.hp > hitD * 1.25)
          .sort((x, y) => x.hp - y.hp)[0];
      if (cand && !(seen && foe.alive && d < aaZone + 60)) {
        me.intent = { type: 'attack', target: cand };
        return;
      }
    }
    const soon = lhSoon(me, safeMins, 2);
    mins.sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp);
    const t = soon || mins[0],
      lt = locate(t.x, t.y);
    let p = ptAt(
      lt.s - fw * (atkRange(me) + t.r + (soon ? -15 : 50)),
      clamp(lt.off + me.wanOs * (soon ? 0.25 : 0.6), -330, 330)
    ); // 快能补的兵：站进攻击距离等着
    if (seen && foe.alive && Math.hypot(p.x - foe.x, p.y - foe.y) < RdUse) {
      p = backPt();
    }
    if (!soon && (!seen || d > 1300)) {
      for (const e of mins) {
        if (G.ents.some(o => o.alive && o.type === 'minion' && o.team === me.team && dist(o, e) < 520)) {
          continue;
        } // 没人扛的兵：站到它的索敌范围外
        const R = e.range + 260 + me.r + 40;
        if (Math.hypot(p.x - e.x, p.y - e.y) < R) {
          const le = locate(e.x, e.y);
          p = ptAt(le.s - fw * R, myOff);
        }
      }
    }
    if (G.t > (me.bushPrefT || 0)) {
      me.bushPrefT = G.t + rnd(5, 9);
      me.bushPref = Math.random() < 0.6;
    }
    if (me.bushPref && seen && hpP > fP - 0.1) {
      const bi = nearBush(p.x, p.y, 150);
      if (bi >= 0) {
        const q = ptAt(BUSH[bi], HW - 135);
        if (Math.hypot(q.x - foe.x, q.y - foe.y) > Rd - 60 && Math.hypot(q.x - p.x, q.y - p.y) < 420) {
          p = q;
        }
      }
    }
    me.intent = Math.hypot(me.x - p.x, me.y - p.y) > 45 ? { type: 'move', x: p.x, y: p.y } : null;
    me.wind = 0;
    return;
  }
  if (inDanger) {
    const q = backPt();
    me.intent = { type: 'move', x: q.x, y: q.y };
    return;
  }
  if (minsAtEnT >= 1 && dist(me, enT) < 1500) {
    me.intent = { type: 'attack', target: enT };
    return;
  }
  let hs = myT.s + fw * 300;
  if (allyM.length) {
    const ss = allyM.map(m => locate(m.x, m.y).s);
    hs = me.team
      ? Math.min(Math.min.apply(null, ss) + 220, hs)
      : Math.max(Math.max.apply(null, ss) - 220, hs);
  }
  hs = me.team ? Math.max(hs, enT.s + enT.range + 300) : Math.min(hs, enT.s - enT.range - 300);
  const hp2 = ptAt(hs, me.wanOs);
  if (Math.hypot(me.x - hp2.x, me.y - hp2.y) > 70) {
    goS(hs, me.wanOs);
  } else {
    me.intent = null;
  }
}
