// enemies.js — the things that live in the pass. Each kind has one clear
// behaviour: wolves hunt in packs and fear fire, bandits hit hard and want
// your food, imps nip from the cold dark, and the Beast is the quest itself.
//
// Combat is deliberately small: a strike does a few points, a stone does
// fewer from safety, a torch sends a wolf off, food buys a bandit off. The
// choice in an ordinary encounter is which of those to spend, not which
// number is biggest.

import { tileAt, walkable } from './pass.js';

// The monster kinds, by the glyph the map shows them as. `damage` is the
// counter-blow in a fight; `bite` is the nip when it first closes in.
export const KINDS = {
  wolf: { name: 'Wolf', glyph: 'w', hp: 7, damage: 2, bite: 1, fearsFire: true, loot: 'stones' },
  bandit: { name: 'Bandit', glyph: 'b', hp: 7, damage: 2, bite: 1, fearsFire: false, loot: 'food' },
  imp: { name: 'Ice Imp', glyph: 'i', hp: 6, damage: 2, bite: 1, fearsFire: true, loot: 'herbs' },
  beast: { name: 'Beast of the Summit', glyph: 'B', hp: 24, damage: 5, bite: 3, fearsFire: false, loot: null },
};

/** The glyph a monster kind shows as on the map. */
export function glyphOf(kind) {
  return KINDS[kind].glyph;
}

/**
 * One monster's step, after the player moves. Within 6 tiles it hunts: it
 * steps toward the player along the axis with the bigger gap, and bites when
 * it ends adjacent. Further away it wanders one tile at random. It never
 * steps onto the player, a wall, a gate it cannot open, or another monster.
 */
export function stepEnemy(pass, enemy, player, rng) {
  const dx = player.x - enemy.x;
  const dy = player.y - enemy.y;
  const dist = Math.abs(dx) + Math.abs(dy);
  const occupied = (x, y) => pass.enemies.some((e) => e !== enemy && e.x === x && e.y === y);
  const tryStep = (x, y) => {
    if (x === player.x && y === player.y) return false;
    if (occupied(x, y)) return false;
    if (!walkable(pass, x, y, new Set(['rope', 'key']))) return false;
    enemy.x = x;
    enemy.y = y;
    return true;
  };
  const wander = () => {
    const moves = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]];
    const [mx, my] = moves[Math.floor(rng() * moves.length)];
    tryStep(enemy.x + mx, enemy.y + my);
  };
  // A monster that has chased for four turns straight loses the scent and
  // wanders for three turns: pursuit ends, so the road stays passable.
  if (enemy.rest > 0) {
    enemy.rest--;
    wander();
    return null;
  }
  if (dist > 6) {
    enemy.chase = 0;
    wander();
    return null;
  }
  enemy.chase = (enemy.chase ?? 0) + 1;
  if (enemy.chase >= 4) {
    enemy.chase = 0;
    enemy.rest = 3;
  }
  // Hunt: close the bigger gap first, the smaller one when that is blocked.
  // It bites only when it moves INTO adjacency, and the bite is a nip, not
  // a full blow: once beside you it holds, and the next turn is yours.
  const before = dist;
  const first = Math.abs(dx) >= Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)];
  const second = first[0] === 0 ? [Math.sign(dx), 0] : [0, Math.sign(dy)];
  if (!tryStep(enemy.x + first[0], enemy.y + first[1])) {
    tryStep(enemy.x + second[0], enemy.y + second[1]);
  }
  const after = Math.abs(enemy.x - player.x) + Math.abs(enemy.y - player.y);
  if (before > 1 && after === 1) {
    return { kind: enemy.kind, damage: KINDS[enemy.kind].bite };
  }
  return null;
}

/**
 * What a slain monster leaves behind: its loot kind, or null for the Beast,
 * whose death is the quest. Loot drops on the tile where it fell.
 */
export function lootOf(kind) {
  return KINDS[kind].loot;
}

/** A monster's full name for messages and the HUD. */
export function nameOf(kind) {
  return KINDS[kind].name;
}
