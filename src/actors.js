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
const ONCE = new Set(['jump', 'slam', 'throw', 'pulse', 'wake', 'strike', 'cry', 'bow', 'punch0', 'punch1', 'punch2', 'hurt', 'smash', 'wind']);

class Hero extends Rigged {
  constructor(kind, gltf) {
    super(gltf.scene.getObjectByName(kind), gltf.animations, kind, paint('flesh', { dense: kind === 'fitch' ? 1.6 : 2.4, rim: kind === 'fitch' ? 1.3 : 1.2 })); this.kind = kind; this.lookK = 0; this.stepped = 0; this.look = V3(); this.held = 0; this.px = this.py = 0;
    const B = this.b; this.springs = kind === 'fitch' ? [new Spring(B.scarfL, .17, 150, 9, .9), new Spring(B.scarfR, .17, 130, 9, .9), new Spring(B.scarfbL, .25, 80, 6, 1.1), new Spring(B.scarfbR, .25, 70, 6, 1.1), new Spring(B.capebL, .24, 170, 10, .8), new Spring(B.capebR, .24, 170, 10, .8)] : [new Spring(B.head, .4, 420, 20, .12)];
    this.open = 0; this.openV = 0; this.shaft = V3(0, 1, 0); this.ribs = Array.from({ length: 8 }, (_, i) => B['rib' + i]).filter(Boolean);
    // the arms-up pose, borrowed so he can walk while carrying her
    if (kind === 'dunn') { const h = this.act.hold; h.play(); this.mix.update(.01); this.o.updateMatrixWorld(true); this.up = ['armL', 'armR', 'foreL', 'foreR', 'handL', 'handR'].filter(n => B[n]).map(n => [B[n], B[n].quaternion.clone()]); h.stop(); }
    this.play('idle');
  }
  choose(b, pose) {
    if (pose) return pose; if (b.fell) return 'sleep'; const v = Math.abs(b.vx);
    if (this.kind === 'fitch') return b.held ? (S.cradle ? 'sleep' : 'carried') : b.dash > 0 ? 'dash' : b.act === 'hurt' ? 'hurt' : b.act === 'pulse' ? 'pulse' : !b.ground ? (b.glide ? 'glide' : b.vy > 1 ? 'jump' : 'fall') : v > .6 ? 'run' : 'idle';
    if (S.cradle) return v > .4 ? 'cradlewalk' : 'cradle'; if (b.brace) return 'brace'; if (b.act === 'hurt') return 'hurt'; if (b.act === 'punch') return 'punch' + b.combo; if (b.act === 'slam' || b.act === 'throw') return b.act; return !b.ground ? (b.vy > 1 ? 'jump' : 'fall') : b.push ? 'push' : v > .6 ? 'run' : 'idle';
  }
  update(b, dt, k, o = {}) {
    const x = lerp(b.px ?? b.x, b.x, k) + (b.sx || 0), y = lerp(b.py ?? b.y, b.y, k) + (b.sy || 0), n = this.choose(b, o.pose), B = this.b, v = Math.abs(b.vx);
    this.play(n, /slam|pulse|punch|dash|hurt/.test(n) ? .05 : n === 'sleep' || n === 'wake' || n === 'kneel' ? .5 : .15, n === 'run' ? clamp(v / b.run, .5, 1.2) * (this.kind === 'fitch' ? 1.05 : 1.1) : n === 'push' ? .9 : n === 'cradlewalk' ? 1.1 : 1, ONCE.has(n));
    if (b.ground && !this.was && this.fallV < -5) this.sqv -= Math.min(9, -this.fallV * .55); if (!b.ground && this.was && b.vy > 5) this.sqv += 5; this.was = b.ground; this.fallV = b.vy;   // squash and stretch
    this.sqv += (-this.sq * 260 - this.sqv * 17) * dt; this.sq = clamp(this.sq + this.sqv * dt, -.28, .25); const s = 1 + this.sq; this.o.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s));
    const want = o.yaw ?? (b.face > 0 ? Math.PI / 2 : -Math.PI / 2); this.yaw = approach(this.yaw, want, 13, dt); this.o.rotation.set(0, this.yaw, 0);
    this.o.position.set(x, y + (o.dy || 0), (o.z || 0) + (b.held && S.cradle ? .12 : 0)); if (S.cradle && b.held) { this.o.rotation.set(0, b.face * .35, b.face * 1.15); this.o.position.x += b.face * .28; this.o.position.y -= .02; } this.o.visible = !(b.gone > 0) || !!b.fell || !!o.at; if (b.fell) this.o.position.set(b.fell.x, groundAt(b.fell.x) > -50 ? groundAt(b.fell.x) : b.fell.y, 0); if (o.at) this.o.position.copy(o.at); if (o.gone) this.o.visible = false; if (o.spin) this.o.rotation.z = o.spin; if (o.flat) this.o.scale.set(1 + o.flat * .5, 1 - o.flat * .7, 1 + o.flat * .5);
    if (b.dash > 0) this.o.rotateX(-Math.atan2(b.ddy, Math.abs(b.ddx) + .01)); const F = this.mat.uniforms.uFlash.value, hit = b.act === 'hurt' ? .7 : 0; F.set(hit, hit * .25, hit * .15); if (b.inv > 0 && !b.fell && b.act !== 'hurt' && Math.sin(G.uTime.value * 34) > .3) F.setScalar(.12); if (o.glare) F.set(o.glare, o.glare * .3, o.glare * .15);
    if (b.kind === 'fitch' && b.glide) this.o.rotation.z = -.12 * Math.sin(G.uTime.value * 2.1);
    this.mix.update(dt); this.o.updateMatrixWorld(true); if (!this.o.visible) return;
    if (this.up) { this.held = approach(this.held, b.carry ? 1 : 0, 14, dt); if (this.held > .01) for (const [bone, q] of this.up) bone.quaternion.slerp(q, this.held); }
    if (b.ground && !b.on && !b.held && !o.pose) this.plant(b);
    // eyes on whatever matters
    this.lookK = approach(this.lookK, o.look && !b.act ? 1 : 0, 4, dt); if (o.look) this.look.lerp(o.look, 1 - Math.exp(-6 * dt));
    if (this.lookK > .02) { const h = wpos(B.head), f = V3(0, 0, 1).applyQuaternion(this.o.quaternion), to = this.look.clone().sub(h).normalize(); if (to.dot(f) > -.35) { const c = f.clone().lerp(to, .62).normalize(); aim(B.head, f, c, this.lookK * .75); } }
    this.o.updateMatrixWorld(true); for (const q of this.springs) q.step(Math.min(dt, .033)); if (this.ribs.length) this.umbrella(b, n, dt);
    // footfalls come from the feet themselves
    if (n === 'run' || n === 'cradlewalk' || n === 'push') { const ph = (this.act[n].time / this.act[n].getClip().duration * 2 + .3) | 0; if (ph !== this.stepped) { this.stepped = ph; o.foot && o.foot(b); } }
  }
  // his hands go to whatever he is holding: her waist, the gate's edge, the boulder's face
  grip(dt) {
    const b = S.dunn, B = this.b, L = wpos(B.armL), side = L.clone().sub(wpos(B.armR)).normalize(), o = b.push && S.boulders.find(o => Math.abs(o.x - b.x) < 1.6); let c = null, w = .3;
    if (b.carry && S.fitch.held && !S.cradle) c = wpos(fitch.b.root).add(V3(0, -.2, 0)); else if (b.brace) { c = V3(b.brace.x - .1, b.brace.y + b.brace.open * 3.5 - .12, 0); w = .36; } else if (o) { c = V3(o.x - Math.sign(o.x - b.x) * 1.08, b.y + 1.05, 0); w = .34; }
    this.gripK = approach(this.gripK || 0, c ? 1 : 0, c ? 22 : 12, dt); if (!c || this.gripK < .02) return;
    for (const s of ['L', 'R']) { const k = s === 'L' ? 1 : -1, h = B['hand' + s], T = wpos(h).lerp(c.clone().addScaledVector(side, k * w), this.gripK); ik2(B['arm' + s], B['fore' + s], h, T, side.clone().multiplyScalar(k).add(V3(0, -.6, 0))); }
    this.o.updateMatrixWorld(true);
  }
  // her umbrella: shouldered when she runs, a sail when she glides, a lance when she lunges, a drill when she is thrown
  umbrella(b, n, dt) {
    const f = Math.sin(this.yaw), c = Math.cos(this.yaw), u = this.b.umb, fast = n === 'dash', want = n === 'glide' ? V3(.12 * Math.sin(G.uTime.value * 2), 1, 0) : fast ? V3(b.ddx, b.ddy, 0) : n === 'run' ? V3(-f * .9, .55, .35) : n === 'jump' || n === 'fall' ? V3(-f * .3, 1, .1) : /sleep|sit|carried/.test(n) ? V3(-f, .35, .5) : V3(-f * .5, .85, .45 - c * .6);
    this.shaft.lerp(want.normalize(), 1 - Math.exp(-(fast ? 60 : 15) * dt)).normalize(); const to = n === 'glide' ? 1 : fast && b.comet ? .8 : 0; this.openV += ((to - this.open) * 340 - this.openV * 20) * dt; this.open = clamp(this.open + this.openV * dt, 0, 1.15);
    const dir = V3(0, 1, 0).applyQuaternion(u.getWorldQuaternion(new THREE.Quaternion())); aim(u, dir, this.shaft.clone()); if (fast && b.comet) turnWorld(u, QT.setFromAxisAngle(this.shaft, G.uTime.value * 26 % 6.283)); this.o.updateMatrixWorld(true);
    const th = lerp(.13, 1.2, this.open), sn = Math.sin(th), cs = -Math.cos(th);
    for (const r of this.ribs) { const now = V3(0, 1, 0).applyQuaternion(r.getWorldQuaternion(new THREE.Quaternion())), out = now.clone().addScaledVector(this.shaft, -now.dot(this.shaft)).normalize(); aim(r, now, out.multiplyScalar(sn).addScaledVector(this.shaft, cs)); }
  }
  plant(b) {     // legs reach to where the ground really is under each foot
    for (const s of ['L', 'R']) { const f = this.b['foot' + s], p = wpos(f), g = groundAt(p.x); if (g < -99) continue; const d = clamp(g - b.y, -.35, .3); if (Math.abs(d) < .015) continue; p.y += d; ik2(this.b['thigh' + s], this.b['shin' + s], f, p, V3(Math.sin(this.yaw), .1, Math.cos(this.yaw))); }
  }
}

// The giant walks by deciding where to put its feet; the body hangs between them.
class Giant extends Rigged {
  constructor(gltf) {
    super(gltf.scene.getObjectByName('keeper'), gltf.animations, 'keeper', paint('metal'), 1); this.x = 0; this.z = -16; this.vx = 0; this.goal = 0; this.speed = 5; this.crouch = 0; this.crouchTo = 0; this.reachK = 0; this.reachTo = null; this.target = V3(); this.lit = 1; this.face = 1; this.size = 1; this.y = 0; this.floor = null;
    this.lights = gltf.scene.getObjectByName('keeper_heart'); this.lights.material = paint('flesh', { glow: 1.3 }); this.o.updateMatrixWorld(true); this.o.add(this.lights); this.o.updateMatrixWorld(true); this.b.body.attach(this.lights);
    this.locks = [0, 1, 2].map(i => { const m = new THREE.Mesh(World.geo.bowl_light.clone().translate(0, -1.38, 0), paint('flesh', { glow: 2, tint: '#7fe8ff' })); m.position.set(1.28, 9.3 - Math.abs(i - 1) * .2, .9 - i * .85); this.o.add(m); this.o.updateMatrixWorld(true); this.b.body.attach(m); return m; });
    this.rest = {}; for (const n of ['footL', 'footR', 'head']) this.rest[n] = this.b[n].getWorldQuaternion(new THREE.Quaternion());
    this.neck = [this.b.neck3, this.b.neck2, this.b.neck1]; this.tip = () => this.b.head.localToWorld(V3(0, 3, 0)); this.springs = [new Spring(this.b.tail, 2.2, 60, 5, .5), new Spring(this.b.jaw, 1.7, 90, 6, .2)];
    this.feet = ['L', 'R'].map((s, i) => ({ s, side: i ? -1 : 1, p: V3(), from: V3(), to: V3(), t: 1 })); this.o.visible = false; this.play('idle');
  }
  at(x, z) { return this.floor ?? Math.max(World.at(x, z) ?? World.base(x) - 1, World.nameAt(x) === 'marsh' ? LEVEL.water.y - 1.4 : -99); }
  home(f, lead = 0) { const c = Math.cos(this.yaw), s = Math.sin(this.yaw), w = 1.12 * f.side * this.size, x = this.x + c * w + s * lead, z = this.z - s * w + c * lead; return V3(x, this.at(x, z), z); }
  show(x, z, face = 1, size = 1) { Object.assign(this, { floor: null, x, z, goal: x, vx: 0, face, size, yaw: face * Math.PI / 2, reachK: 0, reachTo: null, crouch: 0, crouchTo: 0 }); this.o.scale.setScalar(size); for (const f of this.feet) { f.p.copy(this.home(f)); f.t = 1; } this.y = this.at(x, z); this.o.visible = true; }
  hide() { this.o.visible = false; }
  update(dt, t, onFoot) {
    if (!this.o.visible) return; const { b: B, size } = this, d = this.goal - this.x, want = clamp(d * 1.4, -this.speed, this.speed); this.vx = approach(this.vx, Math.abs(d) < .15 ? 0 : want, 2.6, dt); this.x += this.vx * dt;
    if (this.turn !== undefined ? this.turn : Math.abs(this.vx) > .8) this.face = Math.sign(this.vx) || this.face; this.yaw = approach(this.yaw, this.yawTo ?? this.face * Math.PI / 2, 2.4, dt);
    const sp = Math.abs(this.vx), stride = (1.5 + sp * .3) * size, dur = clamp(.85 - sp * .055, .3, .8) * Math.sqrt(size);
    for (const f of this.feet) {
      if (this.stomp && f.side < 0) { f.t = 1; f.p.lerp(this.stomp, 1 - Math.exp(-34 * dt)); continue; }
      const other = this.feet[f.side > 0 ? 1 : 0], h = this.home(f, sp * dur * .9 * Math.sign(this.vx * this.face || 1));
      if (f.t >= 1) { if (other.t > .55 && f.p.distanceTo(h) > stride * (other.t < 1 ? 1.25 : .62) ) { f.t = 0; f.from.copy(f.p); f.to.copy(h); } }
      else { f.t = Math.min(1, f.t + dt / dur); f.to.lerp(h, .12); const k = f.t * f.t * (3 - 2 * f.t); f.p.lerpVectors(f.from, f.to, k); f.p.y += Math.sin(Math.PI * k) * (1.1 + sp * .16) * size; if (f.t >= 1) { f.p.y = this.at(f.p.x, f.p.z); onFoot && onFoot(f.p, sp); } }
    }
    this.crouch = approach(this.crouch, this.crouchTo, this.quick || 3.2, dt); const [l, r] = this.feet, mid = Math.min(l.from.y && l.t < 1 ? this.at(l.p.x, l.p.z) : l.p.y, r.t < 1 ? this.at(r.p.x, r.p.z) : r.p.y);
    this.y = approach(this.y, mid, 5, dt); const lift = (l.t < 1 ? Math.sin(l.t * 3.14) : 0) + (r.t < 1 ? Math.sin(r.t * 3.14) : 0), lean = ((l.t < 1 ? -1 : 0) + (r.t < 1 ? 1 : 0)) * .03; this.lean = approach(this.lean || 0, lean, 6, dt);
    this.o.position.set(this.x, this.y - (this.crouch - lift * .22) * size - .12, this.z); this.o.rotation.set(0, this.yaw, this.lean); this.mix.update(dt); this.o.updateMatrixWorld(true);
    const fwd = V3(Math.sin(this.yaw), 0, Math.cos(this.yaw)), qy = new THREE.Quaternion().setFromAxisAngle(UPV, this.yaw);
    for (const f of this.feet) { const dip = f.t < 1 ? Math.sin(f.t * 3.14) * .7 : 0, ankle = f.p.clone().add(V3(0, 1.35 * size, 0)).addScaledVector(fwd, -.6 * size); ik2(B['thigh' + f.s], B['shin' + f.s], B['foot' + f.s], ankle, fwd); const q = qy.clone().multiply(new THREE.Quaternion().setFromAxisAngle(V3(1, 0, 0), dip)).multiply(this.rest['foot' + f.s]); B['foot' + f.s].parent.getWorldQuaternion(QP); B['foot' + f.s].quaternion.copy(QP.invert().multiply(q)); B['foot' + f.s].updateMatrixWorld(true); }
    this.reachK = approach(this.reachK, this.reachTo ? 1 : 0, this.reachTo ? this.reachV || 9 : 3.5, dt); if (this.reachTo) this.target.copy(this.reachTo); if (this.reachK > .02) reach(this.neck, this.tip, this.target, this.reachK); this.fist = approach(this.fist || 0, this.grab || 0, this.grab > 0 ? 30 : 9, dt); if (Math.abs(this.fist) > .02) { B.jaw.rotateX(this.fist); B.jaw.updateMatrixWorld(true); }
    for (const s of this.springs) s.step(Math.min(dt, .033));
    this.lights.visible = this.lit > .02; const u = this.lights.material.uniforms, beat = Math.max(0, Math.sin(t * 2.6)) ** 6; u.uGlow.value = this.lit * (1 + .5 * beat); this.lights.visible = this.lit > .02;
  }
  get chest() { return wpos(this.lights).set(0, 0, 0).applyMatrix4(this.b.body.matrixWorld); }
  get eye() { return this.b.head.localToWorld(V3(0, .6, 0)); }
}

// The valley's machines, gone wrong. A Husk's plates are separate meshes, so they can come off one blow at a time.
const FOEART = { gloom: [1.55, { dense: 2.6, rim: 1.2 }], husk: [1.02, { dense: 2.6, rim: 1.3 }], shade: [1.25, { dense: 1.2, rim: 1.2 }] };
class Foe extends Rigged {
  constructor(gltf, k) {
    super(THREE.clone(gltf.scene.getObjectByName(k)), gltf.animations, k, paint('flesh', FOEART[k][1]), FOEART[k][0]); this.k = k; this.plates = []; this.size = FOEART[k][0];
    if (k === 'husk') { this.o.scale.setScalar(1); this.o.updateMatrixWorld(true); gltf.scene.traverse(m => { const q = /^husk_(\d)_(\w+)$/.exec(m.name); if (q && m.isMesh) { const p = new THREE.Mesh(m.geometry, this.mat); p.layers.enable(1); this.o.add(p); this.o.updateMatrixWorld(true); this.b[q[2]].attach(p); this.plates.push({ n: +q[1], p }); } }); this.o.scale.setScalar(this.size); }
    this.play(k === 'shade' ? 'fly' : k === 'husk' ? 'idle' : 'crawl'); this.o.visible = false; this.foe = null;
  }
  take(f) { this.foe = f; this.yaw = f.dir * 1.3; this.left = 4; this.o.visible = true; for (const q of this.plates) q.p.visible = true; }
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
    else if (f.k === 'husk') this.play(jam || st === 'reel' && !f.armor ? 'reel' : st === 'wind' || st === 'rest' && this.cur === 'smash' ? 'smash' : v > .3 ? 'walk' : 'idle', .12, v > .3 && st === 'prowl' ? .7 + v * .3 : 1, st === 'wind' || st === 'rest');
    else this.play(jam ? 'stun' : st === 'wind' ? 'wind' : 'fly', .1, jam ? 1.6 : 1.3, st === 'wind');
    this.yaw = approach(this.yaw, f.dir * 1.3, 10, dt); const shake = f.hurt > 0 ? Math.sin(t * 90) * .07 : 0, bury = (1 - up) * (f.h + .5);
    this.o.position.set(f.x + shake + (f.sx || 0), f.y + (f.sy || 0) - bury + (f.k === 'shade' ? -.18 : jam ? .1 : 0), 0); this.o.rotation.set(0, this.yaw, f.air ? -f.dir * f.vy * .05 : 0);
    if (st === 'rise' && Math.random() < .5) sparks.add(f.x + (Math.random() - .5), groundAt(f.x) + .1, 0, { c: Math.random() < .4 ? SPARK.gold : SPARK.dust, vy: 2 + Math.random() * 2, g: 6, life: .7, size: .16 });
    const u = this.mat.uniforms, warn = st === 'wind' ? .5 + .5 * Math.sin(t * 38) : 0, k = f.hurt > .1 ? .38 : 0; u.uFlash.value.set(k + warn * .05, k * .8 + (jam ? .05 : 0), k * .6 + (jam || f.lit ? .1 : 0)); u.uGlow.value = jam ? .15 + .3 * Math.random() : 1 + warn * 1.1 + (f.open > 0 ? .8 + .5 * Math.sin(t * 12) : 0);
    if ((jam || f.lit > 0) && Math.random() < .12) sparks.add(f.x + (Math.random() - .5) * f.r * 2, f.y + Math.random() * f.h, .4, { c: SPARK.ice, vx: (Math.random() - .5) * 3, vy: Math.random() * 3, g: 9, life: .4, size: .07 });
    this.mix.update(dt); if (this.plates.length) { while (this.left > f.armor) { const n = 5 - this.left--; for (const q of this.plates) if (q.n === n && q.p.visible) { q.p.visible = false; off(q.p, f); } } while (this.left < f.armor) { this.left++; for (const q of this.plates) if (q.n === 5 - this.left) q.p.visible = true; } }
  }
}

// The Stoker. Its poses follow the clock of the rules, so what you see is exactly what can hit you.
const TIMED = new Set(['pound', 'sweep', 'breath', 'coals', 'leap', 'flinch', 'roar', 'die']);
class Stoker extends Rigged {
  constructor(gltf) {
    super(gltf.scene.getObjectByName('stoker'), gltf.animations, 'stoker', paint('flesh', { dense: 3, rim: 1.1 })); this.k = 'stoker'; this.plates = []; this.o.updateMatrixWorld(true);
    gltf.scene.traverse(m => { const q = /^stoker_(\d)_(\w+)$/.exec(m.name); if (q && m.isMesh) this.plates.push({ n: +q[1], src: m, bone: q[2] }); });
    for (const q of this.plates) { q.p = new THREE.Mesh(q.src.geometry, this.mat); q.p.layers.enable(1); this.o.add(q.p); this.o.updateMatrixWorld(true); this.b[q.bone].attach(q.p); }
    this.springs = [new Spring(this.b.stackL, 1.8, 170, 9, .3), new Spring(this.b.stackR, 1.8, 150, 9, .3)]; this.play('idle'); this.o.visible = false; this.foe = null;
  }
  take(f) { this.foe = f; this.yaw = f.dir * .95; this.left = 4; this.o.visible = true; for (const q of this.plates) q.p.visible = true; for (const s of this.springs) s.p = null; }
  drop() { this.foe = null; this.o.visible = false; }
  die() { this.drop(); }
  spot(bone, x, y, z) { return this.b[bone].localToWorld(V3(x, y, z)); }
  get mouth() { return this.spot('body', 0, .26, 1.7); }
  top(s) { return this.spot('stack' + s, 0, 2, 0); }
  update(dt, t, off) {
    const f = this.foe, st = f.st, v = Math.abs(f.vx), n = st === 'rise' ? 'enter' : st === 'dying' ? 'die' : st === 'reel' || st === 'last' ? 'kneel' : TIMED.has(st) ? st : v > .3 ? 'walk' : 'idle', timed = st === 'rise' || TIMED.has(n);
    this.play(n, st === 'rise' ? 0 : n === 'kneel' ? .3 : .13, timed ? 0 : n === 'walk' ? .55 + v * .28 : st === 'last' ? 1.7 : 1, timed); if (timed) this.act[n].time = Math.min(f.t, this.act[n].getClip().duration - .001);
    this.yaw = approach(this.yaw, f.dir * .95, 9, dt); const shake = (f.hurt > 0 ? .06 : st === 'dying' ? .03 + f.t * .03 : st === 'last' ? .03 : 0) * Math.sin(t * 83);
    this.o.position.set(f.x + shake + (f.sx || 0), f.y + (f.sy || 0), -.95); this.o.rotation.set(0, this.yaw, 0); this.o.visible = st !== 'rise' || f.t > .05;
    const u = this.mat.uniforms, warn = f.t < ((TELL[st] || [0])[0]) ? .5 + .5 * Math.sin(t * 30) : 0, k = f.hurt > .1 ? .32 : 0, dying = st === 'dying' ? smooth(0, 3.2, f.t) : 0;
    u.uFlash.value.set(k + warn * .05 + dying * .5, k * .75 + dying * .26, k * .5 + dying * .08); u.uGlow.value = .62 + (f.tier || 0) * .22 + warn * .9 + (f.open > 0 || st === 'last' ? .7 + .5 * Math.sin(t * 11) : 0) + dying * 3 + .12 * Math.sin(t * 7);
    this.mix.update(dt); this.o.updateMatrixWorld(true); for (const s of this.springs) s.step(Math.min(dt, .033));
    const want = f.armor > 0 ? Math.ceil(f.armor / PLATES[f.tier || 0] * 4) : 0; while (this.left > want) { const n = 5 - this.left--; for (const q of this.plates) if (q.n === n && q.p.visible) { q.p.visible = false; off(q.p, f); } } while (this.left < want) { this.left++; for (const q of this.plates) if (q.n === 5 - this.left) q.p.visible = true; }
    // it is always burning; how hard depends on what it is about to do
    const puff = st === 'coals' || st === 'roar' || st === 'dying' ? 1 : .16 + .12 * (f.tier || 0); for (const s of ['L', 'R']) if (Math.random() < puff) { const p = this.top(s); sparks.add(p.x, p.y, p.z, { c: Math.random() < .45 ? SPARK.red : SPARK.gold, vx: (Math.random() - .5) * 1.6 - f.vx * .3, vy: 2 + Math.random() * 3 * (1 + puff), life: .8, size: .14 + puff * .2, drag: 1.4 }); if (Math.random() < .5) sparks.add(p.x, p.y + .2, p.z, { c: SPARK.red, vy: 2.2, vx: (Math.random() - .5) * 2, life: 1.2, size: .3, drag: .8 }); }
    if (f.open > 0 || st === 'last' || dying) { const p = this.mouth; if (Math.random() < .7) sparks.add(p.x + (Math.random() - .5), p.y + (Math.random() - .5), .4, { c: Math.random() < .5 ? SPARK.gold : SPARK.red, vx: f.dir * Math.random() * 3 + (Math.random() - .5) * 2, vy: 1 + Math.random() * 3, life: .7, size: .2 + dying * .2 }); }
    if (st === 'breath' && f.t > .3 && f.t < 1.12) { const p = this.mouth; for (let i = 0; i < 3; i++) { const a = Math.random() * 6.28, r = 1.4 + Math.random() * 2; sparks.add(p.x + f.dir * (.6 + Math.random() * 2), p.y + Math.sin(a) * r, .3, { c: i ? SPARK.gold : SPARK.red, life: .38, size: .16, to: () => p }); } }
    if (f.reach > 0) { const p = this.mouth; for (let i = 0; i < 7; i++) { const s = Math.random(), q = f.reach * s; sparks.add(f.x + f.dir * (.9 + q), lerp(p.y, f.y + .75, Math.min(1, s * 1.6)) + (Math.random() - .5) * (.35 + s * 1.5), (Math.random() - .4) * (.4 + s), { c: s < .2 ? SPARK.pale : Math.random() < .3 ? SPARK.gold : SPARK.red, vx: f.dir * (7 + Math.random() * 6), vy: Math.random() * 3 * s, life: .2 + Math.random() * .22, size: .32 + s * .5, drag: 2.4 }); } }
    if (st === 'pound' && f.t > .3 && f.t < .95 || st === 'leap' && f.t > .6 && f.t < 1.5) for (let i = 0; i < 2; i++) sparks.add(f.mx + (Math.random() - .5) * 2.6, groundAt(f.mx) + .08, (Math.random() - .5), { c: SPARK.red, vy: 1.5 + Math.random() * 2, life: .5, size: .13 });
    for (const w of f.waves || []) { const g = groundAt(w.x), k = 1 - w.t / 1.25; for (let i = 0; i < 4; i++) sparks.add(w.x - w.d * Math.random() * .7, g + .05, (Math.random() - .5) * 1.6, { c: i < 2 ? SPARK.gold : i < 3 ? SPARK.red : SPARK.dust, vx: w.d * 2, vy: (2.5 + Math.random() * 3.5) * (.5 + k * .5), g: 9, life: .42, size: i < 3 ? .24 : .5 }); }
    if (n === 'walk') { const ph = this.act.walk.time / this.act.walk.getClip().duration * 2 | 0; if (ph !== this.ph) { this.ph = ph; Sound.play('foot', (f.x - cam.x) / 16, { v: .5 }); Game.shake = Math.min(1, Game.shake + .16); sparks.burst(f.x + (ph ? .8 : -.8), f.y + .1, 0, 8, { c: SPARK.dust, v: 3, up: .6, life: .7, size: .4 }); } }
  }
}
