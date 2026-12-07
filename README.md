[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/calebakinjomo/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/calebakinjomo/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

# SUNDAY LEAGUE STRIKERS

A complete 5-a-side soccer game, built for the [make.fun best soccer game bounty](https://make.fun/bounty/best-soccer-game-20261207-1600). Amber Athletic vs Teal Town, two 3-minute halves, top-down 2D canvas — no libraries, no network, plain static files under `game/`.

## How to play

Open `game/index.html` from any static server (for example `python3 -m http.server` inside `game/`) and press Enter to kick off. You control the Amber team (gold kits); the game auto-switches you to the teammate nearest the ball.

- **WASD / Arrow keys** — move
- **J / Z** — pass to the teammate best placed ahead of you (or click the pitch to aim a pass there)
- **K / X** — shoot; hold to charge for a harder, rising shot
- **L / Shift** — sprint (drains stamina, shown under your player; it refills while you walk)
- **Space** — tackle / press the ball carrier
- **Click a teammate** — switch control to them
- **P** — pause · **M** — mute · **R** — restart

## What is in the game

- **A real match:** kickoff formations, a clock counting down two 3-minute halves, half-time (teams swap ends), full-time whistle and a result screen with the score, scorers, shots, possession and passes — then play again.
- **Soccer that rewards shaping a move:** teammates make runs and offer passing lanes, opponents press, mark and shoot when in range, and both keepers read the play, shuffle along the line and dive at close shots.
- **Ball physics:** friction, post bounces, a net that ripples, and charged shots that rise off the grass (watch the shadow stay behind).
- **Feel:** a pass that travels, a shot that rises, a crowd along both touchlines that roars on a goal, confetti, a "GOAL!" banner, and synthesised whistle, kick, horn and crowd sounds (WebAudio — no audio files).
- **Stamina:** sprinting drains it; a tired player cannot sprint until it refills.

## Screenshots

The four images in `screenshots/` are real renders of this game's own code in a browser, staged through the game's `?shot=` parameter (`cover`, `goal`, `kickoff`, `fulltime`) — the same code path as play, frozen in a scene.

## Structure

| File | Job |
| --- | --- |
| `game/index.html` | Page and canvas |
| `game/src/config.js` | Pitch, teams, timings, tuning |
| `game/src/input.js` | Keyboard + mouse |
| `game/src/physics.js` | Ball, posts, goals, traps |
| `game/src/teams.js` | Squads, stamina, switching |
| `game/src/ai.js` | Teammates, opponents, keepers |
| `game/src/render.js` | Pitch, kits, crowd, HUD, screens |
| `game/src/audio.js` | Synthesised whistle, cheer, kick |
| `game/src/shots.js` | Staged `?shot=` screenshot scenes |
| `game/src/main.js` | Loop, kickoff, goals, clock, match end |

## Handing it in

`main.ts` (Node 22+, standard library only) copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json` with `buildDossier` from `vendor/makefun-game.ts`:

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Run it twice — both runs must write byte-identical output.

## License

MIT — see `LICENSE`.
