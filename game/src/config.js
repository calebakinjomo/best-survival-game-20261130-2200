// EMBERHOLD — tuning, palette, recipes and help text.
// One clear job: every number the game balances on lives here, so a balance
// change is one edit and never a hunt through the drawing code.

let G = null; // the live game state, created by main.js; every module reads it.

const CONFIG = {
  title: 'EMBERHOLD',
  subtitle: 'Last Light of the Hollow Vale',
  viewWidth: 1280,
  viewHeight: 800,
  worldWidth: 2400,
  worldHeight: 1800,

  // The day-night rhythm: a full cycle is 150 s, 90 s of day and 60 s of night.
  dayLength: 90,
  nightLength: 60,
  nightsToWin: 3,

  playerRadius: 16,
  playerWalkSpeed: 175,
  playerSprintSpeed: 255,
  playerSprintHunger: 0.45, // extra hunger per second while sprinting
  dodgeDistance: 110,
  dodgeTime: 0.34,
  dodgeCooldown: 1.2,
  axeRange: 78,
  axeArc: 1.9, // radians of swing either side of the aim
  axeCooldown: 0.38,
  axeDamageWolf: 12,
  axeDamageStalker: 12,

  // Survival drains, per second.
  hungerDayDrain: 0.32,
  hungerNightDrain: 0.62,
  starveDamage: 2.0,
  coldDamage: 1.6, // per second, at night outside the firelight
  coldGrace: 6, // seconds outside the light before the cold starts biting
  healthRegen: 0.9, // per second, only by day while hunger is above 50

  // The campfire: fuel 0-100, drains over about five minutes; feeding it
  // costs the same wood the walls would have cost. That is the game's
  // central trade-off.
  fireFuelMax: 100,
  fireFuelDrain: 0.33,
  fireFeedWood: 3,
  fireFeedFuel: 30,
  fireLightBase: 70,
  fireLightPerFuel: 1.8,
  torchLight: 150,

  // Gathering yields.
  treeHits: 3,
  treeWoodPerHit: 2,
  treeFallBonus: 2,
  stoneHits: 3,
  stonePerHit: 2,
  bushBerries: 3,
  bushRegrow: 75,
  fiberYield: 2,
  herbYield: 1,
  rabbitMeat: 2,

  // Eating and healing.
  berriesHunger: 15,
  cookedHunger: 45,
  poulticeHeal: 35,

  // Wolves: night N brings 2 + N of them, and the Stalker on night 3.
  wolfHealth: 30,
  wolfSpeed: 118,
  wolfLungeSpeed: 340,
  wolfBite: 12,
  wolfBiteCooldown: 1.1,
  stalkerHealth: 95,
  stalkerSpeed: 152,
  stalkerBite: 20,
  rabbitHealth: 10,

  // Building health and bite.
  spikeHealth: 30,
  spikeDamage: 10,
  palisadeHealth: 55,
  snareCatchMin: 25,
  snareCatchMax: 45,

  // Costs. Walling up costs the wood the fire would have burned.
  costs: {
    torch: { wood: 2, fiber: 1 },
    poultice: { herbs: 2 },
    spikes: { wood: 3 },
    palisade: { wood: 4 },
    snare: { wood: 1, fiber: 2 },
    beacon: { wood: 20, stone: 10 },
  },
};

const PALETTE = {
  grassDay: '#4a7a3d',
  grassDusk: '#5d6b35',
  grassNight: '#16281f',
  dirt: '#6b543a',
  dirtDark: '#54432e',
  stream: '#3f7d8c',
  streamDeep: '#2c5f6e',
  pine: '#1e4d2b',
  pineDark: '#143620',
  pineSnow: '#2c6b3c',
  trunk: '#4a3220',
  stone: '#8a8d90',
  stoneDark: '#5f6266',
  berry: '#a03a4d',
  fiber: '#b8a95c',
  herb: '#7fb069',
  fireCore: '#ffd76a',
  fireMid: '#ff9a2e',
  fireEdge: '#e8541d',
  ember: '#ff7a1a',
  nightSky: '#070d1f',
  duskSky: '#c96a2e',
  dawnSky: '#e8a34c',
  hudPanel: 'rgba(12, 16, 12, 0.72)',
  hudBorder: '#c9a86a',
  hudText: '#f2e6c8',
  hudMuted: '#cbb98a',
  danger: '#ff5a4a',
  cold: '#7fd4ff',
};

// Craft and build menu text, shown in the HUD's craft panel.
const CRAFT_HELP = [
  '[1] Eat berries  +15 hunger',
  '[2] Eat cooked meat  +45 hunger',
  '[3] Use poultice  +35 health',
  '[4] Craft torch  2 wood + 1 fibre',
  '[C] Cook meat at the fire',
  '[Q] Craft poultice  2 herbs',
  '[B] Build: 1 spikes  2 palisade  3 snare  4 beacon',
  '[E] Gather / feed fire / light beacon',
  '[Space] Dodge-roll    [Shift] Sprint    [P] Pause    [H] Help',
];

const BUILDINGS = {
  spikes: { name: 'Wooden Spikes', cost: CONFIG.costs.spikes, radius: 22, health: CONFIG.spikeHealth },
  palisade: { name: 'Palisade Wall', cost: CONFIG.costs.palisade, radius: 24, health: CONFIG.palisadeHealth },
  snare: { name: 'Rabbit Snare', cost: CONFIG.costs.snare, radius: 16, health: 10 },
  beacon: { name: 'Signal Beacon', cost: CONFIG.costs.beacon, radius: 30, health: 200 },
};
