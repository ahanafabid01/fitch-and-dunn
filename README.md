# Fitch & Dunn

A co-op side-scroller for two players, told without words. Fitch is small and quick. Dunn is huge and strong. Together they steal the heart of a sleeping giant machine, and everything in the valley starts to break. Now they have to fight their way back and return it.

**Play:** open `index.html` in Chrome or Edge. No install, no server.

| | Xbox controller | Keyboard, left | Keyboard, right |
|---|---|---|---|
| Move | left stick or d-pad | A D | ◄ ► |
| Jump (Fitch: hold to glide) | A | W | ▲ |
| Fight | X or RT | G | `.` |
| Action | B or LT | F | `/` |
| Alone: change thief | Y | Tab | Tab |
| Alone: wait or come | d-pad down | S | ▼ |

Fitch's action is a pulse of light. Dunn's action lifts, throws and slams.

**Two players, one computer:** choose it on the title, then each friend presses left for Fitch or right for Dunn on the controller or keyboard side they want to use. If a controller isn't listed, press any button on it. The pause menu has Swap characters.

**Two players, online:** one friend chooses Host game and gets a 4-character code. The other chooses Join game and types it. The host keeps the saved progress. If someone drops out, the same code brings them back. If the game is on a website, Copy invite gives a link with the code already filled in.

Online play uses the free public PeerJS service to introduce the two browsers, and Google's and PeerJS's public servers to help them reach each other. The game then runs directly between the two computers. Some work or school networks block this; a phone hotspot usually gets through.

Esc pauses, M mutes. Progress is saved at each lamp.

## Fighting together

- **Tinkers** leap at you. Fitch's strike or pulse jams them, then Dunn hits twice as hard. His third punch throws them into the air, where Fitch hits twice as hard.
- **Wardens** wear iron plates that only Dunn can break. The hot core inside is Fitch's.
- **Flyers** stay out of Dunn's reach. Fitch strikes them down, or Dunn punches their shots back.
- Punch while carrying Fitch to throw her straight at an enemy.
- If one falls, the other stands beside them to help them up.

## The giant at the lake

- While it drinks, its head is down and it sees nothing. Run.
- When it lifts its head, its light sweeps the shore. Stop behind a stone, or stand still beside Dunn.
- If it catches you, it grabs, throws, stomps or fires plasma. It never does the same thing twice in a row.

## Working together

- **Lift and throw:** Dunn's action lifts Fitch when they are close, and throws on the second press. Under a ledge the throw always reaches it. Fitch can hop off with jump.
- **Heavy gate:** Dunn walks into it to hold it up. Fitch goes under.
- **Lifts:** step on and it goes up. It comes back down for the other one.
- **Thorn walls:** they open once both of you are there and the fight is won. If one waits at the wall, the other is brought along.

## Files

- `src/level.js` the journey, `src/sim.js` the rules (no graphics), `src/game.js` input, camera and staging, `src/net.js` online play
- `src/gfx.js` lighting, `src/world.js` scenery, `src/actors.js` animation, `src/audio.js` sound effects and the music player
- `assets/music/` the orchestral score, one file per scene
- `tools/` Blender scripts that make every model and animation

```
node test.js                               bots play the whole game, in pairs, alone and as two computers, then clumsily at every teamwork spot
python tools/make_music.py                 perform and record the score again (needs numpy, scipy, Blender)
python tools/build.py --live               rebuild the models in visible Blender windows
python tools/build.py creatures --live     rebuild one group
```

three.js and PeerJS (both MIT licence) are bundled in `lib/`.

## Picture and speed

Drawn at 1920 × 1080 and held at 60 frames a second. If a computer cannot keep up, the light shafts soften first, then the edges, and only last does the picture get less sharp. Use Full screen on the title page for exact 1080p.
