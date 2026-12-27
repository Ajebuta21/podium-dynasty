// The car on the road: tyre grip with downforce, weight on two axles, kerbs, grass, gravel, walls and damage.
// Also the computer driver, and the timing and track-limit rules. No drawing here, so it can be tested alone.
import * as K from './circuit.js?v=096ac417';
import { TRACK_LIMITS, JUMP_START, KIND } from './rules.js?v=096ac417';
import { wearTyres } from './pit.js?v=096ac417';
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), sgn = Math.sign;
const FRONT = 1.72, REAR = 1.68, BASE = FRONT + REAR, WIDE = .98; // axle distances and half width of the car
const UP = [0, 26, 36, 46, 56, 66.5, 77, 87];
export const SURFACE = { road: [1, 0], kerb: [.97, .2], tarmac: [.97, .1], grass: [.74, .9, .034], gravel: [.64, 1.4, .095] }; // grip share, extra drag (m/s²), extra drag for each m/s of speed
export const AIDS = { // what each driving level switches on. tc traction control, abs, stab stability, steer steering help, brake braking help, line 0 off 1 corners 2 full
  Easy: { tc: 2, abs: 1, stab: 2, steer: 2, brake: 2, line: 2, gears: 1 }, Normal: { tc: 2, abs: 1, stab: 1, steer: 1, brake: 1, line: 2, gears: 1 }, Expert: { tc: 1, abs: 1, stab: .4, steer: .5, brake: 0, line: 2, gears: 1 }, Pro: { tc: 0, abs: 0, stab: 0, steer: 0, brake: 0, line: 0, gears: 1 } };
const IZ = 1.75; // turning inertia per kilo, m²
const EDGE = [[2.62, .88, 'fw'], [2.0, .98, 0], [-1.98, .98, 2], [-2.55, .52, 'rw']]; // the parts of the car that touch a wall first
export const soft = (i, side) => { const k = side > 0 ? 'R' : 'L'; return K.S['grav' + k][i] > .5 && K.S['off' + k][i] > K.HALF + 14; }; // tyre wall rather than steel

// Turns keys, a thumb, a tilted phone or a stick into a steering position. sens 1 is normal; higher moves the wheel faster
export function makeWheel() { let x = 0; return (dt, key, analog, V, sens = 1) => {
  if (analog !== null && !key) { x += clamp(analog - x, -14 * dt, 14 * dt); return x; }
  const calm = clamp(1.12 - V / 190, .62, 1), rate = key === 0 ? 7.5 : sgn(key) !== sgn(x) && Math.abs(x) > .02 ? 14 : (6.8 - 3 * Math.abs(x)) * calm * sens; x += clamp(key - x, -rate * dt, rate * dt); return x; }; }

export const BENT = .4, OFF = [.6, .7]; // from here on half the front wing is gone, and from here on the whole front or rear wing
export function makeCar(s = K.slot(0).s, lat = K.slot(0).lat) {
  const fresh = () => ({ fw: 0, rw: 0, floor: 0, eng: 0, w: [0, 0, 0, 0] });
  const c = { v: 0, u: 0, w: 0, yaw: 0, x: 0, z: 0, thr: 0, brk: 0, thrT: 0, brkT: 0, delta: 0, steer: 0, wings: 0, open: false, gear: 1, up: 0, down: 0, cut: 0, rpm: 0, g: 0, gl: 0, soc: .8, kw: 0, boost: false, ot: 0, over: false, hot: false, surface: 'road', wheels: ['road', 'road', 'road', 'road'], slip: 0, slipF: 0, dmg: fresh(), lost: [], flat: -1, blow: false, hit: 0, contact: null, tc: 0, abs: 0, esc: 0, spin: 0, wreck: null, crash: null, frail: 1, nose: 1, fws: 1, tow: 0, tune: 1, base: 1, craft: 1, rainy: 0, tyre: null, tf: 1, tr: 1, tg: 1, aero: 1, i: 0, s: 0, lat: 0, off: false, get wing() { return c.dmg.fw; } };
  // v forward speed, u sideways speed (right +), w turning speed (right +)
  c.put = (s, lat = 0) => { const p = K.place(s, lat); Object.assign(c, { v: 0, u: 0, w: 0, yaw: Math.atan2(p.tz, p.tx), x: p.x, z: p.z, i: p.i, thr: 0, brk: 0, thrT: 0, brkT: 0, delta: 0, gear: 1, slip: 0, hit: 0, boost: false, ot: 0, over: false, hot: false, open: false, wings: 0, g: 0, gl: 0, kw: 0, wreck: null, crash: null, contact: null, spin: 0, tc: 0, abs: 0, esc: 0 }); where(); };
  c.front = () => c.dmg.fw > OFF[0] ? 3 : c.dmg.fw <= BENT ? 0 : c.fws > 0 ? 1 : 2; // what is left of the front wing: 0 all of it, 1 the right end is gone, 2 the left end, 3 nothing
  c.fix = () => { c.dmg = fresh(); c.lost.length = 0; if (c.flat >= 0) { c.flat = -1; if (c.tyre) c.tyre.burst = c.tyre.dist / c.tyre.life + .3; } };
  const where = () => { const L = K.locate(c.x, c.z, c.i); c.i = L.i; c.s = L.s; c.lat = L.lat; };
  const surf = (x, z) => { const L = K.locate(x, z, c.i), a = Math.abs(L.lat), k = L.lat > 0 ? 'R' : 'L'; if (a < K.HALF) return 'road'; const d = a - K.HALF, i = L.i; if (d < K.S['kerb' + k][i]) return 'kerb'; if (d < K.S['run' + k][i]) return 'tarmac'; return K.S['grav' + k][i] > .5 ? 'gravel' : 'grass'; };
  const hurt = (zone, side, j) => { const D = c.dmg; j *= c.frail; if (!j) return; if (zone === 'fw') { if (D.fw < BENT) c.fws = side; D.fw = clamp(D.fw + Math.max(0, j * c.nose - 1.6) * .11); hurt(0, side, j * .62); return; } if (zone === 'rw') { D.rw = clamp(D.rw + Math.max(0, j - 3) * .08); D.eng = clamp(D.eng + Math.max(0, j - 5) * .045); hurt(2, side, j * .5); return; }
    const q = zone + (side > 0 ? 1 : 0); D.w[q] = clamp(D.w[q] + Math.max(0, j - 3.2) * .1); D.floor = clamp(D.floor + Math.max(0, j - 4) * .045); if (zone === 2) D.eng = clamp(D.eng + Math.max(0, j - 8) * .025); if (D.w[q] >= 1 && !c.lost.includes(q)) c.lost.push(q); };

  // One hit against a wall: push back, scrub along it, and turn the car about the corner that touched
  const strike = (px, pz, nx, nz, zone, side, tyre) => { const f = Math.cos(c.yaw), q = Math.sin(c.yaw); let vx = f * c.v - q * c.u, vz = q * c.v + f * c.u; const rx = px - c.x, rz = pz - c.z, vn = (vx - c.w * rz) * nx + (vz + c.w * rx) * nz; if (vn <= 0) return 0;
    const e = tyre ? .06 : vn > 12 ? .12 : .24, mu = tyre ? .7 : .32, rn = rx * nz - rz * nx, jn = -(1 + e) * vn / (1 + rn * rn / IZ), tx = -nz, tz = nx, vt = (vx - c.w * rz) * tx + (vz + c.w * rx) * tz, rt = rx * tz - rz * tx, jt = clamp(-vt / (1 + rt * rt / IZ), mu * jn, -mu * jn);
    const jx = nx * jn + tx * jt, jz = nz * jn + tz * jt; vx += jx; vz += jz; c.w = clamp(c.w + (rx * jz - rz * jx) / IZ, -11, 11); c.v = vx * f + vz * q; c.u = -vx * q + vz * f; const j = Math.hypot(jx, jz); hurt(zone, side, -jn); c.hit = Math.max(c.hit, -jn); c.contact = { x: px, z: pz, nx, nz, j, tyre, slide: Math.abs(vt) }; return -jn; };
  const walls = () => { c.hit = 0; let deep = 0, dx = 0, dz = 0, hard = 0, hn = null; const f = Math.cos(c.yaw), q = Math.sin(c.yaw), near = Math.min(K.S.offL[c.i], K.S.offR[c.i]) - Math.abs(c.lat) < 12 || (c.s > K.PIT.wallA - 8 && c.s < K.PIT.wallB + 8); if (!near) return;
    for (const [ax, az, zone] of EDGE) for (const m of [-1, 1]) { if (zone === 'fw' && c.dmg.fw >= 1) continue; const px = c.x + f * ax - q * az * m, pz = c.z + q * ax + f * az * m, L = K.locate(px, pz, c.i), sd = Math.sign(L.lat) || 1; let over = Math.abs(L.lat) - K.pick(sd > 0 ? K.S.offR : K.S.offL, L.s) + .05, nx = -K.C.TZ[L.i] * sd, nz = K.C.TX[L.i] * sd, tyre = soft(L.i, sd);
      if (L.s > K.PIT.wallA && L.s < K.PIT.wallB && Math.abs(L.lat - K.PIT.wallL) < .75) { const from = c.lat < K.PIT.wallL ? 1 : -1; over = .75 - from * (K.PIT.wallL - L.lat); if (over > .75 + .75) over = .75; nx = -K.C.TZ[L.i] * from; nz = K.C.TX[L.i] * from; tyre = false; over = Math.max(0, .4 + from * (L.lat - K.PIT.wallL)); }
      if (over <= 0) continue; if (over > deep) { deep = over; dx = nx; dz = nz; } const j = strike(px, pz, nx, nz, zone, m, tyre); if (j > hard) { hard = j; hn = [nx, nz, tyre]; } }
    if (deep) { c.x -= dx * deep; c.z -= dz * deep; where(); }
    if (hard > 2.5) c.crash = { j: Math.max(hard, c.crash?.j || 0), g: Math.max(hard / .9, c.crash?.g || 0) };
    if (hard > 17) tumble(hn, hard); };
  // A big one leaves the ground: from here the car is a free solid body until it comes to rest
  const tumble = (n, j) => { const f = Math.cos(c.yaw), q = Math.sin(c.yaw), side = n[0] * -q + n[1] * f, ahead = n[0] * f + n[1] * q, k = n[2] ? 1.25 : 1; const h = K.height(c.x, c.z, c.i);
    c.wreck = body({ p: [c.x, h + .32, c.z], v: [f * c.v - q * c.u, Math.min(5.2, j * .105 * k), q * c.v + f * c.u], q: [0, Math.sin(-c.yaw / 2), 0, Math.cos(-c.yaw / 2)], w: [0, -c.w, 0] }); const roll = clamp(side * j * .11 * k, -6, 6), pitch = clamp(-ahead * j * .05 * k, -2.6, 2.6); c.wreck.w[0] += f * roll - q * pitch; c.wreck.w[2] += q * roll + f * pitch; c.wreck.t = 0; };
  c.launch = tumble;
  // a push from another car at a point on the ground plane. jx, jz: change of speed it gives; n points at the other car
  c.knock = (px, pz, jx, jz, nx, nz, j, slide) => { if (c.wreck) { c.wreck.v[0] += jx; c.wreck.v[2] += jz; return; } const f = Math.cos(c.yaw), q = Math.sin(c.yaw), rx = px - c.x, rz = pz - c.z, vx = f * c.v - q * c.u + jx, vz = q * c.v + f * c.u + jz; c.w = clamp(c.w + (rx * jz - rz * jx) / IZ, -7, 7); c.v = vx * f + vz * q; c.u = -vx * q + vz * f;
    const lx = rx * f + rz * q, ly = -rx * q + rz * f; hurt(lx > 1.95 ? 'fw' : lx < -2.1 ? 'rw' : lx > 0 ? 0 : 2, sgn(ly) || 1, j * .85); c.hit = Math.max(c.hit, j); c.contact = { x: px, z: pz, nx, nz, j, tyre: false, slide }; if (j > 2.5) c.crash = { j: Math.max(j, c.crash?.j || 0), g: Math.max(j / .9, c.crash?.g || 0) }; if (j > 15) tumble([nx, nz, false], j * 1.15); };
  c.shift = (dx, dz) => { if (c.wreck) { c.wreck.p[0] += dx; c.wreck.p[2] += dz; } c.x += dx; c.z += dz; where(); };

  c.step = (dt, hand) => { // hand: { gas, brake 0..1, steer -1..1 or delta in radians, add extra angle, wings, boost, aids }
    if (c.wreck) { const o = c.wreck; o.step(dt, c); const X = o.axis(0); c.x = o.p[0]; c.z = o.p[2]; c.yaw = Math.atan2(X[2], X[0]); c.v = o.v[0] * X[0] + o.v[2] * X[2]; c.u = -o.v[0] * X[2] + o.v[2] * X[0]; c.w = -o.w[1]; c.thr = c.brk = c.wings = 0; c.boost = c.open = false; c.off = true; c.slip = c.slipF = 0; c.g *= .95; c.gl *= .95; where(); c.hit = o.hit; if (o.hit > 3) { c.crash.j = Math.max(c.crash.j, o.hit); }
      if (o.rest) { if (o.axis(1)[1] > .9 && !c.lost.length) { c.wreck = null; c.v = c.u = c.w = 0; c.stalled = true; } } return c; }
    const A = hand.aids || AIDS.Normal, go = (x, t, on, off) => x + clamp(t - x, -off * dt, on * dt), k = 1 - Math.exp(-dt * 40), V = Math.abs(c.v), bite = 1 + (hand.bite || 0) * (.55 + .45 * clamp(1.4 - V / 60)), D = c.dmg;
    c.brkT = go(c.brkT, hand.brake || 0, 18, 12); c.thrT = go(c.thrT, c.brkT > .15 ? 0 : hand.gas || 0, 5, 10); c.brk += (c.brkT - c.brk) * k; c.thr += (c.thrT - c.thr) * k;
    const mayOpen = K.inZone(c.s) && c.brk < .05 && c.thr > .5 && Math.abs(c.delta) < .05 && V > 28; c.open = hand.wings !== false && mayOpen; c.wings = go(c.wings, c.open ? 1 : 0, 3.2, 6);
    const F = Math.cos(c.yaw), Q = Math.sin(c.yaw);
    for (let j = 0; j < 4; j++) { const fx = j < 2 ? FRONT : -REAR, sx = j % 2 ? .8 : -.8; c.wheels[j] = surf(c.x + F * fx - Q * sx, c.z + Q * fx + F * sx); }
    const mu = j => SURFACE[c.wheels[j]][0] * (c.lost.includes(j) ? .25 : (1 - .32 * D.w[j]) * (c.flat === j ? .46 : 1)), gf = (mu(0) + mu(1)) / 2, gr = (mu(2) + mu(3)) / 2, rough = c.wheels.reduce((a, w, j) => a + SURFACE[w][1] + (SURFACE[w][2] || 0) * V + (c.lost.includes(j) ? 14 : c.flat === j ? 4 + V * .13 : 0), 0) / 4; if (c.flat >= 0 && V > 48) D.floor = Math.min(.7, D.floor + dt * .022 * c.frail); // a loose carcass beats the floor to pieces if you do not slow down
      c.surface = c.wheels[2];
    const G = K.grip(V, c.wings) * (hand.grip || 1) * c.aero, aero = V * V / (V * V + 1600), Gf = G * gf * c.tf * (1 - .05 * c.tow * aero / c.craft) * (1 - D.fw * (.08 + .34 * aero) - D.floor * .16 * aero), Gr = G * gr * c.tr * 1.10 * (1 - D.rw * (.06 + .34 * aero) - D.floor * .22 * aero); // wings and floor work with the air, so losing them hurts most in fast corners
    // steering: a person asks for a share of what the tyres can use at this speed, the computer asks for an angle. A bent arm pulls to its own side
    const pull = ((D.w[1] - D.w[0]) * .022 + (D.w[3] - D.w[2]) * .010 + (c.flat < 0 ? 0 : (c.flat % 2 ? 1 : -1) * (c.flat < 2 ? .020 : .009))) * clamp(V / 15) * clamp(1.25 - V / 110, .5, 1), turn = hand.delta !== undefined ? hand.delta : (() => { const vs = Math.max(V, 3), top = Math.min(1.08 * Math.min(Gf, Gr) / vs, vs * Math.tan(.36) / BASE), w = clamp((hand.steer || 0) * top + vs * Math.tan(hand.add || 0) / BASE, -top, top); return Math.atan(BASE * w / vs) + (A.stab ? .11 : .05) * (w - c.w * (sgn(c.v) || 1)) * clamp(V / 8); })();
    // a person asks for a rate of turn, and the front wheels go wherever they must to give it: quick to answer, and straight again on release
    const want = clamp(turn + pull, -.38, .38); c.delta += clamp(want - c.delta, -dt * 3.2, dt * 3.2); c.steer = clamp(c.delta / .30, -1, 1);
    // pedals. Traction control and the anti-lock brakes leave the tyres enough grip to hold the corner being asked for
    c.cut = Math.max(0, c.cut - dt); const boost = hand.boost && (c.soc > .06 || c.ot > 0) && c.thr > .5 && V > 20; c.boost = !!boost; c.over = !!boost && c.ot > 0;
    // electric power fades above 290 km/h. In Overtake Mode it stays whole up to 337, and its own extra energy is used first
    const elec = boost ? clamp(c.over ? (355 - V * 3.6) / 18 : (355 - V * 3.6) / 65) : 0;
    const bend = Math.max(Math.abs(c.w * c.v), Math.abs(Math.tan(c.delta) / BASE * V * V)), used = g => Math.min(.985, bend / Math.max(1, g)), room = g => Math.sqrt(1 - used(g) ** 2);
    const ask = c.thr * (c.cut ? .35 : 1) * Math.min(K.push(V) * c.tune * (1 - .5 * D.eng) * (1 + (c.over ? .2 : .14) * elec), Gr * 1.05), tcMax = A.tc > 1 ? Gr * Math.max(.10, room(Gr)) * .86 : A.tc > 0 ? Gr * Math.max(.3, room(Gr)) * .95 : 1e9, drive = Math.min(ask, tcMax); c.tc = ask > tcMax * 1.04 && V > 3 ? 1 : 0; c.spin = A.tc ? 0 : clamp((ask / Math.max(1, Gr) - .75) * 3);
    const slope = (K.height(c.x + F * 2, c.z + Q * 2, c.i) - K.height(c.x - F * 2, c.z - Q * 2, c.i)) / 4, Gb = G * (gf * c.tf + gr * c.tr) / 2, askB = c.brk * Gb * K.CAR.brake * bite * (A.abs ? 1 : 1.12), absMax = A.abs ? Gb * Math.max(.45, Math.sqrt(1 - .8 * used(Gb) ** 2)) * bite : 1e9, brake = Math.min(askB, absMax), lockF = !A.abs && c.brk > .93 && V > 4; c.abs = askB > absMax * 1.03 && V > 4 ? 1 : 0; c.lock = lockF ? 1 : 0;
    const dir = sgn(c.v) || 1, drag = (K.CAR.drag + (K.CAR.dragOpen - K.CAR.drag) * c.wings) * V * V * (1 + .14 * D.floor + .06 * D.fw - .16 * D.rw) * (1 - .30 * c.tow * c.craft) + (V > .2 ? K.CAR.roll + rough * Math.min(1, V / 8) + (1 - c.thr) * Math.min(1.8, V * .12) : 0);
    let rev = 0; if (hand.reverse && c.v < 1) rev = -3.2; const ax = drive + rev - (V > .05 ? dir * (brake * (lockF ? .8 : 1) + drag) : 0) - slope * 9.81 * (V > .3 ? 1 : 0);
    // tyres: each axle slides a little to make sideways force, and has less to give while braking or accelerating
    const share = (use, G) => Math.sqrt(Math.max(.12, 1 - (use / Math.max(1, G)) ** 2 * .92)), curve = a => Math.sin(1.42 * Math.atan(11.5 * a)), sf = lockF ? .35 : Math.max(A.stab >= 2 ? .84 : A.stab >= 1 ? .72 : .5 * A.abs, share(brake / bite, Gf)), sr = share(Math.max(brake / bite * .72, drive), Gr);
    const n = 4, h = dt / n; let ay = 0, af = 0, ar = 0; const v0 = c.v; c.esc = 0;
    for (let j = 0; j < n; j++) { const vv = Math.max(Math.abs(c.v), 3); af = Math.atan2(c.u + c.w * FRONT, vv) - c.delta * dir; ar = Math.atan2(c.u - c.w * REAR, vv);
      const Ff = -Gf * sf * curve(af) * REAR / BASE, Fr = -Gr * sr * curve(ar) * FRONT / BASE; ay = Ff * Math.cos(c.delta) + Fr;
      c.w += (Ff * FRONT - Fr * REAR) / IZ * h; c.u += (ay - c.w * c.v) * h; c.v += (ax + c.w * c.u - Math.abs(Ff * Math.sin(c.delta))) * h;
      if (A.stab && c.v > 5) { const lim = Math.min(Gf, Gr) / c.v, wt = clamp(c.v * Math.tan(c.delta) / BASE, -lim, lim), beta = Math.atan2(c.u, c.v), late = clamp((Math.abs(ar) - .085) * 9), over = Math.max(late, clamp((Math.abs(c.w) - lim * 1.04) * 2)); if (over > 0) { const r = Math.min(1, A.stab * over * 9 * h); c.w += (wt * .8 + beta * 1.6 - c.w) * r; c.u -= c.u * r * .42; c.v -= c.v * r * .035; if (over > .2) c.esc = 1; } } // stability control: brakes one side to stop a slide growing
      if (Math.abs(c.v) < 6) { const b = 1 - Math.abs(c.v) / 6, z = c.v * Math.tan(c.delta) / BASE; c.w += (z - c.w) * b * Math.min(1, h * 25); c.u += (z * REAR - c.u) * b * Math.min(1, h * 25); } // at walking pace it simply rolls
      c.w -= c.w * h * .8; c.yaw += c.w * h; const f = Math.cos(c.yaw), q = Math.sin(c.yaw); c.x += (f * c.v - q * c.u) * h; c.z += (q * c.v + f * c.u) * h; }
    if (!hand.gas && !rev && Math.abs(c.v) < .4 && (hand.brake || Math.abs(slope) < .2)) c.v = c.u = c.w = 0; if (v0 > 0 && c.v < 0 && !rev && v0 < 3) c.v = 0;
    c.slip = Math.abs(ar) * clamp(V / 12); c.slipF = Math.abs(af) * clamp(V / 12); where();
    if (c.surface === 'gravel' && Math.abs(c.u) > 17) { const m = sgn(c.u), f = Math.cos(c.yaw), q = Math.sin(c.yaw); c.crash = { j: 12, g: 14 }; tumble([-q * m, f * m, true], 26); return c; } // sideways into deep gravel at speed: it digs in and rolls
    walls(); if (c.wreck) return c;
    // gears, battery and what the driver feels
    c.up = Math.max(0, c.up - dt * 5.2); c.down = Math.max(0, c.down - dt * 5.2); if (c.gear < 8 && c.v > UP[c.gear] && c.thr > .3 && !c.cut) { c.gear++; c.up = 1; c.cut = .04; } if (c.gear > 1 && c.v < UP[c.gear - 1] * .88 && !c.cut) { c.gear--; c.down = 1; c.cut = .08; }
    const lo = c.gear > 1 ? UP[c.gear - 1] * .62 : 0, hi = UP[c.gear] ?? 100; c.rpm = V < 1 ? .06 + c.thr * .6 : clamp((c.v - lo) / (hi - lo) + c.spin * c.thr * .15, .1, 1);
    c.kw = V < 1 ? 0 : c.brk > .05 ? -350 * Math.min(1, c.brk * 1.6) : c.thr > .1 ? c.thr * (boost ? Math.max(60, 350 * elec) : V > 80 ? 60 : 230) : -140; const use = c.kw * dt / (c.kw < 0 ? 2500 : 6500 * (c.save || 1)); if (c.over) c.ot = Math.max(0, c.ot - use); else c.soc = clamp(c.soc - use, .05, 1);
    const e = 1 - Math.exp(-dt * 11), acc = (Math.abs(c.v) - Math.abs(v0)) / dt / 9.81; c.g += (clamp(acc, -7, 3) - c.g) * e; c.gl += (clamp(ay / 9.81, -6, 6) - c.gl) * e; c.off = c.wheels.every(w => w !== 'road'); if (c.tyre) wearTyres(c, dt); return c; };
  c.put(s, lat); return c;
}

// A solid body in free flight. Twelve points on the car can touch the ground or a barrier; each touch is an impulse with friction
const PTS = [[2.6, -.22, .85], [2.6, -.22, -.85], [1.72, -.32, .95], [1.72, -.32, -.95], [-1.68, -.32, .95], [-1.68, -.32, -.95], [-2.5, -.05, 0], [-2.5, .62, .5], [-2.5, .62, -.5], [-.35, .72, 0], [.3, .62, .2], [0, -.1, .98], [0, -.1, -.98]], INV = [1 / .5, 1 / 1.8, 1 / 1.7];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export function body(o) { const turn = v => { const [x, y, z, w] = o.q, t = cross([x, y, z], v).map(n => n * 2), u = cross([x, y, z], t); return [v[0] + w * t[0] + u[0], v[1] + w * t[1] + u[1], v[2] + w * t[2] + u[2]]; }; const E = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  o.axis = i => turn(E[i]); o.rest = false; o.hit = 0; o.sparks = []; o.still = 0; o.t = 0; o.air = 0;
  const inv = (v, B) => { const r = [0, 0, 0]; for (let i = 0; i < 3; i++) { const k = dot(v, B[i]) * INV[i]; r[0] += B[i][0] * k; r[1] += B[i][1] * k; r[2] += B[i][2] * k; } return r; };
  const push = (r, n, e, mu, B) => { const at = cross(o.w, r).map((x, i) => x + o.v[i]), vn = dot(at, n); if (vn >= 0) return 0; const rn = cross(r, n), jn = -(1 + e) * vn / (1 + dot(cross(inv(rn, B), r), n)); const t = at.map((x, i) => x - n[i] * vn), tl = Math.hypot(...t); let J = n.map(x => x * jn); if (tl > .01) { const d = t.map(x => x / tl), rt = cross(r, d), jt = Math.min(mu * jn, tl / (1 + dot(cross(inv(rt, B), r), d))); J = J.map((x, i) => x - d[i] * jt); } o.v = o.v.map((x, i) => x + J[i]); const dw = inv(cross(r, J), B); o.w = o.w.map((x, i) => clamp(x + dw[i], -12, 12)); if (tl > 6 && jn > .05) o.sparks.push([o.p[0] + r[0], o.p[1] + r[1], o.p[2] + r[2], tl]); return jn; };
  o.step = (dt, c) => { o.hit = 0; o.sparks.length = 0; o.t += dt; const n = 3, h = dt / n; let near = c.i; for (let k = 0; k < n; k++) { o.v[1] -= 9.81 * h; for (let i = 0; i < 3; i++) o.p[i] += o.v[i] * h; const [x, y, z, w] = o.q, [a, b, d] = o.w, H = h / 2; o.q = [x + H * (a * w + b * z - d * y), y + H * (b * w + d * x - a * z), z + H * (d * w + a * y - b * x), w - H * (a * x + b * y + d * z)]; const l = Math.hypot(...o.q); o.q = o.q.map(v => v / l);
      const B = [o.axis(0), o.axis(1), o.axis(2)]; let lift = 0, wx = 0, wz = 0, wd = 0, down = 0; for (const P of PTS) { const r = turn(P), px = o.p[0] + r[0], py = o.p[1] + r[1], pz = o.p[2] + r[2], g = K.height(px, pz, near) - py; if (g > 0) { down++; lift = Math.max(lift, g); const L = K.locate(px, pz, near), soil = Math.abs(L.lat) > K.HALF + K.S[L.lat > 0 ? 'runR' : 'runL'][L.i]; o.hit = Math.max(o.hit, push(r, [0, 1, 0], soil ? .08 : .18, soil ? .72 : .42, B)); }
        const L = K.locate(px, pz, near), sd = sgn(L.lat) || 1, over = Math.abs(L.lat) - K.pick(sd > 0 ? K.S.offR : K.S.offL, L.s); if (over > 0) { const nn = [K.C.TZ[L.i] * sd, 0, -K.C.TX[L.i] * sd], t = soft(L.i, sd); if (over > wd) { wd = over; wx = nn[0]; wz = nn[2]; } o.hit = Math.max(o.hit, push(r, nn, .1, t ? .6 : .3, B)); } }
      o.p[1] += lift * .6; o.p[0] += wx * wd; o.p[2] += wz * wd; o.air = down ? 0 : o.air + h; const drag = down ? 1.1 : .1; o.w = o.w.map(v => v * (1 - drag * h)); }
    const quiet = Math.hypot(...o.v) < .7 && Math.hypot(...o.w) < .6; o.still = quiet ? o.still + dt : 0; if (o.still > .35 || o.t > 14) { o.rest = true; o.v = [0, 0, 0]; o.w = [0, 0, 0]; } }; return o; }

// The helping hand. Two parts, each as strong as the chosen aids: one turns the car with the road, so your steering chooses where on the road
// you are rather than having to hold every bend; the other slows the car to a speed that fits the bend and the place on the road you are in
const HELP = [[0, 0], [.32, .30], [.62, .66], [1, 1]]; // steering help off, light, medium, strong: share of the bend it takes, share at the edge of the road
export function makeHelper() { const quick = K.profile(.84).V, wide = K.profile(.76, K.BEND, K.C.X, K.C.Z).V; let lane = null, magnet = false, busy = 0, slowing = false, close = 0, foot = 0;
  return (c, p, aids) => { const V = Math.max(1, c.v), P = K.PIT, n = K.N, pit = c.lat > K.HALF + 2 && c.s > P.wallA - 140 && c.s < P.wallB + 120, dirn = Math.cos(c.yaw) * K.C.TX[c.i] + Math.sin(c.yaw) * K.C.TZ[c.i], ok = !pit && dirn > .5 && Math.abs(c.lat) < K.HALF + 30 && c.v > 4; let gas = p.gas, brake = p.brake, add = 0, s = p.steer; const at = m => (c.i + Math.round(m / K.DS)) % n;
    if (!ok) { lane = null; slowing = false; }
    if (ok && aids.steer) { const [mid, rim] = HELP[aids.steer > 1 ? 3 : aids.steer >= 1 ? 2 : 1], j = at(V * .13), psi = Math.atan2(Math.sin(c.yaw) * K.C.TX[c.i] - Math.cos(c.yaw) * K.C.TZ[c.i], dirn), beta = Math.atan2(c.u, Math.max(6, c.v)), side = V * Math.sin(psi) + c.u, k0 = K.BEND[j], bend = k0 / Math.max(.55, 1 - c.lat * k0), rate = clamp(V * .17, 3.2, 9.5), to = K.LINE[j], slope = (K.LINE[at(V * .13 + 9)] - to) / 9;
      let go; if (Math.abs(s) > .05) { go = s * rate; lane = null; } else { if (lane === null) { const rest = c.lat + side * .5; magnet = Math.abs(rest - to) < 1.7; lane = magnet ? rest - to : rest; } if (magnet) lane *= .9975; const aim = clamp(magnet ? to + lane : lane, -K.HALF + 1.3, K.HALF - 1.3); go = clamp((aim - c.lat) * 1.2 + (magnet ? slope * V * .8 : 0), -5, 5); } // let go and it keeps your place on the road; let go on the racing line and it stays on the line
      const inPit = s > .25 && c.s > P.wallA - 200 && c.s < P.wallA + 40, edge = K.HALF - .9, R = (inPit ? 40 : edge) - c.lat, Lf = -edge - c.lat, safe = clamp(go, Lf * 1.7, Math.max(R * 1.7, -9)), soon = Math.max(Math.abs(c.lat + side * .55) - edge + 1.2, 0), share = mid + (rim - mid) * clamp(soon / 1.6);
      const w = V * bend + (clamp(Math.asin(clamp(safe / V, -.5, .5)) - beta, -.5, .5) - psi) * clamp(3.4 + V * .05, 4, 7.5); add = Math.atan(BASE * w * share / V); s *= 1 - share; }
    if (ok && aids.brake) { const full = aids.brake > 1, j = at(V * .15), near = close += (1 - clamp((Math.abs(c.lat - K.LINE[c.i]) - .9) / 2.6) - close) * .025, aimed = p.steer * K.BEND[j] > .0004 ? 1 : 0; busy += (Math.max(aimed, Math.abs(K.BEND[j]) < .002 ? busy : 0) - busy) * .02; const target = Math.min((wide[j] + (quick[j] - wide[j]) * near) * (full ? .93 + .07 * busy : 1.02) * Math.sqrt(Math.min(c.tg * c.aero, 1.06)), p.cap ?? 1e3), over = c.v - target;
      if (full) slowing = over > (slowing ? -.4 : .8); else if (over > Math.max(1.5, target * .05)) slowing = true; else if (over < .3) slowing = false; // some help steps in only once you are too fast, and then finishes the job
      if (slowing) { foot += (clamp((over + .5) * .34) - foot) * .16; brake = Math.max(brake, foot); gas = 0; } else foot = 0; if (!slowing && (full || over > -1)) gas = Math.min(gas, clamp(.45 - over * .3, .2, 1)); }
    const slide = Math.atan2(c.u, Math.max(8, c.v)); if (aids.stab && Math.abs(slide) > .05) s += clamp(slide * 3.4, -.8, .8) * Math.min(1, aids.stab); // turns into a slide, as any racing driver would
    return { gas, brake, steer: clamp(s, -1, 1), add, boost: p.boost, reverse: p.reverse, aids, bite: aids.brake || aids.steer >= 1 ? .5 : aids.abs ? .35 : .22, grip: aids.steer > 1 ? 1.28 : aids.steer >= 1 ? 1.26 : aids.steer ? 1.1 : 1 }; }; }

// The computer driver: looks along the racing line, aims for it, and brakes for the slowest point its stopping distance can reach
export function makeAI(skill = .955) { const P = K.profile(skill * skill); let blend = 0;
  return (c, lane = 0, cap = 1e3, hold = null) => { const V = Math.max(4, c.v), look = clamp(5 + V * .34, 8, 34), n = K.N, j = (c.i + Math.round(look / K.DS)) % n; const room = K.HALF - 1.1, w = hold ? hold.w : 0, sh = clamp((K.LINE[j] + lane) * (1 - w) + (hold ? hold.lat : 0) * w, -room, room) - K.LINE[j], tx = K.LX[j] - K.C.TZ[j] * sh, tz = K.LZ[j] + K.C.TX[j] * sh, dx = tx - c.x, dz = tz - c.z, f = Math.cos(c.yaw), q = Math.sin(c.yaw), fx = dx * f + dz * q, fr = -dx * q + dz * f, d2 = fx * fx + fr * fr;
    const kap = 2 * fr / d2, ff = K.LK[(c.i + Math.round((3 + V * .06) / K.DS)) % n]; const k = kap * .7 + ff * .3, delta = Math.atan(BASE * k) + Math.max(-.05, Math.min(.05, k * V * V / K.grip(V, c.wings) * .012));
    const PV = c.hot ? P.B : P.V; let target = PV[c.i]; const look2 = Math.round(V * .10 / K.DS); target = Math.min(target, PV[(c.i + look2) % n]) * (hold ? 1 - .075 * w * Math.min(1, Math.abs(K.LK[(c.i + look2) % n]) * 90) : 1); target = Math.min(target * Math.sqrt(c.tg * c.aero), cap); const err = target - c.v; const load = Math.abs(k) * V * V / K.grip(V, c.wings);
    let gas = clamp(.35 + err * .55) * clamp(1.75 - load * .95, .25, 1), brake = err < -.35 ? clamp(-err * .26) * clamp(1.6 - load * .8, .25, 1) : 0; if (Math.abs(c.slip) > .13) gas *= .4; if (brake) gas = 0; return { gas, brake, delta, wings: true, aids: AIDS.Normal, boost: c.soc > .5 && load < .2 && gas > .98 }; };
}

// Lap timing, sectors, track limits, pit-lane speed and the start
export function makeClock(c) { const E = []; const r = { t: 0, lap: 0, last: null, best: null, bests: [null, null, null], splits: [], sector: 0, strikes: 0, penalty: 0, valid: true, live: false, notes: E, prev: c.s, was: false, pit: false, over: false, served: 0, armed: false, rules: 'relaxed', quali: false, add: 0, outlap: false };
  const from = s => (s - K.START + K.LENGTH) % K.LENGTH, note = (text, kind = '') => E.push({ text, kind }); let dist = from(c.s), away = 0; if (dist > K.LENGTH / 2) dist -= K.LENGTH;
  r.clean = true; r.sync = () => { r.add = r.wide = 0; r.outlap = false;  dist = from(c.s); if (dist > K.LENGTH / 2) dist -= K.LENGTH; r.prev = c.s; r.sector = 0; r.splits = []; r.valid = true; r.live = false; r.t = 0; r.was = false; };
  r.jump = () => { if (r.rules !== 'real') return; r.penalty += JUMP_START; note(`Jump start: ${JUMP_START} second penalty`, 'bad'); };
  r.step = dt => { let ds = c.s - r.prev; if (ds > K.LENGTH / 2) ds -= K.LENGTH; if (ds < -K.LENGTH / 2) ds += K.LENGTH; r.prev = c.s; const d0 = dist; dist += ds; if (r.live) r.t += dt;
    const S1 = K.LENGTH * .33, S2 = K.LENGTH * .68, split = n => { const prev = r.splits.reduce((a, b) => a + b, 0), t = r.t - prev; r.splits.push(t); const b = r.bests[n], best = b === null || t < b; if (best && r.valid) r.bests[n] = t; r.sector = n + 1; r.flash = { n, t, best }; };
    if (d0 < 0 && dist >= 0) { r.live = true; r.t = 0; r.lap = 1; r.sector = 0; r.splits = []; r.valid = true; }
    if (r.live && r.sector === 0 && d0 < S1 && dist >= S1) split(0); if (r.live && r.sector === 1 && d0 < S2 && dist >= S2) split(1);
    if (dist >= K.LENGTH) { if (r.live && r.sector === 2) { split(2); if (r.rules === 'relaxed' && !r.quali && r.clean && r.strikes) { r.strikes--; } r.clean = true; r.t += r.add; r.last = { t: r.t, valid: r.valid, out: r.outlap, splits: [...r.splits] }; if (r.valid && (r.best === null || r.t < r.best)) { r.best = r.t; note('Best lap', 'good'); } r.lap++; } dist -= K.LENGTH; r.t = 0; r.sector = 0; r.splits = []; r.add = 0; r.wide = 0; r.outlap = r.pit; r.valid = !r.pit; }
    const inPit = c.lat > K.PIT.wallL && c.s > K.PIT.wallA && c.s < K.PIT.wallB;
    if (c.off && !inPit && Math.abs(c.lat) > K.HALF + .4 && !(c.s > 150 && c.s < K.PIT.wallB + 120 && c.lat > 0)) { if (!away) r.v0 = c.v; away += dt; } else if (!c.off) { away = 0; r.was = false; }
    if (r.rules === 'real' && away > .12 && !r.was) { r.was = true; if (r.live) { r.valid = false; r.strikes++; if (r.quali) note('Track limits: lap deleted', 'warn'); else if (r.strikes > TRACK_LIMITS.warnAt) { r.penalty += TRACK_LIMITS.penalty; note(`Track limits, strike ${r.strikes}: ${TRACK_LIMITS.penalty} second penalty`, 'bad'); } else note(r.strikes === TRACK_LIMITS.warnAt ? 'Track limits: black and white flag. The next one costs 5 seconds' : `Track limits, strike ${r.strikes}`, 'warn'); } }
    // relaxed: running wide only counts if you stayed out there and kept your speed, and in qualifying it adds a little time, never costs the lap
    if (r.rules === 'relaxed' && away > KIND.away && !r.was) { r.was = true; if (r.live && c.v > 30 && c.v > r.v0 * .93) { if (r.quali) { r.wide = (r.wide || 0) + 1; if (r.wide > 1) { r.add += KIND.quali; note(`Ran wide: +${KIND.quali} s on this lap`, 'warn'); } else note('Ran wide. That one is free', ''); } else { r.strikes++; r.clean = false; if (r.strikes > KIND.warnings) { r.strikes = 2; r.penalty += KIND.penalty; note(`Running wide too often: ${KIND.penalty} seconds`, 'bad'); } else if (r.strikes >= 3) note(`Track limits warning ${r.strikes} of ${KIND.warnings}`, 'warn'); } } }
    if (inPit !== r.pit) { r.pit = inPit; if (inPit) r.valid = false; else r.outlap = true; }
    r.wrong = c.v > 6 && Math.cos(c.yaw) * K.C.TX[c.i] + Math.sin(c.yaw) * K.C.TZ[c.i] < -.4; r.dist = dist; };
  return r; }
