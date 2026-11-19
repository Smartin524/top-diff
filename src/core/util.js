'use strict';
// Shared helpers: DOM lookup, math, rank tables, simulation flag.

const $ = id => document.getElementById(id);

const TEAM_COL = ['#4aa8ff', '#ff5d5d'],
  TEAM_HEX = [0x4aa8ff, 0xff5d5d];

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const rnd = (a, b) => a + Math.random() * (b - a);

const R5 = (a, r) => a[clamp(r - 1, 0, a.length - 1)];
/* 地图：坐标取自召唤师峡谷左上角（x 向右，y 向下 = 14980 - 游戏内 y）。
   外塔、二塔的位置是真实坐标，兵线中心线按这四座塔和拐角拟合。 */

let SIM = false; // 电脑“预演”期间为真：不出声、不出特效、不顿帧

const fmt = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
