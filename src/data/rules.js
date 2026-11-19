'use strict';
// Match rules: death timers, difficulty and reaction settings.

const DEATH = [6, 6, 8, 8, 10, 12, 16, 21, 26, 30, 32, 35, 37, 40, 42, 45, 47, 50];

// 电脑统一用最高智能；以后做难度只调属性数值，不改打法
const DIFF = [0, 0, { think: 0.06, skill: 1, aggro: 1150, bold: 0.18 }];

// Income multiplier for every gold source (last hits, passive gold, kills). Starting gold is separate.
const ECON = 2;
const REACT = 0.25; // 看到技能预警后的反应时间（秒），过了才开始躲
