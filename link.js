// Up to four phones, one room. The phone that opened the room talks straight to each of the others, and passes on what they need from each other. A free public service (PeerJS) is used only to introduce them:
// it sees the room code and the two internet addresses, never a name, a career or anything from the race. Google and Cloudflare tell each phone its own
// internet address. Where two networks do not let the phones talk directly, a relay passes on the race, which it cannot read. PeerJS had relays once; they are gone.
const CLOUD = 'wss://0.peerjs.com/peerjs?key=peerjs&version=1.5.4', STUN = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun.cloudflare.com:3478' }];
// url: a web address that answers with iceServers (the relay's service). Empty: no relay. Whoever has it can use up the relay's allowance, so it must belong to a plan that stops, not one that goes on charging. only: tests, no direct lines
export const relay = { url: '', only: false, list: [], at: 0 };
const findRelay = async () => { if (!relay.url || Date.now() - relay.at < 72e5) return; try { const a = await fetch(relay.url, { signal: AbortSignal.timeout(4000) }), j = a.ok ? await a.json() : null, l = (Array.isArray(j) ? j : j?.iceServers || []).filter(s => s && s.username && s.credential && s.urls).slice(0, 5); if (l.length) { relay.list = l; relay.at = Date.now(); } } catch { } };
const LETTERS = 'ABCDEFGHJKMNPQRSTVWXYZ', ID = 'podium-dynasty-', pickOf = (set, n) => Array.from(crypto.getRandomValues(new Uint32Array(n)), v => set[v % set.length]).join('');
export const newCode = () => pickOf(LETTERS, 5), secret = () => pickOf('abcdefghijklmnopqrstuvwxyz0123456789', 16);
export const cleanCode = t => (String(t || '').match(/[?&]room=([a-z]+)/i)?.[1] || String(t || '')).toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5);
export const VER = new URL(import.meta.url).searchParams.get('v') || ''; // both phones must run the same version of the game
export const canLink = () => typeof RTCPeerConnection === 'function' && typeof WebSocket === 'function';

export const SEATS = 4; // the phone that opened the room has seat 0, the friends have seats 1 to 3

// host: true opens the room, false walks into it. keep: the secrets of a room that was open before the page loaded again.
// on: { state(s, why), peer(seat, what), message(m, seat), packet(buffer, seat) }. States: calling, open (the room waits), linked, lost, failed.
// Only the host hears about seats: 'new' somebody else has this seat now, 'linked', 'lost'. A guest hears everything from seat 0
export function makeLink({ code, host, keep = null, on }) {
  const mine = { token: keep?.token || secret(), key: keep?.key || secret() }, me = host ? ID + code : ID + 'p-' + secret(), wire = 'dc_' + secret(), peers = new Map();
  let ws = null, beat = 0, retry = 0, asked = 0, met = false, dead = false, tries = 0, ready = false, began = Date.now(), slowT = 0;
  const seat = (n, key = '') => { const p = { n, key, src: host ? null : ID + code, pc: null, big: null, fast: null, linked: false, met: false, lostAt: Date.now(), waiting: [], best: [], pinger: 0, rtt: 0, last: 0 }; peers.set(n, p); return p; };
  if (host) for (const [n, key] of Object.entries(keep?.seats || {})) seat(+n, key).met = true; const H = host ? null : seat(0), live = () => [...peers.values()].filter(p => p.linked), to1 = to => to === undefined ? live() : typeof to === 'number' ? live().filter(p => p.n === to) : live().filter(p => p.n !== to.not);
  const L = { code, host, state: 'calling', why: '', off: 0, heard: 0, fault: null, met: false, lock: false, get keep() { return { ...mine, seats: Object.fromEntries([...peers.values()].filter(p => p.key).map(p => [p.n, p.key])) }; }, get linked() { return live().length > 0; }, get synced() { return host || H.best.length > 2; }, get rtt() { return Math.max(0, ...live().map(p => p.rtt)); }, lastOf: n => peers.get(n)?.last || 0, on: n => !!peers.get(n)?.linked, now: () => Date.now() / 1000 + L.off };
  const to = (s, why = '') => { if (dead || L.state === s && L.why === why) return; L.state = s; L.why = why; on.state?.(s, why); };
  const tell = (type, payload, dst) => { if (ws?.readyState === 1) ws.send(JSON.stringify(dst ? { type, payload: { ...payload, type: 'data', connectionId: wire, label: wire, reliable: true, serialization: 'binary' }, dst } : { type })); }; // the service hangs up on a message without these

  // ---- being introduced
  const call = () => { if (dead) return; clearTimeout(retry); ready = false; const w = ws = new WebSocket(`${CLOUD}&id=${me}&token=${mine.token}`); const late = setTimeout(() => { if (!ready) w.close(); }, 9000);
    w.onmessage = e => { if (w !== ws || dead) return; let m; try { m = JSON.parse(e.data); } catch { return; } clearTimeout(late); if (m.type === 'OPEN') { ready = true; tries = 0; clearInterval(beat); beat = setInterval(() => tell('HEARTBEAT'), 5000); if (host) { L.met = true; to('open'); } else if (!H.linked) offer(); }
      else if (m.type === 'ID-TAKEN') { ready = false; keep || L.met ? again(2500) : fail('taken'); } else if (m.type === 'ERROR' || m.type === 'INVALID-KEY') fail('service');
      else if (m.type === 'EXPIRE' || m.type === 'LEAVE') { if (!host && !H.linked && m.type === 'EXPIRE') { if (Date.now() - began < 90000) { clearTimeout(slowT); to('waiting'); setTimeout(offer, 1500); } else fail(L.met ? 'lost' : 'empty'); } } else if (m.src) (host ? answer(m) : hear(m)).catch(() => { }); };
    w.onclose = () => { clearTimeout(late); if (w !== ws || dead) return; clearInterval(beat); ready = false; if (!host && !H.linked && asked && Date.now() - asked < 3000) { asked = 0; return Date.now() - began < 90000 ? again(1200) : fail(L.met ? 'lost' : 'service'); } again(Math.min(8000, 800 * 2 ** tries++)); }; w.onerror = () => { }; };
  const again = ms => { clearTimeout(retry); if (dead) return; if (!L.linked && !L.met && tries > 4) return fail(navigator.onLine === false ? 'offline' : 'service'); retry = setTimeout(call, ms); };
  const fail = why => { to('failed', why); shut(); };
  // somebody knocks: the friend who had a seat gets it back, a new one gets a free seat. A seat whose owner has been away for a while is given up when the room is full
  const seatFor = key => { for (const p of peers.values()) if (p.key === key) return p; let n = 0; for (let i = 1; i < SEATS && !n; i++) if (!peers.has(i)) n = i; if (!n && !L.lock) { const old = [...peers.values()].filter(p => !p.linked && Date.now() - p.lostAt > 20000).sort((a, b) => a.lostAt - b.lostAt)[0]; if (old) { drop(old); n = old.n; } } if (!n) return null; on.peer?.(n, 'new'); return seat(n, key); };
  const answer = async m => { const q = m.payload || {}; if (m.type === 'OFFER') { await found; if (typeof q.key !== 'string' || !q.key || !q.sdp) return; const p = seatFor(q.key); if (!p) return tell('ANSWER', { full: true, sdp: { type: 'answer', sdp: String(q.sdp?.sdp || '') } }, m.src); const was = p.linked; p.src = m.src; const pc = meet(p); if (was) lost(p); await pc.setRemoteDescription(q.sdp); await flush(p, pc); const a = await pc.createAnswer(); if (p.pc !== pc) return; await pc.setLocalDescription(a); tell('ANSWER', { sdp: { type: a.type, sdp: a.sdp } }, p.src); }
    else if (m.type === 'CANDIDATE' && q.candidate) { await found; const p = [...peers.values()].find(p => p.src === m.src); if (p) await ice(p, q.candidate); } };
  const hear = async m => { const q = m.payload || {}; if (m.src !== H.src) return; if (m.type === 'ANSWER') { asked = 0; met = true; if (q.full) return fail('full'); if (!H.linked) patience(keep || L.met ? 9000 : 20000); const pc = H.pc; if (pc?.signalingState === 'have-local-offer' && q.sdp) { await pc.setRemoteDescription(q.sdp); await flush(H, pc); } } else if (m.type === 'CANDIDATE' && q.candidate) await ice(H, q.candidate); };
  const ice = async (p, c) => { if (p.pc?.remoteDescription) await p.pc.addIceCandidate(c); else p.waiting.push(c); }, flush = async (p, pc) => { for (const c of p.waiting.splice(0)) try { await pc.addIceCandidate(c); } catch { } };

  // ---- talking straight to each other: one careful channel for what must arrive, one quick channel for where the cars are
  const meet = p => { cut(p); const pc = p.pc = new RTCPeerConnection({ iceServers: [...STUN, ...relay.list], ...relay.only && { iceTransportPolicy: 'relay' } }); pc.onicecandidate = e => { if (e.candidate) tell('CANDIDATE', { candidate: e.candidate.toJSON() }, p.src); };
    pc.onconnectionstatechange = () => { if (pc !== p.pc || dead) return; if (pc.connectionState === 'failed') { if (p.linked) gone(p); else if (!host) { if (!keep && !L.met) fail('blocked'); } else if (!p.met) { drop(p); L.why = ''; to('open', 'blocked'); } } };
    const b = p.big = pc.createDataChannel('talk', { negotiated: true, id: 1 }), f = p.fast = pc.createDataChannel('cars', { negotiated: true, id: 2, ordered: false, maxRetransmits: 0 }); f.binaryType = 'arraybuffer';
    b.onopen = () => { if (b !== p.big) return; p.linked = p.met = L.met = true; clearTimeout(slowT); L.heard = Date.now(); p.best.length = 0; clearInterval(p.pinger); p.pinger = setInterval(() => ping(p), 1000); for (let i = 0; i < 5; i++) setTimeout(() => ping(p), i * 120); if (host) { on.peer?.(p.n, 'linked'); to('open'); } else to('linked'); };
    b.onclose = () => { if (b === p.big && p.linked) gone(p); }; b.onmessage = e => { if (b !== p.big) return; L.heard = Date.now(); let m; try { m = JSON.parse(e.data); } catch { return; } if (!m || typeof m !== 'object') return; m.k === 'ping' ? put(p, { k: 'pong', a: m.a, b: Date.now() }) : m.k === 'pong' ? pong(p, m) : on.message?.(m, p.n); }; f.onmessage = e => { if (f !== p.fast) return; L.heard = Date.now(); if (e.data instanceof ArrayBuffer) on.packet?.(e.data, p.n); }; return pc; };
  const patience = ms => { clearTimeout(slowT); slowT = setTimeout(() => { if (!H.linked) met && !keep && !L.met ? fail('blocked') : Date.now() - began < 90000 ? offer() : fail(L.met ? 'lost' : met ? 'blocked' : 'empty'); }, ms); }; // while nobody has the room open the service stays silent, so knock again often
  const offer = async () => { await found; if (dead || H.linked || !ready) return; const pc = meet(H), o = await pc.createOffer(); if (H.pc !== pc) return; await pc.setLocalDescription(o); asked = Date.now(); tell('OFFER', { sdp: { type: o.type, sdp: o.sdp }, key: mine.key }, H.src); met = false; patience(L.state === 'waiting' ? 3500 : keep || L.met ? 5000 : 20000); };
  const lost = p => { p.lostAt = Date.now(); if (host) on.peer?.(p.n, 'lost'); else to('lost'); };
  const gone = p => { cut(p); lost(p); if (!host && !dead) { began = Date.now(); if (ws?.readyState === 1 && ready) setTimeout(offer, 700); else call(); } }; // the guest walks back in by itself
  const cut = p => { const pc = p.pc; clearInterval(p.pinger); p.pc = p.big = p.fast = null; p.waiting = []; p.linked = false; if (pc) { pc.onconnectionstatechange = null; try { pc.close(); } catch { } } }, drop = p => { cut(p); peers.delete(p.n); };

  // ---- one clock for all: the room's owner has it, each guest works out the difference from the quickest answers
  const ping = p => put(p, { k: 'ping', a: Date.now() }), pong = (p, m) => { const n = Date.now(), r = n - m.a, best = p.best; if (!(r >= 0 && r < 8000) || !Number.isFinite(m.b)) return; best.push([r, m.b + r / 2 - n]); if (best.length > 12) best.shift(); const q = [...best].sort((x, y) => x[0] - y[0])[0]; p.rtt = q[0] / 1000; p.last = r / 1000; if (!host) L.off = q[1] / 1000; };
  // fault: { delay, jitter, loss } makes a slow connection on purpose, in tests only
  let order = 0; const put = (p, m, t = JSON.stringify(m)) => { const c = p.big, F = L.fault; if (c?.readyState !== 'open') return false; if (!F) c.send(t); else { order = Math.max(order + 1, Date.now() + F.delay + Math.random() * F.jitter); setTimeout(() => { if (c.readyState === 'open') c.send(t); }, order - Date.now()); } return true; };
  // who: nothing for everybody, a seat for one, { not: seat } for all but one
  L.send = (m, who) => { const t = JSON.stringify(m); let ok = false; for (const p of to1(who)) ok = put(p, m, t) || ok; return ok; };
  L.cast = (d, who) => { const F = L.fault; for (const p of to1(who)) { const c = p.fast; if (c?.readyState !== 'open' || c.bufferedAmount > 20000) continue; if (!F) { c.send(d); continue; } if (Math.random() < F.loss) continue; setTimeout(() => { if (c.readyState === 'open') c.send(d); }, F.delay + Math.random() * F.jitter); } };
  // back from the pocket: the browser may have dropped the line without a word
  L.wake = () => { if (dead || ws?.readyState === 1 && L.linked) return; if (ws?.readyState === 1) return tell('HEARTBEAT'); if (ws) { const w = ws; ws = null; try { w.close(); } catch { } } tries = 0; call(); };
  // free: this friend has left, so somebody else can have the seat
  L.free = n => { const p = host && peers.get(n); if (p) drop(p); };
  const shut = () => { dead = true; clearInterval(beat); clearTimeout(retry); clearTimeout(slowT); for (const p of peers.values()) cut(p); const w = ws; ws = null; try { w?.close(); } catch { } }; L.close = shut;
  const found = findRelay(); // nobody waits longer than four seconds for it
  call(); return L; }
