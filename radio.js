// Team radio: who speaks, when, and never two at once. The words live in voices.js, the sound in voices-*.mp3
import * as K from './circuit.js?v=02d49d99';
import { worn } from './pit.js?v=02d49d99';
import { original, byCode } from './teams.js?v=02d49d99';
import { CLIPS, STAMP } from './voices.js?v=02d49d99';
const near = (a, b) => ((a - b) % K.LENGTH + K.LENGTH * 1.5) % K.LENGTH - K.LENGTH / 2; // metres from b to a along the road
const GAPS = Object.keys(CLIPS.crew).filter(k => k.startsWith('gap.ahead.')).map(k => +k.split('.')[2]).sort((a, b) => a - b);
const HOME = { Corsa: 'monza', Fenwick: 'silverstone', Harrow: 'silverstone' };
export const clipOf = (key, voice = 'a') => key.startsWith('d.') ? CLIPS[voice][key] : CLIPS.crew[key];

// ---- the sound: lines are cut out of the voice files when they are needed, so little memory is used
export function makeVoice(ctx, snd) {
  const packs = {}, ready = new Map(), out = ctx.createGain(); out.gain.value = 1; out.connect(snd.out); let on = null;
  const load = k => packs[k] ??= fetch(`./voices-${k}.mp3?v=${STAMP[k]}`).then(r => { if (!r.ok) throw new Error('voices ' + r.status); return r.arrayBuffer(); }).catch(e => { delete packs[k]; throw e; });
  const get = (key, voice) => { const k = key.startsWith('d.') ? voice : 'crew', id = k + key; let p = ready.get(id); if (!p) { const [a, n] = clipOf(key, voice); p = load(k).then(b => ctx.decodeAudioData(b.slice(a, a + n))); p.catch(() => ready.delete(id)); ready.set(id, p); if (ready.size > 16) ready.delete(ready.keys().next().value); } return p; };
  // the short tone that opens the channel, and the click that closes it
  const blip = (f, at, len, g) => { const o = ctx.createOscillator(), v = ctx.createGain(); o.frequency.value = f; o.connect(v); v.connect(out); v.gain.setValueAtTime(0, at); v.gain.linearRampToValueAtTime(g, at + .006); v.gain.setValueAtTime(g, at + len - .012); v.gain.linearRampToValueAtTime(0, at + len); o.start(at); o.stop(at + len + .01); };
  const V = { warm(voice) { load('crew').catch(() => { }); load(voice).catch(() => { }); }, ahead(keys, voice) { for (const k of keys) get(k, voice).catch(() => { }); },
    level(v) { out.gain.setTargetAtTime(v, ctx.currentTime, .05); }, open(mine) { const t = ctx.currentTime; blip(mine ? 1240 : 1560, t, .055, .10); blip(mine ? 1560 : 1240, t + .065, .055, .10); return .15; }, close() { blip(900, ctx.currentTime, .035, .05); },
    async play(key, voice, from = 0) { V.stop(); const me = on = { key, voice, src: null }; const b = await get(key, voice); if (on !== me) return; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.connect(g); g.connect(out); s.start(0, Math.min(from, b.duration - .02)); me.src = s; me.g = g; },
    stop() { if (on?.src) { const t = ctx.currentTime; on.g.gain.setTargetAtTime(0, t, .012); try { on.src.stop(t + .06); } catch { } } on = null; } };
  return V; }

// ---- the queue. A message is one or more lines said in a row, often by different people. 3: now, 2: soon, 1: news, 0: small talk
export function makeRadio({ show = () => { }, rnd = Math.random } = {}) {
  const R = { on: true, few: false, voice: 'a', sound: null, talking: false, t: 0, log: null }; let line = [], now = null, wait = 0, last = {}, used = {}, quiet = 0, m = null;
  const has = k => !!clipOf(k, R.voice), pick = (...keys) => { const l = keys.filter(k => k && has(k)), id = l.join(), f = l.filter(k => k !== used[id]); const k = (f.length ? f : l)[Math.floor(rnd() * (f.length || l.length))]; used[id] = k; return k; }, any = (p, ...n) => pick(...n.map(i => `${p}.${i}`)), odds = p => rnd() < p;
  R.say = (keys, { pri = 1, ttl = 6, cool = 0, tag = null, after = 0, cut = false } = {}) => { if (!R.on || R.few && pri < 2) return false; keys = [keys].flat().filter(Boolean); if (!keys.length || !keys.every(has)) return false; const id = tag || keys[0]; if (cool && last[id] !== undefined && R.t - last[id] < cool) return false; last[id] = R.t; line = line.filter(q => q.id !== id); line.push({ keys, pri, id, born: R.t + after, ttl, n: 0 }); if (now && (pri > 2 && now.pri < 3 || cut || now.id === id && tag && pri >= now.pri)) hush(); return true; };
  const hush = () => { if (!now) return; R.sound?.stop(); now = null; wait = .08; }, start = () => { const k = now.keys[now.n], c = clipOf(k, R.voice), who = c[3]; let lead = 0; if (!now.n || clipOf(now.keys[now.n - 1], R.voice)[3] !== who) lead = R.sound?.open(who === 'd') || .15; now.lead = lead += .05; now.left = c[2] + lead; now.key = k; R.sound?.ahead(now.keys.slice(now.n, now.n + 2), R.voice); now.begun = false; show(who, c[4]); R.log?.push([R.t, k, now.pri]); };
  R.step = dt => { R.t += dt; if (!R.on) return; if (now) { now.left -= dt; if (!now.begun && (now.lead -= dt) <= 0) { now.begun = true; R.sound?.play(now.key, R.voice).catch(() => { }); } if (now.left <= 0) { if (++now.n < now.keys.length) start(); else { R.sound?.close(); now = null; wait = .45; } } }
    else if ((wait -= dt) <= 0) { line = line.filter(q => R.t < q.born + q.ttl); let b = null; for (const q of line) if (R.t >= q.born && (!b || q.pri > b.pri)) b = q; if (b) { line.splice(line.indexOf(b), 1); now = b; start(); } }
    R.talking = !!now; quiet = now || line.length ? 0 : quiet + dt; if (!now) show(null); };
  R.clear = () => { line = []; hush(); show(null); R.talking = false; }; R.busy = () => !!now || line.length > 0;
  R.pause = v => { if (v) R.sound?.stop(); else if (now?.begun) R.sound?.play(now.key, R.voice, clipOf(now.key, R.voice)[2] - now.left).catch(() => { }); };

  // the family name, if the recordings know it. A driver the player has renamed is spoken of without a name
  const nameOf = o => { const h = original.drivers[o?.code]?.[0]; return h && byCode[o.code]?.[0] === h ? h.split(' ').at(-1).toLowerCase() : null; }, named = (p, o, n = 1) => { const s = nameOf(o), k = s && `${p}.${s}.${n}`; return k && has(k) ? k : null; };
  const gapKey = (side, s) => { const t = s * 10; if (t < 2.5 || t > 330) return null; return `gap.${side}.${GAPS.reduce((a, b) => Math.abs(b - t) < Math.abs(a - t) ? b : a)}.1`; };

  // ---- a new session
  R.begin = (kind, race) => { R.clear(); last = {}; quiet = 0; m = { kind, done: {}, pos: race?.me.grid || 0, lap: 1, trail: new Map(), laps: new Map(), duel: 0, fast: 1e9, mine: 1e9, tell: 21, led: true, phase: '', hurt: {}, out: new Set(), hitT: 0, set: 0, lowBat: false }; };
  const once = k => m.done[k] ? false : (m.done[k] = true);
  R.welcome = ({ race, tyre, joined }) => { const g = race.me.grid, w = { pri: 1, ttl: 14 }; R.say([any('check', 1, 2), 'd.reply.2', odds(.4) ? 'check.3' : null], { ...w, pri: 2 }); R.say(joined ? 'boss.good.2' : `track.${K.TRACK}.1`, w); R.say([`start.${tyre}.1`, g === 1 ? 'grid.1' : g === 2 ? 'grid.2' : g <= 10 ? 'grid.3' : g > 14 ? 'grid.4' : null], { ...w, ttl: 16 }); };
  R.warmup = () => R.say([any('check', 1, 2), 'd.reply.2', 'quali.1'], { pri: 2, ttl: 12 });
  R.lights = n => { if (n === 1 && once('grid')) { line = line.filter(q => q.pri > 2); R.say(any('grid', 5, 6), { pri: 2, ttl: 2.5 }); } if (n === 3) line = []; };
  R.go = jumped => { line = []; R.say('launch.1', { pri: 3, ttl: 1.5 }); if (jumped) R.say('launch.5', { pri: 2, ttl: 9 }); };

  // ---- the race, watched all the time
  R.race = (dt, { race, S, clock }) => { if (!m || m.kind !== 'race') return; const me = race.me, laps = race.laps, lap = race.lap(me), P = S.pit, order = race.order, t = race.t, D = S.dmg;
    // when each car passed every 40 metres: gives true gaps in seconds
    for (const o of race.all) { if (o.gone || o.prog < 0) continue; let q = m.trail.get(o); if (!q) m.trail.set(o, q = { n: -1, at: [] }); const n = Math.floor(o.prog / 40); if (n > q.n) { for (let i = q.n + 1; i <= n; i++) q.at[i] = t; q.n = n; }
      let l = m.laps.get(o); if (!l) m.laps.set(o, l = { n: 0, t: 0, pit: 0 }); const c = Math.floor(o.prog / K.LENGTH); if (c > l.n) { const T = t - l.t, clean = c === l.n + 1 && l.n > 0 && o.S.pit.stops === l.pit && !o.S.pit.on; l.n = c; l.t = t; l.pit = o.S.pit.stops; if (clean && o.end === null) lapDone(o, T, lap, clock, o === me); } }
    if (me.end !== null) return; const past = (a, p) => { const q = m.trail.get(a), i = Math.floor(p / 40); return q && i >= 0 && i <= q.n ? q.at[i] : null; }, gapTo = (front, back) => { const a = past(front, back.prog), b = past(back, back.prog); return a === null || b === null ? null : b - a; };
    const fine = o => o && !o.out && !o.gone && !o.S.pit.on && !o.S.wreck && o.end === null, A = order[me.pos - 2], B = order[me.pos], ga = fine(A) ? gapTo(A, me) : null, gb = fine(B) ? gapTo(me, B) : null; m.tell -= dt;
    if (me.pos !== 1) m.led = false;
    // off the line and through the first corner
    if (t > 5.5 && once('start')) { const d = me.grid - me.pos; R.say(d >= 2 ? 'launch.2' : d <= -2 ? 'launch.4' : 'launch.3', { pri: 2, ttl: 5 }); m.pos = me.pos; } if (t > 10 && me.prog > near(K.CORNERS[0].b, K.START) + 90 && once('one')) { R.say(['launch.6', `pos.${me.pos}.1`], { pri: 1, ttl: 8 }); m.pos = me.pos; }
    pitLane(dt, { race, S, me, lap, laps, t });
    // places won and lost, once they have lasted a second
    if (me.pos !== m.pos && m.done.one && !P.on && !S.wreck) { if ((m.posT = (m.posT || 0) + dt) > 1.1) { const up = me.pos < m.pos, was = m.pos, n = me.pos, o = up ? order[n] : order[n - 2], fought = o && !o.out && !o.S.pit.on && !o.S.wreck && t - (m.free || -99) > 15 && Math.abs(near(o.S.s, S.s)) < 140; m.pos = n; m.posT = 0; const pos = `pos.${n}.1`;
        R.say(up ? [n === 1 ? 'gain.7' : n <= 3 && was > 3 ? 'gain.6' : n <= 10 && was > 10 ? 'gain.5' : fought ? any('gain', 1, 2, 3, 4) : null, n === 1 ? null : pos] : [was === 1 ? 'loss.6' : was <= 3 && n > 3 ? 'loss.5' : was <= 10 && n > 10 ? 'loss.4' : fought ? any('loss', 1, 2, 3) : null, pos], { pri: 2, ttl: 5, tag: 'pos' }); m.tell = Math.max(m.tell, 9); m.ga = m.gb = null; } } else m.posT = 0;
    // a new lap: how many are left, and what the wall thinks of the plan
    if (lap > m.lap) { m.lap = lap; const left = laps - lap + 1, half = laps >= 4 && lap === Math.floor(laps / 2) + 1, next = me.plan?.stops.find(s => !s.used); R.say(left === 1 ? 'laps.1.1' : left === 5 && laps > 8 ? 'half.2' : half ? ['half.1', `laps.${left}.1`] : left <= 3 || lap % 2 || laps <= 5 ? `laps.${left}.1` : null, { pri: left < 3 ? 2 : 1, ttl: 9, tag: 'laps' });
      if (next && !P.call && lap === next.lap - 1) R.say(['plan.4', ga !== null && ga < 2.6 ? 'plan.5' : null], { pri: 1, ttl: 12 }); else if (lap === 2 && next && next.lap > 3) R.say('plan.1', { ttl: 12 }); if (left <= 2 && ga !== null && ga < 2.2) R.say('pace.6', { ttl: 14, after: 3 }); else if (left <= 2 && me.pos === 1 && (gb === null || gb > 6)) R.say('pace.7', { ttl: 14, after: 3 }); }
    tyres(dt, { race, S, me, lap, laps, t }); harm(dt, S, race);
    // battery
    if (S.soc < .10) { if (!m.lowBat) { m.lowBat = true; R.say(pick('energy.2', 'd.car.10', 'energy.4'), { ttl: 4, cool: 55, tag: 'soc' }); } } else if (S.soc > .96 && m.lowBat) { m.lowBat = false; R.say('energy.1', { ttl: 4, cool: 80 }); }
    // cars that have stopped, and cars a lap apart
    for (const o of race.all) { if (o === me) continue; const d = near(o.S.s, S.s); if (o.out && !m.out.has(o)) { m.out.add(o); const ahead = d > 0 && d < 900; if (ahead) R.say(any('flag', 1, 2), { pri: 3, ttl: 4, cool: 12, tag: 'yellow' }), R.say('flag.3', { ttl: 8, after: 13, tag: 'green' }); if (Math.abs(o.pos - me.pos) < 6 || o.grid < 4) R.say(named('out', o), { ttl: 14, after: 2.5 }); }
      if (!fine(o) || Math.abs(o.prog - me.prog) < K.LENGTH * .6) continue; if (o.prog > me.prog && d < 0 && d > -110 && o.S.v > S.v - 2) R.say('flag.4', { pri: 2, ttl: 3, cool: 45 }); else if (o.prog < me.prog && d > 15 && d < 150) R.say('flag.5', { pri: 2, ttl: 3, cool: 45 }); }
    // wheel to wheel
    const close = P.on || t < 14 ? 0 : Math.max(race.spot[0], race.spot[1]); m.side = close > .75 ? (m.side || 0) + dt : 0; if (m.side > 1.1) R.say(pick('attack.5', 'defend.4'), { pri: 2, ttl: 1.5, cool: 50, tag: 'side' });
    if (clock.wrong) R.say('limits.8', { pri: 3, ttl: 1, cool: 9 });
    if (P.on || S.wreck || t < 16) { m.tell = Math.max(m.tell, 6); return; }
    // the gaps: battles are told more often than quiet running
    const hot = ga !== null && ga < 1.05, chased = gb !== null && gb < .85; if (hot || chased) m.tell = Math.min(m.tell, 19); if (m.tell > 0 || R.busy()) return smallTalk(S, ga, gb, me); m.tell = (hot || chased ? 17 : 24) + rnd() * 11; const da = ga !== null && m.ga != null && m.gaO === A ? ga - m.ga : 0, db = gb !== null && m.gb != null && m.gbO === B ? gb - m.gb : 0; const side = hot && !(chased && m.side1 === 'a') ? 'a' : chased ? 'b' : ga === null ? 'b' : gb === null ? 'a' : (m.side1 === 'a' ? 'b' : 'a'); m.side1 = side; let k;
    if (side === 'a') { const g = gapKey('ahead', ga ?? 99), grip = A && worn(A.S) - worn(S) > .28; k = hot && !(g && ++m.duel % 3 === 0) ? [pick(named('ahead', A, 2), S.boost ? null : S.soc > .4 ? pick('attack.2', 'energy.3') : null, 'attack.1', S.tow > .3 && S.v > 60 ? 'attack.3' : 'attack.4', S.open ? 'attack.6' : null)] : g ? [named('ahead', A), g, da < -.35 ? 'gap.1' : da > .35 ? 'gap.2' : grip ? 'tyres.10' : null] : ga !== null ? ['gap.5'] : null; m.ga = ga; m.gaO = A; }
    else { const g = gapKey('behind', gb ?? 99); k = chased ? [pick(named('behind', B, 2), named('behind', B), 'defend.1', 'defend.2', 'defend.4', worn(S) - worn(B.S) > .4 ? 'defend.5' : null)] : g ? [named('behind', B), g, db < -.35 ? 'gap.3' : db > .35 ? 'gap.4' : null] : gb !== null ? ['gap.6'] : null; if (m.held && !chased) k = ['defend.3']; m.held = chased; m.gb = gb; m.gbO = B; } if (k) R.say(k, { ttl: 4, tag: 'gap' }); };

  function lapDone(o, T, lap, clock, mine) { const first = T < m.fast - .001; if (first) m.fast = T; if (mine) { const best = T < m.mine - .001, was = m.mine; m.mine = Math.min(m.mine, T); if (lap < 3) return; if (first && lap > 2) R.say(pick('pace.2', 'pace.8'), { pri: 2, ttl: 9, tag: 'lap' }); else if (best) R.say('pace.3', { ttl: 9, tag: 'lap' }); else if (T < was + .5) R.say('pace.1', { ttl: 7, tag: 'lap', cool: 100 }); else if (T > was + 1.8 && clock.last?.valid !== false) R.say(odds(.3) ? ['d.reply.7', 'pace.4'] : pick('pace.4', 'talk.9', 'talk.3'), { ttl: 7, tag: 'lap', cool: 90 }); }
    else if (first && lap > 2) R.say(named('fast', o), { ttl: 8, cool: 50, tag: 'fast' }); }

  function tyres(dt, { S, me, lap, laps }) { const T = S.tyre; if (!T || S.pit.on) return; const w = worn(S), stop = me.plan?.stops.some(s => !s.used) && !S.pit.call, id = S.pit.stops, one = k => once(k + id), can = lap < laps && !S.pit.call, lasts = (T.life - T.dist) / K.LENGTH > laps - me.prog / K.LENGTH;
    if (T.heat > .97 && T.dist > 300 && (id || lap === 1) && one('heat')) R.say('tyres.1', { ttl: 9 }); if (w > .3 && w < .45 && one('good')) R.say(pick('tyres.2', 'tyres.4'), { ttl: 12 }); if (w > .52 && w < .7 && one('half')) R.say(stop ? ['plan.3', w < .6 ? 'd.car.3' : 'd.car.2', 'talk.6'] : pick('tyres.3', 'tyres.5'), { ttl: 14 });
    if (w > .86 && !lasts && can && one('late')) R.say('tyres.6', { ttl: 12 }); if (w > 1.02 && one('dead')) R.say(can && !lasts ? ['tyres.7', any('d.reply', 1, 3)] : 'd.car.1', { pri: 2, ttl: 12 });
    m.lockT = S.lock ? (m.lockT || 0) + dt : 0; if (m.lockT > .45) R.say('tyres.9', { ttl: 3, cool: 80 }); m.slip = S.slip > .2 && S.v > 15 ? (m.slip || 0) + dt : 0; if (m.slip > .6) R.say(pick('tyres.8', 'pace.5'), { ttl: 3, cool: 70, tag: 'slip' }); }

  // damage is told a moment after the hit, when the car can be checked
  const PART = [['fwGone', D => D.fw > .6], ['rw', D => D.rw > .25], ['sus', D => Math.max(...D.w) > .2], ['fw', D => D.fw > .2], ['floor', D => D.floor > .3]], SAY = { fwGone: 'damage.2', rw: 'damage.3', sus: 'damage.4', fw: 'damage.1', floor: 'damage.5' };
  function harm(dt, S, race) { const D = S.dmg, H = m.hurt; if (S.wreck) { if (once('wreck' + Math.floor(R.t / 12))) { line = []; R.say(['out.2', any('d.car', 7, 6)], { pri: 3, ttl: 6 }); } m.hitT = 0; return; } if (D.fw < .05) H.fw = H.fwGone = false; if (D.rw < .05) H.rw = false; if (Math.max(...D.w) < .05) H.sus = false;
    if (m.hitT > 0 && (m.hitT -= dt) <= 0) { const p = PART.find(([k, f]) => f(D) && !H[k]); if (p) { H[p[0]] = true; if (p[0] === 'fwGone') H.fw = true; const more = race && p[0].startsWith('fw') && race.lap(race.me) < race.laps ? (S.pit.spare && S.pit.spare.fw <= 0 ? 'damage.7' : 'damage.6') : null; R.say([...(p[0] === 'fw' && odds(.5) ? ['d.car.4', 'talk.8'] : []), SAY[p[0]], more], { pri: 2, ttl: 8, tag: 'damage' }); } else if (m.asked) R.say(m.big ? ['hit.4', 'limits.6'] : 'hit.4', { ttl: 5, cool: 25 }); if (!p && m.asked && m.big) R.say('limits.7', { ttl: 9, after: 22 }); m.asked = m.big = false; } }
  R.hit = (j, rival, mine) => { if (!m || m.kind !== 'race' || j < 3) return; m.hitT = 1.7; if (R.say(rival ? [any('hit', 1, 2), mine ? any('d.car', 6, 7) : any('d.car', 5, 8, 7)] : ['hit.3', any('d.car', 6, 7)], { pri: j > 7 ? 3 : 2, ttl: 3, cool: 26, tag: 'hit' })) { m.asked = true; m.big = !!rival && j > 6; } };

  // ---- the pit lane
  R.box = (kind, tyre) => { const o = { pri: 2, ttl: 6, tag: 'box' }; if (kind === 'plan') R.say([`box.${tyre}.1`, any('d.reply', 1, 4)], { ...o, pri: 3 }); else if (kind === 'ask') R.say(['d.reply.4', `box.${tyre}.1`], o); else if (kind === 'stay') R.say(['d.reply.5', m?.done.plan ? pick('plan.7', 'plan.6') : 'plan.7'], o); else if (kind === 'late') R.say('plan.9', o); else if (kind === 'must') R.say(['plan.8', 'd.reply.3'], { ...o, pri: 3 }); else if (kind === 'tyre') R.say([m && m.planned && m.planned !== tyre && once('b') ? 'plan.2' : null, `next.${tyre}.1`], o); if (kind === 'plan' && m) { m.planned = tyre; m.done.plan = true; } };
  R.entered = (o, race) => { const me = race.me; if (!m || m.kind !== 'race' || o === me || me.S.pit.on || me.end !== null) return; const d = me.pos - o.pos; if (d === 1) R.say([named('pits', o), 'plan.10'], { ttl: 6, tag: 'their' }); else if (d === -1) R.say([named('pits', o), 'plan.11'], { ttl: 6, tag: 'their' }); else if (Math.abs(d) < 4 || o.pos === 1) R.say(named('pits', o), { ttl: 5, cool: 12, tag: 'their' }); };
  function pitLane(dt, { race, S, me, lap, laps, t }) { const P = S.pit, was = m.phase, ph = P.on ? P.phase : ''; m.phase = ph; const left = P.box - S.s;
    if (ph === 'in' && was !== 'in') { line = []; R.say('pit.1', { pri: 3, ttl: 2 }); const r = race.order[me.pos - 2]; m.rival = r && !r.out && r.prog - me.prog < 420 ? r : null; m.rivalStops = m.rival?.S.pit.stops; } if (ph === 'in' && left < 150 && left > 0 && once('crew' + P.stops)) R.say('pit.2', { pri: 2, ttl: 3 });
    if (ph === 'stop' && was !== 'stop') R.say(P.fixes.includes('sus') ? 'pit.6' : P.fixes.includes('fw') ? 'pit.5' : 'pit.3', { pri: 3, ttl: 1, cut: true }); if (ph === 'out' && was === 'stop') { line = []; R.say('pit.4', { pri: 3, ttl: 1, cut: true }); const q = P.last, slow = !P.fixes.length && q > 2.75; R.say(P.fixes.length ? 'damage.8' : [q < 2.12 ? 'stop.1' : slow ? 'stop.3' : 'stop.2', slow && odds(.5) ? 'd.bad.3' : null], { pri: 2, ttl: 9 }); if (P.fixes.length) m.hurt = {}; }
    if (ph === 'out' && S.s > K.PIT.wallB - 190 && S.s < K.PIT.wallB + 40 && once('exit' + P.stops)) { const busy = race.all.some(o => o !== me && !o.gone && !o.out && !o.S.pit.on && near(o.S.s, K.PIT.wallB + 120) < 40 && near(o.S.s, K.PIT.wallB + 120) > -260); R.say(busy ? 'pit.8' : 'pit.7', { pri: 2, ttl: 3 }); }
    if (!ph && was) { m.free = t; m.pos = me.pos; const end = !me.plan?.stops.some(s => !s.used); R.say([`on.${S.tyre?.type}.1`, `pos.${me.pos}.1`, end && laps - lap > 1 ? 'plan.12' : null], { pri: 1, ttl: 9 }); m.tell = 12; }
    const r = m.rival; if (r && m.free && !P.on && !r.S.pit.on) { if (r.out || t - m.free > 240) m.rival = null; else if (r.S.pit.stops > 0 && t - m.free > 1.5) { const d = me.prog - r.prog; R.say(d > 0 ? 'stop.4' : d > -170 ? 'stop.5' : null, { pri: 2, ttl: 7 }); m.rival = null; } } }

  // ---- quiet moments: a word from the wall, or from the driver
  function smallTalk(S, ga, gb, me) { if (quiet < 24 || m.tell < 5) return; quiet = 0; const w = worn(S), ask = ga !== null && ga > 1.05 ? gapKey('ahead', ga) : null; R.say(pick('talk.1', 'talk.2', 'talk.3', 'talk.4', 'talk.5', w > .35 && w < .85 ? 'tyres.4' : null, w > .35 && w < .85 ? 'tyres.5' : null, 'energy.4', me.pos < me.grid - 2 ? 'talk.10' : null, ask ? 'd.reply.6' : null, ga !== null && ga < 1.6 ? 'd.car.9' : null, odds(.12) ? 'd.reply.8' : null, w < .4 ? 'd.car.3' : null, S.v > 40 && odds(.4) ? 'energy.5' : null), { pri: 0, ttl: 2, tag: 'chat' }); const q = line.at(-1); if (q?.id !== 'chat') return; const k = q.keys[0]; if (k === 'd.reply.6') q.keys = [k, ask]; else if (k === 'd.reply.8') q.keys = ['talk.1', k, 'talk.7']; else if (k === 'd.car.9') q.keys = [k, 'talk.7']; else if (k === 'd.car.3') q.keys = [k, 'talk.6']; else if (k !== 'talk.6' && odds(.3)) q.keys = [k, any('d.reply', 1, 3)]; }

  // ---- notes from the lap clock: track limits and penalties
  R.note = s => { const k = /lap deleted/.test(s) ? 'limits.3' : /next one costs|warning (\d) of \1/.test(s) ? 'limits.2' : /penalty|Running wide too often/i.test(s) ? 'limits.4' : /warning|strike/.test(s) ? 'limits.1' : null; if (/Jump start/.test(s)) return; if (k) R.say(k, { pri: 2, ttl: 4, tag: 'limits', cool: 6 }); };

  // ---- qualifying
  R.quali = (dt, { race, S, clock, delta }) => { if (!m || m.kind !== 'quali') return; const hot = clock.live && !clock.outlap && !S.pit.on, out = !hot && !S.pit.on, ahead = race.all.some(o => !o.me && !o.gone && !o.S.pit.on && near(o.S.s, S.s) > 5 && near(o.S.s, S.s) < 170); if (hot && !m.hot) R.say('quali.2', { pri: 2, ttl: 4, cut: true }); m.hot = hot; if (hot && clock.t < 1) m.n = 0;
    if (out && near(K.START, S.s) > 0 && near(K.START, S.s) < 700 && once('clear' + (clock.lap || 0))) R.say(ahead ? 'quali.4' : 'quali.3', { pri: 1, ttl: 4 }); if (hot && clock.splits.length > (m.n || 0)) { m.n = clock.splits.length; const d = delta(); if (m.n < 3 && d !== null && clock.valid) R.say(d < -.05 ? 'quali.5' : d > .2 ? 'quali.6' : null, { ttl: 4, tag: 'split' }); }
    if (S.pit.on && !m.pit) R.say(['d.reply.4', 'pit.1'], { pri: 2, ttl: 4 }); m.pit = S.pit.on; if (clock.wrong) R.say('limits.8', { pri: 3, ttl: 1, cool: 9 }); };
  R.lapSet = (better, pos) => R.say(better ? ['quali.7', `pos.${pos}.1`] : 'quali.8', { pri: 2, ttl: 6, tag: 'set' }); R.minute = () => R.say('quali.9', { pri: 2, ttl: 5 }); R.timeUp = () => R.say('quali.10', { pri: 2, ttl: 5 });
  R.grid = at => { line = []; hush(); R.say(at === 1 ? ['pole.1', 'd.win.1'] : at === 2 ? ['pole.2', 'd.reply.1'] : at <= 10 ? ['pole.3', 'd.reply.1'] : ['pole.4', 'd.bad.2'], { pri: 2, ttl: 20 }); };

  // ---- the flag. o: { pos, grid, wins (before today), mate (their place), margin, hope, crash, team }
  R.finish = o => { const n = o.pos, ok = { pri: 2, ttl: 60 }; line = []; hush(); R.say(`finish.${n}.1`, { ...ok, pri: 3 }); const lead = m?.led && o.grid === 1;
    if (n === 1) { const first = o.career && !o.wins, w = first ? 'win.5' : o.grid >= 10 ? 'win.3' : HOME[o.team] === K.TRACK ? 'win.8' : o.margin !== null && o.margin < 1.2 ? 'win.6' : lead ? 'win.4' : o.wins >= 3 && odds(.5) ? 'win.7' : any('win', 1, 2); R.say([first ? any('d.win', 2, 3) : any('d.win', 1, 2, 3), w, first ? 'd.win.6' : any('d.win', 4, 5)], ok); R.say(any('boss.win', 1, 2, 3), ok); }
    else if (n <= 3) R.say([any('d.podium', 1, 2), 'good.1', odds(.5) ? 'boss.good.1' : null], ok); else if (o.crash && n > 10) R.say(['bad.2', 'd.bad.1', 'boss.bad.2'], ok); else if (n < o.hope - 2) R.say(['good.2', n <= 10 ? 'boss.good.1' : 'd.reply.1'], ok);
    else if (n === 4 || n === 11) R.say(['bad.4', 'd.bad.2'], ok); else if (n <= 10) R.say(o.mate && n < o.mate ? ['good.3', 'good.4'] : ['good.3', 'd.reply.1'], ok); else R.say([o.mate && o.mate < n && odds(.5) ? 'bad.5' : any('bad', 1, 2, 3), any('d.bad', 1, 2), n > o.hope + 5 ? any('boss.bad', 1, 3) : null], ok); if (m) m.kind = 'over'; };
  R.over = () => { line = []; R.say(['out.1', any('d.bad', 1, 2)], { pri: 3, ttl: 8 }); };
  R.champion = team => R.say(['title.1', 'd.title.1', any('title', 3), any('boss.title', 1, 2), team ? 'title.2' : null], { pri: 3, ttl: 9 }); R.teamTitle = () => R.say(['title.2', 'boss.title.2'], { pri: 3, ttl: 9 });
  return R; }
