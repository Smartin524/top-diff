// 自对弈调参：每轮随机改 1~2 个 AITUNE 参数，让“候选”和“现役”两套参数在全部英雄对阵上互打（两边各执一次）。
// 候选明显更强就再复核一轮，通过后写回 src/ai/config.js、打包、跑测试、提交并推送。
// 用法：node tools/ai-lab/tuner.cjs --hours=8 --work=/某个目录 [--games=324] [--push]
const fs = require('fs'),
  path = require('path'),
  { execSync } = require('child_process');
// Shrinking-circle (zone) games force fights, so they are the reference mode for AI tests.
// AI_LAB_MODES=std,lv6,zone mixes others in.
const LAB_MODES = (process.env.AI_LAB_MODES || 'zone').split(',');
const runJobs = require('./pool.cjs');

const ROOT = path.join(__dirname, '../..');
const arg = (k, d) => {
  const a = process.argv.find(x => x.startsWith('--' + k + '='));
  return a ? a.slice(k.length + 3) : d;
};
const HOURS = +arg('hours', 8),
  WORK = path.resolve(arg('work', path.join(ROOT, '.ai-lab'))),
  GAMES = +arg('games', 324);
const PUSH = process.argv.includes('--push');
const AI = path.join(ROOT, 'src/ai/config.js'),
  DIST = path.join(ROOT, 'dist/Top Diff.html'),
  REPORT = path.join(__dirname, 'REPORT.md');
const HEROES = ['renekton', 'darius', 'aatrox', 'mordekaiser', 'jax', 'fiora', 'tryndamere', 'garen', 'sett'];
// 参数范围：[最小, 最大, 步长]
const SPACE = {
  lvlW: [0, 0.5, 0.05],
  spikeK: [0, 2, 0.25],
  raceLead: [0, 0.3, 0.05],
  raceBack: [0, 0.5, 0.05],
  powerW: [0.2, 1.2, 0.1],
  allinT: [0.15, 0.6, 0.05],
  pressT: [0, 0.25, 0.03],
  safeT: [0.15, 0.6, 0.05],
  fightFarm: [0.1, 0.5, 0.05],
  fightPress: [0, 0.3, 0.04],
  fightSafe: [0.25, 0.65, 0.05],
  holdFarm: [-0.05, 0.15, 0.02],
  shadowD: [180, 420, 40],
  shadowGap: [0.05, 0.4, 0.05],
  huntT: [2, 6, 0.5]
};

fs.mkdirSync(path.join(WORK, 'games'), { recursive: true });
const LOG = path.join(WORK, 'lab.log');
const log = s => {
  const line = `[${new Date().toISOString().slice(0, 19)}] ${s}`;
  console.log(line);
  fs.appendFileSync(LOG, line + '\n');
};
const sh = (c, o = {}) => execSync(c, { cwd: ROOT, stdio: 'pipe', encoding: 'utf8', timeout: 600000, ...o });

function readTune() {
  const m = fs.readFileSync(AI, 'utf8').match(/\/\*AITUNE\*\/(\{.*?\})\s*\/\*END\*\//);
  if (!m) throw Error('src/ai/config.js 里找不到 AITUNE');
  return JSON.parse(m[1]);
}
function writeTune(t) {
  const s = fs.readFileSync(AI, 'utf8');
  fs.writeFileSync(
    AI,
    s.replace(/\/\*AITUNE\*\/\{.*?\}\s*\/\*END\*\//, () => '/*AITUNE*/' + JSON.stringify(t) + ' /*END*/')
  );
}
const round3 = v => Math.round(v * 1000) / 1000;
let rng = (Date.now() ^ 0x9e3779b9) >>> 0;
const rand = () => (rng = (Math.imul(rng, 1664525) + 1013904223) >>> 0) / 4294967296;

function mutate(base, tried) {
  for (let tries = 0; tries < 200; tries++) {
    const keys = Object.keys(SPACE),
      n = rand() < 0.65 ? 1 : 2,
      c = { ...base },
      d = [];
    for (let i = 0; i < n; i++) {
      const k = keys[Math.floor(rand() * keys.length)],
        [lo, hi, st] = SPACE[k],
        mult = rand() < 0.75 ? 1 : 2;
      const v = round3(Math.min(hi, Math.max(lo, c[k] + (rand() < 0.5 ? -1 : 1) * st * mult)));
      if (v !== c[k]) {
        d.push(`${k} ${c[k]}→${v}`);
        c[k] = v;
      }
    }
    const key = JSON.stringify(c);
    if (d.length && !tried.has(key)) {
      tried.add(key);
      return { cand: c, desc: d.join('，') };
    }
  }
  return null;
}

// 81 种对阵 × 候选执两边，按场数补齐；模式：经典为主，混一些六级和吃鸡
function makeJobs(base, cand, total, seed0) {
  const jobs = [];
  let id = 0;
  while (jobs.length < total)
    for (let i = 0; i < 81 && jobs.length < total; i++) {
      const a = HEROES[i % 9],
        b = HEROES[Math.floor(i / 9)],
        k = Math.floor(jobs.length / 162),
        mode = LAB_MODES[(i + k) % LAB_MODES.length];
      const seed = (seed0 + id * 7919) >>> 0,
        cap = mode === 'zone' ? 1300 : 900;
      jobs.push({ id: id++, a, b, mode, seed, cap, tune0: cand, tune1: base, cand: 0 });
      jobs.push({ id: id++, a, b, mode, seed, cap, tune0: base, tune1: cand, cand: 1 });
    }
  return jobs;
}
const score = rs => {
  let w = 0,
    l = 0,
    to = 0,
    err = 0;
  for (const r of rs) {
    if (r.status === 'error') err++;
    else if (r.winner == null) to++;
    else if (r.winner === r.cand) w++;
    else l++;
  }
  return { w, l, to, err, rate: w / Math.max(1, w + l) };
};

function health(rs) {
  const fin = rs.filter(r => r.status === 'finished'),
    fb = fin
      .filter(r => r.firstKill)
      .map(r => r.firstKill.t)
      .sort((a, b) => a - b);
  return {
    games: rs.length,
    timeouts: rs.filter(r => r.status === 'timeout').length,
    errors: rs.filter(r => r.status === 'error').length,
    fbMedianMin: fb.length ? Math.round(fb[fb.length >> 1] / 6) / 10 : null
  };
}

function build() {
  sh('node build.mjs');
  sh('node --test tests/');
}

function report(entry) {
  if (!fs.existsSync(REPORT))
    fs.writeFileSync(
      REPORT,
      '# AI 自对弈调参记录\n\n由 `tools/ai-lab/tuner.cjs` 自动追加。胜率 = 候选参数对现役参数（两边各执一次，同种子）。\n\n| 时间 | 改动 | 对局 | 候选胜率 | 超时 | 一血中位 |\n|---|---|---|---|---|---|\n'
    );
  fs.appendFileSync(REPORT, entry + '\n');
}

function commitAndPush(msg) {
  sh('git add src/ai/config.js tools/ai-lab/REPORT.md');
  sh(`git commit -q -m ${JSON.stringify(msg)} -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`);
  if (PUSH) {
    try {
      sh('git push -q origin HEAD');
      log('已推送');
    } catch (e) {
      log('推送失败（稍后再推）：' + String(e.stderr || e).slice(0, 300));
    }
  }
}

(async () => {
  const end = Date.now() + HOURS * 3600e3,
    tried = new Set();
  let base = readTune(),
    round = 0,
    total = 0,
    accepted = 0;
  log(`开始：${HOURS} 小时，每轮 ${GAMES} 局，工作目录 ${WORK}`);
  build();
  fs.copyFileSync(DIST, path.join(WORK, 'current.html'));
  while (Date.now() < end) {
    const m = mutate(base, tried);
    if (!m) {
      log('没有新候选了');
      break;
    }
    round++;
    const html = path.join(WORK, 'current.html'),
      seed0 = Math.floor(rand() * 2 ** 31);
    const t0 = Date.now(),
      rs = await runJobs(html, makeJobs(base, m.cand, GAMES, seed0));
    total += rs.length;
    fs.writeFileSync(
      path.join(WORK, 'games', `round-${round}.jsonl`),
      rs.map(r => JSON.stringify(r)).join('\n')
    );
    let s = score(rs),
      all = rs;
    log(
      `第 ${round} 轮 ${m.desc}：候选 ${s.w} 胜 ${s.l} 负（${(s.rate * 100).toFixed(1)}%），超时 ${s.to}，报错 ${s.err}，${Math.round((Date.now() - t0) / 1000)} 秒，累计 ${total} 局`
    );
    if (s.err)
      for (const r of rs.filter(r => r.status === 'error').slice(0, 3))
        log('  报错：' + r.a + ' vs ' + r.b + ' ' + r.mode + ' ' + r.error);
    if (s.rate >= 0.55 && s.w + s.l >= GAMES * 0.7 && !s.err) {
      const rs2 = await runJobs(html, makeJobs(base, m.cand, GAMES, seed0 + 104729));
      total += rs2.length;
      all = rs.concat(rs2);
      fs.appendFileSync(
        path.join(WORK, 'games', `round-${round}.jsonl`),
        '\n' + rs2.map(r => JSON.stringify(r)).join('\n')
      );
      const s2 = score(all);
      log(`  复核：合计 ${s2.w} 胜 ${s2.l} 负（${(s2.rate * 100).toFixed(1)}%），超时 ${s2.to}`);
      if (s2.rate >= 0.535 && !s2.err) {
        base = m.cand;
        accepted++;
        writeTune(base);
        try {
          build();
          fs.copyFileSync(DIST, html);
          const h = health(all);
          report(
            `| ${new Date().toISOString().slice(0, 16).replace('T', ' ')} | ${m.desc} | ${all.length} | ${(s2.rate * 100).toFixed(1)}% | ${h.timeouts} | ${h.fbMedianMin ?? '-'} 分 |`
          );
          commitAndPush(
            `AI 自对弈调参：${m.desc}（候选胜率 ${(s2.rate * 100).toFixed(1)}%，${all.length} 局）`
          );
          log(`  ✔ 采用（第 ${accepted} 次）`);
        } catch (e) {
          log('  采用后打包/测试/提交失败，回退：' + String(e.stderr || e.stdout || e).slice(0, 400));
          try {
            sh('git checkout -- src/ai/config.js tools/ai-lab/REPORT.md');
          } catch {}
          base = readTune();
          build();
          fs.copyFileSync(DIST, html);
        }
      }
    }
    fs.writeFileSync(
      path.join(WORK, 'status.json'),
      JSON.stringify(
        {
          round,
          total,
          accepted,
          base,
          updated: new Date().toISOString(),
          hoursLeft: Math.max(0, (end - Date.now()) / 3600e3).toFixed(2)
        },
        null,
        1
      )
    );
  }
  log(`结束：${round} 轮，${total} 局，采用 ${accepted} 次`);
})().catch(e => {
  log('崩溃：' + (e.stack || e));
  process.exit(1);
});
