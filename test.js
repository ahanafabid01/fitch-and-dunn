// Plays the whole journey with bots, first as two players and then alone (switching characters).
// Fails if any jump, puzzle, chase or scene cannot be finished.   node test.js [2p|solo|team|net] [-v]
const { S, DT, LEVEL, reset, step, groundAt, swap, call, wary, mind, EYE } = require('./src/sim.js');
const assert = require('assert'), V = process.argv.includes('-v');
const FITCH = 0, DUNN = 1;

// Two machines and a slow line between them: one thief plays on the host, the other (g) on the guest. ms: delay each way, plus up to half as much again of wobble.
function online(ms, g) {
  const vm = require('vm'), fs = require('fs'), { Net } = require('./src/net.js'), clock = { t: 0 }, box = vm.createContext({ performance: { now: () => clock.t * DT * 1000 }, console });
  const far = vm.runInContext(['level', 'sim', 'net'].map(f => fs.readFileSync(__dirname + '/src/' + f + '.js', 'utf8')).join('\n') + ';({ S, reset, Net })', box), lines = { up: [], down: [] }, log = {}, off = []; let seed = 5, bytes = 0, near = {};
  const send = way => m => { const L = lines[way], s = JSON.stringify(m); if (way === 'down') bytes += s.length; seed = seed * 16807 % 2147483647; L.push([Math.max(L.length ? L[L.length - 1][0] : 0, clock.t + ms / 1000 / DT * (1 + seed / 2147483647 / 2)), s]); }, deliver = (way, to) => { while (lines[way].length && lines[way][0][0] <= clock.t) to.hear(JSON.parse(lines[way].shift()[1])); };
  Object.assign(Net, { on: true, host: true, me: 1 - g, send: send('down') }); Object.assign(far.Net, { on: true, host: false, me: g, send: send('up') }); Net.clear(); far.Net.clear(); far.reset(false);
  return {
    S: far.S, g,
    step(inp) {
      clock.t++; deliver('up', Net); deliver('down', far.Net); Net.tick({ ...inp[1 - g] }); for (const e of S.events) near[e.k] = (near[e.k] || 0) + 1; const f = far.S.bodies[g], was = f.sx || 0; far.Net.tick({ ...inp[g] }); for (const e of far.S.events) log[e.k] = (log[e.k] || 0) + 1; far.S.events.length = 0;
      off.push(Math.abs((f.sx || 0) - was)); far.Net.ease(DT); for (const b of far.S.bodies) assert(Number.isFinite(b.x) && Number.isFinite(b.y), 'the guest lost its place');
    },
    report() {
      const o = off.sort((a, b) => a - b), plain = S => JSON.stringify([S.mode, S.cp, S.motes, S.won, S.on, S.woke, S.foes.filter(f => !f.dead).length]); assert.equal(plain(far.S), plain(S), 'the two machines disagree');
      for (const k of ['checkpoint', 'fight', 'cleared', 'hunt', 'mark', 'peck', 'lock', 'scene', 'crash', 'lost', 'back', 'foedead', 'mote', 'gate', 'crack', 'end']) assert.equal(log[k] || 0, near[k] || 0, `the guest saw ${log[k] || 0} of ${near[k] || 0} "${k}"`);
      return { delay: ms + ' ms each way', kbPerSecond: +(bytes / 1024 / (clock.t * DT)).toFixed(1), ownThiefCorrected: `typical ${o[o.length / 2 | 0].toFixed(3)}, 1 in 100 ${o[o.length * .99 | 0].toFixed(2)}, worst ${o[o.length - 1].toFixed(2)}`, jumps: `${log.jump}/${near.jump}`, pulses: `${log.pulse}/${near.pulse}`, hits: `${log.hit}/${near.hit}` };
    },
  };
}

function play(solo, line) {
  reset(solo);
  const inp = [0, 1].map(() => ({ x: 0, jump: false, held: false, act: false, hit: false })), log = {};
  let ticks = 0;
  let W = S; const body = i => W.bodies[i];      // W: the screen this player is looking at
  const plats = () => [...W.lifts.map(l => [l.x, l.w, l.y]), ...W.boulders.map(o => [o.x, 1.84, o.y + o.h]), ...W.blooms.filter(b => b.open > 1.2).map(o => [o.x, o.w, o.top]), ...W.lilies.map(o => [o.x, o.w, o.top]), ...W.planks.filter(p => !p.vy).map(o => [o.x, o.w, o.top])];
  const foot = (x, y) => { let t = groundAt(x); if (t > y + .5) t = -99; for (const [px, w, py] of plats()) if (Math.abs(x - px) < w / 2 && py < y + .4) t = Math.max(t, py); return t; };
  function tick() {
    line ? line.step(inp) : step(inp); ticks++;
    for (const p of inp) p.jump = p.act = p.hit = false;
    for (const e of S.events) { log[e.k] = (log[e.k] || 0) + 1; if (e.how === 'felled') log.felled = (log.felled || 0) + 1; if (V && !['jump', 'land', 'mote', 'creak', 'snap'].includes(e.k)) console.log((ticks * DT).toFixed(1).padStart(6), e.k, e.x.toFixed(1), e.y.toFixed(1), e.who || e.mode || '', e.how || ''); }
    S.events.length = 0;
    for (const b of S.bodies) assert(isFinite(b.x) && isFinite(b.y), 'position broke');
  }
  // steer one character towards x: jump gaps, ledges and boulders, wait when there is nowhere to land
  function steer(i, x, o = {}) {
    W = line && i === line.g ? line.S : S; const b = body(i), p = inp[i]; p.x = 0;
    if (b.gone || b.held || Math.abs(x - b.x) < (o.tol || .3)) { p.held = !b.ground && i === 0; return Math.abs(x - b.x) < (o.tol || .3) && b.ground; }
    const d = Math.sign(x - b.x), ahead = foot(b.x + d * (b.hw + .15), b.y), reach = i ? 4.4 : 7.5, high = i ? 1.75 : 2.2;
    p.x = d;
    if (b.ground) {
      const wall = groundAt(b.x + d * (b.hw + .3)) > b.y + .5, box = W.boulders.find(o => Math.abs(o.x - b.x) < 1.7 && (o.x - b.x) * d > 0 && o.y + o.h > b.y + .3);
      if (ahead < b.y - 1.2 && foot(b.x + d * (b.hw + .8), b.y) < b.y - 1.2) {
        let land = false; for (let k = 1.4; k < reach; k += .2) { const f = foot(b.x + d * k, b.y + high); if (f > b.y - 3 && f < b.y + high - .2) land = true; }
        if (land) { p.jump = p.held = true; } else p.x = 0;
      } else if (wall && groundAt(b.x + d * (b.hw + .3)) - b.y < high) p.jump = p.held = true;
      else if (box && !o.push) p.jump = p.held = true;
      else p.held = false;
    } else { p.held = i === 0 ? true : b.vy > 0; const f = k => foot(b.x + d * k, b.y); if (f(0) > b.y - 5 && f(.9) < b.y - 5 && b.vy < 6) p.x = b.vx * d > 1 ? -d : 0; }
    return false;
  }
  const until = (what, cond, act, limit = 40) => { let t = 0; while (!cond()) { act && act(); tick(); t += DT; if (t > limit) { const [n, b] = S.bodies; assert.fail(`${solo ? 'solo' : '2p'}: stuck at "${what}"  fitch ${n.x.toFixed(1)},${n.y.toFixed(1)} dunn ${b.x.toFixed(1)},${b.y.toFixed(1)} mode ${S.mode} cp ${S.cp}`); } } };
  const wait = s => until('wait', (t => () => (t -= DT) < 0)(s), () => { inp[0].x = inp[1].x = 0; });
  const lead = i => { if (solo && S.lead !== i) swap(); };          // alone: take over that character, the other stays put
  const heel = () => { if (solo && S.bodies[1 - S.lead].wait) call(); };
  const go = (i, x, o = {}) => { lead(i); until(`${i ? 'dunn' : 'fitch'} to ${x}`, () => steer(i, x, o), () => { if (!solo) inp[1 - i].x = 0; }, o.limit); inp[i].x = 0; settle(); };
  const settle = () => { if (line) for (let k = 0; k < 30; k++) tick(); };      // give the news time to cross
  const act = i => { lead(i); until('settle', () => S.bodies[i].ground || S.bodies[i].held || !i, null, 5); inp[i].act = true; tick(); settle(); };
  const both = (x, o = {}) => { if (solo) { lead(o.lead ?? DUNN); heel(); } until(`both to ${x}`, () => { const a = solo ? steer(S.lead, x, o) : [steer(0, x + .8, o), steer(1, x, o)].every(Boolean); return a && S.bodies.every(b => !b.gone && Math.abs(b.x - x) < 3.2 && b.ground); }, () => { if (solo && ticks % 240 === 0 && Math.abs(S.fitch.x - S.dunn.x) > 6 && S.bodies[S.lead].ground) { call(); call(); } }, o.limit || 60); inp[0].x = inp[1].x = 0; };
  const cp = n => LEVEL.checkpoints[S.cp] >= n || assert.fail(`checkpoint ${n} not reached (at ${LEVEL.checkpoints[S.cp]})`);
  // fight as people do: he breaks and launches, she dashes and lights, whoever stands helps the fallen
  const T0 = {}, scrap = () => {
    const [n, b] = S.bodies, live = S.foes.filter(f => !f.dead && f.st !== 'rise' && (f.fight || S.boss || Math.abs(f.x - b.x) < 9)), near = (o, ok) => live.filter(ok).sort((p, q) => Math.abs(p.x - o.x) - Math.abs(q.x - o.x))[0];
    if (solo) { lead(S.dunn.gone ? FITCH : DUNN); heel(); }
    for (const i of solo ? [S.lead] : [0, 1]) {
      const o = S.bodies[i], m = S.bodies[1 - i], p = inp[i], big = S.foes.find(f => f.k === 'stoker' && !f.dead); p.x = 0; p.held = false; if (o.gone || o.held) continue;
      if (big) {      // the boss: get out of the way first, then he breaks it, she burns it, and he throws her in
        const run = wary(o, big), d = big.x - o.x; if (run) { p.x = run.x; p.jump = !!run.jump; p.held = !!run.hold; continue; } if (!i && big.st === 'breath' && big.t > .3 && Math.abs(d) < 5 && !o.cool) { p.act = true; continue; }
        if (big.st === 'last') { if (o.carry) p.hit = o.act !== 'throw' && S.fitch.heldT > .3; else if (i) { if (Math.abs(d) > 6) p.x = Math.sign(d); else if (Math.abs(m.x - o.x) < 1.6 && m.ground && !o.cool && ticks % 9 === 0) p.act = true; } else if (Math.abs(m.x - o.x) > .9) p.x = Math.sign(m.x - o.x); continue; }
      }
      if (m.gone && m.fell) { p.x = Math.abs(m.fell.x - o.x) > .8 ? Math.sign(m.fell.x - o.x) : 0; continue; }
      const f = near(o, i ? f => f.k !== 'shade' || f.stun : f => !f.armor) || near(o, () => true); if (!f) continue; const d = f.x - o.x, far = Math.abs(d);
      if (i) { if (far > 1.6) p.x = Math.sign(d); else if (ticks % 14 === 0) { o.face = Math.sign(d) || 1; p.hit = true; } }
      else if (f.armor) p.x = far < 3.5 ? -Math.sign(d) : 0; else if (far > 3) p.x = Math.sign(d); else { if (ticks % 34 === 0) p.hit = true; if (!o.cool && !f.numb && live.length > 1) p.act = true; }
    }
  };
  const fight = k => { const F = LEVEL.fights[k], t0 = ticks; if (!S.won[k] && !S.fight) both((F.from + F.to) / 2); until('fight ' + k, () => S.won[k], () => { if (S.retry) { inp[0].x = inp[1].x = 0; return; } if (S.fight) scrap(); else { steer(0, (F.from + F.to) / 2 + .8); steer(1, (F.from + F.to) / 2); if (solo) heel(); } }, 150); inp[0].x = inp[1].x = 0; T0[k] = +((ticks - t0) * DT).toFixed(0); };
  const gloom = k => { const g = S.foes.find(f => f.home && f.a === LEVEL.glooms[k].a) || { dead: true }; until('gloom ' + k, () => g.dead, () => { if (S.retry) return; if (Math.abs(S.dunn.x - g.x) > 8) { steer(solo ? S.lead : 1, g.x - 3); if (!solo) steer(0, g.x - 3); } else scrap(); }, 60); if (solo) { lead(DUNN); heel(); } };

  until('the theft', () => S.mode === 'play', null, 12); fight(0); both(36);
  // thrown up the ledge; she lights the bowl; the lift comes for him
  both(47); go(DUNN, 46.6); go(FITCH, 46.9); until('pick up', () => S.fitch.held, () => { lead(DUNN); S.dunn.face = 1; if (!S.dunn.cool) inp[1].act = true; }, 5);
  go(DUNN, 47.9); S.dunn.face = 1; wait(.3); act(DUNN); until('thrown', () => S.fitch.ground, () => { lead(FITCH); inp[0].x = 1; inp[0].held = true; }, 6);
  assert(S.fitch.y > 3, 'the throw did not reach the ledge'); go(FITCH, 55); act(FITCH); assert(S.on.bowl1, 'bowl');
  go(DUNN, 48.6); until('lift', () => S.dunn.y > 3.2, null, 14); go(DUNN, 54, { limit: 12 });
  // blossoms over the ravine
  fight(1); both(64); go(FITCH, 65.3); act(FITCH); go(FITCH, 68.9); wait(.9); act(FITCH); if (solo) { go(DUNN, 77, { limit: 20 }); go(FITCH, 77.5, { limit: 20 }); } else until('blossoms', () => [steer(0, 78), steer(1, 77)].every(Boolean), null, 14);
  gloom(0);
  // boulder as a step
  go(DUNN, 96.0, { push: 1, limit: 20 }); go(DUNN, 95.2); go(DUNN, 100.5, { limit: 15 }); go(FITCH, 101); fight(2); both(133); cp(126);
  both(149, { limit: 60 }); fight(3); both(154); go(DUNN, 162, { limit: 12 }); go(FITCH, 162.5, { limit: 12 }); both(171); gloom(1); both(181);
  // the giant is looking: tuck in close, or stand behind stone
  if (solo) { lead(DUNN); heel(); }
  until('past the eye', () => S.bodies.every(b => b.x > 213), () => { const c = LEVEL.covers.find(c => c > S.fitch.x - 1), t = S.eye ? S.eye.t % EYE.look : 0, hide = c && c - S.fitch.x < 1.4 && t > EYE.drink - .9; const x = hide ? c : 215; if (solo) steer(S.lead, x); else { steer(0, x); steer(1, x); } }, 90);
  fight(4); both(233, { limit: 20 }); go(FITCH, 234); act(FITCH); assert(S.on.ferry, 'the ferry lamp');
  if (solo) { lead(DUNN); heel(); } until('casting off', () => S.boat.sail, () => { if (solo) steer(S.lead, 241); else { steer(0, 242); steer(1, 240); } }, 20);
  { const t0 = ticks, h0 = log.hurt || 0; until('the crossing', () => !S.boat.l && S.mode === 'play', () => { for (const p of inp) { p.x = 0; p.held = false; } if (S.mode !== 'play' || S.retry) return; scrap(); for (const i of solo ? [S.lead] : [0, 1]) { const b = S.bodies[i], m = !b.gone && mind(b); if (m) { Object.assign(inp[i], { x: m.x, jump: !!m.jump, held: !!m.hold, act: !!m.act, hit: !!m.hit && ticks % 4 === 0 }); if (m.turn && !b.act) b.face = m.turn; } } }, 200); T0.river = `river ${((ticks - t0) * DT).toFixed(0)}s hurt ${(log.hurt || 0) - h0}`; }
  both(546); go(DUNN, 550.8); if (solo && !S.fitch.wait) call(); if (Math.abs(S.fitch.x - 550) > 3) go(FITCH, 549.8); act(DUNN); assert(S.dunn.brace, 'brace'); wait(.8); go(FITCH, 557, { tol: .5 }); assert(S.on.lock, 'lock');
  both(558); go(DUNN, 564.4, { push: 1, limit: 12 }); assert(S.on.press, 'boulder on the plate ' + S.boulders[1].x);
  for (const i of [DUNN, FITCH]) { if (body(i).x > 572) continue; go(i, 568.4, { limit: 12 }); until('lift down', () => S.lifts[1].k === 0, null, 10); go(i, 571); until('lift up', () => body(i).y > 1.2, null, 12); go(i, 576 + i); }
  fight(5);   both(582.5); go(DUNN, 583.6); S.dunn.face = 1; if (solo) S.fitch.wait = true; if (Math.hypot(S.fitch.x - S.dunn.x) < 1.9) go(FITCH, 580.5); act(DUNN); wait(1); assert(S.cracks[0].broken, 'crack'); both(586.5, { limit: 20 }); gloom(2); both(591); go(FITCH, 592); act(FITCH); assert(S.on.gears);
  for (const i of [DUNN, FITCH]) { lead(i); until('over the wheels', () => { inp[i].x = 0; return ticks % 830 > 90 && steer(i, 617.5); }, () => { if (!solo) inp[1 - i].x = 0; }, 90); inp[i].x = 0; settle(); }
  fight(6); go(FITCH, 620, { tol: .4 }); go(DUNN, 625, { tol: .4 }); wait(.2); assert(S.on.twin, 'twin plates'); both(636);
  // run
  const t0 = ticks; if (solo) { lead(DUNN); heel(); }
  until('the chase', () => S.mode === 'plunge', () => {
    const m = S.hunt && S.hunt.mark, L = solo ? [S.lead] : [0, 1];
    for (const i of L) { const b = body(i); steer(i, 760); if (b.x > 738 && b.x < 752) inp[i].x = 1; if (m && b.x < m.x && m.x - b.x < 2.2 && b.ground && groundAt(b.x) > -50) inp[i].x = m.t > .2 ? 0 : 1; }
    if (S.fitch.x > 719 && S.fitch.x < 727 && !S.fitch.cool && S.blooms[2].open < 3) { if (solo) { if (S.lead) swap(); S.dunn.wait = false; } inp[0].act = true; }
    if (solo && S.fitch.x > 719 && S.lead === 0 && S.blooms[2].open > 3) { swap(); S.fitch.wait = false; }
  }, 240);
  const chase = (ticks - t0) * DT;
  until('landing', () => S.mode === 'play', null, 12); assert(S.cradle); until('carry her', () => S.mode === 'rekindle', () => { inp[1].x = 1; }, 40); until('rekindled', () => S.mode === 'play', () => { inp[1].x = 0; }, 12);
  fight(7); both(805, { limit: 60 }); until('it cries', () => S.boss && S.boss.state !== 'cry');
  // three locks: dodge, pin, throw, light
  until('the giant', () => S.mode === 'finale', () => {
    const B = S.boss, [n, b] = S.bodies; if (n.gone || b.gone) { inp[0].x = inp[1].x = 0; return; }
    if (B.state === 'watch' && S.foes.some(f => !f.dead && f.st !== 'rise')) return scrap();
    const want = i => { if (solo && S.lead !== i && !n.held) { swap(); } };
    if (B.state === 'watch' || B.state === 'recoil') { want(0); inp[1].x = 0; steer(0, LEVEL.arena.x - 7); if (!solo) steer(1, LEVEL.arena.x - 10); }
    else if (B.state === 'aim') { want(0); if (B.t > .55) steer(0, B.mark + 4); else inp[0].x = 0; inp[1].x = 0; }
    else if (B.state === 'down') { want(1); inp[0].x = 0; if (steer(1, B.mark - 1.4, { tol: .5 })) { b.face = 1; if (!b.cool) inp[1].act = true; } }
    else if (B.state === 'pinned') {
      if (n.held) { if (steer(1, B.cx - 2.6, { tol: .3 })) { b.face = 1; if (!b.cool) inp[1].act = true; } }
      else if (n.flung || !n.ground) { inp[0].x = 0; inp[0].held = true; if (n.vy < 5 && !n.cool) inp[0].act = true; }
      else if (Math.abs(n.x - b.x) < 1.3) { want(1); inp[0].x = 0; inp[1].x = 0; if (!b.cool && b.ground) inp[1].act = true; }
      else { want(0); steer(0, b.x + .3); }
    }
  }, 240);
  until('ending', () => log.end, () => { inp[0].x = inp[1].x = 0; }, 45); settle();
  return { minutes: +(ticks * DT / 60).toFixed(1), chase: +chase.toFixed(0), lights: `${S.motes}/${S.lights.length}`, lost: log.lost || 0, fights: Object.values(T0).join(' ') + ' s', hurt: log.hurt || 0, felled: log.felled || 0, foes: log.foedead, caught: log.caught || 0 };
}

// every checkpoint must be a safe place to come back to, including after closing the game
function checkpoints() {
  LEVEL.checkpoints.forEach((x, i) => { reset(false, i); for (let k = 0; k < 90; k++) step([{ x: 0 }, { x: 0 }]); for (const b of S.bodies) if (i) assert(!b.gone && (S.boat.sail ? Math.abs(b.x - S.boat.x) < 4.6 : Math.abs(b.x - x) < 2), `checkpoint ${x} is not safe for ${b.kind} (${b.x.toFixed(1)}, ${b.y.toFixed(1)})`); });
}
// at the lake: drinking is safe, the light is not, it never walks backwards, and it does not kill the same way twice running
function lake() {
  const cp = LEVEL.checkpoints.findIndex(x => x > 170), cover = () => LEVEL.covers.reduce((a, c) => Math.abs(c - S.fitch.x) < Math.abs(a - S.fitch.x) ? c : a), to = (b, x) => ({ x: Math.abs(x - b.x) > .3 ? Math.sign(x - b.x) : 0 });
  const walk = (policy, secs) => { reset(false, cp); S.mode = 'play'; S.won.fill(true); S.foes = []; const by = []; for (let t = 0; t < secs && !S.bodies.every(b => b.x > 213); t += DT) { const was = S.eye && S.eye.x; step(policy(S.eye)); if (S.eye && was != null) assert(S.eye.x >= was, 'the giant walked backwards'); for (const e of S.events) if (e.k === 'caught') { assert(S.eye.look, 'caught while its light was off'); by.push(e.by); } S.events.length = 0; } return { by, through: S.bodies.every(b => b.x > 213) }; };
  const wise = walk(e => { const k = e ? e.t % EYE.look : 0; return k > EYE.drink - .3 ? S.bodies.map(b => to(b, cover())) : [{ x: 1 }, { x: 1 }]; }, 40); assert(wise.through && !wise.by.length, 'running while it drinks and hiding from the light must work');
  for (const p of [() => [{ x: 1 }, { x: 1 }], () => [to(S.fitch, S.dunn.x + .9), { x: 1 }]]) assert(walk(p, 8).by.length, 'running through the light must not work'); const { by } = walk(() => [to(S.fitch, 186), to(S.dunn, 182)], 170); assert(by.length > 12 && new Set(by).size === 4 && by.every((k, i) => k !== by[i - 1]), 'kills repeat: ' + by);
}
// neither of them can win alone what was made for two
function together() {
  const { newFoe, strike } = require('./src/sim.js'); reset(false, 12); const h = newFoe('husk', 580, 573, 584), a = { by: 'fitch', dir: 1 }, b = { by: 'dunn', dir: 1 };
  for (let i = 0; i < 20; i++) strike(h, 1, a); assert(h.armor === 4 && h.hp === 8, 'light must not break stone'); strike(h, 1, b); strike(h, 1, b); strike(h, 2, { ...b, heavy: true }); assert(h.armor === 0 && h.open > 0, 'his blows open it');
  strike(h, 1, b); assert(h.hp === 7.5); strike(h, 1, a); assert(h.hp === 5.5, 'her light burns the core'); const g = newFoe('gloom', 580, 573, 584); strike(g, 1, a); strike(g, 1, b); assert(g.hp === 1, 'lit shadows break twice as fast');
}
// Clumsy hands: every teamwork spot, from random places, with badly timed presses. Each must be passed anyway.
function clumsy(runs = 40) {
  let seed = 1; const R = (a = 0, b = 1) => a + (b - a) * ((seed = seed * 16807 % 2147483647) / 2147483647), out = {};
  const spot = (name, limit, solo, on, xs, done, policy, prep) => {
    let ok = 0, worst = 0; const miss = [];
    for (let r = 0; r < runs; r++) {
      seed = 1000 * r + 77; reset(solo, 1); S.mode = 'play'; S.won.fill(true); S.foes = []; for (const k of on) S.on[k] = true;
      for (const g of S.gates) if (S.on[g.id]) g.open = 1; S.bodies.forEach((b, i) => { b.x = R(...xs[i]); b.y = groundAt(b.x) + .05; b.face = R() < .5 ? -1 : 1; }); prep && prep();
      const x0 = S.bodies.map(b => b.x.toFixed(1)), due = {}, every = (k, a, b) => S.t > (due[k] ??= S.t + R(0, b)) ? (due[k] = S.t + R(a, b), true) : false; let t = 0;
      while (!done() && t < limit) { const inp = [0, 1].map(() => ({ x: 0, jump: false, held: false, act: false, hit: false })); policy(inp, every, t); step(inp); S.events.length = 0; t += DT; }
      if (done()) { ok++; worst = Math.max(worst, t); } else miss.push(x0.join('/') + '>' + S.bodies.map(b => b.x.toFixed(1) + ',' + b.y.toFixed(1)).join('/'));
    }
    out[name] = `${ok}/${runs}  slowest ${worst.toFixed(1)}s ${miss.slice(0, 3).join('  ')}`; return ok === runs;
  };
  const to = (b, x, tol = .4) => Math.abs(x - b.x) > tol ? Math.sign(x - b.x) : 0, N = () => S.fitch, B = () => S.dunn, top = () => S.bodies.every(b => b.y > 3.2 && b.x > 47), all = [];
  const ledge = (mash, lean) => (p, ev) => { const n = N(), b = B();
    if (n.y > 3 && n.ground) { p[0].x = to(n, 55); p[0].act = ev('f', .3, 1); p[1].x = b.y > 3.2 ? 1 : to(b, 48.6, 1.1); if (b.on && b.y < 3.3) p[1].x = 0; p[1].act = mash && ev('d', .2, .8); }
    else { p[1].act = ev('d', .15, 1.1); p[1].x = b.carry ? lean : n.held ? 0 : to(b, n.x, 1.9); if (mash) p[0].act = ev('f', .2, .9); } };
  all.push(spot('ledge, calm', 25, false, [], [[41, 49.6], [41, 49.5]], top, ledge(false, 0)), spot('ledge, mashing, leaning right', 25, false, [], [[41, 49.6], [41, 49.5]], top, ledge(true, 1)), spot('ledge, leaning left', 40, false, [], [[45, 49.6], [45, 49.5]], top, ledge(true, -1)));
  all.push(spot('ledge, thrown with the fight button', 25, false, [], [[41, 49.6], [41, 49.5]], top, (p, ev, t) => { ledge(false, 0)(p, ev, t); if (B().carry) { p[1].hit = p[1].act; p[1].act = false; } }));
  all.push(spot('ledge, alone', 30, true, [], [[43, 49], [43, 49]], top, (p, ev) => { const n = N(), b = B(); if (S.lead) { p[1].act = ev('d', .15, 1); p[1].x = b.carry ? 0 : to(b, n.x, 1.9); } else { p[0].x = to(n, 55); p[0].act = n.y > 3 && ev('f', .3, 1); } }));
  all.push(spot('thorn wall, carrying her', 12, false, [], [[8, 11], [8, 11]], () => !!S.fight, p => { p[1].x = 1; }, () => { S.won[0] = false; B().carry = N().held = true; N().heldT = 9; }));
  all.push(spot('thorn wall, friend left behind', 12, false, [], [[8, 12], [22, 26]], () => !!S.fight, p => { p[1].x = 1; }, () => { S.won[0] = false; }));
  all.push(spot('heavy gate, only walking', 15, false, ['bowl1'], [[545, 551], [545, 551]], () => S.on.lock, p => { p[0].x = p[1].x = 1; }));
  all.push(spot('heavy gate, mashing', 25, false, ['bowl1'], [[545, 551], [545, 551]], () => S.on.lock, (p, ev) => { p[0].x = 1; p[1].x = N().held ? -1 : 1; p[1].act = ev('d', .2, .9); }));
  all.push(spot('boulder, from either side', 30, false, ['bowl1', 'lock'], [[555, 557], [555, 564]], () => S.on.press, (p, ev, t) => { const b = B(), o = S.boulders[1]; if (!t) b.back = b.x > o.x; if (b.x < o.x - 1.4) b.back = false; p[1].x = b.back ? -1 : 1; if (b.back) { p[1].jump = ev('j', .3, .7); p[1].held = true; } }));
  all.push(spot('second lift, both', 30, false, ['bowl1', 'lock', 'press'], [[567, 572], [567, 572]], () => S.bodies.every(b => b.y > 1.2), p => { S.bodies.forEach((b, i) => p[i].x = b.y > 1.2 ? 1 : b.on ? 0 : to(b, 571, 1)); }, () => { S.boulders[1].x = 566; }));
  all.push(spot('cracked wall, any button', 15, false, ['bowl1', 'lock', 'press'], [[579, 583], [579, 583.5]], () => S.cracks[0].broken, (p, ev) => { p[0].x = 1; p[1].x = 1; if (R() < .5) p[1].act = ev('d', .2, .9); else p[1].hit = ev('h', .2, .9); }));
  all.push(spot('twin plates', 15, false, ['bowl1', 'lock', 'press', 'gears'], [[617, 627], [617, 627]], () => S.on.twin, p => { const [a, b] = N().x < B().x ? [0, 1] : [1, 0]; p[a].x = to(S.bodies[a], 620, .8); p[b].x = to(S.bodies[b], 625, .8); }));
  return [all.every(Boolean), out];
}
const only = process.argv.find(a => /^(2p|solo|team|net)$/.test(a));
checkpoints(); lake(); together(); const [good, spots] = clumsy(); if (V || !good) console.log(spots); assert(good, 'a teamwork spot can still stop someone'); console.log('checkpoints and teamwork ok');
if (!only || only === '2p') console.log('two players', play(false));
if (!only || only === 'solo') console.log('alone', play(true));
if (!only || only === 'net') for (const g of [FITCH, DUNN]) { const a = process.argv, line = online(a.includes('-ms') ? +a[a.indexOf('-ms') + 1] : 60, g); if (a.includes('-g') && +a[a.indexOf('-g') + 1] !== g) continue; console.log('two computers, guest is ' + (g ? 'Dunn' : 'Fitch'), play(false, line), line.report()); }
