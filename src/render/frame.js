'use strict';
// Frame render: storm, camera, telegraphs, 2D overlay (health bars).

// 缩圈：黄色光墙（下浓上淡、呼吸闪烁）+ 圈外地面泛黄 + 地上白线标出下一圈
function stormRing(m, R, w) {
  if (m.userData.R === R) {
    return;
  }
  m.userData.R = R;
  m.geometry.dispose();
  m.geometry = flat(new THREE.RingGeometry(Math.max(1, R - w), R, 180));
}

function stormRender() {
  const s = G.storm;
  if (!V.storm) {
    if (!s) {
      return;
    }
    const g = new THREE.Group();
    scene.add(g);
    const cv = document.createElement('canvas');
    cv.width = 2;
    cv.height = 64;
    const x = cv.getContext('2d'),
      gr = x.createLinearGradient(0, 0, 0, 64);
    gr.addColorStop(0, 'rgba(255,214,70,0)');
    gr.addColorStop(0.6, 'rgba(255,204,60,.45)');
    gr.addColorStop(1, 'rgba(255,190,40,1)');
    x.fillStyle = gr;
    x.fillRect(0, 0, 2, 64);
    const wg = new THREE.CylinderGeometry(1, 1, 1, 180, 1, true);
    wg.translate(0, 0.5, 0);
    const wall = new THREE.Mesh(
      wg,
      new THREE.MeshBasicMaterial({
        map: new THREE.CanvasTexture(cv),
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending
      })
    );
    g.add(wall);
    const out = P(flat(new THREE.RingGeometry(1, 60, 180)), basic(0xffc83a, 0.12), 0, 7, 0, g);
    const edge = P(new THREE.BufferGeometry(), basic(0xffd23c, 0.95), 0, 9, 0, g),
      nxt = P(new THREE.BufferGeometry(), basic(0xffffff, 0.7), 0, 9, 0, g);
    V.storm = { g, wall, out, edge, nxt };
  }
  const v = V.storm;
  v.g.visible = !!s;
  if (!s) {
    return;
  }
  const R = Math.round(s.r),
    pulse = 0.5 + 0.5 * Math.sin(G.t * 3.2);
  v.g.position.set(STORM.c.x, 0, STORM.c.y);
  v.wall.scale.set(R, 300 + 80 * pulse, R);
  v.wall.material.opacity = 0.5 + 0.3 * pulse;
  v.out.scale.set(R, 1, R);
  v.out.material.opacity = 0.09 + 0.06 * pulse;
  stormRing(v.edge, R, 40);
  v.nxt.visible = s.next < R - 5;
  if (v.nxt.visible) {
    stormRing(v.nxt, Math.round(s.next), 16);
  }
}

// Mordekaiser's Death Realm: a walled arena both heroes are locked inside. During the 0.5 s
// cast the same circle grows in at the spot it will appear.
function realmRender(t) {
  if (!V.realmG) {
    const g = (V.realmG = new THREE.Group()),
      c = 0x7dffb0;
    V.realmRing = P(GEO.uring, basic(c, 0.95), 0, 10, 0, g);
    V.realmFloor = P(
      geo('disc', () => flat(new THREE.CircleGeometry(1, 40))),
      basic(0x0c241c, 0.35),
      0,
      4,
      0,
      g
    );
    V.realmWall = P(
      geo('realmWall', () => new THREE.CylinderGeometry(1, 1, 1, 64, 1, true)),
      basic(c, 0.18),
      0,
      0,
      0,
      g
    );
    scene.add(g);
  }
  const R = G.realm,
    cast = !R && G.delayed.find(d => d.realmTarget && d.t > 0 && d.realmCaster);
  V.realmG.visible = !!(R || cast);
  if (!V.realmG.visible) {
    return;
  }
  const x = R ? R.x : (cast.realmCaster.x + cast.realmTarget.x) / 2,
    y = R ? R.y : (cast.realmCaster.y + cast.realmTarget.y) / 2,
    grow = R ? 1 : 1 - clamp(cast.t / cast.total, 0, 1),
    r = REALM_RADIUS * (R ? 1 : 0.35 + 0.65 * grow),
    h = R ? 260 : 260 * grow,
    pulse = 0.5 + 0.5 * Math.sin(t * 4);
  V.realmG.position.set(x, 0, y);
  V.realmRing.scale.set(r, 1, r);
  V.realmFloor.scale.set(r, 1, r);
  V.realmWall.scale.set(r, h, r);
  V.realmWall.position.y = h / 2;
  V.realmWall.material.opacity = (R ? 0.14 + 0.08 * pulse : 0.1) * (R && R.t < 1 ? R.t : 1);
  V.realmRing.material.opacity = R ? 0.75 + 0.25 * pulse : 0.6;
}

// Ground shapes previewed while hovering a skill icon. Keep the numbers in sync with the
// G.delayed telegraphs in src/heroes/<champion>.js (same fields as teleShape). self: centred
// on the caster, not aimed.
const SKILL_SHAPES = {
  aatrox: {
    0: h =>
      [
        { shape: 'rect', len: 625, w: 190, s0: 470 },
        { shape: 'cone', r: 500, half: 0.6, s0: 350 },
        { shape: 'circ', r: 300, ox: 200, sr: 170 }
      ][h.qN || 0],
    1: () => ({ shape: 'trap', len: 825, w0: 180, w: 400 })
  },
  darius: {
    0: () => ({ shape: 'ring', inner: 240, r: 460, self: true }),
    2: () => ({ shape: 'cone', r: 535, half: 0.44 })
  },
  fiora: { 1: () => ({ shape: 'rect', len: 750, w: 140 }) },
  mordekaiser: {
    0: () => ({ shape: 'rect', len: 675, w: 200 }),
    2: () => ({ shape: 'rect', len: 700, w: 200 })
  },
  sett: { 1: () => ({ shape: 'trap', len: SETT.wRange, w0: SETT.wNear, w: SETT.wFar }) }
};
function skillPreview(p, spec) {
  const key = spec ? JSON.stringify(spec) : '';
  if (V.preview?.key !== key) {
    if (V.preview) {
      scene.remove(V.preview.g);
    }
    V.preview = null;
    if (spec) {
      const g = new THREE.Group();
      teleShape(g, spec, 0x7fc4ff).material.opacity = 0.3;
      scene.add(g);
      V.preview = { key, g };
    }
  }
  if (!V.preview) {
    return;
  }
  V.preview.g.position.set(p.x, 9, p.y);
  V.preview.g.rotation.y = spec.self ? 0 : -Math.atan2(V.mouse.wy - p.y, V.mouse.wx - p.x);
}

// Ground shape of a skill (shared by hit telegraphs and the hover preview). d: {shape, ...}
//   rect {len, w, s0?}  cone {r, half, s0?}  circ {r, ox, sr?}  trap {len, w0, w}  ring {inner, r}
// Built along +X from the caster; s0/sr mark the bonus sweet spot. Returns the fill mesh.
function trapShape(d) {
  const sh = new THREE.Shape();
  sh.moveTo(0, -d.w0 / 2);
  sh.lineTo(d.len, -d.w / 2);
  sh.lineTo(d.len, d.w / 2);
  sh.lineTo(0, d.w0 / 2);
  sh.lineTo(0, -d.w0 / 2);
  return sh;
}
function teleShape(m, d, col) {
  const sweet = 0xffe37a,
    sw = basic(sweet, 0.45);
  let fill;
  if (d.shape === 'trap') {
    fill = P(flat(new THREE.ShapeGeometry(trapShape(d))), basic(col, 0.2), 0, 0, 0, m);
    teleOutline(
      m,
      [
        [0, -d.w0 / 2],
        [d.len, -d.w / 2],
        [d.len, d.w / 2],
        [0, d.w0 / 2]
      ],
      col
    );
  } else if (d.shape === 'rect') {
    fill = P(flat(new THREE.PlaneGeometry(d.len, d.w)), basic(col, 0.2), d.len / 2, 0, 0, m);
    teleOutline(
      m,
      [
        [0, -d.w / 2],
        [d.len, -d.w / 2],
        [d.len, d.w / 2],
        [0, d.w / 2]
      ],
      col
    );
    if (d.s0) {
      P(flat(new THREE.PlaneGeometry(d.len - d.s0, d.w)), sw, (d.len + d.s0) / 2, 1, 0, m);
      teleOutline(
        m,
        [
          [d.s0, -d.w / 2],
          [d.len, -d.w / 2],
          [d.len, d.w / 2],
          [d.s0, d.w / 2]
        ],
        sweet
      );
    }
  } else if (d.shape === 'cone') {
    fill = P(flat(new THREE.CircleGeometry(d.r, 24, -d.half, d.half * 2)), basic(col, 0.2), 0, 0, 0, m);
    teleOutline(m, teleArc(0, 0, d.r, -d.half, d.half, true), col);
    if (d.s0) {
      P(flat(new THREE.RingGeometry(d.s0, d.r, 24, 1, -d.half, d.half * 2)), sw, 0, 1, 0, m);
      teleOutline(m, teleArc(0, 0, d.s0, -d.half, d.half), sweet, false);
    }
  } else if (d.shape === 'ring') {
    fill = P(flat(new THREE.RingGeometry(d.inner, d.r, 64)), basic(col, 0.2), 0, 0, 0, m);
    teleOutline(m, teleArc(0, 0, d.r, -Math.PI, Math.PI), col);
    teleOutline(m, teleArc(0, 0, d.inner, -Math.PI, Math.PI), col);
  } else {
    fill = P(flat(new THREE.CircleGeometry(d.r, 40)), basic(col, 0.2), d.ox || 0, 0, 0, m);
    teleOutline(m, teleArc(d.ox || 0, 0, d.r, -Math.PI, Math.PI), col);
    if (d.sr) {
      P(flat(new THREE.CircleGeometry(d.sr, 28)), sw, d.ox || 0, 1, 0, m);
      teleOutline(m, teleArc(d.ox || 0, 0, d.sr, -Math.PI, Math.PI), sweet);
    }
  }
  return fill;
}

// Bright edge for ground telegraphs (pts: [x, z] in the telegraph's local frame). WebGL lines are
// always 1 px, so the edge is a chain of thin flat strips instead.
const teleEdge = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
function teleOutline(parent, pts, color, closed = true, width = 9) {
  const mat = basic(color, 0.95),
    list = closed ? pts.concat([pts[0]]) : pts;
  for (let i = 0; i < list.length - 1; i++) {
    const [x0, z0] = list[i],
      [x1, z1] = list[i + 1],
      len = Math.hypot(x1 - x0, z1 - z0);
    if (len < 0.01) {
      continue;
    }
    const m = new THREE.Mesh(teleEdge, mat);
    m.scale.set(len + width * 0.5, 1, width);
    m.position.set((x0 + x1) / 2, 3, (z0 + z1) / 2);
    m.rotation.y = -Math.atan2(z1 - z0, x1 - x0);
    parent.add(m);
  }
}
// Points of an arc (a cone's outline when wedge is true: centre -> arc -> centre).
function teleArc(cx, cz, r, a0, a1, wedge = false) {
  const pts = wedge ? [[cx, cz]] : [];
  for (let i = 0; i <= 32; i++) {
    const a = a0 + ((a1 - a0) * i) / 32;
    pts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]);
  }
  return pts;
}

function render(dt) {
  if (V.envAnim) {
    V.envAnim(dt);
  }
  const p = G.player,
    c = V.cam;
  if (c.lock || V.space) {
    if (p.alive || c.lock) {
      c.x = p.x;
      c.z = p.y + 40;
    }
  } else if (V.mouse.inside && !mmPoint()) {
    const e = 24,
      sp = 2600 * dt;
    if (V.mouse.x < e) {
      c.x -= sp;
    }
    if (V.mouse.x > V.w - e) {
      c.x += sp;
    }
    if (V.mouse.y < e) {
      c.z -= sp;
    }
    if (V.mouse.y > V.h - e) {
      c.z += sp;
    }
  }
  c.x = clamp(c.x, 0, 9400);
  c.z = clamp(c.z, 400, 9700);
  V.sun.target.position.set(c.x, 0, c.z);
  V.sun.position.set(c.x - 1100, 2600, c.z + 1500);
  V.sun.target.updateMatrixWorld();
  let sx = 0,
    sz = 0;
  if (V.shake > 0.3) {
    sx = rnd(-1, 1) * V.shake;
    sz = rnd(-1, 1) * V.shake;
    V.shake *= Math.exp(-dt * 16);
  } else {
    V.shake = 0;
  }
  camera.position.set(c.x + sx, 2380 * c.zoom, c.z + 1600 * c.zoom + sz);
  camera.lookAt(c.x + sx, 0, c.z + sz);
  camera.updateMatrixWorld();
  updMouseWorld();
  const live = new Set();
  for (const e of G.ents) {
    syncEnt(e, dt);
    live.add(e._m);
  }
  for (let i = dyn.children.length - 1; i >= 0; i--) {
    const ch = dyn.children[i],
      u = ch.userData;
    if (live.has(ch) || u.proj) {
      continue;
    }
    if (u.ent && u.ent.type === 'minion' && ch.visible && !(u.die >= 0.9)) {
      u.die = (u.die || 0) + dt;
      const k = Math.min(1, u.die / 0.3);
      ch.rotation.z = -1.35 * k * k;
      ch.position.y = u.die > 0.4 ? -(u.die - 0.4) * 260 : 0;
      continue;
    }
    dyn.remove(ch);
  }
  // 飞行物
  for (const pr of G.projs) {
    if (!pr._m) {
      pr._m = new THREE.Mesh(
        sph(pr.tower ? 26 : pr.big ? 20 : 13),
        basic(pr.tower ? 0xfff2b0 : TEAM_HEX[pr.src.team], 1)
      );
      pr._m.userData.proj = pr;
      dyn.add(pr._m);
    }
    pr._m.position.set(pr.x, pr.h, pr.y);
    pr._m.visible = !(pr.src && realmHidden(pr.src)) && !(pr.target && realmHidden(pr.target));
  }
  for (let i = dyn.children.length - 1; i >= 0; i--) {
    const ch = dyn.children[i];
    if (ch.userData.proj && ch.userData.proj.dead) {
      dyn.remove(ch);
    }
  }
  // 蓄力预警圈
  for (const d of G.delayed) {
    if (d.hide) {
      continue;
    }
    if (!d._m) {
      d._m = new THREE.Group();
      const col = d.vivid
        ? d.team === p.team
          ? 0xffd45e
          : 0xff4a3a
        : d.team === p.team
          ? 0x7fc4ff
          : 0xff6e6e;
      if (d.shape) {
        d._m.rotation.y = -d.ang;
        d._a = teleShape(d._m, d, col);
        if (d.shape === 'trap' && d.vivid) {
          // Sett W: the trapezoid fills in from his chest while it winds up, plus the true-damage core.
          d._p = P(flat(new THREE.ShapeGeometry(trapShape(d))), basic(col, 0.5), 0, 1, 0, d._m);
          if (d.core) {
            P(flat(new THREE.PlaneGeometry(d.len, d.core)), basic(0xffe37a, 0.55), d.len / 2, 2, 0, d._m);
          }
        }
      } else {
        d._a = P(flat(new THREE.RingGeometry(d.inner, d.r, 64)), basic(col, 0.2), 0, 0, 0, d._m);
        d._b = P(flat(new THREE.RingGeometry(d.r - 10, d.r, 64)), basic(col, 0.95), 0, 1, 0, d._m);
        P(flat(new THREE.RingGeometry(d.inner - 6, d.inner, 48)), basic(col, 0.6), 0, 1, 0, d._m);
      }
      scene.add(d._m);
      V.tele.push({ m: d._m, d });
    }
    d._m.position.set(d.x, 8, d.y);
    {
      const pr = 1 - d.t / d.total;
      // Skill-shot shapes start clearly visible and darken as the hit approaches.
      d._a.material.opacity = (d.vivid || d.shape ? 0.3 : 0.15) + 0.4 * pr;
      if (d._p) {
        const k = Math.max(0.02, pr);
        d._p.scale.set(k, 1, k);
      }
    }
    const vis = !d.follow || d.follow.team === p.team || d.follow.seen;
    d._m.visible = vis;
  }
  V.tele = V.tele.filter(t => {
    if (t.d.dead || t.d.t <= 0) {
      scene.remove(t.m);
      return false;
    }
    return true;
  });
  // 特效
  for (const o of G.fxq) {
    spawnFx(o);
  }
  G.fxq.length = 0;
  V.fx = V.fx.filter(f => {
    f.t += dt;
    if (f.t >= f.life) {
      scene.remove(f.m);
      f.m.material.dispose();
      return false;
    }
    f.upd(f.t / f.life);
    return true;
  });
  // 草丛：自己在里面时变透明
  BUSH.forEach((b, i) => {
    V.bushMat[i].opacity = p.alive && p.bush === i ? 0.45 : 1;
  });
  const hv = pointerTarget();
  V.hover = hv;
  V.hoverRing.visible = !!hv;
  if (hv) {
    V.hoverRing.position.set(hv.x, 8, hv.y);
    const s = hv.r + 34;
    V.hoverRing.scale.set(s, 1, s);
  }
  updVitals();
  if (!V.skRing) {
    V.skRing = P(GEO.uring2, basic(0x7fc4ff, 0.7), 0, 7, 0, scene);
    V.skRing.visible = false;
  }
  {
    const k = V.skHover,
      r =
        k === undefined || k === null ? 0 : k === 'd' ? 400 : k === 'f' ? 600 : (SRNG[p.kind] || [])[k] || 0;
    // Skill shots show their real ground shape aimed at the cursor; the rest a range circle.
    const shape = typeof k === 'number' && p.alive ? SKILL_SHAPES[p.kind]?.[k]?.(p) : null;
    skillPreview(p, shape);
    V.skRing.visible = p.alive && r > 0 && !shape;
    if (r) {
      V.skRing.position.set(p.x, 7, p.y);
      V.skRing.scale.set(r, 1, r);
    }
  }
  V.aaRing.visible = G.amove && p.alive;
  if (V.aaRing.visible) {
    V.aaRing.position.set(p.x, 6, p.y);
    const s = atkRange(p) + p.r;
    V.aaRing.scale.set(s, 1, s);
  }
  $('gl').style.cursor = G.amove ? 'crosshair' : hv ? 'pointer' : 'default';
  stormRender();
  realmRender(G.t);
  renderer.render(scene, camera);
  drawOverlay();
}

function updVitals() {
  if (!V.vitM) {
    V.vitM = [];
    const g = geo('vit', () => flat(new THREE.RingGeometry(0.92, 1.5, 14, 1, -Math.PI / 5, Math.PI / 2.5)));
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(g, basic(0x9fe8ff, 0.85));
      m.visible = false;
      scene.add(m);
      V.vitM.push(m);
    }
  }
  let n = 0;
  for (const h of [G.player, G.ai]) {
    const v = h.kind === 'fiora' && h.alive && h.vit;
    if (!v || !v.t.alive || !(v.t.team === G.player.team || v.t.seen)) {
      continue;
    }
    for (const sd of v.sides) {
      if (n >= 4) {
        break;
      }
      const m = V.vitM[n++],
        R = (v.t.r + 85) * (1 + 0.07 * Math.sin(G.t * 8));
      m.visible = true;
      m.scale.set(R, 1, R);
      m.position.set(v.t.x, 14, v.t.y);
      m.rotation.y = (-sd * Math.PI) / 2;
      m.material.color.setHex(v.act > 0 ? 0x6a7a88 : v.ult ? 0xffe37a : 0x9fe8ff);
      m.material.opacity = v.act > 0 ? 0.45 : 1;
    }
  }
  for (; n < 4; n++) {
    V.vitM[n].visible = false;
  }
}

function obar(x, y, w, h, f, col, lag) {
  octx.fillStyle = 'rgba(0,0,0,.75)';
  octx.fillRect(x - 1, y - 1, w + 2, h + 2);
  f = clamp(f, 0, 1);
  if (lag > f) {
    octx.fillStyle = '#ffc93c';
    octx.fillRect(x + w * f, y, w * (Math.min(1, lag) - f), h);
  }
  octx.fillStyle = col;
  octx.fillRect(x, y, w * f, h);
}

function drawOverlay() {
  const c = octx,
    p = G.player;
  c.setTransform(V.dpr, 0, 0, V.dpr, 0, 0);
  c.clearRect(0, 0, V.w, V.h);
  c.textAlign = 'center';
  for (const e of G.ents) {
    if (!e.alive) {
      continue;
    }
    if (e.team !== p.team && !e.seen && e.type !== 'tower') {
      continue;
    }
    if (e.type === 'minion') {
      if (realmHidden(e)) {
        continue;
      }
      const s = proj(e.x, e.kind === 'cannon' ? 150 : 160, e.y);
      obar(s.x - 22, s.y, 44, 4, e.hp / e.maxHp, TEAM_COL[e.team], e.hpLag / e.maxHp);
      if (V.lh && e.team !== p.team && p.alive) {
        const hd =
          ((AD(p) + (p.minionDmg || 0)) * 100) / (100 + (e.armor || 0) * (e.shredT > 0 ? 1 - e.shred : 1));
        if (e.hp <= hd) {
          c.strokeStyle = '#ffe37a';
          c.lineWidth = 2.5;
          c.strokeRect(s.x - 24.5, s.y - 3.5, 49, 9);
          c.fillStyle = '#ffe37a';
          c.beginPath();
          c.moveTo(s.x - 7, s.y - 15);
          c.lineTo(s.x + 7, s.y - 15);
          c.lineTo(s.x, s.y - 7);
          c.fill();
        } else if (hd < e.maxHp) {
          c.fillStyle = 'rgba(255,255,255,.9)';
          c.fillRect(s.x - 22 + (44 * hd) / e.maxHp - 0.5, s.y - 1, 1.5, 6);
        }
      }
      if (e.bleed) {
        c.fillStyle = '#e5383b';
        for (let i = 0; i < e.bleed.s; i++) {
          c.fillRect(s.x - 14 + i * 6, s.y + 7, 4, 4);
        }
      }
    } else if (e.type === 'tower') {
      const s = proj(e.x, 560, e.y);
      obar(s.x - 60, s.y, 120, 8, e.hp / e.maxHp, TEAM_COL[e.team], e.hpLag / e.maxHp);
      if (e.target && e.target.alive && !realmHidden(e.target)) {
        const a = proj(e.x, 440, e.y),
          b = proj(e.target.x, 90, e.target.y);
        c.strokeStyle = e.target.type === 'hero' ? 'rgba(255,60,60,.9)' : 'rgba(255,255,255,.2)';
        c.lineWidth = e.target.type === 'hero' ? 2.5 : 1;
        c.beginPath();
        c.moveTo(a.x, a.y);
        c.lineTo(b.x, b.y);
        c.stroke();
      }
    } else {
      const s = proj(e.x, e.ult > 0 ? 350 : 300, e.y),
        w = 118,
        x = s.x - w / 2,
        y = s.y - 20;
      c.fillStyle = 'rgba(0,0,0,.8)';
      c.fillRect(x - 22, y - 2, w + 24, 19);
      if (e.hpLag > e.hp) {
        c.fillStyle = '#ffc93c';
        c.fillRect(x + w * clamp(e.hp / e.maxHp, 0, 1), y, w * clamp((e.hpLag - e.hp) / e.maxHp, 0, 1), 10);
      }
      c.fillStyle = e.isPlayer ? '#4fd17c' : '#e5484d';
      c.fillRect(x, y, w * clamp(e.hp / e.maxHp, 0, 1), 10);
      c.fillStyle = 'rgba(0,0,0,.55)';
      for (let v = 100; v < e.maxHp; v += 100) {
        c.fillRect(x + (w * v) / e.maxHp, y, 1, v % 1000 === 0 ? 10 : 5);
      }
      if (e.kind === 'renekton') {
        c.fillStyle = e.rage >= 50 ? '#ff8a3c' : '#a8663a';
        c.fillRect(x, y + 12, (w * e.rage) / 100, 4);
      } else if (e.maxMp) {
        c.fillStyle = '#4a8dff';
        c.fillRect(x, y + 12, (w * e.mp) / e.maxMp, 4);
      } else if (e.kind === 'tryndamere') {
        c.fillStyle = e.fury >= 50 ? '#ff6a3c' : '#a8483a';
        c.fillRect(x, y + 12, (w * e.fury) / 100, 4);
      } else if (e.kind === 'sett') {
        c.fillStyle = '#d7b76b';
        c.fillRect(x, y + 12, w * clamp(e.grit / (e.maxHp * 0.5), 0, 1), 4);
      } else if (e.kind === 'aatrox') {
        const cd = 24 - (12 * (e.lvl - 1)) / 17;
        c.fillStyle = e.pasT <= 0 ? '#ff3b3b' : '#7a2a2a';
        c.fillRect(x, y + 12, w * clamp(1 - e.pasT / cd, 0, 1), 4);
      } else {
        c.fillStyle = e.dr > 0 ? '#7dffb0' : '#4f8f78';
        c.fillRect(x, y + 12, w * clamp(e.pot / (e.maxHp * 0.3), 0, 1), 4);
      }
      if (e.shield > 0) {
        const sw2 = w * Math.min(1, e.shield / e.maxHp);
        c.fillStyle = '#f2f6fa';
        c.fillRect(Math.min(x + w * clamp(e.hp / e.maxHp, 0, 1), x + w - sw2), y, sw2, 4);
      }
      c.fillStyle = '#fff';
      c.font = 'bold 12px sans-serif';
      c.fillText(e.lvl, x - 11, y + 10);
      let st =
        e.silence > 0 ? '沉默' : e.stun > 0 ? '眩晕' : e.slow > 0 ? '减速' : e.recall > 0 ? '回城中' : '';
      if (e.mockT > 0) {
        st += ' 攻击力降低';
      }
      if (e.ignite) {
        st += ' 点燃';
      }
      if (e.shredT > 0 && e.type === 'hero') {
        st += ' 破甲';
      }
      if (st) {
        c.font = 'bold 13px sans-serif';
        c.fillStyle = '#000';
        c.fillText(st, s.x + 1, y - 7);
        c.fillStyle = '#ffe37a';
        c.fillText(st, s.x, y - 8);
      }
      if (e.bleed) {
        for (let i = 0; i < 5; i++) {
          c.fillStyle = i < e.bleed.s ? '#e5383b' : 'rgba(0,0,0,.6)';
          c.beginPath();
          c.arc(s.x - 24 + i * 12, y + 25, 4.5, 0, 7);
          c.fill();
        }
      }
      if (e.might > 0) {
        c.fillStyle = '#ff5d5d';
        c.font = 'bold 12px sans-serif';
        c.fillText('血怒 ' + e.might.toFixed(1), s.x, y + 42);
      }
      if (e.we > 0) {
        c.fillStyle = '#ff5a4a';
        c.font = 'bold 12px sans-serif';
        c.fillText('灭世 ' + Math.ceil(e.we), s.x, y + 30);
      }
      if (e.dr > 0) {
        c.fillStyle = '#7dffb0';
        c.font = 'bold 12px sans-serif';
        c.fillText('黑暗升腾 ' + Math.ceil(e.dr), s.x, y + 30);
      } else if (e.drS > 0) {
        c.fillStyle = '#7dffb0';
        for (let i = 0; i < e.drS; i++) {
          c.fillRect(s.x - 12 + i * 10, y + 24, 7, 5);
        }
      }
      if (e.ud > 0) {
        c.font = 'bold 13px sans-serif';
        c.fillStyle = '#ff5a4a';
        c.fillText('不灭 ' + e.ud.toFixed(1), s.x, y + 30);
      }
      if (e.kind === 'jax') {
        c.font = 'bold 12px sans-serif';
        if (e.ce > 0) {
          c.fillStyle = '#cfe8ff';
          c.fillText('反击 ' + e.ce.toFixed(1) + (e.ceN ? ' ×' + e.ceN : ''), s.x, y + 30);
        } else if (e.jr > 0) {
          c.fillStyle = '#ffd27a';
          c.fillText('宗师 ' + Math.ceil(e.jr), s.x, y + 30);
        }
        if (e.jS > 0) {
          c.fillStyle = '#ffd27a';
          for (let i = 0; i < e.jS; i++) {
            c.fillRect(s.x - 31 + i * 8, y + (e.ce > 0 || e.jr > 0 ? 36 : 24), 6, 4);
          }
        }
      }
      if (e.kind === 'fiora') {
        c.font = 'bold 12px sans-serif';
        if (e.parry > 0) {
          c.fillStyle = '#cfeeff';
          c.fillText('格挡', s.x, y + 30);
        } else if (e.fe > 0) {
          c.fillStyle = '#ffe37a';
          c.fillText('连刺 ' + e.fe, s.x, y + 30);
        }
      }
      if (e.ult > 0) {
        c.fillStyle = '#ff8a3c';
        c.font = 'bold 12px sans-serif';
        c.fillText('暴君 ' + Math.ceil(e.ult), s.x, y + (e.bleed ? 42 : 30));
      }
    }
  }
  c.font = 'bold 17px sans-serif';
  for (const t of G.texts) {
    const s = proj(t.x, t.h, t.y);
    c.globalAlpha = clamp(t.t * 2.5, 0, 1);
    c.fillStyle = '#000';
    c.fillText(t.txt, s.x + 1, s.y + 1);
    c.fillStyle = t.col;
    c.fillText(t.txt, s.x, s.y);
  }
  c.globalAlpha = 1;
  // 比分
  c.fillStyle = 'rgba(10,16,22,.82)';
  c.fillRect(V.w / 2 - 190, 0, 380, 32);
  c.font = 'bold 15px sans-serif';
  c.textAlign = 'right';
  c.fillStyle = TEAM_COL[0];
  c.fillText('你 ' + p.kills + ' 杀 · ' + p.cs + ' 刀', V.w / 2 - 40, 21);
  c.textAlign = 'left';
  c.fillStyle = TEAM_COL[1];
  c.fillText(G.ai.kills + ' 杀 · ' + G.ai.cs + ' 刀 电脑', V.w / 2 + 40, 21);
  c.textAlign = 'center';
  c.fillStyle = '#e6edf3';
  c.fillText(fmt(G.t), V.w / 2, 21);
  let hy = 48;
  if (G.mode === 'zone') {
    const s = G.storm,
      lab = !s
        ? '缩圈 ' + fmt(Math.max(0, STORM.start - G.t))
        : s.left <= 0
          ? '最终圈'
          : (s.shrinking ? '缩圈中 ' : '下次缩圈 ') + fmt(s.left);
    c.fillStyle = 'rgba(10,16,22,.82)';
    c.fillRect(V.w / 2 - 70, 32, 140, 24);
    c.font = 'bold 14px sans-serif';
    c.fillStyle = s ? '#ffd23c' : '#c9b27a';
    c.fillText(lab, V.w / 2, 49);
    hy = 72;
  }
  if (!V.cam.lock) {
    c.font = '12px sans-serif';
    c.fillStyle = '#93a4b5';
    c.fillText('镜头已解锁（Y 锁定，空格回到英雄）', V.w / 2, hy);
  }
  // 小地图
  const ms = Math.min(190, V.h * 0.26),
    mx = V.w - ms - 10,
    my = V.w >= 1250 ? V.h - ms - 10 : 40,
    k = ms / 10000,
    X = x => mx + (x + 300) * k,
    Y = y => my + (y + 150) * k;
  V.mm = { mx, my, ms, k };
  c.fillStyle = 'rgba(10,20,16,.9)';
  c.fillRect(mx, my, ms, ms);
  c.strokeStyle = '#8a733f';
  c.lineWidth = 1;
  c.strokeRect(mx + 0.5, my + 0.5, ms, ms);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.strokeStyle = '#2f7fae';
  c.lineWidth = 6;
  c.beginPath();
  c.moveTo(X(2010), Y(1960));
  c.lineTo(X(6500), Y(6450));
  c.stroke();
  c.strokeStyle = '#7a6a4c';
  c.lineWidth = HW * 2 * k;
  c.beginPath();
  PATH.forEach((q, i) => (i ? c.lineTo(X(q[0]), Y(q[1])) : c.moveTo(X(q[0]), Y(q[1]))));
  c.stroke();
  c.fillStyle = '#7a6a4c';
  c.beginPath();
  c.arc(X(POCKET[0].x), Y(POCKET[0].y), POCKET[0].r * k, 0, 7);
  c.fill();
  c.fillStyle = '#4fae54';
  for (let i = 0; i < BUSH_ZONES.length; i++) {
    const q = bushSpot(i);
    c.beginPath();
    c.arc(X(q.x), Y(q.y), 4, 0, 7);
    c.fill();
  }
  for (const e of G.ents) {
    if (!e.alive || (e.team !== p.team && !e.seen && e.type !== 'tower')) {
      continue;
    }
    c.fillStyle = TEAM_COL[e.team];
    const ex = X(e.x),
      ey = Y(e.y);
    if (e.type === 'hero') {
      c.beginPath();
      c.arc(ex, ey, 5, 0, 7);
      c.fill();
      c.strokeStyle = '#fff';
      c.lineWidth = 1;
      c.stroke();
    } else {
      const s = e.type === 'tower' ? 7 : 2.5;
      c.fillRect(ex - s / 2, ey - s / 2, s, s);
    }
  }
  if (G.storm) {
    const s = G.storm;
    c.strokeStyle = '#ffd23c';
    c.lineWidth = 2;
    c.beginPath();
    c.arc(X(STORM.c.x), Y(STORM.c.y), s.r * k, 0, 7);
    c.stroke();
    if (s.next < s.r - 5) {
      c.strokeStyle = 'rgba(255,255,255,.8)';
      c.lineWidth = 1;
      c.setLineDash([3, 3]);
      c.beginPath();
      c.arc(X(STORM.c.x), Y(STORM.c.y), s.next * k, 0, 7);
      c.stroke();
      c.setLineDash([]);
    }
  }
  c.strokeStyle = 'rgba(255,255,255,.75)';
  c.lineWidth = 1;
  const vw = 3300 * V.cam.zoom * k,
    vh = 1900 * V.cam.zoom * k;
  c.strokeRect(X(V.cam.x) - vw / 2, Y(V.cam.z) - vh / 2, vw, vh);
  // 提示
  if (G.announce) {
    c.globalAlpha = clamp(G.announce.t, 0, 1);
    c.font = '28px ' + getComputedStyle(document.body).getPropertyValue('--display');
    c.fillStyle = '#000';
    c.fillText(G.announce.txt, V.w / 2 + 2, 92);
    c.fillStyle = '#f2c14e';
    c.fillText(G.announce.txt, V.w / 2, 90);
    c.globalAlpha = 1;
  }
  if (p.recall > 0) {
    const w = 260,
      x = V.w / 2 - w / 2,
      y = V.h * 0.62;
    obar(x, y, w, 12, 1 - p.recall / 8, '#7fd4ff');
    c.font = 'bold 13px sans-serif';
    c.fillStyle = '#fff';
    c.fillText('回城中 ' + p.recall.toFixed(1), V.w / 2, y - 6);
  }
  if (G.realm && p.realm) {
    c.fillStyle = 'rgba(10,50,40,.3)';
    c.fillRect(0, 0, V.w, V.h);
    c.fillStyle = '#7dffb0';
    c.font = 'bold 18px sans-serif';
    c.fillText('幽冥领域 ' + G.realm.t.toFixed(1), V.w / 2, 64);
  }
  if (G.storm && p.alive && p.stormOut > 0) {
    const a = 0.35 + 0.2 * Math.sin(G.t * 8),
      gr = c.createRadialGradient(
        V.w / 2,
        V.h / 2,
        Math.min(V.w, V.h) * 0.3,
        V.w / 2,
        V.h / 2,
        Math.max(V.w, V.h) * 0.7
      );
    gr.addColorStop(0, 'rgba(255,200,40,0)');
    gr.addColorStop(1, 'rgba(255,190,30,' + a + ')');
    c.fillStyle = gr;
    c.fillRect(0, 0, V.w, V.h);
    c.font = 'bold 18px sans-serif';
    c.fillStyle = '#000';
    c.fillText('在圈外！每秒 -' + Math.round(G.storm.dps * 100) + '% 生命', V.w / 2 + 1, V.h * 0.3 + 1);
    c.fillStyle = '#ffd23c';
    c.fillText('在圈外！每秒 -' + Math.round(G.storm.dps * 100) + '% 生命', V.w / 2, V.h * 0.3);
  }
  if (!p.alive) {
    c.fillStyle = 'rgba(20,0,0,.4)';
    c.fillRect(0, 0, V.w, V.h);
    c.fillStyle = '#fff';
    c.font = '30px sans-serif';
    c.fillText('阵亡，' + Math.ceil(p.resp) + ' 秒后复活', V.w / 2, V.h * 0.4);
  }
  const paused = G.paused && !G.over && $('menu').classList.contains('hidden');
  $('pauseM').classList.toggle('hidden', !paused);
  $('pauseBtn').classList.toggle('on', paused);
}
