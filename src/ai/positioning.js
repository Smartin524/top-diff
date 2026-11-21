'use strict';
// AI positioning: bushes, lane zone and storm avoidance.

function nearBush(x, y, pad) {
  const L = locate(x, y);
  if (L.off < 170 - (pad || 0)) {
    return -1;
  }
  for (let i = 0; i < 3; i++) {
    if (Math.abs(L.s - BUSH[i]) < 280 + (pad || 0)) {
      return i;
    }
  }
  return -1;
}

function aiZone(me) {
  for (const d of G.delayed) {
    if (
      d.hide ||
      d.noDodge ||
      d.dead ||
      d.team === me.team ||
      G.t - (d.t0 === undefined ? G.t : d.t0) < REACT ||
      (d.follow && d.follow.team !== me.team && !d.follow.seen)
    ) {
      continue;
    }
    const dx = me.x - d.x,
      dy = me.y - d.y,
      dd = Math.hypot(dx, dy) || 1,
      pad = me.r * 0.5 + 50;
    let tx, ty, need;
    if (d.shape === 'rect' || d.shape === 'trap') {
      const c = Math.cos(d.ang),
        s = Math.sin(d.ang),
        al = dx * c + dy * s,
        pe = -dx * s + dy * c;
      const hw =
        d.shape === 'trap' && d.w0 !== undefined
          ? (d.w0 + (d.w - d.w0) * clamp(al / d.len, 0, 1)) / 2
          : d.w / 2;
      if (al < -pad || al > d.len + pad || Math.abs(pe) > hw + pad) {
        continue;
      }
      let sg = d._sg || (pe >= 0 ? 1 : -1);
      need = hw + pad - sg * pe;
      tx = me.x - s * sg * (need + 40);
      ty = me.y + c * sg * (need + 40); // 同一个技能只选一个躲避方向，别因为落点左右晃就反复换边
      if (!d._sg && !walk(tx, ty)) {
        sg = -sg;
        need = hw + pad + sg * pe;
        tx = me.x - s * sg * (need + 40);
        ty = me.y + c * sg * (need + 40);
      }
      d._sg = sg;
    } else if (d.shape === 'cone') {
      let da = Math.atan2(dy, dx) - d.ang;
      da = Math.atan2(Math.sin(da), Math.cos(da));
      if (dd > d.r + pad || Math.abs(da) > d.half + 0.2) {
        continue;
      }
      need = d.r + pad - dd;
      tx = me.x + (dx / dd) * (need + 40);
      ty = me.y + (dy / dd) * (need + 40);
    } else if (d.shape === 'circ') {
      const ex = me.x - d.x - Math.cos(d.ang) * d.ox,
        ey = me.y - d.y - Math.sin(d.ang) * d.ox,
        ed = Math.hypot(ex, ey) || 1;
      if (ed > d.r + pad) {
        continue;
      }
      need = d.r + pad - ed;
      tx = me.x + (ex / ed) * (need + 40);
      ty = me.y + (ey / ed) * (need + 40);
    } else {
      if (dd > d.r + pad) {
        continue;
      }
      need = d.r + pad - dd;
      const reach = speedOf(me) * d.t;
      if (d.follow && d.inner > 100 && need > reach && dd - d.inner + 60 < reach) {
        need = dd - d.inner + 60;
        tx = me.x - (dx / dd) * need;
        ty = me.y - (dy / dd) * need;
      } else {
        tx = me.x + (dx / dd) * (need + 40);
        ty = me.y + (dy / dd) * (need + 40);
      }
    }
    return { tx, ty, need, d };
  }
  return null;
}
/* 缩圈：电脑尽量待在圈里（快缩时提前进到下一圈）。例外：
   ① 对面残血、自己血够在圈外撑一会儿 → 追出去收人；② 躲技能可以短暂出圈；
   ③ 这一下就能赢（第 100 刀、残血塔）才出圈补兵/拆塔——平时圈外那点经济不值得掉的血；
   ④ 本来就在圈外（复活、刚被打出去）→ 沿兵线往圈里走；⑤ 在圈里回城照常，圈外回城会被烧死就取消。 */

function stormSafeR(s) {
  return Math.max(160, (s.shrinking || s.left < 7 ? s.next : s.r) - 140);
}

function stormPull(x, y, R) {
  const L = locate(x, y);
  if (stormD(x, y) <= R) {
    return { x, y };
  }
  let a = L.s,
    b = MIDS,
    off = clamp(L.off, -HW + 80, HW - 80);
  for (let i = 0; i < 14; i++) {
    const m = (a + b) / 2,
      q = ptAt(m, off);
    if (stormD(q.x, q.y) <= R) {
      b = m;
    } else {
      a = m;
    }
  }
  return ptAt(b, off);
}

function stormGuard(me) {
  const s = G.storm;
  if (!s || !me.alive) {
    return;
  }
  const R = stormSafeR(s),
    hpP = me.hp / me.maxHp,
    foe = enemyHero(me),
    out = stormD(me.x, me.y) > s.r;
  if (atFountain(me) && hpP < 0.95 && !(me.intent && me.intent.type === 'attack')) {
    return;
  } // 泉水不掉血，补满再走
  if (me.recall > 0) {
    if (out && hpP < s.dps * 8 + 0.12) {
      me.recall = 0;
      const q = stormPull(me.x, me.y, R);
      me.intent = { type: 'move', x: q.x, y: q.y };
    }
    return;
  }
  const it = me.intent;
  let dest = null;
  if (it && it.type === 'attack' && it.target) {
    dest = it.target;
  } else if (it && (it.type === 'move' || it.type === 'amove')) {
    dest = it;
  }
  const back = me.stormOut > 0 ? (stormD(me.x, me.y) - s.r) / Math.max(1, speedOf(me)) : 0,
    afford = hpP - s.dps * (back + 3) > 0.18; // 出圈预算：算上走回来的时间还剩多少血
  if (dest) {
    if (stormD(dest.x, dest.y) <= R) {
      return;
    }
    if (
      it.type === 'attack' &&
      it.target === foe &&
      foe.alive &&
      foe.seen &&
      (foe.hp / foe.maxHp < 0.3 || me.hp > foe.hp * 2.2) &&
      afford
    ) {
      return;
    } // ① 追杀
    if (it.dodge && hpP - s.dps * (back + 1.5) > 0.05) {
      return;
    } // ② 躲技能
    const tg = it.type === 'attack' && it.target;
    if (tg && afford && G.mode !== 'tower' && tg.type === 'minion' && me.cs >= 99 && tg.hp <= lhHit(me, tg)) {
      return;
    } // ③ 第 100 刀
    if (tg && afford && tg.type === 'tower' && tg === G.towers[1 - me.team] && tg.hp < tg.maxHp * 0.12) {
      return;
    } // ③ 残血塔
    const q = stormPull(dest.x, dest.y, R);
    me.intent = { type: 'move', x: q.x, y: q.y };
    me.wind = 0;
    return;
  }
  if (out || stormD(me.x, me.y) > R) {
    const q = stormPull(me.x, me.y, R);
    me.intent = { type: 'move', x: q.x, y: q.y };
  }
} // ④ 没事做也往圈里站
