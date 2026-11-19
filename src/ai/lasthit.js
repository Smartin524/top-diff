'use strict';
// Last-hit prediction against incoming minion and tower damage.

// 补刀预测：t 秒后小兵还剩多少血（算上正在打它的小兵、防御塔和飞行中的弹道）
const towerMinionHit = m => m.maxHp * (m.kind === 'melee' ? 0.45 : m.kind === 'caster' ? 0.7 : 0.14) + 1;

// 一个兵接下来要挨的打：[第一下到的时间, 间隔, 伤害]
function lhThreats(m) {
  const af = 100 / (100 + Math.max(0, m.armor || 0)),
    ev = [];
  for (const p of G.projs) {
    if (p.target === m && !p.dead) {
      ev.push([dist(p, m) / p.speed, 1e9, p.tower ? towerMinionHit(m) : p.dmg * af]);
    }
  }
  for (const e of G.ents) {
    if (!e.alive || e.target !== m || e.team === m.team) {
      continue;
    }
    if (e.type === 'minion') {
      if (dist(e, m) > e.range + e.r * 0.5 + m.r + 30) {
        continue;
      }
      ev.push([
        Math.max(0, e.atkT) + (e.kind === 'melee' ? 0 : dist(e, m) / (e.kind === 'cannon' ? 1200 : 650)),
        e.atkCd,
        e.ad * af
      ]);
    } else if (e.type === 'tower') {
      ev.push([Math.max(0, e.atkT) + dist(e, m) / 1300, e.atkCd, towerMinionHit(m)]);
    }
  }
  return ev;
}

function hpAt(m, ev, t) {
  let hp = m.hp + (m.shield || 0);
  for (const [f, c, dm] of ev) {
    if (t >= f) {
      hp -= dm * (1 + Math.floor((t - f) / c));
    }
  }
  return hp;
}

const lhHit = (h, m) => ((AD(h) + (h.minionDmg || 0)) * 100) / (100 + Math.max(0, m.armor || 0));

const lhTime = (h, m) =>
  Math.max(0, dist(h, m) - atkRange(h) - m.r) / Math.max(1, speedOf(h)) +
  Math.max(0, h.atkT) +
  (WU[h.kind] || 0.2) / ASP(h);

// 现在出手刚好能补掉的兵：落刀时血量在一刀以内、又没被别人先打死；炮车优先，其次近的
function lhPick(h, list) {
  let best = null,
    bs = -1e9;
  for (const m of list) {
    const ev = lhThreats(m),
      t = lhTime(h, m),
      hp = hpAt(m, ev, t + 0.05);
    if (hp <= 0 || hp > lhHit(h, m) * 0.97) {
      continue;
    }
    const s = (m.kind === 'cannon' ? 3 : 0) - t;
    if (s > bs) {
      bs = s;
      best = m;
    }
  }
  return best;
}

// w 秒内会掉进斩杀线的兵：先走过去站好，等时机
function lhSoon(h, list, w) {
  let best = null,
    bt = 1e9;
  for (const m of list) {
    const ev = lhThreats(m);
    if (!ev.length) {
      continue;
    }
    const t0 = lhTime(h, m),
      hit = lhHit(h, m) * 0.97;
    for (let k = 0.1; k <= w && k < bt; k += 0.1) {
      const hp = hpAt(m, ev, t0 + k);
      if (hp <= hit) {
        if (hp > 0) {
          bt = k;
          best = m;
        }
        break;
      }
    }
  }
  return best;
}

// 会打我的敌方小兵：已经在打我，或者附近没有我方小兵、我又站在它的索敌范围里
function minionThreat(me, pad) {
  return G.ents.filter(
    e =>
      e.alive &&
      e.type === 'minion' &&
      e.team !== me.team &&
      (e.target === me ||
        (dist(e, me) < e.range + 260 + me.r + (pad || 0) &&
          !G.ents.some(o => o.alive && o.type === 'minion' && o.team === me.team && dist(o, e) < 520)))
  );
}
