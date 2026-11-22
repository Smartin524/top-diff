'use strict';
// Item shop.

// Shop state is deliberately separate from hero inventory; purchases still use canBuy/buyItem.
const SHOP_FILTERS = {
  all: '全部',
  attack: '攻击',
  magic: '法术',
  defence: '防御',
  boots: '鞋子',
  consum: '消耗品'
};

function shopMatches(it, filter) {
  return (
    filter === 'all' ||
    (filter === 'attack' && !!it.ad) ||
    (filter === 'magic' && !!it.ap) ||
    (filter === 'defence' && !!(it.hp || it.armor || it.mr)) ||
    (filter === 'boots' && !!it.boots) ||
    (filter === 'consum' && !!it.consum)
  );
}

function shopGroups(h, view, filter, query) {
  const match = id =>
    shopMatches(ITEMS[id], filter) && (!query || (ITEMS[id].name + ' ' + ITEMS[id].txt).includes(query));
  const byCost = a => a.slice().sort((x, y) => ITEMS[x].cost - ITEMS[y].cost),
    all = Object.keys(ITEMS);
  const isMid = id => ITEMS[id].tier !== 'legendary' && !!ITEMS[id].from?.length,
    isBasic = id =>
      ITEMS[id].tier !== 'legendary' && !ITEMS[id].from?.length && !ITEMS[id].starter && !ITEMS[id].consum;
  let groups;
  if (view === 'all') {
    groups = [
      { name: '成装', ids: byCost(all.filter(id => ITEMS[id].tier === 'legendary')) },
      { name: '进阶组件', ids: byCost(all.filter(isMid)) },
      { name: '基础组件', ids: byCost(all.filter(isBasic)) },
      { name: '出门装与消耗品', ids: all.filter(id => ITEMS[id].starter || ITEMS[id].consum) }
    ];
  } else {
    // 推荐：把核心装备拆到底，列出路上要买的进阶件和基础件
    const core = HERO_BUILD[h.kind],
      mids = [],
      basics = [];
    const walk = id => {
      for (const c of ITEMS[id].from || []) {
        const L = isMid(c) ? mids : basics;
        if (!L.includes(c)) {
          L.push(c);
        }
        walk(c);
      }
    };
    core.forEach(walk);
    for (const c of ['cloth', 'i1033', 'ruby', 'sword', 'i1042', 'tome']) {
      if (!basics.includes(c)) {
        basics.push(c);
      }
    } // 常用基础小件始终显示，不依赖核心装备的合成路线
    groups = [
      { name: '出门装', ids: [h.kind === 'mordekaiser' ? 'dring' : 'dblade', 'dshield', 'potion'] },
      { name: '基础小件', ids: byCost(basics) },
      { name: '进阶小件', ids: byCost(mids) },
      { name: '核心装备', ids: core },
      { name: '鞋子', ids: ['boots', 'boots2', 'i3111', 'i3006', 'i3158'] },
      {
        name: '对局选择',
        ids:
          h.kind === 'mordekaiser'
            ? ['i3157', 'i3065', 'i3075', 'i6665']
            : ['i3153', 'i3071', 'i6333', 'i3065', 'i3075', 'i3143']
      }
    ];
  }
  return groups.map(g => ({ ...g, ids: g.ids.filter(match) }));
}

// 合成图：从这件装备往下画到基础件。已有的组件打勾、不再往下展开（和实际扣钱的规则一致）
function shopTree(p, id) {
  const used = new Set();
  const node = (c, root) => {
    let owned = false;
    if (!root) {
      const n = p.items.findIndex((v, i) => v === c && !used.has(i));
      if (n >= 0) {
        used.add(n);
        owned = true;
      }
    }
    return { id: c, owned, kids: owned ? [] : (ITEMS[c].from || []).map(k => node(k, false)) };
  };
  return node(id, true);
}

function shopTreeHTML(p, id) {
  const it = ITEMS[id];
  if (!it?.from?.length) {
    return '';
  }
  const draw = (n, root) => {
    const why = n.owned ? '' : canBuy(p, n.id),
      cls =
        'tnode' +
        (root ? ' root' : '') +
        (n.owned ? ' owned' : why ? ' locked' : '') +
        (n.kids.length ? ' parent' : '');
    const tip =
      ITEMS[n.id].name +
      (n.owned
        ? ' · 已拥有'
        : ' · ' + itemCost(p, n.id) + ' 金币' + (why ? ' · ' + why : '') + ' · 右键购买');
    return `<div class="tsub${root ? ' troot' : ''}"><button class="${cls}" data-component="${n.id}" title="${tip}">${ico(n.id)}<span>${n.owned ? '✓' : itemCost(p, n.id)}</span></button>${n.kids.length ? '<div class="tkids">' + n.kids.map(k => draw(k, false)).join('') + '</div>' : ''}</div>`;
  };
  return `<div class="detail-tree"><small>合成路线 · 左键查看 · 右键购买</small>${draw(shopTree(p, id), true)}<p>总价 ${it.cost} · 已有组件抵扣 ${it.cost - itemCost(p, id)}</p></div>`;
}

// 这件能合成哪些装备
function shopIntoHTML(id) {
  const into = Object.keys(ITEMS).filter(k => ITEMS[k].from?.includes(id));
  if (!into.length) {
    return '';
  }
  return `<div class="detail-into"><small>可合成为</small><div>${into.map(k => `<button data-component="${k}" title="${ITEMS[k].name} · 右键购买">${ico(k)}</button>`).join('')}</div></div>`;
}

function buildShop() {
  V.shopView = 'recommended';
  V.shopFilter = 'all';
  V.shopQuery = '';
  V.sell = null;
  V.shopStamp = '';
  V.sel = G.player.kind === 'mordekaiser' ? 'dshield' : 'dblade';
  V.shopMsg = '';
  $('shopSearch').value = '';
  $('shopFilters').innerHTML = Object.entries(SHOP_FILTERS)
    .map(([id, label]) => `<button data-filter="${id}">${label}</button>`)
    .join('');
  $('shopTabs').onclick = ev => {
    const b = ev.target.closest('[data-view]');
    if (b) {
      V.shopView = b.dataset.view;
      renderShop();
    }
  };
  $('shopFilters').onclick = ev => {
    const b = ev.target.closest('[data-filter]');
    if (b) {
      V.shopFilter = b.dataset.filter;
      renderShop();
    }
  };
  $('shopSearch').oninput = ev => {
    V.shopQuery = ev.target.value.trim();
    renderShop();
  };
  $('shopList').onclick = ev => {
    const b = ev.target.closest('[data-item]');
    if (b) {
      V.sel = b.dataset.item;
      V.sell = null;
      V.shopMsg = '';
      renderShop();
    }
  };
  $('shopList').ondblclick = ev => {
    const b = ev.target.closest('[data-item]');
    if (b) {
      tryBuy(b.dataset.item);
    }
  };
  $('shopList').oncontextmenu = ev => {
    ev.preventDefault();
    const b = ev.target.closest('[data-item]');
    if (b) {
      V.sel = b.dataset.item;
      tryBuy(V.sel);
    }
  };
  $('shopOwned').onclick = ev => {
    const b = ev.target.closest('[data-owned]');
    if (b) {
      V.sel = b.dataset.owned;
      V.sell = V.sel;
      V.shopMsg = '';
      renderShop();
    }
  };
  $('shopOwned').oncontextmenu = ev => {
    ev.preventDefault();
    const b = ev.target.closest('[data-owned]');
    if (b) {
      V.sell = b.dataset.owned;
      sellShopItem();
    }
  };
  $('shopDetail').onclick = ev => {
    const b = ev.target.closest('[data-component]');
    if (b) {
      V.sel = b.dataset.component;
      renderShop();
    }
  };
  $('shopDetail').oncontextmenu = ev => {
    ev.preventDefault();
    const b = ev.target.closest('[data-component]');
    if (b) {
      tryBuy(b.dataset.component);
    }
  }; // 合成图里右键直接买这个组件
  $('shopSell').onclick = sellShopItem;
  $('shopBuy').onclick = () => {
    if (V.sel) {
      tryBuy(V.sel);
    }
  };
  renderShop();
}

function sellShopItem() {
  if (!V.sell) {
    return;
  }
  const id = V.sell,
    why = sellItem(G.player, id);
  sfx(why ? 'no' : 'sell');
  V.shopMsg = why || '已卖出 ' + ITEMS[id].name;
  if (!G.player.items.includes(id)) {
    V.sell = null;
  }
  renderShop();
}

function renderShop() {
  const p = G.player,
    // Gold is left out: passive income ticks it several times a second, and rebuilding the list
    // that often made hovered cards flicker. Gold-only changes are patched in place below.
    stamp = JSON.stringify([
      p.items,
      p.potions,
      p.alive,
      atFountain(p),
      V.sel,
      V.sell,
      V.shopView,
      V.shopFilter,
      V.shopQuery,
      V.shopMsg
    ]);
  if (stamp === V.shopStamp) {
    const gold = Math.floor(p.gold);
    if (gold !== V.shopGold) {
      V.shopGold = gold;
      shopGoldPatch(p);
    }
    return;
  }
  V.shopStamp = stamp;
  V.shopGold = Math.floor(p.gold);
  $('shopGold').textContent = Math.floor(p.gold) + ' 金币';
  document.querySelectorAll('#shopTabs button').forEach(b => {
    const on = b.dataset.view === V.shopView;
    b.classList.toggle('sel', on);
    b.setAttribute('aria-pressed', on);
  });
  document.querySelectorAll('#shopFilters button').forEach(b => {
    const on = b.dataset.filter === V.shopFilter;
    b.classList.toggle('sel', on);
    b.setAttribute('aria-pressed', on);
  });
  const groups = shopGroups(p, V.shopView, V.shopFilter, V.shopQuery);
  const card = id => {
    const it = ITEMS[id],
      why = canBuy(p, id);
    return `<button data-item="${id}" class="item-card${V.sel === id ? ' selected' : ''}${why ? ' unavailable' : ''}" title="${it.name} · ${it.txt}${why ? ' · ' + why : ''}" aria-pressed="${V.sel === id}"><span class="item-art">${ico(id)}</span><b>${it.name}</b><span class="item-price">${itemCost(p, id)}</span></button>`;
  };
  $('shopList').innerHTML =
    groups
      .filter(g => g.ids.length)
      .map(
        g =>
          `<section class="shop-group${g.ids.length <= 5 ? ' small' : ''}"><h4>${g.name}</h4><div class="item-grid"${g.ids.length <= 5 ? ` style="grid-template-columns:repeat(${g.ids.length},56px)"` : ''}>${g.ids.map(card).join('')}</div></section>`
      )
      .join('') || '<p class="shop-empty">没有匹配的装备</p>';
  const it = ITEMS[V.sel];
  $('shopDetail').innerHTML = it
    ? `<div class="detail-head"><div class="detail-icon">${ico(V.sel)}</div><div><h3>${it.name}</h3><p class="detail-price">${itemCost(p, V.sel)} 金币</p></div></div><p class="detail-stats">${it.txt}</p>${shopTreeHTML(p, V.sel)}${shopIntoHTML(V.sel)}<p class="shop-stats-note">效果按本游戏规则实现</p>`
    : '<p>选择一件装备查看详情</p>';
  const why = it ? canBuy(p, V.sel) : '请选择装备';
  $('shopBuy').disabled = !!why;
  $('shopBuy').textContent = it ? '购买 · ' + itemCost(p, V.sel) : '购买';
  $('shopNote').textContent = V.shopMsg || why || '可购买';
  $('shopOwned').innerHTML =
    p.items
      .map(
        id =>
          `<button data-owned="${id}" title="${ITEMS[id].name}" class="owned-slot${V.sell === id ? ' selected' : ''}">${ico(id)}</button>`
      )
      .join('') +
    Array.from({ length: Math.max(0, 6 - p.items.length) }, () => '<span class="owned-slot"></span>').join(
      ''
    );
  $('shopSell').disabled = !V.sell || !p.items.includes(V.sell) || !(atFountain(p) || !p.alive);
  $('shopSell').textContent = V.sell
    ? '出售 · ' + Math.round(ITEMS[V.sell].cost * (ITEMS[V.sell].starter ? 0.4 : 0.7))
    : '出售';
}

// 购买：买得起就买整件；钱不够时和端游一样，自动先买这件装备合成路线里买得起的最贵散件
function tryBuy(id) {
  const p = G.player,
    why = canBuy(p, id);
  if (!why) {
    buyItem(p, id);
    sfx('buy');
    V.shopMsg = '已购买 ' + ITEMS[id].name;
  } else if (why === '金币不足') {
    // Not enough for the whole item: buy the most valuable set of its parts that the gold covers.
    const bought = [];
    for (const c of partialBuyPlan(p, p.items, p.gold, id)) {
      if (canBuy(p, c)) {
        break;
      }
      buyItem(p, c);
      bought.push(ITEMS[c].name);
    }
    if (bought.length) {
      sfx('buy');
      V.shopMsg = '已购买 ' + bought.join('、') + '，还差 ' + itemCost(p, id) + ' 合成' + ITEMS[id].name;
    } else {
      V.shopMsg = ITEMS[id].name + '：金币不足，也买不起任何散件';
      toast(`金币不足：${ITEMS[id].name} 还差 ${Math.ceil(itemCost(p, id) - p.gold)}`);
      sfx('no');
    }
  } else {
    V.shopMsg = ITEMS[id].name + '：' + why;
    toast(`买不了 ${ITEMS[id].name}：${why}`);
    sfx('no');
  }
  renderShop();
}

// Gold changed but nothing else: update what depends on gold without rebuilding the DOM.
function shopGoldPatch(p) {
  $('shopGold').textContent = Math.floor(p.gold) + ' 金币';
  document.querySelectorAll('#shopList [data-item]').forEach(b => {
    const id = b.dataset.item,
      it = ITEMS[id],
      why = canBuy(p, id);
    b.classList.toggle('unavailable', !!why);
    b.title = `${it.name} · ${it.txt}${why ? ' · ' + why : ''}`;
  });
  if (ITEMS[V.sel]) {
    const why = canBuy(p, V.sel);
    $('shopBuy').disabled = !!why;
    $('shopNote').textContent = V.shopMsg || why || '可购买';
  }
}
