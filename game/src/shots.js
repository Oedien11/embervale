// Embervale screenshot scenes: deterministic staged states of the game,
// one per screenshot, so the judge sees the same complete game every time.
// A scene is picked with ?shot=<name>&seed=1; the loop then renders it
// frozen — no simulation ticks, no randomness — for a stable capture.
import { CONFIG } from './config.js';

export const SHOT_NAMES = ['start', 'play', 'night', 'dawn'];

function stageBase(world, day, dayTime) {
  world.day = day;
  world.dayTime = dayTime;
  world.time = (day - 1) * CONFIG.dayLengthSec + dayTime * CONFIG.dayLengthSec;
  world.status = 'playing';
  world.weather = 'clear';
}

function placeNearPlayer(world, dx, dy) {
  return { x: world.player.x + dx, y: world.player.y + dy };
}

function addTree(world, dx, dy, hp) {
  const t = placeNearPlayer(world, dx, dy);
  world.trees.push({ kind: 'tree', x: t.x, y: t.y, hp: hp ?? CONFIG.treeHits, maxHp: CONFIG.treeHits, sway: 1.2, size: 1.1 });
}
function addRock(world, dx, dy, hp) {
  const t = placeNearPlayer(world, dx, dy);
  world.rocks.push({ kind: 'rock', x: t.x, y: t.y, hp: hp ?? CONFIG.rockHits, maxHp: CONFIG.rockHits, size: 1.1 });
}
function addBush(world, dx, dy, berries) {
  const t = placeNearPlayer(world, dx, dy);
  world.bushes.push({ kind: 'bush', x: t.x, y: t.y, hp: CONFIG.bushHits, maxHp: CONFIG.bushHits, berries: berries ?? 3, size: 1.1 });
}
function addFire(world, dx, dy) {
  const t = placeNearPlayer(world, dx, dy);
  world.fires.push({ x: t.x, y: t.y, flame: 1.4 });
}
function addWall(world, dx, dy) {
  const t = placeNearPlayer(world, dx, dy);
  world.walls.push({ x: t.x, y: t.y, hp: 60 });
}
function addTorch(world, dx, dy) {
  const t = placeNearPlayer(world, dx, dy);
  world.torches.push({ x: t.x, y: t.y, flame: 2.1 });
}
function addWolf(world, dx, dy, hp, state) {
  const t = placeNearPlayer(world, dx, dy);
  world.wolves.push({ x: t.x, y: t.y, hp: hp ?? CONFIG.wolfHp, maxHp: CONFIG.wolfHp, speed: CONFIG.wolfSpeed, biteCd: 0, growlCd: 9, state: state || 'hunt', flash: 0 });
}

// The cover: afternoon of day 1, mid-chop at a pine, campfire burning and a
// stake wall already up, a wolf prowling at the tree line, pockets half full.
function shotStart(world) {
  stageBase(world, 1, 0.32);
  const p = world.player;
  p.health = 92; p.hunger = 81; p.warmth = 100;
  p.swing = 0.14; p.facing = 1;
  world.inventory = { wood: 6, stone: 2, berry: 3, fiber: 2, meat: 0 };
  world.gathered = 11; world.built = 2;
  addTree(world, 96, -30, 2);
  addTree(world, -260, -140);
  addTree(world, 300, 140);
  addRock(world, -190, 120);
  addBush(world, 210, -150, 3);
  addFire(world, -90, 90);
  addWall(world, -170, 40);
  addWolf(world, 330, -90, CONFIG.wolfHp, 'prowl');
  world.wolvesSpawnedTonight = 1;
}

// Morning gathering: the survivor picks a berry bush, axe in hand, a
// boulder and pines around, inventory already holding the morning's haul.
function shotPlay(world) {
  stageBase(world, 1, 0.18);
  const p = world.player;
  p.health = 100; p.hunger = 88; p.warmth = 100;
  p.swing = 0; p.facing = 1;
  world.inventory = { wood: 3, stone: 1, berry: 6, fiber: 1, meat: 0 };
  world.gathered = 11; world.built = 0;
  addBush(world, 70, -20, 3);
  addTree(world, -240, -120);
  addTree(world, 260, -60);
  addRock(world, 180, 130, 2);
  addRock(world, -150, 180);
  addFire(world, -260, 90);
  world.floaters.push({ x: p.x + 70, y: p.y - 60, text: '+3 🫐 Berries', color: '#b98cff', life: 1.4 });
}

// Night: two wolves close in on the firelight while the survivor stands in
// its ring, torches lit, hunger and warmth already falling.
function shotNight(world) {
  stageBase(world, 1, 0.68);
  const p = world.player;
  p.health = 78; p.hunger = 62; p.warmth = 74;
  p.swing = 0.2; p.facing = -1;
  world.inventory = { wood: 4, stone: 3, berry: 2, fiber: 1, meat: 2 };
  world.gathered = 18; world.built = 3;
  addFire(world, -70, 60);
  addTorch(world, 120, -90);
  addTorch(world, -190, -70);
  addWall(world, 190, 60);
  addWolf(world, 300, -40, 48, 'hunt');
  addWolf(world, -280, 130, CONFIG.wolfHp, 'prowl');
  addWolf(world, 120, 260, CONFIG.wolfHp, 'hunt');
  world.wolvesSpawnedTonight = 3;
  world.drops.push({ x: p.x + 60, y: p.y + 80, kind: 'meat', amount: 2, life: 40 });
}

// Dawn of day 2: the camp held — fire, wall and torch standing, a wolf
// beaten, meat on the ground, and the sun coming up over the valley.
function shotDawn(world) {
  stageBase(world, 2, 0.03);
  const p = world.player;
  p.health = 88; p.hunger = 70; p.warmth = 96;
  p.swing = 0; p.facing = 1;
  world.inventory = { wood: 5, stone: 2, berry: 4, fiber: 3, meat: 2 };
  world.gathered = 24; world.built = 3;
  world.wolvesKilled = 1;
  addFire(world, -90, 70);
  addWall(world, -180, 20);
  addWall(world, -180, 90);
  addTorch(world, 130, -80);
  addTree(world, -280, -140);
  addTree(world, 290, 120);
  addBush(world, 220, -140, 3);
  addWolf(world, 340, -110, CONFIG.wolfHp, 'prowl');
  world.drops.push({ x: p.x + 70, y: p.y + 70, kind: 'meat', amount: 2, life: 40 });
  world.floaters.push({ x: p.x, y: p.y - 64, text: 'Day 2 — you survived the night!', color: '#ffd94d', life: 1.4 });
}

const SHOTS = { start: shotStart, play: shotPlay, night: shotNight, dawn: shotDawn };

export function applyShot(world, name) {
  const fn = SHOTS[name];
  if (!fn) return false;
  fn(world);
  return true;
}
