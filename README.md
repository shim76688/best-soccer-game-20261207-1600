# Pocket Cup Soccer

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/shim76688/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/shim76688/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

A complete 5-a-side soccer game that runs in a desktop browser from its own
files — no build step, no network request, no library. You are the **Crimson
Comets** (red) against the **Azure Arrows** (blue), in a two-minute match
under a bouncing crowd.

## How to play

Open `game/index.html` in a browser (or serve the `game/` folder with any
static server, for example `node serve.ts`, then visit
http://localhost:8080). Press Enter or click to kick off.

| Key | Action |
| --- | --- |
| WASD / Arrow keys | Move the controlled player |
| Space (hold, then release) | Shoot — holding longer charges a harder, rising shot |
| X | Pass to the teammate in the best lane |
| Shift | Sprint — fast, but it drains stamina |
| Q | Switch to the teammate nearest the ball |
| M | Mute / unmute |
| R | Play again after full time |

## The match

- **Two minutes on the clock**, first to three goals ends it early. Level at
  full time? A **golden-goal overtime** decides it.
- **Passing beats chasing.** Teammates spread out to offer lanes, and a pass
  under pressure keeps the move alive. Sprinting drains stamina — a tired
  player presses slowly, so shaping the move matters more than running at
  the ball.
- **Feel:** a pass travels flat and firm, a charged shot rises off the
  ground with a motion trail, the goalkeeper guards the line and dives at
  close shots, and the ball pings off the posts.
- **The crowd reacts:** a goal brings a horn, a roar, confetti and a
  bouncing stand; the scoreboard, the clock and the goal log stay on screen,
  and full time shows the result with every goal listed.

## The code

Everything is plain JavaScript under `game/src/`, one file per job:

- `config.js` — pitch size, teams, match rules, physics numbers
- `pitch.js` — the field: its geometry and its painted lines and goals
- `players.js` — movement, stamina, tackling, and the AI for both teams
- `ball.js` — rolling, bouncing, rising shots, and the goal-line verdict
- `match.js` — the state machine: kickoff, goals, clock, full time
- `render.js` — the crowd, the players in their kits, the ball, the screens
- `input.js` — keyboard and mouse state
- `audio.js` — every sound synthesised with WebAudio (kick, whistle, horn,
  crowd) — no audio files
- `main.js` — the game loop that wires it all together

`main.ts` at the repository root hands the game in for the make.fun bounty:
it copies `game/` and `screenshots/` to the output directory and writes
`dossier.json` with the kit's vendored library. Run it with
`mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.

## Screenshots

The `screenshots/` folder holds four real renders of the game itself:
mid-match play (the cover), the title screen, a goal celebration, and full
time.
