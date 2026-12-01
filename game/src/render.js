// render.js — all canvas drawing: forest, day/night light, fire glow, wolves,
// the camper, particles, HUD (bars, clock, 8-slot inventory), vignette.
import { CONFIG } from './config.js';
import { clamp, dist, clockOf } from './world.js';

const SLOT_DEFS = [
  { key: 'wood', name: '木材', desc: '砍树获得。建造篝火、庇护所、陷阱的材料。' },
  { key: 'stone', name: '石头', desc: '采石获得。建造篝火、庇护所、陷阱的材料。' },
  { key: 'berries', name: '浆果', desc: '摘浆果获得。按 F 吃，+25 饱食；篝火旁 2 个可烤 1 份烤浆果。' },
  { key: 'meal', name: '烤浆果', desc: '篝火旁烤制。按 F 吃，+60 饱食。' },
  { key: 'torch', name: '火把', desc: '按 G 点亮（1 木材），亮 45 秒，狼不敢靠近火光。' },
  { key: 'trap', name: '陷阱', desc: '按 T 布设（3 木材 + 1 石头），狼踩中受伤并减速。' },
  { key: 'fire', name: '篝火', desc: '按 C 搭建（5 木材 + 3 石头）。夜里待在火光里才暖和；靠近按 E 可添柴、烤食。' },
  { key: 'shelter', name: '庇护所', desc: '按 V 搭建（8 木材 + 2 石头）。夜里待在里面不会受冻。' },
];

let nightCanvas = null;

function slotValue(state, key) {
  if (key === 'torch') return state.player.torchTimer > 0 ? `亮${Math.ceil(state.player.torchTimer)}s` : '熄灭';
  if (key === 'trap') return `${state.traps.filter((t) => t.armed).length} 已布`;
  if (key === 'fire') {
    const f = state.fires[0];
    return state.fires.length === 0 ? '未搭' : f.lit ? `燃${Math.ceil(f.fuel)}s` : '已熄';
  }
  if (key === 'shelter') return `${state.shelters.length} 已搭`;
  return `${state.inventory[key]}`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawTree(ctx, n, time) {
  const sway = Math.sin(time * 1.2 + n.sway) * 2;
  ctx.fillStyle = '#5E3A1E';
  ctx.fillRect(n.x - 5, n.y - 8, 10, 26);
  ctx.fillStyle = n.hitsLeft > 0 ? '#2F5D3A' : '#6B7A5E';
  ctx.beginPath();
  ctx.arc(n.x + sway, n.y - 26, 24, 0, Math.PI * 2);
  ctx.arc(n.x - 16 + sway, n.y - 12, 17, 0, Math.PI * 2);
  ctx.arc(n.x + 16 + sway, n.y - 12, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4C8A4A';
  ctx.beginPath();
  ctx.arc(n.x + sway - 6, n.y - 32, 12, 0, Math.PI * 2);
  ctx.fill();
  if (n.hitsLeft < 3 && n.hitsLeft > 0) {
    ctx.strokeStyle = '#E8DCC8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(n.x - 5, n.y - 4);
    ctx.lineTo(n.x + 2, n.y + 8);
    ctx.stroke();
  }
  if (n.hitsLeft <= 0) {
    ctx.fillStyle = '#7A5230';
    ctx.fillRect(n.x - 5, n.y - 8, 10, 10);
  }
}

function drawRock(ctx, n) {
  ctx.fillStyle = n.hitsLeft > 0 ? '#8A94A6' : '#6E7683';
  ctx.beginPath();
  ctx.moveTo(n.x - 20, n.y + 8);
  ctx.lineTo(n.x - 12, n.y - 14);
  ctx.lineTo(n.x + 8, n.y - 18);
  ctx.lineTo(n.x + 20, n.y + 2);
  ctx.lineTo(n.x + 10, n.y + 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#AAB2C0';
  ctx.beginPath();
  ctx.moveTo(n.x - 12, n.y - 14);
  ctx.lineTo(n.x + 8, n.y - 18);
  ctx.lineTo(n.x + 2, n.y - 4);
  ctx.closePath();
  ctx.fill();
}

function drawBush(ctx, n) {
  ctx.fillStyle = n.hitsLeft > 0 ? '#3E7A44' : '#5A6B52';
  ctx.beginPath();
  ctx.arc(n.x - 12, n.y, 14, 0, Math.PI * 2);
  ctx.arc(n.x + 10, n.y - 4, 15, 0, Math.PI * 2);
  ctx.arc(n.x, n.y + 6, 13, 0, Math.PI * 2);
  ctx.fill();
  if (n.hitsLeft > 0) {
    ctx.fillStyle = '#E85D75';
    for (let i = 0; i < 3 + n.hitsLeft; i += 1) {
      const a = (i / 6) * Math.PI * 2 + n.sway;
      ctx.beginPath();
      ctx.arc(n.x + Math.cos(a) * 12, n.y + Math.sin(a) * 8, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawFire(ctx, f, time) {
  // Stone ring.
  ctx.fillStyle = '#7C8288';
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(f.x + Math.cos(a) * 20, f.y + Math.sin(a) * 8, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Logs.
  ctx.strokeStyle = '#5E3A1E';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(f.x - 12, f.y + 4);
  ctx.lineTo(f.x + 12, f.y - 4);
  ctx.moveTo(f.x + 12, f.y + 4);
  ctx.lineTo(f.x - 12, f.y - 4);
  ctx.stroke();
  if (!f.lit) return;
  const flick = Math.sin(time * 9 + f.x) * 3 + Math.sin(time * 13) * 2;
  ctx.fillStyle = '#FF8C1A';
  ctx.beginPath();
  ctx.moveTo(f.x - 11, f.y);
  ctx.quadraticCurveTo(f.x - 6, f.y - 30 - flick, f.x, f.y - 34 - flick);
  ctx.quadraticCurveTo(f.x + 6, f.y - 30 - flick, f.x + 11, f.y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#FFD34D';
  ctx.beginPath();
  ctx.moveTo(f.x - 6, f.y);
  ctx.quadraticCurveTo(f.x - 3, f.y - 18 - flick, f.x, f.y - 20 - flick);
  ctx.quadraticCurveTo(f.x + 3, f.y - 18 - flick, f.x + 6, f.y);
  ctx.closePath();
  ctx.fill();
}

function drawShelter(ctx, s) {
  ctx.fillStyle = '#8A6A45';
  ctx.beginPath();
  ctx.moveTo(s.x - 34, s.y + 12);
  ctx.lineTo(s.x, s.y - 30);
  ctx.lineTo(s.x + 34, s.y + 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#5E3A1E';
  ctx.beginPath();
  ctx.moveTo(s.x - 10, s.y + 12);
  ctx.lineTo(s.x, s.y - 8);
  ctx.lineTo(s.x + 10, s.y + 12);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#F2A93B';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(s.x, s.y - 30);
  ctx.lineTo(s.x, s.y + 12);
  ctx.stroke();
}

function drawTrap(ctx, t) {
  ctx.strokeStyle = t.armed ? '#C9A227' : '#7C8288';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(t.x, t.y, 14, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(t.x - 14, t.y);
  ctx.lineTo(t.x + 14, t.y);
  ctx.moveTo(t.x, t.y - 14);
  ctx.lineTo(t.x, t.y + 14);
  ctx.stroke();
}

function drawWolf(ctx, w, time) {
  const bob = Math.sin(time * 8 + w.x) * 2;
  ctx.save();
  ctx.translate(w.x, w.y + bob);
  if (w.flash > 0) ctx.globalAlpha = 0.85;
  ctx.fillStyle = '#5A6270';
  ctx.beginPath();
  ctx.ellipse(0, 0, 22, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  // Head toward facing.
  const hx = Math.cos(w.facing) * 20;
  const hy = Math.sin(w.facing) * 10;
  ctx.beginPath();
  ctx.arc(hx, hy, 10, 0, Math.PI * 2);
  ctx.fill();
  // Ears.
  ctx.beginPath();
  ctx.moveTo(hx - 6, hy - 8);
  ctx.lineTo(hx - 3, hy - 16);
  ctx.lineTo(hx + 1, hy - 8);
  ctx.moveTo(hx + 4, hy - 8);
  ctx.lineTo(hx + 7, hy - 16);
  ctx.lineTo(hx + 10, hy - 7);
  ctx.fill();
  // Snout.
  ctx.fillStyle = '#3E4450';
  ctx.beginPath();
  ctx.arc(hx + Math.cos(w.facing) * 9, hy + Math.sin(w.facing) * 5, 5, 0, Math.PI * 2);
  ctx.fill();
  // Eyes glow at night.
  ctx.fillStyle = '#FF5A4E';
  ctx.beginPath();
  ctx.arc(hx + Math.cos(w.facing) * 3 - 3, hy - 3, 2, 0, Math.PI * 2);
  ctx.arc(hx + Math.cos(w.facing) * 3 + 3, hy - 3, 2, 0, Math.PI * 2);
  ctx.fill();
  // Tail.
  ctx.strokeStyle = '#5A6270';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-20, -2);
  ctx.quadraticCurveTo(-30, -8, -28, -14);
  ctx.stroke();
  ctx.restore();
}

function drawPlayer(ctx, p, time) {
  const bob = p.moving ? Math.sin(p.walkPhase) * 2 : Math.sin(time * 2) * 1;
  ctx.save();
  ctx.translate(p.x, p.y + bob);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(0, 14 - bob, 16, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body (hooded jacket, warm red).
  ctx.fillStyle = '#C94F3D';
  ctx.beginPath();
  ctx.arc(0, 2, 15, 0, Math.PI * 2);
  ctx.fill();
  // Head + hood.
  ctx.fillStyle = '#F2C89B';
  ctx.beginPath();
  ctx.arc(0, -12, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8A4B2A';
  ctx.beginPath();
  ctx.arc(0, -14, 10, Math.PI, Math.PI * 2);
  ctx.fill();
  // Axe swing arc.
  if (p.swing > 0) {
    const prog = 1 - p.swing / 0.22;
    const a0 = p.facing - 1.1 + prog * 2.2;
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 34, a0 - 0.3, a0 + 0.3);
    ctx.stroke();
    ctx.strokeStyle = '#7A5230';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a0) * 16, Math.sin(a0) * 16);
    ctx.lineTo(Math.cos(a0) * 36, Math.sin(a0) * 36);
    ctx.stroke();
  } else {
    // Axe resting on the shoulder.
    ctx.strokeStyle = '#7A5230';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(10, 0);
    ctx.lineTo(20, -16);
    ctx.stroke();
  }
  ctx.restore();
}

export function render(ctx, state) {
  const W = CONFIG.view.width;
  const H = CONFIG.view.height;
  const p = state.player;
  const { isNight, frac } = clockOf(state);
  // Reduced motion: ambient animation (sway, flicker, bob) freezes at time 0;
  // gameplay positions still update every step.
  const animTime = state.reducedMotion ? 0 : state.time;

  // Camera follows the player, clamped to the world.
  const shakeX = state.shake > 0 ? (state.rng.next() - 0.5) * state.shake * 14 : 0;
  const shakeY = state.shake > 0 ? (state.rng.next() - 0.5) * state.shake * 14 : 0;
  const camX = clamp(p.x - W / 2 + shakeX, 0, CONFIG.world.width - W);
  const camY = clamp(p.y - H / 2 + shakeY, 0, CONFIG.world.height - H);
  const toScreen = (x, y) => [x - camX, y - camY];

  ctx.clearRect(0, 0, W, H);

  // ---- Ground ----
  ctx.fillStyle = isNight ? '#1E3324' : '#3E7A44';
  ctx.fillRect(0, 0, W, H);
  for (const patch of state.patches) {
    const [sx, sy] = toScreen(patch.x, patch.y);
    if (sx < -30 || sx > W + 30 || sy < -30 || sy > H + 30) continue;
    ctx.fillStyle = patch.tone === 'grass' ? 'rgba(0,0,0,0.08)' : 'rgba(122,82,48,0.25)';
    ctx.beginPath();
    ctx.arc(sx, sy, patch.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Spawn clearing (packed dirt).
  const [ccx, ccy] = toScreen(CONFIG.world.width / 2, CONFIG.world.height / 2);
  ctx.fillStyle = 'rgba(169,124,80,0.35)';
  ctx.beginPath();
  ctx.ellipse(ccx, ccy, 130, 90, 0, 0, Math.PI * 2);
  ctx.fill();

  // ---- World objects, far to near ----
  const drawables = [];
  for (const n of state.nodes) drawables.push({ y: n.y, draw: () => {
    const [sx, sy] = toScreen(n.x, n.y);
    if (n.kind === 'tree') drawTree(ctx, { ...n, x: sx, y: sy }, animTime);
    if (n.kind === 'rock') drawRock(ctx, { ...n, x: sx, y: sy });
    if (n.kind === 'bush') drawBush(ctx, { ...n, x: sx, y: sy });
  } });
  for (const s of state.shelters) drawables.push({ y: s.y, draw: () => {
    const [sx, sy] = toScreen(s.x, s.y);
    drawShelter(ctx, { x: sx, y: sy });
  } });
  for (const t of state.traps) drawables.push({ y: t.y, draw: () => {
    const [sx, sy] = toScreen(t.x, t.y);
    drawTrap(ctx, { x: sx, y: sy, armed: t.armed });
  } });
  for (const f of state.fires) drawables.push({ y: f.y, draw: () => {
    const [sx, sy] = toScreen(f.x, f.y);
    drawFire(ctx, { ...f, x: sx, y: sy }, animTime);
  } });
  for (const w of state.wolves) drawables.push({ y: w.y, draw: () => {
    const [sx, sy] = toScreen(w.x, w.y);
    drawWolf(ctx, { ...w, x: sx, y: sy }, animTime);
  } });
  drawables.push({ y: p.y, draw: () => {
    const [sx, sy] = toScreen(p.x, p.y);
    drawPlayer(ctx, { ...p, x: sx, y: sy }, animTime);
  } });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.draw();

  // ---- Particles ----
  for (const pt of state.particles) {
    const [sx, sy] = toScreen(pt.x, pt.y);
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(sx, sy, pt.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // ---- Fire glow (additive) ----
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const f of state.fires) {
    if (!f.lit) continue;
    const [sx, sy] = toScreen(f.x, f.y - 10);
    const g = ctx.createRadialGradient(sx, sy, 10, sx, sy, CONFIG.campfire.lightRadius + 40);
    g.addColorStop(0, 'rgba(255,170,60,0.55)');
    g.addColorStop(0.5, 'rgba(255,140,26,0.22)');
    g.addColorStop(1, 'rgba(255,140,26,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, CONFIG.campfire.lightRadius + 40, 0, Math.PI * 2);
    ctx.fill();
  }
  if (p.torchTimer > 0) {
    const [sx, sy] = toScreen(p.x, p.y);
    const g = ctx.createRadialGradient(sx, sy, 8, sx, sy, CONFIG.torch.lightRadius + 30);
    g.addColorStop(0, 'rgba(255,190,90,0.4)');
    g.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, CONFIG.torch.lightRadius + 30, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // ---- Day tint + night darkness ----
  // Day: warm at dawn/dusk, clear at noon. Night: dark blue with light holes.
  let dayAlpha = 0;
  let dayColor = '255,170,60';
  if (!isNight) {
    if (frac < 0.15) { dayAlpha = 0.14 * (1 - frac / 0.15); dayColor = '255,170,60'; }
    else if (frac > 0.85) { dayAlpha = 0.16 * ((frac - 0.85) / 0.15); dayColor = '255,120,40'; }
  }
  if (dayAlpha > 0) {
    ctx.fillStyle = `rgba(${dayColor},${dayAlpha.toFixed(3)})`;
    ctx.fillRect(0, 0, W, H);
  }
  if (isNight) {
    const nightAlpha = 0.62;
    if (!nightCanvas) {
      nightCanvas = document.createElement('canvas');
      nightCanvas.width = W;
      nightCanvas.height = H;
    }
    const nctx = nightCanvas.getContext('2d');
    nctx.clearRect(0, 0, W, H);
    nctx.fillStyle = `rgba(12,18,32,${nightAlpha})`;
    nctx.fillRect(0, 0, W, H);
    nctx.globalCompositeOperation = 'destination-out';
    const hole = (x, y, r, strength) => {
      const g = nctx.createRadialGradient(x, y, 10, x, y, r);
      g.addColorStop(0, `rgba(0,0,0,${strength})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      nctx.fillStyle = g;
      nctx.beginPath();
      nctx.arc(x, y, r, 0, Math.PI * 2);
      nctx.fill();
    };
    // Moonlight: a soft wide hole around the player so the night is readable.
    const [px, py] = toScreen(p.x, p.y);
    hole(px, py, 300, 0.5);
    for (const f of state.fires) {
      if (!f.lit) continue;
      const [sx, sy] = toScreen(f.x, f.y - 10);
      hole(sx, sy, CONFIG.campfire.lightRadius + 50, 1);
    }
    if (p.torchTimer > 0) hole(px, py, CONFIG.torch.lightRadius + 40, 0.95);
    nctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(nightCanvas, 0, 0);
  }

  // ---- Threat vignette (red edges) ----
  let threat = 0;
  for (const w of state.wolves) {
    const d = dist(w.x, w.y, p.x, p.y);
    if (d < CONFIG.vignette.wolfDistance) {
      threat = Math.max(threat, 1 - d / CONFIG.vignette.wolfDistance);
    }
  }
  if (p.health <= CONFIG.vignette.lowHealth) {
    threat = Math.max(threat, 1 - p.health / CONFIG.vignette.lowHealth);
  }
  if (threat > 0) {
    const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.32, W / 2, H / 2, H * 0.75);
    g.addColorStop(0, 'rgba(214,69,65,0)');
    g.addColorStop(1, `rgba(214,69,65,${(0.5 * threat).toFixed(3)})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }

  // ---- HUD ----
  ctx.save();
  // Top-left: health + hunger.
  const bar = (x, y, w, label, fracValue, color) => {
    ctx.fillStyle = 'rgba(10,14,20,0.6)';
    roundRect(ctx, x - 6, y - 6, w + 12, 44, 8);
    ctx.fill();
    ctx.fillStyle = '#F5EFE2';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x, y + 8);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    roundRect(ctx, x + 52, y, w - 52, 16, 4);
    ctx.fill();
    ctx.fillStyle = color;
    roundRect(ctx, x + 52, y, Math.max(0, (w - 52) * fracValue), 16, 4);
    ctx.fill();
  };
  bar(16, 14, 260, '生命', p.health / CONFIG.player.maxHealth, '#D64541');
  bar(16, 64, 260, '饱食', p.hunger / CONFIG.player.maxHunger, '#E67E22');

  // Top-center: day + sun/moon clock.
  ctx.fillStyle = 'rgba(10,14,20,0.6)';
  roundRect(ctx, W / 2 - 130, 10, 260, 52, 10);
  ctx.fill();
  ctx.fillStyle = '#F5EFE2';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`第 ${state.day} 天 · ${isNight ? '夜晚' : '白天'}`, W / 2, 28);
  ctx.strokeStyle = 'rgba(245,239,226,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(W / 2, 56, 14, Math.PI, 0);
  ctx.stroke();
  const ang = Math.PI + frac * Math.PI;
  const ox = W / 2 + Math.cos(ang) * 14;
  const oy = 56 - Math.sin(ang) * 14;
  ctx.fillStyle = isNight ? '#A8C0DC' : '#F2A93B';
  ctx.beginPath();
  ctx.arc(ox, oy, 7, 0, Math.PI * 2);
  ctx.fill();
  if (isNight) {
    ctx.fillStyle = '#0C1220';
    ctx.beginPath();
    ctx.arc(ox + 3, oy - 2, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Top-right: stats.
  ctx.fillStyle = 'rgba(10,14,20,0.6)';
  roundRect(ctx, W - 236, 10, 220, 52, 10);
  ctx.fill();
  ctx.fillStyle = '#F5EFE2';
  ctx.font = '14px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`击退狼 ${state.stats.wolvesDefeated}  ·  采集 ${state.stats.gathered}  ·  建造 ${state.stats.built}`, W - 28, 28);
  ctx.fillText(state.night === 0 ? '第一夜尚未到来' : `已过 ${state.night} 夜 / 共 ${CONFIG.clock.daysToWin} 夜`, W - 28, 48);

  // Messages, center-top.
  ctx.textAlign = 'center';
  let my = 78;
  for (const m of state.messages) {
    ctx.font = 'bold 15px system-ui, sans-serif';
    const w = ctx.measureText(m.text).width + 28;
    ctx.fillStyle = 'rgba(10,14,20,0.65)';
    roundRect(ctx, W / 2 - w / 2, my, w, 30, 8);
    ctx.fill();
    ctx.fillStyle = '#FFE9B0';
    ctx.fillText(m.text, W / 2, my + 16);
    my += 36;
  }

  // Bottom: 8-slot inventory.
  const slotSize = 62;
  const gap = 8;
  const totalW = 8 * slotSize + 7 * gap;
  const startX = (W - totalW) / 2;
  const slotY = H - slotSize - 14;
  for (let i = 0; i < 8; i += 1) {
    const x = startX + i * (slotSize + gap);
    const selected = state.selectedSlot === i;
    ctx.fillStyle = selected ? 'rgba(242,169,59,0.9)' : 'rgba(10,14,20,0.65)';
    roundRect(ctx, x, slotY, slotSize, slotSize, 8);
    ctx.fill();
    ctx.strokeStyle = selected ? '#FFD34D' : 'rgba(245,239,226,0.35)';
    ctx.lineWidth = selected ? 3 : 1.5;
    roundRect(ctx, x, slotY, slotSize, slotSize, 8);
    ctx.stroke();
    const def = SLOT_DEFS[i];
    ctx.fillStyle = '#F5EFE2';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(def.name, x + slotSize / 2, slotY + 16);
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillStyle = selected ? '#1A1206' : '#FFD34D';
    const val = slotValue(state, def.key);
    ctx.fillText(val.length > 8 ? val.slice(0, 8) : val, x + slotSize / 2, slotY + 40);
    ctx.fillStyle = 'rgba(245,239,226,0.55)';
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillText(`${i + 1}`, x + slotSize / 2, slotY + 55);
  }
  // Selected slot description.
  const sel = SLOT_DEFS[state.selectedSlot];
  ctx.fillStyle = 'rgba(10,14,20,0.6)';
  const descW = ctx.measureText(sel.desc).width + 28;
  roundRect(ctx, W / 2 - descW / 2, slotY - 30, descW, 22, 6);
  ctx.fill();
  ctx.fillStyle = '#F5EFE2';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText(sel.desc, W / 2, slotY - 19);

  // Controls hint, top-left under the bars (the bottom row is the inventory).
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(245,239,226,0.75)';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('WASD 移动 · Space 挥斧 · E 采集/互动 · F 进食 · C 篝火 · V 庇护所 · T 陷阱 · G 火把 · P 暂停', 16, 122);

  // Paused overlay.
  if (state.paused) {
    ctx.fillStyle = 'rgba(10,14,20,0.6)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#F5EFE2';
    ctx.font = 'bold 32px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('已暂停', W / 2, H / 2 - 8);
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('按 P 继续', W / 2, H / 2 + 26);
  }

  // End overlay.
  if (state.over) {
    ctx.fillStyle = 'rgba(10,14,20,0.72)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = state.over === 'won' ? '#F2A93B' : '#D64541';
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(state.over === 'won' ? '活下来了！' : '倒下了……', W / 2, H / 2 - 90);
    ctx.fillStyle = '#F5EFE2';
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText(state.overReason, W / 2, H / 2 - 52);
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText(`活过 ${state.night} 夜 · 击退狼 ${state.stats.wolvesDefeated} 只 · 采集 ${state.stats.gathered} · 建造 ${state.stats.built} · 烤食 ${state.stats.cooked}`, W / 2, H / 2 - 16);
    ctx.fillText('按 R 重新开始', W / 2, H / 2 + 26);
  }
  ctx.restore();
}
