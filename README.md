# Yuno & Asta

A co-op action adventure for two players, in 2D with 3D moments. Yuno is small and quick. Asta is huge and strong. Together they steal the heart of a sleeping iron wolf to save someone they love, and everything in the valley starts to break. Now they have to fight their way back and return it. The whole story is in [STORY.md](STORY.md).

**Play:** open `index.html` in Chrome or Edge. No install, no server.

| | Xbox controller | Keyboard, left | Keyboard, right |
|---|---|---|---|
| Move | left stick or d-pad | A D | ◄ ► |
| Jump (Yuno: hold to glide) | A | W | ▲ |
| Fight | X or RT | G | `.` |
| Action | B or LT | F | `/` |
| Alone: change thief | Y | Tab | Tab |
| Alone: wait or come | d-pad down | S | ▼ |

Yuno's action is a pulse of light. Asta's action lifts, throws and slams. Both can catch a ledge and swim. In a conversation, Jump shows the next line, and holding it skips the scene.

**Two players, one computer:** choose it on the title, then each friend presses left for Yuno or right for Asta on the controller or keyboard side they want to use. If a controller isn't listed, press any button on it. The pause menu has Swap characters.

**Two players, online:** one friend chooses Host game and gets a 4-character code. The other chooses Join game and types it. The host keeps the saved progress. If someone drops out, the same code brings them back. If the game is on a website, Copy invite gives a link with the code already filled in.

Online play uses the free public PeerJS service to introduce the two browsers, and Google's and PeerJS's public servers to help them reach each other. The game then runs directly between the two computers. Some work or school networks block this; a phone hotspot usually gets through.

Esc pauses, M mutes. Progress is saved at each lamp.

## Fighting together

- **Tinkers** leap at you. Yuno's strike or pulse jams them, then Asta hits twice as hard. His third punch throws them into the air, where Yuno hits twice as hard.
- **Wardens** wear iron plates that only Asta can break. The hot core inside is Yuno's.
- **Flyers** stay out of Asta's reach. Yuno strikes them down, or Asta punches their shots back.
- Punch while carrying Yuno to throw her straight at an enemy. With no enemy near, it throws her up, the same as the action button.
- If one falls, the other stands beside them to help them up.

- Hits in a row build a counter. The bigger it is, the harder you hit.
- Every 25 coins give each of you one more heart.

## Powers you earn

| Won in | Yuno | Asta |
|---|---|---|
| The Long Wood | **Second wind:** jump again in the air | **Rockfall:** action in the air, to come down like a boulder |
| The Long Wood | **Flash step:** dodge as a blow lands, and time slows | **Iron answer:** hit as a blow lands, and send it back |
| The bosses | **Breath of the Maw:** her light pulls machines in | **Stoker's fire:** the third blow burns |
| The bosses | **Weaver's silk:** hold and let go of fight, to tie them up | **Reaper's edge:** the third blow throws a blade |

The pause menu lists the ones you have.

## Climbs

- **The lantern tree:** light the first bowl so that branches grow for Asta. He stands on the plate, and she rides the wind to the crown.
- **The watchtower:** Asta falls through the cracked floors like a rock. That wakes the rings of light, and Yuno flies from ring to ring to the beacon.
- **The furnace shaft:** melted iron rises behind you. Do not stop.

## The rides

- **The hill of leaves:** a race on two boards, seen from behind. Take the ramps, collect the lights. Whoever has more at the bottom wins.
- **The long road down:** the same view, with the wolf behind you. Jump the logs and holes, steer round the rocks. Yuno burns the thorns, Asta smashes the walls.

## The wolf at the lake

- While it drinks, its head is down and it sees nothing. Run.
- When it lifts its head, its light sweeps the shore. Stop behind a stone, or stand still beside Asta.
- If it catches you, it grabs, throws, stomps or fires plasma. It never does the same thing twice in a row.

## The bosses

The Stoker, the Maw, the Weaver and the Reaper, and the wolf at the end. The first four fight in three stages, and each stage is faster. When a boss is beaten, both press Fight together for the last blow.

### The Stoker

A walking boiler that guards the marsh. Asta breaks its plates, Yuno strikes the fire inside.

- It pounds, sweeps, breathes fire, throws coals and leaps. Each attack has its own warning. Jump the sweep and the shock waves.
- When it breathes in, Yuno's pulse chokes it.

## The river

Light the ferry's lamp, get both thieves on board, and it sails by itself.

- Asta's slam lifts the bow over rocks; without it the boat strikes them. Asta smashes the logs, Yuno burns the thorns, both jump or hit the leaping pikes. Slipways throw the boat into the air. Yuno's pulse wakes the water flowers, which heal you both.
- Then the wolf wades in. Get out from under its jaws, jump when it rakes the deck, and keep moving when its eye charges.
- Asta can punch its rocks back at it. When it grabs the boat, Asta breaks its grip and Yuno strikes its eye.

## Working together

- **Lift and throw:** Asta's action lifts Yuno when they are close, and throws on the second press. Under a ledge the throw always reaches it. Yuno can hop off with jump.
- **Heavy gate:** Asta walks into it to hold it up. Yuno goes under.
- **Lifts:** step on and it goes up. It comes back down for the other one.
- **Fights:** the picture locks on the arena until the fight is won. If one of you is ahead, the other is brought along.

## Files

- `src/level.js` the journey, `src/sim.js` the rules (no graphics), `src/game.js` input, camera and staging, `src/net.js` online play
- `src/tale.js` every scene and line of talk, `src/stage.js` the people and how scenes are staged, `src/run.js` the two 3D rides
- `src/gfx.js` lighting, `src/world.js` scenery, `src/actors.js` animation, `src/audio.js` sound effects and the music player
- `assets/music/` the orchestral score, one file per scene
- `assets/` the models: `heroes`, `folk` (the people), `creatures` (the machines and the wolf), `boss` and `beasts` (the bosses), `row` (the village), `river`, `climbs`, `world`
- `tools/` Blender scripts that make every model and animation

```
node test.js 2p -read                      the same, listening to all the talk, to see how long the journey is
node test.js                               bots play the whole game, in pairs, alone and as two computers, then clumsily at every teamwork spot
python tools/make_music.py                 perform and record the score again (needs numpy, scipy, Blender)
python tools/build.py --live               rebuild the models in visible Blender windows
python tools/build.py creatures --live     rebuild one group
```

`index.html#boss` starts at the Stoker and `index.html#river` at the boat, without touching the saved journey.

three.js and PeerJS (both MIT licence) are bundled in `lib/`.

## Picture and speed

Drawn at 1920 × 1080 and held at 60 frames a second. If a computer cannot keep up, the light shafts soften first, then the edges, and only last does the picture get less sharp. Use Full screen on the title page for exact 1080p.

On a laptop with two graphics chips, the browser must use the fast one: Windows Settings, System, Display, Graphics, add Chrome or Edge, Options, High performance. On a GTX 1650 the game then holds 60 frames a second; on the small built-in chip it does not.
