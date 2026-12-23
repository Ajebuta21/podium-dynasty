// The circuit as pure geometry: centre line, hills, kerbs, run-off, barriers, racing line and target speeds.
// Ground plane is x/z in metres, y is up. Heading 0 points along +x and right-hand turns are positive.
const R = Math.PI / 180, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = t => { t = clamp(t); return t * t * (3 - 2 * t); };
// Each circuit is a list of straights and corners: [length] is a straight, [turn in degrees, radius, name] is a corner.
// 'A' and 'B' are solved so that the lap closes exactly. hill: how tall the ground rolls. look: the scenery around it
export const TRACKS = {
  solara: { name: 'Costa Solara', note: 'Seaside, mixed corners', look: 'coast', hill: 1, plan: [['A'], [96, 36, 'Harbour'], [70], [-61, 58, 'Lantern'], [120], [55, 120, 'Sweep'], [300], [-75, 34, 'Mill'], [95], [110, 42, 'Quarry'], [170], [-40, 170, 'Esses'], [50, 150, 'Esses'], [-35, 180, 'Esses'], [130], [80, 72, 'Orchard'],
    [430], [-28, 330, 'Long Bend'], [150], [28, 360, 'Long Bend'], [330], [165, 19, 'Anvil'], [230], [-120, 52, 'Hollow'], [190], [45, 230, 'Ridge'], ['B'], [-50, 34, 'Gate'], [22], [70, 40, 'Gate'], [70], [70, 78, 'Solara']] },
  velden: { name: 'Veldenwald', note: 'Forest hills, very fast', look: 'forest', hill: 1.7, plan: [['A'], [75, 95, 'Oak'], [140], [-50, 140, 'Kettle'], [220], [65, 115, 'Sawmill'], [260], [-35, 230, 'Wave'], [35, 230, 'Wave'], [180], [90, 62, 'Hunter'], [520], [-40, 210, 'Falcon'], [60], [40, 210, 'Falcon'], [300], [-70, 75, 'Brook'], [160], [70, 85, 'Brook'], [350], [90, 90, 'Grove'],
    ['B'], [-45, 60, 'Steps'], [40], [45, 70, 'Steps'], [60], [90, 58, 'Velden']] },
  zahra: { name: 'Zahra Oasis', note: 'Desert, long straights, big stops', look: 'desert', hill: .55, plan: [['A'], [90, 32, 'Caravan'], [180], [-90, 34, 'Well'], [260], [120, 30, 'Minaret'], [560], [-30, 160, 'Dune'], [90], [90, 48, 'Bazaar'], [330], [-90, 40, 'Palm'], [240], [90, 44, 'Palm'], [620], [-35, 270, 'Ridge Road'], [35, 270, 'Ridge Road'], [280], [90, 34, 'Citadel'],
    ['B'], [-60, 55, 'Souk'], [60], [60, 55, 'Souk'], [80], [90, 50, 'Zahra']] },
  monteval: { name: 'Monteval', note: 'Mountain, short and twisty', look: 'alpine', hill: 2.3, plan: [['A'], [110, 52, 'Chapel'], [90], [-80, 48, 'Cellar'], [240], [95, 62, 'Vine'], [130], [-150, 32, 'Goat'], [200], [130, 40, 'Bell'], [300], [75, 115, 'Larch'], [260], [-60, 85, 'Saddle'], [110], [60, 85, 'Saddle'], [420], [-90, 42, 'Pass'], [170], [90, 46, 'Pass'], [240], [90, 64, 'Lake'],
    ['B'], [-40, 70, 'Bridge'], [30], [40, 70, 'Bridge'], [60], [90, 66, 'Monteval']] } };
// The choice is kept on this device; changing circuit reloads the page, because everything here is worked out once
const chosen = () => { let k = globalThis.process?.env?.TRACK; try { k ??= localStorage.getItem('solara-track'); } catch { } if (!TRACKS[k] && typeof window !== 'undefined' && /^track-/.test(window.name)) k = window.name.slice(6).split('|')[0]; return TRACKS[k] ? k : 'solara'; };
export const TRACK = chosen(), INFO = TRACKS[TRACK], NAME = INFO.name; const PLAN = INFO.plan;
export const HALF = 7, START = 640, STEP = 3, SLOTS = 22; // half width of the road, start line position on the main straight, metres per sample

function lay(A, B, step, plan = PLAN) { // walk the plan and return points, heading and curvature
  const P = []; let x = 0, z = 0, h = 0; const names = [];
  let s = 0; for (const p of plan) { const turn = p.length > 1, len = turn ? Math.abs(p[0]) * R * p[1] : p[0] === 'A' ? A : p[0] === 'B' ? B : p[0], k = turn ? Math.sign(p[0]) / p[1] : 0; if (turn) names.push({ s: s + len / 2, a: s, b: s + len, r: p[1], dir: Math.sign(p[0]), name: p[2] });
    const n = Math.max(1, Math.round(len / step)), d = len / n; for (let i = 0; i < n; i++) { P.push([x, z, h, k]); h += k * d / 2; x += Math.cos(h) * d; z += Math.sin(h) * d; h += k * d / 2; } s += len; }
  return { P, x, z, h, L: s, names };
}
function solve(plan = PLAN) { const e0 = lay(0, 0, .5, plan); // the two unknown straights point along +x and -z, so closing is one small linear solve
  const a = lay(1, 0, .5, plan), b = lay(0, 1, .5, plan), ax = a.x - e0.x, az = a.z - e0.z, bx = b.x - e0.x, bz = b.z - e0.z, D = ax * bz - bx * az; return [(-e0.x * bz + bx * e0.z) / D, (-ax * e0.z + az * e0.x) / D]; }
export const SOLVED = solve();
const raw = lay(...SOLVED, .5);
export const outline = k => { const plan = TRACKS[k].plan, r = lay(...solve(plan), 12, plan); return { pts: r.P.map(p => [p[0], p[1]]), km: r.L / 1000, corners: r.names.length }; }; // for the small pictures in the menu

// Resample evenly and ease the bends in, so the steering is never asked to jump
function smooth(a, r, passes = 3) { const n = a.length; for (let p = 0; p < passes; p++) { const o = new Float64Array(n); let sum = 0; for (let i = -r; i <= r; i++) sum += a[(i + n) % n]; for (let i = 0; i < n; i++) { o[i] = sum / (2 * r + 1); sum += a[(i + r + 1) % n] - a[(i - r + n) % n]; } a = o; } return a; }
const sx = smooth(raw.P.map(p => p[0]), 9), sz = smooth(raw.P.map(p => p[1]), 9);
const cum = [0]; for (let i = 1; i <= sx.length; i++) { const j = i % sx.length; cum.push(cum[i - 1] + Math.hypot(sx[j] - sx[i - 1], sz[j] - sz[i - 1])); }
export const LENGTH = cum[sx.length], N = Math.round(LENGTH / STEP), DS = LENGTH / N; const kS = LENGTH / raw.L;
export const CORNERS = raw.names.map(c => ({ ...c, s: c.s * kS, a: c.a * kS, b: c.b * kS }));
const X = new Float64Array(N), Z = new Float64Array(N); { let j = 0; for (let i = 0; i < N; i++) { const s = i * DS; while (cum[j + 1] < s) j++; const t = (s - cum[j]) / (cum[j + 1] - cum[j]), q = (j + 1) % sx.length; X[i] = sx[j] + (sx[q] - sx[j]) * t; Z[i] = sz[j] + (sz[q] - sz[j]) * t; } }
const at = i => (i % N + N) % N;
const TX = new Float64Array(N), TZ = new Float64Array(N), K = new Float64Array(N);
for (let i = 0; i < N; i++) { const a = at(i - 1), b = at(i + 1), dx = X[b] - X[a], dz = Z[b] - Z[a], l = Math.hypot(dx, dz); TX[i] = dx / l; TZ[i] = dz / l; }
for (let i = 0; i < N; i++) { const a = at(i - 1), b = at(i + 1); K[i] = (TX[a] * TZ[b] - TZ[a] * TX[b]) / (2 * DS); }
export const C = { X, Z, TX, TZ, K }; // the normal (-TZ, TX) points to the driver's right

// Rolling ground. One height function serves the road, the grass, the stands and the cars, so nothing floats
const cx = (Math.min(...X) + Math.max(...X)) / 2, cz = (Math.min(...Z) + Math.max(...Z)) / 2; export const CENTRE = [cx, cz];
export function height(x, z) { const flat = ease((Math.abs(z) - 70) / 260); // level around the pits
  return .8 * INFO.hill * flat * (9 * Math.sin(x * .0062 + .6) * Math.cos(z * .0071 - .5) + 5 * Math.sin(z * .0113 + x * .0031) + 3.5 * Math.cos(x * .0127 - z * .004)); }

// Kerbs, tarmac run-off and gravel on each side, then the barrier distance
const zero = () => new Float64Array(N);
export const S = { kerbL: zero(), kerbR: zero(), runL: zero(), runR: zero(), gravL: zero(), gravR: zero(), offL: zero(), offR: zero(), brakeAt: zero() };
for (let i = 0; i < N; i++) { S.offL[i] = S.offR[i] = HALF + 9; S.runL[i] = S.runR[i] = 1.2; }
const mark = (a, from, to, v) => { for (let i = Math.floor(from / DS); i <= to / DS; i++) a[at(i)] = Math.max(a[at(i)], v); };
for (const c of CORNERS) { const inn = c.dir > 0 ? 'R' : 'L', out = c.dir > 0 ? 'L' : 'R', slow = c.r < 90;
  mark(S['kerb' + inn], c.a + (c.b - c.a) * .18, c.b - (c.b - c.a) * .12, 1.4); mark(S['kerb' + out], c.b - 6, c.b + 44, 1.4); mark(S['kerb' + out], c.a - 34, c.a + 2, 1.1);
  mark(S['run' + inn], c.a - 10, c.b + 12, 3); mark(S['run' + out], c.a - 30, c.b + 70, slow ? 11 : 6); mark(S['grav' + out], c.a - 8, c.b + 40, 1);
  mark(S['off' + out], c.a - 25, c.b + 55, HALF + (slow ? 38 : 30)); mark(S['off' + inn], c.a, c.b, HALF + 11); }
// The pit side of the main straight is all tarmac. Pit lane: entry after the last corner, exit before the first
export const PIT = { wallA: START - 330, wallB: START + 150, wallL: HALF + 7, wallT: .7, laneIn: HALF + 9.2, laneMid: HALF + 18, laneOut: HALF + 27, boxA: START - 300, boxB: START + 110, box: START - 300 + 410 * 10.5 / 22 };
for (let i = 0; i < N; i++) { const s = i * DS; if (s > 60 && s < START + 330) { const w = ease((s - 60) / 200) * ease((START + 330 - s) / 150); S.offR[i] = HALF + 9 + (PIT.laneOut - HALF - 9) * w; S.runR[i] = Math.max(S.runR[i], S.offR[i] - HALF); S.gravR[i] = 0; } }
function blur(k, r) { S[k] = smooth(S[k], r, 2); } for (const k of ['runL', 'runR', 'gravL', 'gravR']) blur(k, 4); for (const k of ['kerbL', 'kerbR']) blur(k, 1); blur('offL', 9); blur('offR', 9);
// Never let a barrier reach into another part of the circuit, or fold over itself inside a tight bend
export function nearestAny(x, z) { let b = 1e9, j = 0; for (let i = 0; i < N; i++) { const d = (X[i] - x) ** 2 + (Z[i] - z) ** 2; if (d < b) { b = d; j = i; } } return [Math.sqrt(b), j]; }
for (const [k, m] of [['offL', -1], ['offR', 1]]) { const o = S[k], lim = new Float64Array(N);
  for (let i = 0; i < N; i++) { let d = HALF + 2; for (; d < o[i] + 6; d += 1) if (nearestAny(X[i] - TZ[i] * d * m, Z[i] + TX[i] * d * m)[0] < d - .6) break; lim[i] = Math.max(HALF + 2.5, Math.min(o[i], d >= o[i] + 6 ? o[i] : d * .8 - 1)); }
  const mn = lim.map((_, i) => { let v = 1e9; for (let q = -4; q <= 4; q++) v = Math.min(v, lim[at(i + q)]); return v; }); S[k] = smooth(mn, 3, 2); }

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
  for (let i = 0; i < N * 2; i++) { const a = at(i), b = at(i + 1), v = V[a], open = inZone(a * DS); V[b] = Math.min(V[b], Math.sqrt(Math.max(1, v * v + 2 * dl[a] * (Math.min(push(v), grip(v) * k * left(v, a)) - (open ? CAR.dragOpen : CAR.drag) * v * v - CAR.roll)))); }
  let T = 0; for (let i = 0; i < N; i++) T += dl[i] / ((V[i] + V[at(i + 1)]) / 2); return { V, T }; }
export const IDEAL = profile(1);

// Find where a car is, searching outward from where it was
export function locate(x, z, near) { let j = near ?? nearestAny(x, z)[1], b = 1e9; if (near !== undefined) { const j0 = j; for (let q = -25; q <= 25; q++) { const i = at(j0 + q), d = (X[i] - x) ** 2 + (Z[i] - z) ** 2; if (d < b) { b = d; j = i; } } }
  const dx = x - X[j], dz = z - Z[j], along = dx * TX[j] + dz * TZ[j], lat = -dx * TZ[j] + dz * TX[j]; return { i: j, s: ((j * DS + along) % LENGTH + LENGTH) % LENGTH, lat }; }
export const place = (s, lat = 0) => { const f = ((s % LENGTH) + LENGTH) % LENGTH / DS, i = Math.floor(f) % N, j = at(i + 1), t = f - Math.floor(f), m = a => a[i] + (a[j] - a[i]) * t, tx = m(TX), tz = m(TZ), l = Math.hypot(tx, tz); return { x: m(X) - tz / l * lat, z: m(Z) + tx / l * lat, tx: tx / l, tz: tz / l, i }; };
export const pick = (a, s) => { const f = ((s % LENGTH) + LENGTH) % LENGTH / DS, i = Math.floor(f) % N, t = f - Math.floor(f); return a[i] + (a[at(i + 1)] - a[i]) * t; };
export const slot = n => ({ s: START - 9 - n * 8, lat: n % 2 ? 3.1 : -3.1 }); // grid places, 8 m apart
export const SECTORS = [START, START + LENGTH * .33, START + LENGTH * .68].map(s => s % LENGTH);
