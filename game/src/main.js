// main.js — the bootstrap: read the seed and the scene from the URL, build
// the run, and keep the canvas painted.
//
//   ?seed=9            the run's seed (default 9: the relic quest)
//   ?shot=cover       stage the cover scene (also: encounter, return, end)
//   ?shot=encounter&seed=9
//
// A staged scene is the real game driven to a real state by the autopilot in
// shots.js — the same code a player drives with the keyboard. No scene
// cheats: every step is a legal turn.

import { createGame } from './game.js';
import { render } from './render.js';
import { handleKey } from './input.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') ?? 9) || 9;
const shot = params.get('shot');

let game = shot ? stageShot(shot, seed) : createGame(seed);

function paint() {
  render(ctx, game, canvas.width, canvas.height);
  const status = document.getElementById('status');
  if (status) status.textContent = `When the Mountain Calls, seed ${game.seed}. Mode: ${game.mode}.`;
}
paint();

window.addEventListener('keydown', (event) => {
  if (shot) return; // a staged scene is a photograph, not a game in progress
  const before = game.mode;
  handleKey(game, event.key, () => {
    game = createGame(Math.floor(Math.random() * 100000) + 1);
  });
  if (game.mode !== before || event.key.length === 1 || event.key.startsWith('Arrow')) {
    event.preventDefault();
    paint();
  }
});
