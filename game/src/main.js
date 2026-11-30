// Embervale main: the loop, the HUD, the title screen and the win/lose
// banners — everything that turns the world into a playable game.
import { CONFIG, phaseName, isNight } from './config.js';
import { createWorld, updateWorld, swingAxe, tryBuild, eatFood, nearestFire } from './world.js';
import { drawWorld } from './render.js';
import { createInput } from './input.js';
import { applyShot } from './shots.js';
import { ensureAudio, startAmbience, sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || 1);
const shotName = params.get('shot');

const world = createWorld(seed);
const input = createInput(canvas);
const isShot = shotName ? applyShot(world, shotName) : false;

let started = isShot; // screenshot scenes skip the title screen
let lastTime = performance.now();
let cam = { x: 0, y: 0 };
let buildMode = null; // 'fire' | 'wall' | 'torch' while aiming a build

const $ = (id) => document.getElementById(id);

function updateCamera(dt) {
  const p = world.player;
  const tx = Math.max(0, Math.min(CONFIG.worldWidth - CONFIG.viewWidth, p.x - CONFIG.viewWidth / 2));
  const ty = Math.max(0, Math.min(CONFIG.worldHeight - CONFIG.viewHeight, p.y - CONFIG.viewHeight / 2));
  const k = 1 - Math.pow(0.001, dt);
  cam.x += (tx - cam.x) * k;
  cam.y += (ty - cam.y) * k;
}

function updateMouseWorld() {
  input.mouse.worldX = input.mouse.x + cam.x;
  input.mouse.worldY = input.mouse.y + cam.y;
}

function refreshHud() {
  const p = world.player;
  $('healthFill').style.width = `${Math.max(0, p.health)}%`;
  $('healthNum').textContent = Math.ceil(p.health);
  $('hungerFill').style.width = `${Math.max(0, p.hunger)}%`;
  $('hungerNum').textContent = Math.ceil(p.hunger);
  $('warmthFill').style.width = `${Math.max(0, p.warmth)}%`;
  $('warmthNum').textContent = Math.ceil(p.warmth);
  $('dayText').textContent = `DAY ${world.day}`;
  $('clockText').textContent = `${phaseName(world.dayTime)} · ${isNight(world.dayTime) ? '🌙' : '☀️'}`;
  $('weatherText').textContent = world.weather === 'rain' ? '🌧️ Rain' : world.weather === 'wind' ? '💨 Windy' : 'Clear skies';
  for (const res of ['wood', 'stone', 'berry', 'fiber', 'meat']) {
    $(`count-${res}`).textContent = world.inventory[res];
  }
  // Craft buttons light up only when affordable.
  const afford = (cost) => Object.entries(cost).every(([r, n]) => world.inventory[r] >= n);
  $('craftFire').classList.toggle('cant', !afford(CONFIG.campfireCost));
  $('craftWall').classList.toggle('cant', !afford(CONFIG.wallCost));
  $('craftTorch').classList.toggle('cant', !afford(CONFIG.torchCost));
  // Hot-slot highlight on the resource the mouse build needs.
  for (const res of ['wood', 'stone', 'berry', 'fiber', 'meat']) {
    $(`slot-${res}`).classList.remove('hot');
  }
  if (buildMode === 'fire') { $('slot-wood').classList.add('hot'); $('slot-stone').classList.add('hot'); }
  if (buildMode === 'wall') $('slot-wood').classList.add('hot');
  if (buildMode === 'torch') { $('slot-wood').classList.add('hot'); $('slot-fiber').classList.add('hot'); }
}

function showBanner(title, sub) {
  $('bannerTitle').textContent = title;
  $('bannerSub').textContent = sub;
  $('banner').style.display = 'block';
}

function hideBanner() {
  $('banner').style.display = 'none';
}

function setBuildMode(kind) {
  buildMode = buildMode === kind ? null : kind;
  if (buildMode) {
    const names = { fire: 'Campfire — click the ground to place it', wall: 'Stake Wall — click the ground to place it', torch: 'Torch — click the ground to place it' };
    const el = $('toast');
    el.textContent = names[kind];
    el.style.opacity = '1';
    clearTimeout(setBuildMode._t);
    setBuildMode._t = setTimeout(() => { el.style.opacity = '0'; }, 2200);
  }
}

function bindCraftButtons() {
  $('craftFire').addEventListener('click', () => { ensureAudio(); setBuildMode('fire'); });
  $('craftWall').addEventListener('click', () => { ensureAudio(); setBuildMode('wall'); });
  $('craftTorch').addEventListener('click', () => { ensureAudio(); setBuildMode('torch'); });
}

function handleKeys() {
  if (input.consumeKey('Digit1')) setBuildMode('fire');
  if (input.consumeKey('Digit2')) setBuildMode('wall');
  if (input.consumeKey('Digit3')) setBuildMode('torch');
  if (input.consumeKey('KeyQ')) {
    if (!eatFood(world, 'berry')) eatFood(world, 'meat');
  }
  if (input.consumeKey('KeyM')) {
    // Mute toggle is silent on purpose: no toast spam.
    import('./audio.js').then((m) => m.setMuted(true));
  }
  if (input.consumeKey('Space')) swingAxe(world);
  if (input.consumeClick()) {
    ensureAudio();
    startAmbience();
    if (buildMode) {
      const placed = tryBuild(world, buildMode, input.mouse.worldX, input.mouse.worldY);
      if (placed) buildMode = null;
    } else {
      // Face the click, then swing the axe there.
      world.player.facing = input.mouse.worldX >= world.player.x ? 1 : -1;
      swingAxe(world);
    }
  }
}

function drawBuildGhost() {
  if (!buildMode) return;
  const x = input.mouse.worldX - cam.x;
  const y = input.mouse.worldY - cam.y;
  const cost = buildMode === 'fire' ? CONFIG.campfireCost : buildMode === 'wall' ? CONFIG.wallCost : CONFIG.torchCost;
  const ok = Object.entries(cost).every(([r, n]) => world.inventory[r] >= n);
  ctx.save();
  ctx.globalAlpha = 0.65;
  ctx.strokeStyle = ok ? '#ffd94d' : '#ff5a4a';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.arc(x, y, buildMode === 'fire' ? 26 : 20, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.font = 'bold 13px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = ok ? '#ffe9a8' : '#ff9a8a';
  const label = buildMode === 'fire' ? '🔥 Campfire' : buildMode === 'wall' ? '🪵 Wall' : '🕯️ Torch';
  ctx.fillText(label, x, y - 32);
  ctx.restore();
}

function drawMinimapHint() {
  // A tiny compass strip: where the nearest fire is, so a lost player can
  // always find the light before dark.
  const near = nearestFire(world, world.player.x, world.player.y);
  if (!near || near.dist < 200) return;
  const dx = near.fire.x - world.player.x;
  const dy = near.fire.y - world.player.y;
  const ang = Math.atan2(dy, dx);
  const cx = CONFIG.viewWidth / 2 + Math.cos(ang) * 120;
  const cy = CONFIG.viewHeight / 2 + Math.sin(ang) * 120;
  ctx.save();
  ctx.globalAlpha = 0.85;
  ctx.font = '20px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('🔥', cx, cy);
  ctx.font = 'bold 11px Verdana, sans-serif';
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText(`${Math.round(near.dist)}m`, cx, cy + 18);
  ctx.restore();
}

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  updateCamera(dt);
  updateMouseWorld();
  if (started && !isShot) {
    updateWorld(world, dt, input);
    handleKeys();
    if (world.status === 'won') showBanner('🌅 YOU SURVIVED!', world.statusReason + ' Press R to play again.');
    if (world.status === 'lost') showBanner('💀 THE VALLEY CLAIMS YOU', world.statusReason + ' Press R to try again.');
    if (world.status !== 'playing' && input.consumeKey('KeyR')) location.reload();
  }
  drawWorld(ctx, world, cam);
  if (started && !isShot) {
    drawBuildGhost();
    drawMinimapHint();
  }
  refreshHud();
  requestAnimationFrame(frame);
}

function startGame() {
  $('title').style.display = 'none';
  $('objective').style.opacity = '1';
  started = true;
  ensureAudio();
  startAmbience();
  sfx.dawn();
}

if (isShot) {
  $('title').style.display = 'none';
  updateCamera(1);
  updateMouseWorld();
} else {
  $('startBtn').addEventListener('click', startGame);
  canvas.addEventListener('pointerdown', () => { if (!started) startGame(); }, { once: true });
}

bindCraftButtons();
refreshHud();
requestAnimationFrame(frame);
