// The journey, left to right. x = metres travelled, y = height. A gap between spans is a fall.
const LEVEL = {
  spans: [
    // home, the road out of it, and the wood
    [[-600, 9], [-592, 5], [-584, 1], [-576, 0], [-545, 0], [-530, .5], [-505, .5], [-490, 0], [-455, 0], [-440, .6], [-415, .6], [-400, 0], [-366, 0], [-352.2, .4]],
    [[-348.8, .4], [-335, 0], [-318, .8], [-300, .4], [-296, .4]],
    [[-285, 1], [-272, 1.4], [-255.02, 1.4], [-255, 5.4], [-240, 5.2], [-224, 4.6], [-214, 3], [-206, 2.4], [-200, 2.4]],
    [[-196.4, 2.4], [-182, 2.6], [-170, 2.2]],
    [[-141.6, 3], [-120, 3.5], [-104.4, 3]],
    [[-100.6, 3], [-90, 4], [-70, 5], [-50, 6.5], [-36, 7], [-24, 6], [-16, 4], [-8, 1], [0, 0], [12, 0], [20, .8], [27, .3], [34, -.6], [37, -.9], [41, -.3], [50, 0], [50.02, 3.4], [62, 3.4], [66, 3]],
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
  ceiling: [[532, 25], [546, 25], [547.5, 5.2], [550, 4.6], [562, 5], [576, 9.5], [590, 9], [606, 12], [622, 10.5], [630, 9], [636, 12]],
  water: { from: 126, to: 518, y: 2.55 },
  // the crossing: a lamp to light, a boat to share, and something in the water. x is where the middle of the boat is when it happens
  river: { from: 236.4, dock: 241.3, deck: 3, lip: 519, land: 532, meet: 306, falls: [[288, -54, 5], [352, -58, 8], [428, -54, 5], [476, -58, 9]], weirs: [344, 428],
    beats: [[294, 'pike'], [306, 'rise'], [366, 'slam'], [381, 'rake'], [403, 'pike'], [407, 'pike'], [448, 'rocks'], [463, 'shots'], [493, 'grab']],
    drift: [[251, 'lamp'], [259, 'lamp'], [269, 'snag'], [279, 'lamp'], [290, 'snag'], [333, 'logs'], [375, 'lamp'], [400, 'snag'], [419, 'thorns'], [456, 'lamp'], [490, 'snag']] },
  // things to stand on: roofs, awnings, roots. With an id they are there only once that is on
  ledges: [{ x: -524, w: 7, y: 2.9, k: 'awning' }, { x: -517.4, w: 4.6, y: 2.9, k: 'awning' }, { x: -498, w: 11, y: 5.4, k: 'roof' }, { x: -477.5, w: 11, y: 5, k: 'roof' }, { x: -431, w: 6, y: 2.8, k: 'awning' },
    ...[-294.2, -290.5, -286.8].map((x, i) => ({ x, w: 3.8, y: .5 + i * .2, k: 'root', id: 'br1' })), { x: -166, w: 4.6, y: 2.6, k: 'root' }, { x: -160.4, w: 3.6, y: 3.3, k: 'root' }, { x: -155, w: 4.2, y: 4, k: 'root' }, { x: -149.6, w: 3.6, y: 3.6, k: 'root' }, { x: -144.8, w: 3.6, y: 3.2, k: 'root' },
    // the lantern tree: both climb, then her light grows boughs for him, then his weight opens the wind for her
    { x: -75.5, w: 3, y: 6.6, k: 'root' }, { x: -71.5, w: 3, y: 8.4, k: 'root' }, { x: -64.6, w: 3.6, y: 11.4, k: 'root' }, { x: -69, w: 3, y: 13, k: 'root' }, { x: -74.5, w: 5, y: 14.2, k: 'root' }, { x: -72.5, w: 2.6, y: 18.2, k: 'root' },
    { x: -69.2, w: 2.6, y: 16, k: 'root', id: 'limb' }, { x: -65.5, w: 2.6, y: 17.7, k: 'root', id: 'limb' }, { x: -69.5, w: 5, y: 19.5, k: 'root' }, { x: -68.6, w: 3.4, y: 28.4, k: 'root' },
    // the watchtower: up outside, down through its floors, and up again in the light
    { x: 30.5, w: 2.6, y: 1.7, k: 'slab' }, { x: 39.4, w: 2.6, y: 4.7, k: 'slab' }, { x: 32, w: 5, y: 7.6, k: 'slab' }, { x: 32.6, w: 3.6, y: 17, k: 'slab' },
    // the boiler shaft: everything here only has to hold once
    { x: 537.5, w: 3, y: -2.3, k: 'iron' }, { x: 541.5, w: 2.6, y: -.5, k: 'iron' }, { x: 537.5, w: 3.4, y: 6.4, k: 'iron' }, { x: 541, w: 2.6, y: 11.3, k: 'iron' }, { x: 540.8, w: 3, y: 16.4, k: 'iron' }, { x: 540, w: 5, y: 19.8, k: 'iron' }],
  winds: [{ x: -290.5, w: 9, y0: -8, y1: 4.6, v: 5 }, { x: -157.6, w: 5, y0: -8, y1: 8, v: 5 }, { x: -65, w: 3.4, y0: 18, y1: 29.4, v: 5, id: 'gust' }],      // warm air rising: her umbrella rides it
  pads: [{ x: -265.6, y: 1.4 }, { x: -261.4, y: 1.4 }],      // two ends of one beam. He lands on the high end, she flies off the other
  pends: [{ x: -312, y: 8.2, len: 6.3, amp: .8, w: 1.7, p: 0 }, { x: -306.6, y: 8, len: 6.3, amp: .8, w: 1.7, p: 2 }, { x: -157.7, y: 11, len: 6, amp: .75, w: 1.5, p: 1 }, { x: -152.2, y: 11, len: 6, amp: .75, w: 1.5, p: 3 }],      // logs on ropes: time them, or he knocks them down
  thorns: [{ x: -300, w: 3 }, { x: -126, w: 4 }],      // her light makes them shrink back for a while
  bells: [{ x: -385, id: 'feast' }, { x: -134, id: 'bells' }, { x: -118, id: 'bells' }],      // struck; two with one name must ring together
  props: [...[-538, -536.6, -508, -506.8, -487, -460.6, -432, -424, -406, -398.4, -378].map(x => ({ x, k: 'pot' })), ...[-534.4, -514, -484.6, -443, -422.6, -380].map(x => ({ x, k: 'crate' })), ...[-560, -541, -502, -479, -462, -429, -374, -356, -345, -320, -275, -249, -232, -190, -174, -138, -108, -92, -73, -44].map(x => ({ x, k: 'pile' })), ...[-528, -493, -446, -340, -271, -219, -123, -66].map(x => ({ x, k: 'birds' })), ...[-516, -455.4, -412, -393, -211, -40].map(x => ({ x, k: 'chime' }))],
  movers: [{ x0: 34.4, amp: 1.6, y: 3.1, w: 2.4, v: .9, k: 'slab' }, { x0: 37.9, amp: 1.7, y: 8.7, w: 2.4, v: 1.1, k: 'slab' }, { x0: 541, amp: 1.5, y: 8, w: 2.4, v: 1.2, k: 'iron' }],      // they go to and fro
  rings: [{ x: -78.3, y: 16.6, a: 58, v: 14 }, { x: 28.6, y: 10.4, a: 68, v: 15, id: 'piston' }, { x: 31.8, y: 13.6, a: 42, v: 14, id: 'piston' }, { x: 36, y: 15.2, a: 118, v: 14, id: 'piston' }, { x: 541.4, y: 3.7, a: 110, v: 15 }, { x: 537.4, y: 13.8, a: 78, v: 15 }],      // fly into one and it throws you on, a = which way
  brambles: [{ x: -66, y: 21.8, r: .7 }, { x: -64, y: 24, r: .7 }, { x: -66, y: 26.3, r: .7 }, { x: 543.6, y: 14.6, r: .7 }],      // hanging thorns: go round
  slabs: [{ x: 42, w: 2.8, y: 8.7 }, { x: 42, w: 2.8, y: 3.6 }],      // cracked floors. Rockfall goes straight through
  flood: { from: 535.4, to: 546.3, y0: -9.5, top: 19.8, id: 'shaft' },
  // things that act. id links a switch to what it drives
  lifts: [{ x: 48.6, y0: .14, y1: 3.4, id: 'bowl1' }, { x: 571, y0: -3.86, y1: 1.4, id: 'press' }, { x: -256.5, y0: 1.54, y1: 5.4, id: 'up2' },
    { rot: 1, cx: 600.4, cy: .9, r: 2.1, a: 0, id: 'gears' }, { rot: -1, cx: 606.4, cy: 1.3, r: 2.1, a: 3.14, id: 'gears' }, { rot: 1, cx: 612.2, cy: 1.7, r: 1.9, a: 1.2, id: 'gears' }],
  bowls: [{ x: 57, y: 3.4, id: 'bowl1' }, { x: 234.6, y: 2.9, id: 'ferry' }, { x: 593, y: 1.25, id: 'gears' }, { x: -444, y: .45, id: 'lampA', k: 'post' }, { x: -433, y: .6, id: 'lampB', k: 'post' }, { x: -420, y: .6, id: 'lampC', k: 'post' }, { x: -392, y: 0, id: 'fA', k: 'post', need: 'feast' }, { x: -378, y: 0, id: 'fB', k: 'post', need: 'feast' }, { x: -282.4, y: 1.1, id: 'br1' }, { x: -250.5, y: 5.35, id: 'up2' }, { x: -72.9, y: 18.2, id: 'limb' }, { x: -69.2, y: 28.4, id: 'crown' }, { x: 32.2, y: 17, id: 'tower' }],
  buttons: [{ x: 557, y: -4, id: 'lock', keep: true }, { x: 566, y: -4, id: 'press' }, { x: 620, y: 2, id: 'twinA' }, { x: 625, y: 2, id: 'twinB' }, { x: -70.4, y: 19.5, id: 'gust' }, { x: 42, y: -.24, id: 'piston', hard: true }],
  gates: [{ x: 552, y: -4, h: 3.4, id: 'lock', brace: true }, { x: 633.4, y: 2, h: 3.4, id: 'twin' }, { x: -457.6, y: 0, h: 3.4, id: 'seek' }, { x: -410.4, y: .3, h: 3.4, id: 'lamps' }, { x: -364, y: 0, h: 3.4, id: 'leave' }, { x: -112, y: 3.2, h: 3.4, id: 'bells' }, { x: -61, y: 5.65, h: 3.4, id: 'crown' }, { x: 44.6, y: -.18, h: 3.4, id: 'tower' }, { x: 546.3, y: -4, h: 3.4, id: 'shaft' }],
  cracks: [{ x: 585, y: 1.4, h: 4 }],
  boulders: [{ x: 87, y: 3, to: 97.05 }, { x: 561, y: -4, to: 566 }],
  blooms: [{ x: 68.9, y: 3.1 }, { x: 72.4, y: 3.4 }, { x: 727, y: 8.5 }],
  lilies: [{ x: 136.6, y: 2.75 }, { x: 140.2, y: 2.75 }, { x: 143.9, y: 2.75 }],
  bouncers: [{ x: 156.4, y: 3.25 }, { x: 710.6, y: 4.95 }],
  planks: [...Array.from({ length: 8 }, (_, i) => ({ x: 681 + i * 2, y: 4.4 })), ...Array.from({ length: 7 }, (_, i) => ({ x: 743 + i * 2, y: 8 - Math.sin((i + .5) / 7 * Math.PI) * .5 })), ...[[-67.9, 9.9], [36.3, 6.2], [544, 1.3], [544.2, 9.7], [544.1, 18.1]].map(([x, y]) => ({ x, y, back: true }))],
  glooms: [{ x: 82, a: 79.5, b: 84.8 }, { x: 177, a: 174.5, b: 180.5 }, { x: 590, a: 588.4, b: 592 }],   // these wander; the rest lie in wait
  // ambushes: iron closes behind you and opens when every machine is down. [kind, where between the walls 0..1]
  fights: [
    { from: 14, to: 28, waves: [[['gloom', .8, 'swift'], ['gloom', .92, 'swift']], [['gloom', .15, 'swift'], ['gloom', .7, 'big']]] },      // a pack, and what leads it
    { from: 53.5, to: 65.4, waves: [[['gloom', .55, 'bomb'], ['gloom', .72], ['gloom', .9]], [['gloom', .5, 'bomb'], ['gloom', .85, 'big'], ['gloom', .1, 'swift']]] },      // punch the lit one into the rest
    { from: 101, to: 123.5, waves: [[['stoker', .72]]] },      // the Stoker's yard
    { from: 147.6, to: 157.8, waves: [[['shade', .5], ['shade', .85]], [['shade', .15], ['shade', .85], ['gloom', .5, 'bomb']]] },      // all in the air: she goes up, he sends the shots back
    { from: 214, to: 229, waves: [[['husk', .85, 'ram'], ['shade', .5]], [['maw', .75]]] },      // let the wall do the work; then what the noise woke
    { from: 573.2, to: 584, waves: [[['husk', .8], ['gloom', .5, 'bomb']], [['husk', .1], ['husk', .9], ['gloom', .5, 'bomb']]] },
    { from: 616.4, to: 632.6, waves: [[['gloom', .15, 'swift'], ['gloom', .85, 'swift'], ['gloom', .7, 'swift']], [['weaver', .72]]] },      // her young, then her
    { from: 788.6, to: 800.4, waves: [[['gloom', .5, 'swift'], ['gloom', .7, 'swift'], ['gloom', .92, 'swift'], ['shade', .5]], [['husk', .9, 'ram'], ['gloom', .15, 'big'], ['gloom', .55, 'bomb'], ['shade', .6]]] },
    // in the wood, before anything was stolen
    { from: -333, to: -320.5, waves: [[['gloom', .62]]] },
    { from: -280, to: -269, waves: [[['gloom', .2], ['gloom', .85]], [['gloom', .6, 'big']]] },
    { from: -193, to: -179, waves: [[['gloom', .08, 'swift'], ['gloom', .9, 'swift'], ['gloom', .75, 'swift']], [['gloom', .5, 'bomb'], ['gloom', .6], ['gloom', .42]]] },
    { from: -97, to: -82, waves: [[['husk', .8, 'ram']], [['shade', .3], ['shade', .7], ['gloom', .9, 'swift']]] },
    { from: 696.8, to: 713.2, waves: [[['reaper', .78]]] },      // on the ridge, with the giant waiting
  ],
  seals: [[-457.6, 'seek'], [-410.4, 'lamps'], [-364, 'leave'], [-290, 'br1'], [-255.5, 'up2'], [-112, 'bells'], [-61, 'crown'], [44.6, 'tower'], [546.3, 'shaft'], [50, 'bowl1'], [552, 'lock'], [572.5, 'press'], [585, 'crack'], [606, 'gears'], [633.4, 'twin']],   // nobody floats past a puzzle that is still shut
  covers: [190, 198, 206],
  eye: { from: 183, to: 212 },
  hunt: { from: 640, to: 743 },
  fall: 751, land: 765, rekindle: 788,
  arena: { from: 800, to: 832, x: 816 },
  murals: [{ x: 106, y: 5.7, kind: 'mural_a' }, { x: 578.5, y: 1.4, kind: 'mural_b' }],
  needs: { '-462': 'seek', '-371': 'leave0' }, theft: -9,      // what must have happened before a place can be returned to, and where they reach for the heart
  checkpoints: [-556, -462, -407, -371, -345, -317, -283.4, -267.5, -248.5, -228, -203.5, -194.8, -177, -139.5, -110, -99.4, -79, -33, 7, 40, 52, 64, 77, 99.5, 126, 149, 161, 172.5, 182, 215, 230.5, 336, 446, 533, 547, 558.5, 574, 586, 594, 617.5, 635, 661.5, 697.5, 715, 731.5, 772, 790, 802],
  // loose coins, lying and hanging where a jump, glide or throw would take you
  motes: [[10, 1.4], [16, 1.9], [23, 2.4], [30, 1.6], [45, 2.6], [52, 5.6], [59, 5], [67.4, 5.6], [70.7, 6.4], [74, 5.6], [80, 4.6], [92, 5], [97, 7.4], [104, 7.4], [111, 7.2], [120, 6.6], [135, 5], [138.4, 5.4], [142, 5.6], [146, 5], [156.4, 7.4], [156.4, 9.4], [163, 9], [168, 8], [186, 4.4], [194, 4.4], [202, 4.4], [210, 4.4], [226, 4.6], [248, 5.8], [255, 6.6], [263, 5.8], [271, 6.6], [354.4, 7.6], [438.4, 7.6], [540, -.6], [550, -2.4], [563, -.6], [571, .4], [576, 3.6], [590, 3.4], [598, 4.6], [603.4, 5.4], [609.3, 5.6], [615, 5], [623, 4.4], [645, 5], [658, 6], [674, 7], [688, 6.6], [704, 6.6], [710.6, 9.6], [720, 11], [727, 11], [738, 10.2], [-524, 4.4], [-517, 5.6], [-498, 7], [-488, 8.2], [-477, 6.4], [-431, 4.4], [-350.5, 3], [-309.4, 3], [-294, 4.6], [-289, 5.6], [-261.4, 7.4], [-258, 8.4], [-232, 6.6], [-198, 5], [-166, 4.4], [-157.7, 8], [-149.6, 5.6], [-126, 6.4], [-102.4, 5.6], [-60, 7.8], [-74.5, 16], [-65, 20.6], [-65, 23], [-65, 25.2], [-68.6, 30.2], [30.2, 12.6], [34.4, 15.2], [33.5, 18.8], [42, 10.6], [540, 6], [539, 16], [540, 21.6]],
  areas: [
    { x: -700, name: 'row' }, { x: -350, name: 'wood' }, { x: -10, name: 'forest' }, { x: 122, name: 'marsh' }, { x: 236, name: 'river' }, { x: 535, name: 'cave' }, { x: 633, name: 'ridge' }, { x: 756, name: 'heart' },
  ],
};
if (typeof module !== 'undefined') module.exports = LEVEL;
