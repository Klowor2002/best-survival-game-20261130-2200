# EMBERHOLD — survive 7 nights on the Ashen Coast

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/c/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/Klowor2002/best-survival-game-20261130-2200/rank.svg)](https://make.fun/c/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/Klowor2002/best-survival-game-20261130-2200/reward.svg)](https://make.fun/c/best-survival-game-20261130-2200)

A 2D top-down survival game in plain JavaScript and canvas — no engine, no
assets, no network. You are a shipwrecked keeper on a volcanic ash coast.
Gather by day (chop pines, mine basalt, pick emberberries, fish the
tidepools), craft by need — **12 craftables**: campfire, shelter, spear,
torch, cooked fish, bandage, snare, stone axe, fiber rope, ember lantern,
raft plank, beacon kit — and survive the **ash-wolves** that circle your
firelight for **7 nights** across **3 biomes** (pinewood, basalt shore,
ashfield). On the seventh dawn, raise the signal beacon on the cliff and
light it — or perish on the coast.

Every choice spends one resource to save another: burn wood for the fire or
save it for the beacon; eat raw berries now or cook fish for more; sleep to
heal or gather while the wolves hunt. All art is drawn on the canvas in
code, all sound is synthesized WebAudio, and the simulation is
deterministic — a seeded RNG and a fixed 60 Hz step, so the scripted
autopilot in `tools/` can play it through to both endings.

Entered in [make.fun — Make the best survival game](https://make.fun/c/best-survival-game-20261130-2200).

## Run it

```sh
node serve.ts          # serves game/ at http://localhost:8080
```

Open the page in desktop Chrome and play offline. Keys: WASD / arrows to
move, **E** gather · use · sleep, **Space** spear, **F** eat, **Q** bandage,
**1–0, -, =** craft (or click the craft bar).

Hand it in the way the grader does:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Prove it is playable without a browser:

```sh
node tools/autopilot-proof.mjs   # gathers, crafts, survives a night, reaches BOTH endings
```

## Layout

- `main.ts` — the hand-in program (program/v1, Node 22 stdlib only)
- `vendor/makefun-game.ts` — the kit's dossier library, byte-identical
- `game/index.html` + `game/src/` — the game: `config.js` (theme, palette,
  biomes, tuning, recipes), `rng.js`, `input.js`, `audio.js`, `sprites.js`
  (all canvas art), `world.js` (simulation + wolf AI), `render.js`,
  `shots.js` (deterministic screenshot scenes), `main.js` (loop + screens)
- `screenshots/` — four real renders of the game via `?shot=` scenes
- `shots.json` — the screenshot scene list

MIT licensed.
