'use strict';
// Short-lived visual effects spawned through fx().

function spawnFx(o) {
  let m, upd;
  const c = o.c || 0xffffff;
  if (o.k === 'ring') {
    m = new THREE.Mesh(GEO.uring, basic(c, 0.9));
    upd = p => {
      const s = o.r * (0.25 + 0.75 * p);
      m.scale.set(s, 1, s);
      m.material.opacity = 0.9 * (1 - p);
    };
  } else if (o.k === 'click') {
    m = new THREE.Mesh(GEO.uring, basic(c, 0.9));
    upd = p => {
      const s = 70 * (1 - p) + 18;
      m.scale.set(s, 1, s);
      m.material.opacity = 1 - p;
    };
  } else if (o.k === 'spin') {
    m = new THREE.Mesh(
      geo('sect' + (o.inner || 0.3), () => flat(new THREE.RingGeometry(o.inner || 0.3, 1, 32, 1, 0, 4.4))),
      basic(c, 0.75)
    );
    m.scale.set(o.r, 1, o.r);
    upd = p => {
      m.rotation.y = -p * 7;
      m.material.opacity = 0.75 * (1 - p * p);
    };
  } else if (o.k === 'slash') {
    m = new THREE.Mesh(
      geo('arc', () => flat(new THREE.RingGeometry(0.7, 1, 16, 1, -0.9, 1.8))),
      basic(c, 0.9)
    );
    m.position.y = 90;
    m.rotation.y = -o.ang;
    upd = p => {
      const s = o.r * (0.7 + 0.6 * p);
      m.scale.set(s, 1, s);
      m.material.opacity = 0.9 * (1 - p);
    };
  } else if (o.k === 'cone') {
    m = new THREE.Mesh(
      geo('cone' + o.half, () => flat(new THREE.CircleGeometry(1, 20, -o.half, o.half * 2))),
      basic(c, 0.4)
    );
    m.scale.set(o.r, 1, o.r);
    m.rotation.y = -o.ang;
    upd = p => {
      m.material.opacity = 0.4 * (1 - p);
    };
  } else if (o.k === 'beam') {
    const dx = o.x2 - o.x1,
      dy = o.y2 - o.y1,
      L = Math.hypot(dx, dy) || 1;
    m = new THREE.Mesh(
      geo('ubox', () => new THREE.BoxGeometry(1, 1, 1)),
      basic(c, 0.85)
    );
    m.scale.set(L, o.w || 8, o.w || 8);
    o.x = (o.x1 + o.x2) / 2;
    o.y = (o.y1 + o.y2) / 2;
    m.position.y = 110;
    m.rotation.y = -Math.atan2(dy, dx);
    upd = p => {
      m.material.opacity = 0.85 * (1 - p);
    };
  } else if (o.k === 'zone') {
    // Exactly the telegraphed hit area: base flash plus a brighter sweet spot
    m = new THREE.Group();
    m.rotation.y = -o.ang;
    const a = basic(c, 0.5),
      b = basic(0xffb08a, 0.75);
    a.blending = b.blending = THREE.AdditiveBlending;
    if (o.shape === 'rect') {
      P(flat(new THREE.PlaneGeometry(o.len, o.w)), a, o.len / 2, 0, 0, m);
      P(flat(new THREE.PlaneGeometry(o.len - o.s0, o.w)), b, (o.len + o.s0) / 2, 1, 0, m);
    } else if (o.shape === 'cone') {
      P(flat(new THREE.CircleGeometry(o.r, 24, -o.half, o.half * 2)), a, 0, 0, 0, m);
      P(flat(new THREE.RingGeometry(o.s0, o.r, 24, 1, -o.half, o.half * 2)), b, 0, 1, 0, m);
    } else {
      P(flat(new THREE.CircleGeometry(o.r, 40)), a, o.ox, 0, 0, m);
      P(flat(new THREE.CircleGeometry(o.sr, 28)), b, o.ox, 1, 0, m);
    }
    m.position.y = 10;
    upd = p => {
      a.opacity = 0.5 * (1 - p);
      b.opacity = 0.75 * (1 - p * p);
    };
    m.material = {
      dispose() {
        a.dispose();
        b.dispose();
        m.traverse(q => q.geometry && q.geometry.dispose());
      }
    };
  } else if (o.k === 'arc') {
    m = new THREE.Mesh(
      geo('arc2', () => flat(new THREE.RingGeometry(0.42, 1, 28, 1, -1.05, 2.1))),
      basic(c, 0.85)
    );
    m.position.y = 118;
    m.scale.set(o.r, 1, o.r);
    upd = p => {
      m.rotation.y = -(o.ang + o.dir * (-1.2 + 1.9 * Math.min(1, p * 1.6)));
      m.material.opacity = 0.85 * (1 - p * p);
    };
  } else if (o.k === 'burst') {
    m = new THREE.Mesh(sph(40), basic(c, 0.8));
    m.position.y = 110;
    upd = p => {
      const s = (0.6 + 3 * p) * (o.sz || 1);
      m.scale.set(s, s, s);
      m.material.opacity = 0.8 * (1 - p);
    };
  } else if (o.k === 'pillar') {
    m = new THREE.Mesh(
      geo('pil', () => new THREE.CylinderGeometry(90, 90, 600, 20, 1, true)),
      basic(c, 0.5)
    );
    m.position.y = 300;
    upd = p => {
      m.scale.set(1 - p * 0.5, 1, 1 - p * 0.5);
      m.material.opacity = 0.5 * (1 - p);
    };
  } else if (o.k === 'vslash') {
    m = new THREE.Mesh(
      geo('vsl', () => new THREE.RingGeometry(0.78, 1, 24, 1, -0.2, Math.PI * 0.75)),
      basic(c, 0.95)
    );
    m.position.y = 40;
    m.rotation.y = -o.ang;
    upd = p => {
      const s = 170 * (0.85 + 0.3 * p);
      m.scale.set(s, s, s);
      m.material.opacity = 0.95 * (1 - p * p);
    };
  } else if (o.k === 'spark') {
    const mat = basic(c, 1);
    m = new THREE.Group();
    m.material = mat;
    const ps = [];
    for (let i = 0; i < (o.n || 6); i++) {
      const q = new THREE.Mesh(
        geo('ubox', () => new THREE.BoxGeometry(1, 1, 1)),
        mat
      );
      const a = Math.random() * 6.28,
        sp = rnd(250, 620);
      q.userData.v = [Math.cos(a) * sp, rnd(250, 650), Math.sin(a) * sp];
      q.scale.setScalar(rnd(7, 13));
      m.add(q);
      ps.push(q);
    }
    m.position.y = 110;
    upd = p => {
      const T = p * (o.life || 0.3);
      for (const q of ps) {
        const v = q.userData.v;
        q.position.set(v[0] * T, v[1] * T - 900 * T * T, v[2] * T);
      }
      mat.opacity = 1 - p * p;
    };
  } else {
    return;
  }
  m.position.x = o.x;
  m.position.z = o.y;
  if (!m.position.y) {
    m.position.y = 9;
  }
  scene.add(m);
  upd(0);
  V.fx.push({ m, t: 0, life: o.life || 0.3, upd });
}

/* Hero motion layer: seconds use the simulation clock, never wall time.
   Visual casts observe successful gameplay actions; they do not schedule damage.
   Angles are radians. Weapon +X points from grip toward the blade. */
