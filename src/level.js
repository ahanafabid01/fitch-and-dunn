// The journey, left to right. x = metres travelled, y = height. A gap between spans is a fall.
const LEVEL = {
  spans: [
    [[-24, 6], [-16, 4], [-8, 1], [0, 0], [12, 0], [20, .8], [27, .3], [34, -.6], [37, -.9], [41, -.3], [50, 0], [50.02, 3.4], [62, 3.4], [66, 3]],
    [[75, 3.2], [84, 3], [98, 3], [98.02, 5.9], [112, 5.6], [123, 5.6], [126, 4.8], [130, 3.3], [134, 3.1]],
    [[147, 3.1], [159, 3.3], [159.02, 7.4], [165, 7.2], [170, 5], [174, 3.2], [214, 3], [222, 2.6], [229, 2.9], [236.4, 2.9]],
    [[526, -4.3], [533, -4], [572.5, -4], [572.52, 1.4], [584, 1.4], [596, 1.2]],
    [[616, 2], [634, 2], [646, 3], [656, 3.4]],
    [[659.2, 3.4], [672, 4.4]],
    [[675.2, 4.4], [680, 4.4]],
    [[696, 4.4], [713, 5], [713.02, 9], [724, 8.4]],
    [[730, 8.4], [742, 8]],
    [[756, -9], [762, -14], [770, -15], [790, -15.4], [860, -15], [872, -11], [890, -4]],
  ],
  ceiling: [[532, 9], [540, 6.5], [550, 4.6], [562, 5], [576, 9.5], [590, 9], [606, 12], [622, 10.5], [630, 9], [636, 12]],
  water: { from: 126, to: 518, y: 2.55 },
  // the crossing: a lamp to light, a boat to share, and something in the water. x is where the middle of the boat is when it happens
  river: { from: 236.4, dock: 241.3, deck: 3, lip: 519, land: 532, meet: 306, falls: [[288, -54, 5], [352, -58, 8], [428, -54, 5], [476, -58, 9]],
    beats: [[306, 'rise'], [321, 'slam'], [331, 'slam'], [341, 'rake'], [351, 'board'], [379, 'rocks'], [395, 'shots'], [409, 'slam'], [424, 'any'], [440, 'rake'], [450, 'rocks'], [465, 'shots'], [478, 'any'], [488, 'grab']],
    drift: [[251, 'lamp'], [259, 'lamp'], [267, 'lamp'], [283, 'logs'], [296, 'trunk'], [310, 'thorns'], [372, 'trunk'], [424, 'logs'], [437, 'lamp'], [452, 'thorns'], [478, 'trunk']] },
  // things that act. id links a switch to what it drives
  lifts: [{ x: 48.6, y0: .14, y1: 3.4, id: 'bowl1' }, { x: 571, y0: -3.86, y1: 1.4, id: 'press' },
    { rot: 1, cx: 600.4, cy: .9, r: 2.1, a: 0, id: 'gears' }, { rot: -1, cx: 606.4, cy: 1.3, r: 2.1, a: 3.14, id: 'gears' }, { rot: 1, cx: 612.2, cy: 1.7, r: 1.9, a: 1.2, id: 'gears' }],
  bowls: [{ x: 57, y: 3.4, id: 'bowl1' }, { x: 234.6, y: 2.9, id: 'ferry' }, { x: 593, y: 1.25, id: 'gears' }],
  buttons: [{ x: 557, y: -4, id: 'lock', keep: true }, { x: 566, y: -4, id: 'press' }, { x: 620, y: 2, id: 'twinA' }, { x: 625, y: 2, id: 'twinB' }],
  gates: [{ x: 552, y: -4, h: 3.4, id: 'lock', brace: true }, { x: 629, y: 2, h: 3.4, id: 'twin' }],
  cracks: [{ x: 585, y: 1.4, h: 4 }],
  boulders: [{ x: 87, y: 3, to: 97.05 }, { x: 561, y: -4, to: 566 }],
  blooms: [{ x: 68.9, y: 3.1 }, { x: 72.4, y: 3.4 }, { x: 727, y: 8.5 }],
  lilies: [{ x: 136.6, y: 2.75 }, { x: 140.2, y: 2.75 }, { x: 143.9, y: 2.75 }],
  bouncers: [{ x: 156.4, y: 3.25 }, { x: 710.6, y: 4.95 }],
  planks: [...Array.from({ length: 8 }, (_, i) => ({ x: 681 + i * 2, y: 4.4 })), ...Array.from({ length: 7 }, (_, i) => ({ x: 743 + i * 2, y: 8 - Math.sin((i + .5) / 7 * Math.PI) * .5 }))],
  glooms: [{ x: 82, a: 79.5, b: 84.8 }, { x: 177, a: 174.5, b: 180.5 }, { x: 590, a: 588.4, b: 592 }],   // these wander; the rest lie in wait
  // ambushes: iron closes behind you and opens when every machine is down. [kind, where between the walls 0..1]
  fights: [
    { from: 14, to: 28, waves: [[['gloom', .8]], [['gloom', .25], ['gloom', .85]]] },
    { from: 53.5, to: 65.4, waves: [[['gloom', .75], ['gloom', .92]], [['gloom', .1], ['gloom', .6], ['gloom', .9]], [['gloom', .08], ['gloom', .4], ['gloom', .7], ['gloom', .95]]] },
{ from: 101, to: 123.5, waves: [[['stoker', .72]]] },      // the Stoker's yard
    { from: 147.6, to: 157.8, waves: [[['gloom', .8], ['shade', .6]], [['gloom', .15], ['gloom', .85], ['shade', .5]], [['shade', .2], ['shade', .8], ['gloom', .5]]] },
    { from: 214, to: 229, waves: [[['shade', .7], ['shade', .9]], [['gloom', .1], ['gloom', .6], ['gloom', .9], ['shade', .75]], [['shade', .1], ['shade', .5], ['shade', .9], ['gloom', .3], ['gloom', .7]]] },
    { from: 573.2, to: 584, waves: [[['husk', .8]], [['husk', .85], ['gloom', .15], ['gloom', .6]], [['husk', .1], ['husk', .9]]] },
    { from: 616.4, to: 626.4, waves: [[['husk', .8], ['shade', .5]], [['husk', .15], ['husk', .88], ['shade', .5]], [['husk', .85], ['gloom', .1], ['gloom', .5], ['shade', .3], ['shade', .7]]] },
    { from: 788.6, to: 800.4, waves: [[['gloom', .5], ['gloom', .7], ['gloom', .92]], [['husk', .85], ['shade', .2], ['shade', .7]], [['husk', .12], ['husk', .9], ['gloom', .5], ['shade', .6]]] },
  ],
  seals: [[50, 'bowl1'], [552, 'lock'], [572.5, 'press'], [585, 'crack'], [606, 'gears'], [629, 'twin']],   // nobody floats past a puzzle that is still shut
  covers: [190, 198, 206],
  eye: { from: 183, to: 212 },
  hunt: { from: 640, to: 743 },
  fall: 751, land: 765, rekindle: 788,
  arena: { from: 800, to: 832, x: 816 },
  murals: [{ x: 106, y: 5.7, kind: 'mural_a' }, { x: 578.5, y: 1.4, kind: 'mural_b' }],
  checkpoints: [7, 40, 52, 64, 77, 99.5, 126, 149, 161, 172.5, 182, 215, 230.5, 336, 446, 533, 547, 558.5, 574, 586, 594, 617.5, 635, 661.5, 697.5, 715, 731.5, 772, 790, 802],
  // loose coins, lying and hanging where a jump, glide or throw would take you
  motes: [[10, 1.4], [16, 1.9], [23, 2.4], [30, 1.6], [45, 2.6], [52, 5.6], [59, 5], [67.4, 5.6], [70.7, 6.4], [74, 5.6], [80, 4.6], [92, 5], [97, 7.4], [104, 7.4], [111, 7.2], [120, 6.6], [135, 5], [138.4, 5.4], [142, 5.6], [146, 5], [156.4, 7.4], [156.4, 9.4], [163, 9], [168, 8], [186, 4.4], [194, 4.4], [202, 4.4], [210, 4.4], [226, 4.6], [248, 5.8], [255, 6.6], [263, 5.8], [271, 6.6], [288, 5.8], [303, 6.2], [540, -.6], [550, -2.4], [563, -.6], [571, .4], [576, 3.6], [590, 3.4], [598, 4.6], [603.4, 5.4], [609.3, 5.6], [615, 5], [623, 4.4], [645, 5], [658, 6], [674, 7], [688, 6.6], [704, 6.6], [710.6, 9.6], [720, 11], [727, 11], [738, 10.2]],
  areas: [
    { x: 0, name: 'forest' }, { x: 122, name: 'marsh' }, { x: 236, name: 'river' }, { x: 535, name: 'cave' }, { x: 633, name: 'ridge' }, { x: 756, name: 'heart' },
  ],
};
if (typeof module !== 'undefined') module.exports = LEVEL;
