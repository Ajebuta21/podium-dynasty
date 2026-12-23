// The career: seasons, points, team money, car upgrades, goals and contracts. Plain data and sums, no drawing here.
import { POINTS } from './rules.js';
import { DRIVERS } from './race.js';
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const ROUNDS = [['solara', 0], ['velden', 0], ['monteval', 0], ['zahra', 1], ['velden', 1], ['solara', 1], ['zahra', 0], ['monteval', 1]].map(([track, night], i, a) => ({ track, night, laps: i === a.length - 1 ? 10 : 5 }));
// what each area changes on your car, for every level
export const AREAS = { engine: { name: 'Engine', does: 'More power on the straights' }, aero: { name: 'Bodywork', does: 'More grip in the corners' }, tyres: { name: 'Suspension', does: 'Tyres last longer' }, pits: { name: 'Pit crew', does: 'Shorter pit stops' } };
export const MAX = 5, price = level => [180, 260, 360, 480, 620][level] ?? null; // thousands
const PRIZE = [500, 440, 390, 350, 310, 280, 250, 220, 190, 170, 150, 130], CAR = { Nordlys: .92, Corsa: .82, Solara: .70, Mako: .58, Volta: .44, Harrow: .32 }, TALENT = { MAR: .80, KOR: .68, DOM: .88, SOL: .74, VIN: .94, BRE: .80, FER: .72, MRZ: .84, QUI: .55, HAL: .66, TRA: .48, DAN: .60 };
export const TEAMS = Object.keys(CAR);
const roll = c => (c.seed = (c.seed * 16807) % 2147483647) / 2147483647, order = m => Object.keys(m).sort((a, b) => m[b] - m[a]);
export const cash = k => k >= 1000 ? `$${(k / 1000).toFixed(2)} million` : `$${Math.round(k)},000`;
export const nth = n => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');
export const rankOf = (c, team) => order(c?.cars || CAR).indexOf(team) + 1;
// what a team hopes for in a race: its place among the cars, two cars each
export const hope = (c, team) => clamp(rankOf(c, team) * 2 - (rankOf(c, team) > 1 ? 0 : 1), 1, 11);

export function fresh(name, team, seed = Math.floor(Math.random() * 2e9) + 1) { const c = { v: 1, seed, name: String(name || '').trim().slice(0, 18) || 'Alex Reed', team, season: 1, cars: { ...CAR }, titles: 0, wins: 0, podiums: 0, trust: 50, level: { engine: 0, aero: 0, tyres: 0, pits: 0 }, money: 250, past: [] }; return open(c); }
function open(c) { c.round = 0; c.stage = 'qualify'; c.grid = null; c.pts = {}; c.firsts = {}; c.log = []; for (const d of field(c)) c.pts[d.code] = c.firsts[d.code] = 0; c.goal = aim(c); return c; }
// everyone in the championship. You take the first seat of your team
export function field(c) { const seat = DRIVERS.findIndex(d => d[2] === c.team); return DRIVERS.map((d, i) => i === seat ? { name: c.name, code: 'YOU', team: c.team, me: true } : { name: d[0], code: d[1], team: d[2], me: false }); }
export const event = c => ROUNDS[c.round] ? { ...ROUNDS[c.round], round: c.round + 1, of: ROUNDS.length } : null;
const mate = c => field(c).find(d => d.team === c.team && !d.me);
function aim(c) { const k = roll(c), h = hope(c, c.team); if (k < .55) return { kind: 'place', n: h, pay: 120, text: `Finish ${nth(h)} or better` }; if (k < .8) return { kind: 'mate', pay: 90, text: `Finish ahead of ${mate(c).name}` }; return { kind: 'clean', n: Math.min(12, h + 2), pay: 110, text: `Finish ${nth(Math.min(12, h + 2))} or better with no time penalty` }; }
// how well each rival drives in this event, between the slowest and fastest pace of the chosen level
export function skills(c, [lo, hi]) { let s = c.seed + c.round * 7919; const rnd = () => (s = (s * 48271) % 2147483647) / 2147483647, o = {}; rnd(); for (const d of field(c)) if (!d.me) o[d.code] = lo + (hi - lo) * clamp(.52 * c.cars[d.team] + .48 * TALENT[d.code] + (rnd() - .5) * .22); return o; }
// your car: small steps, so that driving still decides
export const build = c => ({ tune: 1 + (c.cars[c.team] - .6) * .030 + c.level.engine * .010, aero: 1 + (c.cars[c.team] - .6) * .020 + c.level.aero * .007, care: 1 - c.level.tyres * .05, quick: c.level.pits * .13 });
// one-lap times of the rivals: lapOf turns a skill into seconds. mine: your best time, or null if you set none or skipped
export function qualify(c, mine, skill, lapOf, skipped = false) { const list = field(c).filter(d => !d.me).map(d => ({ ...d, t: lapOf(skill[d.code]) * (1 + (roll(c) - .5) * .006) })); list.sort((a, b) => a.t - b.t); if (mine === null && skipped) { const at = clamp(hope(c, c.team) + Math.round((roll(c) - .5) * 4), 2, 12) - 1, a = list[at - 1].t, b = list[at]?.t ?? a + .4; mine = (a + b) / 2; } list.push({ ...field(c).find(d => d.me), t: mine }); list.sort((a, b) => (a.t ?? 1e9) - (b.t ?? 1e9)); c.grid = list.map(d => d.code); c.stage = 'race'; return list; }
// order: the driver codes as they finished. Returns what to tell the player
export function finish(c, { order: codes, out = [], penalty = 0, damage = 0 }) { const pos = codes.indexOf('YOU') + 1, dnf = out.includes('YOU'), lines = [], g = c.goal; codes.forEach((k, i) => { if (!out.includes(k)) { c.pts[k] += POINTS.race[i] || 0; if (!i) c.firsts[k]++; } }); const pts = dnf ? 0 : POINTS.race[pos - 1] || 0, prize = PRIZE[pos - 1] || 100, repair = Math.round(clamp(damage, 0, 5) * 40), beat = pos < codes.indexOf(mate(c).code) + 1;
  const met = !dnf && (g.kind === 'place' ? pos <= g.n : g.kind === 'mate' ? beat : pos <= g.n && !penalty); if (!dnf) { if (pos === 1) c.wins++; if (pos <= 3) c.podiums++; } c.money += prize - repair + (met ? g.pay : 0); c.trust = clamp(c.trust + (met ? 5 : -4) + clamp((hope(c, c.team) - pos) * 1.5, -6, 10) + (dnf ? -4 : 0), 0, 100);
  lines.push(['Points', `${pts}`], ['Prize money', cash(prize)], [g.text, met ? cash(g.pay) : 'Missed']); if (repair) lines.push(['Repairs', `-${cash(repair)}`]); c.log.push({ pos, pts, dnf }); for (const t of TEAMS) c.cars[t] = clamp(c.cars[t] + (roll(c) - .46) * .03, .2, 1); c.round++; c.stage = c.round >= ROUNDS.length ? 'over' : 'qualify'; c.grid = null; c.goal = aim(c); return { pos, pts, met, lines }; }
export function standings(c) { const who = field(c), drivers = who.map(d => ({ ...d, pts: c.pts[d.code], wins: c.firsts[d.code] })).sort((a, b) => b.pts - a.pts || b.wins - a.wins), teams = TEAMS.map(t => ({ team: t, pts: who.filter(d => d.team === t).reduce((n, d) => n + c.pts[d.code], 0), me: t === c.team })).sort((a, b) => b.pts - a.pts); return { drivers, teams, place: drivers.findIndex(d => d.me) + 1, teamPlace: teams.findIndex(t => t.me) + 1 }; }
export function buy(c, area) { const p = price(c.level[area]); if (p === null || p > c.money) return false; c.money -= p; c.level[area]++; return true; }
// the winter: your own team if it is happy, and others whose car suits what you showed
export function offers(c) { const place = standings(c).place, worth = clamp(1.12 - place * .075 + (c.trust - 50) / 200, 0, 1), list = TEAMS.filter(t => t !== c.team && c.cars[t] <= worth + .08).sort((a, b) => c.cars[b] - c.cars[a]).slice(0, 2); if (c.trust >= 30 || !list.length) list.unshift(c.team); return list; }
export function sign(c, team) { const place = standings(c).place; if (place === 1) c.titles++; c.past.push({ season: c.season, team: c.team, place, pts: c.pts.YOU }); const stay = team === c.team; for (const k in c.level) c.level[k] = stay ? Math.max(0, c.level[k] - 1) : 0; if (!stay) { c.trust = 50; c.money = 250; } c.team = team; c.season++; for (const t of TEAMS) c.cars[t] = clamp(c.cars[t] * .8 + CAR[t] * .1 + roll(c) * .12, .2, 1); return open(c); }
