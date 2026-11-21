'use strict';
// Summoner spells, potions, recall, shopping and basic attacks.

function castSum(h, i, tx, ty) {
  if (!G || G.over || !h.alive || h.sums[i] > 0 || h.stun > 0 || h.stasis > 0) {
    return false;
  }
  if (i === 0) {
    const a = Math.atan2(ty - h.y, tx - h.x),
      d = Math.min(400, Math.hypot(tx - h.x, ty - h.y));
    fx('burst', { x: h.x, y: h.y, c: 0xffe37a, life: 0.35 });
    h.x += Math.cos(a) * d;
    h.y += Math.sin(a) * d;
    clampPos(h);
    h.dash = null;
    fx('burst', { x: h.x, y: h.y, c: 0xffe37a, life: 0.35 });
    sfx('flash', h.x, h.y);
    h.sums[0] = 150;
    h.recall = 0;
  } else {
    const t = enemyHero(h);
    if (!t.alive || !t.seen || dist(t, h) > 600 + t.r) {
      return false;
    }
    t.ignite = { t: 5, src: h, tick: 0, dps: (70 + 20 * h.lvl) / 5 };
    t.gw = 5;
    h.sums[1] = 90;
    sfx('ignite', t.x, t.y);
    fx('beam', { x1: h.x, y1: h.y, x2: t.x, y2: t.y, c: 0xff7a2a, life: 0.3, w: 8 });
    text(t, '点燃', '#ff7a2a', 70);
  }
  return true;
}

function usePotion(h) {
  if (!h.alive || h.potions < 1 || h.potT > 0 || h.hp >= h.maxHp) {
    return false;
  }
  h.potions--;
  h.potT = 15;
  if (h.isPlayer) {
    sfx('potion');
  }
  return true;
}

function startRecall(h) {
  if (h.ge > 0 || h.stasis > 0) {
    return false;
  }
  if (!h.alive || h.recall > 0 || h.dash || atFountain(h)) {
    return false;
  }
  h.intent = null;
  h.sub = null;
  h.wind = 0;
  h.recall = 8;
  sfx('recall', h.x, h.y, h.isPlayer ? 1 : 0.5);
  return true;
}

function itemCost(h, id) {
  return itemPlan(h, id).cost;
}

function canBuy(h, id) {
  const it = ITEMS[id];
  if (!it) {
    return '装备不存在';
  }
  if (!(atFountain(h) || !h.alive)) {
    return '回到泉水才能买';
  }
  const plan = itemPlan(h, id);
  if (h.gold < plan.cost) {
    return '金币不足';
  }
  if (it.consum) {
    return h.potions >= 5 ? '最多带 5 瓶' : h.potions === 0 && h.items.length >= 6 ? '装备栏已满' : '';
  }
  if (it.tier === 'legendary' && h.items.includes(id)) {
    return '已拥有该装备';
  }
  if (it.starter && h.items.some(x => ITEMS[x].starter)) {
    return '出门装只能带一件';
  }
  if (it.boots && h.items.some((x, i) => ITEMS[x].boots && !plan.used.has(i))) {
    return '只能装备一双鞋';
  }
  return h.items.length - plan.used.size + (h.potions > 0 ? 1 : 0) >= 6 ? '装备栏已满' : '';
}

function buyItem(h, id) {
  if (canBuy(h, id)) {
    return false;
  }
  const plan = itemPlan(h, id);
  h.gold -= plan.cost;
  if (ITEMS[id].consum) {
    h.potions++;
  } else {
    h.items = h.items.filter((_, i) => !plan.used.has(i));
    h.items.push(id);
    recalc(h);
  }
  return true;
}

function doAttack(h, t) {
  h._motionAttack = {
    right: !!h.settRight,
    emp: h.gq > 0 || h.wBuff > 0 || h.jw > 0 || h.fe > 0,
    passive: h.kind === 'aatrox' && h.pasT <= 0 && t.type !== 'tower'
  };
  const clip = h._motionCast;
  if (clip && G.t - clip.start > Math.max(0.08, clip.hit)) {
    h._motionCast = null;
  }
  const before = t.hp + (t.shield || 0);
  h._inAA = true;
  try {
    doAttack0(h, t);
    if (t.hp + (t.shield || 0) < before) {
      equipmentHit(h, t);
    }
  } finally {
    h._inAA = false;
  }
}

function doAttack0(h, t) {
  h.atkT = 1 / ASP(h) - h.windD;
  h.face = Math.atan2(t.y - h.y, t.x - h.x);
  let ad = AD(h) + (t.type === 'minion' ? h.minionDmg : 0);
  if (h.itemCritSwing) {
    ad *= hasItem(h, 'i3031') ? 2.3 : 2;
    sfx('crit', t.x, t.y, h.isPlayer || t.isPlayer ? 1 : 0.5);
  }
  h.swing = h.swingD = 0.3;
  h.swingN = 1;
  h.alt = !h.alt;
  if (t.type !== 'tower') {
    sfx(
      'aa_' + h.kind,
      t.x,
      t.y,
      (h.isPlayer || t.isPlayer ? 1 : 0.5) *
        (t.type === 'minion' ? 0.6 : 1) *
        (h.kind === 'sett' && h.settRight ? 1.25 : 1)
    );
  }
  if (h.kind === 'tryndamere' && h.critA) {
    h.swing = h.swingD = 0.3;
    fx('vslash', { x: t.x, y: t.y, ang: h.face, c: 0xffc46b, life: 0.32 });
    fx('burst', { x: t.x, y: t.y, c: 0xffc46b, life: 0.28, sz: 1.4 });
  } else if (h.kind === 'sett') {
    const px = t.x - Math.cos(h.face) * t.r * 0.6,
      py = t.y - Math.sin(h.face) * t.r * 0.6;
    fx('ring', { x: px, y: py, r: h.settRight ? 150 : 110, c: 0xffd9a8, life: 0.16 });
    fx('burst', { x: px, y: py, c: 0xffe8c8, life: 0.16, sz: h.settRight ? 1 : 0.7 });
  } // 腕豪是拳头：落点冲击圈，不画刀光
  else {
    fx('arc', {
      src: h, // the renderer aims the slash along this hero's actual weapon swing
      x: h.x,
      y: h.y,
      ang: h.face,
      r: atkRange(h) + h.r + 55,
      dir: h.kind === 'renekton' && h.alt ? -1 : 1,
      c: h.wBuff > 0 ? 0xffc46b : 0xffffff,
      life: 0.22
    });
  }
  fx('burst', { x: t.x, y: t.y, c: 0xfff6d8, life: 0.18, sz: 0.4 });
  if (h.kind === 'renekton') {
    if (h.wBuff > 0) {
      h.wBuff = 0;
      const emp = h.wEmp,
        rk = h.ranks[1],
        n = emp ? 3 : 2;
      if (emp) {
        t.shield = 0;
      }
      if (t.type !== 'tower') {
        stun(t, emp ? 1.5 : 0.75);
      }
      damage(h, t, n * (R5([5, 20, 35, 50, 65], rk) + 0.75 * ad), 'phys');
      if (!emp) {
        gainRage(h, t.type === 'hero' ? 20 : 10);
      }
      h.lock = 0.4;
      h.swing = h.swingD = 0.42;
      h.swingN = n;
      for (let k = 1; k < n; k++) {
        G.delayed.push({
          t: (k * 0.42) / n,
          total: 1,
          hide: true,
          fn() {
            if (h.alive && t.alive) {
              fx('arc', {
                src: h,
                x: h.x,
                y: h.y,
                ang: h.face,
                r: atkRange(h) + h.r + 55,
                dir: k % 2 ? -1 : 1,
                c: emp ? 0xff8a3c : 0xffffff,
                life: 0.2
              });
              fx('burst', { x: t.x, y: t.y, c: 0xfff6d8, life: 0.18, sz: 0.4 });
            }
          }
        });
      }
      fx('ring', { x: t.x, y: t.y, r: 150, c: emp ? 0xff8a3c : 0xffffff, life: 0.3 });
    } else {
      damage(h, t, ad, 'phys');
      gainRage(h, h.hp < h.maxHp / 2 ? 7.5 : 5);
    }
  } else if (h.kind === 'darius') {
    if (h.wBuff > 0) {
      h.wBuff = 0;
      damage(h, t, ad * (1 + R5([0.4, 0.45, 0.5, 0.55, 0.6], h.ranks[1])), 'phys');
      slow(t, 0.1, 1);
      fx('ring', { x: t.x, y: t.y, r: 130, c: 0xcfd8e3, life: 0.3 });
    } else {
      damage(h, t, ad, 'phys');
    }
    addBleed(h, t, 1);
  } else if (h.kind === 'sett') {
    let bonus = h.settRight ? 5 * h.lvl + 0.55 * bAD(h) : 0;
    if (h.sq > 0) {
      bonus +=
        10 * h.ranks[0] + (0.01 + spellValue(h, 'SettQ', 'MaxHealthTADRatio', h.ranks[0]) * AD(h)) * t.maxHp;
      h.sq--;
    }
    damage(h, t, ad + bonus, 'phys');
    h.settRight = !h.settRight;
    if (h.settRight) {
      h.atkT *= 0.35;
    }
  } else if (h.kind === 'garen') {
    const empowered = h.gq > 0;
    h.gq = 0;
    damage(h, t, ad + (empowered ? R5([30, 60, 90, 120, 150], h.ranks[0]) + 0.5 * ad : 0), 'phys');
    if (empowered && t.alive && t.type === 'hero') {
      t.silence = controlDuration(t, 1.5);
      t.wind = 0;
      text(t, '沉默', '#ffe9a1', 60);
    }
  } else if (h.kind === 'tryndamere') {
    const cr = !!h.critA;
    damage(h, t, ad * (cr ? (hasItem(h, 'i3031') ? 2.3 : 2) : 1), 'phys');
    if (t.type !== 'tower') {
      h.fury = Math.min(100, h.fury + (cr ? 10 : 5));
      if (cr) {
        h.cds[2] = Math.max(0, h.cds[2] - (t.type === 'hero' ? 1.5 : 0.75));
        sfx('crit', t.x, t.y);
        text(t, '暴击', '#ffe37a', 50);
        fx('ring', { x: t.x, y: t.y, r: 140, c: 0xffb04a, life: 0.25 });
      }
    }
  } else if (h.kind === 'jax') {
    damage(h, t, ad, 'phys');
    if (t.type !== 'tower') {
      if (h.jw > 0 && t.alive) {
        h.jw = 0;
        damage(h, t, jwDmg(h), 'magic');
        fx('ring', { x: t.x, y: t.y, r: 160, c: 0x8fd0ff, life: 0.3 });
      }
      h.jS = Math.min(8, (h.jS || 0) + 1);
      h.jST = 2.5;
      if (h.ranks[3] > 0) {
        h.jC = (h.jC || 0) + 1;
        if (h.jC >= (h.jr > 0 ? 2 : 3)) {
          h.jC = 0;
          if (t.alive) {
            damage(h, t, spellValue(h, 'JaxR', 'PassiveBaseDamage', h.ranks[3]) + 0.6 * h.ap, 'magic');
          }
          fx('ring', { x: t.x, y: t.y, r: 190, c: 0xffd27a, life: 0.35 });
        }
      }
    }
  } else if (h.kind === 'fiora') {
    let m = 1;
    if (h.fe > 0 && t.type !== 'tower') {
      h.fe--;
      if (h.fe === 1) {
        slow(t, 0.7, 1);
      } else {
        m = R5([1.6, 1.7, 1.8, 1.9, 2], h.ranks[2]);
        sfx('crit', t.x, t.y);
        text(t, '暴击', '#ffe37a', 50);
      }
    }
    damage(h, t, ad * m, 'phys');
    if (t.type === 'hero') {
      tryVital(h, t);
    }
  } else {
    damage(h, t, ad, 'phys');
    if (h.kind === 'mordekaiser' && h.ap > 0 && t.alive) {
      damage(h, t, 0.4 * h.ap, 'magic');
    }
    if (h.kind === 'aatrox' && h.pasT <= 0 && t.type !== 'tower') {
      const d = t.alive ? damage(h, t, t.maxHp * (0.04 + (0.06 * (h.lvl - 1)) / 17), 'phys') || 0 : 0;
      heal(h, d * (t.type === 'hero' ? 1 : 0.25));
      h.pasT = 22 - (12 * (h.lvl - 1)) / 17;
      sfx('drain', t.x, t.y);
      fx('ring', { x: t.x, y: t.y, r: 150, c: 0xff3b3b, life: 0.3 });
    }
    if (t.type === 'hero') {
      champHit(h);
    }
  }
}

function tryAttack(h, t, dt) {
  if (h.kind === 'garen' && h.ge > 0) {
    h.wind = 0;
    if (dist(h, t) > GAREN.radius * 0.65 + t.r) {
      moveToward(h, t.x, t.y, dt);
    }
    return;
  }
  if (h.qHold > 0) {
    h.wind = 0;
    if (dist(h, t) > atkRange(h) + t.r) {
      moveToward(h, t.x, t.y, dt);
    }
    return;
  }
  if (h.wind > 0) {
    if (h.windT !== t || !t.alive) {
      h.wind = 0;
      return;
    }
    h.wind -= dt;
    h.face = Math.atan2(t.y - h.y, t.x - h.x);
    if (h.wind <= 0) {
      doAttack(h, t);
    }
    return;
  }
  if (dist(h, t) <= atkRange(h) + t.r) {
    h.face = Math.atan2(t.y - h.y, t.x - h.x);
    if (h.atkT <= 0) {
      if (h.kind === 'tryndamere') {
        h.critA = t.type !== 'tower' && Math.random() < h.fury * 0.005 + h.itemCrit;
      }
      h.itemCritSwing =
        h.kind !== 'tryndamere' && !(h.kind === 'fiora' && h.fe > 0) && Math.random() < h.itemCrit;
      h.windD = ((WU[h.kind] || 0.2) / ASP(h)) * (h.kind === 'sett' && h.settRight ? 0.45 : 1);
      h.wind = h.windD;
      h.windT = t;
    }
  } else {
    moveToward(h, t.x, t.y, dt);
  }
}

function nearestFoe(h, rng, noTower) {
  let b = null,
    bd = rng;
  for (const e of foes(h.team)) {
    if (noTower && e.type === 'tower') {
      continue;
    }
    if (h.realm && !e.realm) {
      continue;
    }
    const d = dist(e, h) - e.r;
    if (d < bd) {
      bd = d;
      b = e;
    }
  }
  return b;
}
