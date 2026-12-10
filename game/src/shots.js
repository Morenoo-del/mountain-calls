// shots.js — the screenshot scenes behind ?shot=cover|encounter|return|end.
// Each one plays the real rules forward from a fresh run on a fixed seed,
// steered by a breadth-first autopilot that walks the real corridors, picks
// up the real gear and opens the real menus, so every frame is what a short
// game really looks like and the same seed always gives the same frame.
//
//   cover     — mid-run in the Frozen Tarn: seed, region, quest, clue and
//               gear all on screen, the map wide open.
//   encounter — beside a wolf in Wolf Hollow, the choice menu open.
//   return    — the relic taken, the pass changed, on the road home.
//   end       — frozen in the Whiteout: the run's end with its outcome.

import { createGame, move, examine, chooseEncounter, wait, useHerb, startRun, enemyAt } from './game.js';
import { walkable, regionOf } from './pass.js';
import { KINDS } from './enemies.js';

/** Breadth-first steps from the player to (tx, ty). Monsters are not walls:
 * the road runs through them, and stepping onto one opens the real
 * encounter, which walkTo then resolves — the way a player walks into a
 * fight rather than around it. */
export function findPath(game, tx, ty, avoid) {
  const pass = game.pass;
  const startKey = `${game.player.x},${game.player.y}`;
  const seen = new Map([[startKey, null]]);
  const queue = [{ x: game.player.x, y: game.player.y }];
  const blocked = (x, y) => {
    if (avoid && avoid.has(`${x},${y}`)) return true;
    return !walkable(pass, x, y, game.gear);
  };
  while (queue.length > 0) {
    const cur = queue.shift();
    if (cur.x === tx && cur.y === ty) {
      const steps = [];
      let node = cur;
      while (seen.get(`${node.x},${node.y}`)) {
        const prev = seen.get(`${node.x},${node.y}`);
        steps.unshift([node.x - prev.x, node.y - prev.y]);
        node = prev;
      }
      return steps;
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      const k = `${nx},${ny}`;
      if (seen.has(k) || blocked(nx, ny)) continue;
      seen.set(k, cur);
      queue.push({ x: nx, y: ny });
    }
  }
  return null;
}

/** Walk the autopilot's path, resolving any fight it bumps into. */
export function walkTo(game, tx, ty, avoid) {
  for (let guard = 0; guard < 800; guard++) {
    if (game.mode !== 'play') return false;
    if (game.player.x === tx && game.player.y === ty) return true;
    if (game.player.hp <= 8 && game.herbs > 0) useHerb(game);
    const path = findPath(game, tx, ty, avoid);
    if (!path || path.length === 0) return game.player.x === tx && game.player.y === ty;
    move(game, path[0][0], path[0][1]);
    resolveFight(game);
  }
  return game.player.x === tx && game.player.y === ty;
}

/**
 * Resolve an open encounter the autopilot's way: a torch sends what fears
 * fire running, a stone softens what does not, and the blade finishes it.
 */
function resolveFight(game) {
  for (let guard = 0; guard < 40 && (game.mode === 'encounter' || game.mode === 'beast'); guard++) {
    const foe = game.encounter.enemy;
    if (game.mode === 'beast') {
      chooseEncounter(game, game.gear.has('horn') ? 2 : 1);
    } else if (game.gear.has('torch') && KINDS[foe.kind].fearsFire) {
      chooseEncounter(game, 3);
    } else if (game.stones > 0 && foe.hp > 2) {
      chooseEncounter(game, 2);
    } else {
      chooseEncounter(game, 1);
    }
  }
}

/** The tile of an item kind, or null. */
function itemTile(game, kind) {
  const item = game.pass.items.find((it) => it.kind === kind);
  return item ? { x: item.x, y: item.y } : null;
}

/** The cover: the signpost read, torch, rope, cloak and key carried, standing in the Frozen Tarn. */
function stageCover(game) {
  startRun(game);
  const sign = game.pass.features.signpost;
  walkTo(game, sign.x, sign.y);
  for (const kind of ['torch', 'rope', 'cloak', 'key']) {
    const spot = itemTile(game, kind);
    if (spot) walkTo(game, spot.x, spot.y);
  }
  const tarn = game.pass.rooms[5];
  walkTo(game, tarn.cx, tarn.cy);
  return game;
}

/** The encounter: beside a wolf in Wolf Hollow, the choice menu open. */
function stageEncounter(game) {
  startRun(game);
  const sign = game.pass.features.signpost;
  walkTo(game, sign.x, sign.y);
  const torch = itemTile(game, 'torch');
  if (torch) walkTo(game, torch.x, torch.y);
  const stones = itemTile(game, 'stones');
  if (stones) walkTo(game, stones.x, stones.y);
  for (let attempt = 0; attempt < 12; attempt++) {
    const wolf = game.pass.enemies.find((e) => e.kind === 'wolf' && regionOf(e.x, e.y) === 1);
    if (!wolf) break;
    // Step onto a tile beside the wolf, then bump into it.
    let bumped = false;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ax = wolf.x + dx;
      const ay = wolf.y + dy;
      if (!walkable(game.pass, ax, ay, game.gear) || enemyAt(game, ax, ay)) continue;
      if (!walkTo(game, ax, ay)) continue;
      const foe = game.pass.enemies.find((e) => e.kind === 'wolf' && regionOf(e.x, e.y) === 1);
      if (!foe) break;
      move(game, Math.sign(foe.x - game.player.x), Math.sign(foe.y - game.player.y));
      if (game.mode === 'encounter') bumped = true;
      break;
    }
    if (bumped) return game;
    resolveFight(game);
    if (game.mode !== 'play') return game;
  }
  return game;
}

/** The return: the relic taken, the pass changed, a few steps down the road home. */
function stageReturn(game) {
  startRun(game);
  const sign = game.pass.features.signpost;
  walkTo(game, sign.x, sign.y);
  for (const kind of ['torch', 'key']) {
    const spot = itemTile(game, kind);
    if (spot) walkTo(game, spot.x, spot.y);
  }
  const relic = game.pass.features.relic;
  if (relic) {
    walkTo(game, relic.x, relic.y);
    examine(game);
  }
  // Walk home through the Chapel, past the sealed road: the changed pass.
  const chapel = game.pass.rooms[4];
  walkTo(game, chapel.cx, chapel.cy);
  return game;
}

/** The end: into the Whiteout without a cloak, waiting for the cold. */
function stageEnd(game) {
  startRun(game);
  const cloak = itemTile(game, 'cloak');
  const avoid = cloak ? new Set([`${cloak.x},${cloak.y}`]) : null;
  const whiteout = game.pass.rooms[7];
  walkTo(game, whiteout.cx, whiteout.cy, avoid);
  for (let i = 0; i < 40 && game.mode === 'play'; i++) wait(game);
  return game;
}

/**
 * Set `game` (a fresh run on `seed`) to the named scene and return it.
 * Any other name is the cover.
 */
export function stageShot(name, seed) {
  const game = createGame(seed);
  if (name === 'encounter') return stageEncounter(game);
  if (name === 'return') return stageReturn(game);
  if (name === 'end') return stageEnd(game);
  return stageCover(game);
}
