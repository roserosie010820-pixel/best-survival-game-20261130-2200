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
    // Slow health recovery while resting inside a shelter at night.
    shelterRegenPerSecond: 1.5,
    gatherRange: 90,
    axeRange: 78,
    axeArc: 1.9,
    axeCooldown: 0.45,
    axeDamage: 25,
    interactRange: 100,
  },

  // Gathering nodes. Each node survives 3 harvests, then goes dry.
  // Round 4 (2026-12-01): counts cut 12/8/10 -> 6/5/6 — re-audit 2 #18:
  // the old field held 72 wood / 48 stone / 90 berries against a ~9 wood
  // win line, so "spend one resource to save another" never bit. The new
  // field still holds 36/30/54 (4x the win line), so day-1 fire stays
  // feasible — verified by the sim's feasibility check, not by feel.
  nodes: {
    counts: { tree: 6, rock: 5, bush: 6 },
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
    // Below this fuel fraction the glow shrinks and wolves grow bold. A
    // fire built at the earliest realistic time (about 30 s in, once 5 wood
    // + 3 stone are gathered) still holds the wolves off through night 1:
    // it burns 150 fuel from ~30 s, so it ends night 1 (120 s) at ~60 fuel,
    // above the 48-fuel line. Fuel management bites from night 2 on. The
    // red "almost out" warning shows earlier, at warnFrac.
    lowFuelFrac: 0.2,
    warnFrac: 0.3,
    // Glow scale at zero fuel (the fire never goes fully dark while lit).
    minGlowScale: 0.6,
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

  // The second night creature: a big slow forest brute that firelight does
  // not hold back — only traps and torchlight stop it. Self-invented.
  brute: {
    health: 120,
    speed: 62,
    radius: 26,
    biteDamage: 15,
    biteCooldown: 1.4,
    // One appears from night 2 on.
    firstNight: 2,
  },

  // Harmless daytime animals: rabbits hop around the clearing; an axe hit
  // scares one off and leaves a little food behind.
  rabbit: {
    count: 3,
    hungerGain: 20,
  },

  // Threat vignette: red edge glow when a wolf is this close (or health low).
  vignette: { wolfDistance: 220, lowHealth: 30 },

  // Fixed-step simulation.
  step: 1 / 60,
  maxFrame: 0.25,
};
