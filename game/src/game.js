// game.js — the run itself: one @ adventurer, keyboard turns, one quest per
// seed. A turn is a move (or a wait, or a use); after it the monsters step,
// the cold bites, and the run may end. The encounter menu is the heart of
// the game: bumping a monster opens a real choice, and the choice — not the
// bump — decides how the fight ends.
//
// The pass changes the moment the quest is settled: an avalanche seals a
// road, wolves close in behind you, snow blows over the old trail. The way
// back is never the way you came.

import { generatePass, regionOf, tileAt, walkable, TILE } from './pass.js';
import { REGION_NAMES, GEAR, clueFor, questSummary } from './quest.js';
import { KINDS, stepEnemy, lootOf, nameOf } from './enemies.js';
import { makeRng, randInt } from './rng.js';

export const MAX_HP = 24;
export const COLD_DAMAGE = 2;
export const DARK_REGION = 6; // Sunken Chapel: dark without a torch.
export const COLD_REGION = 7; // The Whiteout: cold without a cloak.

/** A fresh run on `seedNumber` (default 9: the relic quest). */
export function createGame(seedNumber = 9) {
  const pass = generatePass(seedNumber);
  const game = {
    seed: seedNumber,
    pass,
    rng: makeRng(`play-${seedNumber}`),
    player: { x: pass.start.x, y: pass.start.y, hp: MAX_HP },
    gear: new Set(),
    stones: 0,
    herbs: 0,
    food: 0,
    turns: 0,
    visited: new Set([0]),
    clueFound: false,
    clueText: '',
    questDone: false,
    passChanged: false,
    mode: 'title', // title | play | encounter | beast | over | win
    encounter: null,
    log: [],
    outcome: null,
    banner: '',
  };
  say(game, `Seed ${seedNumber} — ${pass.quest.title}. The mountain calls.`);
  say(game, 'Find the weathered signpost (S) at the Pine Gate.');
  return game;
}

/** Append a line to the run's message log (kept to the last six). */
export function say(game, text) {
  game.log.push(text);
  if (game.log.length > 6) game.log.shift();
}

/** The region the player stands in (0-8). */
export function playerRegion(game) {
  return regionOf(game.player.x, game.player.y);
}

/** The item on a tile, if any. */
export function itemAt(game, x, y) {
  return game.pass.items.find((it) => it.x === x && it.y === y) ?? null;
}

/** The living monster on a tile, if any. */
export function enemyAt(game, x, y) {
  return game.pass.enemies.find((e) => e.x === x && e.y === y) ?? null;
}

/** The gear names the player carries, for the HUD. */
export function gearList(game) {
  return [...game.gear].map((id) => GEAR[id].name);
}

/**
 * Move the player one tile. Bumping a monster opens its encounter menu
 * instead of moving; a locked door or an icefall without the gear to pass it
 * refuses with a reason; otherwise the step is taken and the turn passes.
 */
export function move(game, dx, dy) {
  if (game.mode !== 'play') return;
  const nx = game.player.x + dx;
  const ny = game.player.y + dy;
  const foe = enemyAt(game, nx, ny);
  if (foe) {
    openEncounter(game, foe);
    return;
  }
  if (!walkable(game.pass, nx, ny, game.gear)) {
    const t = tileAt(game.pass, nx, ny);
    if (t === TILE.door) say(game, 'A sealed door. It wants the Iron Key.');
    else if (t === TILE.peak) say(game, 'An icefall blocks the way. A rope would climb it.');
    else say(game, 'The mountain will not let you pass that way.');
    return;
  }
  game.player.x = nx;
  game.player.y = ny;
  game.turns++;
  game.visited.add(playerRegion(game));
  afterStep(game);
  if (game.mode === 'play') endTurn(game);
}

/** What a step onto a new tile does: pickups, the signpost, the cold. */
function afterStep(game) {
  const { x, y } = game.player;
  const item = itemAt(game, x, y);
  if (item) {
    game.pass.items = game.pass.items.filter((it) => it !== item);
    if (item.kind === 'stones') {
      game.stones += 3;
      say(game, 'You gather 3 stones. (Throw them with 2 in a fight.)');
    } else if (item.kind === 'herbs') {
      game.herbs += 1;
      say(game, 'You pick healing herbs. (Press U to use one.)');
    } else if (item.kind === 'food') {
      game.food += 1;
      say(game, 'You find trail food. (Offer it with 4 in a fight.)');
    } else {
      game.gear.add(item.kind);
      say(game, `You take the ${GEAR[item.kind].name}. ${GEAR[item.kind].blurb}`);
    }
  }
  if (game.pass.features.signpost && x === game.pass.features.signpost.x && y === game.pass.features.signpost.y) {
    readClue(game);
  }
  // Walking home with the quest done ends the run in victory.
  if (game.questDone && x === game.pass.start.x && y === game.pass.start.y) {
    winRun(game);
  }
}

/** Read the signpost: the clue is found, and it is always true. */
export function readClue(game) {
  if (game.clueFound) return;
  game.clueFound = true;
  game.clueText = clueFor(game.pass.quest);
  say(game, game.clueText);
}

/**
 * The E key: take the relic from its shrine, or ring the cursed bell. Both
 * settle the quest — and change the pass behind you.
 */
export function examine(game) {
  if (game.mode !== 'play') return;
  const { x, y } = game.player;
  const relic = game.pass.features.relic;
  if (relic && x === relic.x && y === relic.y && !game.questDone) {
    completeQuest(game, 'You lift the Sunken Relic from its shrine.');
    return;
  }
  const altar = game.pass.features.altar;
  if (altar && x === altar.x && y === altar.y && !game.questDone) {
    completeQuest(game, 'You ring the Cursed Bell. Its note runs clear across the pass — the curse breaks.');
    return;
  }
  say(game, 'Nothing here answers your hands.');
}

/** Settle the quest, then change the pass for the way home. */
function completeQuest(game, text) {
  game.questDone = true;
  say(game, text);
  say(game, game.pass.quest.done);
  changePass(game);
}

/**
 * The pass changes behind you. An avalanche seals the road between Wolf
 * Hollow and the Chapel, wolves close in behind you, and snow blows over
 * the old trail in the Switchbacks and the Sunken Chapel. The grid of
 * regions keeps other roads open, so the way home is harder, never shut.
 */
export function changePass(game) {
  const pass = game.pass;
  game.passChanged = true;
  game.banner = 'THE PASS HAS CHANGED';
  // Seal the road between Wolf Hollow (1) and the Chapel of the Bell (4):
  // the middle three tiles of their corridor become rubble.
  const a = pass.rooms[1];
  const b = pass.rooms[4];
  let x = a.cx;
  let y = a.cy;
  const path = [];
  while (x !== b.cx) {
    path.push({ x, y });
    x += x < b.cx ? 1 : -1;
  }
  while (y !== b.cy) {
    path.push({ x, y });
    y += y < b.cy ? 1 : -1;
  }
  path.push({ x, y });
  const rubble = new Set();
  for (let i = Math.floor(path.length / 2) - 1; i <= Math.floor(path.length / 2) + 1; i++) {
    const tile = path[i];
    if (!tile) continue;
    pass.tiles[tile.y][tile.x] = TILE.wall;
    rubble.add(`${tile.x},${tile.y}`);
  }
  pass.rubble = rubble;
  // Snow blows over the old trail.
  const snowSpots = [];
  for (const region of [3, 6]) {
    const room = pass.rooms[region];
    for (let i = 0; i < 6; i++) {
      const sx = room.x0 + Math.floor(game.rng() * (room.x1 - room.x0 + 1));
      const sy = room.y0 + Math.floor(game.rng() * (room.y1 - room.y0 + 1));
      if (pass.tiles[sy][sx] === TILE.floor) {
        pass.tiles[sy][sx] = TILE.snow;
        snowSpots.push({ x: sx, y: sy });
      }
    }
  }
  // Wolves close in behind you: three of them, near the player's region.
  const region = playerRegion(game);
  const room = pass.rooms[region];
  for (let i = 0; i < 3; i++) {
    for (let guard = 0; guard < 60; guard++) {
      const wx = room.x0 + Math.floor(game.rng() * (room.x1 - room.x0 + 1));
      const wy = room.y0 + Math.floor(game.rng() * (room.y1 - room.y0 + 1));
      if (pass.tiles[wy][wx] !== TILE.floor || enemyAt(game, wx, wy)) continue;
      if (wx === game.player.x && wy === game.player.y) continue;
      pass.enemies.push({ x: wx, y: wy, kind: 'wolf', hp: 7 });
      break;
    }
  }
  say(game, 'THE PASS HAS CHANGED — an avalanche seals the road behind you!');
  say(game, 'Wolves howl somewhere close. Snow blows over the old trail.');
}

/** Open the encounter menu for an ordinary monster. */
function openEncounter(game, foe) {
  game.mode = foe.kind === 'beast' ? 'beast' : 'encounter';
  game.encounter = { enemy: foe };
  say(game, `A ${nameOf(foe.kind)} bars your way! Choose: 1 Strike, 2 Throw stone, 3 Torch, 4 Offer food, 5 Step back.`);
}

/**
 * Resolve one choice from the encounter menu. Every choice spends the turn
 * differently: the strike is strong but invites a counter-blow, the stone is
 * safe but weak and costs stones, the torch only works on things that fear
 * fire, food buys peace at the price of a ration, and stepping back gives
 * the monster a free step. Returns true when the menu closes.
 */
export function chooseEncounter(game, choice) {
  if (game.mode !== 'encounter' && game.mode !== 'beast') return false;
  const foe = game.encounter.enemy;
  const isBeast = game.mode === 'beast';
  if (choice === 2 && isBeast) {
    // The Horn is the Beast's second choice, not a stone.
    if (!game.gear.has('horn')) {
      say(game, 'You have no Hunting Horn to sound.');
      return false;
    }
    game.pass.enemies = game.pass.enemies.filter((e) => e !== foe);
    game.encounter = null;
    game.mode = 'play';
    completeQuest(game, 'You sound the Hunting Horn. The Beast turns from its den and is gone into the storm.');
    return true;
  }
  if (choice === 1) {
    const dmg = randInt(game.rng, 3, 5);
    foe.hp -= dmg;
    say(game, `You strike the ${nameOf(foe.kind)} for ${dmg}.`);
    if (foe.hp <= 0) return killFoe(game, foe);
    return foeStrikesBack(game, foe);
  }
  if (choice === 2) {
    if (game.stones <= 0) {
      say(game, 'No stones to throw. (Gather the pebbles marked o.)');
      return false;
    }
    game.stones -= 1;
    foe.hp -= 2;
    say(game, `You throw a stone: ${foe.hp > 0 ? 'it staggers, but holds.' : 'it falls.'}`);
    if (foe.hp <= 0) return killFoe(game, foe);
    endTurn(game);
    return true;
  }
  if (choice === 3) {
    if (!game.gear.has('torch')) {
      say(game, 'You have no torch to brandish.');
      return false;
    }
    if (!KINDS[foe.kind].fearsFire) {
      say(game, `The ${nameOf(foe.kind)} laughs at your torch — and strikes!`);
      return foeStrikesBack(game, foe);
    }
    game.pass.enemies = game.pass.enemies.filter((e) => e !== foe);
    game.encounter = null;
    game.mode = 'play';
    say(game, `The ${nameOf(foe.kind)} yelps and flees from the flame.`);
    endTurn(game);
    return true;
  }
  if (choice === 4) {
    if (isBeast) {
      say(game, 'The Beast sniffs your offered food — and keeps coming. It wants more than rations.');
      return false;
    }
    if (game.food <= 0) {
      say(game, 'No food to offer. (Trail food is marked f.)');
      return false;
    }
    game.food -= 1;
    game.pass.enemies = game.pass.enemies.filter((e) => e !== foe);
    game.encounter = null;
    game.mode = 'play';
    say(game, `You offer food. The ${nameOf(foe.kind)} eats, and lets you pass.`);
    endTurn(game);
    return true;
  }
  if (choice === 5) {
    // Step back: one tile away from the monster, which then gets a free step.
    const dx = Math.sign(game.player.x - foe.x);
    const dy = Math.sign(game.player.y - foe.y);
    const nx = game.player.x + (Math.abs(dx) >= Math.abs(dy) ? dx : 0);
    const ny = game.player.y + (Math.abs(dx) >= Math.abs(dy) ? 0 : dy);
    if (walkable(game.pass, nx, ny, game.gear) && !enemyAt(game, nx, ny)) {
      game.player.x = nx;
      game.player.y = ny;
      say(game, 'You step back, giving ground.');
    } else {
      say(game, 'No room to step back — the mountain is at your back.');
    }
    game.encounter = null;
    game.mode = 'play';
    const bite = stepEnemy(game.pass, foe, game.player, game.rng);
    if (bite) hurt(game, bite.damage, nameOf(foe.kind));
    endTurn(game);
    return true;
  }
  return false;
}

/** A monster falls: loot drops, the menu closes, the turn passes. */
function killFoe(game, foe) {
  game.pass.enemies = game.pass.enemies.filter((e) => e !== foe);
  const loot = lootOf(foe.kind);
  if (loot) {
    game.pass.items.push({ x: foe.x, y: foe.y, kind: loot });
    say(game, `The ${nameOf(foe.kind)} falls — it drops something (${loot === 'stones' ? 'stones o' : loot === 'food' ? 'food f' : 'herbs !'}).`);
  } else {
    say(game, `The ${nameOf(foe.kind)} falls.`);
  }
  if (foe.kind === 'beast' && !game.questDone) {
    game.encounter = null;
    game.mode = 'play';
    completeQuest(game, 'The Beast of the Summit is slain. The pass breathes again.');
    return true;
  }
  game.encounter = null;
  game.mode = 'play';
  endTurn(game);
  return true;
}

/** The monster's counter-blow after your strike (or its scorn of your torch). */
function foeStrikesBack(game, foe) {
  hurt(game, KINDS[foe.kind].damage, nameOf(foe.kind));
  if (game.mode === 'over') {
    game.encounter = null;
    return true;
  }
  game.encounter = null;
  game.mode = 'play';
  endTurn(game);
  return true;
}

/** Hurt the player; at 0 HP the run ends and reports its outcome. */
export function hurt(game, damage, source) {
  game.player.hp -= damage;
  say(game, `The ${source} hits you for ${damage}. (${Math.max(0, game.player.hp)}/${MAX_HP} HP)`);
  if (game.player.hp <= 0) {
    game.player.hp = 0;
    die(game, `slain by ${source}`);
  }
}

/** Death ends the run; the outcome report names the cause and the run. */
export function die(game, cause) {
  game.mode = 'over';
  game.outcome = {
    result: 'death',
    cause,
    turns: game.turns,
    regions: game.visited.size,
    questDone: game.questDone,
    seed: game.seed,
  };
  say(game, `The mountain claims you — ${cause}.`);
}

/** Walking home with the quest settled ends the run in victory. */
export function winRun(game) {
  game.mode = 'win';
  game.outcome = {
    result: 'victory',
    cause: 'the pass is crossed',
    turns: game.turns,
    regions: game.visited.size,
    questDone: true,
    seed: game.seed,
  };
  say(game, 'You step out of the Pine Gate, the quest settled. The mountain lets you go.');
}

/**
 * The end of a turn: every monster steps (and bites when it ends beside
 * you), and the Whiteout's cold bites when you stand in it uncloaked.
 */
export function endTurn(game) {
  if (game.mode !== 'play') return;
  for (const foe of [...game.pass.enemies]) {
    if (game.mode !== 'play') break;
    const bite = stepEnemy(game.pass, foe, game.player, game.rng);
    if (bite) hurt(game, bite.damage, nameOf(foe.kind));
  }
  if (game.mode !== 'play') return;
  if (playerRegion(game) === COLD_REGION && !game.gear.has('cloak')) {
    game.player.hp -= COLD_DAMAGE;
    say(game, `The Whiteout cold bites you (-${COLD_DAMAGE} HP). A Warm Cloak would hold it off.`);
    if (game.player.hp <= 0) {
      game.player.hp = 0;
      die(game, 'frozen in the Whiteout');
    }
  }
}

/** Wait one turn in place: monsters move, the cold bites. */
export function wait(game) {
  if (game.mode !== 'play') return;
  game.turns++;
  endTurn(game);
}

/** Use one herb to mend 6 HP, spending the turn. */
export function useHerb(game) {
  if (game.mode !== 'play') return;
  if (game.herbs <= 0) {
    say(game, 'No herbs to use. (Healing herbs are marked !.)');
    return;
  }
  if (game.player.hp >= MAX_HP) {
    say(game, 'You are already hale — save the herbs.');
    return;
  }
  game.herbs -= 1;
  game.player.hp = Math.min(MAX_HP, game.player.hp + 6);
  say(game, `You chew the bitter herbs and mend (+6 HP, now ${game.player.hp}/${MAX_HP}).`);
  game.turns++;
  endTurn(game);
}

/** Leave the title screen and begin the run. */
export function startRun(game) {
  if (game.mode === 'title') game.mode = 'play';
}
