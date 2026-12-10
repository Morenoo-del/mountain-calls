// quest.js — the seed's one quest, the gear that gates the pass, and the true
// clue. Each seed sets exactly one of three quests (by seed number), and the
// clue always names the true target region, so a player who reads it is never
// sent on a false errand.
//
// Region indices are row-major over the 3x3 pass:
//   0 Pine Gate      1 Wolf Hollow    2 Old Mill Ford
//   3 The Switchbacks 4 Chapel of the Bell 5 The Frozen Tarn
//   6 Sunken Chapel  7 The Whiteout   8 The Summit

export const REGION_NAMES = [
  'Pine Gate',
  'Wolf Hollow',
  'Old Mill Ford',
  'The Switchbacks',
  'Chapel of the Bell',
  'The Frozen Tarn',
  'Sunken Chapel',
  'The Whiteout',
  'The Summit',
];

// The gear of the pass. Each piece opens one danger: the torch lights the
// dark chapel and drives wolves off, the rope climbs the icefall to the
// Summit, the warm cloak holds off the Whiteout's cold, and the iron key
// opens the sealed door of the Sunken Chapel's inner shrine.
export const GEAR = {
  torch: { name: 'Torch', glyph: 't', blurb: 'Lights the dark. Wolves fear its flame.' },
  rope: { name: 'Rope', glyph: 'r', blurb: 'Climbs the icefall up to the Summit.' },
  cloak: { name: 'Warm Cloak', glyph: 'c', blurb: 'Holds off the Whiteout cold.' },
  key: { name: 'Iron Key', glyph: 'k', blurb: 'Opens the sealed shrine door.' },
  horn: { name: 'Hunting Horn', glyph: 'h', blurb: 'Its blast drives the Beast out.' },
};

// The three quests, one per seed. `targetRegion` is where the quest is
// settled; `verb` is what the player does there; `returnTo` is always the
// Pine Gate, where the run ends in victory.
export const QUESTS = {
  relic: {
    id: 'relic',
    title: 'Recover the Relic',
    targetRegion: 6,
    targetName: 'the Sunken Relic',
    goal: 'Take the Sunken Relic from its shrine in the Sunken Chapel (Region 7), then walk home to the Pine Gate.',
    done: 'The Sunken Relic is yours. Now walk home — the pass will not stay as you left it.',
  },
  curse: {
    id: 'curse',
    title: 'Break the Curse',
    targetRegion: 4,
    targetName: 'the Cursed Bell',
    goal: 'Ring the Cursed Bell at the altar in the Chapel of the Bell (Region 5), then walk home to the Pine Gate.',
    done: 'The bell rings clear at last — the curse is broken. Now walk home, before the pass turns on you.',
  },
  beast: {
    id: 'beast',
    title: 'Drive Out the Beast',
    targetRegion: 8,
    targetName: 'the Beast of the Summit',
    goal: 'Drive the Beast from its den on the Summit (Region 9) — sound the Hunting Horn, or slay it — then walk home to the Pine Gate.',
    done: 'The Beast is gone from the Summit. Now walk home — the pass will not stay as you left it.',
  },
};

/** The quest a numeric seed sets: seed % 3 picks relic, curse or beast. */
export function questForSeed(seedNumber) {
  const n = ((seedNumber % 3) + 3) % 3;
  return n === 0 ? QUESTS.relic : n === 1 ? QUESTS.curse : QUESTS.beast;
}

/**
 * The true clue for a quest, written on the weathered signpost at the Pine
 * Gate. It names the target region by number and name, and the one piece of
 * gear the road there demands, so it is always true and always useful.
 */
export function clueFor(quest) {
  const region = quest.targetRegion + 1;
  const name = REGION_NAMES[quest.targetRegion];
  if (quest.id === 'relic') {
    return `The signpost reads: "The Sunken Relic sleeps in Region ${region}, ${name} — past the dark, behind a sealed door. Carry a torch and the Iron Key."`;
  }
  if (quest.id === 'curse') {
    return `The signpost reads: "The Cursed Bell hangs in Region ${region}, ${name}. Ring it and the curse breaks. Mind the wolves on the road."`;
  }
  return `The signpost reads: "The Beast dens in Region ${region}, ${name} — beyond the icefall. Carry a rope to climb, and the Hunting Horn to drive it out."`;
}

/** The one-line quest summary the HUD shows once the clue is found. */
export function questSummary(quest) {
  return `${quest.title} — ${quest.targetName} in Region ${quest.targetRegion + 1} (${REGION_NAMES[quest.targetRegion]})`;
}
