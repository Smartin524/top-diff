'use strict';
// Lane geometry, terrain navigation, storm (shrinking zone) and bushes.

const PATH = [
  [1500, 9250],
  [1450, 8281],
  [1150, 4539],
  [1150, 2300],
  [1300, 1650],
  [1750, 1300],
  [2300, 1200],
  [4318, 1250],
  [7943, 1500],
  [8950, 1500]
];

const HW = 430,
  SEG = [];

let TOTAL = 0;

for (let i = 0; i < PATH.length - 1; i++) {
  const a = PATH[i],
    b = PATH[i + 1],
    dx = b[0] - a[0],
    dy = b[1] - a[1],
    len = Math.hypot(dx, dy);
  SEG.push({ ax: a[0], ay: a[1], dx: dx / len, dy: dy / len, len, s0: TOTAL });
  TOTAL += len;
}

const POCKET = [
  { x: 900, y: 1010, r: 340 },
  { x: 2010, y: 1960, r: 340 }
]; // 拐角凹室、河道口

function locate(x, y) {
  let best = null;
  for (const g of SEG) {
    const t = clamp((x - g.ax) * g.dx + (y - g.ay) * g.dy, 0, g.len),
      px = g.ax + g.dx * t,
      py = g.ay + g.dy * t,
      d = Math.hypot(x - px, y - py);
    if (!best || d < best.d) {
      best = { d, s: g.s0 + t, px, py, off: -(g.dx * (y - py) - g.dy * (x - px)) };
    }
  }
  return best;
}

function ptAt(s, off) {
  s = clamp(s, 0, TOTAL);
  off = off || 0;
  let g = SEG[0];
  for (const q of SEG) {
    if (s >= q.s0) {
      g = q;
    }
  }
  const t = Math.min(g.len, s - g.s0);
  return { x: g.ax + g.dx * t + g.dy * off, y: g.ay + g.dy * t - g.dx * off };
}

function wdist(x, y) {
  let d = locate(x, y).d - HW;
  for (const p of POCKET) {
    d = Math.min(d, Math.hypot(x - p.x, y - p.y) - p.r);
  }
  return d;
}

const walk = (x, y) => wdist(x, y) <= 0;

function clampPt(x, y) {
  if (walk(x, y)) {
    return { x, y };
  }
  const L = locate(x, y);
  let bx = L.px + ((x - L.px) / L.d) * HW,
    by = L.py + ((y - L.py) / L.d) * HW,
    bd = L.d - HW;
  for (const p of POCKET) {
    const d = Math.hypot(x - p.x, y - p.y);
    if (d - p.r < bd) {
      bd = d - p.r;
      bx = p.x + ((x - p.x) / d) * p.r;
      by = p.y + ((y - p.y) / d) * p.r;
    }
  }
  return { x: bx, y: by };
}

function los(x1, y1, x2, y2) {
  const d = Math.hypot(x2 - x1, y2 - y1),
    n = Math.ceil(d / 110);
  for (let i = 1; i < n; i++) {
    const t = i / n;
    if (!walk(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t)) {
      return false;
    }
  }
  return true;
}
/* Terrain navigation for the lane and its side pockets.
   The old longitudinal steering could point straight through a concave bank.
   A small cached visibility graph routes through the actual walkable union. */

let laneNavigation = null;

function navClear(a, b) {
  // Exact interval coverage avoids missing thin wall wedges between samples.
  const vx = b.x - a.x,
    vy = b.y - a.y,
    length2 = vx * vx + vy * vy,
    intervals = [];
  if (length2 < 1e-12) {
    return wdist(a.x, a.y) <= 0.001;
  }
  const circle = (x, y, r) => {
    const dx = a.x - x,
      dy = a.y - y,
      B = 2 * (dx * vx + dy * vy),
      C = dx * dx + dy * dy - r * r,
      D = B * B - 4 * length2 * C;
    if (D < 0) {
      return;
    }
    const root = Math.sqrt(D),
      lo = Math.max(0, (-B - root) / (2 * length2)),
      hi = Math.min(1, (-B + root) / (2 * length2));
    if (lo <= hi) {
      intervals.push([lo, hi]);
    }
  };
  for (const g of SEG) {
    let lo = 0,
      hi = 1;
    const clip = (p, v, min, max) => {
      if (Math.abs(v) < 1e-12) {
        if (p < min || p > max) {
          hi = -1;
        }
        return;
      }
      let t0 = (min - p) / v,
        t1 = (max - p) / v;
      if (t0 > t1) {
        [t0, t1] = [t1, t0];
      }
      lo = Math.max(lo, t0);
      hi = Math.min(hi, t1);
    };
    const dx = a.x - g.ax,
      dy = a.y - g.ay;
    clip(dx * g.dx + dy * g.dy, vx * g.dx + vy * g.dy, 0, g.len);
    clip(-dx * g.dy + dy * g.dx, -vx * g.dy + vy * g.dx, -HW, HW);
    if (lo <= hi) {
      intervals.push([lo, hi]);
    }
    circle(g.ax, g.ay, HW);
    circle(g.ax + g.dx * g.len, g.ay + g.dy * g.len, HW);
  }
  for (const p of POCKET) {
    circle(p.x, p.y, p.r);
  }
  intervals.sort((x, y) => x[0] - y[0]);
  let reach = 0;
  for (const [lo, hi] of intervals) {
    if (lo > reach + 1e-8) {
      return false;
    }
    reach = Math.max(reach, hi);
    if (reach >= 1 - 1e-8) {
      return true;
    }
  }
  return false;
}

function navigationGraph() {
  if (laneNavigation) {
    return laneNavigation;
  }
  const nodes = PATH.map(([x, y]) => ({ x, y }));
  for (let s = 0; s <= TOTAL; s += 230) {
    for (const off of [-250, 0, 250]) {
      nodes.push(ptAt(s, off));
    }
  }
  nodes.push(ptAt(TOTAL, 0));
  for (const p of POCKET) {
    nodes.push({ x: p.x, y: p.y });
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      nodes.push({ x: p.x + Math.cos(a) * p.r * 0.65, y: p.y + Math.sin(a) * p.r * 0.65 });
    }
  }
  const links = nodes.map(() => []);
  for (let i = 0; i < nodes.length; i++) {
    for (let j = 0; j < i; j++) {
      const d = Math.hypot(nodes[i].x - nodes[j].x, nodes[i].y - nodes[j].y);
      if (d < 1450 && navClear(nodes[i], nodes[j])) {
        links[i].push([j, d]);
        links[j].push([i, d]);
      }
    }
  }
  return (laneNavigation = { nodes, links });
}

function terrainRoute(start, goal) {
  const { nodes, links } = navigationGraph(),
    n = nodes.length,
    distances = new Float64Array(n).fill(Infinity),
    previous = new Int32Array(n).fill(-1),
    closed = new Uint8Array(n);
  const ends = new Float64Array(n).fill(Infinity);
  for (let i = 0; i < n; i++) {
    const d = Math.hypot(nodes[i].x - start.x, nodes[i].y - start.y),
      end = Math.hypot(nodes[i].x - goal.x, nodes[i].y - goal.y);
    if (d < 1450 && navClear(start, nodes[i])) {
      distances[i] = d;
    }
    if (end < 1450 && navClear(nodes[i], goal)) {
      ends[i] = end;
    }
  }
  let last = -1,
    best = Infinity;
  for (let iteration = 0; iteration < n; iteration++) {
    let at = -1,
      score = Infinity;
    for (let i = 0; i < n; i++) {
      if (!closed[i] && distances[i] < score) {
        at = i;
        score = distances[i];
      }
    }
    if (at < 0 || score >= best) {
      break;
    }
    closed[at] = 1;
    if (score + ends[at] < best) {
      best = score + ends[at];
      last = at;
    }
    for (const [next, cost] of links[at]) {
      if (score + cost < distances[next]) {
        distances[next] = score + cost;
        previous[next] = at;
      }
    }
  }
  if (last < 0) {
    return [];
  }
  const route = [goal];
  for (let at = last; at >= 0; at = previous[at]) {
    route.push(nodes[at]);
  }
  return route.reverse();
}

function steer(h, x, y) {
  const goal = clampPt(x, y);
  if (navClear(h, goal)) {
    h._nav = null;
    return goal;
  }
  let route = h._nav;
  if (!route || Math.hypot(route.goal.x - goal.x, route.goal.y - goal.y) > 30 || !route.points.length) {
    route = h._nav = { goal, points: terrainRoute(h, goal) };
  }
  // Look ahead only along verified walkable segments; never push into a wall.
  for (let i = route.points.length - 1; i >= 0; i--) {
    if (navClear(h, route.points[i])) {
      const next = route.points[i];
      route.points.splice(0, i);
      if (Math.hypot(next.x - h.x, next.y - h.y) < 0.001) {
        route.points.shift();
        return steer(h, x, y);
      }
      return next;
    }
  }
  h._nav = null;
  return { x: h.x, y: h.y };
}

const TPOS = [
    [981, 4539],
    [4318, 1105]
  ],
  IPOS = [
    [1512, 8281],
    [7943, 1569]
  ];

const FS = [120, TOTAL - 120],
  FOUNT = FS.map(s => ptAt(s, 0)),
  SPS = [650, TOTAL - 650];

const MIDS = (locate(981, 4539).s + locate(4318, 1105).s) / 2,
  BUSH = [MIDS - 950, MIDS, MIDS + 950];
/* 缩圈模式：双方 3 级、1000 金币出门，1:00 以两座外塔正中（兵线拐角）为圆心亮起黄色光圈，之后每 45 秒缩一圈：先倒数 25 秒（地上标出下一圈），再用 20 秒收到下一圈。
   圈外每秒掉最大生命值的一定比例（真实伤害，护盾挡不住），越往后越疼；泉水里不掉。死在圈外算对面拿下一血。 */

const STORM = {
  start: 60,
  warn: 15,
  hold: 25,
  shrink: 20,
  c: ptAt(MIDS, 0),
  r: [6200, 4400, 3000, 2000, 1250, 700, 320],
  dps: [0.03, 0.045, 0.06, 0.08, 0.1, 0.13, 0.16]
};

function stormAt(t) {
  if (t < STORM.start) {
    return null;
  }
  const T = t - STORM.start,
    cyc = STORM.hold + STORM.shrink,
    R = STORM.r,
    last = R.length - 1,
    i = Math.floor(T / cyc);
  if (i >= last) {
    return { r: R[last], next: R[last], phase: last, left: 0, shrinking: false, dps: STORM.dps[last] };
  }
  const u = T - i * cyc,
    sh = u > STORM.hold,
    p = sh ? (u - STORM.hold) / STORM.shrink : 0;
  return {
    r: R[i] + (R[i + 1] - R[i]) * p,
    next: R[i + 1],
    phase: i,
    left: sh ? cyc - u : STORM.hold - u,
    shrinking: sh,
    dps: STORM.dps[i]
  };
}

const stormD = (x, y) => Math.hypot(x - STORM.c.x, y - STORM.c.y);

function stormTick(dt) {
  if (G.t >= STORM.start - STORM.warn && !G.stormWarned) {
    G.stormWarned = true;
    say(STORM.warn + ' 秒后出现缩圈');
  }
  const s = (G.storm = stormAt(G.t));
  if (!s) {
    return;
  }
  const key = s.phase * 2 + (s.shrinking ? 1 : 0);
  if (G.stormKey !== key) {
    say(G.stormKey === undefined ? '缩圈出现，留在黄圈里' : s.shrinking ? '圈开始缩小' : '下一圈已标出');
    G.stormKey = key;
    sfx('warn');
  }
  for (const h of [G.player, G.ai]) {
    if (!h.alive || h.stasis > 0 || atFountain(h) || stormD(h.x, h.y) <= s.r) {
      h.stormOut = 0;
      continue;
    }
    h.stormOut = (h.stormOut || 0) + dt;
    let amt = h.maxHp * s.dps * dt;
    if (h.ud > 0) {
      amt = Math.min(amt, Math.max(0, h.hp - R5([30, 50, 70], h.ranks[3])));
    }
    if (!(h.hpLag > h.hp)) {
      h.hpLag = h.hp;
      h.lagT = 0.4;
    }
    h.hp -= amt;
    h.hurtAt = G.t;
    h.stormAcc = (h.stormAcc || 0) + amt;
    if ((h.stormTx = (h.stormTx || 0) - dt) <= 0) {
      h.stormTx = 0.5;
      text(h, '-' + Math.round(h.stormAcc), '#ffd23c');
      h.stormAcc = 0;
    }
    if (h.hp <= 0) {
      h.stormDeath = true;
      h.lastHeroDmg = G.t;
      kill(enemyHero(h), h);
    }
  }
}

// Bushes are world-space ellipses beside the lane, long axis along it (diagonal at the corner,
// where lane distance jumps). Gameplay (bushOf), the bush meshes and AI hiding spots all use
// these same ellipses, so what you see is exactly where you are hidden.
const BUSH_ZONES = BUSH.map(s => {
  const off = (170 + HW) / 2,
    c = ptAt(s, off),
    p0 = ptAt(s - 40, off),
    p1 = ptAt(s + 40, off);
  return { x: c.x, y: c.y, ang: Math.atan2(p1.y - p0.y, p1.x - p0.x), a: 290, b: (HW - 170) / 2 + 25 };
});
// Is (x, y) inside bush zone z, with the ellipse grown by pad?
function inBushZone(z, x, y, pad = 0) {
  const dx = x - z.x,
    dy = y - z.y,
    c = Math.cos(z.ang),
    s = Math.sin(z.ang),
    u = dx * c + dy * s,
    v = -dx * s + dy * c;
  return (u / (z.a + pad)) ** 2 + (v / (z.b + pad)) ** 2 <= 1;
}
function bushOf(x, y) {
  for (let i = 0; i < BUSH_ZONES.length; i++) {
    if (inBushZone(BUSH_ZONES[i], x, y)) {
      return i;
    }
  }
  return -1;
}
// A point well inside bush i (where the AI goes to hide).
const bushSpot = i => ({ x: BUSH_ZONES[i].x, y: BUSH_ZONES[i].y });
