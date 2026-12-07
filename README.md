# TIDE CURVE — The Saltworks Derby

[![bounty](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/HALCYON1803/golden-hour-cup-v4/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/HALCYON1803/golden-hour-cup-v4/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

A soccer game played from behind the striker, under the floodlights of the
Saltworks Bowl on the final day of the Tide League.

**The one rule:** 3 passes in a row charge the Tide Curve — the next shot
bends around the keeper. **The twist:** rain sweeps in off the sea at 60:00
and the ball skids. Coral Coast vs Ironhill Utd, 24,312 in the Bowl, and the
title turns on Milo Reef's bending 79th-minute winner.

## Play

```sh
node serve.ts   # http://localhost:8080
```

WASD / arrows move, J passes, K or click shoots, Shift sprints, P pauses.
The clock runs 90:00 + 3' of stoppage; the match can end, and the full-time
report shows every number with the maths that adds to it (saves = on-target
− goals, and Milo's 9.4 rating broken into its parts).

## Shots

`shots.json` lists the four staged scenes — kickoff, build-up, the curve-shot
climax in the rain, and full time — each a real render of the game's own code
(`?shot=kickoff|buildup|climax|fulltime`).

## Layout

- `main.ts` — the hand-in program (Node 22, stdlib only)
- `game/index.html` + `game/src/` — the game, one file per job:
  `config` (the world), `random` (seeded), `world` (perspective camera),
  `match` (clock, score, stats, curve meter), `players` (teams + chibi art),
  `ball` (physics + the bending shot), `input`, `audio` (synthesized),
  `engine` (the game running), `bot` (autopilot + self-test),
  `scenes` (the four screenshot scenes), `render` (stadium, pitch, HUD),
  `main` (bootstrap)
- `vendor/makefun-game.ts` — the kit's copy, unchanged
- `screenshots/` — the four shots, 1280×800
