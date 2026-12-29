// Builds the land from the level's lines, dresses it with the Blender models, and drives everything that moves in it.
const AREA = {
  forest: { top: '#0b2350', hor: '#3a97ad', sun: '#c9ebff', sunK: 2.4, up: '#2f6f93', dn: '#12323a', fog: .0125, dens: .0125, mist: [.2, 3.4, 1.1], lift: [.01, .03, .07], gain: [1, 1.01, 1.02], rock: '#3b4a5e', top1: '#1f5a4c', top2: '#4aa06a', moon: 1, stars: 1 },
  marsh: { top: '#221a5e', hor: '#4a94a8', sun: '#e3d2ff', sunK: 2.2, up: '#4a5fa3', dn: '#1a3344', fog: .015, dens: .011, mist: [.6, 2.6, 1.9], lift: [.03, .02, .08], gain: [1.02, 1, 1.03], rock: '#40446a', top1: '#24534f', top2: '#5c9f7c', moon: 1.25, stars: .8 },
  river: { top: '#2b3380', hor: '#e8805c', sun: '#ffb27c', sunK: 2.1, up: '#6a68a8', dn: '#3a3050', fog: .0062, dens: .0032, mist: [.4, 1.8, .7], lift: [.015, .01, .045], gain: [1.02, .99, 1], rock: '#55506e', top1: '#3f5c50', top2: '#8f9a5c', moon: .9, stars: .45 },
  cave: { top: '#0d0a24', hor: '#2c2358', sun: '#b9a8ff', sunK: .5, up: '#3c3373', dn: '#161229', fog: .012, dens: .03, mist: [-1, 3, 1.4], lift: [.03, .01, .07], gain: [1.02, .99, 1.04], rock: '#454064', top1: '#3a3a5e', top2: '#4c6a6e', moon: 0, stars: 0 },
  ridge: { top: '#150f33', hor: '#74333f', sun: '#ff9d6b', sunK: 2.5, up: '#4a4176', dn: '#2a1a2c', fog: .0085, dens: .0065, mist: [-7, 5, 1.3], lift: [.03, .01, .06], gain: [1.03, .98, 1], rock: '#54424f', top1: '#4c4a48', top2: '#8a7a54', moon: .7, stars: .35 },
  heart: { top: '#070d1d', hor: '#22384f', sun: '#a9c6e8', sunK: 1.0, up: '#27405c', dn: '#0f1a26', fog: .0125, dens: .018, mist: [.2, 3.6, 1.6], lift: [.01, .02, .05], gain: [.98, 1, 1.04], rock: '#3a4356', top1: '#2c3b44', top2: '#4d6360', moon: .55, stars: 1 },
  dawn: { top: '#2f74c8', hor: '#f2a98c', sun: '#ffdfae', sunK: 3.6, up: '#7f9ad0', dn: '#46583f', fog: .0062, dens: .006, mist: [.2, 3, .8], lift: [.04, .03, .03], gain: [1.03, 1, .97], rock: '#3a4356', top1: '#2c3b44', top2: '#4d6360', moon: 0, stars: 0 },
};
AREA.river.low = 1; for (const a of Object.values(AREA)) a.low ??= 0;      // how far the light has sunk towards the hills
for (const a of Object.values(AREA)) for (const k of ['top', 'hor', 'sun', 'up', 'dn', 'rock', 'top1', 'top2']) a[k] = COL(a[k]);

const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const h2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise2 = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); return (h2(i, j) * (1 - f) + h2(i + 1, j) * f) * (1 - g) + (h2(i, j + 1) * (1 - f) + h2(i + 1, j + 1) * f) * g; };
const fbm = (x, y) => noise2(x, y) * .55 + noise2(x * 2.1, y * 2.1) * .3 + noise2(x * 4.3, y * 4.3) * .15;
const smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const lerp = (a, b, k) => a + (b - a) * k;

const World = {
  geo: {}, dyn: [], X0: -70, X1: 960,
  areaAt(x) { let i = 0; while (i + 1 < LEVEL.areas.length && x >= LEVEL.areas[i + 1].x) i++; const a = LEVEL.areas[i], b = LEVEL.areas[i + 1]; return { a: a.name, b: b ? b.name : a.name, k: b ? smooth(b.x - 16, b.x, x) : 0 }; },
  nameAt(x) { const { a, b, k } = this.areaAt(x); return k > .5 ? b : a; },

  init(models) {
    this.r = rng(77); this.models = models; this.scene = Gfx.scene;
    for (const k of ['world', 'river']) models[k].scene.traverse(o => { if (o.isMesh) { const g = o.geometry; g.applyMatrix4(o.matrixWorld); this.geo[o.name] = g; } });
    // ground height for scenery: bridges the gaps and rounds the ledges
    const n = this.X1 - this.X0 + 1, raw = new Float32Array(n), S = LEVEL.spans;
    for (let i = 0; i < n; i++) { const x = this.X0 + i, R = LEVEL.river; let y = x > R.from && x < R.lip ? 1.6 : landAt(x); if (y < -99) { const a = [...S].reverse().find(s => s[s.length - 1][0] < x), b = S.find(s => s[0][0] > x); if (!a) y = b[0][1]; else if (!b) y = a[a.length - 1][1]; else { const p = a[a.length - 1], q = b[0]; y = p[1] + (q[1] - p[1]) * (x - p[0]) / (q[0] - p[0]); } } raw[i] = y; }
    this.baseA = raw.map((_, i) => { let s = 0, c = 0; for (let k = -6; k <= 6; k++) if (raw[i + k] !== undefined) { s += raw[i + k]; c++; } return s / c; });
    this.m = { rock: paint('rock'), leaf: paint('leaf'), soft: paint('leaf', { bend: 1, sway: 1.5 }), metal: paint('metal'), flesh: paint('flesh', { dense: .5, rim: .8 }), crystal: paint('flesh', { dense: .6, rim: 1.6, glow: .32, tint: '#a9b4ff' }), dark: paint('leaf', { tint: '#0b1118', glow: 0 }), darkrock: paint('rock', { tint: '#10151d' }), grow: paint('leaf', { grow: 1, bend: 1 }), wheel: paint('metal'), wheelLamp: paint('flesh', { glow: .04 }), still: paint('leaf', { sway: 0 }) };
    this.terrain(); this.cave(); this.dress(); this.flush(); this.water(); this.actors(models);
  },
  base(x) { const f = clamp(x - this.X0, 0, this.baseA.length - 1.001), i = f | 0; return lerp(this.baseA[i], this.baseA[i + 1], f - i); },
  hill(x, z) {   // height of the land behind the path, relative to it
    const d = Math.max(0, -z - 6.5), { a, b, k } = this.areaAt(x), f = fbm(x * .06 + 7, z * .08), H = n => {
      if (n === 'forest') return .1 * d + (f - .4) * 5 * Math.min(1, d / 9);
      if (n === 'marsh') return -2.4 * smooth(0, 5, d) + Math.max(0, fbm(x * .045, z * .06 + 3) - .5) * 15 * Math.min(1, d / 14) + .05 * d;
      if (n === 'river') return -4.6 * smooth(0, 3, d) + smooth(16, 23, d) * (4.4 + f * 2.2) + smooth(40, 90, d) * fbm(x * .02, z * .02) * 14;
      if (n === 'cave') return Math.min(22, Math.max(0, d - 2) * 3.4) + (f - .5) * 5 * Math.min(1, d / 4);
      if (n === 'ridge') return -Math.min(26, d * 1.3) + smooth(30, 80, d) * fbm(x * .022, z * .02) * 64;
      return .02 * d + (f - .4) * 3 * Math.min(1, d / 12) + smooth(55, 110, d) * 14;
    };
    return k <= 0 ? H(a) : k >= 1 ? H(b) : lerp(H(a), H(b), k);
  },
  at(x, z) { const g = landAt(x); return z > -5.4 ? (g > -99 ? g - (z > 2.2 ? (z - 2.2) * .5 : 0) : null) : this.base(x) + this.hill(x, z); },
  tone(x, y, z, up, out) {
    const { a, b, k } = this.areaAt(x), A = AREA[a], B = AREA[b], n = fbm(x * .5, z * .5 + y * .4), g = smooth(.55, .82, up + (n - .5) * .35);
    const c1 = COL(0).copy(A.rock).lerp(B.rock, k).multiplyScalar(.55 + n * .9), c2 = COL(0).copy(A.top1).lerp(B.top1, k).lerp(COL(0).copy(A.top2).lerp(B.top2, k), n * n * 1.3); c1.lerp(c2, g); if (z > 2.4) { const s = landAt(x), d = s > -99 ? s - y : this.base(x) - y; c1.multiplyScalar(1 - .86 * (d > -5 ? smooth(.5, 5, d) : smooth(1, 7, y - this.ceil(x)))); } out.push(c1.r, c1.g, c1.b, 0);
  },
  // grid(columns, rows): rows of points become a shaded, coloured sheet
  sheet(cols, mat, cast = true, flip = false) {
    const P = [], I = [], R = cols[0].length; for (const c of cols) for (const p of c) P.push(...p);
    for (let i = 0; i < cols.length - 1; i++) for (let j = 0; j < R - 1; j++) { const a = i * R + j, b = a + R; flip ? I.push(a, a + 1, b, b, a + 1, b + 1) : I.push(a, b, a + 1, b, b + 1, a + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
    const N = g.attributes.normal, C = []; for (let i = 0; i < P.length / 3; i++) this.tone(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], N.getY(i), C); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4));
    const m = new THREE.Mesh(g, mat); if (cast) m.layers.enable(1); m.matrixAutoUpdate = false; this.scene.add(m); return m;
  },
  chunks(cols, mat, cast, flip, n = 44) { for (let i = 0; i < cols.length - 1; i += n) this.sheet(cols.slice(i, i + n + 1), mat, cast, flip); },
  terrain() {
    const Z = [[4.3, -17], [4.1, -8], [3.8, -3.4], [3.4, -1.3], [2.9, -.42], [2.3, -.06], [1.4, 0], [0, 0], [-1.4, 0], [-2.8, .04], [-4.2, .16], [-5.6, .3], [-7.4, .1], [-7.8, -4], [-7.9, -17]];
    for (const s of LEVEL.spans) {
      const xs = []; s.forEach(([x], i) => { if (i) { const a = s[i - 1][0], n = Math.max(1, Math.ceil((x - a) / .9)); for (let k = i > 1 ? 1 : 0; k <= n; k++) xs.push(a + (x - a) * k / n); } });
      const col = (x, y, sx = 0) => Z.map(([z, dy]) => { const e = Math.abs(z) > 2 ? 1 : 0, q = fbm(x * .7 + z, z * .9 + dy * .3 + 5) - .5; return [x + sx + (dy < -1 ? q * .8 : 0), y + dy + e * q * (dy < -1 ? 1.2 : .34), z + e * q * (dy < -.3 ? 1.7 : .2)]; });
      const x0 = s[0][0], y0 = s[0][1], x1 = s[s.length - 1][0], y1 = s[s.length - 1][1];
      const cap = (x, y, d) => [[.5 * d, -.12], [.75 * d, -1], [.5 * d, -3.2], [.9 * d, -7], [.2 * d, -19]].map(([ox, dy]) => col(x + ox, y + dy));
      this.chunks([...cap(x0, y0, -1).reverse(), ...xs.map(x => col(x, landAt(x))), ...cap(x1, y1, 1)], this.m.rock, true, false);
    }
    const zs = [-6.4, -6.6]; for (let z = -8, d = 1.6; z > -125; z -= d, d *= 1.14) zs.push(z);
    const cols = []; for (let x = this.X0; x <= this.X1; x += 2) cols.push(zs.map((z, i) => [x, this.base(x) + (i ? this.hill(x, z) - .35 : -26), z])); this.chunks(cols, this.m.rock, false, false, 24);
  },
  cave() {
    const c = LEVEL.ceiling, Z = [[4.2, 20], [4, 9], [3.5, 3], [2.8, .7], [1.6, .1], [0, 0], [-2, -.1], [-4.5, -.5], [-7.5, -1.2], [-10, -2.6], [-13, 4]], cols = [];
    for (let i = 1; i < c.length; i++) for (let x = c[i - 1][0]; x < c[i][0]; x += 1.1) { const y = lerp(c[i - 1][1], c[i][1], (x - c[i - 1][0]) / (c[i][0] - c[i - 1][0])); cols.push(Z.map(([z, dy]) => { const q = fbm(x * .55 + z, z * .8 + 11); return [x + (q - .5) * .6, y + dy + q * 1.6, z + (dy > 2 ? (q - .5) * 1.8 : 0)]; })); }
    this.chunks(cols, this.m.rock, true, true);
  },

  // ---- scenery: thousands of copies, one draw per kind per stretch
  bag: new Map(),
  put(name, x, y, z, s = 1, ry = this.r() * 6.283, o = {}) {
    if (y === null) return; const chunk = Math.floor(x / 44), mat = o.mat || (name.endsWith('_leaf') ? /grass|fern|reed|broad/.test(name) ? 'soft' : 'leaf' : name === 'crystal' ? 'crystal' : /mush|bouncer/.test(name) ? 'flesh' : /pillar|arch|slab|gear|wall|mural|bowl|gate|button|lift|boulder|head|hand|aqueduct|landing/.test(name) ? 'metal' : 'rock');
    const far = z < -26 ? 2 : z < -17 ? 1 : 0, k = `${name}|${mat}|${chunk}|${far}`; let l = this.bag.get(k); if (!l) this.bag.set(k, l = []);
    l.push({ x, y, z, s, ry, rx: o.rx || 0, rz: o.rz || 0, sy: o.sy || 1, tint: o.tint });
  },
  tree(k, x, z, s, o) { const y = this.at(x, z), ry = this.r() * 6.283; if (y === null || x > -5 && x < 10 && z > -21) return; this.put('tree_' + k, x, y - .15, z, s, ry, o); if (k !== 'dead') this.put(`tree_${k}_leaf`, x, y - .15, z, s, ry, { ...o, mat: o && o.leafMat }); },
  // a distant crown needs fewer, larger leaves: keep one leaf in two and grow it to cover the gap
  thin(g) {
    const ix = g.index.array, P = g.attributes.position, n = P.count, up = Int32Array.from({ length: n }, (_, i) => i), find = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
    for (let i = 0; i < ix.length; i += 3) { const a = find(ix[i]); up[find(ix[i + 1])] = a; up[find(ix[i + 2])] = a; }
    const seen = new Map(), out = [], pos = P.clone(), mid = new Map(); for (let i = 0; i < ix.length; i += 3) { const a = find(ix[i]); if (!seen.has(a)) seen.set(a, seen.size); if (seen.get(a) % 2 === 0) out.push(ix[i], ix[i + 1], ix[i + 2]); }
    if (seen.size < 40) return g; for (let i = 0; i < n; i++) { const a = find(i), m = mid.get(a) || [0, 0, 0, 0]; m[0] += P.getX(i); m[1] += P.getY(i); m[2] += P.getZ(i); m[3]++; mid.set(a, m); }
    for (let i = 0; i < n; i++) { const m = mid.get(find(i)), q = 1.38, f = (v, c) => c + (v - c) * q; pos.setXYZ(i, f(P.getX(i), m[0] / m[3]), f(P.getY(i), m[1] / m[3]), f(P.getZ(i), m[2] / m[3])); }
    const o = g.clone(); o.setAttribute('position', pos); o.setIndex(out); return o;
  },
  flush() {
    for (const n of ['tree_a_leaf', 'tree_b_leaf', 'tree_c_leaf', 'vine_leaf']) if (this.geo[n] && !this.geo[n + '_lo']) this.geo[n + '_lo'] = this.thin(this.geo[n]);
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    for (const [k, l] of this.bag) {
      const [name, mat, , far] = k.split('|'), g = (l[0].z < -17 && this.geo[name + '_lo']) || this.geo[name]; if (!g) throw Error('no model ' + name);
      const m = new THREE.InstancedMesh(g, this.m[mat], l.length); l.forEach((p, i) => { M.compose(V3(p.x, p.y, p.z), q.setFromEuler(e.set(p.rx, p.ry, p.rz, 'YXZ')), V3(p.s, p.s * p.sy, p.s)); m.setMatrixAt(i, M); if (p.tint) { if (!m.instanceColor) for (let j = 0; j < l.length; j++) m.setColorAt(j, COL('#fff')); m.setColorAt(i, p.tint); } });
      m.computeBoundingSphere(); m.matrixAutoUpdate = false; if (+far < 2 && !/grass|fern|mush|vine|reed|dark/.test(name + mat)) m.layers.enable(1); this.scene.add(m);
    }
    this.bag.clear();
  },
  dress() {
    const r = this.r, R = (a, b) => a + r() * (b - a), pick = a => a[r() * a.length | 0], T = (h, l) => COL(h).multiplyScalar(l);
    const wet = x => x > LEVEL.water.from && x < LEVEL.water.to;
    for (let x = -30; x < 900; x += .5) {
      const a = this.nameAt(x), g = landAt(x); if (g < -99) continue; const flat = Math.abs(landAt(x + .4) - landAt(x - .4)) < .6; if (!flat) continue;
      const lush = { forest: 1, marsh: .9, cave: .18, ridge: .3, heart: .4 }[a], tint = { forest: null, marsh: T('#b9c8ff', 1), cave: T('#8a8ad0', .9), ridge: T('#ffb070', .9), heart: T('#8a9ab0', .75) }[a];
      for (let k = 0; k < 5; k++) if (r() < lush) { const z = k < 2 ? R(1.5, 2.9) : R(-5.2, -.9); this.put('grass_leaf', x + R(0, .5), this.at(x, z), z, R(.55, 1.05) * (z > 0 ? .7 : 1), undefined, { tint }); }
      if (r() < .16 * lush) this.put('fern_leaf', x, this.at(x, -3), R(-4.6, -1.8), R(.7, 1.3), undefined, { tint });
      if (r() < .07 * lush) this.put('broad_leaf', x, this.at(x, -3), R(-5, -2.2), R(.6, 1.2), undefined, { tint });
      if (r() < .05 * lush) this.put('bush_leaf', x, this.at(x, -4), R(-5.6, -4), R(.8, 1.5), undefined, { tint });
      if (r() < (a === 'cave' ? .16 : a === 'ridge' ? .01 : .06)) this.put('mush', x, this.at(x, -2) - .03, pick([R(-4.8, -1.5), R(1.7, 2.6)]), R(.5, 1.3));
      if (r() < .05) this.put(pick(['rock_a', 'rock_b', 'rock_c']), x, g - .3, R(-6, -3), R(.35, .9)); if (r() < .04) this.put(pick(['rock_a', 'rock_c']), x, g - .2, R(2.2, 2.8), R(.18, .4));
      if (r() < .22 * (a === 'ridge' ? .3 : 1)) this.put('vine_leaf', x, g - R(.3, .8), 3.55, R(.5, 1.1), undefined, { tint });
      if (a === 'marsh' && r() < .5) this.put('reed_leaf', x, wet(x) ? LEVEL.water.y - .5 : g, pick([R(-9, -5.5), R(2.8, 4.2)]), R(.7, 1.15));
    }
    // trees in depth: near trunks, a middle wood, and ghosts in the mist
    for (let x = -60; x < 940; x += 1) {
      const a = this.nameAt(x); if (a === 'cave' || a === 'river') continue; const y = landAt(x), gap = y < -99, open = x > 180 && x < 216 || x > 798 && x < 872, tint = { marsh: T('#a8b4ff', 1), heart: T('#8b97b5', .8) }[a], lf = { tint };
      const kinds = a === 'ridge' ? ['dead'] : a === 'heart' ? ['dead', 'dead', 'b'] : ['a', 'b', 'c', 'a', 'b'];
      if (a === 'ridge') { if (r() < .05 && !gap) this.tree('dead', x, R(-5.4, -3.8), R(.6, 1)); if (r() < .05) this.put('cliff', x, this.at(x, -30) - 3, R(-46, -24), R(1.6, 4)); continue; }
      if (r() < .15 && !gap && !open) this.tree(pick(kinds), x, R(-6.6, -4.6), R(.95, 1.35), lf);
      if (r() < .32 && !open) this.tree(pick(kinds), x, R(-17, -8), R(1.1, 1.7), lf);
      if (r() < .34 && !open) this.tree(pick(kinds), x, R(-36, -18), R(1.5, 2.4), lf);
      if (r() < .3) this.tree(pick(kinds), x, R(-90, -40), R(2.4, 4.2), lf);
      if (r() < .1 && !open) { const z = R(-15, -7); this.put(pick(['rock_b', 'cliff', 'bush_leaf', 'bush_leaf']), x, this.at(x, z) - .4, z, R(.8, 1.5)); }
      if (a !== 'heart' && r() < .16) for (let k = 0; k < 2; k++) this.put('vine_leaf', x + R(-1, 1), (gap ? this.base(x) : y) + R(11, 15), R(-5, -1.5), R(1, 1.7));
    }
    // dark shapes slipping past close to the eye
    for (let x = -20; x < 900; x += R(5, 11)) { const a = this.nameAt(x), y = this.base(x); this.put(pick(['fern_leaf', 'broad_leaf', 'bush_leaf']), x, y - R(2.6, 3.4), R(7.6, 9.4), R(1.5, 2.3), undefined, { mat: 'dark' }); if (!/ridge|heart|river/.test(a) && r() < .45) this.put('vine_leaf', x + 2, y + R(9.6, 11.4), R(6.5, 8.5), R(.9, 1.4), undefined, { mat: 'dark' }); }
    // the river: blossom and willow along the far bank, what the builders left standing in the water, and peaks behind it all
    const pinkish = T('#ffd9c4', 1.1), W = LEVEL.water.y;
    for (let x = 234; x < 524; x++) {
      const grove = smooth(.42, .62, fbm(x * .055 + 3, 9));      // trees stand in groves, with sky and stone between them
      if (r() < .34 * grove) this.tree('pink', x, R(-40, -26), R(.85, 1.35)); if (r() < .05 + .1 * grove) this.tree('willow', x, R(-27, -23.5), R(.7, 1.05)); if (r() < .2 * grove) this.tree(pick(['a', 'b', 'c']), x, R(-50, -32), R(1, 1.6), { tint: pinkish }); if (r() < .16) this.tree(pick(['b', 'pink', 'c']), x, R(-84, -56), R(1.1, 1.9), { tint: pinkish });
      if (r() < .6) this.put('reed_leaf', x, W - .5, R(-23.5, -20), R(1.2, 2.2), undefined, { tint: pinkish }); if (r() < .16) this.put('reed_leaf', x, W - .7, R(-8.5, -3.5), R(.7, 1.1), undefined, { tint: pinkish }); if (r() < .1) this.put('lily_leaf', x, W + .02, pick([R(-9, -3.4), R(3, 5)]), R(.35, .8)); if (r() < .05) this.put(pick(['rock_b', 'rock_a']), x, W - .8, x > 495 ? R(-22, -17) : pick([R(-22, -17), R(4.6, 6)]), R(.7, 1.5));
      if (r() < .1) this.put(pick(['reed_leaf', 'broad_leaf', 'fern_leaf']), x, W - 2.2, R(7.4, 9), R(1.3, 2), undefined, { mat: 'dark' });
    }
    for (const [x, z, a] of LEVEL.river.falls) { for (const s of [-1, 1]) this.put('peak', x + s * (a * .5 + 3.6), W - 3, z - 1, R(.34, .4), s * 1.6); this.put('peak', x, W - 3, z - 7.5, .5, 1); }
    for (let x = 222; x < 560; x += R(19, 30)) this.put('peak', x, R(-9, -3), R(-122, -98), R(.42, .85)); for (const [x, z] of [[262, -20], [318, -19.5], [366, -21], [402, -20], [470, -20.5], [500, -19]]) { this.put('islet', x, W - .7, z, R(1.4, 2)); this.put('tree_pink', x, W + .3, z, .85, x); this.put('tree_pink_leaf', x, W + .3, z, .85, x); }
    for (const [n, x, z, s, ry] of [['head', 279, -24, 1.55, .35], ['hand', 296, -20, 1.25, -.3], ['hand', 392, -23, 1.5, .4], ['head', 446, -23, 1.35, -.3], ['hand', 488, -21, 1.1, .2]]) this.put(n, x, W - 2.6, z, s, ry); for (let i = 0; i < 5; i++) if (i !== 3) this.put('aqueduct', 322 + i * 22.4, W - 1.6, -31, 1.6, 0); this.put('aqueduct', 512, W - 1.6, -27, 1.5, .1);
    this.put('landing', (229 + LEVEL.river.from) / 2, LEVEL.river.deck - .1, 0, 1, 0);
    // caverns
    for (let x = 538; x < 632; x += .8) {
      const y = this.base(x), c = this.ceil(x); if (r() < .4) this.put('stalactite', x, c + R(-.1, .5), R(-8, -1.4), R(.6, 1.6)); if (r() < .18) this.put('stalactite', x, c + 1, R(1.6, 2.6), R(.5, .9), undefined, { mat: 'darkrock' });
      if (r() < .24) this.put('crystal', x, this.at(x, -4) ?? y - 9, R(-7, -2.6), R(.5, 1.5), undefined, { rz: R(-.3, .3) }); if (r() < .12) this.put('crystal', x, c + .4, R(-7, -3), R(.6, 1.4), undefined, { rx: Math.PI });
      if (r() < .3) this.put('cave', x, y + R(-3, 8), R(-13, -9.5), R(.7, 1.4)); if (r() < .12) this.put('vine_leaf', x, c + .3, R(-6, -2), R(.6, 1));
    }
    // what the builders left
    const ruin = (n, x, z, s = 1, ry = 0, o) => this.put(n, x, (this.at(x, z) ?? this.base(x)) - .1, z, s, ry, o);
    ruin('arch', 24, -4.4, .85, .25); ruin('pillar_broken', 31, -4.8, 1, 1); ruin('pillar', 44.4, -3.8, 1.1); ruin('pillar', 53, -3.6, .95); ruin('pillar_broken', 60, -4.4, 1.1);
    ruin('wall', 58, -5.6, 1.1, .1); ruin('arch', 77.5, -4.2, .9, .15); ruin('pillar_broken', 92, -4.6, 1.2); ruin('pillar', 101, -4.8, 1.2); ruin('pillar', 111, -4.8, 1.2); ruin('wall', 115, -6, 1.2, -.1); ruin('arch', 126, -4.6, .9, -.2);
    for (const x of LEVEL.covers) { ruin('pillar', x, .75 - 2.1, 1.05); ruin('wall', x + .1, -2.2, .62, .06); ruin('pillar_broken', x + 1.6, -3.4, .9); }
    for (const [x, s] of [[140, 2], [154, 2.6], [170, 2.2], [188, 3], [203, 2.4], [216, 2]]) { this.put('arch', x, this.base(x) - 1.5, -22 - s * 3, s, .1 * s); this.put('pillar_broken', x + 7, this.base(x) - 1, -17, s * .8, 1); }
    ruin('arch', 546, -3.6, 1.1, .1); ruin('pillar', 548, -4, 1.1); for (const x of [562, 576, 583, 593.6, 617, 623, 634]) ruin('pillar', x, -4.6, 1.1); ruin('wall', 580, -5.4, 1.4); ruin('wall', 566, -6, 1.5, .1); ruin('wall', 622, -5.6, 1.3);
    for (const g of LEVEL.gates) { this.put('arch', g.x, g.y - .2, -.2, .95, 1.12); }
    for (const [x, y, z, s] of [[601, 4, -7.6, 3], [609, 1, -8.4, 3.6], [597, -4, -7.4, 2.4], [615, 7, -8.4, 2.2]]) this.dyn.push({ gear: this.make('gear', x, y, z, s), v: .15 / s * (r() < .5 ? 1 : -1) });
    for (const x of [641, 652, 666, 700, 709, 718, 734]) ruin(pick(['pillar_broken', 'pillar', 'wall']), x, -4.8, R(.9, 1.3), R(0, 1)); ruin('arch', 698, -4, 1); ruin('arch', 732, -4.2, 1);
    for (const x of [770, 782, 794, 840, 852, 866]) ruin(pick(['pillar_broken', 'pillar']), x, R(-7, -5), 1.4, R(0, 2)); for (const m of LEVEL.murals) this.put(m.kind, m.x, landAt(m.x) - .2, -3.6, .95, 0);
    // the lamps: one hangs at each safe place and opens as you pass
    this.lamps = LEVEL.checkpoints.slice(1).map(x => { const y = landAt(x), o = this.make('lamp', x, y + 4.6, -1.7, 1.25); if (/ridge|heart/.test(this.nameAt(x))) { this.put('tree_dead', x + .9, y - .2, -2.7, .74, 2.6); this.put('vine_leaf', x, y + 4.9, -1.7, .12); } else for (let k = 0; k < 2; k++) this.put('vine_leaf', x, y + 9.2 + k * 4, -1.7, .95); return { o, x, y: y + 2.7, lit: 0 }; });
    // everything that will grow when the light comes home
  },
  ceil(x) { const c = LEVEL.ceiling; let i = 1; while (i < c.length - 1 && c[i][0] < x) i++; return lerp(c[i - 1][1], c[i][1], clamp((x - c[i - 1][0]) / (c[i][0] - c[i - 1][0]), 0, 1)); },

  water() {
    const w = LEVEL.water, g = new THREE.PlaneGeometry(w.to - w.from + 6, 110, 1, 1); g.rotateX(-Math.PI / 2); this.rip = Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, 99, 0)); this.ripI = 0;
    const m = this.wat = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, uniforms: { ...G, uRip: { value: this.rip } }, vertexShader: 'varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: `precision highp float; varying vec3 vW; uniform vec3 uCam,uAmbU,uMist; uniform float uTime,uFog,uFar0; uniform vec4 uRip[8]; ${GLSL.noise}${GLSL.sky}${GLSL.shadow}${GLSL.lights}
      float hgt(vec2 p){ float h=vn(p*.9+uTime*.25)*.5+vn(p*2.3-uTime*.4)*.25; for(int i=0;i<8;i++){ float d=distance(p,uRip[i].xy), t=uRip[i].z; h+=sin((d-t*2.6)*7.)*exp(-abs(d-t*2.6)*2.2)*exp(-t*1.1)*uRip[i].w; } return h; }
      void main(){ vec3 V=uCam-vW; float dist=length(V); V/=dist; vec2 e=vec2(.06,0.); float h=hgt(vW.xz); vec3 N=normalize(vec3(h-hgt(vW.xz+e.xy),.42,h-hgt(vW.xz+e.yx)));
        float fr=.04+.96*pow(1.-max(dot(N,V),0.),4.); vec3 R=reflect(-V,N); R.y=abs(R.y); vec3 c=mix(vec3(.004,.03,.045)+uAmbU*.12,skyCol(R)*1.05,fr);
        float sh=sunlit(vW,.002); vec3 md=normalize(vec3(-.26,.36,-.9)); c+=uSun*uMoon*(pow(max(dot(R,md),0.),420.)*7.+pow(max(dot(R,md),0.),40.)*.25)*mix(.35,1.,sh);
        for(int i=0;i<NL;i++){ vec3 q=uLP[i].xyz-vW; float d=length(q), a=clamp(1.-d/uLP[i].w,0.,1.); c+=uLC[i]*a*a*(.05+pow(max(dot(R,q/d),0.),30.)*1.4); }
        { vec3 q=vW-uSpotP; float d=length(q); c+=uSpotC*smoothstep(uSpotA,uSpotA+.025,dot(q/d,uSpotD))*.12; }
        float f=1.-exp(-max(dist-uFar0,0.)*uFog*1.15); c=mix(c,skyCol(normalize(vec3(-V.x,.03,-V.z))),f); c*=mix(1.,.02,smoothstep(.5,3.5,vW.z)); gl_FragColor=vec4(c,mix(.8,1.,max(fr,f))); }` }));
    m.position.set((w.from + w.to) / 2 - 1, w.y, -47); m.renderOrder = 6; this.scene.add(m);
    // where it goes over, and three that come down from the hills
    const low = new THREE.Mesh(new THREE.PlaneGeometry(13, 60).rotateX(-Math.PI / 2), m.material); low.position.set(w.to + 6, -5, -24); low.renderOrder = 6; this.scene.add(low);
    const fall = new THREE.ShaderMaterial({ transparent: true, side: THREE.DoubleSide, depthWrite: false, uniforms: G, vertexShader: 'varying vec3 vW; varying vec2 vQ; void main(){ vQ=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: `precision highp float; varying vec3 vW; varying vec2 vQ; uniform vec3 uCam,uAmbU,uMist; uniform float uTime,uFog,uFar0; ${GLSL.noise}${GLSL.sky}
      void main(){ vec3 V=uCam-vW; float dist=length(V); V/=dist; float a=vW.x+vW.z, s=vn(vec2(a*2.6,vW.y*.55+uTime*4.2))*.6+vn(vec2(a*7.,vW.y*.9+uTime*6.5))*.4; vec3 c=mix(uAmbU*.55+vec3(.03,.07,.1),vec3(.95,.97,1.)*(uAmbU+uSun*.22),smoothstep(.38,.8,s)); c+=smoothstep(.3,0.,vQ.y)*.35*(uAmbU+uSun*.2);
        float f=1.-exp(-max(dist-uFar0,0.)*uFog*1.15); c=mix(c,skyCol(normalize(vec3(-V.x,.03,-V.z))),f); gl_FragColor=vec4(c,(.72+.28*s)*smoothstep(0.,.08,vQ.x)*smoothstep(1.,.92,vQ.x)*smoothstep(0.,.05,vQ.y)*smoothstep(1.,.93,vQ.y)); }` });
    for (const [x, y, z, a, b, ry] of [[w.to + 2, -1.2, -17, 50, 7.6, Math.PI / 2], ...LEVEL.river.falls.map(([x, z, a]) => [x, 4.6, z, a, 9.5, 0])]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(a, b), fall); q.position.set(x, y, z); q.rotation.y = ry; q.renderOrder = 7; this.scene.add(q); }
  },
  heave(x) { const q = this.sway; return q && S.boat.l && Math.abs(x - q.x) < S.boat.l + .3 ? q.y + Math.sin(q.r) * (x - q.x) : 0; },
  ripple(x, z = 0, k = .5) { this.rip[this.ripI = (this.ripI + 1) % 8].set(x, z, 0, k); },

  // ---- single pieces with their own movement
  make(name, x, y, z, s = 1, mat) {
    const g = new THREE.Group(); g.parts = {};
    for (const n of [name, name + '_leaf']) if (this.geo[n]) { const m = new THREE.Mesh(this.geo[n], mat || (n.endsWith('_leaf') ? this.m.leaf : /mush|crystal|bouncer/.test(n) ? this.m.flesh : /tree|plank|rock/.test(n) ? this.m.rock : this.m.metal)); m.layers.enable(1); g.add(m); g.parts[n] = m; }
    if (name === 'gear') g.rotation.x = Math.PI / 2; g.position.set(x, y, z); g.scale.setScalar(s); this.scene.add(g); return g;
  },
  glowing(name, kind = 'metal') { const m = paint(kind); m.uniforms.uGlow.value = .1; const o = new THREE.Mesh(this.geo[name], m); return o; },
  actors(models) {
    const own = kind => paint(kind);
    this.v = {
      lifts: S.lifts.map(l => { const o = this.make('lift', l.x, l.y, 0, 1, own('metal')); o.scale.x = .94; const gear = this.make('gear', l.rot ? l.cx : l.x, l.rot ? l.cy : l.y1 + 3.6, l.rot ? -2 : -2.6, l.rot ? 1.5 : 1.1); return { o, gear }; }),
      bowls: S.bowls.map(b => { const o = this.make('bowl', b.x, b.y - .05, -1.5, 1.25), m = own('flesh'), light = new THREE.Mesh(this.geo.bowl_light, m); o.add(light); return { o, light, k: 0 }; }),
      buttons: S.buttons.map(b => { const o = this.make('button', b.x, b.y, 0, 1.05), m = own('metal'), top = new THREE.Mesh(this.geo.button_top, m); top.position.y = .1; o.add(top); return { o, top, k: 0 }; }),
      gates: S.gates.map(g => { const o = this.make('gate', g.x, g.y, 0, 1.2, own('metal')); o.rotation.y = 1.12; return { o }; }),
      cracks: S.cracks.map(c => { const o = new THREE.Group(); o.position.set(c.x, c.y - .1, 0); for (let i = 0; i < 2; i++) { const w = this.make('wall', 0, i * 3.95, 0, 1, own('metal')); w.rotation.y = 1.4; o.add(w); } this.scene.add(o); return { o }; }),
      boulders: S.boulders.map(b => ({ o: this.make('boulder', b.x, b.y, 0, 1, own('metal')) })),
      blooms: S.blooms.map(b => { const o = new THREE.Group(); o.position.set(b.x, b.y, 0); const bud = new THREE.Mesh(this.geo.bud_leaf, own('flesh')), open = new THREE.Mesh(this.geo.bloom_leaf, own('flesh')); bud.layers.enable(1); open.layers.enable(1); const s = new THREE.CylinderGeometry(.07, .2, 16, 7, 16).translate(0, -9.2, 0), p = s.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) + Math.sin(y * .5) * .5 * smooth(-1.2, -4, y)); p.setZ(i, p.getZ(i) - smooth(-1, -14, y) * 3); } s.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: p.count }, () => [.03, .2, .13, .03]).flat(), 4)); o.add(bud, open, new THREE.Mesh(s, this.m.still)); this.scene.add(o); return { o, bud, open, k: 0 }; }),
      lilies: S.lilies.map((l, i) => { const o = this.make('lily', l.x, l.top, 0, 1.12, own('flesh')); o.rotation.y = i * 2; return { o }; }),
      bouncers: S.bouncers.map(b => ({ o: this.make('bouncer', b.x, landAt(b.x) - .85, 0, 1.08, own('flesh')) })),
      planks: S.planks.map(p => { const o = this.make('plank', p.x, p.top, 0); o.scale.x = 1.02; return { o }; }),
    };
    const boat = this.boat = this.make('ferry', S.boat.x, S.boat.y, 0, 1, own('leaf')), piece = (n, k) => { const m = new THREE.Mesh(this.geo[n], own(k)); m.layers.enable(1); boat.add(m); return m; }; boat.sail = piece('ferry_sail', 'leaf'); boat.sail.geometry.computeBoundingBox(); boat.lamp = piece('ferry_lamp', 'metal'); boat.light = piece('ferry_light', 'flesh');
    const wall0 = models.creatures.scene.getObjectByName('thorns').geometry; this.v.drift = S.drift.map((d, i) => {
      const o = new THREE.Group(), add = (g, k, s = 1) => { const m = new THREE.Mesh(g, own(k)); m.scale.setScalar(s); m.layers.enable(1); o.add(m); return m; }; o.position.set(d.x, LEVEL.water.y, 0); this.scene.add(o); if (d.k === 'logs') add(this.geo.logjam, 'rock'); if (d.k === 'trunk') add(this.geo.fallen, 'rock').position.y = .42; if (d.k === 'thorns') for (let k = 0; k < 3; k++) { const m = add(wall0, 'flesh', 1.05); m.position.set(k * .35, -.6, (k - 1) * 1.7); m.rotation.y = k * 2 + i; }
      if (d.k === 'lamp') { add(this.geo.lily_leaf, 'flesh', .8); o.bud = add(this.geo.bud_leaf, 'flesh', .7); o.open = add(this.geo.bloom_leaf, 'flesh', .001); o.bud.position.y = o.open.position.y = .12; o.position.z = -2.6; } return { o, k: 0 }; });
    for (let i = 0; i < 10; i++) this.make('lily', 131 + i * 9.7, LEVEL.water.y + .02, -10 - (i * 7.3 % 9), .7 + (i % 3) * .35, this.m.still);
    const hx = 841, hz = -23, hy = this.base(hx) - 1; this.heart = { x: hx, y: hy + 17, z: hz, v: 0, a: 0, k: 0 };
    this.wheel = [['heart', this.m.wheel], ['heart_wheel', this.m.wheel], ['heart_lamps', this.m.wheelLamp]].map(([n, m]) => { const o = new THREE.Mesh(this.geo[n], m); o.position.set(hx, n === 'heart' ? hy : hy + 17, hz); o.layers.enable(1); this.scene.add(o); return o; });
    const wall = models.creatures.scene.getObjectByName('thorns').geometry; this.walls = LEVEL.fights.flatMap((F, i) => [F.from, F.to].map((x, j) => { const o = new THREE.Mesh(wall, paint('flesh', { dense: 3, rim: 1 })); o.position.set(x, 0, 0); o.rotation.y = i * 2 + j; o.layers.enable(1); o.visible = false; this.scene.add(o); return { o, x, i, j, k: 0 }; }));
  },
  update(dt, t, cx) {
    const v = this.v, ease = (a, b, k) => a + (b - a) * (1 - Math.exp(-k * dt));
    S.lifts.forEach((l, i) => { const { o, gear } = v.lifts[i]; o.position.set(l.x, l.y, 0); gear.rotation.y = l.rot ? -(l.a + l.drive * .62 * l.rot) : l.y * 1.4; });
    for (const d of this.dyn) d.gear.rotation.y += d.v * dt * (S.on.gears ? 4 : .25);
    S.bowls.forEach((b, i) => { const q = v.bowls[i]; q.k = ease(q.k, b.done ? 1 : 0, 3); q.light.scale.setScalar(.12 + .88 * q.k + .05 * Math.sin(t * 3) * q.k); q.light.position.y = 1.38 * (1 - (.12 + .88 * q.k)) + .06 * Math.sin(t * 1.7) * q.k; q.light.material.uniforms.uGlow.value = .15 + 1.5 * q.k; });
    S.buttons.forEach((b, i) => { const q = v.buttons[i]; q.k = ease(q.k, b.down || b.done ? 1 : 0, 14); q.top.position.y = .1 - .13 * q.k; q.top.material.uniforms.uGlow.value = .5 + 2.6 * q.k; });
    S.gates.forEach((g, i) => { v.gates[i].o.position.y = g.y + g.open * 3.5; });
    S.cracks.forEach((c, i) => { v.cracks[i].o.visible = !c.broken; });
    S.boulders.forEach((b, i) => v.boulders[i].o.position.set(b.x, b.y, 0));
    S.blooms.forEach((b, i) => { const q = v.blooms[i], want = b.open > 0 ? 1 : 0; q.vel = (q.vel || 0) + ((want - q.k) * 90 - (q.vel || 0) * 9) * dt; q.k = clamp(q.k + q.vel * dt, -.1, 1.25); const k = Math.max(.001, q.k), press = S.bodies.some(p => p.on === b) ? .1 : 0; q.press = ease(q.press || 0, press, 9); q.open.scale.set(k * 1.05, Math.max(.05, k * (.8 - q.press * 2)), k * 1.05); q.bud.scale.setScalar(Math.max(.001, 1.15 * (1 - q.k))); q.o.position.y = b.y - q.press + Math.sin(t * 1.3 + i) * .03; q.open.material.uniforms.uGlow.value = .5 + (b.open < 2 && b.open > 0 ? .4 * Math.sin(t * 16) : 0) + .4 * k; q.bud.material.uniforms.uGlow.value = 1.2 + .8 * Math.sin(t * 2 + i); });
    S.lilies.forEach((l, i) => { const o = v.lilies[i].o; o.position.y = ease(o.position.y, l.top + Math.sin(t * 1.2 + i * 2) * .02, 12); const b = S.bodies.find(b => b.on === l); o.rotation.z = ease(o.rotation.z, b ? (l.x - b.x) * .12 : 0, 5); });
    S.bouncers.forEach((b, i) => { const k = b.squash || 0, w = Math.sin(k * 14) * k * .34; v.bouncers[i].o.scale.set(1.08 * (1 + w * .5), 1.08 * (1 - w), 1.08 * (1 + w * .5)); });
    S.planks.forEach((p, i) => { const o = v.planks[i].o, shake = p.fall > 0 && !p.vy ? .05 : 0; o.visible = p.top > -30; o.position.set(p.x, p.top + Math.sin(t * 60 + i) * shake * .6, 0); o.rotation.z = p.vy ? p.vy * .05 * (i % 2 ? 1 : -1) : Math.sin(t * 1.1 + i) * .012; });
    { const B = S.boat, o = this.boat, q = this.sway ||= { a: 0, v: 0 }, x = Math.abs((Game.bx ?? B.x) - B.x) > 1 ? B.x : lerp(Game.bx ?? B.x, B.x, G.uTick || 0) + (Net.on ? Net.bx : 0); q.v += (-46 * q.a - 3.2 * q.v) * dt; q.a += q.v * dt; q.y = Math.sin(t * 1.5) * .035 * (B.l ? 1 : .2); q.r = B.l ? q.a + Math.sin(t * 1.05) * .009 + (S.mode === 'falls' ? -.5 * smooth(.3, 1.5, S.modeT) : 0) : -.32; q.x = x; o.position.set(x, B.y + q.y, 0); o.rotation.z = q.r; o.rotation.x = Math.sin(t * .8) * .012 + (B.l ? 0 : .25); this.furl = approach(this.furl ?? 0, B.giant || !B.sail ? 1 : 0, 1.6, dt); const T1 = o.sail.geometry.boundingBox.max.y, up = 1 - .86 * this.furl; o.sail.scale.set(1, up, 1 + .16 * Math.sin(t * 1.3) + B.v * .06); o.sail.position.y = T1 * (1 - up); o.lamp.rotation.x = o.light.rotation.x = Math.sin(t * 1.9) * .02; o.light.material.uniforms.uGlow.value = B.sail ? 2 + .3 * Math.sin(t * 9) : .15; }
    S.drift.forEach((d, i) => { const q = this.v.drift[i], o = q.o; o.visible = Math.abs(d.x - cx) < 60; if (!o.visible) return; q.k = ease(q.k, d.done ? 1 : 0, d.k === 'lamp' ? 5 : 7); const bob = Math.sin(t * 1.3 + i * 2) * .05;
      if (d.k === 'lamp') { o.position.y = LEVEL.water.y + bob; o.open.scale.setScalar(Math.max(.001, q.k * .85)); o.bud.scale.setScalar(Math.max(.001, .7 * (1 - q.k))); o.bud.material.uniforms.uGlow.value = .8 + .5 * Math.sin(t * 3 + i); o.open.material.uniforms.uGlow.value = 1.4 + .3 * Math.sin(t * 2 + i); }
      if (d.k === 'logs') { o.position.y = LEVEL.water.y - .2 + bob - q.k * 3; o.rotation.z = q.k * .7; } if (d.k === 'trunk') o.children[0].position.y = .42; if (d.k === 'thorns') { o.scale.set(1, Math.max(.001, 1 - q.k), 1); for (const m of o.children) m.material.uniforms.uGlow.value = .6 + q.k * 5; } });
    const H0 = this.heart.k > .3; this.lamps.forEach((l, i) => { const on = i + 1 <= S.cp || H0 || S.mode === 'heist' && S.modeT < 5 + i * .3 ? 1 : 0; l.lit = ease(l.lit, on, 2); l.o.rotation.z = Math.sin(t * .9 + i) * .06; l.o.scale.setScalar(1.05 + .3 * l.lit); });
    for (const w of this.walls) { const on = !S.won[w.i] && (w.j || S.fight && S.fight.i === w.i); w.k = clamp(w.k + (on ? 2.2 : -1.6) * dt, 0, 1); w.o.visible = w.k > .01 && Math.abs(w.x - cx) < 45; if (w.o.visible) { const g = Math.max(landAt(w.x), landAt(w.x - .6), landAt(w.x + .6)); w.o.position.y = g - .2; w.o.scale.set(1, .02 + w.k * (2 - w.k), 1); w.o.material.uniforms.uGlow.value = S.fight ? 1 + .5 * Math.sin(t * 6 + w.x) : .5; } }
    const H = this.heart; H.v = ease(H.v, H.k * .32, .35); H.a += H.v * dt; this.wheel[1].rotation.z = this.wheel[2].rotation.z = -H.a; this.m.wheelLamp.uniforms.uGlow.value = .04 + 1.5 * H.k;
    for (const r of this.rip) r.z += dt;
  },
  // colours of the air for where the camera is
  mood(x, y, dawn) {
    const { a, b, k } = this.areaAt(x), A = AREA[a], B = AREA[b], D = AREA.dawn, c = (n, u) => { u.copy(A[n]).lerp(B[n], k).lerp(D[n], dawn); return u; }, f = n => lerp(lerp(A[n], B[n], k), D[n], dawn);
    c('top', G.uTop.value); c('hor', G.uHor.value); c('up', G.uAmbU.value); c('dn', G.uAmbD.value); c('sun', G.uSun.value).multiplyScalar(f('sunK')); G.uFog.value = f('fog'); Gfx.dens = f('dens'); G.uMoon.value = f('moon'); G.uLow.value = f('low'); G.uStars.value = f('stars');
    const m = [0, 1, 2].map(i => lerp(lerp(A.mist[i], B.mist[i], k), D.mist[i], dawn)); G.uMist.value.set(this.base(x) + m[0], m[1], m[2]); Gfx.lift.set(...[0, 1, 2].map(i => lerp(lerp(A.lift[i], B.lift[i], k), D.lift[i], dawn))); Gfx.gain.set(...[0, 1, 2].map(i => lerp(lerp(A.gain[i], B.gain[i], k), D.gain[i], dawn)));
  },
};
