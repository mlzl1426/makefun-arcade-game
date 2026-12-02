// Game state and simulation: movement, enemies, grazing, scoring, waves.

import { makeRng, clamp, distanceBetween, angleBetween } from "./rng.js";
import { ARENA, makeEnemy, wavePlan, waveClearBonus } from "./waves.js";
import {
  playShoot,
  playEnemyDown,
  playGrazeTick,
  playDash,
  playPlayerHit,
  playCorePickup,
  playWaveHorn,
  playGameOver,
} from "./audio.js";

const PLAYER_RADIUS = 14;
const PLAYER_SPEED = 330;
const BULLET_SPEED = 760;
const FIRE_INTERVAL = 0.14;
const DASH_SECONDS = 0.17;
const DASH_COOLDOWN = 0.85;
const GRAZE_BAND = 34;
const EXTRA_LIFE_EVERY = 12000;

export function createWorld(seed) {
  const rng = makeRng(seed);
  return {
    rng,
    mode: "title",
    time: 0,
    score: 0,
    best: 0,
    lives: 3,
    wave: 1,
    kills: 0,
    grazes: 0,
    coresCollected: 0,
    chain: 0,
    chainTimer: 0,
    multiplier: 1,
    nextExtraLifeAt: EXTRA_LIFE_EVERY,
    lastKillCause: "",
    player: freshPlayer(),
    bullets: [],
    orbs: [],
    enemies: [],
    cores: [],
    particles: [],
    floaters: [],
    spawnQueue: [],
    spawnTimer: 0,
    spawnGap: 0.7,
    intermission: 0,
    banner: { title: "", sub: "", timer: 0 },
    shake: 0,
    hurtFlash: 0,
    autopilot: false,
    autoTimer: 0,
    stars: makeStars(rng),
  };
}

function freshPlayer() {
  return {
    x: ARENA.width / 2,
    y: ARENA.height / 2 + 60,
    vx: 0,
    vy: 0,
    angle: -Math.PI / 2,
    radius: PLAYER_RADIUS,
    alive: true,
    respawnTimer: 0,
    shieldTimer: 0,
    dashTimer: 0,
    dashCooldown: 0,
    dashDirX: 0,
    dashDirY: -1,
    fireTimer: 0,
    trailTimer: 0,
  };
}

function makeStars(rng) {
  const stars = [];
  for (let i = 0; i < 130; i += 1) {
    stars.push({
      x: rng.range(0, ARENA.width),
      y: rng.range(ARENA.top, ARENA.height),
      size: rng.range(0.8, 2.4),
      twinkle: rng.range(0, Math.PI * 2),
    });
  }
  return stars;
}

export function startRun(state) {
  state.mode = "playing";
  state.time = 0;
  state.score = 0;
  state.lives = 3;
  state.wave = 1;
  state.kills = 0;
  state.grazes = 0;
  state.coresCollected = 0;
  state.chain = 0;
  state.chainTimer = 0;
  state.multiplier = 1;
  state.nextExtraLifeAt = EXTRA_LIFE_EVERY;
  state.lastKillCause = "";
  state.player = freshPlayer();
  state.bullets = [];
  state.orbs = [];
  state.enemies = [];
  state.cores = [];
  state.particles = [];
  state.floaters = [];
  state.shake = 0;
  state.hurtFlash = 0;
  beginWave(state, 1);
}

function beginWave(state, wave) {
  state.wave = wave;
  const { plan, storm, spawnGap } = wavePlan(wave);
  const queue = plan.slice();
  for (let i = queue.length - 1; i > 0; i -= 1) {
    const j = Math.floor(state.rng.nextFloat() * (i + 1));
    const tmp = queue[i];
    queue[i] = queue[j];
    queue[j] = tmp;
  }
  state.spawnQueue = queue;
  state.spawnGap = spawnGap;
  state.spawnTimer = 0.4;
  state.intermission = 0;
  state.banner = {
    title: storm ? "PRISM STORM" : "WAVE " + wave,
    sub: storm ? "SURVIVE THE DENSE FIELD" : waveHint(wave),
    timer: 2.1,
  };
  playWaveHorn();
}

function waveHint(wave) {
  if (wave === 1) return "GRAZE CLOSE CALLS TO RAISE THE MULTIPLIER";
  if (wave === 2) return "BULWARKS SPLIT INTO DARTS";
  if (wave === 3) return "LANCERS FLASH BEFORE THEY LUNGE";
  if (wave === 4) return "WEAVERS ORBIT AND SPIT ORBS";
  return "DASH THROUGH DANGER FOR BONUS CHAIN";
}

function addFloater(state, x, y, text, color, size) {
  state.floaters.push({ x, y, text, color, size: size || 20, life: 0.9, maxLife: 0.9 });
  if (state.floaters.length > 40) state.floaters.shift();
}

function burst(state, x, y, color, count, speed) {
  for (let i = 0; i < count; i += 1) {
    const angle = state.rng.range(0, Math.PI * 2);
    const velocity = state.rng.range(speed * 0.25, speed);
    state.particles.push({
      x,
      y,
      vx: Math.cos(angle) * velocity,
      vy: Math.sin(angle) * velocity,
      life: state.rng.range(0.3, 0.8),
      maxLife: 0.8,
      color,
      size: state.rng.range(2, 5),
    });
  }
  if (state.particles.length > 500) {
    state.particles.splice(0, state.particles.length - 500);
  }
}

function awardScore(state, base, x, y, label) {
  const points = Math.round(base * state.multiplier);
  state.score += points;
  addFloater(state, x, y, (label ? label + " " : "") + "+" + points, "#ffd166", 20);
  if (state.score >= state.nextExtraLifeAt) {
    state.nextExtraLifeAt += EXTRA_LIFE_EVERY;
    state.lives = Math.min(5, state.lives + 1);
    addFloater(state, state.player.x, state.player.y - 40, "EXTRA LIFE", "#7CFC9B", 26);
    playCorePickup();
  }
}

function registerGraze(state, x, y, dashBonus) {
  state.chain += dashBonus ? 2 : 1;
  state.grazes += 1;
  state.chainTimer = 2.3;
  state.multiplier = Math.min(8, 1 + Math.floor(state.chain / 5));
  playGrazeTick(state.chain);
  burst(state, x, y, "#aef3ff", dashBonus ? 8 : 4, 140);
  if (dashBonus) {
    awardScore(state, 25, x, y - 14, "DASH GRAZE");
  }
}

function spawnEnemy(state, kind) {
  const enemy = makeEnemy(kind, state.rng, state.wave);
  const player = state.player;
  if (distanceBetween(enemy.x, enemy.y, player.x, player.y) < 190) {
    enemy.x = ARENA.width - enemy.x;
    enemy.y = clamp(enemy.y, ARENA.top + 40, ARENA.height - 40);
  }
  state.enemies.push(enemy);
  burst(state, enemy.x, enemy.y, enemy.color, 6, 110);
}

function dropCores(state, enemy) {
  const count = enemy.kind === "bulwark" ? 2 : state.rng.chance(0.38) ? 1 : 0;
  for (let i = 0; i < count; i += 1) {
    state.cores.push({
      x: enemy.x + state.rng.range(-14, 14),
      y: enemy.y + state.rng.range(-14, 14),
      vx: state.rng.range(-50, 50),
      vy: state.rng.range(-50, 50),
      radius: 9,
      life: 9,
      spin: state.rng.range(0, Math.PI * 2),
    });
  }
}

function killEnemy(state, enemy) {
  state.kills += 1;
  awardScore(state, enemy.score, enemy.x, enemy.y - 10, enemy.label);
  burst(state, enemy.x, enemy.y, enemy.color, 18, 260);
  burst(state, enemy.x, enemy.y, "#ffffff", 5, 170);
  state.shake = Math.min(9, state.shake + 2.2);
  playEnemyDown();
  dropCores(state, enemy);
  if (enemy.kind === "bulwark") {
    for (let i = 0; i < 2; i += 1) {
      const dart = makeEnemy("dart", state.rng, state.wave);
      dart.x = enemy.x + (i === 0 ? -20 : 20);
      dart.y = enemy.y + state.rng.range(-10, 10);
      dart.stateTimer = 0.25;
      state.enemies.push(dart);
    }
  }
}

function hurtPlayer(state, cause) {
  const player = state.player;
  if (!player.alive || player.shieldTimer > 0 || player.dashTimer > 0) return;
  state.lastKillCause = cause;
  state.lives -= 1;
  state.chain = 0;
  state.multiplier = 1;
  state.chainTimer = 0;
  state.hurtFlash = 0.45;
  state.shake = 14;
  burst(state, player.x, player.y, "#ffd166", 30, 340);
  burst(state, player.x, player.y, "#ff4d8d", 18, 240);
  playPlayerHit();
  if (state.lives <= 0) {
    player.alive = false;
    state.mode = "over";
    if (state.score > state.best) state.best = state.score;
    playGameOver();
    return;
  }
  player.alive = false;
  player.respawnTimer = 1.0;
  state.orbs = state.orbs.filter(
    (orb) => distanceBetween(orb.x, orb.y, player.x, player.y) > 220
  );
}

function respawnPlayer(state) {
  const player = state.player;
  player.x = ARENA.width / 2;
  player.y = ARENA.height / 2 + 60;
  player.vx = 0;
  player.vy = 0;
  player.alive = true;
  player.shieldTimer = 2.2;
  player.dashCooldown = 0;
  burst(state, player.x, player.y, "#aef3ff", 16, 180);
}

function updatePlayer(state, input, dt) {
  const player = state.player;
  if (!player.alive) {
    player.respawnTimer -= dt;
    if (player.respawnTimer <= 0 && state.mode === "playing") respawnPlayer(state);
    return;
  }
  player.shieldTimer = Math.max(0, player.shieldTimer - dt);
  player.dashCooldown = Math.max(0, player.dashCooldown - dt);
  player.fireTimer = Math.max(0, player.fireTimer - dt);
  player.angle = angleBetween(player.x, player.y, input.aimX, input.aimY);

  if (input.dashHeld && player.dashCooldown <= 0 && player.dashTimer <= 0) {
    const moving = Math.hypot(input.moveX, input.moveY) > 0.1;
    player.dashDirX = moving ? input.moveX : Math.cos(player.angle);
    player.dashDirY = moving ? input.moveY : Math.sin(player.angle);
    player.dashTimer = DASH_SECONDS;
    player.dashCooldown = DASH_COOLDOWN;
    playDash();
    burst(state, player.x, player.y, "#aef3ff", 10, 160);
  }

  if (player.dashTimer > 0) {
    player.dashTimer -= dt;
    player.vx = player.dashDirX * 880;
    player.vy = player.dashDirY * 880;
  } else {
    player.vx = input.moveX * PLAYER_SPEED;
    player.vy = input.moveY * PLAYER_SPEED;
  }
  player.x = clamp(player.x + player.vx * dt, ARENA.margin, ARENA.width - ARENA.margin);
  player.y = clamp(
    player.y + player.vy * dt,
    ARENA.top + ARENA.margin - 12,
    ARENA.height - ARENA.margin
  );

  player.trailTimer -= dt;
  if (player.trailTimer <= 0) {
    player.trailTimer = player.dashTimer > 0 ? 0.016 : 0.05;
    state.particles.push({
      x: player.x - Math.cos(player.angle) * 14,
      y: player.y - Math.sin(player.angle) * 14,
      vx: -player.vx * 0.12,
      vy: -player.vy * 0.12,
      life: 0.3,
      maxLife: 0.3,
      color: player.dashTimer > 0 ? "#aef3ff" : "#3f7fbf",
      size: player.dashTimer > 0 ? 5 : 3,
    });
  }

  if (input.firing && player.fireTimer <= 0) {
    player.fireTimer = FIRE_INTERVAL;
    const spread = state.rng.range(-0.022, 0.022);
    const angle = player.angle + spread;
    state.bullets.push({
      x: player.x + Math.cos(player.angle) * 18,
      y: player.y + Math.sin(player.angle) * 18,
      vx: Math.cos(angle) * BULLET_SPEED,
      vy: Math.sin(angle) * BULLET_SPEED,
      radius: 4,
      life: 1.4,
    });
    playShoot();
  }
}

function steerToward(enemy, targetX, targetY, speed, dt, turnRate) {
  const wanted = angleBetween(enemy.x, enemy.y, targetX, targetY);
  let diff = (wanted - enemy.angle) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  enemy.angle += clamp(diff, -turnRate * dt, turnRate * dt);
  enemy.vx = Math.cos(enemy.angle) * speed;
  enemy.vy = Math.sin(enemy.angle) * speed;
}

function updateEnemy(state, enemy, dt) {
  const player = state.player;
  enemy.age += dt;
  enemy.flash = Math.max(0, enemy.flash - dt * 6);
  enemy.grazeCooldown = Math.max(0, (enemy.grazeCooldown || 0) - dt);

  if (enemy.state === "enter") {
    enemy.stateTimer -= dt;
    steerToward(enemy, player.x, player.y, enemy.speed * 0.5, dt, 3);
    if (enemy.stateTimer <= 0) enemy.state = "hunt";
  } else if (enemy.kind === "dart") {
    const wobble = Math.sin(enemy.age * 5 + enemy.wobbleSeed) * 0.55;
    const wanted = angleBetween(enemy.x, enemy.y, player.x, player.y) + wobble;
    enemy.angle = wanted;
    enemy.vx = Math.cos(wanted) * enemy.speed;
    enemy.vy = Math.sin(wanted) * enemy.speed;
  } else if (enemy.kind === "bulwark") {
    steerToward(enemy, player.x, player.y, enemy.speed, dt, 1.1);
    enemy.spin += dt * 0.7;
  } else if (enemy.kind === "lancer") {
    updateLancer(state, enemy, dt);
  } else if (enemy.kind === "weaver") {
    updateWeaver(state, enemy, dt);
  }

  enemy.x = clamp(enemy.x + enemy.vx * dt, ARENA.margin - 6, ARENA.width - ARENA.margin + 6);
  enemy.y = clamp(enemy.y + enemy.vy * dt, ARENA.top + 8, ARENA.height - ARENA.margin + 6);
}

function updateLancer(state, enemy, dt) {
  const player = state.player;
  enemy.stateTimer -= dt;
  if (enemy.state === "hunt") {
    const dist = distanceBetween(enemy.x, enemy.y, player.x, player.y);
    const toPlayer = angleBetween(enemy.x, enemy.y, player.x, player.y);
    const strafe = toPlayer + Math.PI / 2;
    const radial = dist > 320 ? 1 : dist < 240 ? -0.7 : 0.15;
    enemy.vx = (Math.cos(toPlayer) * radial + Math.cos(strafe) * 0.8) * enemy.speed;
    enemy.vy = (Math.sin(toPlayer) * radial + Math.sin(strafe) * 0.8) * enemy.speed;
    enemy.angle = toPlayer;
    if (enemy.stateTimer <= 0 && dist < 430) {
      enemy.state = "telegraph";
      enemy.stateTimer = 0.55;
    } else if (enemy.stateTimer <= 0) {
      enemy.stateTimer = 0.4;
    }
  } else if (enemy.state === "telegraph") {
    enemy.angle = angleBetween(enemy.x, enemy.y, player.x, player.y);
    enemy.vx *= 0.86;
    enemy.vy *= 0.86;
    if (enemy.stateTimer <= 0) {
      enemy.state = "lunge";
      enemy.stateTimer = 0.42;
      enemy.lungeX = Math.cos(enemy.angle) * 660;
      enemy.lungeY = Math.sin(enemy.angle) * 660;
      burst(state, enemy.x, enemy.y, "#37d5ff", 6, 120);
    }
  } else if (enemy.state === "lunge") {
    enemy.vx = enemy.lungeX;
    enemy.vy = enemy.lungeY;
    if (enemy.stateTimer <= 0) {
      enemy.state = "recover";
      enemy.stateTimer = 0.85;
    }
  } else if (enemy.state === "recover") {
    enemy.vx *= 0.9;
    enemy.vy *= 0.9;
    if (enemy.stateTimer <= 0) {
      enemy.state = "hunt";
      enemy.stateTimer = state.rng.range(1.4, 2.2);
    }
  }
}

function updateWeaver(state, enemy, dt) {
  const player = state.player;
  const dist = distanceBetween(enemy.x, enemy.y, player.x, player.y);
  const toPlayer = angleBetween(enemy.x, enemy.y, player.x, player.y);
  const orbit = toPlayer + Math.PI / 2;
  const radial = dist > 330 ? 0.75 : dist < 250 ? -0.6 : 0;
  enemy.vx = (Math.cos(orbit) + Math.cos(toPlayer) * radial) * enemy.speed;
  enemy.vy = (Math.sin(orbit) + Math.sin(toPlayer) * radial) * enemy.speed;
  enemy.angle += dt * 2.2;
  enemy.fireTimer -= dt;
  if (enemy.fireTimer <= 0 && player.alive) {
    enemy.fireTimer = state.rng.range(1.9, 2.6);
    const lead = 0.35;
    const aim = angleBetween(
      enemy.x,
      enemy.y,
      player.x + player.vx * lead,
      player.y + player.vy * lead
    );
    state.orbs.push({
      x: enemy.x,
      y: enemy.y,
      vx: Math.cos(aim) * 215,
      vy: Math.sin(aim) * 215,
      radius: 7,
      life: 6,
      grazeCooldown: 0,
    });
    burst(state, enemy.x, enemy.y, "#7CFC9B", 4, 90);
  }
}

function updateProjectiles(state, dt) {
  for (const bullet of state.bullets) {
    bullet.x += bullet.vx * dt;
    bullet.y += bullet.vy * dt;
    bullet.life -= dt;
  }
  state.bullets = state.bullets.filter(
    (b) => b.life > 0 && b.x > -20 && b.x < ARENA.width + 20 && b.y > ARENA.top - 30 && b.y < ARENA.height + 20
  );
  for (const orb of state.orbs) {
    orb.x += orb.vx * dt;
    orb.y += orb.vy * dt;
    orb.life -= dt;
    orb.grazeCooldown = Math.max(0, (orb.grazeCooldown || 0) - dt);
  }
  state.orbs = state.orbs.filter(
    (o) => o.life > 0 && o.x > -20 && o.x < ARENA.width + 20 && o.y > ARENA.top - 30 && o.y < ARENA.height + 20
  );
}

function updateCores(state, dt) {
  const player = state.player;
  for (const core of state.cores) {
    core.life -= dt;
    core.spin += dt * 4;
    const dist = distanceBetween(core.x, core.y, player.x, player.y);
    if (player.alive && dist < 150) {
      const pull = angleBetween(core.x, core.y, player.x, player.y);
      core.vx += Math.cos(pull) * 900 * dt;
      core.vy += Math.sin(pull) * 900 * dt;
    }
    core.vx *= 0.96;
    core.vy *= 0.96;
    core.x += core.vx * dt;
    core.y += core.vy * dt;
    if (player.alive && dist < player.radius + core.radius + 6) {
      core.life = 0;
      state.coresCollected += 1;
      player.dashCooldown = Math.max(0, player.dashCooldown - 0.4);
      awardScore(state, 50, core.x, core.y - 8, "CORE");
      playCorePickup();
      burst(state, core.x, core.y, "#ffd166", 8, 150);
    }
  }
  state.cores = state.cores.filter((c) => c.life > 0);
}

function checkCollisions(state) {
  const player = state.player;
  const survivingBullets = [];
  for (const bullet of state.bullets) {
    let consumed = false;
    for (const enemy of state.enemies) {
      if (enemy.hitPoints <= 0) continue;
      if (distanceBetween(bullet.x, bullet.y, enemy.x, enemy.y) < bullet.radius + enemy.radius) {
        consumed = true;
        enemy.hitPoints -= 1;
        enemy.flash = 1;
        burst(state, bullet.x, bullet.y, "#ffffff", 3, 120);
        if (enemy.hitPoints <= 0) killEnemy(state, enemy);
        break;
      }
    }
    if (!consumed) survivingBullets.push(bullet);
  }
  state.bullets = survivingBullets;
  state.enemies = state.enemies.filter((e) => e.hitPoints > 0);

  if (!player.alive) return;
  const dashing = player.dashTimer > 0;

  for (const enemy of state.enemies) {
    const dist = distanceBetween(player.x, player.y, enemy.x, enemy.y);
    const hitDist = player.radius + enemy.radius - 3;
    if (dist < hitDist) {
      hurtPlayer(state, enemy.killCause);
      if (!player.alive) return;
    } else if (dist < hitDist + GRAZE_BAND && enemy.grazeCooldown <= 0 && enemy.state !== "enter") {
      enemy.grazeCooldown = 0.55;
      registerGraze(state, (player.x + enemy.x) / 2, (player.y + enemy.y) / 2, dashing);
    }
  }

  const survivingOrbs = [];
  for (const orb of state.orbs) {
    const dist = distanceBetween(player.x, player.y, orb.x, orb.y);
    const hitDist = player.radius + orb.radius - 2;
    if (dist < hitDist) {
      hurtPlayer(state, "SHOT BY A WEAVER ORB");
      if (!player.alive) return;
      continue;
    }
    if (dist < hitDist + GRAZE_BAND && orb.grazeCooldown <= 0) {
      orb.grazeCooldown = 0.55;
      registerGraze(state, orb.x, orb.y, dashing);
    }
    survivingOrbs.push(orb);
  }
  state.orbs = survivingOrbs;
}

function updateSpawning(state, dt) {
  if (state.spawnQueue.length > 0) {
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      state.spawnTimer = state.spawnGap;
      spawnEnemy(state, state.spawnQueue.shift());
    }
    return;
  }
  if (state.enemies.length === 0 && state.mode === "playing") {
    if (state.intermission <= 0) {
      const bonus = waveClearBonus(state.wave);
      awardScore(state, bonus, ARENA.width / 2, ARENA.height / 2 - 90, "WAVE CLEAR");
      state.banner = {
        title: "WAVE " + state.wave + " CLEAR",
        sub: "BONUS +" + Math.round(bonus * state.multiplier),
        timer: 1.6,
      };
      state.intermission = 2.2;
    } else {
      state.intermission -= dt;
      if (state.intermission <= 0) beginWave(state, state.wave + 1);
    }
  }
}

function updateEffects(state, dt) {
  for (const particle of state.particles) {
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vx *= 0.94;
    particle.vy *= 0.94;
    particle.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  for (const floater of state.floaters) {
    floater.y -= 42 * dt;
    floater.life -= dt;
  }
  state.floaters = state.floaters.filter((f) => f.life > 0);
  state.shake = Math.max(0, state.shake - dt * 26);
  state.hurtFlash = Math.max(0, state.hurtFlash - dt);
  state.banner.timer = Math.max(0, state.banner.timer - dt);
  if (state.chainTimer > 0) {
    state.chainTimer -= dt;
    if (state.chainTimer <= 0) {
      state.chain = 0;
      state.multiplier = 1;
    }
  }
}

export function autopilotInput(state, dt) {
  state.autoTimer += dt;
  const player = state.player;
  let nearest = null;
  let nearestDist = Infinity;
  for (const enemy of state.enemies) {
    const dist = distanceBetween(player.x, player.y, enemy.x, enemy.y);
    if (dist < nearestDist) {
      nearestDist = dist;
      nearest = enemy;
    }
  }
  const orbitAngle = state.autoTimer * 0.9;
  const anchorX = ARENA.width / 2 + Math.cos(orbitAngle) * 210;
  const anchorY = ARENA.height / 2 + 40 + Math.sin(orbitAngle * 1.3) * 130;
  let moveX = anchorX - player.x;
  let moveY = anchorY - player.y;
  if (nearest && nearestDist < 150) {
    moveX += (player.x - nearest.x) * 1.6;
    moveY += (player.y - nearest.y) * 1.6;
  }
  const length = Math.hypot(moveX, moveY) || 1;
  return {
    moveX: moveX / length,
    moveY: moveY / length,
    aimX: nearest ? nearest.x : player.x + 200,
    aimY: nearest ? nearest.y : player.y,
    firing: true,
    dashHeld: nearestDist < 120 && Math.floor(state.autoTimer * 2) % 3 === 0,
  };
}

export function updateWorld(state, input, dt) {
  state.time += dt;
  updateEffects(state, dt);
  if (state.mode === "title") {
    updateTitleDrift(state, dt);
    return;
  }
  if (state.mode !== "playing") return;
  updatePlayer(state, input, dt);
  updateSpawning(state, dt);
  for (const enemy of state.enemies) updateEnemy(state, enemy, dt);
  updateProjectiles(state, dt);
  updateCores(state, dt);
  checkCollisions(state);
}

function updateTitleDrift(state, dt) {
  if (state.enemies.length < 7 && state.rng.chance(dt * 1.4)) {
    const kinds = ["dart", "bulwark", "lancer", "weaver"];
    const enemy = makeEnemy(state.rng.pick(kinds), state.rng, 3);
    enemy.state = "hunt";
    state.enemies.push(enemy);
  }
  for (const enemy of state.enemies) {
    enemy.age += dt;
    enemy.angle += enemy.spin * dt * 0.4;
    enemy.x += Math.cos(enemy.angle) * enemy.speed * 0.35 * dt;
    enemy.y += Math.sin(enemy.angle) * enemy.speed * 0.35 * dt;
    if (enemy.x < 40 || enemy.x > ARENA.width - 40) enemy.angle = Math.PI - enemy.angle;
    if (enemy.y < ARENA.top + 30 || enemy.y > ARENA.height - 40) enemy.angle = -enemy.angle;
    enemy.x = clamp(enemy.x, 30, ARENA.width - 30);
    enemy.y = clamp(enemy.y, ARENA.top + 20, ARENA.height - 30);
  }
}

export function setupShotScene(state, name) {
  if (name === "title") {
    state.mode = "title";
    state.best = 47250;
    placeShotEnemies(state, [
      ["dart", 180, 300], ["bulwark", 1090, 280], ["lancer", 240, 620],
      ["weaver", 1040, 600], ["dart", 150, 180],
    ]);
    for (const enemy of state.enemies) enemy.state = "hunt";
    return;
  }
  startRun(state);
  state.autopilot = true;
  state.player.shieldTimer = 30;
  if (name === "play") {
    state.wave = 4;
    state.score = 26800;
    state.lives = 3;
    state.kills = 43;
    state.chain = 27;
    state.chainTimer = 2.3;
    state.multiplier = 6;
    state.nextExtraLifeAt = 36000;
    state.spawnQueue = ["dart", "lancer", "dart", "weaver", "bulwark"];
    placeShotEnemies(state, [
      ["dart", 300, 260], ["dart", 980, 240], ["bulwark", 900, 520],
      ["lancer", 260, 560], ["weaver", 640, 220], ["dart", 520, 640],
      ["bulwark", 340, 420], ["dart", 770, 330], ["lancer", 1080, 640],
      ["dart", 460, 300], ["weaver", 840, 640], ["dart", 160, 380],
      ["lancer", 700, 470], ["dart", 1120, 180],
    ]);
    state.cores = [
      { x: 560, y: 430, vx: 0, vy: 0, radius: 9, life: 9, spin: 0.4 },
      { x: 720, y: 520, vx: 0, vy: 0, radius: 9, life: 9, spin: 1.2 },
      { x: 430, y: 560, vx: 0, vy: 0, radius: 9, life: 9, spin: 2.1 },
      { x: 880, y: 380, vx: 0, vy: 0, radius: 9, life: 9, spin: 0.9 },
    ];
    state.orbs = [
      { x: 660, y: 300, vx: -40, vy: 130, radius: 7, life: 5, grazeCooldown: 0 },
      { x: 600, y: 380, vx: 55, vy: 110, radius: 7, life: 5, grazeCooldown: 0 },
      { x: 520, y: 330, vx: 70, vy: 90, radius: 7, life: 5, grazeCooldown: 0 },
      { x: 740, y: 420, vx: -65, vy: 80, radius: 7, life: 5, grazeCooldown: 0 },
      { x: 580, y: 500, vx: 40, vy: -100, radius: 7, life: 5, grazeCooldown: 0 },
      { x: 700, y: 560, vx: -50, vy: -90, radius: 7, life: 5, grazeCooldown: 0 },
      { x: 470, y: 450, vx: 90, vy: 60, radius: 7, life: 5, grazeCooldown: 0 },
      { x: 810, y: 300, vx: -80, vy: 70, radius: 7, life: 5, grazeCooldown: 0 },
    ];
    burst(state, 770, 330, "#ff4d8d", 26, 260);
    burst(state, 340, 420, "#ffd166", 22, 220);
    burst(state, 640, 220, "#37d5ff", 20, 240);
    burst(state, state.player.x, state.player.y, "#7CFC9B", 14, 180);
    addFloater(state, 770, 300, "DART +600", "#ffd166", 20);
    addFloater(state, 560, 405, "CORE +300", "#ffd166", 20);
    addFloater(state, 640, 195, "GRAZE +12", "#aef3ff", 18);
    state.banner = { title: "", sub: "", timer: 0 };
  } else if (name === "storm") {
    state.wave = 5;
    state.score = 38900;
    state.lives = 2;
    state.kills = 64;
    state.chain = 34;
    state.chainTimer = 2.3;
    state.multiplier = 7;
    state.nextExtraLifeAt = 48000;
    state.spawnQueue = ["dart", "dart", "bulwark", "lancer", "weaver", "dart"];
    placeShotEnemies(state, [
      ["dart", 220, 220], ["dart", 420, 180], ["dart", 860, 200], ["dart", 1060, 320],
      ["bulwark", 300, 520], ["bulwark", 980, 560], ["lancer", 640, 240],
      ["weaver", 180, 420], ["weaver", 1100, 500], ["dart", 700, 660],
      ["dart", 540, 560], ["lancer", 880, 420], ["weaver", 420, 640],
      ["dart", 1140, 640], ["bulwark", 640, 640],
    ]);
    for (let i = 0; i < 18; i += 1) {
      const angle = (i / 18) * Math.PI * 2;
      const ring = 150 + (i % 3) * 70;
      state.orbs.push({
        x: state.player.x + Math.cos(angle) * ring,
        y: state.player.y + Math.sin(angle) * ring * 0.72,
        vx: Math.cos(angle + 1.2) * 90, vy: Math.sin(angle + 1.2) * 90,
        radius: 7, life: 5, grazeCooldown: 0,
      });
    }
    burst(state, 640, 240, "#ff4d8d", 30, 280);
    burst(state, 300, 520, "#ffd166", 24, 240);
    burst(state, 980, 560, "#37d5ff", 24, 240);
    burst(state, state.player.x, state.player.y, "#7CFC9B", 18, 200);
    addFloater(state, 640, 210, "LANCER +1400", "#ffd166", 20);
    addFloater(state, state.player.x + 90, state.player.y - 40, "GRAZE +12", "#aef3ff", 18);
    state.banner = { title: "PRISM STORM", sub: "SURVIVE THE DENSE FIELD", timer: 2.1 };
  } else if (name === "over") {
    state.wave = 6;
    state.score = 47250;
    state.best = 47250;
    state.lives = 0;
    state.kills = 88;
    state.grazes = 143;
    state.coresCollected = 31;
    state.lastKillCause = "PIERCED BY A LANCER LUNGE";
    state.player.alive = false;
    state.mode = "over";
    state.enemies = [];
    state.spawnQueue = [];
  }
}

function placeShotEnemies(state, placements) {
  state.enemies = [];
  for (const [kind, x, y] of placements) {
    const enemy = makeEnemy(kind, state.rng, state.wave);
    enemy.x = x;
    enemy.y = y;
    enemy.state = "hunt";
    enemy.stateTimer = 1.6;
    enemy.angle = angleBetween(x, y, state.player.x, state.player.y);
    state.enemies.push(enemy);
  }
}
