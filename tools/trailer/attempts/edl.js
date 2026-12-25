// "Attempt 47". Deaths stop the music; the win is cut to the boss theme (138 bpm).
export const Q = 120 / 126, D = 34.4, B = 60 / 138, at = (bar, beat = 0) => D + (bar * 4 + beat) * B, END = 63.9;
const M = 13.2, N = 24.06, S = 26.92; // quick deaths, quick king deaths, so close
// when each hero dies (or dodges, or wins), in seconds into the take; rewritten by marks.mjs after filming
const X = {"t1":2.517,"t2":4.2,"t3":1.75,"m1":1.8,"m2":1.517,"m3":1.167,"m4":2.1,"m5":1.783,"b0":3.967,"b1":1.083,"b2":0.983,"b3":1.317,"n1":4.133,"x1":3.183,"v1":0.183,"v2":0.617,"v5":1.817};
// [shot, start in film, start in shot]
export const CUTS = [
  ['t1', 0, X.t1 - 2.45], ['t1', 3.35, X.t1 + 1.95], ['t2', 5.25, X.t2 - 2.9], ['t2', 8.75, X.t2 + 1.95], ['t3', 9.95, X.t3 - 1.65], ['t3', 12.2, X.t3 + 1.95],
  ...['m1', 'm2', 'm3', 'm4', 'm5'].map((k, i) => [k, M + Q * i, X[k] - 0.45]),
  ['b0', 17.96, X.b0 - 3.6], ['b0', 22.16, X.b0 + 1.95], ...['b1', 'b2', 'b3'].map((k, i) => [k, N + Q * i, X[k] - 0.5]),
  ['n1', S, X.n1 - 3.48], ['n1', 31.3, X.n1 + 1.95],
  ['v3', at(0), 0], ['v4', at(1), 0], ['v2', at(2), X.v2 - 0.53], ['v2', at(4), X.v2 + 3.17], ['v1', at(5), Math.max(0, X.v1 - 0.87)], ['v5', at(6), X.v5 - 4 * B],
  ['x1', 50.7, X.x1 - 3.2], ['x1', 54.65, X.x1 + 1.95], ['z2', 57.9, 0],
];
export const LOGO = 57.9, DEATHS = [2.45, 8.15, 11.6, 21.56, 30.4, 53.9], PAGES = [3.35, 8.75, 12.2, 22.16, 31.3, 54.65], WALTZ = [[0, 2.45], [5.25, 8.15], [9.95, 11.6], [M, 17.96], [N, S]];
const n = (a, z, k) => ['slam', a, z, 'Attempt ' + k];
export const TITLES = [
  n(0.15, 2.45, 1), n(5.3, 8.15, 2), n(10, 11.6, 3), ...[5, 8, 11, 14, 17].map((k, i) => n(M + Q * i, M + Q * (i + 1), k)),
  n(18.1, 21.56, 19), ...[23, 28, 36].map((k, i) => n(N + Q * i, N + Q * (i + 1), k)), n(27.1, 30.39, 46),
  n(at(0), at(2) - 0.05, 47), ['low', 48.5, 50.6, 'That was the first one.'], n(50.8, 53.9, 48), ['logo', LOGO + 0.3, END + 1, ''],
];
