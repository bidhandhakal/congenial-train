// Read the moment that matters in every take from its sound log, and write it into edl.js. Run after filming.
import fs from 'fs'; const W = { v1: 'perfect', v2: 'perfect', v5: 'bossdie' }, R = 'shots/tr-attempts', X = {};
for (const n of ['t1', 't2', 't3', 'm1', 'm2', 'm3', 'm4', 'm5', 'b0', 'b1', 'b2', 'b3', 'n1', 'x1', 'v1', 'v2', 'v5']) { const e = JSON.parse(fs.readFileSync(`${R}/${n}/sfx.json`)).find(e => e[1] === (W[n] || 'die')); if (!e) throw new Error('nothing happens in ' + n); X[n] = +e[0].toFixed(3); }
const p = 'tools/trailer/attempts/edl.js'; fs.writeFileSync(p, fs.readFileSync(p, 'utf8').replace(/const X = .*;/, 'const X = ' + JSON.stringify(X) + ';')); console.log(X);
