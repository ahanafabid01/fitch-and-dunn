// Runs the show: loading, controls, camera, light, and the staging of each scene.
const $ = q => document.querySelector(q), Game = { state: 'load', t: 0, next: 0, acc: 0, shake: 0, dawn: 0, flash: 0, star: null, intro: 0, last: 0, used: {}, dim: 1 };
const cam = { x: 6, y: 2, d: 17, h: 0, look: V3(), init: false };
const MACHINES = ['gloom', 'husk', 'shade', 'stoker'], bossNow = () => S.foes.find(f => f.k === 'stoker' && !f.dead);
let fitch, dunn, giant, foeArt, bolts, sparks, motes, dust;

// ---- controls: two halves of a keyboard and up to four controllers. Any of them can play either thief.
const KEYS = { KeyA: ['wasd', 'l'], KeyD: ['wasd', 'r'], KeyW: ['wasd', 'j'], Space: ['wasd', 'j'], KeyS: ['wasd', 'd'], KeyF: ['wasd', 'a'], KeyE: ['wasd', 'a'], KeyG: ['wasd', 'h'], KeyR: ['wasd', 'h'], Period: ['arrows', 'h'], ShiftRight: ['arrows', 'h'], Numpad1: ['arrows', 'h'], ArrowLeft: ['arrows', 'l'], ArrowRight: ['arrows', 'r'], ArrowUp: ['arrows', 'j'], ArrowDown: ['arrows', 'd'], Slash: ['arrows', 'a'], Enter: ['arrows', 'a'], ControlRight: ['arrows', 'a'], NumpadDecimal: ['arrows', 'a'], Numpad0: ['arrows', 'a'] };
const BTN = { j: [0], a: [1, 6], h: [2, 7], s: [3], p: [9], d: [13], l: [14], r: [15], u: [12] };      // Xbox layout: A, B or LT, X or RT, Y, Menu, d-pad
const PADS = ['pad0', 'pad1', 'pad2', 'pad3'], DEV = Object.fromEntries(['wasd', 'arrows', ...PADS].map(id => [id, { down: {}, hit: {}, on: !PADS.includes(id) }]));
Object.assign(Game, { who: ['wasd', 'arrows'], device: 'wasd', cheer: [0, 0] });      // who: the device in Fitch's hands, then Dunn's
const NAMES = ['Fitch', 'Dunn'], isPad = id => /pad/.test(id), wake = () => { if (Game.state !== 'pause') Sound.start(); };
addEventListener('keydown', e => {
  if (e.target.id === 'code' && $('#online').classList.contains('on') && e.code !== 'Escape') return;      // typing a friend's code
  if (e.code === 'Escape' || (e.code === 'KeyP' && /play|pause/.test(Game.state))) { if (Game.state === 'play') pause(true); else back(); return; }
  if (e.code === 'KeyM' && !e.repeat) { Sound.vol.mute = !Sound.vol.mute; Sound.apply(); }
  const k = KEYS[e.code]; if (Game.state === 'choose' && k && !e.repeat) { if (k[1] === 'l' || k[1] === 'r') sit(k[0], k[1] === 'l' ? -1 : 1); else if (k[1] === 'j') sit(k[0], 0); }
  if (Game.state !== 'play') return; if (e.code === 'Tab') { e.preventDefault(); if (!e.repeat) swap(); return; }
  if (!k) return; e.preventDefault(); const d = DEV[k[0]]; if (!e.repeat && !d.down[k[1]]) d.hit[k[1]] = true; d.down[k[1]] = true; Game.device = k[0];
});
addEventListener('keyup', e => { const k = KEYS[e.code]; if (k) DEV[k[0]].down[k[1]] = false; });
addEventListener('blur', () => { for (const id in DEV) Object.assign(DEV[id], { down: {}, hit: {} }); if (Game.state === 'play' && !Net.on) pause(true); });      // with a friend far away, only a hidden window pauses
function readPads() {
  const found = navigator.getGamepads ? navigator.getGamepads() : [];
  PADS.forEach((id, n) => {
    const q = found[n], d = DEV[id], on = !!q && q.connected && q.buttons.length > 9, was = d.down, now = {};
    if (on !== d.on) { d.on = on; d.down = {}; plugged(id, on); } if (!on || !document.hasFocus()) return;
    for (const k in BTN) now[k] = BTN[k].some(b => q.buttons[b] && q.buttons[b].pressed); const [x, y] = q.axes, z = k => was[k] ? .3 : .45;
    now.l ||= x < -z('l'); now.r ||= x > z('r'); now.up = now.u || y < -.6; now.dn = now.d || y > .6; d.down = now;
    for (const k in now) if (now[k] && !was[k]) { wake(); if (Game.state !== 'play') menu(id, k); else { Game.device = id; if (k === 'p') pause(true); else if (k === 's') swap(); else d.hit[k] = true; } }
  });
}
function plugged(id, on) {
  const i = Game.who.indexOf(id), mine = S.solo || Net.on ? Game.device === id : i >= 0; if (on) $('#lost').textContent = '';
  if (Game.state === 'choose') { if (!on && i >= 0) Game.who[i] = null; seats(); }
  else if (!on && mine && /play|pause/.test(Game.state)) { pause(true); $('#lost').textContent = `${S.solo || Net.on ? 'Your' : NAMES[i] + '\u2019s'} controller disconnected. Turn it back on, or leave to the title and choose again.`; }
}
function inputs(first) {
  const all = Object.keys(DEV), one = ids => { const on = (w, k) => ids.some(id => DEV[id] && DEV[id][w][k]); return { x: on('down', 'r') - on('down', 'l'), jump: first && on('hit', 'j'), held: on('down', 'j'), act: first && on('hit', 'a'), hit: first && on('hit', 'h') }; }, none = { x: 0 };
  if (first && S.solo && all.some(id => DEV[id].hit.d)) call();
  if (Net.on) { const p = one(all); if (first) for (const id of all) DEV[id].hit = {}; return p; }
  const out = S.cradle ? [none, one(all)] : S.solo ? S.lead ? [none, one(all)] : [one(all), none] : Game.who.map(id => one([id])); if (first) for (const id of all) DEV[id].hit = {}; return out;
}

// ---- loading
async function boot() {
  const say = t => $('#load').textContent = t;
  try {
    Gfx.init($('#c')); const L = new THREE.GLTFLoader(), models = {};
    for (const n of ['world', 'river', 'heroes', 'creatures', 'boss']) { const s = atob(MODELS[n]), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); MODELS[n] = null; models[n] = await new Promise((ok, no) => L.parse(a.buffer, '', ok, no)); models[n].scene.updateMatrixWorld(true); }
    reset(false); await new Promise(r => setTimeout(r)); World.init(models); World.heart.k = 0;
    fitch = new Hero('fitch', models.heroes); dunn = new Hero('dunn', models.heroes); giant = new Giant(models.creatures); foeArt = { gloom: [], husk: [], shade: [], stoker: [], make: k => { const f = k === 'stoker' ? new Stoker(models.boss) : new Foe(models.creatures, k); foeArt[k].push(f); return f; } }; foeArt.make('stoker'); for (const [k, n] of [['gloom', 8], ['shade', 5], ['husk', 3]]) for (let i = 0; i < n; i++) foeArt.make(k); { const g = new THREE.IcosahedronGeometry(.17, 1); g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => [1, .4, .15, 1]).flat(), 4)); foeArt.bolt = g; foeArt.glow = paint('flesh', { glow: 2 }); World.geo.rock_a.computeBoundingSphere(); foeArt.rock = .62 / World.geo.rock_a.boundingSphere.radius; bolts = Array.from({ length: 10 }, () => { const m = new THREE.Mesh(g, foeArt.glow); m.visible = false; Gfx.scene.add(m); return m; }); } sparks = new Sparks(900); Gfx.scene.add(sparks.o); lights3d();
    air(); title(); ringAt(0, -99, SPARK.gold, 1); Gfx.warm(); $('#load').className = 'gone'; requestAnimationFrame(frame);
  } catch (e) { console.error(e); say('This browser could not start the 3D view. Please try a current Chrome, Edge or Firefox.'); }
}
function lights3d() {   // loose coins
  const g = new THREE.CylinderGeometry(.17, .17, .05, 22).rotateX(Math.PI / 2); g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => [1, .62, .16, .32]).flat(), 4)); motes = S.lights.map(() => { const m = new THREE.Mesh(g, World.m.flesh); Gfx.scene.add(m); return m; }); plasma(0);
}
function air() {         // pollen, embers and mist drifting everywhere: one draw call, no work per frame
  const n = 420, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, Math.random), 3)); dust = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: G.uTime, uCam: G.uCam, uH: { value: 900 }, uC: { value: COL('#9ff0df') }, uRush: { value: 0 } },
    vertexShader: 'varying float vA; uniform float uTime,uH,uRush; uniform vec3 uCam; void main(){ vec3 q=position; vec3 b=vec3(44.,22.,26.); vec3 p=q*b+vec3(uTime*(.25+q.y*.5)+uRush,sin(uTime*.5+q.x*40.)*.8+uTime*.12*(q.z-.3),cos(uTime*.4+q.y*30.)); vec3 o=vec3(uCam.x-22.,uCam.y-12.,-16.); p=o+mod(p-o,b); vA=.5+.5*sin(uTime*(1.+q.z*2.)+q.x*60.); vec4 m=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=uH*(.035+.06*q.y*q.y)/-m.z; }',
    fragmentShader: 'precision mediump float; varying float vA; uniform vec3 uC; void main(){ float a=max(0.,1.-length(gl_PointCoord-.5)*2.); gl_FragColor=vec4(uC*a*a*vA*.7,1.); }' })); dust.frustumCulled = false; dust.renderOrder = 8; Gfx.scene.add(dust);
}

// ---- menus
const save = () => Net.on && !Net.host || skip() || localStorage.setItem('hb-save', JSON.stringify({ v: 2, cp: S.cp, solo: S.solo, got: S.lights.map(l => +l.got) })), saved = () => { try { const s = JSON.parse(localStorage.getItem('hb-save')); if (s && !s.v) { if (s.cp > 21) s.cp += 4; s.got.splice(LEVEL.motes.findIndex(m => m[0] === 248), 0, 0, 0, 0, 0, 0, 0); } return s; } catch { return null; } };      // journeys saved before the river was there
const skip = solo => { const x = { '#boss': 99.5, '#river': 230.5 }[location.hash]; return x && { cp: LEVEL.checkpoints.indexOf(x), got: [], solo }; };      // index.html#boss starts at the Stoker, #river at the boat; neither touches the saved journey
const items = () => [...document.querySelectorAll('.screen.on button:not([hidden], [disabled], .chip), .screen.on input:not([hidden])')].filter(e => e.offsetParent !== null || e.getClientRects().length), back = () => { const b = $('.screen.on .back'); if (b) b.click(); };
function screen(id) { document.querySelectorAll('.screen').forEach(e => e.classList.toggle('on', e.id === id)); document.body.classList.toggle('playing', !id); const b = id && items()[0]; if (b) b.focus({ preventScroll: true }); else if (document.activeElement) document.activeElement.blur(); }
function fresh() { Object.assign(Game, { dawn: 0, star: null, intro: 0, flash: 0, dim: 1, pass: 0, gone: 0, vein: 0, bloom: 0, sit: 0, end: 0, black: 0, hold: 0 }); World.heart.k = 0; giant.hide(); giant.lit = 0; giant.floor = null; giant.yawTo = undefined; for (const l of giant.locks) l.visible = false; cam.init = false; for (const p of sparks.p) p.life = 0; for (const k of MACHINES) for (const f of foeArt[k]) f.drop(); for (const w of World.walls) w.k = 0; if (S.mode === 'heist') { giant.show(1, -5.6, 1); giant.play('rest', 0); giant.crouch = giant.crouchTo = 6.1; giant.yaw = giant.yawTo = .75; giant.lit = 1; } }
// a controller in the menus: stick or d-pad moves, A chooses, B goes back
function menu(id, k) {
  const all = items(), el = document.activeElement, i = all.indexOf(el), side = k === 'l' ? -1 : k === 'r' ? 1 : 0;
  if (Game.state === 'choose' && !$('#controls').classList.contains('on')) { const at = Net.on ? Net.me : Game.who.indexOf(id); if (side) return sit(id, side); if (Net.on && k === 'a') return; if (k === 'j' && at < 0) return sit(id, 0); if (k === 'a' && at >= 0) return sit(id, at ? -1 : 1); if ((k === 'j' || k === 'p') && at >= 0 && !$('#start').disabled) return $('#start').click(); if (k !== 'a') return; }
  if (k === 'up' || k === 'dn') { if (all.length) { all[i < 0 ? 0 : (i + (k === 'dn' ? 1 : all.length - 1)) % all.length].focus(); Sound.play('ui'); } }
  else if (side && el && el.type === 'range') { side > 0 ? el.stepUp(2) : el.stepDown(2); el.oninput(); }
  else if (k === 'j') { if (i >= 0 && el.click) el.click(); else if (all[0]) all[0].focus(); }
  else if (k === 'a' || (k === 'p' && Game.state === 'pause')) back();
}

// ---- who plays whom: every device starts in the middle and steps left to Fitch or right to Dunn
const ACTS = [{ m: 'move', j: 'jump, hold to glide', h: 'umbrella strike', a: 'light pulse' }, { m: 'move', j: 'jump', h: 'punch', a: 'lift, throw, slam' }];
const CAPS = { wasd: { m: 'A D', j: 'W', a: 'F', h: 'G' }, arrows: { m: '◄ ►', j: '▲', a: '/', h: '.' }, alone: { m: '◄ ►', j: '▲', a: 'F', h: 'G', t: 'Tab', d: '▼' }, pad: { m: '◄ ►', j: 'A', a: 'B', h: 'X', t: 'Y', d: '▼' } };
const cap = (id, k) => { const c = CAPS[isPad(id) ? 'pad' : id][k]; return isPad(id) && /[ABXY]/.test(c) ? `<b class="x ${c}">${c}</b>` : `<b>${c}</b>`; };
const chip = id => `<button class="chip" data-id="${id}">${isPad(id) ? `<svg viewBox="100 80 440 250"><use href="#pad"/></svg>Controller ${+id[3] + 1}` : `Keyboard <b>${id === 'wasd' ? 'W A S D' : '◄ ▲ ▼ ►'}</b>`}</button>`;
function choose(cont) { Object.assign(Game, { cont, black: 1 }); if (!Game.chosen && !Net.on) Game.who = [null, null]; reset(false); fresh(); S.mode = 'play'; giant.hide(); S.foes = []; for (const b of S.bodies) b.inv = 0; Object.assign(Game, { state: 'choose', pass: 2, black: 1 }); if (!Net.on) Game.who = Game.who.map(id => id && DEV[id] && DEV[id].on ? id : null); $('#cont').hidden = !(Net.on && Net.host && saved() && !saved().solo && saved().cp > 0); screen('choose'); seats(); }
function sit(id, side) {
  if (DEV[id]) Game.device = id; if (Net.on) { if (side && (side > 0 ? 1 : 0) !== Net.me) Net.swap(); else seats(); return; }      // online there are two seats and two people: stepping over trades them
  const w = Game.who, at = w.indexOf(id), to = side ? (at < 0 ? (side < 0 ? 0 : 1) : (at === 0) === (side < 0) ? at : -1) : at < 0 ? w.indexOf(null) : at; if (to === at) return;
  if (to < 0 && at < 0 || to >= 0 && w[to]) { const c = $(`[data-id=${id}]`); c && c.animate([{ translate: 0 }, { translate: `${side * 12}px` }, { translate: 0 }], 180); return; }      // taken
  if (at >= 0) w[at] = null; if (to >= 0) { w[to] = id; Game.cheer[to] = Game.t + .6; Sound.play(to ? 'swing' : 'pulse', to ? .4 : -.4, { n: 2 }); } else Sound.play('ui'); seats();
}
function seats() {
  if (Net.on) {
    Game.who.forEach((r, i) => { const me = i === Net.me, d = isPad(Game.device) ? Game.device : 'alone'; $('#s' + i).innerHTML = `<p class="free">${me ? 'You' : 'Your friend'}</p>` + (me ? '<dl>' + ['m', 'j', 'h', 'a'].map(k => `<dt>${cap(d, k)}</dt><dd>${ACTS[i][k]}</dd>`).join('') + '</dl>' : ''); $('#n' + i).classList.toggle('on', me); });
    $('#sm').innerHTML = '<button id="trade">Swap thieves</button>'; $('#trade').onclick = () => Net.swap(); $('#plug').hidden = true; $('#start').disabled = false; $('#start').focus({ preventScroll: true }); return;
  }
  const w = Game.who, rest = Object.keys(DEV).filter(id => DEV[id].on && !w.includes(id)), full = !!(w[0] && w[1]);
  w.forEach((id, i) => { $('#s' + i).innerHTML = id ? chip(id) + '<dl>' + ['m', 'j', 'h', 'a'].map(k => `<dt>${cap(id, k)}</dt><dd>${ACTS[i][k]}</dd>`).join('') + '</dl>' : `<p class="free">${i ? 'Press right ►' : '◄ Press left'}</p>`; $('#n' + i).classList.toggle('on', !!id); });
  $('#sm').innerHTML = rest.map(chip).join(''); $('#plug').hidden = PADS.some(id => DEV[id].on);
  const b = $('#start'); b.disabled = !full; if (full) b.focus({ preventScroll: true });
}
$('#choose').addEventListener('click', e => { const c = e.target.closest('.chip'); if (c) { const id = c.dataset.id, at = Game.who.indexOf(id); sit(id, at < 0 ? 0 : at ? -1 : 1); } });
function title() { Net.leave(); if (Game.who.includes('host')) { Game.who = [null, null]; Game.chosen = false; } reset(false); fresh(); Game.state = 'title'; const s = saved(); $('#go').hidden = !(s && s.cp > 0); Sound.theme('title'); screen('title'); }
function begin(solo, cont) {
  Sound.start(); Sound.wakeUp(); Sound.play('ui'); const s = cont === true ? saved() : cont, cut = Game.state === 'choose'; reset(s ? s.solo : solo, s ? s.cp : 0); fresh(); S.kill = Math.floor(Math.random() * 4); if (cut) { Game.black = 1; Game.chosen = !Net.on; } if (s) { S.lights.forEach((l, i) => l.got = !!s.got[i]); S.motes = S.lights.filter(l => l.got).length; }
  Game.state = 'play'; Game.used = s ? { move: 9, jump: 9 } : {}; Game.idle = 0; screen(null); if (!s && !cut) { cam.keep = true; }
}
function pause(on, told) { if (!on && Net.gone) return; if (Net.on && !told && Game.state === (on ? 'play' : 'pause')) Net.tell({ p: +!!on }); if (on && Game.state === 'play') { Game.state = 'pause'; Sound.sleep(); $('#lost').textContent = ''; $('#swap').hidden = S.solo; screen('pause'); } else if (!on && Game.state === 'pause') { Game.state = 'play'; Sound.wakeUp(); screen(null); Game.last = performance.now(); } }
$('#one').onclick = () => begin(true, skip(true)); $('#two').onclick = () => choose(skip(false)); $('#go').onclick = () => saved().solo ? begin(true, true) : choose(true); $('#start').onclick = () => Net.on ? Net.start() : begin(false, Game.cont); $('#leave').onclick = $('#alone').onclick = () => title(); $('#swap').onclick = () => { Net.on ? Net.swap() : Game.who.reverse(); pause(false); };
for (const b of document.querySelectorAll('.wide')) b.onclick = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {});
for (const b of document.querySelectorAll('.how')) b.onclick = () => { Game.from = b.closest('.screen').id; screen('controls'); }; $('#known').onclick = () => screen(Game.from);
 $('#resume').onclick = () => pause(false); $('#retry').onclick = () => { if (Net.gone) return; pause(false); if (Net.on) Net.retry(); else if (S.mode === 'play') retry(); }; $('#quit').onclick = () => { Sound.wakeUp(); title(); }; $('#again').onclick = () => title();
for (const k of ['music', 'sfx']) { const e = $('#v' + k); e.value = Sound.vol[k]; e.oninput = () => { Sound.vol[k] = +e.value; Sound.apply(); }; }
document.addEventListener('keydown', e => { if (/play|choose/.test(Game.state) || !/Arrow(Up|Down)/.test(e.code)) return; e.preventDefault(); menu('arrows', e.code === 'ArrowDown' ? 'dn' : 'up'); });

// ---- what the world does when something happens
const pan = x => (x - cam.x) / 16, quake = k => { Game.shake = Math.min(1, Game.shake + k); };
const FXV = {
  jump: e => sparks.burst(e.x, e.y + .1, 0, 5, { c: SPARK.dust, v: 1.2, up: .4, life: .5, size: .22 }),
  land: e => { sparks.burst(e.x, e.y + .08, .2, e.who === 'dunn' ? 16 : 6, { c: SPARK.dust, v: e.who === 'dunn' ? 3 : 1.6, up: .5, life: .7, size: .3 }); if (e.who === 'dunn') quake(.05 + Math.min(.2, e.hard * .012)); World.ripple(e.x, 0, .5); },
  pulse: e => { Game.pulse = { x: e.x, y: e.y, t: 0 }; sparks.burst(e.x, e.y, 0, 46, { c: SPARK.warm, v: 9, drag: 3.2, life: .9, size: .16 }); sparks.burst(e.x, e.y, 0, 16, { c: SPARK.teal, v: 5, drag: 2, life: 1.4, size: .1, wob: .8 }); },
  bloom: e => sparks.burst(e.x, e.y + .4, 0, 26, { c: SPARK.pink, v: 3, up: 1, g: 1.2, life: 1.6, size: .13, wob: .7 }), bowl: e => { sparks.burst(e.x, e.y, -1.5, 40, { c: SPARK.gold, v: 4, up: 2, life: 1.6, size: .14 }); quake(.12); },
  stun: e => sparks.burst(e.x, e.y + .5, 0, 18, { c: SPARK.ice, v: 4, life: .6, size: .1 }),
  dash: e => sparks.burst(e.x, e.y, 0, 14, { c: SPARK.warm, v: 2.4, bx: -e.dir * 5, drag: 3, life: .4, size: .13 }), swing: e => { if (e.n === 2) sparks.burst(e.x, e.y, 0, 8, { c: SPARK.dust, v: 2, up: 4, life: .4, size: .3 }); }, hurl: e => { quake(.2); sparks.burst(e.x, e.y, 0, 26, { c: SPARK.gold, v: 4, bx: -e.dir * 4, life: .7, size: .15 }); },
  hit: e => { const k = e.duo ? 2 : 1, c = e.by === 'dunn' ? SPARK.pale : SPARK.warm; Game.hold = e.heavy ? .1 : e.duo ? .075 : .045; quake(e.heavy ? .42 : .2 * k); ringAt(e.x, e.y, c, e.heavy || e.duo ? 1.7 : 1); sparks.burst(e.x, e.y, .4, 16 * k, { c, v: 7 * k ** .4, bx: e.dir * 4, drag: 3, life: .4, size: .13 }); sparks.burst(e.x, e.y, .3, 9 * k, { c: SPARK.gold, v: 6, bx: e.dir * 3, up: 2, g: 16, life: .8, size: .06 }); },
  clink: e => { sparks.burst(e.x, e.y, .6, 12, { c: SPARK.ice, v: 5, g: 10, life: .4, size: .07 }); Game.hold = .03; }, chip: e => { Game.hold = .08; quake(.4); ringAt(e.x, e.y, SPARK.ice, 1.2); sparks.burst(e.x, e.y, .5, 22, { c: SPARK.gold, v: 7, up: 2, g: 14, life: .8, size: .08 }); }, shatter: e => { Game.hold = .16; Game.flash = .2; quake(.7); ringAt(e.x, e.y, SPARK.red, 2.6); sparks.burst(e.x, e.y, .3, 60, { c: SPARK.red, v: 9, drag: 2, life: 1, size: .15 }); }, regrow: e => sparks.burst(e.x, e.y, .4, 14, { c: SPARK.ice, v: 3, life: .5, size: .1 }),
foedead: e => { if (e.kind === 'stoker') return wreck(e.x, e.y); const k = e.kind === 'husk' ? 2 : 1; Game.hold = .07 * k; quake(.25 * k); ringAt(e.x, e.y, SPARK.gold, 1.2 * k); sparks.burst(e.x, e.y, 0, 14 * k, { c: SPARK.gold, v: 8, drag: 2, life: .5, size: .14 }); },
  sail: e => { quake(.2); sparks.burst(e.x + 4.2, e.y + 2.2, 0, 40, { c: SPARK.gold, v: 4, up: 1, life: 1.5, size: .13 }); Sound.warm('torrent'); }, lampon: e => { ringAt(e.x, e.y - .6, SPARK.gold, 1.8); sparks.burst(e.x, e.y - .7, -2, 44, { c: SPARK.pink, v: 4, up: 3, life: 1.7, size: .14, wob: .8 }); }, burn: e => { quake(.3); Game.flash = .15; for (let i = 0; i < 90; i++) sparks.add(e.x + Math.random(), e.y - 1.4 + Math.random() * 5, (Math.random() - .5) * 4, { c: i % 3 ? SPARK.red : SPARK.gold, vx: (Math.random() - .5) * 4, vy: 2 + Math.random() * 4, life: 1.3, size: .22 }); },
  logs: e => { Game.hold = .1; quake(.7); splash(e.x, 1.6); scrap(e.x, e.y + .3, 6); sparks.burst(e.x, e.y, .2, 60, { c: SPARK.dust, v: 9, up: 4, g: 12, life: 1, size: .35 }); sparks.burst(e.x, e.y, .2, 24, { c: SPARK.warm, v: 7, up: 4, g: 14, life: .9, size: .1 }); }, bump: () => { quake(.45); World.sway.v -= .5; },
  river: e => { if (e.a === 'rise') { quake(.8); splash(e.x + 3, 3, -11); } }, rslam: e => { quake(1); Game.hold = .07; World.sway.v -= (e.x - S.boat.x) * .34; ringAt(e.x, e.y + .2, SPARK.red, 2.6); sparks.burst(e.x, e.y + .1, .3, 50, { c: SPARK.dust, v: 9, up: 2, drag: 2, life: .9, size: .45 }); splash(e.x, 1.4, 2.2); }, rrake: () => quake(.35), rshot: e => { quake(.6); Game.flash = .25; World.sway.v -= (e.x - S.boat.x) * .12; for (const [c, r] of [[SPARK.pale, 1], [SPARK.ice, 1.9], [VIOLET, 2.7]]) ringAt(e.x, e.y + .4, c, r); sparks.burst(e.x, e.y + .3, .3, 60, { c: SPARK.ice, v: 9, up: 2, drag: 2.4, life: .8, size: .17 }); sparks.burst(e.x, e.y + .3, .3, 34, { c: VIOLET, v: 6, up: 2, life: 1, size: .2 }); },
  rthrow: e => { quake(.2); splash(e.x + 1, 1, -4); }, eyehit: e => { Game.hold = .1; quake(.6); const p = giant.eye; ringAt(p.x, p.y, SPARK.pale, 2.6); sparks.burst(p.x, p.y, p.z + 1, 70, { c: SPARK.gold, v: 10, drag: 1.8, life: 1, size: .24 }); }, sting: e => { Game.hold = .09; quake(.5); ringAt(e.x, e.y, SPARK.pale, 1.7); sparks.burst(e.x, e.y, .4, 40, { c: SPARK.gold, v: 8, up: 3, g: 12, life: .8, size: .13 }); },
  held: e => { quake(1); Game.flash = .15; World.sway.v += 1.2; splash(e.x, 2, 1); }, wrench: e => { quake(.6); World.sway.v += .8; ringAt(e.x, e.y + .3, SPARK.red, 1.8); }, falls: () => quake(.5), wreck: e => { Game.hold = .12; quake(1); Game.flash = .3; splash(e.x, 3); splash(e.x + 2, 2); scrap(e.x, e.y + 1, 20); sparks.burst(e.x, e.y + .5, .3, 90, { c: SPARK.dust, v: 11, up: 5, g: 10, life: 1.4, size: .5 }); }, howl: () => { quake(.5); Sound.play('cry', -.4, { v: .8 }); },
  shock: e => { quake(.7); ringAt(e.x, e.y + .3, SPARK.red, 2.2); sparks.burst(e.x, e.y + .1, .2, 40, { c: SPARK.dust, v: 8, up: 2, drag: 2.4, life: .9, size: .45 }); }, spit: e => sparks.burst(e.x, e.y, .2, 12, { c: SPARK.red, v: 3, life: .4, size: .12 }), fizz: e => sparks.burst(e.x, e.y, .1, 10, { c: SPARK.red, v: 3, life: .35, size: .1 }), parry: e => { Game.hold = .09; quake(.3); ringAt(e.x, e.y, SPARK.pale, 1.6); sparks.burst(e.x, e.y, .3, 24, { c: SPARK.pale, v: 7, life: .5, size: .1 }); }, rise: () => quake(.12),
  boss: () => Sound.warm('stoker'), bland: e => { quake(1); Game.hold = .07; ringAt(e.x, e.y + .3, SPARK.red, 3.4); sparks.burst(e.x, e.y + .1, .4, 90, { c: SPARK.dust, v: 11, up: 2, drag: 2.2, life: 1.3, size: .6 }); sparks.burst(e.x, e.y + .2, .3, 40, { c: SPARK.gold, v: 9, up: 4, g: 14, life: .9, size: .09 });  },
  broar: e => { quake(.9); for (const r of [2, 4, 6.5]) ringAt(e.x, e.y - .6, SPARK.red, r); }, pound: e => { quake(.95); Game.hold = .06; ringAt(e.x, e.y + .3, SPARK.gold, 2.8); sparks.burst(e.x, e.y + .1, .3, 60, { c: SPARK.dust, v: 9, up: 2, drag: 2.2, life: 1, size: .5 }); sparks.burst(e.x, e.y + .1, .2, 30, { c: SPARK.red, v: 8, up: 5, g: 14, life: .8, size: .1 }); },
  bsweep: e => { quake(.35); sparks.burst(e.x, e.y - .7, 1.5, 26, { c: SPARK.dust, v: 4, bx: e.dir * 7, life: .5, size: .4 }); }, flame: () => { quake(.4); Game.flash = .12; }, coal: e => { quake(.12); sparks.burst(e.x, e.y, 0, 14, { c: SPARK.gold, v: 4, up: 3, life: .5, size: .16 }); }, coalhit: e => { quake(.2); ringAt(e.x, e.y + .3, SPARK.red, 1.3); sparks.burst(e.x, e.y + .2, .2, 26, { c: SPARK.red, v: 5, up: 3, g: 9, life: .7, size: .15 }); },
  bleap: e => { quake(.5); sparks.burst(e.x, e.y + .1, .5, 40, { c: SPARK.dust, v: 7, drag: 2, life: 1, size: .5 }); }, choke: e => { Game.hold = .16; Game.flash = .35; quake(.8); ringAt(e.x, e.y, SPARK.pale, 3); sparks.burst(e.x, e.y, .3, 70, { c: SPARK.gold, v: 10, drag: 2, life: .9, size: .2 }); sparks.burst(e.x, e.y, .3, 30, { c: SPARK.ice, v: 6, life: .8, size: .12 }); },
  tier: e => { Game.hold = .2; Game.flash = .4; quake(1); ringAt(e.x, e.y, SPARK.red, 5); sparks.burst(e.x, e.y, .4, 120, { c: SPARK.red, v: 12, drag: 1.8, life: 1.3, size: .2 }); if (e.n === 2) Sound.warm('inferno'); }, last: e => { Game.hold = .25; Game.flash = .5; quake(1); ringAt(e.x, e.y, SPARK.pale, 4.4); sparks.burst(e.x, e.y, .4, 90, { c: SPARK.gold, v: 9, drag: 1.6, life: 1.5, size: .18 }); },
  dying: e => { Game.hold = .35; Game.flash = .8; quake(1); for (const r of [2, 4, 7]) ringAt(e.x, e.y, SPARK.pale, r); sparks.burst(e.x, e.y, .3, 140, { c: SPARK.gold, v: 13, drag: 1.6, life: 1.5, size: .2 }); },
  hurt: e => { Game.hold = .09; quake(.5); Game.ouch = 1; sparks.burst(e.x, e.y, .3, 24, { c: SPARK.red, v: 6, drag: 2, life: .5, size: .12 }); }, heal: e => { if (e.x0 === undefined) return void sparks.burst(e.x, e.y, .3, 16, { c: SPARK.warm, v: 2, up: 1.5, life: .9, size: .11 }); const b = S[e.who]; for (let i = 0; i < 9; i++) sparks.add(e.x0, e.y0, .2, { c: SPARK.warm, life: .9 + i * .05, size: .17, vx: (Math.random() - .5) * 5, vy: Math.random() * 5, to: k => k < .3 ? V3(e.x0, e.y0 + 1.4, 0) : V3(b.x, b.y + b.h * .6, 0) }); },
  fight: () => { quake(.45); Game.flash = .1; }, cleared: e => { quake(.4); Game.flash = .25; const F = LEVEL.fights[e.i]; for (const x of [F.from, F.to]) sparks.burst(x, groundAt(x) + 2, 0, 50, { c: SPARK.gold, v: 5, ry: 4, g: 5, life: 1.2, size: .13 }); save(); },
  snatch: e => { quake(.5); Game.flash = .35; const c = heartAt(); sparks.burst(c.x, c.y, c.z + .6, 70, { c: SPARK.gold, v: 7, up: 2, g: 9, life: 1.2, size: .13 }); }, dark: () => quake(.35), waken: () => { quake(.7); },
  dump: e => { for (let i = 0; i < 26 + S.motes; i++) toss(e.x - .3, e.y + .3); },
  slam: e => { sparks.burst(e.x, e.y + .1, .3, 34, { c: SPARK.dust, v: 6, up: 1.4, drag: 2.4, life: .9, size: .42 }); sparks.burst(e.x, e.y + .1, 0, 10, { c: SPARK.gold, v: 6, up: 3, g: 12, life: .7, size: .07 }); quake(.38); Game.hold = .045; World.ripple(e.x, 0, .9); },
  crack: e => { rubble(e.x, e.y); quake(.7); sparks.burst(e.x, e.y, 0, 60, { c: SPARK.dust, v: 7, up: 1, drag: 1.6, r: 2, life: 1.6, size: .7 }); }, throw: e => sparks.burst(e.x, e.y, 0, 22, { c: SPARK.warm, v: 2.4, up: 4, life: .8, size: .12 }),
  mote: e => { sparks.burst(e.x, e.y, 0, 20, { c: SPARK.gold, v: 3, life: .9, size: .12 }); for (let i = 0; i < 5; i++) sparks.add(e.x, e.y, 0, { c: SPARK.warm, life: 1 + i * .1, size: .16, to: () => wpos(fitch.b.chest) }); },
  bounce: e => { sparks.burst(e.x, e.y + .8, 0, 26, { c: SPARK.gold, v: 4, up: 3, g: 5, life: 1, size: .12 }); }, thud: () => quake(.2), snap: e => sparks.burst(e.x, e.y, 0, 9, { c: SPARK.dust, v: 2, g: 8, life: .8, size: .2 }), button: e => sparks.burst(e.x, e.y + .1, 0, 14, { c: SPARK.ice, v: 2.4, up: 1, life: .7, size: .1 }), gate: () => quake(.15), twin: () => quake(.3),
  lost: e => { const w = LIGHT(e.who); dying[e.who] = { how: e.how === 'peck' ? e.by : e.how, t: 0, grab: .26, x: e.x, y: e.y, dir: S[e.who].face, by: S.boss && S.boss.state === 'down' ? 'fist' : '' }; if (e.how === 'peck') return; if (e.how === 'felled') { Game.hold = .2; Game.flash = .15; ringAt(e.x, e.y + .8, SPARK.red, 2.2); sparks.burst(e.x, e.y + .8, .3, 40, { c: SPARK.red, v: 8, drag: 2, life: .7, size: .13 }); return quake(.7); }
    if (e.how === 'fell') { quake(.3); } if (e.how === 'splash') { sparks.burst(e.x, LEVEL.water.y, 0, 50, { c: SPARK.ice, v: 3, up: 6, g: 14, life: .9, size: .14 }); World.ripple(e.x, 0, 2); } const m = S[e.who === 'fitch' ? 'dunn' : 'fitch']; for (let i = 0; i < 16; i++) sparks.add(e.x, e.y + .8, 0, { vx: (Math.random() - .5) * 7, vy: Math.random() * 7, c: w, life: 1.4, size: .2, to: k => k > .25 ? V3(m.x, m.y + 1, 0) : V3(e.x, e.y + 3, 0) }); },
  back: e => { dying[e.who] = null; sparks.burst(e.x, e.y + .8, 0, 34, { c: e.who === 'fitch' ? SPARK.warm : SPARK.leaf, v: 3, life: 1, size: .15 }); }, return: () => { dying.fitch = dying.dunn = null; giant.hide(); giant.grab = 0; Game.black = 1; cam.init = false; }, checkpoint: () => { save(); const l = World.lamps[S.cp - 1]; if (l) sparks.burst(l.x, l.y, -1.7, 24, { c: SPARK.gold, v: 1.6, life: 1.6, size: .12, wob: .6 }); },
  caught: e => { quake(.5); Game.flash = .3; dying.fitch = { how: e.by, t: 0, grab: .5, x: e.x, y: e.y, dir: S.fitch.face }; }, mark: e => { Game.mark = { x: e.x, y: e.y, t: 0 }; }, pin: e => { quake(.8); sparks.burst(e.x, e.y + .5, 0, 60, { c: SPARK.gold, v: 7, up: 2, g: 8, life: 1.1, size: .13 }); },
  peck: e => { quake(.75); sparks.burst(e.x, e.y + .1, 0, 70, { c: SPARK.dust, v: 9, up: 3, drag: 2, life: 1.1, size: .5 }); sparks.burst(e.x, e.y + .1, 0, 20, { c: SPARK.gold, v: 7, up: 4, g: 14, life: .8, size: .08 }); Game.mark = null; Game.peck = { x: e.x, y: e.y, t: .5 }; },
  lock: e => { quake(.6); Game.flash = .35; Game.hold = .12; giant.locks[e.left].visible = false; sparks.burst(e.x, e.y, 0, 90, { c: SPARK.gold, v: 9, drag: 1.5, life: 1.6, size: .18 }); sparks.burst(e.x, e.y, 0, 30, { c: SPARK.ice, v: 6, g: 9, life: 1.2, size: .1 }); }, cry: () => { quake(.5); giant.play('cry', .3, 1, true); Game.cry = 2.8; },
  hunt: () => { giant.show(S.hunt.x - 3, -3.8); giant.play('cry', .2, 1, true); Game.cry = 2; quake(.6); Sound.play('cry', -.5); }, eye: () => { giant.show(S.fitch.x - 26, -15, 1, 1.05); }, eyeend: () => { giant.goal = giant.x + 120; giant.speed = 9; Game.gone = 9; Game.cry = 2; giant.play('cry', .4, 1, true); Sound.play('cry', .4, { v: .5 }); },
  crash: e => { quake(1); Game.flash = .3; sparks.burst(e.x, e.y + .2, 0, 90, { c: SPARK.dust, v: 8, up: 2, drag: 2, life: 1.8, size: .6 }); }, rekindled: e => { Game.flash = .7; quake(.3); sparks.burst(e.x, e.y + .3, 0, 140, { c: SPARK.warm, v: 9, drag: 1.4, life: 2.2, size: .17, wob: .6 }); },
  restore: () => { quake(.5); const N = S.fitch; for (let i = 0; i < 90; i++) sparks.add(N.x, N.y + .6, 0, { c: i % 3 ? SPARK.gold : SPARK.warm, life: 1.1 + i * .012, size: .2, vx: (Math.random() - .5) * 9, vy: Math.random() * 7, to: k => k < .25 ? V3(N.x, N.y + 2, 1) : heartAt() }); }, wheel: () => { Game.flash = .3; quake(.8); }, bow: () => { giant.play('bow', .6, 1, true); }, end: () => { Game.state = 'end'; $('#found').textContent = S.motes === S.lights.length ? `All ${S.motes} coins left behind` : S.motes ? `${S.motes} of ${S.lights.length} coins left behind` : 'Not a coin richer'; if (!Net.on || Net.host) localStorage.removeItem('hb-save'); screen('end'); },
};
function splash(x, k = 1, z = 1.4) { const W = landAt(x) < -90 ? LEVEL.water.y : landAt(x); World.ripple(x, z, 1.6 * k); for (let i = 0; i < 30 * k; i++) sparks.add(x + (Math.random() - .5) * 2.4 * k, W + .1, z + (Math.random() - .5) * 1.6, { c: SPARK.ice, vx: (Math.random() - .5) * 5 * k, vy: (3 + Math.random() * 7) * k ** .5, g: 14, life: 1, size: .1 + Math.random() * .16 }); }
// the furnace goes: light, then iron raining down
function wreck(x, y) {
  const a = foeArt.stoker[0]; Game.hold = .3; Game.flash = 1; quake(1); for (const [c, r] of [[SPARK.pale, 3], [SPARK.gold, 6], [SPARK.red, 9]]) ringAt(x, y, c, r); scrap(x, y, 34); for (const q of a.plates) if (q.n % 2) { q.p.visible = true; plateOff(q.p, { dir: Math.random() < .5 ? 1 : -1 }); }
  sparks.burst(x, y, .6, 200, { c: SPARK.gold, v: 15, drag: 1.5, life: 1.8, size: .24 }); sparks.burst(x, y, .6, 120, { c: SPARK.red, v: 9, up: 3, drag: 1.2, life: 2, size: .3 }); sparks.burst(x, y, .5, 70, { c: SPARK.dust, v: 8, up: 2, drag: 1.4, life: 2.4, size: 1 });
}
const USED = { slam: 'slam', pulse: 'pulse', throw: 'throw', swing: 'swing', dash: 'dash', hurl: 'hurl', chip: 'chip', stun: 'jam', lift: 'lift', jump: 'jump', brace: 'brace', swap: 'swap' };
function happen() {
  for (const e of S.events) { if (e.k === 'hit' && e.kind === 'husk' && e.duo) Game.used.core = (Game.used.core || 0) + 1; FXV[e.k] && FXV[e.k](e); if (USED[e.k]) Game.used[USED[e.k]] = (Game.used[USED[e.k]] || 0) + 1; const m = e.k === 'lost' && e.how === 'splash' ? 'splash' : e.k; if (Sound.has(m) && !['hunt'].includes(m)) Sound.play(m, pan(e.x), e); }
  S.events.length = 0;
}
const heartAt = () => giant.lights.localToWorld(V3(0, 8.75, .1));
// a quick bright ring where a blow lands
const rings = []; function ringAt(x, y, c, size) { let r = rings.find(r => r.t <= 0); if (!r) { r = { o: new THREE.Mesh(new THREE.RingGeometry(.9, 1, 48), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })), t: 0 }; r.o.renderOrder = 9; Gfx.scene.add(r.o); rings.push(r); } r.o.material.color.copy(c); r.o.position.set(x, y, .7); r.size = size; r.t = 1; }
function stepRings(dt) { for (const r of rings) { r.t -= dt * 4.2; r.o.visible = r.t > 0; if (r.t > 0) { r.o.scale.setScalar(r.size * (.25 + (1 - r.t * r.t) * 1.1)); r.o.material.opacity = r.t * r.t * .8; } } }
// broken things: real pieces, tumbling
let bits = []; const piece = (o, p) => bits.push({ o, vx: (Math.random() - .5) * 9, vy: 3 + Math.random() * 6, vz: (Math.random() - .2) * 5, w: V3().randomDirection().multiplyScalar(9), t: 4, ...p });
function scrap(x, y, n) { for (let i = 0; i < n; i++) piece(World.make(['gear', 'button', 'lift'][i % 3], x, y, .1, [.07, .22, .12][i % 3] * (.7 + Math.random() * .7), World.m.wheel), { t: 2.5 + Math.random() }); }
function toss(x, y) { const o = new THREE.Mesh(motes[0].geometry, World.m.flesh); o.position.set(x, y, .3); o.scale.setScalar(.6); Gfx.scene.add(o); piece(o, { vx: -.3 - Math.random() * 2.6, vy: 1 + Math.random() * 3, vz: Math.random() * 1.4 - .5, t: 16 }); }
function plateOff(p, f) { const o = new THREE.Mesh(p.geometry, World.m.wheel); p.geometry.computeBoundingSphere(); const c = p.geometry.boundingSphere.center; const g = new THREE.Group(); p.localToWorld(g.position.copy(c)); p.getWorldQuaternion(g.quaternion); o.position.copy(c).negate(); g.add(o); Gfx.scene.add(g); piece(g, { vx: -f.dir * (2 + Math.random() * 4), vy: 4 + Math.random() * 4, t: 5 }); }
function rubble(x, y) { for (let i = 0; i < 26; i++) { const o = World.make(['rock_a', 'rock_c', 'rock_b'][i % 3], x + (Math.random() - .5), y - 1.6 + Math.random() * 6, (Math.random() - .5) * 3, .16 + Math.random() * .3); bits.push({ o, vx: 1 + Math.random() * 6, vy: Math.random() * 6, vz: (Math.random() - .3) * 5, w: V3().randomDirection().multiplyScalar(7), t: 7 }); } }
function stepBits(dt) { bits = bits.filter(b => { b.t -= dt; b.vy -= 22 * dt; const p = b.o.position; p.x += b.vx * dt; p.y += b.vy * dt; p.z += b.vz * dt; const g = World.at(p.x, p.z) ?? -99; if (p.y < g + .1 && b.vy < 0) { p.y = g + .1; b.vy *= -.35; b.vx *= .6; b.vz *= .6; b.w.multiplyScalar(.55); } b.o.rotation.x += b.w.x * dt; b.o.rotation.z += b.w.z * dt; if (b.t < 1) b.o.scale.multiplyScalar(1 - dt * 2.5); if (b.t <= 0) Gfx.scene.remove(b.o); return b.t > 0; }); }

// ---- light: the strongest eight near the camera win
let lampsNow = []; const shine = (x, y, z, r, c, k) => { if (k > .01) lampsNow.push([x, y, z, r, c, k, k * r / (6 + Math.abs(x - cam.x) + Math.abs(y - cam.y) * .5)]); };
const CAVELIGHT = []; for (let x = 540; x < 632; x += 6.5) CAVELIGHT.push([x, h2(x, 1) * 5, -4 - h2(x, 2) * 3, [SPARK.dark, SPARK.ice, SPARK.dark, SPARK.teal][x / 6.5 & 3], 1 + h2(x, 3)]);
function lighting(dt, t) {
  lampsNow = []; const n = S.fitch, dimmed = S.cradle || (S.mode === 'plunge' && S.modeT > 3.4) ? .16 : S.mode === 'heist' && S.modeT < 3.4 || S.mode === 'finale' && S.modeT > 1.6 ? 0 : 1; Game.dim = approach(Game.dim, S.mode === 'rekindle' ? .16 + clamp(S.modeT / 6, 0, 1) : dimmed, 3, dt);
  const c = wpos(fitch.b.chest), k = Game.dim * (n.gone && !(dying.fitch && fitch.o.visible) || n.fell ? 0 : 1); const beat = Math.max(0, Math.sin(t * 3.1)) ** 8; shine(c.x, c.y + .9, c.z - 1.1, 11.5, SPARK.warm, (1.1 + .4 * beat) * k); fitch.mat.uniforms.uGlow.value = .12 + (.85 + .5 * beat) * Game.dim + (Game.pulse ? 1.5 * (1 - Game.pulse.t / .7) : 0); fitch.mat.uniforms.uTint.value.setScalar(1);
  if (Game.pulse) { const p = Game.pulse; p.t += dt; if (p.t > .7) Game.pulse = null; else shine(p.x, p.y, 1, 8 + p.t * 16, SPARK.pale, 9 * (1 - p.t / .7) ** 2); }
  for (const l of World.lamps) shine(l.x, l.y, -1.2, 7, SPARK.gold, (.15 + 1.5 * l.lit) * (1 + .08 * Math.sin(t * 5 + l.x))); S.bowls.forEach((b, i) => shine(b.x, b.y + 1.8, -.8, 9, SPARK.gold, 2.6 * World.v.bowls[i].k)); S.blooms.forEach((b, i) => shine(b.x, b.y + .8, .6, 6, SPARK.pink, .35 + 1.5 * clamp(World.v.blooms[i].k, 0, 1))); S.bouncers.forEach(b => shine(b.x, groundAt(b.x) + 1.1, 1, 5, SPARK.gold, .9));
  for (const l of CAVELIGHT) shine(l[0], World.base(l[0]) + l[1], l[2], 9, l[3], l[4]); for (const l of S.lights) if (!l.got) shine(l.x, l.y, .4, 4, SPARK.gold, .8); for (const [x, y, z, k] of [[106, 7.5, -2, 1.1], [578.5, 3.4, -2, 1.2]]) shine(x, y, z, 7, SPARK.ice, k);
  if (giant.o.visible) { const g = giant.chest, e = giant.eye; shine(g.x, g.y, g.z + 1.6, 14 * giant.size, SPARK.gold, 2.2 * giant.lit * giant.size); if (S.boss && S.mode === 'play') shine(g.x, g.y, g.z + 2, 11, SPARK.ice, 1.1); if (giant.lit < .5) shine(e.x, e.y, e.z + 1, 8, SPARK.red, 1.1); }
  if (bolt && bolt.core.visible) { const p = bolt.core.position; shine(p.x, p.y, p.z + 1, 13, SPARK.ice, 1.5 + 6 * clamp((arming() || Game.ray || { t: 0 }).t, 0, 1) ** 2); } if (arming() && arming().t >= FIRE.hit) shine(arming().x, arming().y + .8, 1.2, 15, VIOLET, 11 * Math.exp(-(arming().t - FIRE.hit) * 3.4));
  { const B = bossNow(), a = foeArt.stoker[0]; if (B && a.foe && a.o.visible) { const m = a.mouth, hot = B.reach > 0 ? 4 : B.open > 0 || B.st === 'last' ? 2.2 + .6 * Math.sin(t * 11) : B.st === 'dying' ? 2 + B.t * 3 : .7 + .25 * B.tier; shine(m.x, m.y, 1.4, 9 + (B.reach > 0 ? 4 : 0), SPARK.gold, hot); if (B.reach > 0) shine(B.x + B.dir * B.reach * .7, B.y + 1.2, 1.6, 9, SPARK.red, 6 + Math.sin(t * 40)); for (const w of B.waves) shine(w.x, groundAt(w.x) + .4, 1, 4, SPARK.gold, 2); const p = a.top('L'); shine(p.x, p.y + .4, p.z + .6, 5, SPARK.red, .7); } }
  if (S.boat.sail || S.mode === 'falls') { const x = World.sway.x; if (S.boat.l) shine(x + 4.2, S.boat.y + 2.2, .5, 11, SPARK.gold, 2.4 + .2 * Math.sin(t * 9)); shine(x - 1, S.boat.y + 3.4, 4.5, 13, SPARK.pale, .35); for (const o of S.drift) if (o.k === 'lamp' && o.done) shine(o.x, LEVEL.water.y + 1, -1.6, 9, SPARK.pink, 1.8); if (Game.ray && Game.ray.t > FIRE.hit) shine(Game.ray.x, S.boat.y + .6, 1, 10, VIOLET, 7 * Math.exp(-(Game.ray.t - FIRE.hit) * 7)); }
  if (S.fight || S.boss) shine((S.fitch.x + S.dunn.x) / 2, S.dunn.y + 2.6, 4.2, 12, SPARK.pale, .75);
  for (const f of S.foes) if (!f.dead && (f.st === 'wind' || f.open > 0)) shine(f.x, f.y + f.h * .6, 1, 6, SPARK.red, f.open > 0 ? 1.1 : .55); for (const q of S.bolts) shine(q.x, q.y, .6, 5, q.mine ? SPARK.pale : SPARK.red, 1.6);
  if (World.heart.k > .02) shine(World.heart.x - 4, World.heart.y - 6, World.heart.z + 9, 48, SPARK.gold, 4 * World.heart.k); if (Game.flash > 0) { Game.flash = Math.max(0, Game.flash - dt * 1.4); }
  lampsNow.sort((a, b) => b[6] - a[6]); for (let i = 0; i < NL; i++) { const l = lampsNow[i]; if (l) { G.uLP.value[i].set(l[0], l[1], l[2], l[3]); G.uLC.value[i].set(l[4].r, l[4].g, l[4].b).multiplyScalar(l[5] * 2.4); } else { G.uLP.value[i].set(0, -999, 0, 1); G.uLC.value[i].set(0, 0, 0); } }
}
function beam(from, to, k, width = .965, c = SPARK.pale) { G.uSpotP.value.copy(from); G.uSpotD.value.copy(to).sub(from).normalize(); G.uSpotA.value = width; G.uSpotC.value.set(c.r, c.g, c.b).multiplyScalar(k); }

// ---- the giant's part in each scene
function direct(dt, t) {
  const B = S.boss, mx = (S.fitch.x + S.dunn.x) / 2; Game.beam = approach(Game.beam || 0, 0, 5, dt); let beamTo = null, want = 0, wide = .965; giant.turn = undefined; giant.quick = 3.2; if (S.mode !== 'heist' && S.mode !== 'finale' && Game.state !== 'title') giant.lit = 0; Game.cry = Math.max(0, (Game.cry || 0) - dt); if (Game.peck && (Game.peck.t -= dt) <= 0) Game.peck = null;
  if (!Game.pass && S.won[2] && !S.fight && mx > 94 && mx < 125 && !giant.o.visible) { Game.pass = 1; giant.show(mx - 48, -30, 1, 1.35); giant.goal = mx + 90; giant.speed = 6.2; giant.play('walk'); }     // first sight: it walks between the trees, looking for what they took
  if (Game.pass === 1 && giant.o.visible && giant.x > giant.goal - 14) { Game.pass = 2; giant.hide(); }
  if (S.mode === 'heist') { const T = S.modeT; giant.lit = T < 3.4 ? 1 : 0; giant.turn = false; giant.quick = 1.6; if (T > 7) { giant.crouchTo = 1.4; giant.reachV = 9; giant.reachTo = T > 8.5 ? V3(S.dunn.x - .4, S.dunn.y + 3.6, -1) : null; giant.play(T < 7.9 ? 'idle' : 'cry', .5, 1, T >= 7.9); if (T > 7.9 && T < 7.9 + dt * 1.5) { Sound.play('cry', -.2); quake(.7); } } }
  else if (S.mode === 'play' && giant.o.visible && !Game.pass && giant.x < 12 && mx < 44) { giant.crouchTo = 1.4; giant.reachTo = mx < 9 ? V3(mx - 1.5, S.dunn.y + 1.4, -.6) : null; giant.yawTo = 1.1; if (giant.cur !== 'cry' || giant.act.cry.time > 2.7) giant.play('peer', .8); }
  else if (S.eye) {
    const e = S.eye, wy = LEVEL.water.y, up = e.look || e.warn, dip = V3(e.x + 2.4, wy + .1 + Math.sin(t * 5) * .12, -10.5); giant.goal = e.x; giant.speed = 8.5; giant.turn = false; giant.face = 1; giant.reachV = up ? 5 : 3.4; giant.quick = up ? 3 : 2.4;
    giant.crouchTo = e.drink ? 3.4 : up ? .15 : .6; giant.yawTo = up ? .6 : e.drink ? .95 : Math.PI / 2; giant.play(e.drink ? 'peer' : up ? 'idle' : 'walk', .6);
    giant.reachTo = e.drink ? dip : up ? V3(e.x + clamp((e.lamp - e.x) * .34, -4, 5), wy + 9.2, -9) : null;      // head in the water, or high with the lamp lit
    if (e.drink && giant.tip().y < wy + 1) { const p = giant.tip(); if (Math.random() < .12) World.ripple(p.x, p.z, 1.1); if (Math.random() < .3) sparks.add(p.x + (Math.random() - .5) * 1.6, wy + .1, p.z + .6, { c: SPARK.ice, vy: 1 + Math.random() * 2, g: 7, life: .6, size: .16 }); }
    if (e.warn && Math.random() < .8) { const p = giant.tip(); sparks.add(p.x + (Math.random() - .5), p.y, p.z, { c: SPARK.ice, vy: -1, g: 9, life: 1.1, size: .17 }); }      // water runs off as it rises
    want = e.look ? 12 : e.warn ? 2 : 0; beamTo = V3(e.lamp, World.base(e.lamp) + .5, 0); wide = Math.cos(Math.atan(EYE.width / giant.eye.distanceTo(beamTo))); Game.heat = e.look ? 1 : e.warn ? .75 : .35; if (e.look) Game.beamTo = beamTo;
  } else if (S.hunt) {
    const h = S.hunt; giant.goal = Math.max(h.x - 2, giant.x); giant.speed = 15; giant.yawTo = Math.PI / 2; giant.quick = 9; if (!Game.cry) giant.play('chase', .3, 1.1);
    const m = h.mark, p = Game.peck; giant.crouchTo = p || (m && m.t < .3) ? 4.6 : 1.2; giant.reachV = 16; giant.reachTo = p ? V3(p.x, p.y + .1, 0) : m ? V3(m.x - 1.4, m.y + (m.t > .25 ? 8.5 : 1), -1) : null; if (m) { want = 6; beamTo = V3(m.x, m.y, 0); wide = .982; if (Math.random() < .5) sparks.add(m.x + (Math.random() - .5) * 2, m.y + .1, 0, { c: SPARK.red, vy: 2 + Math.random() * 2, life: .6, size: .12 }); }
    if (giant.x < h.x - 14) giant.x = h.x - 14;
  } else if (S.boat.giant && (S.boat.sail || S.mode === 'falls')) want = wade(dt, t, v => { beamTo = v; wide = .985; });
  else if (S.mode === 'plunge') { giant.goal = 746; giant.speed = 5; giant.reachTo = null; giant.crouchTo = 1; if (S.modeT > 3.3) giant.hide(); }
  else if (B) {
    const A = LEVEL.arena, gy = groundAt(A.x); if (!giant.o.visible || Math.abs(giant.x - A.x) > 40) { giant.show(A.x + 1, -3.4, -1); for (const l of giant.locks) l.visible = true; giant.play('cry', .1, 1, true); Game.cry = 2.8; } giant.goal = (B.cx || A.x) + .6; giant.turn = false; giant.quick = 7;
    if (S.mode === 'finale') { const T = S.modeT; giant.reachTo = null; if (T > 1.8) giant.lit = approach(giant.lit, 1.15, 1.4, dt); giant.quick = .9; giant.crouchTo = T > 15 ? 6.1 : T < 4 ? 1.6 : .4; giant.yawTo = T > 15 ? -.9 : -1.2; if (T < 15 && !Game.cry) giant.play('idle', 1); if (T > 19) giant.play('rest', 1.5); giant.locks.forEach(l => l.visible = false); }
    else {
      const m = V3(B.mark, groundAt(B.mark), 0), st = B.state; giant.yawTo = st === 'pinned' || st === 'down' || st === 'aim' ? (B.mark > A.x ? .9 : -.9) : (S.fitch.x > A.x ? .5 : -.5); giant.reachV = st === 'down' ? 26 : 7;
      giant.reachTo = st === 'aim' ? m.clone().add(V3(0, B.t > 1.05 ? 2 : 8.6, -1.5)) : st === 'down' || st === 'pinned' ? m.clone().add(V3(0, -.2, 0)) : null; giant.crouchTo = st === 'pinned' || st === 'down' ? 9 - (B.chest - gy) + .4 + (st === 'pinned' ? Math.sin(t * 9) * .12 : 0) : st === 'recoil' ? .2 : st === 'aim' ? 1.6 : .8;
      if (st === 'recoil' && B.t < .2 && Game.cry < .1) { giant.play('cry', .15, 1, true); Game.cry = 2.4; Sound.play('cry', 0, { v: .7 }); } else if (!Game.cry) giant.play(st === 'down' || st === 'pinned' ? 'peer' : 'idle', .25); if (st === 'aim') { want = 6; beamTo = m; wide = .984; }
      giant.lit = 0; Game.heat = .4 + .2 * (3 - B.locks) + (st === 'aim' ? .2 : 0);
    }
  } else { giant.reachTo = null; giant.crouchTo = 0; giant.yawTo = undefined; if (Game.gone > 0) { giant.play('walk', .8); if ((Game.gone -= dt) <= 0) giant.hide(); } else if (Game.pass !== 1) giant.hide(); }
  giant.grab = S.boat.giant ? Game.wadeGrip || 0 : 0; if (S.boat.act !== 'shots') Game.ray = null; sailing(dt); const P = arming(); if (P && giant.o.visible) { const u = smooth(0, .8, P.t), back = P.t > FIRE.go ? Math.exp(-(P.t - FIRE.go) * 4) : 0; giant.quick = 5; giant.reachV = 12; giant.crouchTo = 1.3 * u - back; giant.grab = -.55 * u; giant.reachTo = V3(giant.x + (P.x - giant.x) * .42 * u - back * 2.4, P.y + 8 - 1.8 * u + back * 1.6, -8.5 + 1.6 * u); want = P.t < FIRE.hit ? 9 : 0; beamTo = V3(P.x, P.y + .5, 0); wide = lerp(.972, .99, u); }
  if (under()) { const d = under(); want = d.t < TREAD.hit ? 6 : 0; beamTo = V3(d.x, d.y + .5, 0); } snatch(); tread(); giant.update(dt, t, (p, sp) => { const near2 = Math.hypot(p.x - cam.x, p.z * .8), v = clamp(1.25 - near2 / 48, .1, 1); quake((S.boat.giant ? .16 : .5) * v * v); Sound.play('foot', pan(p.x), { v: S.boat.giant ? v * .5 : v }); sparks.burst(p.x, p.y + .1, p.z, 16, { c: SPARK.dust, v: 4, up: .8, drag: 2, life: 1.2, size: .55 }); World.ripple(p.x, p.z, 1.6); for (let i = 0; i < 4; i++) sparks.add(cam.x + (Math.random() - .5) * 24, cam.y + 7, -2 - Math.random() * 3, { c: SPARK.leaf, vy: -1, g: .6, life: 3, size: .06, wob: 1.4 }); });
  carried(); plasma(t); if (clawed()) { const d = dying[clawed()]; want = d.t < d.grab + (d.how === 'fling' ? TOSS.go : LIFTED) ? 7 : 0; beamTo = d.p || V3(d.x, d.y + .6, 0); }
  if (want > Game.beam) Game.beam = approach(Game.beam, want, 9, dt); if (beamTo) Game.beamTo = beamTo; if (giant.o.visible && Game.beamTo && Game.beam > .02) beam(giant.eye, Game.beamTo, Game.beam, wide, P ? SPARK.ice : S.eye && !clawed() ? SPARK.gold : SPARK.red); else G.uSpotC.value.set(0, 0, 0);
}

// on the river it wades beside them, its hand never far from the deck
function wade(dt, t, aim) {
  const B = S.boat, T = B.t, W = LEVEL.water.y, on = B.act, x = World.sway.x, D = B.y, at = (m, y, z = .1) => V3(x + m, D + y, z), claw = S.foes.find(f => f.k === 'claw' && !f.dead), wet = () => { const p = giant.tip(); if (p.y < W + 1.4) World.ripple(p.x, p.z, 1); }; let want = 0, to = null, z = -9.5, low = .4, v = 7, grip = 0;
  if (!giant.o.visible || Math.abs(giant.x - x) > 30) { giant.show(x + 3, -13, -1); giant.floor = on === 'rise' ? -15 : W - 3.2; giant.play('idle', .1); }
  giant.floor = approach(giant.floor ?? W - 3.2, S.mode === 'falls' && S.modeT > 4.6 ? W - 5 : W - 3.2, on === 'rise' ? 2.2 : 3, dt); for (const f of giant.feet) if (f.t >= 1) f.p.y = giant.floor; if (on === 'rise' && T < 2.2) { giant.y = giant.floor; for (let i = 0; i < 4; i++) sparks.add(giant.x + (Math.random() - .5) * 7, W + .2, giant.z + 2 + Math.random() * 2, { c: SPARK.ice, vx: (Math.random() - .5) * 5, vy: 4 + Math.random() * 7, g: 12, life: 1.1, size: .24 }); if (Math.random() < .3) World.ripple(giant.x + (Math.random() - .5) * 6, giant.z + 3, 1.6); }
  giant.turn = false; giant.speed = 11; giant.quick = 5; giant.lit = 0; giant.goal = Math.min(x + .6, LEVEL.river.lip - 3); let yaw = .12;
  if (S.mode === 'falls') { z = -6; to = S.modeT < 1.3 ? V3(LEVEL.river.lip + 1, D + 2, -1) : null; if (S.modeT > 3.9 && !Game.cry) { giant.play('cry', .2, 1, true); Game.cry = 2.8; } }
  else if (on === 'rise') { z = -11; if (T > 1.5 && T < 1.5 + dt * 2) { giant.play('cry', .2, 1, true); Game.cry = 2.6; Sound.play('cry', 0); quake(.8); } }
  else if (on === 'slam') { const down = T > HIT.slam - .13 && T < 2.05; z = -6.6; low = down ? .9 : .2; giant.goal = x + B.m * .5 - 1.6; giant.quick = down ? 14 : 7; v = down ? 28 : 9; to = T < 2.05 ? at(B.m, down ? .1 : 8.4, down ? .1 : -1.5) : null; grip = down ? .1 : -.4; if (T < HIT.slam) { want = 7; aim(at(B.m, 0)); mark(x + B.m, 1.4); } }
  else if (on === 'rake') { z = -6.6; low = .9; giant.quick = 8; v = T > 1 ? 26 : 8; to = T < 1.95 ? at(clamp(B.m, -5.4, 5.4), T < .9 ? 1.6 : .3) : null; grip = -.5; giant.goal = x + B.m * .35; if (T < 1) { want = 5; aim(at(B.m * .6, 0)); mark(x + B.side * 3.6, 1.2); } else if (T < 1.85) for (let i = 0; i < 5; i++) sparks.add(x + B.m + (Math.random() - .5), D + .1, Math.random() - .5, { c: i % 2 ? SPARK.gold : SPARK.dust, vx: B.side * 4, vy: 2 + Math.random() * 3, g: 10, life: .5, size: i % 2 ? .1 : .4 }); }
  else if (on === 'shots') { z = -8; low = .2; to = at(B.m * .25, 8.6, -5); v = 6; want = 8; aim(at(B.m, .4)); const j = SHOTS.findIndex(s => T < s + .3); if (j >= 0) Game.ray = { t: T - SHOTS[j] + FIRE.hit, x: T < SHOTS[j] ? x + B.m : (Game.ray || { x }).x, y: D }; if (j >= 0 && T < SHOTS[j]) mark(x + B.m, 1.1); }
  else if (on === 'rocks') { const k = (T - .35) % .75 / .75, up = T > .55 && T < 2.5; z = -8; low = up && k < .45 ? 2.4 : .4; giant.quick = 9; v = 13; to = T < 2.6 ? up && k > .45 ? at(1, 9.5, -5) : V3(x + 3.4, W + .3, -4.4) : null; grip = .1; wet(); }
  else if (on === 'grab' && claw) { z = -6.4; low = 1; v = 18; const j = claw.t < .25 && claw.st === 'prowl' ? .6 : 0; to = V3(claw.x, D + .55 + j + (claw.hurt > 0 ? Math.sin(t * 60) * .1 : Math.sin(t * 7) * .04), .15); grip = claw.open > 0 ? -.6 + Math.sin(t * 20) * .05 : .28; giant.goal = claw.x - .8; if (claw.open > 0) { want = 4; aim(V3(claw.x, D, .5)); } if (Math.random() < .3) sparks.add(claw.x + (Math.random() - .5) * 2, D + .2, .3, { c: SPARK.gold, vy: 2, g: 9, life: .5, size: .09 }); }
  else if (on === 'sulk') { z = -10.5; if (T < dt * 2 && !Game.cry) { giant.play('cry', .12, 1.4, true); Game.cry = 1.3; } }
  if (!Game.cry) giant.play(/slam|rake|grab/.test(on) ? 'peer' : 'idle', .3); giant.yawTo = yaw; giant.z = approach(giant.z, z, 4.5, dt); giant.crouchTo = low; giant.reachV = v; giant.reachTo = to; Game.wadeGrip = grip; Game.heat = 1; return want;
}
function mark(x, r) { for (let i = 0; i < 2; i++) sparks.add(x + (Math.random() - .5) * 2 * r, groundAt(x) + .08, (Math.random() - .5) * 1.6, { c: SPARK.red, vy: 1.4 + Math.random() * 2, life: .5, size: .13 }); }
// spray at the bow, a wake behind, petals on the air
function sailing(dt) {
  if (World.nameAt(cam.x) === 'river') { if (Math.random() < .45) sparks.add(cam.x + (Math.random() - .3) * 34, cam.y + 6 + Math.random() * 5, -7 + Math.random() * 9, { c: SPARK.pink, vx: -1.4, vy: -.8, g: .15, life: 5, size: .1, wob: 1.6 }); }
  const B = S.boat, W = LEVEL.water.y; if (!B.sail || !B.l) return; const x = World.sway.x; if (B.v > 1) for (const z of [-1, 1]) if (Math.random() < .3 + B.v * .05) sparks.add(x + B.l * .92, W + .1, z * .7, { c: SPARK.ice, vx: B.v * .3, vy: 1 + Math.random() * 1.8, vz: z, g: 9, life: .6, size: .22 });
  if ((Game.wake = (Game.wake || 0) - dt) < 0) { Game.wake = .42; World.ripple(x - B.l, .6, .5); World.ripple(x + B.l * .8, 1.2, .45); }
}

// ---- the ways it ends. Each has a cause you can see: the giant's hand, the drop, the water, the last blow
const dying = { fitch: null, dunn: null }, LIGHT = who => who === 'fitch' ? SPARK.warm : SPARK.leaf, by = re => ['fitch', 'dunn'].find(k => dying[k] && re.test(dying[k].how)), clawed = () => by(/claw|fling/);
const TOSS = { back: .5, go: .86, air: .95 }, TREAD = { up: .62, hit: .84, off: 1.3 };      // throw: wind up, let go, time in the air. Stomp: foot raised, down, lifted off
const LIFTED = 1.15;      // seconds it holds you up to its eye before the hand closes
function burstFoe(x, y, f) { const k = f.k === 'husk' ? 2 : 1; quake(.3 * k); ringAt(x, y, SPARK.gold, 1.9 * k); sparks.burst(x, y, 0, 36 * k, { c: SPARK.gold, v: 8, drag: 2, life: .7, size: .16 }); sparks.burst(x, y, 0, 18 * k, { c: SPARK.dust, v: 3, up: 2, life: 1.6, size: .7 }); scrap(x, y, 7 * k); Sound.play('burst', pan(x), { v: k / 2 }); }
function crushed(who, p) {      // the hand closes and the light gets out
  const c = LIGHT(who), m = S[who === 'fitch' ? 'dunn' : 'fitch']; Game.hold = .14; Game.flash = .45; quake(.95); ringAt(p.x, p.y, c, 3); ringAt(p.x, p.y, SPARK.red, 1.7); sparks.burst(p.x, p.y, p.z + .5, 90, { c, v: 10, drag: 2, life: 1.3, size: .2 }); sparks.burst(p.x, p.y, p.z + .5, 34, { c: SPARK.red, v: 6, drag: 1.5, life: .9, size: .13 }); scrap(p.x, p.y, 12); Sound.play('crush', pan(p.x));
  for (let i = 0; i < 22; i++) sparks.add(p.x, p.y, p.z, { vx: (Math.random() - .5) * 7, vy: Math.random() * 5, c, life: 1.5, size: .2, to: k => k > .3 && !m.gone ? V3(m.x, m.y + 1, 0) : V3(p.x, p.y - 4 * k, 0) });
}
function perish(who, o, dt) {
  const d = dying[who], b = S[who]; if (!d) return; if (!b.gone && !b.fell && !(S.frozen > 0)) return void (dying[who] = null); const was = d.t, t = d.t += dt, on = q => was < q && t >= q, rnd = () => Math.random() - .5, c = LIGHT(who); o.look = null;
  if (d.how === 'fling' && t >= d.grab + TOSS.go) {      // let go at the top of the swing, a long way out over the valley
    const k = (t - d.grab - TOSS.go) / TOSS.air; d.p0 ??= (d.p || V3(d.x, d.y + 5, 0)).clone(); const lake = World.nameAt(d.p0.x + 9) === 'marsh', end = V3(d.p0.x + 9, lake ? LEVEL.water.y : d.y + 3, -30); o.pose = 'fall'; o.spin = -k * 21; o.gone = k >= 1; o.at = d.p0.clone().lerp(end, k).add(V3(0, Math.sin(Math.min(1, k) * 3.14) * 3, 0));
    if (k < 1) for (let i = 0; i < 4; i++) sparks.add(o.at.x + rnd() * .4, o.at.y + .4 + rnd() * .4, o.at.z, { c: i ? c : SPARK.gold, life: .8, size: .24 + k * .3 });
    if (on(d.grab + TOSS.go)) { Sound.play('throw', pan(d.x)); Game.hold = .06; quake(.6); } if (!on(d.grab + TOSS.go + TOSS.air)) return; Sound.play(lake ? 'splash' : 'burst', .4, { v: .6 }); if (lake) for (const q of [2.6, 1.7]) World.ripple(end.x, end.z, q); const m = S[who === 'fitch' ? 'dunn' : 'fitch'];
    for (let i = 0; i < 70; i++) sparks.add(end.x + rnd() * 1.6, end.y + .2, end.z, { c: i % 3 ? lake ? SPARK.ice : SPARK.gold : c, vx: rnd() * 9, vy: 5 + Math.random() * 13, g: 15, life: 1.4, size: .5 }); for (let i = 0; i < 18; i++) sparks.add(end.x, end.y + 1, end.z, { c, vx: rnd() * 6, vy: Math.random() * 6, life: 1.3, size: .4, to: q => q > .2 ? V3(m.x, m.y + 1, 0) : V3(end.x, end.y + 3, end.z) }); return;
  }
  if (d.how === 'stomp') {      // the light goes dark, they look up, and there is the foot
    const y = groundAt(d.x) > -50 ? groundAt(d.x) : d.y; o.at = V3(d.x, y, 0); o.pose = 'hurt'; o.yaw = -.5; if (t >= TREAD.hit) o.flat = 1; o.gone = t > TREAD.off + .55; if (t < TREAD.hit && Math.random() < .5) sparks.add(d.x + rnd() * 3, y + 6, rnd(), { c: SPARK.dust, vy: -5, life: .8, size: .2 });
    if (on(TREAD.hit)) { Game.hold = .15; Game.flash = .2; quake(1); Sound.play('stomp', pan(d.x)); ringAt(d.x, y + .15, SPARK.dust, 4.6); ringAt(d.x, y + .15, c, 2.4); for (const s of [-1, 1]) for (let i = 0; i < 34; i++) sparks.add(d.x + s * .8, y + .15, rnd() * 2, { c: i % 4 ? SPARK.dust : c, vx: s * (3 + Math.random() * 11), vy: Math.random() * 3.4, g: 5, drag: 2, life: 1.1, size: i % 4 ? .6 : .16 }); scrap(d.x, y + .3, 8); }
    if (t > TREAD.off && !o.gone) { o.glare = .15; sparks.add(d.x + rnd() * 1.4, y + .2, .4, { c, vy: 1.4, life: .7, size: .14, wob: .7 }); } if (on(TREAD.off + .55)) { ringAt(d.x, y + .4, c, 1.8); Sound.play('burst', pan(d.x), { v: .4 }); wisp(who, d.x, y + .3); } return;
  }
  if (d.how === 'claw' || d.how === 'fling') {
    const k = t - d.grab; o.pose = 'hurt'; o.at = V3(d.x + (k < 0 ? rnd() * .05 : 0), d.y, 0); o.yaw = k < 0 ? d.dir * 1.2 : .25 + Math.sin(t * 19) * .35; if (k > 0) { o.pose = 'fall'; o.spin = Math.sin(t * 23) * .22; o.glare = .12 + .3 * clamp(k / LIFTED, 0, 1) ** 3; }
    if (on(d.grab)) { Game.hold = .1; quake(.8); Sound.play('snatch', pan(d.x)); ringAt(d.x, d.y + .6, SPARK.red, 2); sparks.burst(d.x, d.y + .1, .2, 46, { c: SPARK.dust, v: 8, up: 2, drag: 2, life: 1, size: .5 }); sparks.burst(d.x, d.y + .6, .3, 20, { c, v: 5, life: .6, size: .12 }); }
    if (k > 0 && k < LIFTED) { quake(.1 + k * .12); if (Math.random() < .6) sparks.add(d.p ? d.p.x : d.x, d.p ? d.p.y : d.y, 1, { c: Math.random() < .5 ? c : SPARK.gold, vx: rnd() * 6, vy: rnd() * 3, g: 9, life: .7, size: .1 }); }
    if (on(d.grab + LIFTED)) crushed(who, d.p || V3(d.x, d.y + 4, 0)); o.gone = k > LIFTED; return;
  }
  if (d.how === 'plasma') {      // held in the light while it charges; then there is nothing left to hold
    const k = t - FIRE.hit; o.pose = k < 0 ? 'hurt' : 'fall'; o.yaw = -1.1; o.at = V3(d.x + (k < 0 ? rnd() * .07 * t : 0), d.y + (k > 0 ? k * 3.4 : 0), 0); o.glare = k < 0 ? .1 + t * .2 : 1.6; if (k > 0) o.spin = k * 9; o.gone = k > .26;
    if (on(FIRE.hit)) blasted(who, d); if (k > .1 && k < 1.3) for (let i = 0; i < 2; i++) sparks.add(d.x + rnd() * 2.4, d.y + .1, rnd(), { c: Math.random() < .5 ? c : VIOLET, vy: 1.5 + Math.random() * 3, life: 1.2, size: .13, wob: .8 }); return;
  }
  if (d.how === 'fell') {      // gone below; then the light comes up out of the dark, where the other can see it
    d.see ??= Math.max(d.y, S[who === 'fitch' ? 'dunn' : 'fitch'].y - 3.2);
    o.pose = 'fall'; o.at = V3(d.x + d.dir * t * 1.2, d.y - 9 * t - 5 * t * t, 0); o.spin = -d.dir * t * 9; o.gone = t > .75; sparks.add(o.at.x, o.at.y + .6, 0, { c, vy: 2, life: .8, size: .22 }); if (on(.3)) { Sound.play('burst', pan(d.x), { v: .5 }); quake(.4); for (let i = 0; i < 46; i++) sparks.add(d.x + rnd() * 1.6, d.see - Math.random(), 0.4, { c: i % 3 ? c : SPARK.dust, vx: rnd() * 5, vy: 9 + Math.random() * 11, g: 9, life: 1.5, size: .2 }); wisp(who, d.x, d.see); ringAt(d.x, d.see, c, 2.2); }
  } else if (d.how === 'splash') {      // thrashing at the surface, then under
    const wy = LEVEL.water.y, q = clamp((t - .75) / .75, 0, 1); o.pose = who === 'dunn' ? 'hold' : 'fall'; o.yaw = .4 + Math.sin(t * 12) * .7; o.spin = Math.sin(t * 17) * .3 * (1 - q); o.at = V3(d.x, wy - b.h * .62 + Math.sin(t * 9) * .14 * (1 - q) - q * q * 1.7, 0); o.gone = t > 1.5;
    if (t < .8 && Math.random() < .5) { sparks.burst(d.x + rnd(), wy + .1, .2, 5, { c: SPARK.ice, v: 2, up: 4, g: 14, life: .6, size: .12 }); World.ripple(d.x + rnd(), 0, .7); } if (t > .6 && Math.random() < .5) sparks.add(d.x + rnd() * .6, wy - .7, .3, { c: SPARK.ice, vy: 1.4, life: .7, size: .1, wob: 1 }); if (on(1.45)) { World.ripple(d.x, 0, 1.6); wisp(who, d.x, wy); }
  } else {      // the last blow lifts them off the ground; they land hard, and the light gutters
    const k = clamp(t / .55, 0, 1), y = groundAt(d.x) > -50 ? groundAt(d.x) : d.y;
    if (d.by === 'fist' && t < 1) { o.flat = 1 - smooth(.45, 1, t); o.pose = 'hurt'; o.at = V3(d.x, y, 0); } else if (k < 1) { o.pose = 'hurt'; o.at = V3(d.x, y + Math.sin(k * 3.14) * 1.5, 0); o.spin = d.dir * k * 6.283; }
    if (d.by !== 'fist' && on(.55)) { quake(.45); Sound.play('land', pan(d.x), { who: 'dunn', hard: 14 }); sparks.burst(d.x, y + .1, .2, 26, { c: SPARK.dust, v: 5, up: 1, drag: 2, life: .9, size: .4 }); scrap(d.x, y + .4, 4); }
    if (t > .55 && t < 1.5) o.glare = Math.sin(t * 47) > .2 ? .25 : 0; if (t > .9) sparks.add(d.x + Math.sin(t * 1.7) * .25, y + 1.5 + Math.sin(t * 2.6) * .15, .4, { c, life: .3, size: .34 });      // what is left of them, waiting to be fetched
  }
}
function wisp(who, x, y) { const m = S[who === 'fitch' ? 'dunn' : 'fitch']; for (let i = 0; i < 16; i++) sparks.add(x, y, 0, { vx: (Math.random() - .5) * 6, vy: Math.random() * 6, c: LIGHT(who), life: 1.1, size: .2, to: k => k > .25 ? V3(m.x, m.y + 1, 0) : V3(x, y + 3.4, 0) }); }
// ---- plasma: gathers in the lens, crosses the water in a blink, and bursts
const FIRE = { go: 1, hit: 1.14 }, VIOLET = COL('#9a6bff'); let bolt = null;
const arming = () => dying[by(/plasma/)], under = () => dying[by(/stomp/)];
function blasted(who, d) {
  const y = d.y + .5; Game.hold = .13; Game.flash = .9; quake(1); for (const [c, r] of [[SPARK.pale, 1.6], [SPARK.ice, 3.2], [VIOLET, 4.8]]) ringAt(d.x, y, c, r); Sound.play('blast', pan(d.x)); World.ripple(d.x, -6, 3);
  sparks.burst(d.x, y, .4, 110, { c: SPARK.ice, v: 13, drag: 2.6, life: 1, size: .2 }); sparks.burst(d.x, y, .4, 70, { c: VIOLET, v: 8, drag: 1.6, life: 1.4, size: .24 }); sparks.burst(d.x, y, .3, 40, { c: SPARK.dust, v: 7, up: 3, drag: 1.8, life: 1.5, size: .7 }); sparks.burst(d.x, y, .5, 36, { c: LIGHT(who), v: 6, up: 5, g: 6, life: 1.6, size: .15 }); scrap(d.x, y, 10); wisp(who, d.x, y);
}
function plasma(t) {
  if (!bolt) { const add = (c, k) => new THREE.MeshBasicMaterial({ color: c.clone().multiplyScalar(k), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), mesh = (g, m) => { const o = new THREE.Mesh(g, m); o.visible = false; o.frustumCulled = false; o.renderOrder = 9; Gfx.scene.add(o); return o; }, ball = new THREE.IcosahedronGeometry(1, 3), rod = new THREE.CylinderGeometry(1, 1, 1, 14, 1, true); bolt = { core: mesh(ball, add(SPARK.pale, 2.4)), halo: mesh(ball, add(VIOLET, .9)), ray: mesh(rod, add(SPARK.ice, 2)), glow: mesh(rod, add(VIOLET, .7)) }; }
  const d = arming() || Game.ray, q = d ? d.t : 99, { core, halo, ray, glow } = bolt, k = clamp((q - FIRE.go) / (FIRE.hit - FIRE.go), 0, 1), after = clamp((q - FIRE.hit) / .34, 0, 1); for (const o of [core, halo]) o.visible = q > .08 && q < FIRE.hit; for (const o of [ray, glow]) o.visible = q >= FIRE.go && after < 1; if (!d || after >= 1) return;
  const from = giant.eye, to = V3(d.x, d.y + .55, 0), at = from.clone().lerp(to, k), grow = clamp(q / FIRE.go, 0, 1), r = (.12 + .62 * grow * grow) * (1 + .13 * Math.sin(t * 61)); core.position.copy(at); core.scale.setScalar(r * .62); halo.position.copy(at); halo.scale.setScalar(r * 1.5 * (1 + .1 * Math.sin(t * 43)));
  if (q < FIRE.go) { for (let i = 0; i < 4; i++) { const a = Math.random() * 6.28, w = 1.6 + Math.random() * 2.2; sparks.add(from.x + Math.cos(a) * w, from.y + Math.sin(a) * w, from.z + 1, { c: i % 2 ? SPARK.ice : VIOLET, life: .4, size: .15, to: () => giant.eye }); } quake(.02 + grow * .05); }
  if (q >= FIRE.go) { const len = from.distanceTo(at), mid = from.clone().lerp(at, .5), turn = new THREE.Quaternion().setFromUnitVectors(UPV, at.clone().sub(from).normalize()); for (const [o, w] of [[ray, .17], [glow, .5]]) { o.position.copy(mid); o.quaternion.copy(turn); o.scale.set(w * (1 - after), Math.max(.01, len), w * (1 - after)); } for (let i = 0; i < 7; i++) { const p = from.clone().lerp(at, Math.random()); sparks.add(p.x + (Math.random() - .5) * .9, p.y + (Math.random() - .5) * .9, p.z, { c: Math.random() < .5 ? VIOLET : SPARK.pale, life: .3, size: .14, vx: (Math.random() - .5) * 4, vy: (Math.random() - .5) * 4 }); } }
}
function snatch() {      // the giant's side of it
  const who = clawed(); if (!who) return; const d = dying[who], k = d.t - d.grab; giant.o.visible = true; giant.turn = false; giant.goal = d.x - 2.6; giant.speed = 16; giant.quick = 11; giant.lit = 0;
  giant.z = approach(giant.z, -4.4, 7, 1 / 60); if (k < 0) { giant.crouchTo = 4.8; giant.reachV = 17; giant.reachTo = V3(d.x, d.y + .8, .1); giant.grab = -.5; giant.play('peer', .15); }
  else { const u = smooth(0, .75, k); giant.reachV = 14; giant.quick = 5; giant.crouchTo = lerp(4.8, 2.2, u); giant.reachTo = V3(d.x + .6 * u, d.y + .8 + 4.3 * u, .1 + 1.4 * u); giant.grab = k < LIFTED ? .3 : k < LIFTED + .3 ? .75 : -.5;
    if (d.how === 'fling') { const w = smooth(.3, TOSS.go - .18, k), f = smooth(TOSS.go - .18, TOSS.go + .06, k), e = smooth(TOSS.go + .3, TOSS.go + .9, k); giant.reachV = 24; giant.crouchTo = lerp(2.2, .6, f); giant.reachTo.add(V3(-4.6 * w + 9.5 * f - 3 * e, -1.6 * w + 5.2 * f, -1 * w - 2.5 * f)); giant.grab = k < TOSS.go ? .3 : -.6; } }
}
function tread() {      // the near foot goes up, hangs there, and comes down
  const d = under(); giant.stomp = null; if (!d) return; const y = groundAt(d.x) > -50 ? groundAt(d.x) : d.y, t = d.t, up = smooth(0, TREAD.up, t), down = clamp((t - TREAD.up) / (TREAD.hit - TREAD.up), 0, 1) ** 3, off = smooth(TREAD.off, TREAD.off + .6, t); if (off >= 1) return;
  giant.o.visible = true; giant.turn = false; giant.goal = d.x - 1.2; giant.speed = 16; giant.quick = 6; giant.lit = 0; giant.yawTo = .9; giant.z = approach(giant.z, -5, 6, 1 / 60); giant.crouchTo = 1.2 + 1.6 * down * (1 - off); giant.reachV = 8; giant.reachTo = V3(d.x - 1.5, y + 11 - 1.4 * down, -3); giant.play('idle', .2); giant.stomp = V3(d.x, y + 5.6 * up * (1 - down) + .12 + 4.4 * off, .1 - 3 * off);
}
function carried() { const who = clawed(); if (!who) return; const d = dying[who], h = who === 'fitch' ? fitch : dunn; if (d.t < d.grab || d.p0 || d.how === 'fling' && d.t >= d.grab + TOSS.go) return; d.p = giant.tip(); h.o.position.copy(d.p).add(V3(0, -S[who].h * .55, .1)); h.o.updateMatrixWorld(true); }

// ---- how the two of them act when the player is not driving
const SPOT = { x: 5, d: 9 };
function staging(dt, t) {
  const n = { look: null }, b = { look: null }, T = S.modeT, N = S.fitch, B = S.dunn, nh = wpos(fitch.b.head), bh = wpos(dunn.b.head);
  if (Game.state === 'choose') {      // side by side under the trees, each beneath their own column
    const w = clamp(Math.tan(Gfx.cam.fov * Math.PI / 360) * SPOT.d * clamp(1.75 / Gfx.cam.aspect, 1, 1.7) * Gfx.cam.aspect * .56, 1.4, 6);
    [n, b].forEach((o, i) => { const q = S.bodies[i]; q.x = q.px = SPOT.x + (i ? w : -w); q.y = q.py = groundAt(q.x); q.ground = true; o.yaw = i ? -.45 : .45; o.look = Game.who[i] ? Gfx.cam.position : i ? nh : bh; if (Game.t < Game.cheer[i]) o.pose = i ? 'punch2' : 'pulse'; }); return [n, b];
  }
  if (S.mode === 'heist') {      // the theft
    const c = heartAt(), perch = c.clone().add(V3(1.15, -.75, 1.1)); if (T < 3.4) { n.at = perch; n.yaw = -2.4; n.pose = 'reach'; n.look = c; if (Game.state === 'play' && Math.random() < .25) sparks.add(c.x + .6, c.y, c.z + .8, { c: SPARK.gold, vx: Math.random() * 3, vy: Math.random() * 3, g: 12, life: .5, size: .07 }); }
    else if (T < 4.3) { const k = (T - 3.4) / .9; n.at = perch.lerp(V3(B.x, B.y + 1.66, 0), k).add(V3(0, Math.sin(k * 3.14) * 1.7, 0)); n.yaw = 1.2; n.pose = 'fall'; }
    b.yaw = T < 4.4 ? -2.1 : T < 6.4 ? .5 : T < 8.4 ? -2 : 1.5; if (T < 4.2) b.pose = T > 2.9 ? 'hold' : 'idle'; b.look = T < 7 ? nh : giant.eye; if (T > 8.6) { n.pose = T < 8.85 ? 'jump' : 'fall'; b.yaw = 1.2; } if (T > 7) n.look = giant.eye; if (T > 4.3) n.yaw = T < 6.6 ? .6 : -2;
  }
  if (S.mode === 'plunge') { if (T < 3.4) { b.pose = 'fall'; n.pose = 'glide'; n.dy = 1.2 + T * .4; n.yaw = 1.9; b.yaw = .6; if (T > 1) for (let i = 0; i < 2; i++) sparks.add(N.x + (Math.random() - .5), N.y + 1.6, 0, { c: SPARK.warm, vy: 4, life: 1.2, size: .16, wob: 1 }); } else { b.pose = T < 6 ? 'sleep' : T < 8.7 ? 'wake' : 'kneel'; b.yaw = 1.1; n.pose = 'sleep'; n.yaw = -1; } }
  if (S.mode === 'falls') { if (T < 2.2) { b.pose = 'fall'; n.pose = 'fall'; } else if (T < 5.4) { b.pose = T < 4 ? 'sleep' : 'wake'; n.pose = T < 4.4 ? 'sleep' : 'wake'; b.yaw = 1.1; n.yaw = -1; } else n.look = b.look = V3(LEVEL.river.lip, 8, -4); }
  if (S.cradle) { b.look = nh; n.yaw = N.face * 1.2; n.at = V3(B.x + B.face * .62, B.y + 1.28, .5); } if (S.mode === 'rekindle' && !S.cradle) n.pose = T < 7.55 ? 'jump' : 'fall'; else if (S.mode === 'rekindle') { b.pose = 'cradle'; b.look = nh; if (T > 2 && Math.sin(t * 3.1) > .985) { ringAt(N.x, N.y + .3, SPARK.gold, .5 + T * .14); Sound.play('coo', 0, { who: 'dunn' }); } }
  if (S.mode === 'finale') { if (T > 26) { n.pose = b.pose = 'sit'; n.yaw = 2.5; b.yaw = 2.4; } else if (T > 1) { n.look = b.look = T < 8 ? giant.chest : V3(World.heart.x, World.heart.y, World.heart.z); if (T < 20) { n.yaw = b.yaw = 1.9; } } }
  [[N, B, n, 'reach'], [B, N, b, 'kneel']].forEach(([q, m, o, pose]) => { if (m.fell && !q.gone && q.ground && Math.abs(q.vx) < .6 && !q.act && Math.abs(m.fell.x - q.x) < 1.7) { o.pose = pose; o.yaw = m.fell.x > q.x ? 1.4 : -1.4; } });      // bend down to a fallen friend
  if (S.mode === 'play' && !S.cradle && !S.fight) { const g = giant.o.visible && giant.eye; n.look = g || (Math.abs(N.vx) < .5 ? bh : null); b.look = g || (Math.abs(B.vx) < .5 ? nh : null); }
  [[N, n], [B, b]].forEach(([q, o]) => { if (S.mode === 'play' && !q.gone && !q.ground && q.vy < -9 && !(groundAt(q.x) > -50)) { o.pose = 'fall'; o.spin = -q.face * (-q.vy - 9) * .75; sparks.add(q.x, q.y + .6, 0, { c: LIGHT(q.kind), life: .6, size: .2 }); } });      // over the edge: turning, trailing light
  const c = by(/claw|fling|plasma|stomp/); perish('fitch', n, dt); perish('dunn', b, dt); if (c && S.frozen > 0) { b.pose = 'hold'; b.look = nh; b.yaw = N.x > B.x ? 1.4 : -1.4; }      // Dunn reaches up and cannot reach
  return [n, b];
}
const footstep = b => { const wet = b.x > 126 && b.x < 221 && b.y < LEVEL.water.y + .9; Sound.play('step', pan(b.x), { who: b.kind, wet }); if (b.kind === 'dunn') sparks.burst(b.x, b.y + .05, .2, 3, { c: SPARK.dust, v: .8, up: .4, life: .5, size: .2 }); if (wet) World.ripple(b.x, 0, .35); };

// ---- camera: keeps both in frame, leads the run, and takes its time in the quiet moments
function camera(dt, t) {
  const N = S.fitch, B = S.dunn, al = [N, B].filter(b => !b.gone), P = al.length ? al : [N, B]; let x0 = Math.min(...P.map(b => b.x)), x1 = Math.max(...P.map(b => b.x)), x = (x0 + x1) / 2, y = P.reduce((a, b) => { if (b.ground) b.gy = b.y; return a + (S.mode === 'play' ? Math.max(b.y, (b.gy ?? b.y) - 1.6) : b.y); }, 0) / P.length, d = clamp(14.6 + (x1 - x0) * .78, 14.6, 28), h = 0, side = 0, k = 2.6;
  const v = P.reduce((a, b) => a + b.vx, 0) / P.length; x += v * .42; const T = S.modeT;
  if (Game.state === 'choose') { x = SPOT.x; y = groundAt(x); d = SPOT.d; h = -1.85; } else if (Game.state === 'title') { x = -1.6 + Math.sin(t * .13) * .5; y = .4; d = 15; h = .5; k = 1; } else if (S.mode === 'heist') { const a = smooth(5.6, 8, T); x = lerp(3.2, 4.4, a); y = .2; d = lerp(10.5, 23, a); h = lerp(.2, 4.6, a); k = 1.5; }
  if (S.fight) { const F = LEVEL.fights[S.fight.i], B = bossNow(); x = lerp(x, (F.from + F.to) / 2, .4); d = clamp(d, 15.5, 18.5); h = .9; if (B) { const show = B.st === 'rise' ? 1 : /dying|roar/.test(B.st) ? .75 : 0; x = lerp(lerp(x, B.x, .2), B.x, show * .8); d = lerp(clamp(d + 3, 19.5, 22.5), 16.5, show); h = .75; k = show ? 3.4 : 2.6; } } if (S.eye) { d = Math.max(d, 21); h = 2.3; if (arming()) { const q = arming(); x = q.x + clamp(giant.x - q.x, -8, 8) * .35; y = q.y; d = 18.5; h = 2; k = 3.2; } } if (S.hunt) { const g = clamp(x1 - S.hunt.x, 9, 19); d = Math.max(d, 17 + g * .62); x = x1 - g * .5 + 1.5; h = 3; k = 3.4; }
  if (Game.pass === 1 && giant.o.visible) { d = Math.max(d, 20); h = 1.6; k = 1.4; } if (S.mode === 'plunge') { d = T < 3.4 ? 14 : 9.5; h = T < 3.4 ? 0 : -.6; k = T < 3.4 ? 7 : 1.6; } if (S.cradle) { d = 11; h = -.3; k = 1.4; } if (S.mode === 'rekindle') { d = T < 6 ? 8 : 12; h = -.5; k = 1; }
  { const w = clawed(), f = ['fitch', 'dunn'].map(k => dying[k]).find(d => d && d.how === 'fell' && d.t < .9); if (w && !S.hunt) { const q = dying[w]; x = q.x + .4; y = q.y; d = q.t < q.grab ? 16 : 15; h = q.t < q.grab ? .8 : 2; k = 4.5; if (q.how === 'fling' && q.t > q.grab + TOSS.back) { x += 3.5; d = 20; h = 4.4; } } else if (f && !S.boss) { h -= 1.6; k = 4; } }
  if (S.boss && S.mode !== 'finale') { x = lerp(x, LEVEL.arena.x, .45); d = Math.max(d + 2, 22.5); h = 2.9; }
  if (S.boat.sail || S.mode === 'falls') { const Q = S.boat, big = Q.giant, near = Q.act && !/rise|sulk/.test(Q.act); x = S.mode === 'falls' ? lerp(Q.x, LEVEL.river.land, smooth(1.4, 3.5, T)) : Q.x + (big ? 0 : 1.6); y = S.mode === 'falls' ? Q.y : Q.y; d = S.mode === 'falls' ? (T < 1.6 ? 20 : 12.5) : big ? 22 : 17; h = S.mode === 'falls' ? (T < 1.6 ? 1.5 : 0) : Q.act === 'rise' ? 3.6 : big ? 2.7 : 1.2; k = S.mode === 'falls' ? 5 : 4; cam.x += Q.dx || 0; }
  if (S.mode === 'finale') { const a = smooth(2, 10, T), z = smooth(24, 34, T); x = lerp(lerp(LEVEL.arena.x - 2, 826, a), 823, z); d = lerp(lerp(21, 40, a), 19, z); h = lerp(lerp(2.5, 11, a), 4.4, z); k = .8; y = groundAt(LEVEL.arena.x); }
  if (Game.state === 'end') { k = .3; h = 6; d = 30; }
  if (S.mode === 'play') x = Math.max(x, 4); if (cam.keep) { cam.init = true; cam.keep = false; } if (!cam.init) { Object.assign(cam, { x, y, d, h, init: true }); } const e = r => 1 - Math.exp(-r * dt); cam.x += (x - cam.x) * e(k); cam.y += (y - cam.y) * e(/plunge|falls/.test(S.mode) && T < 3.6 ? 9 : k * .85); cam.d += (d - cam.d) * e(k * .5); cam.h += (h - cam.h) * e(k * .5);
  Game.shake = Math.max(0, Game.shake - dt * 1.5); const s = Game.shake * Game.shake * .5, q = f => (noise2(t * 17, f) - .5) * 2 * s, asp = clamp(1.75 / Gfx.cam.aspect, 1, 1.7), D = cam.d * asp;
  Gfx.cam.position.set(cam.x + q(1) + Math.sin(t * .31) * .1, cam.y + 3.1 + cam.h * 1.1 + D * .035 + q(5) + Math.sin(t * .23) * .06, D); G.uFar0.value = D; Gfx.cam.up.set(q(9) * .05, 1, 0); Gfx.cam.lookAt(cam.x + q(2) * .6, cam.y + 2.7 + cam.h + q(7) * .6, 0);
}

// ---- keys drawn beside whoever can use them, only until you have learned them
// The one thing that gets them past this spot: [who, key, word]. Shown until it is done, however often the key was used.
function task() {
  const N = S.fitch, B = S.dunn, near = Math.abs(N.x - B.x) < 2.25 && Math.abs(N.y - B.y) < 1.6, x = Math.max(N.x, B.x), on = S.on, lit = (o, r) => Math.hypot(o.x - N.x, o.y + 1 - N.y - .6) < r;
  if (S.eye && !N.gone && !B.gone && S.eye.t < EYE.look * 2.2) { const e = S.eye, i = S.solo ? S.lead : 0; if (e.drink) return [i, 'm', 'run while it drinks']; if ((e.warn || e.look) && !S.hidden) return [i, 'm', Math.abs(B.x - N.x) < 1.6 ? 'stand still together' : i ? 'hide behind stone' : 'hide by stone or Dunn']; if (e.look) return [i, '', 'stay hidden']; return null; }
  if (S.boat.sail) {
    const Q = S.boat, C = S.foes.find(f => f.k === 'claw' && !f.dead), T = S.drift.find(o => !o.done && o.k === 'trunk' && o.x > Q.x - 4 && o.x < Q.x + 11), me = S.solo ? S.lead : Net.on ? Net.me : -1, who = i => me >= 0 ? me : i;
    if (Q.stop === 'logs') return [1, 'h', 'smash the logs']; if (Q.stop === 'thorns') return [0, 'a', 'burn the thorns']; if (T) return [who(0), 'j', 'jump the trunk']; if (C) return C.open > 0 ? [0, 'h', 'strike its eye'] : [1, 'h', 'break its grip'];
    if (Q.act === 'rake') return [who(0), 'j', 'jump the claw']; if (Q.act === 'slam' && Q.t < HIT.slam) return [Q.p % 2, 'm', 'get out from under it']; if (Q.act === 'shots') return [who(0), 'm', 'keep moving']; if (Q.act === 'rocks') return [1, 'h', 'punch the rocks back']; if (!N.gone && S.drift.some(o => !o.done && o.k === 'lamp' && Math.abs(o.x - N.x) < 6)) return [0, 'a', 'wake the flower']; return null;
  }
  if (S.fight || S.boss || S.eye || S.hunt || S.cradle || N.gone || B.gone) return null;
  if (S.won[4] && x > 226 && x < 246) { if (!on.ferry) return lit(S.bowls.find(o => o.id === 'ferry'), 5.5) ? [0, 'a', 'light the lamp'] : [0, 'm', 'go to the lamp']; const i = [0, 1].find(i => S.bodies[i].x < S.boat.x - 4); if (i !== undefined && !(S.solo && S.lead !== i)) return [i, 'm', 'get on the boat']; }
  if (!on.bowl1 && x > 43.5 && x < 62) return B.carry ? [1, 'a', 'throw'] : N.y < 3 ? near ? [1, 'a', 'lift'] : [1, 'm', 'go to Fitch'] : lit(S.bowls[0], 5.5) ? [0, 'a', 'light the bowl'] : [0, 'm', 'go to the bowl'];
  const w = LEVEL.fights.findIndex((L, i) => !S.won[i] && x > L.to - 2 && x < L.to), late = N.x < B.x ? 0 : 1; if (w >= 0 && S.bodies[late].x < LEVEL.fights[w].from + 1.2) return S.solo ? null : [late, 'm', `come to ${NAMES[1 - late]}`];
  if (on.bowl1 && !(S.solo && !B.wait) && B.y < 3 && B.x > 38 && B.x < 50.5 && x < 66) return Math.abs(B.x - 48.6) < 1.5 ? [1, '', 'going up'] : [1, 'm', 'get on the lift'];
  const bl = S.blooms.find(o => !o.open && Math.abs(o.x - N.x) < 4.6 && Math.abs(o.y - N.y) < 5); if (bl) return [0, 'a', 'open the flower'];
  if (S.boulders[0].x < 95.8 && B.x > 80 && x < 100) return [1, 'm', 'push the boulder'];
  if (!on.lock && x > 547 && x < 562) return B.brace ? [0, 'm', 'stand on the plate'] : Math.abs(B.x - 552) < 1.6 ? [1, 'a', 'hold the gate up'] : [1, 'm', 'go to the gate'];
  if (on.lock && !on.press && x > 554 && x < 572) return [1, 'm', 'push the boulder'];
  if (on.press && x > 562 && x < 580) for (const i of [0, 1]) if (S.bodies[i].y < 1 && !(S.solo && S.lead !== i)) return Math.abs(S.bodies[i].x - 571) < 1.4 ? [i, '', 'going up'] : [i, 'm', 'get on the lift'];
  if (!S.cracks[0].broken && S.won[5] && x > 580 && x < 586) return Math.abs(B.x - 585) < 2.4 ? [1, 'a', 'smash the wall'] : [1, 'm', 'go to the wall'];
  if (!on.gears && x > 589 && x < 600) return lit(S.bowls.find(o => o.id === 'gears'), 5.5) ? [0, 'a', 'light the bowl'] : [0, 'm', 'go to the bowl'];
  if (!on.twin && S.won[6] && x > 616 && x < 630) { const p = S.buttons.filter(o => /twin/.test(o.id)), at = (o, i) => Math.abs(o.x - S.bodies[i].x) < .8, L = S.lead; if (p.some(o => !at(o, 0) && !at(o, 1))) return [p.some(o => at(o, L) && !at(o, 1 - L)) ? 1 - L : L, 'm', 'stand on the other plate']; }
  return null;
}
const WORD = { finish: 'throw her in!', both: 'get close together', chokeit: 'pulse its mouth',  chip: 'break armour', core: 'strike the core', hurl: 'throw at them', dash: 'strike', swing: 'punch', jam: 'pulse to stun', pulse: 'pulse', brace: 'hold', slam: 'slam', throw: 'throw', jump: 'jump', pin: 'pin the claw', lift: 'lift', move: 'move', carry: 'carry Fitch' };
function hints() {
  const N = S.fitch, B = S.dunn, u = Game.used, out = [], K = (i, k) => cap(S.solo || Net.on ? isPad(Game.device) ? Game.device : 'alone' : Game.who[i], k);
  if (Game.state === 'play' && S.mode === 'play' && !S.retry) {
    const dist = Math.hypot(N.x - B.x, N.y - B.y), lead = Net.on ? Net.me : S.lead, mine = i => !(S.solo || Net.on) || lead === i, add = (i, k, id, max = 2) => { if (mine(i) && (u[id] || 0) < max && !out.some(o => o.i === i)) out.push({ i, t: K(i, k), w: WORD[id] }); }, T = task(), other = S.bodies[1 - S.lead];
    if (T) { const [i, k, w] = T; if (mine(i)) out.push({ i, t: k && K(i, k), w }); else if (S.solo && !B.carry) out.push({ i: S.lead, t: K(0, 't'), w: `be ${i ? 'Dunn' : 'Fitch'}` }); }
    else if (S.solo && other.wait && !S.fight && !S.boss && !other.gone && Math.abs(other.x - S.bodies[S.lead].x) > 7) out.push({ i: S.lead, t: K(0, 'd'), w: `call ${S.lead ? 'Fitch' : 'Dunn'}` });
    if (Math.abs(B.vx) + Math.abs(N.vx) > 3) u.move = (u.move || 0) + 1 / 150;
    if (S.cradle) add(Net.on ? Net.me : 1, 'm', 'carry', 1);
    else {
      add(0, 'm', 'move', 1); add(1, 'm', 'move', 1); const live = foes(), husk = live.find(f => (f.k === 'husk' || f.k === 'stoker') && Math.abs(f.x - B.x) < 9), big = live.find(f => f.k === 'stoker'), g = live.find(f => !f.armor && Math.abs(f.x - N.x) < 6), g2 = live.find(f => Math.abs(f.x - B.x) < 5), many = live.length > 2, bowl = S.bowls.find(o => !o.done && Math.hypot(o.x - N.x, o.y - N.y) < 4.5), bl = S.blooms.find(o => !o.open && Math.abs(o.x - N.x) < 5.5 && Math.abs(o.y - N.y) < 5);
      if (big && big.st === 'last') { if (B.carry) add(1, 'h', 'finish', 99); else add(1, dist < 2.2 ? 'a' : 'm', dist < 2.2 ? 'lift' : 'both', 99); add(0, 'm', 'both', 99); } if (big && big.st === 'breath' && big.t < TELL.breath[0] && Math.hypot(big.x - N.x, big.y - N.y) < 6.5) add(0, 'a', 'chokeit', 9);
      if (husk && husk.armor) add(1, 'h', 'chip', 5); if (husk && husk.open) add(0, 'h', 'core', 3); if (B.carry && live.some(f => Math.hypot(f.x - B.x, f.y - B.y) < 11)) add(1, 'h', 'hurl', 3); if (g) add(0, 'h', 'dash', 5); if (g2) add(1, 'h', 'swing', 8); if (g && many) add(0, 'a', 'jam', 3); if (bowl) add(0, 'a', 'pulse', 4); if (bl) add(0, 'a', 'pulse', 5); if (S.gates.some(g => g.brace && !g.open && Math.abs(g.x - B.x) < 1.7)) add(1, 'a', 'brace', 2); if (S.cracks.some(c => !c.broken && Math.abs(c.x - B.x) < 3)) add(1, 'a', 'slam', 6);
      if (B.carry) add(1, 'a', 'throw', 2); else if (dist < 1.7 && B.x > 43 && B.x < 50 && !S.on.bowl1) add(1, 'a', 'lift', 2); if (N.x > 38 && N.x < 47) { add(0, 'j', 'jump', 3); add(1, 'j', 'jump', 3); } if (S.boss && S.boss.state === 'down' && Math.abs(B.x - S.boss.mark) < 4) add(1, 'a', 'pin', 9); if (S.boss && S.boss.state === 'pinned' && dist < 1.8 && !B.carry) add(1, 'a', 'lift', 9);
    }
  }
  for (const i of [0, 1]) { const el = $('#h' + i), o = out.find(o => o.i === i), b = S.bodies[i]; el.classList.toggle('on', !!o && !b.gone); if (o) { const tx = o.t + '|' + o.w; if (el.tx !== tx) { el.tx = tx; el.innerHTML = `${o.t || ''} ${o.w}`; } const p = V3(b.x, b.y + b.h + (i ? .95 : .75), 0).project(Gfx.cam); el.style.transform = `translate(${(p.x * .5 + .5) * innerWidth}px,${(-p.y * .5 + .5) * innerHeight}px) translate(-50%,-100%)`; } }
  const w = $('#who'); for (const i of [0, 1]) { const b = S.bodies[i], el = $('#p' + i), on = Game.state === 'play' && S.mode === 'play' && !S.cradle && !(b.gone > 0 && !b.fell) && (S.fight || S.boss || S.boat.giant || b.hp < b.max || foes().some(f => Math.abs(f.x - b.x) < 6)); el.classList.toggle('on', !!on); if (el.children.length !== b.max) el.innerHTML = '<i></i>'.repeat(b.max); [...el.children].forEach((c, k) => c.classList.toggle('f', k < b.hp)); if (on) { const p = V3(b.x, b.y - (i ? .62 : .28), 0).project(Gfx.cam); el.style.transform = `translate(${(p.x * .5 + .5) * innerWidth}px,${(-p.y * .5 + .5) * innerHeight}px) translate(-50%,0)`; } }
  w.hidden = !((S.solo || Net.on) && !S.cradle && Game.state === 'play' && S.mode === 'play'); if (!w.hidden) { const who = Net.on ? Net.me : S.lead, b = S.bodies[who], p = V3(b.x, b.y + b.h + .28, 0).project(Gfx.cam); w.style.transform = `translate(${(p.x * .5 + .5) * innerWidth}px,${(-p.y * .5 + .5) * innerHeight}px) translate(-50%,-100%)`; w.style.opacity = b.gone ? 0 : out.some(o => o.i === who) ? 0 : .8; }
}
// its name when it arrives, then what is left of it: three lots of core, and over them the plates
function bossBar() {
  const B = Game.state === 'play' && S.mode === 'play' ? bossNow() : null, el = $('#boss'); el.classList.toggle('on', !!B && B.st !== 'dying' && (B.st !== 'rise' || B.t > 1.9)); el.classList.toggle('card', !!B && B.st === 'rise'); if (!B) return;
  const w = Math.max(0, B.hp / B.max) * 100, p = B.armor / PLATES[B.tier] * 100; if (el.w !== w) { el.w = w; $('#boss .core').style.width = w + '%'; } if (el.p !== p) { el.p = p; $('#boss .iron').style.width = p + '%'; } el.classList.toggle('open', B.open > 0 || B.st === 'last');
}
function score() {
  const a = World.nameAt(cam.x), m = S.mode, th = /title|choose/.test(Game.state) ? 'title' : Game.state === 'end' || (m === 'finale' && S.modeT > 8) ? 'dawn' : m === 'finale' ? 'none' : S.boss ? 'giant' : m === 'rekindle' && S.modeT > 5.5 ? 'hope' : S.cradle || m === 'plunge' || m === 'rekindle' ? 'fading' : S.fight ? (B => B ? /dying/.test(B.st) || B.st === 'rise' && B.t < 1 ? 'none' : B.tier === 2 ? 'inferno' : 'stoker' : LEVEL.fights[S.fight.i].waves[0][0][0] === 'stoker' ? 'none' : 'brawl')(bossNow()) : S.mode === 'falls' ? (S.modeT < 1.6 ? 'torrent' : 'none') : S.boat.giant && S.boat.sail ? 'torrent' : S.hunt ? 'hunt' : S.eye || Game.pass === 1 ? 'watched' : m === 'heist' ? S.modeT < 3.4 ? 'alone' : S.modeT < 7 ? 'none' : 'watched' : a === 'heart' ? 'hope' : a; Sound.theme(th);
  Sound.heat(S.eye ? Game.heat || .5 : S.boss ? Game.heat || .5 : S.fight ? .4 + .3 * S.fight.wave : clamp((S.motes / 30), 0, 1)); Sound.air({ forest: .03, marsh: .025, river: .03, cave: .01, ridge: .05, heart: .02 }[a] * (.65 + .35 * Math.sin(Game.t * .7 + cam.x * .12)), a === 'marsh' ? .14 : a === 'river' ? .2 : a === 'cave' ? .05 : 0, S.eye || S.hunt ? .5 : a === 'cave' ? .08 : S.boss && m !== 'finale' ? .4 : 0);
}

// ---- each frame
function frame(now) {
  requestAnimationFrame(frame); if (now < Game.next - 3) return; Game.next = Math.max(Game.next + 1000 / 60, now - 4); const real = now - Game.last; Game.last = now;      // 60 a second, also on a 120 or 144 Hz screen
  if (Game.state !== 'load') readPads(); if (Game.state === 'pause') return; const raw = clamp(real / 1000, 0, .1); let dt = raw;
  if (Game.hold > 0) { Game.hold -= raw; dt = raw * .08; } if (S.boss && S.mode === 'finale' && S.modeT < 1.2) dt = raw * .45;
  const t = Game.t += dt; G.uTime.value = t;
  if (!/title|choose/.test(Game.state)) {
    Game.acc += dt; let first = true; while (Game.acc >= DT) { for (const b of S.bodies) { b.px = b.x; b.py = b.y; } Game.bx = S.boat.x; if (Net.on) Net.tick(inputs(first)); else step(inputs(first)); first = false; Game.acc -= DT; happen(); for (const b of S.bodies) if (Math.abs(b.x - b.px) > 1.5 || Math.abs(b.y - b.py) > 1.5) { b.px = b.x; b.py = b.y; } }
    if (Net.on) { Net.ease(dt); $('#slow').classList.toggle('on', Net.wait > .8); }
  }
  const k = clamp(Game.acc / DT, 0, 1), [on, ob] = staging(dt, t); G.uTick = k; on.dy = (on.dy || 0) + World.heave(S.fitch.x); ob.dy = (ob.dy || 0) + World.heave(S.dunn.x); on.foot = ob.foot = footstep;
  if (S.mode === 'finale') { const T = S.modeT; World.heart.k = smooth(8, 13, T); Game.dawn = smooth(9, 21, T); } else Game.dawn = S.mode === 'heist' ? .5 * (1 - smooth(4.8, 7, S.modeT)) : 0;
  World.mood(cam.x, cam.y, Game.dawn); SPARK.dust.copy(G.uHor.value).lerp(G.uAmbU.value, .5).multiplyScalar(.16); dunn.update(S.dunn, dt, k, ob); fitch.update(S.fitch, dt, k, on); dunn.grip(dt); G.uPush.value[0].set(S.fitch.x, S.fitch.y + .3, 0); G.uPush.value[1].set(S.dunn.x, S.dunn.y + .4, 0);
  for (const f of S.foes) if (!f.art && !f.dead && f.k !== 'claw') { f.art = foeArt[f.k].find(a => !a.foe) || foeArt.make(f.k); f.art.take(f); } for (const k of MACHINES) for (const a of foeArt[k]) if (a.foe) { if (a.foe.dead) a.die(dt, burstFoe); else if (!S.foes.includes(a.foe)) { a.foe.art = null; a.drop(); } else a.update(dt, t, plateOff); }
  bolts.forEach((m, i) => { const q = S.bolts[i]; m.visible = !!q; if (q) { m.geometry = q.rock ? World.geo.rock_a : foeArt.bolt; m.material = q.rock ? World.m.rock : foeArt.glow; if (q.rock) m.rotation.set(q.t * 5, q.t * 3, 0); m.position.set(q.x, q.y, q.back ? -q.t * 14 : q.rock ? Math.min(0, -7 + q.t * 7) : 0); m.scale.setScalar(q.rock ? foeArt.rock : 1 + .25 * Math.sin(t * 40)); sparks.add(q.x, q.y, m.position.z, { c: q.mine ? SPARK.pale : SPARK.red, life: .35, size: .17 }); } }); stepRings(dt); if (S.fitch.dash > 0) for (let i = 0; i < (S.fitch.comet ? 5 : 3); i++) sparks.add(S.fitch.x + (Math.random() - .5) * .4, S.fitch.y + .5 + (Math.random() - .5) * .4, 0, { c: S.fitch.comet ? SPARK.gold : SPARK.warm, life: .4, size: S.fitch.comet ? .3 : .17 }); for (const b of S.bodies) if (b.fell && Math.random() < .25 + b.fell.help * .5) { const a = Math.random() * 6.28; sparks.add(b.fell.x + Math.cos(a) * .9, groundAt(b.fell.x) + .1, Math.sin(a) * .5, { c: SPARK.warm, vy: 1 + b.fell.help * 2, life: .9, size: .12 }); }
  World.update(dt, t, cam.x); direct(dt, t); camera(dt, t); lighting(dt, t); stepBits(dt); S.lights.forEach((l, i) => { const m = motes[i]; m.visible = !l.got && Math.abs(l.x - cam.x) < 40; if (m.visible) { m.position.set(l.x + Math.sin(t * .8 + i) * .12, l.y + Math.sin(t * 1.4 + i * 2) * .14, 0); m.rotation.y = t * 1.7 + i; if (Math.random() < .03) sparks.add(m.position.x, m.position.y, 0, { c: SPARK.gold, vy: .5, life: 1.2, size: .07, wob: .6 }); } });
  sparks.step(dt, t); const area = World.nameAt(cam.x), du = dust.material.uniforms; du.uH.value = Gfx.main.height * 1.7; du.uC.value.lerp({ forest: SPARK.teal, marsh: SPARK.ice, river: SPARK.pink, cave: SPARK.dark, ridge: SPARK.gold, heart: Game.dawn > .4 ? SPARK.warm : SPARK.ice }[area], .02); du.uRush.value += dt * (area === 'ridge' ? 7 : .3); G.uWind.value = approach(G.uWind.value, area === 'ridge' ? 2.4 : area === 'cave' ? .25 : 1, 1, dt);
  Game.ouch = Math.max(0, (Game.ouch || 0) - dt * 2.5); Game.black = Math.max(0, (Game.black || 0) - dt * 1.6); Gfx.black = 1 - Game.black; if (S.retry > 0 && S.retry < .5) Gfx.black = Math.min(Gfx.black, S.retry * 2); Gfx.bloom = .11 + Game.flash * .5; Gfx.vig = (S.eye || S.hunt || S.fight ? 1.6 : 1.2) + Game.ouch * 1.4; Gfx.sat = S.cradle ? .8 : 1.14;
  hints(); bossBar(); score(); Gfx.render(V3(cam.x, cam.y, 0)); Gfx.adapt(real); Game.frames = (Game.frames || 0) + 1;
}
for (const k of ['pointerdown', 'keydown']) addEventListener(k, wake);
Net.init(); boot();
