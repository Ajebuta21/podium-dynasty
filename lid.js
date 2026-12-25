// The outline of a race helmet, shared by the drivers' own helmets and the pit crew's
import * as THREE from 'three';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
// Helmet surface, addressed by heading (az, 0 = straight ahead) and height (dy, -1..1)
// The shell is not a ball: a long skull, a flat brow, straight cheeks, a chin bar that stands out in front of the visor and a wide opening for the neck
export const rise = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, CROWN = 2.12;
export function headAt(az, dy, off = 0) {
  const p = dy > 0 ? CROWN : 4.6, c = Math.max(0, 1 - Math.abs(dy) ** p) ** (1 / p), C = Math.cos(az), S = Math.sin(az), e = 2 + .45 * rise(.8, .05, dy), k = (Math.abs(C) ** e + Math.abs(S) ** e) ** (-1 / e);
  const chin = .027 * rise(-.19, -.40, dy) * (1 - .72 * rise(-.62, -.95, dy)), brow = .004 * Math.exp(-(((dy - .46) / .13) ** 2)), nape = .007 * Math.exp(-(((dy + .02) / .4) ** 2)) - .010 * rise(-.55, -.87, dy);
  const x = C * k * (C > 0 ? .139 * c + chin + brow : .153 * c + nape), z = S * k * .1215 * c * (1 - .05 * Math.max(0, dy)), y = dy * (dy > 0 ? .135 : .148) - .012 * rise(-.35, -.87, dy) * C;
  const n = V(C * k * c / .15, dy / .14, S * k * c / .12).normalize(); return V(x, y, z).addScaledVector(n, off);
}
export const crownAt = (x, z, off = 0) => headAt(Math.atan2(z, x), Math.max(0, 1 - Math.hypot(x, z) ** CROWN) ** (1 / CROWN), off); // a place on top, seen from above: x and z from -1 to 1
// The visor: a curved shield, tall in front and drawn in to its pivots at the sides. u runs from ear to ear, v from the lower edge to the upper
export const SHIELD = { A: 1.30, up: u => .335 - .09 * Math.abs(u) ** 3, lo: u => -.205 + .175 * Math.abs(u) ** 2.4 }, shieldAt = (u, v, off = 0) => { const hi = SHIELD.up(u), lo = SHIELD.lo(u), m = (hi + lo) / 2, h = (hi - lo) / 2 * Math.sqrt(Math.max(0, 1 - Math.abs(u) ** 9)); return headAt(u * SHIELD.A, m + (v * 2 - 1) * h, off); };
