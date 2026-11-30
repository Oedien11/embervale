// Embervale tuning: every number the game balances on lives here.
export const CONFIG = {
  worldWidth: 2400,
  worldHeight: 1800,
  viewWidth: 1280,
  viewHeight: 720,
  dayLengthSec: 100,          // one full day/night cycle
  daysToWin: 3,
  playerSpeed: 215,           // px per second
  playerRadius: 18,
  gatherRange: 78,
  axeDamage: 34,
  wolfDamage: 9,
  wolfSpeed: 132,
  wolfHp: 68,
  hungerDrainPerSec: 0.35,   // hunger falls slowly; faster at night
  hungerDrainNight: 0.55,
  starveDamagePerSec: 2.5,
  coldDamagePerSec: 1.1,     // away from fire at night, warmth falls
  warmthRegenNearFire: 26,
  fireRadius: 190,            // wolves will not enter this ring
  torchRadius: 110,
  treeHits: 3,                // axe swings to fell one tree
  rockHits: 3,
  bushHits: 1,
  woodPerTree: 3,
  stonePerRock: 2,
  berryPerBush: 3,
  fiberPerBush: 1,
  meatPerWolf: 2,
  berryHeal: 12,              // hunger restored per berry eaten
  meatHeal: 26,
  campfireCost: { wood: 2, stone: 1 },
  wallCost: { wood: 3 },
  torchCost: { wood: 1, fiber: 1 },
  wolfSpawnPerNight: 4,
  counts: { trees: 46, rocks: 20, bushes: 18, flowers: 90, stumps: 12 },
};

// Daylight curve: 0.0 = dawn, 0.25 = noon, 0.5 = dusk, 0.75 = midnight.
export function daylightAt(dayTime) {
  // dayTime in [0,1): 0..0.55 is day, 0.55..1 is night.
  if (dayTime < 0.55) return 0.55 + 0.45 * Math.sin((dayTime / 0.55) * Math.PI);
  const n = (dayTime - 0.55) / 0.45;
  return 0.16 + 0.1 * Math.sin(n * Math.PI);
}

export function phaseName(dayTime) {
  if (dayTime < 0.08) return '☀ Dawn';
  if (dayTime < 0.28) return '☀ Morning';
  if (dayTime < 0.45) return '☀ Afternoon';
  if (dayTime < 0.55) return '🌇 Dusk';
  if (dayTime < 0.72) return '🌙 Night';
  if (dayTime < 0.9) return '🌙 Deep Night';
  return '🌙 Before Dawn';
}

export function isNight(dayTime) {
  return dayTime >= 0.55;
}
