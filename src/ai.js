'use strict';

/* ---------- 电脑 ---------- */
function sellItem(h,id){if(!(atFountain(h)||!h.alive))return '回到泉水才能卖';
 if(id==='potion'){if(h.potions<1)return '没有';h.potions--;h.gold+=20;return ''}
 const k=h.items.indexOf(id);if(k<0)return '没有';h.items.splice(k,1);h.gold+=Math.round(ITEMS[id].cost*(ITEMS[id].starter?.4:.7));recalc(h);return ''}
function heroShoppingList(h){return h.legacy||AIOFF.build?[h.kind==='iron'?'dshield':'dblade','potion','boots',...HERO_BUILD[h.kind],'boots2']:smartShoppingList(h);}
// 电脑买装备：钱不够买整件时，先买这件装备配方里最贵、买得起、而且能合进去的小件
function itemsAfter(items,id){const used=itemPlan({items},id).used;return [...items.filter((_,i)=>!used.has(i)),id];}
function aiPick(me,items,gold,target){
 const base=itemPlan({items},target).cost,slotsOk=it=>it.length+(me.potions>0?1:0)<=6;
 if(base<=gold&&slotsOk(itemsAfter(items,target)))return target;
 let best=null;const seen=new Set();
 (function walk(id){for(const c of ITEMS[id]?.from||[]){if(seen.has(c))continue;seen.add(c);
   const cost=itemPlan({items},c).cost;
   if(cost<=gold){const after=itemsAfter(items,c);if(slotsOk(after)&&itemPlan({items:after},target).cost===base-cost&&(!best||ITEMS[c].cost>ITEMS[best].cost))best=c;}
   walk(c);}})(target);
 return best;
}
// 现在回泉水能花掉多少钱（按出装顺序，整件或小件）
function aiSpend(me){const list=heroShoppingList(me);let items=me.items.slice(),gold=me.gold,spent=0;
 for(let i=me.buildI,n=0;i<list.length&&n<12;n++){const id=list[i];if(ITEMS[id].consum||items.includes(id)){i++;continue}
  const c=aiPick(me,items,gold,id);if(!c)break;const cost=itemPlan({items},c).cost;gold-=cost;spent+=cost;items=itemsAfter(items,c);if(c===id)i++;}
 return spent;}
function aiShop(me){const list=heroShoppingList(me);
 for(let n=0;n<12&&me.buildI<list.length;n++){const id=list[me.buildI],why=canBuy(me,id);
  if(!why){buyItem(me,id);me.buildI++;continue}
  if(me.items.includes(id)||why==='只能装备一双鞋'){me.buildI++;continue}
  if(ITEMS[id].consum)break;
  const c=aiPick(me,me.items,me.gold,id);
  if(c&&c!==id&&!canBuy(me,c)){buyItem(me,c);continue}
  const k=me.items.findIndex(x=>ITEMS[x].starter);   // 格子满了就卖掉出门装腾位置
  if(k>=0&&me.items.length+(me.potions>0?1:0)>=6){sellItem(me,me.items[k]);continue}
  break;}
 if(!me.legacy&&me.lvl<10&&me.potions<1&&!canBuy(me,'potion'))buyItem(me,'potion');}   // 新打法：前期身上没药就带一瓶
/* 保存可变对象的字段和原始引用。技能回调可能已捕获英雄、弹道或目标，
   所以回滚时要恢复同一批对象，包括已从队列移除的对象。 */
function saveFields(object) {
 if (Array.isArray(object)) return object.slice();
 if (object instanceof Map || object instanceof Set) return Array.from(object);
 return {...object};
}

function snapshotMatch() {
 const records = new Map();
 function visit(object) {
  if (!object || typeof object !== 'object' || records.has(object)) return;
  if (object.isObject3D || object.isMaterial || object.isBufferGeometry || object.isTexture) return;   // 画面层挂在对局数据上的 Three.js 对象（技能预警圈等）不进快照
  const fields = saveFields(object);
  records.set(object, fields);
  if (object instanceof Map) {
   for (const [key, value] of fields) { visit(key); visit(value); }
  } else if (Array.isArray(fields)) {
   for (const value of fields) visit(value);
  } else {
   for (const key in fields) {
    // 英雄配置只读，Three.js 模型由画面层独占。
    if (key !== 'def' && key !== '_m') visit(fields[key]);
   }
  }
 }
 visit(G);
 return records;
}

function restoreFields(records) {
 for (const [object, fields] of records) {
  if (Array.isArray(object)) {
   object.length = fields.length;
   for (let i = 0; i < fields.length; i++) object[i] = fields[i];
  } else if (object instanceof Map) {
   object.clear();
   for (const [key, value] of fields) object.set(key, value);
  } else if (object instanceof Set) {
   object.clear();
   for (const value of fields) object.add(value);
  } else {
   for (const key in object) if (!Object.hasOwn(fields, key)) delete object[key];
   Object.assign(object, fields);
  }
 }
}

const PLANS=new WeakMap(),ROLL={t:-1};
/* ---------- 电脑：对线知识与预演搜索（legacy 为真时走旧打法，评测场用来对比） ---------- */
// 强势期：各英雄 1~5 级 / 6~10 级 / 11 级以后的相对强度（1 为平均）
const POWER={rage:[1.25,1.05,.9],bleed:[1.2,1.1,.95],blade:[.95,1.1,1.05],iron:[.9,1.05,1.1],wm:[.85,1,1.25],duel:[.95,1.05,1.15],tryn:[.85,1,1.25],garen:[1.05,1.05,.95],sett:[1.15,1.05,.95]};
var AIOFF={jaxleap:true};   // 评测用：关掉某项新打法
// 压测用开关（正常游戏全部关闭）：noRecall 不主动回城；aggro 提高双方战斗欲望（0 正常，0.3 明显更凶）
var AITEST={noRecall:false,aggro:0};
/* 对线意图：像人一样先定一个持续几秒的大方向，再由预演和启发式决定这一下打不打。
   farm 正常补刀 / pressure 找机会换血 / allin 找机会击杀 / safe 稳住补塔下刀 / push 推线（对面不在或我方要回城） */
const INTENT_ORDER={safe:0,farm:1,pressure:2,allin:3,push:1};
/* AI 可调参数。tools/ai-lab 的自对弈调参会改写下面这一行（保持单行 JSON），每一方也可以用 me.tune 单独覆盖。 */
const AITUNE=/*AITUNE*/{"lvlW":0.2,"spikeK":1.25,"raceLead":0.1,"raceBack":0.25,"powerW":0.6,"allinT":0.35,"pressT":0.08,"safeT":0.35,"fightFarm":0.3,"fightPress":0.12,"fightSafe":0.45,"holdFarm":0.05,"shadowD":260,"shadowGap":0.2,"huntT":3.5}/*END*/;
const TN=(me,k)=>me.tune&&me.tune[k]!==undefined?me.tune[k]:AITUNE[k];
// 预演看多远：horizon 秒（每步 0.05 秒）；电脑卡的时候降到三分之二
const rolloutSteps=(me,full)=>Math.round((TN(me,'horizon')||1.8)*(full?1:2/3)/.05);
const INTENT_HOLD={safe:.08,farm:.05,pressure:0,allin:-.04,push:.05};   // 预演里“卡距离补刀”的额外加分
const INTENT_FIGHT={safe:.45,farm:.3,pressure:.12,allin:0,push:.3};      // 启发式里不在交战时开打的门槛
function laneAdvantage(me,foe){
 const hpP=me.hp/me.maxHp,fP=foe.hp/foe.maxHp;let a=(hpP-fP)+(powerAt(me)-powerAt(foe))*TN(me,'powerW')+(me.lvl-foe.lvl)*TN(me,'lvlW')+levelEdge(me,foe);
 for(let i=0;i<4;i++){if(foe.ranks[i]>0&&foe.cds[i]>3)a+=i===3?.12:.05;if(me.ranks[i]>0&&me.cds[i]>3)a-=i===3?.12:.05}
 if(foe.sums[0]>0)a+=.1;if(me.sums[0]>0)a-=.1;
 const worth=h=>h.items.reduce((s,id)=>s+(ITEMS[id]?.cost||0),0);a+=(worth(me)-worth(foe))/2500;
 if(me.lvl<6&&foe.lvl<6&&me.lvl>=5&&totalXp(me)>totalXp(foe)+60)a+=.08;   // 快先到 6
 return a+AITEST.aggro}
// 对面回城时，我能不能在读条结束前走到攻击距离（顺带避开对面塔）
function recallChase(me,foe,seen){if(!seen||!foe.alive||!(foe.recall>0)||me.hp/me.maxHp<.25)return false;
 const enT=G.towers[1-me.team],gap=dist(me,foe)-atkRange(me)-foe.r;if(enT.alive&&dist(foe,enT)<enT.range-40)return false;
 return gap<speedOf(me)*(foe.recall-.4)}
function laneIntent(me,foe,seen){
 const hpP=me.hp/me.maxHp,catchRecall=recallChase(me,foe,seen),away=!foe.alive||(foe.recall>0&&!catchRecall)||(!seen&&me.lastFoe&&G.t-me.lastFoe.t>6);
 let want;
 if(away)want='push';
 else if(catchRecall)want='allin';   // 对面在我够得着的地方回城：上去打断
 else{const a=laneAdvantage(me,foe),fP=foe.hp/foe.maxHp;
  if(hpP<.3&&a<0)want='safe';
  else if(a>TN(me,'allinT')||(fP<.3&&hpP>fP+.2))want='allin';
  else if(a>TN(me,'pressT'))want='pressure';
  else if(a<-TN(me,'safeT'))want='safe';
  else want='farm'}
 const cur=me.aiIntent;
 // 承诺：没到期就不换，除非局面剧变（对面离线、或者从稳到凶跨了两档）
 if(cur&&cur!==want&&G.t<(me.aiIntentUntil||0)&&want!=='push'&&cur!=='push'&&Math.abs(INTENT_ORDER[want]-INTENT_ORDER[cur])<2)return cur;
 if(cur!==want){me.aiIntent=want;me.aiIntentUntil=G.t+4+Math.random()*3}
 return want}
// 最近一秒多挨了多少伤害（随时间衰减）
const recentDmg=h=>(h.rd||0)*Math.exp(-(G.t-(h.rdT||G.t))*1.5);
// 兵线状态：自家兵不比对面少，或者刚把兵推进对面塔，回城才不亏兵
function waveOK(me){const enT=G.towers[1-me.team];let my=0,en=0,crash=false;
 for(const m of G.ents){if(!m.alive||m.type!=='minion')continue;if(m.team===me.team){my++;if(dist(m,enT)<enT.range+150)crash=true}else en++}
 return crash||my>=en-1}
// 塔下补刀：塔下一击打不死、打完我又补不掉的兵，先 A 一下，让“我一下 + 塔一下”后正好能补
function towerPrep(me,list,tw){if(me.atkT>.25)return null;let best=null;
 for(const m of list){if(dist(m,tw)>tw.range+m.r||(tw.target&&tw.target!==m&&tw.target.type!=='minion'))continue;
  const th=towerMinionHit(m),hit=lhHit(me,m)*.97,hp=m.hp;
  if(hp>th&&hp-th>hit&&hp-hit-th<=hit&&hp-hit-th>0&&(!best||dist(m,me)<dist(best,me)))best=m}
 return best}
const SHORT_TRADE=new Set(['rage','duel','blade','wm','tryn']);   // 打一套就走的英雄；瑟提、莫德、诺手、蛮王、盖伦靠持续作战
const powerAt=h=>{const p=POWER[h.kind]||[1,1,1];return h.lvl<6?p[0]:h.lvl<11?p[1]:p[2]};
const totalXp=h=>{let s=h.xp;for(let l=1;l<h.lvl;l++)s+=need(l);return s};
/* 抢等级：2、3、6 级是强势点（多一个技能 / 技能升级 / 大招）。
   同级、下一级就是强势点时算谁先到：我先到 → 先压住对面吃经验，升上去那一刻就打；对面先到 → 提前往后让，别在它升级时吃一套。
   已经差了一级（对面卡在强势点前）就按领先程度压人，大招等级差最狠。 */
const SPIKE={2:.3,3:.22,6:.4};
function levelEdge(me,foe){
 if(AIOFF.xpedge)return 0;
 const d=me.lvl-foe.lvl;
 if(d>0&&SPIKE[foe.lvl+1]&&foe.lvl+1<=me.lvl)return TN(me,'spikeK')*SPIKE[foe.lvl+1]*(foe.lvl+1===6&&me.ranks[3]>0&&me.cds[3]>3?.4:1);   // 我已到强势点、对面没到
 if(d<0&&SPIKE[me.lvl+1]&&me.lvl+1<=foe.lvl)return -TN(me,'spikeK')*SPIKE[me.lvl+1]*(me.lvl+1===6&&foe.ranks[3]>0&&foe.cds[3]>3?.4:1);
 if(d===0&&SPIKE[me.lvl+1]&&me.lvl<18){const mine=need(me.lvl)-me.xp,theirs=need(foe.lvl)-foe.xp;
  if(mine<=60&&mine+30<theirs)return TN(me,'raceLead');              // 再一个近战兵就升，对面还差得多：往前压，挡它吃经验
  if(theirs<=60&&theirs+30<mine)return -TN(me,'raceBack')}           // 对面马上升：先往后让一步
 return 0}
// 候选打法：全力打 / 短换（打 0.7 秒就撤）/ 卡距离 / 后撤，召唤师技能在手且对面血不多时再加一个“梭哈”
function planOptions(me,foe){const o=AIOFF.tradeplan||!SHORT_TRADE.has(me.kind)?['fight','hold','back']:['fight','trade','hold','back'];/* 短换只给打一套就走的英雄 */if(!AIOFF.allin&&(me.sums[0]<=0||me.sums[1]<=0)&&foe.hp/foe.maxHp<.6&&me.hp/me.maxHp>.3)o.push('allin');return o}
// 技能“欠账”：还在冷却的技能和召唤师技能折算成分数（越大越亏）
function cooldownDebt(h){let v=0;for(let i=0;i<4;i++)if(h.ranks[i]>0)v+=(i===3?.12:.04)*Math.min(Math.max(0,h.cds[i]||0),12)/12;
 return v+(h.sums[0]>0?.08:0)+(h.sums[1]>0?.05:0)}
// 预演：每种打法用同一串随机数（公平比较），看得更远，评分加上经验差和停在对面塔下的风险
function evaluatePlan(me, mode, batch) {
 // 不同候选分帧计算，但起点、随机序列和预测时长必须相同。
 // 只暂存即将回滚的对象；新帧新增的单位和效果不会参与旧局面的预演。
 const live = new Map();
 for (const object of batch.start.keys()) live.set(object, saveFields(object));
 const originalRandom = Math.random;
 let seed = batch.seed;
 try {
  restoreFields(batch.start);
  SIM = true;
  Math.random = () => {
   seed = seed * 16807 % 2147483647;
   return seed / 2147483647;
  };
  const foe = enemyHero(me);
  const myHp = me.hp, foeHp = foe.hp;
  const goldLead = me.gold - foe.gold, xpLead = totalXp(me) - totalXp(foe);
  const valued = batch.modern && !AIOFF.value;
  const cd0 = valued ? [cooldownDebt(me), cooldownDebt(foe)] : null;
  for (const h of [G.player, G.ai]) {
   h.isPlayer = false;
   h.thinkT = Math.random() * .06;
  }
  me.force = mode;
  if (batch.modern) me.planT0 = G.t;
  for (let step = 0; step < batch.steps && !G.over; step++) update(1/20);
  const damageDealt = foeHp - (foe.alive ? foe.hp : 0);
  const damageTaken = myHp - (me.alive ? me.hp : 0);
  let score = damageDealt / foe.maxHp - damageTaken / me.maxHp
   + (foe.alive ? 0 : 2.5) - (me.alive ? 0 : 3)
   + (me.gold - foe.gold - goldLead) / 400;
  if (batch.modern && !AIOFF.score) {
   score += (totalXp(me) - totalXp(foe) - xpLead) / 600;
   const tower = G.towers[1-me.team];
   if (me.alive && tower.alive && tower.target === me) score -= .25;
  }
  if (valued) {
   // 预演结束时的局面估值：交掉的技能和闪现还没转好是代价；残血比满血更危险（同样掉 10% 血，越低越亏）
   score += (cooldownDebt(foe) - cd0[1]) - (cooldownDebt(me) - cd0[0]);
   const shape = p => -(1 - p) * (1 - p), pm = me.alive ? me.hp / me.maxHp : 0, pf = foe.alive ? foe.hp / foe.maxHp : 0;
   score += .3 * ((shape(pm) - shape(myHp / me.maxHp)) - (shape(pf) - shape(foeHp / foe.maxHp)));
  }
  return {fd: !foe.alive || !!(G.ending && foe.hp <= 0), md: !me.alive, score};
 } finally {
  SIM = false;
  Math.random = originalRandom;
  restoreFields(live);
 }
}
// 出装看对手：回血多的先买重伤小件，对法师换魔抗鞋和魔抗装，对暴击英雄出兰顿
function smartShoppingList(h){const foe=enemyHero(h),core=HERO_BUILD[h.kind],out=[h.kind==='iron'?'dshield':'dblade','potion','boots'];
 const heals=['blade','rage','tryn','iron','sett','duel','bleed'].includes(foe.kind),ap=foe.kind==='iron',crit=foe.kind==='tryn';
 if(heals&&h.kind!=='iron')out.push('i3123');
 out.push(core[0],ap?'i3111':'boots2',core[1],ap?'i3065':crit?'i3143':core[2]);return out}
function nearBush(x,y,pad){const L=locate(x,y);if(L.off<170-(pad||0))return -1;for(let i=0;i<3;i++)if(Math.abs(L.s-BUSH[i])<280+(pad||0))return i;return -1}
function settEAng(me,foe){const fd=dist(me,foe)||1,ca=Math.atan2(foe.y-me.y,foe.x-me.x);   // 瑟提 E：找一个能让对面英雄和他的兵分在我两侧的角度（两边都有人才眩晕）
 const ok=(e,a)=>{const al=(e.x-me.x)*Math.cos(a)+(e.y-me.y)*Math.sin(a),pe=-(e.x-me.x)*Math.sin(a)+(e.y-me.y)*Math.cos(a);return Math.abs(al)<460+e.r-25&&Math.abs(pe)<130+e.r-30?al:0};
 for(const m of G.ents){if(!m.alive||m.team!==foe.team||m.type!=='minion'||!m.seen||m.realm)continue;const md=dist(me,m)||1;if(md>470)continue;
  const a=Math.atan2((foe.y-me.y)/fd-(m.y-me.y)/md,(foe.x-me.x)/fd-(m.x-me.x)/md),sf=ok(foe,a),sm=ok(m,a);if(sf>0&&sm<0)return {a,stun:true}}
 return {a:ca,stun:false}}
function aiZone(me){
 for(const d of G.delayed){if(d.hide||d.noDodge||d.dead||d.team===me.team||G.t-(d.t0===undefined?G.t:d.t0)<REACT||(d.follow&&d.follow.team!==me.team&&!d.follow.seen))continue;
  const dx=me.x-d.x,dy=me.y-d.y,dd=Math.hypot(dx,dy)||1,pad=me.r*.5+50;let tx,ty,need;
  if(d.shape==='rect'||d.shape==='trap'){const c=Math.cos(d.ang),s=Math.sin(d.ang),al=dx*c+dy*s,pe=-dx*s+dy*c;const hw=d.shape==='trap'&&d.w0!==undefined?(d.w0+(d.w-d.w0)*clamp(al/d.len,0,1))/2:d.w/2;if(al<-pad||al>d.len+pad||Math.abs(pe)>hw+pad)continue;
   let sg=d._sg||(pe>=0?1:-1);need=hw+pad-sg*pe;tx=me.x-s*sg*(need+40);ty=me.y+c*sg*(need+40);   // 同一个技能只选一个躲避方向，别因为落点左右晃就反复换边
   if(!d._sg&&!walk(tx,ty)){sg=-sg;need=hw+pad+sg*pe;tx=me.x-s*sg*(need+40);ty=me.y+c*sg*(need+40)}d._sg=sg}
  else if(d.shape==='cone'){let da=Math.atan2(dy,dx)-d.ang;da=Math.atan2(Math.sin(da),Math.cos(da));if(dd>d.r+pad||Math.abs(da)>d.half+.2)continue;need=d.r+pad-dd;tx=me.x+dx/dd*(need+40);ty=me.y+dy/dd*(need+40)}
  else if(d.shape==='circ'){const ex=me.x-d.x-Math.cos(d.ang)*d.ox,ey=me.y-d.y-Math.sin(d.ang)*d.ox,ed=Math.hypot(ex,ey)||1;if(ed>d.r+pad)continue;need=d.r+pad-ed;tx=me.x+ex/ed*(need+40);ty=me.y+ey/ed*(need+40)}
  else{if(dd>d.r+pad)continue;need=d.r+pad-dd;const reach=speedOf(me)*d.t;
   if(d.follow&&d.inner>100&&need>reach&&dd-d.inner+60<reach){need=dd-d.inner+60;tx=me.x-dx/dd*need;ty=me.y-dy/dd*need}else{tx=me.x+dx/dd*(need+40);ty=me.y+dy/dd*(need+40)}}
  return {tx,ty,need,d}}
 return null}
/* 缩圈：电脑尽量待在圈里（快缩时提前进到下一圈）。例外：
   ① 对面残血、自己血够在圈外撑一会儿 → 追出去收人；② 躲技能可以短暂出圈；
   ③ 这一下就能赢（第 100 刀、残血塔）才出圈补兵/拆塔——平时圈外那点经济不值得掉的血；
   ④ 本来就在圈外（复活、刚被打出去）→ 沿兵线往圈里走；⑤ 在圈里回城照常，圈外回城会被烧死就取消。 */
function stormSafeR(s){return Math.max(160,(s.shrinking||s.left<7?s.next:s.r)-140)}
function stormPull(x,y,R){const L=locate(x,y);if(stormD(x,y)<=R)return {x,y};
 let a=L.s,b=MIDS,off=clamp(L.off,-HW+80,HW-80);for(let i=0;i<14;i++){const m=(a+b)/2,q=ptAt(m,off);if(stormD(q.x,q.y)<=R)b=m;else a=m}
 return ptAt(b,off)}
function stormGuard(me){const s=G.storm;if(!s||!me.alive)return;
 const R=stormSafeR(s),hpP=me.hp/me.maxHp,foe=enemyHero(me),out=stormD(me.x,me.y)>s.r;
 if(atFountain(me)&&hpP<.95&&!(me.intent&&me.intent.type==='attack'))return;   // 泉水不掉血，补满再走
 if(me.recall>0){if(out&&hpP<s.dps*8+.12){me.recall=0;const q=stormPull(me.x,me.y,R);me.intent={type:'move',x:q.x,y:q.y}}return}
 const it=me.intent;let dest=null;
 if(it&&it.type==='attack'&&it.target)dest=it.target;else if(it&&(it.type==='move'||it.type==='amove'))dest=it;
 const back=me.stormOut>0?(stormD(me.x,me.y)-s.r)/Math.max(1,speedOf(me)):0,afford=hpP-s.dps*(back+3)>.18;   // 出圈预算：算上走回来的时间还剩多少血
 if(dest){
  if(stormD(dest.x,dest.y)<=R)return;
  if(it.type==='attack'&&it.target===foe&&foe.alive&&foe.seen&&(foe.hp/foe.maxHp<.3||me.hp>foe.hp*2.2)&&afford)return;   // ① 追杀
  if(it.dodge&&hpP-s.dps*(back+1.5)>.05)return;   // ② 躲技能
  const tg=it.type==='attack'&&it.target;
  if(tg&&afford&&G.mode!=='tower'&&tg.type==='minion'&&me.cs>=99&&tg.hp<=lhHit(me,tg))return;   // ③ 第 100 刀
  if(tg&&afford&&tg.type==='tower'&&tg===G.towers[1-me.team]&&tg.hp<tg.maxHp*.12)return;   // ③ 残血塔
  const q=stormPull(dest.x,dest.y,R);me.intent={type:'move',x:q.x,y:q.y};me.wind=0;return}
 if(out||stormD(me.x,me.y)>R){const q=stormPull(me.x,me.y,R);me.intent={type:'move',x:q.x,y:q.y}}}   // ④ 没事做也往圈里站
// 补刀预测：t 秒后小兵还剩多少血（算上正在打它的小兵、防御塔和飞行中的弹道）
const towerMinionHit=m=>m.maxHp*(m.kind==='melee'?.45:m.kind==='caster'?.7:.14)+1;
// 一个兵接下来要挨的打：[第一下到的时间, 间隔, 伤害]
function lhThreats(m){const af=100/(100+Math.max(0,m.armor||0)),ev=[];
 for(const p of G.projs)if(p.target===m&&!p.dead)ev.push([dist(p,m)/p.speed,1e9,p.tower?towerMinionHit(m):p.dmg*af]);
 for(const e of G.ents){if(!e.alive||e.target!==m||e.team===m.team)continue;
  if(e.type==='minion'){if(dist(e,m)>e.range+e.r*.5+m.r+30)continue;ev.push([Math.max(0,e.atkT)+(e.kind==='melee'?0:dist(e,m)/(e.kind==='cannon'?1200:650)),e.atkCd,e.ad*af])}
  else if(e.type==='tower')ev.push([Math.max(0,e.atkT)+dist(e,m)/1300,e.atkCd,towerMinionHit(m)])}
 return ev}
function hpAt(m,ev,t){let hp=m.hp+(m.shield||0);for(const [f,c,dm] of ev)if(t>=f)hp-=dm*(1+Math.floor((t-f)/c));return hp}
const lhHit=(h,m)=>(AD(h)+(h.minionDmg||0))*100/(100+Math.max(0,m.armor||0));
const lhTime=(h,m)=>Math.max(0,dist(h,m)-atkRange(h)-m.r)/Math.max(1,speedOf(h))+Math.max(0,h.atkT)+(WU[h.kind]||.2)/ASP(h);
// 现在出手刚好能补掉的兵：落刀时血量在一刀以内、又没被别人先打死；炮车优先，其次近的
function lhPick(h,list){let best=null,bs=-1e9;for(const m of list){const ev=lhThreats(m),t=lhTime(h,m),hp=hpAt(m,ev,t+.05);if(hp<=0||hp>lhHit(h,m)*.97)continue;const s=(m.kind==='cannon'?3:0)-t;if(s>bs){bs=s;best=m}}return best}
// w 秒内会掉进斩杀线的兵：先走过去站好，等时机
function lhSoon(h,list,w){let best=null,bt=1e9;for(const m of list){const ev=lhThreats(m);if(!ev.length)continue;const t0=lhTime(h,m),hit=lhHit(h,m)*.97;
  for(let k=.1;k<=w&&k<bt;k+=.1){const hp=hpAt(m,ev,t0+k);if(hp<=hit){if(hp>0){bt=k;best=m}break}}}return best}
// 会打我的敌方小兵：已经在打我，或者附近没有我方小兵、我又站在它的索敌范围里
function minionThreat(me,pad){return G.ents.filter(e=>e.alive&&e.type==='minion'&&e.team!==me.team&&(e.target===me||dist(e,me)<e.range+260+me.r+(pad||0)&&!G.ents.some(o=>o.alive&&o.type==='minion'&&o.team===me.team&&dist(o,e)<520)))}
function aiThink(me){const NEW=!me.legacy;
 const foe=enemyHero(me),myT=G.towers[me.team],enT=G.towers[1-me.team],fw=me.team?-1:1,D=DIFF[G.diff],BL=heroShoppingList(me);
 while(me.sp>0){const i=me.def.order[me.lvl-me.sp];if(levelSkill(me,i))continue;let ok=false;for(const j of [3,0,2,1])if(levelSkill(me,j)){ok=true;break}if(!ok)break}
 const atF=atFountain(me);if(atF){aiShop(me);me.lastRecallT=G.t}
 if(!atF&&enemyHero(me).alive&&dist(me,enemyHero(me))<450)for(let i=0;i<me.items.length;i++){const id=me.items[i];if(id==='i3157'||id==='i2420'){if(me.hp/me.maxHp<.2)activateItem(me,i);}else activateItem(me,i);}
 const L=locate(me.x,me.y),sMe=L.s,myOff=clamp(L.off,-260,260);
 const goS=(s,off)=>{const p=ptAt(sMe+clamp(s-sMe,-650,650),off===undefined?myOff:off);me.intent={type:'move',x:p.x,y:p.y}};
 const seen=foe.alive&&foe.seen,d=seen?dist(me,foe):9999,hpP=me.hp/me.maxHp,fP=foe.hp/foe.maxHp;
 if(seen)me.lastFoe={x:foe.x,y:foe.y,t:G.t};
 const intent=NEW&&!AIOFF.intent?(SIM?(me.aiIntent||'farm'):laneIntent(me,foe,seen)):'farm';   // 预演里沿用当前意图，不重新拍板
 const fog=!seen&&foe.alive&&me.lastFoe&&G.t-me.lastFoe.t<4&&nearBush(me.lastFoe.x,me.lastFoe.y,120)>=0?me.lastFoe:null;   // 对面刚钻进草：那片草先当危险区
 const jukeTo=()=>{if(!seen||d>800||me.bush>=0)return null;for(let i=0;i<3;i++){const ds=(BUSH[i]-sMe)*-fw;if(ds<-200||ds>650)continue;   // 撤退路上有草就先钻进去断视野
   const q=ptAt(BUSH[i],HW-135);if(Math.hypot(q.x-me.x,q.y-me.y)<560)return q}return null};
 // 预演：交手距离内每 0.45 秒比较三种打法（全力打 / 卡距离不打 / 后撤）
 if(!SIM&&seen&&d<1100&&foe.alive&&!atFountain(me)&&!(me.recall>0)){let PL=PLANS.get(me);if(!PL){PL={q:[],res:{},next:0,best:null,until:0,kill:false};PLANS.set(me,PL)}
  if (PL.batch && G.t - PL.batch.time > .6) { PL.q = []; PL.batch = null; }
  // 对面交了技能 / 召唤师技能（或刚转好）：局面变了，不等下一轮 0.45 秒，马上重新预演
  const sig = foe.cds.map(c => c > 0 ? 1 : 0).join('') + foe.sums.map(c => c > 0 ? 1 : 0).join('');
  if (TN(me,'react') && PL.sig !== undefined && sig !== PL.sig && G.t - (PL.started ?? -9) > .15) { PL.q = []; PL.batch = null; PL.next = G.t; }
  PL.sig = sig;
  if (!PL.q.length && G.t >= PL.next) {
   const modern = NEW && !AIOFF.search;
   PL.q = modern ? planOptions(me,foe) : ['fight','hold','back'];
   PL.res = {}; PL.started = G.t;
   PL.batch = {start: snapshotMatch(), seed: 1+Math.floor(Math.random()*2e9),
    time: G.t, modern, steps: rolloutSteps(me, modern && !(PL.slow>G.t || AIOFF.horizon))};
  }
  if (PL.q.length && ROLL.t !== G.t) {
   ROLL.t = G.t;
   const md = PL.q.shift(), t0 = performance.now();
   PL.res[md] = evaluatePlan(me, md, PL.batch);
   const cost = performance.now()-t0;
   if(cost>(NEW?9:6))PL.slow=G.t+5;
   if(!PL.q.length){PL.batch=null;const R=PL.res;
    // 补兵的额外加分由当前意图决定（原来固定 +0.16，几乎压掉了所有换血）；上一次的选择再加一点粘性，分差很小时不来回换
    const holdBias=NEW&&!AIOFF.patient?(AIOFF.intent?.16:(intent==='farm'?TN(me,'holdFarm'):INTENT_HOLD[intent])-AITEST.aggro*.15):.05,stick=NEW&&!AIOFF.intent?.03:0;
    const backTax=NEW&&!AIOFF.intent&&me.hp/me.maxHp>.4?.08:0;   // 血量还行时，后撤要明显更好才选，别一掉血就跑
    const adj=k=>R[k].score+(k==='hold'?holdBias:0)+(k===PL.best?stick:0)-(k==='back'?backTax:0);
    let best='hold',bs=adj('hold');
    for(const k in R)if(k!=='hold'&&adj(k)>bs){bs=adj(k);best=k}
    if(!(best==='trade'&&PL.best==='trade'&&G.t-PL.bestAt<1.6))PL.bestAt=G.t;   // 连续选短换时沿用开始时间：打 0.7 秒、撤到 1.6 秒，再开下一轮
    PL.best=best;PL.until=G.t+.6;PL.next=G.t+(PL.slow>G.t?.9:.45);PL.kill=['fight','allin'].some(k=>R[k]&&R[k].fd&&!R[k].md)}}}
 const PL0=PLANS.get(me),plan0=SIM?me.force:(PL0&&PL0.until>G.t?PL0.best:null),simKill=!SIM&&!!PL0&&PL0.until>G.t&&PL0.kill;
 let allIn=false,plan=plan0;if(plan==='trade')plan=G.t-(SIM?(me.planT0||0):(PL0?PL0.bestAt:G.t))<.7?'fight':'back';if(plan==='allin'){plan='fight';allIn=true}
 const use=()=>Math.random()<D.skill,ld=G.diff?1:0,ax=t=>foe.x+clamp(foe.vx||0,-450,450)*t*ld,ay=t=>foe.y+clamp(foe.vy||0,-450,450)*t*ld;
 const cast=(i,t)=>castSkill(me,i,ax(t||0),ay(t||0)),castAt=(i,x,y)=>castSkill(me,i,x,y);
 const ready=i=>me.ranks[i]>0&&me.cds[i]<=0,fready=i=>foe.ranks[i]>0&&foe.cds[i]<=0;
 const garenR=()=>me.kind==='garen'&&me.ranks[3]>0?spellValue(me,'GarenR','BaseDamage',me.ranks[3])+R5([.25,.3,.35],me.ranks[3])*(foe.maxHp-foe.hp):0;   // 和 castGaren 用同一套数值
 const settE=()=>{const E=settEAng(me,foe);return castAt(2,me.x+Math.cos(E.a)*300,me.y+Math.sin(E.a)*300)};
 // 撤退时用来保命的技能（a：往自家方向撤的点）
 const escapeSkills=a=>{
  if(me.kind==='rage'){if(d<400)cast(0);castAt(2,a.x,a.y)}
  else if(me.kind==='blade'){castAt(2,a.x,a.y);if(d<700)cast(1,.15)}
  else if(me.kind==='iron'){if(me.w2<=0&&me.pot>0)cast(1);else if(me.w2>0&&me.shieldT<.7)cast(1)}
  else if(me.kind==='wm'){if(d<330)cast(2)}
  else if(me.kind==='tryn'){if(hpP<.15&&d<700)cast(3);if(hpP<.3&&me.fury>=40)cast(0);castAt(2,a.x,a.y)}
  else if(me.kind==='duel'){castAt(0,a.x,a.y);if(d<400)cast(1)}
  else if(me.kind==='bleed'){const st=foe.bleed?foe.bleed.s:0;if(foe.hp<(R5([125,250,375],me.ranks[3])+.75*bAD(me))*(1+.2*st))cast(3);if(d<200)cast(1)}
  else if(me.kind==='garen'){   // 盖伦：Q 解减速加速跑，贴脸了开 W 减伤
   if(ready(3)&&d<400+foe.r&&foe.hp+(foe.shield||0)<garenR())cast(3);
   if(ready(0)&&(me.slow>0||d<550))castAt(0,a.x,a.y);
   if(ready(1)&&d<420)cast(1)}
  else if(me.kind==='sett'){   // 瑟提：对面贴上来就 E 拉晕/减速，豪意够就开 W 吃盾
   if(ready(2)&&me.lock<=0&&d<400+foe.r)settE();
   else if(ready(1)&&me.lock<=0&&d<450&&me.grit>me.maxHp*.12)cast(1,SETT.wWindup*.5)}
 };
 // 对面的关键技能（突进、拉人、控制、保命）。全交了就是我方窗口；还在就别站进它的射程
 const KEY={garen:[0,3],sett:[2,1],rage:[2,1],bleed:[2,0],blade:[0,1],iron:[2,0],wm:[0,2],duel:[0,1],tryn:[2,3]}[foe.kind]||[0,2];
 const fKeyDown=KEY.every(i=>foe.ranks[i]<1||foe.cds[i]>2.5),fKeyUp=KEY.filter(i=>foe.ranks[i]>0&&foe.cds[i]<=.4).length;
 const fThreat=threatRange(foe,me)+60;   // 对面的突进距离也算进去
 const myReach=threatRange(me,foe);
 if(me.potions>0&&me.potT<=0&&hpP<.55&&!atF)usePotion(me);
 // 躲技能
 if(G.diff>0&&me.stun<=0&&!atF){const z=aiZone(me);if(z){z.d._ai=true;
  if(me.kind==='duel'&&ready(1)&&z.d.t<.6&&seen&&d<850&&G.diff>0){castAt(1,foe.x,foe.y);return}
  if(z.d._ai){const p=clampPt(z.tx,z.ty);me.recall=0;if(z.need>speedOf(me)*z.d.t+10&&(me.kind==='blade'||(me.kind==='rage'&&me.e2<=0)))castAt(2,p.x,p.y);
   if(z.need>speedOf(me)*z.d.t+120&&G.diff===2&&hpP<.35)castSum(me,0,p.x,p.y);
   me.intent={type:'move',x:p.x,y:p.y,dodge:true};me.wind=0;return}}}
 // 对面当着面钻进草：记住它在哪，别当它凭空消失。我占优就追进那片草（进了同一片草就互相看得见），不占优就交给下面的“别贴着草走”
 if(NEW&&!AIOFF.mem&&G.diff>0&&!seen&&foe.alive&&me.lastFoe&&G.t-me.lastFoe.t<5&&!atF&&!me.retreat&&!(me.recall>0)&&me.bush<0){
  const bi=nearBush(me.lastFoe.x,me.lastFoe.y,120);
  if(bi>=0){const bp=ptAt(BUSH[bi],HW-135),db=Math.hypot(me.x-bp.x,me.y-bp.y);
   const ahead=hpP>.5&&hpP>=fP-.03&&dist(bp,enT)>enT.range+150&&G.ents.filter(e=>e.alive&&e.type==='minion'&&e.team!==me.team&&Math.hypot(e.x-bp.x,e.y-bp.y)<500).length<3;
   if(ahead&&db<1100){me.intent={type:'move',x:bp.x,y:bp.y};me.wind=0;return}}}
 const allyM=G.ents.filter(e=>e.alive&&e.type==='minion'&&e.team===me.team);
 const minsAtEnT=allyM.filter(e=>dist(e,enT)<enT.range).length;
 const inEnT=dist(me,enT)<enT.range+me.r+70;
 if(me.recall>0){if(seen&&d<900)me.recall=0;else return}
 // 盖伦大招斩杀、瑟提 E 后接 W：不管打不打、撤不撤都要做
 if(me.kind==='garen'&&seen&&foe.alive&&ready(3)&&d<400+foe.r&&foe.hp+(foe.shield||0)<garenR())castAt(3,foe.x,foe.y);
 if(me.kind==='sett'&&seen&&foe.alive&&G.t-(me.eT||-9)<1&&ready(1)&&me.lock<=0){const st=foe.stun>=SETT.wWindup-.1,lt=st?0:SETT.wWindup*.55;if(castAt(1,st?foe.x:ax(lt),st?foe.y:ay(lt)))me.eT=-9}   // E 后的 W：对面被晕住就打正中真伤
 // 估算双方爆发
 const arF=100/(100+foe.armor),arM=100/(100+me.armor);
 // 兵堆代价：我到对面英雄的路上、和对面英雄身边的敌方小兵，冲进去打英雄会被它们集火
 let wall=0,minionDps=0;const inAAnow=seen&&d<atkRange(me)+foe.r+me.r*.3+60;
 if(seen&&foe.alive){const vx=foe.x-me.x,vy=foe.y-me.y,L2=vx*vx+vy*vy||1;
  for(const m of G.ents){if(!m.alive||m.type!=='minion'||m.team===me.team||m.realm)continue;
   const t=((m.x-me.x)*vx+(m.y-me.y)*vy)/L2,px=me.x+vx*clamp(t,0,1),py=me.y+vy*clamp(t,0,1);
   const onPath=t>-.1&&t<1.1&&Math.hypot(m.x-px,m.y-py)<260,nearFoe=dist(m,foe)<560;
   if(onPath&&t<.9)wall++;if(onPath||nearFoe||m.target===me)minionDps+=m.ad/m.atkCd*.6*arM}}
 const tApproach=inAAnow?0:Math.max(0,d-(atkRange(me)+foe.r))/Math.max(200,speedOf(me));
 let minionTax=minionDps*(tApproach+2.5);   // 打一波换血大概要挨的小兵伤害
 if(NEW&&!AIOFF.hero&&me.kind==='wm'&&(me.ce>0||ready(2)))minionTax*=.5;   // 武器 E 闪避普攻，兵堆里反而好打
 // “别碰”状态：反击风暴转着、开着格挡、不灭、大护盾、盖伦 W 减伤 —— 不硬打，等状态过去
 const noTouch=NEW&&!AIOFF.notouch&&seen&&foe.alive&&((foe.ce>0&&d<560)||foe.parry>0||foe.ud>.6||(foe.shield||0)>foe.maxHp*.15||foe.gwGuard>1);
 // 抢级：同级时看双方经验条，谁会先到 2/3/6 级（1 我先，-1 对面先）
 let lvlEdge=0;if(NEW&&!AIOFF.lvl&&seen&&me.lvl===foe.lvl&&[1,2,5].includes(me.lvl)){const a=need(me.lvl)-me.xp,b=need(foe.lvl)-foe.xp;if(a<90&&b-a>40)lvlEdge=1;else if(b<90&&a-b>40)lvlEdge=-1}
 let burst=AD(me)*2*arF,fb=AD(foe)*2*arM,nR=0,nF=0;
 for(let i=0;i<4;i++){if(ready(i)){nR++;burst+=i===3?(me.kind==='garen'?garenR():me.kind==='bleed'?R5([125,250,375],me.ranks[3])*(1+.2*(foe.bleed?foe.bleed.s:0)):100*arF):(45+35*me.ranks[i]+AD(me)*.6)*arF}
  if(fready(i)){nF++;fb+=(i===3?(NEW&&!AIOFF.hero&&foe.kind==='garen'?(spellValue(foe,'GarenR','BaseDamage',foe.ranks[3])+R5([.25,.3,.35],foe.ranks[3])*(me.maxHp-me.hp))/arM:120):45+35*foe.ranks[i]+AD(foe)*.6)*arM}}   // 盖伦大招按已损生命算真实伤害，别当成固定 120
 if(me.sums[1]<=0)burst+=70+20*me.lvl;if(foe.sums[1]<=0)fb+=70+20*foe.lvl;
 if(NEW&&!AIOFF.trynR&&me.kind==='tryn'&&seen&&foe.alive&&ready(3)&&!(me.ud>0)&&d<fThreat+300){   // 蛮王：对面这一套能把我打死就提前开大（诺手闪现 R 这类斩杀要看对面能打出多少，不能等到血量很低才反应）
  const fSt=me.bleed?me.bleed.s:0,exec=foe.kind==='bleed'&&(fready(3)||foe.ult>0)?(R5([125,250,375],Math.max(1,foe.ranks[3]))+.75*bAD(foe))*(1+.2*fSt):0,reach=foe.kind==='bleed'?d<475+foe.r+(foe.sums[0]<=0?400:0):d<fThreat;
  if(reach&&(exec>=me.hp*.85||(fb>=me.hp*.9&&d<fThreat+100)))cast(3)}
 const killable=G.diff>0&&seen&&(burst>foe.hp*1.05||simKill)&&(inAAnow||minionTax<me.hp*.4||simKill),danger=G.diff>0&&seen&&d<fThreat+250&&fb+minionTax*.6>me.hp;
 const nextCost=me.buildI<BL.length?itemCost(me,BL[me.buildI]):1e9;
 const minsAtMyT=G.ents.filter(e=>e.alive&&e.type==='minion'&&e.team!==me.team&&dist(e,myT)<myT.range+150).length;
 const laneSafe=(!foe.alive||!seen||d>1600)&&minsAtMyT===0,noPot=me.potions<1&&me.potT<=0;
 // 撤退分两档：'back' 只退到塔后、状态好了就回来；'recall' 才真的回城
 if(!me.retreat){
  if(!killable&&(hpP<.15||(hpP<.25&&noPot)))me.retreat='recall';
  else if(!killable&&((danger&&hpP<.45)||(hpP<.4&&seen&&d<1000&&fP>hpP+.15))){me.retreat='back';me.backT0=G.t}
  else if(!atF&&(laneSafe||(!G.ents.some(e=>e.alive&&e.type==='minion'&&e.team!==me.team&&dist(e,me)<1300)&&(!seen||d>900)))&&aiSpend(me)>=Math.min(1100,nextCost)&&(hpP<(NEW&&!AIOFF.recallT?.4:.75)||me.gold>=1800||minsAtEnT>=2)&&(!NEW||AIOFF.recallT||G.t-(me.lastRecallT||-999)>220||me.gold>=2400)&&(!NEW||AIOFF.wave||waveOK(me)))me.retreat='recall';   // 线推进塔或清干净再回家   // 钱够、兵线安全才回家买装备
  else if(!atF&&laneSafe&&me.maxMp&&me.mp<45&&hpP<.5)me.retreat='recall'}
 else if(killable&&hpP>.3&&d<700&&!atF)me.retreat=false;
 // 推塔模式：对面死了、我血量还行，就别回家，先拆塔
 if(me.retreat==='recall'&&G.mode==='tower'&&!foe.alive&&hpP>.3&&enT.alive)me.retreat=false;
 if(AITEST.noRecall&&me.retreat==='recall'&&!atF){me.retreat='back';me.backT0=G.t}   // 压测：不回城，只在塔后回血
 if(plan==='back'&&!me.retreat&&!killable){if(!NEW||AIOFF.intent||hpP<.4){me.retreat='back';me.backT0=G.t}else me.disT=Math.max(me.disT||0,G.t+1.5)}   // 血量还行：只拉开 1.5 秒再回线上，不退到塔后等回满else if(plan==='fight'&&me.retreat==='back'&&hpP>.2)me.retreat=false;   // 预演说该退就退，说能打就别退
 if(me.retreat==='back'){
  if(!AITEST.noRecall&&((hpP<.2&&noPot)||(hpP<.45&&G.t-(me.backT0||G.t)>8)||(hpP<.35&&minsAtMyT===0&&(!seen||d>1000))))me.retreat='recall';   // 塔下等了 8 秒还没回上来，或者身边安全且血量很低，就回城
  else if(!foe.alive||hpP>.6||(seen&&d>1300&&hpP>.45)||(!seen&&hpP>.45)||(seen&&fP<hpP-.05&&hpP>.3))me.retreat=false;
  else{
   if(d<450){
   if(d<Math.max(600,fThreat+80)&&use()){const a=ptAt(sMe-fw*520,myOff);
    escapeSkills(a);
    if(G.diff>0&&hpP<.15&&d<450)castSum(me,0,a.x,a.y)}
   }
   // 在自家塔下补安全的刀，否则站到塔后
   {const q=jukeTo();if(q&&dist(me,myT)>myT.range){me.intent={type:'move',x:q.x,y:q.y};me.wind=0;return}}
   if(me.wind>0&&me.windT&&me.windT.type==='minion'&&me.windT.alive)return;   // 补刀抬手中，别取消
   const lh=lhPick(me,G.ents.filter(e=>e.alive&&e.type==='minion'&&e.team!==me.team&&dist(e,myT)<myT.range+60&&(!seen||dist(foe,e)>380)));
   if(lh){me.intent={type:'attack',target:lh};return}
   goS(myT.s-fw*260,myOff);return}}
 if(me.retreat==='recall'&&!atF&&hpP>.5&&!laneSafe&&seen&&d<1300)me.retreat=false;   // 回家买装备时被人贴脸：先不回了
 if(me.retreat){
  if(atF){if(hpP>.92&&(!me.maxMp||me.mp>me.maxMp*.8))me.retreat=false;else{me.intent=null;return}}
  else{
   if(d<Math.max(600,fThreat+80)&&use()){const a=ptAt(sMe-fw*520,myOff);
    escapeSkills(a);
    if(G.diff>0&&hpP<.15&&d<450)castSum(me,0,a.x,a.y)}
   const hunted=minionThreat(me,60).length>0;   // 回城前先离开小兵的索敌范围，不然一被打就断
   const safe=((!seen||d>1300)||(me.bush>=0&&!me.seen&&d>650&&foe.bush!==me.bush))&&!hunted&&dist(me,enT)>enT.range+300&&(!NEW||(G.t-(me.hurtAt||-9)>.8&&!me.ignite&&!(me.bleed&&me.bleed.s>0)&&!me.itemBurn));   // 草里没被看见也能回；新打法：还在掉血（流血、点燃、被打）就先走，别反复回城被打断
   if(!safe){const q=jukeTo();if(q){me.intent={type:'move',x:q.x,y:q.y};me.wind=0;return}}
   if(safe){startRecall(me);return}
   goS(FS[me.team],0);return}}
 const foeSafe=seen&&dist(foe,enT)<enT.range+80,canDive=killable&&minsAtEnT>=1&&hpP>.45&&enT.target!==me;
 if(enT.target===me||(inEnT&&minsAtEnT<1&&!canDive)){goS(enT.s-fw*(enT.range+300));return}
 // 对面刚突进到脸上：交反制技能
 const engaged=seen&&d<380&&foe.lastDash&&G.t-foe.lastDash<.7&&G.t-foe.lastDash>=REACT-.1;
 if(engaged&&!me.retreat){
  if(me.kind==='wm'&&me.ce<=0)cast(2);
  else if(me.kind==='duel'&&ready(1))cast(1,.05);
  else if(me.kind==='rage'&&ready(1)&&d<atkRange(me)+foe.r+40)cast(1);
  else if(me.kind==='iron'&&me.w2<=0&&me.pot>me.maxHp*.08)cast(1);
  else if(me.kind==='tryn'&&hpP<.25)cast(3);
  else if(me.kind==='garen'&&ready(1))cast(1);
  else if(me.kind==='sett'&&ready(2)&&me.lock<=0&&d<400+foe.r)settE();
  else if(me.kind==='bleed'&&ready(0)&&me.qHold<=0&&cast(0))me.spaceT=G.t+.75;
  me.counterT=G.t+1.5}
 // 盖伦开 E 转圈时走出旋转范围（他转圈时不能普攻），除非我能杀或者正在梭哈
 if(NEW&&!AIOFF.hero&&seen&&foe.kind==='garen'&&foe.ge>0&&d<GAREN.radius+foe.r+120&&!killable&&!allIn&&plan!=='fight'&&me.stun<=0&&(speedOf(me)>speedOf(foe)+15||d>GAREN.radius-40)){   // 预演明确说“打”就打；走不出去（他更快、我在圈中间）就别白挨，正常还手
  const q=clampPt(me.x+(me.x-foe.x)/(d||1)*320,me.y+(me.y-foe.y)/(d||1)*320);me.intent={type:'move',x:q.x,y:q.y};me.wind=0;return}
 // 打不打：血量、技能冷却、兵线、等级、对方状态
 const nearE=G.ents.filter(e=>e.alive&&e.type==='minion'&&e.team!==me.team&&dist(e,me)<650).length,nearA=allyM.filter(e=>dist(e,me)<650).length;
 let fight;
 if(G.diff===0)fight=seen&&d<D.aggro&&!foeSafe&&hpP>=fP-.1;
 else{let sc=(hpP-fP)+D.bold+(nR-nF)*.1+(nearA-nearE)*(me.lvl<6?.05:.02)+(me.lvl-foe.lvl)*.08;
  if(me.bleed&&me.bleed.s>=3)sc-=.2;if(foe.might>0)sc-=.3;if(foe.ult>0||foe.we>0)sc-=.15;if(me.ult>0||me.we>0||me.might>0||me.dr>0)sc+=.2;
  const lastHitting=foe.wind>0&&foe.windT&&foe.windT.type==='minion';
  if(lastHitting&&d<myReach+60)sc+=.4;                               // 抓补刀：对面抬手打兵时上去换血
  if(fKeyDown)sc+=.32;else if(fKeyUp>=2)sc-=.12;                      // 抓技能：关键技能都交了就打，还在就谨慎
  if(foe.sums[0]>0)sc+=.12;if(me.sums[0]>0)sc-=.05;                   // 对面没闪现更敢打
  if(foe.sums[1]<=0&&hpP<.45)sc-=.1;                                  // 对面点燃在手，自己残血别硬拼
  {const mm=G.ents.filter(e=>e.alive&&e.type==='minion'&&e.team===me.team&&dist(e,foe)<550).length;if(G.t-foe.lastHeroDmg<2)sc+=.04*Math.min(5,mm)} // 对面在我方兵堆里打我会吃兵仇恨
  if(G.t-me.lastHeroDmg<1.5)sc+=.15;                                // 被打了就还手
  if(foe.stun>0||foe.slow>0)sc+=.15;
  if(me.bush>=0&&!me.seen&&d<520)sc+=.15;                             // 蹲草：对面看不到我，先手占便宜
  const midCombo=(me.kind==='blade'&&me.qN>0)||me.qHold>0||me.lock>0||me.ce>0||me.fe>0||(me.kind==='rage'&&me.wBuff>0)||(me.kind==='garen'&&(me.ge>0||me.gq>0))||(me.kind==='sett'&&me.sq>0);
  if(midCombo)sc+=.35;
  if(me.counterT>G.t)sc+=.2;                                        // 刚反制完，接着打                                              // 连招没打完不撤
  else if(!ready(0)&&!ready(1)&&!ready(2))sc-=.25;                      // 技能全在冷却就先拉开
  if(me.kind==='bleed'&&foe.bleed&&foe.bleed.s>=3)sc+=.2;if(me.might>0)sc+=.25;   // 诺手：流血叠得越多越想打，血怒时最凶
  if(!inAAnow)sc-=Math.min(.9,minionTax/me.hp*1.6)+(wall>=3?.15:0);   // 隔着兵堆不硬冲
  if(killable)sc+=1;else if(danger)sc-=.35;
  if(me.disT>G.t&&!killable)sc=Math.min(sc,-.3);                       // 刚换完血，先撤
  if(NEW&&!AIOFF.power){sc+=(powerAt(me)-powerAt(foe))*.6;                                 // 强势期
   if(me.lvl>=6&&ready(3)&&foe.ranks[3]<1)sc+=.3;else if(me.lvl===2&&foe.lvl===1)sc+=.15;   // 先到 6 级、先到 2 级
   if(foe.lvl>=6&&fready(3)&&me.ranks[3]<1)sc-=.25;if(allIn)sc+=.3}
  if(NEW){
   if(!AIOFF.triangle){const cdA=fKeyDown||nR-nF>=2,mnA=nearA>=nearE&&minionTax<me.hp*.12,posA=lastHitting||foe.stun>0||(d<myReach&&d>fThreat-60);const n=cdA+mnA+posA;sc+=n>=2?.15:n===0?-.15:0}   // 冷却、兵线、站位凑够两项才打
   sc+=lvlEdge*.2;if(noTouch)sc-=.5;
   if(!AIOFF.hero){
    if(foe.kind==='garen'&&G.t-(foe.gLastHit??-99)>5&&fP<.85&&d<atkRange(me)+foe.r+me.r+120)sc+=.15;   // 时不时 A 盖伦一下，打断被动回血
    if(me.kind==='tryn'&&me.fury<30&&!killable)sc-=.15;   // 蛮王先攒怒气再打
    if(me.kind==='iron'&&me.dr>1&&d<520)sc+=.25}}   // 铁男被动开着：贴上去持续烧
  if(NEW&&!AIOFF.intent&&intent==='allin')sc+=.15;
  const patient=NEW&&!AIOFF.patient&&!killable&&!lastHitting&&!fKeyDown&&!(foe.stun>0),thr=patient?(AIOFF.intent?.3:(intent==='farm'?TN(me,'fightFarm'):intent==='pressure'?TN(me,'fightPress'):intent==='safe'?TN(me,'fightSafe'):INTENT_FIGHT[intent])-AITEST.aggro*.5):.14;
  me.sc=sc;fight=seen&&d<D.aggro+(killable?300:0)&&sc>(me.fighting?-.12:thr)&&(!foeSafe||canDive)}   // 补兵为主：对面没空档、我也没斩杀时，要明显占优才去换血
 if(plan==='fight')fight=seen&&d<1300&&(SIM||!foeSafe||canDive||simKill);   // 不越塔，除非预演能杀
 else if(plan==='back')fight=false;   // 预演的结论优先；hold 交给下面的启发式判断
 // 兵堆硬门槛：冲过去光挨小兵就要掉三成以上血，又不在普攻范围，就不冲（预演里照常模拟）
 if(fight&&!SIM&&!inAAnow&&!simKill&&(minionTax>me.hp*.25||wall>=3))fight=false;
 // 短换：小技能都交完、短时间回不来，对面还有关键技能，就打完这一套先撤，等冷却回来再上
 if(NEW&&!AIOFF.trade&&fight&&seen&&!killable&&!simKill&&!allIn&&me.fighting&&G.t-foe.lastHeroDmg<1&&![0,1,2].some(i=>me.ranks[i]>0&&me.cds[i]<1.2)&&fKeyUp>=1&&!(me.kind==='blade'&&me.qN>0)&&SHORT_TRADE.has(me.kind)&&!(me.qHold>0)&&!(me.ce>0))me.disT=G.t+1.8;
 if(NEW&&!AIOFF.hero&&me.kind==='garen'&&fight&&!killable&&!simKill&&me.fighting&&G.t-foe.lastHeroDmg<1&&!ready(0)&&!(me.ge>0)&&!(me.gq>0)&&hpP<.8&&fKeyUp>=1)me.disT=G.t+3;   // 盖伦：打完一套退开几秒，让被动回血
 if(NEW&&me.disT>G.t&&!killable&&!simKill&&!allIn&&!(plan==='fight'&&hpP>fP+.1))fight=false;
 if(NEW&&noTouch&&!killable&&!simKill)fight=false;
 // 撤出换血：有位移就用位移拉开（只在这次撤退开始时用一次）
 if(NEW&&!AIOFF.trade&&!fight&&me.disT>G.t&&me.disDashT!==me.disT&&seen&&d<520){me.disDashT=me.disT;const a=ptAt(sMe-fw*520,myOff);
  if(me.kind==='tryn'&&ready(2))castAt(2,a.x,a.y);else if(me.kind==='duel'&&ready(0))castAt(0,a.x,a.y);else if(me.kind==='rage'&&me.e2>0)castAt(2,a.x,a.y)}
 // 追击：对面在跑、我追不上或者对面先进塔，就放弃；追了 2 秒距离没缩短也放弃
 if(seen&&foe.alive){
  const reachNow=myReach+60+(killable&&me.sums[0]<=0&&G.diff===2?400:0),igniteKill=me.sums[1]<=0&&foe.hp<(70+20*me.lvl)*.85&&d<620+foe.r;
  if(fight&&d>reachNow&&!(foe.stun>0)&&!igniteKill){
   const ag=Math.atan2(foe.y-me.y,foe.x-me.x),fv=(foe.vx||0)*Math.cos(ag)+(foe.vy||0)*Math.sin(ag);   // 对面远离我的速度
   const close=speedOf(me)-Math.max(0,fv),tCatch=close>25?(d-reachNow+escapeRange(foe)*.8)/close:99;   // 对面还有位移/闪现能再拉开
   const tSafe=Math.max(0,dist(foe,enT)-enT.range-60)/Math.max(150,speedOf(foe));   // 对面跑进塔要多久
   const hunt=NEW&&!AIOFF.intent&&fP<.25&&hpP>fP+.15;   // 对面残血、我更健康：多追一会儿
   if(fv>60&&(tCatch>tSafe+(hunt?.6:0)||tCatch>(hunt?TN(me,'huntT'):2.2)))me.giveUpT=G.t+2.5;
   if(!me.chase)me.chase={t:G.t,d};else if(G.t-me.chase.t>2){if(d>me.chase.d-90)me.giveUpT=G.t+2.5;me.chase={t:G.t,d}}
  }else me.chase=null;
  if(me.giveUpT>G.t&&d>reachNow&&!(foe.stun>0)&&!igniteKill)fight=false;
 }
 if(NEW&&!AIOFF.intent&&!fight&&!me.retreat&&recallChase(me,foe,seen))fight=true;   // 打断回城
 me.fighting=fight;
 if(fight){me.intent={type:'attack',target:foe};
  if(use()){const inAA=d<atkRange(me)+foe.r+30,justHit=me.atkT>0&&me.wind<=0,sc=me.sc||0,ultOK=NEW&&!AIOFF.ultWait?(killable||hpP<.5||(sc>.4&&(fP<.75||fKeyDown||foe.stun>0)&&G.t-foe.lastHeroDmg<5)):null;   // 大招：能秒、自己危险、或已经换上血/对面技能交完才开，见面不直接交
   if((killable||fP<.35||allIn)&&d<600+foe.r)castSum(me,1);
   if(me.kind==='rage'){   // 鳄鱼：E 上 → A → W 晕 → Q → E 回
    if(d<450&&(ultOK??(killable||hpP<.45||sc>.5)))cast(3);
    const saveW=me.rage>=50&&ready(1)&&d<350&&hpP>=.4;                       // 满怒气优先留给 W 晕人
    if(me.rage>=50&&hpP<.4&&d<400)cast(0);                                    // 残血用强化 Q 回血
    if(me.e2<=0&&ready(2)&&!inAA&&d>250&&d<430+foe.r)cast(2);                 // 第一段 E 冲上去
    if(inAA&&ready(1)&&(justHit||me.rage>=50))cast(1);                         // 平 A 后接 W 重置并眩晕
    if(d<400&&!saveW&&me.wBuff<=0&&(foe.stun>0||!ready(1)))cast(0);           // 晕住了接 Q
    if(me.e2>0&&!(NEW&&!AIOFF.hero&&me.rage>=50&&(ready(0)||ready(1))&&d<450&&me.e2>.8)){if(killable&&d<480)cast(2);
     else if(!ready(0)&&!ready(1)&&me.wBuff<=0&&foe.stun<=.2){const a=ptAt(sMe-fw*480,myOff);if(castAt(2,a.x,a.y))me.disT=G.t+2.5}}   // 换完用第二段 E 撤回
   }else if(me.kind==='blade'){   // 剑魔：W 先手，Q 蓄力时用 E 把距离调到甜区
    if(d<600&&(ultOK??(killable||hpP<.55||sc>.4)))cast(3);
    if(d<760&&me.qN===0&&ready(1))cast(1,.25);
    if(me.lock<=0&&ready(0)&&d<900){const n=me.qN,want=[545,425,200][n],tol=[55,50,60][n],lt=.5,
      px=foe.x+clamp(foe.vx||0,-450,450)*lt*(G.diff===2?1:.5),py=foe.y+clamp(foe.vy||0,-450,450)*lt*(G.diff===2?1:.5),dd=Math.hypot(px-me.x,py-me.y);
     if(Math.abs(dd-want)<=tol||(n>0&&me.qWin<.7)||(n===0&&dd<want+tol&&!ready(2)&&dd>want-200))cast(0,.45);   // 距离对了再出手；窗口快结束就直接放
     else{const ag=Math.atan2(me.y-py,me.x-px),q=clampPt(px+Math.cos(ag)*want,py+Math.sin(ag)*want);me.intent={type:'move',x:q.x,y:q.y};me.wind=0}}   // 先走到甜区距离
    if(me.lock>0&&me.anim&&me.anim.k==='windQ'&&ready(2)){const n=(me.qN+2)%3,want=[545,425,200][n],lt=me.lock,
      px=foe.x+clamp(foe.vx||0,-450,450)*lt,py=foe.y+clamp(foe.vy||0,-450,450)*lt,dd=Math.hypot(px-me.x,py-me.y),off=dd-want;
     if(Math.abs(off)>[80,70,80][n]){const ag=Math.atan2(py-me.y,px-me.x),k=clamp(off,-300,300);castAt(2,me.x+Math.cos(ag)*k,me.y+Math.sin(ag)*k)}}
    else if(me.lock<=0&&!ready(0)&&d>400&&d<650)cast(2);
   }else if(me.kind==='iron'){   // 铁男：E 拉 → Q，对方孤立时优先 Q
    if(d<640+foe.r&&(ultOK??(killable||sc>.25||hpP<.45)))cast(3);
    if(d>280&&d<680&&cast(2,.2))me.eT=G.t;
    const iso=!G.ents.some(e=>e.alive&&e.type==='minion'&&e.team!==me.team&&dist(e,foe)<260);
    if(d<640&&(G.t-(me.eT||-9)<1.2||iso||killable||!ready(2)))cast(0,.5);
    if(NEW&&!AIOFF.hero){if(me.w2>0?(me.shieldT<.7||(recentDmg(me)<me.maxHp*.02&&me.shield<me.maxHp*.08)):((me.pot>me.maxHp*.08&&recentDmg(me)>me.maxHp*.07)||(me.pot>me.maxHp*.05&&hpP<.4)))cast(1)}   // 铁男：对面反打时开盾，打完把剩余护盾转成回血
    else if(me.w2>0?me.shieldT<.7:(me.pot>me.maxHp*.12&&hpP<.85))cast(1);
   }else if(me.kind==='tryn'){
    if(hpP<.18&&d<700)cast(3);
    if(me.ud<=0&&hpP<.35&&me.fury>=50)cast(0);
    if(me.ud>0&&me.ud<.6&&me.fury>=30)cast(0);
    if(d<700&&(sc>.1||killable||(NEW&&!AIOFF.hero&&d<460)))cast(1);   // 蛮王：换血前先 W 降对面攻击力
    if(!inAA&&d>260&&d<700&&(killable||sc>.25||foe.hp/foe.maxHp<.3))cast(2,.2);
   }else if(me.kind==='wm'){   // 武器大师：E 开反击 → W 蓄力 → Q 跳脸，圈里引爆
    if(d<330&&(ultOK??(killable||sc>.3||hpP<.5)))cast(3);
    const eng=!inAA&&d>250&&d<700&&ready(0)&&(killable||sc>.15);
    if(NEW&&!AIOFF.jaxleap){if(eng&&ready(1)&&me.jw<=0)cast(1);if(eng&&(me.jw>0||!ready(1)))cast(0)}   // 武器先跳再开 E：评测显示变差，默认关闭
    else{if(eng&&ready(2)&&me.ce<=0)cast(2);
    if(eng&&ready(1)&&me.jw<=0)cast(1);
    if(eng&&(me.ce>0||!ready(2))&&(me.jw>0||!ready(1)))cast(0)}
    if(me.ce<=0&&ready(2)&&(d<360||(foe.wind>0&&foe.windT===me)))cast(2);
    else if(me.ce>0&&me.cds[2]<=0&&d<360+foe.r*.5&&(me.ce<.9||me.ceN>=3||foe.vx*(foe.x-me.x)+foe.vy*(foe.y-me.y)>0))cast(2);   // 快结束、闪避够多或对方要跑出圈就引爆
    if(inAA&&me.jw<=0&&justHit)cast(1);
   }else if(me.kind==='duel'){
    if(d<520&&(ultOK??(killable||sc>.3||hpP<.45)))cast(3);
    const v=me.vit;if(d<640&&d>170){if(v&&v.t===foe&&v.act<=0&&v.sides.length){const a=v.sides[0]*Math.PI/2;castAt(0,foe.x+Math.cos(a)*170,foe.y+Math.sin(a)*170)}else if(d>320||killable)cast(0)}
    if(inAA)cast(2);
    if(NEW&&!AIOFF.hero&&ready(1)&&d<600&&((foe.wind>0&&foe.windT===me&&(foe.gq>0||foe.wBuff>0||foe.jw>0||foe.critA||foe.sq>0))||(foe.dash&&d<420)||(foe.ce>0&&foe.ce<.35&&d<430)||(foe.kind==='bleed'&&foe.qHold>0&&foe.qHold<.35&&d<480)))cast(1,.05);   // 剑姬：看到对面关键技能出手就格挡
    if(d<700&&((foe.wind>0&&foe.windT===me&&foe.wBuff>0)||(foe.lock>0&&d<500))&&G.diff>0)cast(1,.1);
   }else if(me.kind==='bleed'){   // 诺手：E 拉过来趁减速外圈 Q，平 A 接 W 叠流血，进斩杀线放 R
    const st=foe.bleed?foe.bleed.s:0,rd=(R5([125,250,375],me.ranks[3])+.75*bAD(me))*(1+.2*st);
    if(NEW&&AIOFF.dariusR===false&&st>=5&&d<475+foe.r&&fP<.55)cast(3);   // 诺手满层 R：评测显示变差，默认关闭
    if(d<475+foe.r&&(foe.hp<=rd*(G.diff===2?1:.8)))cast(3);
    if(!inAA&&d>300&&d<530&&ready(2)&&me.qHold<=0&&(ready(0)||st>=3||killable||sc>.3)&&cast(2))me.eT=G.t;
    if(G.t-(me.eT||-9)<1.3&&ready(0)&&me.lock<=0&&cast(0))me.spaceT=G.t+.75;        // 拉到身边：放 Q 并后撤半步让对方落在外圈
    if(inAA&&ready(1)&&me.qHold<=0&&(justHit||G.diff<2))cast(1);
    if(d>220&&d<450&&me.qHold<=0&&cast(0))me.spaceT=G.t+.75;
   }else if(me.kind==='garen'){   // 盖伦：Q 加速贴脸沉默 → E 转起来 → 吃伤害时开 W，进斩杀线放大
    if(ready(3)&&d<400+foe.r&&foe.hp+(foe.shield||0)<garenR())cast(3);
    if(ready(1)&&d<500&&(G.t-me.lastHeroDmg<.4||foe.lock>0||foe.dash||foe.ult>0||foe.might>0))cast(1);
    if(ready(0)&&!(me.ge>0)&&!(me.gq>0)&&d<650&&(!inAA||justHit))cast(0);
    if(ready(2)&&!(me.ge>0)&&!(me.gq>0)&&d<300+foe.r)cast(2);
   }else if(me.kind==='sett'){   // 瑟提：Q 加速贴脸 → E 夹击眩晕 → W 打正中真伤，R 收尾
    if(ready(3)&&d<400+foe.r&&(ultOK??(killable||fP<.45||sc>.5)))cast(3);
    if(ready(0)&&!(me.sq>0)&&d<550)cast(0);
    if(ready(2)&&me.lock<=0&&d<440+foe.r){const E=settEAng(me,foe);if((E.stun||!ready(1)||d<260||fP<.3||killable)&&castAt(2,me.x+Math.cos(E.a)*300,me.y+Math.sin(E.a)*300))me.eT=ready(1)?G.t:-9}
    if(NEW&&!AIOFF.hero&&ready(1)&&me.lock<=0&&recentDmg(me)>me.maxHp*.12&&me.grit>me.maxHp*.15&&d<700)cast(1,SETT.wWindup*.5);   // 瑟提：挨爆发时开 W 吃盾再反打
    if(ready(1)&&me.lock<=0&&!ready(2)&&G.t-(me.eT||-9)>1&&d<650&&(me.grit>me.maxHp*.25||killable||foe.stun>.5||foe.slow>0))cast(1,SETT.wWindup*.5);
   }
   if(G.diff===2&&me.sums[0]<=0&&hpP>.25){const fl=want=>{const k=Math.min(400,d-want);if(k<110)return false;const a=Math.atan2(foe.y-me.y,foe.x-me.x);return castSum(me,0,me.x+Math.cos(a)*k,me.y+Math.sin(a)*k)};
    const st=foe.bleed?foe.bleed.s:0;
    if(me.kind==='bleed'&&me.qHold>0&&me.qHold<.42&&d>455+foe.r*.5&&d<770&&(killable||fP<.45||st>=3))fl(345);   // 诺手闪 Q：蓄力快好时闪进去，让对面落在外圈
    else if(me.kind==='bleed'&&ready(3)&&d>475+foe.r&&d<840&&foe.hp<=(R5([125,250,375],me.ranks[3])+.75*bAD(me))*(1+.2*st)&&fl(380))cast(3);   // 闪 R 斩杀
    else if(me.kind==='garen'&&ready(3)&&d>400+foe.r&&d<780&&foe.hp+(foe.shield||0)<garenR()&&fl(320))cast(3);   // 盖伦闪大
    else if(me.kind==='sett'&&ready(2)&&ready(1)&&d>480&&d<830&&(killable||fP<.35)&&fl(260)){const E=settEAng(me,foe);if(castAt(2,me.x+Math.cos(E.a)*300,me.y+Math.sin(E.a)*300))me.eT=G.t}   // 闪 E 接 W
    else if(me.kind==='rage'&&ready(1)&&me.rage>=50&&killable&&d>atkRange(me)+foe.r+60&&d<560&&fl(120))cast(1);   // 鳄鱼闪 W 晕
    else if((killable||allIn&&fP<.5)&&d>480&&d<850)castSum(me,0,foe.x,foe.y)}}
  if(me.kind==='duel'&&G.diff>0&&me.vit&&me.vit.t===foe&&me.vit.act<=0&&me.vit.sides.length&&me.lock<=0&&!me.dash&&d<560){   // 绕到要害一侧
   const a=Math.atan2(me.y-foe.y,me.x-foe.x);let bs=0,bd=9;for(const sd of me.vit.sides){let da=a-sd*Math.PI/2;da=Math.abs(Math.atan2(Math.sin(da),Math.cos(da)));if(da<bd){bd=da;bs=sd}}
   if(bd>.7){const R=atkRange(me)+foe.r-10,an=bs*Math.PI/2,q=clampPt(foe.x+Math.cos(an)*R,foe.y+Math.sin(an)*R);me.intent={type:'move',x:q.x,y:q.y};me.wind=0}}
  if(me.intent&&me.intent.type==='attack'&&me.intent.target===foe&&d<atkRange(me)+foe.r+30&&me.atkT>.32&&me.wind<=0&&me.lock<=0&&!me.dash&&fKeyUp&&me.kind!=='bleed'){
   // 普攻间隙横移：方向一次选定、持续 1~2 秒，只偶尔换边；靠近路边时优先往路中间走，别左一下右一下地抽
   if(!(me.sideT>G.t)){const keep=me.sideS&&Math.random()<.72;me.sideT=G.t+1+Math.random();
    let s=keep?me.sideS:(me.sideS?-me.sideS:(Math.random()<.5?1:-1));
    if(Math.abs(myOff)>150){const toC=a=>{const aa=Math.atan2(foe.y-me.y,foe.x-me.x)+a*Math.PI/2,q=clampPt(me.x+Math.cos(aa)*90,me.y+Math.sin(aa)*90);return Math.abs(locate(q.x,q.y).off)};if(toC(-s)+20<toC(s))s=-s}
    me.sideS=s}
   const ag=Math.atan2(foe.y-me.y,foe.x-me.x)+me.sideS*Math.PI/2,q=clampPt(me.x+Math.cos(ag)*90,me.y+Math.sin(ag)*90);me.intent={type:'move',x:q.x,y:q.y}}
  if(me.kind==='bleed'&&G.diff>0&&me.spaceT>G.t&&d<290){me.intent={type:'move',x:me.x+(me.x-foe.x)/d*220,y:me.y+(me.y-foe.y)/d*220};me.wind=0} // 蓄力时退半步，让对方落在外圈
  return}
 // 跟住残血：追不上也别放他在线上回城——保持一小段距离贴着走，不进对面塔；他一停下回城就会被上面的打断规则接上
 if(NEW&&!AIOFF.intent&&seen&&foe.alive&&fP<.3&&hpP>.45&&hpP>fP+TN(me,'shadowGap')&&!me.retreat&&d<1400&&d>300){
  const sd=TN(me,'shadowD'),q=clampPt(foe.x+(me.x-foe.x)/d*sd,foe.y+(me.y-foe.y)/d*sd);
  if(Math.hypot(q.x-enT.x,q.y-enT.y)>enT.range+120){me.intent={type:'move',x:q.x,y:q.y};me.wind=0;return}}
 // 卡距离：站在对面技能射程边缘；占优时往前压，劣势或对面关键技能在手时往后退
 const ahead=(me.sc||0)>.2&&!fKeyUp,Rd=Math.min(900,ahead?Math.max(atkRange(foe)+foe.r+me.r+40,fThreat-120):fThreat+50);   // 封顶，免得为了躲突进连兵都不补
 const backPt=()=>{const ag=Math.atan2(me.y-foe.y,me.x-foe.x),q=clampPt(foe.x+Math.cos(ag)*(RdUse+40),foe.y+Math.sin(ag)*(RdUse+40)),lq=locate(q.x,q.y);
  return (me.team?lq.s<locate(foe.x,foe.y).s+1:lq.s>locate(foe.x,foe.y).s-1)?q:ptAt(locate(foe.x,foe.y).s-fw*(RdUse+40),myOff)};
 // 不落下风时正常站位补刀：只躲对面普攻范围，不再为躲突进站到兵线外（真被抓了交给换血和预演）
 const riskOK=NEW&&!AIOFF.farm&&seen&&foe.alive&&!noTouch&&lvlEdge>=0&&hpP>.3&&(me.sc||0)>-.6&&!danger&&!(me.disT>G.t),aaZone=atkRange(foe)+foe.r+me.r+90;let RdUse=(riskOK||(NEW&&!AIOFF.farm&&seen&&hpP>.5&&hpP>=fP-.2&&!danger)||(NEW&&!AIOFF.farm&&seen&&fKeyDown&&hpP>.35&&!danger))?aaZone:Rd;
 const inDanger=seen&&foe.alive&&d<RdUse+(me.inDng?70:0)&&!killable&&dist(me,myT)>myT.range-80;me.inDng=inDanger;   // 退出危险区要多退一点，不在边界上来回进出
 if(G.t>(me.wanT||0)){me.wanT=G.t+rnd(2.5,4.5);me.wanO=clamp((me.wanO||0)+rnd(-90,90),-130,130)}   // 站位的横向偏移：隔几秒小幅漂移，再平滑过去，别每秒随机跳一次
 me.wanOs=(me.wanOs||0)+((me.wanO||0)-(me.wanOs||0))*.06;
 const mins=G.ents.filter(e=>e.alive&&e.seen&&e.type==='minion'&&e.team!==me.team&&dist(e,me)<1000&&(minsAtEnT>=1||dist(e,enT)+atkRange(me)+e.r-30>enT.range+me.r));   // 塔前的兵：我方兵在塔下扛塔，或者站在塔外就够得着，都能补
 const safeM=m=>(!fog||ahead||Math.hypot(m.x-fog.x,m.y-fog.y)>430)&&(!seen||!foe.alive||ahead||dist(m,foe)>(riskOK||(NEW&&!AIOFF.farm&&hpP>.5&&hpP>=fP-.2)?200:Math.min(fThreat*.8,650))||dist(m,myT)<myT.range);     // 对面关键技能在手时，不去它脸前补刀
 if(fog&&!ahead&&Math.hypot(me.x-fog.x,me.y-fog.y)<420&&dist(me,myT)>myT.range){goS(locate(fog.x,fog.y).s-fw*520,-150);return}   // 别贴着对面消失的草走
 if(NEW&&!AIOFF.trade&&me.disT>G.t&&seen&&d<900){const q=jukeTo();if(q){me.intent={type:'move',x:q.x,y:q.y};me.wind=0;return}}   // 换完血钻草，甩掉小兵仇恨和对面视野
 if(mins.length){
  const wantBuy=hpP>.35&&aiSpend(me)>=Math.min(1100,nextCost),waveMine=mins.every(m=>dist(m,myT)<dist(m,enT));
  const atMyT=mins.some(m=>dist(m,myT)<myT.range+100);let push=!foe.alive||d>1900||atMyT||nearE>nearA+3||wantBuy;
  if(NEW&&((seen&&foe.recall>0)||(!seen&&foe.alive&&me.lastFoe&&G.t-me.lastFoe.t>6&&hpP>.5)))push=true;   // 对面回城或不在线上：把线推进塔
  if(intent==='push'&&hpP>.3)push=true;
  if(ahead&&waveMine&&!atMyT&&!wantBuy)push=false;   // 占优且兵线在我方一侧：只补刀不推，把线冻住
  if(me.wind>0&&me.windT&&me.windT.type==='minion'&&me.windT.alive&&me.intent&&me.intent.target===me.windT)return;   // 补刀抬手中，别取消
  const safeMins=mins.filter(safeM),kl=lhPick(me,safeMins);
  if(kl){me.intent={type:'attack',target:kl};return}
  // 推线时对面不在：有自家兵扛塔就拆塔（推塔模式里这就是赢法）
  if(intent==='push'&&enT.alive&&minsAtEnT>=1&&enT.target!==me&&dist(me,enT)<enT.range+500&&(!seen||!foe.alive||d>1100)&&(G.mode==='tower'||!lhSoon(me,safeMins,1))){me.intent={type:'attack',target:enT};return}
  if(NEW&&!AIOFF.wave&&dist(me,myT)<myT.range+250){const pre=towerPrep(me,safeMins,myT);if(pre){me.intent={type:'attack',target:pre};return}}
  // 骗技能：状态好、自己有技能能反打时，隔几秒往前踩半步再退，诱导对面交位移
  if(NEW&&!AIOFF.bait&&riskOK&&hpP>.6&&fKeyUp>=1&&[0,1,2].some(i=>ready(i))&&d<fThreat+250){
   if(!me.baitNext)me.baitNext=G.t+rnd(3,6);if(G.t>=me.baitNext){me.baitNext=G.t+rnd(5,9);me.baitEnd=G.t+.5}
   if(me.baitEnd>G.t){const bR=Math.max(aaZone+20,fThreat-150),ag=Math.atan2(me.y-foe.y,me.x-foe.x),q=clampPt(foe.x+Math.cos(ag)*bR,foe.y+Math.sin(ag)*bR);me.intent={type:'move',x:q.x,y:q.y};me.wind=0;return}}
  {const th=minionThreat(me);if(th.length&&dist(me,myT)>myT.range-100){   // 自家兵没了、对面兵打过来：先退，不管对面英雄在不在   // 对面英雄在场时交给换血/预演逻辑   // 没有兵线掩护被小兵追着打：先退开，把兵拉到自家塔下再补
    const soonT=lhSoon(me,safeMins,.6);if(!soonT||!th.includes(soonT)){goS(sMe-fw*450,myOff);me.wind=0;return}}}
  if(inDanger){const q=backPt();me.intent={type:'move',x:q.x,y:q.y};me.wind=0;return}
  // 补刀压制：占优时，对面去补的兵附近就是我的换血点
  if(ahead&&seen){const bait=G.ents.find(e=>e.alive&&e.type==='minion'&&e.team===me.team&&e.hp<AD(foe)*1.1&&dist(e,foe)<500);
   if(bait){const ag=Math.atan2(bait.y-foe.y,bait.x-foe.x),q=clampPt(foe.x+Math.cos(ag)*Math.min(Rd,myReach-20),foe.y+Math.sin(ag)*Math.min(Rd,myReach-20));me.intent={type:'move',x:q.x,y:q.y};me.wind=0;return}}
  if(push){const soon=lhSoon(me,safeMins,1.2),pm=safeMins.filter(m=>m!==soon||safeMins.length===1);if(pm.length){pm.sort((a,b)=>b.hp-a.hp);   // 推线打血多的兵，残血兵留着自己补
   me.intent={type:'attack',target:pm[0]};
   if(use()&&me.kind!=='sett'&&(!me.maxMp||me.mp>me.maxMp*.5)){const near=pm.filter(m=>dist(m,me)<(me.kind==='rage'?390:me.kind==='garen'?325:440)).length;if(near>=3)castAt(me.kind==='garen'?2:0,pm[0].x,pm[0].y)}return}}
  // A 兵：补不到刀时别干站着——普攻磨血量最低的安全小兵，把兵线清掉，也把下一刀的时机提前（冻线时除外）
  if(NEW&&!AIOFF.aminion&&!(ahead&&waveMine&&!atMyT&&!wantBuy)&&!lhSoon(me,safeMins,.9)){
   const hitD=AD(me)+(me.minionDmg||0),cand=safeMins.filter(m=>dist(m,me)<atkRange(me)+me.r+m.r+25&&m.hp>hitD*1.25).sort((x,y)=>x.hp-y.hp)[0];
   if(cand&&!(seen&&foe.alive&&d<aaZone+60)){me.intent={type:'attack',target:cand};return}}
  const soon=lhSoon(me,safeMins,2);mins.sort((a,b)=>a.hp/a.maxHp-b.hp/b.maxHp);const t=soon||mins[0],lt=locate(t.x,t.y);
  let p=ptAt(lt.s-fw*(atkRange(me)+t.r+(soon?-15:50)),clamp(lt.off+me.wanOs*(soon?.25:.6),-330,330));   // 快能补的兵：站进攻击距离等着
  if(seen&&foe.alive&&Math.hypot(p.x-foe.x,p.y-foe.y)<RdUse)p=backPt();
  if(!soon&&(!seen||d>1300)){for(const e of mins){if(G.ents.some(o=>o.alive&&o.type==='minion'&&o.team===me.team&&dist(o,e)<520))continue;   // 没人扛的兵：站到它的索敌范围外
    const R=e.range+260+me.r+40;if(Math.hypot(p.x-e.x,p.y-e.y)<R){const le=locate(e.x,e.y);p=ptAt(le.s-fw*R,myOff)}}}
  if(G.t>(me.bushPrefT||0)){me.bushPrefT=G.t+rnd(5,9);me.bushPref=Math.random()<.6}
  if(me.bushPref&&seen&&hpP>fP-.1){const bi=nearBush(p.x,p.y,150);if(bi>=0){const q=ptAt(BUSH[bi],HW-135);if(Math.hypot(q.x-foe.x,q.y-foe.y)>Rd-60&&Math.hypot(q.x-p.x,q.y-p.y)<420)p=q}}
  me.intent=Math.hypot(me.x-p.x,me.y-p.y)>45?{type:'move',x:p.x,y:p.y}:null;me.wind=0;
  return}
 if(inDanger){const q=backPt();me.intent={type:'move',x:q.x,y:q.y};return}
 if(minsAtEnT>=1&&dist(me,enT)<1500){me.intent={type:'attack',target:enT};return}
 let hs=myT.s+fw*300;
 if(allyM.length){const ss=allyM.map(m=>locate(m.x,m.y).s);hs=me.team?Math.min(Math.min.apply(null,ss)+220,hs):Math.max(Math.max.apply(null,ss)-220,hs)}
 hs=me.team?Math.max(hs,enT.s+enT.range+300):Math.min(hs,enT.s-enT.range-300);
 const hp2=ptAt(hs,me.wanOs);if(Math.hypot(me.x-hp2.x,me.y-hp2.y)>70)goS(hs,me.wanOs);else me.intent=null;
}
