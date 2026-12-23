// Tyres, race strategy and the pit lane. No drawing here, so it can be tested alone.
import * as K from './circuit.js?v=83c99902';
import { PIT as RULE } from './rules.js?v=83c99902';
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = t => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };

// ---- tyres. Each type lasts a set number of laps, worked out from the race distance and the driver's tyre care (a rating from 60 to 99).
// grip: against a normal tyre. life: share of a full race, or of a short sprint, for an average driver
export const TYRES = { S: { name: 'Soft', col: '#ff3a34', grip: 1.035, life: .36, sprint: 1.0, warm: 900 }, M: { name: 'Medium', col: '#ffd21f', grip: 1.016, life: .56, sprint: 1.4, warm: 1300 }, H: { name: 'Hard', col: '#f3f5f6', grip: 1.0, life: .74, sprint: 2, warm: 1800 } };
export const twoTypes = laps => laps >= 5; // a full race is longer than any tyre lasts, so it needs a stop; a sprint does not
export const careOf = skill => clamp(1 + (skill - 82) * .011, .78, 1.2);
export const lapsOf = (type, laps, skill = 82) => Math.max(1, Math.round(laps * (twoTypes(laps) ? TYRES[type].life : TYRES[type].sprint) * careOf(skill) * 2) / 2); // to the nearest half lap
export const lifeOf = (type, laps, skill) => K.LENGTH * lapsOf(type, laps, skill); // metres
// grip left at a given wear: a small steady loss while it lasts, then it falls away quickly, and at 1.3 lives the tyre is finished
export const gripAt = (type, wear, heat = 1) => TYRES[type].grip - .036 * Math.min(wear, 1) - .30 * clamp((wear - 1) / .3) - (wear > 1.3 ? .10 : 0) - .045 * (1 - heat);
export function fit(c, type, laps, heat = .9) { c.tyre = { type, laps: lapsOf(type, laps, c.tyreSkill), life: lifeOf(type, laps, c.tyreSkill), wear: [0, 0, 0, 0], heat, dist: 0 }; c.tf = c.tr = c.tg = gripAt(type, 0, heat); }
export const worn = c => c.tyre ? c.tyre.dist / c.tyre.life : 0;
// called from the physics each step. Only distance counts: the way you drive never shortens the life you were promised
export function wearTyres(c, dt) { const T = c.tyre, ds = Math.abs(c.v) * dt; T.dist += ds; T.heat = Math.min(1, T.heat + ds / TYRES[T.type].warm * (.5 + .5 * Math.min(1, (Math.abs(c.gl) + Math.abs(c.g)) / 3))); T.wear.fill(Math.min(1.4, T.dist / T.life)); c.tf = c.tr = c.tg = gripAt(T.type, T.wear[0], T.heat); }

// ---- strategy: how long the whole race takes on each plan, one lap at a time
export const LOSS = 13; // seconds a stop costs against driving past
const SENS = .40; // share of a lap that 100% more grip would save
export function planTime(laps, start, stops, skill) { let t = 0, type = start, d = 0; const base = K.IDEAL.T * 1.06; for (let n = 1; n <= laps; n++) { const w = (d + .5) * K.LENGTH / lifeOf(type, laps, skill); t += base * (1 - SENS * (gripAt(type, w, d ? 1 : .75) - 1)); d++; const s = stops.find(q => q.lap === n); if (s) { t += LOSS; type = s.type; d = 0; } } return t; }
export function plans(laps, skill) { const out = []; if (!twoTypes(laps)) { for (const s in TYRES) out.push({ start: s, stops: [], t: planTime(laps, s, [], skill) }); }
  else for (const a in TYRES) for (const b in TYRES) { if (a === b) continue; let best = null; for (let n = 1; n < laps; n++) { const p = { start: a, stops: [{ lap: n, type: b }] }; p.t = planTime(laps, p.start, p.stops, skill); if (!best || p.t < best.t) best = p; } out.push(best); }
  return out.sort((p, q) => p.t - q.t); }
// the quickest plan for each starting tyre
export const choices = (laps, skill) => ['S', 'M', 'H'].map(k => plans(laps, skill).find(p => p.start === k)).sort((a, b) => a.t - b.t);
export function rivalPlan(laps, rnd, skill) { const all = plans(laps, skill), pool = all.filter(p => p.t < all[0].t + (twoTypes(laps) ? 9 : 4)), p = pool[Math.floor(rnd() ** 1.4 * pool.length)] || all[0]; return { start: p.start, stops: p.stops.map(s => ({ lap: clamp(s.lap + (laps > 7 ? Math.round((rnd() - .5) * 2.6) : 0), 1, laps - 1), type: s.type })) }; }

// ---- the pit lane. From the entry to the exit the car follows the lane by itself, held at the speed limit, as in most racing games
const P = K.PIT, FAST = K.HALF + 13.6, BOX = K.HALF + 21.3, LIMIT = RULE.limit / 3.6 - .15; export const IN = P.wallA - 150, IN2 = P.wallA - 6, OUT = P.wallB + 8, OUT2 = P.wallB + 150, BAY = (P.boxB - P.boxA) / 22;
const SAFE = K.profile(.74).V;
export const bay = k => P.boxA + (k + .5) * BAY, pitOrder = (keys, team) => { const r = keys.filter(k => k !== team); r.splice(5, 0, team); return r; }; // every team has two boxes side by side, yours in the middle of the lane
export const laneLat = (s, box) => s < P.wallA ? FAST : s > OUT ? FAST + (4.4 - FAST) * ease((s - OUT) / (OUT2 - OUT)) : box === undefined ? FAST : FAST + (BOX - FAST) * ease((s - box + 27) / 21) * (1 - ease((s - box - 5) / 21));
// The parts of a wheel change, as shares of its length: old wheel off, new one arriving, new one home, nut tight, car dropped
export const STOP = { off: .20, on: .42, home: .57, tight: .80, drop: .93 };
export const FIX = { fw: 3.4, rw: 4.2, sus: 3.0 }; // seconds each repair takes, done while the wheels are changed
export function makePit(c, box = P.box, rnd = Math.random) { const p = { on: false, call: false, next: 'H', box, phase: '', t: 0, need: 0, stops: 0, last: 0, laps: 5, quick: 0, lat0: 0, s0: 0, yaw0: 0, fixes: [], jobs: {}, hurt: {}, base: 2.2, slow: -1, slowBy: 0, bent: 0, spare: null };
  const lat = s => { const L = laneLat(s, p.box), k = ease((s - p.s0) / (p.s1 - p.s0)); return p.lat0 + (L - p.lat0) * k; };
  p.wants = () => { if (p.on || c.wreck || c.stalled || c.lost.length > 2) return false; if (p.call && c.s >= IN && c.s < IN + 45 && Math.abs(c.lat) < K.HALF + 4 && c.v > 3) return true; return c.lat > P.wallL + .4 && c.s > P.wallA + 4 && c.s < p.box - 32; };
  p.begin = () => { p.on = true; p.phase = 'in'; p.t = 0; p.spent = 0; p.s0 = c.s; p.s1 = Math.max(IN2, c.s + 34); p.lat0 = c.lat; const q = K.place(c.s); p.yaw0 = Math.atan2(Math.sin(c.yaw - Math.atan2(q.tz, q.tx)), Math.cos(c.yaw - Math.atan2(q.tz, q.tx))); };
  p.step = dt => { const v0 = c.v; let to; p.t += dt; p.spent += dt; if (p.phase === 'in') { to = c.s < P.wallA ? Math.sqrt(LIMIT * LIMIT + 2 * 31 * (P.wallA - c.s)) : LIMIT; const left = p.box - c.s; to = Math.min(to, Math.sqrt(Math.max(0, 2 * 15 * left)) + .06); if (left < .02 || left <= c.v * dt) { c.v = 0; p.phase = 'stop'; p.t = 0; p.fixes = []; p.jobs = {}; p.hurt = { ...c.dmg }; p.base = Math.max(1.75, 1.95 + rnd() ** 2 * .35 - p.quick); p.slow = -1; p.slowBy = 0; if (rnd() < .10 - p.quick * .08) { p.slow = Math.floor(rnd() * 4); p.slowBy = .4 + rnd() ** 2 * 1.2; }
      p.bent = c.lost.length ? c.lost[0] : c.dmg.w.indexOf(Math.max(...c.dmg.w)); for (const [k, bad] of [['fw', c.dmg.fw > .12], ['rw', c.dmg.rw > .2], ['sus', c.lost.length > 0 || c.dmg.w[p.bent] > .3]]) if (bad) { p.fixes.push(k); p.jobs[k] = FIX[k] * (1 - p.quick * .25) * (k === 'sus' && c.lost.length ? 1.5 : 1); } p.need = Math.max(p.base + p.slowBy, ...Object.values(p.jobs).map(t => t + .25)); } }
    if (p.phase === 'stop') { c.v = c.u = c.w = 0; c.thr = 0; c.brk = 1; c.rpm = .3; c.gear = 1; c.g *= .9; c.gl *= .9; c.delta *= .9; c.steer = c.delta / .3; if (p.t > p.base * STOP.home && !p.done) { p.done = true; p.old = c.tyre?.type; fit(c, p.next, p.laps, .55); } for (const f of p.fixes) if (p.t > p.jobs[f] * .8 && !p.mended?.includes(f)) { (p.mended ??= []).push(f); const none = p.spare && f !== 'sus' && p.spare[f] <= 0; if (p.spare && f !== 'sus' && !none) p.spare[f]--; if (f === 'sus') { c.dmg.w = [0, 0, 0, 0]; c.lost.length = 0; } else c.dmg[f] = none ? Math.min(c.dmg[f], .35) * .5 : 0; p.onfix?.(f, none); } if (p.t >= p.need) { p.phase = 'out'; p.last = p.t; p.t = 0; p.stops++; p.call = false; p.done = false; p.mended = null; } return; }
    if (p.phase === 'out') to = c.s < P.wallB ? LIMIT : SAFE[c.i]; const up = Math.min(K.push(c.v) * (c.tune || 1) * 1.25, 17), dv = clamp(to - c.v, -33 * dt, up * dt); c.v = Math.max(0, c.v + dv); const a = dv / dt; c.thr = a > .5 ? clamp(a / 9) : a > -1 ? .15 : 0; c.brk = a < -2 ? clamp(-a / 30) : 0;
    const s = c.s + c.v * dt, l0 = lat(s), l1 = lat(s + 2), q = K.place(s, l0), k = Math.atan2(l1 - l0, 2) + p.yaw0 * Math.exp(-p.spent * 5), yaw = Math.atan2(q.tz, q.tx) + k; c.w = Math.atan2(Math.sin(yaw - c.yaw), Math.cos(yaw - c.yaw)) / dt; c.yaw = yaw; c.x = q.x; c.z = q.z; c.i = q.i; c.s = ((s % K.LENGTH) + K.LENGTH) % K.LENGTH; c.lat = l0; c.u = 0; c.off = false;
    c.delta += (clamp(Math.atan(3.4 * c.w / Math.max(4, c.v)), -.3, .3) - c.delta) * Math.min(1, dt * 10); c.steer = clamp(c.delta / .3, -1, 1); c.surface = 'road'; c.wheels = ['road', 'road', 'road', 'road']; c.slip = c.slipF = c.hit = c.tc = c.abs = c.esc = c.spin = c.lock = 0; c.wings = 0; c.open = c.boost = false; const e = 1 - Math.exp(-dt * 11); c.g += (clamp((c.v - v0) / dt / 9.81, -5, 2) - c.g) * e; c.gl += (clamp(c.v * c.w / 9.81, -2, 2) - c.gl) * e;
    const UP = [0, 26, 36, 46, 56, 66.5, 77, 87]; c.up = Math.max(0, c.up - dt * 7); c.down = Math.max(0, c.down - dt * 7); while (c.gear < 8 && c.v > UP[c.gear]) c.gear++; while (c.gear > 1 && c.v < UP[c.gear - 1] * .88) c.gear--; c.rpm = clamp((c.v - (c.gear > 1 ? UP[c.gear - 1] * .62 : 0)) / ((UP[c.gear] ?? 100) - (c.gear > 1 ? UP[c.gear - 1] * .62 : 0)), .12, 1); if (c.tyre) wearTyres(c, dt);
    if (p.phase === 'out' && c.s >= OUT2 && c.s < OUT2 + 200) { p.on = false; p.phase = ''; c.w = 0; c.ghost = 1.4; } };
  p.leave = () => { const s = p.box; c.put(s, laneLat(s, p.box)); p.on = true; p.phase = 'out'; p.t = 0; p.spent = 9; p.s0 = s - 60; p.s1 = s - 30; p.lat0 = c.lat; p.yaw0 = 0; p.call = p.done = false; p.mended = null; }; // out of the garage
  p.jack = () => p.phase === 'stop' ? Math.min(1, p.t / .22) * clamp((p.need - .05 - p.t) / .16) : 0; p.wheel = j => { const u = p.phase === 'stop' ? p.t / p.base : p.phase === 'out' ? (p.last + p.t) / p.base : 9, lag = [0, .015, .03, .02][j], late = p.slow === j ? p.slowBy / p.base : 0; return late && u > STOP.home ? Math.max(STOP.home, u - lag - late) : u - lag; }; // how far one corner has got
  p.bare = j => { const k = p.wheel(j); return p.phase === 'stop' && k > STOP.off && k < STOP.home; }; p.reset = () => { p.on = p.call = p.done = false; p.phase = ''; p.stops = 0; p.mended = null; }; return p; }
