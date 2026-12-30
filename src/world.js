// Builds the land from the level's lines, dresses it with the Blender models, and drives everything that moves in it.
const AREA = {
  row: { top: '#3f7cc0', hor: '#f7c793', sun: '#ffd9a0', sunK: 3, up: '#8d9cc0', dn: '#5e4a3c', fog: .0058, dens: .0045, mist: [.2, 3, .6], lift: [.03, .02, .02], gain: [1.03, 1, .97], rock: '#6b5a50', top1: '#77683a', top2: '#c29a48', moon: 0, stars: 0 },
  wood: { top: '#40609c', hor: '#f3a767', sun: '#ffc583', sunK: 3.1, up: '#7f7fa6', dn: '#553f34', fog: .0078, dens: .0085, mist: [.2, 3.4, .9], lift: [.03, .015, .03], gain: [1.03, 1, .97], rock: '#584a48', top1: '#6d4c2b', top2: '#bd742c', moon: 0, stars: 0 },
  forest: { top: '#0b2350', hor: '#3a97ad', sun: '#c9ebff', sunK: 2.4, up: '#2f6f93', dn: '#12323a', fog: .0125, dens: .0125, mist: [.2, 3.4, 1.1], lift: [.01, .03, .07], gain: [1, 1.01, 1.02], rock: '#3b4a5e', top1: '#1f5a4c', top2: '#4aa06a', moon: 1, stars: 1 },
  marsh: { top: '#221a5e', hor: '#4a94a8', sun: '#e3d2ff', sunK: 2.2, up: '#4a5fa3', dn: '#1a3344', fog: .015, dens: .011, mist: [.6, 2.6, 1.9], lift: [.03, .02, .08], gain: [1.02, 1, 1.03], rock: '#40446a', top1: '#24534f', top2: '#5c9f7c', moon: 1.25, stars: .8 },
  river: { top: '#2b3380', hor: '#e8805c', sun: '#ffb27c', sunK: 2.1, up: '#6a68a8', dn: '#3a3050', fog: .0062, dens: .0032, mist: [.4, 1.8, .7], lift: [.015, .01, .045], gain: [1.02, .99, 1], rock: '#55506e', top1: '#3f5c50', top2: '#8f9a5c', moon: .9, stars: .45 },
  cave: { top: '#0d0a24', hor: '#2c2358', sun: '#b9a8ff', sunK: .5, up: '#3c3373', dn: '#161229', fog: .012, dens: .03, mist: [-1, 3, 1.4], lift: [.03, .01, .07], gain: [1.02, .99, 1.04], rock: '#454064', top1: '#3a3a5e', top2: '#4c6a6e', moon: 0, stars: 0 },
  ridge: { top: '#150f33', hor: '#74333f', sun: '#ff9d6b', sunK: 2.5, up: '#4a4176', dn: '#2a1a2c', fog: .0085, dens: .0065, mist: [-7, 5, 1.3], lift: [.03, .01, .06], gain: [1.03, .98, 1], rock: '#54424f', top1: '#4c4a48', top2: '#8a7a54', moon: .7, stars: .35 },
  heart: { top: '#070d1d', hor: '#22384f', sun: '#a9c6e8', sunK: 1.0, up: '#27405c', dn: '#0f1a26', fog: .0125, dens: .018, mist: [.2, 3.6, 1.6], lift: [.01, .02, .05], gain: [.98, 1, 1.04], rock: '#3a4356', top1: '#2c3b44', top2: '#4d6360', moon: .55, stars: 1 },
  // not places but weather, laid over wherever they are
  night: { top: '#12266c', hor: '#6d78bc', sun: '#b3c8ff', sunK: 1.2, up: '#41589c', dn: '#28273e', fog: .0085, dens: .008, mist: [.2, 3.2, .8], lift: [.02, .015, .06], gain: [1.01, 1, 1.02], rock: '#6b5a50', top1: '#77683a', top2: '#c29a48', moon: 1, stars: 1 },
  storm: { top: '#27303f', hor: '#66727e', sun: '#a9bccb', sunK: .75, up: '#59687a', dn: '#2c2f36', fog: .02, dens: .014, mist: [.2, 4, 1.2], lift: [.02, .025, .035], gain: [.97, 1, 1.03], rock: '#6b5a50', top1: '#77683a', top2: '#c29a48', moon: 0, stars: 0 },
  hell: { top: '#1a0104', hor: '#8e1602', sun: '#ff4a1c', sunK: 1.5, up: '#33202c', dn: '#1a0a0c', fog: .017, dens: .011, mist: [.2, 4.2, 1.5], lift: [.03, 0, .006], gain: [1.08, .94, .9], rock: '#4a2e34', top1: '#3a2a26', top2: '#6a3a2a', moon: 1.6, stars: 0 },
  dawn: { top: '#2f74c8', hor: '#f2a98c', sun: '#ffdfae', sunK: 3.6, up: '#7f9ad0', dn: '#46583f', fog: .0062, dens: .006, mist: [.2, 3, .8], lift: [.04, .03, .03], gain: [1.03, 1, .97], rock: '#3a4356', top1: '#2c3b44', top2: '#4d6360', moon: 0, stars: 0 },
};
// low: how far the light has sunk towards the hills; el: how high it stands; cover: clouds; shade: their shadows; alp: last light on the peaks; snow
for (const [k, v] of Object.entries({ row: [0, .5, .5, .45, .3, 0], wood: [0, .44, .5, .4, .25, 0], forest: [0, .7, .5, .25, 0, 0], marsh: [0, .66, .52, .25, 0, 0], river: [1, .5, .58, .3, .6, 0], cave: [0, .7, 0, 0, 0, 0], ridge: [0, .46, .56, .35, .9, 1], heart: [0, .7, .5, .2, .15, 0], night: [0, .7, .48, .2, .12, 0], storm: [0, .7, .78, 0, 0, 0], dawn: [0, .5, .54, .35, .7, 0], hell: [0, .6, .6, .3, 1, 0] })) Object.assign(AREA[k], Object.fromEntries(['low', 'el', 'cover', 'shade', 'alp', 'snow'].map((n, i) => [n, v[i]])));
for (const a of Object.values(AREA)) for (const k of ['top', 'hor', 'sun', 'up', 'dn', 'rock', 'top1', 'top2']) a[k] = COL(a[k]);

const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const h2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise2 = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); return (h2(i, j) * (1 - f) + h2(i + 1, j) * f) * (1 - g) + (h2(i, j + 1) * (1 - f) + h2(i + 1, j + 1) * f) * g; };
const fbm = (x, y) => noise2(x, y) * .55 + noise2(x * 2.1, y * 2.1) * .3 + noise2(x * 4.3, y * 4.3) * .15;
const smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const lerp = (a, b, k) => a + (b - a) * k;

const World = {
  geo: {}, dyn: [], rung: [], X0: -640, X1: 960,
  areaAt(x) { if (x > 1500) { const a = x > 4500 ? 'wood' : 'ridge'; return { a, b: a, k: 0 }; } let i = 0; while (i + 1 < LEVEL.areas.length && x >= LEVEL.areas[i + 1].x) i++; const a = LEVEL.areas[i], b = LEVEL.areas[i + 1]; return { a: a.name, b: b ? b.name : a.name, k: b ? smooth(b.x - 16, b.x, x) : 0 }; },
  nameAt(x) { const { a, b, k } = this.areaAt(x); return k > .5 ? b : a; },

  init(models) {
    this.r = rng(77); this.models = models; this.scene = Gfx.scene;
    for (const k of ['world', 'river', 'row', 'climbs']) models[k].scene.traverse(o => { if (o.isMesh) { const g = o.geometry; g.applyMatrix4(o.matrixWorld); this.geo[o.name] = g; } });
    // ground height for scenery: bridges the gaps and rounds the ledges
    const n = this.X1 - this.X0 + 1, raw = new Float32Array(n), S = LEVEL.spans;
    for (let i = 0; i < n; i++) { const x = this.X0 + i, R = LEVEL.river; let y = x > R.from && x < R.lip ? 1.6 : landAt(x); if (y < -99) { const a = [...S].reverse().find(s => s[s.length - 1][0] < x), b = S.find(s => s[0][0] > x); if (!a) y = b[0][1]; else if (!b) y = a[a.length - 1][1]; else { const p = a[a.length - 1], q = b[0]; y = p[1] + (q[1] - p[1]) * (x - p[0]) / (q[0] - p[0]); } } raw[i] = y; }
    this.baseA = raw.map((_, i) => { let s = 0, c = 0; for (let k = -6; k <= 6; k++) if (raw[i + k] !== undefined) { s += raw[i + k]; c++; } return s / c; });
    this.m = { rock: paint('rock'), leaf: paint('leaf'), leafFar: paint('leaf', { far: 1 }), soft: paint('leaf', { bend: 1, sway: 1.5 }), metal: paint('metal'), flesh: paint('flesh', { dense: .5, rim: .8 }), crystal: paint('flesh', { dense: .6, rim: 1.6, glow: .32, tint: '#a9b4ff' }), dark: paint('leaf', { tint: '#0b1118', glow: 0 }), darkrock: paint('rock', { tint: '#10151d' }), grow: paint('leaf', { grow: 1, bend: 1 }), wheel: paint('metal'), wheelLamp: paint('flesh', { glow: .04 }), home: paint('rock'), homeFar: paint('rock', { far: 1 }), rockFar: paint('rock', { far: 1 }), lamp: paint('flesh', { glow: 0 }), still: paint('leaf', { sway: 0 }) };
    this.terrain(); this.cave(); this.pipes(); this.dress(); Stage.dress(); this.flush(); this.water(); this.actors(models);
  },
  base(x) { const f = clamp(x - this.X0, 0, this.baseA.length - 1.001), i = f | 0; return lerp(this.baseA[i], this.baseA[i + 1], f - i); },
  hill(x, z) {   // height of the land behind the path, relative to it
    const d = Math.max(0, -z - 6.5), { a, b, k } = this.areaAt(x), f = fbm(x * .06 + 7, z * .08), H = n => {
      if (n === 'row') return .05 * d + (f - .4) * 3 * Math.min(1, d / 14) + smooth(26, 90, d) * fbm(x * .02, z * .02) * 26;
      if (n === 'wood') return .09 * d + (f - .4) * 6 * Math.min(1, d / 9) + smooth(50, 110, d) * fbm(x * .02 + 5, z * .02) * 20;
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

  // Wave function collapse. Every cell starts as any tile; the most certain one is settled first, and what it leaves open or shut limits its neighbours.
  // A tile is its open sides: 1 up, 2 right, 4 down, 8 left. If it paints itself into a corner, it starts again
  collapse(W, H, weight, r) {
    const D = [[0, 1, 1, 4], [1, 0, 2, 8], [0, -1, 4, 1], [-1, 0, 8, 2]];
    for (let tries = 0; tries < 60; tries++) {
      const g = Array.from({ length: W * H }, (_, i) => Object.keys(weight).map(Number).filter(t => !(i % W === 0 && t & 8 || i % W === W - 1 && t & 2 || i < W && t & 4 || i >= W * (H - 1) && t & 1))); let bad = false;
      while (!bad) {
        let at = -1, low = 99; g.forEach((c, i) => { const e = c.length + r() * .5; if (c.length > 1 && e < low) { low = e; at = i; } }); if (at < 0) return g.map(c => c[0]);
        let q = r() * g[at].reduce((a, t) => a + weight[t], 0); g[at] = [g[at].find(t => (q -= weight[t]) <= 0) ?? g[at][0]]; const todo = [at];
        while (todo.length && !bad) { const i = todo.pop(), x = i % W, y = i / W | 0; for (const [dx, dy, out, back] of D) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const j = Y * W + X, open = g[i].some(t => t & out), shut = g[i].some(t => !(t & out)), left = g[j].filter(t => t & back ? open : shut); if (left.length < g[j].length) { g[j] = left; todo.push(j); if (!left.length) bad = true; } } }
      }
    }
    return new Array(W * H).fill(0);
  },
  pipes() {
    const a = LEVEL.areas.findIndex(q => q.name === 'cave'), x0 = LEVEL.areas[a].x + 3, x1 = LEVEL.areas[a + 1].x - 16, C = 1.7, H = 6, W = 14, r = rng(5), tube = new THREE.CylinderGeometry(.17, .17, C / 2, 9).translate(0, C / 4, 0), collar = new THREE.CylinderGeometry(.24, .24, .16, 9).translate(0, C / 2 - .08, 0), knee = new THREE.SphereGeometry(.21, 10, 8), wheel = new THREE.TorusGeometry(.34, .05, 6, 16), brass = [.36, .2, .09, 0], iron = [.13, .14, .19, 0], red = [.5, .06, .04, .12];
    for (let X = x0; X + W * C < x1; X += W * C) {
      const g = this.collapse(W, H, { 0: 9, 5: 4, 10: 5, 3: 2, 6: 2, 12: 2, 9: 2, 7: .5, 11: .5, 13: .5, 14: .5 }, r), bits = []; const add = (geo, c, m) => bits.push([geo, c, m]), M = (x, y, z, rz = 0) => new THREE.Matrix4().makeRotationZ(rz).setPosition(x, y, z);
      g.forEach((t, i) => { if (!t) return; const x = X + (i % W + .5) * C, y = this.base(x) + .9 + (i / W | 0) * C, z = -7.7; add(knee, iron, M(x, y, z)); [1, 2, 4, 8].forEach((b, k) => { if (t & b) { add(tube, (i * 7 + k) % 5 ? brass : iron, M(x, y, z, -k * Math.PI / 2)); add(collar, iron, M(x, y, z, -k * Math.PI / 2)); } }); if ((t === 5 || t === 10) && r() < .2) add(wheel, red, M(x, y, z + .3)); });
      const P = [], N = [], K = [], I = []; for (const [geo, c, m] of bits) { const o = P.length / 3, q = geo.clone().applyMatrix4(m); P.push(...q.attributes.position.array); N.push(...q.attributes.normal.array); for (let i = 0; i < q.attributes.position.count; i++) K.push(...c); for (const i of q.index.array) I.push(i + o); }
      const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); q.setAttribute('color', new THREE.Float32BufferAttribute(K, 4)); q.setIndex(I); const o = new THREE.Mesh(q, this.m.metal); o.layers.enable(1); o.matrixAutoUpdate = false; this.scene.add(o);
    }
  },

  // ---- scenery: thousands of copies, one draw per kind per stretch
  bag: new Map(),
  put(name, x, y, z, s = 1, ry = this.r() * 6.283, o = {}) {
    if (y === null) return; const chunk = Math.floor(x / 44), mat = o.mat || (name.endsWith('_leaf') ? /grass|fern|reed|broad/.test(name) ? 'soft' : 'leaf' : name === 'crystal' ? 'crystal' : /mush|bouncer/.test(name) ? 'flesh' : /pillar|arch|slab|gear|wall|mural|bowl|gate|button|lift|boulder|head|hand|aqueduct|landing/.test(name) ? 'metal' : 'rock');
    const far = z < -26 ? 2 : z < -17 ? 1 : 0, k = `${name}|${mat}|${chunk}|${far}`; let l = this.bag.get(k); if (!l) this.bag.set(k, l = []);
    l.push({ x, y, z, s, ry, rx: o.rx || 0, rz: o.rz || 0, sy: o.sy || 1, tint: o.tint });
  },
  tree(k, x, z, s, o) { const y = this.at(x, z), ry = this.r() * 6.283, n = this.geo[k] ? k : 'tree_' + k; if (y === null || x > -5 && x < 10 && z > -21 || z > -13 && (x > 26 && x < 48 || x > -80 && x < -58)) return; this.put(n, x, y - .15, z, s, ry, o); if (k !== 'dead') this.put(n + '_leaf', x, y - .15, z, s, ry, { ...o, mat: o && o.leafMat }); },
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
    for (const n of ['tree_a_leaf', 'tree_b_leaf', 'tree_c_leaf', 'vine_leaf', 'maple_a_leaf', 'maple_b_leaf', 'oak_leaf', 'birch_leaf']) if (this.geo[n] && !this.geo[n + '_lo']) { this.geo[n + '_lo'] = this.thin(this.geo[n]); if (n !== 'vine_leaf') this.geo[n + '_far'] = this.thin(this.geo[n + '_lo']); }
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    for (const [k, l] of this.bag) {
      const [name, mat, , far] = k.split('|'), crown = !!this.geo[name + '_far'], g = (+far > 1 && this.geo[name + '_far']) || (+far && this.geo[name + '_lo']) || this.geo[name]; if (!g) throw Error('no model ' + name);
      const m = new THREE.InstancedMesh(g, (+far > 1 && this.m[mat + 'Far']) || this.m[mat], l.length); l.forEach((p, i) => { M.compose(V3(p.x, p.y, p.z), q.setFromEuler(e.set(p.rx, p.ry, p.rz, 'YXZ')), V3(p.s, p.s * p.sy, p.s)); m.setMatrixAt(i, M); if (p.tint) { if (!m.instanceColor) for (let j = 0; j < l.length; j++) m.setColorAt(j, COL('#fff')); m.setColorAt(i, p.tint); } });
      m.computeBoundingSphere(); m.matrixAutoUpdate = false; if (crown ? !+far : +far < 2 && !/grass|fern|mush|vine|reed|dark/.test(name + mat)) { if (crown) { const q = new THREE.InstancedMesh(this.geo[name + '_far'], this.m[mat], l.length); q.instanceMatrix = m.instanceMatrix; q.computeBoundingSphere(); q.matrixAutoUpdate = false; q.layers.set(1); this.scene.add(q); } else m.layers.enable(1); }      // a crown throws the shadow of its thinner self
      this.scene.add(m);
    }
    this.bag.clear();
  },
  dress() {
    const r = this.r, R = (a, b) => a + r() * (b - a), pick = a => a[r() * a.length | 0], T = (h, l) => COL(h).multiplyScalar(l);
    const wet = x => x > LEVEL.water.from && x < LEVEL.water.to;
    for (let x = -10; x < 900; x += .5) {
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
    for (let x = -10; x < 940; x += 1) {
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
    for (let x = -9; x < 900; x += R(5, 11)) { const a = this.nameAt(x), y = this.base(x); this.put(pick(['fern_leaf', 'broad_leaf', 'bush_leaf']), x, y - R(2.6, 3.4), R(7.6, 9.4), R(1.5, 2.3), undefined, { mat: 'dark' }); if (!/ridge|heart|river/.test(a) && r() < .45) this.put('vine_leaf', x + 2, y + R(9.6, 11.4), R(6.5, 8.5), R(.9, 1.4), undefined, { mat: 'dark' }); }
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
    const ruin = (n, x, z, s = 1, ry = 0, o) => n !== 'arch' && LEVEL.fights.some(F => x > F.from - 3 && x < F.to + 3) || this.put(n, x, (this.at(x, z) ?? this.base(x)) - .1, z, s, ry, o);
    ruin('arch', 24, -4.4, .85, .25); ruin('pillar', 53, -3.6, .95); ruin('pillar_broken', 60, -4.4, 1.1);
    ruin('wall', 58, -5.6, 1.1, .1); ruin('arch', 77.5, -4.2, .9, .15); ruin('pillar_broken', 92, -4.6, 1.2); ruin('pillar', 101, -4.8, 1.2); ruin('pillar', 111, -4.8, 1.2); ruin('wall', 115, -6, 1.2, -.1); ruin('arch', 126, -4.6, .9, -.2);
    for (const x of LEVEL.covers) { ruin('pillar', x, .75 - 2.1, 1.05); ruin('wall', x + .1, -2.2, .62, .06); ruin('pillar_broken', x + 1.6, -3.4, .9); }
    for (const [x, s] of [[140, 2], [154, 2.6], [170, 2.2], [188, 3], [203, 2.4], [216, 2]]) { this.put('arch', x, this.base(x) - 1.5, -22 - s * 3, s, .1 * s); this.put('pillar_broken', x + 7, this.base(x) - 1, -17, s * .8, 1); }
    ruin('pillar', 548.6, -4, 1.1); for (const x of [562, 576, 583, 593.6, 617, 623, 634]) ruin('pillar', x, -4.6, 1.1); ruin('wall', 580, -5.4, 1.4); ruin('wall', 566, -6, 1.5, .1); ruin('wall', 622, -5.6, 1.3);
    for (const g of LEVEL.gates) { this.put('arch', g.x, g.y - .2, -.2, .95, 1.12); }
    for (const [x, y, z, s] of [[601, 4, -7.6, 3], [609, 1, -8.4, 3.6], [597, -4, -7.4, 2.4], [615, 7, -8.4, 2.2]]) this.dyn.push({ gear: this.make('gear', x, y, z, s), v: .15 / s * (r() < .5 ? 1 : -1) });
    for (const x of [641, 652, 666, 700, 709, 718, 734]) ruin(pick(['pillar_broken', 'pillar', 'wall']), x, -4.8, R(.9, 1.3), R(0, 1)); ruin('arch', 698, -4, 1); ruin('arch', 732, -4.2, 1);
    for (const x of [770, 782, 794, 840, 852, 866]) ruin(pick(['pillar_broken', 'pillar']), x, R(-7, -5), 1.4, R(0, 2)); for (const m of LEVEL.murals) this.put(m.kind, m.x, landAt(m.x) - .2, -3.6, .95, 0);
    // the lamps: one hangs at each safe place and opens as you pass
    this.lamps = LEVEL.checkpoints.slice(1).map(x => { const y = landAt(x); if (x < -10) return Stage.lamp(x, y); const o = this.make('lamp', x, y + 4.6, -1.7, 1.25); if (/ridge|heart/.test(this.nameAt(x))) { this.put('tree_dead', x + .9, y - .2, -2.7, .74, 2.6); this.put('vine_leaf', x, y + 4.9, -1.7, .12); } else for (let k = 0; k < 2; k++) this.put('vine_leaf', x, y + 9.2 + k * 4, -1.7, .95); return { o, x, y: y + 2.7, lit: 0 }; });
    // everything that will grow when the light comes home
  },
  ceil(x) { const c = LEVEL.ceiling; let i = 1; while (i < c.length - 1 && c[i][0] < x) i++; return lerp(c[i - 1][1], c[i][1], clamp((x - c[i - 1][0]) / (c[i][0] - c[i - 1][0]), 0, 1)); },

  // rain left standing: a level sheet laid into a hollow, so that the ground itself draws the shore. Rings while it rains
  puddles() {
    const m = this.wetMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: G, vertexShader: 'varying vec3 vW; varying vec2 vU; void main(){ vU=uv*2.-1.; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: `precision highp float; varying vec3 vW; varying vec2 vU; uniform vec3 uCam,uAmbU; uniform float uTime,uWet,uRefK; uniform sampler2D uRef; uniform mat4 uRefM; ${GLSL.noise}${GLSL.sky}${GLSL.shadow}${GLSL.lights}
      vec2 rings(vec2 p){ vec2 s=vec2(0.); for(int k=0;k<2;k++){ vec2 g=p*(3.+float(k)*1.7)+float(k)*7.3, i=floor(g), f=fract(g)-.5; float r=h1(i+float(k)*3.), t=fract(uTime*.9+r), c=h1(i+floor(uTime*.9+r)*1.7); vec2 o=f-(vec2(c,fract(c*7.7))-.5)*.4; float d=length(o), w=sin((d-t*.45)*48.)*exp(-abs(d-t*.45)*22.)*(1.-t); s+=o/max(d,.01)*w; } return s; }
      void main(){ float e=length(vU)+(vn(vW.xz*2.3)-.5)*.5+(vn(vW.xz*7.)-.5)*.16, a=smoothstep(.86,.72,e); if(a<=0.) discard; vec3 V=uCam-vW; float dist=length(V); V/=dist;
        vec2 n=(vec2(vn(vW.xz*3.+uTime*.3),vn(vW.zx*3.-uTime*.3))-.5)*.03+rings(vW.xz)*.16*uWet; vec3 N=normalize(vec3(n.x,1.,n.y)), R=reflect(-V,N); float fr=.3+.7*pow(1.-max(dot(N,V),0.),3.); vec3 mir=skyCol(vec3(R.x,abs(R.y),R.z));
        if(uRefK>0.){ vec4 q=uRefM*vec4(vW,1.); mir=texture2D(uRef,clamp(q.xy/q.w+n*.35,.002,.998)).rgb; }
        vec3 c=mix(uAmbU*.05+vec3(.012,.01,.008),mir*1.25+skyCol(vec3(R.x,.4,R.z))*.12,fr); c+=uSun*smoothstep(.62,.72,e)*smoothstep(.86,.76,e)*.02; for(int i=0;i<NL;i++){ vec3 q=uLP[i].xyz-vW; float d=length(q), k=clamp(1.-d/uLP[i].w,0.,1.); c+=uLC[i]*k*k*pow(max(dot(R,q/d),0.),60.)*.8; } gl_FragColor=vec4(c,a*(.72+.28*fr)); }` });
    this.pools = [[-588, 1.1, 1.6], [-582.1, 1.02, 2.3], [-576.4, 1.2, 1.7], [-553, 1.9, 1.2], [-530, 1.6, 1.6], [-489, 1.8, 1.4], [-452, 1.5, 1.7], [-424, 1.8, 1.3], [-399.5, 1.7, 1.6], [-366, 1.5, 1.7], [-314, 1.7, 1.5], [-226, 1.6, 1.8], [-199.5, 1.7, 1.4], [-150, 1.6, 1.6], [-62, 1.7, 1.7], [20, 1.7, 1.6], [70, 1.6, 1.5]].filter(([x]) => landAt(x) > -50).map(([x, z, r]) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, Math.min(1.5, r * .8)).rotateX(-Math.PI / 2), m); o.position.set(x, landAt(x) + .03, z); o.rotation.z = Math.atan2(landAt(x + r * .7) - landAt(x - r * .7), r * 1.4); o.renderOrder = 6; Gfx.dark.push(o); this.scene.add(o); return o; });
  },
  // which level surface the mirror belongs to right now
  mirrorAt(x) { const w = LEVEL.water; if (x > w.from - 12 && x < w.to + 12) return w.y; const p = this.pools.reduce((a, b) => Math.abs(b.position.x - x) < Math.abs(a.position.x - x) ? b : a); return Math.abs(p.position.x - x) < 15 ? p.position.y : null; },
  water() {
    const w = LEVEL.water, g = new THREE.PlaneGeometry(w.to - w.from + 6, 110, 420, 40); g.rotateX(-Math.PI / 2); this.rip = Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, 99, 0)); this.ripI = 0;
    const m = this.wat = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, uniforms: { ...G, uRip: { value: this.rip }, uFlow: { value: 0 }, uBoat: { value: new THREE.Vector4() } }, vertexShader: 'varying vec3 vW; varying float vH; uniform float uFlow; void main(){ vec4 w=modelMatrix*vec4(position,1.); float x=w.x; vH=smoothstep(258.,300.,x)*(1.-smoothstep(484.,500.,x))*(.24*sin(x*.5-uFlow*1.4)+.2*sin(x*.23+uFlow*.7))*smoothstep(-20.,-7.,w.z); { float o=smoothstep(238.,250.,x)*(1.-smoothstep(500.,516.,x))*smoothstep(-6.5,-14.,w.z); vH+=o*(.2*sin(x*.62+w.z*.5-uFlow*1.5)+.13*sin(x*-.45+w.z*.95-uFlow*1.9)+.08*sin(x*1.3+w.z*.21-uFlow*2.6)); } w.y+=vH; vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: `precision highp float; varying vec3 vW; varying float vH; uniform vec4 uBoat; uniform vec3 uCam,uAmbU,uMist; uniform float uTime,uFog,uFar0; uniform vec4 uRip[8]; uniform sampler2D uRef,uMaps; uniform mat4 uRefM; uniform float uRefK; ${GLSL.noise}${GLSL.sky}${GLSL.shadow}${GLSL.lights}
      float hgt(vec2 p){ float h=vn(p*.9+uTime*.25)*.5+vn(p*2.3-uTime*.4)*.25; for(int i=0;i<8;i++){ float d=distance(p,uRip[i].xy), t=uRip[i].z; h+=sin((d-t*2.6)*7.)*exp(-abs(d-t*2.6)*2.2)*exp(-t*1.1)*uRip[i].w; } return h; }
      void main(){ vec3 V=uCam-vW; float dist=length(V); V/=dist; vec2 e=vec2(.06,0.); float h=hgt(vW.xz); vec3 N=normalize(vec3(h-hgt(vW.xz+e.xy),.42,h-hgt(vW.xz+e.yx)));
        // the current carries the ripples with it: two copies of the pattern drift along the flow and hand over to each other before they stretch
        float rv=smoothstep(238.,246.,vW.x)*(1.-smoothstep(517.,520.,vW.x)); { vec2 fl=mix(vec2(.14,.05),vec2(1.7,0.),rv)+(vec2(vn(vW.xz*.25),vn(vW.zx*.25+7.))-.5)*mix(.7,1.8,rv); float a=fract(uTime*.4), b=fract(a+.5); vec2 m=texture2D(uMaps,vW.xz*.15-fl*a*.3).rg*(1.-abs(2.*a-1.))+texture2D(uMaps,vW.xz*.15-fl*b*.3+.37).rg*(1.-abs(2.*b-1.)); N=normalize(N+vec3(m.x-.5,0.,m.y-.5)*.55*smoothstep(75.,20.,dist)); }
        float fr=.04+.96*pow(1.-max(dot(N,V),0.),4.); vec3 R=reflect(-V,N); R.y=abs(R.y); vec3 mir=skyCol(R)*1.05; if(uRefK>0.){ vec4 q=uRefM*vec4(vW-vec3(0.,vH,0.),1.); vec2 at=q.xy/q.w+N.xz*vec2(.05,.09); mir=mix(mir,texture2D(uRef,clamp(at,.002,.998)).rgb,smoothstep(80.,30.,dist)); fr=max(fr,.16); } vec3 c=mix(vec3(.004,.03,.045)+uAmbU*.12,mir,fr);
        float sh=sunlit(vW,.002); vec3 md=normalize(vec3(-.26,.36,-.9)); c+=uSun*uMoon*(pow(max(dot(R,md),0.),420.)*7.+pow(max(dot(R,md),0.),40.)*.25)*mix(.35,1.,sh);
        for(int i=0;i<NL;i++){ vec3 q=uLP[i].xyz-vW; float d=length(q), a=clamp(1.-d/uLP[i].w,0.,1.); c+=uLC[i]*a*a*(.05+pow(max(dot(R,q/d),0.),30.)*1.4); }
        { vec3 q=vW-uSpotP; float d=length(q); c+=uSpotC*smoothstep(uSpotA,uSpotA+.025,dot(q/d,uSpotD))*.12; }
        float n1=vn(vec2((vW.x-uTime*1.6)*.45,vW.z*2.6)), n2=vn(vec2(vW.x*1.7-uTime*2.,vW.z*3.4)), b=uBoat.x+4.9-vW.x, q0=abs(vW.z)-1.5-max(b,0.)*.2;
        float foam=rv*(smoothstep(.66,.84,n1)*.3+smoothstep(.16,.4,vH)*n2*.6)+uBoat.z*step(0.,b)*(smoothstep(.7,0.,abs(q0))*exp(-b*.05)*(.35+n2)+step(10.,b)*smoothstep(1.9,.2,abs(vW.z))*exp(-(b-10.)*.07)*(.3+n1));
        c=mix(c,(uAmbU+uSun*.3)*1.1+.04,clamp(foam,0.,.85)); float f=1.-exp(-max(dist-uFar0,0.)*uFog*1.15); c=mix(c,skyCol(normalize(vec3(-V.x,.03,-V.z))),f); c*=mix(1.,.02,smoothstep(.5+rv*3.,3.5+rv*5.,vW.z)); gl_FragColor=vec4(c,mix(.8,1.,max(fr,f))); }` }));
    m.position.set((w.from + w.to) / 2 - 1, w.y, -47); m.renderOrder = 6; this.scene.add(m); Gfx.dark.push(m); this.puddles();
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
      bowls: S.bowls.map(b => { if (b.k === 'post') return Stage.post(b); const o = this.make('bowl', b.x, b.y - .05, -1.5, 1.25), m = own('flesh'), light = new THREE.Mesh(this.geo.bowl_light, m); o.add(light); return { o, light, k: 0 }; }),
      buttons: S.buttons.map(b => { const o = this.make('button', b.x, b.y, 0, 1.05), m = own('metal'), top = new THREE.Mesh(this.geo.button_top, m); top.position.y = .1; o.add(top); return { o, top, k: 0 }; }),
      gates: S.gates.map(g => { const o = this.make('gate', g.x, g.y, 0, 1.2, own('metal')); o.rotation.y = 1.12; return { o }; }),
      cracks: S.cracks.map(c => { const o = new THREE.Group(); o.position.set(c.x, c.y - .1, 0); for (let i = 0; i < 2; i++) { const w = this.make('wall', 0, i * 3.95, 0, 1, own('metal')); w.rotation.y = 1.4; o.add(w); } this.scene.add(o); return { o }; }),
      boulders: S.boulders.map(b => ({ o: this.make('boulder', b.x, b.y, 0, 1, own('metal')) })),
      blooms: S.blooms.map(b => { const o = new THREE.Group(); o.position.set(b.x, b.y, 0); const bud = new THREE.Mesh(this.geo.bud_leaf, own('flesh')), open = new THREE.Mesh(this.geo.bloom_leaf, own('flesh')); bud.layers.enable(1); open.layers.enable(1); const s = new THREE.CylinderGeometry(.07, .2, 16, 7, 16).translate(0, -9.2, 0), p = s.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) + Math.sin(y * .5) * .5 * smooth(-1.2, -4, y)); p.setZ(i, p.getZ(i) - smooth(-1, -14, y) * 3); } s.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: p.count }, () => [.03, .2, .13, .03]).flat(), 4)); o.add(bud, open, new THREE.Mesh(s, this.m.still)); this.scene.add(o); return { o, bud, open, k: 0 }; }),
      lilies: S.lilies.map((l, i) => { const o = this.make('lily', l.x, l.top, 0, 1.12, own('flesh')); o.rotation.y = i * 2; return { o }; }),
      bouncers: S.bouncers.map(b => ({ o: this.make('bouncer', b.x, landAt(b.x) - .85, 0, 1.08, own('flesh')) })),
      planks: S.planks.map(p => { const o = this.make('plank', p.x, p.top, 0); o.scale.x = 1.02; return { o }; }),
    };
    this.climbs(own);
    const boat = this.boat = this.make('ferry', S.boat.x, S.boat.y, 0, 1, own('leaf')), piece = (n, k) => { const m = new THREE.Mesh(this.geo[n], own(k)); m.layers.enable(1); boat.add(m); return m; }; boat.sail = piece('ferry_sail', 'leaf'); boat.sail.geometry.computeBoundingBox(); boat.lamp = piece('ferry_lamp', 'metal'); boat.light = piece('ferry_light', 'flesh'); boat.wheel = piece('ferry_wheel', 'metal'); boat.box = piece('ferry_box', 'metal'); boat.wheel.position.set(-6.1, -.1, 0); boat.box.position.copy(boat.wheel.position); for (const x of LEVEL.river.weirs) this.make('weir', x, LEVEL.water.y, 0, 1, this.m.rock);
    const wall0 = models.creatures.scene.getObjectByName('thorns').geometry; this.v.drift = S.drift.map((d, i) => {
      const o = new THREE.Group(), add = (g, k, s = 1) => { const m = new THREE.Mesh(g, own(k)); m.scale.setScalar(s); m.layers.enable(1); o.add(m); return m; }; o.position.set(d.x, LEVEL.water.y, 0); this.scene.add(o); if (d.k === 'logs') add(this.geo.logjam, 'rock'); if (d.k === 'snag') add(this.geo.snag, 'rock'); if (d.k === 'thorns') for (let k = 0; k < 3; k++) { const m = add(wall0, 'flesh', 1.05); m.position.set(k * .35, -.6, (k - 1) * 1.7); m.rotation.y = k * 2 + i; }
      if (d.k === 'lamp') { add(this.geo.lily_leaf, 'flesh', .8); o.bud = add(this.geo.bud_leaf, 'flesh', .7); o.open = add(this.geo.bloom_leaf, 'flesh', .001); o.bud.position.y = o.open.position.y = .12; o.position.z = -2.6; } return { o, k: 0 }; });
    for (let i = 0; i < 10; i++) this.make('lily', 131 + i * 9.7, LEVEL.water.y + .02, -10 - (i * 7.3 % 9), .7 + (i % 3) * .35, this.m.still);
    const hx = 841, hz = -23, hy = this.base(hx) - 1; this.heart = { x: hx, y: hy + 17, z: hz, v: 0, a: 0, k: 0 };
    this.wheel = [['heart', this.m.wheel], ['heart_wheel', this.m.wheel], ['heart_lamps', this.m.wheelLamp]].map(([n, m]) => { const o = new THREE.Mesh(this.geo[n], m); o.position.set(hx, n === 'heart' ? hy : hy + 17, hz); o.layers.enable(1); this.scene.add(o); return o; });
  },
  // the three tall places
  climbs(own) {
    const v = this.v, one = (n, x, y, m) => { const o = new THREE.Mesh(this.geo[n], m); o.position.set(x, y, 0); o.layers.enable(1); o.matrixAutoUpdate = false; o.updateMatrix(); this.scene.add(o); return o; }, lamp = own('flesh'), fire = own('flesh');
    one('elder', -69, 5, this.m.rock); one('elder_leaf', -69, 5, this.m.leaf); one('elder_lamps', -69, 5, lamp); one('tower', 37, -.6, this.m.metal); one('boilers', 540.5, -4.1, this.m.metal); one('boilers_fire', 540.5, -4.1, fire);
    for (const l of LEVEL.ledges) if (/slab|iron/.test(l.k)) { const o = this.make(l.k === 'iron' ? 'lift' : 'slab', l.x, l.y, 0); o.scale.x = l.w / 3; }
    v.movers = S.movers.map(m => { const o = this.make('lift', m.x, m.y, 0, 1, own('metal')); o.scale.x = m.w / 3; return o; }); v.slabs = S.slabs.map(q => { const o = this.make('cracked', q.x, q.y, 0, 1, own('metal')); o.scale.x = q.w / 2.9; return o; });
    v.rings = S.rings.map(r => { const o = this.make('ring', r.x, r.y, 0, 1, own('metal')), m = paint('flesh', { tint: '#6fd0ff' }), a = new THREE.Mesh(this.geo.ring_light, m); o.add(a); o.rotation.z = r.a * Math.PI / 180; o.light = m; return o; }); v.brambles = LEVEL.brambles.map(b => this.make('bramble', b.x, b.y, 0, b.r / .8, own('flesh'))); v.lamp = lamp; v.fire = fire;
    // what comes up the shaft: a sheet and the face of it towards us, one shader
    const m = new THREE.ShaderMaterial({ transparent: true, uniforms: G, vertexShader: 'varying vec3 vW; varying float vF; void main(){ vF=normal.y; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: `precision highp float; varying vec3 vW; varying float vF; uniform float uTime; ${GLSL.noise}
      void main(){ vec2 p=vF>.5?vW.xz:vW.xy*vec2(1.,.8); float a=vn(p*1.3+vec2(uTime*.5,-uTime*1.3)), b=vn(p*3.1-vec2(uTime*.7,uTime*1.9)), n=a*.65+b*.35, top=vF>.5?1.:0.; vec3 c=mix(vec3(.55,.06,.01),vec3(1.5,.42,.06),smoothstep(.3,.75,n)); c+=vec3(1.6,1.,.5)*smoothstep(.62,.8,n)*(.35+top); gl_FragColor=vec4(c,vF>.5?.96:.9); }` });
    const o = v.flood = new THREE.Mesh(new THREE.BoxGeometry(13.4, 30, 13).translate(0, -15, -3.6), m); o.position.x = 540.2; o.visible = false; this.scene.add(o);
  },
  rise(dt, t, cx, ease) {
    const v = this.v, F = S.flood; S.movers.forEach((m, i) => v.movers[i].position.set(m.x, m.y, 0)); S.slabs.forEach((q, i) => v.slabs[i].visible = !q.broken);
    S.rings.forEach((r, i) => { const o = v.rings[i], k = this.rung[i] = Math.max(0, (this.rung[i] || 0) - dt * 2.5), on = !r.id || S.on[r.id]; o.on = ease(o.on || 0, on ? 1 : 0, 3); o.scale.setScalar(1 + .35 * k + .03 * Math.sin(t * 2.4 + i)); o.light.uniforms.uGlow.value = o.on * (1.1 + .5 * Math.sin(t * 5 - i) + 3 * k); if (on && Math.abs(r.x - cx) < 24 && Math.random() < .25) { const a = r.a * Math.PI / 180, q = Math.random() - .5; sparks.add(r.x - Math.sin(a) * q * 1.4, r.y + Math.cos(a) * q * 1.4, 0, { c: SPARK.gold, vx: Math.cos(a) * 2.6, vy: Math.sin(a) * 2.6, life: .9, size: .08 }); } });
    v.brambles.forEach((o, i) => { o.rotation.set(0, t * .3 + i * 2, Math.sin(t * .8 + i) * .05); }); this.woke = ease(this.woke || 0, S.on.crown ? 1 : S.on.limb ? .3 : .06, 1.2); v.lamp.uniforms.uGlow.value = 1.7 * this.woke; v.fire.uniforms.uGlow.value = .5 + .3 * Math.sin(t * 7) * Math.sin(t * 3.1) + (F ? 1 : 0);
    if (S.on.crown && Math.abs(cx + 69) < 40 && Math.random() < .5) sparks.add(-69 + (Math.random() - .5) * 16, 8 + Math.random() * 26, -1 - Math.random() * 6, { c: SPARK.gold, vy: .5, life: 3, size: .08, wob: 1 });
    v.flood.visible = !!F; if (F) { this.floodY = !(Math.abs(this.floodY - F.y) < 2) ? F.y : lerp(this.floodY, F.y, 1 - Math.exp(-dt * 12)); v.flood.position.y = this.floodY + .07 * Math.sin(t * 3); for (let i = 0; i < 2; i++) sparks.add(534 + Math.random() * 12, this.floodY, Math.random() * 4 - 3, { c: i ? SPARK.dust : SPARK.gold, vy: 1.5 + Math.random() * 3, drag: .6, life: 1.4, size: i ? .7 : .1 }); }
  },
  update(dt, t, cx) {
    const v = this.v, ease = (a, b, k) => a + (b - a) * (1 - Math.exp(-k * dt));
    S.lifts.forEach((l, i) => { const { o, gear } = v.lifts[i]; o.position.set(l.x, l.y, 0); gear.rotation.y = l.rot ? -(l.a + l.drive * .62 * l.rot) : l.y * 1.4; });
    this.rise(dt, t, cx, ease);
    for (const d of this.dyn) d.gear.rotation.y += d.v * dt * (S.on.gears ? 4 : .25);
    S.bowls.forEach((b, i) => { const q = v.bowls[i]; q.k = ease(q.k, b.done ? 1 : 0, 3); if (b.k === 'post') q.k = Math.min(q.k, S.on.dark ? 0 : 1); q.light.scale.setScalar(.12 + .88 * q.k + .05 * Math.sin(t * 3) * q.k); if (b.k !== 'post') q.light.position.y = 1.38 * (1 - (.12 + .88 * q.k)) + .06 * Math.sin(t * 1.7) * q.k; q.light.material.uniforms.uGlow.value = .15 + 1.5 * q.k; });
    S.buttons.forEach((b, i) => { const q = v.buttons[i]; q.k = ease(q.k, b.down || b.done ? 1 : 0, 14); q.top.position.y = .1 - .13 * q.k; q.top.material.uniforms.uGlow.value = .5 + 2.6 * q.k; });
    S.gates.forEach((g, i) => { v.gates[i].o.position.y = g.y + g.open * 3.5; });
    S.cracks.forEach((c, i) => { v.cracks[i].o.visible = !c.broken; });
    S.boulders.forEach((b, i) => v.boulders[i].o.position.set(b.x, b.y, 0));
    S.blooms.forEach((b, i) => { const q = v.blooms[i], want = b.open > 0 ? 1 : 0; q.vel = (q.vel || 0) + ((want - q.k) * 90 - (q.vel || 0) * 9) * dt; q.k = clamp(q.k + q.vel * dt, -.1, 1.25); const k = Math.max(.001, q.k), press = S.bodies.some(p => p.on === b) ? .1 : 0; q.press = ease(q.press || 0, press, 9); q.open.scale.set(k * 1.05, Math.max(.05, k * (.8 - q.press * 2)), k * 1.05); q.bud.scale.setScalar(Math.max(.001, 1.15 * (1 - q.k))); q.o.position.y = b.y - q.press + Math.sin(t * 1.3 + i) * .03; q.open.material.uniforms.uGlow.value = .5 + (b.open < 2 && b.open > 0 ? .4 * Math.sin(t * 16) : 0) + .4 * k; q.bud.material.uniforms.uGlow.value = 1.2 + .8 * Math.sin(t * 2 + i); });
    S.lilies.forEach((l, i) => { const o = v.lilies[i].o; o.position.y = ease(o.position.y, l.top + Math.sin(t * 1.2 + i * 2) * .02, 12); const b = S.bodies.find(b => b.on === l); o.rotation.z = ease(o.rotation.z, b ? (l.x - b.x) * .12 : 0, 5); });
    S.bouncers.forEach((b, i) => { const k = b.squash || 0, w = Math.sin(k * 14) * k * .34; v.bouncers[i].o.scale.set(1.08 * (1 + w * .5), 1.08 * (1 - w), 1.08 * (1 + w * .5)); });
    S.planks.forEach((p, i) => { const o = v.planks[i].o, shake = p.fall > 0 && !p.vy ? .05 : 0; o.visible = p.top > -30; o.position.set(p.x, p.top + Math.sin(t * 60 + i) * shake * .6, 0); o.rotation.z = p.vy ? p.vy * .05 * (i % 2 ? 1 : -1) : Math.sin(t * 1.1 + i) * .012; });
    { const B = S.boat, o = this.boat, q = this.sway ||= { a: 0, v: 0 }, x = Math.abs((Game.bx ?? B.x) - B.x) > 1 ? B.x : lerp(Game.bx ?? B.x, B.x, G.uTick || 0) + (Net.on ? Net.bx : 0); q.v += (-46 * q.a - 3.2 * q.v) * dt; q.a += q.v * dt; q.y = Math.sin(t * 1.5) * .035 * (B.l ? 1 : .2); q.r = B.l ? q.a + Math.sin(t * 1.05) * .009 + (S.mode === 'falls' ? -.5 * smooth(.3, 1.5, S.modeT) : 0) : -.32; q.x = x; const y = Math.abs((Game.by ?? B.y) - B.y) > 1 ? B.y : lerp(Game.by ?? B.y, B.y, G.uTick || 0); q.pitch = ease(q.pitch || 0, B.l ? B.r || 0 : 0, 16); q.r += q.pitch; o.position.set(x, y + q.y, 0); o.rotation.z = q.r; o.wheel.rotation.z -= B.v * .8 * dt; o.rotation.x = Math.sin(t * .8) * .012 + (B.l ? 0 : .25); this.furl = approach(this.furl ?? 0, B.giant || !B.sail ? 1 : 0, 1.6, dt); const T1 = o.sail.geometry.boundingBox.max.y, up = 1 - .86 * this.furl; o.sail.scale.set(1, up, 1 + .16 * Math.sin(t * 1.3) + B.v * .06); o.sail.position.y = T1 * (1 - up); o.lamp.rotation.x = o.light.rotation.x = Math.sin(t * 1.9) * .02; o.light.material.uniforms.uGlow.value = B.sail ? 2 + .3 * Math.sin(t * 9) : .15; }
    S.drift.forEach((d, i) => { const q = this.v.drift[i], o = q.o; o.visible = Math.abs(d.x - cx) < 60; if (!o.visible) return; q.k = ease(q.k, d.done ? 1 : 0, d.k === 'lamp' ? 5 : 7); const bob = Math.sin(t * 1.3 + i * 2) * .05;
      if (d.k === 'lamp') { o.position.y = LEVEL.water.y + bob; o.open.scale.setScalar(Math.max(.001, q.k * .85)); o.bud.scale.setScalar(Math.max(.001, .7 * (1 - q.k))); o.bud.material.uniforms.uGlow.value = .8 + .5 * Math.sin(t * 3 + i); o.open.material.uniforms.uGlow.value = 1.4 + .3 * Math.sin(t * 2 + i); }
      if (d.k === 'logs') { o.position.y = LEVEL.water.y - .2 + bob - q.k * 3; o.rotation.z = q.k * .7; } if (d.k === 'thorns') { o.scale.set(1, Math.max(.001, 1 - q.k), 1); for (const m of o.children) m.material.uniforms.uGlow.value = .6 + q.k * 5; } });
    const H0 = this.heart.k > .3; this.lamps.forEach((l, i) => { const on = H0 || i + 1 <= S.cp && !(l.post && S.on.dark) || S.on.home || (S.mode === 'heist' ? heistT() < 5 + l.x * .02 : !S.stolen && (l.x > -10 || !S.on.dark && l.post)) ? 1 : 0; l.lit = ease(l.lit, on, 2); if (!l.post) { l.o.rotation.z = Math.sin(t * .9 + i) * .06; l.o.scale.setScalar(1.05 + .3 * l.lit); } if (l.m) l.m.uniforms.uGlow.value = .1 + 1.6 * l.lit; });
    const H = this.heart; H.v = ease(H.v, H.k * .32, .35); H.a += H.v * dt; this.wheel[1].rotation.z = this.wheel[2].rotation.z = -H.a; this.m.wheelLamp.uniforms.uGlow.value = .04 + 1.5 * H.k;
    { const u = this.wat.material.uniforms, B = S.boat; u.uFlow.value = S.t + (G.uTick || 0) * DT; u.uBoat.value.set(this.sway.x, 0, B.l ? clamp(B.v / 7, 0, 1.2) * (B.air ? .4 : 1) : 0, 0); }
    for (const r of this.rip) r.z += dt;
  },
  // colours of the air for where the camera is, with [palette, how much] laid over them
  mood(x, y, over) {
    const { a, b, k } = this.areaAt(x), A = AREA[a], B = AREA[b], c = (n, u) => { u.copy(A[n]).lerp(B[n], k); for (const [o, q] of over) u.lerp(AREA[o][n], q); return u; }, mix = g => over.reduce((v, [o, q]) => lerp(v, g(AREA[o]), q), lerp(g(A), g(B), k)), f = n => mix(o => o[n]);
    c('top', G.uTop.value); c('hor', G.uHor.value); c('up', G.uAmbU.value); c('dn', G.uAmbD.value); c('sun', G.uSun.value).multiplyScalar(f('sunK')); G.uFog.value = f('fog'); Gfx.dens = f('dens'); G.uMoon.value = f('moon'); G.uLow.value = f('low'); G.uStars.value = f('stars'); Gfx.cover = f('cover'); G.uShade.value = f('shade'); G.uAlp.value = f('alp'); G.uSnow.value.set(f('snow'), S.run ? 12.5 : 6); G.uSunDir.value.set(-.34 + .3 * Math.sin(x * .0065), f('el'), -.62).normalize(); G.uSea.value = x > LEVEL.water.from - 14 && x < LEVEL.water.to + 14 ? LEVEL.water.y : -999;
    const v = n => [0, 1, 2].map(i => mix(o => o[n][i])), m = v('mist'); G.uMist.value.set(this.base(x) + m[0], m[1], m[2]); Gfx.lift.set(...v('lift')); Gfx.gain.set(...v('gain'));
  },
};
