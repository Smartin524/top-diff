'use strict';
// Procedural terrain, river, foliage and environment animation.

function inRiver(x, y) {
  const u = (x - 2010 + y - 1960) * 0.7071,
    v = (-(x - 2010) + (y - 1960)) * 0.7071;
  return u > 150 && Math.abs(v) < 380;
}

// 程序生成的纹理：一张画布画一次，之后重复平铺
function canvasTex(n, draw, rep) {
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const g = c.getContext('2d');
  draw(g, n);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (rep) {
    t.repeat.set(rep, rep);
  }
  t.anisotropy = 4;
  return t;
}

function speckle(g, n, cols, cnt, r0, r1, a) {
  for (let i = 0; i < cnt; i++) {
    g.globalAlpha = a * (0.4 + 0.6 * Math.random());
    g.fillStyle = cols[i % cols.length];
    const r = r0 + Math.random() * (r1 - r0),
      x = Math.random() * n,
      y = Math.random() * n;
    g.beginPath();
    g.ellipse(x, y, r, r * (0.5 + Math.random() * 0.6), Math.random() * 3, 0, 6.3);
    g.fill();
    if (x < r1) {
      g.beginPath();
      g.ellipse(x + n, y, r, r * 0.7, 0, 0, 6.3);
      g.fill();
    }
    if (y < r1) {
      g.beginPath();
      g.ellipse(x, y + n, r, r * 0.7, 0, 0, 6.3);
      g.fill();
    }
  }
  g.globalAlpha = 1;
}

function buildEnv() {
  const env = new THREE.Group();
  scene.add(env);
  const D = new THREE.Object3D(),
    C = new THREE.Color();
  // 草地：深浅斑块 + 细草纹
  const grassT = canvasTex(
    512,
    (g, n) => {
      g.fillStyle = '#2f6236';
      g.fillRect(0, 0, n, n);
      speckle(g, n, ['#3b7440', '#27542e', '#46803f', '#2c5a2f'], 380, 10, 46, 0.55);
      g.lineWidth = 1.4;
      for (let i = 0; i < 2600; i++) {
        const x = Math.random() * n,
          y = Math.random() * n;
        g.strokeStyle = Math.random() < 0.5 ? 'rgba(120,170,90,.35)' : 'rgba(20,50,25,.35)';
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + rnd(-3, 3), y - rnd(5, 11));
        g.stroke();
      }
    },
    34
  );
  P(
    flat(new THREE.PlaneGeometry(30000, 30000)),
    new THREE.MeshLambertMaterial({ map: grassT }),
    4700,
    -3,
    4800,
    env
  ).renderOrder = -2000;
  // 土路：碎石、车辙、深浅变化
  const dirtImg = (base, cols) =>
    canvasTex(512, (g, n) => {
      g.fillStyle = base;
      g.fillRect(0, 0, n, n);
      speckle(g, n, cols, 260, 14, 60, 0.35);
      speckle(g, n, ['#5a4c36', '#9a8a66', '#4d4030'], 900, 1.5, 4.5, 0.7);
      g.strokeStyle = 'rgba(60,48,32,.18)';
      g.lineWidth = 10;
      for (const y of [n * 0.3, n * 0.7]) {
        g.beginPath();
        g.moveTo(0, y);
        for (let x = 0; x <= n; x += 32) {
          g.lineTo(x, y + Math.sin(x * 0.05) * 6);
        }
        g.stroke();
      }
    });
  const dirtT = dirtImg('#77664a', ['#86745a', '#6a5a40', '#8f7d5c']),
    edgeT = dirtImg('#5d5a3c', ['#4f6a3a', '#6a6444', '#3f5a32']);
  const tm = (t, w, h) => {
    const c = t.clone();
    c.needsUpdate = true;
    c.repeat.set(w / 520, h / 520);
    return new THREE.MeshLambertMaterial({ map: c });
  };
  for (const g of SEG) {
    const cx = g.ax + (g.dx * g.len) / 2,
      cy = g.ay + (g.dy * g.len) / 2,
      a = -Math.atan2(g.dy, g.dx);
    P(
      flat(new THREE.PlaneGeometry(g.len, HW * 2 + 230)),
      tm(edgeT, g.len, HW * 2 + 230),
      cx,
      -1,
      cy,
      env
    ).rotation.y = a; // 路边过渡带
    P(
      flat(new THREE.PlaneGeometry(g.len, HW * 2 + 90)),
      tm(dirtT, g.len, HW * 2 + 90),
      cx,
      1,
      cy,
      env
    ).rotation.y = a;
    P(flat(new THREE.CircleGeometry(HW + 115, 32)), tm(edgeT, HW * 2, HW * 2), g.ax, -0.5, g.ay, env);
    P(flat(new THREE.CircleGeometry(HW + 45, 32)), tm(dirtT, HW * 2, HW * 2), g.ax, 1.5, g.ay, env);
  }
  P(
    flat(new THREE.CircleGeometry(POCKET[0].r + 90, 32)),
    tm(edgeT, 800, 800),
    POCKET[0].x,
    0.3,
    POCKET[0].y,
    env
  );
  P(
    flat(new THREE.CircleGeometry(POCKET[0].r + 20, 32)),
    tm(dirtT, 700, 700),
    POCKET[0].x,
    1.8,
    POCKET[0].y,
    env
  );
  // 河道：流动的水纹 + 岸边浪花
  const wavT = canvasTex(
    256,
    (g, n) => {
      g.fillStyle = '#2b7fae';
      g.fillRect(0, 0, n, n);
      speckle(g, n, ['#3a92c0', '#226d99', '#4aa6cf'], 120, 8, 30, 0.5);
      g.strokeStyle = 'rgba(220,245,255,.28)';
      g.lineWidth = 2;
      for (let i = 0; i < 40; i++) {
        const x = Math.random() * n,
          y = Math.random() * n,
          l = rnd(14, 40);
        g.beginPath();
        g.moveTo(x, y);
        g.quadraticCurveTo(x + l / 2, y - 4, x + l, y);
        g.stroke();
      }
    },
    1
  );
  const wavT2 = wavT.clone();
  wavT2.needsUpdate = true;
  const water = new THREE.MeshLambertMaterial({
      map: wavT,
      transparent: true,
      opacity: 0.88,
      emissive: 0x0c2f4a
    }),
    water2 = new THREE.MeshLambertMaterial({
      map: wavT2,
      transparent: true,
      opacity: 0.88,
      emissive: 0x0c2f4a
    });
  const bank = new THREE.MeshLambertMaterial({ map: dirtImg('#8f8862', ['#9f9874', '#7d7656', '#a8a07a']) }),
    foam = basic(0xe8f6ff, 0.35);
  P(flat(new THREE.CircleGeometry(POCKET[1].r + 80, 32)), bank, POCKET[1].x, 0.6, POCKET[1].y, env);
  const pond = P(
    flat(new THREE.CircleGeometry(POCKET[1].r - 30, 40)),
    water,
    POCKET[1].x,
    1.6,
    POCKET[1].y,
    env
  );
  wavT.repeat.set(2.5, 2.5);
  const fr = P(
    flat(new THREE.RingGeometry(POCKET[1].r - 34, POCKET[1].r - 12, 48)),
    foam,
    POCKET[1].x,
    1.8,
    POCKET[1].y,
    env
  );
  const RX = POCKET[1].x + 2600 * 0.7071 + 120,
    RY = POCKET[1].y + 2600 * 0.7071 + 120;
  P(flat(new THREE.PlaneGeometry(5200, 840)), bank, RX, 0.3, RY, env).rotation.y = -Math.PI / 4;
  P(flat(new THREE.PlaneGeometry(5200, 620)), water2, RX, 1.4, RY, env).rotation.y = -Math.PI / 4;
  wavT2.repeat.set(16, 2);
  for (const sd of [-1, 1]) {
    const f = P(
      flat(new THREE.PlaneGeometry(5200, 26)),
      foam,
      RX + sd * 300 * 0.7071,
      1.6,
      RY - sd * 300 * 0.7071,
      env
    );
    f.rotation.y = -Math.PI / 4;
  }
  // 路面石板
  // 少量、低对比、顺着路的方向铺，免得和小兵、技能特效抢视线
  const slab = new THREE.InstancedMesh(flat(new THREE.PlaneGeometry(1, 1)), M(0xffffff), 160);
  for (let i = 0; i < 160; i++) {
    const s0 = rnd(0, TOTAL),
      p = ptAt(s0, rnd(-HW + 110, HW - 110)),
      q = ptAt(Math.min(TOTAL, s0 + 20), 0),
      o = ptAt(Math.max(0, s0 - 20), 0);
    D.position.set(p.x, 2.5, p.y);
    D.rotation.set(0, -Math.atan2(q.y - o.y, q.x - o.x) + rnd(-0.25, 0.25), 0);
    D.scale.set(rnd(70, 150), 1, rnd(45, 90));
    D.updateMatrix();
    slab.setMatrixAt(i, D.matrix);
    slab.setColorAt(i, C.setHSL(0.09, rnd(0.14, 0.2), rnd(0.35, 0.39)));
  }
  env.add(slab);
  // 岩墙：每块颜色略有不同，部分带青苔
  const rocks = [],
    trees = [];
  for (let x = -900; x < 10100; x += 150) {
    for (let y = -800; y < 10400; y += 150) {
      const jx = x + rnd(-45, 45),
        jy = y + rnd(-45, 45);
      if (inRiver(jx, jy)) {
        continue;
      }
      const d = wdist(jx, jy);
      if (d > 180 && d < 350) {
        rocks.push([jx, jy, 1]);
      } else if (d >= 350 && d < 520 && Math.random() < 0.45) {
        rocks.push([jx, jy, 1.45]);
      }
    }
  }
  const rk = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(120, 0),
    new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }),
    rocks.length
  );
  rocks.forEach((r, i) => {
    D.position.set(r[0], rnd(20, 70), r[1]);
    D.rotation.set(rnd(0, 3), rnd(0, 3), rnd(0, 3));
    const height = rnd(0.8, 1.5),
      clearance = wdist(r[0], r[1]) - 75;
    const sc = Math.min(r[2] * rnd(0.8, 1.35), clearance / (120 * Math.max(1, height)));
    D.scale.set(sc, sc * height, sc);
    D.updateMatrix();
    rk.setMatrixAt(i, D.matrix);
    if (Math.random() < 0.25) {
      rk.setColorAt(i, C.setHSL(rnd(0.22, 0.3), rnd(0.15, 0.3), rnd(0.3, 0.38)));
    } else {
      rk.setColorAt(i, C.setHSL(rnd(0.55, 0.62), rnd(0.05, 0.12), rnd(0.3, 0.44)));
    }
  });
  env.add(rk);
  // 树：三层树冠，颜色各不相同，少量秋叶
  for (let i = 0; i < 2600 && trees.length < 520; i++) {
    const x = rnd(-250, 10200),
      y = rnd(-100, 10400),
      d = wdist(x, y);
    if (d > 540 && d < 2300 && !inRiver(x, y)) {
      trees.push([x, y]);
    }
  }
  const n = trees.length,
    lm = () => new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true });
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(20, 30, 180, 6), M(0x4a3723), n),
    L1 = new THREE.InstancedMesh(new THREE.ConeGeometry(135, 300, 7), lm(), n),
    L2 = new THREE.InstancedMesh(new THREE.ConeGeometry(105, 250, 7), lm(), n),
    L3 = new THREE.InstancedMesh(new THREE.ConeGeometry(70, 190, 7), lm(), n);
  trees.forEach((t, i) => {
    const sc = rnd(0.6, 1.2),
      aut = Math.random() < 0.08,
      h = aut ? rnd(0.07, 0.12) : rnd(0.28, 0.4),
      sat = aut ? rnd(0.55, 0.7) : rnd(0.35, 0.55),
      l0 = rnd(0.2, 0.28);
    D.rotation.set(0, rnd(0, 3), 0);
    D.scale.set(sc, sc, sc);
    D.position.set(t[0], 90 * sc, t[1]);
    D.updateMatrix();
    trunk.setMatrixAt(i, D.matrix);
    for (const [Lm, y, dl] of [
      [L1, 290, 0],
      [L2, 430, 0.05],
      [L3, 550, 0.1]
    ]) {
      D.position.y = y * sc;
      D.rotation.y += 0.6;
      D.updateMatrix();
      Lm.setMatrixAt(i, D.matrix);
      Lm.setColorAt(i, C.setHSL(h, sat, l0 + dl));
    }
  });
  env.add(trunk, L1, L2, L3);
  // 草丛（可藏身）：颜色有深浅
  V.bushMat = [];
  BUSH_ZONES.forEach(z => {
    const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 1 });
    V.bushMat.push(mat);
    const cnt = 190,
      im = new THREE.InstancedMesh(new THREE.ConeGeometry(26, 150, 4), mat, cnt),
      c = Math.cos(z.ang),
      sn = Math.sin(z.ang);
    for (let i = 0; i < cnt; i++) {
      // uniform point in the ellipse (slightly inset so blades stay inside the hiding zone)
      const r = Math.sqrt(Math.random()) * 0.92,
        t = rnd(0, Math.PI * 2),
        u = Math.cos(t) * r * z.a,
        v = Math.sin(t) * r * z.b;
      D.position.set(z.x + u * c - v * sn, 70, z.y + u * sn + v * c);
      D.rotation.set(rnd(-0.2, 0.2), rnd(0, 3), rnd(-0.2, 0.2));
      const sc = rnd(0.8, 1.4);
      D.scale.set(sc, sc, sc);
      D.updateMatrix();
      im.setMatrixAt(i, D.matrix);
      im.setColorAt(i, C.setHSL(rnd(0.27, 0.33), rnd(0.45, 0.6), rnd(0.3, 0.42)));
    }
    env.add(im);
    // dark ground under the bush, same ellipse
    const ground = P(flat(new THREE.CircleGeometry(1, 32)), M(0x2f6b38), z.x, 2.5, z.y, env);
    ground.scale.set(z.a + 30, 1, z.b + 30);
    ground.rotation.y = -z.ang;
  });
  // 点缀：路边草簇、野花、碎石（批量绘制，不投阴影）
  const tufts = [],
    flowers = [],
    peb = [];
  for (let i = 0; i < 5000 && tufts.length < 1400; i++) {
    const x = rnd(-200, 10000),
      y = rnd(-200, 10200),
      d = wdist(x, y);
    if (inRiver(x, y)) {
      continue;
    }
    const L = locate(x, y);
    if (L.d > HW + 40 && L.d < HW + 170 && Math.random() < 0.9) {
      tufts.push([x, y]);
    } else if (d > 520 && d < 1600 && Math.random() < 0.15) {
      tufts.push([x, y]);
    }
    if (d > 500 && d < 1400 && Math.random() < 0.05 && flowers.length < 320) {
      flowers.push([x, y]);
    }
    if (L.d > HW - 60 && L.d < HW + 60 && Math.random() < 0.3 && peb.length < 260) {
      peb.push([x, y]);
    }
  }
  const tm2 = new THREE.InstancedMesh(
    new THREE.ConeGeometry(14, 70, 3),
    new THREE.MeshLambertMaterial({ color: 0xffffff }),
    tufts.length
  );
  tufts.forEach((t, i) => {
    D.position.set(t[0], 30, t[1]);
    D.rotation.set(rnd(-0.3, 0.3), rnd(0, 3), rnd(-0.3, 0.3));
    const sc = rnd(0.6, 1.3);
    D.scale.set(sc, sc, sc);
    D.updateMatrix();
    tm2.setMatrixAt(i, D.matrix);
    tm2.setColorAt(i, C.setHSL(rnd(0.24, 0.32), rnd(0.4, 0.6), rnd(0.28, 0.42)));
  });
  const fm = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(9, 0),
    new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x222222 }),
    flowers.length
  );
  const fcol = [0xf2d14e, 0xf2f0e6, 0xd96a9a, 0x9a7ae0, 0xff8a5a];
  flowers.forEach((t, i) => {
    D.position.set(t[0], 10, t[1]);
    D.rotation.set(0, 0, 0);
    D.scale.set(1, 0.7, 1);
    D.updateMatrix();
    fm.setMatrixAt(i, D.matrix);
    fm.setColorAt(i, C.setHex(fcol[i % fcol.length]));
  });
  const pm = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(16, 0),
    new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }),
    peb.length
  );
  peb.forEach((t, i) => {
    D.position.set(t[0], 4, t[1]);
    D.rotation.set(rnd(0, 3), rnd(0, 3), rnd(0, 3));
    const sc = rnd(0.6, 1.6);
    D.scale.set(sc, sc * 0.6, sc);
    D.updateMatrix();
    pm.setMatrixAt(i, D.matrix);
    pm.setColorAt(i, C.setHSL(0.08, 0.08, rnd(0.35, 0.55)));
  });
  env.add(tm2, fm, pm);
  // 萤火虫：野区里缓慢飘动的光点
  const FN = 160,
    fg = new THREE.BufferGeometry(),
    fpos = new Float32Array(FN * 3),
    fbase = [];
  for (let i = 0; i < FN; i++) {
    let x,
      y,
      k = 0;
    do {
      x = rnd(-200, 10000);
      y = rnd(-200, 10200);
      k++;
    } while (k < 30 && !(wdist(x, y) > 300 && wdist(x, y) < 1800));
    fbase.push([x, rnd(60, 260), y, rnd(0, 6.3), rnd(0.4, 1)]);
  }
  fg.setAttribute('position', new THREE.BufferAttribute(fpos, 3));
  const ff = new THREE.Points(
    fg,
    new THREE.PointsMaterial({
      color: 0xfff2a0,
      size: 14,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false
    })
  );
  env.add(ff);
  // 泉水
  for (const t of [0, 1]) {
    const f = FOUNT[t];
    P(cyl(520, 560, 16, 32), M(0x56616d), f.x, 4, f.y, env);
    P(flat(new THREE.RingGeometry(380, 440, 48)), basic(TEAM_HEX[t], 0.8), f.x, 14, f.y, env);
    P(flat(new THREE.CircleGeometry(380, 48)), basic(TEAM_HEX[t], 0.16), f.x, 13, f.y, env);
    const b = ptAt(FS[t], t ? -300 : 300);
    P(cyl(60, 90, 120, 8), M(0x6b7684), b.x, 60, b.y, env);
    const c = P(
      new THREE.OctahedronGeometry(70),
      M(TEAM_HEX[t], { emissive: TEAM_HEX[t], emissiveIntensity: 0.6 }),
      b.x,
      230,
      b.y,
      env
    );
    c.scale.y = 1.6;
  }
  // 地面贴片：不写深度，按高度顺序绘制，叠在一起也不会闪烁（Z-fighting）
  env.traverse(o => {
    if (!o.isMesh || o.position.y > 20) {
      return;
    }
    const g = o.geometry;
    if (!g.boundingBox) {
      g.computeBoundingBox();
    }
    const b = g.boundingBox;
    if (b.max.y - b.min.y > 0.01 || b.max.x - b.min.x > 20000) {
      return;
    }
    const ms = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of ms) {
      m.depthWrite = false;
      m.polygonOffset = true;
      m.polygonOffsetFactor = -1;
      m.polygonOffsetUnits = -4;
    }
    o.renderOrder = -1000 + Math.round((o === slab ? 2.5 : o.position.y) * 10);
  });
  env.traverse(o => {
    if (o.isMesh && o.material.type !== 'MeshBasicMaterial') {
      o.receiveShadow = true;
      if (o.isInstancedMesh && o !== slab && o !== tm2 && o !== fm && o !== pm) {
        o.castShadow = true;
      }
    }
  });
  // 每帧：水纹流动、浪花呼吸、萤火虫飘动
  let T = 0;
  V.envAnim = dt => {
    T += dt || 0;
    wavT.offset.set(T * 0.03, T * 0.012);
    wavT2.offset.set(-T * 0.05, 0);
    fr.material.opacity = foam.opacity = 0.25 + 0.12 * Math.sin(T * 1.6);
    ff.visible = V.q !== 'low';
    if (!ff.visible) {
      return;
    }
    for (let i = 0; i < FN; i++) {
      const b = fbase[i];
      fpos[i * 3] = b[0] + Math.sin(T * 0.5 * b[4] + b[3]) * 60;
      fpos[i * 3 + 1] = b[1] + Math.sin(T * 1.3 * b[4] + b[3] * 2) * 30;
      fpos[i * 3 + 2] = b[2] + Math.cos(T * 0.4 * b[4] + b[3]) * 60;
    }
    fg.attributes.position.needsUpdate = true;
    ff.material.opacity = 0.55 + 0.3 * Math.sin(T * 2.2);
  };
}
