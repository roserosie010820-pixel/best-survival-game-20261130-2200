// config.js — Campfire Nights tuning table. Every number the game uses lives here.
export const CONFIG = {
  // Canvas (logical pixels; the page scales it with CSS).
  view: { width: 1280, height: 800 },
  world: { width: 1600, height: 1200 },

  // Clock: one full day is 120 s. Survive 3 nights; dawn of day 4 wins.
  clock: { daySeconds: 75, nightSeconds: 45, daysToWin: 3 },

  player: {
    speed: 220,
    radius: 16,
    maxHealth: 100,
    maxHunger: 100,
    // Hunger drains 100 points over 150 s of play.
    hungerDrainPerSecond: 100 / 150,
    // Starving drains health this fast.
    starveDamagePerSecond: 2,
    // Cold at night, outside any warm radius, drains health this fast.
    coldDamagePerSecond: 3,
    gatherRange: 90,
    axeRange: 78,
    axeArc: 1.9,
    axeCooldown: 0.45,
    axeDamage: 25,
    interactRange: 100,
  },

  // Gathering nodes. Each node survives 3 harvests, then goes dry.
  nodes: {
    counts: { tree: 12, rock: 8, bush: 10 },
    hits: 3,
    yields: { tree: 2, rock: 2, bush: 3 },
    // At each dawn this many dry nodes grow back.
    dawnRegrow: 2,
    minGap: 90,
  },

  food: {
    berryHunger: 25,
    mealHunger: 60,
    // Cooking at a lit campfire: berries -> meals.
    mealBerries: 2,
  },

  campfire: {
    wood: 5,
    stone: 3,
    lightRadius: 150,
    warmRadius: 150,
    // A fire lit any time on day 1 still burns through night 1 (day 75 s +
    // night 45 s = 120 s); fuel management starts mattering from night 2 on.
    startFuel: 150,
    // One wood added at the fire buys this many seconds of burn.
    fuelPerWood: 30,
    maxFuel: 240,
  },

  shelter: {
    wood: 8,
    stone: 2,
    warmRadius: 95,
  },

  trap: {
    wood: 3,
    stone: 1,
    triggerRadius: 30,
    damage: 40,
    slowFactor: 0.5,
    slowSeconds: 2,
  },

  torch: {
    wood: 1,
    lightRadius: 115,
    // Wolves keep at least this far from a lit torch.
    wolfKeepAway: 70,
    burnSeconds: 45,
  },

  wolf: {
    health: 50,
    speed: 135,
    radius: 15,
    biteDamage: 10,
    biteCooldown: 1.0,
    // Wolves per night, night 1..3.
    perNight: [2, 3, 4],
    spawnDistance: 620,
  },

  // Threat vignette: red edge glow when a wolf is this close (or health low).
  vignette: { wolfDistance: 220, lowHealth: 30 },

  // Fixed-step simulation.
  step: 1 / 60,
  maxFrame: 0.25,
};
