import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

function createLane() {
  const context = vm.createContext({ assert, performance, recordHeroCast() {} });
  // Load the simulation, AI and UI scripts in index.html order (no renderer, input or entry point).
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const files = [...html.matchAll(/<script src="(src\/[^"]+)"><\/script>/g)]
    .map(m => m[1])
    .filter(f => /^src\/(core|data|game|heroes|ai|ui)\//.test(f) && f !== 'src/ui/input.js');
  for (const file of files) {
    const src = readFileSync(new URL('../' + file, import.meta.url), 'utf8');
    vm.runInContext(src, context, { filename: file });
  }
  const run = code => vm.runInContext(code, context);
  run(`
  pick='garen'; foePick='renekton'; mode='lv6'; newGame();
  Object.assign(G.player, {x:1200, y:2600});
  Object.assign(G.ai, {x:1210, y:2750});
  castGaren(G.player, 2, 0, G.player.ranks[2]);
  const spinHits=G.player.geTargetHits;
  const number={t:.1,h:90,txt:'7'};
  G.texts.push(number);
  // A real dodge mutates a warning before the delayed hit runs.
  let observedDodge=false, observedSpin=false;
  const warning={t:.45,t0:-1,shape:'rect',ang:Math.PI/2,len:600,w:180,
    x:1200,y:2600,team:G.player.team,fn(){
     observedDodge ||= Math.abs(this._sg)===1;
     observedSpin ||= spinHits.size>0;
    }};
  G.delayed.push(warning);
  const modes=planOptions(G.ai,G.player);
  const batch={start:snapshotMatch(),seed:1829,steps:36,modern:true};
 `);
  return run;
}

test('each candidate rolls back warnings, floating damage text, and Garen spin hits', () => {
  const run = createLane();
  run(`
  const originalRandom = Math.random;
  const originalEntities = G.ents;
  const originalTexts = G.texts;
  const originalQueue = G.delayed;
  for (const mode of modes) {
   evaluatePlan(G.ai, mode, batch);
   assert.equal(Math.random, originalRandom);
   assert.equal(SIM, false);
   assert.equal(G.t,0);
   assert.equal(G.ents,originalEntities);
   assert.equal(G.delayed,originalQueue);
   assert.deepEqual(G.delayed,[warning]);
   assert.equal(warning.t,.45);
   assert(!Object.hasOwn(warning,'_sg'));
   assert(!Object.hasOwn(warning,'dead'));
   assert.equal(G.player.geTargetHits,spinHits);
   assert.equal(spinHits.size,0);
   assert.equal(G.texts,originalTexts);
   assert.deepEqual(G.texts,[{t:.1,h:90,txt:'7'}]);
  }
  assert(observedDodge && observedSpin);
 `);
});

test('candidates share a position, horizon and seed across live frames', () => {
  const run = createLane();
  run(`
  function scores(order) {
   return Object.fromEntries(order.map(mode => [mode,evaluatePlan(G.ai,mode,batch)]));
  }
  const forward=scores(modes);
  assert(new Set(Object.values(forward).map(r=>r.score)).size>1);
  // The next real frame has progressed and replaced its visible effects.
  G.t=.09; G.ai.hp-=55; G.ai.y+=110;
  G.delayed=[]; G.texts=[]; spinHits.set(42,2);
  const liveHP=G.ai.hp, liveQueue=G.delayed;
  assert.deepEqual(scores([...modes].reverse()),forward);
  assert.equal(G.t,.09);
  assert.equal(G.ai.hp,liveHP);
  assert.equal(G.ai.y,2860);
  assert.equal(G.delayed,liveQueue);
  assert.equal(G.texts.length,0);
  assert.equal(spinHits.get(42),2);
 `);
});

test('a throwing delayed callback still restores live input, RNG and simulation flag', () => {
  const run = createLane();
  run(`
  warning.fn=()=>{throw new Error('test interruption')};
  batch.start=snapshotMatch();
  const originalRandom=Math.random;
  assert.throws(()=>evaluatePlan(G.ai,'fight',batch),/test interruption/);
  assert.equal(SIM,false);
  assert.equal(Math.random,originalRandom);
  assert.equal(G.player.isPlayer,true);
  assert.equal(G.t,0);
  assert.equal(G.delayed[0],warning);
  assert(!Object.hasOwn(warning,'_sg'));
 `);
});
