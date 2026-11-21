'use strict';
// Rollout search: snapshot/restore the match and score candidate plans.

function saveFields(object) {
  if (Array.isArray(object)) {
    return object.slice();
  }
  if (object instanceof Map || object instanceof Set) {
    return Array.from(object);
  }
  return { ...object };
}

function snapshotMatch() {
  const records = new Map();
  function visit(object) {
    if (!object || typeof object !== 'object' || records.has(object)) {
      return;
    }
    if (object.isObject3D || object.isMaterial || object.isBufferGeometry || object.isTexture) {
      return;
    } // 画面层挂在对局数据上的 Three.js 对象（技能预警圈等）不进快照
    const fields = saveFields(object);
    records.set(object, fields);
    if (object instanceof Map) {
      for (const [key, value] of fields) {
        visit(key);
        visit(value);
      }
    } else if (Array.isArray(fields)) {
      for (const value of fields) {
        visit(value);
      }
    } else {
      for (const key in fields) {
        // 英雄配置只读，Three.js 模型由画面层独占。
        if (key !== 'def' && key !== '_m') {
          visit(fields[key]);
        }
      }
    }
  }
  visit(G);
  return records;
}

function restoreFields(records) {
  for (const [object, fields] of records) {
    if (Array.isArray(object)) {
      object.length = fields.length;
      for (let i = 0; i < fields.length; i++) {
        object[i] = fields[i];
      }
    } else if (object instanceof Map) {
      object.clear();
      for (const [key, value] of fields) {
        object.set(key, value);
      }
    } else if (object instanceof Set) {
      object.clear();
      for (const value of fields) {
        object.add(value);
      }
    } else {
      for (const key in object) {
        if (!Object.hasOwn(fields, key)) {
          delete object[key];
        }
      }
      Object.assign(object, fields);
    }
  }
}

const PLANS = new WeakMap(),
  ROLL = { t: -1 };

// 候选打法：全力打 / 短换（打 0.7 秒就撤）/ 卡距离 / 后撤，召唤师技能在手且对面血不多时再加一个“梭哈”
function planOptions(me, foe) {
  const o =
    AIOFF.tradeplan || !SHORT_TRADE.has(me.kind)
      ? ['fight', 'hold', 'back']
      : ['fight', 'trade', 'hold', 'back'];
  /* 短换只给打一套就走的英雄 */ if (
    !AIOFF.allin &&
    (me.sums[0] <= 0 || me.sums[1] <= 0) &&
    foe.hp / foe.maxHp < 0.6 &&
    me.hp / me.maxHp > 0.3
  ) {
    o.push('allin');
  }
  return o;
}

// 技能“欠账”：还在冷却的技能和召唤师技能折算成分数（越大越亏）
function cooldownDebt(h) {
  let v = 0;
  for (let i = 0; i < 4; i++) {
    if (h.ranks[i] > 0) {
      v += ((i === 3 ? 0.12 : 0.04) * Math.min(Math.max(0, h.cds[i] || 0), 12)) / 12;
    }
  }
  return v + (h.sums[0] > 0 ? 0.08 : 0) + (h.sums[1] > 0 ? 0.05 : 0);
}

// 预演：每种打法用同一串随机数（公平比较），看得更远，评分加上经验差和停在对面塔下的风险
function evaluatePlan(me, mode, batch) {
  // 不同候选分帧计算，但起点、随机序列和预测时长必须相同。
  // 只暂存即将回滚的对象；新帧新增的单位和效果不会参与旧局面的预演。
  const live = new Map();
  for (const object of batch.start.keys()) {
    live.set(object, saveFields(object));
  }
  const originalRandom = Math.random;
  let seed = batch.seed;
  try {
    restoreFields(batch.start);
    SIM = true;
    Math.random = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    const foe = enemyHero(me);
    const myHp = me.hp,
      foeHp = foe.hp;
    const goldLead = me.gold - foe.gold,
      xpLead = totalXp(me) - totalXp(foe);
    const valued = batch.modern && !AIOFF.value;
    const cd0 = valued ? [cooldownDebt(me), cooldownDebt(foe)] : null;
    for (const h of [G.player, G.ai]) {
      h.isPlayer = false;
      h.thinkT = Math.random() * 0.06;
    }
    me.force = mode;
    if (batch.modern) {
      me.planT0 = G.t;
    }
    for (let step = 0; step < batch.steps && !G.over; step++) {
      update(1 / 20);
    }
    const damageDealt = foeHp - (foe.alive ? foe.hp : 0);
    const damageTaken = myHp - (me.alive ? me.hp : 0);
    let score =
      damageDealt / foe.maxHp -
      damageTaken / me.maxHp +
      (foe.alive ? 0 : 2.5) -
      (me.alive ? 0 : 3) +
      (me.gold - foe.gold - goldLead) / 400;
    if (batch.modern && !AIOFF.score) {
      score += (totalXp(me) - totalXp(foe) - xpLead) / 600;
      const tower = G.towers[1 - me.team];
      if (me.alive && tower.alive && tower.target === me) {
        score -= 0.25;
      }
    }
    if (valued) {
      // 预演结束时的局面估值：交掉的技能和闪现还没转好是代价；残血比满血更危险（同样掉 10% 血，越低越亏）
      score += cooldownDebt(foe) - cd0[1] - (cooldownDebt(me) - cd0[0]);
      const shape = p => -(1 - p) * (1 - p),
        pm = me.alive ? me.hp / me.maxHp : 0,
        pf = foe.alive ? foe.hp / foe.maxHp : 0;
      score += 0.3 * (shape(pm) - shape(myHp / me.maxHp) - (shape(pf) - shape(foeHp / foe.maxHp)));
    }
    return { fd: !foe.alive || !!(G.ending && foe.hp <= 0), md: !me.alive, score };
  } finally {
    SIM = false;
    Math.random = originalRandom;
    restoreFields(live);
  }
}
