import { L } from './world.js';
// The walk. k numbers the stations (props use it to know who is nearby); `stop` marks places where the camera lingers.
// yaw 0 looks at -z, negative turns right. fog is linear RGB, e is exposure, m shifts the camera on tall screens.
const D = [0.62, 0.74, 0.72], W = L.well, turn = k => -90 - 72 * k;
const well = k => { const a = turn(k) * Math.PI / 180, b = 2.3; return [W.x + Math.sin(a) * b, -3.7 - 4 * k, W.z + Math.cos(a) * b]; };
export const KEYS = [
  { k: 0, id: 'home', stop: 1, p: [0, 1.4, 7.3], yaw: 0, pitch: -0.8, fog: D, e: 1.45, m: 0.3 },
  { k: 0.4, p: [3.6, 1.8, 2.6], yaw: -42, pitch: 1, fog: D },
  { k: 0.8, p: [9.6, 1.8, 0], yaw: -89, pitch: -4, fog: D },
  { k: 1, id: 'courses', stop: 1, p: [12.7, 2.85, 0], yaw: -90, pitch: -20, fog: [0.58, 0.76, 0.70], e: .82 },
  { k: 1.5, p: [19, 1.8, 0], yaw: -90, pitch: -1, fog: [0.58, 0.76, 0.70] },
  { k: 2, id: 'school', stop: 1, p: [25, 1.7, 0], yaw: -90, pitch: 9.5, fog: [0.58, 0.76, 0.70], e: .8 },
  { k: 2.5, p: [35.8, 1.45, 0], yaw: -86, pitch: 1, fog: D },
  { k: 3, id: 'job0', stop: 1, p: [43, 1.8, 4.6], yaw: 0, pitch: 4.4, fog: [0.55, 0.72, 0.64], m: -2.6, e: 1.3 },
  { k: 4, id: 'job1', stop: 1, p: [55, 1.8, 4.6], yaw: 0, pitch: 4.4, fog: [0.68, 0.70, 0.62], m: -2.6, e: 1.3 },
  { k: 5, id: 'job2', stop: 1, p: [67, 1.8, 4.6], yaw: 0, pitch: 4.4, fog: [0.40, 0.40, 0.56], m: -2.6, e: 1.7 },
  { k: 6, id: 'job3', stop: 1, p: [79, 1.8, 4.6], yaw: 0, pitch: 4.4, fog: [0.74, 0.56, 0.50], m: -2.6, e: 1.35 },
  { k: 7, p: [85.8, 1.6, 0.1], yaw: -84, pitch: 1, fog: [0.24, 0.42, 0.42] },
  { k: 8, id: 'robot', stop: 1, p: [90.4, 1.9, 1.7], yaw: -36, pitch: 5, fog: [0.20, 0.38, 0.38], e: 1.9, m: 1.4 },
  { k: 9, p: [97, 1.6, 4.4], yaw: -100, pitch: 1, fog: [0.24, 0.42, 0.42], e: 1.2 },
  { k: 9.4, p: [104.8, 1.5, 0.1], yaw: -86, pitch: 0, fog: [0.72, 0.62, 0.36] },
  { k: 10, id: 'hand', stop: 1, p: [111, 1.9, 4.8], yaw: 0, pitch: 4, fog: [0.72, 0.62, 0.36], m: -1.2, e: 1.35 },
  { k: 11, id: 'clock', stop: 1, p: [117.9, 1.9, 3.8], yaw: 0, pitch: 1.5, fog: [0.72, 0.62, 0.36], e: 1.35 },
  { k: 12, id: 'horror', stop: 1, p: [123, 1.7, 2.6], yaw: 1, pitch: 8.6, fog: [0.42, 0.44, 0.30], e: 1.35 },
  { k: 13, p: [122.5, 1.25, -13], yaw: 0, pitch: 0, fog: [0.10, 0.13, 0.08], e: 1.15 },
  { k: 13.6, p: [122.5, 1.25, -31], yaw: 0, pitch: 0, fog: [0.12, 0.14, 0.10], e: 1.1 },
  { k: 14, id: 'fallacy', stop: 1, p: [122.5, 1.9, -38.8], yaw: 0, pitch: 8.5, fog: [0.62, 0.56, 0.50], e: 1.45 },
  { k: 14.5, p: [127, 1.6, -42.2], yaw: -80, pitch: 0, fog: [0.60, 0.60, 0.56] },
  { k: 14.8, p: [134, 1.5, -42.5], yaw: -90, pitch: -2, fog: [0.36, 0.52, 0.54] },
  { k: 15, id: 'skills', stop: 1, p: [138.7, 2.2, -42.5], yaw: -90, pitch: -9, fog: [0.36, 0.52, 0.54] },
  { k: 15.5, p: [141.4, 0.6, -42.5], yaw: -90, pitch: -34, fog: [0.36, 0.52, 0.54] },
  ...[0, 1, 2, 3, 4].map(i => ({ k: 16 + i * 0.6, id: 'skill' + i, stop: 1, p: well(i), yaw: turn(i), pitch: 0, fog: [0.10, 0.34, 0.38], e: 1.1 + i * 0.12 })),
  { k: 18.8, p: [146, -21, -42.5], yaw: -450, pitch: 0, fog: [0.05, 0.25, 0.3], e: 1.5 },
  { k: 19, p: [156, -21, -42.5], yaw: -450, pitch: 3, fog: [0.1, 0.4, 0.45], e: 1.4 },
  { k: 19.2, p: [164.5, -17.5, -42.5], yaw: -450, pitch: 42, fog: [0.2, 0.5, 0.52], e: 1.1 },
  { k: 19.5, p: [168.6, -3.5, -42.5], yaw: -450, pitch: 34, fog: [0.4, 0.62, 0.62] },
  { k: 20, id: 'contact', stop: 1, p: [170.2, 2.1, -42.6], yaw: -450, pitch: 3.5, fog: [0.70, 0.82, 0.82], m: -4.3, e: .92 },
];
const N = KEYS.length;
const dist = (a, b) => Math.hypot(a.p[0] - b.p[0], a.p[1] - b.p[1], a.p[2] - b.p[2]) + Math.abs(a.yaw - b.yaw) * 0.045;
export const LEN = KEYS.slice(1).map((k, i) => Math.max(0.55, Math.min(1.5, dist(k, KEYS[i]) * 0.095)) + (k.stop && KEYS[i].stop ? 0.35 : 0)); // screens of scroll per leg
const AT = [0]; LEN.forEach((l, i) => AT.push(AT[i] + l));
export const SCREENS = AT[N - 1];
export const screenOf = id => AT[KEYS.findIndex(k => k.id === id)];
export const STOPS = KEYS.filter(k => k.stop).map(k => ({ id: k.id, k: k.k, s: AT[KEYS.indexOf(k)] }));

// scroll -> key index, slowing to a drift at every stop
const slope = KEYS.map((k, i) => { const a = 1 / (LEN[i - 1] ?? LEN[i]), b = 1 / (LEN[i] ?? LEN[i - 1]); return (2 * a * b) / (a + b) * (k.stop ? 0.09 : 1); });
function index(s) {
  s = Math.max(0, Math.min(SCREENS, s)); let i = 0; while (i < N - 2 && s > AT[i + 1]) i++;
  const l = LEN[i], f = (s - AT[i]) / l, m0 = slope[i] * l, m1 = slope[i + 1] * l, f2 = f * f, f3 = f2 * f;
  return i + (f3 - 2 * f2 + f) * m0 + (3 * f2 - 2 * f3) + (f3 - f2) * m1;
}
// Monotone cubic through each channel: smooth, and it never swings through a wall
const chan = KEYS.map(k => [...k.p, k.yaw, k.pitch, ...k.fog, k.e ?? 1, k.k, k.m ?? 0]);
const tan = chan.map((c, i) => c.map((v, j) => { if (i === 0 || i === N - 1) return 0; const a = v - chan[i - 1][j], b = chan[i + 1][j] - v; return a * b <= 0 ? 0 : 2 * a * b / (a + b); }));
export function sample(s) {
  const q = Math.max(0, Math.min(N - 1.00001, index(s))), i = Math.floor(q), f = q - i, f2 = f * f, f3 = f2 * f;
  const v = chan[i].map((a, j) => (2 * f3 - 3 * f2 + 1) * a + (f3 - 2 * f2 + f) * tan[i][j] + (3 * f2 - 2 * f3) * chan[i + 1][j] + (f3 - f2) * tan[i + 1][j]);
  return { p: v.slice(0, 3), yaw: v[3], pitch: v[4], fog: v.slice(5, 8), e: v[8], k: v[9], m: v[10] };
}
