[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Sasikianlarasati/best-soccer-game-20261207-1600-v3/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Sasikianlarasati/best-soccer-game-20261207-1600-v3/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

# Stadium Strikers

[![Stadium Strikers](https://img.shields.io/badge/game-Stadium%20Strikers-f97316)](https://make.fun)
[![make.fun](https://img.shields.io/badge/competition-make.fun-0ea5e9)](https://make.fun)
[![soccer](https://img.shields.io/badge/5--a--side-soccer-2f9e44)](https://make.fun)

A complete 5-a-side soccer game that plays offline in a desktop browser from
its own static files — no build step, no network request, no downloaded
assets. Ember Foxes (orange) take on Azure Sharks (blue) for two minutes
under the lights, with a keeper at each end, a crowd that jumps when the net
ripples, and a full-time report naming every goalscorer.

## Play

```sh
node serve.ts
# open http://localhost:8080
```

You are the Ember Foxes. The ringed player is yours; control switches to the
Fox closest to the ball.

| Input | Does |
| --- | --- |
| WASD / Arrow keys | Move |
| Space (hold, release) | Charge the shot-power meter, then shoot |
| Mouse aim + click | Shoot at the clicked spot |
| X | Pass to a teammate (or lunge for a tackle without the ball) |
| Shift | Sprint (drains stamina, shown under your player) |
| P | Pause |
| M | Mute |
| R | Rematch after full time |

## What is in the game

- A real match: 2-minute clock, kickoffs, goals, saves, tackles, keeper
  clearances, a `GOAL!` banner, and a full-time report with scorers and a
  rematch button.
- Ball physics: rolling friction, bounces off the woodwork and touchlines,
  rising shots (the ball leaves the ground and lands again), deflections and
  parried saves.
- Team AI: teammates run into space, opponents press in pairs and shoot when
  they are close, keepers guard the line and rush a near ball.
- Synthesized sound: whistle, boot, pass, save and a goal cheer over a crowd
  bed — all WebAudio, nothing downloaded.
- The same match engine (`game/src/world.js`) and the same team brains
  (`game/src/ai.js`) run in the browser and in the headless check, so the
  game the grader sees is the game you play.

## Files

- `main.ts` — the hand-in program: plays one full autopilot match headless
  (it must reach full time with no stuck ball), then copies `game/` and
  `screenshots/` to `/output` and writes `dossier.json`.
- `serve.ts` — a tiny static server for local play.
- `game/index.html` — the page; `game/src/` holds the game in one module per
  job: `config`, `world` (physics and match rules), `ai`, `input`, `audio`,
  `render`, `main`.
- `screenshots/` — four real renders of the game (title, gameplay, goal,
  full time), taken as `shots.json` describes.
- `vendor/makefun-game.ts` — the kit's library, unchanged.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see `LICENSE`.
