// EMBERHOLD — tuning, palette and biome definitions.
// Theme first: a shipwrecked keeper on a volcanic ash coast. Every colour the
// game draws comes from PALETTE, every biome rule from BIOMES, and every number
// that decides how hard survival is lives in TUNING, so the rest of the code
// never hard-codes a balance value or a stray colour.

export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 2400, height: 1600 };
export const STEP = 1 / 60;

export const PALETTE = {
  ash: '#8a8378',
  ashDark: '#5d574e',
  ashLight: '#b3aa9c',
  sand: '#c9b896',
  ember: '#ff7a29',
  emberBright: '#ffb347',
  emberDeep: '#c33d0e',
  pine: '#2e5d3a',
  pineDark: '#1c3a26',
  pineLight: '#4c8a58',
  basalt: '#3a3f4a',
  basaltLight: '#5b6270',
  water: '#274b63',
  waterLight: '#3f7296',
  night: '#0b1026',
  dusk: '#40283d',
  dawn: '#7a4a3a',
  bone: '#efe6d4',
  blood: '#c22f2f',
  hungerGold: '#e8a33d',
  heartRed: '#e5484d',
  uiPanel: 'rgba(16,14,12,0.82)',
  uiEdge: '#ffb347',
  textMain: '#f3ead8',
  textDim: '#b8ab94',
  dangerRed: '#ff4747',
  wolfFur: '#4a4a55',
  wolfEye: '#ffd23e',
  keeperCoat: '#a34d24',
  keeperSkin: '#d9a066',
  keeperHat: '#5d3a1a',
};

// The Ashen Coast is one map in three biomes plus the cliff where the signal
// beacon stands. Zones are rectangles in world coordinates; world.js scatters
// each biome's resource nodes inside its own zone with the seeded RNG.
export const BIOMES = [
  { id: 'pinewood', name: 'Pinewood', x: 0, y: 0, w: 980, h: 1080, ground: '#4a5d3f', groundAlt: '#54684a', nodes: ['pine', 'pine', 'berry', 'fiber'] },
  { id: 'camp', name: 'Wreck Clearing', x: 980, y: 620, w: 520, h: 460, ground: '#7d7466', groundAlt: '#877d6e', nodes: ['fiber', 'berry'] },
  { id: 'ashfield', name: 'Ashfield', x: 1500, y: 0, w: 900, h: 820, ground: '#6b655c', groundAlt: '#756e64', nodes: ['flint', 'fiber', 'rock'] },
  { id: 'shore', name: 'Basalt Shore', x: 0, y: 1080, w: 2400, h: 520, ground: '#8d8272', groundAlt: '#978a78', nodes: ['rock', 'tidepool', 'tidepool'] },
  { id: 'cliff', name: 'Signal Cliff', x: 1760, y: 0, w: 640, h: 300, ground: '#5d564c', groundAlt: '#665e53', nodes: ['rock', 'flint'] },
];

export const TUNING = {
  cycleSeconds: 168,          // one full day: dawn -> day -> dusk -> night
  dayFrac: 0.52,              // fraction of the cycle that is full daylight
  duskFrac: 0.64,             // night begins after this fraction
  dawnFrac: 0.96,             // dawn light begins after this fraction
  startFrac: 0.10,            // the game opens mid-morning of day 1
  nightsToWin: 7,
  playerSpeed: 178,
  playerRadius: 15,
  gatherRange: 62,
  gatherSeconds: 0.85,
  hungerPerSecond: 100 / 300, // an empty belly in about two full cycles
  starvePerSecond: 3.2,       // health lost per second at zero hunger
  wolfContactDamage: 11,
  wolfHitCooldown: 0.9,
  spearRange: 78,
  spearDamage: 1,
  fireFuelMax: 100,
  fireFuelPerSecond: 100 / 95,  // one full fire lasts most of a night
  fireLightRadius: 205,
  torchLightRadius: 118,
  sleepHeal: 34,
  beaconX: 2075,
  beaconY: 165,
};

// What each gathered node yields and how many hits it takes.
export const NODE_KINDS = {
  pine: { item: 'wood', amount: 2, hits: 3, label: 'Pine' },
  rock: { item: 'stone', amount: 2, hits: 3, label: 'Basalt' },
  berry: { item: 'berry', amount: 2, hits: 1, label: 'Emberberry bush' },
  tidepool: { item: 'fish', amount: 1, hits: 2, label: 'Tidepool' },
  fiber: { item: 'fiber', amount: 2, hits: 1, label: 'Ash grass' },
  flint: { item: 'flint', amount: 1, hits: 2, label: 'Flint seam' },
};

export const ITEM_NAMES = {
  wood: 'Wood', stone: 'Stone', fiber: 'Fiber', berry: 'Berries',
  fish: 'Fish', flint: 'Flint', cooked: 'Cooked fish', bandage: 'Bandage',
  rope: 'Rope', plank: 'Plank', beaconKit: 'Beacon kit',
};

// Twelve craftables. Gathering leads to crafting, and crafting answers the
// night: fire holds the wolves, the spear drives them off, the shelter trades
// a night of gathering for health, and the beacon kit ends the game.
export const RECIPES = [
  { id: 'campfire', key: '1', name: 'Campfire', cost: { wood: 3, stone: 2 }, place: true, hint: 'Light that holds wolves back; cooks fish' },
  { id: 'shelter', key: '2', name: 'Shelter', cost: { wood: 4, fiber: 2 }, place: true, hint: 'Sleep to dawn, restore health' },
  { id: 'spear', key: '3', name: 'Spear', cost: { stone: 1, wood: 1, fiber: 1 }, tool: 'spear', hint: 'Space: drive a wolf off' },
  { id: 'torch', key: '4', name: 'Torch', cost: { wood: 1, fiber: 1 }, tool: 'torch', hint: 'A small light that walks with you' },
  { id: 'cooked', key: '5', name: 'Cooked fish', cost: { fish: 1 }, item: 'cooked', needsFire: true, hint: 'Cook at a lit campfire; fills hunger well' },
  { id: 'bandage', key: '6', name: 'Bandage', cost: { fiber: 2 }, item: 'bandage', hint: 'Use with Q: restore 30 health' },
  { id: 'snare', key: '7', name: 'Snare', cost: { fiber: 2, wood: 1 }, place: true, hint: 'Catches one wolf that steps in it' },
  { id: 'axe', key: '8', name: 'Stone axe', cost: { stone: 2, wood: 1 }, tool: 'axe', hint: 'Gather twice as fast' },
  { id: 'rope', key: '9', name: 'Fiber rope', cost: { fiber: 3 }, item: 'rope', hint: 'Needed to raise the beacon' },
  { id: 'lantern', key: '0', name: 'Ember lantern', cost: { stone: 2, fiber: 1, flint: 1 }, tool: 'lantern', hint: 'Strong steady light, no fuel' },
  { id: 'plank', key: '-', name: 'Raft plank', cost: { wood: 5 }, item: 'plank', hint: 'Salvage for the beacon platform' },
  { id: 'beaconKit', key: '=', name: 'Beacon kit', cost: { wood: 6, stone: 4, flint: 2 }, item: 'beaconKit', hint: 'Raise it on Signal Cliff with a rope + plank' },
];

export const FOOD_VALUES = { berry: 16, fish: 10, cooked: 42 };
export const START_MESSAGE = 'Shipwrecked on the Ashen Coast. Gather by day — the wolves own the night.';
