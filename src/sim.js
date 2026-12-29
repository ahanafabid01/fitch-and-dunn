// The rules: movement, puzzles, the giant's behaviour. No drawing or sound, so test.js can run it headless.
// Fitch: small thief, high jump, umbrella to glide and to stab; the stolen heart on her back wakes machines and stuns.
// Dunn: huge thief, pushes, slams, braces gates, fights with his fists, throws Fitch.
if (typeof require !== 'undefined' && typeof LEVEL === 'undefined') globalThis.LEVEL = require('./level.js');

const DT = 1 / 60, GRAV = 27;
const BODY = {
  fitch: { hw: .24, h: 1.05, run: 6.7, jump: 11.4, air: 34 },
  dunn: { hw: .42, h: 1.8, run: 6.2, jump: 10.2, air: 26 },
};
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
const newBody = (kind, x) => ({ kind, x, y: groundAt(x), vx: 0, vy: 0, face: 1, ground: true, on: null, coyote: 0, buffer: 0, cool: 0, act: '', actT: 0, glide: false, push: 0, brace: null, held: false, gone: 0, inv: 0, wait: false, max: kind === 'fitch' ? 4 : 5, hp: kind === 'fitch' ? 4 : 5, want: 0, dash: 0, dcool: 0, aired: 0, combo: -1, combT: 0, think: 0, ...BODY[kind] });

function reset(solo = false, cp = 0) {
  Object.assign(S, { t: 0, solo, lead: 1, events: [], cp, motes: 0, on: {}, frozen: 0, mode: cp ? 'play' : 'heist', modeT: 0, retry: 0, hidden: false, trail: [], eye: null, hunt: null, boss: null, flash: 0, calm: 1, cradle: false, tier: undefined, met: undefined });
  for (const k of ['lifts', 'bowls', 'buttons', 'gates', 'cracks', 'boulders', 'blooms', 'lilies', 'bouncers', 'planks']) S[k] = LEVEL[k].map(o => ({ ...o }));
  S.drift = LEVEL.river.drift.map(([x, k]) => ({ x, k, done: false })); moor(LEVEL.checkpoints[cp]);
  for (const l of S.lifts) { l.w = 2.8; l.t = 0; l.drive = 0; l.k = 0; placeLift(l); l.dx = l.dy = 0; }
  for (const b of S.boulders) { b.vy = 0; b.x0 = b.x; b.hw = .92; b.h = 1.65; }
  for (const b of S.blooms) { b.open = 0; b.w = 2.5; b.top = b.y + .25; }
  for (const l of S.lilies) { l.sink = 0; l.w = 2; l.top = l.y; }
  for (const p of S.planks) { p.w = 2.02; p.top = p.y; p.fall = 0; p.vy = 0; }
  for (const g of S.gates) g.open = 0;
  S.lights = LEVEL.motes.map(([x, y]) => ({ x, y, got: x < LEVEL.checkpoints[cp] - 2 }));
  S.motes = S.lights.filter(l => l.got).length;
  S.fitch = newBody('fitch', 3.4); S.dunn = newBody('dunn', 5.2); S.bodies = [S.fitch, S.dunn];
  // whatever lies behind the checkpoint is already solved
  const cx = LEVEL.checkpoints[cp]; S.fight = null; S.bolts = []; S.kills = 0; S.rnd = 7; S.won = LEVEL.fights.map(f => cx > f.from + 3);
  S.foes = LEVEL.glooms.map(g => ({ ...newFoe('gloom', g.x, g.a, g.b), home: true, st: 'prowl' }));
  if (cp) for (const o of [...S.bowls, ...S.buttons]) if (o.x < cx - 1.5) { S.on[o.id] = true; if (o.keep !== undefined || o.id !== 'press') o.done = true; }
  if (S.on.twinA && S.on.twinB) S.on.twin = true;
  for (const c of S.cracks) if (c.x < cx) c.broken = true;
  if (cx > 98) S.boulders[0].x = 96.6;
  if (cx > 566) { S.boulders[1].x = 566; }
  for (const b of S.boulders) b.y = groundAt(b.x);
  S.woke = cx > LEVEL.rekindle; S.cradle = cx > LEVEL.fall && !S.woke;
  if (cp) placeAt(cx);
}
function placeAt(x) {
  S.dunn.x = x - .5; S.fitch.x = x + .9;
  for (const b of S.bodies) Object.assign(b, { y: Math.max(groundAt(b.x), groundAt(x)), vx: 0, vy: 0, gone: 0, inv: 1, act: '', actT: 0, brace: null, held: false, carry: false, path: null, dash: 0, comet: false, fell: null, ground: true, glide: false, on: null });
  S.fitch.held = S.cradle;
  S.trail = []; S.fitch.safe = S.dunn.safe = null;
}
function retry() {     // both lost, or caught: the world breathes in and returns you to the last safe place
  const cx = LEVEL.checkpoints[S.cp];
  S.hunt = S.eye = null; moor(cx);
  for (const p of S.planks) if (p.x > cx) { p.top = p.y; p.fall = 0; p.vy = 0; }
  for (const l of S.lilies) l.sink = 0;
  S.fight = null; S.bolts = []; S.foes = S.foes.filter(f => f.home); for (const b of S.bodies) b.hp = b.max;
  if (S.boss) { S.boss.state = 'watch'; S.boss.t = -1; }
  placeAt(cx); S.retry = 0; emit('return', cx, groundAt(cx));
}

// ---- things you can stand on: [left, right, top, owner]
function platforms(b) {
  const out = [];
  for (const l of S.lifts) out.push([l.x - l.w / 2, l.x + l.w / 2, l.y, l]);
  for (const o of S.boulders) if (o !== b) out.push([o.x - o.hw, o.x + o.hw, o.y + o.h, o]);
  for (const o of S.blooms) if (o.open > .25) out.push([o.x - o.w / 2, o.x + o.w / 2, o.top, o]);
  for (const o of S.lilies) out.push([o.x - o.w / 2, o.x + o.w / 2, o.top, o]);
  for (const o of S.planks) if (!o.vy) out.push([o.x - o.w / 2, o.x + o.w / 2, o.top, o]);
  return out;
}
const walls = () => [...S.gates.filter(g => g.open < .75).map(g => [g.x - .25, g.x + .25, g.y + g.open * 3.2, g.y + 14, g]), ...S.cracks.filter(c => !c.broken).map(c => [c.x - .8, c.x + .8, c.y, c.y + 14, c])];

function placeLift(l) {
  const ox = l.x, oy = l.y;
  if (l.rot) { const a = l.a + l.drive * .62 * l.rot; l.x = l.cx + Math.cos(a) * l.r; l.y = l.cy + Math.sin(a) * l.r; }
  else l.y = l.y0 + (l.y1 - l.y0) * l.k * l.k * (3 - 2 * l.k);
  l.dx = l.x - ox || 0; l.dy = l.y - oy || 0;
}

function moveBody(b, ix, jump, jumpHeld) {
  for (const k of ['coyote', 'buffer', 'cool', 'inv', 'want', 'dcool', 'combT']) b[k] = Math.max(0, b[k] - DT);
  if (b.actT > 0 && (b.actT -= DT) <= 0) b.act = '';
  if (b.on && b.on.dx !== undefined) { b.x += b.on.dx; b.y += b.on.dy; }
  if (jump) b.buffer = .13;
  const rooted = b.act === 'slam' || b.brace || b.act === 'wake', dashing = b.dash > 0;
  if (rooted || dashing || b.act === 'hurt') ix = 0;
  if (ix) b.face = Math.sign(ix);
  const slow = b.held ? 0 : S.cradle ? .3 : b.act === 'punch' && b.ground ? .12 : b.carry ? .75 : 1, want = b.comet && !dashing && ix * b.toss >= 0 && b.toss ? Math.sign(b.toss) * Math.max(Math.abs(b.toss), ix ? b.run : 0) : ix * b.run * slow;   // thrown, she flies on until she lands or steers
  const acc = b.act === 'punch' || b.act === 'hurt' ? 16 : b.ground ? 48 : b.air; b.vx += clamp(want - b.vx, -acc * DT, acc * DT);
  if (b.buffer > 0 && b.coyote > 0 && !rooted && !S.cradle && !b.carry) { b.vy = b.jump; b.coyote = b.buffer = 0; b.ground = false; b.on = null; emit('jump', b.x, b.y, { who: b.kind }); }
  if (!jumpHeld && b.vy > 4 && !b.flung) b.vy -= 60 * DT;
  b.glide = b.kind === 'fitch' && !b.ground && jumpHeld && b.vy < 1.2;
  b.vy -= GRAV * DT;
  if (b.glide) b.vy = Math.max(b.vy, -1.75);
  if (b.vy < 0) b.flung = false;
  b.vy = Math.max(b.vy, -24);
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
  b.x = Math.max(-6, b.x);

  // down: the highest footing between where we were and where we would be
  const py = b.y, was = b.ground; b.y += b.vy * DT; b.ground = false;
  let top = -Infinity, owner = null;
  for (const e of [0, -b.hw * .7, b.hw * .7]) { const g = groundAt(b.x + e); if (g <= py + .5 && g > top) top = g; }
  for (const [l, r, y, o] of platforms()) if (b.x + b.hw * .6 > l && b.x - b.hw * .6 < r && y <= py + .3 && y > top) { top = y; owner = o; }
  const stick = was && b.vy <= 0 ? .4 : 0;
  if (b.vy <= 0 && b.y <= top + stick) {
    if (!was && b.vy < -5) emit('land', b.x, top, { who: b.kind, hard: -b.vy });
    b.y = top; if (!(b.dash > 0)) { b.vy = 0; b.comet = false; } b.ground = true; b.aired = 0; b.on = owner; b.coyote = .1;
    if (!owner && !S.boat.sail && groundAt(b.x - 1.2) > top - 1 && groundAt(b.x + 1.2) > top - 1 && !S.foes.some(g => !g.dead && near(g, b, 3))) b.safe = { x: b.x };
  } else if (was) b.on = null;
  if (b.ground) for (const o of S.bouncers) if (near(b, o, 1) && Math.abs(b.y - groundAt(o.x)) < .3) { b.vy = 17.6; b.ground = false; b.coyote = 0; b.flung = true; o.squash = 1; emit('bounce', o.x, o.y); }

  const drown = LEVEL.water.from < b.x && b.x < LEVEL.water.to && b.y < LEVEL.water.y - .5 && b.y > -3 && (b.x < 221 || b.x > LEVEL.river.from);
  if ((drown || b.y < lowest(b.x)) && !b.gone && S.mode === 'play') lose(b, drown ? 'splash' : 'fell');
}
function lowest(x) { return (x > 752 ? -22 : x > 630 ? -4 : x > 538 ? -12 : -6); }

// nobody dies: a lost friend becomes a wisp and drifts back to the other
// how the giant finishes someone it has caught: any of these, but never the same one twice running
const KILLS = ['claw', 'plasma', 'stomp', 'fling'], ending = () => KILLS[S.kill = ((S.kill || 0) + 1 + Math.floor(chance() * 3)) % 4];
function lose(b, how) {
  if (b.inv > 0 && how === 'touch') return;
  if (how === 'felled') { b.fell = { x: b.x, y: b.y, help: 0 }; } else b.fell = null;
  b.gone = how === 'felled' ? 9 : 2; b.dash = 0; b.comet = false; b.held = false; b.vx = b.vy = 0; b.brace = null; b.carry = false; emit('lost', b.x, b.y, how === 'peck' ? { who: b.kind, how, by: ending() } : { who: b.kind, how });
  const mate = b === S.fitch ? S.dunn : S.fitch; mate.carry = false;
  if (mate.gone > 0 || S.hunt) S.retry = S.retry || 2.3;
}
const sealed = (a, b) => LEVEL.seals.some(([x, id]) => (a.x < x) !== (b.x < x) && !(id === 'crack' ? S.cracks[0].broken : S.on[id]));
function comeBack(b) {
  b.hp = b.max; if (b.fell) { Object.assign(b, { x: b.fell.x, y: groundAt(b.fell.x) > -50 ? groundAt(b.fell.x) : b.fell.y, vx: 0, vy: 0, gone: 0, inv: 1.8, fell: null, on: null }); return emit('back', b.x, b.y, { who: b.kind }); }
  const mate = b === S.fitch ? S.dunn : S.fitch, safe = mate.ground && !mate.gone && !sealed(b.safe || b, mate) ? mate : null;
  if (safe) Object.assign(b, { x: safe.x - safe.face * .8, y: safe.y + .1 }); else { const cx = b.safe ? b.safe.x : LEVEL.checkpoints[S.cp]; Object.assign(b, { x: cx, y: groundAt(cx) }); }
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
  for (const b of S.bowls) if (!b.done && hit(b, 1)) { b.done = true; S.on[b.id] = true; emit('bowl', b.x, b.y + 1.4); }
  for (const f of S.foes) if (!f.dead && hit(f, .4)) { f.lit = 3; if (f.k === 'stoker') { choke(f); continue; } if (!f.numb) { f.stun = f.armor ? .9 : f.home ? 4 : 2; f.numb = 5; f.vx = 0; f.st = 'prowl'; f.t = 0; emit('stun', f.x, f.y); } }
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
  if (b.cool || !b.ground) return false;
  if (!n.gone && !n.held && Math.abs(n.x - b.x) < 2.3 && Math.abs(n.y - b.y) < 1.7 && !atCrack(b) && !S.foes.some(g => !g.dead && g.stun && near(b, g, 2.4))) {
    b.carry = n.held = true; Object.assign(n, { vx: 0, vy: 0, dash: 0, act: '', path: null, on: null, glide: false, heldT: 0, fx: n.x - b.x, fy: n.y - b.y }); b.cool = .1; return emit('lift', b.x, b.y + 1.6);
  }
  b.act = 'slam'; b.actT = .7; b.cool = .75; b.hit = .3;
}
// she rides exactly where his hands are, on the same tick he moves
function carryAlong() {
  const n = S.fitch, c = S.dunn; if (!n.held) return; n.heldT = (n.heldT ?? 9) + DT; const k = S.cradle ? 1 : clamp(n.heldT / LIFT, 0, 1), e = k * k * (3 - 2 * k), mix = (a, b) => (a || 0) * (1 - e) + b * e;
  n.x = c.x + mix(n.fx, c.face * (S.cradle ? .45 : 0)); n.y = c.y + mix(n.fy, S.cradle ? .8 : HOLD); n.face = c.face; n.ground = false;
}
function smash(b) { for (const o of S.drift) if (!o.done && o.k === 'logs' && o.x > b.x && o.x - b.x < 3.6) { o.done = true; emit('logs', o.x, LEVEL.river.deck + .3); }
  if (S.boat.act === 'slam' && S.boat.t > 1.15 && S.boat.t < 2.1 && Math.abs(S.boat.x + S.boat.m - b.x) < 2.6) { sulk(); emit('sting', S.boat.x + S.boat.m, S.boat.y + .8); mend(); }
  for (const c of S.cracks) if (!c.broken && atCrack(b, 3.2)) { c.broken = true; emit('crack', c.x, c.y + 1.6); } }
function slamLands(b) {
  const x = b.x + b.face * 1.1; emit('slam', x, b.y);
  smash(b);
  for (const f of S.foes) if (!f.dead && Math.abs(f.x - x) < 2.3 && Math.abs(f.y - b.y) < 1.5) strike(f, 2, { by: 'dunn', dir: Math.sign(f.x - b.x) || 1, up: 7.5, heavy: true });
  const B = S.boss;
  if (B && B.state === 'down' && Math.abs(B.mark - b.x) < 3.6) { B.state = 'pinned'; B.t = 0; emit('pin', B.mark, b.y); }
}

// ---- fighting. Her strikes jam them, his weight breaks them: each hits twice as hard on what the other has set up.
//  gloom  leaps. Jam it (dash or pulse) and Dunn's blows double; launched into the air, Fitch's dashes double.
//  husk   stone armour that only Dunn can break; the core inside burns only under Fitch's light.
//  shade  flies and spits. Out of his reach: she dashes up to it, pulses it down, he punches the bolts back, or throws her.
//  stoker the boss, below.
const FOE = { claw: { hp: 9, h: 2.2, r: 1.2, armor: 8 }, stoker: { hp: 54, h: 3.2, r: 1.5, armor: 13 }, gloom: { hp: 4, h: .8, r: .5 }, husk: { hp: 8, h: 2.1, r: .8, armor: 4 }, shade: { hp: 3, h: .8, r: .5 } };
const newFoe = (k, x, a, b) => ({ k, armor: 0, ...FOE[k], max: FOE[k].hp, x, y: groundAt(x), a, b, vx: 0, vy: 0, dir: -1, st: 'rise', t: 0, stun: 0, lit: 0, numb: 0, hurt: 0, open: 0, pause: .4, air: false, dead: false });
const chance = () => (S.rnd = S.rnd * 16807 % 2147483647) / 2147483647;
const foes = () => S.foes.filter(f => !f.dead && (f.k === 'stoker' ? !/rise|roar|dying/.test(f.st) : f.st !== 'rise' || f.t > .45));
const setFoe = (f, st) => { f.st = st; f.t = 0; };

function strike(f, dmg, o) {
  const light = o.by === 'fitch', x = f.x, y = f.y + f.h * .6, big = /stoker|claw/.test(f.k);
  if (f.st === 'last') { if (!o.comet && !(S.solo && !S.lead && light)) return emit('clink', x, y); setFoe(f, 'dying'); f.waves = []; S.bolts = []; for (const q of S.foes) if (q !== f && q.fight && !q.dead) { q.dead = true; emit('foedead', q.x, q.y + .4, { kind: q.k }); } return emit('dying', x, y); }      // only the two of them together can finish it
  if (f.armor > 0) {
    if (light && !o.comet) { f.lit = 3; return emit('clink', x, y); }
    f.armor -= o.comet ? 3 : o.heavy ? 2 : 1; f.hurt = .2; f.vx = big ? 0 : o.dir * 1.5; emit('chip', x, y, { left: f.armor });
    if (f.armor <= 0) { f.armor = 0; f.open = big ? 6.5 : 6; f.stun = 0; f.y = groundAt(f.x); f.waves = []; setFoe(f, 'reel'); emit('shatter', x, y, { big }); if (big) mend(); }
    return;
  }
  let duo = false;
  if (f.k === 'husk' || big) { duo = light; dmg *= light ? 2 : .5; } else if (light ? f.air : f.lit > 0 || f.stun > 0) { duo = true; dmg *= 2; }
  if (light) f.lit = 3;
  f.hp -= dmg; f.hurt = .22; f.vx = big ? 0 : o.dir * (o.heavy ? 6.5 : 3); if (f.k !== 'husk' && !big) { setFoe(f, 'reel'); if (o.up) { f.vy = o.up; f.air = true; } else if (f.air) f.vy = Math.max(f.vy, 4); }
  emit('hit', x, y, { by: o.by, duo, heavy: o.heavy || o.comet, kind: f.k, dir: o.dir });
  if (f.k === 'stoker') return stage(f);
  if (f.hp <= 0) {
    f.dead = true; emit('foedead', x, y, { kind: f.k }); const b = S.bodies.filter(b => !b.gone).sort((a, b) => a.hp / a.max - b.hp / b.max)[0];
    if (++S.kills % 2 === 0 && b && b.hp < b.max) { b.hp++; emit('heal', b.x, b.y + b.h * .6, { who: b.kind, x0: x, y0: y }); }
  }
}
function hurt(b, dmg, from) {
  if (b.inv > 0 || b.dash > 0 || b.held || b.gone || S.mode !== 'play') return;
  b.hp -= dmg; b.inv = S.solo && b !== S.bodies[S.lead] ? 2.4 : 1.1; b.vx = (Math.sign(b.x - from) || -b.face) * 6; b.vy = 4.6; b.ground = false; b.act = 'hurt'; b.actT = .3; b.calm = 0; b.brace = null; b.path = null;
  if (b.carry) letGo(0, 5);
  emit('hurt', b.x, b.y + b.h * .5, { who: b.kind }); if (b.hp <= 0) lose(b, 'felled');
}
const nearest = (b, r, ok = () => true) => foes().filter(f => ok(f) && Math.hypot(f.x - b.x, f.y - b.y) < r).sort((p, q) => Math.hypot(p.x - b.x, p.y - b.y) - Math.hypot(q.x - b.x, q.y - b.y))[0];

// Fitch's strike is a lunge behind the umbrella that bends to the nearest machine; a hit in the air gives the dash back
function fitchStrikes(n, ix) {
  if (n.held || n.dash > 0 || n.dcool > 0 || n.act === 'hurt' || (!n.ground && n.aired > 0)) return false;
  const f = nearest(n, 4.4, f => !ix || (f.x - n.x) * ix > -.5); let dx = ix || n.face, dy = 0, far = 2.5;
  if (f) { dx = f.x - n.x; dy = f.y + f.h * .5 - n.y - .5; const d = Math.hypot(dx, dy) || 1; dx = d < .3 ? n.face : dx / d; dy = d < .3 ? 0 : dy / d; far = clamp(d + 1.2, 1.6, 5); }
  launch(n, dx, dy, 17, far / 17); n.act = 'dash'; n.actT = n.dash + .06; n.dcool = n.dash + .13; if (!n.ground) n.aired++; emit('dash', n.x, n.y + .5, { dir: n.face });
  return true;
}
function launch(n, dx, dy, v, time) { Object.assign(n, { dash: time, ddx: dx * v, ddy: dy * v, struck: [], pop: false, face: Math.sign(dx) || n.face, path: null }); }
function cut(n) {       // whatever she passes through
  for (const f of foes()) if (!n.struck.includes(f) && Math.hypot(f.x - n.x, f.y + f.h * .5 - n.y - .5) < f.r + .55) { n.struck.push(f); strike(f, n.comet ? 3 : 1, { by: 'fitch', dir: Math.sign(n.vx) || n.face, comet: n.comet }); n.aired = 0; n.pop = !n.comet && (!n.ground || f.air || f.k === 'shade'); }
  S.bolts = S.bolts.filter(q => q.mine || Math.hypot(q.x - n.x, q.y - n.y - .5) > .8 || void emit('fizz', q.x, q.y));
}
// Dunn: left, right, and an uppercut that lifts them for her
function dunnStrikes(b, ix) {
  if (b.brace || b.held || b.act) return false;
  const f = nearest(b, b.carry ? 11 : 3.2); if (f && !ix) b.face = Math.sign(f.x - b.x) || b.face;
  if (b.carry && !f) return dunnActs(b) !== false;      // nobody to throw her at: the same throw as his action, up
  if (b.carry) {        // with Fitch on his shoulders the punch becomes a throw, straight at them
    const n = S.fitch; b.act = 'throw'; b.actT = .4; b.cool = .4; letGo(0, 0, { x: b.x + b.face * .3, y: b.y + 1.5, aired: 0, dcool: 0, toss: S.boss ? 0 : b.face * n.run });
    const dx = f.x - n.x, dy = f.y + f.h * .5 - n.y - .5, d = Math.hypot(dx, dy) || 1; launch(n, dx / d, dy / d, 21, (d + 1.5) / 21); n.comet = true; n.act = 'dash'; n.actT = n.dash; emit('hurl', n.x, n.y, { dir: b.face }); return true;
  }
  b.combo = b.combT > 0 ? (b.combo + 1) % 3 : 0; const c = b.combo; b.act = 'punch'; b.actT = [.3, .3, .5][c]; b.hit = [.1, .1, .18][c]; b.combT = b.actT + .4; b.vx = b.face * [4, 4, 5.5][c]; emit('swing', b.x + b.face, b.y + 1, { n: c }); return true;
}
function punchLands(b) {
  const c = b.combo, reach = c === 2 ? 2.5 : 2.1; smash(b);
  for (const f of foes()) { const d = (f.x - b.x) * b.face; if (d > -.6 && d < reach + f.r * .5 && f.y < b.y + 2.3 && f.y + f.h > b.y - .4) strike(f, c === 2 ? 2 : 1, { by: 'dunn', dir: b.face, heavy: c === 2, up: c === 2 ? 10 : 0 }); }
  for (const q of S.bolts) { const d = (q.x - b.x) * b.face; if (!q.mine && d > -.9 && d < 2.8 && Math.abs(q.y - b.y - 1) < 1.9) { if (S.boat.giant) { Object.assign(q, { mine: true, back: true, t: 0, g: 0, vx: (S.boat.x + 1 - q.x) / .5, vy: 13 }); emit('parry', q.x, q.y); continue; } const f = nearest(b, 14, f => f.k === 'shade') || nearest(b, 14), v = f ? Math.hypot(f.x - q.x, f.y + .4 - q.y) || 1 : 1; q.mine = true; q.t = q.g = 0; q.vx = f ? (f.x - q.x) / v * 15 : b.face * 15; q.vy = f ? (f.y + .4 - q.y) / v * 15 : 0; emit('parry', q.x, q.y); } }
}
function stepFoes() {
  const prey = S.bodies.filter(b => !b.gone && !b.held); let busy = S.foes.filter(f => !f.dead && !f.home && (f.st === 'wind' || f.st === 'leap')).length;
  for (const f of S.foes) if (!f.dead) {
    f.t += DT; for (const k of ['lit', 'numb', 'hurt', 'stun']) f[k] = Math.max(0, f[k] - DT);
    if (f.k === 'stoker') { stepStoker(f, prey); continue; } if (f.k === 'claw') { stepClaw(f, prey); continue; }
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
      f.dir = to; const full = busy >= 2, gap = f.k === 'husk' ? 1.5 : f.k === 'shade' ? 4.2 : full ? 4.4 : 2.8;
      go(d > gap + .35 ? to * (f.k === 'husk' ? 1.7 : 3) : d < gap - .8 && f.k !== 'husk' ? -to * 2 : 0);
      if (f.t > f.pause && !full && d < gap + (f.k === 'shade' ? 3 : .7)) { setFoe(f, 'wind'); busy++; f.vx = 0; emit('wind', f.x, f.y + f.h, { kind: f.k }); }
    } else if (f.st === 'wind') {
      go(0); f.dir = f.t < .3 ? to : f.dir;
      if (f.k === 'gloom' && f.t > .5) { setFoe(f, 'leap'); f.vy = 6.6; f.y += .02; f.vx = clamp(dx / .58, -8, 8); f.bit = false; emit('leap', f.x, f.y); }
      if (f.k === 'husk' && f.t > .8) { const x = f.x + f.dir * 1.4; setFoe(f, 'rest'); emit('shock', x, g); for (const b of prey) if (Math.abs(b.x - x) < 1.9 && b.y < g + .9) hurt(b, 1, f.x); }
      if (f.k === 'shade' && f.t > .7) { setFoe(f, 'rest'); const y = p.y + p.h * .5 - f.y - .3, v = Math.hypot(dx, y) || 1; S.bolts.push({ x: f.x, y: f.y + .3, vx: dx / v * 7, vy: y / v * 7, t: 0, mine: false }); emit('spit', f.x, f.y + .3); }
    } else if (f.st === 'leap') {
      if (!f.bit) for (const b of prey) if (Math.hypot(b.x - f.x, b.y + b.h * .35 - f.y - .3) < .95) { f.bit = true; hurt(b, 1, f.x); }
      if (f.y <= g && f.t > .1) { setFoe(f, 'rest'); f.vx *= .3; }
    } else if (f.st === 'rest') { go(0); if (f.t > (f.k === 'husk' ? 1.1 : .8)) { setFoe(f, 'prowl'); f.pause = .35 + chance() * 1.1; } }
  }
  for (const q of S.bolts) {
    if (q.back && q.t > .5) { q.dead = true; emit('eyehit', q.x, q.y); sulk(); mend(); continue; }
    q.t += DT; q.vy -= (q.g || 0) * DT; q.x += q.vx * DT; q.y += q.vy * DT; if (q.t > 3 || q.y < groundAt(q.x)) { q.dead = true; if (q.g) { emit('coalhit', q.x, groundAt(q.x)); for (const b of prey) if (Math.abs(b.x - q.x) < .85 && b.y < q.y + .9) hurt(b, 1, q.x); continue; } emit('fizz', q.x, q.y); continue; }
    if (q.mine) { const f = foes().find(f => Math.hypot(f.x - q.x, f.y + f.h * .5 - q.y) < f.r + .5); if (f) { q.dead = true; strike(f, 2, { by: 'dunn', dir: Math.sign(q.vx), heavy: true }); } }
    else { const b = prey.find(b => Math.abs(b.x - q.x) < b.hw + .22 && q.y > b.y && q.y < b.y + b.h); if (b) { q.dead = true; if (!(b.dash > 0)) hurt(b, 1, q.x - q.vx); } }
  }
  S.bolts = S.bolts.filter(q => !q.dead); if (S.foes.length > 40) S.foes = S.foes.filter(f => !f.dead);
  for (const b of S.bodies) { b.calm = (b.calm || 0) + DT; if (!S.fight && b.calm > 2.4 && b.hp < b.max && !b.gone) { b.hp++; b.calm = .8; } }
}
// ---- the Stoker. His fists break its plates, her light burns the furnace behind them: three times over, wilder each time. Then he throws her in.
// Every attack can be seen coming. TELL: [when it lands, when it is over], in seconds; the animations in tools/make_boss.py keep the same time.
const TELL = { pound: [.95, 2.1], sweep: [.7, 1.75], breath: [1.15, 3.4], coals: [.8, 2.4], leap: [1.5, 2.3] }, PLATES = [13, 16, 19];
const mend = () => { for (const b of S.bodies) if (!b.gone && b.hp < b.max) { b.hp++; emit('heal', b.x, b.y + b.h * .6, { who: b.kind }); } };
function stage(f) {
  const floor = f.max * (2 - f.tier) / 3; if (f.hp > floor) return; f.hp = floor; f.open = 0; f.waves = [];
  if (f.tier === 2) { setFoe(f, 'last'); return emit('last', f.x, f.y + 2); }
  S.tier = ++f.tier; f.armor = PLATES[f.tier]; setFoe(f, 'roar'); mend(); emit('tier', f.x, f.y + 2, { n: f.tier });
}
function choke(f) {      // her light down its throat as it breathes in: the fire goes the wrong way
  if (f.st !== 'breath' || f.t > TELL.breath[0] + .1) return; emit('choke', f.x + f.dir * 1.4, f.y + 2.3); setFoe(f, 'flinch'); f.armor = Math.max(1, f.armor - 3); f.hurt = .3;
}
const ahead = (f, b) => (b.x - f.x) * f.dir;
function stepStoker(f, prey) {
  if (f.tier === undefined) { f.tier = S.tier || 0; f.hp = f.max * (1 - f.tier / 3); f.armor = PLATES[f.tier]; f.waves = []; f.n = 0; f.pause = .5; if (S.tier !== undefined && S.met) f.t = .7; S.met = true; emit('boss', f.x, f.y); }
  const q = DT * (/rise|dying|roar|reel|last/.test(f.st) ? 1 : 1 + .13 * f.tier), at = s => f.t >= s && f.t - q < s; f.t += q - DT; const g = groundAt(f.x), st = f.st;
  const hit = (test, high, from = f.x) => { for (const b of prey) if (test(b) && b.y < g + high) hurt(b, 1, from); }, wave = x => { for (const d of [-1, 1]) f.waves.push({ x: x + d * .6, d, t: 0 }); }, done = () => { setFoe(f, 'prowl'); f.pause = 1.15 - .28 * f.tier + chance() * .5; };
  for (const w of f.waves) { w.t += DT; w.x += w.d * 8.4 * DT; for (const b of prey) if (Math.abs(b.x - w.x) < .5 && b.y < groundAt(w.x) + .45) hurt(b, 1, w.x - w.d); } if (f.waves.length) f.waves = f.waves.filter(w => w.t < 1.25 && w.x > f.a && w.x < f.b);
  f.vx = 0;
  if (st === 'rise') { f.y = f.t < 1.1 ? g + 24 * (1 - (f.t / 1.1) ** 2) : g; if (at(1.1)) { emit('bland', f.x, g, { k: 1 }); hit(b => Math.abs(b.x - f.x) < 2, 1.5); } if (at(2)) emit('broar', f.x, g + 4); if (f.t > 3.4) done(); return; }
  f.y = g;
  if (st === 'last') return;
  if (st === 'dying') { if (f.t > 3.2) { f.dead = true; S.tier = S.met = undefined; emit('foedead', f.x, g + 2, { kind: f.k }); } return; }
  if (st === 'reel') { if ((f.open -= DT) <= 0) { f.open = 0; f.armor = Math.ceil(PLATES[f.tier] * .6); emit('regrow', f.x, g + 2); done(); } return; }
  if (st === 'flinch') { if (f.t > 1) done(); return; }
  if (st === 'roar') {      // it blows them back, and calls for help
    if (at(.55)) { emit('broar', f.x, g + 4, { k: 1 }); for (const b of prey) if (Math.abs(b.x - f.x) < 6) { b.vx = (Math.sign(b.x - f.x) || 1) * 11; b.vy = 6; b.ground = false; } }
    if (at(1.4)) for (const s of [.12, .88]) { const m = newFoe('gloom', f.a + s * (f.b - f.a), f.a, f.b); m.fight = true; S.foes.push(m); emit('rise', m.x, m.y, { kind: 'gloom' }); }
    if (f.t > 2.2) done(); return;
  }
  const p = prey[f.n % prey.length]; if (!p) { if (st !== 'prowl') done(); return; } const dx = p.x - f.x, d = Math.abs(dx), to = Math.sign(dx) || f.dir;
  if (st === 'prowl') {
    f.dir = to; if (d > 2.8) f.vx = to * (1.7 + .6 * f.tier); f.x = clamp(f.x + f.vx * DT, f.a + 2, f.b - 2);
    if (f.t < f.pause) return; const all = (d < 4.8 ? ['pound', 'sweep', 'breath'] : ['breath', 'leap']).concat(f.tier ? ['coals', 'leap'] : []).filter(k => k !== f.was);
    f.was = all[Math.floor(chance() * all.length)]; f.n++; f.mx = p.x; setFoe(f, f.was); return emit('tell', f.x, g + 3, { a: f.was });
  }
  if (f.t < TELL[st][0] * .5 && st !== 'coals') f.dir = to;
  if (st === 'pound') { if (f.t < .5) f.mx = clamp(f.x + f.dir * clamp(d, 1.8, 3), f.a, f.b); if (at(.95)) { emit('pound', f.mx, g); hit(b => Math.abs(b.x - f.mx) < 1.25, 1.6, f.mx); wave(f.mx); } }
  if (st === 'sweep') { if (at(.7)) emit('bsweep', f.x + f.dir * 2, g + 1, { dir: f.dir }); if (f.t > .74 && f.t < .98) hit(b => ahead(f, b) > -.4 && ahead(f, b) < 4.1, .85); }
  if (st === 'breath') { if (at(.2)) emit('inhale', f.x, g + 2); if (at(1.15)) emit('flame', f.x + f.dir * 3, g + 1.5); f.reach = f.t > 1.15 && f.t < 2.65 ? 7.4 * Math.min(1, (f.t - 1.15) / .4) : 0; if (f.reach) hit(b => ahead(f, b) > .9 && ahead(f, b) < f.reach, 2.1); }
  if (st === 'coals') for (let i = 0; i < 3 + f.tier; i++) if (at(.8 + i * .25)) {      // lobbed one by one; he can punch them straight back
    const o = prey[i % prey.length], x = f.x - f.dir * .7, y = g + 5.4, tx = clamp(o.x + (i ? (chance() - .5) * 4 : 0), f.a, f.b), T = 1.15; S.bolts.push({ x, y, vx: (tx - x) / T, vy: (g + .3 - y) / T + 8 * T, g: 16, t: 0, mine: false }); emit('coal', x, y);
  }
  if (st === 'leap') {
    if (at(.6)) { f.x0 = f.x; f.mx = clamp(p.x, f.a + 2, f.b - 2); emit('bleap', f.x, g); } if (f.t > .6 && f.t < 1.5) { const k = (f.t - .6) / .9; f.x = f.x0 + (f.mx - f.x0) * k; f.y = groundAt(f.x) + Math.sin(k * Math.PI) * 5.6; }
    if (at(1.5)) { f.x = f.mx; f.y = groundAt(f.x); emit('bland', f.x, f.y); hit(b => Math.abs(b.x - f.x) < 1.9, 1.5); wave(f.x); }
  }
  if (f.t > TELL[st][1]) done();
}
// ---- the crossing. Both aboard and the lamp lit, the boat goes; from then on the deck is the whole world and the river brings the trouble.
//  logs stop the boat until Dunn breaks them, thorns until Fitch burns them; a trunk has to be jumped. Her light opens the floating lamps, and those mend you both.
//  the giant: slam (get out from under it; hit the claw while it is down), rake (jump), shots (keep moving), rocks (Dunn can send them back), grab (his fists, then her light).
const HIT = { slam: 1.15 }, SPAN = { rise: 3.6, slam: 2.5, rake: 2.4, shots: 3, rocks: 3.3, sulk: 1.5, grab: 1e9 }, SHOTS = [.95, 1.6, 2.25];
function moor(cx) {      // where the boat waits for this checkpoint
  const R = LEVEL.river, on = cx > R.from && cx < R.lip, past = cx >= R.lip; S.boat = { x: on ? cx : past ? R.land - 3 : R.dock, y: past ? -4.2 : R.deck, l: past ? 0 : 4.6, dx: 0, v: on ? 4 : 0, sail: on, giant: on && cx > R.meet, act: '', t: 0, m: 0, side: 1, n: on ? R.beats.filter(b => b[0] < cx + 1).length : 0, idle: 0, was: '', stop: '' };
  for (const o of S.drift) o.done = past || on && o.x < cx + 6;
}
const aboard = b => Math.abs(b.x - S.boat.x) < S.boat.l, sulk = () => { if (S.boat.act !== 'grab') { S.boat.act = 'sulk'; S.boat.t = 0; } };
function stepRiver() {
  const B = S.boat, R = LEVEL.river, prey = S.bodies.filter(b => !b.gone && !b.held); B.dx = 0; if (!B.l) return;
  if (!B.sail) { if (S.on.ferry && S.bodies.every(b => !b.gone && (b.held || b.ground) && b.x > B.x - B.l + .5)) { B.sail = true; S.trail = []; for (const b of S.bodies) b.path = b.safe = null; emit('sail', B.x, B.y); } return; }
  const jam = S.drift.find(o => !o.done && /logs|thorns/.test(o.k) && B.x + B.l > o.x - .7), claw = S.foes.find(f => f.k === 'claw' && !f.dead), stop = claw ? 'claw' : jam ? jam.k : ''; if (stop && stop !== B.stop) emit(claw ? 'held' : 'bump', B.x + (claw ? -B.l : B.l), B.y, { how: stop }); B.stop = stop;
  B.v += clamp((stop ? 0 : B.n >= R.beats.length ? 7.5 : B.giant ? 4.4 : 3.9) - B.v, (stop ? -14 : -3) * DT, 2.2 * DT); B.dx = B.v * DT; B.x += B.dx; S.trail = [];
  for (const b of S.bodies) { b.x += B.dx; if (b.fell) b.fell.x += B.dx; } for (const q of S.bolts) q.x += B.dx; for (const f of S.foes) if (f.deck) { f.x += B.dx; f.a = B.x - B.l; f.b = B.x + B.l; }
  for (const o of S.drift) if (o.k === 'trunk' && !o.done) { for (const b of prey) if (Math.abs(b.x - o.x) < .5 && b.y < B.y + .75) hurt(b, 1, o.x + 1); if (o.x < B.x - B.l - 1) o.done = true; }
  if (B.x > R.lip) { enter('falls'); S.foes = S.foes.filter(f => !f.deck); S.bolts = []; B.act = ''; S.retry = 0; for (const b of S.bodies) Object.assign(b, { gone: 0, held: false, carry: false, fell: null, puppet: true, off: b.gone ? 0 : b.x - B.x }); emit('falls', B.x, B.y); return; }
  B.t += DT; if (B.act && B.t > SPAN[B.act]) { B.act = ''; B.t = 0; } if (S.retry) return;
  if (!B.act) {
    const next = R.beats[B.n]; B.idle = stop && !claw && B.giant ? B.idle + DT : 0;
    let k = next && B.x >= next[0] && !stop ? (B.n++, next[1]) : B.idle > 1.7 ? 'any' : ''; if (k === 'any') { const c = ['slam', 'rake', 'shots'].filter(q => q !== B.was); k = c[Math.floor(chance() * c.length)]; }
    if (k) { B.act = B.was = k; B.t = 0; B.idle = 0; B.side = chance() < .5 ? -1 : 1; B.p = Math.floor(chance() * 2); if (k === 'rise') B.giant = true; emit('river', B.x, B.y, { a: k }); }
    if (k === 'board') { B.act = ''; for (const s of [-1, 1]) { const f = newFoe('gloom', B.x + s * 3.4, B.x - B.l, B.x + B.l); f.deck = true; S.foes.push(f); emit('rise', f.x, f.y, { kind: 'gloom' }); } }
    if (k === 'grab') { const f = newFoe('claw', B.x - B.l + 1, B.x - B.l, B.x + B.l); f.deck = true; f.waves = []; S.foes.push(f); }
  }
  const p = prey[B.p % prey.length], at = s => B.t >= s && B.t - DT < s, hit = (r, high) => { for (const b of prey) if (Math.abs(b.x - B.x - B.m) < r && b.y < B.y + high) hurt(b, 1, B.x + B.m); }; if (!p) return;
  const follow = v => { B.m += clamp(clamp(p.x - B.x, -3.6, 3.6) - B.m, -v * DT, v * DT); };
  if (B.act === 'slam') { if (B.t < .7) follow(14); if (at(HIT.slam)) { emit('rslam', B.x + B.m, B.y); hit(1.5, 2.4); } }
  if (B.act === 'rake') { B.m = B.side * (6 - 12 * clamp((B.t - 1) / .85, 0, 1)); if (at(1)) emit('rrake', B.x + B.m, B.y, { dir: -B.side }); if (B.t > 1 && B.t < 1.85) hit(.8, .95); }
  if (B.act === 'shots') { const i = SHOTS.findIndex(s => B.t < s + .05); if (i >= 0) { const q = prey[(B.p + i) % prey.length]; if (B.t < SHOTS[i] - .3) B.m += clamp(clamp(q.x - B.x, -4.2, 4.2) - B.m, -26 * DT, 26 * DT); if (at(SHOTS[i])) { emit('rshot', B.x + B.m, B.y); hit(1.1, 2.6); } } }
  if (B.act === 'rocks') for (let i = 0; i < 3; i++) if (at(.75 + i * .75)) { const q = prey[(B.p + i) % prey.length], T = 1.25, x = B.x + 1, y = B.y + 8.5; S.bolts.push({ x, y, vx: (clamp(q.x, B.x - 3.8, B.x + 3.8) - x) / T, vy: (.4 - 8.5) / T + 7 * T, g: 14, t: 0, mine: false, rock: true }); emit('rthrow', x, y); }
}
function stepClaw(f, prey) {      // it has the stern. Every few seconds it wrenches, and the shock runs down the deck
  f.y = groundAt(f.x); f.vx = 0; const g = f.y; if (f.open && (f.open -= DT) <= 0) { f.open = 0; f.armor = 4; setFoe(f, 'prowl'); emit('regrow', f.x, g + 1); }
  if (f.st !== 'reel' && f.t > 3) { f.t = 0; f.st = 'prowl'; f.waves.push({ x: f.x + 1.2, d: 1, t: 0 }); emit('wrench', f.x, g); }
  for (const w of f.waves) { w.t += DT; w.x += 7 * DT; for (const b of prey) if (Math.abs(b.x - w.x) < .5 && b.y < g + .45) hurt(b, 1, w.x - 1); } f.waves = f.waves.filter(w => w.x < f.b);
}
// where to be on the deck, for whoever plays alone (and for the bots)
function mind(b) {
  const B = S.boat, x = b.x - B.x, d = x - B.m, away = Math.abs(x) > 2.8 && Math.sign(d || 1) === Math.sign(x) ? -Math.sign(x) : Math.sign(d) || 1, leap = { x: 0, jump: b.ground, hold: true }, T = S.drift.find(o => !o.done && o.k === 'trunk' && o.x > b.x - .3 && o.x - b.x < Math.max(1.5, B.v * .4)), C = S.foes.find(f => f.k === 'claw' && !f.dead);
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
  return q && b.kind === 'fitch' ? { x: Math.sign(b.x - q.x) || 1 } : null;
}
function stepFight() {
  const all = S.bodies.filter(b => !b.gone), F = S.fight;
  // the wall ahead opens only for two: whoever waits at it brings the other along
  const L0 = !F && all.length === 2 && LEVEL.fights.find((L, i) => !S.won[i] && all.some(b => b.x > L.to - 1.2 && b.x < L.to) && all.some(b => b.x < L.from + 1.2)), [far, mate] = all.slice().sort((a, b) => a.x - b.x);
  S.lean = L0 && mate.ground && !sealed(far, mate) ? (S.lean || 0) + DT : 0; if (S.lean > 1.3) { S.lean = 0; Object.assign(far, { gone: .9, brace: null, wait: false, path: null }); emit('lost', far.x, far.y, { who: far.kind, how: 'far' }); }
  LEVEL.fights.forEach((L, i) => {
    if (S.won[i]) return; const here = F && F.i === i;
    for (const b of all) { if (b.x > L.to - .6 && b.x < L.to + 3) { b.x = L.to - .6; b.vx = Math.min(b.vx, 0); if (b.dash > 0) b.dash = DT / 2; } if (here && b.x < L.from + .6) { b.x = L.from + .6; b.vx = Math.max(b.vx, 0); if (b.dash > 0) b.dash = DT / 2; } }
    if (!F && all.length === 2 && all.every(b => b.x > L.from + 1.2 && b.x < L.to) && all.some(b => b.ground)) { S.fight = { i, wave: 0, t: -.3 }; emit('fight', (L.from + L.to) / 2, groundAt(L.from + 1), { i }); }
  });
  if (!F) return; const L = LEVEL.fights[F.i]; F.t += DT; if (F.t < .5 || S.foes.some(f => f.fight && !f.dead) || S.retry) return;
  if (F.wave < L.waves.length) { for (const [k, at] of L.waves[F.wave]) { const f = newFoe(k, L.from + 1 + at * (L.to - L.from - 2), L.from, L.to); f.fight = true; f.pause = .3 + chance(); S.foes.push(f); emit('rise', f.x, f.y, { kind: k }); } F.wave++; F.t = 0; }
  else { S.won[F.i] = true; S.fight = null; S.bolts = []; S.trail = []; for (const b of S.bodies) { if (b.gone && b.fell) comeBack(b); b.hp = b.max; b.wait = false; } emit('cleared', (L.from + L.to) / 2, groundAt((L.from + L.to) / 2), { i: F.i }); }
}
// playing alone, the other one fights beside you
function ally(b) {
  if (!S.fight && !S.boss && !S.boat.sail) return null; const lead = S.bodies[S.lead]; b.think = Math.max(0, b.think - DT); if (b.held || b.carry || b.brace) return null;
  if (lead.gone && lead.fell) return { x: Math.abs(lead.fell.x - b.x) > .9 ? Math.sign(lead.fell.x - b.x) : 0 };
  if (S.boss && /down|pinned/.test(S.boss.state)) return null; const fitch = b.kind === 'fitch', all = foes().filter(f => f.fight || Math.abs(f.x - b.x) < 15);
  if (S.boat.sail) { const m = mind(b); if (m) { if (m.turn && !b.act) b.face = m.turn; return m; } if (!all.length) return { x: Math.abs(lead.x - b.x) > 2.4 ? Math.sign(lead.x - b.x) : 0 }; } if (!all.length) return null;
  const B = S.foes.find(f => f.k === 'stoker' && !f.dead);
  if (B) {
    const run = wary(b, B); if (run) return run; const d = B.x - b.x, far = Math.abs(d), to = Math.sign(d) || 1; if (/rise|roar|dying/.test(B.st)) return { x: far < 6 ? -to : 0 };
    if (fitch && B.st === 'breath' && B.t > .3 && far < 5 && !b.cool) return { x: 0, act: true };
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
  const n = T[0]; if (!n) return null;
  if (n.g) {
    if (Math.abs(n.x - b.x) < .25) { T.shift(); return { x: Math.sign((T[0] || lead).x - b.x), y: 0 }; }
    return { x: Math.sign(n.x - b.x), y: 0 };
  }
  if (!b.ground) { const t = T.find(p => p.g) || lead; return { x: Math.abs(t.x - b.x) > .2 ? Math.sign(t.x - b.x) : 0, y: 0, hold: true }; }
  const cap = S.bouncers.find(o => near(o, b, 1.8) && lead.y > b.y + 1.8); if (cap) return { x: Math.sign(cap.x - b.x), y: 0, hold: true };
  // an air stretch: would this body have managed it, and is the landing still there?
  const j = T.findIndex(p => p.g); if (j < 0) return null;
  const land = T[j], rise = Math.max(...T.slice(0, j + 1).map(p => p.y)) - b.y, run = Math.abs(land.x - b.x), k = b.kind === 'fitch' ? [2.5, 9] : [2.05, 4.9];
  const footing = Math.max(groundAt(land.x), ...platforms().filter(([l, r, y]) => land.x > l && land.x < r && Math.abs(y - land.y) < 1.2).map(p => p[2]));
  if (land.y - b.y > k[0] || run > k[1] || Math.abs(footing - land.y) > 1.3) return null;
  const up = Math.max(.35, land.y - b.y + .45), time = Math.max(.32, run / b.run);
  b.path = { t: 0, time: Math.max(time, .42 + up * .06), x0: b.x, y0: b.y, x1: land.x, y1: footing, up }; T.splice(0, j + 1); emit('jump', b.x, b.y, { who: b.kind });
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
    const down = heavy.some(o => !o.gone && Math.abs(o.x - b.x) < 1 && Math.abs(o.y - b.y) < .45);
    if (down && !b.down) emit('button', b.x, b.y); b.down = down;
    if (!b.done) S.on[b.id] = down; if (down && b.keep) b.done = true;
  }
  if (S.on.twinA && S.on.twinB && !S.on.twin) { S.on.twin = true; for (const b of S.buttons) if (b.id.startsWith('twin')) b.done = true; emit('twin', 629, 3); }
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
    if (!p.fall && S.dunn.on === p) { p.fall = p.x > 740 ? 0 : S.solo ? 1.7 : .8; if (p.fall) emit('creak', p.x, p.y); }   // Fitch is too light to break them
    if (p.fall > 0 && !p.vy && (p.fall -= DT) <= 0) { p.vy = -.1; emit('snap', p.x, p.y); }
    if (p.vy) { p.vy -= GRAV * DT; p.top += p.vy * DT; }
  }
  for (const o of S.bouncers) o.squash = Math.max(0, (o.squash || 0) - DT * 3);
  for (const l of S.lights) if (!l.got) for (const b of S.bodies) if (!l.got && !b.gone && Math.hypot(b.x - l.x, b.y + b.h * .5 - l.y) < 1.15) { l.got = true; S.motes++; emit('mote', l.x, l.y, { n: S.motes }); }
}

// The giant comes to the marsh to drink. While its head is down in the water it sees nothing: run. Then it lifts its head, lights
// its lamp and sweeps the shore, from ahead of them and back again. If the light finds Fitch in the open, it fires. If she stops behind stone she is safe, and so she is against Dunn, as long as he stands as still as one.
const CATCH = 2.9, EYE = { walk: 1.1, drink: 3.1, warn: 3.9, look: 6.7, reach: 9, width: 3.2 };      // CATCH: how long the end takes. EYE: when each part of its round is over, and how far and wide the light goes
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
// Bringing it back. The giant grabs for its heart; Dunn pins the claw; he throws Fitch to the empty cage and she springs a latch. Three latches.
function stepBoss() {
  const B = S.boss; if (!B) return; B.t += DT; const A = LEVEL.arena, target = S.fitch.gone ? S.dunn : S.fitch;
  B.chest = groundAt(A.x) + 5.9; B.cx = A.x + (B.mark - A.x) * .3;   // it leans over whatever it strikes
  if (B.state === 'cry') { if (B.t > 3) { B.state = 'watch'; B.t = 0; } return; }
  if (B.state === 'watch' && B.t > 2.2) { B.state = 'aim'; B.t = 0; B.mark = clamp(target.x, A.x - 6.5, A.x + 6.5); emit('mark', B.mark, groundAt(B.mark)); }
  else if (B.state === 'aim') { if (B.t < .55) B.mark = clamp(target.x, A.x - 6.5, A.x + 6.5); if (B.t > 1.25) { B.state = 'down'; B.t = 0; emit('peck', B.mark, groundAt(B.mark)); for (const b of S.bodies) if (!b.gone && Math.abs(b.x - B.mark) < 1.2 && b.y < groundAt(B.mark) + 2.2) hurt(b, 2, B.mark); } }
  else if (B.state === 'down' && B.t > 2.4) { B.state = 'watch'; B.t = .4; emit('lifted', B.mark, 0); }
  else if (B.state === 'pinned' && B.t > 9) { B.state = 'watch'; B.t = 0; emit('lifted', B.mark, 0); }
  else if (B.state === 'recoil' && B.t > 2.6) { B.state = 'watch'; B.t = 0; }
}

// ---- the turning points, told only by what happens
const enter = mode => { S.mode = mode; S.modeT = 0; for (const b of S.bodies) Object.assign(b, { act: '', actT: 0, walk: 0, brace: null, path: null, dash: 0, comet: false, hp: b.max }); emit('scene', S.dunn.x, S.dunn.y, { mode }); };
const hop = (n, b, to, h, t) => { const k = clamp(t, 0, 1); n.x = b.x + (to - b.x) * k; n.y = (b.y + h) * (1 - k) + groundAt(to) * k + Math.sin(k * Math.PI) * .5; n.vy = k < .4 ? 3 : -3; n.ground = k >= 1; };      // down from his arms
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
    if (S.boss && S.boss.state === 'open') { enter('finale'); S.boss.t = 0; }
  } else if (S.mode === 'heist') {          // she cuts the heart out of a sleeping giant, he catches her, and the lights go out
    dunn.face = -1; dunn.x = 5.2; dunn.y = groundAt(5.2); dunn.ground = true; fitch.vx = fitch.vy = 0;
    if (S.modeT < 4.3) { const k = clamp((S.modeT - 3.4) / .9, 0, 1); fitch.x = 2.4 + 2.8 * k; fitch.y = groundAt(2.4) + 3 - k * (3 - HOLD) + Math.sin(k * Math.PI) * 1.4; }
    if (at(3.4)) emit('snatch', fitch.x, fitch.y); if (at(4.3)) { fitch.held = dunn.carry = true; fitch.heldT = 9; emit('lift', dunn.x, dunn.y + 1.6); }
    if (at(5)) emit('dark', 0, 3); if (at(7)) emit('waken', 1, 6); carryAlong();
    if (S.modeT > 8.6) { fitch.held = dunn.carry = false; dunn.face = fitch.face = 1; hop(fitch, dunn, 6.6, HOLD, (S.modeT - 8.6) / .6); }
    if (S.modeT > 9.2) enter('play');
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
  } else if (S.mode === 'finale') {
    if (at(1)) emit('restore', LEVEL.arena.x, S.boss.chest);
    if (at(9)) emit('wheel', LEVEL.arena.x, 0);
    if (at(15)) emit('bow', LEVEL.arena.x, 0);
    if (S.modeT > 20) for (const b of S.bodies) { const to = b === fitch ? 820.3 : 819; b.walk = Math.abs(to - b.x) > .15 ? Math.sign(to - b.x) * .5 : 0; }
    if (at(34)) emit('end', LEVEL.arena.x, 0);
  }
}

// inputs = [fitch, dunn]: {x, jump, held, act}; jump and act are true only on the tick they are pressed
function step(inputs) {
  S.t += DT;
  if (S.retry > 0 && (S.retry -= DT) <= 0) retry();
  if (S.frozen > 0) { S.frozen -= DT; return; }
  stepWorld(); stepStory();
  if (S.mode === 'play') stepRiver();
  if (S.mode !== 'play') { for (const b of S.bodies) if (!b.puppet && !b.gone && !b.held && S.mode !== 'heist') moveBody(b, b.walk || 0, false, false); return; }
  const cp = LEVEL.checkpoints;
  if (!S.fight && S.cp + 1 < cp.length && S.bodies.every(b => b.gone || b.x > cp[S.cp + 1] - .5) && S.bodies.some(b => b.ground) && !S.retry) { S.cp++; emit('checkpoint', cp[S.cp], 0); }
  S.bodies.forEach((b, i) => {
    if (b.fell && !S.retry) { const m = S.bodies[1 - i], F = b.fell; F.help = clamp(F.help + (!m.gone && Math.hypot(m.x - F.x, m.y - F.y) < 1.7 ? DT : -DT), 0, 2); if (F.help > 1.1) return comeBack(b); }   // stand by a fallen friend and they rise
    if (b.gone > 0) { if ((b.gone -= DT) <= 0 && !S.retry) comeBack(b); else if (b.gone <= 0) b.gone = .1; return; }
    if (b.held) { if (!S.solo && !S.cradle && inputs[i].jump && b.heldT > LIFT) { letGo(S.dunn.face * 2, b.jump); emit('jump', b.x, b.y, { who: b.kind }); } return; }      // she can hop off
    let inp = inputs[i];
    if (S.solo && S.lead !== i) {
      if (b.path) return flyPath(b);
      const f = ally(b) || follow(b, S.bodies[S.lead]); inp = { x: f ? f.x : 0, jump: !!(f && f.jump), held: f ? f.hold : b.kind === 'fitch' && !b.ground, act: !!(f && f.act), hit: !!(f && f.hit) };
      if (b.path) return;
    }
    moveBody(b, S.cradle && i === 0 ? 0 : inp.x, inp.jump, inp.held);
    if (i) {      // walking into the heavy gate is enough to take hold of it; walking away lets go
      const g = !b.brace && b.ground && inp.x > 0 && gateBy(b, 1.1); b.lean = g || (b.brace && inp.x < 0) ? (b.lean || 0) + DT : 0;
      if (b.lean > .18) { if (g) grab(b, g); else { b.brace = null; b.lean = 0; } } if (b.brace) b.x += clamp(b.brace.x - .7 - b.x, -3 * DT, 3 * DT);
    }
    b.wantAct = inp.act ? .3 : Math.max(0, (b.wantAct || 0) - DT); if (b.wantAct && !S.cradle && !(b.gone > 0) && (i ? dunnActs : fitchActs)(b) !== false) b.wantAct = 0;
    if (!i && b.comet && S.boss && S.boss.state === 'pinned' && Math.hypot(S.boss.cx - b.x, S.boss.chest - b.y - .6) < 1.9) { b.cool = 0; fitchActs(b); }      // thrown at its chest, her light does the rest
    if (inp.hit && !S.cradle) b.want = .2; if (b.want > 0 && !(b.gone > 0) && (i ? dunnStrikes : fitchStrikes)(b, inp.x)) b.want = 0;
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
  stepFight(); stepFoes(); stepEye(); stepHunt(); stepBoss();
}
function swap() { if (!S.solo || S.fitch.held) return; const old = S.bodies[S.lead]; S.lead = 1 - S.lead; old.wait = true; S.bodies[S.lead].wait = false; S.bodies[S.lead].path = null; S.trail = []; emit('swap', S.bodies[S.lead].x, S.bodies[S.lead].y); }
function call() { if (!S.solo) return; const o = S.bodies[1 - S.lead]; o.wait = !o.wait; if (!o.wait) { o.brace = null; S.trail = [{ x: o.x, y: o.y, g: true }]; const L = S.bodies[S.lead]; if (Math.hypot(L.x - o.x, L.y - o.y) > 3 && L.ground && !sealed(o, L)) { o.gone = .8; emit('lost', o.x, o.y, { who: o.kind, how: 'far' }); } } emit(o.wait ? 'stay' : 'come', o.x, o.y); }

if (typeof module !== 'undefined') module.exports = { S, DT, LEVEL, reset, step, groundAt, swap, call, retry, newFoe, strike, wary, mind, landAt, EYE };
