// 无画面对局引擎：加载打包好的单文件 HTML，去掉渲染和声音，两边都交给 AI。
// 依赖 linkedom（npm i -D linkedom，或用 NODE_PATH 指到已有的 node_modules）。
const fs = require('fs'), path = require('path'), {parseHTML} = require('linkedom');
const THREE = require(path.join(__dirname, '../../vendor/three.min.js'));

module.exports = function makeEngine(htmlPath) {
  const html = fs.readFileSync(htmlPath, 'utf8');
  const source = [...html.matchAll(/<script>\s*([\s\S]*?)<\/script>/g)].map(m => m[1])
    .filter(c => !c.includes('THREE.REVISION') && !/^\/\*\*?\s*\n?\s*\*?\s*@license/.test(c)).join('\n;\n');
  const cut = source.lastIndexOf('initRender();if(V.q');
  if (cut < 0) throw Error('找不到 initRender 入口，打包格式变了');
  const {window, document} = parseHTML(html);
  const boot = new Function('THREE', 'window', 'document', 'localStorage', 'requestAnimationFrame', source.slice(0, cut) + `
  SND.on=false;fx=()=>{};text=()=>{};impact=()=>{};sfx=()=>{};say=()=>{};
  let stats;
  const kill0=kill;kill=function(src,tgt){if(!SIM&&tgt.type==='hero'){stats.deaths[tgt.team]++;const k=enemyHero(tgt);if(!stats.firstKill&&(src===k||G.t-tgt.lastHeroDmg<10))stats.firstKill={t:G.t,team:k.team,lv:[G.player.lvl,G.ai.lvl],storm:!!tgt.stormDeath}}return kill0(src,tgt)};
  return {
   state:()=>G, step:update, stats:()=>stats,
   start(a,b,m,o){o=o||{};pick=a;foePick=b;mode=m;AITEST.noRecall=false;AITEST.aggro=0;ROLL.t=-1;
    stats={deaths:[0,0],firstKill:null};newGame(a,b,m);G.player.isPlayer=false;G.ai.isPlayer=false;
    G.player.tune=o.tune0||null;G.ai.tune=o.tune1||null}
  };`);
  return boot(THREE, window, document, {getItem: () => null, setItem() {}}, () => {});
};
