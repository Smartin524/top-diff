const heroClips = {
  aatrox: {
    idle: 'Sheathe_Idle',
    run: 'Sheathe_Run_Slow',
    ready: 'Idle1',
    combatRun: 'Run_Base',
    attack: ['Attack2', 'Attack3'],
    recall: 'Recall_Default',
    skills: [['BlockCountToIdle', 'aatrox_ground_q2', 'Poppy_R_Mis_Atomic'], null, 'Spell3', 'Spell4']
  },
  garen: {
    idle: 'Idle1_Base',
    run: 'Run_Base',
    attack: ['Attack1', 'Attack2'],
    recall: 'Recall_Base',
    skills: [null, null, null, 'Spell4_Base']
  },
  darius: {
    idle: 'Idle1',
    run: 'Run',
    attack: ['Attack1', 'Attack2'],
    recall: 'Recall',
    skills: ['Spell1', null, 'Spell3', 'Spell4']
  },
  renekton: {
    idle: 'Idle1',
    run: 'Run',
    attack: ['Attack1', 'Attack2'],
    recall: 'Channel',
    skills: ['Spell1', null, 'Spell3', 'Spell4']
  },
  mordekaiser: {
    idle: 'Idle.anm',
    ready: 'Battle_Idle',
    run: 'Walk',
    attack: ['AutoAttack1.anm', 'Attack2'],
    recall: 'recall.anm',
    skills: ['Spell1', 'Spell2_Intro.anm', 'Spell3_Cast.anm', 'Spell4']
  },
  jax: {
    idle: 'Idle1_Base',
    run: 'Run_Base',
    attack: ['Attack_1.anm', 'Attack_2.anm'],
    recall: 'Recall',
    skills: ['Spell1', null, 'Spell3_B_Idle.anm', 'Spell4']
  },
  fiora: {
    idle: 'Fiora_Idle1.anm',
    run: 'RunWalk',
    attack: ['Attack1', 'Attack2'],
    recall: 'Channel',
    skills: ['Spell1', 'Spell2', null, null]
  },
  sett: {
    idle: 'Idle_Base',
    ready: 'IdleReady',
    run: 'Run_Base',
    attack: ['Attack1_Start', 'Attack2_Start'],
    recall: 'Recall',
    skills: [null, 'Sett_spell2.anm', 'Spell3_Both', 'Spell4_Grab']
  },
  tryndamere: {
    idle: 'Idle1',
    run: 'Run',
    attack: ['Attack1', 'Attack2'],
    recall: 'Recall',
    skills: ['Spell1', 'Spell2', 'Spell3', 'Spell4']
  }
};

function livePose(e, rig) {
  const set = heroClips[e.kind],
    moving = e.moving,
    t = G.t;
  if (!e.alive) {
    return { name: 'Death', once: true };
  }
  if (e.recall > 0) {
    const elapsed = 8 - e.recall;
    if (['renekton', 'fiora'].includes(e.kind)) {
      return elapsed < 0.6 ? { name: 'Channel_Wndup', phase: elapsed / 0.6 } : { name: 'Channel' };
    }
    return { name: set.recall, phase: clamp(elapsed / 8, 0, 1) };
  }
  if (e.stun > 0 && rig.clips.has('Stunned')) {
    return { name: 'Stunned' };
  }
  const cast = e._motionCast;
  const attacking = e.wind > 0 || e.swing > 0;
  const instantBuff = e.kind === 'tryndamere' && (cast?.i === 0 || cast?.i === 3);
  if (cast && t >= cast.start && t - cast.start < cast.duration && !(attacking && instantBuff)) {
    const elapsed = t - cast.start,
      i = cast.i;
    let name = set.skills[i];
    if (e.kind === 'aatrox' && i === 0) {
      name = e.we > 0 ? ['Q1_Ult', 'Q2_Ult', 'Q3_Ult'][cast.stage] : name[cast.stage];
    }
    if (e.kind === 'jax' && i === 2 && e.ce > 0) {
      return { name: moving ? 'Spell3_Run' : 'Spell3_Idle' };
    }
    if (e.kind === 'mordekaiser' && i === 1 && !(e.w2 > 0)) {
      name = 'Spell2_Consume_Shield.anm';
    }
    if (e.kind === 'sett' && i === 1 && e.shield > e.maxHp * 0.35) {
      name = 'Spell2_Strong';
    }
    if (e.kind === 'sett' && i === 3) {
      if (elapsed < 0.18) {
        return { name: 'Spell4_Grab', phase: elapsed / 0.18 };
      }
      if (elapsed < cast.duration * 0.68) {
        return { name: 'Spell4_Dash', phase: (elapsed - 0.18) / (cast.duration * 0.68 - 0.18) };
      }
      return { name: 'Spell4_PowerBomb', phase: (elapsed / cast.duration - 0.68) / 0.32 };
    }
    // Darius Q: the sampled clip is only the spin, so hold the cocked axe through the
    // windup and play one full revolution around the real damage frame.
    if (e.kind === 'darius' && i === 0 && cast.hit > 0) {
      const spinStart = cast.hit - 0.24,
        spinEnd = cast.hit + 0.12;
      const phase =
        elapsed < spinStart
          ? 1
          : elapsed < spinEnd
            ? 0.11 + (0.89 * (elapsed - spinStart)) / (spinEnd - spinStart)
            : 1;
      return { name, phase };
    }
    if (name) {
      let phase = elapsed / cast.duration;
      // Keep the strike inside the game's actual damage window despite shorter casts.
      if (cast.hit > 0 && cast.hit < cast.duration) {
        const contact = e.kind === 'aatrox' && i === 0 ? [0.85, 0.65, 0.62][cast.stage] : 0.55;
        phase =
          elapsed < cast.hit
            ? (contact * elapsed) / cast.hit
            : contact + ((1 - contact) * (elapsed - cast.hit)) / (cast.duration - cast.hit);
      }
      return { name, phase };
    }
  }
  if (e.kind === 'garen' && e.ge > 0) {
    return { name: 'Spell3_0', phase: 1 - e.ge / GAREN.duration };
  }
  if (e.wind > 0 || e.swing > 0) {
    const winding = e.wind > 0,
      info = e._motionAttack || {};
    const emp = winding ? e.gq > 0 || e.wBuff > 0 || e.jw > 0 || e.fe > 0 : info.emp;
    const variant = winding ? !!e.alt : !e.alt;
    let name = set.attack[Number(variant)];
    if (e.kind === 'garen' && emp) {
      name = 'Spell1';
    }
    if (e.kind === 'darius' && emp) {
      name = 'Spell2';
    }
    if (e.kind === 'renekton' && (emp || (e.swingN > 1 && !winding))) {
      name = e.wEmp || e.swingN === 3 ? 'Spell2U' : 'Spell2';
    }
    if (e.kind === 'jax' && emp) {
      name = 'Spell2';
    }
    if (e.kind === 'aatrox') {
      if (e.we > 0) {
        name = variant ? 'Attack2_Ult' : 'Attack1_Ult';
      }
      if (winding ? e.pasT <= 0 : info.passive) {
        name = 'Passive_Attack';
      }
    }
    if (e.kind === 'sett') {
      const hand = winding ? e.settRight : info.right;
      if (winding) {
        rig.settEmpowered = e.sq > 0;
      }
      if (winding ? e.sq > 0 : rig.settEmpowered) {
        return {
          name: hand ? 'Spell1_B' : 'Spell1_A',
          phase: winding ? 0.45 * (1 - e.wind / e.windD) : 0.45 + 0.55 * (1 - e.swing / e.swingD)
        };
      }
      name = 'Attack' + (hand ? 2 : 1) + (winding ? '_Start' : '_Hit');
      return { name, phase: winding ? 1 - e.wind / e.windD : 1 - e.swing / e.swingD };
    }
    if (e.kind === 'tryndamere' && e.critA) {
      name = 'Crit';
    }
    const contact = e.kind === 'garen' && emp ? 0.34 : 0.45;
    return {
      name,
      phase: winding ? contact * (1 - e.wind / e.windD) : contact + (1 - contact) * (1 - e.swing / e.swingD)
    };
  }
  const foe = enemyHero(e),
    near = foe?.alive && foe.seen && dist(e, foe) < 850;
  if (near) {
    rig.lastThreat = t;
  }
  const ready = t - (rig.lastThreat ?? -Infinity) < 1.25 || (e.lastCombat >= 0 && t - e.lastCombat < 3);
  if (e.kind === 'aatrox' && ready && !(e.we > 0)) {
    return { name: moving ? 'High_guard_run' : 'High_guard' };
  }
  if (e.kind === 'aatrox' && e.we > 0) {
    return { name: moving ? 'Run_Ult' : 'Idle_Ult_Base' };
  }

  if (e.kind === 'garen' && e.gq > 0) {
    return { name: moving ? 'Run_Spell1' : 'Standing_Q' };
  }
  if (e.kind === 'darius' && e.wBuff > 0) {
    return { name: moving ? 'Spell2_Run' : 'Spell2_Idle' };
  }
  if (e.kind === 'mordekaiser' && e.w2 > 0) {
    return { name: moving ? 'Spell2_Walk' : 'Spell2_Idle' };
  }
  if (e.kind === 'jax' && e.ce > 0) {
    return { name: moving ? 'Spell3_Run' : 'Spell3_Idle' };
  }
  if (e.kind === 'sett' && moving && e.sqMove > 0) {
    return { name: 'Run_Haste' };
  }
  return { name: moving ? (ready && set.combatRun) || set.run : (ready && set.ready) || set.idle };
}

function swordTransition(pose, rig) {
  const high = pose.name.startsWith('High_guard');
  const sheathed = pose.name === 'Sheathe_Idle' || pose.name === 'Sheathe_Run_Slow';
  if (!high && !sheathed) {
    if (rig.drawn === false) {
      rig.quickDraw = G.t; // attacking/casting/recalling straight from the sheath
    }
    rig.drawn = true;
    rig.swordChange = null;
    return pose;
  }
  if (rig.drawn !== undefined && rig.drawn !== high) {
    rig.swordChange = G.t;
  }
  rig.drawn = high;
  if (rig.swordChange != null) {
    const phase = (G.t - rig.swordChange) / 0.46;
    if (phase < 1) {
      return { name: high ? 'idle_in_Base' : 'Sheathe', phase };
    }
    rig.swordChange = null;
  }
  return pose;
}

// Samples store eleven unit directions per frame, in actor space (+X forward).
// Bone lengths, meshes, materials and weapon sockets belong to the local rig.
const poseCache = new Map();
// Ease a unit direction toward a target along the sphere (a fraction k of the remaining angle).
// Linear blending flips a limb or weapon through itself when the two directions are nearly
// opposite, which shows up as a one-frame teleport between clips.
const turnAxis = new THREE.Vector3();
function turnToward(cur, target, k) {
  const dot = clamp(cur.dot(target), -1, 1);
  if (k >= 1 || dot > 0.99999) {
    cur.copy(target);
    return;
  }
  turnAxis.crossVectors(cur, target);
  if (turnAxis.lengthSq() < 1e-8) {
    turnAxis.set(0, 1, 0).cross(cur);
    if (turnAxis.lengthSq() < 1e-8) {
      turnAxis.set(1, 0, 0);
    }
  }
  cur.applyAxisAngle(turnAxis.normalize(), Math.acos(dot) * k).normalize();
}
const DARIUS_AXE_FORWARD = {
  Idle1: [0.85, -0.05, -0.25],
  Spell2_Idle: [0.85, -0.05, -0.25],
  Run: [0.8, 0.1, -0.3],
  Spell2_Run: [0.8, 0.1, -0.3]
};
// Idle loops whose source sway reads as jitter on these chunky bodies: play slower
// (rate) and pull each joint part of the way toward its average direction (calm).
const CLIP_TUNE = { 'tryndamere/Idle1': { rate: 0.55, calm: 0.5 } };
const meanCache = new Map();
function clipMean(key, bytes) {
  if (meanCache.has(key)) {
    return meanCache.get(key);
  }
  const n = bytes.length / 33,
    out = Array.from({ length: 11 }, () => new THREE.Vector3()),
    v = new THREE.Vector3();
  for (let f = 0; f < n; f++) {
    for (let j = 0; j < 11; j++) {
      const a = f * 33 + j * 3;
      out[j].add(v.set(bytes[a] - 128, bytes[a + 1] - 128, bytes[a + 2] - 128).normalize());
    }
  }
  out.forEach(q => q.normalize());
  meanCache.set(key, out);
  return out;
}
const boneDown = new THREE.Vector3(0, -1, 0);
const bladeAxis = new THREE.Vector3(1, 0, 0);
function samplePose(e, u) {
  const library = POSE_SAMPLES[e.kind];
  const rig = (u.motionRig ||= {
    clips: new Set(Object.keys(library)),
    directions: Array.from({ length: 11 }, () => new THREE.Vector3()),
    sample: new THREE.Vector3()
  });
  let pose = livePose(e, rig);
  if (e.kind === 'aatrox') {
    pose = swordTransition(pose, rig);
  }
  const key = library[pose.name] ? pose.name : heroClips[e.kind].idle;
  const [duration, encoded] = library[key];
  const cacheKey = e.kind + '/' + key;
  if (!poseCache.has(cacheKey)) {
    poseCache.set(
      cacheKey,
      Uint8Array.from(atob(encoded), c => c.charCodeAt(0))
    );
  }
  const bytes = poseCache.get(cacheKey);
  if (rig.key !== key) {
    rig.start = G.t;
    rig.key = key;
  }
  const tune = CLIP_TUNE[cacheKey],
    loop = duration / (tune?.rate || 1);
  const phase = pose.phase ?? ((G.t - rig.start) % loop) / loop;
  const frame = clamp(phase, 0, 1) * (bytes.length / 33 - 1);
  const a = Math.floor(frame) * 33,
    b = Math.min(a + 33, bytes.length - 33);
  const mix = frame - Math.floor(frame);
  // Recall poses are slow and far from combat poses: ease into them over ~0.3 s instead of ~0.1 s.
  const rate = e.recall > 0 ? 9 : 35;
  const weight = rig.time === undefined ? 1 : 1 - Math.exp(-rate * clamp(G.t - rig.time, 0, 0.2));
  rig.time = G.t;
  for (let j = 0; j < 11; j++) {
    const i = j * 3,
      v = rig.sample;
    for (let k = 0; k < 3; k++) {
      v.setComponent(k, bytes[a + i + k] + (bytes[b + i + k] - bytes[a + i + k]) * mix - 128);
    }
    v.normalize();
    // Darius's sampled idle/run hold the axe head up behind his shoulder; carry it low in front.
    const carry = j === 10 && e.kind === 'darius' && DARIUS_AXE_FORWARD[key];
    if (carry) {
      v.set(...carry).normalize();
    }
    if (tune?.calm) {
      v.lerp(clipMean(cacheKey, bytes)[j], tune.calm).normalize();
    }
    turnToward(rig.directions[j], v, weight);
  }

  return rig;
}
const limbAxis = new THREE.Vector3(),
  jointInverse = new THREE.Quaternion();
function aimLimb(upper, lower, upperDirection, lowerDirection, parentInverse) {
  limbAxis.copy(upperDirection).applyQuaternion(parentInverse);
  upper.quaternion.setFromUnitVectors(boneDown, limbAxis);
  jointInverse.copy(upper.quaternion).invert();
  limbAxis.copy(lowerDirection).applyQuaternion(parentInverse).applyQuaternion(jointInverse);
  lower.quaternion.setFromUnitVectors(boneDown, limbAxis);
}
const torsoMatrix = new THREE.Matrix4(),
  torsoInverse = new THREE.Quaternion(),
  pelvisInverse = new THREE.Quaternion();
const supportFoot = new THREE.Vector3();
const forwardAxis = new THREE.Vector3(),
  chestAxis = new THREE.Vector3();
function applyLowPolyPose(e, u) {
  const rig = samplePose(e, u),
    d = rig.directions;
  pelvisInverse.copy(u.body.quaternion).invert();
  forwardAxis.crossVectors(d[9], d[8]).normalize();
  chestAxis.crossVectors(d[8], forwardAxis).normalize();
  torsoMatrix.makeBasis(forwardAxis, chestAxis, d[8]);
  u.up.quaternion.setFromRotationMatrix(torsoMatrix).premultiply(pelvisInverse);
  torsoInverse.copy(u.body.quaternion).multiply(u.up.quaternion).invert();
  for (const [side, i] of [
    ['R', 0],
    ['L', 4]
  ]) {
    const arm = u['a' + side],
      leg = u['leg' + side];
    arm.s.quaternion.identity();
    aimLimb(arm.a, arm.f, d[i], d[i + 1], torsoInverse);
    aimLimb(leg, leg.userData.k, d[i + 2], d[i + 3], pelvisInverse);
    leg.userData.an.quaternion
      .copy(u.body.quaternion)
      .multiply(leg.quaternion)
      .multiply(leg.userData.k.quaternion)
      .invert();
  }
  // Plant the lower boot on the lane while retaining the raised knee and root jumps.
  let sole = Infinity;
  for (const leg of [u.legL, u.legR]) {
    const knee = leg.userData.k,
      ankle = leg.userData.an;
    knee.updateMatrix();
    leg.updateMatrix();
    u.body.updateMatrix();
    supportFoot
      .copy(ankle.position)
      .applyMatrix4(knee.matrix)
      .applyMatrix4(leg.matrix)
      .applyMatrix4(u.body.matrix);
    sole = Math.min(sole, supportFoot.y - 9);
  }
  u.body.position.y -= sole;
  if (u.wp) {
    fitLowPolyWeapon(e, u, rig);
  }
}
const weaponDir = new THREE.Vector3(),
  gripCentre = new THREE.Vector3(),
  backGrip = new THREE.Vector3();
const sheathQuat = new THREE.Quaternion(),
  drawnQuat = new THREE.Quaternion();
const basisY = new THREE.Vector3(),
  basisZ = new THREE.Vector3(),
  basisM = new THREE.Matrix4();
// Weapon +X along dir, weapon +Y as close to yHint as possible (fixes the roll around the shaft).
function orientWeapon(q, dir, yHint) {
  basisY.copy(yHint).addScaledVector(dir, -yHint.dot(dir));
  if (basisY.lengthSq() < 1e-6) {
    basisY.set(0, 1, 0).addScaledVector(dir, -dir.y);
  }
  basisY.normalize();
  basisZ.crossVectors(dir, basisY);
  return q.setFromRotationMatrix(basisM.makeBasis(dir, basisY, basisZ));
}
// Darius's axe edge lies along weapon -Z. Lead swings with the edge (tip velocity in actor
// space) and face it forward when the axe is still, so it is never held back-to-front.
const edgeTarget = new THREE.Vector3(),
  edgeLocal = new THREE.Vector3();
function orientAxeEdge(rig, wp) {
  const dir = rig.directions[10],
    dt = G.t - (rig.edgeT ?? G.t);
  rig.prevDir ||= dir.clone();
  rig.edge ||= new THREE.Vector3(1, 0, 0);
  if (dt > 0) {
    edgeTarget.copy(dir).sub(rig.prevDir);
    if (edgeTarget.length() / dt < 3) {
      edgeTarget.set(1, -1, 0).normalize(); // still: edge forward when upright, down when level
    }
    edgeTarget.addScaledVector(dir, -edgeTarget.dot(dir));
    if (edgeTarget.lengthSq() > 1e-6) {
      rig.edge.lerp(edgeTarget.normalize(), 1 - Math.exp(-18 * dt)).normalize();
    }
  }
  rig.prevDir.copy(dir);
  rig.edgeT = G.t;
  // Edge is -Z, so +Y = dir x edge. Both vectors move into the torso frame used by the weapon.
  edgeLocal.copy(rig.edge).applyQuaternion(torsoInverse);
  orientWeapon(wp.quaternion, weaponDir, basisZ.crossVectors(weaponDir, edgeLocal).clone());
}
function placeLowPolyWeapon(e, u, rig) {
  const name = rig.key,
    wp = u.wp;
  weaponDir.copy(rig.directions[10]).applyQuaternion(torsoInverse).normalize();
  wp.position.copy(handPos(u));
  let left,
    right = 0;
  if (e.kind === 'aatrox') {
    const high = name.startsWith('High_guard');
    const sheathed = name === 'Sheathe_Idle' || name === 'Sheathe_Run_Slow';
    const drawing = name === 'idle_in_Base',
      stowing = name === 'Sheathe';
    if (high || sheathed || drawing || stowing) {
      const progress = clamp((G.t - (rig.swordChange ?? G.t)) / 0.46, 0, 1);
      const drawn = high ? 1 : sheathed ? 0 : drawing ? progress : 1 - progress;
      // Sheathed: hilt over the right shoulder, blade diagonal across the back, flat side out.
      backGrip.set(-46, 262 - u.W, 26);
      gripCentre.set(9, 274 - u.W, 0);
      wp.position.copy(backGrip).lerp(gripCentre, drawn);
      weaponDir.set(-0.06, -0.86, -0.5).normalize();
      orientWeapon(sheathQuat, weaponDir, limbAxis.set(-1, 0, 0));
      drawnQuat.setFromUnitVectors(bladeAxis, limbAxis.set(-0.88, 0.42, 0.18).normalize());
      wp.quaternion.copy(sheathQuat).slerp(drawnQuat, drawn);
      if (drawn > 0.3) {
        solveWeaponHand(u.aR, wp, 0, 1);
      }
      if (drawn > 0.7) {
        solveWeaponHand(u.aL, wp, -37, -1);
      }
      return;
    }
  }
  if (e.kind === 'garen' && ['Standing_Q', 'Run_Spell1', 'Spell1'].includes(name)) {
    left = -48;
  }
  if (e.kind === 'jax' && !(e.ce > 0)) {
    left = 0;
    right = 64;
  }
  if (
    ['aatrox', 'mordekaiser', 'darius'].includes(e.kind) &&
    e._motionCast &&
    G.t - e._motionCast.start < e._motionCast.duration
  ) {
    left = -36;
  }
  if (e.kind === 'darius') {
    orientAxeEdge(rig, wp);
  } else {
    wp.quaternion.setFromUnitVectors(bladeAxis, weaponDir);
  }
  if (left === undefined) {
    return;
  }
  // Keep both hilt sockets reachable on the shorter, wider low-poly bodies.
  gripCentre.copy(wp.position);
  const arm = u.aL;
  arm.s.updateMatrix();
  arm.a.updateMatrix();
  arm.f.updateMatrix();
  limbAxis
    .set(0, -arm.h - arm.handOffset, 0)
    .applyMatrix4(arm.f.matrix)
    .applyMatrix4(arm.a.matrix)
    .applyMatrix4(arm.s.matrix);
  gripCentre.lerp(limbAxis, 0.5);
  if (name === 'Standing_Q' || name === 'Run_Spell1') {
    gripCentre.set(33, 229 - u.W, 0);
  }
  wp.position.copy(gripCentre).addScaledVector(weaponDir, -(right + left) * 0.5 * wp.scale.x);
  solveWeaponHand(u.aR, wp, right, 1);
  solveWeaponHand(u.aL, wp, left, -1);
}

function fitLowPolyWeapon(e, u, rig) {
  placeLowPolyWeapon(e, u, rig);
  // Aatrox drawing straight from the sheath: slide the sword from his back to his hands (0.2 s).
  if (e.kind === 'aatrox' && rig.quickDraw != null && !SHEATH_POSES.has(rig.key)) {
    const k = motionEase((G.t - rig.quickDraw) / 0.2);
    if (k < 1) {
      backGrip.set(-46, 262 - u.W, 26);
      u.wp.position.lerpVectors(backGrip, u.wp.position, k);
      orientWeapon(sheathQuat, weaponDir.set(-0.06, -0.86, -0.5).normalize(), limbAxis.set(-1, 0, 0));
      u.wp.quaternion.copy(sheathQuat.slerp(u.wp.quaternion, k));
      solveWeaponHand(u.aR, u.wp, 0, 1);
    } else {
      rig.quickDraw = null;
    }
  }
  keepWeaponAboveFloor(e, u);
}
const SHEATH_POSES = new Set([
  'High_guard',
  'High_guard_run',
  'Sheathe_Idle',
  'Sheathe_Run_Slow',
  'idle_in_Base',
  'Sheathe'
]);

// Sampled clips sometimes push a weapon tip through the floor (the rig's feet are planted on a
// shorter body). Swing the weapon up around its grip until the tip rests on the floor.
const FLOOR_Y = 6;
const floorTip = new THREE.Vector3(),
  floorRoot = new THREE.Vector3(),
  floorDir = new THREE.Vector3(),
  floorNew = new THREE.Vector3(),
  floorQ = new THREE.Quaternion(),
  floorQm = new THREE.Quaternion(),
  floorQup = new THREE.Quaternion();
function keepWeaponAboveFloor(e, u) {
  const wp = u.wp,
    m = u.body.parent,
    L = TRAIL_TIPS[e.kind];
  if (!m || !L) {
    return;
  }
  m.updateWorldMatrix(true, true);
  m.worldToLocal(wp.localToWorld(floorTip.set(L, 0, 0)));
  m.worldToLocal(wp.localToWorld(floorRoot.set(0, 0, 0)));
  if (floorTip.y >= FLOOR_Y || floorRoot.y <= FLOOR_Y) {
    return;
  }
  const len = floorTip.distanceTo(floorRoot);
  floorDir.subVectors(floorTip, floorRoot).normalize();
  const ny = (FLOOR_Y - floorRoot.y) / len,
    flat = Math.hypot(floorDir.x, floorDir.z) || 1,
    keep = Math.sqrt(Math.max(0, 1 - ny * ny));
  floorNew.set((floorDir.x / flat) * keep, ny, (floorDir.z / flat) * keep);
  // Rotation in model space, re-expressed in the weapon parent's (torso) space.
  floorQ.setFromUnitVectors(floorDir, floorNew);
  m.getWorldQuaternion(floorQm);
  wp.parent.getWorldQuaternion(floorQup);
  floorQ.premultiply(floorQm).multiply(floorQm.clone().invert());
  floorQ.premultiply(floorQup.clone().invert()).multiply(floorQup);
  wp.quaternion.premultiply(floorQ);
}
