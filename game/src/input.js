// input.js — the keyboard. One keypress is one turn (or one menu choice):
// arrows and WASD and the vi keys move, E uses what is underfoot, U spends
// a herb, . waits, Enter starts, R begins a new run on a new seed.
//
// The encounter menu takes number keys 1-5; while it is open the movement
// keys do nothing, so a choice cannot be made by accident.

import { move, wait, examine, useHerb, startRun, chooseEncounter } from './game.js';

const MOVES = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  w: [0, -1],
  s: [0, 1],
  a: [-1, 0],
  d: [1, 0],
  k: [0, -1],
  j: [0, 1],
  h: [-1, 0],
  l: [1, 0],
};
// No diagonal vi keys: U is the herb key, and the diagonals would collide with it.
/**
 * Handle one keydown for `game`. `onRestart` is called when the player asks
 * for a new run (R), so the host can build a fresh game on a new seed.
 */
export function handleKey(game, key, onRestart) {
  if (game.mode === 'encounter' || game.mode === 'beast') {
    const choice = ['1', '2', '3', '4', '5'].indexOf(key) + 1;
    if (choice >= 1) chooseEncounter(game, choice);
    return;
  }
  if (key === 'Enter' && game.mode === 'title') {
    startRun(game);
    return;
  }
  if (key === 'r' || key === 'R') {
    if (game.mode === 'over' || game.mode === 'win' || game.mode === 'play') onRestart();
    return;
  }
  if (game.mode !== 'play') return;
  const step = MOVES[key];
  if (step) {
    move(game, step[0], step[1]);
    return;
  }
  if (key === '.' || key === ' ') wait(game);
  else if (key === 'e' || key === 'E') examine(game);
  else if (key === 'u' || key === 'U') useHerb(game);
}
