'use strict';
// Renderer setup, resize, reset and screen/world projection.

function initRender() {
  renderer = new THREE.WebGLRenderer({ canvas: $('gl'), antialias: true });
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1a2f2a);
  scene.fog = new THREE.Fog(0x1f3a33, 5600, 11500);
  camera = new THREE.PerspectiveCamera(40, 16 / 9, 50, 14000);
  scene.add(new THREE.HemisphereLight(0xd8ecff, 0x55613a, 0.95));
  const rim = new THREE.DirectionalLight(0x9cc8ff, 0.28);
  rim.position.set(-3000, 2200, -2600);
  scene.add(rim); // 冷色补光，勾出轮廓
  const sun = (V.sun = new THREE.DirectionalLight(0xffe4b8, 1.0));
  scene.add(sun, sun.target);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -2700;
  sc.right = 2700;
  sc.top = 2300;
  sc.bottom = -2300;
  sc.near = 200;
  sc.far = 6500;
  sc.updateProjectionMatrix();
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 3;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  buildEnv();
  dyn = new THREE.Group();
  scene.add(dyn);
  V.click = P(
    geo('uring', () => flat(new THREE.RingGeometry(0.84, 1, 40))),
    basic(0x7dff9a, 0),
    0,
    7,
    0,
    scene
  );
  V.hoverRing = P(GEO.uring, basic(0xff4d4d, 0.95), 0, 8, 0, scene);
  V.hoverRing.visible = false;
  V.aaRing = P(
    geo('uring2', () => flat(new THREE.RingGeometry(0.985, 1, 96))),
    basic(0xffffff, 0.35),
    0,
    6,
    0,
    scene
  );
  V.aaRing.visible = false;
  ov = $('ov');
  octx = ov.getContext('2d');
  resize();
}

function resize() {
  const W = window.innerWidth || 1280,
    H = window.innerHeight || 720,
    sc = Math.min(W / 1280, H / 720); // 固定 16:9，等比缩放，四周留黑边
  V.w = 1280;
  V.h = 720;
  V.scale = sc;
  $('stage').style.transform =
    'translate(' +
    Math.round((W - 1280 * sc) / 2) +
    'px,' +
    Math.round((H - 720 * sc) / 2) +
    'px) scale(' +
    sc +
    ')';
  const pr = Math.min(2.5, (window.devicePixelRatio || 1) * sc);
  V.dpr = V.q === 'low' ? Math.min(pr, sc) : pr;
  renderer.setPixelRatio(V.dpr);
  renderer.setSize(1280, 720, false);
  camera.aspect = 16 / 9;
  camera.updateProjectionMatrix();
  ov.width = Math.round(1280 * V.dpr);
  ov.height = Math.round(720 * V.dpr);
}

function resetRender() {
  while (dyn.children.length) {
    dyn.remove(dyn.children[0]);
  }
  for (const f of V.fx) {
    scene.remove(f.m);
  }
  V.fx = [];
  for (const t of V.tele) {
    scene.remove(t.m);
  }
  V.tele = [];
  V.cam.x = FOUNT[0].x;
  V.cam.z = FOUNT[0].y;
  V.cam.lock = true;
}

const _v = new THREE.Vector3(),
  _ray = new THREE.Raycaster(),
  _plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0),
  _v2 = new THREE.Vector2();

function proj(x, h, y) {
  _v.set(x, h, y).project(camera);
  return { x: ((_v.x + 1) / 2) * V.w, y: ((1 - _v.y) / 2) * V.h, ok: _v.z < 1 };
}

function updMouseWorld() {
  _v2.set(V.mouse.nx, V.mouse.ny);
  _ray.setFromCamera(_v2, camera);
  if (_ray.ray.intersectPlane(_plane, _v)) {
    V.mouse.wx = _v.x;
    V.mouse.wy = _v.z;
  }
}
