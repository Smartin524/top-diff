'use strict';
// AI item purchasing.

/* ---------- 电脑 ---------- */
function sellItem(h, id) {
  if (!(atFountain(h) || !h.alive)) {
    return '回到泉水才能卖';
  }
  if (id === 'potion') {
    if (h.potions < 1) {
      return '没有';
    }
    h.potions--;
    h.gold += 20;
    return '';
  }
  const k = h.items.indexOf(id);
  if (k < 0) {
    return '没有';
  }
  h.items.splice(k, 1);
  h.gold += Math.round(ITEMS[id].cost * (ITEMS[id].starter ? 0.4 : 0.7));
  recalc(h);
  return '';
}

function heroShoppingList(h) {
  return h.legacy || AIOFF.build
    ? [h.kind === 'mordekaiser' ? 'dshield' : 'dblade', 'potion', 'boots', ...HERO_BUILD[h.kind], 'boots2']
    : smartShoppingList(h);
}

// 电脑买装备：钱不够买整件时，先买这件装备配方里最贵、买得起、而且能合进去的小件
function itemsAfter(items, id) {
  const used = itemPlan({ items }, id).used;
  return [...items.filter((_, i) => !used.has(i)), id];
}

function aiPick(me, items, gold, target) {
  const base = itemPlan({ items }, target).cost,
    slotsOk = it => it.length + (me.potions > 0 ? 1 : 0) <= 6;
  if (base <= gold && slotsOk(itemsAfter(items, target))) {
    return target;
  }
  let best = null;
  const seen = new Set();
  (function walk(id) {
    for (const c of ITEMS[id]?.from || []) {
      if (seen.has(c)) {
        continue;
      }
      seen.add(c);
      const cost = itemPlan({ items }, c).cost;
      if (cost <= gold) {
        const after = itemsAfter(items, c);
        if (
          slotsOk(after) &&
          itemPlan({ items: after }, target).cost === base - cost &&
          (!best || ITEMS[c].cost > ITEMS[best].cost)
        ) {
          best = c;
        }
      }
      walk(c);
    }
  })(target);
  return best;
}

// 现在回泉水能花掉多少钱（按出装顺序，整件或小件）
function aiSpend(me) {
  const list = heroShoppingList(me);
  let items = me.items.slice(),
    gold = me.gold,
    spent = 0;
  for (let i = me.buildI, n = 0; i < list.length && n < 12; n++) {
    const id = list[i];
    if (ITEMS[id].consum || items.includes(id)) {
      i++;
      continue;
    }
    const c = aiPick(me, items, gold, id);
    if (!c) {
      break;
    }
    const cost = itemPlan({ items }, c).cost;
    gold -= cost;
    spent += cost;
    items = itemsAfter(items, c);
    if (c === id) {
      i++;
    }
  }
  return spent;
}

function aiShop(me) {
  const list = heroShoppingList(me);
  hardModeGift(me, list);
  for (let n = 0; n < 12 && me.buildI < list.length; n++) {
    const id = list[me.buildI],
      why = canBuy(me, id);
    if (!why) {
      buyItem(me, id);
      me.buildI++;
      continue;
    }
    if (me.items.includes(id) || why === '只能装备一双鞋') {
      me.buildI++;
      continue;
    }
    if (ITEMS[id].consum) {
      break;
    }
    const c = aiPick(me, me.items, me.gold, id);
    if (c && c !== id && !canBuy(me, c)) {
      buyItem(me, c);
      continue;
    }
    const k = me.items.findIndex(x => ITEMS[x].starter); // 格子满了就卖掉出门装腾位置
    if (k >= 0 && me.items.length + (me.potions > 0 ? 1 : 0) >= 6) {
      sellItem(me, me.items[k]);
      continue;
    }
    break;
  }
  if (!me.legacy && me.lvl < 10 && me.potions < 1 && !canBuy(me, 'potion')) {
    buyItem(me, 'potion');
  }
} // 新打法：前期身上没药就带一瓶
/* 保存可变对象的字段和原始引用。技能回调可能已捕获英雄、弹道或目标，
   所以回滚时要恢复同一批对象，包括已从队列移除的对象。 */

// 出装看对手：回血多的先买重伤小件，对法师换魔抗鞋和魔抗装，对暴击英雄出兰顿
function smartShoppingList(h) {
  const foe = enemyHero(h),
    core = HERO_BUILD[h.kind],
    out = [h.kind === 'mordekaiser' ? 'dshield' : 'dblade', 'potion', 'boots'];
  const heals = ['aatrox', 'renekton', 'tryndamere', 'mordekaiser', 'sett', 'fiora', 'darius'].includes(
      foe.kind
    ),
    ap = foe.kind === 'mordekaiser',
    crit = foe.kind === 'tryndamere';
  if (heals && h.kind !== 'mordekaiser') {
    out.push('i3123');
  }
  out.push(core[0], ap ? 'i3111' : 'boots2', core[1], ap ? 'i3065' : crit ? 'i3143' : core[2]);
  return out;
}

// The set of components (toward `target`) that spends the most gold right now — e.g. 1300 gold
// on a 3000-gold item buys every part 1300 can cover, not just one. Each step must actually
// lower the remaining cost of `target` and keep a free slot. Recipe trees are tiny, so this
// searches every order exhaustively (memoised). Returns the ids to buy, in buying order.
function partialBuyPlan(me, items, gold, target) {
  const base = itemPlan({ items }, target).cost,
    slotsOk = it => it.length + (me.potions > 0 ? 1 : 0) <= 6;
  const parts = [];
  (function walk(id) {
    for (const c of ITEMS[id]?.from || []) {
      if (!parts.includes(c)) {
        parts.push(c);
        walk(c);
      }
    }
  })(target);
  const memo = new Map();
  function best(items, gold, left) {
    const key = items.join(',') + '|' + gold;
    if (memo.has(key)) {
      return memo.get(key);
    }
    let out = { spent: 0, buys: [], slots: items.length };
    for (const c of parts) {
      const cost = itemPlan({ items }, c).cost;
      if (cost > gold || cost <= 0) {
        continue;
      }
      const after = itemsAfter(items, c),
        rest = itemPlan({ items: after }, target).cost;
      if (!slotsOk(after) || rest !== left - cost) {
        continue;
      }
      const sub = best(after, gold - cost, rest),
        spent = cost + sub.spent,
        slots = sub.slots ?? after.length;
      // Most gold spent; on a tie, the fewest inventory slots used (bigger parts).
      if (spent > out.spent || (spent === out.spent && spent > 0 && slots < out.slots)) {
        out = { spent, buys: [c, ...sub.buys], slots };
      }
    }
    memo.set(key, out);
    return out;
  }
  return best(items.slice(), gold, base).buys;
}

// Hard mode (困难): the AI leaves base with one free mid-tier part of its first legendary (the
// priciest part that is itself built from components), and gets that legendary free on reaching
// level 6, wherever it is. Owned parts are folded in as usual; its gold is never touched.
function hardModeGift(me, list) {
  if (!G.hard || me !== G.ai || SIM || me.hardGift) {
    return;
  }
  me.hardItem ||= list.find(i => ITEMS[i]?.tier === 'legendary' && !me.items.includes(i));
  const L = me.hardItem;
  if (!L) {
    return;
  }
  if (!me.hardMid) {
    const parts = (ITEMS[L].from || []).slice().sort((a, b) => ITEMS[b].cost - ITEMS[a].cost);
    const mid = parts.find(c => ITEMS[c].from?.length) || parts[0];
    me.hardMid = mid && hardGrant(me, mid) ? mid : 'none';
    if (me.hardMid !== 'none') {
      say('困难模式：电脑免费获得 ' + ITEMS[mid].name);
    }
  }
  if (me.lvl >= 6 && hardGrant(me, L)) {
    me.hardGift = L;
    say('困难模式：电脑 6 级，免费获得 ' + ITEMS[L].name);
  }
}
// Give an item for free, anywhere (no fountain needed); parts it is built from are used up.
function hardGrant(me, id) {
  const plan = itemPlan(me, id);
  if (me.items.length - plan.used.size + 1 + (me.potions > 0 ? 1 : 0) > 6) {
    return false;
  }
  me.items = me.items.filter((_, i) => !plan.used.has(i));
  me.items.push(id);
  recalc(me);
  return true;
}
