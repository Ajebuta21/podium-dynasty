// Rain: when it falls, how wet the road is, and what each tyre can do on it. No drawing here, so it can be tested alone.
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
export const AIR = { rain: 0, wet: 0, dry: 1, grey: 0 }; // now: how hard it rains, how wet the road is, how far a dry line has formed and how clouded the sky is (all 0 to 1)
export const SKIES = { dry: 'Dry', light: 'Light rain', rain: 'Heavy rain', mixed: 'Changing' };
export const HEAVY = .62; // from here on it is rain for full wets, below it for intermediates
// Share of a tyre's dry grip that is left, from a dry road to standing water. Slicks and intermediates cross near .27, intermediates and full wets near .66
const AT = [0, .15, .3, .5, .75, 1], SLICK = [1, .94, .815, .66, .54, .48], K = { I: [.905, .905, .875, .82, .725, .61], W: [.83, .83, .815, .79, .755, .70] };
export const wetK = (type, wet) => { const t = K[type] || SLICK; let i = 0; while (i < 4 && wet > AT[i + 1]) i++; return mix(t[i], t[i + 1], clamp((wet - AT[i]) / (AT[i + 1] - AT[i]))); };
// Rain tyres are made of soft rubber that needs water to cool it: on a dry road they wear out several times faster
export const wearRate = (type, wet) => type === 'I' ? mix(2.6, 1, clamp(wet / .28)) : type === 'W' ? mix(3.4, 1, clamp(wet / .5)) : mix(1, .7, clamp(wet / .4));
const STEP = 20; // points per lap
// The weather of one race, laid out over its laps. kind: dry, light (rain for intermediates), rain (heavy, for full wets) or mixed (it changes while you race)
const CHANGES = [ // what the sky does from start to end, and how often it does that. 0 sun, 1 light rain, 2 heavy rain
  [[0, 1], 1.0], [[1, 0], 1.1], [[2, 1, 0], 1.0], [[0, 1, 2], .8], [[0, 1, 0], .9, 5], [[1, 2], .5], [[0, 2, 1], .5, 7], [[1, 0, 1], .5, 7]]; // the last number: laps it needs
export function makeWeather(kind = 'dry', laps = 5, rnd = Math.random) { if (kind === 'dry') return null; const much = s => s === 0 ? 0 : s === 1 ? .34 + rnd() * .14 : .76 + rnd() * .24; let keys;
  if (kind !== 'mixed') { const s = kind === 'rain' ? 2 : 1; keys = [[0, much(s)], [laps * .5, much(s)], [laps + 2, much(s)]]; }
  else { const list = CHANGES.filter(c => laps >= (c[2] || 0)); let q = rnd() * list.reduce((n, c) => n + c[1], 0), i = 0; while (i < list.length - 1 && (q -= list[i][1]) > 0) i++; const path = list[i][0], n = path.length - 1; let l = 0, v = much(path[0]); keys = [[0, v]];
    for (let j = 1; j <= n; j++) { const at = laps * (n === 1 ? .28 + rnd() * .28 : j === 1 ? .18 + rnd() * .18 : .50 + rnd() * .18), to = much(path[j]), edge = Math.min(.45, laps * .06); keys.push([Math.max(l + .05, at - edge), v * (.92 + rnd() * .12)], [Math.max(l + .1, at) + edge, to]); v = to; l = at + edge; } keys.push([laps + 2, v]); }
  const rainAt = l => { l = Math.max(0, l); for (let i = 1; i < keys.length; i++) if (l <= keys[i][0]) return clamp(mix(keys[i - 1][1], keys[i][1], (l - keys[i - 1][0]) / Math.max(.001, keys[i][0] - keys[i - 1][0]))); return keys.at(-1)[1]; };
  // the road: rain wets it within a lap, sun and the cars dry it in two or three. The sky: clouds come before the rain and clear after it
  const W = [], G = [], n = (laps + 2) * STEP, step = l => { const r = rainAt(l); return r < .06 ? 0 : r < HEAVY ? 1 : 2; }; let w = rainAt(0) * .97; for (let i = 0; i <= n; i++) { W.push(w); const r = rainAt(i / STEP); w = clamp(w + (r * .97 > w ? (r * .97 - w) * 1.7 : (r * .97 - w) * (r < .06 ? .72 : .95)) / STEP); }
  let g = step(0) || step(.9) ? 1 : .12; for (let i = 0; i <= n; i++) { G.push(g); const l = i / STEP, near = step(l) || step(l + .9) || step(l + .45); g += clamp((near ? 1 : .08) - g, -1.1 / STEP, 1.5 / STEP); }
  const pick = (A, l) => { const x = clamp(l * STEP, 0, n - 1), i = Math.floor(x); return mix(A[i], A[i + 1], x - i); }, wetAt = l => pick(W, l), greyAt = l => { const v = pick(G, l); return v * v * (3 - 2 * v); };
  // the changes, one after another: from lap 0, what the sky does
  const parts = [{ at: 0, s: step(0) }]; for (let i = 1; i <= laps * STEP; i++) { const s = step(i / STEP); if (s !== parts.at(-1).s) { if (i / STEP - parts.at(-1).at < .5 && parts.length > 1) parts.at(-1).s = s; else parts.push({ at: i / STEP, s }); } }
  const NAME = ['Dry', 'Light rain', 'Heavy rain'], starts = parts[0].s > 0, o = { kind, laps, rainAt, wetAt, greyAt, starts, parts, get grey() { return greyAt(0); } };
  o.text = parts.length < 2 ? `${NAME[parts[0].s]} for the whole race` : parts.map((p, i) => i ? `${p.s ? NAME[p.s].toLowerCase() : 'sun'} from about lap ${Math.ceil(p.at)}` : `${NAME[p.s]} at the start`).join(', ');
  o.each = Array.from({ length: laps }, (_, i) => step(i + .5)); // lap by lap, for the forecast strip
  o.now = l => { const r = rainAt(l), wet = wetAt(l); AIR.rain = r; AIR.wet = wet; AIR.grey = greyAt(l); AIR.dry = r > .06 ? 0 : clamp((.75 - wet) / .45); };
  // what the pit wall would say at this point of the race
  o.state = step; o.next = l => { const s = step(l); for (let q = .1; q < 2.2 && l + q < laps; q += .1) if (step(l + q) !== s) return { s: step(Math.min(laps, l + q + .2)), was: s, in: q }; return null; };
  o.say = l => { const s = step(l), wet = wetAt(l), q = o.next(l), road = wet > .62 ? 'Very wet' : wet > .27 ? 'Wet' : wet > .08 ? 'Damp' : 'Dry', to = q && (q.s === 0 ? 'dry' : q.s === 2 ? 'heavy rain' : q.was === 2 ? 'lighter rain' : 'light rain'); return [road, q ? q.in < .35 ? `${to} now` : `${to} in ${q.in < 1.3 ? '1 lap' : '2 laps'}` : s ? NAME[s].toLowerCase() : wet > .08 ? 'drying' : '']; };
  return o; }
export const steady = wet => ({ kind: wet > .06 ? wet < HEAVY ? 'light' : 'rain' : 'dry', laps: 9, rainAt: () => wet, wetAt: () => wet, greyAt: () => wet > .06 ? 1 : .8, grey: wet > .06 ? 1 : .8, starts: wet > .06, parts: [], each: [], text: '', state: () => wet < .06 ? 0 : wet < HEAVY ? 1 : 2, next: () => null, now: () => { AIR.rain = AIR.wet = wet; AIR.dry = 0; AIR.grey = wet > .06 ? 1 : .8; }, say: () => [wet > .62 ? 'Very wet' : wet > .27 ? 'Wet' : wet > .08 ? 'Damp' : 'Dry', wet > HEAVY ? 'heavy rain' : wet > .06 ? 'light rain' : ''] });
export const clear = () => { AIR.rain = AIR.wet = AIR.grey = 0; AIR.dry = 1; };
