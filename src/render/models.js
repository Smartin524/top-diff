'use strict';
// Minion and tower models, hero rigging and model dispatch.

function modelMinion(e) {
  const g = new THREE.Group(),
    u = g.userData,
    body = new THREE.Group();
  g.add(body);
  u.body = body;
  const tc = M(TEAM_HEX[e.team]),
    dk = M(e.team ? 0x5c1f1f : 0x1c3a5e),
    metal = M(0xb9c2cc),
    glowT = M(0xffffff, { emissive: TEAM_HEX[e.team] });
  baseDisc(g, e.r, e.team, false);
  if (e.kind === 'cannon') {
    P(box(120, 54, 72), dk, 0, 52, 0, body);
    P(box(70, 30, 60), tc, -10, 92, 0, body);
    const b = P(cyl(15, 19, 92, 10), metal, 58, 92, 0, body);
    b.rotation.z = -Math.PI / 2 + 0.2;
    const b2 = P(cyl(20, 20, 10, 10), dk, 96, 100, 0, body);
    b2.rotation.z = -Math.PI / 2 + 0.2;
    P(box(4, 50, 4), metal, -50, 110, 0, body);
    P(box(4, 22, 30), glowT, -50, 124, 16, body);
    for (const x of [-38, 38]) {
      for (const z of [-42, 42]) {
        const w = P(cyl(24, 24, 12, 12), metal, x, 24, z, body);
        w.rotation.x = Math.PI / 2;
      }
    }
  } else if (e.kind === 'melee') {
    for (const s of [-1, 1]) {
      P(cyl(9, 8, 30, 8), dk, 0, 15, s * 13, body);
      P(box(22, 7, 13), metal, 5, 4, s * 13, body);
    }
    P(cyl(27, 22, 46, 10), tc, 0, 52, 0, body);
    P(cyl(29, 29, 8, 10), metal, 0, 34, 0, body);
    for (const s of [-1, 1]) {
      P(sph(13), metal, 0, 74, s * 26, body);
    }
    P(sph(19), dk, 2, 94, 0, body);
    P(sph(21), metal, 0, 100, 0, body).scale.set(1, 0.7, 1);
    P(cone(7, 22, 6), tc, 0, 122, 0, body);
    P(box(5, 5, 24), glowT, 19, 95, 0, body);
    const sh = P(cyl(26, 26, 6, 10), metal, 32, 56, -16, body);
    sh.rotation.z = Math.PI / 2;
    const bs = P(cyl(10, 10, 9, 8), tc, 34, 56, -16, body);
    bs.rotation.z = Math.PI / 2;
    u.arm = limb(body, 0, 76, 30, 7, 30, dk);
    P(box(5, 48, 9), metal, 0, -54, 0, u.arm);
    P(box(6, 5, 22), tc, 0, -30, 0, u.arm);
  } else {
    P(cyl(15, 32, 66, 10), tc, 0, 36, 0, body);
    P(cyl(34, 34, 6, 10), dk, 0, 4, 0, body);
    P(cyl(17, 17, 7, 10), metal, 0, 62, 0, body);
    P(box(5, 40, 10), dk, 22, 34, 0, body);
    P(sph(17), dk, 2, 86, 0, body);
    P(cone(24, 46, 8), tc, -4, 102, 0, body).rotation.z = 0.25;
    P(box(4, 4, 16), glowT, 18, 86, 0, body);
    P(cyl(3.5, 3.5, 124, 6), metal, 24, 62, 28, body);
    const rg = P(torus(13, 3, 6.3), metal, 24, 130, 28, body);
    rg.rotation.y = Math.PI / 2;
    P(sph(9), glowT, 24, 130, 28, body);
  }
  return g;
}

function modelTower(e) {
  const g = new THREE.Group(),
    u = g.userData,
    st = M(0x6b7684),
    dk = M(0x414b57),
    tc = M(TEAM_HEX[e.team], { emissive: TEAM_HEX[e.team], emissiveIntensity: 0.7 });
  baseDisc(g, 150, e.team, false);
  P(cyl(120, 140, 60, 10), dk, 0, 30, 0, g);
  P(cyl(70, 100, 250, 10), st, 0, 185, 0, g);
  P(cyl(96, 74, 36, 10), dk, 0, 328, 0, g);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + 0.4;
    P(box(26, 70, 26), st, Math.cos(a) * 78, 372, Math.sin(a) * 78, g);
    const a2 = a + Math.PI / 4,
      bn = P(box(5, 110, 44), M(TEAM_HEX[e.team]), Math.cos(a2) * 90, 210, Math.sin(a2) * 90, g);
    bn.rotation.y = -a2;
    const w = P(box(8, 36, 14), M(0x1a2028), Math.cos(a) * 84, 230, Math.sin(a) * 84, g);
    w.rotation.y = -a;
  }
  for (const y of [66, 306]) {
    const r = P(torus(y < 100 ? 118 : 80, 8, 6.3), M(0x8a733f), 0, y, 0, g);
    r.rotation.x = Math.PI / 2;
  }
  u.cry = P(
    geo('oct', () => new THREE.OctahedronGeometry(52)),
    tc,
    0,
    440,
    0,
    g
  );
  u.cry.scale.y = 1.5;
  u.range = P(
    geo('uring2', () => flat(new THREE.RingGeometry(0.985, 1, 96))),
    basic(0xff5d5d, 0.55),
    0,
    6,
    0,
    g
  );
  u.range.scale.set(e.range, 1, e.range);
  u.range.visible = false;
  return g;
}

const WSC = {
  garen: 0.6,
  renekton: 0.6,
  darius: 0.6,
  aatrox: 0.78,
  mordekaiser: 0.7,
  jax: 0.62,
  fiora: 0.7,
  tryndamere: 0.7
}; // 武器缩放：长度控制在身高的 1~1.4 倍

const RIG = {
  sett: [110, 218],
  garen: [110, 218],
  tryndamere: [112, 214],
  renekton: [110, 212],
  darius: [110, 218],
  aatrox: [110, 210],
  mordekaiser: [110, 208],
  jax: [110, 212],
  fiora: [112, 218]
};

const _hv = new THREE.Vector3();

function handPos(u) {
  const A = u.aR;
  A.s.updateMatrix();
  A.a.updateMatrix();
  A.f.updateMatrix();
  _hv
    .set(0, -A.h - A.handOffset, 0)
    .applyMatrix4(A.f.matrix)
    .applyMatrix4(A.a.matrix)
    .applyMatrix4(A.s.matrix);
  return _hv;
}

function rigModel(m, kind) {
  const u = m.userData,
    b = u.body,
    R = RIG[kind];
  if (!R) {
    return;
  }
  const W = R[0],
    N = R[1];
  const up = new THREE.Group();
  up.position.set(0, W, 0);
  for (const ch of b.children.slice()) {
    if (ch !== u.legL && ch !== u.legR && ch.position.y >= W) {
      b.remove(ch);
      ch.position.y -= W;
      up.add(ch);
    }
  }
  b.add(up);
  u.up = up;
  u.W = W;
  const hd = new THREE.Group();
  hd.position.set(6, N - W, 0);
  for (const ch of up.children.slice()) {
    if (ch.isMesh && ch.position.y >= N - W && Math.abs(ch.position.z) < 40) {
      up.remove(ch);
      ch.position.x -= 6;
      ch.position.y -= N - W;
      hd.add(ch);
    }
  }
  up.add(hd);
  u.head = hd;
  if (u.wp && WSC[kind]) {
    u.wp.scale.setScalar(WSC[kind]);
  }
  if (u.wp) {
    u.aR.a.rotation.z = 0.7;
    u.aR.s.rotation.y = -0.25;
    u.wpOff = new THREE.Vector3(0, 0, 0);
    u.aR.a.rotation.z = 0;
    u.aR.s.rotation.y = 0;
  }
}

function makeModel(e) {
  const m =
    e.type === 'hero'
      ? {
          renekton: modelRenekton,
          darius: modelDarius,
          aatrox: modelAatrox,
          mordekaiser: modelMordekaiser,
          jax: modelJax,
          fiora: modelFiora,
          tryndamere: modelTryndamere,
          garen: modelGaren,
          sett: modelSett
        }[e.kind](e.team)
      : e.type === 'tower'
        ? modelTower(e)
        : modelMinion(e);
  if (e.type === 'hero') {
    rigModel(m, e.kind);
  }
  m.traverse(o => {
    if (o.isMesh && o.material.type !== 'MeshBasicMaterial') {
      o.castShadow = true;
    }
  });
  dyn.add(m);
  return m;
}
