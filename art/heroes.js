'use strict';

// Entries are registered by the individual, offline asset scripts. Only the two
// champions on the field need their skeletons, clips and textures decoded.
const HeroAssets = new Map();
const loadedHeroes = new Map();
const heroClips = {
  blade: {
    idle: 'Sheathe_Idle',
    run: 'Sheathe_Run_Slow',
    ready: 'Idle1',
    combatRun: 'Run_Base',
    attack: ['Attack2', 'Attack3'],
    recall: 'Recall_Default',
    skills: [
      ['BlockCountToIdle', 'aatrox_ground_q2', 'Poppy_R_Mis_Atomic'],
      null,
      'Spell3',
      'Spell4'
    ]
  },
  garen: {
    idle: 'Idle1_Base',
    run: 'Run_Base',
    attack: ['Attack1', 'Attack2'],
    recall: 'Recall_Base',
    skills: [null, null, null, 'Spell4_Base']
  },
  bleed: {
    idle: 'Idle1',
    run: 'Run',
    attack: ['Attack1', 'Attack2'],
    recall: 'Recall',
    skills: ['Spell1', null, 'Spell3', 'Spell4']
  },
  rage: {
    idle: 'Idle1',
    run: 'Run',
    attack: ['Attack1', 'Attack2'],
    recall: 'Channel',
    skills: ['Spell1', null, 'Spell3', 'Spell4']
  },
  iron: {
    idle: 'Idle.anm',
    ready: 'Battle_Idle',
    run: 'Walk',
    attack: ['AutoAttack1.anm', 'Attack2'],
    recall: 'recall.anm',
    skills: ['Spell1', 'Spell2_Intro.anm', 'Spell3_Cast.anm', 'Spell4']
  },
  wm: {
    idle: 'Idle1_Base',
    run: 'Run_Base',
    attack: ['Attack_1.anm', 'Attack_2.anm'],
    recall: 'Recall',
    skills: ['Spell1', null, 'Spell3_B_Idle.anm', 'Spell4']
  },
  duel: {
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
  tryn: {
    idle: 'Idle1',
    run: 'Run',
    attack: ['Attack1', 'Attack2'],
    recall: 'Recall',
    skills: ['Spell1', 'Spell2', 'Spell3', 'Spell4']
  }
};

async function decodeHero(kind) {
  const bytes = Uint8Array.from(atob(HeroAssets.get(kind)), (c) => c.charCodeAt(0));
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  const glb = await new Response(stream).arrayBuffer();
  const asset = await new Promise((ok, fail) =>
    new THREE.GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parse(glb, '', ok, fail)
  );
  const scene = asset.scene;
  const clips = new Map(asset.animations.map((clip) => [clip.name, clip]));
  if (kind === 'garen')
    clips.set('Standing_Q', carryClip(scene, clips, 'Standing_Q', 'Idle1_Base', 'Run_Spell1', 0.5));
  if (kind === 'blade') {
    clips.set(
      'High_guard',
      carryClip(scene, clips, 'High_guard', 'Idle1', 'BlockCountToIdle', 0.32)
    );
    clips.set(
      'High_guard_run',
      carryClip(scene, clips, 'High_guard_run', 'Run_Base', 'BlockCountToIdle', 0.32)
    );
  }
  return { scene, clips };
}

// Keep the authored legs, spine and breathing. The detached weapon bones are
// siblings of the body root, so copy their pose in chest space, then bake them
// back into skeleton space as the idle or run cycle moves the chest.
function carryClip(scene, clips, name, gaitName, sourceName, fraction) {
  const gait = clips.get(gaitName),
    source = clips.get(sourceName);
  const actor = THREE.SkeletonUtils.clone(scene);
  const arms = new Set();
  for (const shoulder of ['L_Clavicle', 'R_Clavicle']) {
    actor.getObjectByName(shoulder).traverse((bone) => arms.add(bone.name));
  }
  const weapon = actor.getObjectByName('Weapon');
  weapon.traverse((bone) => arms.add(bone.name));
  const chest = actor.getObjectByName('Spine3'),
    mix = new THREE.AnimationMixer(actor);
  const src = mix.clipAction(source).play();
  src.time = source.duration * fraction;
  mix.update(0);
  actor.updateMatrixWorld(true);
  const offset = chest.matrixWorld.clone().invert().multiply(weapon.matrixWorld);
  const nodeName = (track) => THREE.PropertyBinding.parseTrackName(track.name).nodeName;
  const tracks = gait.tracks.filter((track) => !arms.has(nodeName(track)));
  for (const track of source.tracks) {
    if (!arms.has(nodeName(track)) || nodeName(track) === 'Weapon') continue;
    const sample = track.createInterpolant().evaluate(source.duration * fraction);
    tracks.push(new track.constructor(track.name, [0], Array.from(sample)));
  }
  src.stop();
  const walk = mix.clipAction(gait).play(),
    frames = Math.max(2, Math.ceil(gait.duration * 24));
  const times = [],
    positions = [],
    rotations = [],
    scales = [];
  const transform = new THREE.Matrix4(),
    pos = new THREE.Vector3(),
    rot = new THREE.Quaternion(),
    scale = new THREE.Vector3();
  const previous = new THREE.Quaternion();
  for (let i = 0; i <= frames; i++) {
    walk.time = (gait.duration * i) / frames;
    mix.update(0);
    actor.updateMatrixWorld(true);
    transform.copy(weapon.parent.matrixWorld).invert().multiply(chest.matrixWorld).multiply(offset);
    transform.decompose(pos, rot, scale);
    if (i && previous.dot(rot) < 0) rot.set(-rot.x, -rot.y, -rot.z, -rot.w);
    previous.copy(rot);
    times.push(walk.time);
    positions.push(...pos.toArray());
    rotations.push(...rot.toArray());
    scales.push(...scale.toArray());
  }
  // LoopRepeat wraps the final sample to frame zero; retain the end timestamp.
  times[times.length - 1] = gait.duration;
  tracks.push(
    new THREE.VectorKeyframeTrack('Weapon.position', times, positions),
    new THREE.QuaternionKeyframeTrack('Weapon.quaternion', times, rotations),
    new THREE.VectorKeyframeTrack('Weapon.scale', times, scales)
  );
  mix.stopAllAction();
  mix.uncacheRoot(actor);
  return new THREE.AnimationClip(name, gait.duration, tracks);
}

function attachChampion(entity, group) {
  const kind = entity.kind;
  if (!loadedHeroes.has(kind)) loadedHeroes.set(kind, decodeHero(kind));
  loadedHeroes
    .get(kind)
    .then((asset) => {
      if (entity._m !== group || !group.parent) return;
      const scene = THREE.SkeletonUtils.clone(asset.scene);
      const mixer = new THREE.AnimationMixer(scene);
      const clips = asset.clips;
      const materials = [];
      scene.traverse((node) => {
        if (!node.isMesh) return;
        node.material = node.material.clone();
        // The terrain renderer writes display colors directly. Preserve the painted
        // albedo in that same output space without changing the rest of the map.
        if (node.material.map && renderer.outputEncoding === THREE.LinearEncoding)
          node.material.map.encoding = THREE.LinearEncoding;
        materials.push({
          mat: node.material,
          color: node.material.color.clone(),
          alpha: node.material.transparent
        });
        node.castShadow = true;
        node.frustumCulled = false;
      });
      const idle = mixer.clipAction(clips.get(heroClips[kind].idle));
      idle.play();
      mixer.update(0);
      scene.updateMatrixWorld(true);
      const head = scene.getObjectByName('Head') || scene.getObjectByName('head');
      const stature = {
        blade: 237,
        garen: 215,
        bleed: 224,
        rage: 190,
        iron: 241,
        wm: 197,
        duel: 200,
        sett: 216,
        tryn: 216
      };
      scene.scale.multiplyScalar(stature[kind] / head.getWorldPosition(new THREE.Vector3()).y);
      scene.rotation.y = Math.PI / 2;
      group.userData.body.visible = false;
      for (const entry of group.userData.flash || []) entry.m.dispose();
      group.userData.flash = null;
      if (group.userData.trail) group.userData.trail.mesh.visible = false;
      group.add(scene);
      const feet = ['L_Foot', 'R_Foot'].map(
        (name) => scene.getObjectByName(name) || scene.getObjectByName(name.toLowerCase())
      );
      const rig = { scene, mixer, clips, materials, feet, action: idle, lastTime: G?.t };
      group.userData.champion = rig;
      rig.restFeet = footCentre(group, rig, new THREE.Vector3()).clone();
    })
    .catch((error) => console.error('Champion asset:', kind, error));
}

function livePose(e, rig) {
  const set = heroClips[e.kind],
    moving = e.moving,
    t = G.t;
  if (!e.alive) return { name: 'Death', once: true };
  if (e.recall > 0) {
    const elapsed = 8 - e.recall;
    if (['rage', 'duel'].includes(e.kind))
      return elapsed < 0.6 ? { name: 'Channel_Wndup', phase: elapsed / 0.6 } : { name: 'Channel' };
    return { name: set.recall, phase: clamp(elapsed / 8, 0, 1) };
  }
  if (e.stun > 0 && rig.clips.has('Stunned')) return { name: 'Stunned' };
  const cast = e._motionCast;
  const attacking = e.wind > 0 || e.swing > 0;
  const instantBuff = e.kind === 'tryn' && (cast?.i === 0 || cast?.i === 3);
  if (cast && t >= cast.start && t - cast.start < cast.duration && !(attacking && instantBuff)) {
    const elapsed = t - cast.start,
      i = cast.i;
    let name = set.skills[i];
    if (e.kind === 'blade' && i === 0)
      name = e.we > 0 ? ['Q1_Ult', 'Q2_Ult', 'Q3_Ult'][cast.stage] : name[cast.stage];
    if (e.kind === 'wm' && i === 2 && e.ce > 0)
      return { name: moving ? 'Spell3_Run' : 'Spell3_Idle' };
    if (e.kind === 'iron' && i === 1 && !(e.w2 > 0)) name = 'Spell2_Consume_Shield.anm';
    if (e.kind === 'sett' && i === 1 && e.shield > e.maxHp * 0.35) name = 'Spell2_Strong';
    if (e.kind === 'sett' && i === 3) {
      if (elapsed < 0.18) return { name: 'Spell4_Grab', phase: elapsed / 0.18 };
      if (elapsed < cast.duration * 0.68)
        return { name: 'Spell4_Dash', phase: (elapsed - 0.18) / (cast.duration * 0.68 - 0.18) };
      return { name: 'Spell4_PowerBomb', phase: (elapsed / cast.duration - 0.68) / 0.32 };
    }
    if (name) {
      let phase = elapsed / cast.duration;
      // Keep the strike inside the game's actual damage window despite shorter casts.
      if (cast.hit > 0 && cast.hit < cast.duration) {
        const contact = e.kind === 'blade' && i === 0 ? [0.85, 0.65, 0.62][cast.stage] : 0.55;
        phase =
          elapsed < cast.hit
            ? (contact * elapsed) / cast.hit
            : contact + ((1 - contact) * (elapsed - cast.hit)) / (cast.duration - cast.hit);
      }
      return { name, phase };
    }
  }
  if (e.kind === 'garen' && e.ge > 0) return { name: 'Spell3_0', phase: 1 - e.ge / GAREN.duration };
  if (e.wind > 0 || e.swing > 0) {
    const winding = e.wind > 0,
      info = e._motionAttack || {};
    const emp = winding ? e.gq > 0 || e.wBuff > 0 || e.jw > 0 || e.fe > 0 : info.emp;
    const variant = winding ? !!e.alt : !e.alt;
    let name = set.attack[Number(variant)];
    if (e.kind === 'garen' && emp) name = 'Spell1';
    if (e.kind === 'bleed' && emp) name = 'Spell2';
    if (e.kind === 'rage' && (emp || (e.swingN > 1 && !winding)))
      name = e.wEmp || e.swingN === 3 ? 'Spell2U' : 'Spell2';
    if (e.kind === 'wm' && emp) name = 'Spell2';
    if (e.kind === 'blade') {
      if (e.we > 0) name = variant ? 'Attack2_Ult' : 'Attack1_Ult';
      if (winding ? e.pasT <= 0 : info.passive) name = 'Passive_Attack';
    }
    if (e.kind === 'sett') {
      const hand = winding ? e.settRight : info.right;
      if (winding) rig.settEmpowered = e.sq > 0;
      if (winding ? e.sq > 0 : rig.settEmpowered)
        return {
          name: hand ? 'Spell1_B' : 'Spell1_A',
          phase: winding ? 0.45 * (1 - e.wind / e.windD) : 0.45 + 0.55 * (1 - e.swing / e.swingD)
        };
      name = 'Attack' + (hand ? 2 : 1) + (winding ? '_Start' : '_Hit');
      return { name, phase: winding ? 1 - e.wind / e.windD : 1 - e.swing / e.swingD };
    }
    if (e.kind === 'tryn' && e.critA) name = 'Crit';
    const contact = e.kind === 'garen' && emp ? 0.34 : 0.45;
    return {
      name,
      phase: winding
        ? contact * (1 - e.wind / e.windD)
        : contact + (1 - contact) * (1 - e.swing / e.swingD)
    };
  }
  const foe = enemyHero(e),
    near = foe?.alive && foe.seen && dist(e, foe) < 850;
  if (near) rig.lastThreat = t;
  const ready =
    t - (rig.lastThreat ?? -Infinity) < 1.25 || (e.lastCombat >= 0 && t - e.lastCombat < 3);
  if (e.kind === 'blade' && ready && !(e.we > 0))
    return { name: moving ? 'High_guard_run' : 'High_guard' };
  if (e.kind === 'blade' && e.we > 0) return { name: moving ? 'Run_Ult' : 'Idle_Ult_Base' };

  if (e.kind === 'garen' && e.gq > 0) return { name: moving ? 'Run_Spell1' : 'Standing_Q' };
  if (e.kind === 'bleed' && e.wBuff > 0) return { name: moving ? 'Spell2_Run' : 'Spell2_Idle' };
  if (e.kind === 'iron' && e.w2 > 0) return { name: moving ? 'Spell2_Walk' : 'Spell2_Idle' };
  if (e.kind === 'wm' && e.ce > 0) return { name: moving ? 'Spell3_Run' : 'Spell3_Idle' };
  if (e.kind === 'sett' && moving && e.sqMove > 0) return { name: 'Run_Haste' };
  return { name: moving ? (ready && set.combatRun) || set.run : (ready && set.ready) || set.idle };
}

function swordTransition(pose, rig) {
  const high = pose.name.startsWith('High_guard');
  const sheathed = pose.name === 'Sheathe_Idle' || pose.name === 'Sheathe_Run_Slow';
  if (!high && !sheathed) {
    rig.drawn = true;
    rig.swordChange = null;
    return pose;
  }
  if (rig.drawn !== undefined && rig.drawn !== high) rig.swordChange = G.t;
  rig.drawn = high;
  if (rig.swordChange != null) {
    const phase = (G.t - rig.swordChange) / 0.46;
    if (phase < 1) return { name: high ? 'idle_in_Base' : 'Sheathe', phase };
    rig.swordChange = null;
  }
  return pose;
}

function animateChampion(e, group) {
  const v = group.userData.champion;
  let pose = livePose(e, v);
  if (e.kind === 'blade') pose = swordTransition(pose, v);
  const clip = v.clips.get(pose.name);
  const dt = clamp(G.t - (v.lastTime ?? G.t), 0, 0.1);
  v.lastTime = G.t;
  if (v.key !== pose.name) {
    const next = v.mixer.clipAction(clip);
    next
      .reset()
      .setLoop(pose.once || pose.phase !== undefined ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
    next.clampWhenFinished = true;
    next.play();
    if (v.action && v.action !== next)
      next.crossFadeFrom(v.action, pose.phase !== undefined ? 0.055 : 0.12, false);
    v.action = next;
    v.key = pose.name;
  }
  const action = v.action;
  action.timeScale = pose.phase === undefined ? (pose.speed ?? 1) : 0;
  if (pose.phase !== undefined) action.time = clamp(pose.phase, 0, 0.9999) * clip.duration;

  v.mixer.update(dt);
  alignToLane(e, group, v);
  const inBrush = e.alive && e.bush >= 0,
    flash = e.hitT > 0 ? Math.min(1, e.hitT / 0.14) * 0.45 : 0;
  for (const { mat, color, alpha } of v.materials) {
    mat.visible = (mat.name !== 'Wings' || e.we > 0) && (mat.name !== 'Crown' || !!e.realm);
    if (mat.transparent !== (alpha || inBrush)) {
      mat.transparent = alpha || inBrush;
      mat.needsUpdate = true;
    }
    mat.opacity = inBrush ? 0.55 : 1;
    mat.color.copy(color).lerp(championFlashColor, flash);
  }
}
const championFlashColor = new THREE.Color(1.7, 1.55, 1.55);

// Game logic already moves the actor during leaps and dashes. Keep the authored
// limb motion while fitting cinematic root travel to the on-screen hit circle.
const leftFootPosition = new THREE.Vector3(),
  rightFootPosition = new THREE.Vector3();
function footCentre(group, rig, out) {
  const left = group.worldToLocal(rig.feet[0].getWorldPosition(leftFootPosition));
  const right = group.worldToLocal(rig.feet[1].getWorldPosition(rightFootPosition));
  out.copy(left).add(right).multiplyScalar(0.5);
  out.y = Math.min(left.y, right.y);
  return out;
}
const supportPosition = new THREE.Vector3();
function alignToLane(e, group, rig) {
  rig.scene.position.set(0, 0, 0);
  if (!e.alive) return;
  const delta = footCentre(group, rig, supportPosition).sub(rig.restFeet);
  const limit = e.recall > 0 ? 90 : 46;
  rig.scene.position.x = limit * Math.tanh(delta.x / limit) - delta.x;
  rig.scene.position.z = limit * Math.tanh(delta.z / limit) - delta.z;
  const lift = e.jump > 0 ? 12 : e.kind === 'blade' ? 110 : 70;
  if (['High_guard', 'High_guard_run', 'Standing_Q'].includes(rig.key))
    rig.scene.position.y = -delta.y;
  else if (delta.y > 12)
    rig.scene.position.y = 12 + lift * Math.tanh((delta.y - 12) / lift) - delta.y;
}

function releaseChampion(group) {
  const rig = group.userData.champion;
  if (!rig) return;
  rig.mixer.stopAllAction();
  rig.mixer.uncacheRoot(rig.scene);
  const skeletons = new Set();
  rig.scene.traverse((node) => {
    if (node.skeleton) skeletons.add(node.skeleton);
  });
  for (const skeleton of skeletons) skeleton.dispose();
  for (const { mat } of rig.materials) mat.dispose();
}
