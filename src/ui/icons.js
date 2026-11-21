'use strict';
// Skill/item icons, hero portraits and hero colour styles.

const ICONS = (() => {
  const I = (bg, b) => `<svg viewBox="0 0 32 32"><rect width="32" height="32" fill="${bg}"/>${b}</svg>`,
    S = (d, c, w) =>
      `<path d="${d}" fill="none" stroke="${c || '#fff'}" stroke-width="${w || 2.5}" stroke-linecap="round" stroke-linejoin="round"/>`,
    F = (d, c) => `<path d="${d}" fill="${c || '#fff'}"/>`,
    fl = 'M16 3c2 6 9 8 9 16a9 9 0 0 1-18 0c0-4 2-6 4-8 0 3 1 4 2 5 1-5 0-9 3-13z',
    sw =
      F('M22 4h6v6L15 23l-4-4z', '#dfe6ee') + S('M8 16l8 8', '#c9a36a', 3) + S('M5 27l5-5', '#8a6a3a', 3.5),
    shirt = 'M10 5l6 3 6-3 7 6-4 5-3-2v14H10V14l-3 2-4-5z',
    boot = 'M10 4h8v14l9 4v5H8z';
  return {
    renekton0: I(
      '#7a3b12',
      S('M6 16a10 10 0 0 1 17-7', '#ffd9a0', 3.5) +
        S('M26 16a10 10 0 0 1-17 7', '#ffd9a0', 3.5) +
        F('M24 3l1 8-8-1z', '#ffd9a0') +
        F('M8 29l-1-8 8 1z', '#ffd9a0')
    ),
    renekton1: I(
      '#7a2a12',
      F('M16 3l3 8 8-3-4 8 6 5-8 1 1 8-6-6-6 6 1-8-8-1 6-5-4-8 8 3z', '#ffcf70') +
        '<circle cx="16" cy="16" r="4" fill="#fff"/>'
    ),
    renekton2: I('#8a4a12', S('M4 10h8M3 16h9M4 22h8', '#ffd9a0', 2) + F('M15 7l14 9-14 9 4-9z')),
    renekton3: I('#5a1505', F(fl, '#ff8a3c') + F('M16 16c1 3 4 4 4 7a4 4 0 0 1-8 0c0-3 3-4 4-7z', '#ffe08a')),
    darius0: I(
      '#1f3350',
      '<circle cx="16" cy="16" r="10" fill="none" stroke="#cfd8e3" stroke-width="5"/><circle cx="16" cy="16" r="3" fill="#5d7aa3"/>' +
        F('M23 2l7 7-8 2z')
    ),
    darius1: I('#3a2030', S('M6 26L26 6', '#fff', 3.5) + S('M7 9l7 5M18 18l7 5', '#e5484d', 3)),
    darius2: I(
      '#1f3350',
      S('M23 5v13a6.5 6.5 0 0 1-13 0v-2', '#cfd8e3', 3.5) + F('M3 18l7-8 7 8z', '#cfd8e3')
    ),
    darius3: I(
      '#5a0f18',
      F('M8 3h4v26H8z', '#8a6a3a') +
        F('M12 5c10 0 15 6 15 11H12z', '#e6ecf2') +
        F('M22 19c2 3 3 4 3 6a3 3 0 0 1-6 0c0-2 1-3 3-6z', '#ff4d4d')
    ),
    flash: I('#6a5a10', F('M19 2L7 18h7l-2 12 13-17h-8z', '#ffe95a')),
    ignite: I('#6a1a08', F(fl, '#ff5a2a') + F('M16 17c1 2 3 3 3 6a3 3 0 0 1-6 0c0-3 2-4 3-6z', '#ffd08a')),
    recall: I(
      '#123a5a',
      S('M16 5a11 11 0 1 0 11 11', '#7fd4ff', 3) +
        S('M16 11a5 5 0 1 0 5 5', '#fff', 2.5) +
        F('M21 2l8 8h-8z', '#7fd4ff')
    ),
    potion: I(
      '#3a1418',
      F('M13 3h6v4h-6z', '#c9a36a') +
        F('M13 8h6v4c4 2 6 5 6 9a9 7 0 0 1-18 0c0-4 2-7 6-9z', '#e5484d') +
        S('M11 20c0 3 2 4 4 5', '#ffb0b0', 2)
    ),
    sett0: I('#562939', F('M7 10h18v15H7z', '#d4ac69')),
    sett1: I('#562939', F('M3 14h14V7l13 9-13 9v-7H3z', '#fff0b4')),
    sett2: I('#562939', S('M3 9l10 7L3 23M29 9l-10 7 10 7', '#e7bc72', 4)),
    sett3: I('#562939', S('M7 7q20 0 15 19M14 22l8 5 7-9', '#f8d493', 4)),
    garen0: I('#233b73', sw),
    garen1: I('#233b73', F('M16 3L28 8v9L16 29 4 17V8z', '#d9bd73')),
    garen2: I(
      '#233b73',
      '<circle cx="16" cy="16" r="11" fill="none" stroke="#e8c568" stroke-width="4" stroke-dasharray="12 4"/>' +
        sw
    ),
    garen3: I('#473818', sw + S('M4 25h24', '#fff1ac', 3)),
    sword: I('#2a3340', sw),
    dblade: I('#5a1a1a', sw + '<circle cx="24" cy="24" r="4" fill="#ffd76a"/>'),
    pick: I('#2a3340', S('M17 9L7 27', '#8a6a3a', 3.5) + S('M5 13c7-8 16-8 22-2', '#dfe6ee', 4)),
    heavy: I(
      '#2a3340',
      F('M13 2h6l2 4v14H11V6z', '#dfe6ee') + F('M7 20h18v3H7z', '#c9a36a') + F('M14 23h4v7h-4z', '#8a6a3a')
    ),
    ruby: I('#3a1418', F('M10 6h12l6 8-12 14L4 14z', '#e5484d') + F('M10 6h12l-6 8z', '#ff9a9a')),
    belt: I(
      '#3a2a18',
      F('M2 12h28v8H2z', '#8a5a2a') +
        '<rect x="11" y="9" width="10" height="14" rx="2" fill="none" stroke="#ffd76a" stroke-width="3"/>'
    ),
    cloth: I('#2a3340', F(shirt, '#c9b48a')),
    chain: I('#2a3340', F(shirt, '#9aa7b5') + S('M12 15h8M12 19h8M12 23h8', '#4d5966', 1.5)),
    dshield: I(
      '#1f3a2a',
      F('M16 3l11 4v8c0 7-5 12-11 14C10 27 5 22 5 15V7z', '#b9c2cc') +
        F('M16 7l7 2.5V15c0 5-3 8-7 10z', '#7a8794') +
        '<circle cx="16" cy="14" r="3" fill="#ffd76a"/>'
    ),
    dhelm: I(
      '#2a2a4a',
      F('M5 23v-7a11 11 0 0 1 22 0v7h-7v-8h-2v11h-4V15h-2v8z', '#b9c2cc') + F('M14 2h4v9h-4z', '#ffd76a')
    ),
    boots: I('#3a2a18', F(boot, '#b07a3a') + F('M8 25h19v3H8z', '#5a3a18')),
    boots2: I('#2a3340', F(boot, '#9aa7b5') + F('M8 25h19v3H8z', '#4d5966') + F('M10 8h8v3h-8z', '#ffd76a')),
    tryndamere0: I(
      '#3a1214',
      F('M16 4c5 6 9 10 9 15a9 9 0 0 1-18 0c0-5 4-9 9-15z', '#e5383b') +
        F('M14 14h4v4h4v4h-4v4h-4v-4h-4v-4h4z', '#fff')
    ),
    tryndamere1: I(
      '#3a1c12',
      F('M5 12h6l8-6v20l-8-6H5z', '#ffb04a') + S('M23 10q4 6 0 12M26 7q6 9 0 18', '#ffd27a', 2.2)
    ),
    tryndamere2: I(
      '#2a1a10',
      '<circle cx="16" cy="16" r="11" fill="none" stroke="#ffb04a" stroke-width="3" stroke-dasharray="14 6"/>' +
        S('M8 24L24 8', '#e9eef5', 3.5)
    ),
    tryndamere3: I(
      '#2a0508',
      F('M16 3l3 8h8l-6 5 2 9-7-5-7 5 2-9-6-5h8z', '#ff3b2b') + F('M13 14h6v8h-6z', '#ffe37a')
    ),
    jax0: I(
      '#2b1d0e',
      S('M5 25Q10 6 26 9', '#ffd27a', 3) + F('M25 4l4 6-7 1z', '#ffd27a') + S('M6 28l6-6', '#cfd6dd', 3)
    ),
    jax1: I(
      '#2b1d0e',
      S('M6 27L22 11', '#a07a4a', 3.5) +
        '<circle cx="24" cy="9" r="6" fill="#8fd0ff"/><circle cx="24" cy="9" r="2.5" fill="#fff"/>'
    ),
    jax2: I(
      '#1d2a33',
      '<circle cx="16" cy="16" r="11" fill="none" stroke="#cfe8ff" stroke-width="3" stroke-dasharray="8 4"/>' +
        F('M16 9l2 5h5l-4 3 2 6-5-4-5 4 2-6-4-3h5z', '#ffd27a')
    ),
    jax3: I(
      '#2b1d0e',
      S('M6 26L26 6', '#cfd6dd', 3) +
        S('M6 6l20 20', '#cfd6dd', 3) +
        '<circle cx="16" cy="16" r="5" fill="#ffd27a"/>'
    ),
    fiora0: I(
      '#16263a',
      S('M4 16h19', '#e9f2ff', 2.5) + F('M23 12l7 4-7 4z', '#e9f2ff') + S('M4 9h8M4 23h8', '#7fb4d8', 2)
    ),
    fiora1: I(
      '#16263a',
      F('M16 4l10 5v8c0 6-5 9-10 11-5-2-10-5-10-11V9z', '#7fb4d8') + S('M10 22L22 10', '#fff', 2.5)
    ),
    fiora2: I(
      '#16263a',
      S('M5 10h16M5 16h20M5 22h16', '#e9f2ff', 2.2) +
        F('M21 7l5 3-5 3zM25 13l5 3-5 3zM21 19l5 3-5 3z', '#ffe37a')
    ),
    fiora3: I(
      '#0e1826',
      F('M16 2l3 4-3 4-3-4zM16 22l3 4-3 4-3-4zM2 16l4-3 4 3-4 3zM22 16l4-3 4 3-4 3z', '#ffe37a') +
        '<circle cx="16" cy="16" r="4" fill="#9fe8ff"/>'
    ),
    tome: I(
      '#2a2040',
      F('M6 5h17a3 3 0 0 1 3 3v19H9a3 3 0 0 1-3-3z', '#6a4ad0') +
        F('M9 24h17v3H9z', '#e8e0ff') +
        F('M16 9l2 4 4 1-3 3 1 4-4-2-4 2 1-4-3-3 4-1z', '#ffd76a')
    ),
    rod: I(
      '#2a2040',
      S('M8 27L21 10', '#8a6a3a', 3.5) +
        '<circle cx="23" cy="8" r="5" fill="#b08aff"/><circle cx="23" cy="8" r="2" fill="#fff"/>'
    ),
    aatrox0: I(
      '#5a0f14',
      S('M5 26L19 5', '#ff9a8a', 3) + S('M11 28L26 6', '#fff', 3.5) + S('M19 28L29 13', '#ff9a8a', 3)
    ),
    aatrox1: I(
      '#3a0f14',
      '<g fill="none" stroke="#ffb0a0" stroke-width="3"><ellipse cx="8" cy="24" rx="4.5" ry="3" transform="rotate(-45 8 24)"/><ellipse cx="16" cy="16" rx="4.5" ry="3" transform="rotate(-45 16 16)"/><ellipse cx="24" cy="8" rx="4.5" ry="3" transform="rotate(-45 24 8)"/></g>'
    ),
    aatrox2: I('#5a0f14', F('M3 16l13-9-3 7h15l-5 2 5 2H13l3 7z', '#ffc0b0')),
    aatrox3: I(
      '#2a0508',
      F('M16 5l4 9 9-7-4 17-9-6-9 6L3 7l9 7z', '#ff3b3b') + '<circle cx="16" cy="15" r="3" fill="#ffd0a0"/>'
    ),
    mordekaiser0: I(
      '#14302a',
      F('M14 2h4v15h-4z', '#8a8f96') +
        F('M16 11l4 5h-8zM5 22l5-4v8zM27 22l-5-4v8zM16 32l-4-4h8z', '#cfd6dd') +
        '<circle cx="16" cy="22" r="7" fill="#b9c2cc"/><circle cx="16" cy="22" r="3" fill="#7dffb0"/>'
    ),
    mordekaiser1: I(
      '#14302a',
      F('M16 3l11 4v8c0 7-5 12-11 14C10 27 5 22 5 15V7z', '#7dffb0') +
        F('M16 8l6 2.2V15c0 4-2.5 7-6 9-3.500-2-6-5-6-9v-4.800z', '#14302a')
    ),
    mordekaiser2: I('#14302a', S('M28 7L13 16l15 9', '#7dffb0', 3.5) + F('M3 16l9-7v14z')),
    mordekaiser3: I(
      '#0a1a16',
      '<circle cx="16" cy="16" r="12" fill="none" stroke="#7dffb0" stroke-width="2.500"/><circle cx="16" cy="14" r="6.500" fill="#b8ffd9"/>' +
        F('M13 19h6v5h-6z', '#b8ffd9') +
        '<circle cx="13.500" cy="14" r="1.800" fill="#0a1a16"/><circle cx="18.500" cy="14" r="1.800" fill="#0a1a16"/>'
    ),
    armor: I('#2a3340', F('M16 3l11 4v8c0 7-5 12-11 14C10 27 5 22 5 15V7z', '#b9c2cc')),
    as: I('#2a3340', S('M6 8l8 8-8 8M17 8l8 8-8 8', '#fff', 3.5)),
    coin: '<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="13" fill="#f2c14e" stroke="#8a6a1a" stroke-width="3"/><circle cx="16" cy="16" r="5" fill="#fff3b0"/></svg>'
  };
})();

// Hand-authored equipment silhouettes: flat colors, coarse contours, original identifying motifs.
// Edit the ID-to-SVG map to change art without touching item rules or UI layout.
const EQUIPMENT_SVG = {
  boots:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="1001"><rect width="64" height="64" rx="5" fill="#202b30"/><path d="M20 9L41 12 38 34 48 43 48 50 18 55 9 49 11 42 22 35Z" fill="#725640" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M10 46L18 50 47 44 50 50 18 58 8 52Z" fill="#8a795d" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M18 9L23 5 44 9 41 17 21 16Z" fill="#b59d70" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M24 23L34 25M23 30L33 32" fill="none" stroke="#b59d70" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  i1006:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="1006"><rect width="64" height="64" rx="5" fill="#202b30"/><path d="M21 12L34 6 48 13 55 31 46 49 29 56 13 45 9 29Z" fill="#4c9c51" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M21 16L34 12 40 20 28 28 16 31Z" fill="#b2db68" stroke="none" stroke-width="0" stroke-linejoin="round" stroke-linecap="round"/><path d="M18 46L31 49 46 38" fill="none" stroke="#b2db68" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/><path d="M31 9L34 2M48 44L59 41" fill="none" stroke="#a2b961" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  belt: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="1011"><rect width="64" height="64" rx="5" fill="#202b30"/><path d="M8 15Q31 6 55 14L53 49Q31 43 8 53Z" fill="#73513b" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M11 22L52 18M11 44L51 39" fill="none" stroke="#b89052" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/><path d="M22 22L43 20 45 43 25 46Z" fill="#bec5bd" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M29 28L36 27 38 37 30 38Z" fill="#564d3b" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M38 32L49 31" fill="none" stroke="#e0d4b0" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  i1018:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="1018"><rect width="64" height="64" rx="5" fill="#202b30"/><path d="M20 10L40 6 47 18 43 29 54 51 34 47 11 56 17 34 10 24Z" fill="#756791" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M20 10L29 18 40 6 44 19 32 26 17 23Z" fill="#b3a7c7" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M25 28L19 45M37 29L43 41" fill="none" stroke="#b3a7c7" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/><circle cx="32" cy="23" r="3" fill="#b3a7c7" stroke="#111c23" stroke-width="2.5"/></svg>',
  rod: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="1026"><rect width="64" height="64" rx="5" fill="#202b30"/><path d="M13 56L18 59 43 15 38 11Z" fill="#f0d394" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M40 4L44 14 56 17 45 24 43 35 34 27 22 27 29 17 28 6Z" fill="#e3a04a" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M40 8L37 21 51 18M37 21L42 29M37 21L28 24" fill="none" stroke="#f0d394" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  ruby: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="1028"><rect width="64" height="64" rx="5" fill="#202b30"/><path d="M11 44L17 22 43 8 55 15 48 39 25 56Z" fill="#ac3651" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M18 24L41 13 30 33 15 43Z" fill="#ee8b91" stroke="none" stroke-width="0" stroke-linejoin="round" stroke-linecap="round"/><path d="M30 33L45 36 27 49M30 33L49 16" fill="none" stroke="#ee8b91" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  cloth:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="1029"><rect width="64" height="64" rx="5" fill="#202b30"/><path d="M22 13L27 20 37 20 43 12 55 21 48 31 46 51 32 57 17 50 16 30 8 23Z" fill="#806457" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M24 12L32 16 41 11 38 23 27 25Z" fill="#d0c7b2" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M20 29L29 32 32 51 21 46Z" fill="#ffffff20" stroke="none" stroke-width="0" stroke-linejoin="round" stroke-linecap="round"/><path d="M24 28L39 28 42 41 32 50 23 41Z" fill="#d0c7b2" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  chain:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="1031"><rect width="64" height="64" rx="5" fill="#202b30"/><path d="M22 13L27 20 37 20 43 12 55 21 48 31 46 51 32 57 17 50 16 30 8 23Z" fill="#327f98" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M24 12L32 16 41 11 38 23 27 25Z" fill="#7fbdca" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M20 29L29 32 32 51 21 46Z" fill="#ffffff20" stroke="none" stroke-width="0" stroke-linejoin="round" stroke-linecap="round"/><path d="M20 30L27 37 34 29 41 36 47 29M20 42L27 49 34 41 41 48" fill="none" stroke="#7fbdca" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  i1033:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="1033"><rect width="64" height="64" rx="5" fill="#202b30"/><path d="M20 10L40 6 47 18 43 29 54 51 34 47 11 56 17 34 10 24Z" fill="#8b7243" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M20 10L29 18 40 6 44 19 32 26 17 23Z" fill="#d9bd70" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M25 28L19 45M37 29L43 41" fill="none" stroke="#d9bd70" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/><circle cx="32" cy="23" r="3" fill="#d9bd70" stroke="#111c23" stroke-width="2.5"/></svg>',
  sword:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="1036"><rect width="64" height="64" rx="5" fill="#202b30"/><g transform="rotate(38 32 32)"><path d="M28 42L35 42 36 56 29 59 27 54Z" fill="#aa884d" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M28 39L27 17 33 5 40 17 36 39Z" fill="#adc4be" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M33 10L33 36 28 37 28 18Z" fill="#e0e5d0" stroke="none" stroke-width="0" stroke-linejoin="round" stroke-linecap="round"/><path d="M19 37L28 39 35 37 44 34 43 42 34 44 26 43 20 45Z" fill="#aa884d" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M29 49L34 47M29 54L34 52" fill="none" stroke="#111c23" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></g></svg>',
  pick: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="1037"><rect width="64" height="64" rx="5" fill="#202b30"/><path d="M14 54L20 57 43 14 38 11Z" fill="#826047" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M32 12L20 7 9 15 12 30 26 28 35 20 47 24 53 16 42 10Z" fill="#789b9e" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M12 16L15 26 25 24 30 15 22 12Z" fill="#bfcec1" stroke="none" stroke-width="0" stroke-linejoin="round" stroke-linecap="round"/><path d="M18 48L25 50M22 41L28 43" fill="none" stroke="#bfcec1" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  heavy:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="1038"><rect width="64" height="64" rx="5" fill="#202b30"/><g transform="rotate(38 32 32)"><path d="M28 42L35 42 36 56 29 59 27 54Z" fill="#c9aa50" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M26 39L20 15 34 5 45 15 37 39Z" fill="#b2c1ca" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M33 10L33 36 28 37 28 18Z" fill="#e0e5d0" stroke="none" stroke-width="0" stroke-linejoin="round" stroke-linecap="round"/><path d="M19 37L28 39 35 37 44 34 43 42 34 44 26 43 20 45Z" fill="#c9aa50" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M29 49L34 47M29 54L34 52" fill="none" stroke="#111c23" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></g></svg>',
  i1042:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="1042"><rect width="64" height="64" rx="5" fill="#202b30"/><g transform="rotate(38 32 32)"><path d="M28 42L35 42 36 56 29 59 27 54Z" fill="#ceded0" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M26 39Q19 17 39 5L36 18 42 24 36 39Z" fill="#70c4c7" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M33 10L33 36 28 37 28 18Z" fill="#e0e5d0" stroke="none" stroke-width="0" stroke-linejoin="round" stroke-linecap="round"/><path d="M19 37L28 39 35 37 44 34 43 42 34 44 26 43 20 45Z" fill="#ceded0" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M29 49L34 47M29 54L34 52" fill="none" stroke="#111c23" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></g></svg>',
  i1043:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="1043"><rect width="64" height="64" rx="5" fill="#202b30"/><path d="M48 7L38 12 40 20 23 37 15 34 8 47 20 49 30 35 43 22 53 18Z" fill="#ae9b64" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M49 9L14 47" fill="none" stroke="#9dcbd0" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/><path d="M9 55L50 15 44 12 59 5 53 22 50 16 15 59Z" fill="#9dcbd0" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M13 51L8 48M17 55L18 61" fill="none" stroke="#ae9b64" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  tome: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="1052"><rect width="64" height="64" rx="5" fill="#202b30"/><path d="M12 11L46 7 54 47 18 56 10 47Z" fill="#d6c39c" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M11 10L44 5 53 41 17 50 8 42Z" fill="#884f3d" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M17 16L23 43M21 51L47 44" fill="none" stroke="#d8b68c" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><path d="M28 17L39 22 31 28 41 32 29 38M26 25L38 18" fill="none" stroke="#d8b68c" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  i1053:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="1053"><rect width="64" height="64" rx="5" fill="#202b30"/><path d="M13 56L18 59 43 15 38 11Z" fill="#d9c19a" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M30 28Q18 16 30 7L45 7 55 16 45 14 36 19 36 28Z" fill="#ca9b44" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><circle cx="35" cy="13" r="4" fill="#b93c42" stroke="#111c23" stroke-width="2.5"/></svg>',
  dshield:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="1054"><rect width="64" height="64" rx="5" fill="#3a1d1a"/><path d="M30 6L46 10 56 24 53 42 40 55 21 56 8 43 7 23 18 10Z" fill="#a9bda0" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M29 12L43 16 49 27 46 41 36 49 23 49 14 39 14 25 22 16Z" fill="#91643e" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M19 25L40 16M15 37L47 25M22 46L46 36" fill="none" stroke="#111c23" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  // Doran's items share a dark red ground. Doran's Blade: short, broad, upright leaf blade with a
  // curled gold guard and a red gem, so it never reads as the plain diagonal Long Sword.
  dblade:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="1055"><rect width="64" height="64" rx="5" fill="#3a1d1a"/><path d="M32 5C41 14 43 26 38 38L26 38C21 26 23 14 32 5Z" fill="#cfd5dc" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round"/><path d="M32 10C36 17 37 27 34 36L32 36Z" fill="#f2f5f8"/><path d="M12 36Q19 32 32 36Q45 32 52 36L49 44Q41 41 32 44Q23 41 15 44Z" fill="#d8a84a" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round"/><circle cx="32" cy="40" r="4" fill="#d8323a" stroke="#111c23" stroke-width="2"/><path d="M29 44H35V55H29Z" fill="#6b3b22" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round"/><path d="M29 48L35 47M29 52L35 51" stroke="#111c23" stroke-width="1.8"/><circle cx="32" cy="58" r="3.5" fill="#d8a84a" stroke="#111c23" stroke-width="2"/></svg>',
  dring:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="1056"><rect width="64" height="64" rx="5" fill="#3a1d1a"/><path d="M16 12L35 7 51 18 55 37 43 53 23 56 9 42 8 25Z M24 23L19 33 26 44 38 43 45 33 38 21Z" fill="#597faa" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M17 16L28 14M46 21L50 33M17 43L25 51" fill="none" stroke="#a0d6e2" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  i1057:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="1057"><rect width="64" height="64" rx="5" fill="#202b30"/><path d="M20 10L40 6 47 18 43 29 54 51 34 47 11 56 17 34 10 24Z" fill="#9399c4" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M20 10L29 18 40 6 44 19 32 26 17 23Z" fill="#e0bd68" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M25 28L19 45M37 29L43 41" fill="none" stroke="#e0bd68" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/><circle cx="32" cy="23" r="3" fill="#e0bd68" stroke="#111c23" stroke-width="2.5"/></svg>',
  i1058:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="1058"><rect width="64" height="64" rx="5" fill="#202b30"/><path d="M13 56L18 59 43 15 38 11Z" fill="#dcc6dd" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M24 21L28 8 45 6 54 18 48 31 32 33Z" fill="#dcc6dd" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><circle cx="39" cy="19" r="10" fill="#9674b1" stroke="#111c23" stroke-width="2.5"/><path d="M36 13L32 19 40 24 44 18" fill="none" stroke="#dcc6dd" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  potion:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="2003"><rect width="64" height="64" rx="5" fill="#202b30"/><path d="M24 7L41 9 39 20Q57 31 46 50L30 57 15 47Q8 30 25 21Z" fill="#aa354b" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M24 6L40 8 39 17 23 15Z" fill="#89735b" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M19 35Q18 45 29 47" fill="none" stroke="#ec9e91" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/><path d="M24 21L40 23" fill="none" stroke="#d5b486" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  i2019:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="2019"><rect width="64" height="64" rx="5" fill="#202b30"/><circle cx="32" cy="32" r="23" fill="#a8564c" stroke="#111c23" stroke-width="2.5"/><circle cx="32" cy="32" r="17" fill="#d5b075" stroke="#111c23" stroke-width="2.5"/><path d="M21 19L32 23 42 18 38 43 31 38 24 45Z" fill="#973e49" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  i2021:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="2021"><rect width="64" height="64" rx="5" fill="#202b30"/><path d="M12 46L21 54 36 43 26 31Z" fill="#b29452" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M22 35L51 7 52 23 38 45Z" fill="#8a84b6" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M34 24L46 29M29 29L40 35M26 35L34 41" fill="none" stroke="#d5cbe1" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  i2022:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="2022"><rect width="64" height="64" rx="5" fill="#202b30"/><path d="M23 7L40 7 43 16 39 23Q52 40 41 54L24 56Q10 39 24 23L20 17Z" fill="#69516f" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M23 9L39 9 37 17 25 17Z" fill="#ad9d9d" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M31 25L36 35 43 38 35 43 29 52 26 41 20 35 29 34Z" fill="#d8b2de" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  i2420:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="2420"><rect width="64" height="64" rx="5" fill="#202b30"/><path d="M16 13L33 7 42 17 37 31 50 44 43 55 24 49 14 35Z" fill="#44769a" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M15 15L25 11 28 30 43 40 39 47 21 37Z" fill="#cbab58" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M32 17L37 21M25 39L25 46" fill="none" stroke="#a3cfce" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  i2508:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="2508"><rect width="64" height="64" rx="5" fill="#202b30"/><path d="M21 12L34 6 48 13 55 31 46 49 29 56 13 45 9 29Z" fill="#45678a" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M21 16L34 12 40 20 28 28 16 31Z" fill="#8ab0b9" stroke="none" stroke-width="0" stroke-linejoin="round" stroke-linecap="round"/><path d="M18 46L31 49 46 38" fill="none" stroke="#8ab0b9" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/><path d="M30 25L24 14 38 18 43 5 50 20 57 28 43 26 40 38Z" fill="#d99955" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  i3006:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="3006"><rect width="64" height="64" rx="5" fill="#202b30"/><path d="M20 9L41 12 38 34 48 43 48 50 18 55 9 49 11 42 22 35Z" fill="#535f67" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M10 46L18 50 47 44 50 50 18 58 8 52Z" fill="#8a795d" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M18 9L23 5 44 9 41 17 21 16Z" fill="#c6ac6d" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M24 23L34 25M23 30L33 32" fill="none" stroke="#c6ac6d" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/><path d="M35 34L45 39 45 47 24 51 27 42Z" fill="#c6ac6d" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  i3031:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="3031"><rect width="64" height="64" rx="5" fill="#202b30"/><g transform="rotate(38 32 32)"><path d="M28 42L35 42 36 56 29 59 27 54Z" fill="#d4b54f" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M26 39L20 15 34 5 45 15 37 39Z" fill="#343d3b" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M33 10L33 36 28 37 28 18Z" fill="#76816b" stroke="none" stroke-width="0" stroke-linejoin="round" stroke-linecap="round"/><path d="M19 37L28 39 35 37 44 34 43 42 34 44 26 43 20 45Z" fill="#d4b54f" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M29 49L34 47M29 54L34 52" fill="none" stroke="#111c23" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></g><path d="M27 28L31 27 30 33 36 32 35 38" fill="none" stroke="#f0d575" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  i3033:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="3033"><rect width="64" height="64" rx="5" fill="#202b30"/><path d="M48 7L38 12 40 20 23 37 15 34 8 47 20 49 30 35 43 22 53 18Z" fill="#859e7a" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M49 9L14 47" fill="none" stroke="#c9cec0" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/><path d="M9 55L50 15 44 12 59 5 53 22 50 16 15 59Z" fill="#c9cec0" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M13 51L8 48M17 55L18 61" fill="none" stroke="#859e7a" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  i3035:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="3035"><rect width="64" height="64" rx="5" fill="#202b30"/><path d="M51 6Q18 8 12 48L20 43Q24 20 45 16Z" fill="#986e4a" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M49 9L14 47" fill="none" stroke="#b8cbd0" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/><path d="M9 55L50 15 44 12 59 5 53 22 50 16 15 59Z" fill="#b8cbd0" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M13 51L8 48M17 55L18 61" fill="none" stroke="#986e4a" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  i3044:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="3044"><rect width="64" height="64" rx="5" fill="#202b30"/><path d="M17 56L23 59 41 22 35 19Z" fill="#876749" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M14 14L27 7 39 15 49 10 58 23 46 35 35 28 23 33 11 25Z" fill="#937653" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M17 16L27 13 32 18 23 27 16 23Z" fill="#dfb883" stroke="none" stroke-width="0" stroke-linejoin="round" stroke-linecap="round"/><path d="M23 46L29 48" fill="none" stroke="#dfb883" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  i3046:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="3046"><rect width="64" height="64" rx="5" fill="#202b30"/><g transform="rotate(38 32 32)"><path d="M28 42L35 42 36 56 29 59 27 54Z" fill="#79d8cd" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M26 39Q19 17 39 5L36 18 42 24 36 39Z" fill="#438e9c" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M33 10L33 36 28 37 28 18Z" fill="#e0e5d0" stroke="none" stroke-width="0" stroke-linejoin="round" stroke-linecap="round"/><path d="M19 37L28 39 35 37 44 34 43 42 34 44 26 43 20 45Z" fill="#79d8cd" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M29 49L34 47M29 54L34 52" fill="none" stroke="#111c23" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></g><path d="M17 19L10 8 12 30 24 36M42 43L54 32 53 49 42 56Z" fill="#6dbfc0" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  boots2:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="3047"><rect width="64" height="64" rx="5" fill="#202b30"/><path d="M20 9L41 12 38 34 48 43 48 50 18 55 9 49 11 42 22 35Z" fill="#775a58" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M10 46L18 50 47 44 50 50 18 58 8 52Z" fill="#8a795d" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M18 9L23 5 44 9 41 17 21 16Z" fill="#b9c2c6" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M24 23L34 25M23 30L33 32" fill="none" stroke="#b9c2c6" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/><path d="M35 34L45 39 45 47 24 51 27 42Z" fill="#b9c2c6" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  i3051:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="3051"><rect width="64" height="64" rx="5" fill="#202b30"/><path d="M14 54L20 57 43 14 38 11Z" fill="#826047" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M32 12L20 7 9 15 12 30 26 28 35 20 47 24 53 16 42 10Z" fill="#527ba2" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M12 16L15 26 25 24 30 15 22 12Z" fill="#9edbe0" stroke="none" stroke-width="0" stroke-linejoin="round" stroke-linecap="round"/><path d="M18 48L25 50M22 41L28 43" fill="none" stroke="#9edbe0" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  i3053:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="3053"><rect width="64" height="64" rx="5" fill="#202b30"/><path d="M15 52L11 36 17 25 15 13 23 10 28 23 29 7 37 8 38 23 43 12 50 15 46 31 54 32 48 45 32 56Z" fill="#8a5b68" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M18 34L29 27 42 31 39 41 27 47 21 44Z" fill="#c9bfc1" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M19 30L25 26 30 43 24 42M33 27L39 30 38 43 33 42Z" fill="#d76b55" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  i3057:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="3057"><rect width="64" height="64" rx="5" fill="#202b30"/><g transform="rotate(38 32 32)"><path d="M28 42L35 42 36 56 29 59 27 54Z" fill="#bacbd1" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M28 39L27 17 33 5 40 17 36 39Z" fill="#68b5d6" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M33 10L33 36 28 37 28 18Z" fill="#e0e5d0" stroke="none" stroke-width="0" stroke-linejoin="round" stroke-linecap="round"/><path d="M19 37L28 39 35 37 44 34 43 42 34 44 26 43 20 45Z" fill="#bacbd1" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M29 49L34 47M29 54L34 52" fill="none" stroke="#111c23" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></g></svg>',
  i3065:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="3065"><rect width="64" height="64" rx="5" fill="#202b30"/><path d="M22 13L27 20 37 20 43 12 55 21 48 31 46 51 32 57 17 50 16 30 8 23Z" fill="#486c63" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M24 12L32 16 41 11 38 23 27 25Z" fill="#8bc9a8" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M20 29L29 32 32 51 21 46Z" fill="#ffffff20" stroke="none" stroke-width="0" stroke-linejoin="round" stroke-linecap="round"/><path d="M24 28L31 32 40 27 38 39 32 47 25 39Z" fill="#8bc9a8" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M15 18L12 8 23 13M44 15L52 7 53 19" fill="none" stroke="#8bc9a8" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  i3066:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="3066"><rect width="64" height="64" rx="5" fill="#202b30"/><path d="M22 13L27 20 37 20 43 12 55 21 48 31 46 51 32 57 17 50 16 30 8 23Z" fill="#596d80" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M24 12L32 16 41 11 38 23 27 25Z" fill="#b2ced0" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M20 29L29 32 32 51 21 46Z" fill="#ffffff20" stroke="none" stroke-width="0" stroke-linejoin="round" stroke-linecap="round"/><path d="M19 26L6 13 9 36 20 45M44 24L58 9 54 35 44 44" fill="#b2ced0" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  i3067:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="3067"><rect width="64" height="64" rx="5" fill="#202b30"/><path d="M21 12L34 6 48 13 55 31 46 49 29 56 13 45 9 29Z" fill="#b95436" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M21 16L34 12 40 20 28 28 16 31Z" fill="#f0bd6b" stroke="none" stroke-width="0" stroke-linejoin="round" stroke-linecap="round"/><path d="M18 46L31 49 46 38" fill="none" stroke="#f0bd6b" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/><path d="M32 19Q18 19 23 32Q31 41 40 32Q45 23 36 23" fill="none" stroke="#f7d99b" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  i3068:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="3068"><rect width="64" height="64" rx="5" fill="#202b30"/><path d="M22 13L27 20 37 20 43 12 55 21 48 31 46 51 32 57 17 50 16 30 8 23Z" fill="#8c5e35" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M24 12L32 16 41 11 38 23 27 25Z" fill="#e0bb60" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M20 29L29 32 32 51 21 46Z" fill="#ffffff20" stroke="none" stroke-width="0" stroke-linejoin="round" stroke-linecap="round"/><circle cx="32" cy="34" r="9" fill="#e0bb60" stroke="#111c23" stroke-width="2.5"/><path d="M32 21V17M19 31L14 27M46 28L51 24M23 45L19 50M42 44L47 48" fill="none" stroke="#e0bb60" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  i3071:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="3071"><rect width="64" height="64" rx="5" fill="#202b30"/><path d="M14 54L20 57 43 14 38 11Z" fill="#826047" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M30 13L24 5 11 11 9 30 24 38 32 28 43 33 51 21 44 9Z" fill="#4d5964" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M12 16L15 26 25 24 30 15 22 12Z" fill="#aebec6" stroke="none" stroke-width="0" stroke-linejoin="round" stroke-linecap="round"/><path d="M18 48L25 50M22 41L28 43" fill="none" stroke="#aebec6" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M25 20L32 24 28 30" fill="none" stroke="#ae444c" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  i3074:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="3074"><rect width="64" height="64" rx="5" fill="#202b30"/><path d="M14 54L20 57 43 14 38 11Z" fill="#826047" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M32 11L20 6Q1 22 17 39L21 27 31 21 40 31 52 28Q48 8 32 11Z" fill="#8d8062" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M12 16L15 26 25 24 30 15 22 12Z" fill="#cbbfa0" stroke="none" stroke-width="0" stroke-linejoin="round" stroke-linecap="round"/><path d="M18 48L25 50M22 41L28 43" fill="none" stroke="#cbbfa0" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M29 19L35 23 31 30 25 27Z" fill="#6e9a78" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  i3075:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="3075"><rect width="64" height="64" rx="5" fill="#202b30"/><path d="M22 13L27 20 37 20 43 12 55 21 48 31 46 51 32 57 17 50 16 30 8 23Z" fill="#61636a" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M24 12L32 16 41 11 38 23 27 25Z" fill="#c3c4bb" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M20 29L29 32 32 51 21 46Z" fill="#ffffff20" stroke="none" stroke-width="0" stroke-linejoin="round" stroke-linecap="round"/><path d="M15 31L4 32 13 40 9 49 19 45M47 31L60 31 51 40 56 48 45 45" fill="#c3c4bb" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M24 31L32 37 41 30M26 43L32 47 39 40" fill="none" stroke="#c3c4bb" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  i3076:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="3076"><rect width="64" height="64" rx="5" fill="#202b30"/><path d="M22 13L27 20 37 20 43 12 55 21 48 31 46 51 32 57 17 50 16 30 8 23Z" fill="#7f6851" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M24 12L32 16 41 11 38 23 27 25Z" fill="#c3b18a" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M20 29L29 32 32 51 21 46Z" fill="#ffffff20" stroke="none" stroke-width="0" stroke-linejoin="round" stroke-linecap="round"/><path d="M15 31L4 32 13 40 9 49 19 45M47 31L60 31 51 40 56 48 45 45" fill="#c3b18a" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M24 31L32 37 41 30M26 43L32 47 39 40" fill="none" stroke="#c3b18a" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  i3077:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="3077"><rect width="64" height="64" rx="5" fill="#202b30"/><path d="M14 54L20 57 43 14 38 11Z" fill="#826047" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M32 11L20 6Q1 22 17 39L21 27 31 21 40 31 52 28Q48 8 32 11Z" fill="#c29d4b" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M12 16L15 26 25 24 30 15 22 12Z" fill="#efd88b" stroke="none" stroke-width="0" stroke-linejoin="round" stroke-linecap="round"/><path d="M18 48L25 50M22 41L28 43" fill="none" stroke="#efd88b" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  i3078:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="3078"><rect width="64" height="64" rx="5" fill="#202b30"/><path d="M8 12L56 14 33 57Z" fill="#c7aa43" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M17 19L47 21 33 44Z" fill="#111c23" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M13 16L28 17 25 23 18 24 22 31 13 27Z" fill="#95b6c0" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M48 17L46 32 40 30 39 23 32 25 35 17Z" fill="#95b6c0" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M32 49L24 36 30 33 34 40 39 34 40 42Z" fill="#95b6c0" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  i3082:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="3082"><rect width="64" height="64" rx="5" fill="#202b30"/><path d="M22 13L27 20 37 20 43 12 55 21 48 31 46 51 32 57 17 50 16 30 8 23Z" fill="#827c77" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M24 12L32 16 41 11 38 23 27 25Z" fill="#c4c6ba" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M20 29L29 32 32 51 21 46Z" fill="#ffffff20" stroke="none" stroke-width="0" stroke-linejoin="round" stroke-linecap="round"/><path d="M13 18L23 22 20 48 31 57 16 50 14 31Z" fill="#973a3d" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M29 26L38 23 44 31 37 38 29 35Z" fill="#c4c6ba" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  i3083:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="3083"><rect width="64" height="64" rx="5" fill="#202b30"/><path d="M22 13L27 20 37 20 43 12 55 21 48 31 46 51 32 57 17 50 16 30 8 23Z" fill="#8c8c45" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M24 12L32 16 41 11 38 23 27 25Z" fill="#c6ce75" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M20 29L29 32 32 51 21 46Z" fill="#ffffff20" stroke="none" stroke-width="0" stroke-linejoin="round" stroke-linecap="round"/><path d="M20 26L28 32 24 41 33 51 39 39 37 29 47 23" fill="none" stroke="#c6ce75" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  i3086:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="3086"><rect width="64" height="64" rx="5" fill="#202b30"/><g transform="rotate(38 32 32)"><path d="M28 42L35 42 36 56 29 59 27 54Z" fill="#e3d38c" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M26 39Q19 17 39 5L36 18 42 24 36 39Z" fill="#c6ac58" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M33 10L33 36 28 37 28 18Z" fill="#e0e5d0" stroke="none" stroke-width="0" stroke-linejoin="round" stroke-linecap="round"/><path d="M19 37L28 39 35 37 44 34 43 42 34 44 26 43 20 45Z" fill="#e3d38c" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M29 49L34 47M29 54L34 52" fill="none" stroke="#111c23" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></g><path d="M12 11L35 39 31 45 7 17Z" fill="#e3d38c" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  i3108:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="3108"><rect width="64" height="64" rx="5" fill="#202b30"/><path d="M12 11L46 7 54 47 18 56 10 47Z" fill="#d6c39c" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M11 10L44 5 53 41 17 50 8 42Z" fill="#66506d" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M17 16L23 43M21 51L47 44" fill="none" stroke="#d7be94" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/><path d="M25 19L32 24 39 15 40 28 33 37 28 31Z" fill="#d7be94" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  i3111:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="3111"><rect width="64" height="64" rx="5" fill="#202b30"/><path d="M20 9L41 12 38 34 48 43 48 50 18 55 9 49 11 42 22 35Z" fill="#4b626d" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M10 46L18 50 47 44 50 50 18 58 8 52Z" fill="#8a795d" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M18 9L23 5 44 9 41 17 21 16Z" fill="#8bbdca" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M24 23L34 25M23 30L33 32" fill="none" stroke="#8bbdca" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/><path d="M39 21L54 13 48 29 39 34Z" fill="#8bbdca" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  i3115:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="3115"><rect width="64" height="64" rx="5" fill="#202b30"/><g transform="rotate(38 32 32)"><path d="M28 42L35 42 36 56 29 59 27 54Z" fill="#e4b765" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M26 39L22 19 29 23 27 5 43 18 35 39Z" fill="#ab6a8e" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M33 10L33 36 28 37 28 18Z" fill="#e0e5d0" stroke="none" stroke-width="0" stroke-linejoin="round" stroke-linecap="round"/><path d="M19 37L28 39 35 37 44 34 43 42 34 44 26 43 20 45Z" fill="#e4b765" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M29 49L34 47M29 54L34 52" fill="none" stroke="#111c23" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></g></svg>',
  i3116:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="3116"><rect width="64" height="64" rx="5" fill="#202b30"/><path d="M13 56L18 59 43 15 38 11Z" fill="#d2b359" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M32 23L28 12 40 3 50 9 47 24 36 31Z" fill="#73c9d3" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M40 6L36 24 32 13Z" fill="#e4f6e0" stroke="none" stroke-width="0" stroke-linejoin="round" stroke-linecap="round"/><path d="M28 26L34 22 42 26 47 22 45 32 35 34Z" fill="#d2b359" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  i3123:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="3123"><rect width="64" height="64" rx="5" fill="#202b30"/><g transform="rotate(38 32 32)"><path d="M28 42L35 42 36 56 29 59 27 54Z" fill="#9a8c62" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M26 39L20 15 34 5 45 15 37 39Z" fill="#c4c8af" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M33 10L33 36 28 37 28 18Z" fill="#e0e5d0" stroke="none" stroke-width="0" stroke-linejoin="round" stroke-linecap="round"/><path d="M19 37L28 39 35 37 44 34 43 42 34 44 26 43 20 45Z" fill="#9a8c62" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M29 49L34 47M29 54L34 52" fill="none" stroke="#111c23" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></g><path d="M16 29L20 36 26 36" fill="none" stroke="#879b67" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  i3133:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="3133"><rect width="64" height="64" rx="5" fill="#202b30"/><path d="M17 56L23 59 41 22 35 19Z" fill="#876749" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M14 14L27 7 39 15 49 10 58 23 46 35 35 28 23 33 11 25Z" fill="#828383" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M17 16L27 13 32 18 23 27 16 23Z" fill="#c9c6a8" stroke="none" stroke-width="0" stroke-linejoin="round" stroke-linecap="round"/><path d="M23 46L29 48" fill="none" stroke="#c9c6a8" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  i3143:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="3143"><rect width="64" height="64" rx="5" fill="#202b30"/><path d="M12 12L30 6 53 13 49 40 33 57 15 43Z" fill="#c9b87b" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M18 17L30 13 46 18 42 37 33 49 22 39Z" fill="#686794" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M26 19L28 34 35 39 38 23M19 29L43 31" fill="none" stroke="#c9b87b" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  i3147:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="3147"><rect width="64" height="64" rx="5" fill="#202b30"/><path d="M18 10L31 16 44 7 54 23 47 45 31 58 16 46 10 28Z" fill="#a88caa" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M16 25L28 29 24 35 17 33M37 28L48 23 44 33 37 35" fill="#79bfad" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M28 42L36 40 39 46 32 50 27 47Z" fill="#111c23" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  i3153:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="3153"><rect width="64" height="64" rx="5" fill="#202b30"/><g transform="rotate(38 32 32)"><path d="M28 42L35 42 36 56 29 59 27 54Z" fill="#65c9bd" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M25 39L22 29 28 27 23 19 34 7 41 11 34 24 40 27 35 39Z" fill="#688b91" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M33 10L33 36 28 37 28 18Z" fill="#e0e5d0" stroke="none" stroke-width="0" stroke-linejoin="round" stroke-linecap="round"/><path d="M19 37L28 39 35 37 44 34 43 42 34 44 26 43 20 45Z" fill="#65c9bd" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M29 49L34 47M29 54L34 52" fill="none" stroke="#111c23" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></g><path d="M36 17L31 26 35 30 27 37" fill="none" stroke="#90e0cd" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  i3157:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="3157"><rect width="64" height="64" rx="5" fill="#202b30"/><path d="M17 7L47 9 44 17 39 24 36 31 41 39 45 47 46 56 17 54 20 45 25 36 27 30 21 21Z" fill="#cea650" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M24 17L39 18 34 28 32 32 37 42 40 47 24 47 28 39 30 32 27 27Z" fill="#70b6c6" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M25 21L38 22 32 30ZM26 45L32 36 38 45Z" fill="#edc875" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M19 12L45 13M20 51L43 52" fill="none" stroke="#f0d992" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  i3158:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="3158"><rect width="64" height="64" rx="5" fill="#202b30"/><path d="M20 9L41 12 38 34 48 43 48 50 18 55 9 49 11 42 22 35Z" fill="#93484e" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M10 46L18 50 47 44 50 50 18 58 8 52Z" fill="#8a795d" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M18 9L23 5 44 9 41 17 21 16Z" fill="#cfb8a3" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M24 23L34 25M23 30L33 32" fill="none" stroke="#cfb8a3" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/><path d="M22 19L38 22 36 29 22 26Z" fill="#cfb8a3" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  i3211:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="3211"><rect width="64" height="64" rx="5" fill="#202b30"/><path d="M23 8L39 6 48 21 42 31 53 52 34 48 13 57 20 31 13 23Z" fill="#3b8a8b" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M24 17L37 14 42 24 29 31 20 25Z" fill="#111c23" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M24 35L19 49M36 33L44 44" fill="none" stroke="#84c9bd" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  i3742:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="3742"><rect width="64" height="64" rx="5" fill="#202b30"/><path d="M22 13L27 20 37 20 43 12 55 21 48 31 46 51 32 57 17 50 16 30 8 23Z" fill="#8d724d" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M24 12L32 16 41 11 38 23 27 25Z" fill="#ccb585" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M20 29L29 32 32 51 21 46Z" fill="#ffffff20" stroke="none" stroke-width="0" stroke-linejoin="round" stroke-linecap="round"/><path d="M13 18L23 22 20 48 31 57 16 50 14 31Z" fill="#973a3d" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M29 26L38 23 44 31 37 38 29 35Z" fill="#ccb585" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  i3748:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="3748"><rect width="64" height="64" rx="5" fill="#202b30"/><path d="M14 54L20 57 43 14 38 11Z" fill="#826047" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M34 11L23 5 13 10 12 28 25 25 32 18 39 31 55 31 52 12 43 7Z" fill="#5d6b6e" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M12 16L15 26 25 24 30 15 22 12Z" fill="#b1c9c0" stroke="none" stroke-width="0" stroke-linejoin="round" stroke-linecap="round"/><path d="M18 48L25 50M22 41L28 43" fill="none" stroke="#b1c9c0" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><circle cx="32" cy="23" r="5" fill="#9c795a" stroke="#111c23" stroke-width="2.5"/></svg>',
  i3801:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="3801"><rect width="64" height="64" rx="5" fill="#202b30"/><path d="M10 24L21 12 47 12 54 22 50 43 22 52 11 44Z" fill="#ac8e55" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M20 23L28 20 32 39 23 43Z" fill="#e0c484" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M36 20L47 22 45 35 36 40 30 31Z" fill="#6caf71" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  i4401:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="4401"><rect width="64" height="64" rx="5" fill="#202b30"/><path d="M22 13L27 20 37 20 43 12 55 21 48 31 46 51 32 57 17 50 16 30 8 23Z" fill="#486d88" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M24 12L32 16 41 11 38 23 27 25Z" fill="#a4c4c1" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M20 29L29 32 32 51 21 46Z" fill="#ffffff20" stroke="none" stroke-width="0" stroke-linejoin="round" stroke-linecap="round"/><path d="M20 26L28 32 24 41 33 51 39 39 37 29 47 23" fill="none" stroke="#a4c4c1" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  i4633:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="4633"><rect width="64" height="64" rx="5" fill="#202b30"/><path d="M31 5L40 18 54 15 48 30 57 41 41 43 33 59 25 45 10 49 15 32 6 19 22 18Z" fill="#a88250" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M29 16L43 23 44 39 32 48 19 39 20 25Z" fill="#8d62a7" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><circle cx="32" cy="31" r="8" fill="#caa4df" stroke="#111c23" stroke-width="2.5"/><path d="M28 26L36 29 32 38Z" fill="#f0dfd9" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  i6333:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="6333"><rect width="64" height="64" rx="5" fill="#202b30"/><g transform="rotate(38 32 32)"><path d="M28 42L35 42 36 56 29 59 27 54Z" fill="#d3ae65" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M26 39Q19 17 39 5L36 18 42 24 36 39Z" fill="#ca6947" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M33 10L33 36 28 37 28 18Z" fill="#e0e5d0" stroke="none" stroke-width="0" stroke-linejoin="round" stroke-linecap="round"/><path d="M19 37L28 39 35 37 44 34 43 42 34 44 26 43 20 45Z" fill="#d3ae65" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M29 49L34 47M29 54L34 52" fill="none" stroke="#111c23" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></g><path d="M13 43L7 30 16 35 17 21 25 33 24 42Z" fill="#d99444" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  i6610:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="6610"><rect width="64" height="64" rx="5" fill="#202b30"/><path d="M14 54L20 57 43 14 38 11Z" fill="#826047" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M32 12L20 7 9 15 12 30 26 28 35 20 47 24 53 16 42 10Z" fill="#48718e" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M12 16L15 26 25 24 30 15 22 12Z" fill="#d6b26c" stroke="none" stroke-width="0" stroke-linejoin="round" stroke-linecap="round"/><path d="M18 48L25 50M22 41L28 43" fill="none" stroke="#d6b26c" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M36 18L55 7 50 19 59 21 41 28Z" fill="#d6b26c" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  i6631:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="6631"><rect width="64" height="64" rx="5" fill="#202b30"/><path d="M14 54L20 57 43 14 38 11Z" fill="#826047" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M32 11L20 6Q1 22 17 39L21 27 31 21 40 31 52 28Q48 8 32 11Z" fill="#58898d" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M12 16L15 26 25 24 30 15 22 12Z" fill="#83c9c8" stroke="none" stroke-width="0" stroke-linejoin="round" stroke-linecap="round"/><path d="M18 48L25 50M22 41L28 43" fill="none" stroke="#83c9c8" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M12 40Q29 54 51 40" fill="none" stroke="#63bcbb" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  i6653:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="6653"><rect width="64" height="64" rx="5" fill="#202b30"/><path d="M18 10L31 16 44 7 54 23 47 45 31 58 16 46 10 28Z" fill="#c0a8a8" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M18 22L6 7 8 31 19 36M42 20L58 6 54 31 45 35" fill="#86c3ca" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M16 25L28 29 24 35 17 33M37 28L48 23 44 33 37 35" fill="#86c3ca" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M28 42L36 40 39 46 32 50 27 47Z" fill="#111c23" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  i6660:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="6660"><rect width="64" height="64" rx="5" fill="#202b30"/><path d="M15 48L12 34 23 38 27 16 35 27 45 7 48 32 57 28 50 48 32 58Z" fill="#c87038" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M25 48L31 31 35 41 43 35 39 52 31 55Z" fill="#efc264" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  i6665:
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false" data-equipment="6665"><rect width="64" height="64" rx="5" fill="#202b30"/><path d="M18 10L31 16 44 7 54 23 47 45 31 58 16 46 10 28Z" fill="#70516f" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M18 22L6 7 8 31 19 36M42 20L58 6 54 31 45 35" fill="#c48bb8" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M16 25L28 29 24 35 17 33M37 28L48 23 44 33 37 35" fill="#c48bb8" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M28 42L36 40 39 46 32 50 27 47Z" fill="#111c23" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M9 38L21 39 14 51 29 47 33 59 39 44 54 47 47 35" fill="#9871ac" stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/><path d="M24 29L29 31M39 29L44 26" fill="none" stroke="#e691c1" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/></svg>'
};

function equipmentIcon(id) {
  return EQUIPMENT_SVG[id] || '';
}

const ico = n => (ITEMS[n] ? equipmentIcon(n) : ICONS[n] || '');

// 英雄头像：和装备图标同一套手绘风格（深色底、粗描边、块面上色）
const HERO_PORTRAIT = (() => {
  const O = 'stroke="#111c23" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"';
  const P = (d, f) => `<path d="${d}" fill="${f}" ${O}/>`,
    L = (d, c, w) =>
      `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w || 2}" stroke-linejoin="round" stroke-linecap="round"/>`;
  const sh = (c, c2) =>
    P('M3 64L8 47 21 42 43 42 56 47 61 64Z', c) +
    (c2 ? P('M5 51L12 41 25 44 20 55Z', c2) + P('M59 51L52 41 39 44 44 55Z', c2) : '');
  return {
    renekton:
      P('M4 64L9 48 21 43 43 43 55 48 60 64Z', '#c8913f') +
      L('M13 52l8-4M51 52l-8-4', '#7a5520', 2.5) +
      P('M19 41L16 27 21 15 33 10 44 14 47 22 59 27 60 34 49 38 39 38 30 43Z', '#6f8a3c') +
      P('M21 15l1-7 5 5 3-7 4 6 4-4 1 6', '#4f6a2a') +
      P('M33 19l8-1-2 5-5 0Z', '#ffd23f') +
      L('M44 31L59 31', '#111c23', 2) +
      L('M47 31l1.5 3 1.5-3 1.5 3 1.5-3 1.5 3 1.5-3', '#efe8d6', 1.5) +
      L('M22 30l5 2M21 24l5 1M26 37l5 1', '#4f6a2a', 2),
    darius:
      P('M9 6Q1 19 9 31L16 25 14 11Z', '#c9d2dc') +
      L('M15 26L20 40', '#5b4030', 3) +
      sh('#8d2a2a', '#6b7889') +
      P('M26 36h12v8H26Z', '#c99576') +
      P('M20 34L19 18 26 9 38 9 45 18 44 34 38 39 26 39Z', '#5d6a7c') +
      P('M20 17L10 7 23 12Z', '#ffd76a') +
      P('M44 17L54 7 41 12Z', '#ffd76a') +
      P('M25 22L39 22 38 34 32 37 26 34Z', '#d8a985') +
      L('M27 26l4 1M37 26l-4 1', '#111c23', 2) +
      L('M29 32h6', '#7a4a3a', 2),
    aatrox:
      P('M2 32L9 8 23 21Z', '#7a1f1f') +
      P('M62 32L55 8 41 21Z', '#7a1f1f') +
      L('M6 22l8 2M58 22l-8 2', '#3a0d0d', 2) +
      sh('#5a1418', '#7a1f1f') +
      P('M22 38L20 22 26 12 38 12 44 22 42 38 32 44Z', '#c0392b') +
      P('M24 15L15 2 28 11Z', '#3a0d0d') +
      P('M40 15L49 2 36 11Z', '#3a0d0d') +
      P('M23 24l7 2-1 3-5-1Z', '#ffe36b') +
      P('M41 24l-7 2 1 3 5-1Z', '#ffe36b') +
      L('M27 35l5 2 5-2', '#2a0d10', 2) +
      P('M49 64L57 28 62 30 56 64Z', '#f6dada'),
    mordekaiser:
      P('M2 64L4 44 18 38 46 38 60 44 62 64Z', '#3c4a46') +
      P('M6 45L1 29 15 40Z', '#2a3532') +
      P('M58 45L63 29 49 40Z', '#2a3532') +
      L('M14 54h36', '#4f8f78', 2.5) +
      P('M20 38L18 18 32 6 46 18 44 38 32 43Z', '#5b6b66') +
      P('M23 12L21 2 28 8 32 1 36 8 43 2 41 12', '#4f8f78') +
      P('M23 24L41 24 39 30 25 30Z', '#0b1512') +
      L('M26 27h5M33 27h5', '#7dffc0', 2.5) +
      L('M26 35l6 3 6-3', '#2a3532', 2),
    jax:
      P('M50 64L56 13 59 13 54 64Z', '#c08a3e') +
      P('M52 5h9l-1 9h-7Z', '#fff0d0') +
      sh('#8a5a2e', '#6b4a8c') +
      P('M14 46L17 19 32 7 47 19 50 46 42 40 22 40Z', '#6b4a8c') +
      P('M22 39L23 22 32 15 41 22 42 39Z', '#1a1220') +
      L('M26 27h4M34 27h4', '#ffd36b', 3) +
      L('M27 33h10', '#3a2a48', 2),
    fiora:
      L('M47 64L61 6', '#dfe9f2', 2) +
      L('M44 52l10 2', '#7fb4d8', 3) +
      P('M4 64L10 48 24 42 40 42 54 48 60 64Z', '#7fb4d8') +
      P('M18 42L16 20 24 10 36 7 46 15 49 32 45 43 40 31 40 21 28 19 24 31 22 43Z', '#2b3d6b') +
      P('M24 22L39 20 40 32 33 38 26 34Z', '#f0c9a8') +
      P('M22 42L32 48 42 42 41 47 32 53 23 47Z', '#f2f8ff') +
      L('M27 26h3M34 25h3', '#111c23', 2) +
      L('M30 33h4', '#b0566a', 2),
    tryndamere:
      P('M53 64L57 17 62 19 58 64Z', '#fff3e6') +
      L('M52 30h10', '#8a5a3a', 3) +
      P('M4 64L8 48 22 42 42 42 56 48 60 64Z', '#8a5a3a') +
      L('M10 52l6-2M18 50l5-3M46 47l5 3M53 50l5 2', '#5a3a24', 2) +
      P('M16 46L16 22 24 10 40 10 48 22 48 46 42 40 40 24 24 24 22 40Z', '#5a2e1a') +
      P('M24 22L40 22 40 32 32 38 24 32Z', '#e2b08a') +
      P('M24 30L32 45 40 30 37 34 32 36 27 34Z', '#5a2e1a') +
      L('M23 19h18', '#d08a5a', 3) +
      L('M26 25l4 1M38 25l-4 1', '#111c23', 2),
    garen:
      P('M6 64L10 5 14 5 12 64Z', '#c9d2dc') +
      L('M4 40h12', '#e5d2a4', 3) +
      sh('#4776ab', '#e5d2a4') +
      P('M27 35h10v9H27Z', '#d9a77f') +
      P('M22 20L42 20 42 32 38 38 26 38 22 32Z', '#e0b08a') +
      P('M21 23L22 12 30 7 40 9 44 16 43 23 38 17 28 18Z', '#6b4a2e') +
      L('M25 23l5 1M39 23l-5 1', '#6b4a2e', 2) +
      L('M26 27h4M34 27h4', '#111c23', 2) +
      L('M29 33h6', '#8a5a40', 2),
    sett:
      P('M2 64L6 46 22 40 42 40 58 46 62 64Z', '#a4657a') +
      P('M12 48L20 38 32 46 44 38 52 48 44 55 32 50 20 55Z', '#efd7ae') +
      P('M42 12L55 15 51 27 44 20Z', '#7a2a3a') +
      P('M22 17L16 5 27 12Z', '#7a2a3a') +
      P('M42 17L48 5 37 12Z', '#7a2a3a') +
      P('M23 20L41 20 41 32 36 38 28 38 23 32Z', '#d7a07a') +
      P('M21 24L22 12 32 7 42 12 43 24 40 17 24 17Z', '#7a2a3a') +
      L('M26 26h4M34 26h4', '#111c23', 2) +
      L('M28 33q4 3 8 0', '#5a1e28', 2)
  };
})();

function heroPortrait(kind) {
  const c = PV[kind];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" aria-hidden="true" focusable="false"><rect width="64" height="64" rx="5" fill="${c[1]}"/><circle cx="32" cy="28" r="25" fill="${c[0]}" opacity=".22"/>${HERO_PORTRAIT[kind] || ''}</svg>`;
}

function heroBadge(kind) {
  return heroPortrait(kind);
}

const HERO_STYLE = {
  renekton: ['怒气战士', '近身换血 · 强化技能'],
  darius: ['重装战士', '叠加出血 · 跃击处决'],
  aatrox: ['暗裔战士', '三段剑锋 · 甜区命中'],
  mordekaiser: ['法术重装', '持续灼烧 · 单挑领域'],
  jax: ['决斗战士', '跳斩切入 · 反击风暴'],
  fiora: ['决斗剑客', '击破要害 · 格挡反击'],
  tryndamere: ['暴击战士', '拖刀追击 · 不死狂怒'],
  garen: ['重装战士', '沉默起手 · 旋转斩杀'],
  sett: ['近战斗士', '左右重拳 · 豪意反打']
};
