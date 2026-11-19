// Deterministic screenshots of menus, HUD and every hero's poses/skills.
// node tools/check/visual-snapshot.cjs <bundle.html> <outDir> [kindMap.json]
// kindMap maps today's hero codes to the codes an older bundle used, e.g. {"renekton":"rage"}.
// Compare two output folders with visual-diff.cjs. Needs Playwright + Chromium.
const { chromium } = require('playwright');
const fs = require('fs'),
  path = require('path');
const KINDS = ['renekton', 'darius', 'aatrox', 'mordekaiser', 'jax', 'fiora', 'tryndamere', 'garen', 'sett'];

(async () => {
  const [html, outDir, mapFile] = process.argv.slice(2);
  const map = mapFile ? JSON.parse(fs.readFileSync(mapFile, 'utf8')) : {};
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  const errors = [];
  for (const canon of KINDS) {
    const kind = map[canon] || canon;
    const page = await browser.newPage({ viewport: { width: 960, height: 640 } });
    page.on('pageerror', e => errors.push(`${canon}: ${e.message}`));
    // Freeze every source of nondeterminism before the bundle runs.
    await page.addInitScript(() => {
      let seed = 12345;
      Math.random = () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
      };
      performance.now = () => 0;
      window.requestAnimationFrame = () => 0;
      try {
        localStorage.clear();
      } catch (e) {}
    });
    await page.goto('file://' + path.resolve(html));
    await page.addStyleTag({
      content:
        '*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}'
    });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(300);
    const shot = async name =>
      fs.writeFileSync(path.join(outDir, `${canon}_${name}.png`), await page.screenshot());
    if (canon === KINDS[0]) await shot('menu');
    const foe = canon === 'garen' ? map.renekton || 'renekton' : map.garen || 'garen';
    await page.evaluate(
      ([k, foe]) => {
        startMatch(k, foe, 'std');
        window.frame = n => {
          for (let i = 0; i < n; i++) {
            update(1 / 20);
            render(1 / 20);
            updHud();
          }
        };
        frame(4);
      },
      [kind, foe]
    );
    await shot('shop');
    await page.evaluate(() => {
      document.getElementById('shop').classList.add('hidden');
      const p = G.player,
        f = G.ai;
      p.x = 3000;
      p.y = 6600;
      p.face = 0;
      p.lvl = 11;
      p.ranks = [3, 3, 3, 2];
      p.mp = p.maxMp = 9999;
      f.x = 3330;
      f.y = 6600;
      f.seen = true;
      f.isPlayer = false;
      G.ents = G.ents.filter(e => e.type !== 'minion');
      V.cam.zoom = 0.6;
      window.frame = n => {
        for (let i = 0; i < n; i++) {
          f.thinkT = 99;
          f.intent = null;
          update(1 / 20);
          render(1 / 20);
          updHud();
        }
      };
      frame(6);
    });
    await shot('idle');
    await page.evaluate(() => {
      G.player.intent = { type: 'attack', target: G.ai };
      frame(10);
    });
    await shot('attack');
    for (let i = 0; i < 4; i++) {
      await page.evaluate(i => {
        const p = G.player,
          f = G.ai;
        p.intent = null;
        p.cds = [0, 0, 0, 0];
        p.lock = 0;
        p.wind = 0;
        p.dash = null;
        castSkill(p, i, f.x, f.y, f);
        frame(5);
      }, i);
      await shot('skill' + 'QWER'[i]);
      await page.evaluate(() => frame(20));
    }
    await page.close();
  }
  await browser.close();
  console.log(`${fs.readdirSync(outDir).length} screenshots -> ${outDir}`);
  if (errors.length) {
    console.log('page errors:\n' + errors.join('\n'));
    process.exitCode = 1;
  }
})();
