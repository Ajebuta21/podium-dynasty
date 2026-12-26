// Team radio: who speaks, when, and never two at once. The words live in voices.js, the sound in voices-*.mp3
// The rule: a line is said only if it tells the driver something new or marks a big moment, and no sentence is heard twice in a race
import * as K from './circuit.js?v=2f7e7c83';
import { worn } from './pit.js?v=2f7e7c83';
import { original, byCode } from './teams.js?v=2f7e7c83';
import { CLIPS, STAMP } from './voices.js?v=2f7e7c83';
const near = (a, b) => ((a - b) % K.LENGTH + K.LENGTH * 1.5) % K.LENGTH - K.LENGTH / 2; // metres from b to a along the road
const GAPS = Object.keys(CLIPS.crew).filter(k => /^gap\.ahead\.\d+/.test(k)).map(k => +k.split('.')[2]).sort((a, b) => a - b);
const HOME = { Corsa: 'monza', Fenwick: 'silverstone', Harrow: 'silverstone' };
// the voices a driver can have, by where they come from. 'd.win' is the player, '@VIN.win' is a rival, anything else is the team
export const VOICES = [['ACH', 'Nigerian man'], ['NGA', 'Nigerian woman'], ['FER', 'British man'], ['PEN', 'British man, Essex'], ['MAR', 'British man, West Country'], ['KOR', 'Australian man'], ['OST', 'New Zealand man'], ['DAN', 'Canadian man'], ['VIN', 'Dutch man'], ['REI', 'German man'], ['BRE', 'French man'], ['MRZ', 'Italian man'], ['MON', 'Spanish man'], ['HAL', 'Argentine man'], ['TAV', 'Brazilian man'], ['PAR', 'Mexican man'], ['RAU', 'Finnish man'], ['SIR', 'Thai man']];
const WHO = { HAD: 'KOR', BER: 'NGA', WHI: 'FER', OYA: 'SIR', CAS: 'NGA' }, packOf = (key, voice) => key[0] === '@' ? key.slice(1, 4) : key.startsWith('d.') ? voice : 'crew', lineOf = key => key[0] === '@' ? key.slice(5) : key.startsWith('d.') ? key.slice(2) : key;
export const voiceFor = code => CLIPS[code] ? code : WHO[code] || 'FER';
export const clipOf = (key, voice = 'FER') => CLIPS[packOf(key, voice)]?.[lineOf(key)];

// ---- the sound: lines are cut out of the voice files when they are needed, so little memory is used
export function makeVoice(ctx, snd) {
  const packs = {}, ready = new Map(), out = ctx.createGain(); out.gain.value = 1; out.connect(snd.out); let on = null;
  const load = k => packs[k] ??= fetch(`./voices-${k}.mp3?v=${STAMP[k]}`).then(r => { if (!r.ok) throw new Error('voices ' + r.status); return r.arrayBuffer(); }).catch(e => { delete packs[k]; throw e; });
  const get = (key, voice) => { const k = packOf(key, voice), id = k + lineOf(key); let p = ready.get(id); if (!p) { const [a, n] = clipOf(key, voice); p = load(k).then(b => ctx.decodeAudioData(b.slice(a, a + n))); p.catch(() => ready.delete(id)); ready.set(id, p); if (ready.size > 16) ready.delete(ready.keys().next().value); } return p; };
  // the short tone that opens the channel, and the click that closes it
  const blip = (f, at, len, g) => { const o = ctx.createOscillator(), v = ctx.createGain(); o.frequency.value = f; o.connect(v); v.connect(out); v.gain.setValueAtTime(0, at); v.gain.linearRampToValueAtTime(g, at + .006); v.gain.setValueAtTime(g, at + len - .012); v.gain.linearRampToValueAtTime(0, at + len); o.start(at); o.stop(at + len + .01); };
  const V = { warm(voice) { load('crew').catch(() => { }); load(voice).catch(() => { }); }, ahead(keys, voice) { for (const k of keys) get(k, voice).catch(() => { }); },
    level(v) { out.gain.setTargetAtTime(v, ctx.currentTime, .05); }, open(mine) { const t = ctx.currentTime; blip(mine ? 1240 : 1560, t, .055, .10); blip(mine ? 1560 : 1240, t + .065, .055, .10); return .15; }, close() { blip(900, ctx.currentTime, .035, .05); },
    async play(key, voice, from = 0) { V.stop(); const me = on = { key, voice, src: null }; const b = await get(key, voice); if (on !== me) return; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.connect(g); g.connect(out); s.start(0, Math.min(from, b.duration - .02)); me.src = s; me.g = g; },
    stop() { if (on?.src) { const t = ctx.currentTime; on.g.gain.setTargetAtTime(0, t, .012); try { on.src.stop(t + .06); } catch { } } on = null; } };
  return V; }

// ---- the queue. A message is one or more lines said in a row, often by different people. 3: now, 2: soon, 1: news, waits for a quiet moment
const MANY = /^(pos|gap|laps|box|next|n|finish)\.|^d\.(ok|box|stay)$|^(limits|flag|quali)\.|^pit\.4|^talk/, REST = 8; // lines that may come back, and the silence kept before news
export function makeRadio({ show = () => { }, rnd = Math.random } = {}) {
  const R = { on: true, few: false, voice: 'FER', sound: null, talking: false, t: 0, log: null, rival: null }; let line = [], now = null, wait = 0, last = {}, used = {}, said = new Set(), ended = -99, m = null;
  const has = k => !!clipOf(k, R.voice), pick = (...keys) => { const l = keys.filter(k => k && has(k)), id = l.join(), f = l.filter(k => k !== used[id] && !said.has(k)); const k = (f.length ? f : l)[Math.floor(rnd() * (f.length || l.length))]; used[id] = k; return k; }, any = (p, ...n) => pick(...n.map(i => `${p}.${i}`)), odds = p => rnd() < p;
  R.say = (keys, { pri = 1, ttl = 6, cool = 0, tag = null, after = 0, cut = false } = {}) => { if (!R.on || R.few && pri < 2) return false; keys = [keys].flat().filter(Boolean); if (!keys.length || !keys.every(has) || said.has(keys[0])) return false; keys = keys.filter(k => !said.has(k)); const id = tag || keys[0]; if (cool && last[id] !== undefined && R.t - last[id] < cool) return false; last[id] = R.t; line = line.filter(q => q.id !== id); if (keys.some(k => k[0] === '@')) R.sound?.ahead(keys.filter(k => k[0] === '@'), R.voice); line.push({ keys, pri, id, born: R.t + after, ttl, n: 0 }); if (now && (pri > 2 && now.pri < 3 || cut || now.id === id && tag && pri >= now.pri)) hush(); return true; };
  const hush = () => { if (!now) return; R.sound?.stop(); now = null; wait = .08; ended = R.t; }, start = () => { const k = now.keys[now.n], c = clipOf(k, R.voice), who = k[0] === '@' ? 'r' + k.slice(1, 4) : c[3], prev = now.n ? now.keys[now.n - 1] : null; let lead = 0; if (!prev || packOf(prev, R.voice) !== packOf(k, R.voice) || clipOf(prev, R.voice)[3] !== c[3]) lead = R.sound?.open(c[3] === 'd') || .15; now.lead = lead += prev && prev.startsWith('n.') ? 0 : .05; now.left = c[2] + lead; now.key = k; if (!MANY.test(k)) said.add(k); R.sound?.ahead(now.keys.slice(now.n, now.n + 2), R.voice); now.begun = false; show(who[0], c[4], who.slice(1)); R.log?.push([R.t, k, now.pri]); };
  R.step = dt => { R.t += dt; if (!R.on) return; if (now) { now.left -= dt; if (!now.begun && (now.lead -= dt) <= 0) { now.begun = true; R.sound?.play(now.key, R.voice).catch(() => { }); } if (now.left <= 0) { if (++now.n < now.keys.length) start(); else { R.sound?.close(); now = null; wait = .45; ended = R.t; } } }
    else if ((wait -= dt) <= 0) { line = line.filter(q => R.t < q.born + q.ttl); let b = null; for (const q of line) if (R.t >= q.born && (q.pri > 1 || R.t - ended > REST) && (!b || q.pri > b.pri)) b = q; if (b) { line.splice(line.indexOf(b), 1); now = b; start(); } }
    R.talking = !!now; if (!now) show(null); };
  R.clear = () => { line = []; hush(); show(null); R.talking = false; }; R.busy = () => !!now || line.length > 0;
  R.pause = v => { if (v) R.sound?.stop(); else if (now?.begun) R.sound?.play(now.key, R.voice, clipOf(now.key, R.voice)[2] - now.left).catch(() => { }); };

  // a rival by family name, if the recordings know it. A driver the player has renamed is spoken of without a name
  const nameOf = o => { const h = original.drivers[o?.code]?.[0], k = h && byCode[o.code]?.[0] === h ? 'n.' + h.split(' ').at(-1).toLowerCase() : null; return k && has(k) ? k : null; }, about = (o, what) => { const n = nameOf(o); return n ? [n, 't.' + what] : null; }, them = (o, k) => o && !o.me && CLIPS[o.code] ? `@${o.code}.${k}` : null;
  const gapKey = (side, s) => { const t = s * 10; if (t < 2.5 || t > 52) return null; return `gap.${side}.${GAPS.reduce((a, b) => Math.abs(b - t) < Math.abs(a - t) ? b : a)}.1`; };

  // ---- a new session
  R.begin = (kind, race) => { R.clear(); last = {}; said = new Set(); ended = -99; m = { kind, done: {}, pos: race?.me.grid || 0, lap: 1, trail: new Map(), laps: new Map(), fast: 1e9, mine: 1e9, led: true, phase: '', hurt: {}, out: new Set(), hitT: 0 }; };
  const once = k => m.done[k] ? false : (m.done[k] = true);
  R.welcome = ({ race, tyre, joined }) => { const g = race.me.grid, w = { pri: 2, ttl: 16 }, r = race.all.find(o => o.code === R.rival); R.say(['check.1', 'd.ok'], w); if (joined) R.say('boss.good.2', w); else if (r) R.say(about(r, 'rival'), w); R.say([known(`start.${tyre}.1`), g === 1 ? 'grid.1' : g === 2 ? 'grid.2' : null], w); };
  R.warmup = () => R.say(['check.1', 'd.ok', 'quali.1'], { pri: 2, ttl: 12 });
  R.lights = n => { if (n === 3) line = []; };
  R.go = jumped => { line = []; if (jumped) R.say('launch.5', { pri: 2, ttl: 9 }); };

  // ---- the race, watched all the time
  R.race = (dt, { race, S, clock }) => { if (!m || m.kind !== 'race') return; const me = race.me, laps = race.laps, lap = race.lap(me), P = S.pit, order = race.order, t = race.t, D = S.dmg;
    // when each car passed every 40 metres: gives true gaps in seconds
    for (const o of race.all) { if (o.gone || o.prog < 0) continue; let q = m.trail.get(o); if (!q) m.trail.set(o, q = { n: -1, at: [] }); const n = Math.floor(o.prog / 40); if (n > q.n) { for (let i = q.n + 1; i <= n; i++) q.at[i] = t; q.n = n; }
      let l = m.laps.get(o); if (!l) m.laps.set(o, l = { n: 0, t: 0, pit: 0 }); const c = Math.floor(o.prog / K.LENGTH); if (c > l.n) { const T = t - l.t, clean = c === l.n + 1 && l.n > 0 && o.S.pit.stops === l.pit && !o.S.pit.on; l.n = c; l.t = t; l.pit = o.S.pit.stops; if (clean && o.end === null) lapDone(T, lap, o === me); } }
    if (me.end !== null) return; const past = (a, p) => { const q = m.trail.get(a), i = Math.floor(p / 40); return q && i >= 0 && i <= q.n ? q.at[i] : null; }, gapTo = (front, back) => { const a = past(front, back.prog), b = past(back, back.prog); return a === null || b === null ? null : b - a; };
    const fine = o => o && !o.out && !o.gone && !o.S.pit.on && !o.S.wreck && o.end === null, A = order[me.pos - 2], B = order[me.pos], ga = fine(A) ? gapTo(A, me) : null, gb = fine(B) ? gapTo(me, B) : null;
    if (me.pos !== 1) m.led = false;
    // off the line
    if (t > 7 && once('start')) { const d = me.grid - me.pos; R.say([d >= 2 ? 'launch.2' : d <= -2 ? 'launch.4' : null, `pos.${me.pos}.1`], { pri: 2, ttl: 7 }); m.pos = m.told = me.pos; m.posAt = t; m.done.one = true; }
    pitLane(dt, { race, S, me, lap, laps, t });
    // places won and lost, once they have settled. A fight that goes back and forth is told once, when it is over
    if (m.done.one && !P.on && !S.wreck) { if (me.pos !== m.pos) { m.pos = me.pos; m.posT = 0; } else m.posT = (m.posT || 0) + dt; const n = me.pos, was = m.told; if (n !== was && m.posT > 1.5) { const up = n < was, big = race?.dash && n > 1 && was > 1 ? null : up ? (n === 1 ? 'gain.7' : n <= 3 && was > 3 ? 'gain.6' : n <= 10 && was > 10 ? 'gain.5' : null) : was === 1 ? 'loss.6' : was <= 3 && n > 3 ? 'loss.5' : was <= 10 && n > 10 ? 'loss.4' : null, news = big && !said.has(big); if (news || t - (m.posAt ?? -99) > 24) { R.say([news ? big : null, news && n === 1 ? null : `pos.${n}.1`], { pri: 2, ttl: 5, tag: 'pos' }); m.told = n; m.posAt = t; } } }
    // a new lap: only the ones that matter
    if (lap > m.lap) { m.lap = lap; const left = laps - lap + 1, half = laps >= 6 && lap === Math.floor(laps / 2) + 1, next = me.plan?.stops.find(s => !s.used); R.say(left === 1 ? 'laps.1.1' : left === 5 && laps > 8 ? 'half.2' : half ? 'half.1' : left === 3 && laps > 5 ? 'laps.3.1' : null, { pri: left === 1 ? 2 : 1, ttl: 14, tag: 'laps' }); if (next && !P.call && lap === next.lap - 1) R.say('plan.4', { ttl: 16 }); m.gapLap = false; }
    tyres(dt, { S, me, lap, laps }); harm(dt, S, race);
    if (S.soc < .10 && once('soc')) R.say('energy.2', { ttl: 5 });
    // under a safety car the yellow is called once and the green only when the race is on again
    if (!!race.sc !== !!m.sc) { m.sc = !!race.sc; m.scAt = t; if (m.sc) R.say('flag.1', { pri: 3, ttl: 4, tag: 'yellow' }); else if (!race.won) R.say('flag.3', { pri: 3, ttl: 4, tag: 'green' }); }
    // cars that have stopped, and cars a lap apart
    for (const o of race.all) { if (o === me) continue; const d = near(o.S.s, S.s); if (o.out && !m.out.has(o)) { m.out.add(o); if (!race.sc && d > 0 && d < 900) R.say('flag.1', { pri: 3, ttl: 4, cool: 12, tag: 'yellow' }), R.say('flag.3', { pri: 2, ttl: 8, after: 13, tag: 'green' }); if (Math.abs(o.pos - me.pos) < 3 || o.grid < 4 || o.code === R.rival) R.say(about(o, 'out'), { ttl: 20, after: 2.5, tag: 'out' }); }
      if (fine(o) && o.prog - me.prog > K.LENGTH * .6 && d < 0 && d > -110 && o.S.v > S.v - 2) R.say('flag.4', { pri: 2, ttl: 3, cool: 60 }); }
    if (clock.wrong) R.say('limits.8', { pri: 3, ttl: 1, cool: 9 });
    if (P.on || S.wreck || t < 25 || R.busy()) return;
    // battles: each rival is announced once, then only the gap, once a lap at most
    const fresh = o => o && !m.done['duel' + o.code]; m.hotT = ga !== null && ga < .9 ? (m.hotT || 0) + dt : 0; m.coldT = gb !== null && gb < .8 ? (m.coldT || 0) + dt : 0; if (m.gapLap || t - (m.gapAt ?? -99) < 40) return; const done = () => { m.gapLap = true; m.gapAt = t; };
    if (m.hotT > 3 && fresh(A) && !(m.duels > 2) && about(A, 'ahead')) { once('duel' + A.code); m.duels = (m.duels || 0) + 1; said.delete('t.ahead'); R.say(about(A, 'ahead'), { ttl: 4, tag: 'gap' }); done(); } else if (m.coldT > 3 && fresh(B) && !(m.chases > 1) && about(B, 'behind')) { once('duel' + B.code); m.chases = (m.chases || 0) + 1; said.delete('t.behind'); R.say(about(B, 'behind'), { ttl: 4, tag: 'gap' }); done(); }
    else if (me.prog % K.LENGTH > K.LENGTH * .3) { const side = ga !== null && ga < (gb ?? 99) ? 'ahead' : 'behind', g = side === 'ahead' ? ga : gb; if (g !== null && g > .9 && g < 5) { R.say(gapKey(side, g), { ttl: 4, tag: 'gap' }); done(); } } };

  function lapDone(T, lap, mine) { const first = T < m.fast - .001; if (first) m.fast = T; if (!mine) return; const best = T < m.mine - .001; m.mine = Math.min(m.mine, T); if (lap < 4) return; if (first) R.say('pace.2', { pri: 2, ttl: 9, tag: 'lap' }); else if (best) R.say('pace.3', { ttl: 12, tag: 'lap' }); }

  function tyres(dt, { S, me, lap, laps }) { const T = S.tyre; if (!T || S.pit.on) return; const w = worn(S), stop = me.plan?.stops.some(s => !s.used) && !S.pit.call, id = S.pit.stops, one = k => once(k + id), can = lap < laps && !S.pit.call, lasts = (T.life - T.dist) / K.LENGTH > laps - me.prog / K.LENGTH;
    if (w > .3 && w < .45 && !id && one('good')) R.say(['d.good', 'talk.6'], { ttl: 20 }); if (w > .55 && w < .7 && !stop && !lasts && one('half')) R.say('tyres.3', { ttl: 20 });
    if (w > .86 && !lasts && can && one('late')) R.say('tyres.6', { ttl: 16 }); if (w > 1.04 && one('dead')) R.say(['d.gone', can && !lasts ? 'tyres.7' : null], { pri: 2, ttl: 12 });
    m.lockT = S.lock ? (m.lockT || 0) + dt : 0; if (m.lockT > .6) R.say('tyres.9', { ttl: 3 }); m.slip = S.slip > .2 && S.v > 15 ? (m.slip || 0) + dt : 0; if (m.slip > .9) R.say('tyres.8', { ttl: 3 }); }

  // damage is told a moment after the hit, when the car can be checked
  const PART = [['fwGone', D => D.fw > .6], ['rw', D => D.rw > .25], ['sus', D => Math.max(...D.w) > .2], ['fw', D => D.fw > .2], ['floor', D => D.floor > .3]], SAY = { fwGone: 'damage.2', rw: 'damage.3', sus: 'damage.4', fw: 'damage.1', floor: 'damage.5' };
  function harm(dt, S, race) { const D = S.dmg, H = m.hurt; if (S.wreck) { m.hitT = 0; return; } if (D.fw < .05) H.fw = H.fwGone = false; if (D.rw < .05) H.rw = false; if (Math.max(...D.w) < .05) H.sus = false;
    if (m.hitT > 0 && (m.hitT -= dt) <= 0) { const p = PART.find(([k, f]) => f(D) && !H[k]); if (p) { H[p[0]] = true; if (p[0] === 'fwGone') H.fw = true; said.delete(SAY[p[0]]); const more = race && p[0].startsWith('fw') && race.lap(race.me) < race.laps ? (S.pit.spare && S.pit.spare.fw <= 0 ? 'damage.7' : 'damage.6') : null; R.say([SAY[p[0]], more], { pri: 2, ttl: 8, tag: 'damage' }); } else if (m.asked) R.say('hit.4', { pri: 2, ttl: 5 }); m.asked = false; } }
  R.burst = () => { if (!m || m.kind !== 'race') return; said.delete('tyres.7'); said.delete('d.gone'); m.done['dead' + 0] = true; R.say(['d.gone', 'tyres.7'], { pri: 3, ttl: 5, tag: 'damage' }) || R.say('tyres.7', { pri: 3, ttl: 5, tag: 'damage' }); };
  R.hit = (j, rival, mine, o) => { if (!m || m.kind !== 'race' || j < 3) return; m.hitT = 1.7; if (R.say(rival ? ['hit.1', mine ? 'd.sorry' : 'd.hit'] : ['hit.3', 'd.fine'], { pri: j > 7 ? 3 : 2, ttl: 3, cool: 45, tag: 'hit' })) { m.asked = true; if (rival && j > 4 && them(o, 'hit')) R.say(them(o, mine ? 'hit' : 'sorry'), { ttl: 14, after: 4, tag: 'them' }); } };

  // ---- the pit lane
  // a line that may not be recorded yet, and what is said until it is
  const known = (k, instead = null) => has(k) ? k : instead && has(instead) ? instead : null;
  R.box = (kind, tyre) => { const o = { pri: 2, ttl: 6, tag: 'box' }; if (kind === 'plan') R.say([known(`box.${tyre}.1`, 'box.any.1'), 'd.box'], { ...o, pri: 3 }); else if (kind === 'ask') R.say(['d.box', known(`next.${tyre}.1`, 'talk.6')], o); else if (kind === 'wet') R.say(known(tyre === 'I' ? 'wet.1' : tyre === 'W' ? 'wet.2' : 'wet.3', 'plan.4'), { ...o, ttl: 10 }); else if (kind === 'rain') R.say(known('rain.2'), { pri: 2, ttl: 9, tag: 'sky' }); else if (kind === 'clear') R.say(known('rain.3'), { pri: 2, ttl: 9, tag: 'sky' }); else if (kind === 'stay') R.say(['d.stay', 'talk.6'], o); else if (kind === 'late') R.say('plan.9', o); else if (kind === 'must') R.say(['plan.8', 'd.ok'], { ...o, pri: 3 }); else if (kind === 'tyre') R.say([m && m.planned && m.planned !== tyre && once('b') ? 'plan.2' : null, known(`next.${tyre}.1`, 'talk.6')], o); if (kind === 'plan' && m) { m.planned = tyre; m.done.plan = true; } };
  // the sky and the road, told once each: rain on its way, a dry line, slicks on a wet road
  R.weather = ({ rain, wet, dry, soon, slick }) => { if (!m || m.kind !== 'race') return; if (soon && rain < .06 && has('rain.1') && once('soon')) R.say('rain.1', { pri: 2, ttl: 12, tag: 'sky' }); if (rain < .06 && wet > .12 && dry > .45 && has('rain.4') && once('line')) R.say('rain.4', { ttl: 20, tag: 'sky' }); if (slick && wet > .34 && has('rain.5') && once('slick')) R.say('rain.5', { pri: 2, ttl: 12, tag: 'sky' }); };
  R.entered = (o, race) => { const me = race.me; if (!m || m.kind !== 'race' || o === me || me.S.pit.on || me.end !== null) return; const d = me.pos - o.pos, w = { ttl: 8, tag: 'their', cool: 30 }; if (d === 1) R.say('plan.10', w) || R.say(about(o, 'pits'), w); else if (d === -1) R.say('plan.11', w) || R.say(about(o, 'pits'), w); else if (o.code === R.rival) R.say(about(o, 'pits'), w); };
  function pitLane(dt, { race, S, me, t }) { const P = S.pit, was = m.phase, ph = P.on ? P.phase : ''; m.phase = ph;
    if (ph === 'in' && was !== 'in') { line = []; const r = race.order[me.pos - 2]; m.rival = r && !r.out && r.prog - me.prog < 420 ? r : null; }
    if (ph === 'stop' && was !== 'stop') R.say(P.fixes.includes('sus') ? 'pit.6' : P.fixes.includes('fw') ? 'pit.5' : null, { pri: 3, ttl: 1, cut: true }); if (ph === 'out' && was === 'stop') { line = []; R.say('pit.4', { pri: 3, ttl: 1, cut: true }); const q = P.last; R.say(P.fixes.length ? 'damage.8' : q < 2.12 ? 'stop.1' : q > 2.75 ? 'stop.3' : null, { pri: 2, ttl: 9 }); if (P.fixes.length) m.hurt = {}; }
    if (ph === 'out' && S.s > K.PIT.wallB - 190 && S.s < K.PIT.wallB + 40 && once('exit' + P.stops) && race.all.some(o => o !== me && !o.gone && !o.out && !o.S.pit.on && near(o.S.s, K.PIT.wallB + 120) < 40 && near(o.S.s, K.PIT.wallB + 120) > -260)) R.say('pit.8', { pri: 2, ttl: 3 });
    if (!ph && was) { m.free = t; m.pos = m.told = me.pos; m.posAt = t; R.say(`pos.${me.pos}.1`, { pri: 2, ttl: 9, after: 1.5 }); }
    const r = m.rival; if (r && m.free && !P.on && !r.S.pit.on) { if (r.out || t - m.free > 240) m.rival = null; else if (r.S.pit.stops > 0 && t - m.free > 1.5) { const d = me.prog - r.prog; R.say(d > 0 ? 'stop.4' : d > -170 ? 'stop.5' : null, { pri: 2, ttl: 7 }); m.rival = null; } } }

  // ---- notes from the lap clock: track limits and penalties
  R.note = s => { const k = /lap deleted/.test(s) ? 'limits.3' : /next one costs|warning (\d) of \1/.test(s) ? 'limits.2' : /penalty|Running wide too often/i.test(s) ? 'limits.4' : /warning|strike/.test(s) ? 'limits.1' : null; if (/Jump start/.test(s) || k === 'limits.1' && !once('limits')) return; if (k) R.say(k, { pri: 2, ttl: 4, tag: 'limits', cool: 20 }); };

  // ---- qualifying
  R.quali = (dt, { race, S, clock, delta }) => { if (!m || m.kind !== 'quali') return; const hot = clock.live && !clock.outlap && !S.pit.on, out = !hot && !S.pit.on, ahead = race.all.some(o => !o.me && !o.gone && !o.S.pit.on && near(o.S.s, S.s) > 5 && near(o.S.s, S.s) < 170); if (hot && !m.hot) R.say('quali.2', { pri: 2, ttl: 4, cut: true, cool: 200 }); m.hot = hot; if (hot && clock.t < 1) m.n = 0;
    if (out && ahead && near(K.START, S.s) > 0 && near(K.START, S.s) < 700 && once('clear' + (clock.lap || 0))) R.say('quali.4', { pri: 2, ttl: 4 }); if (hot && clock.splits.length > (m.n || 0)) { m.n = clock.splits.length; const d = delta(); if (m.n === 2 && d !== null && clock.valid) R.say(d < -.05 ? 'quali.5' : d > .2 ? 'quali.6' : null, { pri: 2, ttl: 4, tag: 'split' }); }
    if (S.pit.on && !m.pit) R.say('d.box', { pri: 2, ttl: 4 }); m.pit = S.pit.on; if (clock.wrong) R.say('limits.8', { pri: 3, ttl: 1, cool: 9 }); };
  R.lapSet = (better, pos) => R.say(better ? [once('strong') ? 'quali.7' : null, `pos.${pos}.1`] : 'quali.8', { pri: 2, ttl: 6, tag: 'set' }); R.minute = () => R.say('quali.9', { pri: 2, ttl: 5 }); R.timeUp = () => R.say('quali.10', { pri: 2, ttl: 5 });
  R.grid = at => { line = []; hush(); R.say(at === 1 ? ['pole.1', 'd.win'] : at === 2 ? ['pole.2', 'd.thanks'] : at <= 10 ? ['pole.3', 'd.ok'] : ['pole.4', 'd.bad'], { pri: 2, ttl: 20 }); };

  // ---- the flag. o: { pos, grid, wins (before today), mate (their place), margin, hope, crash, team, first (who won), rival (their place) }
  R.finish = o => { const n = o.pos, ok = { pri: 2, ttl: 60 }; line = []; hush(); /* a sprint has no podium, and points only for the first eight */ R.say(o.dash && [2, 3, 9, 10].includes(n) ? `pos.${n}.1` : `finish.${n}.1`, { ...ok, pri: 3 }); const lead = m?.led && o.grid === 1, duel = o.rival ? (n < o.rival ? 't.beat' : 't.lost') : null; let told = false;
    if (o.dash && n < 4) R.say([n === 1 ? 'd.win' : null, 'good.1', 'd.thanks', duel], ok); else if (n === 1) { const w = o.career && !o.wins ? 'win.5' : o.grid >= 10 ? 'win.3' : HOME[o.team] === K.TRACK ? 'win.8' : o.margin !== null && o.margin < 1.2 ? 'win.6' : lead ? 'win.4' : o.wins >= 3 && odds(.5) ? 'win.7' : any('win', 1, 2); R.say(['d.win', w, 'd.thanks'], ok); R.say(any('boss.win', 1, 2, 3), ok); }
    else { if (n <= 3) R.say(['d.podium', 'good.1'], ok); else if (o.crash && n > 10) R.say(['d.bad', 'boss.bad.2'], ok); else if (n < o.hope - 2) R.say(['good.2', 'd.thanks'], ok); else if (n === 4 || n === 11) R.say(['bad.4', 'd.bad'], ok); else if (n <= (o.dash ? 8 : 10)) R.say(['good.3', (told = !!duel) ? duel : (o.mate && n < o.mate ? 'good.4' : null)], ok); else R.say([any('bad', 1, 2, 3), 'd.bad', n > o.hope + 5 ? any('boss.bad', 1, 3) : null], ok); if (duel && !told) R.say(duel, ok); if (o.first && them(o.first, 'win')) R.say([them(o.first, 'win'), them(o.first, 'thanks')], ok); } if (m) m.kind = 'over'; };
  R.over = () => { line = []; hush(); R.say(['d.fine', 'd.bad'], { pri: 3, ttl: 8 }); };
  // the last race of a season: the champion is heard, whoever it is
  R.champion = team => { said.clear(); R.say(['title.1', 'd.title', any('title', 3), any('boss.title', 1, 2), team ? 'title.2' : null], { pri: 3, ttl: 9 }); }; R.teamTitle = () => R.say(['title.2', 'boss.title.2'], { pri: 3, ttl: 9 }); R.theirTitle = code => { said.clear(); R.say(CLIPS[code] ? [`@${code}.title`, `@${code}.thanks`] : null, { pri: 3, ttl: 9 }); };
  R.greet = code => { said.clear(); R.say(CLIPS[code] ? [`@${code}.good`] : null, { pri: 3, ttl: 5 }); };
  return R; }
