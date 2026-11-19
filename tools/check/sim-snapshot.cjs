// Deterministic headless matches for refactor checks.
// node tools/check/sim-snapshot.cjs <bundle.html> <out.json> [kindMap.json]
// kindMap maps today's hero codes to the codes an older bundle used, e.g. {"renekton":"rage"}.
// Every hero pair x mode runs with a fixed seed; the full game state is recorded
// every 20 game-seconds. Two bundles with identical output play identically.
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const fs = require('fs'),
  os = require('os'),
  path = require('path');

const KINDS = ['renekton', 'darius', 'aatrox', 'mordekaiser', 'jax', 'fiora', 'tryndamere', 'garen', 'sett'];
const MODES = ['std', 'lv6', 'zone'];
const CAP = 180,
  EVERY = 20;

const r6 = v => (typeof v === 'number' ? Math.round(v * 1e6) / 1e6 : v);
function digestHero(h) {
  return [
    h.kind,
    h.alive,
    r6(h.x),
    r6(h.y),
    r6(h.hp),
    r6(h.maxHp),
    r6(h.mp),
    r6(h.gold),
    r6(h.xp),
    h.lvl,
    h.cs,
    h.kills,
    h.deaths,
    h.items.join(','),
    h.potions,
    h.ranks.join(','),
    h.cds.map(r6).join(','),
    h.sums.map(r6).join(','),
    r6(h.shield),
    r6(h.ad),
    r6(h.armor),
    r6(h.mr),
    r6(h.ms)
  ];
}
function digest(G) {
  const heroes = [G.player, G.ai].map(digestHero);
  const units = G.ents
    .filter(e => e.type !== 'hero')
    .map(e => [e.type, e.kind, e.team, e.alive, r6(e.x), r6(e.y), r6(e.hp)]);
  return { t: r6(G.t), heroes, units, delayed: G.delayed.length, projs: G.projs.length };
}

if (!isMainThread) {
  // Rollout timing must not change decisions between machines or runs.
  Object.defineProperty(globalThis, 'performance', { value: { now: () => 0 }, configurable: true });
  const engine = require('../ai-lab/engine.cjs')(workerData.html);
  parentPort.on('message', job => {
    if (!job) return parentPort.close();
    let seed = job.seed >>> 0;
    Math.random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const snaps = [];
    try {
      engine.start(job.a, job.b, job.mode);
      let next = 0;
      while (engine.state().t < CAP && !engine.state().over) {
        if (engine.state().t >= next) {
          snaps.push(digest(engine.state()));
          next += EVERY;
        }
        engine.step(0.05);
      }
      snaps.push(digest(engine.state()));
      parentPort.postMessage({ key: job.key, snaps });
    } catch (e) {
      parentPort.postMessage({ key: job.key, error: String((e && e.stack) || e).slice(0, 800) });
    }
  });
} else {
  const [html, out, mapFile] = process.argv.slice(2);
  const map = mapFile ? JSON.parse(fs.readFileSync(mapFile, 'utf8')) : {};
  const jobs = [];
  for (const a of KINDS)
    for (const b of KINDS) {
      const mode = MODES[jobs.length % MODES.length];
      jobs.push({
        key: `${a}-${b}-${mode}`,
        a: map[a] || a,
        b: map[b] || b,
        mode,
        seed: 1000 + jobs.length * 7919
      });
    }
  const results = {};
  const n = Math.max(1, Math.min(8, os.cpus().length - 1));
  let next = 0,
    live = 0;
  const t0 = Date.now();
  for (let i = 0; i < n; i++) {
    const w = new Worker(__filename, { workerData: { html: path.resolve(html) } });
    live++;
    const feed = () => w.postMessage(next < jobs.length ? jobs[next++] : null);
    w.on('message', r => {
      results[r.key] = r.error ? { error: r.error } : r.snaps;
      feed();
    });
    w.on('error', e => {
      console.error(e);
      process.exitCode = 1;
    });
    w.on('exit', () => {
      if (--live) return;
      const sorted = Object.fromEntries(
        Object.keys(results)
          .sort()
          .map(k => [k, results[k]])
      );
      // Normalise renamed kinds back to the canonical names so files compare directly.
      let text = JSON.stringify(sorted);
      for (const [from, to] of Object.entries(map)) text = text.split(`"${to}"`).join(`"${from}"`);
      fs.writeFileSync(out, text);
      const errors = Object.values(results).filter(r => r.error).length;
      if (errors || Object.keys(results).length < jobs.length) process.exitCode = 1;
      console.log(
        `${Object.keys(results).length}/${jobs.length} matches, ${errors} errors, ${Math.round((Date.now() - t0) / 1000)} s -> ${out}`
      );
    });
    feed();
  }
}
