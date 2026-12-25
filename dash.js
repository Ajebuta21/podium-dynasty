// Steering-wheel electronics: display, shift lights and the printed carbon faceplate.
// Layout follows the 2026-on hybrid cars: battery state, electric deployment, overtake and active-wing mode.
export const FACE = { w: .31, h: .20, cy: -.005 }; // metres covered by the faceplate print
export const BUTTONS = [ // x, y, colour, label
  [-.083, .050, 'red', 'N'], [-.083, .026, 'white', 'RADIO'], [-.083, .002, 'blue', 'MARK'], [-.087, -.024, 'yellow', 'PIT'], [-.026, -.079, 'white', '−1'],
  [.083, .050, 'green', 'BOOST'], [.083, .026, 'yellow', 'AERO'], [.083, .002, 'red', 'BOX'], [.087, -.024, 'white', 'DRINK'], [.026, -.079, 'white', '+1']];
export const DIALS = [[-.050, -.052, .5, 'yellow', 'STRAT'], [0, -.045, 0, 'red', 'MODE'], [.050, -.052, -.7, 'blue', 'TYRE'], [-.093, -.062, .3, 'white', 'BBAL'], [.093, -.062, -.2, 'white', 'DIFF']];
const f = (g, s, z, x, y, col, al = 'center', w = 700) => { g.fillStyle = col; g.font = `${w} ${z}px "Saira Condensed","Arial Narrow",Arial,sans-serif`; g.textAlign = al; g.textBaseline = 'middle'; g.fillText(s, x, y); };

export function drawFace({ g, t, c }) {
  const W = c.width, H = c.height, k = W / FACE.w, X = x => (x + FACE.w / 2) * k, Y = y => (FACE.h / 2 + FACE.cy - y) * k;
  g.fillStyle = '#15171a'; g.fillRect(0, 0, W, H);
  const q = 11; for (let i = 0; i * q < W; i++) for (let j = 0; j * q < H; j++) { const o = (i + j) % 4 < 2; g.fillStyle = o ? '#24272c' : '#101215'; g.fillRect(i * q, j * q, q, q); g.fillStyle = 'rgba(255,255,255,.035)'; o ? g.fillRect(i * q, j * q + 3, q, 2) : g.fillRect(i * q + 3, j * q, 2, q); } // 2x2 twill weave
  g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,.28)'; const col = { red: '#ff3b43', white: '#f1f3f5', blue: '#4b86ff', yellow: '#ffd23f', green: '#37d06f' };
  for (const [x, y, m, s] of BUTTONS) { g.strokeStyle = col[m]; g.lineWidth = 4; g.beginPath(); g.arc(X(x), Y(y), .0097 * k, 0, 7); g.stroke(); const z = s.length > 5 ? 25 : 30; g.font = `700 ${z}px "Saira Condensed",Arial`; f(g, s, z, X(x), Y(y) + .0123 * k, '#f1f3f5'); }
  for (const [x, y, , m, s] of DIALS) { const big = Math.abs(x) < .09, r = (big ? .0142 : .0108) * k; for (let i = -5; i <= 5; i++) { const a = i * .44 - Math.PI / 2; g.strokeStyle = i ? '#cfd4da' : col[m]; g.lineWidth = i ? 3 : 6; g.beginPath(); g.moveTo(X(x) + Math.cos(a) * r, Y(y) + Math.sin(a) * r); g.lineTo(X(x) + Math.cos(a) * r * 1.13, Y(y) + Math.sin(a) * r * 1.13); g.stroke(); }
    f(g, s, 27, X(x), Y(y) + (big ? .0172 : .0142) * k, col[m]); }
  t.needsUpdate = true;
}
export function drawLeds({ g, t, c }, rpm, flash) {
  const W = c.width, H = c.height; g.fillStyle = '#050607'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 15; i++) { const on = flash || i / 15 < rpm, x = W * (i + .5) / 15, col = i < 5 ? [40, 255, 90] : i < 10 ? [255, 36, 36] : [110, 90, 255], q = g.createRadialGradient(x, H / 2, 1, x, H / 2, H * .46);
    if (on) { q.addColorStop(0, '#ffffff'); q.addColorStop(.35, `rgb(${col})`); q.addColorStop(1, `rgba(${col},0)`); } else { q.addColorStop(0, `rgb(${col.map(v => v * .16)})`); q.addColorStop(.8, '#0b0d10'); q.addColorStop(1, '#050607'); } g.fillStyle = q; g.beginPath(); g.arc(x, H / 2, H * .46, 0, 7); g.fill(); }
  t.needsUpdate = true;
}
const time = s => `${Math.floor(s / 60)}:${(s % 60).toFixed(3).padStart(6, '0')}`;
export function drawScreen({ g, t, c }, { gear = 'N', speed = 0, rpm = .1, wings = false, soc = .72, kw = 0, delta = -.214, lap = 7, clock = 0, temps = [98, 101, 104, 103], thr = 0, brk = 0, boost = false, over = false, pos = 0, gap = null } = {}) {
  const W = c.width, H = c.height; g.fillStyle = '#020304'; g.fillRect(0, 0, W, H);
  const cell = (x, y, w, h, col = '#0c1015') => { g.fillStyle = col; g.beginPath(); g.roundRect(x, y, w, h, 8); g.fill(); };
  // rev bar
  g.fillStyle = '#12171d'; g.fillRect(12, 12, W - 24, 30); const r = Math.min(1, rpm); g.fillStyle = r > .9 ? '#a05bff' : r > .7 ? '#ff3b3b' : '#e8edf2'; g.fillRect(12, 12, (W - 24) * r, 30); g.fillStyle = '#020304'; for (let i = 1; i < 13; i++) g.fillRect(12 + (W - 24) * i / 13, 12, 3, 30);
  // centre: gear and speed
  cell(372, 54, 280, 372, '#0a0e13'); f(g, String(gear), 330, 512, 232, r > .93 ? '#a05bff' : '#ffffff'); f(g, String(Math.round(speed)), 84, 500, 392, '#ffffff', 'right'); f(g, 'km/h', 34, 512, 398, '#8e99a8', 'left', 600);
  for (const [x, v, col] of [[380, brk, '#ff3b3b'], [634, thr, '#2ee66b']]) { g.fillStyle = '#1b222b'; g.fillRect(x, 66, 11, 348); g.fillStyle = col; g.fillRect(x, 66 + 348 * (1 - v), 11, 348 * v); } // pedal pressure
  // left: battery and deployment
  cell(12, 54, 348, 180); f(g, 'BATTERY', 30, 28, 78, '#8e99a8', 'left', 600); const bc = soc < .2 ? '#ff4040' : soc < .4 ? '#ffb020' : '#2ee66b'; f(g, Math.round(soc * 100) + '%', 104, 28, 144, bc, 'left');
  for (let i = 0; i < 10; i++) { g.fillStyle = i / 10 < soc ? bc : '#1b222b'; g.fillRect(28 + i * 32, 200, 27, 22); }
  cell(12, 244, 348, 182); f(g, kw < 0 ? 'HARVEST' : 'ELECTRIC POWER', 30, 28, 268, '#8e99a8', 'left', 600); f(g, String(Math.abs(Math.round(kw))), 92, 28, 330, kw < 0 ? '#39c6ff' : '#ffd21f', 'left'); f(g, 'kW', 38, 346, 342, '#8e99a8', 'right', 600);
  g.fillStyle = '#1b222b'; g.fillRect(28, 388, 316, 22); g.fillStyle = kw < 0 ? '#39c6ff' : '#ffd21f'; g.fillRect(28, 388, 316 * Math.min(1, Math.abs(kw) / 350), 22);
  // right: delta, lap, tyres
  cell(664, 54, 348, 118, delta < 0 ? '#063a1a' : '#450d0d'); f(g, 'DELTA', 28, 680, 76, '#b9c3cf', 'left', 600); f(g, (delta < 0 ? '−' : '+') + Math.abs(delta).toFixed(3), 84, 1000, 124, delta < 0 ? '#3dff84' : '#ff6a6a', 'right');
  cell(664, 182, 348, 94); f(g, 'LAP ' + lap, 32, 680, 206, '#ffd21f', 'left'); f(g, time(clock), 60, 1000, 242, '#ffffff', 'right');
  cell(664, 286, 348, 140); f(g, 'TYRES °C', 26, 680, 306, '#8e99a8', 'left', 600); temps.forEach((v, i) => { const x = 790 + (i % 2) * 112, y = 296 + (i >> 1) * 64, hot = v > 112 ? '#ff5b3a' : v > 88 ? '#2ee66b' : '#39a7ff'; g.fillStyle = hot; g.beginPath(); g.roundRect(x, y, 104, 56, 8); g.fill(); f(g, String(Math.round(v)), 46, x + 52, y + 30, '#04120a'); });
  // bottom: wing mode, boost, brake balance
  cell(12, 438, 490, 88, wings ? '#19c45a' : '#161c24'); f(g, wings ? 'STRAIGHT MODE' : 'CORNER MODE', 60, 257, 484, wings ? '#02150a' : '#dfe5ec');
  const ot = boost; cell(512, 438, 246, 88, ot ? '#7a4dff' : over ? '#3a2673' : '#161c24'); f(g, over ? 'OVERTAKE' : 'BOOST', over ? 42 : 48, 635, 484, ot || over ? '#ffffff' : '#8e99a8'); cell(768, 438, 244, 88); f(g, 'BBAL', 30, 784, 484, '#8e99a8', 'left', 600); f(g, '56.5', 60, 1000, 484, '#ffffff', 'right');
  f(g, 'STRAT 4', 34, 20, 564, '#ffd21f', 'left'); f(g, 'DIFF 6', 34, 230, 564, '#39c6ff', 'left'); f(g, 'FUEL +0.4', 34, 512, 564, '#dfe5ec'); f(g, pos ? 'P' + pos : '', 38, 780, 564, '#ffffff'); f(g, gap == null ? '' : 'GAP ' + gap.toFixed(3), 34, 1004, 564, '#dfe5ec', 'right'); t.needsUpdate = true;
}
