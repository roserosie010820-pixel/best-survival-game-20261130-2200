// shots.js — scripted scenes for the 4 screenshots. Each one builds a fresh
// seeded world, poses it (time of day, inventory, wolves, fire), renders one
// frame and raises window.__shotReady, the same hook the starter uses.
import { CONFIG } from './config.js';
import { createWorld, dist } from './world.js';
import { render } from './render.js';

function nearestNodeOf(state, kind) {
  let best = null;
  let bestD = Infinity;
  for (const n of state.nodes) {
    if (n.kind !== kind || n.hitsLeft <= 0) continue;
    const d = dist(n.x, n.y, CONFIG.world.width / 2, CONFIG.world.height / 2);
    if (d < bestD) { best = n; bestD = d; }
  }
  return best;
}

function placeWolvesAtFireEdge(state, count) {
  const fire = state.fires[0];
  if (!fire) return;
  for (let i = 0; i < count; i += 1) {
    const a = (i / count) * Math.PI * 2 + 0.6;
    const x = fire.x + Math.cos(a) * (CONFIG.campfire.lightRadius + 14);
    const y = fire.y + Math.sin(a) * (CONFIG.campfire.lightRadius + 14);
    state.wolves.push({
      x, y,
      health: CONFIG.wolf.health,
      radius: CONFIG.wolf.radius,
      biteCooldown: 0,
      slowTimer: 0,
      flash: 0,
      facing: Math.atan2(state.player.y - y, state.player.x - x),
    });
  }
}

function stageStart(state) {
  // Day 1 morning: player at the clearing, forest around, full bars.
  state.time = 5;
  state.phaseTime = 5;
  state.messages = [{ text: '天黑之前，搭起篝火活下去。', until: 99 }];
}

function stagePlay(state) {
  // Day 1 midday: mid-swing at the nearest tree, pack already filling up.
  state.time = 40;
  state.phaseTime = 40;
  const tree = nearestNodeOf(state, 'tree');
  if (tree) {
    tree.hitsLeft = 2;
    state.player.x = tree.x;
    state.player.y = tree.y + 62;
    state.player.facing = Math.atan2(tree.y - state.player.y, tree.x - state.player.x);
    state.player.swing = 0.15;
    state.player.axeCooldown = 0.2;
  }
  state.inventory.wood = 6;
  state.inventory.stone = 4;
  state.inventory.berries = 5;
  state.stats.gathered = 15;
  state.messages = [{ text: '砍树获得木材', until: 99 }];
}

function stageNight(state) {
  // Night 2: fire lit, three wolves pacing the edge of the light, red vignette.
  state.time = 170;
  state.phase = 'night';
  state.phaseTime = 20;
  state.day = 2;
  state.night = 2;
  state.player.hunger = 45;
  state.player.health = 78;
  state.inventory.wood = 8;
  state.inventory.stone = 6;
  state.inventory.berries = 4;
  state.inventory.meal = 1;
  state.stats.gathered = 34;
  state.stats.built = 2;
  state.stats.wolvesDefeated = 1;
  state.fires.push({
    x: state.player.x,
    y: state.player.y + 26,
    lit: true,
    fuel: 120,
  });
  state.traps.push({ x: state.player.x + 90, y: state.player.y + 60, armed: true });
  placeWolvesAtFireEdge(state, 3);
  state.messages = [{ text: '夜幕降临，野狼出没！待在火光里', until: 99 }];
}

function stageEnd(state) {
  // Dawn of day 4: victory overlay with the run's totals.
  state.time = 362;
  state.phase = 'day';
  state.phaseTime = 2;
  state.day = 4;
  state.night = 3;
  state.over = 'won';
  state.overReason = '活过了 3 个夜晚';
  state.stats.wolvesDefeated = 5;
  state.stats.gathered = 42;
  state.stats.built = 3;
  state.stats.cooked = 2;
  state.fires.push({
    x: state.player.x,
    y: state.player.y + 26,
    lit: true,
    fuel: 80,
  });
}

const STAGES = { start: stageStart, play: stagePlay, night: stageNight, end: stageEnd };

export function renderShot(canvas, name, seed = 1) {
  const ctx = canvas.getContext('2d');
  const state = createWorld(seed);
  const stage = STAGES[name];
  if (!stage) throw new Error(`unknown shot: ${name}`);
  stage(state);
  render(ctx, state);
  window.__shotReady = true;
  return state;
}
