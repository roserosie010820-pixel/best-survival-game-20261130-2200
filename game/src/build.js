// build.js — building and fire-tending: campfire, shelter, trap, torch,
// refuelling with E and cooking with Q.
import { CONFIG } from './config.js';
import { clamp, dist } from './world.js';
import { pushMessage, addFloater, spawnParticles } from './messages.js';
import { gatherSwing } from './gather.js';

export function tryBuild(state, kind) {
  const p = state.player;
  const inv = state.inventory;
  const spot = buildSpot(state);
  if (kind === 'fire') {
    if (inv.wood < CONFIG.campfire.wood || inv.stone < CONFIG.campfire.stone) {
      pushMessage(state, `篝火需要 ${CONFIG.campfire.wood} 木材 + ${CONFIG.campfire.stone} 石头`, 2.5);
      return;
    }
    if (nearestFire(state, spot.x, spot.y, 90)) { pushMessage(state, '这里离已有篝火太近了', 2); return; }
    inv.wood -= CONFIG.campfire.wood;
    inv.stone -= CONFIG.campfire.stone;
    state.fires.push({ x: spot.x, y: spot.y, lit: true, fuel: CONFIG.campfire.startFuel, warned: false });
    state.stats.built += 1;
    pushMessage(state, '篝火搭起来了！夜里待在火光里才暖和', 3.5);
  }
  if (kind === 'shelter') {
    if (inv.wood < CONFIG.shelter.wood || inv.stone < CONFIG.shelter.stone) {
      pushMessage(state, `庇护所需要 ${CONFIG.shelter.wood} 木材 + ${CONFIG.shelter.stone} 石头`, 2.5);
      return;
    }
    if (state.shelters.some((s) => dist(spot.x, spot.y, s.x, s.y) < 90)) {
      pushMessage(state, '这里离已有庇护所太近了', 2);
      return;
    }
    inv.wood -= CONFIG.shelter.wood;
    inv.stone -= CONFIG.shelter.stone;
    state.shelters.push({ x: spot.x, y: spot.y });
    state.stats.built += 1;
    pushMessage(state, '庇护所搭好了，夜里待在里面慢慢回血', 3.5);
  }
  if (kind === 'trap') {
    if (inv.wood < CONFIG.trap.wood || inv.stone < CONFIG.trap.stone) {
      pushMessage(state, `陷阱需要 ${CONFIG.trap.wood} 木材 + ${CONFIG.trap.stone} 石头`, 2.5);
      return;
    }
    if (state.traps.length >= 6) { pushMessage(state, '陷阱最多放 6 个', 2); return; }
    inv.wood -= CONFIG.trap.wood;
    inv.stone -= CONFIG.trap.stone;
    state.traps.push({ x: spot.x, y: spot.y, armed: true });
    state.stats.built += 1;
    pushMessage(state, '陷阱布好了，狼踩上去会受伤', 2.5);
  }
  if (kind === 'torch') {
    if (state.player.torchTimer > 0) { pushMessage(state, '火把还亮着', 2); return; }
    if (inv.wood < CONFIG.torch.wood) { pushMessage(state, '火把需要 1 个木材', 2); return; }
    inv.wood -= CONFIG.torch.wood;
    state.player.torchTimer = CONFIG.torch.burnSeconds;
    pushMessage(state, '火把点亮了，狼不敢靠近火光', 2.5);
  }
}

export function nearestFire(state, x, y, range) {
  let best = null;
  let bestD = range;
  for (const f of state.fires) {
    const d = dist(x, y, f.x, f.y);
    if (d < bestD) { best = f; bestD = d; }
  }
  return best;
}

export function buildSpot(state) {
  // Builds go 60 px ahead of where the camper faces, so the fire never
  // lands on top of them.
  const p = state.player;
  return {
    x: clamp(p.x + Math.cos(p.facing) * 60, 40, CONFIG.world.width - 40),
    y: clamp(p.y + Math.sin(p.facing) * 60, 40, CONFIG.world.height - 40),
  };
}

export function useAction(state) {
  // E by a fire: relight it, or add wood. Cooking moved to Q so a pocket
  // full of berries can never block refuelling.
  const p = state.player;
  const fire = nearestFire(state, p.x, p.y, CONFIG.player.interactRange);
  if (fire) {
    if (!fire.lit) {
      if (state.inventory.wood >= 1) {
        state.inventory.wood -= 1;
        fire.lit = true;
        // Relighting a dead fire buys exactly one wood's burn (30 s), the
        // same as adding wood to a live fire — letting it go out must never
        // be cheaper than tending it.
        fire.fuel = CONFIG.campfire.fuelPerWood;
        fire.warned = false;
        addFloater(state, fire.x, fire.y - 52, '重燃 +30s', '#FFB84D');
        pushMessage(state, '篝火重新点燃了', 2.5);
      } else {
        pushMessage(state, '需要 1 个木材才能点火', 2.5);
      }
      return;
    }
    if (state.inventory.wood >= 1) {
      state.inventory.wood -= 1;
      fire.fuel = Math.min(CONFIG.campfire.maxFuel, fire.fuel + CONFIG.campfire.fuelPerWood);
      fire.warned = false;
      addFloater(state, fire.x, fire.y - 52, '添柴 +30s', '#FFB84D');
      pushMessage(state, '添了柴，火更旺了', 2);
      return;
    }
    pushMessage(state, '没有木材了，先去砍树（按 Q 可烤食）', 2.5);
    return;
  }
  // Away from fire, E gathers.
  gatherSwing(state);
}
export function cookAction(state) {
  const p = state.player;
  const fire = nearestFire(state, p.x, p.y, CONFIG.player.interactRange);
  if (!fire || !fire.lit) {
    pushMessage(state, '要在点燃的篝火旁才能烤食', 2);
    return;
  }
  if (state.inventory.berries >= CONFIG.food.mealBerries) {
    state.inventory.berries -= CONFIG.food.mealBerries;
    state.inventory.meal += 1;
    state.stats.cooked += 1;
    addFloater(state, fire.x, fire.y - 52, '+1 烤浆果', '#FFB84D');
    pushMessage(state, '烤好了 1 份烤浆果', 2.5);
    spawnParticles(state, fire.x, fire.y - 10, 6, '#FFB84D', 60, 40);
  } else {
    pushMessage(state, '烤食需要 2 个浆果', 2);
  }
}

export function eatFood(state, kind) {
  const p = state.player;
  if (kind === 'berry' && state.inventory.berries > 0) {
    state.inventory.berries -= 1;
    p.hunger = Math.min(CONFIG.player.maxHunger, p.hunger + CONFIG.food.berryHunger);
    pushMessage(state, '吃了浆果，恢复了一些体力', 2);
  } else if (kind === 'meal' && state.inventory.meal > 0) {
    state.inventory.meal -= 1;
    p.hunger = Math.min(CONFIG.player.maxHunger, p.hunger + CONFIG.food.mealHunger);
    pushMessage(state, '吃下烤浆果，饱食度大涨', 2);
  }
}

// Builds go 60 px ahead of where the camper faces, so the fire never lands
// on top of them.

