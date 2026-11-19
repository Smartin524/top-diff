// 1v1 duel lab: zone (shrinking circle) mode, no minions, both AIs forced to fight to the death.
//
//   node tools/ai-lab/duel.cjs <heroA> <itemsA> <heroB> <itemsB> [level=9] [games=200]
//   node tools/ai-lab/duel.cjs mordekaiser i4633,dshield,boots mordekaiser i6653,dshield,boots 9 200
//
// Items are comma-separated ids from src/data/items.js. Half the games swap sides (A plays
// the blue side, then the red side) so lane position cannot favour either build. Prints
// A's win rate, average fight length and the winner's remaining HP.
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const os = require('os'),
  path = require('path');
const HTML = process.env.DUEL_HTML || path.join(__dirname, '../../dist/Top Diff.html'); // DUEL_HTML: test another build

function duel(engine, job) {
  let seed = job.seed >>> 0;
  Math.random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  engine.start(job.blue.kind, job.red.kind, 'zone');
  return engine.run(`(() => {
    const job = ${JSON.stringify(job)};
    ${job.patch || ''}
    G.nextWave = 1e9;                       // no minion waves
    G.ents = G.ents.filter(e => e.type !== 'minion');
    AITEST.noRecall = true;
    AITEST.aggro = 1.5;                     // both sides want to fight
    // All-in: every rollout plan says fight, so nobody chooses to back off (combos stay the AI's own).
    evaluatePlan = (me, mode) => ({ fd: false, md: false, score: mode === 'fight' || mode === 'allin' ? 1 : 0 });
    // Zone mode at 15:00: the circle (radius 1250 around the lane middle) shrinks to 700, then
    // 320, so nobody can kite forever. Duelists start at its centre.
    G.t = STORM.start + 4 * (STORM.hold + STORM.shrink);
    G.stormWarned = true;
    // Vary the opening (distance 250-450, lateral offset, a short reaction delay) so games differ.
    const mid = MIDS, gap = 250 + Math.random() * 200;
    [[G.player, job.blue, -gap / 2], [G.ai, job.red, gap / 2]].forEach(([h, cfg, ds]) => {
      const p = ptAt(mid + ds, (Math.random() - 0.5) * 160);
      h.x = p.x; h.y = p.y;
      h.items = cfg.items.filter(id => id !== 'potion');
      h.potions = 0;
      h.lvl = job.level; h.xp = 0; h.sp = job.level; h.ranks = [0, 0, 0, 0];
      while (h.sp > 0) { const i = h.def.order[h.lvl - h.sp]; if (!levelSkill(h, i)) break; }
      h.gold = 0; h.buildI = 99;            // no shopping mid-duel
      recalc(h);
      h.hp = h.maxHp; h.mp = h.maxMp || 0; h.cds = [0, 0, 0, 0]; h.sums = [0, 0];
      h.thinkT = Math.random() * 0.4;
    });
    const A = job.aIsBlue ? G.player : G.ai, B = job.aIsBlue ? G.ai : G.player;
    let t = 0;
    while (t < 60 && A.alive && B.alive && !G.over) {
      // All-in: nobody backs off or loses track of the other (bushes would otherwise split them).
      for (const h of [A, B]) { h.retreat = false; h.disT = 0; h.seen = true; }
      update(0.05); t += 0.05;
      for (const [h, f] of [[A, B], [B, A]]) {
        if (h.alive && f.alive && dist(h, f) > 900) h.intent = { type: 'move', x: f.x, y: f.y };
      }
    }
    const winner = A.alive && !B.alive ? 'A' : B.alive && !A.alive ? 'B' : null;
    const w = winner === 'A' ? A : winner === 'B' ? B : null;
    return { winner, t: Math.round(t * 10) / 10, hpLeft: w ? w.hp / w.maxHp : 0,
      hp: [A.hp / A.maxHp, B.hp / B.maxHp].map(v => Math.round(v * 100)),
      why: winner ? '' : \`d=\${Math.round(dist(A, B))} realm=\${!!G.realm} rec=\${A.recall > 0}/\${B.recall > 0} intent=\${A.aiIntent}/\${B.aiIntent} pos=\${Math.round(A.x)},\${Math.round(A.y)}\` };
  })()`);
}

if (!isMainThread) {
  const engine = require('./engine.cjs')(workerData.html);
  parentPort.on('message', job => {
    if (!job) return parentPort.close();
    try {
      parentPort.postMessage(duel(engine, job));
    } catch (e) {
      parentPort.postMessage({ error: String(e.stack || e).slice(0, 500) });
    }
  });
} else {
  const [ka, ia, kb, ib, lv = '9', n = '200'] = process.argv.slice(2);
  if (!kb) {
    console.log(
      '用法：node tools/ai-lab/duel.cjs <英雄A> <装备A,逗号分隔> <英雄B> <装备B> [等级=9] [局数=200]'
    );
    process.exit(1);
  }
  const A = { kind: ka, items: ia ? ia.split(',') : [] },
    B = { kind: kb, items: ib ? ib.split(',') : [] };
  const jobs = [];
  for (let i = 0; i < +n; i++) {
    const aIsBlue = i % 2 === 0;
    // DUEL_PATCH: code run in the game scope before each duel, to A/B a rule without editing src.
    jobs.push({
      seed: 7000 + i * 7919,
      level: +lv,
      aIsBlue,
      blue: aIsBlue ? A : B,
      red: aIsBlue ? B : A,
      patch: process.env.DUEL_PATCH || ''
    });
  }
  const res = [];
  let next = 0,
    live = 0;
  const t0 = Date.now();
  for (let w = 0; w < Math.max(1, Math.min(8, os.cpus().length - 1)); w++) {
    const wk = new Worker(__filename, { workerData: { html: HTML } });
    live++;
    const feed = () => wk.postMessage(next < jobs.length ? jobs[next++] : null);
    wk.on('message', r => {
      res.push(r);
      feed();
    });
    wk.on('exit', () => {
      if (--live) return;
      const err = res.filter(r => r.error);
      if (err.length) console.log('报错', err[0].error);
      if (process.env.DUEL_DEBUG)
        console.log(
          res
            .filter(r => !r.winner)
            .slice(0, 6)
            .map(r => `@${r.t}s hp${r.hp} ${r.why}`)
            .join('\n')
        );
      const ok = res.filter(r => !r.error),
        a = ok.filter(r => r.winner === 'A'),
        b = ok.filter(r => r.winner === 'B'),
        draw = ok.length - a.length - b.length;
      const avg = (xs, f) => (xs.length ? xs.reduce((s, x) => s + f(x), 0) / xs.length : 0);
      console.log(`A ${ka} [${A.items}]  vs  B ${kb} [${B.items}]  ${lv} 级 ${ok.length} 局`);
      console.log(
        `A 胜 ${a.length}（${((100 * a.length) / Math.max(1, a.length + b.length)).toFixed(1)}%）  B 胜 ${b.length}  平/超时 ${draw}`
      );
      console.log(
        `平均交战 ${avg(a.concat(b), r => r.t).toFixed(1)} 秒；A 赢时剩血 ${(100 * avg(a, r => r.hpLeft)).toFixed(0)}%，B 赢时剩血 ${(100 * avg(b, r => r.hpLeft)).toFixed(0)}%；${Math.round((Date.now() - t0) / 1000)} 秒`
      );
    });
    feed();
  }
}
