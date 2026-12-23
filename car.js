// Procedural open-wheel race car. Units: metres. +X = forward, +Y = up, +Z = right-hand side.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { TEAMS, applyLivery, tyres } from './livery.js';
import { FACE, BUTTONS, DIALS, drawFace, drawLeds, drawScreen } from './dash.js';
export { TEAMS };

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const lerp = (a, b, t) => a + (b - a) * t;

// ---------- geometry helpers ----------
function monotone(xs, ys) { // smooth interpolation with no overshoot
  const n = xs.length, d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]);
  return x => {
    let i = 0; while (i < n - 2 && x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t;
    return (2*t3 - 3*t2 + 1) * ys[i] + (t3 - 2*t2 + t) * h * m[i] + (3*t2 - 2*t3) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}
function smoothSeams(g) { // average normals wherever vertices coincide
  g.computeVertexNormals();
  const p = g.attributes.position, n = g.attributes.normal, map = new Map();
  const key = i => [p.getX(i), p.getY(i), p.getZ(i)].map(v => Math.round(v * 2e4)).join();
  for (let i = 0; i < p.count; i++) {
    const k = key(i); if (!map.has(k)) map.set(k, V(0, 0, 0));
    map.get(k).add(V(n.getX(i), n.getY(i), n.getZ(i)));
  }
  for (let i = 0; i < p.count; i++) { const v = map.get(key(i)).clone().normalize(); n.setXYZ(i, v.x, v.y, v.z); }
  return g;
}
function build(pos, uv, idx) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); return g;
}
function skin(rings, { cap0 = false, cap1 = false } = {}) { // join equal-length closed rings
  const pos = [], uv = [], idx = [], n = rings[0].length;
  rings.forEach((r, i) => { for (let j = 0; j <= n; j++) { const p = r[j % n]; pos.push(p.x, p.y, p.z); uv.push(i / (rings.length - 1), j / n); } });
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < n; j++) {
    const a = i * (n + 1) + j, b = a + n + 1; idx.push(a, a + 1, b, a + 1, b + 1, b);
  }
  const out = [smoothSeams(build(pos, uv, idx))];
  const cap = (r, flip) => {
    const c = r.reduce((s, p) => s.add(p), V(0, 0, 0)).divideScalar(n), q = [c, ...r], ix = [];
    for (let j = 0; j < n; j++) { const a = 1 + j, b = 1 + (j + 1) % n; flip ? ix.push(0, a, b) : ix.push(0, b, a); }
    const g = build(q.flatMap(p => [p.x, p.y, p.z]), q.flatMap(() => [0.5, 0.5]), ix); g.computeVertexNormals(); out.push(g);
  };
  if (cap0) cap(rings[0], false); if (cap1) cap(rings.at(-1), true);
  return mergeGeometries(out);
}
// Section row: [x, bottom, top, halfWidth, widestHeight 0..1, topExponent, bottomExponent, centreZ]
function sampler(rows) {
  const s = [...rows].sort((a, b) => a[0] - b[0]), xs = s.map(r => r[0]);
  const f = [1, 2, 3, 4, 5, 6, 7].map(k => monotone(xs, s.map(r => r[k] ?? 0)));
  return x => f.map(q => q(x));
}
function secPoint(x, [yb, yt, w, m, eT, eB, zc], a) {
  const s = Math.sin(a), c = -Math.cos(a), e = c > 0 ? eT : eB, ym = lerp(yb, yt, m);
  const z = zc + w * Math.sign(s) * Math.abs(s) ** (2 / e);
  const y = c > 0 ? ym + (yt - ym) * c ** (2 / e) : ym - (ym - yb) * (-c) ** (2 / e);
  return V(x, y, z);
}
function loft(rows, { steps = 60, n = 64, hole } = {}) {
  const at = sampler(rows), x0 = Math.max(...rows.map(r => r[0])), x1 = Math.min(...rows.map(r => r[0]));
  const pos = [], uv = [], idx = [], h = n / 2, row = n + 2, rim = [];
  for (let i = 0; i <= steps; i++) {
    const x = lerp(x0, x1, i / steps), s = at(x), hz = hole ? hole(x) : 0;
    const al = hz > 0 ? Math.asin(Math.min(1, (hz / s[2]) ** (s[4] / 2))) : 0;
    for (let side = 0; side < 2; side++) for (let j = 0; j <= h; j++) {
      const k = side ? h - j : j, q = Math.round(h * .66), A = q / h * Math.PI; // only the upper nodes slide to meet the rim
      const b = k <= q ? k / h * Math.PI : lerp(A, Math.PI - al, (k - q) / (h - q)), a = side ? 2 * Math.PI - b : b, p = secPoint(x, s, a);
      pos.push(p.x, p.y, p.z); uv.push(i / steps, a / (2 * Math.PI));
      if (hz > 0 && !side && j === h) rim.push(p);
    }
  }
  for (let i = 0; i < steps; i++) for (let j = 0; j < row - 1; j++) {
    if (j === h) continue; const a = i * row + j, b = a + row; idx.push(a, a + 1, b, a + 1, b + 1, b);
  }
  const g = smoothSeams(build(pos, uv, idx)); g.userData.rim = rim; return g;
}
const ringAt = (rows, x, n = 48) => { const s = sampler(rows)(x); return Array.from({ length: n }, (_, j) => secPoint(x, s, j / n * 2 * Math.PI)); };
function shrink(r, k, dx) { const c = r.reduce((s, p) => s.add(p), V(0, 0, 0)).divideScalar(r.length); return r.map(p => p.clone().sub(c).multiplyScalar(k).add(c).add(V(dx, 0, 0))); }
function intake(rows, x, depth) { // rounded lip, and the dark duct behind it
  const r = ringAt(rows, x), lip = [shrink(r, .87, -.012), shrink(r, .90, .008), shrink(r, .95, .014), shrink(r, .985, .008), r];
  return { lip: skin(lip), duct: skin([shrink(r, .55, -depth), shrink(r, .8, -depth * .5), shrink(r, .87, -.012)], { cap0: true }) };
}
function flipZ(g) { // mirrored copy with corrected winding
  g = g.clone(); const p = g.attributes.position, n = g.attributes.normal, ix = g.index.array.slice();
  for (let i = 0; i < p.count; i++) { p.setZ(i, -p.getZ(i)); n.setZ(i, -n.getZ(i)); }
  for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]];
  g.setIndex(new THREE.BufferAttribute(ix, 1)); return g;
}
const N_FOIL = 11;
function foil(xl, yl, z, chord, deg, thick = .1, camber = .09) { // downforce section, trailing edge up
  const up = [], lo = [], A = deg * Math.PI / 180;
  for (let i = 0; i <= N_FOIL; i++) {
    const t = (1 - Math.cos(i / N_FOIL * Math.PI)) / 2;
    const h = 5 * thick * (.2969 * Math.sqrt(t) - .126 * t - .3516 * t * t + .2843 * t ** 3 - .1015 * t ** 4) + .004, c = -4 * camber * t * (1 - t);
    const put = y => V(xl - chord * (t * Math.cos(A) - y * Math.sin(A)), yl + chord * (t * Math.sin(A) + y * Math.cos(A)), z);
    up.push(put(c + h)); lo.push(put(c - h));
  }
  return [...lo, ...up.reverse()];
}
const wing = (fn, z0, z1, n) => skin(Array.from({ length: n + 1 }, (_, i) => fn(lerp(z0, z1, i / n))), { cap0: true, cap1: true });
function plate(pts, z, t = .012, round = true) { // side-on plate in the X/Y plane
  const s = new THREE.Shape();
  if (round) { const c = new THREE.CatmullRomCurve3(pts.map(p => V(p[0], p[1], 0)), true, 'catmullrom', .18).getPoints(pts.length * 8); s.setFromPoints(c.map(p => new THREE.Vector2(p.x, p.y))); }
  else s.setFromPoints(pts.map(p => new THREE.Vector2(...p)));
  return mergeVertices(new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: true, bevelSize: .003, bevelThickness: .003, bevelSegments: 1, curveSegments: 6 }).translate(0, 0, z - t / 2));
}
function strut(a, b, rx = .024, rt = .009) { // aero-section suspension arm
  const d = b.clone().sub(a), g = new THREE.CylinderGeometry(1, 1, d.length(), 12, 1);
  const y = d.clone().normalize(), x = V(1, 0, 0).addScaledVector(y, -y.x).normalize(), z = x.clone().cross(y);
  return g.applyMatrix4(new THREE.Matrix4().makeBasis(x.multiplyScalar(rx), y, z.multiplyScalar(rt)).setPosition(a.clone().add(b).multiplyScalar(.5)));
}
const tube = (pts, r, seg = 48, closed = false, rs = 12) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed, 'centripetal'), seg, r, rs, closed);
const box = (w, h, d, x, y, z, rz = 0) => new THREE.BoxGeometry(w, h, d).rotateZ(rz).translate(x, y, z);

function limb(pts, radii, { up = V(0, 1, 0), flat = 1, seg = 22, n = 14, fold = 0 } = {}) { // tapered, round-ended tube; flat widens it sideways
  const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), L = c.getLength(), rings = [];
  for (let i = 0; i <= seg; i++) {
    const t = (1 - Math.cos(i / seg * Math.PI)) / 2, P = c.getPointAt(t), T = c.getTangentAt(t), q = t * (radii.length - 1), k = Math.min(radii.length - 2, Math.floor(q));
    let r = lerp(radii[k], radii[k + 1], q - k); const d = Math.min(t, 1 - t) * L; if (d < r) r *= Math.max(.05, Math.sqrt(1 - (1 - d / r) ** 2));
    const N = up.clone().addScaledVector(T, -up.dot(T)).normalize(), B = T.clone().cross(N);
    const fl = Array.isArray(flat) ? lerp(flat[k], flat[k + 1], q - k) : flat, r0 = r;
    rings.push(Array.from({ length: n }, (_, j) => { const a = j / n * 2 * Math.PI, r = r0 + fold * (Math.sin(t * 47 + 2.2 * Math.sin(a + 1)) * .6 + Math.sin(t * 29 - 3 * Math.cos(a)) * .5) * Math.sin(Math.PI * t); return P.clone().addScaledVector(N, Math.cos(a) * r).addScaledVector(B, Math.sin(a) * r * fl); }));
  }
  return skin(rings, { cap0: true, cap1: true });
}
function surf(f, nu, nv) { // f(u, v) -> [point, texU, texV]; winding is chosen to face away from the origin
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= nv; i++) for (let j = 0; j <= nu; j++) { const [p, a, b] = f(j / nu, i / nv); pos.push(p.x, p.y, p.z); uv.push(a, b); }
  for (let i = 0; i < nv; i++) for (let j = 0; j < nu; j++) { const a = i * (nu + 1) + j, b = a + nu + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = build(pos, uv, idx); g.computeVertexNormals();
  let s = 0; const P = g.attributes.position, N = g.attributes.normal; for (let i = 0; i < P.count; i++) s += P.getX(i) * N.getX(i) + P.getY(i) * N.getY(i) + P.getZ(i) * N.getZ(i);
  if (s < 0) for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]];
  g.setIndex(idx); return smoothSeams(g);
}
// Helmet surface, addressed by heading (az, 0 = straight ahead) and height (dy, -1..1)
function headAt(az, dy, off = 0) {
  const c = Math.sqrt(Math.max(0, 1 - dy * dy)), d = V(c * Math.cos(az), dy, c * Math.sin(az)), f = Math.max(0, d.x);
  return V(d.x * (d.x > 0 ? .146 : .156) + .024 * f * Math.exp(-(((dy + .55) / .30) ** 2)), dy * .138, d.z * (.121 + .004 * Math.exp(-(((dy + .4) / .4) ** 2)))).addScaledVector(d, off);
}
const patch = (az0, dy0, A, B, off, e = 4) => surf((u, v) => { // rounded panel lying on the helmet
  const t = u * 2 * Math.PI, q = x => Math.sign(x) * Math.abs(x) ** (2 / e), a = q(Math.cos(t)) * A * v, b = q(Math.sin(t)) * B * v;
  return [headAt(az0 + a, dy0 + b, off * (1 - v ** 10) + .0004), .5 - a / A / 2, .5 + b / B / 2];
}, 72, 14);
const patchEdge = (az0, dy0, A, B, e = 4) => Array.from({ length: 72 }, (_, i) => { const t = i / 72 * 2 * Math.PI, q = x => Math.sign(x) * Math.abs(x) ** (2 / e); return headAt(az0 + q(Math.cos(t)) * A, dy0 + q(Math.sin(t)) * B, .0012); });

// ---------- painted panels: every wing, plate and fin shares one sheet, mapped flat from the side or from above
const REG = { // [x0, x1, lo, hi (y or z), u0, v0, u1, v1, facing]
  rearR: [-2.65, -.95, .22, 1.02, 0, 0, .62, .29, V(0, 0, 1), .5], rearL: [-2.65, -.95, .22, 1.02, 0, .30, .62, .59, V(0, 0, -1), -.5],
  frontR: [2.1, 2.8, 0, .36, .64, 0, .90, .133, V(0, 0, 1), .92], frontL: [2.1, 2.8, 0, .36, .64, .14, .90, .273, V(0, 0, -1), -.92],
  rearT: [-2.65, -2.10, -.55, .55, .64, .28, .99, .455, V(0, 1, 0), .85], rearU: [-2.65, -2.10, -.55, .55, .64, .46, .99, .635, V(0, -1, 0), .85],
  frontT: [2.05, 2.95, -1, 1, 0, .66, .73, .99, V(0, 1, 0), .15] };
const regUV = ([x0, x1, a, b, u0, v0, u1, v1, f], x, y, z) => f.y ? [lerp(u0, u1, (z - a) / (b - a)), lerp(v0, v1, (x - x0) / (x1 - x0))] : [lerp(u0, u1, (x - x0) / (x1 - x0)), lerp(v0, v1, (y - a) / (b - a))];
function panelUV(g, kind) {
  g = g.index ? g.toNonIndexed() : g.clone(); const p = g.attributes.position, n = g.attributes.normal, t = g.attributes.uv;
  for (let i = 0; i < p.count; i += 3) { let ny = 0, nz = 0; for (let k = 0; k < 3; k++) { ny += n.getY(i + k); nz += n.getZ(i + k); }
    const q = REG[kind === 'front' ? 'frontT' : kind === 'rear' ? (ny >= 0 ? 'rearT' : 'rearU') : kind === 'rearSide' ? (nz >= 0 ? 'rearR' : 'rearL') : (nz >= 0 ? 'frontR' : 'frontL')];
    for (let k = i; k < i + 3; k++) t.setXY(k, ...regUV(q, p.getX(k), p.getY(k), p.getZ(k))); }
  return mergeVertices(g, 1e-5);
}
const panelQuads = () => Object.values(REG).map(q => { const [x0, x1, a, b, , , , , f, at] = q, c = [[x0, a], [x1, a], [x1, b], [x0, b]].map(([x, w]) => f.y ? [x, at, w] : [x, w, at]);
  const g = build(c.flat(), c.flatMap(v => regUV(q, ...v)), [0, 1, 2, 0, 2, 3]); g.setAttribute('normal', new THREE.Float32BufferAttribute(c.flatMap(() => f.toArray()), 3)); return g; });
const edgeUV = g => { const t = g.attributes.uv; for (let i = 0; i < t.count; i++) t.setX(i, .003); return g; }; // borrow the colour at a panel's front edge
function halfZ(rows, x, y) { // half-width of a body section at a height, so parts can be seated into it
  const [yb, yt, w, m, eT, eB] = sampler(rows)(x), ym = lerp(yb, yt, m), up = y > ym, e = up ? eT : eB, c = Math.min(1, Math.abs(y - ym) / (up ? yt - ym : ym - yb));
  return w * Math.max(0, 1 - c ** e) ** (1 / e);
}
const blob = (x, y, z, a, b, c) => new THREE.SphereGeometry(1, 24, 16).scale(a, b, c).translate(x, y, z);
const cv = {};
function painted(name, w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.name = name; return cv[name] = { c, t, g: c.getContext('2d') }; }

// ---------- the car ----------
export function buildCar() {
  const phys = (name, o) => Object.assign(new THREE.MeshPhysicalMaterial(o), { name });
  const M = {
    chassis: phys('Paint_Chassis', { roughness: .34, metalness: .05, clearcoat: 1, clearcoatRoughness: .06 }),
    cover: phys('Paint_EngineCover', { roughness: .34, metalness: .05, clearcoat: 1, clearcoatRoughness: .06 }),
    podR: phys('Paint_Sidepod_R', { roughness: .34, metalness: .05, clearcoat: 1, clearcoatRoughness: .06 }),
    podL: phys('Paint_Sidepod_L', { roughness: .34, metalness: .05, clearcoat: 1, clearcoatRoughness: .06 }),
    panels: phys('Paint_Wings', { roughness: .34, metalness: .05, clearcoat: 1, clearcoatRoughness: .06 }),
    main: phys('Paint_Main', { roughness: .34, metalness: .05, clearcoat: 1, clearcoatRoughness: .06 }),
    accent: phys('Paint_Accent', { roughness: .36, metalness: .05, clearcoat: 1, clearcoatRoughness: .08 }),
    carbon: phys('Carbon', { color: '#1b1d21', roughness: .42, metalness: .25, clearcoat: .5, clearcoatRoughness: .25 }),
    dark: phys('Interior', { color: '#08090a', roughness: .9 }),
    tub: phys('CockpitTub', { side: THREE.DoubleSide, color: '#34383f', roughness: .6, metalness: .2 }),
    pad: phys('Padding', { color: '#23252a', roughness: .85 }),
    tyre: phys('Tyre', { color: '#17181a', roughness: .82 }),
    band: phys('TyreLettering', { map: painted('side', 4096, 170).t, roughness: .7, transparent: true, depthWrite: false }),
    rim: phys('Rim', { color: '#3a3d44', roughness: .28, metalness: .9 }),
    metal: phys('Metal', { color: '#b9bec7', roughness: .25, metalness: 1 }),
    helmet: phys('Paint_Helmet', { map: painted('helmet', 2048, 1024).t, roughness: .22, metalness: .05, clearcoat: 1, clearcoatRoughness: .03 }),
    visor: phys('Visor', { map: painted('visor', 1024, 512).t, roughness: .07, metalness: .85, clearcoat: 1 }),
    suit: phys('Suit', { map: painted('suit', 1024, 512).t, roughness: .88 }), glove: phys('Glove', { roughness: .72 }), belt: phys('Harness', { color: '#c62330', roughness: .8 }),
    dash: phys('Display', { map: painted('dash', 1024, 600).t, roughness: .25 }), leds: phys('ShiftLights', { map: painted('leds', 1024, 72).t, roughness: .3 }), face: phys('WheelFace', { map: painted('face', 2048, 1321).t, roughness: .38, clearcoat: .8, clearcoatRoughness: .2 }),
    glassR: phys('MirrorGlass_R', { color: '#c9d2dc', roughness: .03, metalness: 1 }), glassL: phys('MirrorGlass_L', { color: '#c9d2dc', roughness: .03, metalness: 1 }),
    red: phys('Button_Red', { color: '#e8222c', roughness: .4 }), green: phys('Button_Green', { color: '#1fb455', roughness: .4 }), blue: phys('Button_Blue', { color: '#2b6cff', roughness: .4 }), white: phys('Button_White', { color: '#f1f3f5', roughness: .4 }), yellow: phys('Button_Yellow', { color: '#ffce1f', roughness: .4 }),
    light: phys('RainLight', { color: '#ff1a1a', emissive: '#ff1010', emissiveIntensity: 1.6 })
  };
  for (const k of ['dash', 'leds']) { M[k].emissive.set('#ffffff'); M[k].emissiveMap = M[k].map; M[k].emissiveIntensity = k === 'leds' ? 1.8 : .95; }
  const car = new THREE.Group(); car.name = 'RaceCar';
  const parts = {};
  const part = (name, at = V(0, 0, 0), explode = V(0, 0, 0), parent = car) => {
    const o = new THREE.Group(); o.name = name; o.position.copy(at); o.userData = { home: at.toArray(), explode: explode.toArray() };
    const bins = new Map(); parent.add(o); parts[name] = o;
    const add = (m, ...gs) => { if (!bins.has(m)) bins.set(m, []); bins.get(m).push(...gs); };
    add.both = (m, ...gs) => gs.forEach(g => add(m, g, flipZ(g)));
    add.panel = (kind, g, both) => { add('panels', panelUV(g, kind)); if (both) add('panels', panelUV(flipZ(g), kind)); };
    add.done = () => bins.forEach((gs, m) => {
      const mesh = new THREE.Mesh(mergeGeometries(gs.map(g => { g = g.clone(); g.userData = {}; return g; })), M[m]);
      mesh.name = name + '_' + M[m].name; mesh.castShadow = mesh.receiveShadow = true; o.add(mesh);
    });
    return add;
  };

  // Chassis, nose and cockpit
  const chassisRows = [
    [2.66, .205, .250, .060, .5, 2.2, 2.2], [2.62, .185, .285, .095, .5, 2.4, 2.4], [2.45, .170, .325, .120, .5, 2.6, 2.6], [2.10, .175, .405, .145, .5, 2.8, 2.8],
    [1.70, .185, .500, .180, .55, 3, 3], [1.25, .165, .590, .235, .58, 3.1, 3], [.80, .130, .645, .295, .6, 3.2, 3],
    [.40, .100, .665, .335, .62, 3.3, 3], [0, .080, .675, .355, .62, 3.3, 3], [-.45, .080, .680, .345, .6, 3, 3], [-.80, .090, .600, .300, .55, 2.6, 3]];
  const CX = .14, CL = .50, CW = .235, hole = x => { const t = (x - CX) / CL; return Math.abs(t) < 1 ? CW * Math.sqrt(1 - Math.abs(t) ** 2.6) : 0; };
  const ch = part('Chassis');
  const shell = loft(chassisRows, { steps: 170, n: 72, hole });
  ch('chassis', shell); ch('chassis', edgeUV(skin([shrink(ringAt(chassisRows, 2.66), .02, .012), shrink(ringAt(chassisRows, 2.66), .7, .010), ringAt(chassisRows, 2.66)])));
  const right = shell.userData.rim, left = right.map(p => V(p.x, p.y, -p.z)).reverse(), loop = [...right, ...left];
  const inner = [loop.map(p => V(p.x, p.y - .475, p.z * .9)), loop.map(p => V(p.x, p.y - .05, p.z * .96)), loop.map(p => V(p.x, p.y - .02, p.z * .97)), loop];
  const well = skin(inner); { const ix = well.index.array; const n = well.attributes.normal; // make the well face inwards
    const probe = 60, pz = well.attributes.position.getZ(probe) * n.getZ(probe); if (pz > 0) { for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); } }
  { const ix = well.index.array, P = well.attributes.position, keep = []; // open the front wall so the legs can reach the pedals
    for (let i = 0; i < ix.length; i += 3) { const t = [ix[i], ix[i + 1], ix[i + 2]]; if (!(t.every(k => P.getX(k) > .43) && t.some(k => P.getY(k) < .45))) keep.push(...t); } well.setIndex(keep); }
  const tunnelRows = [[.42, .180, .612, .186, .5, 5, 5], [.55, .180, .618, .200, .5, 5, 5], [.75, .180, .610, .212, .5, 5, 5], [1.00, .188, .588, .205, .5, 5, 5], [1.20, .200, .560, .188, .5, 5, 5]];
  const tunnel = loft([...tunnelRows], { steps: 30, n: 48 }); ch('tub', well, tunnel, box(1.0, .012, .42, CX, .186, 0), box(.02, .37, .39, 1.195, .38, 0));
  const rimPts = loop.filter((_, i) => i % 3 === 0).map(p => V(p.x, p.y + .004, p.z));
  ch('pad', tube(rimPts, .017, 120, true, 8));
  // antennae, camera pods, mirrors
  ch('carbon', strut(V(1.02, .60, 0), V(1.00, .72, 0), .012, .004));
  // Mirrors: slim rounded-rectangle pods on two aero stays, one from the tub and one from the sidepod
  const oval = (x, hw, hh, e = 5, n = 64) => Array.from({ length: n }, (_, j) => { const a = j / n * 2 * Math.PI, f = v => Math.sign(v) * Math.abs(v) ** (2 / e); return V(x, -f(Math.cos(a)) * hh, f(Math.sin(a)) * hw); });
  for (const m of [1, -1]) { const mi = part('Mirror_' + (m > 0 ? 'R' : 'L'), V(.60, .752, .625 * m)), at = g => { g.rotateY(-.17); return m > 0 ? g : flipZ(g); };
    mi('main', at(skin([oval(.128, .050, .005, 4), oval(.124, .070, .012, 4.5), oval(.108, .088, .0215, 5), oval(.080, .100, .0290, 6), oval(.045, .107, .0335, 7), oval(.012, .1095, .0350, 7), oval(0, .1095, .0350, 7), oval(-.003, .1065, .0325, 7)], { cap0: true })));
    mi('dark', at(skin([oval(-.003, .1065, .0325, 7), oval(.004, .103, .0300, 7), oval(.005, .098, .027, 7)])));
    const gl = [oval(.0035, .1035, .0305, 7), oval(.0035, .001, .001, 7)], q = skin(gl, { cap1: true }), P = q.attributes.position, T = q.attributes.uv, N = q.attributes.normal;
    for (let i = 0; i < P.count; i++) { T.setXY(i, .5 + m * P.getZ(i) / .205, .5 + P.getY(i) / .064); N.setXYZ(i, -1, 0, 0); } mi(m > 0 ? 'glassR' : 'glassL', at(q)); mi.done(); }
  ch.both('carbon', limb([V(.71, .585, halfZ(chassisRows, .71, .585) - .03), V(.69, .618, .41), V(.67, .672, .51), V(.655, .735, .580)], [.0065, .0060, .0055, .0055], { up: V(0, .8, -.6), flat: [4.6, 3.8, 3.4, 3.8], seg: 30 }),
    limb([V(.29, .596, .600), V(.41, .640, .632), V(.53, .676, .652), V(.655, .724, .655)], [.0060, .0055, .0050, .0050], { up: V(0, 0, 1), flat: [3.4, 2.4, 1.9, 2.4], seg: 30 }), blob(.71, .588, halfZ(chassisRows, .71, .588), .042, .013, .012));
  ch('carbon', blob(.700, .648, 0, .058, .016, .030)); ch.both('carbon', blob(-.51, .640, .268, .065, .034, .044)); // halo feet

  // Halo
  const hd = part('Halo', V(0, 0, 0), V(.05, 1.0, 0));
  hd('carbon', tube([V(-.52, .62, .27), V(-.38, .79, .29), V(-.10, .868, .275), V(.20, .872, .225), V(.42, .862, .13), V(.50, .857, 0), V(.42, .862, -.13), V(.20, .872, -.225), V(-.10, .868, -.275), V(-.38, .79, -.29), V(-.52, .62, -.27)], .027, 90, false, 14));
  hd('carbon', strut(V(.505, .85, 0), V(.700, .60, 0), .034, .013));

  // Cockpit furniture: padded head surround, seat, dash bulkhead, column
  ch('pad', limb([V(.0, .680, .190), V(-.12, .690, .192), V(-.25, .700, .165), V(-.325, .705, 0), V(-.25, .700, -.165), V(-.12, .690, -.192), V(.0, .680, -.190)], [.028, .034, .036, .036, .034, .028], { flat: 1, seg: 60 }));
  ch('carbon', limb([V(-.30, .60, 0), V(-.275, .42, 0), V(-.17, .245, 0), V(.10, .212, 0), V(.19, .235, 0)], [.03, .035, .028, .016, .012], { up: V(1, 0, 0), flat: 5.6, seg: 40, n: 24 }));
  ch('carbon', limb([V(.60, .655, .15), V(.655, .668, 0), V(.60, .655, -.15)], [.020, .026, .020], { flat: 1.6, seg: 30 }));

  // Driver: torso, legs, upper arms, harness, HANS collar
  const dr = part('Driver', V(0, 0, 0), V(0, .56, 0)), D = parts.Driver;
  dr('suit', limb([V(.01, .325, 0), V(-.088, .408, 0), V(-.175, .50, 0), V(-.165, .60, 0)], [.10, .118, .122, .075], { up: V(1, 0, 0), flat: 1.42, seg: 60, n: 36, fold: .0016 }));
  dr.both('suit', new THREE.SphereGeometry(.064, 24, 16).translate(-.185, .535, .150), blob(-.055, .288, .082, .088, .080, .078));
  dr.both('belt', limb([V(-.215, .655, .070), V(-.115, .628, .066), V(-.048, .555, .056), V(-.012, .475, .036), V(.006, .435, .012)], [.0045, .0045], { up: V(1, .7, 0), flat: 5, seg: 34, n: 12 }));
  dr('metal', new THREE.CylinderGeometry(.024, .024, .014, 28).rotateZ(-Math.PI / 2 + .55).translate(.012, .432, 0));
  dr('carbon', limb([V(-.045, .592, .092), V(-.13, .645, .105), V(-.225, .655, .06), V(-.245, .655, 0), V(-.225, .655, -.06), V(-.13, .645, -.105), V(-.045, .592, -.092)], [.011, .015, .016, .015, .011], { flat: 1.7, seg: 50 }));
  dr('pad', limb([V(-.165, .57, 0), V(-.115, .67, 0)], [.066, .062], { up: V(1, 0, 0), n: 20 }));

  // Helmet: its own node so the head can turn, and so the driver's-eye camera can hide it
  const he = part('Helmet', V(-.10, .715, 0), V(0, .12, 0), D), AZ = 1.16, DY = .07, HB = .275;
  he('helmet', surf((u, v) => { const az = (u - .5) * 2 * Math.PI, t = v * 2.62, dy = Math.cos(t); return [headAt(az, dy), .5 - az / (2 * Math.PI), .5 + dy / 2]; }, 96, 60));
  he('visor', patch(0, DY, AZ, HB, .0052)); he('dark', tube(patchEdge(0, DY, AZ, HB), .0032, 160, true, 8));
  he('dark', tube(Array.from({ length: 48 }, (_, i) => headAt(i / 48 * 2 * Math.PI, -.865, .001)), .006, 96, true, 8));
  for (const m of [1, -1]) { // visor pivots, vents, tear-off tabs, radio lead
    const at = headAt(m * 1.24, .02, .002); he('metal', new THREE.CylinderGeometry(.0095, .0115, .005, 28).rotateX(m * Math.PI / 2).rotateY(m * .33).translate(at.x, at.y, at.z));
    he('dark', patch(m * .20, -.50, .11, .050, .0008), patch(m * .52, -.50, .11, .045, .0008), patch(m * .62, .87, .22, .022, .0008), patch(m * 2.55, .30, .16, .045, .0008));
  }
  he('carbon', limb([headAt(2.25, .10, .001), headAt(2.7, .16, .012), headAt(Math.PI, .18, .020), headAt(-2.7, .16, .012), headAt(-2.25, .10, .001)], [.003, .005, .006, .005, .003], { flat: 3, seg: 50 }));
  he('pad', tube([headAt(1.5, -.72, .002), V(.0, -.125, .125), V(-.05, -.17, .115), V(-.09, -.20, .09)], .0045, 24));

  // Steering wheel. Drawn face-on (x right, y up, z towards the driver) and then turned to face the seat.
  const TILT = .17, PIV = V(.372, .604, 0), turn = g => g.rotateY(-Math.PI / 2);
  const sw = part('SteeringWheel', PIV, V(0, 0, 0), D), S = (m, ...g) => sw(m, ...g.map(turn)), S2 = (m, ...g) => sw.both(m, ...g.map(turn));
  const half = [[.045, .083], [.085, .081], [.114, .073], [.140, .075], [.151, .060], [.139, .046], [.117, .041], [.1095, .029], [.1085, -.034], [.116, -.045], [.137, -.050], [.143, -.066], [.124, -.082], [.085, -.091], [.035, -.096]];
  const rimLine = [...half, ...[...half].reverse().map(([x, y]) => [-x, y])]; S('carbon', plate(rimLine, 0, .019));
  { const c = new THREE.CatmullRomCurve3(rimLine.map(q => V(q[0], q[1], 0)), true, 'catmullrom', .18).getPoints(rimLine.length * 8), g = new THREE.ShapeGeometry(new THREE.Shape(c.map(q => new THREE.Vector2(q.x, q.y)))), P = g.attributes.position, T = g.attributes.uv;
    for (let i = 0; i < P.count; i++) T.setXY(i, P.getX(i) / FACE.w + .5, (P.getY(i) - FACE.cy) / FACE.h + .5); S('face', g.translate(0, 0, .0129)); }
  S2('pad', limb([V(.1365, .056, 0), V(.1400, .020, .001), V(.1395, -.020, .001), V(.1345, -.056, 0)], [.0130, .0162, .0162, .0130], { up: V(0, 0, 1), n: 20, seg: 40, fold: .0005 }));
  const frame = (w, h, y, z, d) => plate([[-w, y - h], [w, y - h], [w, y + h], [-w, y + h]], z, d);
  S('dark', frame(.0615, .0375, .0215, .0165, .006)); S('dash', new THREE.PlaneGeometry(.1155, .0677).translate(0, .0215, .0229)); S('dark', frame(.0600, .0050, .0675, .0155, .005)); S('leds', new THREE.PlaneGeometry(.116, .0082).translate(0, .0675, .0214));
  for (const [x, y, m] of BUTTONS) { S(m, new THREE.CylinderGeometry(.0052, .0060, .0075, 24).rotateX(Math.PI / 2).translate(x, y, .0165)); S('metal', new THREE.TorusGeometry(.0073, .0009, 8, 30).translate(x, y, .0142)); }
  for (const [x, y, a, m] of DIALS) { const R = Math.abs(x) < .09 ? .0125 : .0092; // knurled rotary with pointer
    S('pad', new THREE.CylinderGeometry(R * .9, R, .012, 32).rotateX(Math.PI / 2).translate(x, y, .0190)); for (let i = 0; i < 16; i++) { const t = i / 16 * Math.PI * 2; S('dark', new THREE.BoxGeometry(.0016, .0014, .010).rotateZ(t).translate(x + Math.cos(t) * R * .97, y + Math.sin(t) * R * .97, .0185)); }
    S(m, new THREE.BoxGeometry(.0022, R * .85, .0012).translate(0, R * .45, 0).rotateZ(a).translate(x, y, .0253)); }
  const cyl = (r0, r1, z0, z1, x = 0, y = 0, n = 32) => new THREE.CylinderGeometry(r0, r1, z0 - z1, n).rotateX(Math.PI / 2).translate(x, y, (z0 + z1) / 2);
  // Front details: fasteners, thumb rollers, flag lights
  for (const [x, y] of [[.072, .0745], [.119, -.0745], [.060, -.0835], [.131, .0665]]) { S2('metal', cyl(.0026, .0030, .0165, .0120, x, y, 16)); S2('dark', cyl(.0013, .0013, .0170, .0160, x, y, 6)); }
  S2('pad', new THREE.CylinderGeometry(.0062, .0062, .011, 24).rotateZ(Math.PI / 2).translate(.108, .0600, .0130)); for (let i = 0; i < 12; i++) S2('dark', new THREE.BoxGeometry(.0112, .0012, .0012).translate(0, .0063, 0).rotateX(i / 12 * Math.PI * 2).translate(.108, .0600, .0130));
  [[.044, 'yellow'], [.0215, 'blue'], [-.001, 'red']].forEach(([y, m]) => S2(m, new THREE.SphereGeometry(.0022, 14, 10).translate(.0672, y, .0140)));
  // Back: electronics housing, stiffening rib, bolts, paddle carrier, quick-release hub
  const shape = (w, y0, y1, c) => [[-w + c, y0], [w - c, y0], [w, y0 + c], [w, y1 - c], [w - c, y1], [-w + c, y1], [-w, y1 - c], [-w, y0 + c]];
  S('dark', plate(shape(.060, -.072, .066, .012), -.0135, .012)); S('carbon', plate(shape(.034, -.060, .056, .010), -.0260, .020)); S('carbon', plate(shape(.092, -.006, .012, .006), -.0205, .006));
  S('carbon', tube(rimLine.map(([x, y]) => V(x * .955, y * .94, -.0105)), .0028, 160, true, 8)); for (let i = 0; i < 5; i++) S('metal', box(.040, .0016, .004, 0, .030 + i * .005, -.0370));
  for (const [x, y] of [[.050, .058], [.050, -.064], [.100, .066], [.120, -.074], [.026, .048], [.026, -.052]]) S2('metal', cyl(.0030, .0030, -.009, Math.abs(x) < .03 ? -.0385 : Math.abs(x) < .06 ? -.0215 : -.0125, x, y, 6));
  S('metal', cyl(.030, .033, -.034, -.046)); S('yellow', cyl(.0345, .0345, -.046, -.055, 0, 0, 40)); for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2; S('dark', box(.0030, .0030, .010, Math.cos(a) * .0345, Math.sin(a) * .0345, -.0505)); }
  S('metal', cyl(.026, .022, -.055, -.078)); S('carbon', cyl(.0165, .0165, -.078, -.330)); S('metal', cyl(.021, .021, -.292, -.306), cyl(.0195, .0150, -.330, -.350), cyl(.0105, .0105, -.350, -.800)); S('dark', cyl(.0145, .0145, -.560, -.600));
  for (const m of [1, -1]) { const pd = part('Paddle_' + (m > 0 ? 'R' : 'L'), V(.0262, 0, .040 * m), V(0, 0, 0), parts.SteeringWheel), G = (k, g) => { g.translate(-.040, 0, .0262); turn(g); pd(k, m > 0 ? g : flipZ(g)); }; // gear paddle, hinged at its inner edge
    G('metal', plate([[.040, .020], [.060, .034], [.098, .040], [.108, .008], [.094, -.020], [.060, -.020], [.040, -.010]], -.0262, .0028)); G('dark', plate([[.066, .026], [.092, .031], [.099, .008], [.089, -.013], [.066, -.013]], -.0238, .0016)); G('carbon', new THREE.CylinderGeometry(.0040, .0040, .040, 16).translate(.042, .005, -.0262)); pd.done(); }
  S2('carbon', plate([[.040, -.026], [.086, -.032], [.094, -.054], [.068, -.063], [.040, -.052]], -.0285, .0025)); // clutch paddles
  { const c = d => V(PIV.x + Math.cos(TILT) * d, PIV.y - Math.sin(TILT) * d, 0), b = c(.300), e = c(.795); // column bearing and steering box, fixed to the tub
    ch('metal', new THREE.TorusGeometry(.0215, .0055, 12, 32).rotateY(Math.PI / 2).rotateZ(-TILT).translate(b.x, b.y, 0)); ch.both('carbon', strut(V(b.x, b.y + .012, .018), V(b.x, .612, .115), .014, .008)); ch('carbon', box(.085, .062, .150, e.x, e.y, 0, -TILT)); ch.both('metal', new THREE.CylinderGeometry(.013, .013, .06, 20).rotateX(Math.PI / 2).translate(e.x, e.y, .100)); }

  // Gloved hands. Built around the grip (origin = grip centre) with true finger proportions, and hinged on it.
  const GX = .1392;
  for (const m of [1, -1]) { const hn = part('Hand_' + (m > 0 ? 'R' : 'L'), V(0, 0, GX * m), V(0, 0, 0), parts.SteeringWheel), G = (k, ...gs) => gs.forEach(g => { turn(g); hn(k, m > 0 ? g : flipZ(g)); });
    for (let i = 0; i < 4; i++) { const y = [.0300, .0102, -.0098, -.0285][i], q = [.97, 1.03, 1, .86][i], w = [.0094, .0097, .0093, .0083][i], b = [.002, 0, -.0005, -.0015][i]; // knuckle, middle joint, end joint, tip
      G('glove', limb([V(.0330, y * .96, .012), V(.0365, y, -.0125), V(.0215 + b, y, -.0350 * q), V(-.0050, y * .98, -.0352 * q), V(-.0235 * q, y * .96, -.0215)], [w * 1.12, w * 1.14, w * 1.03, w * .95, w * .84], { seg: 34, n: 16 }));
      G('pad', blob(.0435, y, -.0130, .0040, .0062, .0095)); }
    G('glove', limb([V(.0215, -.004, .098), V(.0275, -.003, .062), V(.0335, .001, .024), V(.0345, .001, -.006)], [.0195, .0170, .0150, .0125], { up: V(1, 0, 0), flat: [1.25, 1.75, 2.5, 3.05], seg: 34, n: 28 }),
      limb([V(.0180, .004, .080), V(.0135, .024, .055), V(.0080, .0360, .0395), V(-.0110, .0460, .0270), V(-.0310, .0495, .0215)], [.0155, .0150, .0124, .0108, .0092], { up: V(1, 0, 0), seg: 34, n: 18 }), blob(.0220, -.004, .092, .0215, .0235, .0230));
    for (const y of [-.0165, -.001, .0145]) G('pad', limb([V(.0445, y * .8, .058), V(.0487, y, .026), V(.0475, y * 1.1, .002)], [.0014, .0020, .0014], { up: V(1, 0, 0), flat: 1.8, n: 10 })); // back-of-hand ribs
    G('pad', limb([V(.0085, .0255, .0640), V(.0020, .0370, .0480), V(-.0120, .0480, .0365), V(-.0275, .0520, .0290)], [.0028, .0042, .0036, .0026], { up: V(0, .5, 1), flat: 2, n: 12, seg: 26 }), // grip patch along the thumb
      limb([V(.0060, -.006, .0800), V(.0140, -.012, .0480), V(.0200, -.016, .0220)], [.0050, .0062, .0045], { up: V(1, 0, 0), flat: 3, n: 14 }));
    hn.done(); }

  // Arms: rigid upper arm and forearm, jointed at the elbow. Bone lengths never change; pose() solves the angles.
  const UA = .285, FA_ = .262, SH = V(-.190, .528, .155);
  for (const m of [1, -1]) { const k = m > 0 ? 'R' : 'L', u = part('UpperArm_' + k, V(SH.x, SH.y, SH.z * m), V(0, 0, 0), D), f = part('Forearm_' + k, V(0, UA, 0), V(0, 0, 0), parts['UpperArm_' + k]);
    u('suit', limb([V(0, -.045, 0), V(0, UA * .5, 0), V(0, UA + .036, 0)], [.052, .046, .0400], { up: V(0, 0, 1), n: 28, seg: 56, fold: .0026 })); u.done();
    f('suit', limb([V(0, -.036, 0), V(0, FA_ * .4, 0), V(0, FA_ - .022, 0)], [.0400, .0380, .0290], { up: V(0, 0, 1), n: 28, seg: 56, fold: .0020 }));
    f('pad', limb([V(0, FA_ - .058, 0), V(0, FA_ - .030, 0), V(0, FA_ + .010, 0)], [.0305, .0290, .0242], { up: V(0, 0, 1), n: 28, seg: 30 })); f('glove', new THREE.TorusGeometry(.0272, .0024, 10, 36).rotateX(Math.PI / 2).translate(0, FA_ - .016, 0)); f.done(); }

  // Legs: rigid thigh and shin with a knee, and a race boot that rolls on its heel. The pedals hinge at the heel, so the sole never slides on the plate.
  const TL = .440, SL = .430, HIP = V(-.055, .285, .085), HEEL = V(.841, .232, .085), REST = 1.15, PUSH = { R: .25, L: .13 }; // throttle travels further than the stiff brake
  const pe = part('Pedals');
  for (const m of [1, -1]) { const k = m > 0 ? 'R' : 'L', t = part('Thigh_' + k, V(HIP.x, HIP.y, HIP.z * m), V(0, 0, 0), D), n = part('Shin_' + k, V(0, TL, 0), V(0, 0, 0), parts['Thigh_' + k]), b = part('Boot_' + k, V(0, SL, 0), V(0, 0, 0), parts['Shin_' + k]);
    t('suit', limb([V(0, -.050, 0), V(0, TL * .45, 0), V(0, TL + .044, 0)], [.079, .066, .0500], { up: V(0, 0, 1), n: 32, seg: 64, fold: .0030 })); t.done();
    n('suit', limb([V(0, -.040, 0), V(0, SL * .30, 0), V(0, SL * .62, 0), V(0, SL - .030, 0)], [.0500, .0530, .0435, .0360], { up: V(0, 0, 1), n: 32, seg: 60, fold: .0024 }));
    n('pad', limb([V(0, SL - .085, 0), V(0, SL - .040, 0), V(0, SL + .012, 0)], [.0385, .0375, .0330], { up: V(0, 0, 1), n: 28, seg: 30 })); n('glove', new THREE.TorusGeometry(.0378, .0026, 10, 36).rotateX(Math.PI / 2).translate(0, SL - .062, 0)); n.done();
    const F = (q, ...g) => g.forEach(o => b(q, m > 0 ? o : flipZ(o))); // boot, drawn flat: x to the toe, y up, origin at the ankle
    F('glove', limb([V(-.040, -.040, 0), V(.010, -.034, 0), V(.070, -.044, .002), V(.130, -.0535, .003), V(.190, -.0580, -.004)], [.0300, .0340, .0270, .0205, .0150], { up: V(0, 1, 0), flat: [1.0, 1.05, 1.5, 2.2, 2.4], n: 30, seg: 50 }), blob(0, -.006, 0, .0370, .0390, .0340), blob(-.022, -.026, 0, .0250, .0380, .0280));
    F('pad', limb([V(-.0545, -.0200, 0), V(-.0530, -.0520, 0), V(-.0380, -.0690, 0), V(.030, -.0690, 0), V(.120, -.0700, .003), V(.198, -.0670, -.004)], [.0045, .0060, .0062, .0056, .0058, .0062], { up: V(.7, .7, 0), flat: [3.2, 4.2, 5.0, 5.0, 7.6, 5.4], n: 30, seg: 50 }));
    F('pad', limb([V(.036, -.0060, 0), V(.075, -.0190, .002), V(.112, -.0325, .003)], [.0040, .0040, .0030], { up: V(0, 1, 0), flat: 5, n: 16 })); for (const [x, y] of [[.040, -.0025], [.066, -.0120], [.092, -.0220]]) F('white', limb([V(x, y - .006, -.021), V(x + .002, y + .002, 0), V(x, y - .006, .023)], [.0022, .0022], { up: V(1, 0, 0), flat: .8, n: 10 }));
    F('pad', new THREE.TorusGeometry(.0072, .0022, 8, 24).rotateY(Math.PI / 2).translate(-.056, .012, 0)); b.done();
    // Pedal, in the same flat frame but with its origin on the heel point
    const p = part(m > 0 ? 'Pedal_Throttle' : 'Pedal_Brake', V(HEEL.x, HEEL.y, HEEL.z * m), V(0, 0, 0), parts.Pedals), w = m > 0 ? .036 : .044;
    p('metal', box(.128, .0060, w * 2, .124, -.0045, 0), new THREE.CylinderGeometry(.0085, .0085, w * 1.7, 24).rotateX(Math.PI / 2).translate(0, -.0130, 0)); p('carbon', box(.190, .0150, .0100, .092, -.0140, -.018), box(.190, .0150, .0100, .092, -.0140, .018), box(.130, .0300, .0035, .124, .0060, w + .0016), box(.130, .0300, .0035, .124, .0060, -w - .0016));
    for (let i = 0; i < 7; i++) p('dark', box(.0050, .0016, w * 1.75, .072 + i * .0175, -.0012, 0)); p(m > 0 ? 'green' : 'red', box(.0060, .0070, w * 2, .1900, -.0040, 0)); p.done();
    const c = part('Cylinder_' + k, V(1.130, .350, HEEL.z * m), V(0, 0, 0), parts.Pedals), o = part('Rod_' + k, V(.90, .34, HEEL.z * m), V(0, 0, 0), parts.Pedals); // master cylinder and pushrod
    c('metal', new THREE.CylinderGeometry(.0150, .0150, .105, 28).translate(0, .0525, 0)); c('dark', new THREE.CylinderGeometry(.0175, .0175, .012, 28).translate(0, .101, 0), new THREE.CylinderGeometry(.0175, .0175, .020, 28).translate(0, .010, 0)); if (m < 0) c('red', new THREE.CylinderGeometry(.0110, .0110, .036, 20).rotateZ(Math.PI / 2).translate(.020, .045, 0)); c.done();
    o('metal', new THREE.CylinderGeometry(.0048, .0048, .140, 16).translate(0, .070, 0), new THREE.SphereGeometry(.0095, 18, 12)); o.done();
    pe('carbon', box(.075, .046, .098, HEEL.x - .012, .206, HEEL.z * m), box(.018, .040, .098, HEEL.x - .056, .234, HEEL.z * m, .35), box(.050, .070, .060, 1.160, .350, HEEL.z * m)); }
  pe('carbon', box(.36, .012, .300, .995, .196, 0)); pe.done();

  // Engine cover, airbox and fin
  const coverRows = [
    [-.42, .765, .965, .105, .5, 2.3, 2.4], [-.52, .62, .985, .135, .45, 2.1, 2.4], [-.70, .36, .985, .205, .32, 1.75, 2.4], [-.95, .16, .945, .255, .27, 1.6, 2.5],
    [-1.35, .125, .815, .245, .27, 1.6, 2.5], [-1.75, .150, .645, .170, .32, 1.7, 2.4], [-2.10, .195, .480, .095, .45, 2, 2.2], [-2.32, .235, .395, .055, .5, 2.2, 2.2]];
  const ec = part('EngineCover', V(0, 0, 0), V(-.1, .5, 0));
  const coverShell = loft(coverRows, { steps: 90, n: 64 }); ec('cover', coverShell);
  const air = intake(coverRows, -.42, .16); ec('cover', edgeUV(air.lip)); ec('dark', air.duct);
  ec('carbon', skin([ringAt(coverRows, -2.32), shrink(ringAt(coverRows, -2.32), .8, -.02)], { cap1: true }));
  ec('metal', new THREE.CylinderGeometry(.034, .034, .12, 24, 1, true).rotateZ(Math.PI / 2).translate(-2.37, .335, 0));
  ec('dark', new THREE.CircleGeometry(.033, 24).rotateY(-Math.PI / 2).translate(-2.40, .335, 0));
  ec.panel('rearSide', plate([[-.98, .92], [-1.30, .905], [-1.75, .845], [-2.02, .79], [-2.04, .60], [-1.98, .53], [-1.60, .68], [-1.25, .80]], 0, .010));

  // Sidepods
  const podRows = [
    [.40, .335, .600, .205, .62, 3.2, 2.6, .500], [.30, .30, .625, .232, .66, 3.1, 2.1, .502], [.05, .24, .635, .262, .72, 3, 1.7, .500], [-.35, .17, .605, .275, .74, 2.8, 1.5, .480],
    [-.80, .11, .500, .262, .70, 2.5, 1.5, .420], [-1.25, .09, .355, .225, .62, 2.3, 1.7, .325], [-1.70, .085, .225, .150, .55, 2.1, 2, .215]];
  const sp = part('Sidepods', V(0, 0, 0), V(0, .22, 0));
  const podR = loft(podRows, { steps: 70, n: 56 }), podL = flipZ(podR); sp('podR', podR); sp('podL', podL);
  const pi = intake(podRows, .40, .22); sp('podR', edgeUV(pi.lip)); sp('podL', edgeUV(flipZ(pi.lip))); sp.both('dark', pi.duct);

  // Floor, edge wings, strakes, diffuser
  const fl = part('Floor', V(0, 0, 0), V(0, -.16, 0));
  const fs = new THREE.Shape(), F = [[1.18, .16], [1.12, .40], [.86, .60], [.45, .74], [-.3, .77], [-1.0, .75], [-1.28, .62], [-1.40, .44], [-1.85, .40]];
  fs.moveTo(1.18, 0); F.forEach(p => fs.lineTo(...p)); [...F].reverse().forEach(([x, z]) => fs.lineTo(x, -z)); fs.closePath();
  fl('carbon', mergeVertices(new THREE.ExtrudeGeometry(fs, { depth: .018, bevelEnabled: true, bevelSize: .006, bevelThickness: .004, bevelSegments: 2 }).rotateX(Math.PI / 2).translate(0, .078, 0)));
  fl('pad', box(2.9, .02, .30, -.35, .048, 0));
  fl.both('carbon', wing(z => foil(-.42 - (z - .70) * .6, .115, z, .55, 3, .03, .03), .70, .80, 3));
  for (let i = 0; i < 4; i++) fl.both('carbon', plate([[1.15 - i * .07, .07], [1.18 - i * .08, .17 - i * .012], [1.02 - i * .09, .20 - i * .012], [.62 - i * .05, .13], [.60 - i * .05, .07]], .20 + i * .125, .007));
  const dif = [-1.80, -1.95, -2.10, -2.24].map((x, i) => { const y = [.07, .10, .16, .25][i], w = [.40, .43, .46, .48][i]; return [V(x, y, w), V(x, y + .012, w), V(x, y + .012, -w), V(x, y, -w)]; });
  fl('carbon', skin(dif, { cap0: true, cap1: true }));
  for (const z of [.12, .25, .37, .475]) fl.both('carbon', plate([[-1.78, .055], [-1.80, .075], [-2.10, .165], [-2.24, .255], [-2.25, .08], [-2.0, .055]], z, .007));

  // Front wing: four elements plus endplates
  const fw = part('FrontWing', V(0, 0, 0), V(.55, 0, 0)), HS = .925;
  const hinge = V(2.53, .160, .085), outer = V(2.345, .122, HS), flaps = [1, -1].map(m => part('FrontFlap_' + (m > 0 ? 'R' : 'L'), V(hinge.x, hinge.y, hinge.z * m), V(0, 0, 0), parts.FrontWing));
  const El = [[0, .078, .235, 3], [-.205, .112, .165, 13], [-.350, .160, .140, 23], [-.468, .222, .120, 33]];
  El.forEach(([dx, y, c, deg], k) => {
    const f = z => { const s = Math.abs(z) / HS, sw = .20 * s ** 1.7, drop = k * (.020 * s * s), ch = c * (1 - .16 * s * s); return foil(2.88 - sw + dx * (1 - .10 * s), y - drop + .012 * Math.cos(s * 3), z, ch, deg - k * 3 * s, .095, .07); };
        if (k > 1) { const g = wing(f, .085, HS - .008, 20), l = flipZ(g); flaps[0]('panels', panelUV(g, 'front').translate(-hinge.x, -hinge.y, -hinge.z)); flaps[1]('panels', panelUV(l, 'front').translate(-hinge.x, -hinge.y, hinge.z)); }
    else k ? fw.panel('front', wing(f, .085, HS, 20), true) : fw('carbon', wing(f, -HS, HS, 40));
  });
  fw.panel('frontSide', plate([[2.74, .055], [2.70, .14], [2.52, .27], [2.24, .33], [2.14, .30], [2.16, .10], [2.24, .05]], HS + .006, .012), true);
  fw.both('carbon', wing(z => foil(2.60, .150, z, .30, 12, .05, .05), HS + .012, HS + .058, 3), plate([[2.76, .045], [2.16, .040], [2.16, .058], [2.75, .062]], HS + .03, .045, false));
  fw.panel('frontSide', plate([[2.70, .09], [2.66, .22], [2.46, .24], [2.52, .15], [2.60, .09]], .052, .012), true);
  for (const z of [.215, .80]) fw.both('carbon', plate([[2.66, .10], [2.62, .125], [2.40, .205], [2.37, .18], [2.54, .09]], z, .004));

  flaps.forEach(f => f.done());

  // Rear wing, beam wing, pylon, rain light
  const rw = part('RearWing', V(0, 0, 0), V(-.6, .12, 0)), RS = .505;
  const dip = z => .035 * (1 - Math.min(1, Math.abs(z) / RS) ** 2);
  rw('carbon', wing(z => foil(-2.16, .800 - dip(z), z, .285, 9, .11, .09), -RS, RS, 28));
  const HI = V(-2.560, .962, 0), rf = part('RearFlap', HI, V(0, 0, 0), parts.RearWing); // hinged at its trailing edge, like DRS
  rf('panels', panelUV(wing(z => foil(-2.418, .868 - dip(z) * .5, z, .175, 34, .10, .07), -RS + .004, RS - .004, 28), 'rear').translate(-HI.x, -HI.y, 0)); rf.done();
  rw('carbon', limb([V(-2.30, .800, 0), V(-2.40, .842, 0), V(-2.47, .885, 0)], [.011, .012, .008], { up: V(0, 0, 1), flat: 1.6 }));
  rw.panel('rearSide', plate([[-2.10, .90], [-2.13, .935], [-2.56, .985], [-2.59, .95], [-2.58, .66], [-2.52, .56], [-2.24, .56], [-2.12, .68]], RS + .008, .014), true);
  rw.both('carbon', plate([[-2.24, .57], [-2.52, .57], [-2.50, .42], [-2.44, .26], [-2.24, .25], [-2.20, .36]], RS - .004, .012));
  rw('carbon', wing(z => foil(-2.20, .385 + .03 * (z / RS) ** 2, z, .20, 14, .09, .08), -RS, RS, 16), wing(z => foil(-2.35, .455 + .03 * (z / RS) ** 2, z, .13, 28, .09, .07), -RS, RS, 16));
  rw.both('carbon', plate([[-2.12, .36], [-2.17, .62], [-2.20, .775], [-2.36, .80], [-2.32, .60], [-2.27, .36]], .075, .010));
  rw('dark', box(.05, .13, .07, -2.42, .30, 0).translate(0, -.045, 0)); rw('light', box(.012, .10, .045, -2.450, .255, 0));

  // Wheels: each is its own node, pivoted at the hub
  const FA = 1.72, RA = -1.68, R = .36;
  const axle = { F: { x: FA, w: .315, z: .835 }, R: { x: RA, w: .405, z: .790 } };
  for (const [ax, { x, w, z }] of Object.entries(axle)) for (const side of [1, -1]) {
    const nm = 'Wheel_' + ax + (side > 0 ? 'R' : 'L');
    const wh = part(nm, V(x, R, z * side), V(0, 0, .42 * side)), h = w / 2;
    const L = (pts, seg = 72) => { const g = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), seg).rotateX(Math.PI / 2); return side > 0 ? g : g.rotateY(Math.PI); };
    const orient = g => side > 0 ? g : g.rotateY(Math.PI);
    wh('tyre', L([[.228, -h + .012], [.245, -h + .004], [.300, -h], [.330, -h + .010], [.350, -h + .032], [.358, -h + .06], [R, -h * .4], [R, h * .4], [.358, h - .06], [.350, h - .032], [.330, h - .010], [.300, h], [.245, h - .004], [.228, h - .012]]));
    { const g = L([[.329, h - .0080], [.300, h + .0016], [.252, h - .0018]], 96), T = g.attributes.uv; for (let i = 0; i < T.count; i++) T.setXY(i, 1 - T.getX(i), 1 - T.getY(i)); wh('band', g); }
    wh('rim', L([[.205, -h + .02], [.232, -h + .008], [.228, -h + .03], [.215, -h + .06], [.212, h - .07], [.226, h - .03], [.234, h - .008], [.222, h - .004], [.208, h - .03], [.196, h - .08], [.196, -h + .06], [.205, -h + .02]]));
    wh('dark', L([[.001, h - .125], [.20, h - .125]]), L([[.20, -h + .05], [.001, -h + .05]]));
    for (let i = 0; i < 10; i++) for (const o of [-.085, .085]) {
      const a = i / 10 * Math.PI * 2, p = (r, t, zz) => V(Math.cos(a + t) * r, Math.sin(a + t) * r, zz);
      const A = p(.045, o * .8, h - .062), B = p(.215, o * 1.5, h - .024), d = B.clone().sub(A), g = new THREE.CylinderGeometry(1, 1, d.length(), 8);
      const yy = d.clone().normalize(), zz = V(0, 0, 1).addScaledVector(yy, -yy.z).normalize(), xx = yy.clone().cross(zz);
      wh('rim', orient(g.applyMatrix4(new THREE.Matrix4().makeBasis(xx.multiplyScalar(.0075), yy, zz.multiplyScalar(.016)).setPosition(A.add(B).multiplyScalar(.5)))));
    }
    wh('rim', L([[.062, h - .10], [.062, h - .055], [.050, h - .045], [.001, h - .043]], 32));
    wh('accent', orient(new THREE.CylinderGeometry(.026, .030, .032, 6).rotateX(Math.PI / 2).translate(0, 0, h - .030)));
    wh.done();
  }

  // Suspension and brake ducts
  const su = part('Suspension');
  const seat = (x, y, out, rx, rt) => { const rows = x > 0 ? chassisRows : coverRows, z = halfZ(rows, x, y); su.both('carbon', strut(V(x, y, z - .035), out, rx, rt), blob(x, y, z, .040, .017, .012)); };
  seat(1.97, .375, V(1.73, .500, .70)); seat(1.42, .470, V(1.71, .500, .70)); seat(1.97, .235, V(1.73, .225, .70)); seat(1.40, .225, V(1.71, .225, .70));
  seat(1.58, .430, V(1.70, .245, .68), .018, .010); seat(1.90, .315, V(1.84, .400, .70), .016, .008);
  seat(-1.32, .420, V(-1.66, .510, .62)); seat(-1.98, .390, V(-1.70, .510, .62)); seat(-1.30, .235, V(-1.66, .215, .62)); seat(-2.02, .270, V(-1.70, .215, .62));
  seat(-1.50, .480, V(-1.66, .235, .62), .018, .010); seat(-1.68, .335, V(-1.68, .36, .62), .024, .022);
  for (const [x, z] of [[FA, .725], [RA, .655]]) su.both('dark', new THREE.CylinderGeometry(.185, .165, .14, 40).rotateX(Math.PI / 2).translate(x, R, z));
  su.both('carbon', plate([[1.90, .20], [1.93, .36], [1.88, .52], [1.72, .55], [1.62, .40], [1.70, .18]], .635, .014), plate([[-1.48, .20], [-1.45, .38], [-1.52, .55], [-1.70, .57], [-1.80, .40], [-1.72, .18]], .575, .014));

  for (const f of [ch, hd, dr, he, sw, ec, sp, fl, fw, rw, su]) f.done();
  // ---- moving parts. steer: -1 (left) .. 1 (right); wings: 0 closed .. 1 open; look: head turn in radians
  const Zq = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), -TILT), q = new THREE.Quaternion(), axis = outer.clone().sub(hinge).normalize();
  for (const k of ['FR', 'FL', 'RR', 'RL']) parts['Wheel_' + k].rotation.order = 'YXZ';
  const LOCK = 1.15; // steering-wheel travel each way, radians
  function pose({ steer = 0, wings = 0, look = steer * .26, throttle = 0, brake = 0, up = 0, down = 0, g = -brake * 4 + throttle * .8 } = {}) {
    const Q = parts.SteeringWheel.quaternion.copy(Zq).multiply(q.setFromAxisAngle(V(1, 0, 0), steer * LOCK));
    parts.Helmet.rotation.set(steer * .10, -look, g * .016); parts.Paddle_R.rotation.y = -up * .11; parts.Paddle_L.rotation.y = down * .11; // braking throws the head forward
    for (const m of [1, -1]) { // each hand turns freely about its grip; pick the angle that keeps the wrist straightest
      let best; const N = 24, cost = [];
      const solve = a => { const hq = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), a), T = V(-.092, -.004, .022 * m).applyQuaternion(hq).add(V(0, 0, GX * m)).applyQuaternion(Q).add(PIV), S0 = V(SH.x, SH.y, SH.z * m);
        const e = T.clone().sub(S0); let d = e.length(); e.normalize();
        const slack = (UA + FA_) * .985, reach = Math.max(0, d - slack + .03); const give = Math.min(.09, reach * reach / (reach + .03) * 1.6); S0.addScaledVector(e, give); d = Math.min(d - give, slack); // the shoulder blade slides forward before the arm locks out
        const ca = (UA * UA + d * d - FA_ * FA_) / (2 * UA * d), P = V(0, -1, .12 * m); P.addScaledVector(e, -P.dot(e)).normalize();
        const E = S0.clone().addScaledVector(e, UA * ca).addScaledVector(P, UA * Math.sqrt(1 - ca * ca)), back = V(-.985, -.03, -.165 * m).applyQuaternion(hq).applyQuaternion(Q), fore = T.clone().sub(E).normalize();
        const bend = back.angleTo(fore.clone().negate()); return { a, E, T, S0, fore, n: e.clone().cross(P).normalize(), bend, c: bend * bend + .30 * a * a }; };
      for (let i = 0; i <= N; i++) { const t = solve(lerp(-.55, .55, i / N)); cost.push(t.c); if (!best || t.c < best.c) { best = t; best.i = i; } }
      if (best.i > 0 && best.i < N) { const [l, c, r] = [cost[best.i - 1], best.c, cost[best.i + 1]]; best = solve(best.a + .5 * (l - r) / (l - 2 * c + r) * 1.1 / N); }
      const k = m > 0 ? 'R' : 'L', basis = y => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(best.n, y, best.n.clone().cross(y)));
      const uq = basis(best.E.clone().sub(best.S0).normalize()), fq = basis(best.fore);
      parts['Hand_' + k].rotation.y = best.a; parts['UpperArm_' + k].position.copy(best.S0); parts['UpperArm_' + k].quaternion.copy(uq); parts['Forearm_' + k].quaternion.copy(uq.invert().multiply(fq)); pose.info ??= {}; pose.info[k] = best;
    }
    for (const m of [1, -1]) { const k = m > 0 ? 'R' : 'L', on = m > 0 ? throttle : brake, th = REST - on * PUSH[k], H = V(HEEL.x, HEEL.y, HEEL.z * m);
      const lift = m > 0 ? .05 * Math.max(0, 1 - on * 9) * Math.min(1, brake * 5) : .06 * Math.max(0, 1 - on * 9), fa = th + lift; // an idle foot hovers just off its pedal
      const at = (a, x, y) => V(H.x + Math.cos(a) * x - Math.sin(a) * y, H.y + Math.sin(a) * x + Math.cos(a) * y, H.z), A = at(fa, .045, .0752), P0 = V(HIP.x, HIP.y, HIP.z * m);
      const e = A.clone().sub(P0), d = Math.min(e.length(), (TL + SL) * .9995); e.normalize(); const ca = (TL * TL + d * d - SL * SL) / (2 * TL * d), P = V(0, 1, .55 * m); P.addScaledVector(e, -P.dot(e)).normalize();
      const K = P0.clone().addScaledVector(e, TL * ca).addScaledVector(P, TL * Math.sqrt(1 - ca * ca)), n = e.clone().cross(P).normalize(), aim = (from, to) => { const y = to.clone().sub(from).normalize(); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(n, y, n.clone().cross(y))); };
      const tq = aim(P0, K), sq = aim(K, A), bq = new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), fa); parts['Thigh_' + k].quaternion.copy(tq); parts['Boot_' + k].quaternion.copy(sq.clone().invert().multiply(bq)); parts['Shin_' + k].quaternion.copy(tq.invert().multiply(sq));
      parts[m > 0 ? 'Pedal_Throttle' : 'Pedal_Brake'].rotation.z = th; const R = at(th, .120, -.022), B = parts['Cylinder_' + k].position, u = V(0, 1, 0), dir = B.clone().sub(R).normalize(); parts['Rod_' + k].position.copy(R); parts['Rod_' + k].quaternion.setFromUnitVectors(u, dir); parts['Cylinder_' + k].quaternion.setFromUnitVectors(u, dir.negate());
      pose.legs ??= {}; pose.legs[k] = { K, A, knee: Math.acos(Math.min(1, (TL * TL + SL * SL - d * d) / (2 * TL * SL))), reach: P0.distanceTo(A) }; }
    parts.Wheel_FR.rotation.y = parts.Wheel_FL.rotation.y = -steer * .32;
    parts.RearFlap.rotation.z = wings * .52;
    parts.FrontFlap_R.quaternion.setFromAxisAngle(axis, wings * .27);
    parts.FrontFlap_L.quaternion.setFromAxisAngle(V(-axis.x, -axis.y, axis.z), wings * .27);
  }
  function clips() { // the same movements as animation clips, for game engines
    const make = (name, nodes, from, to, key) => { const T = [], V4 = nodes.map(() => []), Ps = nodes.map(() => []);
      for (let i = 0; i <= 20; i++) { T.push(i / 20); pose({ [key]: lerp(from, to, i / 20) }); nodes.forEach((n, k) => { V4[k].push(...parts[n].quaternion.toArray()); Ps[k].push(...parts[n].position.toArray()); }); }
      return new THREE.AnimationClip(name, 1, nodes.flatMap((n, k) => [new THREE.QuaternionKeyframeTrack(n + '.quaternion', T, V4[k]), ...(/^(UpperArm|Rod)/.test(n) ? [new THREE.VectorKeyframeTrack(n + '.position', T, Ps[k])] : [])])); };
    const c = [make('WingsOpen', ['RearFlap', 'FrontFlap_R', 'FrontFlap_L'], 0, 1, 'wings'), make('SteerLeftToRight', ['SteeringWheel', 'Helmet', 'Hand_R', 'Hand_L', 'UpperArm_R', 'UpperArm_L', 'Forearm_R', 'Forearm_L', 'Wheel_FR', 'Wheel_FL'], -1, 1, 'steer'), make('Throttle', ['Thigh_R', 'Shin_R', 'Boot_R', 'Pedal_Throttle', 'Rod_R', 'Cylinder_R', 'Helmet'], 0, 1, 'throttle'), make('Brake', ['Thigh_L', 'Shin_L', 'Boot_L', 'Thigh_R', 'Shin_R', 'Boot_R', 'Pedal_Brake', 'Rod_L', 'Cylinder_L', 'Helmet'], 0, 1, 'brake'), make('ShiftUp', ['Paddle_R'], 0, 1, 'up'), make('ShiftDown', ['Paddle_L'], 0, 1, 'down')];
    pose(); return c;
  }
  const jobs = [{ material: M.chassis, size: 2048, geos: [shell] }, { material: M.cover, size: 2048, geos: [coverShell] }, { material: M.podR, size: 1024, geos: [podR] }, { material: M.podL, size: 1024, geos: [podL] }, { material: M.panels, size: 2048, geos: panelQuads() }];
  const livery = (renderer, key) => applyLivery(renderer, TEAMS[key], jobs, M, cv);
  const dash = (o = {}) => { drawScreen(cv.dash, o); drawLeds(cv.leds, o.rpm ?? 0, o.flash); };
  drawFace(cv.face); dash(); pose();
  return { car, parts, M, pose, clips, livery, tyres: k => tyres(cv.side, k), dash, drawFace: () => drawFace(cv.face) };
}
