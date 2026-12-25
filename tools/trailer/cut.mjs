// Lay every film frame out in order (hard links), following the edit list.
import fs from 'fs'; import path from 'path';
const film = process.env.FILM, src = fs.readFileSync(film ? `tools/trailer/${film}/edl.js` : 'tools/trailer/edl.js', 'utf8'), { CUTS, END } = await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64')), R = path.resolve(film ? 'shots/tr-' + film : 'shots/tr'), O = R + '/film';
fs.rmSync(O, { recursive: true, force: true }); fs.mkdirSync(O); const cnt = {}, N = Math.round(END * 60); let held = {};
for (let i = 0; i < N; i++) { const T = i / 60; let c = CUTS[0]; for (const q of CUTS) if (T >= q[1] - 1 / 240) c = q; const n = c[0]; cnt[n] ??= fs.readdirSync(`${R}/${n}`).filter(f => f.endsWith('.jpg')).length; let k = Math.round((T - c[1] + c[2]) * 60) + 1; if (k < 1) k = 1; if (k > cnt[n]) { held[n] = (held[n] || 0) + 1; k = cnt[n]; } fs.linkSync(`${R}/${n}/${String(k).padStart(5, '0')}.jpg`, `${O}/${String(i + 1).padStart(5, '0')}.jpg`); }
console.log(N, 'frames; held past the end of a shot:', JSON.stringify(held));
