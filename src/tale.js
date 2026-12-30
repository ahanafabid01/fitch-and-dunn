// The story: who lives in the valley, what they say, and the scenes. Only data; sim.js plays it, game.js draws it.
//
// A scene or a chat is a list of steps, one after another:
//   ['nan', 'words']          someone speaks. In a scene it waits for a button (or a slow reader's time); in a chat it moves on by itself
//   ['walk', who, x]          goes there, and the scene waits. ['walk&', ...] does not wait
//   ['pose', who, pose, dir]  holds a pose (null lets go) and faces dir
//   ['cam', x, y, d, h]       points the camera; ['cam'] gives it back
//   ['pip', x, y, mood]       sends Pip somewhere; ['pip'] calls it back to Yuno
//   ['put', who, x, dir]      stands someone there at once    ['fx', name, x, y]  an event for the picture and the sound
//   ['wait', s]  ['set', flag]  ['unset', flag]  ['cut', x]  black, and both of them are at x    ['go', mode]  hands over to a bigger scene
const TALE = {
  names: { fitch: 'Yuno', dunn: 'Asta', nan: 'Nan Tallow', bram: 'Bram', wick: 'Wick', dot: 'Dot', perrin: 'Perrin', ennor: 'Ennor', tock: 'Tock', olla: 'Olla', gil: 'Gil' },
  // x: where they stand. from, to: they are there only between these flags
  folk: [
    { id: 'nan', x: -546, z: -1.7, k: 'nan', dir: 1 }, { id: 'bram', x: -449.5, z: -1.6, k: 'bram', dir: -1 }, { id: 'wick', x: -468, z: -1.4, k: 'wick', dir: -1 }, { id: 'dot', x: -466.6, z: -1.9, k: 'dot', dir: -1 },
    { id: 'olla', x: -512, z: -2.2, k: 'olla', dir: 1 }, { id: 'gil', x: -426, z: -2, k: 'gil', dir: -1 },
    { id: 'tock', x: -243, z: -.6, k: 'tock', dir: -1 }, { id: 'perrin', x: 231.6, z: -1.8, k: 'perrin', dir: -1 }, { id: 'ennor', x: 577, z: -1.9, k: 'ennor', dir: 1 },
  ],
  // hide and seek: where Pip is, one after the other
  seek: [[-535.5, 1.1], [-519, 4], [-497, 6.6], [-474, 6.4]],

  scenes: {
    // ---- before: a road, rain, and two children who do not know each other yet
    before: [
      ['set', 'young'], ['set', 'rain'], ['put', 'fitch', -587, 1], ['put', 'dunn', -596, 1], ['pip', -580.2, .6, 'low'], ['pose', 'fitch', 'sit', 1], ['cam', -583, 1, 13, .4], ['wait', 3.2],
      ['fx', 'chirp', -580, 1], ['wait', 1.2], ['pose', 'fitch', null], ['wait', .5], ['cam', -581, .4, 8.5, -.6], ['walk', 'fitch', -581.3], ['fx', 'chirp', -580, 1], ['wait', .6],
      ['fitch', 'Hello, little one. Are you lost?'], ['pip', -580.4, .7, 'low'], ['fx', 'chirp', -580, 1], ['wait', .9], ['fitch', 'You are shaking. Come here. My coat is wet outside, but it is dry inside.'], ['pip', -581, 1.1, 'glad'], ['wait', 1.2],
      ['walk&', 'dunn', -582.8], ['cam', -582, .7, 9, -.4], ['wait', 2.2], ['set', 'shelter'], ['fx', 'umbrella', -582, 2], ['wait', 1.4], ['dunn', 'You will get sick, sitting in the rain. Where is your home?'], ['fitch', 'I do not have one. Where is yours?'], ['dunn', 'I do not have one either.'], ['wait', .7], ['fitch', 'I am Yuno. This is... Pip. I just named it.'], ['dunn', 'I am Asta. There is a village down this road. We can go there together.'], ['wait', .6],
      ['cam', -582, 2.6, 17, 1.6], ['wait', 2.2], ['title', 'Twelve years later'], ['cut', -553], ['unset', 'young'], ['unset', 'rain'], ['unset', 'shelter'], ['put', 'nan', -548.8, -1], ['pip', -540, 3, 'glad'],
      ['pose', 'fitch', 'sleep', 1], ['pose', 'dunn', 'sit', 1], ['cam', -550, .4, 11, -.2], ['wait', 1.6], ['nan', 'Yuno! Asta! Wake up. It is Lamp Night tonight!'], ['pose', 'fitch', 'wake', 1], ['wait', 1.8], ['pose', 'fitch', null], ['pose', 'dunn', null], ['fitch', 'Good morning, Nan. Where is Pip?'], ['nan', 'It flew out at sunrise. It looked pale to me. You should go and find it.'],
      ['pip', -541, 2, 'glad'], ['fx', 'chirp', -541, 2], ['wait', .7], ['pip', -535.5, 1.1, 'hide'], ['dunn', 'There. It went behind the barrels.'], ['fitch', 'It wants to play hide and seek. Come on, Asta!'], ['cam'],
    ],
    found: [
      ['pose', 'fitch', 'reach', 1], ['pip', -473, 7.4, 'glad'], ['fx', 'chirp', -473, 7], ['cam', -472, 4.8, 9.5, .3], ['fitch', 'Got you, Pip!'], ['fx', 'gutter', -473, 7], ['pip', -473, 7.1, 'faint'], ['wait', 1.4], ['fitch', 'Pip? What is wrong? Your light went out.'], ['wait', .6], ['pip', -473, 7.4, 'glad'], ['fx', 'chirp', -473, 7], ['wait', .6],
      ['dunn', 'That is the third time this week.'], ['fitch', 'It is only tired. It has to be.'], ['pose', 'fitch', null], ['pip'], ['cam', -468, 1.2, 12, .2], ['wick', 'Yuno! Asta! Is Pip coming to Lamp Night?'], ['fitch', 'Of course. Pip would never miss it.'], ['dot', 'But Bram says there may be no Lamp Night. His lamps keep dying.'], ['dunn', 'Dying? Where is Bram?'], ['wick', 'Up the street, by the first lamp. He looks really worried.'], ['cam'], ['set', 'seek'],
    ],
    bram: [
      ['cam', -449, .8, 10, -.2], ['bram', 'Yuno, Asta, thank goodness. I light these lamps every evening, and by midnight they are cold.'], ['fitch', 'Is the oil bad?'], ['bram', 'The oil is good. The flames just get weaker and weaker. It started this autumn.'], ['dunn', 'Just like Pip.'], ['bram', 'I cannot wake the last three. Maybe Pip can. Asta, you can throw Yuno up to them.'], ['fitch', 'Three lamps, and then Pip rests. All right?'], ['cam'],
    ],
    lamps: [
      ['cam', -416, .8, 11, 0], ['fx', 'cheer', -416, 2], ['gil', 'They are burning again! Now I can bake for tonight. Thank you!'], ['bram', 'You saved Lamp Night. But... look at Pip.'], ['fx', 'gutter', -418, 3], ['wait', .8], ['dunn', 'It gave them its own light. Now it has less.'], ['fitch', 'Then it needs help. Nan will know what to do. Come on.'], ['cam'], ['set', 'lamps'],
    ],
    supper: [
      ['put', 'nan', -403, -1], ['put', 'wick', -396, -1], ['put', 'dot', -394.8, -1], ['put', 'bram', -391.5, -1], ['put', 'olla', -389.6, -1], ['put', 'gil', -379.6, -1], ['cam', -404, .7, 10, -.2],
      ['nan', 'There you are. Supper is ready. Yuno, why are you crying?'], ['fitch', 'It is Pip. It gets weaker every day, and I do not know why.'], ['nan', 'Let me see. Oh, little one. You are so cold.'], ['wait', .4], ['nan', 'The night you two came to my door, you had Pip inside your coat. You would not let go, not even to eat.'], ['fitch', 'Pip was all I had.'], ['dunn', 'And me.'], ['fitch', 'And you, Asta.'],
      ['nan', 'A cold flame needs other flames. Tonight we light every lantern in the square. Take Pip there, and let it get warm.'], ['set', 'night'], ['cam'],
    ],
    lampnight: [
      ['cam', -385, 1.6, 17, 1.4], ['fx', 'cheer', -385, 3], ['walk&', 'fitch', -386.4], ['walk&', 'dunn', -384], ['pose', 'wick', 'cheer'], ['pose', 'dot', 'cheer'], ['pose', 'bram', 'cheer'], ['pose', 'olla', 'cheer'], ['pose', 'gil', 'cheer'], ['wait', 2.4], ['pip', -385.2, 4.2, 'glad'], ['fx', 'chirp', -385, 4], ['wick', 'Look! Pip is dancing! It is better!'], ['pip', -386.6, 5, 'glad'], ['wait', .9], ['pip', -383.8, 5.4, 'glad'], ['wait', .9], ['pip', -385.2, 6, 'glad'], ['wait', 1.2],
      ['fx', 'gutter', -385, 6], ['wait', .5], ['set', 'dark'], ['fx', 'alldark', -385, 3], ['pose', 'wick', null], ['pose', 'dot', null], ['pose', 'bram', null], ['pose', 'olla', null], ['pose', 'gil', null], ['pip', -385.6, .5, 'low'], ['wait', 1.6], ['dot', 'All the lights went out!'], ['walk', 'fitch', -386.2], ['pose', 'fitch', 'sit', 1], ['cam', -385.4, .3, 7.5, -.7], ['fitch', 'Pip! No, no. Please, wake up!'], ['wait', 1], ['pip', -385.7, .8, 'faint'], ['dunn', 'It is still breathing. But only just.'], ['fitch', 'Nan, please! Do something!'],
      ['walk', 'nan', -387.8], ['cam', -386.4, .8, 8.5, -.3], ['nan', 'I cannot, my love. It needs a bigger flame, and all of ours just died.'], ['bram', 'Not all of them. There is one fire that has never gone out.'], ['nan', 'Bram, do not tell them that.'], ['bram', 'It burns in the chest of the old iron wolf, at the top of the valley. The wolf has been asleep for years.'], ['wick', 'The Ironjaw! It walks at night and takes children!'], ['nan', 'That is only a song. The truth is that nobody ever dared to go near it.'], ['wait', .6],
      ['pose', 'fitch', null], ['fitch', 'If that fire can save Pip, I will go and take it.'], ['dunn', 'Take it? Yuno, that fire is not ours.'], ['fitch', 'We were thieves before we came here, Asta. I can be a thief for one more night. For Pip.'], ['wait', .8], ['dunn', 'Then you will need somebody to carry you home. I am coming too.'], ['walk&', 'nan', -368.5], ['pip'], ['cam'], ['set', 'leave0'],
    ],
    leave: [
      ['put', 'nan', -367.4, -1], ['cam', -369, .8, 9.5, -.3], ['nan', 'I knew I could not stop you. So take my lantern. Pip can stay warm inside.'], ['fitch', 'Thank you, Nan. We will be back in two days.'], ['nan', 'Asta, look after her.'], ['dunn', 'I always do.'], ['nan', 'And who looks after you?'], ['fitch', 'I do, Nan.'], ['wait', .5], ['nan', 'Good. Then go now, before I change my mind.'], ['set', 'leave'], ['fx', 'gate', -364, 1], ['wait', .8], ['cam'],
    ],

    // ---- the long wood
    snatched: [
      ['cam', -333, 1.2, 11, 0], ['fx', 'chirp', -331, 2], ['pip', -328, 2.4, 'glad'], ['fitch', 'Pip, stay close to me. We do not know this wood.'], ['fx', 'rustle', -325, 1], ['wait', .7], ['pip', -326.5, 1.2, 'fear'], ['fx', 'grabpip', -326.5, 1], ['set', 'pipheld'], ['pip'], ['wait', .5], ['fitch', 'Hey! Give Pip back!'], ['dunn', 'It is a machine. It wants Pip because Pip is warm!'], ['fitch', 'Then we will have to fight it!'], ['cam'],
    ],
    gotpip: [
      ['unset', 'pipheld'], ['pip', -325, 1.6, 'fear'], ['cam', -325, .8, 8.5, -.4], ['walk', 'fitch', -326], ['pose', 'fitch', 'reach', 1], ['pip', -325.4, 1.4, 'glad'], ['fx', 'chirp', -325, 1], ['fitch', 'I have you, Pip. You are safe.'], ['dunn', 'That was a tinker. They used to repair things for people.'], ['fitch', 'Then why did it attack us?'], ['dunn', 'It was freezing. The same cold that hurts Pip is hurting them.'], ['fitch', 'Then we have to hurry.'], ['pose', 'fitch', null], ['pip'], ['cam'],
    ],
    tock: [
      ['set', 'tockdown'], ['cam', -244, 5.8, 9.5, -.3], ['fx', 'tick', -243, 6], ['fitch', 'Another tinker! Get back!'], ['wait', .5], ['tock', 'tk... tk...'], ['dunn', 'Wait. It is not attacking us. It is stuck under that log.'], ['fitch', 'Good. Then we can walk past it.'], ['wait', .7], ['dunn', 'Yuno. Nobody walked past us, when we needed help.'], ['wait', .5], ['fitch', 'You are right. Lift the log.'], ['walk', 'dunn', -244.4], ['pose', 'dunn', 'push', 1], ['wait', .8], ['fx', 'logoff', -243, 5.5], ['unset', 'tockdown'], ['pose', 'dunn', null], ['wait', .8], ['tock', 'tock!'], ['walk', 'tock', -242], ['walk', 'tock', -244.6],
      ['fitch', 'You are free now. You can go home.'], ['tock', 'tock.'], ['wait', .5], ['fitch', 'Why is it still standing here?'], ['dunn', 'I think it wants to come with us.'], ['tock', 'tock tock!'], ['fitch', 'All right. But you need a name. We will call you Tock.'], ['set', 'tockwith'], ['cam'],
    ],
    camp: [
      ['set', 'fire'], ['set', 'night'], ['cam', -207, 3, 10.5, 0], ['walk&', 'dunn', -204.9], ['walk', 'fitch', -208.6], ['pose', 'fitch', 'sit', 1], ['pose', 'dunn', 'sit', -1], ['pip', -207.4, 3.5, 'low'], ['wait', 2], ['fx', 'crackle', -206.8, 2.6], ['fitch', 'Asta, do you remember the night we met?'], ['dunn', 'Of course. It was raining, and you were sitting by the road.'], ['fitch', 'You did not even know me. Why did you share your umbrella?'], ['wait', .6], ['dunn', 'You were wet and freezing. But you kept Pip dry inside your coat.'], ['wait', .4], ['dunn', 'I thought: she looks after somebody. So somebody should look after her.'], ['wait', 1.4],
      ['fitch', 'I have to tell you something. I never looked for Pip’s home.'], ['fitch', 'I found it in the mud, and I kept it. Maybe somebody out there was missing it.'], ['dunn', 'Nobody ever came to ask.'], ['fitch', 'And I never told anyone to ask, Asta. I was afraid they would take it away.'], ['wait', 1.2], ['cam', -207, 6, 16, 3], ['pose', 'fitch', 'sleep', 1], ['tock', 'tk.'], ['wait', 2.6], ['title', 'Morning'], ['cut', -204], ['unset', 'fire'], ['unset', 'night'], ['put', 'tock', -207, 1], ['pose', 'fitch', null], ['pose', 'dunn', null], ['pip'], ['cam', -203, 2.6, 12, 0], ['fitch', 'Wake up, Asta. Today we reach the wolf.'], ['dunn', 'The road goes down this hill. A lot of hill. A lot of leaves.'], ['fitch', 'And we have two good boards from the fire. Race you to the bottom!'], ['cam'],
    ],
    crown: [
      ['cam', -68.6, 29, 13, .4], ['wait', .8], ['fx', 'crownlit', -68, 31], ['wait', 1.4], ['cam', -66, 24, 34, 3], ['fx', 'cheer', -66, 30], ['wait', 2], ['fitch', 'Asta, look! The whole tree woke up!'], ['dunn', 'Nan told us about these. People lit them, so nobody got lost in the wood.'], ['pip', -67.6, 30.4, 'glad'], ['cam', -34, 22, 44, 2], ['wait', 1.6], ['fitch', 'I can see the end of the valley from here. There is a hill with iron ribs.'],
      ['wait', .8], ['fitch', 'Asta. The hill is breathing.'], ['wait', 1], ['dunn', 'Then that is where we are going. Come down, slowly.'], ['pip'], ['cam'],
    ],
    beacon: [
      ['cam', 33, 17.6, 12, .4], ['wait', .7], ['fx', 'crownlit', 32.4, 19], ['wait', 1.2], ['cam', 36, 16, 34, 3], ['fitch', 'The old beacon still works! If anyone is out there, they will see us now.'], ['wait', .9], ['dunn', 'Yuno. Two lights, behind the trees. Somebody is answering.'], ['set', 'night'], ['set', 'eyes'], ['cam', 24, 14, 26, 1], ['wait', 2.2], ['fitch', 'They are red.'], ['wait', .7], ['fx', 'cry', 14, 10], ['wait', 1.6], ['dunn', 'Those are not lamps. Those are eyes!'], ['fitch', 'Put it out! Run!'], ['unset', 'eyes'], ['unset', 'night'], ['cam'],
    ],
    boiler: [
      ['cam', 540, -1.5, 13, .4], ['fx', 'boil', 540, -4], ['wait', 1], ['fitch', 'Why is the floor so warm?'], ['wait', .4], ['dunn', 'There are old furnaces under us. When the wolf broke the river wall, they cracked.'], ['fx', 'boil', 540, -4], ['wait', .7], ['dunn', 'They are melting, and it is coming up. Climb! Do not stop, and do not look down!'], ['set', 'boil'], ['cam'],
    ],
    sleeping: [
      ['cam', 0, 0, 27, 3.2], ['wait', 1.6], ['fx', 'snore', 0, 8], ['wait', 2.4], ['fitch', 'There it is. The Ironjaw.'], ['wait', .5], ['cam', -56, 7.4, 12, .4], ['dunn', 'It looks old. And very tired.'], ['fitch', 'Look at its chest. The fire is still burning, just like Bram said.'], ['tock', 'tock...'], ['dunn', 'Tock is bowing to it.'], ['fitch', 'Why would he bow to a monster?'], ['dunn', 'Maybe it is not a monster.'], ['wait', .7], ['fitch', 'We cannot turn back now. Pip will not live another night.'], ['cam'],
    ],
    plan: [
      ['cam', -30.5, 7, 10.5, .4], ['fitch', 'This is the plan. You throw me up to its chest. I open the cage, take the fire and jump. You catch me.'], ['dunn', 'And if it wakes up?'], ['fitch', 'Then take Pip and run.'], ['dunn', 'Not without you.'], ['wait', .6], ['pip', -30, 8.4, 'faint'], ['fx', 'gutter', -30, 8], ['wait', .8], ['fitch', 'Hold on, Pip. Just a little longer.'], ['dunn', 'I will catch you, Yuno. I promise.'], ['pip'], ['cam'],
    ],

    // ---- after the theft
    whatdone: [
      ['cam', 5.6, 1, 10, 0], ['pip', 6.4, 2.2, 'bright'], ['fx', 'chirp', 6.4, 2], ['wait', 1], ['fitch', 'Asta, look at Pip! It is shining again! We did it!'], ['put', 'tock', 9.4, -1], ['cam', 8.4, .8, 8.5, -.4], ['dunn', 'Yuno. Something is wrong with Tock.'], ['wait', .6], ['tock', 'tk...'], ['fx', 'winddown', 9.4, 1], ['set', 'tockoff'], ['wait', 1.6], ['fitch', 'Tock? Get up. Please get up.'], ['wait', 1], ['dunn', 'He stopped when we took the fire. I think it kept him alive.'], ['wait', .9], ['fitch', 'The wolf is awake. We cannot stay here. But we will come back for him, I swear it.'], ['pip'], ['cam'],
    ],
    ferry: [
      ['cam', 232.5, 3.6, 10.5, -.2], ['perrin', 'Stop there. The ferry is closed. My lamp went out three nights ago, and I cannot cross in the dark.'], ['fitch', 'Three nights ago...'], ['perrin', 'Every light in the valley, all at once. My sister lives on the other side. I do not know if she is alive.'], ['wait', .5], ['dunn', 'Lend us your boat. We will light the lamps, and we will look for her.'], ['perrin', 'You carry something warm. I can feel it from here. Where did you get it?'], ['wait', .8], ['fitch', 'We... found it.'], ['perrin', 'Then somebody must have lost it.'], ['wait', .5], ['perrin', 'Take the boat. Light the lamp on the post, and it will go. My sister’s house has blue shutters. If you see her light, wave to her for me.'], ['cam'],
    ],
    ennor: [
      ['cam', 578, 3.6, 12.5, .4], ['ennor', 'Who is there? Careful, the paint is still wet.'], ['fitch', 'We are hiding from the Ironjaw. Who are you?'], ['ennor', 'I am Ennor. My family looked after it for a hundred years. Its real name is the Keeper.'], ['dunn', 'You looked after a monster?'], ['ennor', 'It is no monster. Its heart turns the great wheel, and the wheel keeps the valley warm. Every lamp and every tinker lives from that heart.'], ['wait', 1], ['fitch', 'So when we took it...'], ['ennor', 'The valley began to freeze.'], ['wait', 1.2], ['cam', 579.6, 4, 9, .4],
      ['ennor', 'But it was sick long before you came. Look at my wall. Twelve years ago, on a rainy night, a spark fell out of its heart and rolled down to the road.'], ['pip', 579.4, 4, 'low'], ['fx', 'chirp', 579.4, 4], ['wait', 1.6], ['ennor', 'The Keeper searched for it every autumn, on its knees, with its lamp in the mud. In the end it was too weak, and it lay down.'], ['wait', 1.2], ['dunn', 'Yuno. A rainy night. A spark by the road.'], ['fitch', 'It is Pip. Pip is a piece of its heart, and I kept it.'], ['wait', 1], ['ennor', 'So that is where it went. It looks happy. Somebody has loved it very much.'], ['wait', 1.2],
      ['fitch', 'That is why Pip is dying. It is why the lamps are dying. They belong together.'], ['dunn', 'And the Keeper was not hunting us. It was looking for its heart.'], ['wait', .6], ['fitch', 'Then we bring it back.'], ['dunn', 'And Pip?'], ['wait', 1.4], ['fitch', 'I do not know yet. First, the heart.'], ['pip'], ['cam'],
    ],
    // ---- giving it back
    piece: [
      ['walk&', 'dunn', 817.4], ['walk&', 'fitch', 819], ['cam', 819, -13.6, 11, .3], ['fx', 'stumble', 816, -9], ['wait', 1.4], ['dunn', 'It has its heart back. Why does it not stand up?'], ['fx', 'stumble', 816, -9], ['wait', 1.2], ['fitch', 'Because one piece is still missing.'], ['wait', 1.4], ['pip', 820.4, -13, 'low'], ['fx', 'chirp', 820, -13], ['cam', 820.2, -14, 7.5, -.5], ['fitch', 'No. Not Pip. There must be another way.'], ['wait', 1], ['pip', 820.1, -13.9, 'glad'], ['fx', 'chirp', 820, -13], ['wait', 1.4], ['pose', 'fitch', 'sit', 1],
      ['fitch', 'I found you in the rain. You were small and alone, just like me.'], ['wait', .8], ['fitch', 'I told myself that nobody wanted you. But somebody was looking for you, all this time.'], ['wait', 1.4], ['pip', 819.9, -14.3, 'glad'], ['wait', 1.6], ['fitch', 'You wanted to go home. And I was too afraid to see it.'], ['wait', 1], ['dunn', 'You gave it a home for twelve years, Yuno. Now it can give one to everybody.'], ['wait', 1.2], ['pose', 'fitch', 'reach', -1], ['fitch', 'Go home, Pip. Thank you for finding me.'], ['wait', 1.2], ['cam', 818, -11, 17, 2.6], ['pip', 819, -11.5, 'bright'], ['wait', 1.1], ['pip', 820, -12.8, 'bright'], ['fx', 'chirp', 820, -12], ['wait', 1.5], ['pip', 817, -9.2, 'bright'], ['wait', 1.4], ['set', 'pipgone'], ['fx', 'piphome', 816, -9], ['wait', 1.6], ['pose', 'fitch', null], ['set', 'given'], ['go', 'finale'],
    ],
    // ---- morning
    home: [
      ['title', 'Lantern Row'], ['set', 'home'], ['unset', 'dark'], ['unset', 'night'], ['cut', -396], ['put', 'nan', -388, -1], ['put', 'bram', -383.6, -1], ['put', 'wick', -390.4, -1], ['put', 'dot', -389.4, -1], ['put', 'olla', -379.8, -1], ['put', 'gil', -377.8, -1], ['put', 'perrin', -381.6, -1], ['put', 'ennor', -375.8, -1], ['put', 'tock', -374, -1], ['unset', 'tockoff'], ['cam', -391, 1.2, 14, .6], ['wait', 1.6], ['wick', 'They are back! Yuno and Asta are back!'], ['pose', 'wick', 'cheer'], ['pose', 'dot', 'cheer'], ['walk&', 'dunn', -392], ['walk', 'fitch', -390], ['walk', 'nan', -388.9], ['nan', 'You said two days. I counted every one of them.'], ['fitch', 'Nan... Pip is gone. I had to give it back.'], ['wait', .8], ['nan', 'Oh, my love. Come here.'], ['pose', 'nan', 'hug', -1], ['wait', 2.2],
      ['pose', 'nan', null], ['cam', -383, 1.6, 16, 1], ['bram', 'The lamps burned all night. Every single one. That was you two, was it not?'], ['dunn', 'That was Pip.'], ['perrin', 'My sister’s window is lit. She waved at me this morning!'], ['tock', 'tock!'], ['wait', .4], ['cam', -378, .8, 10, -.2], ['dunn', 'Tock! You are walking again!'], ['tock', 'tock tock!'], ['wait', 1], ['fx', 'giantnear', -384, 2], ['wait', 1.6], ['cam', -386, 0, 24.9, 3.1], ['gil', 'Is that... the Ironjaw?'], ['fitch', 'It is the Keeper. Do not be afraid. It is our friend.'], ['wait', 1.4], ['fx', 'giantbow', -386, 6], ['wait', 2.6], ['walk', 'fitch', -386], ['pose', 'fitch', 'reach', 1], ['cam', -386, 2, 10, .6], ['wait', 1.6], ['fx', 'gift', -385.4, 5], ['wait', 1.4], ['unset', 'pipgone'], ['pip', -385.4, 3.4, 'small'], ['wait', 1.4], ['pip', -385.6, 1.9, 'small'], ['fx', 'chirp', -385.6, 2], ['wait', 1.4], ['fitch', 'Pip? You came back? But I did not take you this time.'], ['wait', .8], ['dunn', 'No. This time, it chose you.'], ['wait', 2], ['fx', 'cheer', -385, 3], ['cam', -385, 0, 24.5, 3], ['wait', 4], ['go', 'end'],
    ],
  },

  // said on the way, without stopping anyone. at: where; till: no later than here; run: metres down the long road; if / not: only with or without a flag
  chats: [
    { at: -543, till: -522, say: [['fitch', 'I see its light behind those barrels.']] },
    { at: -529, till: -512, say: [['dunn', 'It moved. Now it is up on the awning.']] },
    { at: -513.5, till: -500, say: [['olla', 'Looking for Pip? It went up on the roof!'], ['fitch', 'Thank you, Olla!']] },
    { at: -503, till: -492, not: 'seek', say: [['fitch', 'I cannot jump that high.'], ['dunn', 'Come here. I will throw you.']] },
    { at: -437, till: -416, not: 'lamps', say: [['gil', 'My lamp is out too. I cannot bake in the dark.'], ['dunn', 'We will light it for you.']] },
    { at: -408.5, till: -398, not: 'night', say: [['dunn', 'There is Nan. She will help.']] },
    { at: -395, till: -376, if: 'night', not: 'dark', say: [['wick', 'Ring the bell, Asta! Then Pip can light the lanterns!']] },
    { at: -346, till: -338, say: [['fitch', 'One day up the valley, one day back.'], ['dunn', 'And what if the wolf wakes up?'], ['fitch', 'It has slept for years. It will not wake up now.']] },
    { at: -317.5, till: -305, say: [['dunn', 'Swinging logs. We must wait and go between them.'], ['fitch', 'Somebody wanted to keep people away from the wolf.']] },
    { at: -302.8, till: -298, say: [['fitch', 'These thorns are afraid of light. I will scare them, and you run through.']] },
    { at: -298.2, till: -290, not: 'br1', say: [['fitch', 'There is a warm wind here. It can carry me up.']] },
    { at: -283, till: -279, if: 'br1', say: [['dunn', 'Look, the roots made a bridge for us.'], ['fitch', 'They are reaching for Pip. Even the trees are cold.']] },
    { at: -268, till: -258, not: 'up2', say: [['fitch', 'If you jump on that end, I will fly up from this one.'], ['dunn', 'Then hold on tight.']] },
    { at: -236, till: -222, say: [['fitch', 'Is Tock still behind us?'], ['tock', 'tock!'], ['dunn', 'Yes. And he is happy.']] },
    { at: -196, till: -190, say: [['dunn', 'More tinkers. A whole pack.'], ['fitch', 'Stay behind us, Tock!']] },
    { at: -176, till: -166, say: [['fitch', 'It is a long way down. Do not look.'], ['dunn', 'I looked.']] },
    { at: -140, till: -130, not: 'bells', say: [['dunn', 'One gate and two bells. I think we must ring them together.'], ['fitch', 'You take one, I take the other.']] },
    { at: -80.5, till: -72, not: 'crown', say: [['dunn', 'The gate is shut. And that tree is taller than the bell tower at home.'], ['fitch', 'There is a lantern at the very top. I want to light it.']] },
    { at: -76, till: -62, if: 'limb', not: 'gust', say: [['fitch', 'The tree is growing new branches for you, Asta!'], ['dunn', 'Good tree.']] },
    { at: 28.5, till: 36, not: 'tower', say: [['fitch', 'This tower has a beacon. Maybe it opens the gate.'], ['dunn', 'The floors are cracked. I could go through them like a stone.']] },
    { at: -60, till: -58.2, say: [['fitch', 'What do you want to do when Pip is well again?'], ['dunn', 'Go home, and eat soup with Nan.'], ['fitch', 'That sounds perfect.']] },
    { at: 12, till: 20, say: [['fitch', 'Why are all the tinkers attacking us?'], ['dunn', 'They are freezing, and we are carrying their fire.']] },
    { at: 45.2, till: 50, say: [['fitch', 'At least Pip is strong again. That is why we came.'], ['dunn', 'Yes. But I keep thinking about Tock.']] },
    { at: 69, till: 82, say: [['dunn', 'You are slowing down. Are you hurt?'], ['fitch', 'No. This fire is just very heavy.']] },
    { at: 99, till: 101, say: [['fitch', 'It is too quiet here.'], ['dunn', 'Stay close. Something is coming.']] },
    { at: 127, till: 134, say: [['fitch', 'The wolf walked right past us.'], ['dunn', 'It is smelling for something.'], ['fitch', 'For its fire. For us.']] },
    { at: 160, till: 170, say: [['fitch', 'Do you remember the song? The Ironjaw walks at night, and the trees bend out of its way.'], ['dunn', 'What does it do at the end of the song?'], ['fitch', 'It takes back what was stolen.']] },
    { at: 216, till: 222, say: [['fitch', 'Its light was right on me, and it stopped.'], ['dunn', 'Maybe it does not want to hurt us.'], ['fitch', 'Then what does it want?']] },
    { at: 546.8, till: 556, say: [['fitch', 'We broke the boat. Perrin trusted us.'], ['dunn', 'We will build a new one.'], ['fitch', 'And everything else we broke?']] },
    { at: 559, till: 570, say: [['dunn', 'Your hands are like ice.'], ['fitch', 'The fire is hurting me. I think it wants to go home.']] },
    { at: 587.5, till: 592, say: [['fitch', 'It looked for Pip for years. And Pip was in my coat.'], ['dunn', 'You did not know.'], ['fitch', 'Now I do.']] },
    { at: 597, till: 613, say: [['fitch', 'Threads. Between all the wheels.'], ['dunn', 'Who would mend a thing down here?'], ['fitch', 'Something that never stopped working.']] },
    { at: 683, till: 696, say: [['dunn', 'The Keeper has stopped. It is only watching.'], ['fitch', 'Why would it stop?'], ['dunn', 'Because of what lives up here.']] },
    { at: 636, till: 641, say: [['dunn', 'The Keeper is right behind us!'], ['fitch', 'We are bringing it back! Please, stop!'], ['dunn', 'It cannot hear you. Run!']] },
    { run: 66, say: [['fitch', 'It is right above us!'], ['dunn', 'Do not look back. Jump when I jump!']] },
    { run: 268, say: [['dunn', 'Its feet! Watch for the red light on the ground!']] },
    { run: 498, say: [['fitch', 'The road is falling away!'], ['dunn', 'Stay on the side that is still there!']] },
    { run: 728, say: [['fitch', 'Asta, I am so cold.'], ['dunn', 'Almost there. Do not stop now!']] },
    { at: 767.5, till: 772, say: [['dunn', 'Yuno? Stay awake. We are nearly there.']] },
    { at: 773.5, till: 779, say: [['dunn', 'Nan asked who looks after me, and you said: I do.']] },
    { at: 781, till: 787, say: [['dunn', 'You always did. Now it is my turn.']] },
    { at: 791, till: 798, say: [['fitch', 'Your sack is gone. Everything we ever owned was in it.'], ['dunn', 'I could not carry both.'], ['fitch', 'And you chose me?'], ['dunn', 'I always will.']] },
    { run: 24, slide: 1, say: [['fitch', 'Whoever has more lights at the bottom wins!'], ['dunn', 'I am bigger. I am faster.']] },
    { run: 150, slide: 1, say: [['dunn', 'Yuno! We are flying!'], ['fitch', 'I do this every day!']] },
    { run: 420, slide: 1, say: [['fitch', 'Are you laughing, Asta?'], ['dunn', 'No. Yes.']] },
    { at: -195, till: -193.6, if: 'swift', say: [['fitch', 'I win! You carry the soup pot.'], ['dunn', 'I always carry the soup pot.']] },
    { at: -195, till: -193.6, not: 'swift', say: [['dunn', 'I win.'], ['fitch', 'You are heavy. That is cheating.']] },
  ],
  // scenes, and where they begin
  starts: [
    { id: 'bram', at: -453.5 }, { id: 'supper', at: -405.6 }, { id: 'leave', at: -372, if: 'leave0' }, { id: 'snatched', at: -336.5 }, { id: 'tock', at: -248 }, { id: 'camp', at: -210.5 }, { id: 'crown', at: -80, if: 'crown', far: true }, { id: 'sleeping', at: -58 }, { id: 'beacon', at: 27, if: 'tower', far: true }, { id: 'boiler', at: 535.6 }, { id: 'plan', at: -30 },
    { id: 'gotpip', at: -334, if: 'won8' }, { id: 'ferry', at: 230.6, if: 'won4' }, { id: 'ennor', at: 574.8, if: 'won5' },
  ],
};
if (typeof module !== 'undefined') module.exports = TALE;
