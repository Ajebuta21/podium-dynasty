// The circuit as pure geometry: centre line, hills, kerbs, run-off, barriers, racing line and target speeds.
// Ground plane is x/z in metres, y is up. Heading 0 points along +x and right-hand turns are positive.
const R = Math.PI / 180, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = t => { t = clamp(t); return t * t * (3 - 2 * t); };
// Eight real circuits. src/tracks.mjs fits each one to the long, level straight that the pits and the grid need; km, corners [from, to, signed radius, name] and hills [x, z, metres] come with it
import { TRACKS } from './tracks.js?v=a1ac6668'; export { TRACKS };
const OLD = { solara: 'monaco', velden: 'spa', zahra: 'bahrain', monteval: 'suzuka' }; export const real = k => TRACKS[k] ? k : OLD[k] ?? 'monza'; // saves made before the real circuits
// The choice is kept on this device; changing circuit reloads the page, because everything here is worked out once
const chosen = () => { let k = globalThis.process?.env?.TRACK; try { k ??= localStorage.getItem('solara-track'); } catch { } if (!k && typeof window !== 'undefined' && /^track-/.test(window.name)) k = window.name.slice(6).split('|')[0]; return real(k); };
export const TRACK = chosen(), INFO = TRACKS[TRACK], NAME = INFO.name;
export const HALF = 7, START = 640, STEP = 3, SLOTS = 22; // half width of the road, start line position on the main straight, metres per sample

const points = k => { const v = TRACKS[k].path.match(/-?\d+/g), p = []; let x = 0, z = 0; for (let i = 0; i < v.length; i += 2) p.push([(x += +v[i]) / 10, (z += +v[i + 1]) / 10]); return p; };
export const outline = k => ({ pts: points(k).filter((_, i) => i % 2 === 0), km: TRACKS[k].km, corners: TRACKS[k].corners.length }); // for the small pictures in the menu
const raw = (() => { const p = points(TRACK), n = p.length, P = []; let L = 0; for (let i = 0; i < n; i++) { const [a, b, c, d] = [-1, 0, 1, 2].map(k => p[(i + k + n) % n]), t = (u, v) => Math.sqrt(Math.hypot(v[0] - u[0], v[1] - u[1])) || 1e-3, t1 = t(a, b), t2 = t1 + t(b, c), t3 = t2 + t(c, d), l = Math.hypot(c[0] - b[0], c[1] - b[1]), m = Math.max(1, Math.round(l / .5)); L += l;
    for (let q = 0; q < m; q++) { const u = t1 + (t2 - t1) * q / m, W = (e, f, x, y) => [(e[0] * (y - u) + f[0] * (u - x)) / (y - x), (e[1] * (y - u) + f[1] * (u - x)) / (y - x)], A = W(a, b, 0, t1), B = W(b, c, t1, t2), D = W(c, d, t2, t3); P.push(W(W(A, B, 0, t2), W(B, D, t1, t3), t1, t2)); } }
  return { P, L, names: INFO.corners.map(([a, b, r, name]) => ({ s: (a + b) / 2, a, b, r: Math.abs(r), dir: Math.sign(r), name })) }; })();

// Resample evenly and ease the bends in, so the steering is never asked to jump
function smooth(a, r, passes = 3) { const n = a.length; for (let p = 0; p < passes; p++) { const o = new Float64Array(n); let sum = 0; for (let i = -r; i <= r; i++) sum += a[(i + n) % n]; for (let i = 0; i < n; i++) { o[i] = sum / (2 * r + 1); sum += a[(i + r + 1) % n] - a[(i - r + n) % n]; } a = o; } return a; }
const sx = smooth(raw.P.map(p => p[0]), 9), sz = smooth(raw.P.map(p => p[1]), 9);
const cum = [0]; for (let i = 1; i <= sx.length; i++) { const j = i % sx.length; cum.push(cum[i - 1] + Math.hypot(sx[j] - sx[i - 1], sz[j] - sz[i - 1])); }
export const LENGTH = cum[sx.length], N = Math.round(LENGTH / STEP), DS = LENGTH / N; const kS = LENGTH / raw.L;
export const CORNERS = raw.names.map(c => ({ ...c, s: c.s * kS, a: c.a * kS, b: c.b * kS }));
const X = new Float64Array(N), Z = new Float64Array(N); { let j = 0; for (let i = 0; i < N; i++) { const s = i * DS; while (cum[j + 1] < s) j++; const t = (s - cum[j]) / (cum[j + 1] - cum[j]), q = (j + 1) % sx.length; X[i] = sx[j] + (sx[q] - sx[j]) * t; Z[i] = sz[j] + (sz[q] - sz[j]) * t; } }
// On the pit straight x and the distance round the lap are the same number: garages, boxes and grid places rely on it
const SHIFT = (() => { const i = Math.floor(START / DS), t = START / DS - i, d = START - (X[i] + (X[i + 1] - X[i]) * t); for (let k = 0; k < N; k++) X[k] += d; return d; })();
const at = i => (i % N + N) % N;
const TX = new Float64Array(N), TZ = new Float64Array(N), K = new Float64Array(N);
for (let i = 0; i < N; i++) { const a = at(i - 1), b = at(i + 1), dx = X[b] - X[a], dz = Z[b] - Z[a], l = Math.hypot(dx, dz); TX[i] = dx / l; TZ[i] = dz / l; }
for (let i = 0; i < N; i++) { const a = at(i - 1), b = at(i + 1); K[i] = (TX[a] * TZ[b] - TZ[a] * TX[b]) / (2 * DS); }
export const C = { X, Z, TX, TZ, K }; // the normal (-TZ, TX) points to the driver's right

// Rolling ground. One height function serves the road, the grass, the stands and the cars, so nothing floats
const cx = (Math.min(...X) + Math.max(...X)) / 2, cz = (Math.min(...Z) + Math.max(...Z)) / 2; export const CENTRE = [cx, cz];
// Real rises and falls are spread from the listed places into a coarse grid, then read back smoothly. Level around the pits
const HILL = (() => { const G = 50, x0 = Math.min(...X) - 900, z0 = Math.min(...Z) - 900, w = Math.ceil((Math.max(...X) + 900 - x0) / G) + 4, h = Math.ceil((Math.max(...Z) + 900 - z0) / G) + 4, a = new Float32Array(w * h), pin = INFO.hills.map(([x, z, y]) => [x + SHIFT, z, y]); for (let x = 60; x < START + 330; x += 130) pin.push([x, 0, 0]);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = x0 + i * G, z = z0 + j * G; let s = 0, q = 0; for (const [px, pz, y] of pin) { const d = (x - px) ** 2 + (z - pz) ** 2 + 4900, k = 1 / (d * d); s += k * y; q += k; } a[j * w + i] = s / q; }
  const B = (t, o) => { const u = 1 - t; o[0] = u * u * u / 6; o[1] = (3 * t * t * t - 6 * t * t + 4) / 6; o[2] = (3 * u * u * u - 6 * u * u + 4) / 6; o[3] = t * t * t / 6; }, bx = [0, 0, 0, 0], bz = [0, 0, 0, 0];
  return (x, z) => { const u = clamp((x - x0) / G, 1, w - 3.001), v = clamp((z - z0) / G, 1, h - 3.001), i = Math.floor(u), j = Math.floor(v); B(u - i, bx); B(v - j, bz); let y = 0; for (let q = 0; q < 4; q++) { const r = (j + q - 1) * w + i - 1; y += bz[q] * (bx[0] * a[r] + bx[1] * a[r + 1] + bx[2] * a[r + 2] + bx[3] * a[r + 3]); } return y; }; })();
// Where the lap crosses itself, the second visit goes over the first on a bridge. The ground dips to let the lower road through
export const BRIDGE = (() => { if (!INFO.cross) return null; let b = 1e9, lo = 0, hi = 0; for (let i = 0; i < N; i++) for (let j = i + 60; j < N - 60; j++) { const d = (X[i] - X[j]) ** 2 + (Z[i] - Z[j]) ** 2; if (d < b) { b = d; lo = i; hi = j; } } return { lo, hi, x: X[hi], z: Z[hi], R: 165, deep: 6.9, n: Math.round(190 / DS) }; })();
export const onBridge = i => !!BRIDGE && i !== undefined && Math.abs(at(i - BRIDGE.hi + (N >> 1)) - (N >> 1)) < BRIDGE.n;
// i is the place on the lap of whoever asks: without it you get the ground, with it you get the road you are on
export function height(x, z, i) { const fx = Math.max(0, 40 - x, x - START - 340), fz = Math.max(0, Math.abs(z) - 70), flat = ease(Math.hypot(fx, fz) / 240); let y = flat ? flat * (HILL(x, z) + .22 * (9 * Math.sin(x * .0062 + .6) * Math.cos(z * .0071 - .5) + 5 * Math.sin(z * .0113 + x * .0031) + 3.5 * Math.cos(x * .0127 - z * .004))) : 0;
  if (BRIDGE && !onBridge(i)) { const d = Math.hypot(x - BRIDGE.x, z - BRIDGE.z); if (d < BRIDGE.R) y -= BRIDGE.deep * ease((BRIDGE.R - d) / (BRIDGE.R - 16)); } return y; }

// Kerbs, tarmac run-off and gravel on each side, then the barrier distance
const zero = () => new Float64Array(N), TIGHT = !!INFO.tight; // a street circuit has barriers instead of run-off
export const S = { kerbL: zero(), kerbR: zero(), runL: zero(), runR: zero(), gravL: zero(), gravR: zero(), offL: zero(), offR: zero(), brakeAt: zero() };
for (let i = 0; i < N; i++) { S.offL[i] = S.offR[i] = HALF + (TIGHT ? 3.4 : 9); S.runL[i] = S.runR[i] = TIGHT ? 14 : 1.2; }
const mark = (a, from, to, v) => { for (let i = Math.floor(from / DS); i <= to / DS; i++) a[at(i)] = Math.max(a[at(i)], v); };
for (const c of CORNERS) { const inn = c.dir > 0 ? 'R' : 'L', out = c.dir > 0 ? 'L' : 'R', slow = c.r < 90;
  mark(S['kerb' + inn], c.a + (c.b - c.a) * .18, c.b - (c.b - c.a) * .12, 1.4); mark(S['kerb' + out], c.b - 6, c.b + 44, 1.4); mark(S['kerb' + out], c.a - 34, c.a + 2, 1.1);
  mark(S['run' + inn], c.a - 10, c.b + 12, 3); mark(S['run' + out], c.a - 30, c.b + 70, slow ? 11 : 6); if (!TIGHT) mark(S['grav' + out], c.a - 8, c.b + 40, 1);
  mark(S['off' + out], c.a - 25, c.b + 55, HALF + (TIGHT ? slow ? 9 : 5 : slow ? 38 : 30)); mark(S['off' + inn], c.a, c.b, HALF + (TIGHT ? 4 : 11)); }
// The pit side of the main straight is all tarmac. Pit lane: entry after the last corner, exit before the first
export const PIT = { wallA: START - 330, wallB: START + 150, wallL: HALF + 7, wallT: .7, laneIn: HALF + 9.2, laneMid: HALF + 18, laneOut: HALF + 27, boxA: START - 300, boxB: START + 110, box: START - 300 + 410 * 10.5 / 22 };
for (let i = 0; i < N; i++) { const s = i * DS; if (s > 60 && s < START + 330) { const w = ease((s - 60) / 200) * ease((START + 330 - s) / 150); S.offR[i] = HALF + 9 + (PIT.laneOut - HALF - 9) * w; S.runR[i] = Math.max(S.runR[i], S.offR[i] - HALF); S.gravR[i] = 0; } }
function blur(k, r) { S[k] = smooth(S[k], r, 2); } for (const k of ['runL', 'runR', 'gravL', 'gravR']) blur(k, 4); for (const k of ['kerbL', 'kerbR']) blur(k, 1); blur('offL', 9); blur('offR', 9);
// Never let a barrier reach into another part of the circuit, or fold over itself inside a tight bend
const CELL = 48, GRID = new Map(); for (let i = 0; i < N; i++) { const k = Math.floor(X[i] / CELL) * 4096 + Math.floor(Z[i] / CELL); GRID.has(k) ? GRID.get(k).push(i) : GRID.set(k, [i]); }
export function nearestAny(x, z) { let b = 1e12, j = 0; const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL); for (let r = 0; r < 14; r++) { for (let u = -r; u <= r; u++) for (let v = -r; v <= r; v += Math.abs(u) === r ? 1 : 2 * r || 1) { const g = GRID.get((cx + u) * 4096 + cz + v); if (g) for (const i of g) { const d = (X[i] - x) ** 2 + (Z[i] - z) ** 2; if (d < b) { b = d; j = i; } } } if (b <= (r * CELL) ** 2) return [Math.sqrt(b), j]; }
  for (let i = 0; i < N; i++) { const d = (X[i] - x) ** 2 + (Z[i] - z) ** 2; if (d < b) { b = d; j = i; } } return [Math.sqrt(b), j]; }
for (const [k, m] of [['offL', -1], ['offR', 1]]) { const o = S[k], lim = new Float64Array(N);
  for (let i = 0; i < N; i++) { let d = HALF + 2; for (; d < o[i] + 6; d += 1) if (nearestAny(X[i] - TZ[i] * d * m, Z[i] + TX[i] * d * m)[0] < d - .6) break; lim[i] = Math.max(HALF + 2.5, Math.min(o[i], d >= o[i] + 6 ? o[i] : d * .8 - 1)); }
  const mn = lim.map((_, i) => { let v = 1e9; for (let q = -4; q <= 4; q++) v = Math.min(v, lim[at(i + q)]); return v; }); S[k] = smooth(mn, 3, 2); }

if (BRIDGE) for (let i = 0; i < N; i++) if (onBridge(i)) { const q = 1 - ease((BRIDGE.n - Math.abs(at(i - BRIDGE.hi + (N >> 1)) - (N >> 1))) / 8); for (const m of 'LR') { S['off' + m][i] = Math.min(S['off' + m][i], HALF + 2.6 + 8 * q); S['grav' + m][i] = 0; S['run' + m][i] = Math.max(S['run' + m][i], 4 * (1 - q)); } }
// Racing line: the path of least bending that fits between the edges, found on a coarse copy first and then refined
export const LINE = (() => { let m = 160, o = new Float64Array(m); while (true) { const n = m, px = [], pz = [], nx = [], nz = []; for (let i = 0; i < n; i++) { const j = at(Math.round(i * N / n)); px.push(X[j]); pz.push(Z[j]); nx.push(-TZ[j]); nz.push(TX[j]); }
    const w = HALF - 1.15, q = i => (i + n) % n; for (let it = 0; it < 5000; it++) for (let i = it & 1; i < n; i++) { let gx = 0, gz = 0; for (const [d, c] of [[-2, 1], [-1, -4], [1, -4], [2, 1]]) { const j = q(i + d); gx += c * (px[j] + nx[j] * o[j]); gz += c * (pz[j] + nz[j] * o[j]); }
        const want = (-gx / 6 - px[i]) * nx[i] + (-gz / 6 - pz[i]) * nz[i]; o[i] = clamp(o[i] + (want - o[i]) * .9, -w, w); }
    if (m >= N / 2) { const r = new Float64Array(N); for (let i = 0; i < N; i++) { const f = i * m / N, j = Math.floor(f), t = f - j; r[i] = o[j % m] * (1 - t) + o[(j + 1) % m] * t; } return smooth(r, 2, 2); }
    const p = o, n2 = Math.min(m * 2, Math.round(N / 2)); o = new Float64Array(n2); for (let i = 0; i < n2; i++) { const f = i * m / n2, j = Math.floor(f), t = f - j; o[i] = p[j % m] * (1 - t) + p[(j + 1) % m] * t; } m = n2; } })();
export const LX = LINE.map((o, i) => X[i] - TZ[i] * o), LZ = LINE.map((o, i) => Z[i] + TX[i] * o);
export const LK = (() => { const k = new Float64Array(N); for (let i = 0; i < N; i++) { const a = at(i - 2), b = at(i + 2), x1 = LX[i] - LX[a], z1 = LZ[i] - LZ[a], x2 = LX[b] - LX[i], z2 = LZ[b] - LZ[i]; k[i] = 2 * (x1 * z2 - z1 * x2) / (Math.hypot(x1, z1) * Math.hypot(x2, z2) * Math.hypot(x1 + x2, z1 + z2)); } return smooth(k, 2, 2); })();

// What the car can do, shared with the physics. Downforce adds grip with speed squared
export const CAR = { base: 15.2, aero: .0046, brake: 1.02, power: 905, launch: 11.5, drag: .00118, dragOpen: .00084, openLoss: .45, roll: .35 };
export const grip = (v, open = 0) => CAR.base + CAR.aero * v * v * (1 - CAR.openLoss * open);
export const push = v => Math.min(CAR.launch + .0022 * v * v, CAR.power / Math.max(5, v));
// Straights where the wings may open
export const ZONES = (() => { const free = Array.from({ length: N }, (_, i) => Math.abs(LK[i]) < 1 / 700), z = []; let i = 0; while (free[i % N] && i < N) i++; const off = i; for (let j = 0; j < N;) { if (!free[at(off + j)]) { j++; continue; } let e = j; while (e < N && free[at(off + e)]) e++; if ((e - j) * DS > 330) z.push([at(off + j) * DS + 20, at(off + j) * DS + (e - j) * DS - 20]); j = e; } return z; })();
export const inZone = s => ZONES.some(([a, b]) => (s >= a && s <= b) || (s + LENGTH >= a && s + LENGTH <= b));
export const BEND = smooth(K, 2, 2); // how sharply the road itself turns, for anyone who is not on the racing line
export function profile(k = 1, bend = LK, px = LX, pz = LZ) { const V = Array.from(bend, c => { const a = Math.abs(c), q = a - CAR.aero * k; return Math.min(100, q > 1e-5 ? Math.sqrt(CAR.base * k / q) : 100); }), dl = Array.from(px, (_, i) => Math.hypot(px[at(i + 1)] - px[i], pz[at(i + 1)] - pz[i]));
  const left = (v, i) => Math.sqrt(Math.max(.05, 1 - (Math.abs(bend[i]) * v * v / (grip(v) * k)) ** 2));
  for (let r = 0; r < 2; r++) for (let i = N * 2; i > 0; i--) { const a = at(i - 1), b = at(i), v = V[b]; V[a] = Math.min(V[a], Math.sqrt(v * v + 2 * dl[a] * (grip(v) * CAR.brake * k * left(v, b) + CAR.drag * v * v))); }
  const B = [...V]; // the most speed that still leaves room to brake, whatever the engine can do
  for (let i = 0; i < N * 2; i++) { const a = at(i), b = at(i + 1), v = V[a], open = inZone(a * DS); V[b] = Math.min(V[b], Math.sqrt(Math.max(1, v * v + 2 * dl[a] * (Math.min(push(v), grip(v) * k * left(v, a)) - (open ? CAR.dragOpen : CAR.drag) * v * v - CAR.roll)))); }
  let T = 0; for (let i = 0; i < N; i++) T += dl[i] / ((V[i] + V[at(i + 1)]) / 2); return { V, T, B }; }
export const IDEAL = profile(1);

// Find where a car is, searching outward from where it was
export function locate(x, z, near) { let j = near ?? nearestAny(x, z)[1], b = 1e9; if (near !== undefined) { const j0 = j; for (let q = -25; q <= 25; q++) { const i = at(j0 + q), d = (X[i] - x) ** 2 + (Z[i] - z) ** 2; if (d < b) { b = d; j = i; } } }
  const dx = x - X[j], dz = z - Z[j], along = dx * TX[j] + dz * TZ[j], lat = -dx * TZ[j] + dz * TX[j]; return { i: j, s: ((j * DS + along) % LENGTH + LENGTH) % LENGTH, lat }; }
export const place = (s, lat = 0) => { const f = ((s % LENGTH) + LENGTH) % LENGTH / DS, i = Math.floor(f) % N, j = at(i + 1), t = f - Math.floor(f), m = a => a[i] + (a[j] - a[i]) * t, tx = m(TX), tz = m(TZ), l = Math.hypot(tx, tz); return { x: m(X) - tz / l * lat, z: m(Z) + tx / l * lat, tx: tx / l, tz: tz / l, i }; };
export const pick = (a, s) => { const f = ((s % LENGTH) + LENGTH) % LENGTH / DS, i = Math.floor(f) % N, t = f - Math.floor(f); return a[i] + (a[at(i + 1)] - a[i]) * t; };
export const slot = n => ({ s: START - 9 - n * 8, lat: n % 2 ? 3.1 : -3.1 }); // grid places, 8 m apart
export const SECTORS = [START, START + LENGTH * .33, START + LENGTH * .68].map(s => s % LENGTH);
