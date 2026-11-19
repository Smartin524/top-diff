'use strict';

/* =====================================================================
   一、对局逻辑（与画面无关，单位沿用常见 MOBA 的距离单位）
   ===================================================================== */
const $=id=>document.getElementById(id);
const TEAM_COL=['#4aa8ff','#ff5d5d'],TEAM_HEX=[0x4aa8ff,0xff5d5d];
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const rnd=(a,b)=>a+Math.random()*(b-a);
const R5=(a,r)=>a[clamp(r-1,0,a.length-1)];
/* 地图：坐标取自召唤师峡谷左上角（x 向右，y 向下 = 14980 - 游戏内 y）。
   外塔、二塔的位置是真实坐标，兵线中心线按这四座塔和拐角拟合。 */
const PATH=[[1500,9250],[1450,8281],[1150,4539],[1150,2300],[1300,1650],[1750,1300],[2300,1200],[4318,1250],[7943,1500],[8950,1500]];
const HW=430,SEG=[];let TOTAL=0;
for(let i=0;i<PATH.length-1;i++){const a=PATH[i],b=PATH[i+1],dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);SEG.push({ax:a[0],ay:a[1],dx:dx/len,dy:dy/len,len,s0:TOTAL});TOTAL+=len}
const POCKET=[{x:900,y:1010,r:340},{x:2010,y:1960,r:340}]; // 拐角凹室、河道口
function locate(x,y){let best=null;for(const g of SEG){const t=clamp((x-g.ax)*g.dx+(y-g.ay)*g.dy,0,g.len),px=g.ax+g.dx*t,py=g.ay+g.dy*t,d=Math.hypot(x-px,y-py);if(!best||d<best.d)best={d,s:g.s0+t,px,py,off:-(g.dx*(y-py)-g.dy*(x-px))}}return best}
function ptAt(s,off){s=clamp(s,0,TOTAL);off=off||0;let g=SEG[0];for(const q of SEG)if(s>=q.s0)g=q;const t=Math.min(g.len,s-g.s0);return {x:g.ax+g.dx*t+g.dy*off,y:g.ay+g.dy*t-g.dx*off}}
function wdist(x,y){let d=locate(x,y).d-HW;for(const p of POCKET)d=Math.min(d,Math.hypot(x-p.x,y-p.y)-p.r);return d}
const walk=(x,y)=>wdist(x,y)<=0;
function clampPt(x,y){if(walk(x,y))return {x,y};const L=locate(x,y);let bx=L.px+(x-L.px)/L.d*HW,by=L.py+(y-L.py)/L.d*HW,bd=L.d-HW;
 for(const p of POCKET){const d=Math.hypot(x-p.x,y-p.y);if(d-p.r<bd){bd=d-p.r;bx=p.x+(x-p.x)/d*p.r;by=p.y+(y-p.y)/d*p.r}}return {x:bx,y:by}}
function los(x1,y1,x2,y2){const d=Math.hypot(x2-x1,y2-y1),n=Math.ceil(d/110);for(let i=1;i<n;i++){const t=i/n;if(!walk(x1+(x2-x1)*t,y1+(y2-y1)*t))return false}return true}
/* Terrain navigation for the lane and its side pockets.
   The old longitudinal steering could point straight through a concave bank.
   A small cached visibility graph routes through the actual walkable union. */
let laneNavigation=null;
function navClear(a,b){
 // Exact interval coverage avoids missing thin wall wedges between samples.
 const vx=b.x-a.x,vy=b.y-a.y,length2=vx*vx+vy*vy,intervals=[];
 if(length2<1e-12)return wdist(a.x,a.y)<=.001;
 const circle=(x,y,r)=>{
  const dx=a.x-x,dy=a.y-y,B=2*(dx*vx+dy*vy),C=dx*dx+dy*dy-r*r,D=B*B-4*length2*C;
  if(D<0)return;const root=Math.sqrt(D),lo=Math.max(0,(-B-root)/(2*length2)),hi=Math.min(1,(-B+root)/(2*length2));
  if(lo<=hi)intervals.push([lo,hi]);
 };
 for(const g of SEG){
  let lo=0,hi=1;
  const clip=(p,v,min,max)=>{if(Math.abs(v)<1e-12){if(p<min||p>max)hi=-1;return;}let t0=(min-p)/v,t1=(max-p)/v;if(t0>t1)[t0,t1]=[t1,t0];lo=Math.max(lo,t0);hi=Math.min(hi,t1);};
  const dx=a.x-g.ax,dy=a.y-g.ay;
  clip(dx*g.dx+dy*g.dy,vx*g.dx+vy*g.dy,0,g.len);
  clip(-dx*g.dy+dy*g.dx,-vx*g.dy+vy*g.dx,-HW,HW);
  if(lo<=hi)intervals.push([lo,hi]);
  circle(g.ax,g.ay,HW);circle(g.ax+g.dx*g.len,g.ay+g.dy*g.len,HW);
 }
 for(const p of POCKET)circle(p.x,p.y,p.r);
 intervals.sort((x,y)=>x[0]-y[0]);let reach=0;
 for(const [lo,hi] of intervals){if(lo>reach+1e-8)return false;reach=Math.max(reach,hi);if(reach>=1-1e-8)return true;}
 return false;
}
function navigationGraph(){
 if(laneNavigation)return laneNavigation;
 const nodes=PATH.map(([x,y])=>({x,y}));
 for(let s=0;s<=TOTAL;s+=230)for(const off of [-250,0,250])nodes.push(ptAt(s,off));
 nodes.push(ptAt(TOTAL,0));
 for(const p of POCKET){nodes.push({x:p.x,y:p.y});for(let i=0;i<12;i++){const a=i*Math.PI/6;nodes.push({x:p.x+Math.cos(a)*p.r*.65,y:p.y+Math.sin(a)*p.r*.65});}}
 const links=nodes.map(()=>[]);
 for(let i=0;i<nodes.length;i++)for(let j=0;j<i;j++){
  const d=Math.hypot(nodes[i].x-nodes[j].x,nodes[i].y-nodes[j].y);
  if(d<1450&&navClear(nodes[i],nodes[j])){links[i].push([j,d]);links[j].push([i,d]);}
 }
 return laneNavigation={nodes,links};
}
function terrainRoute(start,goal){
 const {nodes,links}=navigationGraph(),n=nodes.length,distances=new Float64Array(n).fill(Infinity),previous=new Int32Array(n).fill(-1),closed=new Uint8Array(n);
 const ends=new Float64Array(n).fill(Infinity);
 for(let i=0;i<n;i++){
  const d=Math.hypot(nodes[i].x-start.x,nodes[i].y-start.y),end=Math.hypot(nodes[i].x-goal.x,nodes[i].y-goal.y);
  if(d<1450&&navClear(start,nodes[i]))distances[i]=d;
  if(end<1450&&navClear(nodes[i],goal))ends[i]=end;
 }
 let last=-1,best=Infinity;
 for(let iteration=0;iteration<n;iteration++){
  let at=-1,score=Infinity;
  for(let i=0;i<n;i++)if(!closed[i]&&distances[i]<score){at=i;score=distances[i];}
  if(at<0||score>=best)break;closed[at]=1;
  if(score+ends[at]<best){best=score+ends[at];last=at;}
  for(const [next,cost] of links[at])if(score+cost<distances[next]){distances[next]=score+cost;previous[next]=at;}
 }
 if(last<0)return [];
 const route=[goal];for(let at=last;at>=0;at=previous[at])route.push(nodes[at]);return route.reverse();
}
function steer(h,x,y){
 const goal=clampPt(x,y);
 if(navClear(h,goal)){h._nav=null;return goal;}
 let route=h._nav;
 if(!route||Math.hypot(route.goal.x-goal.x,route.goal.y-goal.y)>30||!route.points.length){
  route=h._nav={goal,points:terrainRoute(h,goal)};
 }
 // Look ahead only along verified walkable segments; never push into a wall.
 for(let i=route.points.length-1;i>=0;i--)if(navClear(h,route.points[i])){
  const next=route.points[i];route.points.splice(0,i);
  if(Math.hypot(next.x-h.x,next.y-h.y)<.001){route.points.shift();return steer(h,x,y);}
  return next;
 }
 h._nav=null;return {x:h.x,y:h.y};
}

const TPOS=[[981,4539],[4318,1105]],IPOS=[[1512,8281],[7943,1569]];
const FS=[120,TOTAL-120],FOUNT=FS.map(s=>ptAt(s,0)),SPS=[650,TOTAL-650];
const MIDS=(locate(981,4539).s+locate(4318,1105).s)/2,BUSH=[MIDS-950,MIDS,MIDS+950];
/* 缩圈模式：双方 3 级、1000 金币出门，1:30 以两座外塔正中（兵线拐角）为圆心亮起黄色光圈，之后每 45 秒缩一圈：先倒数 25 秒（地上标出下一圈），再用 20 秒收到下一圈。
   圈外每秒掉最大生命值的一定比例（真实伤害，护盾挡不住），越往后越疼；泉水里不掉。死在圈外算对面拿下一血。 */
const STORM={start:90,warn:15,hold:25,shrink:20,c:ptAt(MIDS,0),r:[6200,4400,3000,2000,1250,700,320],dps:[.03,.045,.06,.08,.1,.13,.16]};
function stormAt(t){if(t<STORM.start)return null;
 const T=t-STORM.start,cyc=STORM.hold+STORM.shrink,R=STORM.r,last=R.length-1,i=Math.floor(T/cyc);
 if(i>=last)return {r:R[last],next:R[last],phase:last,left:0,shrinking:false,dps:STORM.dps[last]};
 const u=T-i*cyc,sh=u>STORM.hold,p=sh?(u-STORM.hold)/STORM.shrink:0;
 return {r:R[i]+(R[i+1]-R[i])*p,next:R[i+1],phase:i,left:sh?cyc-u:STORM.hold-u,shrinking:sh,dps:STORM.dps[i]}}
const stormD=(x,y)=>Math.hypot(x-STORM.c.x,y-STORM.c.y);
function stormTick(dt){
 if(G.t>=STORM.start-STORM.warn&&!G.stormWarned){G.stormWarned=true;say(STORM.warn+' 秒后出现缩圈')}
 const s=G.storm=stormAt(G.t);if(!s)return;
 const key=s.phase*2+(s.shrinking?1:0);
 if(G.stormKey!==key){say(G.stormKey===undefined?'缩圈出现，留在黄圈里':s.shrinking?'圈开始缩小':'下一圈已标出');G.stormKey=key;sfx('warn')}
 for(const h of [G.player,G.ai]){
  if(!h.alive||h.stasis>0||atFountain(h)||stormD(h.x,h.y)<=s.r){h.stormOut=0;continue}
  h.stormOut=(h.stormOut||0)+dt;let amt=h.maxHp*s.dps*dt;
  if(h.ud>0)amt=Math.min(amt,Math.max(0,h.hp-R5([30,50,70],h.ranks[3])));
  if(!(h.hpLag>h.hp)){h.hpLag=h.hp;h.lagT=.4}
  h.hp-=amt;h.hurtAt=G.t;h.stormAcc=(h.stormAcc||0)+amt;
  if((h.stormTx=(h.stormTx||0)-dt)<=0){h.stormTx=.5;text(h,'-'+Math.round(h.stormAcc),'#ffd23c');h.stormAcc=0}
  if(h.hp<=0){h.stormDeath=true;h.lastHeroDmg=G.t;kill(enemyHero(h),h)}}}
function bushOf(x,y){const L=locate(x,y);if(L.d>HW||L.off<170)return -1;for(let i=0;i<3;i++)if(Math.abs(L.s-BUSH[i])<280)return i;return -1}
const DEATH=[6,6,8,8,10,12,16,21,26,30,32,35,37,40,42,45,47,50];
// 电脑统一用最高智能；以后做难度只调属性数值，不改打法
const DIFF=[0,0,{think:.06,skill:1,aggro:1150,bold:.18}];
const REACT=.25;   // 看到技能预警后的反应时间（秒），过了才开始躲

// Base stats: Riot Data Dragon 16.22.1, imported by work/import_official_stats.py.
// AD growth cross-checked against the game-resource CharacterRecord snapshot.
// Skill formulas and level-growth curve remain partially simplified; not a full LoL simulation.
const HEROES={
 rage:{name:'雷克顿',mrL:2.05,regenL:0.15,mpRegen:0,mpRegenL:0,hp:660,hpL:111,ad:69,adL:4.15,armor:35,armorL:5.2,mr:28,as:0.665,asL:0.0275,ms:345,range:125,regen:1.6,mp:0,mpL:0,res:'怒气',
  order:[0,2,1,0,0,3,0,2,0,2,3,2,2,1,1,3,1,1],
  skills:[
   {key:'Q',name:"巨鳄狂袭",cd:[7, 7, 7, 7, 7],desc:'挥砍周围，造成 60~180 + 100% 额外攻击力伤害并回血，命中英雄回得更多。<b>强化</b>：伤害更高，回血三倍'},
   {key:'W',name:"冷酷捕猎",cd:[16, 14, 12, 10, 8],desc:'重置普攻，下次普攻连击两下并眩晕 0.75 秒。<b>强化</b>：连击三下，眩晕 1.5 秒'},
   {key:'E',name:"横冲直撞",cd:[16, 14.5, 13, 11.5, 10],desc:'冲刺 450，造成 40~160 + 90% 额外攻击力伤害，命中后 4 秒内可再冲一次。<b>强化第二段</b>：伤害 +50%，削减护甲'},
   {key:'R',name:"终极统治",cd:[120, 100, 80],desc:'变大 15 秒：生命上限 +300/500/700，持续获得怒气，并灼烧身边敌人'}],
  passive:'被动：普攻和技能攒怒气，满 50 时下个技能强化。脱战 12 秒后流失。'},
 bleed:{name:'德莱厄斯',mrL:2.05,regenL:0.19,mpRegen:1.32,mpRegenL:0.07,hp:652,hpL:114,ad:64,adL:5.0,armor:37,armorL:5.2,mr:32,as:0.625,asL:0.01,ms:340,range:175,regen:2,mp:263,mpL:58,res:'法力',
  order:[0,1,2,0,0,3,0,2,0,2,3,2,2,1,1,3,1,1],
  skills:[
   {key:'Q',name:"大杀四方",cd:[9, 7.75, 6.5, 5.25, 4],cost:[25, 30, 35, 40, 45],desc:'蓄力 0.75 秒后挥出一圈，外圈刀刃造成 50~170 + 100%~140% 攻击力伤害，命中英雄回血；内圈伤害很低'},
   {key:'W',name:"致残打击",cd:[5, 5, 5, 5, 5],cost:[40, 40, 40, 40, 40],desc:'重置普攻，下次普攻额外造成 40%~60% 攻击力伤害，减速 90% 1 秒'},
   {key:'E',name:"无情铁手",cd:[26, 23.5, 21, 18.5, 16],cost:[70, 60, 50, 40, 30],desc:'把前方扇形内的敌人拉到身前，减速 40%。被动：无视 20%~40% 护甲'},
   {key:'R',name:"诺克萨斯断头台",cd:[120, 100, 80],cost:[100, 100, 0],desc:'跃向敌方英雄，造成 125/250/375 + 75% 额外攻击力真实伤害，每层流血 +20%。击杀则刷新'}],
  passive:'被动：普攻和刀刃命中叠流血，最多 5 层。对英雄叠满进入血怒，攻击力大幅提高。'}
};
const ITEMS={"boots": {"name": "鞋子", "cost": 300, "riotId": "1001", "from": [], "tier": "component", "ms": 25, "boots": 1, "txt": "+25 移速"}, "i1006": {"name": "治疗宝珠", "cost": 300, "riotId": "1006", "from": [], "tier": "component", "txt": "合成组件"}, "belt": {"name": "巨人腰带", "cost": 900, "riotId": "1011", "from": ["ruby"], "tier": "component", "hp": 350, "txt": "+350 生命值"}, "i1018": {"name": "灵巧披风", "cost": 600, "riotId": "1018", "from": [], "tier": "component", "crit": 0.15, "txt": "+15% 暴击率"}, "rod": {"name": "爆裂魔杖", "cost": 850, "riotId": "1026", "from": [], "tier": "component", "ap": 45, "txt": "+45 法强"}, "ruby": {"name": "红水晶", "cost": 400, "riotId": "1028", "from": [], "tier": "component", "hp": 150, "txt": "+150 生命值"}, "cloth": {"name": "布甲", "cost": 300, "riotId": "1029", "from": [], "tier": "component", "armor": 15, "txt": "+15 护甲"}, "chain": {"name": "锁子甲", "cost": 800, "riotId": "1031", "from": ["cloth"], "tier": "component", "armor": 40, "txt": "+40 护甲"}, "i1033": {"name": "抗魔斗篷", "cost": 400, "riotId": "1033", "from": [], "tier": "component", "mr": 20, "txt": "+20 魔抗"}, "sword": {"name": "长剑", "cost": 350, "riotId": "1036", "from": [], "tier": "component", "ad": 10, "txt": "+10 攻击力"}, "pick": {"name": "十字镐", "cost": 875, "riotId": "1037", "from": [], "tier": "component", "ad": 25, "txt": "+25 攻击力"}, "heavy": {"name": "暴风之剑", "cost": 1300, "riotId": "1038", "from": [], "tier": "component", "ad": 40, "txt": "+40 攻击力"}, "i1042": {"name": "短剑", "cost": 250, "riotId": "1042", "from": [], "tier": "component", "atkSpeed": 0.1, "txt": "+10% 攻速"}, "i1043": {"name": "反曲之弓", "cost": 700, "riotId": "1043", "from": ["i1042"], "tier": "component", "atkSpeed": 0.15, "txt": "+15% 攻速"}, "tome": {"name": "增幅典籍", "cost": 400, "riotId": "1052", "from": [], "tier": "component", "ap": 20, "txt": "+20 法强"}, "i1053": {"name": "吸血鬼节杖", "cost": 900, "riotId": "1053", "from": ["sword"], "tier": "component", "ad": 15, "vamp": 0.07, "txt": "+15 攻击力，+7% 吸血"}, "dshield": {"name": "多兰之盾", "cost": 450, "riotId": "1054", "from": [], "tier": "component", "hp": 110, "starter": 1, "regen": 0.8, "minion": 5, "recov": 1, "txt": "+110 生命值，持续回血，承伤后恢复，打小兵 +5"}, "dblade": {"name": "多兰之刃", "cost": 450, "riotId": "1055", "from": [], "tier": "component", "hp": 80, "ad": 10, "starter": 1, "txt": "+80 生命值，+10 攻击力"}, "dring": {"name": "多兰之戒", "cost": 400, "riotId": "1056", "from": [], "tier": "component", "hp": 90, "ap": 18, "starter": 1, "regen": 0.8, "txt": "+90 生命值，+18 法强，每秒回复 0.8 生命（无蓝英雄同样生效）"}, "i1057": {"name": "负极斗篷", "cost": 850, "riotId": "1057", "from": ["i1033"], "tier": "component", "mr": 45, "txt": "+45 魔抗"}, "i1058": {"name": "无用大棒", "cost": 1200, "riotId": "1058", "from": [], "tier": "component", "ap": 65, "txt": "+65 法强"}, "potion": {"name": "生命药水", "cost": 50, "riotId": "2003", "from": [], "tier": "component", "consum": true, "txt": "15 秒回复 120 生命，按 1 使用"}, "i2019": {"name": "钢铁印章", "cost": 1100, "riotId": "2019", "from": ["cloth", "sword", "cloth"], "tier": "component", "armor": 30, "ad": 15, "txt": "+30 护甲，+15 攻击力"}, "i2021": {"name": "掘道钻头", "cost": 1150, "riotId": "2021", "from": ["sword", "ruby"], "tier": "component", "hp": 250, "ad": 15, "txt": "+250 生命值，+15 攻击力"}, "i2022": {"name": "荧尘", "cost": 250, "riotId": "2022", "from": [], "tier": "component", "haste": 5.0, "txt": "+5 技能急速"}, "i2420": {"name": "探索者的护臂", "cost": 1600, "riotId": "2420", "from": ["tome", "cloth", "tome"], "tier": "component", "ap": 40, "armor": 25, "txt": "+40 法强，+25 护甲"}, "i2508": {"name": "命定灰烬", "cost": 900, "riotId": "2508", "from": ["tome"], "tier": "component", "ap": 30, "txt": "+30 法强"}, "i3006": {"name": "狂战士胫甲", "cost": 1100, "riotId": "3006", "from": ["boots", "i1042", "i1042"], "tier": "component", "ms": 45, "atkSpeed": 0.3, "boots": 2, "txt": "+45 移速，+30% 攻速"}, "i3031": {"name": "无尽之刃", "cost": 3500, "riotId": "3031", "from": ["heavy", "pick", "i1018"], "tier": "legendary", "crit": 0.25, "ad": 75, "txt": "+25% 暴击率，+75 攻击力"}, "i3033": {"name": "凡性的提醒", "cost": 3000, "riotId": "3033", "from": ["i3123", "i3035", "i1018"], "tier": "legendary", "crit": 0.25, "ad": 35, "txt": "+25% 暴击率，+35 攻击力"}, "i3035": {"name": "最后的轻语", "cost": 1450, "riotId": "3035", "from": ["sword", "sword"], "tier": "component", "ad": 20, "txt": "+20 攻击力"}, "i3044": {"name": "净蚀", "cost": 1100, "riotId": "3044", "from": ["ruby", "sword"], "tier": "component", "hp": 200, "ad": 15, "txt": "+200 生命值，+15 攻击力"}, "i3046": {"name": "幻影之舞", "cost": 2650, "riotId": "3046", "from": ["i1042", "i3086", "i1042"], "tier": "legendary", "crit": 0.25, "atkSpeed": 0.65, "movePct": 0.1, "txt": "+25% 暴击率，+65% 攻速，+10% 移速"}, "boots2": {"name": "铁板靴", "cost": 1200, "riotId": "3047", "from": ["boots", "cloth"], "tier": "component", "ms": 45, "armor": 25, "boots": 2, "txt": "+45 移速，+25 护甲"}, "i3051": {"name": "缚炉之斧", "cost": 1200, "riotId": "3051", "from": ["sword", "i1042", "sword"], "tier": "component", "ad": 20, "atkSpeed": 0.2, "txt": "+20 攻击力，+20% 攻速"}, "i3053": {"name": "斯特拉克的挑战护手", "cost": 3200, "riotId": "3053", "from": ["pick", "i2021", "ruby"], "tier": "legendary", "hp": 400, "txt": "+400 生命值"}, "i3057": {"name": "耀光", "cost": 900, "riotId": "3057", "from": ["i2022"], "tier": "component", "haste": 10.0, "txt": "+10 技能急速"}, "i3065": {"name": "振奋盔甲", "cost": 2700, "riotId": "3065", "from": ["i3211", "i3067"], "tier": "legendary", "mr": 50, "hp": 400, "haste": 10.0, "txt": "+50 魔抗，+400 生命值，+10 技能急速"}, "i3066": {"name": "带翼的月板甲", "cost": 800, "riotId": "3066", "from": ["ruby"], "tier": "component", "hp": 200, "movePct": 0.04, "txt": "+200 生命值，+4% 移速"}, "i3067": {"name": "燃烧宝石", "cost": 800, "riotId": "3067", "from": ["ruby", "i2022"], "tier": "component", "hp": 200, "haste": 10.0, "txt": "+200 生命值，+10 技能急速"}, "i3068": {"name": "日炎圣盾", "cost": 2800, "riotId": "3068", "from": ["i6660", "chain", "ruby"], "tier": "legendary", "hp": 350, "armor": 50, "haste": 10.0, "txt": "+350 生命值，+50 护甲，+10 技能急速"}, "i3071": {"name": "黑色切割者", "cost": 3000, "riotId": "3071", "from": ["i3044", "i3067", "pick"], "tier": "legendary", "hp": 400, "ad": 45, "haste": 20.0, "txt": "+400 生命值，+45 攻击力，+20 技能急速"}, "i3074": {"name": "贪欲九头蛇", "cost": 3300, "riotId": "3074", "from": ["i3077", "i1053", "i3133"], "tier": "legendary", "ad": 65, "vamp": 0.12, "haste": 15.0, "txt": "+65 攻击力，+12% 吸血，+15 技能急速"}, "i3075": {"name": "荆棘之甲", "cost": 2450, "riotId": "3075", "from": ["i3076", "chain", "ruby"], "tier": "legendary", "hp": 150, "armor": 75, "txt": "+150 生命值，+75 护甲"}, "i3076": {"name": "棘刺背心", "cost": 800, "riotId": "3076", "from": ["cloth", "cloth"], "tier": "component", "armor": 30, "txt": "+30 护甲"}, "i3077": {"name": "提亚马特", "cost": 1200, "riotId": "3077", "from": ["sword", "sword"], "tier": "component", "ad": 25, "txt": "+25 攻击力"}, "i3078": {"name": "三相之力", "cost": 3333, "riotId": "3078", "from": ["i3057", "i3044", "i3051"], "tier": "legendary", "hp": 333, "ad": 36, "atkSpeed": 0.3, "haste": 15.0, "txt": "+333 生命值，+36 攻击力，+30% 攻速，+15 技能急速"}, "i3082": {"name": "守望者铠甲", "cost": 1000, "riotId": "3082", "from": ["cloth", "cloth"], "tier": "component", "armor": 40, "txt": "+40 护甲"}, "i3083": {"name": "狂徒铠甲", "cost": 3100, "riotId": "3083", "from": ["belt", "belt", "i3801"], "tier": "legendary", "hp": 1000, "txt": "+1000 生命值"}, "i3086": {"name": "狂热", "cost": 1200, "riotId": "3086", "from": ["i1018", "i1042"], "tier": "component", "crit": 0.15, "atkSpeed": 0.15, "movePct": 0.04, "txt": "+15% 暴击率，+15% 攻速，+4% 移速"}, "i3108": {"name": "恶魔法典", "cost": 850, "riotId": "3108", "from": ["tome", "i2022"], "tier": "component", "ap": 25, "haste": 10.0, "txt": "+25 法强，+10 技能急速"}, "i3111": {"name": "水银之靴", "cost": 1250, "riotId": "3111", "from": ["boots", "i1033"], "tier": "component", "mr": 20, "ms": 45, "boots": 2, "txt": "+20 魔抗，+45 移速"}, "i3115": {"name": "纳什之牙", "cost": 2900, "riotId": "3115", "from": ["i1043", "rod", "i3108"], "tier": "legendary", "ap": 80, "atkSpeed": 0.5, "haste": 15.0, "txt": "+80 法强，+50% 攻速，+15 技能急速"}, "i3116": {"name": "瑞莱的冰晶节杖", "cost": 2600, "riotId": "3116", "from": ["rod", "belt", "tome"], "tier": "legendary", "hp": 400, "ap": 65, "txt": "+400 生命值，+65 法强"}, "i3123": {"name": "死刑宣告", "cost": 800, "riotId": "3123", "from": ["sword"], "tier": "component", "ad": 15, "txt": "+15 攻击力"}, "i3133": {"name": "考尔菲德的战锤", "cost": 1050, "riotId": "3133", "from": ["sword", "i2022", "sword"], "tier": "component", "ad": 20, "haste": 10.0, "txt": "+20 攻击力，+10 技能急速"}, "i3143": {"name": "兰顿之兆", "cost": 2700, "riotId": "3143", "from": ["i3082", "belt"], "tier": "legendary", "hp": 350, "armor": 75, "txt": "+350 生命值，+75 护甲"}, "i3147": {"name": "幽魂面具", "cost": 1300, "riotId": "3147", "from": ["tome", "ruby"], "tier": "component", "hp": 200, "ap": 30, "txt": "+200 生命值，+30 法强"}, "i3153": {"name": "破败王者之刃", "cost": 3200, "riotId": "3153", "from": ["i1053", "i1043", "pick"], "tier": "legendary", "ad": 40, "atkSpeed": 0.25, "vamp": 0.1, "txt": "+40 攻击力，+25% 攻速，+10% 吸血"}, "i3157": {"name": "中娅沙漏", "cost": 3250, "riotId": "3157", "from": ["i1058", "i2420"], "tier": "legendary", "ap": 105, "armor": 50, "txt": "+105 法强，+50 护甲"}, "i3158": {"name": "明朗之靴", "cost": 900, "riotId": "3158", "from": ["boots", "i2022"], "tier": "component", "ms": 45, "haste": 10.0, "boots": 2, "txt": "+45 移速，+10 技能急速"}, "i3211": {"name": "幽魂斗篷", "cost": 1250, "riotId": "3211", "from": ["ruby", "i1033", "i1006"], "tier": "component", "mr": 35, "hp": 200, "txt": "+35 魔抗，+200 生命值"}, "i3742": {"name": "亡者的板甲", "cost": 2900, "riotId": "3742", "from": ["i3066", "ruby", "chain"], "tier": "legendary", "hp": 350, "armor": 55, "movePct": 0.04, "txt": "+350 生命值，+55 护甲，+4% 移速"}, "i3748": {"name": "巨型九头蛇", "cost": 3300, "riotId": "3748", "from": ["i3077", "i2021", "belt"], "tier": "legendary", "hp": 600, "ad": 40, "txt": "+600 生命值，+40 攻击力"}, "i3801": {"name": "晶体护腕", "cost": 800, "riotId": "3801", "from": ["ruby", "i1006"], "tier": "component", "hp": 200, "txt": "+200 生命值"}, "i4401": {"name": "自然之力", "cost": 2800, "riotId": "4401", "from": ["i1057", "ruby", "i3066"], "tier": "legendary", "mr": 55, "hp": 400, "movePct": 0.04, "txt": "+55 魔抗，+400 生命值，+4% 移速"}, "i4633": {"name": "裂隙制造者", "cost": 3100, "riotId": "4633", "from": ["i3147", "i3108"], "tier": "legendary", "hp": 350, "ap": 70, "haste": 15.0, "txt": "+350 生命值，+70 法强，+15 技能急速"}, "i6333": {"name": "死亡之舞", "cost": 3300, "riotId": "6333", "from": ["i2019", "pick", "i3133"], "tier": "legendary", "armor": 50, "ad": 60, "haste": 15.0, "txt": "+50 护甲，+60 攻击力，+15 技能急速"}, "i6610": {"name": "焚天", "cost": 3100, "riotId": "6610", "from": ["i2021", "i3133"], "tier": "legendary", "hp": 400, "ad": 40, "haste": 10.0, "txt": "+400 生命值，+40 攻击力，+10 技能急速"}, "i6631": {"name": "挺进破坏者", "cost": 3300, "riotId": "6631", "from": ["i3077", "i3044", "i1042"], "tier": "legendary", "hp": 450, "ad": 40, "atkSpeed": 0.25, "txt": "+450 生命值，+40 攻击力，+25% 攻速"}, "i6653": {"name": "兰德里的折磨", "cost": 3000, "riotId": "6653", "from": ["i3147", "i2508"], "tier": "legendary", "hp": 300, "ap": 60, "txt": "+300 生命值，+60 法强"}, "i6660": {"name": "斑比的熔渣", "cost": 900, "riotId": "6660", "from": ["ruby", "i2022"], "tier": "component", "hp": 150, "haste": 5.0, "txt": "+150 生命值，+5 技能急速"}, "i6665": {"name": "千变者贾修", "cost": 3200, "riotId": "6665", "from": ["belt", "chain", "i1057"], "tier": "legendary", "mr": 45, "hp": 350, "armor": 45, "txt": "+45 魔抗，+350 生命值，+45 护甲"}};
/* Equipment rules: every advertised local effect has one owner here.
   itemProc/debt distinguish secondary damage, preventing recursive triggers. */
const ITEM_RULES={
 i3071:{text:'切割：物理伤害削减英雄 6% 护甲，最多 30%，持续 6 秒。'},
 i6631:{text:'顺劈：普攻溅射 30% 攻击力。主动（15秒）：周围造成 80% 攻击力伤害，减速 35% 3 秒并获得 35% 移速。',active:15},
 i3078:{text:'咒刃：施法后下一次普攻额外造成 200% 基础攻击力伤害，1.5 秒冷却。'},
 i3053:{text:'救主：降至 30% 生命时获得 60% 额外生命护盾，持续 4 秒，60 秒冷却。'},
 i6610:{text:'光盾打击：攻击英雄额外造成 50% 基础攻击力伤害，回复 40 + 6% 已损生命，6 秒冷却。'},
 i6333:{text:'无视痛苦：30% 非真实承伤转为 3 秒持续扣血；击杀英雄清除剩余扣血并回复 15% 最大生命。'},
 i3074:{text:'顺劈：普攻溅射 30% 攻击力。主动（10秒）：周围造成 100% 攻击力伤害，并回复对英雄伤害的 25%。',active:10},
 i3748:{text:'巨像：普攻附加 1.5% 最大生命伤害，并溅射 3% 最大生命。主动（10秒）：重置普攻，下一击额外附加 5% 最大生命伤害。',active:10},
 i3153:{text:'破败打击：普攻附加目标 8% 当前生命物理伤害，对小兵最多 100。攻击英雄减速 20% 1 秒，10 秒冷却。'},
 i3046:{text:'幽影：攻击提供 8% 移速，持续 3 秒。'},
 i3031:{text:'完美：暴击伤害从 175% 提升至 205%。'},
 i3033:{text:'败血：物理伤害使目标治疗效果降低 40%，持续 3 秒。附加 30% 护甲穿透。'},
 i4633:{text:'虚空腐蚀：与英雄交战每秒提升 2% 伤害，最多 8%；满层获得 8% 全能吸血。额外生命的 2% 转为法强。'},
 i6653:{text:'折磨：技能使目标燃烧 3 秒，每秒受到 2% 最大生命魔法伤害。'},
 i3116:{text:'冰结：技能伤害减速目标 30%，持续 1 秒。'},
 i3115:{text:'啃咬：普攻附加 15 + 15% 法强魔法伤害。'},
 i3157:{text:'主动（120秒）：凝滞 2.5 秒，无法行动，免疫伤害。',active:120},
 i3065:{text:'无尽生机：受到的治疗提升 25%。'},
 i3075:{text:'荆棘：被普攻时反弹 15 + 15% 额外护甲魔法伤害，使攻击者重伤 3 秒。'},
 i3143:{text:'坚忍：受到暴击伤害降低 30%。主动（60秒）：周围敌人减速 70%，持续 2 秒。',active:60},
 i6665:{text:'虚空韧性：与英雄持续交战 5 秒后，非真实承伤降低 20%。'},
 i3068:{text:'献祭：每秒对周围敌人造成 15 + 1% 额外生命魔法伤害。'},
 i3742:{text:'沉船者：移动积攒气势，满层下一次普攻附加 100 魔法伤害并减速 30% 1 秒。'},
 i4401:{text:'吸收：受到魔法伤害后，额外降低 15% 魔法伤害并获得 8% 移速，持续 5 秒。'},
 i3083:{text:'狂徒之心：6 秒未受伤且额外生命至少 1500 时，每秒回复 5% 最大生命。'},
 boots2:{text:'镀层：受到普攻伤害降低 10%。'},
 i3111:{text:'韧性：眩晕持续时间降低 30%。'},
 i3057:{text:'咒刃：施法后下一次普攻附加 100% 基础攻击力，1.5 秒冷却。'},
 i3077:{text:'顺劈：普攻溅射 20% 攻击力。'},
 i3076:{text:'荆棘：被普攻反弹 10 魔法伤害，使攻击者重伤 3 秒。'},
 i3123:{text:'败血：物理伤害使目标重伤 3 秒。'},
 i2420:{text:'主动（整场限一次）：凝滞 2.5 秒，无法行动，免疫伤害。',active:99999}
};
const hasItem=(h,id)=>!!h.items?.includes(id);
const extraHealth=h=>Math.max(0,h.maxHp-h.def.hp-h.def.hpL*growthUnits(h.lvl));
const baseAttack=h=>h.def.ad+h.def.adL*growthUnits(h.lvl);
function equipmentStats(h){
 h.itemHaste=0;h.itemCrit=0;h.itemAS=0;h.itemMove=0;h.itemMR=0;
 h.itemCD=h.itemCD||{};h.itemState=h.itemState||{fight:0,combatAt:-99,hurtAt:-99,debt:0};
 for(const id of h.items){const it=ITEMS[id];h.itemHaste+=it.haste||0;h.itemCrit+=it.crit||0;h.itemAS+=it.atkSpeed||0;h.itemMove+=it.movePct||0;h.itemMR+=it.mr||0;}
 h.itemCrit=Math.min(1,h.itemCrit);
}
function equipmentIncoming(src,h,amount,type,opt){
 if(!h.items||opt.debt)return amount;const s=h.itemState;
 if((src._inAA||src.type==='minion')&&!opt.itemProc&&hasItem(h,'boots2'))amount*=.9;
 if(src._inAA&&(src.itemCritSwing||src.critA)&&hasItem(h,'i3143'))amount*=.7;
 if(type!=='true'&&hasItem(h,'i6665')&&s.fight>=5)amount*=.8;
 if(type==='magic'&&hasItem(h,'i4401')){if(s.force>0)amount*=.85;s.force=5;}
 if(type!=='true'&&hasItem(h,'i6333')){s.debt+=amount*.3;s.debtRate=s.debt/3;amount*=.7;}
 if(hasItem(h,'i3053')&&h.hp-amount<h.maxHp*.3&&!(h.itemCD.i3053>0)){
  h.itemCD.i3053=60;h.shield=Math.max(h.shield,extraHealth(h)*.6);h.shieldT=4;
 }
 s.hurtAt=G.t;return amount;
}
function equipmentDamage(src,t,amount,type,opt){
 if(amount<=0||opt.debt)return;
 if(src.type==='hero'&&t.type==='hero'){src.itemState.combatAt=G.t;t.itemState.combatAt=G.t;}
 if(opt.itemProc)return;
 if(src.type==='hero'){
  if(type==='phys'&&hasItem(src,'i3071')){t.cutStacks=Math.min(5,(t.cutT>0?t.cutStacks:0)+1);t.cutT=6;}
  if(type==='phys'&&(hasItem(src,'i3033')||hasItem(src,'i3123')))t.gw=3;
  if(!src._inAA&&t.type!=='tower'){
   if(hasItem(src,'i3116'))slow(t,.7,1);
   if(hasItem(src,'i6653'))t.itemBurn={src,time:3,tick:0};
  }
  if(hasItem(src,'i4633')&&src.itemState.fight>=4&&src.alive)heal0(src,amount*.08);
 }
 if((src._inAA||src.type==='minion')&&t.type==='hero'&&(hasItem(t,'i3075')||hasItem(t,'i3076'))){
  src.gw=3;damage(t,src,hasItem(t,'i3075')?15+.15*Math.max(0,t.armor-t.def.armor-t.def.armorL*(t.lvl-1)):10,'magic',{itemProc:true});
 }
}
function equipmentHit(h,t){
 if(!t.alive||!h.alive)return;const s=h.itemState,proc=(n,type='phys')=>{if(t.alive)damage(h,t,n,type,{itemProc:true});};
 if(s.spellblade&&!(h.itemCD.spellblade>0)&&(hasItem(h,'i3078')||hasItem(h,'i3057'))){s.spellblade=false;h.itemCD.spellblade=1.5;proc(baseAttack(h)*(hasItem(h,'i3078')?2:1));}
 if(hasItem(h,'i3153')){proc(Math.min(t.type==='minion'?100:Infinity,t.hp*.08));if(t.type==='hero'&&!(h.itemCD.bork>0)){slow(t,.8,1);h.itemCD.bork=10;}}
 if(hasItem(h,'i3115'))proc(15+.15*h.ap,'magic');
 if(hasItem(h,'i3748')){proc(h.maxHp*(s.titanic?.065:.015));s.titanic=false;}
 if(t.type==='hero'&&hasItem(h,'i6610')&&!(h.itemCD.sundered>0)){h.itemCD.sundered=6;proc(baseAttack(h)*.5);heal0(h,40+.06*(h.maxHp-h.hp));}
 if(hasItem(h,'i3046'))s.phantom=3;
 if(hasItem(h,'i3742')&&s.momentum>=100){s.momentum=0;proc(100,'magic');slow(t,.7,1);}
 const splash=hasItem(h,'i3748')?h.maxHp*.03:hasItem(h,'i3074')||hasItem(h,'i6631')?AD(h)*.3:hasItem(h,'i3077')?AD(h)*.2:0;
 if(splash)for(const e of foes(h.team))if(e!==t&&e.type!=='tower'&&dist(e,t)<280)damage(h,e,splash,'phys',{itemProc:true});
}
function equipmentTick(h,dt){
 const s=h.itemState;for(const k in h.itemCD)h.itemCD[k]=Math.max(0,h.itemCD[k]-dt);
 for(const k of ['force','phantom','stride'])s[k]=Math.max(0,(s[k]||0)-dt);
 h.stasis=Math.max(0,(h.stasis||0)-dt);
 s.fight=G.t-s.combatAt<5?Math.min(6,s.fight+dt):0;
 s.momentum=hasItem(h,'i3742')?Math.min(100,(s.momentum||0)+(h.moving?20:-10)*dt):0;
 if(s.debt>0){const n=Math.min(s.debt,(s.debtRate||s.debt/3)*dt);s.debt-=n;damage(h,h,n,'true',{debt:true,itemProc:true,dot:true});}
 if(hasItem(h,'i3083')&&extraHealth(h)>=1500&&G.t-s.hurtAt>6)heal0(h,h.maxHp*.05*dt);
 if(hasItem(h,'i3068')){s.sunTick=(s.sunTick||0)-dt;if(s.sunTick<=0){s.sunTick=1;for(const e of foes(h.team))if(e.type!=='tower'&&dist(h,e)<325+e.r)damage(h,e,15+extraHealth(h)*.01,'magic',{itemProc:true,dot:true});}}
}
function activateItem(h,index){
 const id=h.items[index],rule=ITEM_RULES[id];if(!rule?.active||!h.alive||h.stun>0||h.stasis>0||h.recall>0||h.itemCD[id]>0)return false;
 if(id==='i2420'&&h.itemState.armguardUsed)return false;
 h.itemCD[id]=rule.active;sfx(id==='i3157'||id==='i2420'?'stasis':'item',h.x,h.y,h.isPlayer?1:.6);
 if(id==='i3157'||id==='i2420'){h.stasis=2.5;h.wind=0;h.dash=null;h.grab=null;h.lock=2.5;h.itemState.armguardUsed=true;fx('pillar',{x:h.x,y:h.y,c:0xffdd73,life:2.5});return true;}
 if(id==='i3748'){h.itemState.titanic=true;h.atkT=0;h.wind=0;return true;}
 if(id==='i6631')h.itemState.stride=3;
 for(const e of foes(h.team))if(e.type!=='tower'&&dist(e,h)<450+e.r){
  if(id==='i3143')slow(e,.3,2);
  else{const dealt=damage(h,e,AD(h)*(id==='i6631'?.8:1),'phys',{itemProc:true});if(id==='i6631')slow(e,.65,3);else if(e.type==='hero')heal0(h,dealt*.25);}
 }
 fx('ring',{x:h.x,y:h.y,r:450,c:0xd5c080,life:.35});return true;
}
// A purchase plan consumes each owned component at most once, even in nested recipes.
function itemPlan(h,id){
 const used=new Set();let credit=0;
 function consume(part){const n=h.items.findIndex((v,i)=>v===part&&!used.has(i));if(n>=0){used.add(n);credit+=ITEMS[part].cost;return;}for(const child of ITEMS[part]?.from||[])consume(child);}
 for(const part of ITEMS[id].from||[])consume(part);
 return {cost:Math.max(0,ITEMS[id].cost-credit),used};
}

for(const [id,r] of Object.entries(ITEM_RULES))if(ITEMS[id])ITEMS[id].txt+='。'+r.text;

Object.assign(HEROES,{
 blade:{name:'亚托克斯',mrL:2.05,regenL:0.1,mpRegen:0,mpRegenL:0,hp:650,hpL:114,ad:60,adL:5.0,armor:38,armorL:4.8,mr:32,as:0.651,asL:0.025,ms:345,range:175,regen:0.6,mp:0,mpL:0,res:'嗜血',
  order:[0,2,1,0,0,3,0,2,0,2,3,2,2,1,1,3,1,1],
  skills:[
   {key:'Q',name:"暗裔利刃",cd:[14, 12, 10, 8, 6],desc:'可连放三次：直线 → 扇形 → 圆形，伤害逐段提升。打中<b>甜区</b>伤害 +75% 并击飞'},
   {key:'W',name:"恶火束链",cd:[18, 16.5, 15, 13.5, 12],desc:'甩出锁链，命中造成魔法伤害并减速；1.5 秒后目标还在范围内会被拽回'},
   {key:'E',name:"暗影冲决",cd:[9, 8, 7, 6, 5],desc:'冲刺 300 并重置普攻。被动：对英雄造成伤害时回血'},
   {key:'R',name:"大灭",cd:[120, 100, 80],desc:'10 秒内攻击力 +20/30/40%、治疗效果提升并加速；参与击杀延长 5 秒'}],
  passive:'被动：每隔 22~10 秒强化下一次普攻：射程 +50，附带目标 4%~10% 最大生命伤害并回血。命中英雄缩短冷却。'},
 iron:{name:'莫德凯撒',mrL:2.05,regenL:0.15,mpRegen:0,mpRegenL:0,hp:645,hpL:104,ad:61,adL:4.0,armor:37,armorL:4.2,mr:32,as:0.625,asL:0.01,ms:335,range:175,regen:1,mp:0,mpL:0,res:'护盾储备',
  order:[0,2,1,0,0,3,0,2,0,2,3,2,2,1,1,3,1,1],
  skills:[
   {key:'Q',name:"破灭之锤",cd:[8, 7, 6, 5, 4],desc:'0.5 秒后向前砸下，造成 80~220 + 120% 额外攻击力 + 70% 法强魔法伤害；只砸中一个敌人时伤害 +30%~50%'},
   {key:'W',name:"不坏之身",cd:[12, 11, 10, 9, 8],desc:'储存造成和承受的伤害，施放后转为护盾；再按一次把剩余护盾转为治疗'},
   {key:'E',name:"断魂一扼",cd:[16, 14, 12, 10, 8],desc:'把前方敌人拉近，造成 60~140 + 60% 法强魔法伤害。被动：5%~15% 法术穿透'},
   {key:'R',name:"轮回绝境",cd:[120, 110, 100],desc:'把敌方英雄拖进幽冥单挑 7 秒，并偷取其 10% 属性'}],
  passive:'被动：命中英雄三次后进入黑暗升腾 5 秒：普攻附带魔法伤害，持续伤害身边敌人并加速。'}});
Object.assign(HEROES,{
 wm:{name:'贾克斯',mrL:2.05,regenL:0.11,mpRegen:1.64,mpRegenL:0.14,hp:650,hpL:103,ad:68,adL:4.25,armor:36,armorL:4.2,mr:32,as:0.638,asL:0.034,ms:350,range:125,regen:1.7,mp:339,mpL:52,res:'法力',
  order:[2,1,0,1,1,3,1,0,1,0,3,0,0,2,2,3,2,2],
  skills:[
   {key:'Q',name:"跳斩",cd:[8, 7.5, 7, 6.5, 6],cost:[50, 50, 50, 50, 50],desc:'跳向 700 内的敌方单位，造成 65~225 + 100% 额外攻击力伤害'},
   {key:'W',name:"蓄力一击",cd:[7, 6, 5, 4, 3],cost:[30, 30, 30, 30, 30],desc:'重置普攻，下次普攻或跳斩附带 50~190 + 60% 法强魔法伤害'},
   {key:'E',name:"反击风暴",cd:[17, 15, 13, 11, 9],cost:[50, 60, 70, 80, 90],desc:'2 秒内闪避普攻、减免范围技能伤害，结束时眩晕身边敌人 1 秒；每闪避一次伤害 +20%。可再按提前结束'},
   {key:'R',name:"武器大师",cd:[110, 100, 90],cost:[100, 100, 100],desc:'被动：每第三次普攻附带魔法伤害。主动：伤害身边敌人；命中英雄后 8 秒内获得双抗，被动改为每两次普攻触发'}],
  passive:'被动：每次普攻叠一层攻速，最多 8 层，2.5 秒不攻击清空。'},
 duel:{name:'菲奥娜',mrL:2.05,regenL:0.11,mpRegen:1.6,mpRegenL:0.14,hp:620,hpL:105,ad:66,adL:3.3,armor:33,armorL:4.7,mr:32,as:0.69,asL:0.032,ms:345,range:150,regen:1.7,mp:300,mpL:60,res:'法力',
  order:[0,2,1,0,0,3,0,2,0,2,3,2,2,1,1,3,1,1],
  skills:[
   {key:'Q',name:"破空斩",cd:[13, 11.25, 9.5, 7.75, 6],cost:[20, 20, 20, 20, 20],desc:'突进 400 并刺击附近敌人，造成 70~110 + 90%~110% 额外攻击力伤害，可以打要害。命中后冷却减半'},
   {key:'W',name:"劳伦特心眼刀",cd:[24, 22, 20, 18, 16],cost:[50, 50, 50, 50, 50],desc:'0.75 秒内格挡所有伤害和控制，然后向前刺出，造成魔法伤害并减速 50%；格挡到控制则改为眩晕 2 秒'},
   {key:'E',name:"夺命连刺",cd:[11, 10, 9, 8, 7],cost:[40, 40, 40, 40, 40],desc:'重置普攻，接下来两次普攻加攻速：第一下减速，第二下必定暴击'},
   {key:'R',name:"无双挑战",cd:[110, 90, 70],cost:[100, 100, 100],desc:'标出敌方英雄四个方向的要害，持续 8 秒。全部击破或击杀后生成胜利领域，持续回血'}],
  passive:'被动：敌方英雄身上会出现一个方向的要害，从该方向命中造成目标 3% 最大生命真实伤害，回血并加速。'}});
Object.assign(HEROES,{tryn:{name:'泰达米尔',mrL:2.05,regenL:0.18,mpRegen:0,mpRegenL:0,hp:696,hpL:108,ad:66,adL:4.5,armor:33,armorL:4.8,mr:32,as:0.67,asL:0.034,ms:345,range:175,regen:1.7,mp:0,mpL:0,res:'狂怒',
  order:[0,2,1,0,0,3,0,2,0,2,3,2,2,1,1,3,1,1],
  skills:[
   {key:'Q',name:"嗜血杀戮",cd:[12, 12, 12, 12, 12],desc:'被动：损失生命越多攻击力越高。主动：消耗全部狂怒回血'},
   {key:'W',name:"蔑视",cd:[14, 14, 14, 14, 14],desc:'850 内敌方英雄攻击力降低 4 秒，背对你的还会被减速'},
   {key:'E',name:"旋风斩",cd:[12, 11, 10, 9, 8],desc:'旋转冲刺 660，造成 80~240 + 100% 额外攻击力伤害。暴击缩短冷却'},
   {key:'R',name:"无尽怒火",cd:[120, 100, 80],desc:'获得 50/75/100 狂怒，5 秒内不会死亡。被眩晕时也能放'}],
  passive:'被动：普攻、暴击和击杀攒狂怒，每点 +0.5% 暴击率。脱战 8 秒后流失。'}});
Object.assign(HEROES,{garen:{name:'盖伦',mrL:1.55,regenL:0.1,mpRegen:0,mpRegenL:0,hp:690,hpL:98,ad:69,adL:4.5,armor:38,armorL:4.2,mr:32,as:0.625,asL:0.0365,ms:340,range:175,regen:1.6,mp:0,mpL:0,res:'坚韧',
 order:[2,0,1,2,2,3,2,0,2,0,3,0,0,1,1,3,1,1],
 skills:[
 {key:'Q',name:"致命打击",cd:[8, 8, 8, 8, 8],desc:'解除减速并加速。下一次普攻额外造成 30~150 + 50% 攻击力伤害，沉默 1.5 秒'},
 {key:'W',name:"勇气",cd:[22, 19.5, 17, 14.5, 12],desc:'4 秒内减伤 25%~41%，并获得短暂护盾和韧性。被动：击杀单位叠加双抗'},
 {key:'E',name:"审判",cd:[9, 8.25, 7.5, 6.75, 6],desc:'旋转 3 秒，可移动，持续伤害周围敌人；同一目标命中 6 次后削减其 25% 护甲。再按结束'},
 {key:'R',name:"德玛西亚正义",cd:[120, 100, 80],desc:'对 400 内敌方英雄造成 125/200/275 + 已损生命 25%/30%/35% 的真实伤害'}],
 passive:'坚韧：8 秒未受到英雄或防御塔伤害后，持续回复生命。'}});
Object.assign(HEROES,{sett:{name:'瑟提',mrL:2.05,regenL:0.1,mpRegen:0,mpRegenL:0,hp:670,hpL:114,ad:60,adL:4.0,armor:33,armorL:4.7,mr:28,as:0.625,asL:0.0175,ms:340,range:125,regen:1.4,mp:0,mpL:0,res:'豪意',
 order:[0,2,1,0,0,3,0,1,0,1,3,1,1,2,2,3,2,2],
 skills:[{key:'Q',name:"屈人之威",cd:[9, 8, 7, 6, 5],desc:'朝敌方英雄移动时加速并重置普攻；接下来两次普攻附带目标最大生命百分比伤害'},
 {key:'W',name:"蓄意轰拳",cd:[18, 16.5, 15, 13.5, 12],desc:'消耗全部豪意获得护盾，蓄力后打出重拳；正中区域造成真实伤害'},
 {key:'E',name:"强手裂颅",cd:[16, 14.5, 13, 11.5, 10],desc:'拉拢两侧敌人，造成伤害并减速 70%；两侧都拉到时改为眩晕 1 秒'},
 {key:'R',name:"叹为观止",cd:[120, 100, 80],desc:'抱住敌方英雄跃起砸落，造成 200/300/400 + 被抱目标额外生命 40%/50%/60% 的范围伤害'}],
 passive:'被动：左右拳交替，右拳更快、伤害更高。损失生命越多回复越快。承受伤害积累豪意。'}});
const HERO_META={"rage": {"title": "荒漠屠夫"}, "bleed": {"title": "诺克萨斯之手"}, "blade": {"title": "暗裔剑魔"}, "iron": {"title": "铁铠冥魂"}, "wm": {"title": "武器大师"}, "duel": {"title": "无双剑姬"}, "tryn": {"title": "蛮族之王"}, "garen": {"title": "德玛西亚之力"}, "sett": {"title": "腕豪"}};
const PV={sett:['#a4657a','#321e32','#efd7ae'],garen:['#4776ab','#152c48','#e5d2a4'],tryn:['#d08a5a','#3a1c12','#fff3e6'],wm:['#c08a3e','#2b1d0e','#fff0d0'],duel:['#7fb4d8','#16263a','#f2f8ff'],rage:['#e0a257','#4a3113','#efe8d6'],bleed:['#5d7aa3','#1c2534','#ffd76a'],blade:['#c0392b','#2a0d10','#f6dada'],iron:['#4f8f78','#10201b','#b8ffd9']};
let G=null,pick='rage',foePick='rand',diff=1,mode='std';

function mkUnit(o){return Object.assign({x:0,y:0,r:40,hp:100,maxHp:100,ad:10,armor:0,mr:0,range:100,atkCd:1,atkT:0,alive:true,stun:0,slow:0,slowF:1,target:null,face:0,bleed:null,shred:0,shredT:0,reveal:0,bush:-1,seen:true,moving:false,anim:null},o)}
// Numeric source: Riot Data Dragon 16.22.1 + game-resource snapshot retrieved 2026-11-17.
// Resource mirror: https://raw.communitydragon.org/latest/game/data/characters/{id}/{id}.bin.json
// Preserve the snapshot in work/official-data; this table contains raw rank-indexed values (index 0 is unlearned).
const CHAMPION_DATA={
  "rage": {
    "spells": {
      "RenektonPreExecute": {"BaseDamagePerHit":[-10.0,5.0,20.0,35.0,50.0,65.0,80.0],"TotalADPerHit":[0.75,0.75,0.75,0.75,0.75,0.75,0.75],"StunDuration":[0.75,0.75,0.75,0.75,0.75,0.75,0.75],"EnragedStunDuration":[1.5,1.5,1.5,1.5,1.5,1.5,1.5],"BonusFuryVsChamps":[10.0,10.0,10.0,10.0,10.0,10.0,10.0],"BuffDuration":[6.0,6.0,6.0,6.0,6.0,6.0,6.0]},
      "RenektonPredator": {"FuryPerAttack":[5.0,5.0,5.0,5.0,5.0,5.0,5.0],"FuryIncreasePercent":[0.5,0.5,0.5,0.5,0.5,0.5,0.5],"LowHealthPercentThreshold":[0.5,0.5,0.5,0.5,0.5,0.5,0.5],"InCombatDuration":[12.0,12.0,12.0,12.0,12.0,12.0,12.0],"FuryCost":[50.0,50.0,50.0,50.0,50.0,50.0,50.0]},
      "RenektonDice": {"BaseDamage":[0.0,30.0,60.0,90.0,120.0,150.0,0.0]},
      "RenektonSliceAndDice": {"BaseDamage":[10.0,40.0,70.0,100.0,130.0,160.0,190.0],"BaseADRatio":[0.9,0.9,0.9,0.9,0.9,0.9,0.9],"EnragedBaseDamage":[25.0,70.0,115.0,160.0,205.0,250.0,295.0],"EnragedADRatio":[1.35,1.35,1.35,1.35,1.35,1.35,1.35],"EnragedArmorShred":[22.5,25.0,27.5,30.0,32.5,35.0,37.5],"ShredTimer":[4.0,4.0,4.0,4.0,4.0,4.0,4.0],"MinionRageGeneration":[2.0,2.0,2.0,2.0,2.0,2.0,2.0],"ChampionRageGeneration":[10.0,10.0,10.0,10.0,10.0,10.0,10.0],"FuryMax":[30.0,30.0,30.0,30.0,30.0,30.0,30.0],"DiceTimer":[4.0,4.0,4.0,4.0,4.0,4.0,4.0],"BaseDashSpeed":[750.0,750.0,750.0,750.0,750.0,750.0,750.0]},
      "RenektonCleave": {"BaseDamage":[30.0,60.0,90.0,120.0,150.0,180.0,210.0],"BaseADRatio":[1.0,1.0,1.0,1.0,1.0,1.0,1.0],"BaseMinionHeal":[1.0,2.0,3.0,4.0,5.0,6.0,7.0],"MinionHealADRatio":[0.02,0.02,0.02,0.02,0.02,0.02,0.02],"ChampHeal":[4.0,12.0,20.0,28.0,36.0,44.0,52.0],"ChampionHealADRatio":[0.17,0.17,0.17,0.17,0.17,0.17,0.17],"BasicHealCap":[25.0,50.0,75.0,100.0,125.0,150.0,175.0],"EmpoweredBaseDamage":[45.0,90.0,135.0,180.0,225.0,270.0,315.0],"EmpoweredADRatio":[1.4,1.4,1.4,1.4,1.4,1.4,1.4],"EmpoweredHealCap":[100.0,200.0,300.0,400.0,500.0,600.0,700.0],"EmpoweredHealMultiplier":[3.0,3.0,3.0,3.0,3.0,3.0,3.0],"Range":[400.0,400.0,400.0,400.0,400.0,400.0,400.0],"UltimateRangeMod":[1.2,1.2,1.2,1.2,1.2,1.2,1.2],"MinionFuryGain":[2.5,2.5,2.5,2.5,2.5,2.5,2.5],"ChampionFuryGain":[10.0,10.0,10.0,10.0,10.0,10.0,10.0],"FuryGainCap":[30.0,30.0,30.0,30.0,30.0,30.0,30.0]},
      "RenektonReignOfTheTyrant": {"HealthGain":[100.0,300.0,500.0,700.0,900.0,1100.0,1300.0],"AuraDamagePerSecond":[-30.0,60.0,150.0,240.0,330.0,420.0,510.0],"FuryPerSecond":[5.0,5.0,5.0,5.0,5.0,5.0,5.0],"FuryOnCast":[20.0,20.0,20.0,20.0,20.0,20.0,20.0],"BuffDuration":[15.0,15.0,15.0,15.0,15.0,15.0,15.0],"TickRate":[0.5,0.5,0.5,0.5,0.5,0.5,0.5]}
    },
    "adGrowth": 4.15, "attackSpeedRatio": 0.665, "windup": 0.177305
  },
  "bleed": {
    "spells": {
      "DariusNoxianTacticsONH": {"SlowPercent":[90.0,90.0,90.0,90.0,90.0,90.0,90.0],"PercentCDRefund":[50.0,50.0,50.0,50.0,50.0,50.0,50.0],"ADRatio":[1.5,1.4,1.45,1.5,1.55,1.6,1.65],"SlowDuration":[1.0,1.0,1.0,1.0,1.0,1.0,1.0]},
      "DariusHemoMarker": {"MonsterMod":[2.5,2.5,2.5,2.5,2.5,2.5,2.5],"SecondsPerTick":[1.26,1.26,1.26,1.26,1.26,1.26,1.26],"BleedDuration":[5.0,5.0,5.0,5.0,5.0,5.0,5.0],"MaxStacks":[5.0,5.0,5.0,5.0,5.0,5.0,5.0]},
      "DariusCleave": {"MissingHealthHeal":[17.0,17.0,17.0,17.0,17.0,17.0,17.0],"TotalADRatio":[90.0,100.0,110.0,120.0,130.0,140.0,150.0],"BaseDamage":[10.0,50.0,80.0,110.0,140.0,170.0,200.0],"InnerCircleDamagePercent":[35.0,35.0,35.0,35.0,35.0,35.0,35.0],"MissingHealPercent":[51.0,51.0,51.0,51.0,51.0,51.0,51.0]},
      "DariusAxeGrabCone": {"PassivePercentArmorPen":[20.0,20.0,25.0,30.0,35.0,40.0,45.0],"SlowPercent":[40.0,40.0,40.0,40.0,40.0,40.0,40.0],"SlowDuration":[1.0,1.0,1.0,1.0,1.0,1.0,1.0]},
      "DariusExecute": {"RBaseDamage":[0.0,125.0,250.0,375.0,500.0,625.0,750.0],"RDamagePercentPerHemoStack":[0.2,0.2,0.2,0.2,0.2,0.2,0.2],"RRecastDuration":[20.0,20.0,20.0,20.0,20.0,20.0,20.0]}
    },
    "adGrowth": 5.0, "attackSpeedRatio": 0.625, "windup": 0.2
  },
  "blade": {
    "spells": {
      "AatroxR": {"RDuration":[10.0,10.0,10.0,10.0,10.0,10.0,10.0],"RERechargeBonus":[0.5,0.5,0.5,0.5,0.5,0.5,0.5],"RMovementSpeed":[0.1,0.15,0.2,0.25,0.3,0.35,0.4],"RMovementSpeedBonus":[0.4,0.6,0.8,1.0,1.2,1.4,1.6],"RTotalADAmp":[0.1,0.2,0.3,0.4,0.5,0.6,0.7],"RBonusADRange":[75.0,75.0,75.0,75.0,75.0,75.0,75.0],"RSpeedMinDuration":[3.0,3.0,3.0,3.0,3.0,3.0,3.0],"RFXExtraDuration":[0.6,0.6,0.6,0.6,0.6,0.6,0.6],"RPercentBloodWellToBoostToMax":[0.8,0.8,0.8,0.8,0.8,0.8,0.8],"RHealingAmp":[0.25,0.5,0.75,1.0,1.25,1.5,1.75],"RExtension":[5.0,5.0,5.0,5.0,5.0,5.0,5.0],"RFearRadius":[600.0,600.0,600.0,600.0,600.0,600.0,600.0],"RMinionFearDuration":[3.0,3.0,3.0,3.0,3.0,3.0,3.0],"RChampionFearDuration":[1.0,1.0,1.0,1.0,1.0,1.0,1.0]},
      "AatroxQ": {"QBaseDamage":[-5.0,10.0,25.0,40.0,55.0,70.0,85.0],"QTotalADRatio":[0.525,0.6,0.675,0.75,0.825,0.9,0.975],"QSweetSpotBonus":[0.75,0.75,0.75,0.75,0.75,0.75,0.75],"QKnockupDuration":[0.25,0.25,0.25,0.25,0.25,0.25,0.25],"QRampBonus":[0.25,0.25,0.25,0.25,0.25,0.25,0.25],"QMonsterBonus":[25.0,25.0,25.0,25.0,25.0,25.0,25.0],"QExtensionTime":[4.0,4.0,4.0,4.0,4.0,4.0,4.0]},
      "AatroxPassive": {"PBonusAARange":[50.0,50.0,50.0,50.0,50.0,50.0,50.0],"PChargeRate":[2.0,2.0,2.0,2.0,2.0,2.0,2.0],"PDamageTADBonusLevel1":[0.15,0.15,0.15,0.15,0.15,0.15,0.15],"PDamageTADBonusLevel18":[0.25,0.25,0.25,0.25,0.25,0.25,0.25],"PStructureCap":[100.0,100.0,100.0,100.0,100.0,100.0,100.0],"PHealShieldReduction":[0.4,0.4,0.4,0.4,0.4,0.4,0.4],"PDebuffDuration":[3.0,3.0,3.0,3.0,3.0,3.0,3.0],"PHealingMinionMod":[0.25,0.25,0.25,0.25,0.25,0.25,0.25],"PHealingRatio":[1.0,1.0,1.0,1.0,1.0,1.0,1.0]},
      "AatroxW": {"WBaseDamage":[20.0,30.0,40.0,50.0,60.0,70.0,80.0],"WBonusADRatio":[0.4,0.4,0.4,0.4,0.4,0.4,0.4],"WSlowPercentage":[-0.25,-0.25,-0.275,-0.3,-0.325,-0.35,-0.35],"WSlowDuration":[1.5,1.5,1.5,1.5,1.5,1.5,1.5],"WTotalADRatio":[0.4,0.4,0.4,0.4,0.4,0.4,0.4]},
      "AatroxE": {"ESpellVamp":[16.0,16.0,16.0,16.0,16.0,16.0,16.0],"EBonusAD":[5.0,15.0,25.0,35.0,45.0,55.0,65.0],"EResistancePerAD":[5.0,10.0,15.0,20.0,25.0,30.0,35.0],"EDashSpeed":[800.0,800.0,800.0,800.0,800.0,800.0,800.0],"EMaxRange":[300.0,300.0,300.0,300.0,300.0,300.0,300.0],"EDuration":[1.5,1.5,1.5,1.5,1.5,1.5,1.5],"EBaseRechargeTime":[30.0,26.0,22.0,18.0,14.0,10.0,6.0],"EMinRange":[75.0,75.0,75.0,75.0,75.0,75.0,75.0],"ESpellVampEmpowered":[16.0,16.0,16.0,16.0,16.0,16.0,16.0],"EVampHPRatio":[0.013,0.013,0.013,0.013,0.013,0.013,0.013]}
    },
    "adGrowth": 5.0, "attackSpeedRatio": 0.651, "windup": 0.3
  },
  "iron": {
    "spells": {
      "MordekaiserQ": {"QBaseDamage":[45.0,80.0,115.0,150.0,185.0,220.0,255.0],"APRatio":[0.7,0.7,0.7,0.7,0.7,0.7,0.7],"IsolationScalar":[1.25,1.3,1.35,1.4,1.45,1.5,1.55],"IsolationTooltip":[0.25,0.3,0.35,0.4,0.45,0.5,0.55],"MaceStartDistance":[400.0,400.0,400.0,400.0,400.0,400.0,400.0],"MaceLength":[625.0,625.0,625.0,625.0,625.0,625.0,625.0],"RectangleWidth":[160.0,160.0,160.0,160.0,160.0,160.0,160.0],"ADRatio":[1.2,1.2,1.2,1.2,1.2,1.2,1.2]},
      "MordekaiserW": {"Duration":[5.0,5.0,5.0,5.0,5.0,5.0,5.0],"DamageConversion":[0.45,0.45,0.45,0.45,0.45,0.45,0.45],"BaseShield":[0.05,0.05,0.05,0.05,0.05,0.05,0.05],"HealingPercent":[0.325,0.35,0.375,0.4,0.425,0.45,0.475],"MinionPenalty":[0.25,0.25,0.25,0.25,0.25,0.25,0.25],"DamageTakenConversion":[0.075,0.075,0.075,0.075,0.075,0.075,0.075],"MaxHealthCap":[0.3,0.3,0.3,0.3,0.3,0.3,0.3],"TimeBeforeDecay":[1.0,1.0,1.0,1.0,1.0,1.0,1.0],"DecayPerSecond":[0.005,0.005,0.005,0.005,0.005,0.005,0.005]},
      "MordekaiserE": {"Damage":[40.0,60.0,80.0,100.0,120.0,140.0,160.0],"DelayBeforeMovement":[0.5,0.5,0.5,0.5,0.5,0.5,0.5],"MaxDistance":[550.0,550.0,550.0,550.0,550.0,550.0,550.0],"KnockTowardsDistance":[250.0,250.0,250.0,250.0,250.0,250.0,250.0],"StandAsideRange":[900.0,900.0,900.0,900.0,900.0,900.0,900.0],"MagicPen":[0.025,0.05,0.075,0.1,0.125,0.15,0.175]},
      "MordekaiserR": {"SpiritRealmDuration":[7.0,7.0,7.0,7.0,7.0,7.0,7.0],"StatStealPercentScalar":[0.1,0.1,0.1,0.1,0.1,0.1,0.1],"ZoneRadius":[1200.0,1200.0,1200.0,1200.0,1200.0,1200.0,1200.0],"GhostAPRatio":[0.6,0.6,0.6,0.6,0.6,0.6,0.6]},
      "MordekaiserPassive": {"CombatTrackingDuration":[4.0,4.0,4.0,4.0,4.0,4.0,4.0],"MaximumStacks":[3.0,3.0,3.0,3.0,3.0,3.0,3.0],"PercentAPAddedToAutos":[0.4,0.4,0.4,0.4,0.4,0.4,0.4],"FuryForQHit":[1.0,1.0,1.0,1.0,1.0,1.0,1.0],"FuryForAutoHit":[1.0,1.0,1.0,1.0,1.0,1.0,1.0],"FuryForEHit":[1.0,1.0,1.0,1.0,1.0,1.0,1.0],"DoTRadius":[375.0,375.0,375.0,375.0,375.0,375.0,375.0],"MovementSpeed":[0.03,0.03,0.03,0.03,0.03,0.03,0.03]},
      "MordekaiserSkin54Manager": {"StatsStolenToNextForm":[325.0,325.0,325.0,325.0,325.0,325.0,325.0],"SecondsOutOfCombatTillTransform":[5.0,5.0,5.0,5.0,5.0,5.0,5.0]}
    },
    "adGrowth": 4.0, "attackSpeedRatio": 0.625, "windup": 0.3
  },
  "wm": {
    "spells": {
      "JaxPassive": {"BuffDuration":[2.5,2.5,2.5,2.5,2.5,2.5,2.5],"MaxStacks":[8.0,8.0,8.0,8.0,8.0,8.0,8.0],"FallOffRate":[0.35,0.35,0.35,0.35,0.35,0.35,0.35],"BelvethVsJaxQuestRewardStacks":[5.0,5.0,5.0,5.0,5.0,5.0,5.0]},
      "JaxW": {"Damage":[15.0,50.0,85.0,120.0,155.0,190.0,225.0],"StructureMod":[0.5,0.5,0.5,0.5,0.5,0.5,0.5]},
      "JaxR": {"Duration":[8.0,8.0,8.0,8.0,8.0,8.0,8.0],"PassiveBaseDamage":[20.0,75.0,130.0,185.0,240.0,295.0,350.0],"PassiveFallOffTime":[2.5,2.5,2.5,2.5,2.5,2.5,2.5],"BaseResists":[30.0,45.0,60.0,75.0,90.0,105.0,120.0],"ResistsPerExtraTarget":[15.0,20.0,25.0,30.0,35.0,40.0,45.0],"MRMult":[0.6,0.6,0.6,0.6,0.6,0.6,0.6],"SwingDamageBase":[25.0,100.0,175.0,250.0,325.0,400.0,475.0],"AoESize":[375.0,375.0,375.0,375.0,375.0,375.0,375.0],"StructureMod":[0.5,0.5,0.5,0.5,0.5,0.5,0.5]},
      "JaxE": {"BaseDamage":[10.0,40.0,70.0,100.0,130.0,160.0,190.0],"StunDuration":[1.0,1.0,1.0,1.0,1.0,1.0,1.0],"PercentIncreasedPerDodge":[0.2,0.2,0.2,0.2,0.2,0.2,0.2],"MaxDodgesForDamageIncrease":[5.0,5.0,5.0,5.0,5.0,5.0,5.0],"PercentHealthDamage":[4.0,4.0,4.0,4.0,4.0,4.0,4.0],"DodgeDuration":[2.0,2.0,2.0,2.0,2.0,2.0,2.0],"AoEDamageReduction":[25.0,25.0,25.0,25.0,25.0,25.0,25.0],"APRatio":[0.7,0.7,0.7,0.7,0.7,0.7,0.7]},
      "JaxQ": {"Damage":[25.0,65.0,105.0,145.0,185.0,225.0,265.0]}
    },
    "adGrowth": 4.25, "attackSpeedRatio": 0.638, "windup": 0.20811
  },
  "duel": {
    "spells": {
      "FioraPassive": {"PassiveDamageADRatio":[0.0004,0.0004,0.0004,0.0004,0.0004,0.0004,0.0004],"PassiveDamageBase":[0.03,0.03,0.03,0.03,0.03,0.03,0.03],"MovementSpeedDuration":[2.0,2.0,2.0,2.0,2.0,2.0,2.0]},
      "FioraQ": {"Damage":[60.0,70.0,80.0,90.0,100.0,110.0,120.0],"bADRatio":[0.85,0.9,0.95,1.0,1.05,1.1,1.15],"CDRefundPercent":[0.5,0.5,0.5,0.5,0.5,0.5,0.5]},
      "FioraR": {"MarkDuration":[8.0,8.0,8.0,8.0,8.0,8.0,8.0],"PassiveAS":[0.2,0.3,0.4,0.5,0.6,0.7,0.8],"PercentMS":[0.2,0.3,0.4,0.5,0.6,0.7,0.8],"MSRingRadius":[500.0,500.0,500.0,500.0,500.0,500.0,500.0],"HealDuration":[5.0,5.0,5.0,5.0,5.0,5.0,5.0],"HealPerSecond":[55.0,80.0,105.0,130.0,155.0,180.0,205.0],"HealRingRadius":[600.0,600.0,600.0,600.0,600.0,600.0,600.0],"HealDurationExtension":[1.0,1.0,1.0,1.0,1.0,1.0,1.0],"Ratio":[0.7,0.7,0.7,0.7,0.7,0.7,0.7]},
      "FioraW": {"BaseDamage":[70.0,110.0,150.0,190.0,230.0,270.0,310.0],"ParryDuration":[0.75,0.75,0.75,0.75,0.75,0.75,0.75],"CCDuration":[2.0,2.0,2.0,2.0,2.0,2.0,2.0],"MSSlowPercent":[-0.5,-0.5,-0.5,-0.5,-0.5,-0.5,-0.5],"SmallBlockPercent":[0.03,0.03,0.03,0.03,0.03,0.03,0.03],"BigBlockPercent":[0.15,0.15,0.15,0.15,0.15,0.15,0.15],"AttackSlowPercent":[-0.25,-0.25,-0.25,-0.25,-0.25,-0.25,-0.25]},
      "FioraE": {"BuffDuration":[3.0,3.0,3.0,3.0,3.0,3.0,3.0],"SlowDuration":[1.0,1.0,1.0,1.0,1.0,1.0,1.0],"SlowPercent":[-0.3,-0.3,-0.3,-0.3,-0.3,-0.3,-0.3],"ASPercent":[0.4,0.5,0.6,0.7,0.8,0.9,1.0],"AttackOnePercentTAD":[1.0,1.0,1.0,1.0,1.0,1.0,1.0],"AttackTwoPercentTAD":[1.5,1.6,1.7,1.8,1.9,2.0,2.1]}
    },
    "adGrowth": 3.3, "attackSpeedRatio": 0.69, "windup": 0.3
  },
  "tryn": {
    "spells": {
      "TryndamereE": {"Damage":[40.0,80.0,120.0,160.0,200.0,240.0,280.0],"ADRatio":[1.0,1.0,1.0,1.0,1.0,1.0,1.0],"APRatio":[0.8,0.8,0.8,0.8,0.8,0.8,0.8],"NonChampCDRefund":[0.75,0.75,0.75,0.75,0.75,0.75,0.75],"ChampCDRefund":[1.5,1.5,1.5,1.5,1.5,1.5,1.5],"NonChampFuryGain":[2.0,2.0,2.0,2.0,2.0,2.0,2.0],"ChampFuryGain":[5.0,5.0,5.0,5.0,5.0,5.0,5.0],"DamageAoE":[225.0,225.0,225.0,225.0,225.0,225.0,225.0]},
      "TryndamerePassive": {"CherryFuryModifier":[1.5,1.5,1.5,1.5,1.5,1.5,1.5]},
      "UndyingRage": {"TryndRFuryGain":[50.0,50.0,75.0,100.0,125.0,150.0,175.0],"TryndRMinHealth":[30.0,30.0,50.0,70.0,90.0,110.0,130.0],"TryndRDuration":[5.0,5.0,5.0,5.0,5.0,5.0,5.0]},
      "TryndamereW": {"ADReduction":[-5.0,-20.0,-35.0,-50.0,-65.0,-80.0,-95.0],"SlowPotency":[-0.25,-0.3,-0.35,-0.4,-0.45,-0.5,-0.55],"ReductionDuration":[4.0,4.0,4.0,4.0,4.0,4.0,4.0],"SlowDuration":[3.25,3.25,3.25,3.25,3.25,3.25,3.25]},
      "TryndamereQ": {"BaseHealing":[20.0,30.0,40.0,50.0,60.0,70.0,80.0],"BonusHealPerFury":[0.05,0.5,0.95,1.4,1.85,2.3,2.75],"APRatio":[0.3,0.3,0.3,0.3,0.3,0.3,0.3],"APRatioPerFury":[0.012,0.012,0.012,0.012,0.012,0.012,0.012],"MaximumBonusAD":[5.0,20.0,35.0,50.0,65.0,80.0,95.0],"RemainingHealthThreshold":[0.1,0.1,0.1,0.1,0.1,0.1,0.1]}
    },
    "adGrowth": 4.5, "attackSpeedRatio": 0.725, "windup": 0.19
  },
  "garen": {
    "spells": {
      "GarenPassive": {"DamageTimer":[8.0,8.0,8.0,8.0,8.0,8.0,8.0]},
      "GarenW": {"BuffCounterPerKill":[1.0,1.0,1.0,1.0,1.0,1.0,1.0],"ResistGainOnKill":[0.2,0.2,0.2,0.2,0.2,0.2,0.2],"ResistGainOnKillTooltip":[0.2,0.2,0.2,0.2,0.2,0.2,0.2],"ResistMax":[30.0,30.0,30.0,30.0,30.0,30.0,30.0],"DRPercent":[0.21,0.25,0.29,0.33,0.37,0.41,0.45],"DRDuration":[4.0,4.0,4.0,4.0,4.0,4.0,4.0],"UpfrontTenacity":[0.6,0.6,0.6,0.6,0.6,0.6,0.6],"UpfrontDuration":[0.75,0.75,0.75,0.75,0.75,0.75,0.75],"LargeMonsterStacks":[1.0,1.0,1.0,1.0,1.0,1.0,1.0],"EpicMonsterStacks":[1.0,1.0,1.0,1.0,1.0,1.0,1.0],"ShieldHealthRatio":[0.18,0.18,0.18,0.18,0.18,0.18,0.18],"BaseShield":[45.0,65.0,85.0,105.0,125.0,145.0,165.0]},
      "GarenQ": {"BaseDamage":[0.0,30.0,60.0,90.0,120.0,150.0,180.0],"SilenceDuration":[1.5,1.5,1.5,1.5,1.5,1.5,1.5],"MovementSpeedDuration":[0.85,1.4,1.95,2.5,3.05,3.6,4.15],"MovementSpeedAmount":[0.35,0.35,0.35,0.35,0.35,0.35,0.35],"AttackWindow":[4.5,4.5,4.5,4.5,4.5,4.5,4.5],"tADRatio":[1.5,1.5,1.5,1.5,1.5,1.5,1.5]},
      "GarenE": {"NumTicks":[7.0,7.0,7.0,7.0,7.0,7.0,7.0],"ASPerTick":[0.25,0.25,0.25,0.25,0.25,0.25,0.25],"BaseDamagePerTick":[1.0,4.0,7.0,10.0,13.0,16.0,19.0],"ADRatioPerTick":[0.37,0.4,0.43,0.46,0.49,0.52,0.55],"ShredDuration":[6.0,6.0,6.0,6.0,6.0,6.0,6.0],"StacksToShred":[6.0,6.0,6.0,6.0,6.0,6.0,6.0],"Duration":[3.0,3.0,3.0,3.0,3.0,3.0,3.0],"ShredAmount":[0.25,0.25,0.25,0.25,0.25,0.25,0.25],"NearestEnemyBonus":[0.25,0.25,0.25,0.25,0.25,0.25,0.25],"CritMod":[0.3,0.3,0.3,0.3,0.3,0.3,0.3]},
      "GarenR": {"BaseDamage":[50.0,125.0,200.0,275.0,350.0,425.0,500.0],"ExecuteDamage":[0.2,0.25,0.3,0.35,0.4,0.45,0.5],"RevealDuration":[1.0,1.0,1.0,1.0,1.0,1.0,1.0]}
    },
    "adGrowth": 4.5, "attackSpeedRatio": 0.625, "windup": 0.18
  },
  "sett": {
    "spells": {
      "SettQ": {"Duration":[4.0,4.0,4.0,4.0,4.0,4.0,4.0],"BaseDamage":[0.0,10.0,20.0,30.0,40.0,50.0,60.0],"StackCount":[1.0,1.0,1.0,1.0,1.0,1.0,1.0],"HealthCost":[0.1,0.1,0.1,0.1,0.1,0.1,0.1],"MSAmount":[0.3,0.3,0.3,0.3,0.3,0.3,0.3],"MSDuration":[1.5,1.5,1.5,1.5,1.5,1.5,1.5],"AdrenalineDecayLockTimer":[1.0,1.0,1.0,1.0,1.0,1.0,1.0],"BaseHealthCost":[20.0,20.0,20.0,20.0,20.0,20.0,20.0],"ADRatio":[1.2,1.2,1.2,1.2,1.2,1.2,1.2],"EnemyMaxHealthDamage":[0.01,0.01,0.01,0.01,0.01,0.01,0.01],"QMinimumDamage":[5.0,10.0,15.0,20.0,25.0,30.0,35.0],"MaxHealthTADRatio":[5e-05,0.0001,0.00015,0.0002,0.00025,0.0003,0.00035],"MaxHealthTADRatioTOOLTIP":[0.5,1.0,1.5,2.0,2.5,3.0,3.5],"MonsterCap":[400.0,400.0,400.0,400.0,400.0,400.0,400.0]},
      "SettPassive": {"NumHits":[2.0,2.0,2.0,2.0,2.0,2.0,2.0],"LockoutTimer":[10.0,10.0,10.0,10.0,10.0,10.0,10.0],"MarkerDuration":[3.0,3.0,3.0,3.0,3.0,3.0,3.0],"GrabDuration":[2.0,2.0,2.0,2.0,2.0,2.0,2.0],"SelfSlowPercent":[0.5,0.5,0.5,0.5,0.5,0.5,0.5],"MaxHPOnHit":[0.06,0.06,0.06,0.06,0.06,0.06,0.06],"MissingHealthUnit":[0.01,0.01,0.01,0.01,0.01,0.01,0.01],"AttackSpeed":[1.5,1.5,1.5,1.5,1.5,1.5,1.5],"JabDamagePercent":[1.0,1.0,1.0,1.0,1.0,1.0,1.0],"HookDamagePercentFinal":[1.5,1.5,1.5,1.5,1.5,1.5,1.5],"PassiveHealthThreshold":[0.75,0.75,0.75,0.75,0.75,0.75,0.75],"PassiveHealthThresholdAmp":[0.02,0.02,0.02,0.02,0.02,0.02,0.02]},
      "SettSkin66Manager": {"SpentGritThreshold":[500.0,500.0,500.0,500.0,500.0,500.0,500.0]},
      "SettE": {"Duration":[0.25,0.25,0.25,0.25,0.25,0.25,0.25],"LeapDistance":[250.0,250.0,250.0,250.0,250.0,250.0,250.0],"BaseDamage":[30.0,50.0,70.0,90.0,110.0,130.0,150.0],"MaxHealthDamage":[0.1,0.1,0.1,0.1,0.1,0.1,0.1],"SlowAmount":[0.7,0.7,0.7,0.7,0.7,0.7,0.7],"SlowDuration":[0.5,0.5,0.5,0.5,0.5,0.5,0.5],"ThrowRange":[500.0,500.0,500.0,500.0,500.0,500.0,500.0],"SingleBaseDamage":[0.0,10.0,20.0,30.0,40.0,50.0,60.0],"StunDuration":[1.0,1.0,1.0,1.0,1.0,1.0,1.0],"MonsterDamage":[125.0,150.0,175.0,200.0,225.0,250.0,275.0]},
      "SettR": {"GrabDuration":[1.5,1.5,1.5,1.5,1.5,1.5,1.5],"MoveSpeedBonus":[800.0,800.0,800.0,800.0,800.0,800.0,800.0],"MaxHealthDamage":[0.3,0.4,0.5,0.6,0.7,0.8,0.9],"BaseDamage":[100.0,200.0,300.0,400.0,500.0,600.0,700.0],"DistanceToFirstHit":[400.0,400.0,400.0,400.0,400.0,400.0,400.0],"DistancePastFirstHit":[600.0,600.0,600.0,600.0,600.0,600.0,600.0],"MaxPassiveStacks":[4.0,4.0,4.0,4.0,4.0,4.0,4.0],"DelayBeforeDecay":[3.0,3.0,3.0,3.0,3.0,3.0,3.0],"CarryDistancePerStack":[200.0,200.0,200.0,200.0,200.0,200.0,200.0],"ResistDuration":[6.0,6.0,6.0,6.0,6.0,6.0,6.0],"SlowAmount":[0.99,0.99,0.99,0.99,0.99,0.99,0.99],"SlowDuration":[1.0,1.0,1.0,1.0,1.0,1.0,1.0],"CraterDuration":[10.0,10.0,10.0,10.0,10.0,10.0,10.0],"CraterRadius":[600.0,600.0,600.0,600.0,600.0,600.0,600.0],"CraterMaxHaste":[0.6,0.6,0.6,0.6,0.6,0.6,0.6],"CraterMaxSlow":[0.99,0.99,0.99,0.99,0.99,0.99,0.99],"CraterEdgeDamageReduction":[0.5,0.5,0.5,0.5,0.5,0.5,0.5],"CraterSweetSpotRadius":[125.0,125.0,125.0,125.0,125.0,125.0,125.0]},
      "SettW": {"BaseDamage":[60.0,80.0,100.0,120.0,140.0,160.0,180.0],"DamageAmp":[1.0,1.0,1.0,1.0,1.0,1.0,1.0],"Duration":[0.75,0.75,0.75,0.75,0.75,0.75,0.75],"MovementSpeed":[0.5,0.5,0.5,0.5,0.5,0.5,0.5],"MSDuration":[2.0,2.0,2.0,2.0,2.0,2.0,2.0],"GreyHealthDuration":[3.0,3.0,3.0,3.0,3.0,3.0,3.0],"ShieldConversion":[1.0,1.0,1.0,1.0,1.0,1.0,1.0],"DamageStored":[1.0,1.0,1.0,1.0,1.0,1.0,1.0],"StoredHealth":[0.5,0.5,0.5,0.5,0.5,0.5,0.5],"LockTime":[2.0,2.0,2.0,2.0,2.0,2.0,2.0],"ResourceDecayRate":[0.3,0.3,0.3,0.3,0.3,0.3,0.3],"DamageConversionBase":[0.25,0.25,0.25,0.25,0.25,0.25,0.25],"EnrageDuration":[6.0,6.0,6.0,6.0,6.0,6.0,6.0],"EnrageHealingMult":[0.5,0.5,0.5,0.5,0.5,0.5,0.5],"EnrageADMult":[0.1,0.1,0.1,0.1,0.1,0.1,0.1],"EnrageArmorPen":[0.5,0.5,0.5,0.5,0.5,0.5,0.5],"ShieldMaxDuration":[3.0,3.0,3.0,3.0,3.0,3.0,3.0],"ShieldDecayDelay":[0.75,0.75,0.75,0.75,0.75,0.75,0.75],"AdrenalineStorageWindow":[4.0,4.0,4.0,4.0,4.0,4.0,4.0]}
    },
    "adGrowth": 4.0, "attackSpeedRatio": 0.625, "windup": 0.3
  }
};
function spellValue(h,spell,field,rank){const values=CHAMPION_DATA[h.kind].spells[spell][field];return values[Math.min(values.length-1,rank)];}
function growthUnits(level){const n=level-1;return n*(.7025+.0175*n);}

function mkHero(kind,team,isPlayer){const d=HEROES[kind];
 const h=mkUnit({type:'hero',kind,def:d,team,isPlayer,x:FOUNT[team].x,y:FOUNT[team].y,r:65,lvl:1,xp:0,gold:500,cs:0,kills:0,deaths:0,sp:1,ranks:[0,0,0,0],cds:[0,0,0,0],sums:[0,0],
  items:[],potions:0,potT:0,intent:null,sub:null,wind:0,dash:null,lock:0,jump:0,resp:0,recall:0,lastHeroDmg:-99,lastCombat:-99,thinkT:0,retreat:false,hold:false,face:team?Math.PI:-Math.PI/2,
  grit:0,gritAt:-99,sq:0,sqT:0,sqMove:0,settRight:false,grab:null,
  gq:0,gspeed:0,gwGuard:0,gwTenacity:0,ge:0,geTick:0,geHits:0,gStacks:0,gLastHit:-99,silence:0,
  fury:0,ud:0,mockT:0,mockAD:0,
  jw:0,jS:0,jST:0,jC:0,ce:0,ceN:0,jr:0,fe:0,feT:0,parry:0,parried:false,vit:null,vitCd:2,fms:0,fmsP:0,zone:null,
  pasT:0,qN:0,qWin:0,qT0:0,we:0,weP:0,pot:0,shield:0,shieldT:0,w2:0,dr:0,drS:0,drST:0,drTick:0,st:null,realm:false,
  rage:0,wBuff:0,wEmp:false,e2:0,ult:0,ultHp:0,ultTick:0,might:0,ignite:null,gw:0,maxHp:0,hp:0,mp:0,buildI:0});
 recalc(h);h.hp=h.maxHp;h.mp=h.maxMp;return h}
function recalc(h){const d=h.def,L=growthUnits(h.lvl);let ad=0,hp=0,ar=0,ms=0;
 equipmentStats(h);h.ap=0;h.vamp=0;h.itemRegen=0;h.minionDmg=0;h.recov=0;
 for(const id of h.items){const it=ITEMS[id];ad+=it.ad||0;hp+=it.hp||0;ar+=it.armor||0;ms+=it.ms||0;h.ap+=it.ap||0;h.vamp+=it.vamp||0;h.itemRegen+=it.regen||0;h.minionDmg+=it.minion||0;h.recov+=it.recov||0}
 const old=h.maxHp;h.itemAD=ad;h.ad=d.ad+d.adL*L+ad;h.maxHp=d.hp+d.hpL*L+hp+h.ultHp;h.armor=d.armor+d.armorL*L+ar;h.mr=d.mr+d.mrL*L+h.itemMR;if(h.st){h.ad+=h.st.ad;h.armor+=h.st.ar;h.mr+=h.st.mr;h.maxHp+=h.st.hp}h.ms=(d.ms+ms)*(1+h.itemMove);if(h.kind==='garen'){h.armor+=h.gStacks||0;h.mr+=h.gStacks||0;}if(h.jr>0){const b=spellValue(h,'JaxR','BaseResists',h.ranks[3])+.4*bAD(h)+(h.jrExtra||0)*(spellValue(h,'JaxR','ResistsPerExtraTarget',h.ranks[3])+.1*bAD(h));h.armor+=b;h.mr+=b*.6}h.as=d.as+CHAMPION_DATA[h.kind].attackSpeedRatio*(d.asL*L+h.itemAS);h.range=d.range;if(hasItem(h,'i4633'))h.ap+=extraHealth(h)*.02;
 const om=h.maxMp||0;h.maxMp=d.mp?d.mp+d.mpL*L:0;if(om&&h.maxMp>om)h.mp+=h.maxMp-om;
 if(old&&h.maxHp>old)h.hp+=h.maxHp-old;if(old)h.hp=Math.min(h.hp,h.maxHp)}
function mkTower(team,inner){const p=(inner?IPOS:TPOS)[team];return mkUnit({type:'tower',team,inner:!!inner,x:p[0],y:p[1],s:locate(p[0],p[1]).s,r:110,hp:inner?3600:5000,maxHp:inner?3600:5000,armor:40,ad:182,range:775,atkCd:1.2,ramp:0})}
const MIN={melee:{hp:465,hpU:22,ad:11,adU:.8,range:110,cd:.8,r:48,gold:20,xp:60},caster:{hp:284,hpU:7,ad:23,adU:1.2,range:550,cd:1.5,r:40,gold:14,xp:30},cannon:{hp:835,hpU:60,ad:37.5,adU:1.5,range:300,cd:1,r:62,gold:50,xp:75}};
function mkMinion(team,kind,i){const S=MIN[kind],u=Math.floor(G.t/90),fw=team?-1:1,off=rnd(-18,18);
 const p=ptAt(SPS[team],off),hp=S.hp+S.hpU*u;
 return mkUnit({type:'minion',team,kind,x:p.x+rnd(-8,8),y:p.y+rnd(-8,8),off,r:S.r,hp,maxHp:hp,ad:S.ad+S.adU*u,range:S.range,atkCd:S.cd,atkT:rnd(0,.5),ms:350,gold:S.gold+(kind==='cannon'?u:0),xp:S.xp,forceT:0,face:team?Math.PI:-Math.PI/2})}

function newGame(playerKind=pick, opponentKind=foePick, matchMode=mode){
 if(opponentKind==='rand'){
  const opponents=Object.keys(HEROES).filter(kind=>kind!==playerKind);
  opponentKind=opponents[Math.floor(Math.random()*opponents.length)];
 }
 G={t:0,spawnQ:[],ents:[],projs:[],delayed:[],texts:[],fxq:[],wave:0,nextWave:10,over:false,paused:false,first:false,diff:2,mode:matchMode,announce:null,amove:false};
 G.towers=[mkTower(0),mkTower(1)];G.inner=[mkTower(0,true),mkTower(1,true)];
 G.player=mkHero(playerKind,0,true);
 G.ai=mkHero(opponentKind,1,false);
 G.ents.push(G.towers[0],G.towers[1],G.inner[0],G.inner[1],G.player,G.ai);
 const START={lv6:{lvl:6,gold:2000},zone:{lvl:3,gold:1000}}[matchMode];   // 六级：6 级、2000 金币；缩圈：3 级、1000 金币；技能均已加好
 if(START)for(const h of [G.player,G.ai]){for(let l=1;l<=START.lvl;l++){h.lvl=l;h.sp=1;levelSkill(h,h.def.order[l-1])}h.sp=0;h.gold=START.gold;recalc(h);h.hp=h.maxHp;h.mp=h.maxMp}
}
const enemyHero=h=>h===G.player?G.ai:G.player;
const SIGHT={hero:1350,minion:1100,tower:1350};
const foes=team=>G.ents.filter(e=>e.alive&&e.team!==team&&(e.seen||e.type==='tower'));
const AD=h=>h.ad+(h.might>0?mightAD(h):0)+(h.we>0?h.ad*R5([.2,.3,.4],h.ranks[3]):0)+(h.kind==='tryn'&&h.ranks[0]>0?trynAD(h):0)-(h.mockT>0?h.mockAD:0);
const trynAD=h=>Math.min(R5([20,35,50,65,80],h.ranks[0]),(R5([20,35,50,65,80],h.ranks[0])/90)*(1-h.hp/h.maxHp)*100);
const amp=h=>h.we>0?1+R5([.5,.75,1],h.ranks[3]):1;
const bAD=h=>AD(h)-h.def.ad-h.def.adL*growthUnits(h.lvl);
const mightAD=h=>30+5*Math.min(9,h.lvl-1)+10*Math.max(0,Math.min(3,h.lvl-10))+25*Math.max(0,h.lvl-13);
const need=l=>280+100*(l-1);
// 位移/突进：[技能序号, 位移距离, 位移后能打到的额外射程（0 表示接普攻）]。电脑据此判断对面能从多远打到自己、能往哪跑多远
const MOBI={rage:[[2,450,0]],bleed:[[3,475,0]],blade:[[2,300,625]],iron:[],wm:[[0,700,0]],duel:[[0,400,260]],tryn:[[2,660,0]],garen:[],sett:[]};
const SPEEDUP={garen:[0,.35,2.5],sett:[0,.3,1.5]};   // 加速技能：[序号, 加速比例, 持续秒数]
function skillReady(h,i){return h.ranks[i]>0&&h.cds[i]<=.3&&!(h.silence>0)&&(!h.maxMp||h.mp>=skillCost(h,i))}
// att 从多远能打到 def（中心距离）：普攻、技能射程、突进 + 落地后的攻击、加速；def 残血时再算斩杀大招和闪现
function threatRange(att,def){const R=SRNG[att.kind]||[],base=atkRange(att)+att.r+def.r,rdy=i=>skillReady(att,i);
 let best=Math.max(base,...[0,1,2].map(i=>rdy(i)?R[i]||0:0));
 for(const [i,dashD,extra] of MOBI[att.kind]||[])if(rdy(i)||(att.kind==='rage'&&i===2&&att.e2>0))best=Math.max(best,dashD+Math.max(base,extra));
 if(att.kind==='rage'&&att.e2>0&&rdy(2))best=Math.max(best,900);   // 鳄鱼一段 E 后还能再冲一段
 const sp=SPEEDUP[att.kind];if(sp&&rdy(sp[0]))best+=speedOf(att)*sp[1]*Math.min(1.5,sp[2]);
 if(def.hp/def.maxHp<.4){if(rdy(3))best=Math.max(best,R[3]||0);if(att.sums[0]<=0)best+=400}
 return best}
// h 现在能拉开多远（逃跑用的位移 + 闪现）
function escapeRange(h){let best=0;for(const [i,dashD] of MOBI[h.kind]||[])if(i!==3&&skillReady(h,i))best=Math.max(best,dashD);if(h.sums[0]<=0)best+=400;return best}
const SRNG={garen:[0,0,325,400],sett:[0,790,460,400],rage:[400,0,450,375],bleed:[460,0,535,475],blade:[625,825,300,0],iron:[675,0,700,650],wm:[700,0,375,300],duel:[400,750,0,500],tryn:[0,850,660,0]};
const WU=Object.fromEntries(Object.entries(CHAMPION_DATA).map(([kind,data])=>[kind,data.windup]));
const ASP=h=>Math.min(2.5,(h.as+CHAMPION_DATA[h.kind].attackSpeedRatio*((h.kind==='wm'?(h.jS||0)*(.05+.015*Math.floor((h.lvl-1)/3)):0)+(h.kind==='duel'&&h.fe>0?R5([.5,.6,.7,.8,.9],h.ranks[2]):0)))*(h.attackSlow>0?.75:1));
const jwDmg=h=>R5([50,85,120,155,190],h.ranks[1])+.6*h.ap;
const atkRange=h=>h.range+(h.kind==='wm'&&h.jw>0?50:0)+(h.wBuff>0?(h.kind==='rage'?50:25):0)+(h.kind==='blade'&&h.pasT<=0?50:0);
function movingTowardEnemy(h){const t=enemyHero(h);return !!t&&t.alive&&t.seen&&dist(h,t)<2000&&Math.cos(Math.atan2(t.y-h.y,t.x-h.x)-h.face)>.5;}
const speedOf=u=>u.ms*(1+(u.itemState?.phantom>0?.08:0)+(u.itemState?.force>0?.08:0)+(u.itemState?.stride>0?.35:0))*(u.gspeed>0?1.35:1)*(u.sqMove>0&&movingTowardEnemy(u)?1.3:1)*(u.slow>0?u.slowF:1)*(u.we>0?1+u.weP*Math.pow(.9,(10-u.we)*4):1)*(u.dr>0?1+(u.lvl>=11?.09:u.lvl>=6?.06:.03):1)*(u.fms>0?1+u.fmsP*u.fms/1.85:1);
const atFountain=h=>dist(h,FOUNT[h.team])<560;
/* ---------- 音效：全部用 WebAudio 现场合成，不加载文件 ----------
   每个声音按镜头位置做左右声像和距离衰减，并带一点混响。
   分类：普攻命中 / 各英雄技能（施放 + 命中）/ 控制 / 小兵 / 防御塔 / 装备 / 界面 / 环境（风、鸟）/ 脚步与低血心跳。 */
const SND={ctx:null,on:true,vol:.8,last:{}};
try{SND.on=localStorage.getItem('lane_snd')!=='0';const v=localStorage.getItem('lane_vol');if(v!==null&&v!==''&&!isNaN(+v))SND.vol=Math.max(0,Math.min(1,+v/100))}catch(e){}
function sndInit(){if(SND.ctx){if(SND.ctx.state==='suspended'&&SND.on)SND.ctx.resume();return}
 const A=window.AudioContext||window.webkitAudioContext;if(!A)return;
 try{const c=SND.ctx=new A();SND.master=c.createGain();SND.master.gain.value=.5*SND.vol;
  const comp=c.createDynamicsCompressor();comp.threshold.value=-14;comp.ratio.value=4;SND.master.connect(comp);comp.connect(c.destination);
  const n=c.sampleRate,b=c.createBuffer(1,n*2,n),d=b.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;SND.noise=b;
  // 混响：一段衰减噪声当脉冲响应，让打击声有空间感
  const L=Math.floor(n*1.1),ir=c.createBuffer(2,L,n);for(let ch=0;ch<2;ch++){const q=ir.getChannelData(ch);for(let i=0;i<L;i++)q[i]=(Math.random()*2-1)*Math.pow(1-i/L,3.2)}
  SND.rev=c.createConvolver();SND.rev.buffer=ir;const wet=c.createGain();wet.gain.value=.22;SND.rev.connect(wet);wet.connect(SND.master);
  ambInit();if(!SND.on)c.suspend()}catch(e){SND.ctx=null}}
function setVol(v){SND.vol=Math.max(0,Math.min(1,v));if(SND.master)SND.master.gain.setTargetAtTime(.5*SND.vol,SND.ctx.currentTime,.05)}
// 环境声：一路循环噪声（风），只在对局中响；河水声太吵已去掉
function ambInit(){const c=SND.ctx,loop=(type,f,q)=>{const s=c.createBufferSource();s.buffer=SND.noise;s.loop=true;const fl=c.createBiquadFilter();fl.type=type;fl.frequency.value=f;fl.Q.value=q;const g=c.createGain();g.gain.value=0;s.connect(fl);fl.connect(g);g.connect(SND.master);s.start();return {g,fl}};
 SND.amb={wind:loop('lowpass',360,.6),birdT:5}}
function ambTick(dt,on){const A=SND.amb;if(!A||!SND.ctx||SND.ctx.state!=='running')return;const t=SND.ctx.currentTime;let w=0;
 if(on&&G){const T=G.t;w=.045+.022*Math.sin(T*.23)+.012*Math.sin(T*.61);
  A.wind.fl.frequency.setTargetAtTime(300+120*Math.sin(T*.4),t,.5);
  A.birdT-=dt;if(A.birdT<=0){A.birdT=rnd(7,16);if(!G.ents.some(e=>e.type==='hero'&&e.alive&&G.t-e.lastHeroDmg<6))sfx('bird',V.cam.x+rnd(-1400,1400),V.cam.z+rnd(-900,900),.8)}}
 A.wind.g.gain.setTargetAtTime(w,t,.4)}
function _env(g,t0,vol,dur){g.gain.setValueAtTime(.0001,t0);g.gain.exponentialRampToValueAtTime(vol,t0+.006);g.gain.exponentialRampToValueAtTime(.0001,t0+dur)}
function _tone(t0,f0,f1,dur,type,vol,dest){const c=SND.ctx,o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.setValueAtTime(f0,t0);if(f1!==f0)o.frequency.exponentialRampToValueAtTime(f1,t0+dur);_env(g,t0,vol,dur);o.connect(g);g.connect(dest);o.start(t0);o.stop(t0+dur+.03)}
function _noise(t0,dur,ft,f0,f1,q,vol,dest){const c=SND.ctx,s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();s.buffer=SND.noise;f.type=ft;f.frequency.setValueAtTime(f0,t0);if(f1!==f0)f.frequency.exponentialRampToValueAtTime(f1,t0+dur);f.Q.value=q;_env(g,t0,vol,dur);s.connect(f);f.connect(g);g.connect(dest);s.start(t0,Math.random()*(2-Math.min(1.9,dur)));s.stop(t0+dur+.03)}
let SIM=false;   // 电脑“预演”期间为真：不出声、不出特效、不顿帧
// 声音配方：T(延迟, 起始频率, 结束频率, 时长, 波形, 音量)，N(延迟, 时长, 滤波类型, 起始频率, 结束频率, Q, 音量)
const SFX={
 hit:(T,N)=>{N(0,.08,'bandpass',2400,900,1.3,.55);T(0,170,70,.09,'sine',.55)},
 hitH:(T,N)=>{N(0,.2,'lowpass',3200,300,.8,.8);T(0,130,40,.22,'sine',1);T(0,700,220,.07,'square',.1)},
 crit:(T,N)=>{N(0,.22,'lowpass',4200,260,.8,.9);T(0,150,38,.28,'sine',1);T(0,1900,900,.09,'square',.08);T(.02,2600,1400,.12,'triangle',.12)},
 mhit:(T,N)=>{N(0,.05,'bandpass',1800,1200,1.5,.25)},
 minion:(T,N)=>{N(0,.05,'bandpass',1300,700,2,.18);T(0,240,160,.04,'square',.03)},
 minionDie:(T,N)=>{N(0,.18,'lowpass',1400,200,1,.25);T(0,320,90,.18,'triangle',.08)},
 proj:(T,N)=>{T(0,900,1500,.1,'sine',.06);N(0,.1,'highpass',3000,5000,1,.08)},
 cannon:(T,N)=>{T(0,120,45,.18,'sine',.5);N(0,.22,'lowpass',2000,200,.8,.45)},
 towerShot:(T,N)=>{T(0,520,180,.35,'sawtooth',.06);T(0,1040,360,.3,'sine',.08);N(0,.3,'bandpass',2600,800,3,.18)},
 tower:(T,N)=>{T(0,240,90,.26,'sawtooth',.13);N(0,.22,'lowpass',1600,250,1,.45)},
 warn:(T,N)=>{T(0,880,880,.09,'square',.07);T(.12,880,880,.09,'square',.07)},
 towerDown:(T,N)=>{N(0,1.4,'lowpass',2200,80,.7,.9);T(0,70,28,1.2,'sine',1);[0,.18,.36,.6].forEach((a,i)=>N(a,.25,'bandpass',900-i*150,300,2,.4))},
 swish:(T,N)=>{N(0,.2,'bandpass',500,3400,2.2,.45)},
 heavy:(T,N)=>{N(0,.32,'bandpass',300,1800,1.6,.55);T(0,140,60,.3,'sine',.25)},
 slam:(T,N)=>{T(0,95,32,.45,'sine',1);N(0,.45,'lowpass',2000,120,.8,.75);N(.02,.12,'bandpass',3000,1200,1.2,.3)},
 axe:(T,N)=>{N(0,.4,'bandpass',300,2000,1.8,.6);N(.15,.25,'bandpass',2000,500,2,.4);T(0,120,50,.35,'sine',.3)},
 spin:(T,N)=>{N(0,.32,'bandpass',600,2600,2.5,.5);N(.12,.2,'bandpass',2600,700,2.5,.35)},
 spinTick:(T,N)=>{N(0,.1,'bandpass',900,2600,2.5,.3)},
 dash:(T,N)=>{N(0,.28,'bandpass',300,2200,1.4,.5);T(0,180,90,.25,'sine',.15)},
 leap:(T,N)=>{N(0,.35,'bandpass',400,2400,1.2,.45);T(0,200,520,.3,'triangle',.08)},
 charge:(T,N)=>{T(0,110,330,.6,'sawtooth',.06);N(0,.6,'bandpass',300,2400,4,.25)},
 emp:(T,N)=>{T(0,600,1200,.12,'triangle',.12);T(.06,900,1800,.14,'sine',.08);N(0,.08,'highpass',3000,6000,1,.12)},
 grab:(T,N)=>{N(0,.25,'bandpass',800,2600,3,.35);T(0,300,120,.25,'square',.04)},
 chain:(T,N)=>{for(let i=0;i<5;i++)T(i*.035,2200+rnd(-300,300),1500,.05,'square',.04);N(0,.2,'highpass',2500,5000,2,.2)},
 chainPull:(T,N)=>{for(let i=0;i<4;i++)T(i*.05,1800,1100,.06,'square',.04);T(0,160,60,.3,'sine',.4)},
 shield:(T,N)=>{T(0,420,840,.4,'sine',.12);T(0,630,1260,.4,'sine',.07);N(0,.35,'bandpass',2000,4000,6,.12)},
 heal:(T,N)=>{[523,659,784].forEach((f,i)=>T(i*.05,f,f*1.02,.45,'sine',.1));N(0,.4,'highpass',4000,7000,1,.06)},
 roar:(T,N)=>{T(0,150,95,.5,'sawtooth',.14);T(0,153,96,.5,'sawtooth',.12);N(0,.5,'bandpass',600,300,1.5,.4)},
 roarBig:(T,N)=>{T(0,110,60,.8,'sawtooth',.2);T(0,113,62,.8,'sawtooth',.15);N(0,.7,'lowpass',2400,200,.7,.55);T(.05,330,660,.4,'triangle',.12)},
 ult:(T,N)=>{T(0,90,55,.6,'sawtooth',.18);N(0,.5,'lowpass',2400,200,.7,.5);T(.05,330,660,.35,'triangle',.12)},
 counter:(T,N)=>{for(let i=0;i<6;i++)N(i*.07,.07,'bandpass',1200+i*200,2400,3,.25);T(0,500,700,.4,'triangle',.05)},
 parryCast:(T,N)=>{T(0,1800,1800,.5,'sine',.08);T(0,2700,2700,.35,'sine',.05);N(0,.05,'highpass',5000,8000,1,.2)},
 parry:(T,N)=>{T(0,2400,2200,.6,'triangle',.18);T(0,3600,3300,.4,'sine',.1);N(0,.08,'highpass',3000,8000,1,.5)},
 thrust:(T,N)=>{N(0,.12,'bandpass',1500,5000,3,.45);T(0,800,300,.1,'square',.05)},
 vital:(T,N)=>{[1047,1319,1568].forEach((f,i)=>T(i*.06,f,f,.25,'triangle',.08))},
 vitalHit:(T,N)=>{T(0,1568,1568,.3,'triangle',.14);T(.04,2093,2093,.35,'sine',.1);N(0,.06,'highpass',4000,8000,1,.3)},
 realm:(T,N)=>{T(0,60,40,1.4,'sawtooth',.18);T(0,90,61,1.4,'sine',.3);N(0,1.2,'lowpass',900,120,1,.4);T(.2,440,220,1,'triangle',.06)},
 justice:(T,N)=>{T(0,600,600,.15,'triangle',.12);N(0,.6,'lowpass',5000,200,.7,.9);T(0,80,30,.7,'sine',1);T(.03,1200,600,.5,'sawtooth',.06)},
 execute:(T,N)=>{N(0,.5,'lowpass',4000,150,.7,.9);T(0,90,30,.6,'sine',1);T(0,500,120,.3,'sawtooth',.1)},
 stun:(T,N)=>{[1500,1800,2200].forEach((f,i)=>T(i*.05,f,f*.9,.25,'triangle',.06))},
 knock:(T,N)=>{T(0,180,60,.2,'sine',.4);N(0,.2,'bandpass',500,1500,1.5,.3)},
 bloodRage:(T,N)=>{T(0,70,140,.5,'sawtooth',.2);N(0,.4,'lowpass',1500,400,1,.5);T(.1,220,110,.4,'square',.05)},
 drain:(T,N)=>{T(0,400,150,.35,'sine',.12);N(0,.3,'bandpass',1500,500,3,.25)},
 dodge:(T,N)=>{N(0,.1,'highpass',2000,6000,1,.25)},
 item:(T,N)=>{T(0,330,660,.25,'triangle',.1);N(0,.25,'bandpass',800,3000,2,.3)},
 stasis:(T,N)=>{T(0,1200,1200,1,'sine',.08);T(0,1800,1790,1,'sine',.06);N(0,.15,'highpass',4000,8000,1,.2)},
 potion:(T,N)=>{for(let i=0;i<3;i++)T(i*.09,300+i*80,600+i*80,.08,'sine',.12);T(.3,700,900,.2,'sine',.06)},
 ignite:(T,N)=>{N(0,.5,'bandpass',600,2400,1.2,.45);T(0,180,90,.4,'sawtooth',.06)},
 magic:(T,N)=>{T(0,260,820,.24,'sawtooth',.07);N(0,.24,'bandpass',1400,4200,4,.25)},
 flash:(T,N)=>{N(0,.16,'highpass',2500,7000,1,.35);T(0,1100,2600,.12,'sine',.1)},
 coin:(T,N)=>{N(0,.025,'highpass',6500,6500,1,.12);T(0,1976,1976,.07,'square',.045);T(.065,2637,2637,.42,'sine',.17);T(.065,5274,5274,.28,'sine',.035)},   // 叮——补刀进账
 // 各英雄普攻命中的声音：按武器区分（剑/斧/锤/拳…）
 aa_rage:(T,N)=>{N(0,.12,'bandpass',900,380,1.2,.5);T(0,220,85,.1,'sawtooth',.1)},
 aa_bleed:(T,N)=>{N(0,.16,'lowpass',1500,240,.9,.6);T(0,140,52,.15,'sine',.6);T(0,420,190,.06,'square',.05)},
 aa_blade:(T,N)=>{N(0,.17,'bandpass',600,1900,1.5,.35);T(.03,170,55,.16,'sawtooth',.12)},
 aa_iron:(T,N)=>{N(0,.1,'lowpass',1200,200,1,.4);T(0,310,295,.26,'triangle',.18);T(0,947,930,.2,'sine',.07)},
 aa_wm:(T,N)=>{N(0,.06,'bandpass',2200,1500,3,.32);T(0,520,470,.09,'triangle',.24)},
 aa_duel:(T,N)=>{N(0,.08,'highpass',3500,6000,1,.26);T(.02,2400,2300,.13,'sine',.08)},
 aa_tryn:(T,N)=>{N(0,.1,'bandpass',3000,1200,1.4,.42);T(0,1500,1200,.08,'triangle',.06)},
 aa_garen:(T,N)=>{N(0,.14,'bandpass',1800,600,1.2,.45);T(0,240,95,.12,'triangle',.18)},
 aa_sett:(T,N)=>{N(0,.07,'lowpass',900,200,1,.7);T(0,110,42,.11,'sine',.95)},
 lvl:(T,N)=>{[523,659,784,1047].forEach((f,i)=>T(i*.07,f,f,.28,'triangle',.16))},
 skillUp:(T,N)=>{T(0,880,1320,.12,'triangle',.1);T(.08,1320,1320,.15,'sine',.08)},
 kill:(T,N)=>{[392,523,659,784].forEach((f,i)=>T(i*.03,f,f,.8,'triangle',.14));T(0,98,45,.5,'sine',.8);N(0,.35,'lowpass',2200,250,.7,.5)},
 die:(T,N)=>{[440,370,294,220].forEach((f,i)=>T(i*.15,f,f*.97,.4,'triangle',.16))},
 win:(T,N)=>{[[523,0],[659,.12],[784,.24],[1047,.4]].forEach(([f,a])=>{T(a,f,f,.7,'triangle',.15);T(a,f*2,f*2,.5,'sine',.05)});T(.4,262,262,1.2,'triangle',.12);T(.4,392,392,1.2,'triangle',.1)},
 lose:(T,N)=>{[[392,0],[349,.25],[311,.5],[262,.8]].forEach(([f,a])=>T(a,f,f*.98,.8,'triangle',.14));T(.8,131,128,1.4,'sine',.3)},
 wave:(T,N)=>{T(0,220,220,.5,'sawtooth',.06);T(0,330,330,.5,'sawtooth',.05);T(.3,294,294,.7,'sawtooth',.06);T(.3,440,440,.7,'sawtooth',.05)},
 respawn:(T,N)=>{[392,523,784].forEach((f,i)=>T(i*.08,f,f,.4,'sine',.1));N(0,.5,'highpass',3000,7000,1,.08)},
 recall:(T,N)=>{T(0,520,1040,.7,'sine',.1);T(.12,780,1560,.7,'sine',.07)},
 port:(T,N)=>{[784,1047,1568].forEach((f,i)=>T(i*.06,f,f,.32,'sine',.12))},
 buy:(T,N)=>{T(0,880,880,.05,'square',.06);T(.05,1320,1320,.12,'square',.06)},
 sell:(T,N)=>{T(0,1320,1320,.05,'square',.05);T(.05,880,880,.1,'square',.05)},
 no:(T,N)=>{T(0,170,150,.07,'square',.05)},
 ui:(T,N)=>{T(0,1400,1100,.035,'sine',.06)},
 step:(T,N)=>{N(0,.05,'lowpass',500,200,1,.12)},
 heart:(T,N)=>{T(0,70,50,.12,'sine',.5);T(.18,65,45,.14,'sine',.4)},
 bird:(T,N)=>{const f=rnd(2600,3600),k=rnd(1.2,1.5);for(let i=0;i<3;i++)T(i*.11,f,f*k,.07,'sine',.035)}
};
const SFX_GAP={step:.12,spinTick:.08,heart:.4,minion:.09,proj:.1};          // 同一种声音的最短间隔
const SFX_WET={ui:0,coin:.15,step:0,heart:0,no:0,buy:0,sell:0,bird:.6,towerDown:.6,justice:.5,realm:.6};   // 混响比例
function sfx(k,x,y,v){if(SIM)return;if(!SND.on||!SND.ctx||SND.ctx.state!=='running')return;const c=SND.ctx,now=c.currentTime;if(SND.last[k]>now-(SFX_GAP[k]||.05))return;
 let vol=v===undefined?1:v,pan=0;if(x!==undefined){const d=Math.hypot(x-V.cam.x,y-V.cam.z);vol*=clamp(1.3-d/2000,0,1);if(vol<.04)return;pan=clamp((x-V.cam.x)/1500,-.85,.85)}
 SND.last[k]=now;const g=c.createGain();g.gain.value=vol;let out=g;
 if(c.createStereoPanner){const p=c.createStereoPanner();p.pan.value=pan;g.connect(p);out=p}
 out.connect(SND.master);const wet=SFX_WET[k]===undefined?.35:SFX_WET[k];let s=null;if(wet>0){s=c.createGain();s.gain.value=wet;out.connect(s);s.connect(SND.rev)}
 const t=now+.004;(SFX[k]||(()=>{}))((a,f0,f1,d,ty,vv)=>_tone(t+a,f0,f1,d,ty,vv,g),(a,d,ft,f0,f1,q,vv)=>_noise(t+a,d,ft,f0,f1,q,vv,g));
 setTimeout(()=>{try{g.disconnect();out.disconnect();if(s)s.disconnect()}catch(e){}},3500)}
// 技能施放声：[Q,W,E,R]；null 表示施放时不响，等命中瞬间再响
const SKILL_SFX={rage:['spin','emp','dash','roarBig'],bleed:['charge','emp',null,'leap'],blade:['charge','heavy','dash','roarBig'],iron:['charge','shield',null,'charge'],
 wm:['leap','emp','counter','charge'],duel:['dash','parryCast','emp','vital'],tryn:['heal',null,'spin','roarBig'],garen:['emp','shield','spin','charge'],sett:['emp','charge','grab','leap']};
function castSfx(h,i){const v=h.isPlayer?1:.6;let k=(SKILL_SFX[h.kind]||[])[i];
 if(h.kind==='iron'&&i===1&&!(h.w2>0))k='heal';if(h.kind==='wm'&&i===2&&!(h.ce>0))k=null;if(h.kind==='garen'&&i===2&&!(h.ge>0))k=null;
 if(k)sfx(k,h.x,h.y,v);if(i===3&&k!=='roarBig')sfx('ult',h.x,h.y,v*.6)}
// 脚步、低血心跳、环境声：每帧调用
function sndTick(dt){const on=playing();ambTick(dt,on);if(!on)return;const p=G.player;
 if(p.alive&&p.moving&&!p.dash){V.stepD=(V.stepD||0)+speedOf(p)*dt;if(V.stepD>150){V.stepD=0;sfx('step',p.x,p.y,.7)}}
 if(p.alive&&p.hp/p.maxHp<.25){V.hbT=(V.hbT||0)-dt;if(V.hbT<=0){V.hbT=.6+2*p.hp/p.maxHp;sfx('heart')}}else V.hbT=0}
/* ---------- 打击反馈：顿帧 + 震屏 ---------- */
function impact(s){if(SIM)return;V.stop=Math.max(V.stop||0,.022+.07*s)}
function say(t){if(SIM)return;G.announce={txt:t,t:3}}
function fx(k,o){if(SIM)return;o.k=k;G.fxq.push(o)}
function text(e,txt,col,dy){if(SIM)return;G.texts.push({x:e.x+rnd(-30,30),y:e.y,h:(e.type==='hero'?260:e.type==='tower'?480:120)+(dy||0),txt,col,t:.9})}
function controlDuration(e,t){return t*(hasItem(e,'i3111')?.7:1)*(e.gwTenacity>0?.4:1);}
function slow(e,f,t){if(e.type==='tower'||e.parry>0||e.stasis>0)return;e.slow=controlDuration(e,t);e.slowF=f}
function stun(e,t,displacement=false){if(e.type==='tower'||e.stasis>0)return;if(!displacement)t=controlDuration(e,t);if(e.parry>0){e.parried=true;return}if(e.type==='hero'&&t>.3&&!(e.stun>.3))sfx('stun',e.x,e.y);e.stun=Math.max(e.stun,t);e.wind=0;if(e.recall)e.recall=0}
function knock(e,x,y,dur,extra){if(e.type==='tower'||!e.alive)return;if(e.parry>0){e.parried=true;return}
 const p=e.type==='hero'?{x,y}:clampPt(x,y);e.kb={vx:(p.x-e.x)/dur,vy:(p.y-e.y)/dur,t:dur};sfx('knock',e.x,e.y,e.type==='hero'?1:.4);e.dash=null;e.jump=e.jumpD=dur+.05;stun(e,dur+controlDuration(e,extra||0),true)}
function heal(h,a){if(!h.alive)return;a*=hasItem(h,'i3065')?1.25:1;a*=amp(h);if(h.gw>0)a*=.6;a=Math.min(a,h.maxHp-h.hp);if(a<1)return;h.hp+=a;if(a>=8)text(h,'+'+Math.round(a),'#4fd17c',30)}
function gainRage(h,a){if(h.kind==='rage')h.rage=clamp(h.rage+a,0,100)}
function useRage(h){if(h.rage>=50){h.rage-=50;return true}return false}
function addXp(h,a){h.xp+=a;let up=false;while(h.lvl<18&&h.xp>=need(h.lvl)){h.xp-=need(h.lvl);h.lvl++;h.sp++;up=true}
 if(up){recalc(h);if(h.isPlayer)sfx('lvl');text(h,'升级',' #f2c14e'.trim(),60);fx('pillar',{x:h.x,y:h.y,c:0xf2c14e,life:.7})}}
function canLevel(h,i){if(h.sp<=0)return false;const r=h.ranks[i];if(i===3)return r<3&&h.lvl>=[6,11,16][r];return r<5&&r<Math.ceil(h.lvl/2)}
function levelSkill(h,i){if(!canLevel(h,i))return false;h.ranks[i]++;h.sp--;if(h.isPlayer)sfx('skillUp');return true}
function addBleed(src,tgt,n){if(tgt.type==='tower'||!tgt.alive)return;if(src.might>0&&tgt.type==='hero')n=5;
 const b=tgt.bleed||(tgt.bleed={s:0,t:0,src,tick:.5});const prev=b.s;b.s=Math.min(5,b.s+n);b.t=5;b.src=src;
 if(tgt.type==='hero'&&b.s>=5){if(prev<5){sfx('bloodRage',src.x,src.y);text(src,'血怒','#ff5d5d',70);fx('ring',{x:src.x,y:src.y,r:200,c:0xff3b3b,life:.5})}src.might=5}}

// Explicit area classification keeps targeted spells and turret attacks out of Counter Strike mitigation.
function damageArea(src,tgt,amt,type,opt){return damage(src,tgt,amt,type,Object.assign({},opt,{aoe:true}));}
function damage(src,tgt,amt,type,opt){opt=opt||{};
 if(!tgt.alive||G.over||tgt.stasis>0)return 0;
 if(src.type==='hero'&&!opt.debt&&hasItem(src,'i4633'))amt*=1+Math.min(.08,src.itemState.fight*.02);
 if(tgt.kind==='garen'&&(src.type==='hero'||src.type==='tower'))tgt.gLastHit=G.t;
 if(tgt.gwGuard>0&&type!=='true')amt*=1-spellValue(tgt,'GarenW','DRPercent',tgt.ranks[1]);
 if(G.realm&&(src.realm||tgt.realm)&&!(src.realm&&tgt.realm))return 0;
 if(tgt.parry>0&&src.team!==tgt.team)return 0;                       // 心眼格挡
 if(tgt.ce>0&&src.team!==tgt.team){
  const basicAttack=!opt.dot&&!opt.aoe&&!opt.itemProc&&(src._inAA||src.type==='minion');
  if(basicAttack&&src.type!=='tower'){tgt.ceN=Math.min(5,(tgt.ceN||0)+1);if(src.type==='hero'&&(src.isPlayer||tgt.isPlayer)){text(tgt,'闪避','#cfe8ff',40);sfx('dodge',tgt.x,tgt.y)}return 0}
  if(opt.aoe&&src.type==='hero'&&type!=='true')amt*=.75;
 }
 if(tgt.type==='tower'){
  if(tgt.inner)return 0;
  const has=G.ents.some(e=>e.alive&&e.type==='minion'&&e.team!==tgt.team&&dist(e,tgt)<tgt.range+100);
  if(!has)amt*=.2;if(G.t<300)amt*=.5}
 if(src.type==='minion'&&tgt.type!=='minion')amt*=.6;
 if(type==='phys'){let a=tgt.armor||0;if(tgt.cutT>0)a*=1-.06*tgt.cutStacks;if(hasItem(src,'i3033'))a*=.7;if(tgt.shredT>0)a*=1-tgt.shred;if(src.kind==='bleed'&&src.ranks[2]>0)a*=1-R5([.2,.25,.3,.35,.4],src.ranks[2]);amt*=100/(100+a)}
 else if(type==='magic')amt*=100/(100+(tgt.mr||0)*(src.kind==='iron'&&src.ranks[2]>0?1-R5([.05,.075,.1,.125,.15],src.ranks[2]):1));
 if(src.kind==='iron')src.pot=Math.min(src.maxHp*.3,src.pot+amt*.45*(tgt.type==='hero'?1:.25));
 if(tgt.kind==='iron')tgt.pot=Math.min(tgt.maxHp*.3,tgt.pot+amt*.075);
 amt=equipmentIncoming(src,tgt,amt,type,opt);
 if(tgt.shield>0){const sh=Math.min(tgt.shield,amt);tgt.shield-=sh;amt-=sh}
 if(src.kind==='blade'&&tgt.type==='hero'&&src.ranks[2]>0&&src.alive)heal0(src,amt*(.16+.00013*src.maxHp)*amp(src));
 // 黄条：只在没有黄条时才停顿 0.4 秒；持续伤害的小跳不重置停顿，黄条会一边挨打一边往下掉。大伤害再停顿一下
 if(!(tgt.hpLag>tgt.hp)){tgt.hpLag=tgt.hp;tgt.lagT=.4}else if(amt>tgt.maxHp*.08)tgt.lagT=Math.max(tgt.lagT||0,.25);
 if(tgt.ud>0){const mn=R5([30,50,70],tgt.ranks[3]);if(tgt.hp-amt<mn)amt=Math.max(0,tgt.hp-mn)}
 if(tgt.kind==='sett'&&amt>0){tgt.grit=Math.min(tgt.maxHp*.5,tgt.grit+Math.min(amt,tgt.hp));tgt.gritAt=G.t;}
 tgt.hp-=amt;tgt.hitT=.14;if(amt>.5)tgt.hurtAt=G.t;if(tgt.type==='hero'){tgt.rd=recentDmg(tgt)+amt;tgt.rdT=G.t}
 if(src.vamp&&src._inAA&&!opt.itemProc&&tgt.type!=='tower'&&src.alive)heal0(src,amt*src.vamp);
 if(tgt.recov&&src.type==='hero'&&!opt.dot)tgt.recovT=8;
 if(tgt.recall>0&&amt>0){tgt.recall=0}
 if(!opt.dot){src.reveal=1.5}
 if(src.type==='hero')src.lastCombat=G.t;
 if(tgt.type==='hero'){tgt.lastCombat=G.t;
  if(src.type==='hero'){tgt.lastHeroDmg=G.t;
   if(!opt.dot){
    if(!opt.aoe||AIOFF.aoeAggro)for(const m of G.ents)if(m.alive&&m.type==='minion'&&m.team===tgt.team&&dist(m,src)<800){m.target=src;m.forceT=2.5}   // 范围技能打英雄不引小兵仇恨
    for(const tw of [G.towers[tgt.team],G.inner[tgt.team]])if(tw.alive&&dist(src,tw)<tw.range+src.r&&tw.target!==src){tw.target=src;tw.ramp=0;if(src.isPlayer)sfx('warn')}}}}
 if(amt>0&&!opt.dot){const me=src.isPlayer||tgt.isPlayer,k=amt/tgt.maxHp;
  if(src.type==='minion')sfx('minion',tgt.x,tgt.y,.25);
  else if(src.type==='tower'){if(tgt.type==='hero'){sfx('tower',tgt.x,tgt.y);if(tgt.isPlayer)impact(.35)}}
  else if(src.type==='hero'){
   if(tgt.type==='hero'){const s2=clamp(k*9,.2,1);if(s2>.55||!src._inAA)sfx(s2>.55?'hitH':'hit',tgt.x,tgt.y,me?1:.5);if(me){impact(s2);if(src.isPlayer)fx('spark',{x:tgt.x,y:tgt.y,c:0xffe2a8,n:6+Math.round(6*s2),life:.35})}}
   else{if(!src._inAA)sfx('mhit',tgt.x,tgt.y,src.isPlayer?.9:.35);if(src.isPlayer)fx('spark',{x:tgt.x,y:tgt.y,c:0xfff2cc,n:4,life:.25})}}}
 if((src.isPlayer||tgt.isPlayer)&&amt>=1)text(tgt,Math.round(amt),tgt.isPlayer?'#ff8d8d':type==='true'?'#ffffff':opt.dot?'#e9a07a':'#ffd9a0');
 equipmentDamage(src,tgt,amt,type,opt);
 if(tgt.hp<=0&&tgt.alive)kill(src,tgt);
 return amt;
}
function kill(src,tgt){if(tgt.type==='hero'&&hasItem(src,'i6333')&&src!==tgt){src.itemState.debt=0;heal0(src,src.maxHp*.15);}if(tgt.itemState){const used=tgt.itemState.armguardUsed;tgt.itemState={fight:0,combatAt:-99,hurtAt:G.t,debt:0,armguardUsed:used};tgt.stasis=0;tgt.itemBurn=null;tgt.cutT=0;tgt.cutStacks=0;}if(src.kind==='garen'&&src.gStacks<30){src.gStacks=Math.min(30,src.gStacks+.2);recalc(src);}if(src.kind==='tryn')src.fury=Math.min(100,src.fury+10);tgt.alive=false;tgt.hp=0;tgt.bleed=null;
 fx('ring',{x:tgt.x,y:tgt.y,r:tgt.r*2.2,c:TEAM_HEX[tgt.team],life:.4});
 if(tgt.type==='minion'){sfx('minionDie',tgt.x,tgt.y,.4);
  {const p=G.player;if(src!==p&&p.alive&&tgt.team!==p.team&&dist(p,tgt)<atkRange(p)+p.r+tgt.r+350&&typeof V!=='undefined'&&V.lh){p.missCs=(p.missCs||0)+1}}   // 身边的兵被别人收掉：只计数，结算时显示
  if(src.type==='hero'){src.gold+=tgt.gold;src.cs++;if(src.isPlayer){text(tgt,'+'+tgt.gold,'#f2c14e',40);sfx('coin');impact(.05);fx('ring',{x:tgt.x,y:tgt.y,r:150,c:0xf2c14e,life:.35})}
   if(G.mode!=='tower'&&src.cs>=100)return endGame(src.isPlayer,'先到 100 刀')}
  for(const h of [G.player,G.ai])if(h.team!==tgt.team&&h.alive&&dist(h,tgt)<1500)addXp(h,tgt.xp);
 }else if(tgt.type==='hero'){
  const k=enemyHero(tgt);tgt.deaths++;sfx(tgt.isPlayer?'die':'kill');impact(1.6);const credit=src===k||G.t-tgt.lastHeroDmg<10;
  if(tgt.ult>0)endUlt(tgt);
  Object.assign(tgt,{attackSlow:0,grit:0,sq:0,sqT:0,sqMove:0,settRight:false,grab:null,gq:0,gspeed:0,gwGuard:0,gwTenacity:0,ge:0,silence:0,gLastHit:G.t,resp:DEATH[tgt.lvl-1],intent:null,sub:null,dash:null,wind:0,stun:0,slow:0,qN:0,qWin:0,we:0,shield:0,w2:0,dr:0,drS:0,pot:0,rage:0,wBuff:0,e2:0,might:0,ignite:null,recall:0,retreat:false,shredT:0,potT:0,kb:null,ud:0,mockT:0,qHold:0,ghost:0,jw:0,jS:0,jC:0,ce:0,ceN:0,fe:0,parry:0,parried:false,vit:null,fms:0,zone:null,stormDeath:false});if(tgt.jr>0){tgt.jr=0;recalc(tgt)}
  if(credit){if(k.kind==='blade'&&k.we>0){k.we=Math.min(10,k.we+5);k.weP=R5([.6,.8,1],k.ranks[3]);}k.kills++;const g=G.first?300:400;k.gold+=g;addXp(k,140+40*tgt.lvl);text(k,'击杀 +'+g,'#f2c14e',90);
   say(tgt.stormDeath?(tgt.isPlayer?'你倒在了圈外':'对手倒在了圈外'):G.first?(k.isPlayer?'你击杀了对手':'你被击杀了'):'第一滴血');G.first=true;
   if(G.mode!=='tower')return endGame(k.isPlayer,tgt.stormDeath?(tgt.isPlayer?'把你逼死在圈外':'把对手逼死在圈外'):'拿下一血')}
  else say(tgt.isPlayer?'你被处决了':'对手被处决了');
 }else if(tgt.type==='tower'){sfx('towerDown',tgt.x,tgt.y,1.2);fx('burst',{x:tgt.x,y:tgt.y,c:0xffe2a8,life:.8,sz:5});fx('pillar',{x:tgt.x,y:tgt.y,c:TEAM_HEX[tgt.team],life:1.2});fx('ring',{x:tgt.x,y:tgt.y,r:600,c:0xffe2a8,life:.8});endGame(tgt.team===1,'推掉防御塔')}
}
function endUlt(h){h.ult=0;h.ultHp=0;recalc(h)}
function endGame(win,why){if(G.over||G.ending)return;G.ending={t:2.6,win,why};G.announce={txt:win?'胜利！':'失败',t:2.6};sfx(win?'win':'lose')}
const fmt=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');

function clampPos(e){const p=clampPt(e.x,e.y);e.x=p.x;e.y=p.y;
 if(e.type==='hero'){const L=locate(e.x,e.y),lo=e.team?650:60,hi=e.team?TOTAL-60:TOTAL-650;if(L.s<lo||L.s>hi){const q=ptAt(clamp(L.s,lo,hi),clamp(L.off,-HW,HW));e.x=q.x;e.y=q.y}}}
function moveToward(u,x,y,dt){const dd=Math.hypot(x-u.x,y-u.y);if(dd<2)return true;let tx=x,ty=y;if(u.type==='hero'){const p=steer(u,x,y);tx=p.x;ty=p.y}
 const dx=tx-u.x,dy=ty-u.y,d=Math.hypot(dx,dy)||1,st=Math.min(d,speedOf(u)*dt),ox=u.x,oy=u.y;u.x+=dx/d*st;u.y+=dy/d*st;clampPos(u);u.moving=Math.hypot(u.x-ox,u.y-oy)>.05;if(u.moving)u.face=Math.atan2(u.y-oy,u.x-ox);return Math.hypot(x-u.x,y-u.y)<4}

/* ---------- 技能 ---------- */
function skillCd(h,i){return R5(h.def.skills[i].cd,h.ranks[i])/(1+(h.itemHaste||0)/100)}
function skillCost(h,i){if(i===2&&h.ce>0)return 0;const c=h.def.skills[i].cost;return c?R5(c,h.ranks[i]):0}
function castSkill(h,i,tx,ty,lockedTarget){const before={stage:h.qN||0};const ok=castSkill0(h,i,tx,ty,lockedTarget);
 if(ok){if(h.itemState)h.itemState.spellblade=true;recordHeroCast(h,i,before);if(h.wind>0&&!h.dash)h.wind=0;castSfx(h,i)}
 return ok}
function castSkill0(h,i,tx,ty,lockedTarget){
 const tf=h.kind==='tryn';if(h.silence>0||h.stasis>0)return false;if(h.kind==='garen'&&i===2&&h.ge>0){if(!h.alive||h.stun>0)return false;h.ge=0;h._motionCast=null;return true;}
 if(!G||G.over||!h.alive||(h.stun>0&&!(tf&&i===3))||(h.dash&&!(tf&&(i===0||i===3)))||(h.lock>0&&!(h.kind==='blade'&&i===2)&&!(tf&&i===3))||h.cds[i]>0||h.ranks[i]<1)return false;
 const cost=skillCost(h,i);if(h.mp<cost)return false;
 const rk=h.ranks[i],ang=Math.atan2(ty-h.y,tx-h.x);
 if(h.kind==='bleed'&&h.qHold>0&&(i===2||i===3))return false;
 if(h.kind==='sett')return castSett(h,i,ang,rk);
 if(h.kind==='garen')return castGaren(h,i,ang,rk);
 if(h.kind==='blade')return castBlade(h,i,ang,rk,tx,ty);if(h.kind==='iron')return castIron(h,i,ang,rk);
 if(h.kind==='tryn'){const ok=castTryn(h,i,ang,rk,tx,ty);if(ok)h.recall=0;return ok}
 if(h.kind==='wm'||h.kind==='duel'){const ok=(h.kind==='wm'?castWM:castDuel)(h,i,ang,rk,tx,ty,lockedTarget);if(ok){h.mp-=cost;h.recall=0}return ok}
 const units=foes(h.team).filter(e=>e.type!=='tower');
 if(h.kind==='rage'){
  if(i===0){
   const emp=useRage(h),dmg=emp?R5([90,135,180,225,270],rk)+1.4*bAD(h):R5([60,90,120,150,180],rk)+bAD(h),QR=h.ult>0?450:400;let hl=0,fury=0,mh=0;
   for(const e of units)if(dist(e,h)<QR+e.r*.5){damageArea(h,e,dmg,'phys');
    if(e.type==='hero'){hl+=(R5([12,20,28,36,44],rk)+.17*bAD(h))*(emp?3:1);fury+=10}
    else{mh+=(R5([2,3,4,5,6],rk)+.02*bAD(h))*(emp?3:1);fury+=2.5}}
   hl+=Math.min(mh,R5([50,75,100,125,150],rk)*(emp?4:1));if(hl)heal(h,hl);if(!emp)gainRage(h,Math.min(30,fury));
   fx('spin',{x:h.x,y:h.y,r:QR,c:emp?0xff8a3c:0xefe8d6,life:.3});h.anim={k:'spin',t:0,d:.3};
  }else if(i===1){h.wEmp=useRage(h);h.wBuff=7;h.atkT=0;h.wind=0;
  }else if(i===2){
   const second=h.e2>0,emp=second&&useRage(h);
   h.dash={vx:Math.cos(ang)*1500,vy:Math.sin(ang)*1500,t:.3,hit:new Set(),dmg:(R5([40,70,100,130,160],rk)+.9*bAD(h))*(emp?1.5:1)+(emp?10:0),emp,second,shred:R5([.25,.275,.3,.325,.35],rk)};
   h.face=ang;h.e2=0;h.wind=0;h.recall=0;h.cds[i]=second?Math.max(.5,skillCd(h,i)-(G.t-h.eT)):.35;if(!second)h.eT=G.t;return true;
  }else{
   h.ult=15;h.ultHp=R5([300,500,700],rk);recalc(h);gainRage(h,20);h.ultTick=0;
   fx('ring',{x:h.x,y:h.y,r:420,c:0xff8a3c,life:.6});fx('pillar',{x:h.x,y:h.y,c:0xff8a3c,life:.6});
  }
 }else{
  if(i===0){h.anim={k:'windQ',t:0,d:.75};h.qHold=.75;h.ghost=1;h.wind=0;
   G.delayed.push({t:.75,total:.75,follow:h,x:h.x,y:h.y,r:460,inner:240,team:h.team,fn(){
    if(!h.alive||h.stun>0)return;let hero=false;const rr=h.ranks[0],dm=R5([50,80,110,140,170],rr)+R5([1,1.1,1.2,1.3,1.4],rr)*AD(h);
    for(const e of foes(h.team))if(e.type!=='tower'){const dd=dist(e,h);if(dd<460+e.r*.5){
      if(dd>240){damageArea(h,e,dm,'phys');addBleed(h,e,1);if(e.type==='hero')hero=true}else damageArea(h,e,dm*.35,'phys')}}
    if(hero)heal(h,(h.maxHp-h.hp)*.17);
    sfx('axe',h.x,h.y);fx('spin',{x:h.x,y:h.y,r:460,c:0xcfd8e3,life:.3,inner:.52});h.anim={k:'spin',t:0,d:.3}}});
  }else if(i===1){h.wBuff=4;h.atkT=0;h.wind=0;
  }else if(i===2){
   h.lock=.65;h.wind=0;h.face=ang;h.anim={k:'atk',t:0,d:.4};
   G.delayed.push({t:.25,total:.25,follow:h,x:h.x,y:h.y,ang,team:h.team,shape:'cone',r:535,half:.44,s0:534,fn(){if(!h.alive||h.stun>0)return;
    for(const e of foes(h.team)){if(e.type==='tower')continue;const dd=dist(e,h);if(dd>535+e.r*.5)continue;let da=Math.atan2(e.y-h.y,e.x-h.x)-ang;da=Math.atan2(Math.sin(da),Math.cos(da));
     if(Math.abs(da)<.44||dd<90){fx('beam',{x1:e.x,y1:e.y,x2:h.x,y2:h.y,c:0xcfd8e3,life:.25,w:10});
      knock(e,h.x+Math.cos(ang)*(h.r+e.r+25)+rnd(-20,20),h.y+Math.sin(ang)*(h.r+e.r+25)+rnd(-20,20),.22,.08);if(e.alive&&!e.parried)slow(e,.6,1);e.reveal=1.5}}
    sfx('chain',h.x,h.y);fx('cone',{x:h.x,y:h.y,ang,r:535,half:.44,c:0xcfd8e3,life:.3})}});
  }else{
   const t=enemyHero(h);if(!t.alive||!t.seen||dist(t,h)>475+t.r)return false;
   const a=Math.atan2(t.y-h.y,t.x-h.x),ox=h.x,oy=h.y;
   const dx=t.x-Math.cos(a)*(t.r+h.r+10)-h.x,dy=t.y-Math.sin(a)*(t.r+h.r+10)-h.y,RT=.3667;h.dash={vx:dx/RT,vy:dy/RT,t:RT,hit:new Set(),plain:true};h.face=a;h.jump=h.jumpD=RT+.03;h.wind=0;
   h.anim={k:'atk',t:0,d:.45};fx('beam',{x1:ox,y1:oy,x2:ox+dx,y2:oy+dy,c:0xff5d5d,life:.35,w:16});
   G.delayed.push({t:RT,total:RT,hide:true,fn(){if(!h.alive||!t.alive)return;
    const st=t.bleed?t.bleed.s:0;sfx('execute',t.x,t.y);fx('ring',{x:t.x,y:t.y,r:260,c:0xff3b3b,life:.45});fx('burst',{x:t.x,y:t.y,c:0xff3b3b,life:.35});
    damage(h,t,(R5([125,250,375],h.ranks[3])+.75*bAD(h))*(1+.2*st),'true');
    if(t.alive)addBleed(h,t,1);else{h.cds[3]=0;text(h,'处决刷新','#f2c14e',80)}}});
   h.intent={type:'attack',target:t};
  }
 }
 h.mp-=cost;h.cds[i]=skillCd(h,i);h.recall=0;return true;
}
function trapHit(h,e,ang,len,w0,w1){const dx=e.x-h.x,dy=e.y-h.y,c=Math.cos(ang),s=Math.sin(ang),al=dx*c+dy*s,pe=Math.abs(-dx*s+dy*c);const w=w0+(w1-w0)*clamp(al/len,0,1);return al>-e.r*.5&&al<len+e.r*.5&&pe<w/2+e.r*.5?Math.max(0,al):-1}
function rectHit(h,e,ang,len,w){const dx=e.x-h.x,dy=e.y-h.y,c=Math.cos(ang),s=Math.sin(ang),al=dx*c+dy*s,pe=Math.abs(-dx*s+dy*c);return al>-e.r*.5&&al<len+e.r*.5&&pe<w/2+e.r*.5?Math.max(0,al):-1}
function champHit(h,sweet){if(h.kind==='blade')h.pasT-=sweet?4:2;
 else if(h.kind==='iron'){if(h.dr>0)h.dr=5;else{h.drS++;h.drST=4;if(h.drS>=3){h.drS=0;h.dr=5;h.drTick=0;text(h,'黑暗升腾','#7dffb0',70);fx('ring',{x:h.x,y:h.y,r:375,c:0x7dffb0,life:.5})}}}}
function castBlade(h,i,ang,rk,tx,ty){const C=Math.cos(ang),S=Math.sin(ang);h.recall=0;
 if(i===0){const n=h.qN;if(n===0)h.qT0=G.t;h.face=ang;h.lock=.6;h.wind=0;h.anim={k:'windQ',t:0,d:.6};
  const sh=n===0?{shape:'rect',len:625,w:190,s0:470}:n===1?{shape:'cone',r:500,half:.6,s0:350}:{shape:'circ',r:300,ox:200,sr:170};
  G.delayed.push(Object.assign({t:.6,total:.6,follow:h,x:h.x,y:h.y,ang,team:h.team,fn(){if(!h.alive)return;
   const base=(R5([10,25,40,55,70],h.ranks[0])+R5([.6,.675,.75,.825,.9],h.ranks[0])*AD(h))*(1+.25*n);let hero=false,sw=false;
   for(const e of foes(h.team)){if(e.type==='tower')continue;let hit=false,sweet=false;
    if(n===0){const al=rectHit(h,e,ang,625,190);hit=al>=0;sweet=al>=470}
    else if(n===1){const dd=dist(e,h);let da=Math.atan2(e.y-h.y,e.x-h.x)-ang;da=Math.atan2(Math.sin(da),Math.cos(da));hit=dd<500+e.r*.5&&(Math.abs(da)<.6||dd<80);sweet=dd>350}
    else{const dd=Math.hypot(e.x-h.x-C*200,e.y-h.y-S*200);hit=dd<300+e.r*.5;sweet=dd<170}
    if(!hit)continue;damageArea(h,e,base*(sweet?1.75:1)*(e.type==='minion'?.55:1),'phys');if(sweet&&e.alive){stun(e,.25,true);e.jump=.3;e.jumpD=.3}
    if(e.type==='hero'){hero=true;sw=sw||sweet}}
   sfx(sw?'slam':'heavy',h.x,h.y);if(hero)champHit(h,sw);const fd=n===0?480:n===1?330:200;
   fx('burst',{x:h.x+C*fd,y:h.y+S*fd,c:0xff3b3b,life:.3,sz:n===2?2.4:1.5});fx('arc',{x:h.x,y:h.y,ang,r:n===0?620:n===1?500:420,dir:n%2?-1:1,c:0xff6a5a,life:.25});h.swing=h.swingD=.3;h.swingN=1}},sh));
  if(n<2){h.qN=n+1;h.qWin=4;h.cds[0]=1.1}else{h.qN=0;h.qWin=0;h.cds[0]=Math.max(1,skillCd(h,0)-(G.t-h.qT0))}
  return true}
 if(i===1){h.lock=.25;h.wind=0;h.face=ang;h.cds[1]=skillCd(h,1);G.delayed.push({t:.25,total:.25,follow:h,x:h.x,y:h.y,ang,team:h.team,shape:'trap',len:825,w0:180,w:400,fn(){if(!h.alive||h.stun>0)return;let best=null,bd=1e9;for(const e of foes(h.team)){if(e.type==='tower')continue;const al=trapHit(h,e,ang,825,180,400);if(al>=0&&al<bd){bd=al;best=e}}
  const L=best?bd:825;sfx('chain',h.x,h.y);fx('beam',{x1:h.x,y1:h.y,x2:h.x+C*L,y2:h.y+S*L,c:0xff3b3b,life:.3,w:12});h.face=ang;h.swing=h.swingD=.3;h.swingN=1;
  if(best){const dm=()=>(R5([30,40,50,60,70],h.ranks[1])+.4*AD(h))*(best.type==='minion'?2:1);damage(h,best,dm(),'magic');slow(best,1-spellValue(h,'AatroxW','WSlowPercentage',h.ranks[1])*-1,1.5);if(best.type==='hero')champHit(h);
   const cx=best.x,cy=best.y;G.delayed.push({t:1.5,total:1.5,x:cx,y:cy,r:330,inner:14,team:h.team,fn(){if(!best.alive||!h.alive)return;
    if(Math.hypot(best.x-cx,best.y-cy)<330+best.r*.3){sfx('chainPull',cx,cy);fx('beam',{x1:best.x,y1:best.y,x2:cx,y2:cy,c:0xff3b3b,life:.25,w:10});knock(best,cx,cy,.25,.1);damage(h,best,dm(),'magic');fx('ring',{x:cx,y:cy,r:200,c:0xff3b3b,life:.4})}}})}}});
  return true}
 if(i===2){const L=clamp(Math.hypot(tx-h.x,ty-h.y),100,300);h.dash={vx:C*1500,vy:S*1500,t:L/1500,hit:new Set(),plain:true};if(h.lock<=0)h.face=ang;h.atkT=0;h.wind=0;h.cds[2]=skillCd(h,2);return true}
 h.lock=.25;h.wind=0;h.we=10;h.weP=R5([.6,.8,1],rk);fx('ring',{x:h.x,y:h.y,r:420,c:0xff3b3b,life:.6});fx('pillar',{x:h.x,y:h.y,c:0xff3b3b,life:.6});h.cds[3]=skillCd(h,3);return true}
function castIron(h,i,ang,rk){const C=Math.cos(ang),S=Math.sin(ang);h.recall=0;
 if(i===0){h.face=ang;h.lock=.5;h.wind=0;h.anim={k:'windQ',t:0,d:.5};
  G.delayed.push({t:.5,total:.5,follow:h,x:h.x,y:h.y,ang,team:h.team,shape:'rect',len:675,w:200,fn(){if(!h.alive)return;
   const hit=foes(h.team).filter(e=>e.type!=='tower'&&rectHit(h,e,ang,675,200)>=0),m=hit.length===1?spellValue(h,'MordekaiserQ','IsolationScalar',h.ranks[0]):1,base=spellValue(h,'MordekaiserQ','QBaseDamage',h.ranks[0])+Math.max(0,h.lvl-9)*7+1.2*bAD(h)+.7*h.ap;
   let hero=false;for(const e of hit){damageArea(h,e,base*m,'magic');if(e.type==='hero')hero=true}if(hero)champHit(h);
   sfx('slam',h.x,h.y);fx('burst',{x:h.x+C*420,y:h.y+S*420,c:0x7dffb0,life:.3,sz:2});fx('ring',{x:h.x+C*420,y:h.y+S*420,r:220,c:0x7dffb0,life:.35});h.swing=h.swingD=.3;h.swingN=1}});
  h.cds[0]=skillCd(h,0);return true}
 if(i===1){if(h.w2>0){heal(h,h.shield*R5([.35,.375,.4,.425,.45],rk));h.shield=0;h.w2=0;h.cds[1]=skillCd(h,1);return true}
  h.shield=Math.max(h.pot,h.maxHp*.05);h.pot=0;h.shieldT=5;h.w2=5;h.cds[1]=.5;fx('ring',{x:h.x,y:h.y,r:180,c:0x7dffb0,life:.4});return true}
 if(i===2){h.face=ang;h.lock=.25;h.wind=0;
  G.delayed.push({t:.5,total:.5,follow:h,x:h.x,y:h.y,ang,team:h.team,shape:'rect',len:700,w:200,fn(){if(!h.alive)return;let hero=false;
   for(const e of foes(h.team)){if(e.type==='tower'||rectHit(h,e,ang,700,200)<0)continue;damageArea(h,e,spellValue(h,'MordekaiserE','Damage',h.ranks[2])+.6*h.ap,'magic');if(!e.alive)continue;
    const dd=dist(e,h),mv=Math.min(250,Math.max(0,dd-h.r-e.r-10));knock(e,e.x-(e.x-h.x)/dd*mv,e.y-(e.y-h.y)/dd*mv,.25,.05);if(e.type==='hero')hero=true}
   if(hero)champHit(h);sfx('chain',h.x,h.y);fx('beam',{x1:h.x+C*700,y1:h.y+S*700,x2:h.x,y2:h.y,c:0x7dffb0,life:.3,w:16})}});
  h.cds[2]=skillCd(h,2);return true}
 const t=enemyHero(h);if(G.realm||!t.alive||!t.seen||dist(t,h)>650+t.r)return false;h.lock=.5;h.wind=0;h.face=Math.atan2(t.y-h.y,t.x-h.x);
 fx('beam',{x1:h.x,y1:h.y,x2:t.x,y2:t.y,c:0x7dffb0,life:.5,w:14});
 G.delayed.push({t:.5,total:.5,hide:true,fn(){if(!h.alive||!t.alive||G.realm)return;
  sfx('realm',t.x,t.y);const st={ad:.1*t.ad,ar:.1*t.armor,mr:.1*t.mr,hp:.1*t.maxHp};h.st=st;t.st={ad:-st.ad,ar:-st.ar,mr:-st.mr,hp:-st.hp};recalc(h);recalc(t);h.realm=t.realm=true;G.realm={t:7,a:h,b:t};
  fx('pillar',{x:t.x,y:t.y,c:0x7dffb0,life:.6});fx('pillar',{x:h.x,y:h.y,c:0x7dffb0,life:.6})}});
 h.cds[3]=skillCd(h,3);return true}
// Sett stores actual incoming damage as grit; cast snapshots prevent later damage changing W.
const SETT={wWindup:.75,wRange:790,wNear:180,wFar:805,wCore:180,grabDuration:.65,slamRange:500};   // W：原版数据——射程 790、远端宽 805（27° 半角）、正中 180 宽为真实伤害
function castSett(h,i,ang,rk){
 if(i===0){h.sq=2;h.sqT=4;h.sqMove=1.5;h.atkT=0;h.wind=0;}
 else if(i===1){
  const grit=h.grit;h.grit=0;h.shield=grit;h.shieldT=3;h.face=ang;h.lock=SETT.wWindup;h.wind=0;
  const power=R5([80,100,120,140,160],rk)+grit*(.25+.0025*bAD(h));
  G.delayed.push({t:SETT.wWindup,total:SETT.wWindup,follow:h,x:h.x,y:h.y,ang,team:h.team,shape:'trap',len:SETT.wRange,w0:SETT.wNear,w:SETT.wFar,core:SETT.wCore,vivid:true,fn(){
   if(!h.alive)return;
   for(const e of foes(h.team))if(e.type!=='tower'&&trapHit(h,e,ang,SETT.wRange,SETT.wNear,SETT.wFar)>=0){
    const side=Math.abs(-(e.x-h.x)*Math.sin(ang)+(e.y-h.y)*Math.cos(ang));
    damageArea(h,e,power,side<=SETT.wCore/2?'true':'phys');
   }
   sfx('slam',h.x,h.y);fx('beam',{x1:h.x,y1:h.y,x2:h.x+Math.cos(ang)*SETT.wRange,y2:h.y+Math.sin(ang)*SETT.wRange,c:0xffedb1,life:.3,w:SETT.wCore});fx('beam',{x1:h.x,y1:h.y,x2:h.x+Math.cos(ang)*SETT.wRange*.85,y2:h.y+Math.sin(ang)*SETT.wRange*.85,c:0xe9bd6d,life:.22,w:SETT.wFar*.6});
  }});
 }else if(i===2){
  h.face=ang;h.wind=0;h.lock=.25;
  const targets=foes(h.team).filter(e=>e.type!=='tower'&&Math.abs((e.x-h.x)*Math.cos(ang)+(e.y-h.y)*Math.sin(ang))<460+e.r&&Math.abs(-(e.x-h.x)*Math.sin(ang)+(e.y-h.y)*Math.cos(ang))<130+e.r);
  const side=e=>(e.x-h.x)*Math.cos(ang)+(e.y-h.y)*Math.sin(ang);
  const both=targets.some(e=>side(e)>0)&&targets.some(e=>side(e)<0);
  for(const e of targets){const dir=side(e)<0?-1:1;damageArea(h,e,R5([50,70,90,110,130],rk)+.6*AD(h),'phys');if(!e.alive)continue;knock(e,h.x+Math.cos(ang)*90*dir,h.y+Math.sin(ang)*90*dir,.2,both?.8:0);if(!both)slow(e,.3,.5);}
  fx('ring',{x:h.x,y:h.y,r:280,c:0xe9bd6d,life:.35});
 }else{
  const t=enemyHero(h);if(!t.alive||!t.seen||dist(h,t)>400+t.r||(h.realm&&!t.realm))return false;
  if(t.parry>0){t.parried=true;h.cds[i]=skillCd(h,i);return true;}
  const a=Math.atan2(t.y-h.y,t.x-h.x),end=clampPt(h.x+Math.cos(a)*SETT.slamRange,h.y+Math.sin(a)*SETT.slamRange),dur=SETT.grabDuration;
  h.face=a;h.wind=0;h.jump=h.jumpD=dur;h.lock=dur;t.jump=t.jumpD=dur;stun(t,dur+.15);t.dash=null;t.kb=null;t.intent=null;
  const bonusHp=Math.max(0,t.maxHp-t.def.hp-t.def.hpL*growthUnits(t.lvl));
  h.grab={target:t};h.dash={vx:(end.x-h.x)/dur,vy:(end.y-h.y)/dur,t:dur,hit:new Set(),plain:true};
  G.delayed.push({t:dur,total:dur,hide:true,fn(){
   h.grab=null;if(!h.alive||!t.alive)return;
   h.x=end.x;h.y=end.y;t.x=end.x+Math.cos(a)*70;t.y=end.y+Math.sin(a)*70;clampPos(t);
   for(const e of foes(h.team))if(e.type!=='tower'&&dist(e,h)<350+e.r){damageArea(h,e,R5([200,300,400],rk)+1.2*bAD(h)+R5([.4,.5,.6],rk)*bonusHp,'phys');slow(e,.01,1);}
   sfx('slam',end.x,end.y);fx('burst',{x:end.x,y:end.y,c:0xe9b96b,life:.5,sz:2.2});fx('ring',{x:end.x,y:end.y,r:350,c:0xffda8c,life:.5});
  }});
 }
 h.cds[i]=skillCd(h,i);h.recall=0;return true;
}
function updSett(h,dt){
 h.sqMove=Math.max(0,h.sqMove-dt);h.sqT=Math.max(0,h.sqT-dt);if(!h.sqT)h.sq=0;
 if(G.t-h.gritAt>4)h.grit=Math.max(0,h.grit*Math.pow(.7,dt));
 heal0(h,(1-h.hp/h.maxHp)*100*(h.lvl>=16?.4:h.lvl>=11?.2:h.lvl>=6?.1:.03)*dt);
 if(h.grab){const t=h.grab.target;if(t.alive){t.x=h.x+Math.cos(h.face)*50;t.y=h.y+Math.sin(h.face)*50;t.jump=h.jump;t.jumpD=h.jumpD;}else h.grab=null;}
}

// Garen: simplified solo-lane tuning, sharing the existing damage and item systems.
// Q duration: Riot patch 26.5; https://www.leagueoflegends.com/en-au/news/game-updates/league-of-legends-patch-26-5-notes/
const GAREN={radius:325,duration:3,ultWindup:.45,qSpeedDuration:[1.4,1.95,2.5,3.05,3.6]};
function castGaren(h,i,ang,rk){
 if(i===0){h.gq=4.5;h.gspeed=GAREN.qSpeedDuration[rk-1];h.slow=0;h.atkT=0;h.wind=0;}
 else if(i===1){h.gwGuard=4;h.gwTenacity=.75;h.shield=spellValue(h,'GarenW','BaseShield',rk)+extraHealth(h)*.18;h.shieldT=.75;fx('ring',{x:h.x,y:h.y,r:150,c:0xf3d990,life:.75});}
 else if(i===2){
  if(h.ge>0){h.ge=0;h._motionCast=null;return true;}
  h.ge=GAREN.duration;h.geTick=0;h.geHits=0;h.geTargetHits=new Map();h.geCount=7+Math.floor(Math.max(0,h.as/h.def.as-1)*4);h.wind=0;
 }else{
  const t=enemyHero(h);if(!t.alive||!t.seen||dist(h,t)>400+t.r||(h.realm&&!t.realm))return false;
  h.face=Math.atan2(t.y-h.y,t.x-h.x);h.ge=0;h.wind=0;h.lock=GAREN.ultWindup;
  G.delayed.push({t:GAREN.ultWindup,total:GAREN.ultWindup,hide:true,fn(){
   if(!h.alive||!t.alive)return;
   damage(h,t,spellValue(h,'GarenR','BaseDamage',rk)+R5([.25,.3,.35],rk)*(t.maxHp-t.hp),'true');
   sfx('justice',t.x,t.y);fx('pillar',{x:t.x,y:t.y,c:0xffedb2,life:.5});fx('vslash',{x:t.x,y:t.y,ang:h.face,c:0xffd76a,life:.45});
   fx('burst',{x:t.x,y:t.y,c:0xffd76a,life:.4,sz:2});
  }});
 }
 h.cds[i]=skillCd(h,i);h.recall=0;return true;
}
function updGaren(h,dt){
 for(const k of ['gq','gspeed','gwGuard','gwTenacity'])h[k]=Math.max(0,(h[k]||0)-dt);
 if(G.t-(h.gLastHit??-99)>8)heal0(h,h.maxHp*(1.5+.2*Math.min(5,h.lvl-1)+.8*Math.max(0,Math.min(7,h.lvl-6))+.4*Math.max(0,h.lvl-13))/500*dt);
 if(!(h.ge>0))return;
 const active=Math.min(dt,h.ge);h.ge-=active;h.geTick-=active;
 while(h.geTick<=0&&h.geHits<h.geCount){
  h.geHits++;h.geTick+=GAREN.duration/h.geCount;
  const targets=foes(h.team).filter(t=>t.type!=='tower'&&dist(t,h)<GAREN.radius+t.r*.5);
  const nearest=targets.reduce((best,t)=>!best||dist(t,h)<dist(best,h)?t:best,null);
  for(const t of targets){
   const ticks=(h.geTargetHits.get(t)||0)+1;h.geTargetHits.set(t,ticks);   // 单位没有 id，按对象分别计数
   const crit=Math.random()<h.itemCrit;
   const amount=(spellValue(h,'GarenE','BaseDamagePerTick',h.ranks[2])+spellValue(h,'GarenE','ADRatioPerTick',h.ranks[2])*AD(h))*(t===nearest?1.25:1)*(crit?1+.3*(hasItem(h,'i3031')?1.3:1):1);
   damageArea(h,t,amount,'phys',{dot:true});
   if(ticks>=6){t.shred=.25;t.shredT=6;}
  }
  sfx('spinTick',h.x,h.y,h.isPlayer?.7:.45);fx('spin',{x:h.x,y:h.y,r:GAREN.radius,c:0xe9ce7b,life:.22});
 }
}

function castTryn(h,i,ang,rk,tx,ty){const C=Math.cos(ang),S=Math.sin(ang);
 if(i===0){heal(h,R5([30,40,50,60,70],rk)+R5([.5,.95,1.4,1.85,2.3],rk)*h.fury+(.3+.012*h.fury)*h.ap);h.fury=0;fx('pillar',{x:h.x,y:h.y,c:0xff5a4a,life:.5});h.cds[0]=skillCd(h,0);return true}
 if(i===1){h.lock=.3;h.wind=0;h.face=ang;h.anim={k:'windQ',t:0,d:.3};h.cds[1]=skillCd(h,1);
  G.delayed.push({t:.3,total:.3,follow:h,x:h.x,y:h.y,r:850,inner:835,team:h.team,noDodge:true,fn(){if(!h.alive)return;sfx('roar',h.x,h.y,h.isPlayer?1:.7);fx('ring',{x:h.x,y:h.y,r:850,c:0xff8a5a,life:.5});fx('ring',{x:h.x,y:h.y,r:420,c:0xff8a5a,life:.35});
   for(const e of foes(h.team)){if(e.type!=='hero'||dist(e,h)>850+e.r*.5)continue;e.mockT=4;e.mockAD=R5([20,35,50,65,80],h.ranks[1]);text(e,'攻击力降低','#ff8a5a',70);
    let da=e.face-Math.atan2(h.y-e.y,h.x-e.x);da=Math.atan2(Math.sin(da),Math.cos(da));if(Math.abs(da)>Math.PI/2)slow(e,1-R5([.3,.35,.4,.45,.5],h.ranks[1]),3.25)}}});
  return true}
 if(i===2){const L=clamp(Math.hypot(tx-h.x,ty-h.y),250,660),dur=L/1300;
  h.dash={vx:C*L/dur,vy:S*L/dur,t:dur,hit:new Set(),dmg:R5([80,120,160,200,240],rk)+bAD(h)+.8*h.ap,second:true,rad:225};h.face=ang;h.wind=0;h.anim={k:'spin',t:0,d:dur,n:2};
  h.cds[2]=skillCd(h,2);return true}
 h.ud=5;h.fury=Math.min(100,h.fury+R5([50,75,100],rk));fx('ring',{x:h.x,y:h.y,r:300,c:0xff3b2b,life:.5});fx('pillar',{x:h.x,y:h.y,c:0xff3b2b,life:.7});h.cds[3]=skillCd(h,3);return true}
function leapTargetInRange(h,t){
 return t&&t.alive&&t.seen&&t.team!==h.team&&t.type!=='tower'&&(!h.realm||t.realm)&&dist(t,h)<=700+t.r;
}
function leapTargetAt(h,x,y){
 let nearest=null,best=Infinity;
 for(const e of foes(h.team)){
  if(!leapTargetInRange(h,e))continue;
  const distance=Math.hypot(e.x-x,e.y-y);
  if(distance<=350&&distance<best){nearest=e;best=distance}
 }
 return nearest;
}
function castWM(h,i,ang,rk,tx,ty,lockedTarget){
 if(i===0){
  const t=lockedTarget===undefined?leapTargetAt(h,tx,ty):lockedTarget;
  if(!leapTargetInRange(h,t))return false;
  const a=Math.atan2(t.y-h.y,t.x-h.x),d=Math.max(0,dist(t,h)-h.r-t.r+10),dur=Math.max(.14,d/1700);
  h.dash={vx:Math.cos(a)*d/dur,vy:Math.sin(a)*d/dur,t:dur,hit:new Set(),plain:true};h.jump=h.jumpD=dur+.05;h.face=a;h.wind=0;h.anim={k:'atk',t:0,d:dur+.15};
  G.delayed.push({t:dur,total:dur,hide:true,fn(){if(!h.alive||!t.alive)return;damage(h,t,R5([65,105,145,185,225],h.ranks[0])+bAD(h),'phys');
   if(h.jw>0&&t.alive){h.jw=0;damage(h,t,jwDmg(h),'magic');fx('ring',{x:t.x,y:t.y,r:160,c:0x8fd0ff,life:.3})}
   sfx('slam',t.x,t.y,.7);fx('ring',{x:t.x,y:t.y,r:230,c:0xffd27a,life:.35});fx('burst',{x:t.x,y:t.y,c:0xffd27a,life:.3,sz:1.2})}});
  h.cds[0]=skillCd(h,0);return true}
 if(i===1){h.jw=10;h.atkT=0;h.wind=0;fx('ring',{x:h.x,y:h.y,r:120,c:0x8fd0ff,life:.3});h.cds[1]=skillCd(h,1);return true}
 if(i===2){if(h.ce>0){endCE(h);return true}h.ce=2;h.ceN=0;h.cds[2]=1;fx('ring',{x:h.x,y:h.y,r:375,c:0xcfe8ff,life:.4});return true}
 h.lock=Math.max(h.lock||0,JAX_R_IMPACT);h.wind=0;
 G.delayed.push({t:JAX_R_IMPACT,total:JAX_R_IMPACT,hide:true,fn(){
  if(!h.alive)return;
  let champions=0;for(const e of foes(h.team))if(e.type!=='tower'&&dist(e,h)<375+e.r*.5){if(e.type==='hero')champions++;damageArea(h,e,spellValue(h,'JaxR','SwingDamageBase',rk)+h.ap,'magic');}if(champions){h.jr=8;h.jrExtra=Math.max(0,champions-1);recalc(h);}
  sfx('slam',h.x,h.y);fx('ring',{x:h.x,y:h.y,r:300,c:0xffd27a,life:.5});fx('burst',{x:h.x,y:h.y,c:0xffd27a,life:.35,sz:1.5});
 }});
 h.cds[3]=skillCd(h,3);return true}
function endCE(h){if(!(h.ce>0))return;h.ce=0;h.cds[2]=skillCd(h,2);if(!h.alive)return;const m=1+.2*h.ceN;
 for(const e of foes(h.team))if(e.type!=='tower'&&dist(e,h)<375+e.r*.5){damageArea(h,e,(R5([40,70,100,130,160],h.ranks[2])+.7*h.ap+.04*e.maxHp*(e.type==='hero'?1:.5))*m,'magic');if(e.alive)stun(e,1)}
 sfx('spin',h.x,h.y);fx('spin',{x:h.x,y:h.y,r:375,c:0xcfe8ff,life:.35});h.anim={k:'spin',t:0,d:.3};h.ceN=0}
function castDuel(h,i,ang,rk,tx,ty){const C=Math.cos(ang),S=Math.sin(ang);
 if(i===0){const L=clamp(Math.hypot(tx-h.x,ty-h.y),150,400),dur=L/1700;
  h.dash={vx:C*L/dur,vy:S*L/dur,t:dur,hit:new Set(),plain:true};h.face=ang;h.wind=0;h.cds[0]=skillCd(h,0);
  G.delayed.push({t:dur+.01,total:dur,hide:true,fn(){if(!h.alive)return;
   const raw=R5([70,80,90,100,110],h.ranks[0])+spellValue(h,'FioraQ','bADRatio',h.ranks[0])*bAD(h);let best=null,bs=-1e9;
   for(const e of foes(h.team)){if(e.type==='tower'||!e.seen||(h.realm&&!e.realm))continue;const d=dist(e,h)-e.r;if(d>260)continue;
    const sc=-d+(e.type==='hero'?600:e.hp<raw?300:0);if(sc>bs){bs=sc;best=e}}
   if(!best)return;h.face=Math.atan2(best.y-h.y,best.x-h.x);h.swing=h.swingD=.25;h.swingN=1;
   sfx('thrust',best.x,best.y);fx('beam',{x1:h.x,y1:h.y,x2:best.x,y2:best.y,c:0xcfeeff,life:.2,w:8});
   damage(h,best,raw,'phys');if(best.type==='hero')tryVital(h,best);h.cds[0]=Math.max(0,h.cds[0]-skillCd(h,0)*.5)}});
  return true}
 if(i===1){h.parry=.75;h.parried=false;h.lock=.75;h.wind=0;h.face=ang;h.intent=null;h.cds[1]=skillCd(h,1);fx('ring',{x:h.x,y:h.y,r:150,c:0xcfeeff,life:.75});
  G.delayed.push({t:.75,total:.75,follow:h,x:h.x,y:h.y,ang,team:h.team,shape:'rect',len:750,w:140,fn(){if(!h.alive)return;
   let best=null,bd=1e9;for(const e of foes(h.team)){if(e.type!=='hero')continue;const al=rectHit(h,e,ang,750,140);if(al>=0&&al<bd){bd=al;best=e}}
   const L=best?bd+60:750;fx('beam',{x1:h.x,y1:h.y,x2:h.x+C*L,y2:h.y+S*L,c:h.parried?0xffe37a:0xcfeeff,life:.25,w:14});h.swing=h.swingD=.25;h.swingN=1;
   if(best){damage(h,best,R5([110,150,190,230,270],h.ranks[1])+h.ap,'magic');if(h.parried)stun(best,2);else{slow(best,.5,2);best.attackSlow=2;}}
   sfx(h.parried?'parry':'thrust',h.x,h.y);if(h.parried)text(h,'看破','#ffe37a',70)}});
  return true}
 if(i===2){h.fe=2;h.feT=3;h.atkT=0;h.wind=0;fx('ring',{x:h.x,y:h.y,r:120,c:0xffe37a,life:.3});h.cds[2]=skillCd(h,2);return true}
 const t=enemyHero(h);if(!t.alive||!t.seen||dist(t,h)>500+t.r||(h.realm&&!t.realm))return false;
 h.vit={t,sides:[0,1,2,3],timer:8,act:.5,ult:true,hits:0};h.fms=1.85;h.fmsP=.2+.1*rk;
 fx('ring',{x:t.x,y:t.y,r:300,c:0xffe37a,life:.6});fx('pillar',{x:t.x,y:t.y,c:0xffe37a,life:.6});h.cds[3]=skillCd(h,3);return true}
function duelZone(h,t){h.zone={x:t.x,y:t.y,t:5,k:0,hps:spellValue(h,'FioraR','HealPerSecond',h.ranks[3])+.7*bAD(h)};text(h,'胜利领域','#ffe37a',80)}
function tryVital(h,t){const v=h.vit;if(!v||v.t!==t||v.act>0||!t.alive)return false;const a=Math.atan2(h.y-t.y,h.x-t.x);
 for(let k=0;k<v.sides.length;k++){let da=a-v.sides[k]*Math.PI/2;da=Math.atan2(Math.sin(da),Math.cos(da));if(Math.abs(da)>.9)continue;
  v.sides.splice(k,1);damage(h,t,(.03+.04*bAD(h)/100)*t.maxHp,'true');heal(h,35+65*(h.lvl-1)/17);h.fms=1.85;h.fmsP=.2+.1*h.ranks[3];
  sfx('vitalHit',t.x,t.y);fx('burst',{x:t.x,y:t.y,c:0x9fe8ff,life:.3,sz:1.3});text(t,'要害','#9fe8ff',60);
  if(v.ult){v.hits++;if(!v.sides.length){if(t.alive)duelZone(h,t);h.vit=null;h.vitCd=1.75}}else{h.vit=null;h.vitCd=1.75}
  return true}
 return false}
function updDuel(h,dt){if(h.feT<=0)h.fe=0;
 if(h.zone){const z=h.zone;z.t-=dt;z.k-=dt;if(dist(h,z)<600)heal0(h,z.hps*dt*amp(h));if(z.k<=0){z.k=.5;fx('ring',{x:z.x,y:z.y,r:500,c:0xffe37a,life:.6})}if(z.t<=0)h.zone=null}
 const v=h.vit,e=enemyHero(h);
 if(v){v.timer-=dt;if(v.act>0)v.act-=dt;
  if(!v.t.alive){if(v.ult&&v.hits>0)duelZone(h,v.t);h.vit=null;h.vitCd=1.75}
  else if(v.timer<=0||(!v.ult&&dist(v.t,h)>1300)){h.vit=null;h.vitCd=1.75}}
 else{h.vitCd-=dt;if(h.vitCd<=0&&e.alive&&e.seen&&dist(e,h)<1000){let sd;do sd=Math.floor(Math.random()*4);while(sd===h.lastSide);h.lastSide=sd;h.vit={t:e,sides:[sd],timer:15,act:.5,ult:false,hits:0}}}}
function endRealm(){const R=G.realm;G.realm=null;for(const h of [R.a,R.b]){h.st=null;h.realm=false;recalc(h)}}
function castSum(h,i,tx,ty){if(!G||G.over||!h.alive||h.sums[i]>0||h.stun>0||h.stasis>0)return false;
 if(i===0){const a=Math.atan2(ty-h.y,tx-h.x),d=Math.min(400,Math.hypot(tx-h.x,ty-h.y));fx('burst',{x:h.x,y:h.y,c:0xffe37a,life:.35});
  h.x+=Math.cos(a)*d;h.y+=Math.sin(a)*d;clampPos(h);h.dash=null;fx('burst',{x:h.x,y:h.y,c:0xffe37a,life:.35});sfx('flash',h.x,h.y);h.sums[0]=150;h.recall=0}
 else{const t=enemyHero(h);if(!t.alive||!t.seen||dist(t,h)>600+t.r)return false;t.ignite={t:5,src:h,tick:0,dps:(70+20*h.lvl)/5};t.gw=5;h.sums[1]=90;sfx('ignite',t.x,t.y);fx('beam',{x1:h.x,y1:h.y,x2:t.x,y2:t.y,c:0xff7a2a,life:.3,w:8});text(t,'点燃','#ff7a2a',70)}
 return true}
function usePotion(h){if(!h.alive||h.potions<1||h.potT>0||h.hp>=h.maxHp)return false;h.potions--;h.potT=15;if(h.isPlayer)sfx('potion');return true}
function startRecall(h){if(h.ge>0||h.stasis>0)return false;if(!h.alive||h.recall>0||h.dash||atFountain(h))return false;h.intent=null;h.sub=null;h.wind=0;h.recall=8;sfx('recall',h.x,h.y,h.isPlayer?1:.5);return true}
function itemCost(h,id){return itemPlan(h,id).cost}
function canBuy(h,id){
 const it=ITEMS[id];if(!it)return '装备不存在';if(!(atFountain(h)||!h.alive))return '回到泉水才能买';
 const plan=itemPlan(h,id);if(h.gold<plan.cost)return '金币不足';
 if(it.consum)return h.potions>=5?'最多带 5 瓶':h.potions===0&&h.items.length>=6?'装备栏已满':'';
 if(it.tier==='legendary'&&h.items.includes(id))return '已拥有该装备';
 if(it.starter&&h.items.some(x=>ITEMS[x].starter))return '出门装只能带一件';
 if(it.boots&&h.items.some((x,i)=>ITEMS[x].boots&&!plan.used.has(i)))return '只能装备一双鞋';
 return h.items.length-plan.used.size+(h.potions>0?1:0)>=6?'装备栏已满':'';
}
function buyItem(h,id){if(canBuy(h,id))return false;const plan=itemPlan(h,id);h.gold-=plan.cost;
 if(ITEMS[id].consum)h.potions++;else{h.items=h.items.filter((_,i)=>!plan.used.has(i));h.items.push(id);recalc(h);}return true;
}

function doAttack(h,t){
 h._motionAttack={right:!!h.settRight,emp:h.gq>0||h.wBuff>0||h.jw>0||h.fe>0,passive:h.kind==='blade'&&h.pasT<=0&&t.type!=='tower'};
 const clip=h._motionCast;if(clip&&G.t-clip.start>Math.max(.08,clip.hit))h._motionCast=null;
 const before=t.hp+(t.shield||0);h._inAA=true;try{doAttack0(h,t);if(t.hp+(t.shield||0)<before)equipmentHit(h,t)}finally{h._inAA=false}
}
function doAttack0(h,t){h.atkT=1/ASP(h)-h.windD;h.face=Math.atan2(t.y-h.y,t.x-h.x);let ad=AD(h)+(t.type==='minion'?h.minionDmg:0);if(h.itemCritSwing){ad*=hasItem(h,'i3031')?2.3:2;sfx('crit',t.x,t.y,h.isPlayer||t.isPlayer?1:.5)}
 h.swing=h.swingD=.3;h.swingN=1;h.alt=!h.alt;
 if(t.type!=='tower')sfx('aa_'+h.kind,t.x,t.y,(h.isPlayer||t.isPlayer?1:.5)*(t.type==='minion'?.6:1)*(h.kind==='sett'&&h.settRight?1.25:1));
 if(h.kind==='tryn'&&h.critA){h.swing=h.swingD=.3;fx('vslash',{x:t.x,y:t.y,ang:h.face,c:0xffc46b,life:.32});fx('burst',{x:t.x,y:t.y,c:0xffc46b,life:.28,sz:1.4})}
 else if(h.kind==='sett'){const px=t.x-Math.cos(h.face)*t.r*.6,py=t.y-Math.sin(h.face)*t.r*.6;fx('ring',{x:px,y:py,r:h.settRight?150:110,c:0xffd9a8,life:.16});fx('burst',{x:px,y:py,c:0xffe8c8,life:.16,sz:h.settRight?1:.7})}   // 腕豪是拳头：落点冲击圈，不画刀光
 else fx('arc',{x:h.x,y:h.y,ang:h.face,r:atkRange(h)+h.r+55,dir:h.kind==='rage'&&h.alt?-1:1,c:h.wBuff>0?0xffc46b:0xffffff,life:.22});fx('burst',{x:t.x,y:t.y,c:0xfff6d8,life:.18,sz:.4});
 if(h.kind==='rage'){
  if(h.wBuff>0){h.wBuff=0;const emp=h.wEmp,rk=h.ranks[1],n=emp?3:2;
   if(emp)t.shield=0;if(t.type!=='tower')stun(t,emp?1.5:.75);
   damage(h,t,n*(R5([5,20,35,50,65],rk)+.75*ad),'phys');if(!emp)gainRage(h,t.type==='hero'?20:10);h.lock=.4;h.swing=h.swingD=.42;h.swingN=n;
   for(let k=1;k<n;k++)G.delayed.push({t:k*.42/n,total:1,hide:true,fn(){if(h.alive&&t.alive){fx('arc',{x:h.x,y:h.y,ang:h.face,r:atkRange(h)+h.r+55,dir:k%2?-1:1,c:emp?0xff8a3c:0xffffff,life:.2});fx('burst',{x:t.x,y:t.y,c:0xfff6d8,life:.18,sz:.4})}}});
   fx('ring',{x:t.x,y:t.y,r:150,c:emp?0xff8a3c:0xffffff,life:.3});
  }else{damage(h,t,ad,'phys');gainRage(h,h.hp<h.maxHp/2?7.5:5)}
 }else if(h.kind==='bleed'){
  if(h.wBuff>0){h.wBuff=0;damage(h,t,ad*(1+R5([.4,.45,.5,.55,.6],h.ranks[1])),'phys');slow(t,.1,1);fx('ring',{x:t.x,y:t.y,r:130,c:0xcfd8e3,life:.3})}
  else damage(h,t,ad,'phys');
  addBleed(h,t,1);
 }else if(h.kind==='sett'){let bonus=h.settRight?5*h.lvl+.55*bAD(h):0;if(h.sq>0){bonus+=10*h.ranks[0]+(.01+spellValue(h,'SettQ','MaxHealthTADRatio',h.ranks[0])*AD(h))*t.maxHp;h.sq--;}damage(h,t,ad+bonus,'phys');h.settRight=!h.settRight;if(h.settRight)h.atkT*=.35;
 }else if(h.kind==='garen'){const empowered=h.gq>0;h.gq=0;damage(h,t,ad+(empowered?R5([30,60,90,120,150],h.ranks[0])+.5*ad:0),'phys');if(empowered&&t.alive&&t.type==='hero'){t.silence=controlDuration(t,1.5);t.wind=0;text(t,'沉默','#ffe9a1',60);}
 }else if(h.kind==='tryn'){const cr=!!h.critA;damage(h,t,ad*(cr?(hasItem(h,'i3031')?2.3:2):1),'phys');
  if(t.type!=='tower'){h.fury=Math.min(100,h.fury+(cr?10:5));if(cr){h.cds[2]=Math.max(0,h.cds[2]-(t.type==='hero'?1.5:.75));sfx('crit',t.x,t.y);text(t,'暴击','#ffe37a',50);fx('ring',{x:t.x,y:t.y,r:140,c:0xffb04a,life:.25})}}
 }else if(h.kind==='wm'){damage(h,t,ad,'phys');
  if(t.type!=='tower'){if(h.jw>0&&t.alive){h.jw=0;damage(h,t,jwDmg(h),'magic');fx('ring',{x:t.x,y:t.y,r:160,c:0x8fd0ff,life:.3})}
   h.jS=Math.min(8,(h.jS||0)+1);h.jST=2.5;
   if(h.ranks[3]>0){h.jC=(h.jC||0)+1;if(h.jC>=(h.jr>0?2:3)){h.jC=0;if(t.alive)damage(h,t,spellValue(h,'JaxR','PassiveBaseDamage',h.ranks[3])+.6*h.ap,'magic');fx('ring',{x:t.x,y:t.y,r:190,c:0xffd27a,life:.35})}}}
 }else if(h.kind==='duel'){let m=1;
  if(h.fe>0&&t.type!=='tower'){h.fe--;if(h.fe===1)slow(t,.7,1);else{m=R5([1.6,1.7,1.8,1.9,2],h.ranks[2]);sfx('crit',t.x,t.y);text(t,'暴击','#ffe37a',50)}}
  damage(h,t,ad*m,'phys');if(t.type==='hero')tryVital(h,t);
 }else{damage(h,t,ad,'phys');if(h.kind==='iron'&&h.ap>0&&t.alive)damage(h,t,.4*h.ap,'magic');
  if(h.kind==='blade'&&h.pasT<=0&&t.type!=='tower'){const d=t.alive?damage(h,t,t.maxHp*(.04+.06*(h.lvl-1)/17),'phys')||0:0;heal(h,d*(t.type==='hero'?1:.25));h.pasT=22-12*(h.lvl-1)/17;sfx('drain',t.x,t.y);fx('ring',{x:t.x,y:t.y,r:150,c:0xff3b3b,life:.3})}
  if(t.type==='hero')champHit(h)}}
function tryAttack(h,t,dt){
 if(h.kind==='garen'&&h.ge>0){h.wind=0;if(dist(h,t)>GAREN.radius*.65+t.r)moveToward(h,t.x,t.y,dt);return;}
 if(h.qHold>0){h.wind=0;if(dist(h,t)>atkRange(h)+t.r)moveToward(h,t.x,t.y,dt);return}
 if(h.wind>0){if(h.windT!==t||!t.alive){h.wind=0;return}h.wind-=dt;h.face=Math.atan2(t.y-h.y,t.x-h.x);if(h.wind<=0)doAttack(h,t);return}
 if(dist(h,t)<=atkRange(h)+t.r){h.face=Math.atan2(t.y-h.y,t.x-h.x);if(h.atkT<=0){if(h.kind==='tryn')h.critA=t.type!=='tower'&&Math.random()<h.fury*.005+h.itemCrit;h.itemCritSwing=h.kind!=='tryn'&&!(h.kind==='duel'&&h.fe>0)&&Math.random()<h.itemCrit;h.windD=(WU[h.kind]||.2)/ASP(h)*(h.kind==='sett'&&h.settRight?.45:1);h.wind=h.windD;h.windT=t}}
 else moveToward(h,t.x,t.y,dt)}
function nearestFoe(h,rng,noTower){let b=null,bd=rng;for(const e of foes(h.team)){if(noTower&&e.type==='tower')continue;if(h.realm&&!e.realm)continue;const d=dist(e,h)-e.r;if(d<bd){bd=d;b=e}}return b}

/* ---------- 每帧更新 ---------- */
function updHero(h,dt){
 if(!h.alive){h.resp-=dt;if(h.resp<=0){if(h.isPlayer)sfx('respawn');h.alive=true;h.hp=h.maxHp;h.mp=h.maxMp;h.x=FOUNT[h.team].x;h.y=FOUNT[h.team].y;h.face=h.team?Math.PI:-Math.PI/2}return}
 equipmentTick(h,dt);if(!h.alive)return;h.gold+=2.04*dt;
 for(let i=0;i<4;i++)if(h.cds[i]>0)h.cds[i]-=dt;
 for(let i=0;i<2;i++)if(h.sums[i]>0)h.sums[i]-=dt;
 for(const k of ['wBuff','might','gw','lock','jump','shredT','swing'])if(h[k]>0)h[k]-=dt;
 if(h.e2>0){h.e2-=dt;if(h.e2<=0)h.cds[2]=Math.max(.5,skillCd(h,2)-4)}
 for(const k of ['pasT','we','shieldT','drST','parry','feT','fms','jw','qHold','ghost','ud','mockT'])if(h[k]>0)h[k]-=dt;
 if(h.kind==='wm'){if(h.jST>0){h.jST-=dt;if(h.jST<=0){h.jS=0;h.jC=0}}if(h.ce>0){h.ce-=dt;if(h.ce<=0){h.ce=1e-6;endCE(h)}}if(h.jr>0){h.jr-=dt;if(h.jr<=0)recalc(h)}}
 if(h.attackSlow>0)h.attackSlow=Math.max(0,h.attackSlow-dt);if(h.kind==='duel')updDuel(h,dt);
 if(h.kind==='sett')updSett(h,dt);if(h.kind==='garen')updGaren(h,dt);if(h.silence>0)h.silence=Math.max(0,h.silence-dt);
 if(h.kind==='tryn'&&G.t-h.lastCombat>8)h.fury=Math.max(0,h.fury-5*dt);
 if(h.qWin>0){h.qWin-=dt;if(h.qWin<=0&&h.qN>0){h.qN=0;h.cds[0]=Math.max(1,skillCd(h,0)-(G.t-h.qT0))}}
 if(h.drST<=0)h.drS=0;if(h.shield>0&&h.shieldT<=0)h.shield=0;
 if(h.w2>0){h.w2-=dt;if(h.w2<=0||h.shield<=0){h.w2=0;h.cds[1]=skillCd(h,1)}}
 if(h.pot>0&&G.t-h.lastCombat>4)h.pot=Math.max(0,h.pot-h.maxHp*.04*dt);
 if(h.dr>0){h.dr-=dt;h.drTick-=dt;if(h.drTick<=0){h.drTick=.5;for(const e of foes(h.team))if(e.type!=='tower'&&dist(e,h)<375+e.r*.5)damageArea(h,e,(5+.3*h.ap+Math.min(e.type==='hero'?1e9:28+8*h.lvl,(.01+.04*(h.lvl-1)/17)*e.maxHp))*.5,'magic',{dot:true})}}
 if(h.ult>0){h.ult-=dt;gainRage(h,5*dt);h.ultTick-=dt;
  if(h.ultTick<=0){h.ultTick=.5;const d=R5([30,75,120],h.ranks[3])+.05*bAD(h);for(const e of foes(h.team))if(e.type!=='tower'&&dist(e,h)<375+e.r*.5)damageArea(h,e,d,'magic',{dot:true})}
  if(h.ult<=0&&h.alive)endUlt(h)}
 if(!h.alive)return;
 if(h.kind==='rage'&&G.t-h.lastCombat>12)h.rage=Math.max(0,h.rage-4*dt);
 if(h.potT>0){h.potT-=dt;heal0(h,8*dt)}
 if(h.ignite){const g=h.ignite;g.t-=dt;g.tick-=dt;if(g.tick<=0){g.tick=.5;damage(g.src,h,g.dps*.5,'true',{dot:true})}if(g.t<=0)h.ignite=null;if(!h.alive)return}
 const inF=atFountain(h);
 heal0(h,(inF?h.maxHp*.09:h.def.regen+h.def.regenL*growthUnits(h.lvl)+h.itemRegen)*dt);
 if(h.recovT>0){h.recovT-=dt;heal0(h,(10+35*(1-h.hp/h.maxHp))/8*dt)}
 if(h.maxMp)h.mp=Math.min(h.maxMp,h.mp+(inF?h.maxMp*.09:h.def.mpRegen+h.def.mpRegenL*growthUnits(h.lvl))*dt);
 if(!h.isPlayer){h.thinkT-=dt;if(h.thinkT<=0){h.thinkT=DIFF[G.diff].think;aiThink(h);if(G.storm)stormGuard(h)}}
 if(h.stun>0||h.stasis>0)return;
 if(h.dash){const d=h.dash;h.x+=d.vx*dt;h.y+=d.vy*dt;clampPos(h);d.t-=dt;h.moving=true;
  if(!d.plain)for(const e of foes(h.team))if(e.type!=='tower'&&!d.hit.has(e)&&dist(e,h)<(d.rad?d.rad+e.r*.5:h.r+e.r+35)){d.hit.add(e);damageArea(h,e,d.dmg,'phys');
   if(d.emp){e.shred=d.shred;e.shredT=4}else if(h.kind==='tryn')h.fury=Math.min(100,h.fury+(e.type==='hero'?5:2));else gainRage(h,e.type==='hero'?10:2)}
  if(d.t<=0){h.lastDash=G.t;if(!d.second&&!d.plain){if(d.hit.size)h.e2=4;else h.cds[2]=skillCd(h,2)}h.dash=null}
  return}
 if(h.lock>0)return;
 if(h.recall>0){if(h.intent){h.recall=0}else{h.recall-=dt;if(h.recall<=0){if(h.isPlayer)sfx('port');h.x=FOUNT[h.team].x;h.y=FOUNT[h.team].y;fx('pillar',{x:h.x,y:h.y,c:0x7fd4ff,life:.6})}return}}
 const it=h.intent;
 if(it&&it.type==='attack'){const t=it.target;if(!t.alive||(!t.seen&&t.type!=='tower')){h.intent=null;h.wind=0}else tryAttack(h,t,dt)}
 else if(it&&it.type==='move'){h.wind=0;if(moveToward(h,it.x,it.y,dt))h.intent=null}
 else if(it&&it.type==='amove'){let t=h.sub;if(!t||!t.alive||!t.seen||dist(t,h)>800)t=h.sub=nearestFoe(h,atkRange(h)+350,false);
  if(t)tryAttack(h,t,dt);else if(moveToward(h,it.x,it.y,dt))h.intent=null}
 else if(h.isPlayer&&!h.hold){const t=nearestFoe(h,atkRange(h)+120,true);if(t)h.intent={type:'attack',target:t}}
}
function heal0(h,a){if(!h.alive)return;a*=hasItem(h,'i3065')?1.25:1;h.hp=Math.min(h.maxHp,h.hp+(h.gw>0?a*.6:a))}
function updMinion(m,dt){
 if(m.stun>0)return;if(m.forceT>0)m.forceT-=dt;
 let t=m.target;
 if(t&&(!t.alive||t.realm||(!t.seen&&t.type!=='tower')||(m.forceT<=0&&dist(t,m)>700)))t=m.target=null;
 if(m.forceT<=0&&(!t||t.type!=='minion'||Math.random()<dt)){let b=null,bs=1e9;
  for(const e of foes(m.team)){if(e.realm)continue;const d=dist(e,m)-e.r;if(d>(e.type==='minion'?520:m.range+260))continue;const s=d+(e.type==='minion'?0:5000);if(s<bs){bs=s;b=e}}
  if(b&&(!t||t.type!=='minion'||!t.alive))t=m.target=b;else if(!t)m.target=null}
 if(t){if(dist(m,t)<=m.range+m.r*.5+t.r){m.face=Math.atan2(t.y-m.y,t.x-m.x);
   if(m.atkT<=0){m.atkT=m.atkCd;m.anim={k:'atk',t:0,d:.25};if(m.kind==='melee')damage(m,t,m.ad,'phys');else{sfx(m.kind==='cannon'?'cannon':'proj',m.x,m.y,m.kind==='cannon'?.5:.3);G.projs.push({x:m.x,y:m.y,h:70,target:t,speed:m.kind==='cannon'?1200:650,dmg:m.ad,src:m,big:m.kind==='cannon'})}}}
  else moveToward(m,t.x,t.y,dt)}
 else{const L=locate(m.x,m.y),p=ptAt(L.s+(m.team?-1:1)*260,m.off);moveToward(m,p.x,p.y,dt)}
}
function updTower(tw){if(!tw.alive)return;
 let t=tw.target;if(t&&(!t.alive||t.realm||dist(t,tw)>tw.range+t.r)){t=tw.target=null;tw.ramp=0}
 if(!t){let b=null,bd=1e9;for(const e of G.ents){if(!e.alive||e.realm||e.team===tw.team||e.type==='tower')continue;const d=dist(e,tw);if(d>tw.range+e.r)continue;
   const s=d+(e.type==='hero'?1e5:e.kind==='cannon'?-2e4:e.kind==='melee'?-1e4:0);if(s<bd){bd=s;b=e}}t=tw.target=b;tw.ramp=0;if(b&&b.isPlayer)sfx('warn')}
 if(t&&tw.atkT<=0){tw.atkT=tw.atkCd;sfx('towerShot',tw.x,tw.y,t.type==='hero'?.9:.45);G.projs.push({x:tw.x,y:tw.y,h:430,target:t,speed:1300,src:tw,tower:true,ramp:tw.ramp});tw.ramp++}
}
const MASS=e=>e.type==='hero'?(e.recall>0||!e.moving?40:2.2):e.kind==='cannon'?2:1;
function collide(){
 const bs=G.ents.filter(e=>e.alive&&e.type!=='tower'&&!e.dash&&!e.kb&&!(e.jump>0)&&!(e.ghost>0)),tw=G.ents.filter(e=>e.alive&&e.type==='tower');
 for(let i=0;i<bs.length;i++)for(let j=i+1;j<bs.length;j++){const a=bs[i],b=bs[j];if(!!a.realm!==!!b.realm)continue;
  const k=a.type==='minion'&&b.type==='minion'?.95:   // 小兵之间几乎不重叠，兵线不再挤成一坨，也好点中要补的那个
a.type==='hero'&&b.type==='hero'?.7:.72;
  let dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);const o=(a.r+b.r)*k-d;if(o<=0)continue;
  if(d<.01){const r=Math.random()*6.28;dx=Math.cos(r);dy=Math.sin(r);d=1}
  const ma=MASS(a),mb=MASS(b),wa=mb/(ma+mb),wb=ma/(ma+mb),nx=dx/d,ny=dy/d;
  a.x-=nx*o*wa;a.y-=ny*o*wa;b.x+=nx*o*wb;b.y+=ny*o*wb}
 for(const e of bs){for(const t of tw){const dx=e.x-t.x,dy=e.y-t.y,d=Math.hypot(dx,dy)||1,o=t.r+e.r*.6-d;if(o>0){e.x+=dx/d*o;e.y+=dy/d*o}}
  if(e.type==='hero')clampPos(e);else{const p=clampPt(e.x,e.y);e.x=p.x;e.y=p.y}}}
function update(dt){
 if(G.ending){G.ending.t-=dt/(G.tscale||1);if(G.ending.t<=0){G.over=true;G.result={win:G.ending.win,why:G.ending.why};G.ending=null;return}}
 G.t+=dt;
 if(G.mode==='zone')stormTick(dt);
 if(G.realm){G.realm.t-=dt;if(G.realm.t<=0||!G.realm.a.alive||!G.realm.b.alive)endRealm()}
 if(G.t>=G.nextWave){G.nextWave+=30;if(G.wave===0){say('小兵出击');sfx('wave')}
  const ks=['melee','melee','melee'];if(G.wave%3===2)ks.push('cannon');ks.push('caster','caster','caster');
  ks.forEach((k,j)=>{for(const team of [0,1])G.spawnQ.push({t:G.t+j*.6,team,kind:k})});G.wave++}
 for(const q of G.spawnQ)if(q.t<=G.t){q.done=true;G.ents.push(mkMinion(q.team,q.kind,1))}
 if(G.spawnQ.length)G.spawnQ=G.spawnQ.filter(q=>!q.done);
 for(const e of G.ents){e.moving=false;e.bush=e.type!=='tower'&&e.alive?bushOf(e.x,e.y):-1}
 for(const e of G.ents){if(!e.alive){e.seen=false;continue}
  e.seen=e.type==='tower'||e.reveal>0||!!e.ignite||G.ents.some(o=>o.alive&&o.team!==e.team&&(e.bush<0||o.bush===e.bush)&&(o.x-e.x)**2+(o.y-e.y)**2<SIGHT[o.type]**2);   // 视野：对方单位视野半径内，且不在草里（或同草）；被点燃时全程暴露（草里也看得见）
  if(e.cutT>0)e.cutT-=dt;if(e.itemBurn){const burn=e.itemBurn;burn.time-=dt;burn.tick-=dt;if(burn.tick<=0){burn.tick=1;damage(burn.src,e,e.maxHp*.02,'magic',{itemProc:true,dot:true});}if(burn.time<=0)e.itemBurn=null;}
  e.atkT-=dt;if(e.stun>0)e.stun-=dt;if(e.slow>0)e.slow-=dt;if(e.hitT>0)e.hitT-=dt;if(e.reveal>0)e.reveal-=dt;if(e.type==='minion'&&e.shredT>0)e.shredT-=dt;
  if(e.hpLag>e.hp){if(e.lagT>0)e.lagT-=dt;else e.hpLag=Math.max(e.hp,e.hpLag-e.maxHp*.9*dt)}else e.hpLag=e.hp;
  if(e.anim){e.anim.t+=dt;if(e.anim.t>=e.anim.d)e.anim=null}
  const b=e.bleed;if(b){b.t-=dt;b.tick-=dt;if(b.tick<=0){b.tick=.5;damage(b.src,e,b.s*(13+(b.src.lvl-1)+.3*bAD(b.src))/5*.5,'phys',{dot:true})}if(b.t<=0)e.bleed=null}}
 for(const e of G.ents)if(e.kb&&e.alive){const k=e.kb,st=Math.min(dt,k.t);e.x+=k.vx*st;e.y+=k.vy*st;k.t-=dt;if(e.type==='hero')clampPos(e);else{const q=clampPt(e.x,e.y);e.x=q.x;e.y=q.y}if(k.t<=0)e.kb=null}
 for(const e of G.ents.slice()){if(G.over)break;
  if(e.type==='hero')updHero(e,dt);else if(!e.alive)continue;else if(e.type==='minion')updMinion(e,dt);else updTower(e)}
 for(const h of [G.player,G.ai]){if(h._px!==undefined){h.vx=(h.vx||0)*.7+clamp((h.x-h._px)/dt,-600,600)*.3;h.vy=(h.vy||0)*.7+clamp((h.y-h._py)/dt,-600,600)*.3}h._px=h.x;h._py=h.y}
 collide();
 for(const p of G.projs){const t=p.target;if(!t.alive){p.dead=true;continue}const d=dist(p,t),st=p.speed*dt;
  if(d<=st+t.r*.5){p.dead=true;
   if(p.tower){if(t.type==='minion')damage(p.src,t,t.maxHp*(t.kind==='melee'?.45:t.kind==='caster'?.7:.14)+1,'true');else{damage(p.src,t,Math.min(350,182+12*G.t/60)*(1+.4*Math.min(3,p.ramp)),'phys');fx('burst',{x:t.x,y:t.y,c:0xfff2b0,life:.25})}}
   else damage(p.src,t,p.dmg,'phys')}
  else{p.x+=(t.x-p.x)/d*st;p.y+=(t.y-p.y)/d*st;p.h+=(80-p.h)*Math.min(1,st/d)}}
 G.projs=G.projs.filter(p=>!p.dead);
 for(const d of G.delayed){if(d.t0===undefined)d.t0=G.t-dt;d.t-=dt;if(d.follow){d.x=d.follow.x;d.y=d.follow.y;if(!d.follow.alive)d.dead=true}if(d.t<=0&&!d.dead){d.dead=true;d.fn(d)}}
 G.delayed=G.delayed.filter(d=>!d.dead);
 for(const t of G.texts){t.t-=dt;t.h+=90*dt}G.texts=G.texts.filter(t=>t.t>0);
 if(G.announce){G.announce.t-=dt;if(G.announce.t<=0)G.announce=null}
 G.ents=G.ents.filter(e=>e.alive||e.type!=='minion');
}
