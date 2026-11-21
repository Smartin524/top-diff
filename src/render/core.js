'use strict';
// Renderer state (V), geometry/material helpers and shared hero body parts.

const V = {
  bri: 100,
  q: 'high',
  lh: true,
  stop: 0,
  shake: 0,
  buf: null,
  mouse: { x: 0, y: 0, nx: 0, ny: 0, wx: 0, wy: 0, down: false, inside: false },
  cam: { x: FOUNT[0].x, z: FOUNT[0].y, zoom: 1, lock: true },
  fx: [],
  tele: [],
  hover: null,
  w: 1,
  h: 1,
  dpr: 1
};

let renderer, scene, camera, dyn, ov, octx;

const GEO = {},
  MAT = {};

function geo(k, f) {
  return GEO[k] || (GEO[k] = f());
}

const M = (c, o) => {
  const k = c + JSON.stringify(o || 0);
  return MAT[k] || (MAT[k] = new THREE.MeshLambertMaterial(Object.assign({ color: c }, o)));
};

const cyl = (a, b, h, s) =>
  geo('c' + a + '_' + b + '_' + h + '_' + (s || 12), () => new THREE.CylinderGeometry(a, b, h, s || 12));

const sph = r => geo('s' + r, () => new THREE.SphereGeometry(r, 14, 10));

const box = (w, h, d) => geo('b' + w + '_' + h + '_' + d, () => new THREE.BoxGeometry(w, h, d));

const cone = (r, h, s) => geo('k' + r + '_' + h + '_' + (s || 8), () => new THREE.ConeGeometry(r, h, s || 8));

const torus = (r, t, arc) =>
  geo('t' + r + '_' + t + '_' + arc, () => new THREE.TorusGeometry(r, t, 6, 16, arc));

function P(g, m, x, y, z, parent) {
  const s = new THREE.Mesh(g, m);
  s.position.set(x, y, z);
  parent.add(s);
  return s;
}

function arm(parent, x, y, z, r, len, m, m2) {
  const s = new THREE.Group();
  s.position.set(x, y, z);
  const a = new THREE.Group();
  s.add(a);
  const h = len * 0.5;
  m2 = m2 || m;
  P(cyl(r, r * 0.86, h, 10), m, 0, -h / 2, 0, a);
  P(sph(r * 0.92), m2, 0, -h, 0, a);
  const f = new THREE.Group();
  f.position.set(0, -h, 0);
  f.rotation.z = 0.3;
  a.add(f);
  P(cyl(r * 0.9, r * 0.72, h, 10), m2, 0, -h / 2, 0, f);
  P(sph(r * 0.85), m, 0, -h - r * 0.3, 0, f);
  parent.add(s);
  return { s, a, f, h, handOffset: r * 0.3 };
}

function leg(parent, x, y, z, r, len, m, m2, mf) {
  const p = new THREE.Group();
  p.position.set(x, y, z);
  const h = len * 0.5;
  P(cyl(r, r * 0.82, h, 10), m, 0, -h / 2, 0, p);
  const k = new THREE.Group();
  k.position.set(0, -h, 0);
  p.add(k);
  P(sph(r * 0.86), m2, 4, 0, 0, k);
  P(cyl(r * 0.8, r * 0.62, h - 8, 10), m2, 0, -(h - 8) / 2, 0, k);
  const an = new THREE.Group();
  an.position.set(0, -h + 9, 0);
  k.add(an);
  P(box(r * 2.3, 10, r * 1.6), mf, r * 0.45, -4, 0, an);
  parent.add(p);
  p.userData.k = k;
  p.userData.an = an;
  return p;
}

function limb(parent, x, y, z, r, len, m) {
  const p = new THREE.Group();
  p.position.set(x, y, z);
  P(cyl(r, r * 0.85, len, 8), m, 0, -len / 2, 0, p);
  parent.add(p);
  return p;
}

function flat(g) {
  g.rotateX(-Math.PI / 2);
  return g;
}

const basic = (c, op) =>
  new THREE.MeshBasicMaterial({
    color: c,
    transparent: true,
    opacity: op === undefined ? 1 : op,
    depthWrite: false,
    side: THREE.DoubleSide
  });

function baseDisc(g, r, team, hero) {
  if (hero) {
    const ring = P(
      geo('uring', () => flat(new THREE.RingGeometry(0.84, 1, 40))),
      basic(TEAM_HEX[team], 0.9),
      0,
      5,
      0,
      g
    );
    ring.scale.set(r + 26, 1, r + 26);
  }
}

/* Low-poly hero models. Local axes: +X forward, +Y up, Z shoulders.
   Keep body / legL / legR / aL / aR / wp intact for the existing rig. */

function hm(color, emission = 0) {
  const key = 'hero:' + color + ':' + emission;
  return (
    MAT[key] ||
    (MAT[key] = new THREE.MeshStandardMaterial({
      color,
      emissive: emission,
      flatShading: true,
      roughness: 0.78,
      metalness: 0.12
    }))
  );
}

function facet(parent, material, x, y, z, sx, sy, sz) {
  const mesh = P(
    geo('hero-ico', () => new THREE.IcosahedronGeometry(1, 0)),
    material,
    x,
    y,
    z,
    parent
  );
  mesh.scale.set(sx, sy, sz);
  return mesh;
}

// Extruded silhouettes lie in X/Z, with thickness along Y (weapon blade plane).
function silhouette(parent, points, thickness, material, x = 0, y = 0, z = 0) {
  const key = 'hero-poly:' + JSON.stringify([points, thickness]);
  const geometry = geo(key, () => {
    const shape = new THREE.Shape();
    points.forEach(([a, b], i) => (i ? shape.lineTo(a, b) : shape.moveTo(a, b)));
    shape.closePath();
    const g = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, curveSegments: 1 });
    g.rotateX(Math.PI / 2);
    g.translate(0, thickness / 2, 0);
    g.computeVertexNormals();
    return g;
  });
  return P(geometry, material, x, y, z, parent);
}

function spike(parent, material, from, to, radius) {
  const a = new THREE.Vector3(...from),
    b = new THREE.Vector3(...to),
    v = b.clone().sub(a);
  const m = P(
    cone(radius, v.length(), 5),
    material,
    ...a.clone().add(b).multiplyScalar(0.5).toArray(),
    parent
  );
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize());
  return m;
}

function band(parent, material, x, y, z, radius, height = 5) {
  return P(cyl(radius, radius, height, 8), material, x, y, z, parent);
}

function heroBase(team, p) {
  const g = new THREE.Group(),
    u = g.userData,
    b = new THREE.Group();
  g.add(b);
  u.body = b;
  baseDisc(g, p.width, team, true);
  const spread = p.spread || 27,
    hip = p.hip || 88,
    lr = p.legRadius || 20;
  u.legL = leg(b, 0, hip, -spread, lr, hip, p.legs, p.boots, p.boots);
  u.legR = leg(b, 0, hip, spread, lr, hip, p.legs, p.boots, p.boots);
  P(cyl(p.waist, p.waist + 5, 24, 8), p.dark, 0, 100, 0, b);
  P(cyl(p.chest, p.waist, 86, 8), p.torso, 0, 157, 0, b).scale.x = 0.78;
  band(b, p.trim, 0, 108, 0, p.waist + 5, 9);
  facet(b, p.trim, p.waist * 0.85, 108, 0, 7, 12, 15);
  const shoulder = p.shoulder || p.chest + 9,
    ar = p.armRadius || 16;
  u.aL = arm(b, 0, 194, -shoulder, ar, p.armLength || 92, p.arms || p.torso, p.gloves || p.dark);
  u.aR = arm(b, 0, 194, shoulder, ar, p.armLength || 92, p.arms || p.torso, p.gloves || p.dark);
  for (const A of [u.aL, u.aR]) {
    P(cyl(ar + 3, ar, 29, 7), p.gloves || p.dark, 0, -24, 0, A.f);
    band(A.f, p.trim, 0, -10, 0, ar + 3, 4);
  }
  for (const L of [u.legL, u.legR]) {
    facet(L.userData.k, p.trim, lr * 0.7, 0, 0, 9, 14, lr * 0.9);
    P(box(6, 26, lr), p.dark, lr * 0.7, -19, 0, L.userData.k);
  }
  return g;
}

function shoulders(b, mat, edge, width = 72, size = 34, spiked = false) {
  for (const s of [-1, 1]) {
    facet(b, mat, -2, 198, s * width, size, size * 0.58, size * 1.15);
    facet(b, edge, 2, 189, s * (width + 14), size * 0.87, size * 0.25, size * 0.88);
    if (spiked) {
      for (let i = 0; i < 3; i++) {
        spike(
          b,
          edge,
          [-15 + i * 15, 211, s * (width + 6)],
          [-22 + i * 18, 241 + (i === 1 ? 12 : 0), s * (width + 25)],
          7
        );
      }
    }
  }
}

function clothTail(u, mat, width = 74, length = 120, top = 202) {
  u.cape = [];
  let parent = u.body;
  for (let i = 0; i < 4; i++) {
    const section = new THREE.Group();
    section.position.set(i ? 0 : -36, i ? -length / 4 : top, 0);
    parent.add(section);
    P(cyl(width * 0.5, width * 0.54, length / 4, 4), mat, 0, -length / 8, 0, section).scale.set(0.09, 1, 1);
    u.cape.push(section);
    parent = section;
  }
}

function humanHead(b, skin, hair, { beard = false, short = false } = {}) {
  P(cyl(12, 16, 18, 7), skin, 6, 214, 0, b);
  facet(b, skin, 8, 239, 0, 23, 29, 23);
  facet(b, hair, -3, 251, 0, 24, 19, 25);
  P(box(8, 7, 32), hair, 24, 255, 0, b).rotation.z = -0.25;
  P(box(7, 9, 7), skin, 31, 237, 0, b);
  for (const s of [-1, 1]) {
    P(box(3, 3, 6), hm(0x20212b), 29, 245, s * 10, b);
  }
  if (beard) {
    facet(b, hair, 24, 222, 0, 13, 15, 18);
  }
  if (!short) {
    for (const s of [-1, 1]) {
      facet(b, hair, -11, 228, s * 19, 13, 24, 10);
    }
  }
}

function weapon(u, handle, trim, length = 280) {
  const w = new THREE.Group();
  w.position.set(26, 128, 54);
  u.body.add(w);
  u.wp = w;
  P(cyl(6, 6, length, 8), handle, length / 2 - 65, 0, 0, w).rotation.z = Math.PI / 2;
  for (const x of [-48, -20, 8]) {
    const m = band(w, trim, x, 0, 0, 7, 5);
    m.rotation.z = Math.PI / 2;
  }
  facet(w, trim, -70, 0, 0, 12, 12, 12);
  return w;
}
