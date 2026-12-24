// Palette, light, sky and layout parameters per biome. Colours are chosen for the painted/inked grade in core/post.js:
// bright calm ground plane, dark masses around it, no saturated red-orange anywhere (that colour is reserved for danger).
export const BIOMES = [
  { key: 'bonkwood', // cold dusk in a drowned, thorned old forest
    ground: ['#98a282', '#a1ab8c', '#8b9576', '#b0b99c'], alt: ['#6c8573', '#75907c', '#60786a', '#86a08b'], path: ['#b9af9b', '#ada38f', '#cac1ae', '#978d7c'], rock: ['#6d747f', '#626873', '#858d97', '#4b505b'], shore: ['#7e7c69', '#726f5e', '#908e7a', '#5f5d4f'],
    strata: false, sky: { top: '#3c4a5c', mid: '#76858f', hor: '#b9c0b8', sun: '#fff0cf', sunDir: [0.5, 0.36, 0.42], cloudA: '#9aa5aa', cloudB: '#4a5563', m1: '#8a979b', m2: '#59676c', stars: 0, abyss: '#a5afaa' },
    fog: [38, 190], mist: [2.2, 5.5, 0.62], light: { sun: '#ffe9c8', sunI: 2.7, sky: '#a9bccb', gnd: '#5f6656', hemiI: 1.75 },
    liquid: { level: -2.2, deep: '#26383d', shallow: '#5d7672', foam: '#c3d2c6', glow: 0, alpha: 0.9 },
    part: { n: 220, colors: ['#dfe6d2', '#bccabf', '#f2ecd2'], vel: [0.55, -0.2, 0.3], size: 0.9, glow: 0 }, mini: { ground: '#93a07e', alt: '#6b8573', path: '#c9bfa9', rock: '#50565f', shore: '#77745f', liquid: '#3d5a60', run: '#aeb594' } },
  { key: 'scorchlands', // ember desert under a black eclipsed sun
    ground: ['#c3b194', '#b9a688', '#d2c2a6', '#a8967a'], alt: ['#a08c79', '#94806e', '#b19d89', '#83705f'], path: ['#ddd0b6', '#d0c2a7', '#ebe0ca', '#bbad93'], rock: ['#85705f', '#776355', '#9c8573', '#5f4e45'], shore: ['#8b8c74', '#7e7f69', '#9c9d85', '#6b6c58'],
    strata: true, sky: { top: '#1d161f', mid: '#5f3f42', hor: '#b98f69', sun: '#ffe6b4', sunDir: [-0.62, 0.34, -0.6], cloudA: '#8d6655', cloudB: '#33242b', m1: '#8f6b56', m2: '#4f3a39', stars: 0.35, abyss: '#a07a5c' },
    fog: [46, 205], mist: [0.5, 4, 0.35], light: { sun: '#ffe2b2', sunI: 2.9, sky: '#a89098', gnd: '#6b5346', hemiI: 1.6 },
    liquid: { level: -3.4, deep: '#16343a', shallow: '#4d7f7c', foam: '#d8dccb', glow: 0, alpha: 0.92 },
    part: { n: 420, colors: ['#d9d2c8', '#8d847f', '#f3ead9', '#6a625f'], vel: [0.9, -1.1, 0.5], size: 0.95, glow: 0 }, mini: { ground: '#c4b291', alt: '#a08b76', path: '#e6dabf', rock: '#5d4c46', shore: '#8b8c74', liquid: '#3d6f6e', run: '#d4c6a8' } },
  { key: 'grimspire', // moonlit drowned cathedral city
    ground: ['#828ba2', '#8b94ab', '#767f96', '#9ba4b8'], alt: ['#5f8279', '#698e84', '#54746c', '#7a9f94'], path: ['#b3b5bf', '#a6a9b5', '#c6c7ce', '#8d909e'], rock: ['#4c536b', '#434a61', '#636b85', '#333950'], shore: ['#667a5d', '#73896a', '#596c51', '#8aa27e'],
    strata: false, sky: { top: '#0d1322', mid: '#263354', hor: '#5b6b8c', sun: '#eef0d8', sunDir: [0.42, 0.42, -0.72], cloudA: '#4a5a7c', cloudB: '#141b2e', m1: '#37456a', m2: '#1c2540', stars: 1, abyss: '#2b3856' },
    fog: [36, 175], mist: [1.2, 5, 0.5], light: { sun: '#dfe9ff', sunI: 2.7, sky: '#8398d8', gnd: '#4a4a68', hemiI: 1.9 },
    liquid: { level: -2.6, deep: '#1fa045', shallow: '#86f26a', foam: '#e6ffb4', glow: 0.95, alpha: 0.97 },
    part: { n: 220, colors: ['#cfe0ff', '#9fffb0', '#f3ecd0'], vel: [0.3, 0.4, 0.2], size: 0.9, glow: 1 }, mini: { ground: '#7f889f', alt: '#5f8279', path: '#c4c6cf', rock: '#343a50', shore: '#66795d', liquid: '#79f25e', run: '#98a1b6' } },
];
