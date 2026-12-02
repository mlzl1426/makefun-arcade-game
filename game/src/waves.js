// Enemy kinds and wave composition. Waves escalate by budget, not by hand.

export const ARENA = { width: 1280, height: 800, top: 92, margin: 26 };

export const ENEMY_KINDS = {
  dart: {
    label: "DART",
    hitPoints: 1,
    radius: 15,
    speed: 148,
    score: 100,
    color: "#ff4d8d",
    killCause: "RAMMED BY A DART",
  },
  bulwark: {
    label: "BULWARK",
    hitPoints: 6,
    radius: 30,
    speed: 52,
    score: 300,
    color: "#ff9f43",
    killCause: "CRUSHED BY A BULWARK",
  },
  lancer: {
    label: "LANCER",
    hitPoints: 2,
    radius: 16,
    speed: 108,
    score: 250,
    color: "#37d5ff",
    killCause: "PIERCED BY A LANCER LUNGE",
  },
  weaver: {
    label: "WEAVER",
    hitPoints: 3,
    radius: 19,
    speed: 88,
    score: 350,
    color: "#7CFC9B",
    killCause: "SHOT BY A WEAVER ORB",
  },
};

function spawnPointOnEdge(rng) {
  const side = rng.int(0, 3);
  const m = ARENA.margin + 10;
  if (side === 0) return { x: rng.range(m, ARENA.width - m), y: ARENA.top + m };
  if (side === 1) return { x: rng.range(m, ARENA.width - m), y: ARENA.height - m };
  if (side === 2) return { x: m, y: rng.range(ARENA.top + m, ARENA.height - m) };
  return { x: ARENA.width - m, y: rng.range(ARENA.top + m, ARENA.height - m) };
}

export function makeEnemy(kind, rng, wave) {
  const spec = ENEMY_KINDS[kind];
  const spot = spawnPointOnEdge(rng);
  const speedBoost = 1 + Math.min(0.55, (wave - 1) * 0.045);
  return {
    kind,
    x: spot.x,
    y: spot.y,
    vx: 0,
    vy: 0,
    angle: rng.range(0, Math.PI * 2),
    spin: rng.range(-2.4, 2.4),
    radius: spec.radius,
    hitPoints: spec.hitPoints,
    maxHitPoints: spec.hitPoints,
    speed: spec.speed * speedBoost * rng.range(0.9, 1.12),
    score: spec.score,
    color: spec.color,
    label: spec.label,
    killCause: spec.killCause,
    age: 0,
    state: "enter",
    stateTimer: rng.range(0.35, 0.7),
    fireTimer: rng.range(1.2, 2.4),
    wobbleSeed: rng.range(0, Math.PI * 2),
    flash: 0,
    grazed: false,
    lungeX: 0,
    lungeY: 0,
  };
}

export function wavePlan(wave) {
  const storm = wave % 5 === 0;
  const plan = [];
  const darts = 4 + wave * 2 + (storm ? 6 : 0);
  const bulwarks = wave >= 2 ? Math.floor(wave / 2) + (storm ? 2 : 0) : 0;
  const lancers = wave >= 3 ? Math.floor((wave - 1) / 2) + (storm ? 3 : 0) : 0;
  const weavers = wave >= 4 ? Math.floor((wave - 2) / 2) + (storm ? 2 : 0) : 0;
  for (let i = 0; i < darts; i += 1) plan.push("dart");
  for (let i = 0; i < bulwarks; i += 1) plan.push("bulwark");
  for (let i = 0; i < lancers; i += 1) plan.push("lancer");
  for (let i = 0; i < weavers; i += 1) plan.push("weaver");
  return { plan, storm, spawnGap: Math.max(0.32, 0.85 - wave * 0.05) };
}

export function waveClearBonus(wave) {
  return 250 + wave * 150;
}
