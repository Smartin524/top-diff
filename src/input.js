'use strict';

function command(attackMove){if(!playing())return;const p=G.player;if(!p.alive)return;
 const mp=mmPoint();if(mp){p.hold=false;p.recall=0;p.intent={type:attackMove?'amove':'move',x:mp.x,y:mp.y};p.wind=0;p.sub=null;fx('click',{x:mp.x,y:mp.y,c:0x7dff9a,life:.35});V.mmDrag=true;return}
 V.mmDrag=false;
 const t=V.hover,cp=clampPt(V.mouse.wx,V.mouse.wy),wx=cp.x,wy=cp.y;p.hold=false;p.recall=0;
 if(t){if(!(p.intent&&p.intent.type==='attack'&&p.intent.target===t)){p.intent={type:'attack',target:t};if(p.windT!==t)p.wind=0}fx('click',{x:t.x,y:t.y,c:0xff5d5d,life:.3})}
 else if(attackMove){p.intent={type:'amove',x:wx,y:wy};p.sub=null;fx('click',{x:wx,y:wy,c:0xff5d5d,life:.35})}
 else{p.intent={type:'move',x:wx,y:wy};p.wind=0;fx('click',{x:wx,y:wy,c:0x7dff9a,life:.35})}}
function mmPoint(){const m=V.mm,x=V.mouse.x,y=V.mouse.y;if(!m||x<m.mx||y<m.my||x>m.mx+m.ms||y>m.my+m.ms)return null;return clampPt((x-m.mx)/m.k-300,(y-m.my)/m.k-150)}
function setMouse(ev){const r=$('gl').getBoundingClientRect();V.mouse.x=clamp((ev.clientX-r.left)/r.width*1280,0,1280);V.mouse.y=clamp((ev.clientY-r.top)/r.height*720,0,720);V.mouse.nx=V.mouse.x/1280*2-1;V.mouse.ny=-(V.mouse.y/720*2-1);V.mouse.inside=true}
function bindInput(){const gl=$('gl');
 gl.addEventListener('pointerdown',e=>{e.preventDefault();setMouse(e);if(V.autoP&&G&&G.paused){G.paused=false;V.autoP=false;return}if(G)updMouseWorld();V.mouse.down=true;if(G){const am=G.amove;G.amove=false;command(am)}});
 window.addEventListener('pointermove',setMouse);
 window.addEventListener('pointerup',()=>V.mouse.down=false);
 document.addEventListener('mouseleave',()=>V.mouse.inside=false);
 window.addEventListener('contextmenu',e=>e.preventDefault());
 gl.addEventListener('wheel',e=>{e.preventDefault();V.cam.zoom=clamp(V.cam.zoom+Math.sign(e.deltaY)*.08,.6,1.35)},{passive:false});
 window.addEventListener('keydown',e=>{if(!G||G.over||$('menu').classList.contains('hidden')===false)return;const k=e.key.toLowerCase(),p=G.player;if(e.target instanceof HTMLElement&&e.target.matches('input,textarea')){if(k==='escape'){e.target.blur();$('shop').classList.add('hidden')}return;}
  if(k==='escape'){if(!$('setPanel').classList.contains('hidden')){$('setPanel').classList.add('hidden');$('setBtn').classList.remove('on')}else if(!$('keys').classList.contains('hidden'))$('keys').classList.add('hidden');else if(!$('shop').classList.contains('hidden'))$('shop').classList.add('hidden');else{G.paused=!G.paused;V.autoP=false}return}
  if(k===' '){V.space=true;e.preventDefault();return}
  if(k==='m'&&!e.repeat){toggleSnd();return}
  if(e.repeat||G.paused)return;
  if(k==='alt'){e.preventDefault();return}
  const i=['KeyQ','KeyW','KeyE','KeyR'].indexOf(e.code);
  if(i>=0){e.preventDefault();if(e.shiftKey||e.ctrlKey||e.altKey)levelSkill(p,i);
   else if(castSkill(p,i,V.mouse.wx,V.mouse.wy))V.buf=null;
   else if(p.alive&&p.ranks[i]>0&&(p.lock>0||p.dash||(p.stun>0&&p.stun<.5)||p.cds[i]<.5))V.buf={i,t:.5};   // 硬直中按的技能先记住
   else sfx('no')}

  else if(k==='d')castSum(p,0,V.mouse.wx,V.mouse.wy);
  else if(k==='f')castSum(p,1);
  else if(k==='b')startRecall(p);
  else if(k==='a')G.amove=true;
  else if(k==='s'){p.intent=null;p.wind=0;p.hold=true;G.amove=false}
  else if(k==='p'||k==='v')$('shop').classList.toggle('hidden');
  else if(k==='y')V.cam.lock=!V.cam.lock;
  else if(k==='1')usePotion(p);else if(/^[2-7]$/.test(k))activateItem(p,+k-2)});
 window.addEventListener('keyup',e=>{if(e.key===' ')V.space=false;if(e.key==='Alt')e.preventDefault()});
 window.addEventListener('resize',resize);
 bindInterface();
 // 第一次点击或按键时才能开声音（浏览器规定）
 const unlock=()=>sndInit();window.addEventListener('pointerdown',unlock,true);document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('button'))sfx('ui',undefined,undefined,.7)},true);window.addEventListener('keydown',unlock,true);
 // 切走窗口自动暂停，切回来继续
 const aP=()=>{if(playing()){G.paused=true;V.autoP=true;V.buf=null}};
 const aR=()=>{if(V.autoP&&G&&G.paused&&!G.over)G.paused=false;V.autoP=false};
 window.addEventListener('blur',aP);window.addEventListener('focus',aR);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)aP();else if(document.hasFocus())aR()});
}
