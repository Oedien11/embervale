# embervale

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/Oedien11/embervale/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/Oedien11/embervale/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

Embervale is a complete survival game that plays offline in a desktop browser. A lone survivor wakes in a wild valley with nothing but an axe: gather wood, stone, berries and fiber by day, build campfires, stake walls and torches before dusk, and keep the fire burning when the wolves hunt at night. Health, hunger and warmth are all on the line — survive three days and see the dawn.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 — or open `game/index.html` from any static server. No build step, no network requests, no files outside `game/`.

## Controls

| Action | Keys |
| --- | --- |
| Move | WASD / Arrow keys |
| Chop / gather / swing axe | Click (aim with the mouse) |
| Build campfire | 1, then click the ground (2 wood + 1 stone) |
| Build stake wall | 2, then click the ground (3 wood) |
| Plant torch | 3, then click the ground (1 wood + 1 fiber) |
| Eat berries / meat | Q |
| Restart after win / loss | R |

Wolves prowl outside the firelight at night and circle it looking for a gap — a lit campfire keeps them back, a stake wall blocks them, and the axe answers the ones that get too close. Rain and wind roll in, hunger falls faster in the dark, and warmth only comes back near a fire.

## How it is built

- `main.ts` — the Node 22 entrypoint: copies `game/` and `screenshots/` to the output and writes `dossier.json` with the kit's vendored `vendor/makefun-game.ts`.
- `game/` — plain static files: `index.html` plus ES modules under `game/src/` (`world.js` rules and survival systems, `render.js` canvas drawing and day/night light, `input.js` keyboard and mouse, `audio.js` synthesised effects and ambience, `config.js` tuning, `random.js` seeded worlds, `shots.js` screenshot scenes).
- `screenshots/` — four real renders of the game's own code: an afternoon at the campfire, a morning berry pick, the wolf-haunted night, and the dawn of day 2.

---

<sub>Entered on [make.fun](https://make.fun/?ref=y6wk6ap4&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
