// 两套 AI 参数对打：node tools/ai-lab/versus.cjs '{"spikeK":0}' '{}' [局数=324] [只跑含这些英雄的对局，如 jax,fiora]
// 第一个参数是挑战者，第二个是对照（空对象 = 现役 AITUNE）。两边各执一次，同种子。
const path = require('path'),
  runJobs = require('./pool.cjs');
// Shrinking-circle (zone) games force fights, so they are the reference mode for AI tests.
// AI_LAB_MODES=std,lv6,zone mixes others in.
const LAB_MODES = (process.env.AI_LAB_MODES || 'zone').split(',');
const HEROES = ['renekton', 'darius', 'aatrox', 'mordekaiser', 'jax', 'fiora', 'tryndamere', 'garen', 'sett'];
const A = JSON.parse(process.argv[2] || '{}'),
  B = JSON.parse(process.argv[3] || '{}'),
  N = +(process.argv[4] || 324),
  ONLY = process.argv[5] ? process.argv[5].split(',') : null;
if (ONLY && !ONLY.every(h => HEROES.includes(h))) throw Error('未知英雄：' + ONLY.join(','));
const jobs = [];
let id = 0;
while (jobs.length < N)
  for (let i = 0; i < 81 && jobs.length < N; i++) {
    const a = HEROES[i % 9],
      b = HEROES[Math.floor(i / 9)],
      mode = LAB_MODES[(i + Math.floor(jobs.length / 162)) % LAB_MODES.length];
    if (ONLY && !ONLY.includes(a) && !ONLY.includes(b)) continue;
    const seed = (424242 + id * 7919) >>> 0,
      cap = mode === 'zone' ? 1300 : 900;
    jobs.push(
      { id: id++, a, b, mode, seed, cap, tune0: A, tune1: B, cand: 0 },
      { id: id++, a, b, mode, seed, cap, tune0: B, tune1: A, cand: 1 }
    );
  }
const t0 = Date.now();
runJobs(path.join(__dirname, '../../dist/Top Diff.html'), jobs).then(rs => {
  let w = 0,
    l = 0,
    to = 0,
    err = 0;
  const byMode = {};
  for (const r of rs) {
    const m = (byMode[r.mode] ||= [0, 0]);
    if (r.status === 'error') {
      err++;
      console.log('报错', r.a, r.b, r.error);
    } else if (r.winner == null) to++;
    else if (r.winner === r.cand) {
      w++;
      m[0]++;
    } else {
      l++;
      m[1]++;
    }
  }
  console.log(
    `挑战者 ${w} 胜 ${l} 负（${((100 * w) / Math.max(1, w + l)).toFixed(1)}%），超时 ${to}，报错 ${err}，${Math.round((Date.now() - t0) / 1000)} 秒`
  );
  console.log('分模式', JSON.stringify(byMode));
});
