'use strict';
// Per-frame sync of units to their 3D models, plus hero indicators.

// 幽冥领域里看不到领域外的小兵（和它们的弹道、血条）
const realmHidden = e => !!(G.realm && G.player.realm && !e.realm && e.type === 'minion');

function syncEnt(e, dt) {
  if (!e._m) {
    e._m = makeModel(e);
    const u0 = e._m.userData;
    u0.ent = e;
    if (e.type === 'hero') {
      u0.flash = [];
      e._m.traverse(o => {
        if (o.isMesh && o.material.emissive) {
          o.material = o.material.clone();
          u0.flash.push({ m: o.material, c: o.material.emissive.clone() });
        }
      });
    }
  }
  const m = e._m,
    u = m.userData;
  if (u.flash) {
    const op = e.alive && e.bush >= 0 ? 0.45 : 1;
    if (op !== u.op) {
      u.op = op;
      for (const q of u.flash) {
        q.m.transparent = op < 1;
        q.m.opacity = op;
        q.m.depthWrite = op >= 1;
        q.m.needsUpdate = true;
      }
    }
  }
  if (u.flash) {
    const f = e.alive && e.hitT > 0 ? Math.min(1, e.hitT / 0.14) * 0.6 : 0;
    if (f !== u.lastF) {
      u.lastF = f;
      for (const q of u.flash) {
        q.m.emissive.setRGB(q.c.r + f, q.c.g + f, q.c.b + f * 0.85);
      }
    }
  }
  if (e.type === 'tower') {
    m.visible = e.alive;
    m.position.set(e.x, 0, e.y);
    if (u.cry) {
      u.cry.rotation.y += dt * 1.2;
      u.cry.position.y = 440 + Math.sin(G.t * 2) * 14;
    }
    const p = G.player;
    u.range.visible = e.alive && e.team !== p.team && p.alive && dist(p, e) < e.range + 450;
    if (u.range.visible) {
      u.range.material.color.setHex(e.target === p ? 0xff2222 : 0xffb0b0);
    }
    return;
  }
  if (e.type === 'hero' && !e.alive) {
    if (u.trail) {
      u.trail.mesh.visible = false;
      u.trail.samples.length = 0;
    }
    if (u.dieT === undefined) {
      u.dieT = 0;
      u.dieVis = m.visible;
      if (u.ceG) {
        u.ceG.visible = false;
      }
      if (u.rc) {
        u.rc.visible = false;
      }
    }
    u.dieT += dt;
    const k = clamp(u.dieT / 0.6, 0, 1),
      E = 1 - Math.pow(1 - k, 3);
    m.visible = u.dieVis && u.dieT < 2.6;
    if (!m.visible) {
      return;
    }
    m.position.set(e.x, u.dieT > 1.7 ? -(u.dieT - 1.7) * 140 : 0, e.y);
    u.body.rotation.set(0, 0, 1.4 * E);
    u.body.position.set(-20 * E, -12 * E, 0);
    if (u.up) {
      u.up.rotation.set(0, 0, 0.25 * E);
    }
    if (u.head) {
      u.head.rotation.set(0, 0.3 * E, 0.45 * E);
    }
    u.legL.rotation.z = 0.25 * E;
    u.legR.rotation.z = 0.6 * E;
    u.legL.userData.k.rotation.z = -0.5 * E;
    u.legR.userData.k.rotation.z = -0.2 * E;
    u.aL.a.rotation.z = 2.2 * E;
    u.aR.a.rotation.z = 1.7 * E;
    u.aL.f.rotation.z = 0.2;
    u.aR.f.rotation.z = 0.2;
    if (e.kind === 'jax') {
      u.body.rotation.z = -1.4 * E;
      u.body.position.x = -32 * E;
      u.aL.a.rotation.z = 0.8 * E;
      u.aR.a.rotation.z = 0.4 * E;
      u.legL.userData.k.rotation.z = -1.1 * E;
      u.legR.userData.k.rotation.z = -0.75 * E;
    }
    if (e.kind === 'renekton') {
      u.body.rotation.z = 1.25 * E;
      u.body.position.y = -24 * E;
      u.aL.a.rotation.z = 1.3 * E;
      u.aR.a.rotation.z = 1.1 * E;
      posePlantedRecall(e, u, m);
      if (u.tail) {
        u.tail.rotation.y = 0.5 * E;
      }
    }
    return;
  }
  if (e.type === 'hero') {
    u.dieT = undefined;
  }
  const vis =
    (e.alive || (e.type === 'minion' && m.visible)) &&
    (e.team === G.player.team || e.seen || !e.alive) &&
    !realmHidden(e);
  m.visible = vis;
  if (!vis) {
    return;
  }
  if (e.type === 'hero') {
    if (e.recall > 0) {
      if (!u.rc) {
        u.rc = new THREE.Group();
        m.add(u.rc);
        P(GEO.uring, basic(0x4ab8ff, 0.95), 0, 7, 0, u.rc).scale.set(125, 1, 125);
        u.rcB = P(
          geo('rcseg', () => flat(new THREE.RingGeometry(0.6, 0.74, 48, 1, 0, 4.4))),
          basic(0xbfeaff, 0.9),
          0,
          9,
          0,
          u.rc
        );
        u.rcB.scale.set(125, 1, 125);
        u.rcD = P(
          geo('disc', () => flat(new THREE.CircleGeometry(1, 40))),
          basic(0x4ab8ff, 0.25),
          0,
          6,
          0,
          u.rc
        );
        u.rcP = P(
          geo('pil', () => new THREE.CylinderGeometry(90, 90, 600, 20, 1, true)),
          basic(0x6cc8ff, 0.2),
          0,
          300,
          0,
          u.rc
        );
      }
      const pr = 1 - e.recall / 8,
        k = 0.12 + pr * 0.88;
      u.rc.visible = true;
      u.rc.rotation.y = -m.rotation.y;
      u.rcB.rotation.y = G.t * 4;
      u.rcD.scale.set(125 * pr, 1, 125 * pr);
      u.rcP.scale.set(1.25, k, 1.25);
      u.rcP.position.y = 300 * k;
      u.rcP.material.opacity = 0.12 + 0.3 * pr;
    } else if (u.rc) {
      u.rc.visible = false;
    }
    // 点燃：身上冒几簇跳动的小火苗，点燃结束就消失
    if (e.ignite && e.ignite.t > 0) {
      if (!u.igG) {
        const G2 = (u.igG = new THREE.Group());
        m.add(G2);
        const cg = geo('flameCone', () => new THREE.ConeGeometry(1, 1, 7));
        u.igF = [];
        [
          [-34, 150, 8, 1],
          [30, 172, -10, 0.9],
          [0, 205, 12, 0.8],
          [22, 124, 18, 0.7],
          [-16, 104, -16, 0.65]
        ].forEach(([x, y, z, s], i) => {
          const mo = basic(0xff5a14, 0.8),
            mi = basic(0xffd04a, 0.95);
          mo.blending = mi.blending = THREE.AdditiveBlending;
          mo.depthTest = mi.depthTest = false; // 画在模型上面，不被身体挡住
          const o = P(cg, mo, x, y, z, G2),
            n = P(cg, mi, x, y - 4, z, G2);
          o.renderOrder = n.renderOrder = 20;
          u.igF.push({ o, n, s: s * 1.8, ph: i * 1.7, y });
        });
      }
      const sc = m.scale.x || 1;
      u.igG.visible = true;
      u.igG.scale.setScalar(1 / sc);
      u.igG.rotation.y = -m.rotation.y;
      for (const f of u.igF) {
        const k = 1 + 0.28 * Math.sin(G.t * 18 + f.ph) + 0.15 * Math.sin(G.t * 31 + f.ph * 2),
          lift = ((G.t * 60 + f.ph * 13) % 14) * 0.5;
        f.o.scale.set(13 * f.s, 44 * f.s * k, 13 * f.s);
        f.n.scale.set(7 * f.s, 26 * f.s * k, 7 * f.s);
        f.o.position.y = f.y + lift;
        f.n.position.y = f.y - 4 + lift;
      }
    } else if (u.igG) {
      u.igG.visible = false;
    }
    if (e.ce > 0) {
      if (!u.ceG) {
        const G2 = (u.ceG = new THREE.Group());
        m.add(G2);
        const c = 0xcfe8ff;
        u.ceO = P(GEO.uring, basic(c, 0.9), 0, 8, 0, G2);
        u.ceO.scale.set(375, 1, 375);
        u.ceS = new THREE.Group();
        G2.add(u.ceS);
        const sg = geo('ceSeg', () => flat(new THREE.RingGeometry(0.86, 0.97, 10, 1, 0, 0.62)));
        for (let i = 0; i < 6; i++) {
          const q = P(sg, basic(0xffffff, 0.85), 0, 10, 0, u.ceS);
          q.scale.set(375, 1, 375);
          q.rotation.y = (i * Math.PI) / 3;
        }
        u.ceD = P(
          geo('disc', () => flat(new THREE.CircleGeometry(1, 40))),
          basic(c, 0.18),
          0,
          6,
          0,
          G2
        );
      }
      const sc = m.scale.x || 1,
        pr = clamp(1 - e.ce / 2, 0, 1),
        rdy = e.cds[2] <= 0;
      u.ceG.visible = true;
      u.ceG.scale.setScalar(1 / sc);
      u.ceG.rotation.y = -m.rotation.y;
      u.ceS.rotation.y = -G.t * 7;
      u.ceD.scale.set(375 * pr, 1, 375 * pr);
      u.ceD.material.opacity = 0.12 + 0.22 * pr;
      u.ceO.material.color.setHex(rdy ? 0xffe37a : 0xcfe8ff);
    } else if (u.ceG) {
      u.ceG.visible = false;
    }
  }
  let jy = 0;
  if (e.jump > 0) {
    const d = e.jumpD || 0.25;
    jy = Math.sin(Math.PI * clamp(1 - e.jump / d, 0, 1)) * (e.type === 'hero' ? 230 : 90);
  }
  m.position.set(e.x, jy, e.y);
  let yaw = -e.face;
  const an = e.anim,
    ap = an ? an.t / an.d : 0;
  const w = e.moving ? Math.sin(G.t * 15 + e.x * 0.01) * 0.75 : 0;
  const hb = e.hitT > 0 ? 1 + e.hitT * 0.9 : 1;
  if (e.type === 'hero') {
    const sc = (e.ult > 0 ? 1.22 : e.we > 0 ? 1.14 : 1) * hb * (u.sc || 1);
    m.scale.set(sc, sc, sc);
    const mix = (c, i, k, f) => (c < 0 ? i + (k - i) * -c : i + (f - i) * c);
    if (!u.j) {
      u.j = {};
    }
    const J = u.j,
      K = (k, t, r) => {
        const v = J[k];
        return (J[k] = v === undefined ? t : v + (t - v) * (1 - Math.exp(-(r || 16) * dt)));
      };
    // 步态相位按实际移动距离推进：减速时步子慢，加速时步子快
    const gait = HERO_GAIT[e.kind];
    const mv = u.lx === undefined ? 0 : Math.min(60, Math.hypot(e.x - u.lx, e.y - u.ly));
    u.lx = e.x;
    u.ly = e.y;
    u.ph = ((u.ph || 0) + (e.dash ? 0 : mv * gait.pace)) % (Math.PI * 400);
    const ph = u.ph,
      sn = Math.sin(ph),
      cs = Math.cos(ph);
    const wb = K('wb', e.moving && !e.dash ? 1 : 0, 9),
      idle = 1 - wb,
      br = Math.sin(G.t * 2.3 + e.team);
    let c = atkC(e),
      right = !!u.wp || e.kind !== 'renekton' || ((e.alt ? 1 : 0) + (e._seg || 0)) % 2 === 0;
    if (u.cape) {
      u.cape.forEach((sg, i) => {
        sg.rotation.z = K(
          'cp' + i,
          -(e.dash ? 0.6 : 0.1 + 0.25 * wb) -
            (i ? Math.sin(G.t * (2.5 + 6.5 * wb) - i * 0.9) * (0.04 + 0.09 * wb) : 0),
          8
        );
      });
    }
    let twist = 0,
      lean = 0.12 * wb,
      fwd = 0,
      crouch = 0,
      rL,
      rR,
      sL,
      sR,
      wy = 0,
      wz = 0,
      st = 0,
      eL = 0.3,
      eR = 0.3,
      nod = 0,
      spinW = false;
    if (e.kind === 'renekton') {
      rL = 0.8;
      rR = 0.8;
      sL = 0.6;
      sR = -0.6;
      if (c) {
        const r = mix(c, 0.8, 1.55, 1.3),
          sw = mix(c, -0.6, -2.2, 1.15);
        if (right) {
          rR = r;
          sR = sw;
          sL = 0.9;
          rL = 0.5;
          eR = 0.3 + 0.7 * Math.max(0, -c) - 0.2 * Math.max(0, c);
        } else {
          rL = r;
          sL = -sw;
          sR = -0.9;
          rR = 0.5;
          eL = 0.3 + 0.7 * Math.max(0, -c) - 0.2 * Math.max(0, c);
        }
        twist = mix(c, 0, -0.7, 0.6) * (right ? 1 : -1);
      }
    } else {
      rL = 0.7;
      rR = 0.7;
      sL = 0.35;
      sR = -0.25;
      wy = -0.35;
      if (c) {
        wy = mix(c, -0.35, -2.3, 1.5);
        wz = c < 0 ? 0.3 * -c : 0;
        rR = mix(c, 0.7, 1.3, 1.35);
        rL = mix(c, 0.7, 1, 1.3);
        sR = mix(c, -0.25, -1.5, 0.7);
        sL = mix(c, 0.35, -0.5, 1);
        twist = mix(c, 0, -0.8, 0.65);
        eR = 0.3 + 0.6 * Math.max(0, -c) - 0.25 * Math.max(0, c);
        eL = 0.3 + 0.3 * Math.max(0, -c);
      }
    }
    if (c && e.kind === 'tryndamere' && e.critA) {
      rR = mix(c, 0.7, 2.8, 0.45);
      rL = mix(c, 0.7, 2.7, 0.5);
      sR = mix(c, -0.25, -0.35, -0.2);
      sL = mix(c, 0.35, 0.3, 0.25);
      eR = mix(c, 0.3, 1.1, 0.1);
      eL = mix(c, 0.3, 1.1, 0.15);
      wy = mix(c, -0.35, -0.1, -0.05);
      wz = mix(c, 0, 2.3, -1);
      twist = mix(c, 0, 0.15, -0.1);
    }
    if (c && e.kind === 'tryndamere' && e.critA) {
      fwd = mix(c, 0, -18, 46);
      crouch = mix(c, 0, 4, -24);
      lean += mix(c, 0, -0.28, 0.38);
      st = Math.abs(c);
      nod = mix(c, 0, 0.15, -0.25);
    } else if (c) {
      fwd = mix(c, 0, -22, 52);
      crouch = c < 0 ? -12 * -c : -6 * c;
      lean += c > 0 ? 0.12 * c : -0.1 * -c;
      st = Math.abs(c);
      nod = c > 0 ? -0.14 * c : 0.1 * -c;
    }
    if (e.ce > 0 && !(an && an.k === 'spin')) {
      rL = rR = 2.4;
      sL = 0.2;
      sR = -0.2;
      eL = eR = 0.5;
      wy = G.t * 16;
      wz = 0;
      twist = 0;
      fwd = 0;
      st = 0.6;
      crouch = -10;
      spinW = true;
    }
    if (e.kind === 'tryndamere' && e.dash && an && an.k === 'spin') {
      u.trT = (u.trT || 0) - dt;
      if (u.trT <= 0) {
        u.trT = 0.05;
        fx('spin', { x: e.x, y: e.y, r: 215, c: 0xffb04a, life: 0.2, inner: 0.7 });
      }
    }
    if (an && an.k === 'spin') {
      yaw -= ap * Math.PI * 2 * (an.n || 1);
      rL = rR = 1.5;
      sL = 1.4;
      sR = -1.4;
      eL = eR = 0.15;
      wy = 0;
      twist = 0;
      fwd = 0;
      st = 0.8;
      crouch = -14;
    } else if (an && an.k === 'windQ') {
      wy = -0.35 - 2.4 * ap;
      wz = 0.25 * ap;
      twist = -0.9 * ap;
      crouch = -16 * ap;
      rR = 1.3;
      sR = -0.25 - 1.3 * ap;
      eR = 0.3 + 0.6 * ap;
      lean -= 0.1 * ap;
      st = ap;
      nod = 0.12 * ap;
    }
    if (e.dash && !(an && an.k === 'spin')) {
      lean = 0.45;
      rL = rR = -0.7;
      sL = 0.9;
      sR = -0.9;
      eL = eR = 0.6;
      fwd = 20;
      st = 0.3;
      nod = -0.15;
    }
    if (e.recall > 0) {
      rL = rR = 2.5;
      sL = sR = 0;
      eL = eR = 0.9;
      nod = -0.3;
    }
    const stun = e.stun > 0;
    if (stun) {
      lean = -0.2 + Math.sin(G.t * 20) * 0.05;
      twist = Math.sin(G.t * 14) * 0.15;
    }
    const motion = heroMotion(e, c);
    if (motion) {
      const p = motion.pose;
      ({ rL, rR, sL, sR, eL, eR, wy, wz, twist, fwd, crouch, st, nod } = p);
      lean = p.lean + (e.moving ? 0.1 : 0);
      yaw = -e.face;
      spinW = e.kind === 'jax' && e.ce > 0;
    }
    // 非周期部分统一平滑：姿势之间不再瞬间跳变
    const fast = motion?.active ? 40 : c || e.dash || (an && an.k === 'windQ') ? 28 : 14;
    rL = K('rL', rL, fast);
    rR = K('rR', rR, fast);
    sL = K('sL', sL, fast);
    sR = K('sR', sR, fast);
    eL = K('eL', eL, fast);
    eR = K('eR', eR, fast);
    if (spinW || (an && an.k === 'spin')) {
      J.wy = undefined;
      J.wz = 0;
    } else {
      wy = K('wy', wy, fast);
      wz = K('wz', wz, fast);
    }
    twist = K('tw', twist, fast);
    lean = K('ln', lean, 12);
    fwd = K('fw', fwd, fast);
    crouch = K('cr', crouch, 14);
    st = K('st', st, 12);
    nod = K('nd', nod, 14);
    const hit = e.hitT > 0 ? Math.min(1, e.hitT / 0.14) : 0,
      flinch = K('fl', hit, 30);
    // 腿：摆动腿抬膝，支撑腿伸直，脚掌尽量贴地；站桩时前后分腿
    const hL = sn * gait.stride * wb + (0.08 + 0.3 * st) * idle + 0.3 * st * wb * 0,
      hR = -sn * gait.stride * wb + (-0.06 - 0.26 * st) * idle;
    const kL = -(0.08 + 0.25 * st + Math.pow(Math.max(0, cs), 1.5) * 1.05 * wb),
      kR = -(0.08 + 0.35 * st + Math.pow(Math.max(0, -cs), 1.5) * 1.05 * wb);
    u.legL.rotation.z = hL;
    u.legR.rotation.z = hR;
    u.legL.userData.k.rotation.z = kL;
    u.legR.userData.k.rotation.z = kR;
    if (u.legL.userData.an) {
      u.legL.userData.an.rotation.z = clamp(-(hL + kL) * 0.8, -0.6, 0.6);
      u.legR.userData.an.rotation.z = clamp(-(hR + kR) * 0.8, -0.6, 0.6);
    }
    u.legL.rotation.x = 0.04 + 0.07 * st;
    u.legR.rotation.x = -0.04 - 0.07 * st;
    // 手臂：走路时和腿反向摆，肘部随摆动弯曲；持武器的手摆得少
    const armW = motion?.active ? 0 : e.kind === 'renekton' ? 0.4 : 0.28;
    const freeArmWalk = motion?.active ? 0 : wb;
    u.aL.a.rotation.z = rL - sn * 0.5 * freeArmWalk + br * 0.03 * idle;
    u.aR.a.rotation.z = rR + sn * armW * wb + br * 0.03 * idle;
    u.aL.s.rotation.y = sL;
    u.aR.s.rotation.y = sR;
    u.aL.f.rotation.z = eL + 0.35 * freeArmWalk * Math.max(0, sn);
    u.aR.f.rotation.z = eR + 0.3 * freeArmWalk * Math.max(0, -sn);
    u.aL.a.rotation.x = 0.1 + 0.06 * wb + 0.15 * flinch;
    u.aR.a.rotation.x = -0.1 - 0.06 * wb - 0.15 * flinch;
    if (e.kind === 'tryndamere' && motion && !motion.active) {
      u.aR.a.rotation.z = -0.28 + sn * 0.07 * wb;
      u.aR.f.rotation.z = 0.12;
    }
    // 身体：髋部随步伐侧摆、上下起伏；上半身与髋部反向扭转，呼吸起伏
    u.body.rotation.set(sn * 0.05 * wb + Math.sin(G.t * 0.8) * 0.015 * idle, twist * 0.45, -lean);
    u.body.position.x = fwd;
    u.body.position.y = crouch + wb * (-gait.bob * Math.cos(2 * ph) - 2);
    if (u.up) {
      u.up.rotation.set(
        -sn * 0.03 * wb,
        twist * 0.55 - sn * 0.15 * wb,
        -0.06 * wb + 0.2 * flinch + (stun ? 0.08 : 0)
      );
      u.up.position.y = u.W + br * 1.6 * idle - wb * 2;
      const sb = 1 + br * 0.012 * idle;
      u.up.scale.set(1, 1, sb);
    }
    // 头：看向攻击目标或附近的对手，攻击时点头，受击后仰，眩晕时晃
    if (u.head) {
      let rel = 0;
      const tg = e.intent && e.intent.type === 'attack' ? e.intent.target : enemyHero(e);
      if (
        tg &&
        tg.alive &&
        (tg.type === 'tower' || tg.seen || tg.team === G.player.team) &&
        dist(tg, e) < 1100
      ) {
        rel = Math.atan2(tg.y - e.y, tg.x - e.x) - e.face;
        rel = clamp(Math.atan2(Math.sin(rel), Math.cos(rel)), -0.8, 0.8);
      }
      const hy = K('hy', clamp(-rel - u.body.rotation.y - (u.up ? u.up.rotation.y : 0), -0.9, 0.9), 7);
      u.head.rotation.set(
        stun ? Math.sin(G.t * 9) * 0.22 : Math.sin(G.t * 0.7) * 0.04 * idle,
        hy,
        nod + 0.3 * flinch + 0.04 * wb * Math.cos(2 * ph) + br * 0.02 * idle
      );
    }
    // 武器跟着右手走
    if (u.wp) {
      if (u.wpOff) {
        u.wp.position.copy(handPos(u)).add(u.wpOff);
      }
      u.wp.rotation.y = wy;
      u.wp.rotation.z = wz;
    }
    let dy = yaw - (u.yaw === undefined ? yaw : u.yaw);
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    const sp = an && an.k === 'spin';
    u.yaw = sp ? yaw : (u.yaw === undefined ? yaw : u.yaw) + dy * Math.min(1, dt * 16);
    m.rotation.y = sp ? yaw : u.yaw;
    finishHeroMotion(e, u, m, motion, dt);
    heroInd(e, m, u);
  } else {
    m.scale.set(hb, hb, hb);
    const s = an ? Math.sin(Math.PI * ap) : 0;
    u.body.position.y = e.moving ? Math.abs(Math.sin(G.t * 13 + e.y)) * 7 : 0;
    u.body.position.x = s * (e.kind === 'melee' ? 34 : -14);
    u.body.rotation.z = -0.3 * s;
    if (u.arm) {
      u.arm.rotation.z = an ? 2.6 * s : 0.3;
    }
    // 小兵转身也补间，挤兵时不再原地抖头
    let dy = yaw - (u.yaw === undefined ? yaw : u.yaw);
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    u.yaw = (u.yaw === undefined ? yaw : u.yaw) + dy * Math.min(1, dt * 12);
    m.rotation.y = u.yaw;
  }
}

// 英雄身上的持续状态：范围光环、护盾、格挡、锁血、强化普攻
function ind(m, u, key, on, mk) {
  let o = u['_i' + key];
  if (!on) {
    if (o) {
      o.visible = false;
    }
    return null;
  }
  if (!o) {
    o = u['_i' + key] = new THREE.Group();
    mk(o);
    m.add(o);
  }
  o.visible = true;
  o.scale.setScalar(1 / (m.scale.x || 1));
  o.rotation.y = -m.rotation.y;
  return o;
}

function auraRing(o, R, c) {
  const g = P(GEO.uring, basic(c, 0.9), 0, 9, 0, o);
  g.scale.set(R, 1, R);
  o.userData.ring = g;
  const d = P(
    geo('disc', () => flat(new THREE.CircleGeometry(1, 40))),
    basic(c, 0.13),
    0,
    6,
    0,
    o
  );
  d.scale.set(R, 1, R);
  o.userData.disc = d;
  const sp = new THREE.Group();
  o.add(sp);
  const sg = geo('auraSeg', () => flat(new THREE.RingGeometry(0.9, 0.97, 10, 1, 0, 0.5)));
  for (let i = 0; i < 8; i++) {
    const q = P(sg, basic(c, 0.75), 0, 11, 0, sp);
    q.scale.set(R, 1, R);
    q.rotation.y = (i * Math.PI) / 4;
  }
  o.userData.spin = sp;
}

function heroInd(e, m, u) {
  const t = G.t,
    pulse = 0.5 + 0.5 * Math.sin(t * 6);
  // 莫德凯撒被动黑暗升腾、雷克顿大招：375 码持续伤害光环
  let o = ind(m, u, 'dr', e.alive && e.dr > 0, o => auraRing(o, 375, 0x7dffb0));
  if (o) {
    o.userData.spin.rotation.y = t * 1.6;
    o.userData.ring.material.opacity = 0.6 + 0.35 * pulse;
    o.userData.disc.material.opacity = 0.08 + 0.08 * pulse;
  }
  o = ind(m, u, 'ult', e.alive && e.ult > 0, o => auraRing(o, 375, 0xff8a3c));
  if (o) {
    o.userData.spin.rotation.y = -t * 2;
    o.userData.ring.material.opacity = 0.6 + 0.35 * pulse;
    o.userData.disc.material.opacity = 0.08 + 0.08 * pulse;
  }
  // 莫德凯撒大招：施法 0.5 秒里目标脚下一圈收拢的光圈，进入领域后两人脚下都有领域圈
  const rc = G.delayed.find(d => d.realmTarget === e && d.t > 0);
  o = ind(m, u, 'rcast', e.alive && !!rc, o => {
    auraRing(o, 1, 0x7dffb0);
    const g = P(GEO.uring, basic(0x7dffb0, 1), 0, 12, 0, o);
    o.userData.out = g;
  });
  if (o) {
    const k = clamp(rc.t / rc.total, 0, 1),
      R = 150 + 230 * k;
    o.userData.ring.scale.set(R, 1, R);
    o.userData.disc.scale.set(R, 1, R);
    o.userData.spin.scale.set(R, 1, R);
    o.userData.spin.rotation.y = -t * 4;
    o.userData.disc.material.opacity = 0.18 + 0.2 * (1 - k);
    o.userData.out.scale.set(150, 1, 150);
    o.userData.out.material.opacity = 0.6 + 0.4 * pulse;
  }
  o = ind(m, u, 'realm', e.alive && !!G.realm && !!e.realm, o => {
    auraRing(o, 190, 0x7dffb0);
    const d2 = P(
      geo('disc', () => flat(new THREE.CircleGeometry(1, 40))),
      basic(0x0c241c, 0.45),
      0,
      5,
      0,
      o
    );
    d2.scale.set(190, 1, 190);
  });
  if (o) {
    o.userData.spin.rotation.y = t * 1.2;
    o.userData.ring.material.opacity = 0.7 + 0.3 * pulse;
    o.userData.disc.material.opacity = 0.12 + 0.08 * pulse;
  }
  // 护盾（莫德凯撒 W）：半透明罩子
  o = ind(m, u, 'sh', e.alive && e.shield > 0, o => {
    const b = P(sph(1), basic(0xbfffe0, 0.18), 0, 150, 0, o);
    b.scale.set(120, 170, 120);
    o.userData.b = b;
  });
  if (o) {
    o.userData.b.material.opacity = 0.12 + 0.1 * pulse;
  }
  // 菲奥娜格挡：白色罩子 + 地面圈
  o = ind(m, u, 'pa', e.alive && e.parry > 0, o => {
    const b = P(sph(1), basic(0xe8f6ff, 0.3), 0, 150, 0, o);
    b.scale.set(110, 160, 110);
    o.userData.b = b;
    const g = P(GEO.uring, basic(0xe8f6ff, 0.95), 0, 9, 0, o);
    g.scale.set(120, 1, 120);
  });
  if (o) {
    o.userData.b.material.opacity = 0.2 + 0.15 * pulse;
  }
  // 泰达米尔锁血：红色光柱
  o = ind(m, u, 'ud', e.alive && e.ud > 0, o => {
    const c = P(
      geo('pil', () => new THREE.CylinderGeometry(90, 90, 600, 20, 1, true)),
      basic(0xff3b2b, 0.25),
      0,
      300,
      0,
      o
    );
    c.scale.set(1.1, 0.7, 1.1);
    o.userData.c = c;
    const g = P(GEO.uring, basic(0xff3b2b, 0.9), 0, 9, 0, o);
    g.scale.set(110, 1, 110);
  });
  if (o) {
    o.userData.c.material.opacity = 0.15 + 0.15 * pulse;
    o.userData.c.position.y = 210;
  }
  // 亚托克斯大招：脚下暗红光环
  o = ind(m, u, 'we', e.alive && e.we > 0, o => {
    const g = P(GEO.uring, basic(0xff3b3b, 0.9), 0, 9, 0, o);
    g.scale.set(130, 1, 130);
    const d = P(
      geo('disc', () => flat(new THREE.CircleGeometry(1, 40))),
      basic(0xff3b3b, 0.2),
      0,
      6,
      0,
      o
    );
    d.scale.set(130, 1, 130);
    o.userData.d = d;
  });
  if (o) {
    o.userData.d.material.opacity = 0.12 + 0.12 * pulse;
  }
  // 强化普攻就绪：脚下小圈 + 武器方向一点光
  const emp =
    e.kind === 'garen' && e.gq > 0
      ? 0xffe9a1
      : e.kind === 'renekton' && e.wBuff > 0
        ? e.wEmp
          ? 0xff8a3c
          : 0xffffff
        : e.kind === 'darius' && e.wBuff > 0
          ? 0xff5a2e
          : e.kind === 'jax' && e.jw > 0
            ? 0xffbd54
            : e.kind === 'fiora' && e.fe > 0
              ? 0xffe37a
              : e.kind === 'aatrox' && e.pasT <= 0
                ? 0xff3b3b
                : 0;
  o = ind(m, u, 'emp', e.alive && !!emp, o => {
    const g = P(GEO.uring, basic(0xffffff, 0.9), 0, 10, 0, o);
    g.scale.set(95, 1, 95);
    o.userData.g = g;
    const s2 = P(sph(14), basic(0xffffff, 0.8), 70, 150, 40, o);
    o.userData.s = s2;
  });
  if (o) {
    const k = 95 + 12 * pulse;
    o.userData.g.scale.set(k, 1, k);
    o.userData.g.material.color.setHex(emp);
    o.userData.s.material.color.setHex(emp);
    o.userData.s.visible = false;
  }
}

function atkC(e) {
  const E = t => t * t * (3 - 2 * t);
  if (e.wind > 0) {
    return -E(clamp(1 - e.wind / e.windD, 0, 1));
  }
  if (e.swing > 0) {
    const n = e.swingN || 1;
    let p = clamp(1 - e.swing / (e.swingD || 0.3), 0, 0.999);
    if (n > 1) {
      const q = p * n;
      e._seg = Math.floor(q);
      p = q - e._seg;
      return p < 0.3 ? -E(p / 0.3) * 0.8 : p < 0.6 ? -0.8 + 1.8 * E((p - 0.3) / 0.3) : 1 - E((p - 0.6) / 0.4);
    }
    e._seg = 0;
    return p < 0.3 ? -1 + 2 * E(p / 0.3) : 1 - E((p - 0.3) / 0.7);
  }
  if (e.anim && e.anim.k === 'atk') {
    const p = e.anim.t / e.anim.d;
    return p < 0.25 ? -E(p / 0.25) : p < 0.5 ? -1 + 2 * E((p - 0.25) / 0.25) : 1 - E((p - 0.5) / 0.5);
  }
  e._seg = 0;
  return 0;
}
