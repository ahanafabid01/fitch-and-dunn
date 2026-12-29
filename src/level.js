// The journey, left to right. x = metres travelled, y = height. A gap between spans is a fall.
const LEVEL = {
  spans: [
    [[-24, 6], [-16, 4], [-8, 1], [0, 0], [12, 0], [20, .8], [27, .3], [34, -.6], [37, -.9], [41, -.3], [50, 0], [50.02, 3.4], [62, 3.4], [66, 3]],
    [[75, 3.2], [84, 3], [98, 3], [98.02, 5.9], [112, 5.6], [124, 4.5], [130, 3.3], [134, 3.1]],
    [[147, 3.1], [159, 3.3], [159.02, 7.4], [165, 7.2], [170, 5], [174, 3.2], [214, 3], [222, 2.6], [230, 1], [236, -1], [246, -4], [272.5, -4], [272.52, 1.4], [284, 1.4], [296, 1.2]],
    [[316, 2], [334, 2], [346, 3], [356, 3.4]],
    [[359.2, 3.4], [372, 4.4]],
    [[375.2, 4.4], [380, 4.4]],
    [[396, 4.4], [413, 5], [413.02, 9], [424, 8.4]],
    [[430, 8.4], [442, 8]],
    [[456, -9], [462, -14], [470, -15], [490, -15.4], [560, -15], [572, -11], [590, -4]],
  ],
  ceiling: [[232, 9], [240, 6.5], [250, 4.6], [262, 5], [276, 9.5], [290, 9], [306, 12], [322, 10.5], [330, 9], [336, 12]],
  water: { from: 126, to: 221, y: 2.55 },
  // things that act. id links a switch to what it drives
  lifts: [{ x: 48.6, y0: .02, y1: 3.4, id: 'bowl1' }, { x: 271, y0: -3.98, y1: 1.4, id: 'press' },
    { rot: 1, cx: 300.4, cy: .9, r: 2.1, a: 0, id: 'gears' }, { rot: -1, cx: 306.4, cy: 1.3, r: 2.1, a: 3.14, id: 'gears' }, { rot: 1, cx: 312.2, cy: 1.7, r: 1.9, a: 1.2, id: 'gears' }],
  bowls: [{ x: 57, y: 3.4, id: 'bowl1' }, { x: 293, y: 1.25, id: 'gears' }],
  buttons: [{ x: 257, y: -4, id: 'lock', keep: true }, { x: 266, y: -4, id: 'press' }, { x: 320, y: 2, id: 'twinA' }, { x: 325, y: 2, id: 'twinB' }],
  gates: [{ x: 252, y: -4, h: 3.4, id: 'lock', brace: true }, { x: 329, y: 2, h: 3.4, id: 'twin' }],
  cracks: [{ x: 285, y: 1.4, h: 4 }],
  boulders: [{ x: 87, y: 3, to: 97.05 }, { x: 261, y: -4, to: 266 }],
  blooms: [{ x: 68.9, y: 3.1 }, { x: 72.4, y: 3.4 }, { x: 427, y: 8.5 }],
  lilies: [{ x: 136.6, y: 2.75 }, { x: 140.2, y: 2.75 }, { x: 143.9, y: 2.75 }],
  bouncers: [{ x: 156.4, y: 3.25 }, { x: 410.6, y: 4.95 }],
  planks: [...Array.from({ length: 8 }, (_, i) => ({ x: 381 + i * 2, y: 4.4 })), ...Array.from({ length: 7 }, (_, i) => ({ x: 443 + i * 2, y: 8 - Math.sin((i + .5) / 7 * Math.PI) * .5 }))],
  glooms: [{ x: 82, a: 79.5, b: 84.8 }, { x: 177, a: 174.5, b: 180.5 }, { x: 290, a: 288.4, b: 292 }],   // these wander; the rest lie in wait
  // ambushes: iron closes behind you and opens when every machine is down. [kind, where between the walls 0..1]
  fights: [
    { from: 14, to: 28, waves: [[['gloom', .8]], [['gloom', .25], ['gloom', .85]]] },
    { from: 53.5, to: 65.4, waves: [[['gloom', .75], ['gloom', .92]], [['gloom', .1], ['gloom', .6], ['gloom', .9]], [['gloom', .08], ['gloom', .4], ['gloom', .7], ['gloom', .95]]] },
    { from: 108, to: 123, waves: [[['gloom', .75], ['shade', .9]], [['gloom', .15], ['shade', .5], ['shade', .85]], [['gloom', .08], ['gloom', .5], ['gloom', .92], ['shade', .7]]] },
    { from: 147.6, to: 157.8, waves: [[['gloom', .8], ['shade', .6]], [['gloom', .15], ['gloom', .85], ['shade', .5]], [['shade', .2], ['shade', .8], ['gloom', .5]]] },
    { from: 214, to: 229, waves: [[['shade', .7], ['shade', .9]], [['gloom', .1], ['gloom', .6], ['gloom', .9], ['shade', .75]], [['shade', .1], ['shade', .5], ['shade', .9], ['gloom', .3], ['gloom', .7]]] },
    { from: 273.2, to: 284, waves: [[['husk', .8]], [['husk', .85], ['gloom', .15], ['gloom', .6]], [['husk', .1], ['husk', .9]]] },
    { from: 316.4, to: 326.4, waves: [[['husk', .8], ['shade', .5]], [['husk', .15], ['husk', .88], ['shade', .5]], [['husk', .85], ['gloom', .1], ['gloom', .5], ['shade', .3], ['shade', .7]]] },
    { from: 488.6, to: 500.4, waves: [[['gloom', .5], ['gloom', .7], ['gloom', .92]], [['husk', .85], ['shade', .2], ['shade', .7]], [['husk', .12], ['husk', .9], ['gloom', .5], ['shade', .6]]] },
  ],
  seals: [[50, 'bowl1'], [252, 'lock'], [272.5, 'press'], [285, 'crack'], [306, 'gears'], [329, 'twin']],   // nobody floats past a puzzle that is still shut
  covers: [190, 198, 206],
  eye: { from: 183, to: 212 },
  hunt: { from: 340, to: 443 },
  fall: 451, land: 465, rekindle: 488,
  arena: { from: 500, to: 532, x: 516 },
  murals: [{ x: 106, y: 5.7, kind: 'mural_a' }, { x: 278.5, y: 1.4, kind: 'mural_b' }],
  checkpoints: [7, 40, 52, 64, 77, 99.5, 126, 149, 161, 172.5, 182, 215, 247, 258.5, 274, 286, 294, 317.5, 335, 361.5, 397.5, 415, 431.5, 472, 490, 502],
  // loose coins, lying and hanging where a jump, glide or throw would take you
  motes: [[10, 1.4], [16, 1.9], [23, 2.4], [30, 1.6], [45, 2.6], [52, 5.6], [59, 5], [67.4, 5.6], [70.7, 6.4], [74, 5.6], [80, 4.6], [92, 5], [97, 7.4], [104, 7.4], [111, 7.2], [120, 6.6], [135, 5], [138.4, 5.4], [142, 5.6], [146, 5], [156.4, 7.4], [156.4, 9.4], [163, 9], [168, 8], [186, 4.4], [194, 4.4], [202, 4.4], [210, 4.4], [226, 3.6], [240, -.6], [250, -2.4], [263, -.6], [271, .4], [276, 3.6], [290, 3.4], [298, 4.6], [303.4, 5.4], [309.3, 5.6], [315, 5], [323, 4.4], [345, 5], [358, 6], [374, 7], [388, 6.6], [404, 6.6], [410.6, 9.6], [420, 11], [427, 11], [438, 10.2]],
  areas: [
    { x: 0, name: 'forest' }, { x: 122, name: 'marsh' }, { x: 238, name: 'cave' }, { x: 333, name: 'ridge' }, { x: 456, name: 'heart' },
  ],
};
if (typeof module !== 'undefined') module.exports = LEVEL;
