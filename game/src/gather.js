// gather.js — the axe: harvesting nodes, fighting wolves and brutes,
// and scaring off rabbits. One swing, one hit, on the 0.45 s cooldown.
import { CONFIG } from './config.js';
import { dist } from './world.js';
import { pushMessage, addFloater, spawnParticles } from './messages.js';

export function axeSwing(state) {
  const p = state.player;
  p.swing = 0.22;
  p.axeCooldown = CONFIG.player.axeCooldown;
  const reach = CONFIG.player.axeRange;
  let target = null;
  let targetD = reach;
  let isBrute = false;
  const consider = (t, brute) => {
    const d = dist(p.x, p.y, t.x, t.y);
    if (d > targetD + t.radius) return;
    const ang = Math.atan2(t.y - p.y, t.x - p.x);
    let diff = Math.abs(ang - p.facing);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (diff < CONFIG.player.axeArc / 2 && d < targetD + t.radius) {
      target = t; targetD = d; isBrute = brute;
    }
  };
  for (const w of state.wolves) consider(w, false);
  for (const b of state.brutes) consider(b, true);
  if (target) {
    const dead = hitTarget(state, target, CONFIG.player.axeDamage, isBrute);
    if (dead) {
      if (isBrute) {
        state.brutes = state.brutes.filter((b) => b !== target);
        addFloater(state, target.x, target.y - 44, '巨獾倒下了！', '#FFD34D');
        pushMessage(state, '击退了一只巨獾！', 2);
      } else {
        state.wolves = state.wolves.filter((w) => w !== target);
        state.stats.wolvesDefeated += 1;
        addFloater(state, target.x, target.y - 44, '击退！', '#FFD34D');
        spawnParticles(state, target.x, target.y, 16, '#8A94A6', 120);
        pushMessage(state, '击退了一只野狼！', 2);
      }
    }
    return;
  }
  // No enemy in range: a swing can still scare off a nearby rabbit.
  for (const r of state.rabbits) {
    if (!r.alive) continue;
    const d = dist(p.x, p.y, r.x, r.y);
    if (d < reach + 10) {
      r.alive = false;
      p.hunger = Math.min(CONFIG.player.maxHunger, p.hunger + CONFIG.rabbit.hungerGain);
      addFloater(state, r.x, r.y - 20, `+${CONFIG.rabbit.hungerGain} 饱食`, '#9BE08A');
      pushMessage(state, '逮到一只野兔，饱食度恢复了', 2);
      return;
    }
  }
}

export function nearestNode(state, x, y, range) {
  let best = null;
  let bestD = range;
  for (const n of state.nodes) {
    if (n.hitsLeft <= 0) continue;
    const d = dist(x, y, n.x, n.y);
    if (d < bestD) { best = n; bestD = d; }
  }
  return best;
}

export const GAIN_TEXT = { tree: '+2 木', rock: '+2 石', bush: '+3 莓' };

export function harvestNode(state, node) {
  const kind = node.kind;
  node.hitsLeft -= 1;
  const gain = CONFIG.nodes.yields[kind];
  if (kind === 'tree') state.inventory.wood += gain;
  if (kind === 'rock') state.inventory.stone += gain;
  if (kind === 'bush') state.inventory.berries += gain;
  state.stats.gathered += gain;
  const colors = { tree: '#7A5230', rock: '#9AA3AD', bush: '#E85D75' };
  spawnParticles(state, node.x, node.y - 20, 8, colors[kind]);
  addFloater(state, node.x, node.y - 44, GAIN_TEXT[kind], '#FFE9B0');
  if (node.hitsLeft <= 0) {
    pushMessage(state, kind === 'tree' ? '这棵树砍光了' : kind === 'rock' ? '这块石头采完了' : '浆果摘光了', 2);
  }
}

// E gathers: turn to the nearest node and swing the axe at it. One swing
// costs 0.45 s, so a 3-hit tree takes about 1.5 s to clear.

export function gatherSwing(state) {
  const p = state.player;
  if (p.axeCooldown > 0) return;
  const node = nearestNode(state, p.x, p.y, CONFIG.player.gatherRange);
  if (!node) return;
  p.facing = Math.atan2(node.y - p.y, node.x - p.x);
  p.swing = 0.22;
  p.axeCooldown = CONFIG.player.axeCooldown;
  harvestNode(state, node);
}

export function hitTarget(state, target, damage, isBrute) {
  const p = state.player;
  target.health -= damage;
  target.flash = 0.12;
  const a = Math.atan2(target.y - p.y, target.x - p.x);
  const knock = isBrute ? 12 : 26;
  target.x += Math.cos(a) * knock;
  target.y += Math.sin(a) * knock;
  spawnParticles(state, target.x, target.y, 10, '#FFD34D', 140);
  addFloater(state, target.x, target.y - 30, `-${damage}`, '#FFFFFF');
  if (!state.reducedMotion) state.shake = 0.25;
  state.hitStop = 0.06;
  return target.health <= 0;
}

