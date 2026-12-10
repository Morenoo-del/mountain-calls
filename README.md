# When the Mountain Calls — The ASCII Roguelike

[![make.fun](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/Morenoo-del/mountain-calls/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/Morenoo-del/mountain-calls/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

An original ASCII roguelike built for the [When the Mountain Calls](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890) bounty on make.fun.

A seeded mountain pass of nine connected regions. One `@` adventurer, keyboard turns, one quest per seed: recover a relic, break a curse, or drive out a beast. A true clue names the target region; gear found in the pass gates the danger — torch, rope, warm cloak, iron key, hunting horn. Settle the quest and the pass changes behind you: an avalanche seals the old road, and the walk home is never the way you came. Death ends the run with its outcome reported.

## Play

Open `game/index.html` in desktop Chrome (no network needed), or serve the `game/` folder with any static HTTP server. Move with arrows / WASD / HJKL, `E` use, `U` herb, `.` wait, `R` new run. A seed can be picked with `?seed=9`.

## Encounters

Bumping a wolf, bandit, or imp opens a choice: strike, throw a stone, brandish a torch, offer food, or step back. Each choice costs something different, and what works depends on the creature — a torch scares wolves and imps but only amuses a bandit. The Beast answers only to the hunting horn, or to a fight.

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`.
- `game/` — the static game. `game/src/` holds one file per job: `rng.js`, `pass.js`, `quest.js`, `enemies.js`, `game.js`, `render.js`, `input.js`, `shots.js`, `main.js`.
- `screenshots/` — four real renders of the game: the pass, an encounter, the changed road home, and a run's end.
- `vendor/makefun-game.ts` — make.fun's dossier library, unchanged.
