// Living things. Blender supplies the acting; on top of it this adds what cannot be drawn in advance:
// feet that find the ground, a neck that reaches for its target, ears and wings that lag behind, eyes that follow.
const wpos = (o, v = V3()) => v.setFromMatrixPosition(o.matrixWorld), UPV = V3(0, 1, 0), QP = new THREE.Quaternion(), QW = new THREE.Quaternion(), QT = new THREE.Quaternion();
const approach = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

function turnWorld(bone, q) { bone.parent.getWorldQuaternion(QP); bone.getWorldQuaternion(QW); bone.quaternion.copy(QP.invert().multiply(QW.premultiply(q))); bone.updateMatrixWorld(true); }
function aim(bone, from, to, k = 1) { QT.setFromUnitVectors(from.normalize(), to.normalize()); if (k < 1) QT.slerp(new THREE.Quaternion(), 1 - k); turnWorld(bone, QT); }
// two-bone limb: put c at target, bending towards pole
function ik2(a, b, c, target, pole) {
  const A = wpos(a), B = wpos(b), C = wpos(c), la = A.distanceTo(B), lb = B.distanceTo(C), T = target.clone().sub(A), d = clamp(T.length(), Math.abs(la - lb) + .02, la + lb - .01); T.normalize();
  const cs = clamp((la * la + d * d - lb * lb) / (2 * la * d), -1, 1), p = pole.clone().addScaledVector(T, -pole.dot(T)).normalize();
  aim(a, B.clone().sub(A), T.clone().multiplyScalar(cs * la).addScaledVector(p, Math.sqrt(1 - cs * cs) * la)); aim(b, wpos(c).sub(wpos(b)), A.clone().addScaledVector(T, d).sub(wpos(b)));
}
// a chain that bends until its tip touches the target
function reach(chain, tip, target, k, rounds = 7) { const goal = tip().lerp(target, k); for (let r = 0; r < rounds; r++) for (const b of chain) { const o = wpos(b); aim(b, tip().sub(o), goal.clone().sub(o), .8); } }

// soft follow-through on a bone: its tip is a weight on a spring
class Spring {
  constructor(bone, len, stiff = 130, damp = 11, max = .9) { Object.assign(this, { bone, len, stiff, damp, max, v: V3(), p: null }); }
  step(dt) {
    const o = wpos(this.bone), rest = this.bone.localToWorld(V3(0, this.len, 0)); if (!this.p || this.p.distanceTo(rest) > 3) { this.p = rest.clone(); this.v.set(0, 0, 0); }
    this.v.addScaledVector(rest.clone().sub(this.p), this.stiff * dt).multiplyScalar(Math.exp(-this.damp * dt)); this.p.addScaledVector(this.v, dt);
    const off = this.p.clone().sub(rest); if (off.length() > this.len * this.max) this.p.copy(rest).add(off.setLength(this.len * this.max)); aim(this.bone, rest.sub(o), this.p.clone().sub(o));
  }
}

// Cloth: a grid of points held together by threads (Verlet). It hangs, blows, folds round bodies and lies on the ground.
//  rest(u, v): where each point starts. pins: the points that are sewn on; place(i, out) says where those are now
class Cloth {
  constructor(nu, nv, rest, tone, pinned, o = {}) {
    const W = this.W = nu + 1, n = this.n = W * (nv + 1), P = this.p = new Float32Array(n * 3), idx = []; this.q = new Float32Array(n * 3); this.rest = new Float32Array(n * 3); this.pin = new Uint8Array(n); this.k = []; this.o = { drag: 1.4, wind: 1, ...o }; const C = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const k = j * W + i, r = rest(i / nu, j / nv); r.toArray(this.rest, k * 3); r.toArray(P, k * 3); this.pin[k] = pinned(i / nu, j / nv) ? 1 : 0; C.push(...tone(i / nu, j / nv)); if (i < nu && j < nv) idx.push(k, k + 1, k + W, k + 1, k + W + 1, k + W); }
    const tie = (a, b, s) => { const d = Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]); if (!this.pin[a] || !this.pin[b]) this.k.push([a, b, d, s]); };
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const k = j * W + i; if (i < nu) tie(k, k + 1, 1); if (j < nv) tie(k, k + W, 1); if (i < nu && j < nv) { tie(k, k + W + 1, .5); tie(k + 1, k + W, .5); } if (i < nu - 1) tie(k, k + 2, .22); if (j < nv - 1) tie(k, k + 2 * W, .22); }
    this.q.set(P); const g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); g.setIndex(idx); this.mesh = new THREE.Mesh(g, o.mat || paint('flesh', { dense: 5, rim: .7 })); this.mesh.frustumCulled = false; this.mesh.layers.enable(1); Gfx.scene.add(this.mesh); this.left = 0; this.fresh = true;
  }
  // scale: how big the thing it hangs on is right now. balls: [x, y, z, radius]
  step(dt, place, balls, floor, scale = 1) {
    const { p, q, n, pin, k: ties, o } = this, h = 1 / 90, v = V3(), t = G.uTime.value, gust = (.55 + .45 * Math.sin(t * .8 + p[0] * .15)) * G.uWind.value * o.wind;
    for (let i = 0; i < n; i++) if (pin[i] || this.fresh) { place(i, v); if (!this.fresh && Math.abs(v.x - p[i * 3]) + Math.abs(v.y - p[i * 3 + 1]) > 2.5) { this.fresh = true; i = -1; continue; } if (this.fresh) { q[i * 3] = v.x; q[i * 3 + 1] = v.y; q[i * 3 + 2] = v.z; } p[i * 3] = v.x; p[i * 3 + 1] = v.y; p[i * 3 + 2] = v.z; }
    this.fresh = false; this.left = Math.min(this.left + dt, h * 3); const keep = Math.exp(-o.drag * h);
    while (this.left >= h) {
      this.left -= h;
      for (let i = 0; i < n; i++) if (!pin[i]) { const a = i * 3, x = p[a], y = p[a + 1], z = p[a + 2], f = Math.sin(t * 5.1 + x * 3.1 + y * 2.3 + z * 2) * .6 + Math.sin(t * 8.7 + y * 5 - x * 2) * .4; p[a] += (x - q[a]) * keep + gust * (2.2 + 3.4 * f) * h * h; p[a + 1] += (y - q[a + 1]) * keep - (o.g ?? 9) * h * h; p[a + 2] += (z - q[a + 2]) * keep + gust * 3.6 * f * h * h; q[a] = x; q[a + 1] = y; q[a + 2] = z; }
      for (let r = 0; r < 4; r++) {
        for (const [A, B, d0, s] of ties) { const a = A * 3, b = B * 3, dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, e = (d - d0 * scale) / d * s, wa = pin[A] ? 0 : pin[B] ? 1 : .5, wb = pin[B] ? 0 : pin[A] ? 1 : .5; p[a] += dx * e * wa; p[a + 1] += dy * e * wa; p[a + 2] += dz * e * wa; p[b] -= dx * e * wb; p[b + 1] -= dy * e * wb; p[b + 2] -= dz * e * wb; }
        for (let i = 0; i < n; i++) if (!pin[i]) { const a = i * 3; for (const [X, Y, Z, R] of balls) { const dx = p[a] - X, dy = p[a + 1] - Y, dz = p[a + 2] - Z, d = dx * dx + dy * dy + dz * dz; if (d < R * R) { const m = R / (Math.sqrt(d) || 1e-6); p[a] = X + dx * m; p[a + 1] = Y + dy * m; p[a + 2] = Z + dz * m; } } if (floor !== undefined && p[a + 1] < floor) { p[a + 1] = floor; q[a] += (p[a] - q[a]) * .4; } }
      }
    }
    this.g.attributes.position.needsUpdate = true; this.g.computeVertexNormals();
  }
}

class Rigged {
  constructor(src, clips, name, mat, scale = 1) {
    this.name = name; this.o = new THREE.Group(); this.rig = src; this.o.add(src); this.o.scale.setScalar(scale); this.b = {}; this.mat = mat; Gfx.scene.add(this.o);
    src.traverse(m => { if (m.isBone) this.b[m.name.replace(/_\d+$/, '')] = m; if (m.isSkinnedMesh) { m.material = mat; m.frustumCulled = false; m.layers.enable(1); this.mesh = m; } });
    this.mix = new THREE.AnimationMixer(src); this.act = {}; for (const c of clips) if (c.name.startsWith(name + '_')) this.act[c.name.slice(name.length + 1)] = this.mix.clipAction(c);
    this.cur = null; this.yaw = Math.PI / 2; this.sq = 0; this.sqv = 0;
  }
  play(n, fade = .16, speed = 1, once = false) {
    const a = this.act[n]; if (!a) throw Error(`${this.name} cannot ${n}`); a.timeScale = speed; if (this.cur === n) return; const old = this.act[this.cur]; this.cur = n;
    a.reset(); a.timeScale = speed; a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat); a.clampWhenFinished = once; a.play(); if (old) { a.crossFadeFrom(old, fade, false); } }
}
// a living face: eyes that blink, brows that say how it feels, a mouth that moves with the words. mood: -1 afraid or sad, 0, 1 fierce
function faceOf(b, B, dt, t, o = {}) {
  if (!B.eyeL) return; const f = b.face_ ||= { n: Math.random() * 3, r: { L: B.browL.quaternion.clone(), R: B.browR.quaternion.clone() }, e: 1, m: 0, q: 0 }; if ((f.n -= dt) < -.13) f.n = 1.4 + Math.random() * 3.6;
  const shut = o.shut ? 1 : f.n < 0 ? 1 : 0; f.e = approach(f.e, shut ? .07 : o.wide ? 1.16 : 1 - .16 * Math.abs(Math.min(0, o.mood || 0)), 34, dt); f.q = approach(f.q, o.mood || 0, 8, dt); f.m = approach(f.m, o.say ? .35 + .65 * Math.abs(Math.sin(t * 13) * Math.sin(t * 7.3 + 1)) : o.open || .16, 24, dt);
  for (const s of ['L', 'R']) { B['eye' + s].scale.set(1, f.e, 1); B['brow' + s].quaternion.copy(f.r[s]); B['brow' + s].rotateY((s === 'L' ? 1 : -1) * f.q * .42); } if (B.mouth) B.mouth.scale.set(o.say ? 1 - .2 * f.m : 1, f.m, 1);
}
const ONCE = new Set(['jump', 'slam', 'throw', 'pulse', 'wake', 'strike', 'cry', 'bow', 'punch0', 'punch1', 'punch2', 'hurt', 'smash', 'wind', 'land', 'turn', 'climb', 'fidget', 'lift', 'flex', 'dash2']);

class Hero extends Rigged {
  constructor(kind, gltf) {
    super(gltf.scene.getObjectByName(kind), gltf.animations, kind, paint('flesh', { dense: kind === 'fitch' ? 1.6 : 2.4, rim: kind === 'fitch' ? 1.3 : 1.2 })); this.kind = kind; this.lookK = 0; this.stepped = 0; this.look = V3(); this.held = 0; this.px = this.py = 0;
    const B = this.b; this.springs = kind === 'fitch' ? [new Spring(B.scarfL, .17, 150, 9, .9), new Spring(B.scarfR, .17, 130, 9, .9), new Spring(B.scarfbL, .25, 80, 6, 1.1), new Spring(B.scarfbR, .25, 70, 6, 1.1)] : [new Spring(B.head, .4, 420, 20, .12)];
    this.open = 0; this.openV = 0; this.shaft = V3(0, 1, 0); this.ribs = Array.from({ length: 8 }, (_, i) => B['rib' + i]).filter(Boolean);
    if (kind === 'fitch') this.sew(gltf);
    // the arms-up pose, borrowed so he can walk while carrying her
    if (kind === 'dunn') { const h = this.act.hold; h.play(); this.mix.update(.01); this.o.updateMatrixWorld(true); this.up = ['armL', 'armR', 'foreL', 'foreR', 'handL', 'handR'].filter(n => B[n]).map(n => [B[n], B[n].quaternion.clone()]); h.stop(); }
    this.play('idle');
  }
  // her cape: cut in the shape it was painted in, sewn on at the shoulders and held down under the lantern
  sew() {
    const s = this.mesh.skeleton, i = s.bones.indexOf(this.b.chest), T = c => new THREE.Color(c), red = T('#7d231f'), hi = T('#e0644a'), gold = T('#c9953c'); this.seam = s.boneInverses[i]; for (const n of ['capeL', 'capeR']) this.b[n].scale.setScalar(.001);
    this.cape = new Cloth(16, 11, (u, v) => { const A = (-14 + 208 * u) * Math.PI / 180, r = .088 + .16 * v ** .8 + .014 * Math.sin(u * 31) * v; return V3(Math.cos(A) * r, .685 - .47 * v, -.01 - Math.sin(A) * r * .92); }, (u, v) => { const edge = v > .9, patch = (u - .27) ** 2 * 5 + (v - .62) ** 2 < .012, c = edge || patch ? gold.clone().multiplyScalar(patch ? .8 : 1) : red.clone().multiplyScalar(.8).lerp(hi, .16 + .3 * (1 - v) + .1 * Math.sin(u * 47)); return [c.r, c.g, c.b, 0]; }, (u, v) => v === 0 || Math.abs(u - .5) < .1 && v < .42, { wind: .55, drag: 2.2 });
    this.capeM = new THREE.Matrix4();
  }
  wear(b, dt) {
    const c = this.cape, M = this.capeM.multiplyMatrices(this.b.chest.matrixWorld, this.seam), z = this.big; c.mesh.visible = this.o.visible; if (!this.o.visible) { c.fresh = true; return; } c.o.g = b.glide || b.star > 0 ? -5 : 8.5;
    const at = (x, y, w, r) => { const q = V3(x, y, w).applyMatrix4(M); return [q.x, q.y, q.z, r * z]; }; c.step(Math.min(dt, .033), (i, v) => v.fromArray(c.rest, i * 3).applyMatrix4(M), [at(0, .6, 0, .105), at(0, .5, 0, .105), at(0, .4, .005, .1), at(0, .28, .01, .085)], b.ground && !b.fell ? this.o.position.y + .02 : undefined, z);
  }
  choose(b, pose) {
    if (pose) return pose; if (b.fell) return 'sleep'; const v = Math.abs(b.vx), small = this.kind === 'fitch', N = S.fitch;
    if (b.star > 0) return 'glide'; if (b.crash) return 'slam'; if (b.act === 'cast') return 'pulse'; if (b.climb > 0) return 'climb'; if (b.titan > TITAN - .8 && S.mode === 'play' && b.ground) return 'flex'; if (b.chg > .3 && b.ground && v < 3 && !b.act && !small) return 'charge';
    if (small && b.held) return S.cradle ? 'sleep' : 'carried'; if (S.cradle) return v > .4 ? 'cradlewalk' : 'cradle';
    if (small ? b.dash > 0 : b.brace) return small ? (b.comet ? 'thrown' : ['dash', 'dash1', 'dash2'][b.combo] || 'dash') : 'brace'; if (b.act === 'hurt') return 'hurt';
    if (b.swim) return v > .8 ? 'swim' : 'tread'; if (b.act === 'pulse' || b.act === 'slam' || b.act === 'throw') return b.act; if (b.act === 'punch') return 'punch' + b.combo;
    if (!b.ground) return b.glide ? (v > 3.5 || b.vy > 1.5 ? 'soar' : 'glide') : small && b.comet ? 'thrown' : b.vy > 1 ? 'jump' : 'fall';
    if (!small && b.carry) return N.heldT < LIFT + .04 ? 'lift' : v > .6 ? 'haul' : 'hold'; if (b.push) return 'push';
    if (this.skid > 0 && v > 1) return 'turn'; if (v > 2.7) return 'run'; if (v > .35) return 'walk'; if (this.thud > 0) return 'land';
    if (S.fight || S.boss) return 'guard'; if (b.hp === 1) return 'tired'; return this.idle > 7 ? 'fidget' : 'idle';
  }
  update(b, dt, k, o = {}) {
    const x = lerp(b.px ?? b.x, b.x, k) + (b.sx || 0), y = lerp(b.py ?? b.y, b.y, k) + (b.sy || 0); if (b.ground && this.dir0 !== b.face && Math.abs(this.v0 || 0) > 4) this.skid = this.kind === 'fitch' ? .2 : .26; this.dir0 = b.face; this.v0 = b.vx; this.skid = Math.max(0, (this.skid || 0) - dt); if (b.ground && !this.was && this.fallV < -9) this.thud = this.kind === 'fitch' ? .32 : .4; this.thud = Math.max(0, (this.thud || 0) - dt); this.idle = this.cur === 'idle' || this.cur === 'fidget' && this.idle < 7 + this.act.fidget.getClip().duration ? (this.idle || 0) + dt : 0;
    const n = this.choose(b, o.pose), B = this.b, v = Math.abs(b.vx);
    this.play(n, /slam|pulse|punch|dash|hurt|land|climb|lift/.test(n) ? .05 : /turn|thrown/.test(n) ? .08 : n === 'sleep' || n === 'wake' || n === 'kneel' ? .5 : .15, n === 'run' ? clamp(v / b.run, .55, 1.25) : n === 'walk' ? clamp(v / 1.5, .6, 1.8) : n === 'haul' ? clamp(v / 2.6, .5, 1.6) : n === 'swim' ? clamp(v / 2.8, .6, 1.3) : n === 'push' ? .9 : n === 'cradlewalk' ? 1.1 : 1, ONCE.has(n));
    if (b.ground && !this.was && this.fallV < -5) this.sqv -= Math.min(9, -this.fallV * .55); if (!b.ground && this.was && b.vy > 5) this.sqv += 5; this.was = b.ground; this.fallV = b.vy;   // squash and stretch
    this.sqv += (-this.sq * 260 - this.sqv * 17) * dt; this.sq = clamp(this.sq + this.sqv * dt, -.28, .25); const s = 1 + this.sq; this.big = approach(this.big || 1, b.titan > 0 ? 1.38 : o.size || 1, 7, dt); if (o.size) this.big = o.size; this.o.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s)).multiplyScalar(this.big);
    const want = o.yaw ?? (b.face > 0 ? Math.PI / 2 : -Math.PI / 2); this.yaw = approach(this.yaw, want, 13, dt); this.o.rotation.set(0, this.yaw, 0);
    this.o.position.set(x, y + (o.dy || 0), (o.z || 0) + (b.held && S.cradle ? .12 : 0)); if (S.cradle && b.held) { this.o.rotation.set(0, b.face * .35, b.face * 1.15); this.o.position.x += b.face * .28; this.o.position.y -= .02; } this.o.visible = !(b.gone > 0) || !!b.fell || !!o.at; if (b.fell) this.o.position.set(b.fell.x, groundAt(b.fell.x) > -50 ? groundAt(b.fell.x) : b.fell.y, 0); if (o.at) this.o.position.copy(o.at); if (o.gone) this.o.visible = false; if (o.spin) this.o.rotation.z = o.spin; if (o.flat) this.o.scale.set(1 + o.flat * .5, 1 - o.flat * .7, 1 + o.flat * .5);
    if (this.flip > 0) { this.flip -= dt; const h = b.h * .5, r = this.o.rotation.y; this.o.position.y += h; this.o.rotateX((1 - Math.max(0, this.flip) / .42) * 6.283); const u = V3(0, -h, 0).applyQuaternion(this.o.quaternion); this.o.position.add(u); }      // heels over head
    if (b.dash > 0) this.o.rotateX(-Math.atan2(b.ddy, Math.abs(b.ddx) + .01)); const F = this.mat.uniforms.uFlash.value, hit = b.act === 'hurt' ? .7 : 0; F.set(hit, hit * .25, hit * .15); if (b.inv > 0 && !b.fell && b.act !== 'hurt' && Math.sin(G.uTime.value * 34) > .3) F.setScalar(.12); if (b.titan > 0 || b.star > 0) { const q = .1 + .05 * Math.sin(G.uTime.value * 12); F.set(q * 1.6, q, q * .3); } if (b.chg > .3) { const q = Math.min(1, b.chg / CHARGE), c = this.kind === 'dunn' ? SPARK.pale : SPARK.warm; if (q >= 1) F.setScalar(.1 + .08 * Math.sin(G.uTime.value * 40)); this.o.position.x += (Math.random() - .5) * .03 * q; for (let i = 0; i < 2; i++) { const a = Math.random() * 6.28, r = 1.2 + Math.random(); sparks.add(b.x + Math.cos(a) * r, b.y + b.h * .5 + Math.sin(a) * r, .3, { c, life: .3, size: .12, to: () => V3(b.x + b.face * .3, b.y + b.h * .55, .3) }); } } if (o.glare) F.set(o.glare, o.glare * .3, o.glare * .15);
    this.bank = approach(this.bank || 0, b.glide ? clamp(-b.vx * .035, -.3, .3) - .1 * Math.sin(G.uTime.value * 2.1) : b.ground && !o.pose ? clamp(-(b.vx - (this.vs = approach(this.vs || 0, b.vx, 9, dt))) * .03, -.16, .16) : 0, 8, dt); if (!o.spin && Math.abs(this.bank) > .004) this.o.rotation.z += this.bank;      // she banks into the wind; both lean into a start and back from a stop
    if (b.swim && b.gone <= 0) { const y = LEVEL.water.y; this.wet = (this.wet || 0) - dt * (v > .8 ? 2.4 : 1); if (this.wet <= 0) { this.wet = .5; World.ripple(b.x + b.face * .3, 0, v > .8 ? 1.1 : .8); } if (v > .8) for (let i = 0; i < 2; i++) sparks.add(b.x + b.face * (.3 + Math.random() * .4), y + .04, (Math.random() - .5) * .6, { c: SPARK.ice, vx: -b.face * Math.random() * 2, vy: 1 + Math.random() * 1.6, g: 9, life: .45, size: .09 }); }
    this.mix.update(dt); this.o.updateMatrixWorld(true); if (!this.o.visible) { if (this.cape) this.wear(b, dt); return; }
    if (this.up) { this.held = approach(this.held, b.carry && n !== 'lift' ? 1 : 0, 14, dt); if (this.held > .01) for (const [bone, q] of this.up) bone.quaternion.slerp(q, this.held); }
    if (b.ground && !b.on && !b.held && !o.pose && !o.at) this.plant(b);
    faceOf(this, B, dt, G.uTime.value, { shut: /sleep/.test(n) || S.cradle && b.held, say: Stage.speaker === b.kind, mood: n === 'hurt' || b.hp === 1 || /kneel|carried/.test(n) ? -1 : b.act || S.fight || S.boss ? 1 : S.scene && o.look && S.pip && /low|faint|fear/.test(S.pip.mood) ? -1 : 0, wide: /fall|jump|climb|tread/.test(n), open: /hurt|fall/.test(n) ? .8 : 0 });
    // eyes on whatever matters
    this.lookK = approach(this.lookK, o.look && !b.act ? 1 : 0, 4, dt); if (o.look) this.look.lerp(o.look, 1 - Math.exp(-6 * dt));
    if (this.lookK > .02) { const h = wpos(B.head), f = V3(0, 0, 1).applyQuaternion(this.o.quaternion), to = this.look.clone().sub(h).normalize(); if (to.dot(f) > -.35) { const c = f.clone().lerp(to, .62).normalize(); aim(B.head, f, c, this.lookK * .75); } }
    this.o.updateMatrixWorld(true); for (const q of this.springs) q.step(Math.min(dt, .033)); if (this.cape) this.wear(b, dt); if (this.ribs.length) this.umbrella(b, n, dt);
    // footfalls come from the feet themselves
    if (/run|walk|push|haul/.test(n)) { const ph = (this.act[n].time / this.act[n].getClip().duration * 2 + .02) | 0; if (ph !== this.stepped) { this.stepped = ph; o.foot && o.foot(b); } }
  }
  // his hands go to whatever he is holding: her waist, the gate's edge, the boulder's face
  grip(dt) {
    if (S.on.shelter && this.o.visible) {      // the umbrella: upright in his fist, leaning over whoever has none
      const d = S.dunn.face, z = this.big, A = wpos(this.b.armR), f = Stage.brolly, lean = -d * (.2 + Math.sin(G.uTime.value * 1.3) * .015), up = V3(-Math.sin(lean), Math.cos(lean), 0);
      ik2(this.b.armR, this.b.foreR, this.b.handR, A.clone().add(V3(d * .62 * z, -.12 * z, .3 * z)), V3(-d * .5, -1, .3)); this.o.updateMatrixWorld(true); f.scale.setScalar(1.6); f.rotation.set(0, 0, lean); f.position.copy(wpos(this.b.handR)).addScaledVector(up, .72 * 1.6); return;
    }
    const b = S.dunn, B = this.b, L = wpos(B.armL), side = L.clone().sub(wpos(B.armR)).normalize(), o = b.push && S.boulders.find(o => Math.abs(o.x - b.x) < 1.6); let c = null, w = .3;
    if (b.carry && S.fitch.held && !S.cradle) c = wpos(fitch.b.root).add(V3(0, -.2, 0)); else if (b.brace) { c = V3(b.brace.x - .1, b.brace.y + b.brace.open * 3.5 - .12, 0); w = .36; } else if (o) { c = V3(o.x - Math.sign(o.x - b.x) * 1.08, b.y + 1.05, 0); w = .34; }
    this.gripK = approach(this.gripK || 0, c ? 1 : 0, c ? 22 : 12, dt); if (!c || this.gripK < .02) return;
    for (const s of ['L', 'R']) { const k = s === 'L' ? 1 : -1, h = B['hand' + s], T = wpos(h).lerp(c.clone().addScaledVector(side, k * w), this.gripK); ik2(B['arm' + s], B['fore' + s], h, T, side.clone().multiplyScalar(k).add(V3(0, -.6, 0))); }
    this.o.updateMatrixWorld(true);
  }
  // her umbrella: shouldered when she runs, a sail when she glides, a lance when she lunges, a drill when she is thrown
  umbrella(b, n, dt) {
    const f = Math.sin(this.yaw), c = Math.cos(this.yaw), u = this.b.umb, fast = /dash/.test(n), want = /glide|soar/.test(n) ? V3(.12 * Math.sin(G.uTime.value * 2), 1, 0) : n === 'dash1' ? V3(0, 1, 0).applyQuaternion(this.b.foreR.getWorldQuaternion(new THREE.Quaternion())) : fast ? V3(b.ddx, b.ddy, 0) : n === 'thrown' ? V3(b.vx, b.vy, 0) : /swim|tread/.test(n) ? V3(-f, n === 'swim' ? .12 : .8, .3) : n === 'guard' ? V3(f, .42, .25) : n === 'climb' ? V3(-f * .7, -.5, .3) : n === 'walk' ? V3(-f * .8, .7, .3) : n === 'run' ? V3(-f * .9, .55, .35) : n === 'jump' || n === 'fall' ? V3(-f * .3, 1, .1) : /sleep|sit|carried/.test(n) ? V3(-f, .35, .5) : V3(-f * .5, .85, .45 - c * .6);
    u.scale.setScalar(S.disc || S.on.young || S.on.shelter ? .001 : 1); this.shaft.lerp(want.normalize(), 1 - Math.exp(-(fast ? 60 : 15) * dt)).normalize(); const to = /glide|soar/.test(n) ? 1 : (fast || n === 'thrown') && b.comet ? .8 : n === 'dash1' ? .7 : 0; this.openV += ((to - this.open) * 340 - this.openV * 20) * dt; this.open = clamp(this.open + this.openV * dt, 0, 1.15);
    const dir = V3(0, 1, 0).applyQuaternion(u.getWorldQuaternion(new THREE.Quaternion())); aim(u, dir, this.shaft.clone()); if ((fast || n === 'thrown') && b.comet) turnWorld(u, QT.setFromAxisAngle(this.shaft, G.uTime.value * 26 % 6.283)); this.o.updateMatrixWorld(true);
    const th = lerp(.13, 1.2, this.open), sn = Math.sin(th), cs = -Math.cos(th);
    for (const r of this.ribs) { const now = V3(0, 1, 0).applyQuaternion(r.getWorldQuaternion(new THREE.Quaternion())), out = now.clone().addScaledVector(this.shaft, -now.dot(this.shaft)).normalize(); aim(r, now, out.multiplyScalar(sn).addScaledVector(this.shaft, cs)); }
  }
  plant(b) {     // legs reach to where the ground really is under each foot
    for (const s of ['L', 'R']) { const f = this.b['foot' + s], p = wpos(f), g = groundAt(p.x); if (g < -99) continue; const d = clamp(g - b.y, -.35, .3); if (Math.abs(d) < .015) continue; p.y += d; ik2(this.b['thigh' + s], this.b['shin' + s], f, p, V3(Math.sin(this.yaw), .1, Math.cos(this.yaw))); }
  }
}

const EYE_OPEN = 1;      // which of the two
// The Keeper. Standing and walking, it decides where each of its four paws goes and the body hangs between them; in a gallop and asleep the legs are acted.
// It has no arms: to reach something it goes there with its whole body, and its neck does the last bit.
const OWN = new Set(['chase', 'rest']), LIMB = { F: ['arm', 'fore', 'hand'], H: ['thigh', 'shin', 'foot'] }, GAIT = { HL: 0, FL: .25, HR: .5, FR: .75 };
class Giant extends Rigged {
  constructor(gltf) {
    super(gltf.scene.getObjectByName('keeper'), gltf.animations, 'keeper', paint('metal'), 1); Object.assign(this, { x: 0, z: -16, vx: 0, goal: 0, speed: 5, crouch: 0, crouchTo: 0, reachK: 0, reachTo: null, target: V3(), shift: V3(), lit: 1, face: 1, size: 1, y: 0, floor: null, tall: 6.45, clock: 0, ang: 0 });
    const pelt = this.o.getObjectByName('keeper_fur') || gltf.scene.getObjectByName('keeper_fur'), many = new THREE.InstancedBufferGeometry(); pelt.material = paint('flesh', { glow: 0, dense: 9, rim: .4, tint: '#5a5552' });
    for (const k in pelt.geometry.attributes) many.setAttribute(k, pelt.geometry.attributes[k]); many.setIndex(pelt.geometry.index); many.instanceCount = 14; const fur = new THREE.SkinnedMesh(many, paint('fur', { shells: 14 })); fur.frustumCulled = false; pelt.parent.add(fur); fur.bind(pelt.skeleton, pelt.bindMatrix); this.fur = fur;
    this.play('idle', 0); this.act.idle.weight = 0; this.o.updateMatrixWorld(true); const hang = (m, b) => { this.o.add(m); this.o.updateMatrixWorld(true); this.b[b].attach(m); return m; };
    this.lights = gltf.scene.getObjectByName('keeper_heart'); this.lights.material = paint('flesh', { glow: 1.3 }); hang(this.lights, 'body'); this.eyes = gltf.scene.getObjectByName('keeper_eyes'); this.eyes.material = paint('flesh', { glow: 3 }); hang(this.eyes, 'head'); for (const m of [this.lights, this.eyes]) m.layers.enable(1);
    this.locks = [0, 1, 2].map(i => { const m = new THREE.Mesh(World.geo.bowl_light.clone().translate(0, -1.38, 0), paint('flesh', { glow: 2, tint: '#7fe8ff' })); m.position.set(1.42, 6.6 - Math.abs(i - 1) * .3, 1.3 - i * .85); return hang(m, 'body'); });
    this.feet = ['FL', 'FR', 'HL', 'HR'].map(n => { const e = n[0], s = n[1], foot = this.b[LIMB[e][2] + s], p = wpos(foot); return { n, e, s, side: s === 'L' ? 1 : -1, bones: LIMB[e].map(k => this.b[k + s]), rest: foot.getWorldQuaternion(new THREE.Quaternion()), lift: p.y, at: V3(p.x, 0, e === 'F' ? 2.5 : -3.05), back: p.z - (e === 'F' ? 2.5 : -3.05), p: V3(), from: V3(), t: 1, own: 0, ph: 0 }; });
    this.act.idle.weight = 1; this.neck = [this.b.neck2, this.b.neck1]; this.tip = () => this.b.head.localToWorld(V3(0, 2.05, -.3)); this.springs = [new Spring(this.b.tail2, 1.8, 70, 6, .5), new Spring(this.b.tail3, 1.6, 50, 5, .7)]; this.o.visible = false;
  }
  at(x, z) { return this.floor ?? Math.max(World.at(x, z) ?? World.base(x) - 1, World.nameAt(x) === 'marsh' ? LEVEL.water.y - 1.4 : -99); }
  home(f, lead = 0) { const c = Math.cos(this.yaw), s = Math.sin(this.yaw), w = f.at.x * this.size, l = f.at.z * this.size + lead, x = this.x + this.shift.x + c * w + s * l, z = this.z + this.shift.z - s * w + c * l; return V3(x, this.at(x, z), z); }
  show(x, z, face = 1, size = 1) { Object.assign(this, { floor: null, x, z, goal: x, vx: 0, face, size, yaw: face * Math.PI / 2, reachK: 0, reachTo: null, crouch: 0, crouchTo: 0, ox: x, oz: z }); this.shift.set(0, 0, 0); this.o.scale.setScalar(size); for (const f of this.feet) { f.p.copy(this.home(f)); f.t = 1; } this.y = this.at(x, z); this.o.visible = true; }
  hide() { this.o.visible = false; }
  update(dt, t, onFoot) {
    if (!this.o.visible) return; const { b: B, size } = this, d = this.goal - this.x, want = clamp(d * 1.4, -this.speed, this.speed); this.vx = approach(this.vx, Math.abs(d) < .15 ? 0 : want, 2.6, dt); this.x += this.vx * dt;
    if (this.turn !== undefined ? this.turn : Math.abs(this.vx) > .8) this.face = Math.sign(this.vx) || this.face; this.yaw = approach(this.yaw, this.yawTo ?? this.face * Math.PI / 2, 2.4, dt);
    const fwd = V3(Math.sin(this.yaw), 0, Math.cos(this.yaw)), qy = new THREE.Quaternion().setFromAxisAngle(UPV, this.yaw), own = OWN.has(this.cur) ? 1 : 0, X = this.x + this.shift.x, Z = this.z + this.shift.z, sp0 = Math.min(18, Math.hypot(X - (this.ox ?? X), Z - (this.oz ?? Z)) / Math.max(dt, .004)); this.ox = X; this.oz = Z; const sp = this.sp = approach(this.sp || 0, sp0, 8, dt);
    // walking: every paw has its turn, faster and longer with speed. Standing: whichever is furthest from where it belongs takes a step
    const L = (3 + sp * .55) * size, cycle = L / Math.max(sp, .1), trot = smooth(4, 7, sp), duty = lerp(.3, .46, trot), dir = Math.sign((X - (this.lx ?? X)) * fwd.x + (Z - (this.lz ?? Z)) * fwd.z) || 1; this.lx = X; this.lz = Z; if (sp > .6) this.clock = (this.clock + dt / cycle) % 1;
    for (const f of this.feet) {
      f.own = approach(f.own, own, own ? 7 : 4, dt); if (this.stomp && f.n === 'FR') { f.t = 1; f.own = approach(f.own, 0, 30, dt); f.p.lerp(this.stomp, 1 - Math.exp(-34 * dt)); continue; }
      const lead = sp > .6 ? dir * sp * cycle * (1 - duty) * .5 : 0, h = this.home(f, lead), off = lerp(GAIT[f.n], f.n === 'HL' || f.n === 'FR' ? 0 : .5, trot), u = (this.clock + off) % 1;
      if (f.own > .6) { f.p.copy(this.home(f)); f.t = 1; if (onFoot && this.cur === 'chase') { const q = (this.act.chase.time / this.act.chase.getClip().duration + { HL: 0, HR: .1, FL: .46, FR: .58 }[f.n]) % 1; if (q < f.ph) onFoot(f.p, 9); f.ph = q; } continue; }
      if (f.t >= 1) { const far = f.p.distanceTo(h); if (sp > .6 ? u < duty && u < .2 || far > L * 1.1 : far > .55 * size && !this.feet.some(o => o.t < 1)) { f.t = 0; f.from.copy(f.p); f.T = sp > .6 ? clamp(cycle * duty, .16, .6) : .42; } }
      else { f.t = Math.min(1, f.t + dt / f.T); const k = f.t * f.t * (3 - 2 * f.t); f.p.lerpVectors(f.from, h, k); f.p.y += Math.sin(Math.PI * k) * (.55 + sp * .1) * size; if (f.t >= 1) { f.p.y = this.at(f.p.x, f.p.z); onFoot && onFoot(f.p, sp); } }
    }
    this.crouch = approach(this.crouch, this.crouchTo, this.quick || 3.2, dt); const ground = e => (this.at(...['x', 'z'].map(k => this.home(e[0])[k])) + this.at(...['x', 'z'].map(k => this.home(e[1])[k]))) / 2, gf = ground(this.feet.slice(0, 2)), gb = ground(this.feet.slice(2)), free = 1 - (this.feet[2].own + this.feet[3].own) / 2; this.y = approach(this.y, (gf + gb) / 2, 5, dt); this.ang = approach(this.ang, clamp(Math.atan2(gb - gf, 5.5 * size), -.4, .4), 4, dt);
    // where its jaws are, and how far the body has to go so that the neck can do the rest
    const drop = Math.min(this.crouch * .7, 4.4) * free, pose = () => { this.o.position.set(this.x + this.shift.x, this.y - drop * size + this.shift.y, this.z + this.shift.z); this.o.rotation.set(this.ang + this.dip, this.yaw, 0, 'YXZ'); this.o.updateMatrixWorld(true); };
    this.reachK = approach(this.reachK, this.reachTo ? 1 : 0, this.reachTo ? this.reachV || 9 : 3.5, dt); if (this.reachTo) this.target.copy(this.reachTo); this.mix.update(dt); this.dip = approach(this.dip || 0, this.reachTo ? clamp(-(this.shift.y + .4) * .1, -.22, .34) : 0, 6, dt); pose();
    const gap = V3(); if (this.reachTo) { gap.copy(this.target).sub(this.tip()); const l = gap.length(), slack = 1.3 * size; gap.multiplyScalar(l > slack ? (l - slack) / l : 0).add(this.shift); gap.y = clamp(gap.y, -(3.9 * size - drop), 1.6 * size); } this.shift.lerp(gap, 1 - Math.exp(-(this.reachTo ? this.reachV || 9 : 3) * dt)); pose();
    for (const f of this.feet) {
      const [a, b, c] = f.bones, low = wpos(c), swing = f.t < 1 ? Math.sin(f.t * 3.14) * .9 : 0, ankle = f.p.clone().add(V3(0, f.lift * size, 0)).addScaledVector(fwd, f.back * size); if (f.own > .98) continue; const q0 = c.getWorldQuaternion(new THREE.Quaternion()), q = qy.clone().multiply(new THREE.Quaternion().setFromAxisAngle(V3(1, 0, 0), swing)).multiply(f.rest).slerp(q0, f.own);
      ik2(a, b, c, ankle.lerp(low, f.own), fwd.clone().multiplyScalar(f.e === 'F' ? -1 : 1)); c.parent.getWorldQuaternion(QP); c.quaternion.copy(QP.invert().multiply(q)); c.updateMatrixWorld(true);
    }
    if (this.reachK > .02) reach(this.neck, this.tip, this.target, this.reachK, 5); this.fist = approach(this.fist || 0, this.grab || 0, this.grab > 0 ? 30 : 9, dt); if (Math.abs(this.fist) > .02) { B.jaw.rotateX(this.fist); B.jaw.updateMatrixWorld(true); }
    for (const s of this.springs) s.step(Math.min(dt, .033));
    const u = this.lights.material.uniforms, beat = Math.max(0, Math.sin(t * 2.6)) ** 6, e = this.eyes.material.uniforms; u.uGlow.value = this.lit * (1 + .5 * beat); this.lights.visible = this.lit > .02; this.eyes.visible = this.wink ? t % 7.3 > .16 : this.cur !== 'rest'; { const g = this.eyes.geometry, n = (g.index || g.attributes.position).count / 2; g.setDrawRange(this.wink ? EYE_OPEN * n : 0, this.wink ? n : Infinity); }      // asleep on the cover, but one eye is not
    e.uTint.value.set(this.lit > .5 && !this.wink ? '#ffc46a' : this.wink ? '#ff0a02' : '#ff2a12'); e.uGlow.value = this.wink ? 1.9 + .4 * Math.sin(t * 1.9) : 2.6 + .8 * Math.sin(t * 11) * Math.sin(t * 3.1);
    // hot breath
    if (Math.random() < (/cry|snarl|chase/.test(this.cur) ? .5 : .08)) { const m = this.tip(); sparks.add(m.x, m.y, m.z, { c: this.lit > .5 || Math.random() < .7 ? SPARK.dust : SPARK.red, vx: fwd.x * 2 + (Math.random() - .5), vy: .6, vz: fwd.z * 2, life: 1, size: .5, wob: .5 }); }
  }
  get chest() { return this.lights.localToWorld(V3(0, 6.45, .45)); }
  get eye() { return this.eyes.localToWorld(V3(0, 9.4, 6.2)); }
}

// The valley's machines, gone wrong. A Husk's plates are separate meshes, so they can come off one blow at a time.
const FOEART = { gloom: [1.55, { dense: 2.6, rim: 1.2 }], husk: [1.02, { dense: 2.6, rim: 1.3 }], shade: [1.25, { dense: 1.2, rim: 1.2 }] };
const FOEKIND = { swift: [.8, '#ffd9a0'], bomb: [1.12, '#ff9a80'], big: [1.6, '#b9c4e0'], ram: [1.18, '#e6b48a'] };      // the same machine, built for different work
class Foe extends Rigged {
  constructor(gltf, k) {
    super(THREE.clone(gltf.scene.getObjectByName(k)), gltf.animations, k, paint('flesh', FOEART[k][1]), FOEART[k][0]); this.k = k; this.plates = []; this.size = FOEART[k][0];
    if (k === 'husk') { this.o.scale.setScalar(1); this.o.updateMatrixWorld(true); gltf.scene.traverse(m => { const q = /^husk_(\d)_(\w+)$/.exec(m.name); if (q && m.isMesh) { const p = new THREE.Mesh(m.geometry, this.mat); p.layers.enable(1); this.o.add(p); this.o.updateMatrixWorld(true); this.b[q[2]].attach(p); this.plates.push({ n: +q[1], p }); } }); this.o.scale.setScalar(this.size); }
    this.play(k === 'shade' ? 'fly' : k === 'husk' ? 'idle' : 'crawl'); this.o.visible = false; this.foe = null;
  }
  take(f) { const [m, c] = FOEKIND[f.v] || [1, '#fff']; this.foe = f; this.size = FOEART[f.k][0] * m; this.o.scale.setScalar(this.size); this.mat.uniforms.uTint.value.set(c); this.yaw = f.dir * 1.3; this.left = 4; this.o.visible = true; for (const q of this.plates) q.p.visible = true; }
  drop() { this.foe = null; this.o.visible = false; this.end = 0; }
  // beaten: thrown back, spinning, burning brighter until the shell gives way
  die(dt, burst) {
    const f = this.foe; if (!this.end) { this.end = dt; this.play(f.k === 'husk' ? 'reel' : 'stun', .04, 2); } const k = (this.end += dt) / (f.k === 'husk' ? .62 : .4), d = Math.sign(this.o.position.x - (S.fitch.dash > 0 ? S.fitch.x : S.dunn.x)) || -f.dir;
    if (f.k === 'husk') { this.o.position.set(f.x + Math.sin(k * 60) * .07 * k, f.y - k * k * .25, 0); this.o.rotation.z = -d * k * k * .5; } else { this.o.position.x += d * 7 * (1 - k * .5) * dt; this.o.position.y = f.y + Math.sin(Math.min(1, k) * 2.6) * 1.1; this.o.rotation.z -= d * 17 * dt; }
    this.mat.uniforms.uFlash.value.set(k * k * 1.1, k * k * .75, k * k * .35); this.mat.uniforms.uGlow.value = 1 + k * 3; this.o.scale.setScalar(this.size * (1 + k * k * .22)); this.mix.update(dt); if (Math.random() < .7) sparks.add(this.o.position.x, this.o.position.y + f.h * .4, .3, { c: SPARK.gold, vx: (Math.random() - .5) * 5, vy: Math.random() * 5, g: 8, life: .5, size: .1 });
    if (k >= 1) { burst(this.o.position.x, this.o.position.y + f.h * .4, f); f.art = null; this.o.scale.setScalar(this.size); this.drop(); }
  }
  update(dt, t, off) {
    const f = this.foe, st = f.st, v = Math.abs(f.vx), up = st === 'rise' ? smooth(0, .75, f.t) : 1, jam = f.stun > 0;
    if (f.k === 'gloom') this.play(jam ? 'stun' : st === 'wind' ? 'wind' : st === 'leap' || f.air ? 'leap' : 'crawl', .08, jam ? 1.4 : st === 'crawl' || st === 'prowl' ? .3 + v * .6 : 1, st === 'wind');
    else if (f.k === 'husk') this.play(jam || st === 'reel' && !f.armor ? 'reel' : st === 'ram' ? 'walk' : st === 'wind' || st === 'rest' && this.cur === 'smash' ? 'smash' : v > .3 ? 'walk' : 'idle', .12, v > .3 && st === 'prowl' ? .7 + v * .3 : 1, st === 'wind' || st === 'rest');
    else this.play(jam ? 'stun' : st === 'wind' ? 'wind' : 'fly', .1, jam ? 1.6 : 1.3, st === 'wind');
    this.yaw = approach(this.yaw, f.dir * 1.3, 10, dt); const shake = f.hurt > 0 ? Math.sin(t * 90) * .07 : 0, bury = (1 - up) * (f.h + .5);
    this.o.position.set(f.x + shake + (f.sx || 0), f.y + (f.sy || 0) - bury + (f.k === 'shade' ? -.18 : jam ? .1 : 0), 0); this.o.rotation.set(0, this.yaw, f.air ? -f.dir * f.vy * .05 : 0);
    if (st === 'rise' && Math.random() < .5) sparks.add(f.x + (Math.random() - .5), groundAt(f.x) + .1, 0, { c: Math.random() < .4 ? SPARK.gold : SPARK.dust, vy: 2 + Math.random() * 2, g: 6, life: .7, size: .16 });
    const u = this.mat.uniforms, warn = st === 'wind' ? .5 + .5 * Math.sin(t * 38) : 0, k = f.hurt > .1 ? .38 : 0; u.uFlash.value.set(k + warn * .05, k * .8 + (jam ? .05 : 0), k * .6 + (jam || f.lit ? .1 : 0)); if (f.fuse) { const q = Math.sin(t * (18 + 40 * (1.05 - f.fuse))) > 0 ? .5 : 0; u.uFlash.value.set(q, q * .2, 0); this.o.scale.setScalar(this.size * (1 + .25 * (1.05 - f.fuse) + q * .1)); if (Math.random() < .6) sparks.add(f.x, f.y + f.h, 0, { c: SPARK.gold, vx: (Math.random() - .5) * 3, vy: 2 + Math.random() * 3, g: 8, life: .4, size: .12 }); } if (st === 'ram') { this.o.rotation.z = -f.dir * .28; for (let i = 0; i < 2; i++) sparks.add(f.x - f.dir * .7, f.y + .2, (Math.random() - .5), { c: SPARK.dust, vx: -f.dir * 3, vy: 1 + Math.random() * 2, life: .6, size: .4 }); } u.uGlow.value = jam ? .15 + .3 * Math.random() : 1 + warn * 1.1 + (f.open > 0 ? .8 + .5 * Math.sin(t * 12) : 0);
    if ((jam || f.lit > 0) && Math.random() < .12) sparks.add(f.x + (Math.random() - .5) * f.r * 2, f.y + Math.random() * f.h, .4, { c: SPARK.ice, vx: (Math.random() - .5) * 3, vy: Math.random() * 3, g: 9, life: .4, size: .07 });
    this.mix.update(dt); if (this.plates.length) { while (this.left > f.armor) { const n = 5 - this.left--; for (const q of this.plates) if (q.n === n && q.p.visible) { q.p.visible = false; off(q.p, f); } } while (this.left < f.armor) { this.left++; for (const q of this.plates) if (q.n === 5 - this.left) q.p.visible = true; } }
  }
}

// The four bosses. Their poses follow the clock of the rules, so what you see is exactly what can hit you.
const TIMED = new Set([...Object.keys(TELL), 'flinch', 'roar', 'die', 'fin']);
class Chief extends Rigged {
  constructor(gltf, k) {
    super(gltf.scene.getObjectByName(k), gltf.animations, k, paint('flesh', { dense: 3, rim: 1.1, grain: k === 'maw' ? 1.1 : 1.7 })); this.k = k; this.plates = []; this.o.updateMatrixWorld(true);
    gltf.scene.traverse(m => { const q = new RegExp(`^${k}_(\\d)_(\\w+)$`).exec(m.name); if (q && m.isMesh) this.plates.push({ n: +q[1], src: m, bone: q[2] }); });
    for (const q of this.plates) { q.p = new THREE.Mesh(q.src.geometry, this.mat); q.p.layers.enable(1); this.o.add(q.p); this.o.updateMatrixWorld(true); this.b[q.bone].attach(q.p); }
    this.springs = k === 'stoker' ? [new Spring(this.b.stackL, 1.8, 170, 9, .3), new Spring(this.b.stackR, 1.8, 150, 9, .3)] : k === 'reaper' ? [new Spring(this.b.wingL, 1.4, 90, 8, .6), new Spring(this.b.wingR, 1.4, 80, 8, .6)] : [];
    if (/maw|weaver/.test(k)) { const g = new THREE.CylinderGeometry(k === 'maw' ? .3 : .05, k === 'maw' ? .17 : .05, 1, 12, 8).translate(0, .5, 0), c = k === 'maw' ? [.42, .05, .06, .04] : [.9, .45, 1, .7]; g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => c).flat(), 4)); this.cord = new THREE.Mesh(g, this.mat); this.cord.layers.enable(1); this.cord.visible = false; this.cord.frustumCulled = false; Gfx.scene.add(this.cord); } this.play('idle'); this.o.visible = false; this.foe = null;
  }
  take(f) { this.foe = f; this.yaw = f.dir * .95; this.left = 4; this.o.visible = true; for (const q of this.plates) q.p.visible = true; for (const s of this.springs) s.p = null; }
  drop() { this.foe = null; this.o.visible = false; if (this.cord) this.cord.visible = false; }
  die() { this.drop(); }
  spot(bone, x, y, z) { return this.b[bone].localToWorld(V3(x, y, z)); }
  get mouth() { return this.k === 'stoker' ? this.spot('body', 0, .26, 1.7) : V3(this.o.position.x + this.foe.dir * 1.1, this.o.position.y + CHIEF[this.k].heart, .2); }
  top(s) { return this.spot('stack' + s, 0, 2, 0); }
  update(dt, t, off) {
    const f = this.foe, st = f.st, v = Math.abs(f.vx), n = st === 'rise' ? 'enter' : st === 'dying' ? 'die' : st === 'chew' ? 'chew' : st === 'reel' || st === 'last' ? 'kneel' : TIMED.has(st) ? st : v > .3 ? 'walk' : 'idle', timed = st === 'rise' || TIMED.has(n);
    this.play(n, st === 'rise' ? 0 : n === 'kneel' ? .3 : .13, timed ? 0 : n === 'walk' ? .55 + v * .28 : st === 'last' ? 1.7 : 1, timed); if (timed) this.act[n].time = Math.min(f.t, this.act[n].getClip().duration - .001);
    this.yaw = approach(this.yaw, f.dir * .95, 9, dt); const shake = (f.hurt > 0 ? .06 : st === 'dying' ? .03 + f.t * .03 : st === 'last' ? .03 : 0) * Math.sin(t * 83);
    this.o.position.set(f.x + shake + (f.sx || 0), f.y + (f.sy || 0), -.95); this.o.rotation.set(0, this.yaw, 0); this.o.visible = (st !== 'rise' || f.t > .05) && !(f.hid && st === 'vanish');
    const u = this.mat.uniforms, warn = f.t < ((TELL[st] || [0])[0]) ? .5 + .5 * Math.sin(t * 30) : 0, k = f.hurt > .1 ? .32 : 0, dying = st === 'dying' ? smooth(0, 3.2, f.t) : 0;
    u.uFlash.value.set(k + warn * .05 + dying * .5, k * .75 + dying * .26, k * .5 + dying * .08); u.uGlow.value = .62 + (f.tier || 0) * .22 + warn * .9 + (f.open > 0 || st === 'last' ? .7 + .5 * Math.sin(t * 11) : 0) + dying * 3 + .12 * Math.sin(t * 7);
    this.mix.update(dt); this.o.updateMatrixWorld(true); for (const s of this.springs) s.step(Math.min(dt, .033));
    const want = f.armor > 0 ? Math.ceil(f.armor / PLATES[f.tier || 0] * 4) : 0; while (this.left > want) { const n = 5 - this.left--; for (const q of this.plates) if (q.n === n && q.p.visible) { q.p.visible = false; off(q.p, f); } } while (this.left < want) { this.left++; for (const q of this.plates) if (q.n === 5 - this.left) q.p.visible = true; }
    if (this.cord) {      // the toad's tongue; the spider's own thread
      const c = this.cord, up = this.k === 'weaver' && st === 'drop' && f.t > .6 && f.t < 2.6; c.visible = f.lash > .1 || up; if (f.lash > .1) { const p = V3(f.x + f.dir * .7, f.y + 1.75, 0), to = V3(f.x + f.dir * f.lash, f.y + .62, 0); c.position.copy(p); c.quaternion.setFromUnitVectors(UPV, to.clone().sub(p).normalize()); c.scale.set(1, p.distanceTo(to), 1); for (let i = 0; i < 2; i++) sparks.add(to.x, to.y, .2, { c: SPARK.red, vx: (Math.random() - .5) * 3, vy: Math.random() * 3, g: 9, life: .4, size: .12 }); } else if (up) { c.position.set(f.x, f.y + 3, -.9); c.quaternion.identity(); c.scale.set(1, 26, 1); }
    }
    if (/drop|vanish|stab/.test(st) && f.t < TELL[st][0] + (st === 'stab' ? .6 : 0) && (st !== 'vanish' || f.t > 1.02)) for (let i = 0; i < 3; i++) sparks.add(f.mx + (Math.random() - .5) * (st === 'drop' ? 3.4 : 1.6), groundAt(f.mx) + .08, Math.random() - .5, { c: this.k === 'weaver' ? SPARK.pink : SPARK.red, vy: 1.5 + Math.random() * 2, life: .5, size: .14 });
    if (st === 'cross' && f.t > .45 && f.t < .9) for (let i = 0; i < 5; i++) { const x = lerp(f.x0, f.mx, Math.random()); sparks.add(x, groundAt(x) + .7, (Math.random() - .5) * .4, { c: SPARK.red, vx: f.dir * 3, life: .22, size: .1 }); }
    if (st === 'gulp' && f.t > .5 && f.t < 2.4) { const p = V3(f.x + f.dir * .8, f.y + 1.6, .2); for (let i = 0; i < 6; i++) { const r = 2 + Math.random() * 7; sparks.add(f.x + f.dir * r, f.y + .1 + Math.random() * 2.6, (Math.random() - .5) * 2, { c: i % 3 ? SPARK.dust : SPARK.leaf, vx: -f.dir * 5, life: .5, size: i % 3 ? .34 : .1, to: () => p }); } }
    if (this.k === 'reaper' && Math.random() < .14 + .2 * (f.tier || 0) + (Math.abs(f.vx) > 1 ? .3 : 0)) sparks.add(f.x - f.dir * (.5 + Math.random()), f.y + 1.4 + Math.random() * 2, -.8, { c: SPARK.gold, vx: -f.dir * Math.random() * 2, vy: Math.random(), g: 1.4, life: 1.6, size: .09, wob: 1.4 });
    if (this.k === 'weaver' && Math.random() < .3) { const p = wpos(this.b.abd); sparks.add(p.x + (Math.random() - .5) * 2, p.y + 1 + (Math.random() - .5) * 2, p.z + .6, { c: SPARK.pink, vy: .5, life: .9, size: .08, wob: .7 }); }
    if (this.k === 'maw' && Math.random() < .3) sparks.add(f.x + f.dir * (1 + Math.random()), f.y + 1.5, Math.random() - .5, { c: f.tier ? SPARK.red : SPARK.leaf, vy: -.4, g: 9, life: .5, size: .09 });
    // it is always burning; how hard depends on what it is about to do
    if (this.k === 'stoker') { const puff = st === 'coals' || st === 'roar' || st === 'dying' ? 1 : .16 + .12 * (f.tier || 0); for (const s of ['L', 'R']) if (Math.random() < puff) { const p = this.top(s); sparks.add(p.x, p.y, p.z, { c: Math.random() < .45 ? SPARK.red : SPARK.gold, vx: (Math.random() - .5) * 1.6 - f.vx * .3, vy: 2 + Math.random() * 3 * (1 + puff), life: .8, size: .14 + puff * .2, drag: 1.4 }); if (Math.random() < .5) sparks.add(p.x, p.y + .2, p.z, { c: SPARK.red, vy: 2.2, vx: (Math.random() - .5) * 2, life: 1.2, size: .3, drag: .8 }); } }
    if (f.open > 0 || st === 'last' || dying) { const p = this.mouth; if (Math.random() < .7) sparks.add(p.x + (Math.random() - .5), p.y + (Math.random() - .5), .4, { c: Math.random() < .5 ? SPARK.gold : SPARK.red, vx: f.dir * Math.random() * 3 + (Math.random() - .5) * 2, vy: 1 + Math.random() * 3, life: .7, size: .2 + dying * .2 }); }
    if (st === 'breath' && f.t > .3 && f.t < 1.12) { const p = this.mouth; for (let i = 0; i < 3; i++) { const a = Math.random() * 6.28, r = 1.4 + Math.random() * 2; sparks.add(p.x + f.dir * (.6 + Math.random() * 2), p.y + Math.sin(a) * r, .3, { c: i ? SPARK.gold : SPARK.red, life: .38, size: .16, to: () => p }); } }
    if (f.reach > 0) { const p = this.mouth; for (let i = 0; i < 7; i++) { const s = Math.random(), q = f.reach * s; sparks.add(f.x + f.dir * (.9 + q), lerp(p.y, f.y + .75, Math.min(1, s * 1.6)) + (Math.random() - .5) * (.35 + s * 1.5), (Math.random() - .4) * (.4 + s), { c: s < .2 ? SPARK.pale : Math.random() < .3 ? SPARK.gold : SPARK.red, vx: f.dir * (7 + Math.random() * 6), vy: Math.random() * 3 * s, life: .2 + Math.random() * .22, size: .32 + s * .5, drag: 2.4 }); } }
    if (st === 'pound' && f.t > .3 && f.t < .95 || st === 'leap' && f.t > .6 && f.t < 1.5) for (let i = 0; i < 2; i++) sparks.add(f.mx + (Math.random() - .5) * 2.6, groundAt(f.mx) + .08, (Math.random() - .5), { c: SPARK.red, vy: 1.5 + Math.random() * 2, life: .5, size: .13 });
    for (const w of f.waves || []) { const g = groundAt(w.x), k = 1 - w.t / 1.25; for (let i = 0; i < 4; i++) sparks.add(w.x - w.d * Math.random() * .7, g + .05, (Math.random() - .5) * 1.6, { c: i < 2 ? SPARK.gold : i < 3 ? SPARK.red : SPARK.dust, vx: w.d * 2, vy: (2.5 + Math.random() * 3.5) * (.5 + k * .5), g: 9, life: .42, size: i < 3 ? .24 : .5 }); }
    if (n === 'walk') { const ph = this.act.walk.time / this.act.walk.getClip().duration * 2 | 0; if (ph !== this.ph) { this.ph = ph; Sound.play('foot', (f.x - cam.x) / 16, { v: .5 }); Game.shake = Math.min(1, Game.shake + .16); sparks.burst(f.x + (ph ? .8 : -.8), f.y + .1, 0, 8, { c: SPARK.dust, v: 3, up: .6, life: .7, size: .4 }); } }
  }
}

// The pike: a fin alongside, then the whole of it across the deck
class Pike {
  constructor() { this.k = 'pike'; this.plates = []; this.mat = paint('flesh', { dense: 3, rim: 1.2 }); this.o = new THREE.Group(); this.jaw = new THREE.Mesh(World.geo.pike_jaw, this.mat); this.jaw.position.set(.75, -.06, 0); this.o.add(new THREE.Mesh(World.geo.pike, this.mat), this.jaw); this.o.traverse(m => m.layers.enable(1)); this.o.visible = false; Gfx.scene.add(this.o); this.foe = null; }
  take(f) { this.foe = f; this.o.visible = true; }
  drop() { this.foe = null; this.o.visible = false; }
  die(dt, burst) { const f = this.foe; if (!f.gone) burst(f.x, f.y + .4, f); f.art = null; this.drop(); }
  update(dt, t) {
    const f = this.foe, swim = f.st === 'swim', o = this.o, W = LEVEL.water.y; o.position.set(f.x + (f.sx || 0), swim ? W - .32 : f.y + .3 + (f.sy || 0), swim ? .9 : 0); o.rotation.set(0, f.dir > 0 ? 0 : Math.PI, 0); o.rotateZ(swim ? 0 : f.st === 'reel' ? t * 14 : Math.atan2(f.vy, 11)); o.rotateY(Math.sin(t * 16) * .16);
    this.jaw.rotation.z = swim ? 0 : -.75 - .15 * Math.sin(t * 30); this.mat.uniforms.uGlow.value = swim ? .8 + .8 * Math.sin(t * 20) : 1.6; const k = f.hurt > .1 ? .35 : 0; this.mat.uniforms.uFlash.value.set(k, k * .8, k * .6);
    for (let i = 0; i < 2; i++) sparks.add(o.position.x - f.dir * Math.random() * 1.6, swim ? W + .1 : o.position.y, o.position.z + (Math.random() - .5) * .5, { c: i && swim ? SPARK.red : SPARK.ice, vy: swim ? 1.5 + Math.random() * 2 : -Math.random(), g: 9, life: .6, size: .15 });
  }
}
