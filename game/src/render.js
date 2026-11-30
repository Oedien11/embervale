// Embervale render: draws the valley, its creatures and the light of
// day and night on one canvas, with a camera that follows the survivor.
import { CONFIG, daylightAt, isNight } from './config.js';

function groundColor(x, y, seed) {
  // Patchy grass: a cheap hash so the ground never looks flat. The
  // variation is small on purpose — big tiles must not read as a board.
  const h = Math.sin(x * 0.021 + seed) * Math.cos(y * 0.017 - seed) + Math.sin((x + y) * 0.008);
  const g = 92 + Math.floor(h * 5);
  return `rgb(${56 + Math.floor(h * 4)}, ${g + 18}, ${46 + Math.floor(h * 3)})`;
}

// Deterministic grass tufts: a hash of the tile decides a few blades,
// so the ground has texture without any stored state.
function drawGrassTufts(ctx, tileX, tileY, cam) {
  let h = (tileX * 374761393 + tileY * 668265263) ^ 0x5bf03635;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  const n = 2 + (h & 3);
  for (let i = 0; i < n; i++) {
    h = Math.imul(h ^ (h >>> 15), 2246822519);
    const ox = (h >>> 8) % 120;
    h = Math.imul(h ^ (h >>> 15), 2246822519);
    const oy = (h >>> 8) % 120;
    ctx.strokeStyle = 'rgba(30, 90, 35, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(tileX + ox - cam.x, tileY + oy - cam.y);
    ctx.lineTo(tileX + ox + 2 - cam.x, tileY + oy - 7 - cam.y);
    ctx.moveTo(tileX + ox + 5 - cam.x, tileY + oy - cam.y);
    ctx.lineTo(tileX + ox + 6 - cam.x, tileY + oy - 6 - cam.y);
    ctx.stroke();
  }
}

export function drawWorld(ctx, world, cam) {
  const { viewWidth: W, viewHeight: H } = CONFIG;
  const p = world.player;
  const light = daylightAt(world.dayTime);
  const night = isNight(world.dayTime);

  // Ground.
  ctx.fillStyle = '#2c4a26';
  ctx.fillRect(0, 0, W, H);
  const tile = 120;
  const x0 = Math.floor(cam.x / tile) * tile;
  const y0 = Math.floor(cam.y / tile) * tile;
  for (let x = x0; x < cam.x + W + tile; x += tile) {
    for (let y = y0; y < cam.y + H + tile; y += tile) {
      ctx.fillStyle = groundColor(x, y, world.seed % 7);
      ctx.fillRect(x - cam.x, y - cam.y, tile, tile);
      drawGrassTufts(ctx, x, y, cam);
    }
  }

  // Pond.
  const pond = world.pond;
  ctx.fillStyle = '#2e6f8e';
  ctx.beginPath();
  ctx.ellipse(pond.x - cam.x, pond.y - cam.y, pond.rx, pond.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath();
  ctx.ellipse(pond.x - cam.x - 30, pond.y - cam.y - 18, pond.rx * 0.55, pond.ry * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();

  const drawables = [];
  for (const t of world.trees) drawables.push({ y: t.y, draw: () => drawTree(ctx, t, cam, world.time) });
  for (const r of world.rocks) drawables.push({ y: r.y, draw: () => drawRock(ctx, r, cam) });
  for (const b of world.bushes) drawables.push({ y: b.y, draw: () => drawBush(ctx, b, cam) });
  for (const f of world.flowers) drawables.push({ y: f.y, draw: () => drawFlower(ctx, f, cam) });
  for (const s of world.stumps) drawables.push({ y: s.y, draw: () => drawStump(ctx, s, cam) });
  for (const w of world.walls) drawables.push({ y: w.y, draw: () => drawWall(ctx, w, cam) });
  for (const f of world.fires) drawables.push({ y: f.y, draw: () => drawFire(ctx, f, cam) });
  for (const t of world.torches) drawables.push({ y: t.y, draw: () => drawTorch(ctx, t, cam) });
  for (const d of world.drops) drawables.push({ y: d.y, draw: () => drawDrop(ctx, d, cam) });
  for (const w of world.wolves) drawables.push({ y: w.y, draw: () => drawWolf(ctx, w, cam) });
  drawables.push({ y: p.y, draw: () => drawPlayer(ctx, world, cam) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.draw();

  // Particles and floating text.
  for (const pt of world.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - cam.x - pt.size / 2, pt.y - cam.y - pt.size / 2, pt.size, pt.rain ? pt.size * 6 : pt.size);
  }
  ctx.globalAlpha = 1;
  ctx.font = 'bold 15px "Trebuchet MS", Verdana, sans-serif';
  ctx.textAlign = 'center';
  for (const f of world.floaters) {
    ctx.globalAlpha = Math.min(1, f.life);
    ctx.fillStyle = f.color;
    ctx.strokeStyle = 'rgba(0,0,0,0.8)';
    ctx.lineWidth = 3;
    ctx.strokeText(f.text, f.x - cam.x, f.y - cam.y);
    ctx.fillText(f.text, f.x - cam.x, f.y - cam.y);
  }
  ctx.globalAlpha = 1;

  // Firelight glow, then the night itself.
  // The night is painted on an offscreen layer first: its light-holes are
  // punched with destination-out, which would erase the whole canvas if
  // it ran on the main one. The glow is drawn after the dark, so a fire
  // still reads as a fire at midnight.
  if (light < 0.95) {
    drawNightLayer(ctx, world, cam, light);
  }
  drawGlow(ctx, world, cam);
  // Warm dusk tint.
  if (world.dayTime > 0.42 && world.dayTime < 0.6) {
    ctx.fillStyle = 'rgba(255, 120, 40, 0.07)';
    ctx.fillRect(0, 0, W, H);
  }
  if (world.weather === 'rain') {
    ctx.fillStyle = 'rgba(120, 140, 170, 0.08)';
    ctx.fillRect(0, 0, W, H);
  }
  // Soft vignette.
  const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, H * 0.95);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.35)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);
}

let nightCanvas = null;
let nightCtx = null;

// Paints the night over the world on its own layer: a dark blue wash with
// soft pools of light cut around every fire, torch and the survivor.
function drawNightLayer(ctx, world, cam, light) {
  const { viewWidth: W, viewHeight: H } = CONFIG;
  if (!nightCanvas) {
    nightCanvas = document.createElement('canvas');
    nightCanvas.width = W;
    nightCanvas.height = H;
    nightCtx = nightCanvas.getContext('2d');
  }
  const nctx = nightCtx;
  nctx.globalCompositeOperation = 'source-over';
  nctx.clearRect(0, 0, W, H);
  // Even at midnight the world stays readable: the wash never passes 0.42.
  nctx.fillStyle = `rgba(6, 10, 34, ${((0.95 - light) * 0.45).toFixed(3)})`;
  nctx.fillRect(0, 0, W, H);
  nctx.globalCompositeOperation = 'destination-out';
  for (const f of world.fires) radialHole(nctx, f.x - cam.x, f.y - cam.y, CONFIG.fireRadius + 80);
  for (const t of world.torches) radialHole(nctx, t.x - cam.x, t.y - cam.y, CONFIG.torchRadius + 60);
  radialHole(nctx, world.player.x - cam.x, world.player.y - cam.y, 150);
  ctx.drawImage(nightCanvas, 0, 0);
}

function radialHole(ctx, x, y, r) {
  const g = ctx.createRadialGradient(x, y, r * 0.15, x, y, r);
  g.addColorStop(0, 'rgba(0,0,0,0.85)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function drawGlow(ctx, world, cam) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const f of world.fires) {
    const flick = 0.75 + 0.25 * Math.sin(f.flame);
    const g = ctx.createRadialGradient(f.x - cam.x, f.y - cam.y, 8, f.x - cam.x, f.y - cam.y, 120 * flick);
    g.addColorStop(0, 'rgba(255, 180, 60, 0.30)');
    g.addColorStop(1, 'rgba(255, 120, 20, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(f.x - cam.x, f.y - cam.y, 120 * flick, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const t of world.torches) {
    const g = ctx.createRadialGradient(t.x - cam.x, t.y - cam.y, 4, t.x - cam.x, t.y - cam.y, 70);
    g.addColorStop(0, 'rgba(255, 200, 90, 0.28)');
    g.addColorStop(1, 'rgba(255, 120, 20, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(t.x - cam.x, t.y - cam.y, 70, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawTree(ctx, t, cam, time) {
  const x = t.x - cam.x;
  const y = t.y - cam.y;
  const s = t.size;
  const sway = Math.sin(time * 0.8 + t.sway) * 3;
  // Trunk.
  ctx.fillStyle = '#6b4423';
  ctx.fillRect(x - 5 * s, y - 26 * s, 10 * s, 30 * s);
  // Three stacked canopies.
  const greens = ['#2e6b2f', '#3a7d33', '#2a5e2b'];
  const layers = [[0, -66, 46], [0, -46, 58], [0, -26, 68]];
  layers.forEach(([dx, dy, r], i) => {
    ctx.fillStyle = greens[i];
    ctx.beginPath();
    ctx.arc(x + dx + sway * (i + 1) * 0.3, y + dy * s, r * s * 0.62, 0, Math.PI * 2);
    ctx.fill();
  });
  // Damage cracks when chopped.
  if (t.hp < t.maxHp) {
    ctx.fillStyle = '#d8c98a';
    ctx.font = 'bold 12px Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('✕'.repeat(t.maxHp - t.hp), x, y - 78 * s);
  }
}

function drawRock(ctx, r, cam) {
  const x = r.x - cam.x;
  const y = r.y - cam.y;
  ctx.fillStyle = '#7d838c';
  ctx.beginPath();
  ctx.moveTo(x - 26 * r.size, y + 8);
  ctx.lineTo(x - 18 * r.size, y - 20 * r.size);
  ctx.lineTo(x + 8 * r.size, y - 26 * r.size);
  ctx.lineTo(x + 26 * r.size, y + 6);
  ctx.lineTo(x + 12 * r.size, y + 12);
  ctx.lineTo(x - 14 * r.size, y + 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#9aa3ad';
  ctx.beginPath();
  ctx.moveTo(x - 18 * r.size, y - 20 * r.size);
  ctx.lineTo(x + 8 * r.size, y - 26 * r.size);
  ctx.lineTo(x + 2 * r.size, y - 8 * r.size);
  ctx.closePath();
  ctx.fill();
  if (r.hp < r.maxHp) {
    ctx.strokeStyle = '#e8e2c8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 8, y - 14);
    ctx.lineTo(x + 6, y + 2);
    ctx.stroke();
  }
}

function drawBush(ctx, b, cam) {
  const x = b.x - cam.x;
  const y = b.y - cam.y;
  ctx.fillStyle = '#2f6b2a';
  ctx.beginPath();
  ctx.arc(x - 12 * b.size, y - 6, 16 * b.size, 0, Math.PI * 2);
  ctx.arc(x + 12 * b.size, y - 6, 16 * b.size, 0, Math.PI * 2);
  ctx.arc(x, y - 16 * b.size, 18 * b.size, 0, Math.PI * 2);
  ctx.fill();
  if (b.berries > 0) {
    ctx.fillStyle = '#7a4fd0';
    for (let i = 0; i < b.berries; i++) {
      ctx.beginPath();
      ctx.arc(x - 14 + i * 13, y - 14 + (i % 2) * 8, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawFlower(ctx, f, cam) {
  const x = f.x - cam.x;
  const y = f.y - cam.y;
  const colors = ['#e86a8a', '#f2d54b', '#ffffff', '#c99df2', '#ff9a5e'];
  ctx.strokeStyle = '#3a7d33';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - 10 * f.size);
  ctx.stroke();
  ctx.fillStyle = colors[f.hue];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * 4, y - 10 * f.size + Math.sin(a) * 4, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffcf5e';
  ctx.beginPath();
  ctx.arc(x, y - 10 * f.size, 3, 0, Math.PI * 2);
  ctx.fill();
}

function drawStump(ctx, s, cam) {
  const x = s.x - cam.x;
  const y = s.y - cam.y;
  ctx.fillStyle = '#7a5230';
  ctx.fillRect(x - 12 * s.size, y - 8 * s.size, 24 * s.size, 10 * s.size);
  ctx.fillStyle = '#c9a06a';
  ctx.beginPath();
  ctx.ellipse(x, y - 8 * s.size, 12 * s.size, 4 * s.size, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawWall(ctx, w, cam) {
  const x = w.x - cam.x;
  const y = w.y - cam.y;
  ctx.strokeStyle = '#8a6a35';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(x + i * 16 - 6, y + 10);
    ctx.lineTo(x + i * 16 + 4, y - 30);
    ctx.stroke();
  }
  ctx.strokeStyle = '#6b4423';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x - 26, y - 8);
  ctx.lineTo(x + 26, y - 8);
  ctx.stroke();
}

function drawFire(ctx, f, cam) {
  const x = f.x - cam.x;
  const y = f.y - cam.y;
  // Stone ring.
  ctx.fillStyle = '#7d838c';
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * 20, y + Math.sin(a) * 8, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Logs.
  ctx.strokeStyle = '#6b4423';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x - 12, y + 2);
  ctx.lineTo(x + 12, y - 4);
  ctx.moveTo(x + 12, y + 2);
  ctx.lineTo(x - 12, y - 4);
  ctx.stroke();
  // Flame: two flickering tongues.
  const fl = Math.sin(f.flame) * 4;
  ctx.fillStyle = '#ff8c1a';
  ctx.beginPath();
  ctx.moveTo(x - 10, y);
  ctx.quadraticCurveTo(x - 12, y - 22 - fl, x + fl * 0.4, y - 34 - fl);
  ctx.quadraticCurveTo(x + 12, y - 22, x + 10, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath();
  ctx.moveTo(x - 5, y);
  ctx.quadraticCurveTo(x - 6, y - 12 - fl * 0.5, x, y - 20 - fl * 0.5);
  ctx.quadraticCurveTo(x + 6, y - 12, x + 5, y);
  ctx.closePath();
  ctx.fill();
}

function drawTorch(ctx, t, cam) {
  const x = t.x - cam.x;
  const y = t.y - cam.y;
  ctx.strokeStyle = '#6b4423';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x, y + 4);
  ctx.lineTo(x, y - 18);
  ctx.stroke();
  const fl = Math.sin(t.flame) * 2;
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.arc(x, y - 22 - fl * 0.4, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe27a';
  ctx.beginPath();
  ctx.arc(x, y - 22, 3.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawDrop(ctx, d, cam) {
  const x = d.x - cam.x;
  const y = d.y - cam.y;
  const bob = Math.sin(d.life * 6) * 3;
  ctx.font = '22px Verdana, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('🍖', x, y + bob);
  if (d.life < 6) {
    ctx.globalAlpha = 0.5 + 0.5 * Math.sin(d.life * 10);
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 11px Verdana, sans-serif';
    ctx.fillText('pick up!', x, y - 18);
    ctx.globalAlpha = 1;
  }
}

function drawWolf(ctx, w, cam) {
  const x = w.x - cam.x;
  const y = w.y - cam.y;
  const dir = w.x < 640 ? 1 : -1; // wolves approach the player; face them
  ctx.save();
  if (w.flash > 0) ctx.globalAlpha = 0.6 + 0.4 * Math.sin(w.flash * 40);
  // Body, with a pale rim so the shape reads even at midnight.
  ctx.fillStyle = '#5a5f6b';
  ctx.beginPath();
  ctx.ellipse(x, y, 26, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(200, 205, 215, 0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Head + snout.
  ctx.fillStyle = '#6b707d';
  ctx.beginPath();
  ctx.arc(x + 24 * dir, y - 6, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4a4f5a';
  ctx.beginPath();
  ctx.moveTo(x + 30 * dir, y - 12);
  ctx.lineTo(x + 38 * dir, y - 6);
  ctx.lineTo(x + 30 * dir, y - 1);
  ctx.closePath();
  ctx.fill();
  // Ears.
  ctx.fillStyle = '#4a4f5a';
  ctx.beginPath();
  ctx.moveTo(x + 18 * dir, y - 14);
  ctx.lineTo(x + 15 * dir, y - 24);
  ctx.lineTo(x + 24 * dir, y - 16);
  ctx.closePath();
  ctx.fill();
  // Tail.
  ctx.strokeStyle = '#4a4f5a';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - 24, y - 2);
  ctx.quadraticCurveTo(x - 36, y - 12, x - 34, y - 20);
  ctx.stroke();
  // Legs (simple trot).
  ctx.strokeStyle = '#4a4f5a';
  ctx.lineWidth = 4;
  const trot = Math.sin(Date.now() / 90) * 4;
  ctx.beginPath();
  ctx.moveTo(x - 14, y + 8);
  ctx.lineTo(x - 14 + trot, y + 20);
  ctx.moveTo(x + 14, y + 8);
  ctx.lineTo(x + 14 - trot, y + 20);
  ctx.stroke();
  // Glowing eyes — the threat reads instantly at night.
  ctx.fillStyle = w.state === 'prowl' ? '#ffb347' : '#ff3b30';
  ctx.beginPath();
  ctx.arc(x + 26 * dir, y - 9, 2.6, 0, Math.PI * 2);
  ctx.arc(x + 20 * dir, y - 9, 2.6, 0, Math.PI * 2);
  ctx.fill();
  // Health pip.
  if (w.hp < w.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(x - 20, y - 34, 40, 5);
    ctx.fillStyle = '#ff5a4a';
    ctx.fillRect(x - 20, y - 34, 40 * (w.hp / w.maxHp), 5);
  }
  ctx.restore();
}

function drawPlayer(ctx, world, cam) {
  const p = world.player;
  const x = p.x - cam.x;
  const y = p.y - cam.y;
  const walk = Math.hypot(p.vx, p.vy) > 10 ? Math.sin(world.time * 12) * 3 : 0;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(x, y + 16, 16, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Legs.
  ctx.strokeStyle = '#3a2a1a';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - 5, y + 6);
  ctx.lineTo(x - 5 + walk, y + 16);
  ctx.moveTo(x + 5, y + 6);
  ctx.lineTo(x + 5 - walk, y + 16);
  ctx.stroke();
  // Body: green tunic.
  ctx.fillStyle = '#4a7d3a';
  ctx.beginPath();
  ctx.roundRect(x - 12, y - 12, 24, 22, 7);
  ctx.fill();
  // Belt.
  ctx.fillStyle = '#6b4423';
  ctx.fillRect(x - 12, y + 2, 24, 4);
  // Head + hair.
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath();
  ctx.arc(x, y - 22, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5a3a1a';
  ctx.beginPath();
  ctx.arc(x, y - 25, 11, Math.PI, 0);
  ctx.fill();
  // Eyes look toward facing.
  ctx.fillStyle = '#1a1a1a';
  ctx.beginPath();
  ctx.arc(x - 4 + p.facing * 2, y - 22, 1.8, 0, Math.PI * 2);
  ctx.arc(x + 4 + p.facing * 2, y - 22, 1.8, 0, Math.PI * 2);
  ctx.fill();
  // Axe: swings on attack.
  const swingAngle = p.swing > 0 ? (0.28 - p.swing) / 0.28 : 0;
  const axeAngle = -0.9 + swingAngle * 2.2;
  ctx.save();
  ctx.translate(x + p.facing * 14, y - 4);
  ctx.rotate(p.facing * axeAngle);
  ctx.strokeStyle = '#7a5230';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 10);
  ctx.lineTo(0, -14);
  ctx.stroke();
  ctx.fillStyle = '#b9c2cc';
  ctx.beginPath();
  ctx.moveTo(0, -16);
  ctx.lineTo(p.facing * 12, -8);
  ctx.lineTo(0, -4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // Low-health warning ring.
  if (p.health < 30) {
    ctx.strokeStyle = `rgba(255, 60, 40, ${0.5 + 0.4 * Math.sin(world.time * 6)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y - 4, 30, 0, Math.PI * 2);
    ctx.stroke();
  }
}
