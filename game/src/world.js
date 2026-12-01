// world.js — world generation and run state. All placement comes from the
// run's seeded RNG, so the same seed builds the same forest every time.
import { CONFIG } from './config.js';
import { makeRng } from './random.js';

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
      nodes.push({ kind, x, y, hitsLeft: CONFIG.nodes.hits, sway: rng.range(0, Math.PI * 2) });
    }
  }
  return nodes;
}

export function createWorld(seed) {
  const rng = makeRng(seed);
  const nodes = [
    ...placeNodes(rng, 'tree', CONFIG.nodes.counts.tree),
    ...placeNodes(rng, 'rock', CONFIG.nodes.counts.rock),
    ...placeNodes(rng, 'bush', CONFIG.nodes.counts.bush),
  ];

  // Decorative ground patches (grass tufts / dirt), seeded like the rest.
  const patches = [];
  for (let i = 0; i < 90; i += 1) {
    patches.push({
      x: rng.range(0, CONFIG.world.width),
      y: rng.range(0, CONFIG.world.height),
      r: rng.range(6, 22),
      tone: rng.pick(['grass', 'grass', 'dirt']),
    });
  }

  return {
    seed,
    rng,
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
    patches,
    fires: [],
    shelters: [],
    traps: [],
    wolves: [],
    particles: [],
    messages: [],
    stats: { gathered: 0, built: 0, wolvesDefeated: 0, cooked: 0 },
    selectedSlot: 0,
    paused: false,
    over: null, // null | 'won' | 'lost'
    overReason: '',
    shake: 0,
    // Set by startGame from matchMedia: ambient motion (sway, flicker, bob,
    // embers, screen shake) freezes; gameplay movement is untouched.
    reducedMotion: false,
  };
}

// Current clock: fraction through the current phase (0..1) and whether it is night.
// The phase field is the truth; phaseTime restarts at each phase change.
export function clockOf(state) {
  const isNight = state.phase === 'night';
  const len = isNight ? CONFIG.clock.nightSeconds : CONFIG.clock.daySeconds;
  return { isNight, frac: state.phaseTime / len, dayLen: CONFIG.clock.daySeconds + CONFIG.clock.nightSeconds };
}
