// The rules: movement, puzzles, the giant's behaviour. No drawing or sound, so test.js can run it headless.
// Yuno: small thief, high jump, umbrella to glide and to stab; the stolen heart on her back wakes machines and stuns.
// Asta: huge thief, pushes, slams, braces gates, fights with his fists, throws Yuno.
if (typeof require !== 'undefined' && typeof LEVEL === 'undefined') Object.assign(globalThis, { LEVEL: require('./level.js'), TALE: require('./tale.js') });

const DT = 1 / 60, GRAV = 27;
const BODY = {
  fitch: { hw: .24, h: 1.05, run: 6.7, jump: 11.4, air: 34 },
  dunn: { hw: .42, h: 1.8, run: 6.2, jump: 10.2, air: 26 },
};
const CLIMB = .42;      // seconds from hanging on an edge to standing on it
const S = {}, HOLD = 1.66, LIFT = .26;      // how high he holds her, and how long the lift takes
const emit = (k, x, y, more) => S.events.push({ k, x, y, ...more });
const near = (a, b, r) => Math.abs(a.x - b.x) < r;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// the deck counts as ground wherever the boat is
function groundAt(x) { const B = S.boat; return B && Math.abs(x - B.x) < B.l ? B.y : landAt(x); }
function landAt(x) {
  for (const s of LEVEL.spans) if (x >= s[0][0] && x <= s[s.length - 1][0]) {
    let i = 1; while (s[i][0] < x) i++;
    const [x0, y0] = s[i - 1], [x1, y1] = s[i];
    return y0 + (y1 - y0) * (x - x0) / (x1 - x0 || 1);
  }
  return -Infinity;
}
const newBody = (kind, x) => ({ kind, x, y: groundAt(x), vx: 0, vy: 0, face: 1, ground: true, on: null, coyote: 0, buffer: 0, cool: 0, act: '', actT: 0, glide: false, push: 0, brace: null, held: false, gone: 0, inv: 0, wait: false, max: kind === 'fitch' ? 4 : 5, hp: kind === 'fitch' ? 4 : 5, want: 0, dash: 0, dcool: 0, aired: 0, combo: -1, combT: 0, think: 0, chg: 0, pw: 0, titan: 0, star: 0, web: 0, eat: 0, fin: 0, swim: false, climb: 0, y0: 0, ...BODY[kind] });

// What they learn on the way: who, after which fight (LEVEL.fights), the button, and what to do with it
const SKILLS = [
  { id: 'leap', who: 0, won: 8, name: 'Second wind', key: 'j', how: 'jump again in the air' },
  { id: 'crash', who: 1, won: 9, name: 'Rockfall', key: 'a', how: 'in the air, to come down like a boulder' },
  { id: 'flash', who: 0, won: 10, name: 'Flash step', key: 'h', how: 'just as a blow lands: time slows' },
  { id: 'answer', who: 1, won: 11, name: 'Iron answer', key: 'h', how: 'just as a blow lands: send it back' },
  { id: 'ember', who: 1, won: 2, name: 'Stoker’s fire', key: 'h', how: 'three times: the third blow burns' },
  { id: 'draw', who: 0, won: 4, name: 'Breath of the Maw', key: 'a', how: 'her light now pulls machines in' },
  { id: 'silk', who: 0, won: 6, name: 'Weaver’s silk', key: 'h', how: 'hold, let go: the umbrella ties them up' },
  { id: 'scythe', who: 1, won: 12, name: 'Reaper’s edge', key: 'h', how: 'three times: the third blow throws a blade' },
], can = id => S.won[SKILLS.find(k => k.id === id).won];
const stout = () => { for (const b of S.bodies) b.max = (b.kind === 'fitch' ? 4 : 5) + Math.floor(S.motes / 25); };      // every 25 coins, a heart for each of them

const LISTS0 = ['lifts', 'bowls', 'buttons', 'gates', 'cracks', 'boulders', 'blooms', 'lilies', 'bouncers', 'planks', 'pads', 'pends', 'thorns', 'bells', 'props', 'movers', 'rings', 'slabs'];
function reset(solo = false, cp = 0) {
  Object.assign(S, { t: 0, solo, lead: 1, events: [], cp, motes: 0, on: {}, frozen: 0, mode: 'play', modeT: 0, fin: null, scene: null, chat: null, view: null, pip: null, title: '', black: 0, press: false, hold: false, skip: 0, disc: null, quakes: [], retry: 0, hidden: false, trail: [], eye: null, hunt: null, run: null, ran: LEVEL.checkpoints[cp] > CHASE.at, slid: LEVEL.checkpoints[cp] > SLIDE.at, boss: null, flash: 0, calm: 1, cradle: false, tier: undefined, met: undefined, slow: 0, chain: 0, chainT: -9, flood: null, apart: 0 });
  for (const k of LISTS0) S[k] = LEVEL[k].map(o => ({ ...o }));
  S.pads.forEach((p, i) => Object.assign(p, { w: 2.5, k: i % 2, to: i % 2, top: 0 })); for (const o of S.thorns) o.open = 0; for (const o of S.bells) o.t = 0;
  S.drift = LEVEL.river.drift.map(([x, k]) => ({ x, k, done: false })); moor(LEVEL.checkpoints[cp]);
  for (const l of S.lifts) { l.w = 2.8; l.t = 0; l.drive = 0; l.k = 0; placeLift(l); l.dx = l.dy = 0; }
  for (const b of S.boulders) { b.vy = 0; b.x0 = b.x; b.hw = .92; b.h = 1.65; }
  for (const b of S.blooms) { b.open = 0; b.w = 2.5; b.top = b.y + .25; }
  for (const l of S.lilies) { l.sink = 0; l.w = 2; l.top = l.y; }
  for (const p of S.planks) { p.w = 2.02; p.top = p.y; p.fall = 0; p.vy = 0; }
  for (const g of S.gates) g.open = 0; for (const m of S.movers) { m.x = m.x0; m.dx = m.dy = 0; } for (const r of S.rings) r.t = 0;
  S.lights = LEVEL.motes.map(([x, y]) => ({ x, y, got: x < LEVEL.checkpoints[cp] - 2 }));
  S.motes = S.lights.filter(l => l.got).length;
  const x0 = LEVEL.checkpoints[cp]; S.fitch = newBody('fitch', x0 + .9); S.dunn = newBody('dunn', x0 - .5); S.bodies = [S.fitch, S.dunn];
  stout(); for (const b of S.bodies) b.hp = b.max;
  // whatever lies behind the checkpoint is already solved
  const cx = LEVEL.checkpoints[cp]; S.fight = null; S.bolts = []; S.kills = 0; S.rnd = 7; S.won = LEVEL.fights.map(f => cx > f.from + 3);
  S.foes = LEVEL.glooms.map(g => ({ ...newFoe('gloom', g.x, g.a, g.b), home: true, st: 'prowl' }));
  S.folk = TALE.folk.map(f => ({ id: f.id, x: f.x, y: groundAt(f.x), dir: f.dir, pose: null, to: null }));
  S.told = Object.fromEntries([...TALE.starts, ...TALE.chats].map((c, i) => [i, c.at < cx - 1 || c.till < cx])); S.seek = cx > -470 ? 4 : 0; S.stolen = cx > 0; if (S.seek) S.on.seek = true;
  if (cp) for (const g of S.gates) if (g.x < cx) { S.on[g.id] = true; g.open = 1; } for (const o of [...S.pends, ...S.props]) if (o.x < cx - 6) o.done = true; if (cx > -360 && cx < 0) S.on.dark = true; if (cx > -240) S.on[S.stolen ? 'tockoff' : 'tockwith'] = true; if (S.stolen) cast('tock').x = 9.4; else if (S.on.tockwith) cast('tock').x = cx - 2; if (cx > -372) S.on.leave0 = true; if (cx > -372 && cx < -364) S.on.dark = S.on.night = true; if (cx > -408 && cx < -372) cast('nan').x = -403;
  if (cp) for (const o of [...S.bowls, ...S.buttons]) if (o.x < cx - 1.5) { S.on[o.id] = true; if (o.keep !== undefined || o.id !== 'press') o.done = true; }
  if (S.on.twinA && S.on.twinB) S.on.twin = true;
  for (const c of S.cracks) if (c.x < cx) c.broken = true;
  if (cx > 98) S.boulders[0].x = 96.6;
  if (cx > 566) { S.boulders[1].x = 566; }
  for (const b of S.boulders) b.y = groundAt(b.x);
  S.woke = cx > LEVEL.rekindle; S.cradle = cx > LEVEL.fall && !S.woke;
  placeAt(cx); if (!cp) play('before');
}
function placeAt(x) {
  S.dunn.x = x - .5; S.fitch.x = x + .9;
  for (const b of S.bodies) Object.assign(b, { y: Math.max(groundAt(b.x), groundAt(x)), vx: 0, vy: 0, gone: 0, inv: 1, act: '', actT: 0, brace: null, held: false, carry: false, path: null, dash: 0, comet: false, fell: null, ground: true, glide: false, on: null });
  S.fitch.held = S.cradle; S.scene = S.chat = S.view = S.pip = null; S.title = ''; S.disc = null; S.quakes = []; for (const b of S.bodies) Object.assign(b, { pose: null, walkTo: null, chg: 0, titan: 0, star: 0, web: 0, eat: 0, fin: 0, swim: false, climb: 0, crash: false, hop: 0 });
  S.slow = 0; S.trail = []; S.fitch.safe = S.dunn.safe = null;
}
function retry() {     // both lost, or caught: the world breathes in and returns you to the last safe place
  const cx = LEVEL.checkpoints[S.cp];
  if (S.run) return startRun(S.run.mark);
  S.hunt = S.eye = S.flood = null; moor(cx);
  for (const p of S.planks) if (p.x > cx) { p.top = p.y; p.fall = 0; p.vy = 0; }
  for (const l of S.lilies) l.sink = 0;
  S.fight = null; S.bolts = []; S.foes = S.foes.filter(f => f.home); for (const b of S.bodies) b.hp = b.max;
  if (S.boss) { S.boss.state = 'watch'; S.boss.t = -1; }
  placeAt(cx); S.retry = 0; emit('return', cx, groundAt(cx));
}

// ---- things you can stand on: [left, right, top, owner]
function platforms(b) {
  const out = [];
  for (const l of LEVEL.ledges) if (!l.id || S.on[l.id]) out.push([l.x - l.w / 2, l.x + l.w / 2, l.y, true]);
  for (const m of S.movers) out.push([m.x - m.w / 2, m.x + m.w / 2, m.y, m]);
  for (const o of S.slabs) if (!o.broken) out.push([o.x - o.w / 2, o.x + o.w / 2, o.y, true]);
  for (const p of S.pads) out.push([p.x - p.w / 2, p.x + p.w / 2, p.top, p]);
  for (const l of S.lifts) out.push([l.x - l.w / 2, l.x + l.w / 2, l.y, l]);
  for (const o of S.boulders) if (o !== b) out.push([o.x - o.hw, o.x + o.hw, o.y + o.h, o]);
  for (const o of S.blooms) if (o.open > .25) out.push([o.x - o.w / 2, o.x + o.w / 2, o.top, o]);
  for (const o of S.lilies) out.push([o.x - o.w / 2, o.x + o.w / 2, o.top, o]);
  for (const o of S.planks) if (!o.vy) out.push([o.x - o.w / 2, o.x + o.w / 2, o.top, o]);
  return out;
}
const walls = () => [...S.gates.filter(g => g.open < .75).map(g => [g.x - .25, g.x + .25, g.y + g.open * 3.2, g.y + 30, g]), ...S.cracks.filter(c => !c.broken).map(c => [c.x - .8, c.x + .8, c.y, c.y + 14, c])];

const draught = b => LEVEL.winds.find(w => (!w.id || S.on[w.id]) && Math.abs(b.x - w.x) < w.w / 2 && b.y > w.y0 && b.y < w.y1);
function placeLift(l) {
  const ox = l.x, oy = l.y;
  if (l.rot) { const a = l.a + l.drive * .62 * l.rot; l.x = l.cx + Math.cos(a) * l.r; l.y = l.cy + Math.sin(a) * l.r; }
  else l.y = l.y0 + (l.y1 - l.y0) * l.k * l.k * (3 - 2 * l.k);
  l.dx = l.x - ox || 0; l.dy = l.y - oy || 0;
}

function moveBody(b, ix, jump, jumpHeld) {
  for (const k of ['coyote', 'buffer', 'cool', 'inv', 'want', 'dcool', 'combT', 'web', 'fin']) b[k] = Math.max(0, b[k] - DT);
  if (b.actT > 0 && (b.actT -= DT) <= 0) b.act = '';
  if (b.on && b.on.dx !== undefined) { b.x += b.on.dx; b.y += b.on.dy; }
  if (b.climb > 0) {      // hands on the edge: up and over
    const k = Math.min(1, (b.climb += DT) / CLIMB), u = smoothK(k / .7), w = smoothK((k - .4) / .6); b.x = b.cx - b.face * (b.hw + .12) * (1 - 2 * w); b.y = b.cy - b.h * .92 * (1 - u); b.vx = b.vy = 0; b.ground = false; b.buffer = 0; if (jump) b.buffer = .13;
    if (k >= 1 || b.act === 'hurt' || b.gone) { b.climb = 0; if (k >= 1) { b.y = b.cy; b.ground = true; b.coyote = .1; b.on = null; b.vx = b.face * (ix ? 3 : 0); } } return;
  }
  if (b.web > 0) { jump = false; const m = S.bodies.find(o => o !== b); if (!m.gone && !m.eat && Math.hypot(m.x - b.x, m.y - b.y) < 1.5) b.web = Math.max(0, b.web - DT * 5); if (!b.web) emit('freed', b.x, b.y + .6, { who: b.kind }); }      // a friend's hands are the quickest way out
  if (jump) b.buffer = .13;
  if (jump && b.kind === 'fitch' && can('leap') && !b.ground && !b.coyote && !b.hop && !b.held && !b.swim && !(b.dash > 0) && !draught(b) && !S.cradle && !S.disc && !(b.star > 0) && b.act !== 'hurt') { b.hop = 1; b.vy = 7.2; b.buffer = 0; b.comet = false; if (ix) b.vx = ix * b.run * 1.25; emit('hop', b.x, b.y, { who: b.kind }); }
  if (b.crash) { b.vy = Math.min(b.vy, -21); b.vx *= .8; ix = 0; if (b.act === 'hurt' || b.swim) b.crash = false; }
  const rooted = b.act === 'slam' || b.brace || b.act === 'wake', dashing = b.dash > 0;
  if (rooted || dashing || b.act === 'hurt') ix = 0;
  if (ix) b.face = Math.sign(ix);
  const slow = b.held ? 0 : b.web > 0 ? .22 : S.cradle ? .3 : b.act === 'punch' && b.ground ? .12 : b.carry ? .75 : b.chg > .3 ? .45 : 1, want = b.comet && !dashing && ix * b.toss >= 0 && b.toss ? Math.sign(b.toss) * Math.max(Math.abs(b.toss), ix ? b.run : 0) : ix * b.run * slow;   // thrown, she flies on until she lands or steers
  const acc = b.act === 'punch' || b.act === 'hurt' ? 16 : b.ground ? 48 : b.air; b.vx += clamp(want - b.vx, -acc * DT, acc * DT);
  if (b.buffer > 0 && b.coyote > 0 && !rooted && !S.cradle && !b.carry) { b.vy = b.jump + (S.boat.sail ? Math.max(0, S.boat.vy) : 0); b.coyote = b.buffer = 0; b.ground = false; b.on = null; emit('jump', b.x, b.y, { who: b.kind }); }
  if (!jumpHeld && b.vy > 4 && !b.flung) b.vy -= 60 * DT;
  b.glide = b.kind === 'fitch' && !S.disc && !b.ground && jumpHeld && (b.vy < 1.2 || !!draught(b));
  const deep = S.mode === 'play' && !S.boat.sail && b.x > LEVEL.water.from && b.x < 221 && !(landAt(b.x) > LEVEL.water.y - .5), top0 = LEVEL.water.y - (b.kind === 'fitch' ? .36 : .6), sea = deep && !b.held && b.y < top0 + .12 && b.vy < 3;
  if (sea !== b.swim) { b.swim = sea; if (sea || b.vy > 2) emit('plop', b.x, LEVEL.water.y, { who: b.kind, hard: -b.vy }); if (sea) { b.comet = b.flung = false; b.dash = 0; } }
  if (sea) { b.coyote = .1; b.glide = false; b.vy += (clamp((top0 - b.y) * 7, -3, 4.5) - b.vy) * Math.min(1, 9 * DT); b.vx = clamp(b.vx, -b.run * .55, b.run * .55); } else b.vy -= GRAV * DT;
  if (b.glide) { const W = draught(b); b.vy = W ? Math.min(W.v, b.vy + 75 * DT) : Math.max(b.vy, -1.75); }
  if (b.vy < 0) b.flung = false;
  b.vy = Math.max(b.vy, -24); if (b.star > 0) { b.vx = 0; b.vy = b.star > 1.9 ? 6 : 0; }
  if (dashing) { b.glide = false; b.vx = b.ddx; b.vy = b.ddy; if ((b.dash -= DT) <= 0) { b.dash = 0; b.vx = Math.sign(b.ddx) * b.run * .8; b.vy = b.pop ? 6 : clamp(b.ddy, -2, 2); b.flung = b.pop; b.pop = false; } }

  // sideways: ledges, walls, boulders
  const px = b.x; b.x += b.vx * DT; b.push = 0;
  const dir = Math.sign(b.vx);
  if (dir) {
    const ex = b.x + dir * b.hw;
    if (groundAt(ex) > b.y + .5) { b.x = px; b.vx = 0; }
    for (const [l, r, lo, hi, w] of walls()) if (b.x + b.hw > l && b.x - b.hw < r && b.y < hi && b.y + b.h > lo) { b.x = px <= (l + r) / 2 ? l - b.hw : r + b.hw; b.vx = 0; b.wall = w; }
    for (const o of S.boulders) if (Math.abs(b.x - o.x) < b.hw + o.hw && b.y < o.y + o.h - .25 && b.y + b.h > o.y) {
      const side = Math.sign(o.x - px) || 1;
      if (b.kind === 'dunn' && b.ground && ix && Math.sign(ix) === side) {
        const nx = clamp(o.x + side * 3 * DT, o.x0 - .8, o.to), edge = groundAt(nx + side * o.hw);      // it stays on its own stretch, so it can never be lost
        if (nx !== o.x && o.x < o.to && !(edge > o.y + .4)) { o.x = nx; b.push = 1; }
      }
      b.x = o.x - side * (b.hw + o.hw); b.vx = b.push ? side * 3 : 0;
    }
  }
  b.x = Math.max(S.stolen ? -6 : LEVEL.spans[0][0][0] + 3, b.x);

  // down: the highest footing between where we were and where we would be
  const py = b.y, was = b.ground; b.y += b.vy * DT; b.ground = false;
  let top = -Infinity, owner = null;
  for (const e of [0, -b.hw * .7, b.hw * .7]) { const g = groundAt(b.x + e); if (g <= py + .5 && g > top) top = g; }
  for (const [l, r, y, o] of platforms()) if (b.x + b.hw * .6 > l && b.x - b.hw * .6 < r && y <= py + .3 && y > top) { top = y; owner = o; }
  const stick = was && b.vy <= 0 ? .4 : 0;
  if (b.vy <= 0 && b.y <= top + stick) {
    if (!was && b.vy < -5) emit('land', b.x, top, { who: b.kind, hard: -b.vy }); if (!was && b.vy < -3 && b.kind === 'dunn' && owner && owner.to === 0) tip(owner);
    b.y0 = top; b.y = top; if (!(b.dash > 0)) { b.vy = 0; b.comet = false; } b.ground = true; b.aired = b.hop = 0; b.on = owner; b.coyote = .1; if (b.crash) crashLands(b);
    if (!owner && !S.boat.sail && groundAt(b.x - 1.2) > top - 1 && groundAt(b.x + 1.2) > top - 1 && !S.foes.some(g => !g.dead && near(g, b, 3))) b.safe = { x: b.x };
  } else if (was) b.on = null;
  if (b.ground) for (const o of S.bouncers) if (near(b, o, 1) && Math.abs(b.y - groundAt(o.x)) < .3) { b.vy = 17.6; b.ground = false; b.coyote = 0; b.flung = true; o.squash = 1; emit('bounce', o.x, o.y); }

  if (!b.ground && ix && b.vy < 1.5 && !b.held && !b.carry && !(b.dash > 0) && !b.act && !(b.star > 0) && !(b.web > 0) && S.mode === 'play' && !S.boat.sail) {      // a jump that falls just short: catch the edge
    const e = b.x + ix * (b.hw + .3), fits = y => y > b.y + .35 && y < b.y + b.h + (b.swim ? .4 : 0) && (b.comet || b.swim || y <= b.y0 + b.jump * b.jump / 2 / GRAV + .2); let lip = null, g = groundAt(e); if (fits(g) && groundAt(b.x) < g - .5) { let x = e; while (x * ix > b.x * ix && groundAt(x - ix * .05) >= g - .3) x -= ix * .05; lip = [x, groundAt(x + ix * .3)]; }
    else for (const [l, r, y, o] of platforms()) if (o === true && fits(y)) { const x = ix > 0 ? l : r; if ((x - b.x) * ix > -.1 && (e - x) * ix > 0) lip = [x, y]; }
    if (lip && !walls().some(([l, r, lo, hi]) => lip[0] + ix * .8 > l && lip[0] + ix * .8 < r && lip[1] < hi && lip[1] + 1 > lo)) { Object.assign(b, { climb: DT, cx: lip[0], cy: lip[1], face: Math.sign(ix), glide: false, comet: false, vx: 0, vy: 0, y0: lip[1] }); emit('grab', lip[0], lip[1], { who: b.kind }); return; }
  }
  const drown = LEVEL.water.from < b.x && b.x < LEVEL.water.to && b.y < LEVEL.water.y - .5 && b.y > -3 && b.x > LEVEL.river.from;
  if ((drown || b.y < lowest(b.x)) && !b.gone && S.mode === 'play') lose(b, drown ? 'splash' : 'fell');
}
// the beam: his weight comes down on one end, and whoever is on the other goes up
function tip(p) {
  const i = S.pads.indexOf(p), q = S.pads[i ^ 1]; if (!q || p.to) return; p.to = 1; q.to = 0; emit('tip', q.x, q.y);
  for (const b of S.bodies) if (b.on === q && !b.held && !b.gone) { b.on = null; b.vy = b.kind === 'fitch' ? 19 : 12; b.ground = false; b.coyote = 0; b.flung = true; emit('flung', b.x, b.y, { who: b.kind }); if (S.solo && b === S.fitch) { S.lead = 0; S.trail = []; S.dunn.wait = false; b.wait = false; } }
}
function lowest(x) { return (x > 752 ? -22 : x > 630 ? -4 : x > 538 ? -12 : -6); }

// nobody dies: a lost friend becomes a wisp and drifts back to the other
// how the giant finishes someone it has caught: any of these, but never the same one twice running
const KILLS = ['claw', 'plasma', 'stomp', 'fling'], ending = () => KILLS[S.kill = ((S.kill || 0) + 1 + Math.floor(chance() * 3)) % 4];
function lose(b, how) { b.crash = false;
  if (b.inv > 0 && how === 'touch') return;
  if (how === 'felled') { b.fell = { x: b.x, y: b.y, help: 0 }; } else b.fell = null;
  b.gone = how === 'felled' ? 9 : 2; b.dash = 0; b.comet = false; b.held = false; b.vx = b.vy = 0; b.brace = null; b.carry = false; emit('lost', b.x, b.y, how === 'peck' ? { who: b.kind, how, by: ending() } : { who: b.kind, how });
  const mate = b === S.fitch ? S.dunn : S.fitch; mate.carry = false;
  if (mate.gone > 0 || S.hunt && !S.fight) S.retry = S.retry || 2.3;
}
const sealed = (a, b) => LEVEL.seals.some(([x, id]) => (a.x < x) !== (b.x < x) && !(id === 'crack' ? S.cracks[0].broken : S.on[id]));
function comeBack(b) {
  b.hp = b.max; if (b.fell) { Object.assign(b, { x: b.fell.x, y: groundAt(b.fell.x) > -50 ? groundAt(b.fell.x) : b.fell.y, vx: 0, vy: 0, gone: 0, inv: 1.8, fell: null, on: null }); return emit('back', b.x, b.y, { who: b.kind }); }
  const mate = b === S.fitch ? S.dunn : S.fitch, safe = mate.ground && !mate.gone && !sealed(b.safe || b, mate) ? mate : null;
  if (S.flood && !S.on.shaft && !safe) { b.gone = .2; return; }      // not back into the boiling water
  if (safe) Object.assign(b, { x: safe.x - safe.face * (safe.on ? .2 : .8), y: safe.y + .1 }); else { const cx = b.safe ? b.safe.x : LEVEL.checkpoints[S.cp]; Object.assign(b, { x: cx, y: groundAt(cx) }); }
  if (!(groundAt(b.x) > -50) && safe) b.x = safe.x;
  Object.assign(b, { vx: 0, vy: 0, gone: 0, inv: 1.6, ground: false, on: null }); emit('back', b.x, b.y, { who: b.kind });
}

// ---- what the one action button does
// Both return false when the press came a moment too early; step() keeps it and tries again.
function fitchActs(n) {
  if (n.held || n.cool) return false;
  n.cool = .85; n.act = 'pulse'; n.actT = .55; emit('pulse', n.x, n.y + .7);
  const R = 5.6, hit = (o, dy = 0) => Math.hypot(o.x - n.x, (o.y + dy) - n.y - .6) < R;
  for (const b of S.blooms) if (hit(b)) { if (!b.open) emit('bloom', b.x, b.y); b.open = 9; }
  for (const o of S.drift) if (!o.done && /lamp|thorns/.test(o.k) && Math.abs(o.x - n.x) < 6.2) { o.done = true; emit(o.k === 'lamp' ? 'lampon' : 'burn', o.x, LEVEL.river.deck + 1); if (o.k === 'lamp') mend(); }
  for (const o of S.thorns) if (Math.abs(o.x - n.x) < R + o.w / 2) { if (!o.open) emit('shrink', o.x, groundAt(o.x)); o.open = 5; }
  for (const o of S.props) if (o.k === 'chime' && Math.abs(o.x - n.x) < R) emit('chime', o.x, groundAt(o.x) + 3, { n: Math.abs(Math.round(o.x)) });
  for (const b of S.bowls) if (!b.done && hit(b, 1) && (!b.need || S.on[b.need])) { b.done = true; S.on[b.id] = true; emit('bowl', b.x, b.y + 1.4); }
  for (const f of S.foes) if (!f.dead && hit(f, .4)) { f.lit = 3; if (f.k in CHIEF) { choke(f); continue; } if (!f.numb) { f.stun = f.armor ? .9 : f.home ? 4 : 2; f.numb = 5; f.vx = 0; f.st = 'prowl'; f.t = 0; emit('stun', f.x, f.y); } }
  if (can('draw')) for (const o of S.foes) if (!o.dead && !o.armor && !(o.k in CHIEF) && !/claw|pike/.test(o.k) && Math.abs(o.x - n.x) < 9 && Math.abs(o.y - n.y) < 5) { o.vx = clamp((n.x - o.x) * 6 * (1 - 1.2 / Math.max(1.2, Math.abs(o.x - n.x))), -34, 34); o.stun = Math.max(o.stun, .7); }
  for (const b of S.bodies) if (b.web > 0 && hit(b)) { b.web = 0; emit('freed', b.x, b.y + .6, { who: b.kind }); }
  const b = S.dunn; if (!b.gone && b.hp < b.max && S.t > (n.mend || 0) && Math.hypot(b.x - n.x, b.y - n.y) < 2.4) { b.hp++; n.mend = S.t + 5; emit('heal', b.x, b.y + 1, { who: 'dunn' }); }   // close by, her light mends him
  const B = S.boss;
  if (B && B.state === 'pinned' && Math.hypot(B.cx - n.x, B.chest - n.y - .6) < 2.6) {
    B.locks--; B.state = B.locks ? 'recoil' : 'open'; B.t = 0;
    if (B.locks) for (const k of [.12, .88]) S.foes.push(newFoe('gloom', LEVEL.arena.from + k * 32, LEVEL.arena.from, LEVEL.arena.to)); else for (const f of S.foes) if (!f.dead) { f.dead = true; emit('foedead', f.x, f.y + .4, { kind: f.k }); } emit('lock', B.cx, B.chest, { left: B.locks });
  }
}
const atCrack = (b, r = 3) => S.cracks.some(c => !c.broken && Math.abs(c.x - b.x) < r && Math.abs(c.y - b.y) < 2), gateBy = (b, r) => S.gates.find(g => g.brace && !S.on[g.id] && b.x < g.x && g.x - b.x < r && Math.abs(g.y - b.y) < 2);
function letGo(vx, vy, more) { const b = S.dunn, n = S.fitch; b.carry = n.held = false; Object.assign(n, { vx, vy, ground: false, coyote: 0, on: null, toss: 0, comet: false, struck: [], inv: Math.max(n.inv, .3), ...more }); }
function grab(b, g) { if (b.carry) letGo(-2.5, 4); Object.assign(b, { brace: g, face: 1, lean: 0, braceT: S.t }); emit('brace', g.x, g.y); }
function dunnActs(b) {
  const n = S.fitch, B = S.boss;
  if (b.brace) { if (S.t - b.braceT > .5) b.brace = null; return; }
  const g = gateBy(b, 1.9); if (g && b.ground) return grab(b, g);
  if (b.carry && atCrack(b)) letGo(-b.face * 2.5, 4);
  if (b.carry) {
    if (n.heldT < LIFT) return false; if (nearest(b, 11, f => f.st === 'last')) return dunnStrikes(b, 0);
    let vx = 0, vy = 14.6, y0 = b.y + HOLD; const ledge = b.x > 38 && b.x < 50; if (ledge && !S.on.bowl1) b.face = 1;
    if (B && B.state === 'pinned') { vy = 15; vx = clamp((B.cx - b.x) / .52, -8, 8); b.face = Math.sign(vx) || b.face; }      // straight up to its chest
    else if (ledge && b.face > 0) vx = clamp((51.7 - b.x) / ((vy + Math.sqrt(vy * vy - 2 * GRAV * (3.5 - y0))) / GRAV), 4, 13);      // from anywhere below, up onto the ledge
    else vx = b.face * n.run;
    b.act = 'throw'; b.actT = .4; b.cool = .4; letGo(vx, vy, { x: b.x, y: y0, toss: vx, flung: true, comet: true, face: b.face });
    if (S.solo) { S.lead = 0; S.trail = []; b.wait = false; }
    return emit('throw', b.x, b.y + 2);
  }
  if (!b.ground && !b.cool && can('crash') && !b.crash && !b.climb && !b.swim && !(b.web > 0) && b.act !== 'hurt' && b.y - groundAt(b.x) > .7) { b.crash = b.y + 100; b.act = ''; b.cool = .3; return emit('plummet', b.x, b.y + 1); }
  if (b.cool || !b.ground) return false;
  if (!n.gone && !n.eat && !n.held && Math.abs(n.x - b.x) < 2.3 && Math.abs(n.y - b.y) < 1.7 && !atCrack(b) && !rockAhead() && !S.foes.some(g => !g.dead && g.stun && near(b, g, 2.4))) {
    b.carry = n.held = true; Object.assign(n, { vx: 0, vy: 0, dash: 0, act: '', path: null, on: null, glide: false, heldT: 0, fx: n.x - b.x, fy: n.y - b.y }); b.cool = .1; return emit('lift', b.x, b.y + 1.6);
  }
  b.act = 'slam'; b.actT = .7; b.cool = .75; b.hit = .3;
}
// she rides exactly where his hands are, on the same tick he moves
function carryAlong() {
  const n = S.fitch, c = S.dunn; if (!n.held) return; n.heldT = (n.heldT ?? 9) + DT; const k = S.cradle ? 1 : clamp(n.heldT / LIFT, 0, 1), e = k * k * (3 - 2 * k), mix = (a, b) => (a || 0) * (1 - e) + b * e;
  n.x = c.x + mix(n.fx, c.face * (S.cradle ? .45 : 0)); n.y = c.y + mix(n.fy, S.cradle ? .8 : HOLD); n.face = c.face; n.ground = false;
}
function knock(x, y, r) {      // whatever is within reach of a blow: pots, crates, bells, logs on ropes
  for (const o of S.props) if (!o.done && /pot|crate/.test(o.k) && Math.abs(o.x - x) < r && Math.abs(groundAt(o.x) - y) < 1.4) { o.done = true; emit('smashed', o.x, groundAt(o.x) + .4, { kind: o.k }); const b = S.bodies.find(b => b.hp < b.max && !b.gone); if (b) { b.hp++; emit('heal', b.x, b.y + b.h * .6, { who: b.kind, x0: o.x, y0: groundAt(o.x) + .5 }); } }
  for (const o of S.bells) if (Math.abs(o.x - x) < r + .5 && Math.abs(groundAt(o.x) - y) < 3 && o.t < (S.solo ? 6 : 2.2) - .4) { o.t = S.solo ? 6 : 2.2; emit('toll', o.x, groundAt(o.x) + 2.6, { n: S.bells.indexOf(o) }); if (!S.on[o.id] && S.bells.every(q => q.id !== o.id || q.t > 0)) { S.on[o.id] = true; emit('twin', o.x, groundAt(o.x) + 2.6); } }
}
const swing = (o, t = S.t) => { const a = o.amp * Math.sin(o.w * t + o.p); return { a, x: o.x + Math.sin(a) * o.len, y: o.y - Math.cos(a) * o.len }; };
function smash(b) { knock(b.x + b.face, b.y, 1.7); for (const o of S.pends) { const q = swing(o); if (!o.done && Math.abs(q.x - b.x) < 2.8 && q.y < b.y + 3.6) { o.done = true; o.a = q.a; emit('logdown', q.x, q.y); } }
   for (const o of S.drift) if (!o.done && o.k === 'logs' && o.x > b.x && o.x - b.x < 3.6) { o.done = true; emit('logs', o.x, LEVEL.river.deck + .3); }
  if (S.boat.act === 'slam' && S.boat.t > 1.15 && S.boat.t < 2.1 && Math.abs(S.boat.x + S.boat.m - b.x) < 2.6) { sulk(); emit('sting', S.boat.x + S.boat.m, S.boat.y + .8); mend(); }
  for (const c of S.cracks) if (!c.broken && atCrack(b, 3.2)) { c.broken = true; emit('crack', c.x, c.y + 1.6); } }
function crashLands(b) {
  const o = S.slabs.find(o => !o.broken && Math.abs(o.x - b.x) < o.w / 2 + .3 && Math.abs(o.y - b.y) < .1); if (o) { o.broken = true; Object.assign(b, { ground: false, on: null, coyote: 0, vy: -16 }); return emit('slab', o.x, o.y); }
  for (const q of S.buttons) if (q.hard && !q.done && b.crash > 105 + b.y && Math.abs(q.x - b.x) < 1.3 && Math.abs(q.y - b.y) < .5) { q.done = true; S.on[q.id] = true; emit('piston', q.x, q.y); }
  b.crash = false; b.act = 'slam'; b.actT = .42; b.hit = 0; b.cool = .6; slamLands(b); for (const d of [-1, 1]) S.quakes.push({ x: b.x + d, y: b.y, d, t: .5, hit: [] }); }
function slamLands(b) {
  const x = b.x + b.face * 1.1; emit('slam', x, b.y); if (S.boat.sail && !S.boat.air) { S.boat.up = 1.15; S.boat.vy = 4.4; emit('bhop', S.boat.x, S.boat.y); }      // his weight on the boards: up comes the bow
  smash(b);
  for (const f of S.foes) if (!f.dead && Math.abs(f.x - x) < 2.3 && Math.abs(f.y - b.y) < 1.5) strike(f, 2, { by: 'dunn', dir: Math.sign(f.x - b.x) || 1, up: 7.5, heavy: true });
  const B = S.boss;
  if (B && B.state === 'down' && Math.abs(B.mark - b.x) < 3.6) { B.state = 'pinned'; B.t = 0; emit('pin', B.mark, b.y); }
}

// ---- fighting. Her strikes jam them, his weight breaks them: each hits twice as hard on what the other has set up.
//  gloom  leaps. Jam it (dash or pulse) and Asta's blows double; launched into the air, Yuno's dashes double.
//  husk   stone armour that only Asta can break; the core inside burns only under Yuno's light.
//  shade  flies and spits. Out of his reach: she dashes up to it, pulses it down, he punches the bolts back, or throws her.
//  stoker, maw, weaver, reaper: the bosses, below.
const FOE = { pike: { hp: 2, h: .6, r: .6 }, claw: { hp: 9, h: 2.2, r: 1.2, armor: 8 }, stoker: { hp: 54, h: 3.2, r: 1.5, armor: 13 }, maw: { hp: 45, h: 2.6, r: 1.7, armor: 13 }, weaver: { hp: 48, h: 3, r: 1.6, armor: 13 }, reaper: { hp: 51, h: 3.6, r: 1.3, armor: 13 }, gloom: { hp: 4, h: .8, r: .5 }, husk: { hp: 8, h: 2.1, r: .8, armor: 4 }, shade: { hp: 3, h: .8, r: .5 } };
//  and four with ideas of their own: big lands like a boulder; swift comes in packs; bomb burns down once touched, so hit it INTO the others; ram charges until a wall stops it, and that cracks its shell
const VAR = { big: { hp: 11, h: 1.35, r: .85 }, swift: { hp: 3 }, bomb: { hp: 3 }, ram: {} };
const newFoe = (k, x, a, b, v) => ({ k, v, armor: 0, ...FOE[k], ...VAR[v], max: (VAR[v] || FOE[k]).hp || FOE[k].hp, x, y: groundAt(x), a, b, vx: 0, vy: 0, dir: -1, st: 'rise', t: 0, stun: 0, lit: 0, numb: 0, hurt: 0, open: 0, pause: .4, air: false, dead: false });
const chance = () => (S.rnd = S.rnd * 16807 % 2147483647) / 2147483647;
const foes = () => S.foes.filter(f => !f.dead && !f.hid && (f.k in CHIEF ? !/rise|roar|dying|fin/.test(f.st) : !/rise|swim/.test(f.st) || f.st === 'rise' && f.t > .45));
const setFoe = (f, st) => { f.st = st; f.t = 0; };

function strike(f, dmg, o) {
  const light = o.by === 'fitch', x = f.x, y = f.y + f.h * .6, big = f.k in CHIEF || f.k === 'claw', who = S[o.by]; if (who && S.stolen && !o.star) who.pw = Math.min(1, who.pw + .05); if (light && S.fitch.sharp > S.t) { dmg *= 2; o.heavy = true; } if (S.dunn.titan > 0 && !light && !o.burn) { dmg *= 2; o.heavy = true; }
  if (o.burn && (f.armor > 0 || f.st === 'last')) return; if (f.v === 'bomb') { f.fuse ||= 1.05; dmg = 0; }
  if (!o.burn && f.st !== 'last') { S.chain = S.t - S.chainT < 2.4 ? S.chain + 1 : 1; S.chainT = S.t; if (S.chain % 10 === 0) { emit('chain', x, y, { n: S.chain }); if (S.stolen) for (const b of S.bodies) b.pw = Math.min(1, b.pw + .15); } }
  if (f.st === 'last') return o.comet ? startFin(f) : emit('clink', x, y);      // only the two of them together can finish it
  if (f.eat && !light && !o.burn && (f.bites -= o.heavy ? 2 : 1) <= 0) spitOut(f);
  if (f.armor > 0) {
    if (light && !o.comet) { f.lit = 3; return emit('clink', x, y); }
    f.armor -= o.comet ? 3 : o.heavy ? 2 : 1; f.hurt = .2; f.vx = big ? 0 : o.dir * 1.5; emit('chip', x, y, { left: f.armor });
    if (f.armor <= 0) { f.armor = 0; f.open = big ? 6.5 : 6; f.stun = 0; f.y = groundAt(f.x); f.waves = []; setFoe(f, 'reel'); emit('shatter', x, y, { big }); if (big) mend(); }
    return;
  }
  let duo = false;
  if (f.k === 'husk' || big) { duo = light; dmg *= light ? 2 : .5; } else if (light ? f.air : f.lit > 0 || f.stun > 0) { duo = true; dmg *= 2; }
  if (light) f.lit = 3;
  f.hp -= dmg; f.hurt = .22; if (!o.burn) { f.vx = big ? 0 : o.dir * (o.heavy ? 6.5 : 3); if (f.k !== 'husk' && !big) { setFoe(f, 'reel'); if (o.up) { f.vy = o.up; f.air = true; } else if (f.air) f.vy = Math.max(f.vy, 4); }
  emit('hit', x, y, { by: o.by, duo, heavy: o.heavy || o.comet, kind: f.k, dir: o.dir }); }
  if (f.k in CHIEF) return stage(f);
  if (f.hp <= 0) {
    if (S.stolen) for (const b of S.bodies) b.pw = Math.min(1, b.pw + .08); f.dead = true; emit('foedead', x, y, { kind: f.k }); const b = S.bodies.filter(b => !b.gone).sort((a, b) => a.hp / a.max - b.hp / b.max)[0];
    if (S.fight && S.fight.wave === LEVEL.fights[S.fight.i].waves.length && !S.foes.some(q => q.fight && !q.dead)) emit('lastblow', x, y); if (++S.kills % 2 === 0 && b && b.hp < b.max) { b.hp++; emit('heal', b.x, b.y + b.h * .6, { who: b.kind, x0: x, y0: y }); }
  }
}
function hurt(b, dmg, from) {
  const open = S.mode === 'play' && !(b.inv > 0) && !b.held && !b.eat && !b.gone && S.t > (b.keen || 0);      // the same instant, met well: she is not there, he hits harder
  if (open && b.kind === 'fitch' && b.dash > 0 && !b.comet && S.t - b.dashed < .2 && can('flash')) { b.keen = S.t + 1; b.inv = .5; S.slow = 1.3; b.sharp = S.t + 2.6; if (S.stolen) b.pw = Math.min(1, b.pw + .15); return emit('perfect', b.x, b.y + .6, { who: b.kind }); }
  if (open && b.kind === 'dunn' && b.act === 'punch' && S.t - b.swung < .2 && can('answer')) { b.keen = S.t + .8; b.inv = .7; b.reply = true; if (S.stolen) b.pw = Math.min(1, b.pw + .15); return emit('counter', b.x + b.face * .8, b.y + 1.1, { who: b.kind }); }
  if (b.inv > 0 || b.dash > 0 || b.held || b.eat || b.gone || b.titan > 0 || b.star > 0 || S.mode !== 'play') return; b.chg = 0;
  S.chain = 0; if (S.fight) S.fight.hit = true;
  b.hp -= dmg; b.inv = S.solo && b !== S.bodies[S.lead] ? 2.4 : 1.1; b.vx = (Math.sign(b.x - from) || -b.face) * 6; b.vy = 4.6; b.ground = false; b.act = 'hurt'; b.actT = .3; b.calm = 0; b.brace = null; b.path = null;
  if (b.carry) letGo(0, 5);
  emit('hurt', b.x, b.y + b.h * .5, { who: b.kind }); if (b.hp <= 0) lose(b, 'felled');
}
const nearest = (b, r, ok = () => true) => foes().filter(f => ok(f) && Math.hypot(f.x - b.x, f.y - b.y) < r).sort((p, q) => Math.hypot(p.x - b.x, p.y - b.y) - Math.hypot(q.x - b.x, q.y - b.y))[0];

// Yuno's strike is a lunge behind the umbrella that bends to the nearest machine; a hit in the air gives the dash back
function fitchStrikes(n, ix) {
  if (n.held || n.web > 0 || n.dash > 0 || n.dcool > 0 || n.act === 'hurt' || (!n.ground && n.aired > 0)) return false;
  const f = nearest(n, 4.4, f => !ix || (f.x - n.x) * ix > -.5); let dx = ix || n.face, dy = 0, far = 2.5;
  if (f) { dx = f.x - n.x; dy = f.y + f.h * .5 - n.y - .5; const d = Math.hypot(dx, dy) || 1; dx = d < .3 ? n.face : dx / d; dy = d < .3 ? 0 : dy / d; far = clamp(d + 1.2, 1.6, 5); }
  launch(n, dx, dy, 17, far / 17); n.combo = n.combT > 0 ? (n.combo + 1) % 3 : 0; n.combT = .9; n.act = 'dash'; n.dashed = S.t; n.actT = n.dash + .06; n.dcool = n.dash + .13; if (!n.ground) n.aired++; emit('dash', n.x, n.y + .5, { dir: n.face });
  return true;
}
function launch(n, dx, dy, v, time) { Object.assign(n, { dash: time, ddx: dx * v, ddy: dy * v, struck: [], pop: false, face: Math.sign(dx) || n.face, path: null }); }
function cut(n) {       // whatever she passes through
  knock(n.x, n.y, .8);
  for (const f of foes()) if (!n.struck.includes(f) && Math.hypot(f.x - n.x, f.y + f.h * .5 - n.y - .5) < f.r + .55) { n.struck.push(f); strike(f, n.comet ? 3 : 1, { by: 'fitch', dir: Math.sign(n.vx) || n.face, comet: n.comet }); n.aired = 0; n.pop = !n.comet && (!n.ground || f.air || f.k === 'shade'); }
  S.bolts = S.bolts.filter(q => q.mine || Math.hypot(q.x - n.x, q.y - n.y - .5) > .8 || void emit('fizz', q.x, q.y));
}
// Asta: left, right, and an uppercut that lifts them for her
function dunnStrikes(b, ix) {
  if (b.brace || b.held || b.act) return false;
  const f = nearest(b, b.carry ? 11 : 4.4); if (f && !ix) b.face = Math.sign(f.x - b.x) || b.face;
  if (b.carry && !f) return dunnActs(b) !== false;      // nobody to throw her at: the same throw as his action, up
  if (b.carry) {        // with Yuno on his shoulders the punch becomes a throw, straight at them
    const n = S.fitch; b.act = 'throw'; b.actT = .4; b.cool = .4; letGo(0, 0, { x: b.x + b.face * .3, y: b.y + 1.5, aired: 0, dcool: 0, toss: S.boss ? 0 : b.face * n.run });
    const dx = f.x - n.x, dy = f.y + f.h * .5 - n.y - .5, d = Math.hypot(dx, dy) || 1; launch(n, dx / d, dy / d, 21, (d + 1.5) / 21); n.comet = true; n.act = 'dash'; n.actT = n.dash; emit('hurl', n.x, n.y, { dir: b.face }); return true;
  }
  b.combo = b.combT > 0 ? (b.combo + 1) % 3 : 0; const c = b.combo; b.act = 'punch'; b.actT = [.3, .3, .5][c]; b.hit = [.1, .1, .18][c]; b.combT = b.actT + .4; b.swung = S.t; { const d = f ? (f.x - b.x) * b.face - f.r : 0; b.vx = b.face * Math.max([4, 4, 5.5][c], d > 1.1 && d < 4 ? Math.min(12, Math.sqrt(34 * (d - .8)) + 1.5) : 0); } emit('swing', b.x + b.face, b.y + 1, { n: c }); return true;
}
function punchLands(b) {
  const c = b.combo, reach = (c === 2 ? 2.5 : 2.1) + (b.titan > 0 ? 1.1 : 0); smash(b);
  for (const f of foes()) { const d = (f.x - b.x) * b.face; if (d > -.6 && d < reach + f.r * .5 && f.y < b.y + 2.3 && f.y + f.h > b.y - .4) strike(f, c === 2 ? 2 : 1, { by: 'dunn', dir: b.face, heavy: c === 2, up: c === 2 ? 10 : 0 }); if (c === 2 && can('ember') && !f.armor && !f.dead) { if (!(f.burn > 0)) emit('alight', f.x, f.y + f.h * .5); f.burn = 2.6; } }
  if (c === 2 && can('scythe')) { S.bolts.push({ x: b.x + b.face * 1.4, y: b.y + .55, vx: b.face * 15, vy: 0, blade: true, mine: true, t: 2.2 }); emit('blade', b.x + b.face, b.y + 1.2, { dir: b.face }); }
  for (const q of S.bolts) { const d = (q.x - b.x) * b.face; if (!q.mine && d > -.9 && d < 2.8 && Math.abs(q.y - b.y - 1) < 1.9) { if (S.boat.giant) { Object.assign(q, { mine: true, back: true, t: 0, g: 0, vx: (S.boat.x + 1 - q.x) / .5, vy: 13 }); emit('parry', q.x, q.y); continue; } const f = nearest(b, 14, f => f.k === 'shade') || nearest(b, 14), v = f ? Math.hypot(f.x - q.x, f.y + .4 - q.y) || 1 : 1; q.mine = true; q.t = q.g = 0; q.vx = f ? (f.x - q.x) / v * 15 : b.face * 15; q.vy = f ? (f.y + .4 - q.y) / v * 15 : 0; if (S.stolen) b.pw = Math.min(1, b.pw + .12); emit('parry', q.x, q.y); } }
}
// ---- hold the fight button and let go: her umbrella flies out and comes home, his blow runs along the ground.
// And once the heart is on her back, every hit warms them. When one of them is full: she calls the stars down, he grows.
const CHARGE = .5, STARS = 2.6, TITAN = 7;
function special(b, i, inp) {
  for (const k of ['titan', 'star']) if (b[k] > 0 && (b[k] -= DT) <= 0) { b[k] = 0; emit('calm', b.x, b.y, { who: b.kind }); }
  if (inp.pow && b.pw >= 1 && !b.held && !b.carry && !b.gone) { b.pw = 0; b.chg = 0; if (i) { b.titan = TITAN; b.hp = b.max; } else { b.star = STARS; b.dash = 0; b.stars = 0; } emit('power', b.x, b.y + b.h / 2, { who: b.kind }); }
  if (inp.charge && !b.held && !b.carry && !b.brace && b.act !== 'hurt') { const was = b.chg; b.chg += DT; if (was < CHARGE && b.chg >= CHARGE) emit('charged', b.x, b.y + b.h / 2, { who: b.kind }); }
  else { if (b.chg >= CHARGE && !(i ? !b.ground : S.disc)) loose(b, i); b.chg = 0; }
  if (b.star > 0 && b.star < 2.2 && (b.stars += DT) > .14) { b.stars = 0; const all = foes().filter(f => Math.abs(f.x - b.x) < 13), f = all[Math.floor(chance() * all.length)], x = f ? f.x : b.x + (chance() - .5) * 12, y = f ? f.y + f.h * .5 : groundAt(x); emit('starfall', x, y > -50 ? y : b.y); if (f) strike(f, f.k in CHIEF || f.k === 'claw' ? .4 : 1.5, { by: 'fitch', dir: Math.sign(f.x - b.x) || 1, star: true }); }
}
function loose(b, i) {
  if (i) { b.act = 'slam'; b.actT = .55; b.hit = 0; S.quakes.push({ x: b.x + b.face, y: b.y, d: b.face, t: 0, hit: [] }); smash(b); return emit('quake', b.x + b.face, b.y, { dir: b.face }); }
  const f = nearest(b, 9, f => (f.x - b.x) * b.face > 0), dx = f ? f.x - b.x : b.face, dy = f ? f.y + f.h * .5 - b.y - .55 : 0, d = Math.hypot(dx, dy) || 1; b.act = 'cast'; b.actT = .3;
  S.disc = { x: b.x + b.face * .4, y: b.y + .55, vx: dx / d * 17, vy: dy / d * 17, t: 0, hit: [] }; emit('disc', b.x, b.y + .6, { dir: b.face });
}
function stepSpecials() {
  const D = S.disc, n = S.fitch;
  if (D) {
    D.t += DT; const back = D.t > .42; if (back && !D.back) { D.back = true; D.hit = []; }
    if (back) { const dx = n.x - D.x, dy = n.y + .55 - D.y, d = Math.hypot(dx, dy) || 1; D.vx = dx / d * 19; D.vy = dy / d * 19; if (d < .7 || D.t > 3 || n.gone) { S.disc = null; emit('catch', n.x, n.y + .6); return; } }
    D.x += D.vx * DT; D.y += D.vy * DT; knock(D.x, D.y - .5, .9);
    for (const f of foes()) if (!D.hit.includes(f) && Math.hypot(f.x - D.x, f.y + f.h * .5 - D.y) < f.r + .7) { D.hit.push(f); strike(f, 1.5, { by: 'fitch', dir: Math.sign(D.vx) || 1 }); if (can('silk') && !f.armor && !f.dead && !(f.k in CHIEF) && f.k !== 'claw') { f.stun = f.tied = 3; f.vx *= .3; emit('webbed', f.x, f.y + f.h * .5); } }
    S.bolts = S.bolts.filter(q => q.mine || Math.hypot(q.x - D.x, q.y - D.y) > .9 || void emit('fizz', q.x, q.y));
  }
  for (const w of S.quakes) {
    const ox = w.x; w.t += DT; w.x += w.d * 13 * DT; const g = groundAt(w.x); if (w.t > .8 || Math.abs(g - w.y) > .9 || walls().some(([l, r]) => w.x > l && w.x < r)) { w.done = true; continue; } w.y = g; knock(w.x, w.y, .6);
    for (const f of foes()) if (!w.hit.includes(f) && Math.abs(f.x - (ox + w.x) / 2) < f.r + .6 && f.y < w.y + 1.4) { w.hit.push(f); strike(f, 2, { by: 'dunn', dir: w.d, heavy: true, up: 9 }); }
  }
  if (S.quakes.length) S.quakes = S.quakes.filter(w => !w.done);
}
function stepFoes() {
  const prey = S.bodies.filter(b => !b.gone && !b.held && !b.eat); let busy = S.foes.filter(f => !f.dead && !f.home && (f.st === 'wind' || f.st === 'leap')).length;
  for (const f of S.foes) if (!f.dead) {
    f.t += DT; for (const k of ['lit', 'numb', 'hurt', 'stun', 'tied']) f[k] = Math.max(0, (f[k] || 0) - DT);
    if (f.burn > 0) { const n = Math.floor(f.burn * 2); f.burn -= DT; if (Math.floor(f.burn * 2) !== n) strike(f, f.k in CHIEF ? .5 : .6, { by: 'dunn', dir: 0, burn: true }); if (f.dead) continue; }
    if (f.fuse && (f.fuse -= DT) <= 0) { f.dead = true; emit('boomb', f.x, f.y + .4, { kind: f.k }); emit('foedead', f.x, f.y + .4, { kind: f.k }); for (const q of foes()) if (Math.hypot(q.x - f.x, q.y - f.y) < 3) strike(q, 4, { by: 'dunn', dir: Math.sign(q.x - f.x) || 1, heavy: true, up: 8 }); for (const b of prey) if (Math.hypot(b.x - f.x, b.y - f.y) < 1.9) hurt(b, 1, f.x); continue; }
    if (f.k in CHIEF) { stepChief(f, prey); continue; } if (f.k === 'claw') { stepClaw(f, prey); continue; } if (f.k === 'pike') { stepPike(f, prey); continue; }
    const g = groundAt(f.x), fly = f.k === 'shade' && !f.stun && f.st !== 'rise', p = prey.slice().sort((a, b) => Math.abs(a.x - f.x) - Math.abs(b.x - f.x))[0];
    if (!fly || f.air) { f.vy -= GRAV * .8 * DT; f.y += f.vy * DT; if (f.y <= g) { f.y = g; f.vy = 0; f.air = false; } }
    f.x = clamp(f.x + f.vx * DT, f.a + .5, f.b - .5);
    if (f.open && (f.open = Math.max(0, f.open - DT)) === 0) { f.armor = 3; setFoe(f, 'rest'); emit('regrow', f.x, f.y + 1); }
    if (f.st === 'rise') { if (f.t > .8) setFoe(f, 'prowl'); continue; }
    if (f.stun > 0) { f.vx *= .9; continue; }
    if (f.st === 'reel') { if (!f.air) f.vx *= .88; if (f.t > (f.open ? 1.6 : .32) && !f.air) setFoe(f, 'prowl'); continue; }
    if (!p || (f.home && (Math.abs(p.x - f.x) > 7 || p.x < f.a - 2 || p.x > f.b + 2))) { if (f.x > f.b - .8) f.dir = -1; if (f.x < f.a + .8) f.dir = 1; f.vx = p && !f.home ? 0 : f.dir * 1.5; if (f.st !== 'leap') setFoe(f, 'prowl'); continue; }
    const dx = p.x - f.x, d = Math.abs(dx), to = Math.sign(dx) || 1, go = v => { f.vx += clamp(v - f.vx, -18 * DT, 18 * DT); };
    if (fly && !f.air) { const top = g + 3.1 + Math.sin(S.t * 2.1 + f.a + f.max * f.pause) * .35; f.y += clamp(top - f.y, -4 * DT, 4 * DT); f.vy = 0; }
    if (f.st === 'prowl') {
      if (f.v === 'bomb') { f.dir = to; go(f.fuse ? 0 : to * 3.6); if (d < 1.5 && !f.fuse) { f.fuse = 1; emit('wind', f.x, f.y + .6, { kind: 'shade' }); } continue; }
      if (f.v === 'ram' && f.t > .9 && !f.open && d > 2.4 && busy < 2) { setFoe(f, 'wind'); f.ram = true; busy++; emit('wind', f.x, f.y + f.h, { kind: f.k }); continue; }
      f.dir = to; const full = busy >= (f.v === 'swift' ? 3 : 2), gap = f.k === 'husk' ? 1.5 : f.k === 'shade' ? 4.2 : full ? 4.4 : 2.8;
      go(d > gap + .35 ? to * (f.k === 'husk' ? 1.7 : f.v === 'swift' ? 5.4 : 3) : d < gap - .8 && f.k !== 'husk' ? -to * 2 : 0);
      if (f.t > f.pause && !full && d < gap + (f.k === 'shade' ? 3 : .7)) { setFoe(f, 'wind'); busy++; f.vx = 0; emit('wind', f.x, f.y + f.h, { kind: f.k }); }
    } else if (f.st === 'wind') {
      go(0); f.dir = f.t < .3 ? to : f.dir;
      if (f.ram) { if (f.t > .75) { f.ram = false; f.bit = false; setFoe(f, 'ram'); emit('charge', f.x, f.y, { dir: f.dir }); } continue; }
      if (f.k === 'gloom' && f.t > (f.v === 'swift' ? .3 : f.v === 'big' ? .75 : .5)) { setFoe(f, 'leap'); f.vy = f.v === 'big' ? 8.6 : 6.6; f.y += .02; f.vx = clamp(dx / .58, -8, 8); f.bit = false; emit('leap', f.x, f.y); }
      if (f.k === 'husk' && f.t > .8) { const x = f.x + f.dir * 1.4; setFoe(f, 'rest'); emit('shock', x, g); for (const b of prey) if (Math.abs(b.x - x) < 1.9 && b.y < g + .9) hurt(b, 1, f.x); }
      if (f.k === 'shade' && f.t > .7) { setFoe(f, 'rest'); const y = p.y + p.h * .5 - f.y - .3, v = Math.hypot(dx, y) || 1; S.bolts.push({ x: f.x, y: f.y + .3, vx: dx / v * 7, vy: y / v * 7, t: 0, mine: false }); emit('spit', f.x, f.y + .3); }
    } else if (f.st === 'ram') {
      f.vx = f.dir * Math.min(12, 4 + f.t * 22); if (!f.bit) for (const b of prey) if (Math.abs(b.x - f.x) < 1.1 && b.y < f.y + 1.4) { f.bit = true; hurt(b, 1, f.x - f.dir); }
      const wall = f.x <= f.a + .6 && f.dir < 0 || f.x >= f.b - .6 && f.dir > 0; if (wall) { f.armor = Math.max(0, f.armor - 2); emit('shock', f.x, f.y); emit('chip', f.x, f.y + 1, { left: f.armor }); f.vx = -f.dir * 3; if (!f.armor) { f.open = 6; emit('shatter', f.x, f.y + 1, {}); } setFoe(f, f.armor ? 'rest' : 'reel'); f.stun = 1; } else if (f.t > 1.4) setFoe(f, 'rest');
    } else if (f.st === 'leap') {
      if (!f.bit) for (const b of prey) if (Math.hypot(b.x - f.x, b.y + b.h * .35 - f.y - .3) < .95) { f.bit = true; hurt(b, 1, f.x); }
      if (f.y <= g && f.t > .1) { setFoe(f, 'rest'); f.vx *= .3; if (f.v === 'big') { emit('shock', f.x, g); for (const b of prey) if (Math.abs(b.x - f.x) < 2.2 && b.y < g + .5) hurt(b, 1, f.x); } if (f.v === 'swift') f.pause = .1; }
    } else if (f.st === 'rest') { go(0); if (f.t > (f.k === 'husk' ? 1.1 : .8)) { setFoe(f, 'prowl'); f.pause = .35 + chance() * 1.1; } }
  }
  for (const q of S.bolts) {
    if (q.back && q.t > .5) { q.dead = true; emit('eyehit', q.x, q.y); sulk(); mend(); continue; }
    q.t += DT; q.vy -= (q.g || 0) * DT; q.x += q.vx * DT; q.y = q.blade ? Math.max(groundAt(q.x), groundAt(q.x - q.vx * .1)) + .55 : q.y + q.vy * DT; if (q.t > 3 || q.y < groundAt(q.x)) { q.dead = true; if (q.g) { emit('coalhit', q.x, groundAt(q.x)); for (const b of prey) if (Math.abs(b.x - q.x) < .85 && b.y < q.y + .9) hurt(b, 1, q.x); continue; } emit('fizz', q.x, q.y); continue; }
    if (q.mine) { const f = foes().find(f => Math.hypot(f.x - q.x, f.y + f.h * .5 - q.y) < f.r + .5); if (f) { q.dead = true; strike(f, 2, { by: 'dunn', dir: Math.sign(q.vx), heavy: true }); } }
    else { const b = prey.find(b => Math.abs(b.x - q.x) < b.hw + .22 && q.y > b.y && q.y < b.y + b.h); if (b) { q.dead = true; if (q.web) { if (!(b.dash > 0) && !(b.titan > 0)) { b.web = 2.6; emit('webbed', b.x, b.y + .6, { who: b.kind }); } } else hurt(b, 1, q.x - q.vx); } }
  }
  S.bolts = S.bolts.filter(q => !q.dead); if (S.foes.length > 40) S.foes = S.foes.filter(f => !f.dead);
  for (const b of S.bodies) { b.calm = (b.calm || 0) + DT; if (!S.fight && b.calm > 2.4 && b.hp < b.max && !b.gone) { b.hp++; b.calm = .8; } }
}
// ---- the four bosses. His fists break their plates, her light burns what is behind them: three times over, wilder each time. Then both of them at once.
//  stoker  a boiler with a temper. Jump the sweep, leave the breath, light down its throat before it breathes out.
//  maw     the toad in the marsh. Jump its tongue, run from its breath in: whoever is swallowed is beaten out of it by the other, or lit out.
//  weaver  the spider in the cave. Its thread holds you until your friend reaches you; when it goes up, watch the ground.
//  reaper  the mantis on the ridge. Jump its rush and its flying blades; when it is gone, it is behind you.
// Every attack can be seen coming. TELL: [when it lands, when it is over], in seconds; the animations in tools/make_boss.py and make_beasts.py keep the same time.
const TELL = { pound: [.95, 2.1], sweep: [.7, 1.75], breath: [1.15, 3.4], coals: [.8, 2.4], leap: [1.5, 2.3], tongue: [.8, 1.9], gulp: [.9, 3.2], stab: [.76, 2.3], web: [.8, 2], drop: [2.3, 3.2], brood: [.9, 1.8], cross: [.85, 1.9], crescent: [.72, 2.2], vanish: [1.5, 2.4] }, PLATES = [13, 16, 19];
// near, far: what it does to whoever is close or not; more: once it is angry. heart: how high the last blow lands. throat: until when her light can stop it
const CHIEF = {
  stoker: { near: ['pound', 'sweep', 'breath'], far: ['breath', 'leap'], more: ['coals', 'leap'], v: 1.7, heart: 1.9, spout: [-.7, 5.4] },
  maw: { near: ['gulp', 'tongue', 'leap'], far: ['tongue', 'leap', 'gulp'], more: ['coals', 'leap'], v: 1.3, heart: 1.9, spout: [1.1, 2.4] },
  weaver: { near: ['stab', 'stab', 'web'], far: ['web', 'drop'], more: ['brood', 'drop'], v: 2.3, heart: 2.6 },
  reaper: { near: ['sweep', 'cross'], far: ['cross', 'crescent'], more: ['vanish', 'crescent'], v: 2.4, heart: 2.8 },
}, THROAT = { breath: 1.25, gulp: 2.4, web: .85 }, chiefNow = () => S.foes.find(f => f.k in CHIEF && !f.dead);
const mend = () => { for (const b of S.bodies) if (!b.gone && b.hp < b.max) { b.hp++; emit('heal', b.x, b.y + b.h * .6, { who: b.kind }); } };
function stage(f) {
  const floor = f.max * (2 - f.tier) / 3; if (f.hp > floor) return; f.hp = floor; f.open = 0; f.waves = [];
  if (f.tier === 2) { setFoe(f, 'last'); return emit('last', f.x, f.y + 2); }
  S.tier = ++f.tier; f.armor = PLATES[f.tier]; setFoe(f, 'roar'); mend(); emit('tier', f.x, f.y + 2, { n: f.tier });
}
function choke(f) {      // her light down its throat, or on its thread: it goes the wrong way
  if (f.eat) return spitOut(f); if (!(f.t < THROAT[f.st])) return; emit('choke', f.x + f.dir * 1.4, f.y + 2.3); setFoe(f, 'flinch'); f.reach = 0; if (f.armor) f.armor = Math.max(1, f.armor - 3); f.hurt = .3;
}
function spitOut(f, dmg) {
  const b = S[f.eat]; f.eat = null; setFoe(f, dmg ? 'prowl' : 'flinch'); f.pause = 1; if (!b) return; b.eat = 0; Object.assign(b, { x: f.x + f.dir * 1.9, y: f.y + 1, vx: f.dir * 7, vy: 7, ground: false, inv: 0 }); emit('spat', b.x, b.y + .5, { who: b.kind }); if (dmg) hurt(b, 1, f.x); else b.inv = 1.4;
}
const ahead = (f, b) => (b.x - f.x) * f.dir;
function stepChief(f, prey) {
  const C = CHIEF[f.k];
  if (f.tier === undefined) { f.tier = S.tier || 0; f.hp = f.max * (1 - f.tier / 3); f.armor = PLATES[f.tier]; f.waves = []; f.n = 0; f.pause = .5; if (S.tier !== undefined && S.met) f.t = .7; S.met = true; emit('boss', f.x, f.y, { kind: f.k }); }
  const q = DT * (/rise|dying|roar|reel|last|chew/.test(f.st) ? 1 : 1.06 + .15 * f.tier), at = s => f.t >= s && f.t - q < s; f.t += q - DT; const g = groundAt(f.x), st = f.st;
  const hit = (test, high, from = f.x) => { for (const b of prey) if (test(b) && b.y < g + high) hurt(b, 1, from ?? b.x + f.dir); }, wave = x => { for (const d of [-1, 1]) f.waves.push({ x: x + d * .6, d, t: 0 }); }, done = () => {      // angry, it strings its attacks together, and between them the roof comes down
    const more = (f.link || 0) < f.tier && chance() < .3 + .2 * f.tier; f.link = more ? (f.link || 0) + 1 : 0; setFoe(f, 'prowl'); f.pause = more ? .12 : .95 - .22 * f.tier + chance() * .4;
    if (f.tier && !more && prey.length) for (let i = 0; i < 1 + f.tier; i++) { const o = prey[i % prey.length], x = clamp(i ? o.x + (chance() - .5) * 7 : o.x + o.vx * .5, f.a + .5, f.b - .5); S.bolts.push({ x, y: groundAt(x) + 15 + i * 3.5, vx: 0, vy: -1, g: 16, drop: true, t: 0, mine: false }); }
  };
  for (const w of f.waves) { w.t += DT; w.x += w.d * 8.4 * DT; for (const b of prey) if (Math.abs(b.x - w.x) < .5 && b.y < groundAt(w.x) + .45) hurt(b, 1, w.x - w.d); } if (f.waves.length) f.waves = f.waves.filter(w => w.t < 1.25 && w.x > f.a && w.x < f.b);
  f.vx = 0; f.hid = false; f.lash = 0;
  if (st === 'rise') { f.y = f.t < 1.1 ? g + 24 * (1 - (f.t / 1.1) ** 2) : g; if (at(1.1)) { emit('bland', f.x, g, { k: 1 }); hit(b => Math.abs(b.x - f.x) < 2, 1.5); } if (at(2)) emit('broar', f.x, g + 4, { kind: f.k }); if (f.t > 3.4) done(); return; }
  f.y = g;
  if (/last|fin|dying/.test(st)) return;
  if (st === 'chew') { if (at(.4) || at(1.2) || at(2)) emit('chew', f.x, g + 1.4); if (f.t > 3) spitOut(f, 1); return; }
  if (st === 'reel') { if ((f.open -= DT) <= 0) { f.open = 0; f.armor = Math.ceil(PLATES[f.tier] * .6); emit('regrow', f.x, g + 2); done(); } return; }
  if (st === 'flinch') { if (f.t > 1) done(); return; }
  const brood = (k, v) => { for (const s of [.12, .88]) { const m = newFoe(k, f.a + s * (f.b - f.a), f.a, f.b, v); m.fight = true; S.foes.push(m); emit('rise', m.x, m.y, { kind: k }); } };
  if (st === 'roar') {      // it blows them back, and calls for help
    if (at(.55)) { emit('broar', f.x, g + 4, { k: 1, kind: f.k }); for (const b of prey) if (Math.abs(b.x - f.x) < 6) { b.vx = (Math.sign(b.x - f.x) || 1) * 11; b.vy = 6; b.ground = false; } }
    if (at(1.4)) brood(f.k === 'reaper' ? 'shade' : 'gloom', f.k === 'weaver' ? 'swift' : undefined);
    if (f.t > 2.2) done(); return;
  }
  const p = prey[f.n % prey.length]; if (!p) { if (st !== 'prowl') done(); return; } const dx = p.x - f.x, d = Math.abs(dx), to = Math.sign(dx) || f.dir;
  if (st === 'prowl') {
    f.dir = to; if (d > 2.8) f.vx = to * (C.v + .6 * f.tier); f.x = clamp(f.x + f.vx * DT, f.a + 2, f.b - 2);
    if (f.t < f.pause) return; const all = (d < 4.8 ? C.near : C.far).concat(f.tier ? C.more : []).filter(k => k !== f.was && !(k === 'brood' && S.foes.filter(o => !o.dead).length > 3));
    f.was = all[Math.floor(chance() * all.length)]; f.n++; f.mx = p.x; setFoe(f, f.was); return emit('tell', f.x, g + 3, { a: f.was });
  }
  if (f.t < TELL[st][0] * .5 && !/coals|drop/.test(st)) f.dir = to;
  if (st === 'pound') { if (f.t < .5) f.mx = clamp(f.x + f.dir * clamp(d, 1.8, 3), f.a, f.b); if (at(.95)) { emit('pound', f.mx, g); hit(b => Math.abs(b.x - f.mx) < 1.25, 1.6, f.mx); wave(f.mx); } }
  if (st === 'sweep') { if (at(.7)) emit('bsweep', f.x + f.dir * 2, g + 1, { dir: f.dir }); if (f.t > .74 && f.t < .98) hit(b => ahead(f, b) > -.4 && ahead(f, b) < 4.1, .85); }
  if (st === 'breath') { if (at(.2)) emit('inhale', f.x, g + 2); if (at(1.15)) emit('flame', f.x + f.dir * 3, g + 1.5); f.reach = f.t > 1.15 && f.t < 2.65 ? 7.4 * Math.min(1, (f.t - 1.15) / .4) : 0; if (f.reach) hit(b => ahead(f, b) > .9 && ahead(f, b) < f.reach, 2.1); }
  if (st === 'coals') for (let i = 0; i < 3 + f.tier; i++) if (at(.8 + i * .25)) {      // lobbed one by one; he can punch them straight back
    const o = prey[i % prey.length], x = f.x + f.dir * C.spout[0], y = g + C.spout[1], tx = clamp(o.x + (i ? (chance() - .5) * 4 : 0), f.a, f.b), T = 1.15; S.bolts.push({ x, y, vx: (tx - x) / T, vy: (g + .3 - y) / T + 8 * T, g: 16, t: 0, mine: false }); emit('coal', x, y);
  }
  if (st === 'leap') {
    if (at(.6)) { f.x0 = f.x; f.mx = clamp(p.x, f.a + 2, f.b - 2); emit('bleap', f.x, g); } if (f.t > .6 && f.t < 1.5) { const k = (f.t - .6) / .9; f.x = f.x0 + (f.mx - f.x0) * k; f.y = groundAt(f.x) + Math.sin(k * Math.PI) * 5.6; }
    if (at(1.5)) { f.x = f.mx; f.y = groundAt(f.x); emit('bland', f.x, f.y); hit(b => Math.abs(b.x - f.x) < 1.9, 1.5); wave(f.x); }
  }
  if (st === 'tongue') { if (at(.8)) emit('lash', f.x + f.dir * 3, g + .8, { dir: f.dir }); if (f.t > .8) f.lash = 7.8 * clamp((f.t - .8) / .09, 0, 1) * clamp((1.45 - f.t) / .25, 0, 1); if (f.t < 1.12 && f.lash) hit(b => ahead(f, b) > .9 && ahead(f, b) < f.lash, .95, null); }      // it does not push you away: it brings you closer
  if (st === 'gulp') {
    if (at(.5)) emit('inhale', f.x, g + 2);
    if (f.t > .9 && f.t < 2.4) for (const b of prey) if (ahead(f, b) > 0 && ahead(f, b) < 9 && b.y < g + 3 && !(b.dash > 0) && !(b.titan > 0) && !(b.star > 0)) {
      b.x -= f.dir * (3 + .5 * f.tier) * DT; if (ahead(f, b) < 1.7 && b.inv <= 0 && !f.eat) { if (b.carry) letGo(f.dir * 6, 6); f.eat = b.kind; f.bites = 3; Object.assign(b, { eat: 1, act: '', dash: 0, brace: null, path: null }); setFoe(f, 'chew'); return emit('swallow', b.x, b.y + .6, { who: b.kind }); }
    }
  }
  if (st === 'stab') for (const [t, i] of [[.76, 0], [1.36, 1]]) { if (f.t > t - .45 && f.t < t - .22) { f.dir = to; f.mx = clamp(f.x + f.dir * clamp(d, 1.3, 3.6), f.a, f.b); } if (at(t)) { emit('stabbed', f.mx, g, { i }); hit(b => Math.abs(b.x - f.mx) < .95, 1.9, f.mx); } }
  if (st === 'web') for (let i = 0; i < 3 + f.tier; i++) if (at(.8 + i * .15)) { const o = prey[i % prey.length], x = f.x - f.dir * .2, y = g + 3.5, a = Math.atan2(o.y + .6 - y, o.x + o.vx * .3 - x) + (i - 1) * .16; S.bolts.push({ x, y, vx: Math.cos(a) * 8.5, vy: Math.sin(a) * 8.5, web: true, t: 0, mine: false }); emit('webshot', x, y); }
  if (st === 'drop') {      // up into the dark on its own thread, and down where you stand
    if (at(.6)) emit('bleap', f.x, g); f.hid = f.t > .75 && f.t < 2.18; if (f.t > .6 && f.t < 1.85) f.mx = clamp(f.mx + clamp(p.x - f.mx, -6 * DT, 6 * DT), f.a + 1.6, f.b - 1.6); if (f.t > 1.1) f.x = f.mx; if (f.t > .6 && f.t < 2.3) f.y = groundAt(f.x) + 15 * Math.min(clamp((f.t - .6) / .4, 0, 1) ** 2, clamp((2.3 - f.t) / .2, 0, 1));
    if (at(2.3)) { emit('bland', f.x, g); hit(b => Math.abs(b.x - f.x) < 1.9, 1.5); wave(f.x); }
  }
  if (st === 'brood' && at(.9)) brood('gloom', 'swift');
  if (st === 'cross') {      // straight through you
    if (at(.45)) { f.x0 = f.x; f.mx = clamp(p.x + f.dir * 3.8, f.a + 1.4, f.b - 1.4); } if (at(.85)) emit('slice', f.x, g + 1, { dir: f.dir }); if (f.t > .85 && f.t < 1.15) { const was = f.x; f.x = f.x0 + (f.mx - f.x0) * clamp((f.t - .85) / .26, 0, 1); hit(b => (b.x - was) * f.dir > -1 && (b.x - f.x) * f.dir < 1, 1.05); }
  }
  if (st === 'crescent') for (let i = 0; i < 3; i++) if (at(.72 + i * .4)) { S.bolts.push({ x: f.x + f.dir * 1.3, y: g + .55, vx: f.dir * (9 + f.tier), vy: 0, blade: true, t: 0, mine: false }); emit('blade', f.x + f.dir, g + 1.4, { dir: f.dir }); }
  if (st === 'vanish') {
    if (at(.55)) emit('vanish', f.x, g + 2); f.hid = f.t > .55 && f.t < 1.02; if (at(1.02)) { f.mx = p.x; f.x = clamp(p.x - p.face * 2.5, f.a + 1, f.b - 1); f.dir = Math.sign(p.x - f.x) || 1; emit('appear', f.x, groundAt(f.x) + 2); }
    if (at(1.5)) { emit('pound', f.mx, g); hit(b => Math.abs(b.x - f.mx) < 1.3, 2.2, f.x); if (f.tier > 1) wave(f.mx); }
  }
  if (f.t > TELL[st][1]) done();
}
// ---- the last blow, and it takes both. They leap back; he throws her up; it strikes and he catches it; she comes down on it as he comes up.
const FIN = { back: .5, lift: 1.25, toss: 1.85, meet: 2.6, dive: 3.28, hit: 3.6, end: 6.8 };
function startFin(f) {
  const [n, b] = S.bodies, L = LEVEL.fights[S.fight.i]; if (S.mode !== 'play') return; if (b.carry) letGo(0, 0); let s = Math.sign(b.x - f.x) || -1; if (f.x + s * 5.6 < L.from + .6 || f.x + s * 5.6 > L.to - .6) s = -s;
  S.fin = { s, x: f.x, k: f.k, at: [[n.x, n.y], [b.x, b.y]] }; S.mode = 'finish'; S.modeT = 0; S.bolts = []; S.quakes = []; S.disc = null; S.chat = null; f.waves = []; f.dir = s; f.x = S.fin.x = clamp(f.x, L.from + 2, L.to - 2); f.y = groundAt(f.x); setFoe(f, 'fin');
  for (const q of S.foes) if (q !== f && q.fight && !q.dead) { q.dead = true; emit('foedead', q.x, q.y + .4, { kind: q.k }); }
  for (const o of S.bodies) Object.assign(o, { gone: 0, fell: null, held: false, carry: false, act: '', actT: 0, dash: 0, comet: false, chg: 0, web: 0, path: null, brace: null, hp: o.max, titan: 0, star: 0, inv: 0, face: -s }); emit('fin', f.x, f.y + 2, { kind: f.k });
}
function stepFinish() {
  const { s, x: X, k, at: from } = S.fin, T = S.modeT, [n, b] = S.bodies, on = t => T >= t && T - DT < t, f = S.foes.find(q => q.k === k && !q.dead); if (!f) { S.mode = 'play'; S.fin = null; return; }
  const ease = (a, z) => smoothK((T - a) / (z - a)), put = (o, x, y) => { o.vx = (x - o.x) / DT; o.vy = (y - o.y) / DT; o.x = x; o.y = y; }, g = groundAt, bx = X + s * 3.6, nx = X + s * 5.2, top = g(X) + 8.4, heart = g(X) + CHIEF[k].heart;
  for (const o of S.bodies) if (o.actT > 0 && (o.actT -= DT) <= 0) o.act = ''; f.t = T < FIN.hit ? T : T - FIN.hit;
  if (T < FIN.back) [[n, nx], [b, bx]].forEach(([o, to], i) => { const q = ease(0, FIN.back), [x0, y0] = from[i], x = x0 + (to - x0) * q; put(o, x, y0 + (g(to) - y0) * q + Math.sin(q * Math.PI) * 1.3); o.ground = q >= 1; });
  else if (T < FIN.lift) { put(n, nx + (bx + s * .7 - nx) * ease(1, FIN.lift), 0); n.y = g(n.x); put(b, bx, g(bx)); n.ground = b.ground = true; n.vy = b.vy = 0; n.face = b.face = -s; }
  if (on(1.3)) emit('broar', X, g(X) + 4, { kind: k });
  if (on(FIN.lift)) { b.carry = n.held = true; Object.assign(n, { heldT: 0, fx: n.x - b.x, fy: 0 }); emit('lift', b.x, b.y + 1.6); }
  if (n.held) carryAlong();
  if (on(FIN.toss)) { n.held = b.carry = false; n.x0 = n.x; n.y0 = n.y; b.act = 'throw'; b.actT = .4; emit('throw', b.x, b.y + 2); emit('power', b.x, b.y + 1, { who: 'dunn' }); }
  if (T >= FIN.toss && T < FIN.dive) { const q = clamp((T - FIN.toss) / (FIN.dive - FIN.toss), 0, 1), u = 1 - (1 - q) ** 2.4; put(n, n.x0 + (X + s * .5 - n.x0) * q, n.y0 + (top - n.y0) * u); n.ground = false; n.star = q > .5 ? .5 : 0; }
  if (T >= FIN.toss && T < FIN.hit) { put(b, bx + (X + s * 2.5 - bx) * ease(2.2, FIN.meet), g(b.x)); b.vx = T < 2.2 || T > FIN.meet ? 0 : b.vx; b.vy = 0; b.titan = 1; b.face = -s; }
  if (on(2.05)) emit('power', n.x, n.y + .5, { who: 'fitch' }); if (on(FIN.meet)) emit('held2', X + s * 1.8, g(X) + 2);
  if (T >= FIN.dive && T < FIN.hit) { const q = ((T - FIN.dive) / (FIN.hit - FIN.dive)) ** 2; n.star = 0; n.dash = .1; n.comet = true; n.ddx = -s * 4; n.ddy = -21; put(n, X + s * .5, top + (heart + .6 - top) * q); }
  if (on(FIN.hit - .2)) { b.act = 'punch'; b.combo = 2; b.actT = .5; }
  if (on(FIN.hit)) { setFoe(f, 'dying'); emit('dying', X, heart); emit('finhit', X + s * .5, heart, { kind: k }); n.dash = 0; n.comet = false; }
  if (T >= FIN.hit) { const q = clamp((T - FIN.hit) / .85, 0, 1), to = X + s * 5.4; put(n, X + s * .5 + (to - X - s * .5) * q, (heart + .6) * (1 - q) + g(to) * q + Math.sin(q * Math.PI) * 2.6); n.ground = q >= 1; if (n.ground) n.vx = n.vy = 0; b.titan = T < 4.3 ? .5 : 0; put(b, X + s * (2.5 + 1.3 * ease(4, 4.7)), g(b.x)); b.vy = 0; b.ground = true; if (q >= 1) n.face = b.face = -s; }
  if (T >= FIN.end) { f.dead = true; S.tier = S.met = undefined; S.mode = 'play'; S.modeT = 0; S.fin = null; S.trail = []; for (const o of S.bodies) Object.assign(o, { vx: 0, vy: 0, titan: 0, inv: 1, wait: false }); emit('foedead', X, g(X) + 2, { kind: k }); }
}
// ---- the crossing. Both aboard and the lamp lit, the boat goes; from then on the deck is the whole world and the river brings the trouble.
//  she rides the water: swells, slipways that throw her into the air, and rocks. Asta's slam lifts her bow over a rock; without it she strikes.
//  logs stop her until Asta breaks them, thorns until Yuno burns them. Pikes leap the deck. Her light opens the floating lamps, and those mend you both.
//  the giant: slam (get out from under it; hit the claw while it is down), rake (jump), shots (keep moving), rocks (Asta can send them back), grab (his fists, then her light).
const HIT = { slam: 1.15 }, SPAN = { rise: 3.6, slam: 2.5, rake: 2.4, shots: 3, rocks: 3.3, sulk: 1.5, grab: 1e9 }, SHOTS = [.95, 1.6, 2.25], WEIR = 7.2, soft = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
// height of the water above its level. The shader in world.js draws the same waves
const waterAt = (x, t = S.t) => soft(258, 300, x) * (1 - soft(484, 500, x)) * (.24 * Math.sin(x * .5 - t * 1.4) + .2 * Math.sin(x * .23 + t * .7));
function bedAt(x) {      // whatever is highest under the keel: water, slipway, or a rock she was lifted onto
  let y = waterAt(x); for (const w of LEVEL.river.weirs) if (x > w && x < w + WEIR) y = Math.max(y, (x - w) * .25); for (const o of S.drift) if (o.over && Math.abs(x - o.x) < 1.8) y = Math.max(y, 1.45 * (1 - ((x - o.x) / 1.8) ** 2)); return y;
}
const rockAhead = (r = 17) => S.boat.sail && S.drift.find(o => !o.done && o.k === 'snag' && o.x > S.boat.x && o.x - S.boat.x - S.boat.l < r);
function moor(cx) {      // where the boat waits for this checkpoint
  const R = LEVEL.river, on = cx > R.from && cx < R.lip, past = cx >= R.lip; S.boat = { x: on ? cx : past ? R.land - 3 : R.dock, y: past ? -4.2 : R.deck, vy: 0, r: 0, air: 0, up: 0, l: past ? 0 : 4.6, dx: 0, v: on ? 4 : 0, sail: on, giant: on && cx > R.meet, act: '', t: 0, m: 0, side: 1, n: on ? R.beats.filter(b => b[0] < cx + 1).length : 0, idle: 0, was: '', stop: '' };
  for (const o of S.drift) { o.done = past || on && o.x < cx + 6; o.over = false; }
}
function ride(B) {      // she floats, climbs, flies and falls
  const bow = bedAt(B.x + 3.6), mid = bedAt(B.x), aft = bedAt(B.x - 3.6), floor = LEVEL.river.deck + Math.max((bow + aft) / 2, mid), y0 = B.y, lip = LEVEL.river.weirs.some(w => B.x > w + WEIR && B.x - B.dx <= w + WEIR); B.up = Math.max(0, B.up - DT);
  if (lip) { B.vy = 6.6; emit('launch', B.x, B.y); } B.vy -= 20 * DT; B.y += B.vy * DT;
  if (B.y <= floor && !lip) { if (B.air > .12 && B.vy < -2) emit('bsplash', B.x, B.y, { hard: -B.vy }); B.y = floor; B.vy = clamp((floor - y0) / DT, -2, 2.4); B.air = 0; } else if (B.y > floor + .1) B.air += DT;
  B.r += ((B.air ? clamp(B.vy * .05, -.3, .3) : Math.atan2(bow - aft, 7.2)) + (B.up > .35 ? .2 : 0) - (B.act === 'grab' ? .07 : 0) - B.r) * (1 - Math.exp(-11 * DT));
}
const aboard = b => Math.abs(b.x - S.boat.x) < S.boat.l, sulk = () => { if (S.boat.act !== 'grab') { S.boat.act = 'sulk'; S.boat.t = 0; } };
function stepRiver() {
  const B = S.boat, R = LEVEL.river, prey = S.bodies.filter(b => !b.gone && !b.held); B.dx = 0; if (!B.l) return;
  if (!B.sail) { if (S.on.ferry && S.bodies.every(b => !b.gone && (b.held || b.ground) && b.x > B.x - B.l + .5)) { B.sail = true; S.trail = []; for (const b of S.bodies) b.path = b.safe = null; emit('sail', B.x, B.y); } return; }
  const rock = S.drift.find(o => !o.done && o.k === 'snag' && B.x + B.l > o.x - .6); if (rock) { rock.done = true; if (B.up > 0 || B.air) { rock.over = true; emit('scrape', rock.x, B.y); } else { B.v = -4; B.vy = 2; emit('strand', rock.x, B.y); for (const b of prey) if (b.ground) hurt(b, 1, rock.x); } }
  const jam = S.drift.find(o => !o.done && /logs|thorns/.test(o.k) && B.x + B.l > o.x - .7), claw = S.foes.find(f => f.k === 'claw' && !f.dead), stop = claw ? 'claw' : jam ? jam.k : ''; if (stop && stop !== B.stop) emit(claw ? 'held' : 'bump', B.x + (claw ? -B.l : B.l), B.y, { how: stop }); B.stop = stop;
  const race = B.n >= R.beats.length || R.weirs.some(w => B.x > w - 17 && B.x < w + 12); B.v += clamp((stop ? 0 : race ? 9.4 : B.giant ? 6.2 : 5.2) - B.v, (stop ? -14 : -3) * DT, 4.2 * DT); B.dx = B.v * DT; B.x += B.dx; S.trail = []; ride(B);
  for (const b of S.bodies) { b.x += B.dx; if (b.fell) b.fell.x += B.dx; } for (const q of S.bolts) q.x += B.dx; for (const f of S.foes) if (f.deck) { f.x += B.dx; f.a = B.x - B.l; f.b = B.x + B.l; }
  if (B.x > R.lip) { enter('falls'); B.y = R.deck; B.r = 0; S.foes = S.foes.filter(f => !f.deck); S.bolts = []; B.act = ''; S.retry = 0; for (const b of S.bodies) Object.assign(b, { gone: 0, held: false, carry: false, fell: null, puppet: true, off: b.gone ? 0 : b.x - B.x }); emit('falls', B.x, B.y); return; }
  B.t += DT; if (B.act && B.t > SPAN[B.act]) { B.act = ''; B.t = 0; } if (S.retry) return;
  if (!B.act) {
    const next = R.beats[B.n]; B.idle = stop && !claw && B.giant ? B.idle + DT : 0;
    let k = next && B.x >= next[0] && !stop ? (B.n++, next[1]) : B.idle > 1.7 ? 'any' : ''; if (k === 'any') { const c = ['slam', 'rake', 'shots'].filter(q => q !== B.was); k = c[Math.floor(chance() * c.length)]; }
    if (k) { B.act = B.was = k; B.t = 0; B.idle = 0; B.side = chance() < .5 ? -1 : 1; B.p = Math.floor(chance() * 2); if (k === 'rise') B.giant = true; emit('river', B.x, B.y, { a: k }); }
    if (k === 'board') { B.act = ''; for (const s of [-1, 1]) { const f = newFoe('gloom', B.x + s * 3.4, B.x - B.l, B.x + B.l); f.deck = true; S.foes.push(f); emit('rise', f.x, f.y, { kind: 'gloom' }); } }
    if (k === 'pike') { B.act = ''; const f = newFoe('pike', B.x, 0, 0); f.deck = true; f.st = 'swim'; f.side = B.side; f.left = B.giant ? 1 : 2; S.foes.push(f); }
    if (k === 'grab') { const f = newFoe('claw', B.x - B.l + 1, B.x - B.l, B.x + B.l); f.deck = true; f.waves = []; S.foes.push(f); }
  }
  const p = prey[B.p % prey.length], at = s => B.t >= s && B.t - DT < s, hit = (r, high) => { for (const b of prey) if (Math.abs(b.x - B.x - B.m) < r && b.y < B.y + high) hurt(b, 1, B.x + B.m); }; if (!p) return;
  const follow = v => { B.m += clamp(clamp(p.x - B.x, -3.6, 3.6) - B.m, -v * DT, v * DT); };
  if (B.act === 'slam') { if (B.t < .7) follow(14); if (at(HIT.slam)) { emit('rslam', B.x + B.m, B.y); hit(1.5, 2.4); } }
  if (B.act === 'rake') { B.m = B.side * (6 - 12 * clamp((B.t - 1) / .85, 0, 1)); if (at(1)) emit('rrake', B.x + B.m, B.y, { dir: -B.side }); if (B.t > 1 && B.t < 1.85) hit(.8, .95); }
  if (B.act === 'shots') { const i = SHOTS.findIndex(s => B.t < s + .05); if (i >= 0) { const q = prey[(B.p + i) % prey.length]; if (B.t < SHOTS[i] - .3) B.m += clamp(clamp(q.x - B.x, -4.2, 4.2) - B.m, -26 * DT, 26 * DT); if (at(SHOTS[i])) { emit('rshot', B.x + B.m, B.y); hit(1.1, 2.6); } } }
  if (B.act === 'rocks') for (let i = 0; i < 3; i++) if (at(.75 + i * .75)) { const q = prey[(B.p + i) % prey.length], T = 1.25, x = B.x + 1, y = B.y + 8.5; S.bolts.push({ x, y, vx: (clamp(q.x, B.x - 3.8, B.x + 3.8) - x) / T, vy: (.4 - 8.5) / T + 7 * T, g: 14, t: 0, mine: false, rock: true }); emit('rthrow', x, y); }
}
function stepPike(f, prey) {      // a fin alongside, then teeth across the whole deck. Jump it, or hit it as it comes
  const B = S.boat, k = clamp(f.t / 1.15, 0, 1), end = () => { if (--f.left > 0) { f.side *= -1; setFoe(f, 'swim'); } else f.dead = f.gone = true; }; f.dir = -f.side; f.air = f.st === 'fly';
  if (f.st === 'reel') { f.vy -= 22 * DT; f.y += f.vy * DT; f.x += f.vx * DT; if (f.y < B.y - 1.6) end(); return; }
  if (f.st === 'swim') { f.x = B.x + f.side * (6.6 - 1.2 * Math.sin(f.t * 5) ** 2); f.y = B.y - 1.5; if (f.t > 1.15) { setFoe(f, 'fly'); emit('pike', f.x, B.y, { dir: f.dir }); } return; }
  f.x = B.x + f.side * 6.6 * (1 - 2 * k); f.y = B.y - 1 + 1.75 * Math.sin(k * Math.PI) ** .7; f.vy = Math.cos(k * Math.PI) * 5;
  for (const b of prey) if (Math.abs(b.x - f.x) < .7 && b.y < f.y + .55 && b.y + b.h > f.y) hurt(b, 1, f.x - f.dir); if (k >= 1) { emit('dive', f.x, B.y); end(); }
}
function stepClaw(f, prey) {      // it has the stern. Every few seconds it wrenches, and the shock runs down the deck
  f.y = groundAt(f.x); f.vx = 0; const g = f.y; if (f.open && (f.open -= DT) <= 0) { f.open = 0; f.armor = 4; setFoe(f, 'prowl'); emit('regrow', f.x, g + 1); }
  if (f.st !== 'reel' && f.t > 3) { f.t = 0; f.st = 'prowl'; f.waves.push({ x: f.x + 1.2, d: 1, t: 0 }); emit('wrench', f.x, g); }
  for (const w of f.waves) { w.t += DT; w.x += 7 * DT; for (const b of prey) if (Math.abs(b.x - w.x) < .5 && b.y < g + .45) hurt(b, 1, w.x - 1); } f.waves = f.waves.filter(w => w.x < f.b);
}
// where to be on the deck, for whoever plays alone (and for the bots)
function mind(b) {
  const B = S.boat, x = b.x - B.x, d = x - B.m, away = Math.abs(x) > 2.8 && Math.sign(d || 1) === Math.sign(x) ? -Math.sign(x) : Math.sign(d) || 1, leap = { x: 0, jump: b.ground, hold: true }, T = S.foes.find(f => f.k === 'pike' && f.st === 'fly' && !f.dead && (b.x - f.x) * f.dir > -.2 && (b.x - f.x) * f.dir < 4.4), rock = rockAhead(), C = S.foes.find(f => f.k === 'claw' && !f.dead);
  if (b.kind === 'dunn' && rock && !B.up && !b.act) return rock.x - B.x - B.l < B.v * .85 ? { x: 0, act: true } : null; if (T && b.kind === 'dunn') return Math.abs(b.x - T.x) < 3.4 ? { x: 0, hit: true, turn: -T.dir } : { x: 0 };
  if (T || C && C.waves.some(w => b.x > w.x - .3 && b.x - w.x < 2.2) || B.act === 'rake' && B.t > .95 && B.t < 1.8 && d * B.side < .3 && Math.abs(d) < 3.2) return leap;
  if (B.act === 'slam' && B.t < 1.2 && Math.abs(d) < 2) return { x: Math.abs(d) < .8 ? (x > 0 ? -1 : 1) : away };
  if (B.act === 'shots' && Math.abs(d) < 1.7) return { x: Math.abs(x) > 3 ? -Math.sign(x) : away };
  const q = S.bolts.find(q => q.rock && !q.mine && q.vy < 0 && Math.abs(q.x + q.vx * .25 - b.x) < 1.6 && q.y < b.y + 4.5); if (q) return b.kind === 'dunn' ? { x: 0, hit: q.y < b.y + 3, turn: Math.sign(q.x - b.x) } : { x: Math.sign(x - (q.x + q.vx * .3 - B.x)) || 1 };
  if (B.stop === 'logs' && b.kind === 'dunn') return x < 3.6 ? { x: 1 } : { x: 0, hit: true, turn: 1 }; if (B.stop === 'thorns' && b.kind === 'fitch') return x < 2 ? { x: 1 } : { x: 0, act: !b.cool };
  if (b.kind === 'fitch' && !b.cool && S.drift.some(o => !o.done && o.k === 'lamp' && Math.abs(o.x - b.x) < 5)) return { x: 0, act: true };
  return null;
}
// how to stay out of its way, for whoever plays alone (and for the bots in test.js)
function wary(b, f) {
  const d = b.x - f.x, side = Math.sign(d) || 1, front = side === f.dir, w = (f.waves || []).find(w => (b.x - w.x) * w.d > -.3 && Math.abs(b.x - w.x) < 1.7), q = S.bolts.find(q => q.g && !q.mine && Math.abs(q.x + q.vx * .25 - b.x) < 1.1 && q.y < b.y + 5);
  if (w) return { x: 0, jump: b.ground, hold: true };
  if (f.st === 'pound' && f.t < 1 && Math.abs(b.x - f.mx) < 2) return { x: Math.sign(b.x - f.mx) || side };
  if (f.st === 'leap' && f.t < 1.5 && Math.abs(b.x - f.mx) < 2.6) return { x: Math.sign(b.x - f.mx) || (b.x > (f.a + f.b) / 2 ? -1 : 1) };
  if (f.st === 'sweep' && f.t > .52 && f.t < .98 && front && Math.abs(d) < 4.8) return { x: 0, jump: b.ground, hold: true };
  if (f.st === 'breath' && f.t < 2.65 && front) return Math.abs(d) < (f.t < .8 ? 5 : 1.2) ? { x: -side } : Math.abs(d) < 8 ? { x: side } : { x: 0 };
  const reach = Math.abs(d), hop = { x: 0, jump: b.ground, hold: true }, off = c => ({ x: Math.sign(b.x - c) || (b.x > (f.a + f.b) / 2 ? -1 : 1) }), blade = S.bolts.find(q => q.blade && !q.mine && (b.x - q.x) * q.vx > 0 && Math.abs(b.x - q.x) < Math.abs(q.vx) * .24);
  if (blade || f.st === 'tongue' && f.t > .6 && f.t < 1.1 && front && reach < 8.6 || f.st === 'cross' && f.t > .62 && f.t < 1.1 && front) return hop;
  if (f.st === 'gulp' && f.t < 2.4 && front && reach < 9.5) return { x: side };
  if (f.st === 'stab' && f.t < 1.4 && f.t > .3 && Math.abs(b.x - f.mx) < 1.7 || f.st === 'vanish' && f.t > 1.02 && f.t < 1.52 && Math.abs(b.x - f.mx) < 2) return off(f.mx);
  if (f.st === 'drop' && f.t > .6 && f.t < 2.32) return Math.abs(b.x - f.mx) < 3 ? off(f.mx) : { x: 0 };
  return q && b.kind === 'fitch' ? { x: Math.sign(b.x - q.x) || 1 } : null;
}
function stepFight() {
  const all = S.bodies.filter(b => !b.gone), F = S.fight;
  // a fight needs both: whoever runs ahead brings the other along
  const L0 = !F && all.length === 2 && LEVEL.fights.find((L, i) => !S.won[i] && all.some(b => b.x > L.to - 1.2 && b.x < L.to) && all.some(b => b.x < L.from + 1.2)), [far, mate] = all.slice().sort((a, b) => a.x - b.x);
  S.lean = L0 && mate.ground && !sealed(far, mate) ? (S.lean || 0) + DT : 0; if (S.lean > .35) { S.lean = 0; Object.assign(far, { gone: .9, brace: null, wait: false, path: null }); emit('lost', far.x, far.y, { who: far.kind, how: 'far' }); }
  LEVEL.fights.forEach((L, i) => {
    if (S.won[i]) return; const here = F && F.i === i;
    for (const b of all) { if (b.x > L.to - .6 && b.x < L.to + 3) { b.x = L.to - .6; b.vx = Math.min(b.vx, 0); if (b.dash > 0) b.dash = DT / 2; } if (here && b.x < L.from + .6) { b.x = L.from + .6; b.vx = Math.max(b.vx, 0); if (b.dash > 0) b.dash = DT / 2; } }
    if (!F && all.length === 2 && all.every(b => b.x > L.from + 1.2 && b.x < L.to) && all.some(b => b.ground)) { S.fight = { i, wave: S.met ? L.waves.length - 1 : 0, t: -.3 }; emit('fight', (L.from + L.to) / 2, groundAt(L.from + 1), { i }); }
  });
  if (!F) return; const L = LEVEL.fights[F.i]; F.t += DT; if (F.t < .5 || S.foes.some(f => f.fight && !f.dead) || S.retry) return;
  if (F.wave < L.waves.length) { for (const [k, at, v] of L.waves[F.wave]) { const f = newFoe(k, L.from + 1 + at * (L.to - L.from - 2), L.from, L.to, v); f.fight = true; f.pause = .3 + chance(); S.foes.push(f); emit('rise', f.x, f.y, { kind: k }); } F.wave++; F.t = 0; }
  else { if (!F.hit) { emit('flawless', (L.from + L.to) / 2, groundAt((L.from + L.to) / 2) + 2); if (S.stolen) for (const b of S.bodies) b.pw = 1; } S.won[F.i] = true; S.fight = null; S.bolts = []; S.trail = []; for (const b of S.bodies) { if (b.gone && b.fell) comeBack(b); b.hp = b.max; b.wait = false; } emit('cleared', (L.from + L.to) / 2, groundAt((L.from + L.to) / 2), { i: F.i }); const K = SKILLS.findIndex(k => k.won === F.i); if (K >= 0) emit('skill', S.bodies[SKILLS[K].who].x, S.bodies[SKILLS[K].who].y + 1, { n: K }); }
}
// playing alone, the other one fights beside you
function ally(b) {
  if (!S.fight && !S.boss && !S.boat.sail) return null; const lead = S.bodies[S.lead]; b.think = Math.max(0, b.think - DT); if (b.held || b.carry || b.brace) return null;
  if (lead.gone && lead.fell) return { x: Math.abs(lead.fell.x - b.x) > .9 ? Math.sign(lead.fell.x - b.x) : 0 };
  if (b.pw >= 1 && S.fight && foes().length) return { x: 0, pow: true }; { const w = S.boss && hopWolf(b); if (w) return w; } if (S.boss && /down|pinned/.test(S.boss.state)) return null; const fitch = b.kind === 'fitch', all = foes().filter(f => f.fight || Math.abs(f.x - b.x) < 15);
  if (S.boat.sail) { const m = mind(b); if (m) { if (m.turn && !b.act) b.face = m.turn; return m; } if (!all.length) return { x: Math.abs(lead.x - b.x) > 2.4 ? Math.sign(lead.x - b.x) : 0 }; } if (!all.length) return null;
  const B = chiefNow();
  if (B) {
    const run = wary(b, B); if (run) return run; const d = B.x - b.x, far = Math.abs(d), to = Math.sign(d) || 1; if (/rise|roar|dying/.test(B.st)) return { x: far < 6 ? -to : 0 };
    if (fitch && (B.eat || B.t > .3 && B.t < THROAT[B.st]) && far < 5 && !b.cool) return { x: 0, act: true };
    if (all.every(f => f === B)) { if (fitch && (B.armor || B.st === 'last' && lead.kind === 'dunn')) return { x: B.st === 'last' ? Math.abs(lead.x - b.x) > 1 ? Math.sign(lead.x - b.x) : 0 : far < 5 ? -to : far > 7 ? to : 0 }; if (!fitch && B.st === 'last') return { x: 0 }; }
  }
  const f = nearest(b, 30, f => fitch ? !f.armor : f.k !== 'shade' || f.stun) || nearest(b, 30); if (!f) return null; const d = f.x - b.x, far = Math.abs(d), to = Math.sign(d) || 1;
  if (fitch && f.armor) return { x: far < 3.4 ? -to : far > 5.5 ? to : 0, act: !b.cool && !f.numb && far < 5 };
  const near2 = far < (fitch ? 3.4 : 1.7), out = { x: near2 ? 0 : to, hold: false }; if (near2 && !b.think) { b.face = to; out.hit = true; b.think = fitch ? .7 : b.combT > 0 && b.combo === 2 ? .9 : .34; } if (fitch && !b.cool && !f.numb && far < 4.5 && all.length > 1) out.act = true;
  return out;
}

// ---- one player: the other follows your exact path, unless they could not have made that jump
function follow(b, lead) {
  const T = S.trail; let last = T[T.length - 1];
  if (!last || Math.hypot(last.x - lead.x, last.y - lead.y) > .12) T.push({ x: lead.x, y: lead.y, g: lead.ground });
  if (T.length > 900) T.shift();
  if (b.wait || b.brace || b.held || b.carry || b.act === 'slam' || lead.held || lead.gone) return null;
  if (Math.abs(lead.x - b.x) < 1.5 && Math.abs(lead.y - b.y) < 1.2) { if (b.ground) T.length = 0; return null; }
  const ride = !b.path && b.ground && lead.y > b.y + 1.2 && S.lifts.find(l => !l.rot && S.on[l.id] && Math.abs(l.x - b.x) < 7 && lead.y > l.y1 - 1);
  if (ride) { T.length = 0; return { x: Math.abs(ride.x - b.x) > .3 ? Math.sign(ride.x - b.x) : 0, y: 0 }; }
  if (b.ground && !b.path) {
    const i = T.findIndex(p => Math.hypot(p.x - b.x, p.y - b.y) < .5);
    if (i > 0) T.splice(0, i);
  }
  if (b.path) return null;
  const n = T[0]; if (!n) return null; const dir = Math.sign(n.x - b.x), ahead = b.x + dir * .55, floor = Math.max(groundAt(ahead), ...platforms().filter(([l, r, y]) => ahead > l && ahead < r && y < b.y + .6).map(p => p[2]));
  if (n.g && !(b.ground && Math.abs(n.x - b.x) > .6 && floor < b.y - 2 && n.y > floor + 1.5)) {      // never walk into a gap towards where the other landed: jump it
    if (Math.abs(n.x - b.x) < .25) { T.shift(); return { x: Math.sign((T[0] || lead).x - b.x), y: 0 }; }
    return { x: Math.sign(n.x - b.x), y: 0 };
  }
  if (!b.ground) { const off = lead.ground && lead.y < b.y + 2, t = T.find(p => p.g && !(off && S.bouncers.some(o => near(o, p, 1.1)))) || lead; return { x: Math.abs(t.x - b.x) > .2 ? Math.sign(t.x - b.x) : 0, y: 0, hold: true }; }
  const cap = S.bouncers.find(o => near(o, b, 1.8) && lead.y > b.y + 1.8); if (cap) return { x: Math.sign(cap.x - b.x), y: 0, hold: true };
  // an air stretch: would this body have managed it, and is the landing still there?
  const j = T.findIndex(p => p.g); if (j < 0) return null;
  let land = T[j]; const k = b.kind === 'fitch' ? [2.5, 9] : [2.05, 4.9], way = Math.sign(land.x - b.x);
  if (Math.abs(land.x - b.x) > k[1]) for (let q = k[1] - .4; q > 1.4; q -= .3) { const x = b.x + way * q, y = Math.max(groundAt(x), ...platforms().filter(([l, r]) => x > l + .4 && x < r - .4).map(p => p[2])); if (Math.abs(y - b.y) < 1.6) { land = { x, y }; break; } }      // the leader skipped across in one breath: go by the stones between
  const rise = Math.max(...T.slice(0, j + 1).map(p => p.y)) - b.y, run = Math.abs(land.x - b.x);
  const footing = Math.max(groundAt(land.x), ...platforms().filter(([l, r, y]) => land.x > l && land.x < r && Math.abs(y - land.y) < 1.2).map(p => p[2]));
  if (land.y - b.y > k[0] || run > k[1] || Math.abs(footing - land.y) > 1.3) return null;
  const up = Math.max(.35, land.y - b.y + .45), time = Math.max(.32, run / b.run);
  b.path = { t: 0, time: Math.max(time, .42 + up * .06), x0: b.x, y0: b.y, x1: land.x, y1: footing, up }; if (land === T[j]) T.splice(0, j + 1); emit('jump', b.x, b.y, { who: b.kind });
  return null;
}
function flyPath(b) {
  const p = b.path; p.t += DT / p.time; const k = Math.min(1, p.t), ox = b.x, oy = b.y;
  b.x = p.x0 + (p.x1 - p.x0) * k; b.y = p.y0 + (p.y1 - p.y0) * k + Math.sin(k * Math.PI) * p.up; b.vx = (b.x - ox) / DT; b.vy = (b.y - oy) / DT; b.ground = false; b.face = Math.sign(p.x1 - p.x0) || b.face;
  if (k >= 1) { b.path = null; b.vy = -1; b.vx = 0; b.y += .05; }
}

// ---- the world's own moves
function stepWorld() {
  const heavy = [S.dunn, S.fitch, ...S.boulders];
  for (const b of S.buttons) {
    const down = b.hard ? !!b.done : heavy.some(o => !o.gone && Math.abs(o.x - b.x) < 1 && Math.abs(o.y - b.y) < .45);
    if (down && !b.down) emit('button', b.x, b.y); b.down = down;
    if (!b.done && !b.hard) S.on[b.id] = down; if (down && b.keep) b.done = true;
  }
  if (S.on.twinA && S.on.twinB && !S.on.twin) { S.on.twin = true; for (const b of S.buttons) if (b.id.startsWith('twin')) b.done = true; emit('twin', 633.4, 3); }
  for (const g of S.gates) {
    const want = S.on[g.id] ? 1 : S.dunn.brace === g ? .58 : 0, was = g.open;
    g.open += clamp(want - g.open, -DT * 2.4, DT * 1.3); if (!was && g.open) emit('gate', g.x, g.y);
  }
  if (S.dunn.brace && S.on[S.dunn.brace.id]) S.dunn.brace = null;
  for (const l of S.lifts) {      // a lift sets off once someone stands on it, waits a beat for the friend, and stays up until it is empty
    if (l.rot) l.drive += S.on[l.id] ? DT : 0;
    else { const n = S.bodies.filter(b => !b.gone && b.on === l).length, up = n > 0 && !!S.on[l.id]; if (up !== l.up) { l.up = up; l.t = 0; } l.t += n > 1 ? 1 : DT; if (l.t > (l.k > 0 && l.k < 1 ? 0 : up ? .5 : .9)) l.k = clamp(l.k + (up ? DT : -DT) / 2, 0, 1); }
    placeLift(l);
  }
  for (const b of S.boulders) { if (b.y < -40) Object.assign(b, { x: b.x0, y: groundAt(b.x0), vy: 0 }); b.vy -= GRAV * DT; b.y += b.vy * DT; const g = groundAt(b.x); if (b.y <= g) { if (b.vy < -4) emit('thud', b.x, g); b.y = g; b.vy = 0; } }
  for (const b of S.blooms) if (b.open) { b.open = Math.max(0, b.open - DT); if (!b.open) emit('close', b.x, b.y); }
  for (const l of S.lilies) { const on = S.bodies.find(b => b.on === l); l.sink = clamp(l.sink + (on ? (on.kind === 'dunn' ? .75 : .12) : -.8) * DT, 0, 1); l.top = l.y - .06 * (on ? 1 : 0) - Math.max(0, l.sink - .55) * 2.4; }
  for (const p of S.planks) {
    if (p.vy && p.back && p.top < p.y - 14) { p.vy = p.fall = 0; p.top = p.y; emit('creak', p.x, p.y); }
    if (!p.fall && (S.dunn.on === p || p.back && S.fitch.on === p)) { p.fall = p.back ? .75 : p.x > 740 ? 0 : S.solo ? 1.7 : .8; if (p.fall) emit('creak', p.x, p.y); }   // Yuno is too light to break them
    if (p.fall > 0 && !p.vy && (p.fall -= DT) <= 0) { p.vy = -.1; emit('snap', p.x, p.y); }
    if (p.vy) { p.vy -= GRAV * DT; p.top += p.vy * DT; }
  }
  if (S.pads.length && S.pads.some((p, i) => p.to !== i % 2)) { S.padT = S.bodies.some(b => S.pads.includes(b.on)) ? 0 : (S.padT || 0) + DT; if (S.padT > 1.2) { S.pads.forEach((p, i) => p.to = i % 2); emit('creak', S.pads[0].x, S.pads[0].y); } } else S.padT = 0;
  for (const p of S.pads) { p.k = clamp(p.k + (p.to ? 1 : -1) * DT * 7, 0, 1); p.top = p.y + 1.25 - 1.05 * p.k; }
  for (const o of S.bells) o.t = Math.max(0, o.t - DT); for (const o of S.thorns) { if (o.open && (o.open = Math.max(0, o.open - DT)) === 0) emit('close', o.x, groundAt(o.x)); if (!o.open) for (const b of S.bodies) if (!b.gone && !b.held && Math.abs(b.x - o.x) < o.w / 2 && b.y < groundAt(o.x) + .55 && S.mode === 'play') { b.x += Math.sign(b.x - o.x || -1) * .1; hurt(b, 1, o.x); } }
  if (S.mode === 'play') for (const o of S.pends) if (!o.done) { const q = swing(o); for (const b of S.bodies) if (!b.gone && Math.hypot(b.x - q.x, b.y + b.h * .5 - q.y) < b.h * .3 + .7) { if (b.inv <= 0) emit('bump', q.x, q.y); hurt(b, 1, q.x); } }
  for (const o of S.props) if (!o.done && /pile|birds/.test(o.k)) for (const b of S.bodies) if (!o.done && !b.gone && Math.abs(b.x - o.x) < (o.k === 'birds' ? 4.5 : .9) && Math.abs(b.vx) > 1 && Math.abs(b.y - groundAt(o.x)) < 3) { o.done = true; emit(o.k, o.x, groundAt(o.x), { dir: Math.sign(b.vx) }); }
  for (const m of S.movers) { const x = m.x0 + m.amp * Math.sin(m.v * S.t); m.dx = x - m.x; m.x = x; }
  for (const r of S.rings) {
    r.t = Math.max(0, r.t - DT); if (r.id && !S.on[r.id]) continue;
    for (const b of S.bodies) if (!r.t && !b.ground && !b.held && !b.gone && !(b.climb > 0) && Math.hypot(b.x - r.x, b.y + b.h * .5 - r.y) < 1) { const a = r.a * Math.PI / 180; r.t = .5; Object.assign(b, { vx: Math.cos(a) * r.v, vy: Math.sin(a) * r.v, toss: Math.cos(a) * r.v, comet: true, flung: true, crash: false, hop: 0, aired: 0, dash: 0, path: null, coyote: 0, struck: [] }); b.face = Math.sign(b.vx) || b.face; emit('ring', r.x, r.y, { who: b.kind, a, n: S.rings.indexOf(r) }); }
  }
  if (S.mode === 'play') for (const o of LEVEL.brambles) for (const b of S.bodies) if (!b.gone && Math.hypot(b.x - o.x, b.y + b.h * .5 - o.y) < o.r + b.hw + .12) hurt(b, 1, o.x);
  stepFlood();
  for (const o of S.bouncers) o.squash = Math.max(0, (o.squash || 0) - DT * 3);
  for (const l of S.lights) if (!l.got) for (const b of S.bodies) if (!l.got && !b.gone && Math.hypot(b.x - l.x, b.y + b.h * .5 - l.y) < 1.15) { l.got = true; S.motes++; emit('mote', l.x, l.y, { n: S.motes }); if (S.motes % 25 === 0) { stout(); for (const b of S.bodies) b.hp = b.max; emit('stouter', l.x, l.y); } }
}

// The giant comes to the marsh to drink. While its head is down in the water it sees nothing: run. Then it lifts its head, lights
// its lamp and sweeps the shore, from ahead of them and back again. If the light finds Yuno in the open, it fires. If she stops behind stone she is safe, and so she is against Asta, as long as he stands as still as one.
const CATCH = 2.9, EYE = { walk: 1.1, drink: 3.1, warn: 3.9, look: 6.7, reach: 9, width: 3.2 };      // CATCH: how long the end takes. EYE: when each part of its round is over, and how far and wide the light goes
// The boilers under the shaft have burst: what comes up is hot, and it hurries when it is far behind
function stepFlood() {
  const L = LEVEL.flood, F = S.flood, P = S.bodies.filter(b => !b.gone); if (S.mode !== 'play' || S.retry) return;
  if (!F) { if (S.on.boil && !S.on[L.id] && P.length === 2 && P.every(b => b.x > L.from - 3) && P.some(b => b.x > L.from && b.x < L.to)) { S.flood = { y: L.y0 }; emit('boil', 540, -4); } return; }
  if (S.on[L.id]) { F.y -= 7 * DT; if (F.y < L.y0) S.flood = null; return; }
  const low = Math.min(...P.map(b => b.y)); F.y = Math.min(L.top - 1.6, F.y + clamp((low - F.y) * .24, .7, 2.6) * DT);
  for (const b of P) if (b.x > L.from - 1.4 && b.x < L.to && b.y < F.y - .15) { b.inv = 0; lose(b, 'scald'); }
  if (P.length === 2 && P.every(b => b.ground && b.y > L.top - .1)) { S.on[L.id] = true; emit('drain', 540, F.y); }
}
function stepEye() {
  const z = LEVEL.eye, [n, b] = S.bodies, inside = S.bodies.some(b => b.x > z.from - 4 && b.x < z.to);
  if (!S.eye) { if (inside && S.bodies.every(b => b.x > z.from - 7)) { S.eye = { t: 0, look: false, warn: false, drink: false, seen: 0, x: n.x - 5, aim: n.x, lamp: n.x }; emit('eye', n.x, 8); } return; }
  const e = S.eye; e.t += DT; const k = e.t % EYE.look, at = t => k >= t && k - DT < t;
  e.drink = k > EYE.walk && k < EYE.drink; e.warn = k >= EYE.drink && k < EYE.warn; e.look = k >= EYE.warn;
  if (k < EYE.walk) e.x += clamp((n.x + b.x) / 2 + 3 - e.x, 0, 10 * DT);      // it walks on along the shore, never back
  if (at(EYE.walk + .5) || at(EYE.walk + 1.2)) emit('sip', e.x + 2, LEVEL.water.y);
  if (e.warn) { e.aim = n.x; e.lamp = e.aim + EYE.reach; } if (at(EYE.warn)) emit('look', e.x, 6);
  if (e.look) e.lamp = e.aim + EYE.reach * Math.cos((k - EYE.warn) / (EYE.look - EYE.warn) * Math.PI * 1.5);
  const safe = n.gone || (n.held || near(n, b, 1.25)) && Math.abs(b.vx) < .8 || Math.abs(n.vx) < 3 && LEVEL.covers.some(c => Math.abs(n.x - c) < 1.3) || n.x < z.from || n.x > z.to; S.hidden = safe;
  e.seen = e.look && !safe && Math.abs(n.x - e.lamp) < EYE.width ? e.seen + DT : Math.max(0, e.seen - DT * 2);
  if (e.seen > .22) { emit('caught', n.x, n.y, { by: ending() }); S.frozen = S.retry = CATCH; e.seen = 0; }
  if (S.bodies.every(b => b.x > z.to)) { S.eye = null; emit('eyeend', z.to, 5); }
}
function stepHunt() {
  const z = LEVEL.hunt, front = Math.max(S.fitch.x, S.dunn.x), back = Math.min(S.fitch.gone ? 1e9 : S.fitch.x, S.dunn.gone ? 1e9 : S.dunn.x);
  if (!S.hunt) { if (S.bodies.every(b => b.x > z.from - 3) && front > z.from && front < z.to) { S.hunt = { x: front - 13.5, t: 0, strike: 3.2, mark: null, head: 0 }; emit('hunt', S.hunt.x, 8); } return; }
  if (S.fight) { S.hunt.x = Math.min(S.hunt.x, front - 13); S.hunt.mark = null; S.hunt.strike = 3; return; }      // even the giant will not go near what lives there
  if (!S.ran && !S.retry && front > CHASE.at && S.bodies.every(b => !b.gone)) return startRun(0, 0);
  const h = S.hunt; if (S.retry > 0) return; h.t += DT;      // its hand is full
  const gap = front - h.x; h.x += DT * (h.t < 1.5 ? 0 : clamp(gap * .66, 4.2, 8.8)); h.x = Math.min(h.x, front - 6.5);
  h.strike -= DT;
  if (!h.mark && h.strike <= 0 && h.t > 2.2) { const p = S.bodies.find(b => !b.gone && b.x === back) || S.dunn; h.n = (h.n || 0) + 1; h.mark = { x: p.x + (h.n % 2 || !(groundAt(p.x + 5) > -50) ? 1.7 : 3.4) + p.vx * .28, t: .95 };   // odd: outrun it. even, on solid ground: brake for it
    const g = groundAt(h.mark.x); h.mark.y = g > -50 ? g : p.y; emit('mark', h.mark.x, h.mark.y); }
  if (h.mark && (h.mark.t -= DT) <= 0) {
    emit('peck', h.mark.x, h.mark.y); for (const b of S.bodies) if (!b.gone && Math.abs(b.x - h.mark.x) < 1.25 && b.y < h.mark.y + 2.4) lose(b, 'peck');
    h.strike = 1.9; h.mark = null;
  }
  for (const b of S.bodies) if (!b.gone && b.x < h.x - .5) lose(b, 'peck');
  if (front > z.to) { S.hunt = null; emit('huntend', front, 8); }
}
// Bringing it back. The giant grabs for its heart; Asta pins the claw; he throws Yuno to the empty cage and she springs a latch. Three latches.
const WOLF = { swipe: 1, beam: .9 };
function hopWolf(b) {      // jump what comes along the ground
  const B = S.boss, st = B && B.state; if (!(st in WOLF)) return null; const v = st === 'swipe' ? B.side * 17 : B.side * 13.8 * (B.t - WOLF.beam < 1.3 ? 1 : -1), d = (b.x - B.m) * Math.sign(v); return B.t > WOLF[st] - .12 && d > -.8 && d < 1.2 + Math.abs(v) * .2 ? { x: 0, jump: b.ground, hold: true } : B.t < WOLF[st] ? { x: 0 } : null;
}
function stepBoss() {
  const B = S.boss; if (!B) return; B.t += DT; const A = LEVEL.arena, target = S.fitch.gone ? S.dunn : S.fitch;
  B.chest = groundAt(A.x) + 5.9; B.cx = B.mark - (B.mark > A.x ? 1 : -1) * 6.2;   // its open ribs, a body's length behind its jaws
  if (B.state === 'cry') { if (B.t > 3) { B.state = 'watch'; B.t = 0; } return; }
  // the fewer of its locks are left, the more it does between two bites: its paw along the ground, then its eyes
  const say = st => { B.state = st; B.t = 0; }, soon = at => B.t >= at && B.t - DT < at, touch = (r, high) => { for (const b of S.bodies) if (!b.gone && Math.abs(b.x - B.m) < r && b.y < groundAt(B.m) + high) hurt(b, 1, B.m); };
  if (B.state === 'watch' && B.t > 1.2 + .4 * B.locks) { const list = [, ['swipe', 'beam', 'swipe', 'aim'], ['swipe', 'aim', 'beam', 'aim'], ['aim']][B.locks] || ['aim'], st = list[(B.n = (B.n ?? -1) + 1) % list.length]; say(st); if (st === 'aim') { B.mark = clamp(target.x, A.x - 6.5, A.x + 6.5); emit('mark', B.mark, groundAt(B.mark)); } else { B.side = target.x > A.x ? 1 : -1; B.m = A.x - B.side * 9; emit('wolf', B.m, groundAt(B.m), { a: st }); } }
  else if (B.state === 'swipe') { const k = clamp((B.t - WOLF.swipe) / 1.05, 0, 1); B.m = A.x + B.side * (18 * k - 9); if (soon(WOLF.swipe)) emit('rrake', B.m, groundAt(B.m)); if (k > 0 && k < 1) touch(1, .95); if (B.t > 2.5) { say('watch'); B.t = 1; } }
  else if (B.state === 'beam') { const k = clamp((B.t - WOLF.beam) / 2.6, 0, 1), u = k < .5 ? k * 2 : 2 - k * 2; B.m = A.x + B.side * (18 * u - 9); if (soon(WOLF.beam)) emit('eyes', B.m, groundAt(B.m)); if (k > 0 && k < 1) touch(.7, .8); if (B.t > WOLF.beam + 3) { say('watch'); B.t = 1; } }
  else if (B.state === 'aim') { if (B.t < .55) B.mark = clamp(target.x, A.x - 6.5, A.x + 6.5); if (B.t > 1.25) { B.state = 'down'; B.t = 0; emit('peck', B.mark, groundAt(B.mark)); for (const b of S.bodies) if (!b.gone && Math.abs(b.x - B.mark) < 1.2 && b.y < groundAt(B.mark) + 2.2) hurt(b, 2, B.mark); } }
  else if (B.state === 'down' && B.t > 2.4) { B.state = 'watch'; B.t = .4; emit('lifted', B.mark, 0); }
  else if (B.state === 'pinned' && B.t > 9) { B.state = 'watch'; B.t = 0; emit('lifted', B.mark, 0); }
  else if (B.state === 'recoil' && B.t > 2.6) { B.state = 'watch'; B.t = 0; }
}

// ---- scenes and talk: plays the lists in tale.js
const cast = id => id === 'fitch' ? S.fitch : id === 'dunn' ? S.dunn : S.folk.find(f => f.id === id), has = k => !k || [].concat(k).every(k => S.on[k] || /^won\d/.test(k) && S.won[+k.slice(3)]), READ = s => 1.2 + s.length * .05;
function play(id) {
  if (S.fitch.held) { S.dunn.carry = S.fitch.held = false; Object.assign(S.fitch, { x: S.dunn.x + S.dunn.face * .9, vx: 0, vy: 0 }); S.fitch.y = groundAt(S.fitch.x); }
  enter('scene'); S.scene = { id, i: -1, t: 0 }; S.chat = null; S.skip = 0; S.disc = null; S.press = false; S.foes = S.foes.filter(f => f.home); next();
}
// carries out steps until one of them needs time; fast: the player is skipping
function next(fast) {
  const c = S.scene, L = TALE.scenes[c.id];
  while (S.scene === c) {
    c.t = 0; if (++c.i >= L.length) return over(); const [k, a, b, d, e] = L[c.i], q = cast(a), said = TALE.names[k] && typeof a === 'string';
    if (said) { if (!fast) { emit('say', cast(k).x, cast(k).y, { who: k }); return; } }
    else if (k === 'walk' || k === 'walk&') { if (q === S.fitch || q === S.dunn) q.walkTo = b; else q.to = b; if (fast) { q.x = b; q.y = groundAt(b); q.walkTo = q.to = null; } else if (k === 'walk') return; }
    else if (k === 'pose') { q.pose = b; if (d) q.dir = q.face = d; }
    else if (k === 'cam') S.view = L[c.i].length > 1 ? [a, b, d, e] : null;
    else if (k === 'pip') S.pip = L[c.i].length > 1 ? { x: a, y: b, mood: d } : null;
    else if (k === 'put') { q.x = b; q.y = groundAt(b); q.dir = q.face = d; q.to = q.walkTo = null; q.away = false; }
    else if (k === 'fx') { if (!fast || /home|gate/.test(a)) emit(a, b, d, { scene: true }); }
    else if (k === 'set') { S.on[a] = true; if (a === 'home') { S.stolen = S.cradle = false; S.boss = null; } }
    else if (k === 'unset') S.on[a] = false;
    else if (k === 'cut') { S.black = Math.max(S.black, .5); for (const [b, o] of [[S.fitch, .9], [S.dunn, -.5]]) Object.assign(b, { x: a + o, y: groundAt(a + o), px: a + o, vx: 0, vy: 0, ground: true, walkTo: null, on: null }); emit('cut', a, groundAt(a)); }
    else if (k === 'title') { S.title = a; if (!fast) { S.black = 2.9; emit('title', 0, 0); return; } }
    else if (k === 'go') { S.scene = null; tidy(); if (a === 'end') { S.mode = 'ended'; return emit('end', S.dunn.x, 0); } enter(a); if (a === 'finale') S.modeT = 2; return; }
    else if (k === 'wait') { if (!fast) return; }
    else throw Error('scene ' + c.id + ': what is ' + k + '?');
  }
}
function tidy() { S.view = S.pip = null; S.title = ''; S.trail = []; for (const b of S.bodies) { b.pose = b.walkTo = null; b.walk = 0; b.inv = 1; } for (const f of S.folk) f.pose = null; }
function over() { S.scene = null; tidy(); enter('play'); save0(); }
const save0 = () => emit('told', S.dunn.x, S.dunn.y);
function stepScene() {
  const c = S.scene; c.t += DT; for (const b of S.bodies) { const d = b.walkTo == null ? 0 : b.walkTo - b.x; b.walk = Math.abs(d) > .12 ? Math.sign(d) * .55 : 0; if (!b.walk) b.walkTo = null; }
  S.skip = S.hold ? S.skip + DT : 0; if (S.skip > 1.2) { S.skip = 0; S.black = .5; while (S.scene === c && S.mode === 'scene') next(true); return; }
  const [k, a, b] = TALE.scenes[c.id][c.i], q = cast(a);
  if (TALE.names[k] ? S.press && c.t > .3 || c.t > READ(a) * 1.7 + 1 : k === 'wait' ? c.t > a : k === 'title' ? c.t > 2.3 : k === 'walk' ? c.t > 9 || Math.abs(q.x - b) < .3 : true) next();
}
function stepTale() {
  const [n, d] = S.bodies, front = Math.max(n.x, d.x), up = !n.gone && !d.gone && !S.fight && !S.retry && !S.hunt && !S.cradle && !S.boat.sail && !S.boss;
  if (S.scene) return stepScene();
  if (S.mode !== 'play') return;
  if (up && S.seek < TALE.seek.length) { const [x, y] = TALE.seek[S.seek]; for (const b of S.bodies) if (Math.abs(b.x - x) < 1.5 && Math.abs(b.y + .7 - y) < 1.7) { emit('found', x, y); if (++S.seek === TALE.seek.length) return play('found'); break; } }
  if (up && (n.ground || d.ground)) { const k = TALE.starts.findIndex((c, i) => c.far && !S.told[i] && S.on[c.if] && front > c.at); if (k >= 0) { S.told[k] = true; return play(TALE.starts[k].id); } }
  if (up && Math.abs(n.x - d.x) < 9 && Math.abs(n.y - d.y) < 3 && (n.ground || n.held) && d.ground) {
    if (!S.on.leave0 && has(['fA', 'fB'])) return play('lampnight'); if (!S.on.lamps && has(['lampA', 'lampB', 'lampC'])) return play('lamps');
    const k = TALE.starts.findIndex((c, i) => !S.told[i] && !c.far && front > c.at && has(c.if)); if (k >= 0) { S.told[k] = true; return play(TALE.starts[k].id); }
    if (!S.stolen && !S.on.home && front > LEVEL.theft && has('tockwith')) return enter('heist');
  }
  const C = S.chat; if (C) { const L = TALE.chats[C.k].say[C.i]; if (!L || S.fight) return void (S.chat = null); C.t += DT; if (C.t > READ(L[1]) + .4) { C.i++; C.t = 0; if (TALE.chats[C.k].say[C.i]) emit('say', n.x, n.y, { who: TALE.chats[C.k].say[C.i][0] }); } return; }
  if (S.fight || S.retry || n.gone || d.gone) return; const o = TALE.starts.length, k = TALE.chats.findIndex((c, i) => !S.told[o + i] && front > c.at && front < c.till && has(c.if) && !(c.not && S.on[c.not]));
  if (k >= 0) { S.told[o + k] = true; S.chat = { k, i: 0, t: 0 }; emit('say', n.x, n.y, { who: TALE.chats[k].say[0][0] }); }
}
function stepFolk() {
  for (const f of S.folk) {
    if (f.id === 'tock' && S.on.tockwith && !S.on.tockoff && !S.scene && !S.on.home) {      // he keeps up as well as he can
      const b = S.bodies.slice().sort((a, b) => a.x - b.x).find(b => !b.gone && !b.held) || S.dunn, want = b.x - 1.7; if (Math.abs(want - f.x) > 16) { f.x = want; f.y = b.y; } f.to = Math.abs(want - f.x) > (f.to == null ? 1.6 : .3) ? want : null; f.run = 1 + Math.abs(want - f.x) * .5;
    } else if (f.id !== 'tock' || S.scene) f.run = 1;
    const ox = f.x; if (f.to != null) { const d = f.to - f.x; f.x += clamp(d, -2.7 * f.run * DT, 2.7 * f.run * DT); f.dir = Math.sign(d) || f.dir; if (Math.abs(d) < .05) f.to = null; } f.vx = (f.x - ox) / DT;
    let g = groundAt(f.x); if (!(g > -50) || f.id === 'tock' && S.dunn.y > g + 1.5) for (const [l, r, y] of platforms()) if (f.x > l && f.x < r && y < S.dunn.y + 1) g = Math.max(g, y); f.y += clamp((g > -50 ? g : S.dunn.y) - f.y, -12 * DT, 12 * DT);
  }
}

// ---- the turning points, told only by what happens
const enter = mode => { S.mode = mode; S.modeT = 0; for (const b of S.bodies) Object.assign(b, { act: '', actT: 0, walk: 0, brace: null, path: null, dash: 0, comet: false, hp: b.max }); emit('scene', S.dunn.x, S.dunn.y, { mode }); };
const hop = (n, b, to, h, t) => { const k = clamp(t, 0, 1); n.x = b.x + (to - b.x) * k; n.y = (b.y + h) * (1 - k) + groundAt(to) * k + Math.sin(k * Math.PI) * .5; n.vy = k < .4 ? 3 : -3; n.ground = k >= 1; };      // down from his arms
const PRE = 4;      // how long she climbs before the old clock of the theft starts
function stepStory() {
  const { fitch, dunn } = S, was = S.modeT; S.modeT += DT; const at = t => was < t && S.modeT >= t;
  if (S.mode === 'play') {
    if (Math.max(fitch.x, dunn.x) > LEVEL.fall && !S.woke && !S.cradle) {
      for (const p of S.planks) if (p.x > 742 && !p.vy) p.vy = -.1;
      enter('plunge'); S.hunt = null; S.retry = 0;
      for (const b of S.bodies) Object.assign(b, { gone: 0, held: false, carry: false, puppet: true, x0: b.gone ? 749 : b.x, y0: Math.max(b.y, 5) });
    }
    if (S.cradle && dunn.x > LEVEL.rekindle) enter('rekindle');
    if (S.woke && !S.boss && S.bodies.every(b => !b.gone && b.x > LEVEL.arena.from + 1)) { S.boss = { state: 'cry', t: 0, locks: 3, mark: LEVEL.arena.x, chest: 0 }; emit('cry', LEVEL.arena.x, 0); }
    if (S.boss && S.boss.state === 'open') { enter('restore'); S.boss.t = 0; }
  } else if (S.mode === 'heist') {          // she cuts the heart out of a sleeping giant, he catches her, and the lights go out
    const T = S.modeT - PRE, at = t => was - PRE < t && T >= t; if (was === 0) S.black = .6; dunn.face = -1; dunn.x = 5.2; dunn.y = groundAt(5.2); dunn.ground = true; fitch.vx = fitch.vy = 0; if (at(-3.4)) emit('throw', dunn.x, dunn.y + 2); for (let i = 0; i < 3; i++) if (at(-1.9 + i * 1.1)) emit('latch', 2.4, 3, { n: i }); if (at(2.2)) emit('stir', 1, 6);
    if (T < 4.3) { const k = clamp((T - 3.4) / .9, 0, 1); fitch.x = 2.4 + 2.8 * k; fitch.y = groundAt(2.4) + 3 - k * (3 - HOLD) + Math.sin(k * Math.PI) * 1.4; }
    if (at(3.4)) { S.stolen = true; S.on.tockwith = false; emit('snatch', fitch.x, fitch.y); } if (at(4.3)) { fitch.held = dunn.carry = true; fitch.heldT = 9; emit('lift', dunn.x, dunn.y + 1.6); }
    if (at(5)) emit('dark', 0, 3); if (at(7)) emit('waken', 1, 6); carryAlong();
    if (T > 8.6) { fitch.held = dunn.carry = false; dunn.face = fitch.face = 1; hop(fitch, dunn, 6.6, HOLD, (T - 8.6) / .6); }
    if (T > 9.2) { S.cp = LEVEL.checkpoints.indexOf(7); play('whatdone'); }
  } else if (S.mode === 'plunge') {          // the bridge goes; they fall together, and her umbrella barely slows them
    const k = Math.min(1, S.modeT / 3.4);
    for (const b of S.bodies) { const to = LEVEL.land + (b === fitch ? 1.5 : 0), e = k * k * (1.6 - .6 * k); b.x = b.x0 + (to - b.x0) * k; b.y = b.y0 + (groundAt(to) - b.y0) * e; b.vy = -9; b.ground = k >= 1; }
    if (at(3.4)) emit('crash', LEVEL.land, groundAt(LEVEL.land));
    if (S.modeT > 9) { for (const b of S.bodies) { b.puppet = false; b.vy = 0; } S.cradle = true; fitch.held = true; S.lead = 1; S.cp = LEVEL.checkpoints.findIndex(x => x > LEVEL.land) - 1; enter('play'); }
  } else if (S.mode === 'falls') {          // over the edge, boat and all, into the one place too small for the giant
    const B = S.boat, R = LEVEL.river, k = Math.min(1, S.modeT / 1.6), j = clamp((S.modeT - 1.6) / .7, 0, 1); if (B.l) { B.x = R.lip + (R.land - 3 - R.lip) * k; B.y = R.deck + 1.6 * k - (R.deck + 5.8) * k * k; }
    for (const b of S.bodies) { const to = R.land + (b === fitch ? 2.4 : .6), x = B.x + b.off, y = B.y + Math.sin(k * Math.PI) * .9; b.x = x + (to - x) * j; b.y = j ? y + (landAt(to) - y) * j + Math.sin(j * Math.PI) * 1.5 : y; b.vy = j < 1 ? -6 : 0; b.ground = j >= 1; }
    if (at(1.6)) { B.l = 0; B.sail = B.giant = false; emit('wreck', B.x, B.y); } if (at(4)) emit('howl', R.lip, 8);
    if (S.modeT > 6.2) { for (const b of S.bodies) { b.puppet = false; b.vy = 0; } S.cp = LEVEL.checkpoints.findIndex(x => x > R.lip); S.trail = []; enter('play'); }
  } else if (S.mode === 'rekindle') {        // he empties the sack, everything they stole, and sits with her until the heart beats again
    if (at(1)) emit('dump', dunn.x, dunn.y + 1.2); if (at(6)) emit('rekindled', fitch.x, fitch.y);
    if (S.modeT > 7.3) { S.cradle = fitch.held = false; hop(fitch, dunn, dunn.x + 1.2, .8, (S.modeT - 7.3) / .7); }
    if (S.modeT > 8) { S.woke = true; S.trail = []; enter('play'); }
  } else if (S.mode === 'restore') {
    if (at(1)) emit('restore', LEVEL.arena.x, S.boss.chest); if (S.modeT > 4.6) play('piece');
  } else if (S.mode === 'finale') {
    if (at(9)) emit('wheel', LEVEL.arena.x, 0);
    if (at(15)) emit('bow', LEVEL.arena.x, 0);
    if (S.modeT > 20) for (const b of S.bodies) { const to = b === fitch ? 820.3 : 819; b.walk = Math.abs(to - b.x) > .15 ? Math.sign(to - b.x) * .5 : 0; }
    if (S.modeT > 32) play('home');
  }
}

// inputs = [fitch, dunn]: {x, jump, held, act}; jump and act are true only on the tick they are pressed
function step(inputs) {
  S.t += DT;
  if (S.retry > 0 && (S.retry -= DT) <= 0) retry();
  if (S.frozen > 0) { S.frozen -= DT; return; }
  S.black = Math.max(0, S.black - DT); S.press = inputs.some(p => p.jump || p.act || p.hit); S.hold = inputs.some(p => p.held); stepWorld(); stepStory(); stepTale(); stepFolk();
  if (S.mode === 'ended') return; if (S.mode === 'run') return stepRun(inputs); if (S.mode === 'finish') return stepFinish(); if (S.mode === 'play') stepRiver();
  if (S.mode !== 'play') { for (const b of S.bodies) if (!b.puppet && !b.gone && !b.held && S.mode !== 'heist') moveBody(b, b.walk || 0, false, false); return; }
  const cp = LEVEL.checkpoints;
  if (!S.fight && S.cp + 1 < cp.length && has(LEVEL.needs[cp[S.cp + 1]]) && S.bodies.every(b => b.gone || b.x > cp[S.cp + 1] - .5) && S.bodies.some(b => b.ground) && !S.retry) { S.cp++; emit('checkpoint', cp[S.cp], 0); }
  S.bodies.forEach((b, i) => {
    if (b.fell && !S.retry) { const m = S.bodies[1 - i], F = b.fell; F.help = clamp(F.help + (!m.gone && Math.hypot(m.x - F.x, m.y - F.y) < 1.7 ? DT : -DT), 0, 2); if (F.help > 1.1) return comeBack(b); }   // stand by a fallen friend and they rise
    if (b.gone > 0) { if ((b.gone -= DT) <= 0 && !S.retry) comeBack(b); else if (b.gone <= 0) b.gone = .1; return; }
    if (b.held) { if (!S.solo && !S.cradle && inputs[i].jump && b.heldT > LIFT) { letGo(S.dunn.face * 2, b.jump); emit('jump', b.x, b.y, { who: b.kind }); } return; }      // she can hop off
    if (b.eat) { const f = S.foes.find(q => q.eat === b.kind && !q.dead); if (!f) b.eat = 0; else { Object.assign(b, { x: f.x, y: f.y + .9, vx: 0, vy: 0, ground: false }); if (inputs[i].jump || inputs[i].act || inputs[i].hit) f.bites -= .3; if (f.bites <= 0) spitOut(f); return; } }      // from inside, kicking helps
    let inp = inputs[i];
    if (S.solo && S.lead !== i) {
      if (b.path) return flyPath(b);
      const f = ally(b) || follow(b, S.bodies[S.lead]); inp = { x: f ? f.x : 0, jump: !!(f && f.jump), held: f ? f.hold : b.kind === 'fitch' && !b.ground, act: !!(f && f.act), hit: !!(f && f.hit), pow: !!(f && f.pow) };
      if (b.path) return;
    }
    moveBody(b, S.cradle && i === 0 ? 0 : inp.x, inp.jump, inp.held);
    if (i) {      // walking into the heavy gate is enough to take hold of it; walking away lets go
      const g = !b.brace && b.ground && inp.x > 0 && gateBy(b, 1.1); b.lean = g || (b.brace && inp.x < 0) ? (b.lean || 0) + DT : 0;
      if (b.lean > .18) { if (g) grab(b, g); else { b.brace = null; b.lean = 0; } } if (b.brace) b.x += clamp(b.brace.x - .7 - b.x, -3 * DT, 3 * DT);
    }
    b.wantAct = inp.act ? .3 : Math.max(0, (b.wantAct || 0) - DT); if (b.wantAct && !S.cradle && !(b.gone > 0) && (i ? dunnActs : fitchActs)(b) !== false) b.wantAct = 0;
    if (!i && b.comet && S.boss && S.boss.state === 'pinned' && Math.hypot(S.boss.cx - b.x, S.boss.chest - b.y - .6) < 1.9) { b.cool = 0; fitchActs(b); }      // thrown at its chest, her light does the rest
    if (inp.hit && S.fight && !b.carry) { const f = chiefNow(); if (f && f.st === 'last' && Math.abs(f.x - b.x) < 8) { b.fin = 1.1; if (S.solo || S.bodies[1 - i].fin > 0) return startFin(f); emit('ready', b.x, b.y + b.h, { who: b.kind }); } }
    if (!S.cradle) special(b, i, inp); if (inp.hit && !S.cradle) b.want = .2; if (b.want > 0 && !(b.gone > 0) && (i ? dunnStrikes : fitchStrikes)(b, inp.x)) b.want = 0;
    if (i === 0 && (b.dash > 0 || b.comet)) cut(b); if (b.act === 'punch' && b.hit > 0 && (b.hit -= DT) <= 0) punchLands(b);
    if (b.act === 'slam' && b.hit > 0 && (b.hit -= DT) <= 0) slamLands(b);
  });
  carryAlong();
  if (S.boat.sail) for (const b of S.bodies) if (!b.gone) b.x = clamp(b.x, S.boat.x - S.boat.l + .4, S.boat.x + S.boat.l - .4);
  if (S.boss) for (const b of S.bodies) b.x = clamp(b.x, LEVEL.arena.from - 2, LEVEL.arena.to + 2);
  // left far behind: a wisp carries you to your friend
  const [n, b] = S.bodies;
  const far = S.solo ? S.bodies[1 - S.lead] : n.x < b.x ? n : b, mate = far === n ? b : n, leash = S.solo ? (S.hunt ? 8 : far.wait ? 1e9 : 15) : 23;
  if (!n.gone && !b.gone && Math.abs(n.x - b.x) > leash) { if (mate.ground && !sealed(far, mate)) { far.gone = .9; far.brace = null; emit('lost', far.x, far.y, { who: far.kind, how: 'far' }); } }
  // alone, whoever is left at the bottom of a climb is carried up too
  if (S.solo && !far.wait && !far.held && !far.brace && !far.gone && !mate.gone && mate.ground && mate.on && mate.y - far.y > 3 && !S.fight && !sealed(far, mate)) { if ((S.apart += DT) > (S.flood ? .5 : 2.2)) { S.apart = 0; far.gone = .5; far.vx = far.vy = 0; far.path = null; S.trail = []; emit('lost', far.x, far.y, { who: far.kind, how: 'far' }); } } else S.apart = 0;
  if (b.reply) { b.reply = false; const f = nearest(b, 5); if (f) { b.face = Math.sign(f.x - b.x) || b.face; strike(f, 3, { by: 'dunn', dir: b.face, heavy: true, up: 9 }); if (!f.dead && !(f.k in CHIEF)) f.stun = 1.2; } }
  stepSpecials(); stepFight(); if (S.slow > 0) S.slow -= DT; if (!(S.slow > 0) || Math.round(S.t / DT) % 3 === 0) stepFoes(); stepEye(); if (!S.slid && S.mode === 'play' && !S.fight && S.bodies.every(b => !b.gone && b.x > SLIDE.at - 10 && b.x < SLIDE.out + 40) && Math.max(S.fitch.x, S.dunn.x) > SLIDE.at) return startRun(0, 1); stepHunt(); stepBoss();
}
function swap() { if (!S.solo || S.fitch.held) return; const old = S.bodies[S.lead]; S.lead = 1 - S.lead; old.wait = true; S.bodies[S.lead].wait = false; S.bodies[S.lead].path = null; S.trail = []; emit('swap', S.bodies[S.lead].x, S.bodies[S.lead].y); }
function call() { if (!S.solo) return; const o = S.bodies[1 - S.lead]; o.wait = !o.wait; if (!o.wait) { o.brace = null; S.trail = [{ x: o.x, y: o.y, g: true }]; const L = S.bodies[S.lead]; if (Math.hypot(L.x - o.x, L.y - o.y) > 3 && L.ground && !sealed(o, L)) { o.gone = .8; emit('lost', o.x, o.y, { who: o.kind, how: 'far' }); } } emit(o.wait ? 'stay' : 'come', o.x, o.y); }

// ---- the long road down: they run INTO the picture. d = metres along the road, rz = left/right on it (right is +), rh = height above it
const CHASE = {
  len: 960, half: 3.4, marks: [0, 262, 492, 724],
  // what is in the way. log: jump. gap: jump further. rock, foot: go round. thorn: only her light. wall: only his fist. left, right: that half of the road is gone. ember: worth having
  rows: [[74, 'log'], [92, 'rock', -2], [106, 'rock', 2], [112, 'ember', -1.6], [128, 'log'], [146, 'thorn'], [164, 'rock', 0], [180, 'wall'], [198, 'gap'], [214, 'rock', -2.2], [215, 'rock', 0], [221, 'ember', 2.2], [236, 'timber'], [250, 'log'],
    [280, 'foot', 0], [300, 'foot', -2], [312, 'log'], [326, 'foot', 2], [340, 'gap'], [356, 'ember', -2.2], [357, 'rock', 1.6], [372, 'thorn'], [388, 'foot', 1], [402, 'foot', -1.4], [416, 'wall'], [434, 'timber'], [448, 'rock', 0], [449, 'rock', 2.2], [464, 'gap'], [478, 'log'],
    [508, 'left', 16], [530, 'ember', 1.8], [540, 'right', 16], [562, 'rock', -2], [574, 'thorn'], [588, 'wall'], [604, 'left', 14], [610, 'rock', 2.6], [628, 'timber'], [642, 'gap'], [658, 'right', 20], [670, 'log'], [688, 'foot', 0], [702, 'ember', -2], [712, 'gap'],
    [738, 'foot', -1.6], [750, 'foot', 1.6], [762, 'thorn'], [774, 'log'], [786, 'wall'], [800, 'left', 14], [806, 'log'], [824, 'timber'], [838, 'foot', 0], [850, 'gap'], [862, 'rock', 0], [863, 'rock', 2.2], [874, 'right', 12], [892, 'thorn'], [902, 'wall'], [914, 'timber'], [928, 'gap']],
  gap: 4.4, at: 655, out: 661.5, v: 10.4,
};
// the morning after the fire: two boards, a hill of leaves, and nothing at all behind them. ramp: up you go. ember: x across, then how high
const arcOf = (at, h, z = 0) => [...Array(6)].map((_, i) => [at + 3 + i * 2.6, 'ember', z, h * Math.sin((i + .8) * .5)]), rowOf = (at, z, dz = 0) => [...Array(5)].map((_, i) => [at + i * 2.4, 'ember', z + dz * i, 0]);
const SLIDE = {
  len: 700, half: 3.4, marks: [0], gap: 4.4, at: -201, out: -194.8, v: 14.5, calm: true,
  rows: [...rowOf(52, -1.6), ...rowOf(70, 1.6), [92, 'rock', 0], ...rowOf(98, -2, .9), [122, 'log'], [140, 'ramp'], [141.5, 'gap', 9], ...arcOf(140, 3.6), [176, 'rock', -2], [176, 'rock', 2], ...rowOf(182, 0), [204, 'thorn'], ...rowOf(208, 2, -.9), [230, 'timber'], [250, 'ramp'], [251.5, 'gap', 10], ...arcOf(250, 3.6, -1.4), ...arcOf(250, 3.6, 1.4),
    [286, 'left', 16], ...rowOf(289, 1.8), [312, 'right', 16], ...rowOf(315, -1.8), [342, 'wall'], ...rowOf(348, 0), [368, 'log'], [380, 'rock', 1.6], [390, 'rock', -1.6], [408, 'ramp'], [409.5, 'gap', 10], ...arcOf(408, 3.8), [440, 'ramp'], [441.5, 'gap', 10], ...arcOf(440, 3.8, 1.5), ...arcOf(440, 3.8, -1.5), [472, 'timber'], ...rowOf(478, -2, 1), [498, 'rock', 0], [510, 'thorn'],
    [526, 'left', 14], ...rowOf(528, 1.6), [552, 'wall'], [566, 'log'], [580, 'gap'], ...rowOf(590, 0), [610, 'ramp'], [611.5, 'gap', 11], ...arcOf(610, 4), ...arcOf(610, 2.6, 2), ...arcOf(610, 2.6, -2), ...rowOf(650, -1), ...rowOf(650, 1)].sort((a, b) => a[0] - b[0]),
};
let RUN = CHASE; const onRide = () => { RUN = S.run && S.run.k ? SLIDE : CHASE; }, holeEnd = r => r[0] + (r[1] === 'gap' ? r[2] || RUN.gap : r[2]);
const runSpeed = d => RUN.v + 2.6 * d / RUN.len, runD = b => S.run.d + b.roff;
function startRun(mark = 0, k = S.run ? S.run.k : 0) {
  RUN = k ? SLIDE : CHASE; S.hunt = null; S.mode = 'run'; S.modeT = 0; S.black = .6; S.run = { d: RUN.marks[mark], mark, t: mark ? 3 : 0, near: k ? 0 : .25, open: {}, v: 0, k, got: [0, 0] }; RUN.rows.forEach((r, i) => { if (r[0] < S.run.d) S.run.open[i] = 1; });
  S.bodies.forEach((b, i) => Object.assign(b, { gone: 0, fell: null, held: false, carry: false, brace: null, path: null, dash: 0, act: '', actT: 0, cool: 0, wait: false, hp: b.max, ground: true, vx: 0, vy: 0, rz: i ? 1 : -1, rh: 0, rv: 0, roff: i ? -.6 : .7, trip: 0, rin: 1, rx: 0 })); S.fight = null; emit('run', S.dunn.x, 0, { mark });
}
// where would a careful runner be, and what would they press? Plays the friend when you are alone, and both in the tests
function mindRun(b, i) {
  const R = S.run, d = runD(b), hw = i ? .75 : .45, ahead = RUN.rows.map((r, k) => ({ at: r[0], k: r[1], z: r[2], i: k })).filter(r => r.at + (/left|right/.test(r.k) ? r.z : 0) > d - .5 && r.at < d + 27 && !(R.open[r.i] && !/foot/.test(r.k))), out = { x: 0 };
  let best = 0, low = 1e9; for (const z of [-2.6, -1.8, -1, 0, 1, 1.8, 2.6]) { let c = Math.abs(z - b.rz) * .5 + Math.abs(z - (i ? 1 : -1)) * .25; const m = S.bodies[1 - i]; if (!m.gone && Math.abs(m.rz - z) < 1.2) c += .8; for (const r of ahead) { const near = 1 + 20 / Math.max(3, r.at - d); if (/rock|foot/.test(r.k) && Math.abs(z - r.z) < (r.k === 'foot' ? 1.5 : 1.15) + hw + .2) c += 9 * near; if (r.k === 'left' && z < .7 || r.k === 'right' && z > -.7) c += 9 * near; if (r.k === 'ember' && Math.abs(z - r.z) < .6) c -= .7; } if (c < low) { low = c; best = z; } }
  if (Math.abs(best - b.rz) > .15) out.x = Math.sign(best - b.rz);
  for (const r of ahead) { const q = r.at - d; if (/log|timber/.test(r.k) && q > 0 && q < R.v * .24 || r.k === 'gap' && q > 0 && q < R.v * .13) out.jump = true; if (r.k === 'thorn' && !i && q < 9) out.act = true; if (r.k === 'wall' && i && q < 3.6) out.hit = true; }
  out.held = b.rv > 0 || !i; return out;
}
function stepRun(inputs) {
  const R = S.run; onRide(); if (S.retry > 0) return; R.t += DT; const was = R.d, start = smoothK(R.t / 1.2); R.v = runSpeed(R.d) * start; R.d += R.v * DT; R.near = Math.max(0, R.near - .03 * DT);
  const both = S.bodies.every(b => b.gone > 0);
  RUN.rows.forEach(([at, k, z], i) => {
    if (R.open[i]) return; const q = at - R.d;
    if (k === 'foot' && q < 12) { R.open[i] = 1; emit('rfoot', 0, 0, { i }); } else if (k === 'timber' && q < 23 && !(R.fell || {})[i]) { (R.fell ||= {})[i] = 1; emit('timber', 0, 0, { i }); }
    else if (k === 'ember') for (const b of S.bodies) if (!b.gone && Math.abs(runD(b) - at) < .7 && Math.abs(b.rz - z) < 1.1 && Math.abs(b.rh - (RUN.rows[i][3] || 0)) < 1.6) { R.open[i] = 1; R.got[b === S.dunn ? 1 : 0]++; R.near = Math.max(0, R.near - .16); emit('ember', 0, 0, { i, who: b.kind }); }
  });
  S.bodies.forEach((b, i) => {
    let p = inputs[i]; if (S.solo && S.lead !== i) p = mindRun(b, i); if (R.t < 2.4 && !R.mark) p = { x: 0 };
    b.cool = Math.max(0, b.cool - DT); b.trip = Math.max(0, b.trip - DT); b.rin = Math.max(0, b.rin - DT); if (b.act && (b.actT -= DT) <= 0) b.act = '';
    if (b.gone > 0) { if ((b.gone -= DT) <= 0) Object.assign(b, { gone: 0, rz: 0, rh: 3.4, rv: 0, rin: 1.6, roff: i ? -.6 : .7 }); return; }
    const rest = i ? -.6 : .7; b.roff += (rest - (b.trip > 0 ? 2.4 : 0) - b.roff) * 3 * DT; b.rx += (clamp(p.x || 0, -1, 1) * (i ? 6.4 : 7.6) * (b.trip > 0 ? .4 : 1) - b.rx) * Math.min(1, 14 * DT); b.rz = clamp(b.rz + b.rx * DT, -RUN.half + (i ? .5 : .3), RUN.half - (i ? .5 : .3));
    const other = S.bodies[1 - i], gap = b.rz - other.rz; if (!other.gone && Math.abs(gap) < 1.15) b.rz = clamp(b.rz + (Math.sign(gap) || (i ? 1 : -1)) * (1.15 - Math.abs(gap)) * 5 * DT, -RUN.half + .3, RUN.half - .3);      // elbows
    b.buffer = p.jump ? .14 : Math.max(0, (b.buffer || 0) - DT); if (b.buffer && b.rh <= 0 && b.trip < .5) { b.rv = i ? 8.4 : 8.8; b.buffer = 0; emit('jump', 0, 0, { who: b.kind }); }
    const d = runD(b), hole = RUN.rows.some(([at, k, z]) => k === 'gap' ? d > at && d < at + (z || RUN.gap) : /left|right/.test(k) && d > at && d < at + z && b.rz * (k === 'left' ? -1 : 1) > -.1);
    b.rv -= (b.rv > 0 && p.held ? 21 : i ? 30 : p.held ? 15 : 28) * DT; b.rh += b.rv * DT; if (b.rh <= 0 && !(hole && b.rh < -.25)) { if (!hole) { if (b.rv < -4) emit('land', 0, 0, { who: b.kind, hard: 6 }); b.rh = 0; b.rv = 0; } } b.ground = b.rh <= 0; b.vx = R.v; b.vy = b.rv; b.glide = !i && !b.ground && b.rv < 0 && !!p.held;
    if (b.rh < -2.2) { b.gone = 1.3; R.near += RUN.calm ? 0 : .34; return emit('rfall', 0, 0, { who: b.kind }); }
    if (!i && p.act && !b.cool) { b.cool = .8; b.act = 'pulse'; b.actT = .35; emit('pulse', 0, 0, { who: b.kind, run: true }); RUN.rows.forEach((r, k) => { if (r[1] === 'thorn' && !R.open[k] && r[0] > d - 1 && r[0] < d + 12) { R.open[k] = 1; emit('rburn', 0, 0, { i: k }); } }); }
    if (i && (p.hit || p.act) && !b.cool) { b.cool = .45; b.act = 'punch'; b.actT = .3; b.combo = 1 - (b.combo === 1 ? 1 : 0); emit('swing', 0, 0, { who: b.kind, n: 1 }); b.fist = .22; } b.fist = Math.max(0, (b.fist || 0) - DT);
    if (b.fist) RUN.rows.forEach((r, k) => { if (/wall|log|timber/.test(r[1]) && !R.open[k] && r[0] > d - .5 && r[0] < d + 3.4) { R.open[k] = 1; emit('rsmash', 0, 0, { i: k }); } });
    RUN.rows.forEach(([at, k, z], n) => {
      if (k === 'ramp' && at > was + b.roff && at <= d && b.rh < 1.5) { b.rv = 12.6; b.rh = Math.max(b.rh, .3); return emit('ramp', 0, 0, { who: b.kind }); }
      if (at <= was + b.roff || at > d || b.rin > 0) return; const hw = i ? .55 : .3, shut = !R.open[n];
      if (/log|timber/.test(k) && shut && b.rh < .62 || k === 'rock' && Math.abs(b.rz - z) < 1.05 + hw && b.rh < 1.1 || k === 'foot' && Math.abs(b.rz - z) < 1.3 + hw || /thorn|wall/.test(k) && shut) { b.trip = 1; b.rin = 1.5; R.near += RUN.calm ? 0 : .27; if (/thorn|wall|log|timber/.test(k)) R.open[n] = 1; emit('rhit', 0, 0, { who: b.kind, how: k, i: n }); }
    });
  });
  if (both || R.near >= 1) { R.near = 1; S.retry = 2.2; return emit('rcaught', 0, 0); }
  const m = RUN.marks.findLastIndex(x => R.d >= x); if (m > R.mark) { R.mark = m; emit('checkpoint', 0, 0, { run: true }); }
  if (S.chat) { const L = TALE.chats[S.chat.k].say[S.chat.i]; if (!L) S.chat = null; else if ((S.chat.t += DT) > READ(L[1]) + .3) { S.chat.i++; S.chat.t = 0; } } else { const k = TALE.chats.findIndex((c, i) => c.run && +!!c.slide === +!!R.k && !S.told[TALE.starts.length + i] && R.d > c.run && R.d < c.run + 40); if (k >= 0) { S.told[TALE.starts.length + k] = true; S.chat = { k, i: 0, t: 0 }; } }
  if (R.d >= RUN.len) { S[R.k ? 'slid' : 'ran'] = true; if (R.k) S.on.swift = R.got[0] >= R.got[1]; S.run = null; S.chat = null; S.mode = 'play'; S.modeT = 0; S.black = .6; S.cp = Math.max(S.cp, LEVEL.checkpoints.indexOf(RUN.out)); placeAt(RUN.out); emit('rundone', RUN.out, 0); }
}
const smoothK = k => { k = Math.max(0, Math.min(1, k)); return k * k * (3 - 2 * k); };


if (typeof module !== 'undefined') module.exports = { RUN, mindRun, runD, S, DT, LEVEL, reset, step, groundAt, swap, call, retry, newFoe, strike, CHIEF, THROAT, chiefNow, wary, mind, hopWolf, SKILLS, can, landAt, EYE, waterAt, play, swing, foes };
