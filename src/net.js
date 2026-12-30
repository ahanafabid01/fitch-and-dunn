// Two computers, one game. The host's machine decides everything. The guest's plays the same rules a moment ahead with
// its own buttons, so its thief answers at once, and is quietly corrected by the host thirty times a second.
if (typeof require !== 'undefined' && typeof S === 'undefined') Object.assign(globalThis, require('./sim.js'));

// ---- sharing the state: only what changed since last time, with links between things sent as names
const Sync = (() => {
  const LISTS = ['lifts', 'bowls', 'buttons', 'gates', 'cracks', 'boulders', 'blooms', 'lilies', 'bouncers', 'planks', 'lights', 'drift', 'pads', 'pends', 'thorns', 'bells', 'props', 'folk', 'movers', 'rings', 'slabs'];
  const SKIP = new Set([...LISTS, 'foes', 'fitch', 'dunn', 'bodies', 'events', 'trail', 'solo', 'lead']), OWN = new Set(['art', 'px', 'py', 'sx', 'sy', 'gy', 'id']);      // OWN: what each screen keeps for itself
  let sent = {}, base = {}, ids = 0;
  const things = () => { const m = new Map([['fitch', S.fitch], ['dunn', S.dunn]]); for (const l of LISTS) S[l].forEach((o, i) => m.set(l + i, o)); for (const f of S.foes) if (f.id) m.set('foe' + f.id, f); return m; };
  const enc = (v, names) => typeof v === 'number' ? Math.round(v * 1e4) / 1e4 : !v || typeof v !== 'object' ? v ?? null : names.has(v) ? '@' + names.get(v) : Array.isArray(v) ? v.map(q => enc(q, names)) : Object.fromEntries(Object.entries(v).filter(([k]) => k === 'id' || !OWN.has(k)).map(([k, q]) => [k, enc(q, names)]));
  const dec = (v, all) => typeof v === 'string' && v[0] === '@' ? all.get(v.slice(1)) ?? null : !v || typeof v !== 'object' ? v : Array.isArray(v) ? v.map(q => dec(q, all)) : Object.fromEntries(Object.entries(v).map(([k, q]) => [k, dec(q, all)]));
  return {
    fresh() { sent = {}; base = {}; },
    pack() {
      for (const f of S.foes) f.id ??= ++ids; const all = things(), names = new Map([...all].map(([n, o]) => [o, n])), out = {};
      const add = (name, o, skip) => { const was = sent[name] ||= {}; for (const k in o) if (!skip.has(k)) { const v = enc(o[k], names), s = v && typeof v === 'object' ? JSON.stringify(v) : v; if (was[k] !== s) { was[k] = s; (out[name] ||= {})[k] = v; } } };
      for (const [n, o] of all) add(n, o, OWN); add('S', S, SKIP); add('S', { herd: S.foes.map(f => f.id) }, OWN); return out;
    },
    take(d) { for (const n in d) Object.assign(base[n] ||= {}, d[n]); },
    // put the host's state into our own objects, so whatever is drawn from them stays attached
    apply() {
      const herd = base.S.herd; S.foes = herd.map(id => { let f = S.foes.find(f => f.id === id); if (!f) { const b = base['foe' + id]; f = S.foes.find(f => !f.id && f.k === b.k && Math.abs(f.x - b.x) < 3) || {}; f.id = id; } return f; });
      for (const n in base) if (n.startsWith('foe') && !herd.includes(+n.slice(3))) delete base[n];
      const all = things(); for (const n in base) { const o = n === 'S' ? S : all.get(n), skip = n === 'S' ? SKIP : OWN; if (!o) continue; for (const k in o) if (!(k in base[n]) && !skip.has(k)) o[k] = null; for (const k in base[n]) if (k !== 'herd') o[k] = dec(base[n][k], all); }
    },
  };
})();

const Net = (() => {
  const VERSION = 5, idle = () => ({ x: 0, jump: false, held: false, act: false, hit: false, charge: false, pow: false }), now = () => performance.now();
  const N = { on: false, host: false, me: 0, send: null, wait: 0, bx: 0 };      // bx: how far the boat is still drawn from where it is
  let queue, pending, n, ack, last, theirs, box, boxed, said, ticks;
  const clear = () => { Sync.fresh(); queue = []; pending = []; n = ack = ticks = 0; last = idle(); theirs = idle(); box = []; boxed = false; said = []; N.wait = N.bx = 0; };
  const both = (mine, other) => S.cradle ? [idle(), { ...idle(), x: Math.sign(mine.x + other.x) }] : N.me ? [other, mine] : [mine, other];      // carrying her, either may lead the way
  const later = p => ({ ...p, jump: false, act: false, hit: false, pow: false });

  // what the guest may show at once, because its own hands did it; everything else waits for the host's word
  const DOER = { dash: 0, pulse: 0, hurl: 1, throw: 1, swing: 1, slam: 1, lift: 1, brace: 1, disc: 0, quake: 1 }, WHO = { fitch: 0, dunn: 1 };
  const own = e => e.k === 'return' || (e.k in DOER ? DOER[e.k] === N.me : /^(jump|land|charged|power|calm)$/.test(e.k) ? WHO[e.who] === N.me : e.k === 'hit' && WHO[e.by] === N.me);

  function hostTick(mine) {
    if (queue.length > 12) { const old = queue.splice(0, queue.length - 4); for (const k of ['jump', 'act', 'hit', 'pow']) if (old.some(p => p[k])) queue[0][k] = true; }      // after a stall, catch up without losing a press
    let p = queue.shift(); if (p && queue.length > 4) { const q = queue.shift(); for (const k of ['jump', 'act', 'hit', 'pow']) q[k] ||= p[k]; p = q; }
    if (p) { ack = p.n; last = p; N.wait = 0; } else { N.wait += DT; p = N.wait > .5 ? idle() : later(last); }
    step(both(mine, p)); box.push(...S.events.map(e => ({ ...e })));
    if (++ticks % 2 === 0) { N.send({ s: Sync.pack(), a: ack, h: [mine.x, +mine.held], e: box }); box = []; }
  }
  function guestTick(mine) {
    const out = correct(); if (pending.length > 75) { N.wait += DT; S.events.push(...out); return; }      // too far ahead of a silent host: stand still
    N.wait = 0; const p = { ...idle(), ...mine, n: ++n }; pending.push(p); N.send({ i: [p.n, p.x, +!!p.jump, +!!p.held, +!!p.act, +!!p.hit, +!!p.charge, +!!p.pow] });
    S.events.length = 0; step(both(p, theirs)); const seen = S.events.filter(own); for (const e of seen) said.push({ k: e.k, t: now() }); S.events = [...out, ...seen];
  }
  // back to the host's last word, then forward again through every button it has not heard yet
  function correct() {
    if (!boxed) return []; boxed = false; const movers = () => [...S.bodies, ...S.foes], old = new Map(movers().map(o => [o, [o.x + (o.sx || 0), o.y + (o.sy || 0)]]));
    const boat = S.boat.x + N.bx; Sync.apply(); pending = pending.filter(p => p.n > ack); for (const p of pending) step(both(p, theirs)); S.events.length = 0;
    for (const o of movers()) { const w = old.get(o), dx = w ? w[0] - o.x : 0, dy = w ? w[1] - o.y : 0, jump = Math.hypot(dx, dy) > 3; o.sx = jump ? 0 : dx; o.sy = jump ? 0 : dy; }      // the difference fades over a few frames
    N.bx = Math.abs(boat - S.boat.x) > 3 ? 0 : boat - S.boat.x; const t = now(); said = said.filter(e => t - e.t < 900); const out = box.filter(e => { if (!own(e)) return true; const i = said.findIndex(q => q.k === e.k); if (i < 0) return true; said.splice(i, 1); return false; }); box = []; return out;
  }
  Object.assign(N, {
    clear, tick: p => N.host ? hostTick(p) : guestTick(p),
    ease(dt) { const k = Math.exp(-13 * dt); N.bx *= k; for (const o of [...S.bodies, ...S.foes]) if (o.sx || o.sy) { o.sx *= k; o.sy *= k; } },
    // one message from the other machine; true if it was about the game itself
    hear(m) {
      if (m.i && N.host) { const [n, x, j, h, a, f, c, w] = m.i; queue.push({ n, x: Math.sign(x) || 0, jump: !!j, held: !!h, act: !!a, hit: !!f, charge: !!c, pow: !!w }); return true; }
      if (m.s && !N.host) { Sync.take(m.s); ack = m.a; theirs = { ...idle(), x: m.h[0], held: !!m.h[1] }; box.push(...m.e); boxed = true; return true; }
    },
  });

  // ---- finding each other. PeerJS's public meeting point only introduces the two browsers; after that they talk directly.
  const PRE = 'fitch-and-dunn-', ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let peer = null, line = null, heard = 0, timer = 0, beat = 0;
  const say = (t, bad) => { $('#nets').textContent = t; $('#nets').classList.toggle('bad', !!bad); };
  const room = () => $('#online').classList.contains('on');      // still finding each other
  const lobby = () => { const c = N.code; $('#ask').hidden = !!c; $('#mine').hidden = !c; $('#mycode').textContent = c || ''; };
  const tell = m => { if (line && line.open) line.send(JSON.stringify(m)); };
  function shut() { clearTimeout(timer); clearInterval(beat); beat = 0; const p = peer, l = line; peer = line = null; N.on = false; N.code = null; if (l) try { l.close(); } catch {} if (p) p.destroy(); }
  function open() {      // the first screen
    title(); lobby(); say(''); screen('online');
    const m = /[#&]join=([A-Za-z0-9]{4})/.exec(location.hash); if (m) $('#code').value = m[1].toUpperCase();
  }
  const WHY = { network: 'No connection to the internet, or the meeting service is down. Try again in a moment.', 'browser-incompatible': 'This browser cannot connect to others. Try Chrome, Edge or Firefox.' };
  function trouble(e) {
    if (e.type === 'unavailable-id' && N.host && !line) { const p = peer; peer = null; p.destroy(); return host(); }      // that code is taken: draw another
    if (line && line.open) return; if (e.type === 'peer-unavailable') { shut(); lobby(); return say('No game with that code. Check it with your friend, and that their game is still open.', true); }
    if (room()) { shut(); lobby(); say(WHY[e.type] || WHY.network, true); }
  }
  function start(id) {
    if (typeof RTCPeerConnection === 'undefined') { say(WHY['browser-incompatible'], true); return null; } const p = peer = new peerjs.Peer(id, { debug: 0 }); p.on('error', e => { if (p === peer) trouble(e); });
    p.on('disconnected', () => { if (p === peer && N.host) setTimeout(() => p === peer && !p.destroyed && p.disconnected && p.reconnect(), 2000); }); return p;      // keep the code alive
  }
  function host() {
    shut(); N.host = true; const code = Array.from(crypto.getRandomValues(new Uint8Array(4)), v => ABC[v % 32]).join(''); say('Getting a code…'); const p = start(PRE + code); if (!p) return;
    p.on('open', () => { if (p !== peer || N.code) return; N.code = code; lobby(); say('Waiting for your friend…'); $('#copy').focus({ preventScroll: true }); });
    p.on('connection', c => { if (line && line.open && now() - heard < 2500) { c.on('open', () => { c.send('{"full":1}'); setTimeout(() => c.close(), 800); }); return; } const old = line; line = null; if (old) old.close(); wire(c); });
  }
  function join() {
    const code = $('#code').value.toUpperCase().replace(/[^A-Z0-9]/g, ''); if (code.length !== 4) { say('A code has 4 letters or numbers.', true); return $('#code').focus(); }
    shut(); N.host = false; say('Looking for your friend…'); const p = start(undefined); if (!p) return; p.on('open', () => { if (p === peer && !line) wire(p.connect(PRE + code, { reliable: true })); });
    timer = setTimeout(() => { if (p === peer && !N.on) { shut(); say('Could not get through. One of your networks may block direct connections: try another network, or a phone hotspot.', true); } }, 20000);
  }
  function wire(c) {
    if (!N.host) line = c; const ready = () => { line = c; heard = now(); tell({ hi: VERSION }); clearInterval(beat); beat = setInterval(() => { tell({ b: 1 }); if (now() - heard > 9000) lost(c); }, 1000); };
    if (c.open) ready(); else c.on('open', ready); c.on('close', () => lost(c)); c.on('error', () => lost(c));
    c.on('data', t => { if (c !== line) return; heard = now(); let m; try { m = JSON.parse(t); } catch { return; } if (!N.hear(m)) news(m); });
  }
  function lost(c) {
    if (c !== line) return; line = null; clearInterval(beat); beat = 0; const was = N.on, code = N.code; try { c.close(); } catch {}
    if (Game.state === 'end' || !was && !room()) return; N.on = false;
    if (N.host) { if (/play|pause/.test(Game.state)) { N.gone = true; pause(true, true); $('#lost').textContent = `Your friend was disconnected. They can come back with the code ${code}.`; } else { reset(false); fresh(); Game.state = 'title'; screen('online'); lobby(); say('Your friend left. Waiting for someone to join…'); } }
    else { open(); $('#code').value = N.last || ''; say('The connection was lost. If your friend’s game is still open, join again with the same code.', true); }
  }
  const party = m => ({ cp: S.cp, got: S.lights.map(l => +l.got), who: Game.who, ...m });
  function news(m) {
    if (m.full) { shut(); lobby(); return say('That game already has two players.', true); }
    if (m.hi) {
      clearTimeout(timer); if (m.hi !== VERSION) { shut(); lobby(); return say('You have different versions of the game. Both reload the page and try again.', true); }
      N.on = true; clear(); if (!N.host) { N.last = $('#code').value.toUpperCase(); return; }
      if (N.gone) { N.gone = false; if (S.mode === 'play') retry(); tell({ go: party() }); tell({ p: 1 }); $('#lost').textContent = 'Your friend is back.'; return; }
      Game.who = ['host', 'guest']; N.me = 0; choose(false); tell({ who: Game.who });
    } else if (m.go) { Game.who = m.go.who; clear(); begin(false, m.go); }
    else if (m.who) { Game.who = m.who; if (room()) choose(false); else if (Game.state === 'choose') { Game.cheer = [Game.t + .6, Game.t + .6]; seats(); } }
    else if (m.p !== undefined) { pause(!!m.p, true); if (m.p) $('#lost').textContent = 'Your friend paused.'; }
    else if (N.host && m.ask === 'swap') N.swap(); else if (N.host && m.ask === 'start' && Game.state === 'choose') N.start(); else if (N.host && m.ask === 'retry') { pause(false); if (S.mode === 'play') retry(); }
    if (m.who || m.go) N.me = Math.max(0, Game.who.indexOf(N.host ? 'host' : 'guest'));
  }
  Object.assign(N, {
    say, tell, send: tell, open,
    leave() { shut(); N.host = N.gone = false; },
    swap() { if (!N.host) return tell({ ask: 'swap' }); Game.who.reverse(); N.me = Game.who.indexOf('host'); tell({ who: Game.who }); if (Game.state === 'choose') { Game.cheer = [Game.t + .6, Game.t + .6]; seats(); } },
    start(cont) { if (!N.host) return tell({ ask: 'start' }); const s = cont && saved(); begin(false, s && !s.solo ? s : null); clear(); tell({ go: party() }); },
    retry() { if (N.host) { if (S.mode === 'play') retry(); } else tell({ ask: 'retry' }); },
    init() {
      $('#net').onclick = open; $('#host').onclick = host; $('#join').onsubmit = e => { e.preventDefault(); join(); }; $('#cont').onclick = () => N.start(true);
      $('#copy').onclick = async () => { const t = location.protocol.startsWith('http') ? `${location.origin}${location.pathname}#join=${N.code}` : N.code; try { await navigator.clipboard.writeText(t); $('#copy').textContent = 'Copied'; } catch { $('#copy').textContent = N.code; } setTimeout(() => $('#copy').textContent = 'Copy invite', 1600); };
      addEventListener('pagehide', () => shut()); document.addEventListener('visibilitychange', () => { if (document.hidden && N.on && Game.state === 'play') pause(true); });
    },
  });
  clear(); return N;
})();
if (typeof module !== 'undefined') module.exports = { Net, Sync };
