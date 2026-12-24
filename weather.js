// Rain: when it falls, how wet the road is, and what each tyre can do on it. No drawing here, so it can be tested alone.
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
export const AIR = { rain: 0, wet: 0, dry: 1 }; // now: how hard it rains, how wet the road is, and how far a dry line has formed (all 0 to 1)
export const SKIES = { dry: 'Dry', rain: 'Rain', mixed: 'Changeable' };
// Share of a tyre's dry grip that is left, from a dry road to standing water. Slicks and intermediates cross near .27, intermediates and full wets near .66
const AT = [0, .15, .3, .5, .75, 1], SLICK = [1, .94, .815, .66, .54, .48], K = { I: [.905, .905, .875, .82, .725, .61], W: [.83, .83, .815, .79, .755, .70] };
export const wetK = (type, wet) => { const t = K[type] || SLICK; let i = 0; while (i < 4 && wet > AT[i + 1]) i++; return mix(t[i], t[i + 1], clamp((wet - AT[i]) / (AT[i + 1] - AT[i]))); };
// Rain tyres are made of soft rubber that needs water to cool it: on a dry road they wear out several times faster
export const wearRate = (type, wet) => type === 'I' ? mix(2.6, 1, clamp(wet / .28)) : type === 'W' ? mix(3.4, 1, clamp(wet / .5)) : mix(1, .7, clamp(wet / .4));
const STEP = 20; // points per lap
// The weather of one race, laid out over its laps. kind: dry, rain (wet from start to end) or mixed (it changes during the race)
export function makeWeather(kind = 'dry', laps = 5, rnd = Math.random) { if (kind === 'dry') return null; const hard = .5 + rnd() * .5; let keys, start;
  if (kind === 'rain') { const end = clamp(hard + (rnd() - .5) * .5, .42, 1); keys = [[0, hard], [laps * .5, (hard + end) / 2 + (rnd() - .5) * .16], [laps, end]]; start = clamp(hard * .95, .42, .95); }
  else { const r = rnd(), a = laps * (.26 + rnd() * .26), edge = .16; if (r < .45) { keys = [[0, 0], [a, 0], [a + edge, hard], [laps + 1, hard * .85]]; start = 0; } else if (r < .8 || laps < 7) { keys = [[0, hard], [a * .8, hard * .7], [a * .8 + edge * 2, 0], [laps + 1, 0]]; start = clamp(hard * .95, .45, .95); } else { const b = a + laps * (.24 + rnd() * .12); keys = [[0, 0], [a, 0], [a + edge, hard], [b, hard * .8], [b + edge * 2, 0], [laps + 1, 0]]; start = 0; } }
  const rainAt = l => { l = Math.max(0, l); for (let i = 1; i < keys.length; i++) if (l <= keys[i][0]) return mix(keys[i - 1][1], keys[i][1], (l - keys[i - 1][0]) / Math.max(.001, keys[i][0] - keys[i - 1][0])); return keys.at(-1)[1]; };
  const W = [], n = (laps + 2) * STEP; let w = start; for (let i = 0; i <= n; i++) { W.push(w); const r = rainAt(i / STEP); w = clamp(w + (r * .97 > w ? (r * .97 - w) * 1.7 : (r * .97 - w) * .62) / STEP); }
  const wetAt = l => { const x = clamp(l * STEP, 0, n - 1), i = Math.floor(x); return mix(W[i], W[i + 1], x - i); };
  let first = null, last = null; for (let i = 1; i <= laps * STEP; i++) { const a = rainAt((i - 1) / STEP) > .06, b = rainAt(i / STEP) > .06; if (!a && b && first === null) first = i / STEP; if (a && !b) last = i / STEP; }
  const starts = rainAt(0) > .06, o = { kind, laps, rainAt, wetAt, grey: kind === 'rain' ? 1 : .86, starts, comes: first, stops: last };
  o.text = kind === 'rain' ? hard > .78 ? 'Heavy rain for the whole race' : 'Rain for the whole race' : starts ? `Wet at the start, dry from about lap ${Math.ceil(last)}` : last !== null ? `Dry at the start. A shower from about lap ${Math.ceil(first)} to lap ${Math.ceil(last)}` : `Dry at the start. Rain from about lap ${Math.ceil(first)}`;
  o.now = l => { const r = rainAt(l), wet = wetAt(l); AIR.rain = r; AIR.wet = wet; AIR.dry = r > .06 ? 0 : clamp((.75 - wet) / .45); };
  // what the pit wall would say at this point of the race
  o.say = l => { const r = rainAt(l), wet = wetAt(l); let next = null; for (let q = .1; q < 2.2 && l + q < laps; q += .1) if (rainAt(l + q) > .06 !== r > .06) { next = q; break; } const road = wet > .62 ? 'Very wet' : wet > .27 ? 'Wet' : wet > .08 ? 'Damp' : 'Dry'; return [road, next === null ? r > .06 ? r > .72 ? 'heavy rain' : 'raining' : wet > .08 ? 'drying' : '' : next < .35 ? r > .06 ? 'rain stopping' : 'rain arriving' : `${r > .06 ? 'dry' : 'rain'} in ${next < 1.3 ? '1 lap' : '2 laps'}`]; };
  return o; }
export const steady = wet => ({ kind: wet > .06 ? 'rain' : 'dry', laps: 9, rainAt: () => wet, wetAt: () => wet, grey: wet > .06 ? 1 : .86, starts: wet > .06, comes: null, stops: null, text: '', now: () => { AIR.rain = AIR.wet = wet; AIR.dry = 0; }, say: () => [wet > .62 ? 'Very wet' : wet > .27 ? 'Wet' : wet > .08 ? 'Damp' : 'Dry', wet > .06 ? 'raining' : ''] });
export const clear = () => { AIR.rain = AIR.wet = 0; AIR.dry = 1; };
