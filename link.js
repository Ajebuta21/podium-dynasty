// Two phones, one room. The phones talk straight to each other. A free public service (PeerJS) is used only to introduce them:
// it sees the room code and the two internet addresses, never a name, a career or anything from the race. A Google server tells each phone its own
// internet address. Where two networks do not let the phones talk directly, the service passes on the race, which it cannot read.
const CLOUD = 'wss://0.peerjs.com/peerjs?key=peerjs&version=1.5.4', ICE = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: ['turn:eu-0.turn.peerjs.com:3478', 'turn:us-0.turn.peerjs.com:3478'], username: 'peerjs', credential: 'peerjsp' }], sdpSemantics: 'unified-plan' };
const LETTERS = 'ABCDEFGHJKMNPQRSTVWXYZ', ID = 'podium-dynasty-', pickOf = (set, n) => Array.from(crypto.getRandomValues(new Uint32Array(n)), v => set[v % set.length]).join('');
export const newCode = () => pickOf(LETTERS, 5), secret = () => pickOf('abcdefghijklmnopqrstuvwxyz0123456789', 16);
export const cleanCode = t => (String(t || '').match(/[?&]room=([a-z]+)/i)?.[1] || String(t || '')).toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5);
export const VER = new URL(import.meta.url).searchParams.get('v') || ''; // both phones must run the same version of the game
export const canLink = () => typeof RTCPeerConnection === 'function' && typeof WebSocket === 'function';

// host: true opens the room, false walks into it. keep: the secrets of a room that was open before the page loaded again.
// on: { state(s, why), message(m), packet(buffer) }. States: calling, open (the room waits), linked, lost, failed
export function makeLink({ code, host, keep = null, on }) {
  const mine = { token: keep?.token || secret(), key: keep?.key || secret(), pal: keep?.pal || null }, me = host ? ID + code : ID + 'p-' + secret();
  let ws = null, pc = null, big = null, fast = null, beat = 0, pinger = 0, retry = 0, asked = 0, met = false, dead = false, linked = false, tries = 0, from = null, waiting = [], ready = false, began = Date.now(), slowT = 0;
  const L = { code, host, state: 'calling', why: '', rtt: 0, off: 0, heard: 0, fault: null, get keep() { return { ...mine }; }, get linked() { return linked; }, get synced() { return host || best.length > 2; }, now: () => Date.now() / 1000 + L.off };
  const to = (s, why = '') => { if (dead || L.state === s && L.why === why) return; L.state = s; L.why = why; on.state?.(s, why); };
  const wire = 'dc_' + secret(), tell = (type, payload, dst) => { if (ws?.readyState === 1) ws.send(JSON.stringify(dst ? { type, payload: { ...payload, type: 'data', connectionId: wire, label: wire, reliable: true, serialization: 'binary' }, dst } : { type })); }; // the service hangs up on a message without these

  // ---- being introduced
  const call = () => { if (dead) return; clearTimeout(retry); ready = false; const w = ws = new WebSocket(`${CLOUD}&id=${me}&token=${mine.token}`); const late = setTimeout(() => { if (!ready) w.close(); }, 9000);
    w.onmessage = e => { if (w !== ws || dead) return; let m; try { m = JSON.parse(e.data); } catch { return; } clearTimeout(late); if (m.type === 'OPEN') { ready = true; tries = 0; clearInterval(beat); beat = setInterval(() => tell('HEARTBEAT'), 5000); if (host) { if (!linked) to('open'); } else if (!linked) offer(); }
      else if (m.type === 'ID-TAKEN') { ready = false; keep ? again(2500) : fail('taken'); } else if (m.type === 'ERROR' || m.type === 'INVALID-KEY') fail('service');
      else if (m.type === 'EXPIRE' || m.type === 'LEAVE') { if (!host && !linked && m.type === 'EXPIRE') { if (Date.now() - began < 90000) { clearTimeout(slowT); to('waiting'); setTimeout(offer, 1500); } else fail(L.met ? 'lost' : 'empty'); } } else if (m.src) signal(m).catch(() => { }); };
    w.onclose = () => { clearTimeout(late); if (w !== ws || dead) return; clearInterval(beat); ready = false; if (!host && !linked && asked && Date.now() - asked < 3000) { asked = 0; return Date.now() - began < 90000 ? again(1200) : fail(L.met ? 'lost' : 'service'); } again(Math.min(8000, 800 * 2 ** tries++)); }; w.onerror = () => { }; };
  const again = ms => { clearTimeout(retry); if (dead) return; if (!linked && !L.met && tries > 4) return fail(navigator.onLine === false ? 'offline' : 'service'); retry = setTimeout(call, ms); };
  const fail = why => { to('failed', why); shut(); };
  const signal = async m => { const p = m.payload || {}; if (host) { if (m.type === 'OFFER') { if (mine.pal && mine.pal !== p.key || linked && from !== m.src && p.key !== mine.pal) return tell('ANSWER', { full: true, sdp: { type: 'answer', sdp: String(p.sdp?.sdp || '') } }, m.src); if (typeof p.key !== 'string' || !p.sdp) return; mine.pal = p.key; from = m.src; await meet(); await pc.setRemoteDescription(p.sdp); await flush(); const a = await pc.createAnswer(); await pc.setLocalDescription(a); tell('ANSWER', { sdp: { type: a.type, sdp: a.sdp } }, from); } }
      else if (m.src === ID + code && m.type === 'ANSWER') { asked = 0; met = true; if (p.full) return fail('full'); if (!linked) patience(keep || L.met ? 9000 : 20000); if (pc?.signalingState === 'have-local-offer' && p.sdp) { await pc.setRemoteDescription(p.sdp); await flush(); } }
    if (m.type === 'CANDIDATE' && p.candidate && (host ? m.src === from : m.src === ID + code)) { if (pc?.remoteDescription) await pc.addIceCandidate(p.candidate); else waiting.push(p.candidate); } };
  const flush = async () => { for (const c of waiting.splice(0)) try { await pc.addIceCandidate(c); } catch { } };

  // ---- talking straight to each other: one careful channel for what must arrive, one quick channel for where the cars are
  const meet = async () => { drop(); const p = pc = new RTCPeerConnection(ICE); p.onicecandidate = e => { if (e.candidate) tell('CANDIDATE', { candidate: e.candidate.toJSON() }, host ? from : ID + code); };
    p.onconnectionstatechange = () => { if (p !== pc || dead) return; const s = p.connectionState; if (s === 'failed') { if (linked) gone(); else if (!host) { if (!keep && !L.met) fail('blocked'); } else { mine.pal = keep ? mine.pal : null; to('open', 'blocked'); } } };
    big = p.createDataChannel('talk', { negotiated: true, id: 1 }); fast = p.createDataChannel('cars', { negotiated: true, id: 2, ordered: false, maxRetransmits: 0 }); fast.binaryType = 'arraybuffer'; const b = big, f = fast;
    b.onopen = () => { if (b !== big) return; linked = L.met = true; clearTimeout(slowT); L.heard = Date.now(); best.length = 0; clearInterval(pinger); pinger = setInterval(ping, 1000); for (let i = 0; i < 5; i++) setTimeout(ping, i * 120); to('linked'); };
    b.onclose = () => { if (b === big && linked) gone(); }; b.onmessage = e => { if (b !== big) return; L.heard = Date.now(); let m; try { m = JSON.parse(e.data); } catch { return; } if (!m || typeof m !== 'object') return; m.k === 'ping' ? put({ k: 'pong', a: m.a, b: Date.now() }) : m.k === 'pong' ? pong(m) : on.message?.(m); }; f.onmessage = e => { if (f !== fast) return; L.heard = Date.now(); if (e.data instanceof ArrayBuffer) on.packet?.(e.data); }; };
  const patience = ms => { clearTimeout(slowT); slowT = setTimeout(() => { if (!linked) met && !keep && !L.met ? fail('blocked') : Date.now() - began < 90000 ? offer() : fail(L.met ? 'lost' : met ? 'blocked' : 'empty'); }, ms); }; // while nobody has the room open the service stays silent, so knock again often
  const offer = async () => { if (dead || linked || !ready) return; await meet(); const o = await pc.createOffer(); await pc.setLocalDescription(o); asked = Date.now(); tell('OFFER', { sdp: { type: o.type, sdp: o.sdp }, key: mine.key }, ID + code); met = false; patience(L.state === 'waiting' ? 3500 : keep || L.met ? 9000 : 20000); };
  const gone = () => { linked = false; clearInterval(pinger); drop(); to('lost'); if (!host && !dead) { began = Date.now(); if (ws?.readyState === 1 && ready) setTimeout(offer, 700); else call(); } }; // the guest walks back in by itself
  const drop = () => { const p = pc; pc = big = fast = null; waiting = []; linked = false; if (p) { p.onconnectionstatechange = null; try { p.close(); } catch { } } };

  // ---- one clock for both: the room's owner has it, the guest works out the difference from the quickest answers
  const best = [], ping = () => put({ k: 'ping', a: Date.now() }), pong = m => { const n = Date.now(), r = n - m.a; if (!(r >= 0 && r < 8000) || !Number.isFinite(m.b)) return; best.push([r, m.b + r / 2 - n]); if (best.length > 12) best.shift(); const q = [...best].sort((x, y) => x[0] - y[0])[0]; L.rtt = q[0] / 1000; L.last = r / 1000; if (!host) L.off = q[1] / 1000; };
  // fault: { delay, jitter, loss } makes a slow connection on purpose, in tests only
  let order = 0; const put = m => { if (big?.readyState !== 'open') return false; const t = JSON.stringify(m), c = big, F = L.fault; if (!F) c.send(t); else { order = Math.max(order + 1, Date.now() + F.delay + Math.random() * F.jitter); setTimeout(() => { if (c.readyState === 'open') c.send(t); }, order - Date.now()); } return true; };
  L.send = put; L.cast = d => { const c = fast, F = L.fault; if (c?.readyState !== 'open' || c.bufferedAmount > 20000) return; if (!F) return c.send(d); if (Math.random() < F.loss) return; setTimeout(() => { if (c.readyState === 'open') c.send(d); }, F.delay + Math.random() * F.jitter); };
  // back from the pocket: the browser may have dropped the line without a word
  L.wake = () => { if (dead || ws?.readyState === 1 && linked) return; if (ws?.readyState === 1) return tell('HEARTBEAT'); if (ws) { const w = ws; ws = null; try { w.close(); } catch { } } tries = 0; call(); };
  // free: let somebody else in after the friend has left
  L.free = () => { if (!host) return; keep = null; L.met = false; mine.pal = null; from = null; drop(); to('open'); };
  const shut = () => { dead = true; clearInterval(beat); clearInterval(pinger); clearTimeout(retry); clearTimeout(slowT); drop(); const w = ws; ws = null; try { w?.close(); } catch { } }; L.close = shut;
  call(); return L; }
