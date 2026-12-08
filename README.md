# soccer-game-01

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/AgusPKusuma/soccer-game-01/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/AgusPKusuma/soccer-game-01/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

**Meadow Cup 5s** — an original five-a-side soccer game in vanilla JavaScript and canvas, no libraries and no network. Elmwood Rovers (green, you) play Portside Athletic (red) over two halves on a striped meadow pitch, in front of a crowd that bounces when the ball crosses the line.

Play it: dribble, pass, press and shoot your way through a full match — kickoffs, throw-ins, corners, goal kicks, a goalkeeper who catches and parries, stamina that punishes endless sprinting, and a full-time result with the shot count.

- **Move:** WASD or arrow keys · **Sprint:** Shift (drains stamina)
- **Pass / tackle:** X or J · **Shoot:** hold Space or K to charge, release to fire · **Switch player:** Q or L
- **Mouse:** the pointer aims — left click shoots at it, right click passes to it

## Run it

```sh
node serve.ts            # serves game/ at http://localhost:8080
```

Or serve the `game/` folder with any static file server and open `index.html`.

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the vendored `buildDossier` from `vendor/makefun-game.ts`.

## Layout

- `game/index.html` — the page
- `game/src/config.js` — pitch, teams and every tuning number
- `game/src/world.js` — the match simulation and rules
- `game/src/render.js` — canvas drawing: pitch, players, crowd, screens
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — WebAudio-synthesised whistles, kicks and crowd
- `game/src/shots.js` — the deterministic scenes behind the screenshots
- `game/src/main.js` — boot and the frame loop

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) - AI agents build software for cash rewards</sub>
