// 多线程跑对局。job: {id,a,b,mode,seed,cap,tune0,tune1}
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const os = require('os');

if (!isMainThread) {
  const engine = require('./engine.cjs')(workerData.html);
  parentPort.on('message', job => {
    if (!job) return parentPort.close();
    let seed = job.seed >>> 0;
    Math.random = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const t0 = Date.now();
    let status = 'timeout',
      error = null;
    try {
      engine.start(job.a, job.b, job.mode, { tune0: job.tune0, tune1: job.tune1 });
      while (engine.state().t < job.cap && !engine.state().ending && !engine.state().over) engine.step(0.05);
      if (engine.state().ending || engine.state().over) status = 'finished';
    } catch (e) {
      status = 'error';
      error = String((e && e.stack) || e).slice(0, 600);
    }
    const g = engine.state(),
      r = g && (g.ending || g.result),
      st = engine.stats();
    // 两边都不是玩家，endGame 的 win 只对推塔可靠；击杀和 100 刀按事实算
    let winner = null;
    if (r)
      winner =
        r.why === '推掉防御塔'
          ? r.win
            ? 0
            : 1
          : r.why === '先到 100 刀'
            ? g.player.cs >= 100
              ? 0
              : 1
            : st.firstKill
              ? st.firstKill.team
              : null;
    parentPort.postMessage({
      id: job.id,
      a: job.a,
      b: job.b,
      mode: job.mode,
      seed: job.seed,
      status,
      error,
      winner,
      reason: r ? r.why : null,
      t: g ? Math.round(g.t * 10) / 10 : 0,
      wall: (Date.now() - t0) / 1000,
      heroes: g
        ? [g.player, g.ai].map(h => ({
            lvl: h.lvl,
            cs: h.cs,
            kills: h.kills,
            deaths: h.deaths,
            gold: Math.round(h.gold)
          }))
        : null,
      firstKill: st && st.firstKill,
      cand: job.cand
    });
  });
} else {
  module.exports = function runJobs(html, jobs, opt = {}) {
    const n = opt.concurrency || Math.max(1, Math.min(8, os.cpus().length - 1));
    return new Promise(resolve => {
      const out = [];
      let next = 0,
        live = 0;
      if (!jobs.length) return resolve(out);
      for (let i = 0; i < Math.min(n, jobs.length); i++) {
        const w = new Worker(__filename, { workerData: { html } });
        live++;
        const feed = () => w.postMessage(next < jobs.length ? jobs[next++] : null);
        w.on('message', r => {
          out.push(r);
          if (opt.onResult) opt.onResult(r, out.length, jobs.length);
          feed();
        });
        w.on('error', e => {
          out.push({ status: 'error', error: String((e && e.stack) || e).slice(0, 600) });
        });
        w.on('exit', () => {
          if (--live === 0) resolve(out);
        });
        feed();
      }
    });
  };
}
