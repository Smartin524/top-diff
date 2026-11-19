// Behaviour regression check: does the working tree still play exactly like a git ref?
//
//   npm run check                 # compare against HEAD (simulation only, ~3 min)
//   npm run check -- main         # compare against another ref
//   npm run check -- HEAD --visual   # also compare 64 deterministic screenshots (~20 min)
//   npm run check -- <ref> --kind-map map.json   # ref used older hero codes
//
// Builds both versions, runs 81 seeded headless matches on each (tools/check/sim-snapshot.cjs)
// and requires byte-identical state snapshots. Use it for refactors that must not change
// gameplay. Intentional gameplay changes will (correctly) fail it.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const args = process.argv.slice(2);
const visual = args.includes('--visual');
const mapIndex = args.indexOf('--kind-map');
const kindMap = mapIndex >= 0 ? resolve(args[mapIndex + 1]) : null;
const ref = args.find((a, i) => !a.startsWith('--') && i !== mapIndex + 1) || 'HEAD';
const root = resolve(new URL('../..', import.meta.url).pathname);
const work = mkdtempSync(join(tmpdir(), 'topdiff-check-'));
const run = (cmd, argv, opts = {}) => execFileSync(cmd, argv, { stdio: 'inherit', cwd: root, ...opts });

try {
  console.log(`Building ${ref} and the working tree...`);
  run('git', ['worktree', 'add', '--detach', '-q', join(work, 'ref'), ref]);
  run('node', ['build.mjs'], { cwd: join(work, 'ref') });
  const refHtml = join(work, 'ref', 'dist', 'Top Diff.html');
  const curHtml = join(work, 'current.html');
  run('node', ['build.mjs', curHtml]);

  console.log('Simulating 81 seeded matches on each build...');
  const snap = (html, out, map) =>
    run('node', ['tools/check/sim-snapshot.cjs', html, out, ...(map ? [map] : [])]);
  snap(refHtml, join(work, 'ref.json'), kindMap);
  snap(curHtml, join(work, 'current.json'));
  const a = JSON.parse(readFileSync(join(work, 'ref.json'), 'utf8'));
  const b = JSON.parse(readFileSync(join(work, 'current.json'), 'utf8'));
  let simOk = true;
  for (const key of Object.keys(a)) {
    if (JSON.stringify(a[key]) === JSON.stringify(b[key])) continue;
    simOk = false;
    const i = (a[key] || []).findIndex((s, n) => JSON.stringify(s) !== JSON.stringify((b[key] || [])[n]));
    console.log(`  differs: ${key} from game time ${a[key]?.[i]?.t ?? '?'}s`);
  }
  console.log(simOk ? 'Simulation: identical.' : 'Simulation: DIFFERENT (see matches above).');

  let visualOk = true;
  if (visual) {
    console.log('Rendering screenshots of each build...');
    run('node', [
      'tools/check/visual-snapshot.cjs',
      refHtml,
      join(work, 'ref-shots'),
      ...(kindMap ? [kindMap] : [])
    ]);
    run('node', ['tools/check/visual-snapshot.cjs', curHtml, join(work, 'current-shots')]);
    try {
      run('node', ['tools/check/visual-diff.cjs', join(work, 'ref-shots'), join(work, 'current-shots')]);
    } catch {
      visualOk = false;
      console.log(`Screenshots kept for inspection in ${work}`);
    }
  }
  process.exitCode = simOk && visualOk ? 0 : 1;
} finally {
  if (existsSync(join(work, 'ref'))) run('git', ['worktree', 'remove', '--force', join(work, 'ref')]);
  if (process.exitCode === 0) rmSync(work, { recursive: true, force: true });
}
