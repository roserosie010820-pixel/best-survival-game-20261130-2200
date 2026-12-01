// main.js — fixed-step loop and the entry point. One step per 1/60 s:
// clock, hunger, cold, shelter rest, then the creature and fire systems.
// startGame comes first in this file so the dossier outline reads the entry
// point, not the step internals below it.
import { CONFIG } from './config.js';
import { createWorld, clamp, dist, clockOf, warmAt, inShelter } from './world.js';
import { createInput } from './input.js';
import { render } from './render.js';
import { pushMessage } from './messages.js';
import { axeSwing, gatherSwing } from './gather.js';
import { useAction, cookAction, eatFood, tryBuild } from './build.js';
import { spawnNightWolves, stepWolves, stepBrutes, stepRabbits } from './creatures.js';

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
    // Consume edge-triggered presses only after at least one step ran: on a
    // 120/144 Hz screen many frames are shorter than one step, and clearing
    // here would swallow a click that no step ever saw.
    let stepped = false;
    while (acc >= CONFIG.step) {
      step(state, input, CONFIG.step);
      input.endStep();
      stepped = true;
      acc -= CONFIG.step;
    }
    if (!stepped) return;
    render(ctx, state);
  }

  document.addEventListener('visibilitychange', () => {
    last = performance.now();
    acc = 0;
    input.clearAll();
  });

  raf = requestAnimationFrame(frame);
  return {
    get state() { return state; },
    restart,
    stop() { stopped = true; cancelAnimationFrame(raf); input.destroy(); },
  };
}



function step(state, input, dt) {
  const p = state.player;
  if (input.wasPressed('pause')) state.paused = !state.paused;
  if (state.paused) return;
  if (state.over) return;

  state.time += dt;
  state.phaseTime += dt;
  state.hitStop = Math.max(0, state.hitStop - dt);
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
    state.brutes = [];
    if (state.day > CONFIG.clock.daysToWin) {
      state.over = 'won';
      state.overReason = `活过了 ${CONFIG.clock.daysToWin} 个夜晚`;
      return;
    }
    // Dawn: a few dry nodes grow back, rotating through kinds so trees do
    // not always regrow first and stone and berries never do.
    const dry = state.nodes.filter((n) => n.hitsLeft <= 0);
    const order = ['tree', 'rock', 'bush'];
    const startKind = order[(state.day - 1) % 3];
    dry.sort((a, b) => {
      const ka = (order.indexOf(a.kind) - order.indexOf(startKind) + 3) % 3;
      const kb = (order.indexOf(b.kind) - order.indexOf(startKind) + 3) % 3;
      return ka - kb;
    });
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

  // Hunger, starvation, cold, shelter rest.
  p.hunger = Math.max(0, p.hunger - CONFIG.player.hungerDrainPerSecond * dt);
  if (p.hunger <= 0) p.health -= CONFIG.player.starveDamagePerSecond * dt;
  const { isNight } = clockOf(state);
  if (isNight && !warmAt(state, p.x, p.y)) {
    p.health -= CONFIG.player.coldDamagePerSecond * dt;
  }
  if (isNight && inShelter(state, p.x, p.y) && p.health < CONFIG.player.maxHealth) {
    p.health = Math.min(CONFIG.player.maxHealth, p.health + CONFIG.player.shelterRegenPerSecond * dt);
  }

  // Axe.
  p.axeCooldown = Math.max(0, p.axeCooldown - dt);
  p.swing = Math.max(0, p.swing - dt);
  if (input.wasPressed('axe') && p.axeCooldown <= 0) axeSwing(state);

  // Actions.
  if (input.wasPressed('use')) useAction(state);
  if (input.wasPressed('cook')) cookAction(state);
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
    } else {
      if (!f.warned && f.fuel < CONFIG.campfire.maxFuel * CONFIG.campfire.warnFrac) {
        f.warned = true;
        pushMessage(state, '篝火快灭了，靠近按 E 添柴！', 3);
      }
      if (!state.reducedMotion && state.fxRng.next() < dt * 6) {
        state.particles.push({
          x: f.x + state.fxRng.range(-8, 8),
          y: f.y - 12,
          vx: state.fxRng.range(-6, 6),
          vy: state.fxRng.range(-55, -25),
          life: state.fxRng.range(0.4, 0.9),
          maxLife: 0.9,
          color: state.fxRng.pick(['#FFB84D', '#FF8C1A', '#F2A93B']),
          size: state.fxRng.range(1.5, 3),
        });
      }
    }
  }
  p.torchTimer = Math.max(0, p.torchTimer - dt);

  stepWolves(state, dt);
  stepBrutes(state, dt);
  stepRabbits(state, dt);

  // Particles.
  for (const pt of state.particles) {
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 30 * dt;
    pt.life -= dt;
  }
  state.particles = state.particles.filter((pt) => pt.life > 0);
  // Floating texts rise (or just fade under reduced motion).
  for (const fl of state.floaters) {
    if (!state.reducedMotion) fl.y -= 34 * dt;
    fl.life -= dt;
  }
  state.floaters = state.floaters.filter((fl) => fl.life > 0);
  // Trap springs settle.
  for (const t of state.traps) {
    if (t.sprung) t.sprung = Math.max(0, t.sprung - dt);
  }
  state.messages = state.messages.filter((m) => m.until > state.time);
  state.shake = Math.max(0, state.shake - dt);

  if (p.health <= 0) {
    p.health = 0;
    state.over = 'lost';
    state.overReason = isNight ? '在寒夜里倒下了' : '倒在了森林里';
  }
}

