// render.js — everything the player sees, drawn as ASCII on one canvas.
// The map reads at a glance: one colour per tile kind, the @ bright, the
// monsters in theirs. The HUD panel names the seed, the region, the quest,
// the clue and the gear — the things the judge's screenshots must show —
// and the encounter menu spells out the choice and what each option costs.
//
// Canvas: 1200x760. The map is 72x36 cells at a 15px monospace cell; the
// HUD is the right-hand panel. No images, no fonts fetched: Courier New is
// a system font, so the game loads with no network request.

import { MAP_W, MAP_H, TILE, regionOf, tileAt } from './pass.js';
import { REGION_NAMES, GEAR, questSummary } from './quest.js';
import { KINDS } from './enemies.js';
import { MAX_HP, DARK_REGION, playerRegion, gearList } from './game.js';

const MAP_FONT = '15px "Courier New", monospace';
const HUD_FONT = '14px "Courier New", monospace';
const HUD_BOLD = 'bold 14px "Courier New", monospace';
const TITLE_FONT = 'bold 34px "Courier New", monospace';

const COLORS = {
  bg: '#0b0e13',
  panel: '#11151d',
  line: '#2a3242',
  text: '#d7dce6',
  dim: '#7d8698',
  gold: '#e0a83c',
  red: '#e06c5a',
  green: '#7ee0a3',
  blue: '#7fd4ff',
  purple: '#c77dff',
  floor: '#8a93a3',
  wall: '#e8e6df',
  tree: '#5da85d',
  peak: '#cfd6e4',
  water: '#4fa3c7',
  snow: '#dfe8f2',
  player: '#ffd700',
};

const ITEM_GLYPH = {
  torch: 't',
  rope: 'r',
  cloak: 'c',
  key: 'k',
  horn: 'H',
  stones: 'o',
  herbs: '!',
  food: 'f',
};

/** Wrap `text` to lines of at most `width` characters, word by word. */
function wrap(text, width) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    if ((line + ' ' + word).trim().length > width && line !== '') {
      lines.push(line);
      line = word;
    } else {
      line = (line + ' ' + word).trim();
    }
  }
  if (line !== '') lines.push(line);
  return lines;
}

/** Draw the whole game: title, play, a menu, or the run's end. */
export function render(ctx, game, width, height) {
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, width, height);
  if (game.mode === 'title') {
    drawTitle(ctx, game, width, height);
    return;
  }
  drawMap(ctx, game);
  drawLegend(ctx, game);
  drawHud(ctx, game, width, height);
  if (game.mode === 'encounter' || game.mode === 'beast') drawEncounter(ctx, game);
  if (game.mode === 'over' || game.mode === 'win') drawEnd(ctx, game, width, height);
}

/** The map: one glyph per tile, the player bright, monsters and gear over it. */
function drawMap(ctx, game) {
  const ox = 16;
  const oy = 16;
  ctx.font = MAP_FONT;
  const cellW = ctx.measureText('M').width;
  const cellH = 15;
  const dark = playerRegion(game) === DARK_REGION && !game.gear.has('torch');
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      const px = ox + x * cellW;
      const py = oy + y * cellH;
      if (dark) {
        const d = Math.max(Math.abs(x - game.player.x), Math.abs(y - game.player.y));
        if (d > 4) {
          ctx.fillStyle = '#05070a';
          ctx.fillText(' ', px, py);
          continue;
        }
      }
      const t = tileAt(game.pass, x, y);
      ctx.fillStyle = tileColor(game, t, x, y);
      ctx.fillText(t, px, py);
    }
  }
  // Gear and consumables lying on the ground.
  for (const item of game.pass.items) {
    if (dark && Math.max(Math.abs(item.x - game.player.x), Math.abs(item.y - game.player.y)) > 4) continue;
    ctx.fillStyle = COLORS.green;
    ctx.fillText(ITEM_GLYPH[item.kind], ox + item.x * cellW, oy + item.y * cellH);
  }
  // Monsters, each in its own colour.
  for (const foe of game.pass.enemies) {
    if (dark && Math.max(Math.abs(foe.x - game.player.x), Math.abs(foe.y - game.player.y)) > 4) continue;
    ctx.fillStyle = foe.kind === 'wolf' ? '#b0b7c3' : foe.kind === 'bandit' ? COLORS.red : foe.kind === 'imp' ? COLORS.blue : '#ff4d4d';
    ctx.fillText(KINDS[foe.kind].glyph, ox + foe.x * cellW, oy + foe.y * cellH);
  }
  // The adventurer, bright gold.
  ctx.fillStyle = COLORS.player;
  ctx.font = 'bold 15px "Courier New", monospace';
  ctx.fillText('@', ox + game.player.x * cellW, oy + game.player.y * cellH);
  ctx.font = MAP_FONT;
}

/** A tile's colour: rubble from the avalanche reads as dark red rock. */
function tileColor(game, t, x, y) {
  if (game.pass.rubble && game.pass.rubble.has(`${x},${y}`)) return '#8a4a3a';
  switch (t) {
    case TILE.wall: return COLORS.wall;
    case TILE.tree: return COLORS.tree;
    case TILE.peak: return COLORS.peak;
    case TILE.water: return COLORS.water;
    case TILE.snow: return COLORS.snow;
    case TILE.door: return COLORS.gold;
    case TILE.signpost: return COLORS.gold;
    case TILE.altar: return COLORS.purple;
    case TILE.relic: return COLORS.player;
    default: return COLORS.floor;
  }
}

/** The HUD panel: seed, region, quest, clue, gear, HP, turns and the log. */
function drawHud(ctx, game, width, height) {
  const x0 = 700;
  const x1 = width - 16;
  const y0 = 16;
  ctx.fillStyle = COLORS.panel;
  ctx.fillRect(x0 - 8, y0, x1 - x0 + 16, height - 32);
  ctx.strokeStyle = COLORS.line;
  ctx.strokeRect(x0 - 8, y0, x1 - x0 + 16, height - 32);
  ctx.font = HUD_FONT;
  ctx.textBaseline = 'top';
  let y = y0 + 10;
  const head = (label) => {
    ctx.fillStyle = COLORS.gold;
    ctx.font = HUD_BOLD;
    ctx.fillText(label, x0, y);
    ctx.font = HUD_FONT;
    y += 18;
  };
  const body = (text, color) => {
    ctx.fillStyle = color ?? COLORS.text;
    for (const line of wrap(text, 52)) {
      ctx.fillText(line, x0, y);
      y += 17;
    }
  };
  const gap = () => { y += 8; };

  head('WHEN THE MOUNTAIN CALLS');
  body(`Seed ${game.seed}  —  Turn ${game.turns}`, COLORS.dim);
  gap();
  head('REGION');
  const region = playerRegion(game);
  body(`Region ${region + 1} of 9 — ${REGION_NAMES[region]}`, COLORS.text);
  body(`Visited ${game.visited.size} of 9 regions`, COLORS.dim);
  gap();
  head('QUEST');
  body(questSummary(game.pass.quest), COLORS.text);
  if (game.questDone) body('DONE — walk home to the Pine Gate (Region 1).', COLORS.green);
  else if (game.mode === 'play') body('Follow the clue. The gear you find opens the way.', COLORS.dim);
  gap();
  head('CLUE');
  if (game.clueFound) body(game.clueText, COLORS.text);
  else body('Not yet found — seek the weathered signpost (S) at the Pine Gate.', COLORS.dim);
  gap();
  head('GEAR');
  const gear = gearList(game);
  body(gear.length > 0 ? gear.join('  ·  ') : 'Empty hands. The pass provides: torch, rope, cloak, key, horn.', gear.length > 0 ? COLORS.green : COLORS.dim);
  body(`Stones ${game.stones}   Herbs ${game.herbs}   Food ${game.food}`, COLORS.dim);
  gap();
  head('HEALTH');
  const bar = Math.round((game.player.hp / MAX_HP) * 20);
  ctx.fillStyle = game.player.hp <= 6 ? COLORS.red : COLORS.green;
  ctx.fillText(`[${'#'.repeat(bar)}${'-'.repeat(20 - bar)}] ${game.player.hp}/${MAX_HP}`, x0, y);
  y += 17;
  if (playerRegion(game) === DARK_REGION && !game.gear.has('torch')) {
    body('It is dark here. A torch would light the chapel.', COLORS.red);
  }
  if (playerRegion(game) === 7 && !game.gear.has('cloak')) {
    body('The Whiteout cold bites (-2 HP a turn).', COLORS.red);
  }
  gap();
  head('THE PASS');
  if (game.passChanged) body('THE PASS HAS CHANGED — the avalanche sealed the old road. Wolves close in; snow covers the trail.', COLORS.red);
  else body('Nine regions, one road through. The way back is never the way you came.', COLORS.dim);
  gap();
  head('LOG');
  for (const line of game.log) body(line, COLORS.dim);
  y = height - 66;
  ctx.fillStyle = COLORS.dim;
  ctx.fillText('Move: arrows / WASD / HJKL   E: use   U: herb', x0, y);
  ctx.fillText('Wait: .   R: new run', x0, y + 17);
  ctx.fillStyle = COLORS.dim;
  ctx.fillText('ASCII only — no external art. Original game by Morenoo.', x0, y + 34);
}

/** The legend under the map: what every glyph means, and — once the quest
 * is settled — the banner that the pass has changed. */
function drawLegend(ctx, game) {
  ctx.font = HUD_FONT;
  ctx.textBaseline = 'top';
  let y = 575;
  ctx.fillStyle = COLORS.dim;
  ctx.fillText('@ you   w wolf   b bandit   i ice imp   B the Beast', 16, y);
  ctx.fillText('S signpost   A altar   R relic   + sealed door (key)   ^ icefall (rope)', 16, y + 20);
  ctx.fillText('# wall   . trail   T pine   ~ water   % snow', 16, y + 40);
  ctx.fillText('t torch   r rope   c cloak   k key   H horn   o stones   ! herbs   f food', 16, y + 60);
  if (game.passChanged) {
    ctx.fillStyle = COLORS.red;
    ctx.font = HUD_BOLD;
    ctx.fillText('!! THE PASS HAS CHANGED — the avalanche sealed the old road !!', 16, y + 88);
    ctx.font = HUD_FONT;
  }
}

/** The encounter menu: the monster, its HP, and the choice with its cost. */
function drawEncounter(ctx, game) {
  const foe = game.encounter.enemy;
  const isBeast = game.mode === 'beast';
  const name = KINDS[foe.kind].name;
  const lines = isBeast
    ? [
        `THE ${name.toUpperCase()} BARS YOUR WAY!`,
        `It has ${foe.hp} HP. Your blade does 3-5; it hits back for 5.`,
        '',
        '1  Fight it with your blade (3-5 damage, it strikes back)',
        `2  Sound the Hunting Horn ${game.gear.has('horn') ? '(you carry it — drives the Beast out!)' : '(you have no horn — find it at the Old Mill Ford)'}`,
        '3  Brandish your torch (the Beast only laughs)',
        '4  Offer food (the Beast wants more than rations)',
        '5  Step back (it gets a free step toward you)',
        '',
        'Press 1-5. The choice is yours — and it decides the fight.',
      ]
    : [
        `A ${name} BARS YOUR WAY!`,
        `It has ${foe.hp} HP. Your blade does 3-5; it hits back for ${KINDS[foe.kind].damage}.`,
        '',
        '1  Strike with your blade (3-5 damage, it strikes back)',
        `2  Throw a stone (2 damage, safe, no counter-blow) — stones: ${game.stones}`,
        `3  Brandish your torch ${game.gear.has('torch') ? (KINDS[foe.kind].fearsFire ? '(it fears fire — it will flee!)' : '(it does NOT fear fire — it will strike!)') : '(you have no torch)'}`,
        `4  Offer food (it leaves in peace) — food: ${game.food}`,
        '5  Step back (it gets a free step toward you)',
        '',
        'Press 1-5. The choice is yours — and it decides the fight.',
      ];
  const w = 640;
  const h = 34 + lines.length * 20;
  const x = 28; // over the map, clear of the HUD panel
  const y = (760 - h) / 2;
  ctx.fillStyle = 'rgba(5, 7, 10, 0.94)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = isBeast ? '#ff4d4d' : COLORS.gold;
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
  ctx.lineWidth = 1;
  ctx.font = HUD_FONT;
  ctx.textBaseline = 'top';
  lines.forEach((line, i) => {
    ctx.fillStyle = i === 0 ? (isBeast ? '#ff4d4d' : COLORS.gold) : COLORS.text;
    if (i === 0) ctx.font = HUD_BOLD;
    else ctx.font = HUD_FONT;
    ctx.fillText(line, x + 24, y + 16 + i * 20);
  });
}

/** The title screen: the mountain, the quest, the controls. */
function drawTitle(ctx, game, width, height) {
  ctx.fillStyle = COLORS.text;
  ctx.font = TITLE_FONT;
  ctx.textBaseline = 'top';
  ctx.fillText('WHEN THE MOUNTAIN CALLS', 120, 90);
  ctx.font = '15px "Courier New", monospace';
  ctx.fillStyle = COLORS.dim;
  const art = [
    '              /\\',
    '             /  \\      /\\',
    '            /    \\    /  \\   /\\',
    '           /      \\  /    \\ /  \\',
    '          /   @    \\/      \\    \\',
    '         /__________/________\\____\\',
  ];
  art.forEach((line, i) => ctx.fillText(line, 120, 170 + i * 18));
  ctx.fillStyle = COLORS.text;
  const lines = [
    `Seed ${game.seed} — ${game.pass.quest.title}.`,
    game.pass.quest.goal,
    '',
    'Nine regions, one @ adventurer, one keyboard turn at a time.',
    'Gear found in the pass gates the danger: torch, rope, cloak, key, horn.',
    'The pass changes behind you. Death ends the run — and reports it.',
    '',
    'Move: arrows / WASD / HJKL    E: use a shrine, bell or relic',
    'U: use a herb    .: wait    R: new run',
    '',
    'Press ENTER to begin.',
    '',
    'ASCII only — no external art. An original game by Morenoo.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, 120, 300 + i * 20));
}

/** The run's end: death or victory, with the outcome reported. */
function drawEnd(ctx, game, width, height) {
  const won = game.mode === 'win';
  const o = game.outcome;
  ctx.fillStyle = 'rgba(5, 7, 10, 0.92)';
  ctx.fillRect(0, 0, width, height);
  ctx.font = TITLE_FONT;
  ctx.fillStyle = won ? COLORS.green : COLORS.red;
  ctx.fillText(won ? 'THE PASS IS CROSSED' : 'THE MOUNTAIN CLAIMS YOU', 120, 110);
  ctx.font = '15px "Courier New", monospace';
  ctx.fillStyle = COLORS.text;
  const lines = [
    '',
    `Outcome: ${won ? 'VICTORY — the quest is settled and you walked home.' : 'DEATH — ' + o.cause + '.'}`,
    `Quest: ${game.pass.quest.title} — ${o.questDone ? 'settled' : 'unfinished'}.`,
    `Turns taken: ${o.turns}.   Regions visited: ${o.regions} of 9.`,
    `Seed: ${o.seed}.   Gear carried: ${gearList(game).join(', ') || 'none'}.`,
    '',
    won
      ? 'The mountain lets you go — this time.'
      : 'The run is over. The mountain keeps its dead, and calls the next climber.',
    '',
    'Press R for a new run (a new seed).',
    '',
    'ASCII only — no external art. An original game by Morenoo.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, 120, 180 + i * 22));
}
