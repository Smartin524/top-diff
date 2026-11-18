// Run after npm run build; this check uses an installed Chrome desktop browser.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader']
});
try {
  const page = await browser.newPage({ offline: true, viewport: { width: 1100, height: 720 } });
  const errors = [],
    network = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('request', (request) => {
    if (/^https?:/.test(request.url())) network.push(request.url());
  });
  await page.goto(new URL('../../dist/Top Diff.html', import.meta.url).href);
  await page.locator('#startBtn').click();
  const kinds = await page.evaluate(() => Object.keys(heroClips));
  assert.equal(kinds.length, 9);
  for (const kind of kinds) {
    await page.evaluate((k) => {
      startMatch(k, k, 'lv6');
      G.paused = true;
      G.t = 40;
      render(0.016);
    }, kind);
    await page.waitForFunction(
      () => G.player._m?.userData.champion && G.ai._m?.userData.champion,
      null,
      { timeout: 30000 }
    );
    const result = await page.evaluate((k) => {
      const e = G.player,
        group = e._m,
        rig = group.userData.champion;
      const foe = G.ai,
        mirror = foe._m.userData.champion;
      const bone = (name) => rig.scene.getObjectByName(name)?.getWorldPosition(new THREE.Vector3());
      const cycle = (time = 0.22) => {
        const frames = Math.ceil(time / 0.02);
        for (let n = 0; n < frames; n++) {
          G.t += 0.02;
          animateChampion(e, group);
        }
        if (!rig.clips.has(rig.key)) throw Error('Missing ' + k + ' ' + rig.key);
        return rig.key;
      };
      const out = {
        kind: k,
        clips: rig.clips.size,
        independent: rig.feet[0] !== mirror.feet[0] && rig.action !== mirror.action,
        textures: rig.materials.every(({ mat }) => !!mat.map?.image)
      };
      e.lastCombat = -100;
      e.bush = -1;
      e.seen = true;
      foe.seen = false;
      e.moving = false;
      out.idle = cycle();
      e.moving = true;
      out.run = cycle();
      e.moving = false;
      if (k === 'garen') {
        cycle();
        out.idleGrip = bone('L_Hand').distanceTo(bone('R_Hand'));
        e.gq = 4;
        out.qCarry = cycle();
        out.qGrip = bone('L_Hand').distanceTo(bone('R_Hand'));
        e.moving = true;
        out.qRun = cycle();
        e.wind = e.windD = 0.22;
        out.qAttack = cycle();
        e.wind = 0;
        e.gq = 0;
        e.moving = false;
      }
      if (k === 'blade') {
        e.lastCombat = G.t;
        cycle(0.8);
        out.raised = [bone('L_Hand').y, bone('R_Hand').y].every((y) => y > bone('Head').y);
        out.threeQ = [0, 1, 2].map((stage) => {
          e._motionCast = { i: 0, stage, start: G.t, duration: 0.88, hit: 0.6 };
          return cycle(0.1);
        });
      }
      for (let i = 0; i < 4; i++) {
        for (const stage of k === 'blade' && i === 0 ? [0, 1, 2] : [0]) {
          e._motionCast = { i, stage, start: G.t, duration: 0.8, hit: 0.4 };
          cycle(0.26);
        }
      }
      e._motionCast = null;
      e.wind = e.windD = 0.22;
      cycle();
      e.wind = 0;
      e.swing = e.swingD = 0.3;
      cycle();
      e.swing = 0;
      e.recall = 5;
      out.recall = cycle();
      e.recall = 0;
      e.alive = false;
      out.death = cycle();
      return out;
    }, kind);
    assert(result.independent && result.textures);
    assert.equal(result.death, 'Death');
    if (kind === 'garen') {
      assert(result.idleGrip > result.qGrip * 2);
      assert.deepEqual(
        [result.qCarry, result.qRun, result.qAttack],
        ['Standing_Q', 'Run_Spell1', 'Spell1']
      );
    }
    if (kind === 'blade') {
      assert(result.raised, 'Both hands must clear the head in the high guard');
      assert.equal(new Set(result.threeQ).size, 3);
    }
    console.log(result);
  }
  assert.deepEqual(errors, []);
  assert.deepEqual(network, []);
} finally {
  await browser.close();
}
