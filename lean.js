// Work the eye never sees, left out: far pieces of big meshes, light stand-ins for shadows, parts hidden inside the car.
import * as THREE from 'three';

// Light mode, read by everything that draws people and cars
export const LEAN = { on: false };

// A lighter index for the same points: corners that sit within one cell share a corner. Everything else about the mesh stays
export function light(geo, cell) { const p = geo.attributes.position, ix = geo.index, n = ix ? ix.count : p.count, at = new Map(), rep = i => { const k = Math.round(p.getX(i) / cell) + ',' + Math.round(p.getY(i) / cell) + ',' + Math.round(p.getZ(i) / cell); if (!at.has(k)) at.set(k, i); return at.get(k); }, out = [], seen = new Set();
  for (let i = 0; i < n; i += 3) { const a = rep(ix ? ix.getX(i) : i), b = rep(ix ? ix.getX(i + 1) : i + 1), c = rep(ix ? ix.getX(i + 2) : i + 2); if (a === b || b === c || a === c) continue; const k = [a, b, c].sort((x, y) => x - y).join(); if (seen.has(k)) continue; seen.add(k); out.push(a, b, c); }
  const g = new THREE.BufferGeometry(); for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]); g.setIndex(out); g.boundingSphere = geo.boundingSphere?.clone() || null; return g; }

// One huge mesh becomes many that share its points; the ones out of sight are skipped by the renderer
export function slice(mesh, keyOf) { const g = mesh.geometry, p = g.attributes.position, ix = g.index.array, cells = new Map(); for (let i = 0; i < ix.length; i += 3) { const k = keyOf(p, ix[i], i / 3); let c = cells.get(k); if (!c) cells.set(k, c = []); c.push(ix[i], ix[i + 1], ix[i + 2]); }
  const v = new THREE.Vector3(), out = []; for (const list of cells.values()) { const q = new THREE.BufferGeometry(); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setIndex(list); const b = new THREE.Box3(); for (const i of list) b.expandByPoint(v.fromBufferAttribute(p, i)); q.boundingBox = b; q.boundingSphere = b.getBoundingSphere(new THREE.Sphere()); const o = new THREE.Mesh(q, mesh.material); o.castShadow = mesh.castShadow; o.receiveShadow = mesh.receiveShadow; o.renderOrder = mesh.renderOrder; out.push(o); mesh.parent.add(o); } mesh.parent.remove(mesh); return out; }

// Shadows are drawn from lighter shapes than the picture. The swap happens between the two passes of one frame
export function shadeWith(scene, sun) { const list = new Map(), was = []; const first = sun.shadow.updateMatrices; sun.shadow.updateMatrices = function (l) { first.call(this, l); if (was.length) return; for (const [m, f] of list) { const g = typeof f === 'function' ? f(m) : f; if (g && g !== m.geometry) { was.push(m, m.geometry); m.geometry = g; } } };
  scene.onAfterRender = () => { while (was.length) { const g = was.pop(); was.pop().geometry = g; } }; return { set: (m, f) => list.set(m, f), drop: m => list.delete(m) }; }

// The player's car: what sits in the footwell and inside the helmet is only there for the cameras that can see it
export function carSaver(car, shade) { const inner = [], soft = []; car.traverse(o => { if (!o.isMesh) return; const n = o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count; if (/^(Cabin_|Boot_|Rod_|Cylinder_|Pedal|Helmet_Interior|Helmet_Padding|Paddle_|SteeringWheel_(Padding|Interior|Button|WheelFace|Display|ShiftLights))/.test(o.name)) inner.push(o); else if (o.name === 'Driver_Suit') soft.push([o, o.geometry, light(o.geometry, .016)]); else if (n > 9000 && !o.isSkinnedMesh && !/_Paint_(Chassis|EngineCover|Sidepod|Wings)/.test(o.name)) soft.push([o, o.geometry, light(o.geometry, /^Helmet/.test(o.name) ? .004 : .009)]); else if (/^Hand_._glove$/.test(o.name)) soft.push([o, o.geometry, light(o.geometry, .007)]); if (o.castShadow && n > 6000 && !o.isSkinnedMesh) shade.set(o, light(o.geometry, .03)); });
  let was = null; return cam => { const near = car.position.distanceTo(cam.position) * Math.tan(cam.fov * Math.PI / 360) < (LEAN.on ? 1.2 : 2.3); if (near === was) return; was = near; for (const o of inner) o.layers.mask = near ? 1 : 0; for (const [o, a, b] of soft) o.geometry = near ? a : b; }; }
