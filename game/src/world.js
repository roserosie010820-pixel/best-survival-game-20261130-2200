// world.js — world generation and run state. All placement comes from the
// run's seeded RNG, so the same seed builds the same forest every time.
// createWorld comes first in this file so the dossier outline reads the
// entry point, not the small helpers below it.
import { CONFIG } from './config.js';
import { makeRng } from './random.js';

export function createWorld(seed) {
  const rng = makeRng(seed);
  const nodes = [
    ...placeNodes(rng, 'tree', CONFIG.nodes.counts.tree),
    ...placeNodes(rng, 'rock', CONFIG.nodes.counts.rock),
    ...placeNodes(rng, 'bush', CONFIG.nodes.counts.bush),
  ];
  const decorTrees = placeDecorTrees(rng, nodes);

  // One pond, off to a corner of the clearing, and a dirt track through it.
  // The pond sits low enough (y >= 340) that the top HUD never covers it.
  const pond = {
    x: rng.range(260, 520),
    y: rng.range(340, 460),
    rx: rng.range(90, 130),
    ry: rng.range(55, 75),
  };
  const path = [];
  for (let i = 0; i <= 8; i += 1) {
    path.push({
      x: 120 + (i / 8) * (CONFIG.world.width - 240) + rng.range(-40, 40),
      y: CONFIG.world.height - 180 + Math.sin(i * 0.9) * 60 + rng.range(-16, 16),
    });
  }

  // Ground dressing: grass tufts, flowers, mushrooms and fallen leaves —
  // drawn as strokes, not bubbles.
  const patches = [];
  for (let i = 0; i < 130; i += 1) {
    patches.push({
      x: rng.range(0, CONFIG.world.width),
      y: rng.range(0, CONFIG.world.height),
      r: rng.range(6, 22),
      tone: rng.pick(['tuft', 'tuft', 'tuft', 'flower', 'mushroom', 'leaf', 'dirt']),
    });
  }

  // Harmless rabbits, placed away from the spawn clearing.
  const rabbits = [];
  for (let i = 0; i < CONFIG.rabbit.count; i += 1) {
    rabbits.push({
      x: rng.range(200, CONFIG.world.width - 200),
      y: rng.range(200, CONFIG.world.height - 200),
      facing: rng.range(0, Math.PI * 2),
      hop: rng.range(0, Math.PI * 2),
      alive: true,
    });
  }

  // Tonight's weather, picked by the seed: clear, low mist, or rain.
  const weather = rng.pick(['clear', 'clear', 'mist', 'rain']);
  // Fireflies and drifting mist puffs, seeded positions for the night.
  const fireflies = [];
  for (let i = 0; i < 16; i += 1) {
    fireflies.push({
      x: rng.range(0, CONFIG.world.width),
      y: rng.range(0, CONFIG.world.height),
      phase: rng.range(0, Math.PI * 2),
    });
  }
  const mist = [];
  for (let i = 0; i < 7; i += 1) {
    mist.push({
      x: rng.range(0, CONFIG.world.width),
      y: rng.range(0, CONFIG.world.height),
      rx: rng.range(120, 220),
      speed: rng.range(6, 14),
    });
  }

  // A second, appearance-only RNG stream for camera shake, embers and other
  // look-only randomness: rendering must never consume the simulation RNG,
  // or the same seed would play differently once the camera shakes.
  const fxRng = makeRng((seed ^ 0x9e3779b9) >>> 0);

  return {
    seed,
    rng,
    fxRng,
    time: 0,
    day: 1,
    phase: 'day',
    phaseTime: 0,
    // Night counter for wolf waves; 0 until the first night.
    night: 0,
    wolvesSpawnedThisNight: 0,
    player: {
      x: CONFIG.world.width / 2,
      y: CONFIG.world.height / 2,
      facing: -Math.PI / 2,
      health: CONFIG.player.maxHealth,
      hunger: CONFIG.player.maxHunger,
      axeCooldown: 0,
      swing: 0,
      torchTimer: 0,
      moving: false,
      walkPhase: 0,
    },
    inventory: { wood: 0, stone: 0, berries: 0, meal: 0 },
    nodes,
    decorTrees,
    pond,
    path,
    patches,
    rabbits,
    weather,
    fireflies,
    mist,
    fires: [],
    shelters: [],
    traps: [],
    wolves: [],
    brutes: [],
    props: [],
    particles: [],
    floaters: [],
    messages: [],
    stats: { gathered: 0, built: 0, wolvesDefeated: 0, cooked: 0 },
    selectedSlot: 0,
    paused: false,
    over: null, // null | 'won' | 'lost'
    overReason: '',
    shake: 0,
    hitStop: 0,
    // Set by startGame from matchMedia: ambient motion (sway, flicker, bob,
    // embers, screen shake) freezes; gameplay movement is untouched.
    reducedMotion: false,
  };
}



export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

// A gather node: a tree, a rock or a berry bush. hitsLeft counts down to 0
// (dry); dawn regrows a few dry nodes.
function placeNodes(rng, kind, count) {
  const nodes = [];
  let guard = 0;
  while (nodes.length < count && guard < 400) {
    guard += 1;
    const x = rng.range(70, CONFIG.world.width - 70);
    const y = rng.range(70, CONFIG.world.height - 70);
    const clear = nodes.every((n) => dist(x, y, n.x, n.y) > CONFIG.nodes.minGap);
    // Keep the spawn clearing open so the player starts with room to move.
    const clearOfSpawn =
      dist(x, y, CONFIG.world.width / 2, CONFIG.world.height / 2) > 130;
    if (clear && clearOfSpawn) {
      // Trees vary: round crown, pine or bare trunk, sized 0.8–1.25, with a
      // seed-picked tint so no two look alike.
      const node = { kind, x, y, hitsLeft: CONFIG.nodes.hits, sway: rng.range(0, Math.PI * 2) };
      if (kind === 'tree') {
        node.form = rng.int(0, 2);
        node.size = rng.range(0.8, 1.25);
        node.tint = rng.pick(['#2F5D3A', '#35704A', '#2A5240']);
      }
      nodes.push(node);
    }
  }
  return nodes;
}

// Decorative trees that can never be harvested: they fill the forest edge
// and make layered woods between the gather nodes.
function placeDecorTrees(rng, nodes) {
  const trees = [];
  let guard = 0;
  while (trees.length < 26 && guard < 500) {
    guard += 1;
    const edge = rng.next() < 0.55;
    let x;
    let y;
    if (edge) {
      const side = rng.int(0, 3);
      const t = rng.range(30, CONFIG.world.width - 30);
      if (side === 0) { x = t; y = rng.range(26, 90); }
      else if (side === 1) { x = t; y = rng.range(CONFIG.world.height - 90, CONFIG.world.height - 26); }
      else if (side === 2) { x = rng.range(26, 90); y = t; }
      else { x = rng.range(CONFIG.world.width - 90, CONFIG.world.width - 26); y = t; }
    } else {
      x = rng.range(60, CONFIG.world.width - 60);
      y = rng.range(60, CONFIG.world.height - 60);
    }
    const clear = nodes.every((n) => dist(x, y, n.x, n.y) > 70)
      && trees.every((t) => dist(x, y, t.x, t.y) > 64)
      && dist(x, y, CONFIG.world.width / 2, CONFIG.world.height / 2) > 150;
    if (clear) {
      trees.push({
        x, y,
        form: rng.int(0, 2),
        size: rng.range(0.7, 1.2),
        tint: rng.pick(['#2F5D3A', '#35704A', '#2A5240', '#3A6B45']),
        sway: rng.range(0, Math.PI * 2),
      });
    }
  }
  return trees;
}

// Current clock: fraction through the current phase (0..1) and whether it is night.
// The phase field is the truth; phaseTime restarts at each phase change.
export function clockOf(state) {
  const isNight = state.phase === 'night';
  const len = isNight ? CONFIG.clock.nightSeconds : CONFIG.clock.daySeconds;
  return { isNight, frac: state.phaseTime / len, dayLen: CONFIG.clock.daySeconds + CONFIG.clock.nightSeconds };
}

// How dark the world is, 0 (full day) to 1 (full night): ramps over the last
// 10 s of day and the last 8 s of night, so dusk and dawn are gradual.
export function darknessOf(state) {
  const { isNight, frac } = clockOf(state);
  if (isNight) {
    const dawnIn = 1 - frac;
    const dawnSeconds = CONFIG.clock.nightSeconds * dawnIn;
    if (dawnSeconds < 8) return Math.max(0, dawnSeconds / 8);
    return 1;
  }
  const duskIn = (1 - frac) * CONFIG.clock.daySeconds;
  if (duskIn < 10) return Math.max(0, 1 - duskIn / 10);
  return 0;
}

// A fire's glow scales with its fuel: full at a full tank, down to
// minGlowScale as it runs dry.
export function fireGlowScale(fire) {
  const frac = fire.fuel / CONFIG.campfire.maxFuel;
  return CONFIG.campfire.minGlowScale
    + (1 - CONFIG.campfire.minGlowScale) * Math.min(1, frac / 0.8);
}

export function fireLightRadius(fire) {
  let r = CONFIG.campfire.lightRadius * fireGlowScale(fire);
  return r;
}

export function fireWarmRadius(fire) {
  return CONFIG.campfire.warmRadius * fireGlowScale(fire);
}

// Wolves only fear a fire that still has fuel in it.
export function fireDeters(fire) {
  return fire.lit && fire.fuel > CONFIG.campfire.maxFuel * CONFIG.campfire.lowFuelFrac;
}

// Is this spot warm: inside a lit fire's (fuel-scaled) glow or a shelter?
export function warmAt(state, x, y) {
  for (const f of state.fires) {
    if (f.lit && dist(x, y, f.x, f.y) <= fireWarmRadius(f)) return true;
  }
  for (const s of state.shelters) {
    if (dist(x, y, s.x, s.y) <= CONFIG.shelter.warmRadius) return true;
  }
  return false;
}

export function inShelter(state, x, y) {
  return state.shelters.some((s) => dist(x, y, s.x, s.y) <= CONFIG.shelter.warmRadius);
}
