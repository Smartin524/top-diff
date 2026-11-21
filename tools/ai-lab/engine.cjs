// 无画面对局引擎：加载打包好的单文件 HTML，去掉渲染和声音，两边都交给 AI。
// 依赖 linkedom（npm i -D linkedom，或用 NODE_PATH 指到已有的 node_modules）。
const fs = require('fs'),
  path = require('path'),
  { parseHTML } = require('linkedom');
const THREE = require(path.join(__dirname, '../../vendor/three.min.js'));

module.exports = function makeEngine(htmlPath) {
  const html = fs.readFileSync(htmlPath, 'utf8');
  // Each inlined script carries data-src (older bundles: none). Skip Three.js and the
  // browser entry point (src/main.js), which starts rendering and the frame loop.
  const blocks = [...html.matchAll(/<script(?: data-src="([^"]*)")?>\s*([\s\S]*?)<\/script>/g)]
    .map(m => ({ src: m[1], code: m[2] }))
    .filter(b => !b.code.includes('THREE.REVISION') && !/^\/\*\*?\s*\n?\s*\*?\s*@license/.test(b.code));
  let source;
  if (blocks.some(b => b.src))
    source = blocks
      .filter(b => b.src !== 'src/main.js')
      .map(b => b.code)
      .join('\n;\n');
  else {
    const all = blocks.map(b => b.code).join('\n;\n'),
      cut = all.search(/\binitRender\(\);(?![\s\S]*\binitRender\(\);)/);
    if (cut < 0) throw Error('找不到 initRender 入口，打包格式变了');
    source = all.slice(0, cut);
  }
  // main.js also defines startMatch; the engine starts games through newGame instead.
  const { window, document } = parseHTML(html);
  const boot = new Function(
    'THREE',
    'window',
    'document',
    'localStorage',
    'requestAnimationFrame',
    source +
      `
  SND.on=false;fx=()=>{};text=()=>{};impact=()=>{};sfx=()=>{};say=()=>{};
  let stats;
  const kill0=kill;kill=function(src,tgt){if(!SIM&&tgt.type==='hero'){stats.deaths[tgt.team]++;const k=enemyHero(tgt);if(!stats.firstKill&&(src===k||G.t-tgt.lastHeroDmg<10))stats.firstKill={t:G.t,team:k.team,lv:[G.player.lvl,G.ai.lvl],storm:!!tgt.stormDeath}}return kill0(src,tgt)};
  return {
   state:()=>G, step:update, stats:()=>stats,
   // Evaluate code inside the game scope (all game globals visible), e.g. run('recall(G.player)').
   run:code=>eval(code),
   start(a,b,m,o){o=o||{};pick=a;foePick=b;mode=m;AITEST.noRecall=false;AITEST.aggro=0;ROLL.t=-1;
    stats={deaths:[0,0],firstKill:null};newGame(a,b,m);G.player.isPlayer=false;G.ai.isPlayer=false;
    G.player.tune=o.tune0||null;G.ai.tune=o.tune1||null}
  };`
  );
  return boot(THREE, window, document, { getItem: () => null, setItem() {} }, () => {});
};
