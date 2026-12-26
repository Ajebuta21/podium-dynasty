// The controls on a touch screen: steering under one thumb, pedals and Boost under the other. Everything is progressive:
// how far the thumb goes is how much you get. The same rules as scripts/thumbs.gd in the Godot version.
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), REACH = 84;

// low on the pedal is a touch, the upper part is all of it
export const depth = (r, y) => .12 + .88 * clamp((r.top + r.height * .94 - y) / (r.height * .74)) ** 1.35;
// fine around the middle and quick at the end, so small corrections stay small
export const curve = p => Math.abs(p) > .03 ? p * (.58 + .42 * p * p) : 0;

// kind(): 'slide', 'buttons' or anything else for no steering here. sens(): 0.6 calm to 1.5 quick. auto(): the car accelerates by itself. swap(): steer with the right thumb
export function makeThumbs(root, { kind, sens, auto, swap, buzz = () => { } }) {
  const $ = s => root.querySelector(s), E = { pad: $('#pad'), rack: $('#rack'), run: $('#run'), knob: $('#knob'), yoke: $('#knob svg'), al: $('#al'), ar: $('#ar'), brake: $('#brake'), gas: $('#gas'), boost: $('#boost') };
  const T = { brake: 0, gas: 0, boost: false, push: 0, room: [0, 0] }, id = { steer: null, brake: null, gas: null, boost: null };
  let from = 0, far = REACH, box = {}, shown = [0, 0];
  const inside = (r, x, y, m = 0) => r && r.width && x > r.left - m && x < r.right + m && y > r.top - m && y < r.bottom + m, onBoost = (x, y, m) => { const r = box.boost; return r?.width && Math.hypot(x - (r.left + r.right) / 2, y - (r.top + r.bottom) / 2) < r.width / 2 + m; };
  // where everything is, and what is free between the two thumbs
  T.place = () => {
    root.classList.toggle('auto', auto()); root.classList.toggle('swap', swap()); const k = kind(); E.rack.hidden = E.pad.hidden = k !== 'slide'; E.al.hidden = E.ar.hidden = k !== 'buttons';
    for (const n of ['brake', 'gas', 'boost']) box[n] = E[n].getBoundingClientRect(); if (!box.boost.width) return;
    const w = innerWidth, high = box.boost.bottom < box.brake.top, inner = high ? w : swap() ? w - box.boost.right : box.boost.left, edge = swap() ? w - box.brake.right : box.brake.left; far = Math.min(REACH / sens(), Math.max(46, (Math.min(inner, edge) - 14 - 74) / 2)); E.rack.style.width = `${far * 2 + 52}px`;
    const s = (k === 'slide' ? E.rack : k === 'buttons' ? swap() ? E.al : E.ar : null)?.getBoundingClientRect(); T.high = high; T.room = high ? [0, 0] : swap() ? [box.boost.right + 8, s ? s.left - 12 : w - 14] : [s ? s.right + 12 : 14, box.boost.left - 8]; draw();
  };
  const draw = () => {
    E.knob.style.transform = `translateX(${(T.push * far).toFixed(1)}px)`; E.yoke.style.transform = `rotate(${(curve(T.push) * 97).toFixed(1)}deg)`; E.run.style.transform = `scaleX(${(T.push * far / 100).toFixed(3)})`;
    E.rack.classList.toggle('on', id.steer !== null); for (const [e, s] of [[E.al, -1], [E.ar, 1]]) { const on = id.steer !== null && Math.sign(T.push) === s; e.classList.toggle('on', on); e.style.setProperty('--v', on ? Math.abs(T.push).toFixed(2) : 0); }
    E.brake.classList.toggle('on', id.brake !== null); E.gas.classList.toggle('on', id.gas !== null); E.boost.classList.toggle('on', id.boost !== null);
  };
  // the pedals fill up a little softer than the thumb moves
  T.show = dt => { const k = 1 - Math.exp(-dt * 26); [['brake', 0], ['gas', 1]].forEach(([n, i]) => { const v = shown[i] + (T[n] - shown[i]) * k, was = shown[i]; shown[i] = Math.abs(v - T[n]) < .004 ? T[n] : v; if (shown[i] !== was) E[n].firstElementChild.style.transform = `translateY(${((1 - shown[i]) * 100).toFixed(1)}%)`; }); };
  const arrows = x => { const r = E.al.getBoundingClientRect(), q = E.ar.getBoundingClientRect(), d = (x - (r.right + q.left) / 2) / r.width; T.push = Math.sign(d) * clamp(.4 + .6 * Math.abs(d)); };
  const drop = n => { for (const k of ['brake', 'gas']) if (id[k] === n) { id[k] = null; T[k] = 0; } if (id.boost === n) { id.boost = null; T.boost = false; } };
  const take = (k, n, y) => { id[k] = n; if (k === 'boost') T.boost = true; else T[k] = depth(box[k], y); };
  T.press = (n, x, y) => {
    if (inside(box.brake, x, y, auto() ? 18 : 6)) take('brake', n, y); else if (!auto() && inside(box.gas, x, y, 6)) take('gas', n, y); else if (onBoost(x, y, 12)) { take('boost', n); buzz(); }
    else if (id.steer === null && (x > innerWidth / 2) === swap() && y > innerHeight * .36 && ['slide', 'buttons'].includes(kind())) { id.steer = n; if (kind() === 'buttons') arrows(x); else { from = x; T.push = 0; const h = E.rack.offsetHeight; E.rack.style.left = `${x - E.rack.offsetWidth / 2}px`; E.rack.style.right = 'auto'; E.rack.style.bottom = `${clamp(innerHeight - y - h / 2, 12, innerHeight * .6)}px`; } } else return false;
    draw(); return true;
  };
  T.drag = (n, x, y) => {
    if (n === id.steer) { if (kind() === 'buttons') arrows(x); else { if (Math.abs(x - from) > far) { from = x - Math.sign(x - from) * far; E.rack.style.left = `${from - E.rack.offsetWidth / 2}px`; } T.push = (x - from) / far; } return draw(); } // the middle comes along, so the way back answers at once
    if (n !== id.brake && n !== id.gas && n !== id.boost) return; const was = n === id.brake ? 'brake' : n === id.gas ? 'gas' : 'boost', k = inside(box.brake, x, y) ? 'brake' : !auto() && inside(box.gas, x, y) ? 'gas' : onBoost(x, y, 0) ? 'boost' : was; // one thumb can slide from pedal to pedal
    if (k !== was) { drop(n); if (k === 'boost') buzz(); } take(k, n, y); if (k !== was) draw();
  };
  T.lift = n => { drop(n); if (n === id.steer) { id.steer = null; T.push = 0; for (const k of ['left', 'right', 'bottom']) E.rack.style[k] = ''; } draw(); };
  T.clear = () => { for (const n of new Set(Object.values(id))) if (n !== null) T.lift(n); };
  T.wheel = () => id.steer === null ? null : kind() === 'buttons' ? T.push : curve(T.push);
  root.addEventListener('pointerdown', e => { if (!T.press(e.pointerId, e.clientX, e.clientY)) return; e.preventDefault(); try { root.setPointerCapture(e.pointerId); } catch { } });
  root.addEventListener('pointermove', e => T.drag(e.pointerId, e.clientX, e.clientY)); for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) root.addEventListener(k, e => T.lift(e.pointerId)); root.addEventListener('contextmenu', e => e.preventDefault());
  return T;
}
