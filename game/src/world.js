// Embervale world: the valley, everything in it, and the rules that
// make it a survival game — gather, build, hunger, cold, wolves, days.
import { CONFIG, isNight } from './config.js';
import { mulberry32, rangeRandom } from './random.js';
import { sfx } from './audio.js';

export function createWorld(seed) {
  const rand = mulberry32(seed);
  const world = {
    seed,
    time: 0,                 // seconds since day 1 dawn
    day: 1,
    dayTime: 0.06,           // 0..1 within the day
    weather: 'clear',        // clear | rain | wind
    weatherTimer: 30,
    player: {
      x: CONFIG.worldWidth / 2, y: CONFIG.worldHeight / 2,
      vx: 0, vy: 0, facing: 1, swing: 0, swingCd: 0,
      health: 100, hunger: 100, warmth: 100,
    },
    inventory: { wood: 0, stone: 0, berry: 0, fiber: 0, meat: 0 },
    trees: [], rocks: [], bushes: [], flowers: [], stumps: [],
    fires: [], walls: [], torches: [],
    wolves: [], drops: [], particles: [], floaters: [],
    wolvesSpawnedTonight: 0,
    wolvesKilled: 0,
    gathered: 0,
    built: 0,
    status: 'playing',       // playing | won | lost
    statusReason: '',
    log: [],
  };

  const margin = 90;
  const place = (list, make) => {
    for (let i = 0; i < 200 && list.length < make.count; i++) {
      const x = rangeRandom(rand, margin, CONFIG.worldWidth - margin);
      const y = rangeRandom(rand, margin, CONFIG.worldHeight - margin);
      if (Math.hypot(x - world.player.x, y - world.player.y) < 190) continue;
      if (list.some((o) => Math.hypot(o.x - x, o.y - y) < 64)) continue;
      list.push(make.make(x, y));
    }
  };
  place(world.trees, { count: CONFIG.counts.trees, make: (x, y) => ({ kind: 'tree', x, y, hp: CONFIG.treeHits, maxHp: CONFIG.treeHits, sway: rand() * 6.28, size: rangeRandom(rand, 0.85, 1.25) }) });
  place(world.rocks, { count: CONFIG.counts.rocks, make: (x, y) => ({ kind: 'rock', x, y, hp: CONFIG.rockHits, maxHp: CONFIG.rockHits, size: rangeRandom(rand, 0.8, 1.3) }) });
  place(world.bushes, { count: CONFIG.counts.bushes, make: (x, y) => ({ kind: 'bush', x, y, hp: CONFIG.bushHits, maxHp: CONFIG.bushHits, berries: 3, size: rangeRandom(rand, 0.9, 1.2) }) });
  place(world.flowers, { count: CONFIG.counts.flowers, make: (x, y) => ({ kind: 'flower', x, y, hue: Math.floor(rand() * 5), size: rangeRandom(rand, 0.7, 1.1) }) });
  place(world.stumps, { count: CONFIG.counts.stumps, make: (x, y) => ({ kind: 'stump', x, y, size: rangeRandom(rand, 0.8, 1.2) }) });
  // A pond in the north-west corner, purely for looks.
  world.pond = { x: 330, y: 300, rx: 190, ry: 120 };
  return world;
}

export function dayTimeOf(world) {
  return world.dayTime;
}

function addFloater(world, x, y, text, color) {
  world.floaters.push({ x, y, text, color: color || '#ffe9a8', life: 1.4 });
}

function toast(world, text) {
  world.log.unshift(text);
  world.log.length = Math.min(world.log.length, 4);
  const el = document.getElementById('toast');
  if (el) {
    el.textContent = text;
    el.style.opacity = '1';
    clearTimeout(toast._t);
    toast._t = setTimeout(() => { el.style.opacity = '0'; }, 2200);
  }
}

export function nearestFire(world, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const f of world.fires) {
    const d = Math.hypot(f.x - x, f.y - y);
    if (d < bestD) { bestD = d; best = f; }
  }
  return best ? { fire: best, dist: bestD } : null;
}

function wolvesRepelledByFire(world, x, y) {
  for (const f of world.fires) if (Math.hypot(f.x - x, f.y - y) < CONFIG.fireRadius) return true;
  for (const t of world.torches) if (Math.hypot(t.x - x, t.y - y) < CONFIG.torchRadius) return true;
  return false;
}

export function spawnWolf(world, nearPlayer) {
  const p = world.player;
  const angle = Math.random() * Math.PI * 2;
  const dist = nearPlayer ? 420 + Math.random() * 160 : 700 + Math.random() * 200;
  const x = Math.max(60, Math.min(CONFIG.worldWidth - 60, p.x + Math.cos(angle) * dist));
  const y = Math.max(60, Math.min(CONFIG.worldHeight - 60, p.y + Math.sin(angle) * dist));
  world.wolves.push({
    x, y, hp: CONFIG.wolfHp, maxHp: CONFIG.wolfHp,
    speed: CONFIG.wolfSpeed * (0.9 + Math.random() * 0.25),
    biteCd: 0, growlCd: 2 + Math.random() * 4, state: 'hunt', flash: 0,
  });
  world.wolvesSpawnedTonight++;
  sfx.growl();
  toast(world, '🐺 A wolf is hunting you!');
}

function dropItem(world, x, y, kind, amount) {
  world.drops.push({ x: x + (Math.random() * 30 - 15), y: y + (Math.random() * 30 - 15), kind, amount, life: 40 });
}

export function gatherAt(world, wx, wy) {
  const p = world.player;
  // Hit the resource node nearest the click point, whatever its kind —
  // a tree standing beside a rock must not swallow the swing.
  let best = null;
  let bestD = Infinity;
  const consider = (list) => {
    for (const node of list) {
      const d = Math.hypot(node.x - wx, node.y - wy);
      if (d < 46 && d < bestD && Math.hypot(node.x - p.x, node.y - p.y) < CONFIG.gatherRange + 40) {
        best = node;
        bestD = d;
      }
    }
  };
  consider(world.trees);
  consider(world.rocks);
  consider(world.bushes);
  if (!best) return null;
  const node = best;
  if (node.kind === 'tree') {
    node.hp--;
    sfx.chop();
    burst(world, node.x, node.y - 20, '#c98f4a', 6);
    if (node.hp <= 0) {
      world.trees = world.trees.filter((o) => o !== node);
      world.inventory.wood += CONFIG.woodPerTree;
      world.gathered += CONFIG.woodPerTree;
      addFloater(world, node.x, node.y - 40, `+${CONFIG.woodPerTree} 🪵 Wood`, '#ffd94d');
      toast(world, `Felled a pine — +${CONFIG.woodPerTree} wood`);
      sfx.pickup();
    }
    return 'chop';
  }
  if (node.kind === 'rock') {
    node.hp--;
    sfx.chop();
    burst(world, node.x, node.y - 10, '#9aa3ad', 6);
    if (node.hp <= 0) {
      world.rocks = world.rocks.filter((o) => o !== node);
      world.inventory.stone += CONFIG.stonePerRock;
      world.gathered += CONFIG.stonePerRock;
      addFloater(world, node.x, node.y - 30, `+${CONFIG.stonePerRock} 🪨 Stone`, '#cfd8e3');
      toast(world, `Cracked a boulder — +${CONFIG.stonePerRock} stone`);
      sfx.pickup();
    }
    return 'mine';
  }
  // Bush: one pick takes the whole bush.
  if (node.berries > 0) {
    const got = node.berries;
    node.berries = 0;
    world.bushes = world.bushes.filter((o) => o !== node);
    world.inventory.berry += got;
    world.inventory.fiber += CONFIG.fiberPerBush;
    world.gathered += got + CONFIG.fiberPerBush;
    addFloater(world, node.x, node.y - 30, `+${got} 🫐 +${CONFIG.fiberPerBush} 🌿`, '#b98cff');
    toast(world, `Picked a berry bush — +${got} berries, +${CONFIG.fiberPerBush} fiber`);
    sfx.gather();
  }
  return 'pick';
}

export function burst(world, x, y, color, n) {
  for (let i = 0; i < n; i++) {
    world.particles.push({
      x, y, vx: (Math.random() - 0.5) * 160, vy: (Math.random() - 0.5) * 160 - 40,
      life: 0.5 + Math.random() * 0.3, maxLife: 0.8, color, size: 2 + Math.random() * 3,
    });
  }
}

export function swingAxe(world) {
  const p = world.player;
  if (p.swingCd > 0) return;
  p.swing = 0.28;
  p.swingCd = 0.42;
  const aimX = p.x + p.facing * 40;
  const aimY = p.y;
  // Wolves in front take the hit first.
  for (const w of world.wolves) {
    if (Math.hypot(w.x - aimX, w.y - aimY) < 70) {
      w.hp -= CONFIG.axeDamage;
      w.flash = 0.15;
      burst(world, w.x, w.y - 10, '#ff5a4a', 8);
      sfx.chop();
      if (w.hp <= 0) killWolf(world, w);
      return;
    }
  }
  const acted = gatherAt(world, aimX, aimY);
  if (!acted) {
    // Whiff: a soft swing through the air.
    sfx.chop();
  }
}

function killWolf(world, wolf) {
  world.wolves = world.wolves.filter((w) => w !== wolf);
  world.wolvesKilled++;
  dropItem(world, wolf.x, wolf.y, 'meat', CONFIG.meatPerWolf);
  addFloater(world, wolf.x, wolf.y - 30, `Wolf down! +${CONFIG.meatPerWolf} 🍖`, '#ff9a7a');
  toast(world, `Wolf defeated — it dropped ${CONFIG.meatPerWolf} meat`);
  sfx.wolfDie();
  burst(world, wolf.x, wolf.y, '#8a8f96', 12);
}

export function tryBuild(world, kind, wx, wy) {
  const inv = world.inventory;
  const cost = kind === 'fire' ? CONFIG.campfireCost : kind === 'wall' ? CONFIG.wallCost : CONFIG.torchCost;
  for (const [res, need] of Object.entries(cost)) {
    if (inv[res] < need) {
      toast(world, `Not enough ${res} — need ${need}, have ${inv[res]}`);
      return false;
    }
  }
  for (const [res, need] of Object.entries(cost)) inv[res] -= need;
  const x = Math.max(50, Math.min(CONFIG.worldWidth - 50, wx));
  const y = Math.max(50, Math.min(CONFIG.worldHeight - 50, wy));
  if (kind === 'fire') world.fires.push({ x, y, flame: Math.random() * 6 });
  if (kind === 'wall') world.walls.push({ x, y, hp: 60 });
  if (kind === 'torch') world.torches.push({ x, y, flame: Math.random() * 6 });
  world.built++;
  sfx.build();
  burst(world, x, y - 10, '#ffd94d', 10);
  addFloater(world, x, y - 40, kind === 'fire' ? '🔥 Campfire built!' : kind === 'wall' ? '🪵 Wall raised!' : '🕯️ Torch lit!', '#ffd94d');
  toast(world, kind === 'fire' ? 'Campfire built — its light keeps wolves back' : kind === 'wall' ? 'Stake wall raised — wolves must go around' : 'Torch planted — a small ring of light');
  return true;
}

export function eatFood(world, kind) {
  const inv = world.inventory;
  if (kind === 'berry' && inv.berry > 0) {
    inv.berry--;
    world.player.hunger = Math.min(100, world.player.hunger + CONFIG.berryHeal);
    sfx.eat();
    addFloater(world, world.player.x, world.player.y - 40, `+${CONFIG.berryHeal} hunger`, '#b98cff');
    return true;
  }
  if (kind === 'meat' && inv.meat > 0) {
    inv.meat--;
    world.player.hunger = Math.min(100, world.player.hunger + CONFIG.meatHeal);
    world.player.health = Math.min(100, world.player.health + 8);
    sfx.eat();
    addFloater(world, world.player.x, world.player.y - 40, `+${CONFIG.meatHeal} hunger, +8 health`, '#ff9a7a');
    return true;
  }
  return false;
}

function updateWolves(world, dt) {
  const p = world.player;
  for (const w of [...world.wolves]) {
    w.biteCd -= dt;
    w.growlCd -= dt;
    w.flash = Math.max(0, w.flash - dt);
    if (w.growlCd <= 0) { w.growlCd = 6 + Math.random() * 6; sfx.growl(); }
    const d = Math.hypot(p.x - w.x, p.y - w.y);
    const nearFire = wolvesRepelledByFire(world, w.x, w.y);
    if (nearFire && d > 130) {
      // Circle the firelight at a safe distance, never spiralling in:
      // the circle target drifts slowly enough for the wolf to keep up,
      // and a wolf that gets too close is pushed straight back out.
      const ang = Math.atan2(w.y - p.y, w.x - p.x) + dt * 0.35;
      const tx = p.x + Math.cos(ang) * 215;
      const ty = p.y + Math.sin(ang) * 215;
      const td = Math.hypot(tx - w.x, ty - w.y) || 1;
      let mx = (tx - w.x) / td;
      let my = (ty - w.y) / td;
      if (d < 185) {
        mx = (w.x - p.x) / d;
        my = (w.y - p.y) / d;
      }
      w.x += mx * w.speed * 0.6 * dt;
      w.y += my * w.speed * 0.6 * dt;
      w.state = 'prowl';
      continue;
    }
    w.state = 'hunt';
    if (d > 34) {
      w.x += ((p.x - w.x) / d) * w.speed * dt;
      w.y += ((p.y - w.y) / d) * w.speed * dt;
    } else if (w.biteCd <= 0) {
      w.biteCd = 1.1;
      p.health -= CONFIG.wolfDamage;
      burst(world, p.x, p.y - 10, '#ff5a4a', 8);
      sfx.hurt();
      addFloater(world, p.x, p.y - 44, `-${CONFIG.wolfDamage} ❤`, '#ff7a6b');
      toast(world, '🐺 A wolf bit you!');
    }
  }
}

function updateDrops(world, dt) {
  const p = world.player;
  for (const d of [...world.drops]) {
    d.life -= dt;
    if (d.life <= 0) { world.drops = world.drops.filter((o) => o !== d); continue; }
    if (Math.hypot(d.x - p.x, d.y - p.y) < 40) {
      world.inventory[d.kind] += d.amount;
      addFloater(world, p.x, p.y - 40, `+${d.amount} ${d.kind === 'meat' ? '🍖' : ''}`, '#ff9a7a');
      sfx.pickup();
      world.drops = world.drops.filter((o) => o !== d);
    }
  }
}

function updateWeather(world, dt) {
  world.weatherTimer -= dt;
  if (world.weatherTimer <= 0) {
    world.weatherTimer = 24 + Math.random() * 30;
    const roll = Math.random();
    world.weather = roll < 0.6 ? 'clear' : roll < 0.85 ? 'wind' : 'rain';
    if (world.weather === 'rain') toast(world, '🌧️ Rain rolls in — the fire sputters');
  }
  if (world.weather === 'rain' && Math.random() < 0.35) {
    world.particles.push({
      x: world.player.x + (Math.random() - 0.5) * 1300, y: world.player.y - 400,
      vx: -60, vy: 620, life: 0.9, maxLife: 0.9, color: '#9db8d6', size: 1.5, rain: true,
    });
  }
}

export function updateWorld(world, dt, input) {
  if (world.status !== 'playing') return;
  const p = world.player;
  world.time += dt;
  world.dayTime = (world.time / CONFIG.dayLengthSec) % 1;
  const newDay = Math.floor(world.time / CONFIG.dayLengthSec) + 1;
  if (newDay !== world.day) {
    world.day = newDay;
    world.wolvesSpawnedTonight = 0;
    if (world.day > CONFIG.daysToWin) {
      world.status = 'won';
      world.statusReason = `You survived ${CONFIG.daysToWin} days in Embervale!`;
      sfx.win();
      return;
    }
    toast(world, `🌅 Day ${world.day} dawns — you made it through the night`);
    sfx.dawn();
  }

  // Night spawns: wolves arrive in waves after dark.
  if (isNight(world.dayTime)) {
    const want = Math.min(CONFIG.wolfSpawnPerNight, 1 + world.day);
    if (world.wolvesSpawnedTonight < want && world.wolves.length < want && Math.random() < dt * 0.25) {
      spawnWolf(world, true);
    }
  }

  // Movement.
  const mx = input.moveX();
  const my = input.moveY();
  const len = Math.hypot(mx, my) || 1;
  p.vx = (mx / len) * CONFIG.playerSpeed * (mx || my ? 1 : 0);
  p.vy = (my / len) * CONFIG.playerSpeed * (mx || my ? 1 : 0);
  p.x = Math.max(40, Math.min(CONFIG.worldWidth - 40, p.x + p.vx * dt));
  p.y = Math.max(40, Math.min(CONFIG.worldHeight - 40, p.y + p.vy * dt));
  if (mx !== 0) p.facing = mx > 0 ? 1 : -1;
  p.swing = Math.max(0, p.swing - dt);
  p.swingCd = Math.max(0, p.swingCd - dt);

  // Aim follows the mouse.
  const aimDx = input.mouse.worldX - p.x;
  const aimDy = input.mouse.worldY - p.y;
  if (Math.abs(aimDx) > 12) p.facing = aimDx > 0 ? 1 : -1;

  // Hunger, warmth, health.
  const night = isNight(world.dayTime);
  p.hunger -= (night ? CONFIG.hungerDrainNight : CONFIG.hungerDrainPerSec) * dt;
  const near = nearestFire(world, p.x, p.y);
  const warm = near && near.dist < CONFIG.fireRadius + 60;
  if (night && !warm) {
    p.warmth -= CONFIG.coldDamagePerSec * 1.4 * dt;
  } else if (warm) {
    p.warmth = Math.min(100, p.warmth + CONFIG.warmthRegenNearFire * dt);
  } else {
    p.warmth = Math.min(100, p.warmth + 4 * dt);
  }
  if (p.hunger <= 0) { p.hunger = 0; p.health -= CONFIG.starveDamagePerSec * dt; }
  if (p.warmth <= 0) { p.warmth = 0; p.health -= CONFIG.coldDamagePerSec * dt; }
  if (p.health <= 0) {
    p.health = 0;
    world.status = 'lost';
    world.statusReason = `The valley claimed you on day ${world.day}.`;
    sfx.lose();
    return;
  }

  updateWolves(world, dt);
  updateDrops(world, dt);
  updateWeather(world, dt);

  for (const pt of [...world.particles]) {
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    if (pt.life <= 0) world.particles = world.particles.filter((o) => o !== pt);
  }
  for (const f of [...world.floaters]) {
    f.life -= dt;
    f.y -= 26 * dt;
    if (f.life <= 0) world.floaters = world.floaters.filter((o) => o !== f);
  }
  for (const f of world.fires) f.flame += dt * 7;
  for (const t of world.torches) t.flame += dt * 9;
}
