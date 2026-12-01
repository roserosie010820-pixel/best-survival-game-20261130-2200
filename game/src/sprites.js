// sprites.js — every hand-drawn sprite: trees, rocks, bushes, fire,
// shelter, trap, wolves, the brute, rabbits, the camper and the HUD icons.
import { CONFIG } from './config.js';
import { fireGlowScale } from './world.js';

export function drawTree(ctx, n, time, decor = false) {
  const sway = Math.sin(time * 1.2 + n.sway) * 2;
  const s = n.size ?? 1;
  // Every tree, rock and bush sits on the ground: a soft shadow that
  // stretches a little with the time of day.
  const shadowLen = 1 + 0.35 * Math.sin(time * 0.05 + 2);
  groundShadow(ctx, n.x + 6 * shadowLen, n.y + 16, 20 * s, 6 * s, 0.22);
  if (!decor && n.hitsLeft <= 0) {
    // A felled tree leaves only a stump and wood chips.
    ctx.fillStyle = '#7A5230';
    ctx.fillRect(n.x - 7 * s, n.y - 6, 14 * s, 10);
    ctx.fillStyle = '#C89B62';
    ctx.beginPath();
    ctx.ellipse(n.x, n.y - 6, 7 * s, 3 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8A5A2B';
    for (const [ox, oy] of [[-14, 6], [12, 8], [4, 10]]) {
      ctx.fillRect(n.x + ox * s, n.y + oy, 6, 3);
    }
    return;
  }
  ctx.save();
  ctx.translate(n.x, n.y);
  ctx.scale(s, s);
  ctx.fillStyle = '#5E3A1E';
  ctx.fillRect(-5, -8, 10, 26);
  if (n.form === 1) {
    // Pine.
    ctx.fillStyle = n.tint || '#2F5D3A';
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.moveTo(-22 + i * 5, -6 - i * 14);
      ctx.lineTo(sway * 0.4, -34 - i * 14);
      ctx.lineTo(22 - i * 5, -6 - i * 14);
      ctx.closePath();
      ctx.fill();
    }
  } else if (n.form === 2) {
    // Bare dead tree.
    ctx.strokeStyle = '#4A3220';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(sway * 0.4, -40);
    ctx.moveTo(0, -22);
    ctx.lineTo(-14, -36);
    ctx.moveTo(0, -26);
    ctx.lineTo(13, -42);
    ctx.stroke();
  } else {
    // Round crown.
    ctx.fillStyle = n.tint || '#2F5D3A';
    ctx.beginPath();
    ctx.arc(sway, -26, 24, 0, Math.PI * 2);
    ctx.arc(-16 + sway, -12, 17, 0, Math.PI * 2);
    ctx.arc(16 + sway, -12, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4C8A4A';
    ctx.beginPath();
    ctx.arc(sway - 6, -32, 12, 0, Math.PI * 2);
    ctx.fill();
  }
  if (!decor && n.hitsLeft < 3 && n.hitsLeft > 0) {
    ctx.strokeStyle = '#E8DCC8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-5, -4);
    ctx.lineTo(2, 8);
    ctx.stroke();
  }
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// One shared panel style for every HUD piece: dark wood-brown fill, pale
// edge, same as the sprites' outline, so HUD and world read as one game.

export function panel(ctx, x, y, w, h, r = 8) {
  ctx.fillStyle = '#2E2010';
  roundRect(ctx, x, y, w, h, r);
  ctx.fill();
  ctx.strokeStyle = 'rgba(245,239,226,0.4)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, r);
  ctx.stroke();
  // Pale inner highlight along the top edge, so the panel reads as wood.
  ctx.strokeStyle = 'rgba(245,239,226,0.18)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + r, y + 3);
  ctx.lineTo(x + w - r, y + 3);
  ctx.stroke();
}

// Small hand-drawn icons, one per slot, in the same brown-outline style.

export function drawIcon(ctx, key, cx, cy, s) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#3A2410';
  if (key === 'wood') {
    ctx.fillStyle = '#8A5A2B';
    ctx.beginPath();
    ctx.ellipse(0, 0, s * 0.55, s * 0.3, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#C89B62';
    ctx.beginPath();
    ctx.ellipse(s * 0.42, -s * 0.16, s * 0.2, s * 0.24, 0.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (key === 'stone') {
    ctx.fillStyle = '#8A94A6';
    ctx.beginPath();
    ctx.moveTo(-s * 0.45, s * 0.3);
    ctx.lineTo(-s * 0.3, -s * 0.35);
    ctx.lineTo(s * 0.2, -s * 0.42);
    ctx.lineTo(s * 0.48, s * 0.05);
    ctx.lineTo(s * 0.25, s * 0.35);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (key === 'berries' || key === 'meal') {
    ctx.fillStyle = key === 'berries' ? '#E85D75' : '#F2A93B';
    for (const [ox, oy] of [[-0.28, 0.1], [0.28, 0.05], [0, -0.28]]) {
      ctx.beginPath();
      ctx.arc(ox * s, oy * s, s * 0.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    if (key === 'meal') {
      ctx.strokeStyle = '#FFD34D';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-s * 0.4, -s * 0.42);
      ctx.quadraticCurveTo(0, -s * 0.6, s * 0.4, -s * 0.42);
      ctx.stroke();
    }
  } else if (key === 'torch') {
    ctx.fillStyle = '#7A5230';
    ctx.fillRect(-s * 0.1, -s * 0.1, s * 0.2, s * 0.55);
    ctx.fillStyle = '#FF8C1A';
    ctx.beginPath();
    ctx.moveTo(-s * 0.28, -s * 0.08);
    ctx.quadraticCurveTo(0, -s * 0.62, s * 0.28, -s * 0.08);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#FFD34D';
    ctx.beginPath();
    ctx.arc(0, -s * 0.14, s * 0.12, 0, Math.PI * 2);
    ctx.fill();
  } else if (key === 'trap') {
    // Same double-jaw clamp as the world trap, small: dark base plate,
    // two gold jaws with teeth.
    ctx.strokeStyle = '#3A2410';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, s * 0.34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#C9A227';
    ctx.lineWidth = 2.5;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.3, side > 0 ? -0.7 : Math.PI - 0.7, side > 0 ? 0.7 : Math.PI + 0.7);
      ctx.stroke();
      for (let i = -1; i <= 1; i += 1) {
        const a = side * 0.7 + i * 0.35 * side;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * s * 0.3, Math.sin(a) * s * 0.3);
        ctx.lineTo(Math.cos(a) * s * 0.44, Math.sin(a) * s * 0.44);
        ctx.stroke();
      }
    }
  } else if (key === 'fire') {
    // A campfire, not a torch: stone ring at the base, no handle.
    ctx.fillStyle = '#7C8288';
    for (const [ox, oy] of [[-0.32, 0.34], [0, 0.38], [0.32, 0.34]]) {
      ctx.beginPath();
      ctx.arc(ox * s, oy * s, s * 0.09, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#FF8C1A';
    ctx.beginPath();
    ctx.moveTo(-s * 0.34, s * 0.3);
    ctx.quadraticCurveTo(-s * 0.2, -s * 0.4, 0, -s * 0.5);
    ctx.quadraticCurveTo(s * 0.2, -s * 0.4, s * 0.34, s * 0.3);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#FFD34D';
    ctx.beginPath();
    ctx.moveTo(-s * 0.16, s * 0.3);
    ctx.quadraticCurveTo(0, -s * 0.16, s * 0.16, s * 0.3);
    ctx.closePath();
    ctx.fill();
  } else if (key === 'shelter') {
    ctx.fillStyle = '#8A6A45';
    ctx.beginPath();
    ctx.moveTo(-s * 0.5, s * 0.35);
    ctx.lineTo(0, -s * 0.42);
    ctx.lineTo(s * 0.5, s * 0.35);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#3A2410';
    ctx.beginPath();
    ctx.moveTo(-s * 0.14, s * 0.35);
    ctx.lineTo(0, -s * 0.1);
    ctx.lineTo(s * 0.14, s * 0.35);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

export function drawHeart(ctx, cx, cy, s, color) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s / 16, s / 16);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, 5);
  ctx.bezierCurveTo(-9, -3, -6, -10, 0, -5);
  ctx.bezierCurveTo(6, -10, 9, -3, 0, 5);
  ctx.fill();
  ctx.restore();
}

export function groundShadow(ctx, x, y, rx, ry, alpha = 0.25) {
  ctx.fillStyle = `rgba(0,0,0,${alpha})`;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

export function drawRock(ctx, n) {
  groundShadow(ctx, n.x + 4, n.y + 10, 20, 5, 0.22);
  if (n.hitsLeft <= 0) {
    // A mined-out rock is a low rubble heap.
    ctx.fillStyle = '#6E7683';
    for (const [ox, oy, r] of [[-10, 4, 7], [2, 2, 9], [12, 5, 6]]) {
      ctx.beginPath();
      ctx.arc(n.x + ox, n.y + oy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }
  ctx.fillStyle = '#8A94A6';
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

export function drawBush(ctx, n) {
  groundShadow(ctx, n.x + 3, n.y + 10, 18, 5, 0.22);
  if (n.hitsLeft <= 0) {
    // A picked bush is bare twigs.
    ctx.strokeStyle = '#5A6B52';
    ctx.lineWidth = 3;
    for (const [x1, y1, x2, y2] of [[-12, 8, -8, -10], [-2, 8, 0, -12], [10, 8, 8, -8]]) {
      ctx.beginPath();
      ctx.moveTo(n.x + x1, n.y + y1);
      ctx.lineTo(n.x + x2, n.y + y2);
      ctx.stroke();
    }
    return;
  }
  ctx.fillStyle = '#3E7A44';
  ctx.beginPath();
  ctx.arc(n.x - 12, n.y, 14, 0, Math.PI * 2);
  ctx.arc(n.x + 10, n.y - 4, 15, 0, Math.PI * 2);
  ctx.arc(n.x, n.y + 6, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#E85D75';
  for (let i = 0; i < 3 + n.hitsLeft; i += 1) {
    const a = (i / 6) * Math.PI * 2 + n.sway;
    ctx.beginPath();
    ctx.arc(n.x + Math.cos(a) * 12, n.y + Math.sin(a) * 8, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawFire(ctx, f, time) {
  groundShadow(ctx, f.x, f.y + 10, 24, 6, 0.25);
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
  const scale = fireGlowScale(f);
  ctx.save();
  ctx.translate(f.x, f.y);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#FF8C1A';
  ctx.beginPath();
  ctx.moveTo(-11, 0);
  ctx.quadraticCurveTo(-6, -30 - flick, 0, -34 - flick);
  ctx.quadraticCurveTo(6, -30 - flick, 11, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#FFD34D';
  ctx.beginPath();
  ctx.moveTo(-6, 0);
  ctx.quadraticCurveTo(-3, -18 - flick, 0, -20 - flick);
  ctx.quadraticCurveTo(3, -18 - flick, 6, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // Fuel ring above the fire: how much burn is left, at a glance.
  const frac = f.fuel / CONFIG.campfire.maxFuel;
  const low = frac < CONFIG.campfire.warnFrac;
  ctx.strokeStyle = 'rgba(10,14,20,0.7)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(f.x, f.y - 52, 13, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = low ? '#FF5A4E' : '#FFB84D';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(f.x, f.y - 52, 13, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2);
  ctx.stroke();
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.strokeStyle = 'rgba(10,14,20,0.85)';
  ctx.lineWidth = 3;
  ctx.strokeText(`${Math.ceil(f.fuel)}s`, f.x, f.y - 52);
  ctx.fillStyle = '#FFE9B0';
  ctx.fillText(`${Math.ceil(f.fuel)}s`, f.x, f.y - 52);
  if (low) {
    ctx.font = 'bold 16px system-ui, sans-serif';
    const warn = '快灭了！按 E 添柴';
    const ww = ctx.measureText(warn).width + 16;
    ctx.fillStyle = 'rgba(10,14,20,0.7)';
    roundRect(ctx, f.x - ww / 2, f.y - 92, ww, 24, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(10,14,20,0.85)';
    ctx.lineWidth = 3;
    ctx.strokeText(warn, f.x, f.y - 80);
    ctx.fillStyle = '#FF5A4E';
    ctx.fillText(warn, f.x, f.y - 80);
  }
}

export function drawShelter(ctx, s) {
  groundShadow(ctx, s.x, s.y + 14, 34, 7, 0.25);
  ctx.fillStyle = '#8A6A45';
  ctx.beginPath();
  ctx.moveTo(s.x - 34, s.y + 12);
  ctx.lineTo(s.x, s.y - 30);
  ctx.lineTo(s.x + 34, s.y + 12);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#3A2410';
  ctx.lineWidth = 2;
  ctx.stroke();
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

// A trap reads as a trap now: a toothed jaw that snaps shut when sprung.

export function drawTrap(ctx, t) {
  groundShadow(ctx, t.x, t.y + 8, 27, 7, 0.22);
  const shut = !t.armed;
  ctx.save();
  ctx.translate(t.x, t.y);
  ctx.scale(1.5, 1.5);
  // Dark base plate outline, gold (or grey, once sprung) jaws.
  ctx.strokeStyle = '#3A2410';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 13, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = t.armed ? '#C9A227' : '#7C8288';
  ctx.lineWidth = 3;
  // Two jaws with teeth.
  const jaw = shut ? 0.15 : 0.7;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(0, 0, 12, side > 0 ? -jaw : Math.PI - jaw, side > 0 ? jaw : Math.PI + jaw);
    ctx.stroke();
    for (let i = -1; i <= 1; i += 1) {
      const a = side * jaw + i * 0.35 * side;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 12, Math.sin(a) * 12);
      ctx.lineTo(Math.cos(a) * 17, Math.sin(a) * 17);
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function drawWolf(ctx, w, time) {
  const bob = Math.sin(time * 8 + w.x) * 2;
  ctx.save();
  ctx.translate(w.x, w.y + bob);
  ctx.scale(1.4, 1.4);
  groundShadow(ctx, 0, 12 - bob, 22, 6, 0.25);
  const flash = w.flash > 0.05;
  // Pale grey coat with a dark back, so the silhouette reads at night.
  ctx.fillStyle = flash ? '#FFFFFF' : '#9AA3AD';
  ctx.beginPath();
  ctx.ellipse(0, 0, 22, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3A2410';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = flash ? '#FFFFFF' : '#5A6270';
  ctx.beginPath();
  ctx.ellipse(-2, -5, 18, 7, 0, Math.PI, Math.PI * 2);
  ctx.fill();
  // Head toward facing.
  const hx = Math.cos(w.facing) * 20;
  const hy = Math.sin(w.facing) * 10;
  ctx.fillStyle = flash ? '#FFFFFF' : '#9AA3AD';
  ctx.beginPath();
  ctx.arc(hx, hy, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3A2410';
  ctx.lineWidth = 2;
  ctx.stroke();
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
  ctx.fillStyle = flash ? '#FFFFFF' : '#3E4450';
  ctx.beginPath();
  ctx.arc(hx + Math.cos(w.facing) * 9, hy + Math.sin(w.facing) * 5, 5, 0, Math.PI * 2);
  ctx.fill();
  // Tail.
  ctx.strokeStyle = flash ? '#FFFFFF' : '#9AA3AD';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-20, -2);
  ctx.quadraticCurveTo(-30, -8, -28, -14);
  ctx.stroke();
  ctx.restore();
  // Eyes are drawn after the night overlay (glow pass) so they stay bright.
  return { x: w.x + Math.cos(w.facing) * 28, y: w.y + bob + Math.sin(w.facing) * 12, facing: w.facing };
}

// The second enemy: a big slow forest brute with a pale stripe and tusks.
// It ignores firelight, so the player must use traps or a torch.

export function drawBrute(ctx, b, time) {
  const bob = Math.sin(time * 4 + b.x) * 1.5;
  ctx.save();
  ctx.translate(b.x, b.y + bob);
  groundShadow(ctx, 0, 18 - bob, 30, 8, 0.3);
  const flash = b.flash > 0.05;
  ctx.fillStyle = flash ? '#FFFFFF' : '#4A3220';
  ctx.beginPath();
  ctx.ellipse(0, 0, 32, 19, 0, 0, Math.PI * 2);
  ctx.fill();
  // Pale back stripe.
  ctx.strokeStyle = flash ? '#FFFFFF' : '#C8B89A';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(-26, -8);
  ctx.quadraticCurveTo(0, -16, 26, -8);
  ctx.stroke();
  const hx = Math.cos(b.facing) * 30;
  const hy = Math.sin(b.facing) * 14;
  ctx.fillStyle = flash ? '#FFFFFF' : '#4A3220';
  ctx.beginPath();
  ctx.arc(hx, hy, 14, 0, Math.PI * 2);
  ctx.fill();
  // Snout + tusks.
  ctx.fillStyle = flash ? '#FFFFFF' : '#2E1F12';
  ctx.beginPath();
  ctx.arc(hx + Math.cos(b.facing) * 12, hy + Math.sin(b.facing) * 7, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#F5EFE2';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(hx + 6, hy + 6);
  ctx.lineTo(hx + 10, hy + 13);
  ctx.stroke();
  ctx.restore();
  return { x: b.x + Math.cos(b.facing) * 37, y: b.y + bob + Math.sin(b.facing) * 17, facing: b.facing, brute: true };
}

export function drawRabbit(ctx, r, time) {
  if (!r.alive) return;
  const hop = Math.abs(Math.sin(r.hop)) * 6;
  ctx.save();
  ctx.translate(r.x, r.y - hop);
  groundShadow(ctx, 0, 8 + hop, 12, 4, 0.2);
  ctx.fillStyle = '#C8B89A';
  ctx.beginPath();
  ctx.ellipse(0, 0, 12, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(Math.cos(r.facing) * 10, -4, 6, 0, Math.PI * 2);
  ctx.fill();
  // Long ears.
  ctx.fillStyle = '#B09A7A';
  ctx.beginPath();
  ctx.ellipse(Math.cos(r.facing) * 8 - 2, -13, 2.5, 7, -0.3, 0, Math.PI * 2);
  ctx.ellipse(Math.cos(r.facing) * 8 + 3, -13, 2.5, 7, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawPlayer(ctx, p, time) {
  const bob = p.moving ? Math.sin(p.walkPhase) * 2 : Math.sin(time * 2) * 1;
  ctx.save();
  ctx.translate(p.x, p.y + bob);
  ctx.scale(1.2, 1.2);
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
  ctx.strokeStyle = '#3A2410';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Head + hood.
  ctx.fillStyle = '#F2C89B';
  ctx.beginPath();
  ctx.arc(0, -12, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3A2410';
  ctx.lineWidth = 2;
  ctx.stroke();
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

// Props the screenshot scenes place: a log pile and a stump, proof of
// gathering that is already in the world.

export function drawProp(ctx, prop) {
  if (prop.kind === 'logs') {
    groundShadow(ctx, prop.x, prop.y + 8, 26, 6, 0.25);
    ctx.fillStyle = '#8A5A2B';
    for (const [ox, oy] of [[-12, 0], [0, -4], [12, 0], [-6, -10], [6, -10]]) {
      ctx.beginPath();
      ctx.ellipse(prop.x + ox, prop.y + oy, 12, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#C89B62';
      ctx.beginPath();
      ctx.ellipse(prop.x + ox + 9, prop.y + oy, 4, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8A5A2B';
    }
  } else if (prop.kind === 'stump') {
    groundShadow(ctx, prop.x, prop.y + 6, 16, 5, 0.25);
    ctx.fillStyle = '#7A5230';
    ctx.fillRect(prop.x - 8, prop.y - 8, 16, 12);
    ctx.fillStyle = '#C89B62';
    ctx.beginPath();
    ctx.ellipse(prop.x, prop.y - 8, 8, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

