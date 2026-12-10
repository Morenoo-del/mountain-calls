// pass.js — the seeded mountain pass: nine connected regions on a 3x3 grid,
// carved from solid rock, with corridors between neighbours, terrain, gear,
// monsters and the quest's target placed by the seed.
//
// The map is 72 wide and 36 tall. Each region is a 24x12 block holding one
// room; corridors join each room to its right and lower neighbours, so the
// pass is one connected whole. Gates: the Sunken Chapel's shrine door ('+')
// opens only with the Iron Key, and the icefall ('^') on the road to the
// Summit climbs only with a rope. Both are passable in a gate-blind check,
// which is how the play-test proves the pass is connected.

import { makeRng, randInt, pick } from './rng.js';
import { REGION_NAMES, questForSeed } from './quest.js';

export const MAP_W = 72;
export const MAP_H = 36;
export const REGION_W = 24;
export const REGION_H = 12;

// The glyphs a map tile can hold, and what each one is.
export const TILE = {
  wall: '#',
  floor: '.',
  tree: 'T',
  peak: '^',
  water: '~',
  snow: '%',
  door: '+',
  signpost: 'S',
  altar: 'A',
  relic: 'R',
};

/** The region index (0-8) a tile sits in. */
export function regionOf(x, y) {
  const col = Math.max(0, Math.min(2, Math.floor(x / REGION_W)));
  const row = Math.max(0, Math.min(2, Math.floor(y / REGION_H)));
  return row * 3 + col;
}

/** A pass record: tiles, rooms, features, items, monsters and the quest. */
export function generatePass(seedNumber) {
  const rng = makeRng(seedNumber);
  const quest = questForSeed(seedNumber);
  const tiles = [];
  for (let y = 0; y < MAP_H; y++) tiles.push(new Array(MAP_W).fill(TILE.wall));

  // One room per region, inset from its block so corridors have rock to cut.
  const rooms = [];
  for (let r = 0; r < 9; r++) {
    const col = r % 3;
    const row = Math.floor(r / 3);
    const bx = col * REGION_W;
    const by = row * REGION_H;
    const x0 = bx + randInt(rng, 2, 3);
    const x1 = bx + REGION_W - randInt(rng, 3, 4);
    const y0 = by + randInt(rng, 2, 3);
    const y1 = by + REGION_H - randInt(rng, 3, 4);
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) tiles[y][x] = TILE.floor;
    }
    rooms.push({ x0, y0, x1, y1, cx: (x0 + x1) >> 1, cy: (y0 + y1) >> 1 });
  }

  const key = (x, y) => `${x},${y}`;
  const corridorTiles = new Set();
  const carve = (x, y) => {
    tiles[y][x] = TILE.floor;
    corridorTiles.add(key(x, y));
  };
  // An L-shaped corridor between two room centres: across, then down.
  const corridor = (a, b) => {
    let x = a.cx;
    let y = a.cy;
    while (x !== b.cx) {
      carve(x, y);
      x += x < b.cx ? 1 : -1;
    }
    while (y !== b.cy) {
      carve(x, y);
      y += y < b.cy ? 1 : -1;
    }
    carve(x, y);
  };
  for (let r = 0; r < 9; r++) {
    const col = r % 3;
    const row = Math.floor(r / 3);
    if (col < 2) corridor(rooms[r], rooms[r + 1]);
    if (row < 2) corridor(rooms[r], rooms[r + 3]);
  }

  // Terrain scatter, kept off corridors and room centres so the road stays open.
  const scatter = (region, glyph, count) => {
    const room = rooms[region];
    let placed = 0;
    let guard = 0;
    while (placed < count && guard++ < 200) {
      const x = randInt(rng, room.x0, room.x1);
      const y = randInt(rng, room.y0, room.y1);
      if (tiles[y][x] !== TILE.floor || corridorTiles.has(key(x, y))) continue;
      if (x === room.cx && y === room.cy) continue;
      tiles[y][x] = glyph;
      placed++;
    }
  };
  scatter(0, TILE.tree, randInt(rng, 5, 8));
  scatter(1, TILE.tree, randInt(rng, 3, 5));
  scatter(2, TILE.water, randInt(rng, 6, 9));
  scatter(5, TILE.water, randInt(rng, 8, 12));
  scatter(7, TILE.snow, randInt(rng, 14, 20));
  scatter(8, TILE.peak, randInt(rng, 4, 6));
  scatter(6, TILE.snow, randInt(rng, 3, 5));

  // A free floor tile in a region, clear of corridors, centres and features.
  const taken = new Set();
  const freeTile = (region) => {
    const room = rooms[region];
    for (let guard = 0; guard < 300; guard++) {
      const x = randInt(rng, room.x0, room.x1);
      const y = randInt(rng, room.y0, room.y1);
      if (tiles[y][x] !== TILE.floor) continue;
      if (corridorTiles.has(key(x, y))) continue;
      if (taken.has(key(x, y))) continue;
      if (x === room.cx && y === room.cy) continue;
      taken.add(key(x, y));
      return { x, y };
    }
    return { x: room.cx, y: room.cy };
  };

  const pass = {
    seed: seedNumber,
    quest,
    tiles,
    rooms,
    corridorTiles,
    start: { x: rooms[0].cx, y: rooms[0].cy },
    items: [],
    enemies: [],
    features: { signpost: null, altar: null, relic: null, icefall: [] },
  };

  // The Sunken Chapel's shrine nook, built before anything is placed in the
  // region so nothing spawns inside its walls: a walled 5x2 shrine in the
  // room's south-east corner, one sealed door on its west wall, the relic
  // within. The door is the only way in, and it opens only with the Iron Key.
  if (quest.id === 'relic') {
    const room = rooms[6];
    const nx = room.x1 - 5;
    const ny = room.y1 - 2;
    for (let y = ny - 1; y <= ny + 2; y++) {
      for (let x = nx - 1; x <= nx + 5; x++) {
        if (x === nx - 1 && y === ny) continue; // the door
        if (x >= nx && x <= nx + 4 && y >= ny && y <= ny + 1) continue; // inside
        tiles[y][x] = TILE.wall;
      }
    }
    tiles[ny][nx - 1] = TILE.door;
    tiles[ny][nx + 2] = TILE.relic;
    pass.features.relic = { x: nx + 2, y: ny };
    for (let y = ny; y <= ny + 1; y++) {
      for (let x = nx; x <= nx + 4; x++) taken.add(key(x, y));
    }
  }

  // The signpost at the Pine Gate, a step from where the run begins.
  const sign = freeTile(0);
  tiles[sign.y][sign.x] = TILE.signpost;
  pass.features.signpost = sign;

  // Gear, each in the region the clue promises: torch in Wolf Hollow, rope
  // and the hunting horn at the Old Mill Ford, cloak on the Switchbacks,
  // the iron key in the Chapel of the Bell.
  const gearSpots = [
    ['torch', 1],
    ['rope', 2],
    ['horn', 2],
    ['cloak', 3],
    ['key', 4],
  ];
  for (const [kind, region] of gearSpots) {
    const spot = freeTile(region);
    pass.items.push({ x: spot.x, y: spot.y, kind });
  }
  // Consumables scattered on the road: stones to throw, herbs to heal, food.
  const consumables = [
    ['stones', 0],
    ['stones', 1],
    ['stones', 3],
    ['herbs', 0],
    ['herbs', 4],
    ['food', 1],
    ['food', 3],
  ];
  for (const [kind, region] of consumables) {
    const spot = freeTile(region);
    pass.items.push({ x: spot.x, y: spot.y, kind });
  }

  // The icefall on the road from the Frozen Tarn to the Summit: the middle
  // two tiles of that corridor climb only with a rope.
  {
    const a = rooms[5];
    const b = rooms[8];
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
    const mid = path[Math.floor(path.length / 2)];
    const mid2 = path[Math.floor(path.length / 2) + 1] ?? mid;
    for (const tile of [mid, mid2]) {
      tiles[tile.y][tile.x] = TILE.peak;
      pass.features.icefall.push({ x: tile.x, y: tile.y });
    }
  }

  // The quest's target, placed where the clue says it is. (The relic's
  // shrine was built above, before placement, so nothing spawns in it.)
  if (quest.id === 'curse') {
    const room = rooms[4];
    const altar = { x: room.cx, y: room.cy - 1 };
    tiles[altar.y][altar.x] = TILE.altar;
    pass.features.altar = altar;
  }

  // Monsters on the road: wolves in the Hollow and the dark chapel, bandits
  // on the Switchbacks and at the Chapel, imps in the Whiteout and the Summit.
  const monsterPlan = [
    ['wolf', 1],
    ['wolf', 1],
    ['wolf', 6],
    ['wolf', 6],
    ['wolf', 7],
    ['bandit', 3],
    ['bandit', 4],
    ['imp', 7],
    ['imp', 8],
  ];
  for (const [kind, region] of monsterPlan) {
    const spot = freeTile(region);
    pass.enemies.push({ x: spot.x, y: spot.y, kind, hp: kind === 'bandit' ? 8 : kind === 'imp' ? 6 : 7 });
  }
  if (quest.id === 'beast') {
    const spot = freeTile(8);
    pass.enemies.push({ x: spot.x, y: spot.y, kind: 'beast', hp: 24 });
  }

  return pass;
}

/** The tile glyph at (x, y), or '#' outside the map. */
export function tileAt(pass, x, y) {
  if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return TILE.wall;
  return pass.tiles[y][x];
}

/** Whether (x, y) is one of the icefall tiles (climbable with a rope). */
export function isIcefall(pass, x, y) {
  return pass.features.icefall.some((t) => t.x === x && t.y === y);
}

/**
 * Whether a tile can be stepped on with `gear` (a Set of gear ids). Walls,
 * trees and peaks block; a sealed door needs the key; the icefall needs a
 * rope. Everything else — floor, water, snow, signpost, altar, relic — is open.
 */
export function walkable(pass, x, y, gear) {
  const t = tileAt(pass, x, y);
  if (t === TILE.wall || t === TILE.tree) return false;
  if (t === TILE.peak) return isIcefall(pass, x, y) && gear.has('rope');
  if (t === TILE.door) return gear.has('key');
  return true;
}

/**
 * Whether every region centre can be reached from the start when the gates
 * are treated as open — the connectivity proof the play-test runs.
 */
export function regionsConnected(pass) {
  const seen = new Set();
  const queue = [{ x: pass.start.x, y: pass.start.y }];
  seen.add(`${pass.start.x},${pass.start.y}`);
  const open = (x, y) => {
    const t = tileAt(pass, x, y);
    return t !== TILE.wall && t !== TILE.tree;
  };
  while (queue.length > 0) {
    const { x, y } = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const ny = y + dy;
      const k = `${nx},${ny}`;
      if (!seen.has(k) && open(nx, ny)) {
        seen.add(k);
        queue.push({ x: nx, y: ny });
      }
    }
  }
  return pass.rooms.every((room) => seen.has(`${room.cx},${room.cy}`));
}
