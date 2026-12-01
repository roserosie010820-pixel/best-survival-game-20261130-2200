// main.js — fixed-step loop and every survival system: clock, hunger, cold,
// gathering, building, cooking, wolves, traps, fire fuel, win / lose.
import { CONFIG } from './config.js';
import { createWorld, clamp, dist, clockOf } from './world.js';
import { createInput } from './input.js';
import { render } from './render.js';

export function pushMessage(state, text, seconds = 3.5) {
  state.messages.push({ text, until: state.time + seconds });
  if (state.messages.length > 3) state.messages.shift();
}

function spawnParticles(state, x, y, count, color, speed = 90, up = 0) {
  for (let i = 0; i < count; i += 1) {
    const a = state.rng.range(0, Math.PI * 2);
    const v = state.rng.range(speed * 0.3, speed);
    state.particles.push({
      x, y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v - up,
      life: state.rng.range(0.3, 0.7),
      maxLife: 0.7,
      color,
      size: state.rng.range(2, 4.5),
    });
  }
}

function nearestNode(state, x, y, range) {
  let best = null;
  let bestD = range;
  for (const n of state.nodes) {
    if (n.hitsLeft <= 0) continue;
    const d = dist(x, y, n.x, n.y);
    if (d < bestD) { best = n; bestD = d; }
  }
  return best;
}

function nearestFire(state, x, y, range) {
  let best = null;
  let bestD = range;
  for (const f of state.fires) {
    const d = dist(x, y, f.x, f.y);
    if (d < bestD) { best = f; bestD = d; }
  }
  return best;
}

function warmAt(state, x, y) {
  for (const f of state.fires) {
    if (f.lit && dist(x, y, f.x, f.y) <= CONFIG.campfire.warmRadius) return true;
  }
  for (const s of state.shelters) {
    if (dist(x, y, s.x, s.y) <= CONFIG.shelter.warmRadius) return true;
  }
  return false;
}

function harvestNode(state, node) {
  const kind = node.kind;
  node.hitsLeft -= 1;
  const gain = CONFIG.nodes.yields[kind];
  if (kind === 'tree') state.inventory.wood += gain;
  if (kind === 'rock') state.inventory.stone += gain;
  if (kind === 'bush') state.inventory.berries += gain;
  state.stats.gathered += gain;
  const colors = { tree: '#7A5230', rock: '#9AA3AD', bush: '#E85D75' };
  spawnParticles(state, node.x, node.y - 20, 8, colors[kind]);
  if (node.hitsLeft <= 0) {
    pushMessage(state, kind === 'tree' ? '这棵树砍光了' : kind === 'rock' ? '这块石头采完了' : '浆果摘光了', 2);
  }
}

function axeSwing(state) {
  const p = state.player;
  p.swing = 0.22;
  p.axeCooldown = CONFIG.player.axeCooldown;
  const reach = CONFIG.player.axeRange;
  // Hit the nearest wolf inside the swing arc first.
  let wolf = null;
  let wolfD = reach;
  for (const w of state.wolves) {
    const d = dist(p.x, p.y, w.x, w.y);
    if (d > wolfD + w.radius) continue;
    const ang = Math.atan2(w.y - p.y, w.x - p.x);
    let diff = Math.abs(ang - p.facing);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (diff < CONFIG.player.axeArc / 2 && d < wolfD + w.radius) { wolf = w; wolfD = d; }
  }
  if (wolf) {
    wolf.health -= CONFIG.player.axeDamage;
    wolf.flash = 0.15;
    const a = Math.atan2(wolf.y - p.y, wolf.x - p.x);
    wolf.x += Math.cos(a) * 26;
    wolf.y += Math.sin(a) * 26;
    spawnParticles(state, wolf.x, wolf.y, 10, '#FFD34D', 140);
    if (!state.reducedMotion) state.shake = 0.25;
    if (wolf.health <= 0) {
      state.wolves = state.wolves.filter((w) => w !== wolf);
      state.stats.wolvesDefeated += 1;
      spawnParticles(state, wolf.x, wolf.y, 16, '#8A94A6', 120);
      pushMessage(state, '击退了一只野狼！', 2);
    }
    return;
  }
  // Otherwise chop the nearest node inside the swing arc.
  let node = null;
  let nodeD = reach;
  for (const n of state.nodes) {
    if (n.hitsLeft <= 0) continue;
    const d = dist(p.x, p.y, n.x, n.y);
    if (d > nodeD) continue;
    const ang = Math.atan2(n.y - p.y, n.x - p.x);
    let diff = Math.abs(ang - p.facing);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (diff < CONFIG.player.axeArc / 2) { node = n; nodeD = d; }
  }
  if (node) harvestNode(state, node);
}

function useAction(state) {
  const p = state.player;
  const node = nearestNode(state, p.x, p.y, CONFIG.player.gatherRange);
  if (node) {
    harvestNode(state, node);
    return;
  }
  const fire = nearestFire(state, p.x, p.y, CONFIG.player.interactRange);
  if (fire) {
    if (!fire.lit) {
      if (state.inventory.wood >= 1) {
        state.inventory.wood -= 1;
        fire.lit = true;
        fire.fuel = CONFIG.campfire.startFuel;
        pushMessage(state, '篝火重新点燃了', 2.5);
      } else {
        pushMessage(state, '需要 1 个木材才能点火', 2.5);
      }
      return;
    }
    if (state.inventory.berries >= CONFIG.food.mealBerries) {
      state.inventory.berries -= CONFIG.food.mealBerries;
      state.inventory.meal += 1;
      state.stats.cooked += 1;
      pushMessage(state, '烤好了 1 份烤浆果', 2.5);
      spawnParticles(state, fire.x, fire.y - 10, 6, '#FFB84D', 60, 40);
      return;
    }
    if (state.inventory.wood >= 1) {
      state.inventory.wood -= 1;
      fire.fuel = Math.min(CONFIG.campfire.maxFuel, fire.fuel + CONFIG.campfire.fuelPerWood);
      pushMessage(state, '添了柴，火更旺了', 2);
      return;
    }
    pushMessage(state, '篝火正旺（2 浆果可烤 1 份食物）', 2.5);
    return;
  }
  // Nothing nearby: E uses the selected slot when it is usable.
  if (state.selectedSlot === 3 && state.inventory.meal > 0) eatFood(state, 'meal');
}

function eatFood(state, kind) {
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

function tryBuild(state, kind) {
  const p = state.player;
  const inv = state.inventory;
  if (kind === 'fire') {
    if (inv.wood < CONFIG.campfire.wood || inv.stone < CONFIG.campfire.stone) {
      pushMessage(state, `篝火需要 ${CONFIG.campfire.wood} 木材 + ${CONFIG.campfire.stone} 石头`, 2.5);
      return;
    }
    if (nearestFire(state, p.x, p.y, 90)) { pushMessage(state, '这里离已有篝火太近了', 2); return; }
    inv.wood -= CONFIG.campfire.wood;
    inv.stone -= CONFIG.campfire.stone;
    state.fires.push({ x: p.x, y: p.y + 26, lit: true, fuel: CONFIG.campfire.startFuel });
    state.stats.built += 1;
    pushMessage(state, '篝火搭起来了！夜里待在火光里才暖和', 3.5);
  }
  if (kind === 'shelter') {
    if (inv.wood < CONFIG.shelter.wood || inv.stone < CONFIG.shelter.stone) {
      pushMessage(state, `庇护所需要 ${CONFIG.shelter.wood} 木材 + ${CONFIG.shelter.stone} 石头`, 2.5);
      return;
    }
    if (state.shelters.some((s) => dist(p.x, p.y, s.x, s.y) < 90)) {
      pushMessage(state, '这里离已有庇护所太近了', 2);
      return;
    }
    inv.wood -= CONFIG.shelter.wood;
    inv.stone -= CONFIG.shelter.stone;
    state.shelters.push({ x: p.x, y: p.y + 30 });
    state.stats.built += 1;
    pushMessage(state, '庇护所搭好了，夜里待在里面不会受冻', 3.5);
  }
  if (kind === 'trap') {
    if (inv.wood < CONFIG.trap.wood || inv.stone < CONFIG.trap.stone) {
      pushMessage(state, `陷阱需要 ${CONFIG.trap.wood} 木材 + ${CONFIG.trap.stone} 石头`, 2.5);
      return;
    }
    if (state.traps.length >= 6) { pushMessage(state, '陷阱最多放 6 个', 2); return; }
    inv.wood -= CONFIG.trap.wood;
    inv.stone -= CONFIG.trap.stone;
    state.traps.push({ x: p.x, y: p.y + 20, armed: true });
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

function spawnNightWolves(state) {
  const count = CONFIG.wolf.perNight[Math.min(state.night, 3) - 1] || 2;
  for (let i = 0; i < count; i += 1) {
    const a = state.rng.range(0, Math.PI * 2);
    const d = CONFIG.wolf.spawnDistance;
    let x = clamp(state.player.x + Math.cos(a) * d, 40, CONFIG.world.width - 40);
    let y = clamp(state.player.y + Math.sin(a) * d, 40, CONFIG.world.height - 40);
    // A spawn clamped by the world edge must never land on the player:
    // near a corner the ring can collapse onto them. Push it back out.
    if (dist(x, y, state.player.x, state.player.y) < 220) {
      const a2 = Math.atan2(y - state.player.y, x - state.player.x);
      x = clamp(state.player.x + Math.cos(a2) * 220, 40, CONFIG.world.width - 40);
      y = clamp(state.player.y + Math.sin(a2) * 220, 40, CONFIG.world.height - 40);
    }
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
  pushMessage(state, `夜幕降临，${count} 只野狼出没！待在火光里`, 4);
}

function stepWolves(state, dt) {
  const p = state.player;
  for (const w of state.wolves) {
    w.biteCooldown = Math.max(0, w.biteCooldown - dt);
    w.slowTimer = Math.max(0, w.slowTimer - dt);
    w.flash = Math.max(0, w.flash - dt);
    const dPlayer = dist(w.x, w.y, p.x, p.y);
    // Wolves fear firelight: if the player stands in a lit fire's glow, the
    // wolf circles the edge of the glow instead of closing in.
    const fire = state.fires.find(
      (f) => f.lit && dist(p.x, p.y, f.x, f.y) <= CONFIG.campfire.warmRadius + 6,
    );
    let tx = p.x;
    let ty = p.y;
    if (fire) {
      const a = Math.atan2(w.y - fire.y, w.x - fire.x) + dt * 0.6;
      tx = fire.x + Math.cos(a) * (CONFIG.campfire.lightRadius + 12);
      ty = fire.y + Math.sin(a) * (CONFIG.campfire.lightRadius + 12);
    } else if (p.torchTimer > 0 && dPlayer < CONFIG.torch.wolfKeepAway + 30) {
      const a = Math.atan2(w.y - p.y, w.x - p.x);
      tx = p.x + Math.cos(a) * (CONFIG.torch.wolfKeepAway + 26);
      ty = p.y + Math.sin(a) * (CONFIG.torch.wolfKeepAway + 26);
    }
    const d = dist(w.x, w.y, tx, ty);
    if (d > 4) {
      const speed = CONFIG.wolf.speed * (w.slowTimer > 0 ? CONFIG.trap.slowFactor : 1);
      w.x += ((tx - w.x) / d) * speed * dt;
      w.y += ((ty - w.y) / d) * speed * dt;
      w.facing = Math.atan2(ty - w.y, tx - w.x);
    }
    // Traps.
    for (const t of state.traps) {
      if (t.armed && dist(w.x, w.y, t.x, t.y) < CONFIG.trap.triggerRadius) {
        t.armed = false;
        w.health -= CONFIG.trap.damage;
        w.slowTimer = CONFIG.trap.slowSeconds;
        spawnParticles(state, t.x, t.y, 10, '#C9A227', 130);
        if (w.health <= 0) {
          state.wolves = state.wolves.filter((x) => x !== w);
          state.stats.wolvesDefeated += 1;
          spawnParticles(state, w.x, w.y, 16, '#8A94A6', 120);
          pushMessage(state, '陷阱逮住了一只野狼！', 2);
        }
      }
    }
    // Bite (a wolf killed by a trap this step must not bite afterwards).
    // A wolf the firelight is holding off never bites: the advertised rule
    // is that the whole glow is safe, not just its centre.
    if (w.health <= 0) continue;
    if (!fire && dist(w.x, w.y, p.x, p.y) < w.radius + CONFIG.player.radius + 4 && w.biteCooldown <= 0) {
      w.biteCooldown = CONFIG.wolf.biteCooldown;
      p.health -= CONFIG.wolf.biteDamage;
      if (!state.reducedMotion) state.shake = 0.4;
      spawnParticles(state, p.x, p.y, 8, '#D64541', 120);
      pushMessage(state, '野狼咬了你一口！', 2);
    }
  }
  // Keep wolves apart so they do not stack on one pixel.
  for (let i = 0; i < state.wolves.length; i += 1) {
    for (let j = i + 1; j < state.wolves.length; j += 1) {
      const a = state.wolves[i];
      const b = state.wolves[j];
      const d = dist(a.x, a.y, b.x, b.y);
      if (d > 0 && d < 34) {
        const push = (34 - d) / 2;
        const nx = (b.x - a.x) / d;
        const ny = (b.y - a.y) / d;
        a.x -= nx * push; a.y -= ny * push;
        b.x += nx * push; b.y += ny * push;
      }
    }
  }
}

function step(state, input, dt) {
  const p = state.player;
  if (input.wasPressed('pause')) state.paused = !state.paused;
  if (state.paused) return;
  if (state.over) return;

  state.time += dt;
  state.phaseTime += dt;
  const dayLen = CONFIG.clock.daySeconds;
  const nightLen = CONFIG.clock.nightSeconds;

  if (state.phase === 'day' && state.phaseTime >= dayLen) {
    state.phase = 'night';
    state.phaseTime = 0;
    state.night += 1;
    spawnNightWolves(state);
  } else if (state.phase === 'night' && state.phaseTime >= nightLen) {
    state.phase = 'day';
    state.phaseTime = 0;
    state.day += 1;
    state.wolves = [];
    if (state.day > CONFIG.clock.daysToWin) {
      state.over = 'won';
      state.overReason = `活过了 ${CONFIG.clock.daysToWin} 个夜晚`;
      return;
    }
    // Dawn: a few dry nodes grow back.
    const dry = state.nodes.filter((n) => n.hitsLeft <= 0);
    for (let i = 0; i < Math.min(CONFIG.nodes.dawnRegrow, dry.length); i += 1) {
      dry[i].hitsLeft = CONFIG.nodes.hits;
    }
    pushMessage(state, `第 ${state.day} 天黎明，森林里又长出了资源`, 3.5);
  }

  // Movement.
  let mx = 0;
  let my = 0;
  if (input.isHeld('up')) my -= 1;
  if (input.isHeld('down')) my += 1;
  if (input.isHeld('left')) mx -= 1;
  if (input.isHeld('right')) mx += 1;
  p.moving = mx !== 0 || my !== 0;
  if (p.moving) {
    const len = Math.hypot(mx, my);
    p.x = clamp(p.x + (mx / len) * CONFIG.player.speed * dt, 24, CONFIG.world.width - 24);
    p.y = clamp(p.y + (my / len) * CONFIG.player.speed * dt, 24, CONFIG.world.height - 24);
    p.facing = Math.atan2(my, mx);
    p.walkPhase += dt * 10;
  }

  // Hunger, starvation, cold.
  p.hunger = Math.max(0, p.hunger - CONFIG.player.hungerDrainPerSecond * dt);
  if (p.hunger <= 0) p.health -= CONFIG.player.starveDamagePerSecond * dt;
  const { isNight } = clockOf(state);
  if (isNight && !warmAt(state, p.x, p.y)) {
    p.health -= CONFIG.player.coldDamagePerSecond * dt;
  }

  // Axe.
  p.axeCooldown = Math.max(0, p.axeCooldown - dt);
  p.swing = Math.max(0, p.swing - dt);
  if (input.wasPressed('axe') && p.axeCooldown <= 0) axeSwing(state);

  // Actions.
  if (input.wasPressed('use')) useAction(state);
  if (input.wasPressed('eat')) {
    if (state.inventory.berries > 0) eatFood(state, 'berry');
    else if (state.inventory.meal > 0) eatFood(state, 'meal');
    else pushMessage(state, '没有可吃的东西，先摘些浆果', 2);
  }
  if (input.wasPressed('buildFire')) tryBuild(state, 'fire');
  if (input.wasPressed('buildShelter')) tryBuild(state, 'shelter');
  if (input.wasPressed('buildTrap')) tryBuild(state, 'trap');
  if (input.wasPressed('torch')) tryBuild(state, 'torch');
  for (let i = 0; i < 8; i += 1) {
    if (input.wasPressed(`slot${i + 1}`)) state.selectedSlot = i;
  }

  // Fire fuel + embers.
  for (const f of state.fires) {
    if (!f.lit) continue;
    f.fuel -= dt;
    if (f.fuel <= 0) {
      f.lit = false;
      f.fuel = 0;
      pushMessage(state, '篝火熄灭了，靠近它按 E 添柴重燃', 3);
    } else if (!state.reducedMotion && state.rng.next() < dt * 6) {
      state.particles.push({
        x: f.x + state.rng.range(-8, 8),
        y: f.y - 12,
        vx: state.rng.range(-6, 6),
        vy: state.rng.range(-55, -25),
        life: state.rng.range(0.4, 0.9),
        maxLife: 0.9,
        color: state.rng.pick(['#FFB84D', '#FF8C1A', '#F2A93B']),
        size: state.rng.range(1.5, 3),
      });
    }
  }
  p.torchTimer = Math.max(0, p.torchTimer - dt);

  stepWolves(state, dt);

  // Particles.
  for (const pt of state.particles) {
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 30 * dt;
    pt.life -= dt;
  }
  state.particles = state.particles.filter((pt) => pt.life > 0);
  state.messages = state.messages.filter((m) => m.until > state.time);
  state.shake = Math.max(0, state.shake - dt);

  if (p.health <= 0) {
    p.health = 0;
    state.over = 'lost';
    state.overReason = isNight ? '在寒夜里倒下了' : '倒在了森林里';
  }
}

// Entry point: wire the canvas, the loop and the shot hook together.
export function startGame(canvas, options = {}) {
  const seed = options.seed ?? 1;
  const ctx = canvas.getContext('2d');
  const input = createInput();
  const reducedMotion =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let state = createWorld(seed);
  state.reducedMotion = reducedMotion;
  // First-time onboarding: one line that teaches the whole first-day loop.
  // (Big-shot audit 6.1b, Jobs: the first 30 s relied on the small hint line.)
  pushMessage(state, 'WASD 移动 · 靠近树按 E 采集 · 5 木 + 3 石按 C 搭篝火', 8);

  function restart() {
    state = createWorld(seed);
    state.reducedMotion = reducedMotion;
    pushMessage(state, 'WASD 移动 · 靠近树按 E 采集 · 5 木 + 3 石按 C 搭篝火', 8);
  }

  let last = performance.now();
  let acc = 0;
  let raf = 0;
  let stopped = false;

  function frame(now) {
    if (stopped) return;
    raf = requestAnimationFrame(frame);
    let elapsed = (now - last) / 1000;
    last = now;
    if (elapsed > CONFIG.maxFrame) elapsed = CONFIG.maxFrame;
    if (document.hidden) { acc = 0; return; }
    if (state.over && input.wasPressed('restart')) restart();
    acc += elapsed;
    while (acc >= CONFIG.step) {
      step(state, input, CONFIG.step);
      input.endStep();
      acc -= CONFIG.step;
    }
    input.endStep();
    render(ctx, state);
  }

  document.addEventListener('visibilitychange', () => {
    last = performance.now();
    acc = 0;
  });

  raf = requestAnimationFrame(frame);
  return {
    get state() { return state; },
    restart,
    stop() { stopped = true; cancelAnimationFrame(raf); input.destroy(); },
  };
}
