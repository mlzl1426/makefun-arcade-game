// All canvas drawing: arena, sprites, HUD, banners and end screens.

import { ARENA } from "./waves.js";

const FONT = "'Segoe UI', 'Helvetica Neue', Arial, sans-serif";

function text(ctx, value, x, y, size, color, align, weight) {
  ctx.font = (weight || 700) + " " + size + "px " + FONT;
  ctx.fillStyle = color;
  ctx.textAlign = align || "center";
  ctx.textBaseline = "middle";
  ctx.fillText(value, x, y);
}

function polygon(ctx, x, y, radius, sides, rotation) {
  ctx.beginPath();
  for (let i = 0; i < sides; i += 1) {
    const angle = rotation + (i / sides) * Math.PI * 2;
    const px = x + Math.cos(angle) * radius;
    const py = y + Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawBackground(ctx, state) {
  const gradient = ctx.createLinearGradient(0, 0, 0, ARENA.height);
  gradient.addColorStop(0, "#0a1a33");
  gradient.addColorStop(0.55, "#071120");
  gradient.addColorStop(1, "#050b16");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, ARENA.width, ARENA.height);

  const nebulae = [
    { x: 300, y: 260, r: 330, color: "rgba(88, 60, 180, 0.20)", drift: 9 },
    { x: 980, y: 520, r: 380, color: "rgba(20, 120, 160, 0.18)", drift: -7 },
    { x: 640, y: 150, r: 260, color: "rgba(190, 60, 130, 0.12)", drift: 5 },
    { x: 180, y: 640, r: 300, color: "rgba(30, 90, 200, 0.14)", drift: -11 },
  ];
  for (const nebula of nebulae) {
    const nx = nebula.x + Math.sin(state.time * 0.05 + nebula.drift) * 26;
    const ny = nebula.y + Math.cos(state.time * 0.04 + nebula.drift) * 18;
    const glow = ctx.createRadialGradient(nx, ny, 0, nx, ny, nebula.r);
    glow.addColorStop(0, nebula.color);
    glow.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(nx - nebula.r, ny - nebula.r, nebula.r * 2, nebula.r * 2);
  }

  const parallaxX = (state.player.x - ARENA.width / 2) * -0.03;
  const parallaxY = (state.player.y - ARENA.height / 2) * -0.03;
  for (const star of state.stars) {
    if (star.size < 1.6) continue;
    const alpha = 0.5 + 0.4 * Math.sin(state.time * 2.2 + star.twinkle * 2);
    ctx.fillStyle = "rgba(255, 240, 200, " + alpha.toFixed(3) + ")";
    ctx.beginPath();
    ctx.arc(star.x + parallaxX, star.y + parallaxY, star.size * 0.8, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = "rgba(55, 120, 190, 0.13)";
  ctx.lineWidth = 1;
  const grid = 64;
  ctx.beginPath();
  for (let x = grid; x < ARENA.width; x += grid) {
    ctx.moveTo(x, ARENA.top);
    ctx.lineTo(x, ARENA.height);
  }
  for (let y = ARENA.top + grid; y < ARENA.height; y += grid) {
    ctx.moveTo(0, y);
    ctx.lineTo(ARENA.width, y);
  }
  ctx.stroke();

  for (const star of state.stars) {
    const alpha = 0.35 + 0.3 * Math.sin(state.time * 1.6 + star.twinkle);
    ctx.fillStyle = "rgba(190, 225, 255, " + alpha.toFixed(3) + ")";
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = "rgba(255, 209, 102, 0.5)";
  ctx.lineWidth = 3;
  ctx.strokeRect(ARENA.margin - 8, ARENA.top + 4, ARENA.width - (ARENA.margin - 8) * 2, ARENA.height - ARENA.top - ARENA.margin + 4);

  const vignette = ctx.createRadialGradient(
    ARENA.width / 2, ARENA.height / 2, ARENA.height * 0.42,
    ARENA.width / 2, ARENA.height / 2, ARENA.height * 0.95
  );
  vignette.addColorStop(0, "rgba(0, 0, 0, 0)");
  vignette.addColorStop(1, "rgba(0, 0, 0, 0.42)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, ARENA.width, ARENA.height);
}

function drawHud(ctx, state) {
  ctx.fillStyle = "rgba(4, 10, 22, 0.92)";
  ctx.fillRect(0, 0, ARENA.width, ARENA.top - 6);
  ctx.fillStyle = "#ffd166";
  ctx.fillRect(0, ARENA.top - 6, ARENA.width, 3);

  text(ctx, "SCORE", ARENA.width / 2, 20, 15, "#8fb8d8", "center", 800);
  text(ctx, String(state.score).padStart(6, "0"), ARENA.width / 2, 52, 42, "#ffffff", "center", 900);

  text(ctx, "LIVES", 92, 20, 15, "#8fb8d8", "center", 800);
  for (let i = 0; i < 5; i += 1) {
    const x = 42 + i * 30;
    const y = 52;
    ctx.fillStyle = i < state.lives ? "#ff4d8d" : "rgba(255, 77, 141, 0.18)";
    polygon(ctx, x, y, 11, 3, -Math.PI / 2);
    ctx.fill();
    ctx.strokeStyle = i < state.lives ? "#ffd166" : "rgba(255, 209, 102, 0.25)";
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  text(ctx, "WAVE", ARENA.width - 92, 20, 15, "#8fb8d8", "center", 800);
  text(ctx, String(state.wave), ARENA.width - 92, 52, 42, "#37d5ff", "center", 900);

  const multX = ARENA.width / 2 + 190;
  text(ctx, "MULTIPLIER", multX, 20, 13, "#8fb8d8", "center", 800);
  text(ctx, "x" + state.multiplier, multX, 48, 32, state.multiplier >= 5 ? "#ffd166" : "#aef3ff", "center", 900);
  const barWidth = 120;
  ctx.fillStyle = "rgba(143, 184, 216, 0.25)";
  ctx.fillRect(multX - barWidth / 2, 66, barWidth, 7);
  ctx.fillStyle = "#ffd166";
  ctx.fillRect(multX - barWidth / 2, 66, barWidth * Math.min(1, state.chainTimer / 2.3), 7);
  text(ctx, "CHAIN " + state.chain, multX, 80, 12, "#8fb8d8", "center", 700);

  const dashX = ARENA.width / 2 - 190;
  text(ctx, "DASH", dashX, 20, 13, "#8fb8d8", "center", 800);
  const ready = state.player.dashCooldown <= 0;
  ctx.fillStyle = ready ? "#7CFC9B" : "rgba(124, 252, 155, 0.2)";
  ctx.beginPath();
  ctx.roundRect(dashX - 36, 37, 72, 22, 11);
  ctx.fill();
  text(ctx, ready ? "READY" : "CHARGING", dashX, 48, 11, ready ? "#06240f" : "#8fb8d8", "center", 900);
  text(ctx, "GRAZE = RISK PAY", dashX, 80, 12, "#8fb8d8", "center", 700);
}

function drawPlayer(ctx, state) {
  const player = state.player;
  if (!player.alive) return;

  ctx.strokeStyle = "rgba(174, 243, 255, 0.16)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(player.x, player.y, player.radius + 34, 0, Math.PI * 2);
  ctx.stroke();

  const engineGlow = ctx.createRadialGradient(player.x, player.y, 0, player.x, player.y, player.radius * 3.4);
  engineGlow.addColorStop(0, "rgba(124, 252, 155, 0.34)");
  engineGlow.addColorStop(0.55, "rgba(55, 213, 255, 0.16)");
  engineGlow.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = engineGlow;
  ctx.beginPath();
  ctx.arc(player.x, player.y, player.radius * 3.4, 0, Math.PI * 2);
  ctx.fill();

  if (player.shieldTimer > 0) {
    const pulse = 1 + Math.sin(state.time * 10) * 0.06;
    ctx.strokeStyle = "rgba(55, 213, 255, 0.85)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(player.x, player.y, (player.radius + 10) * pulse, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.rotate(player.angle);
  const glow = player.dashTimer > 0 ? "#aef3ff" : "#ffd166";
  ctx.shadowColor = glow;
  ctx.shadowBlur = 16;
  ctx.fillStyle = "#ffffff";
  polygon(ctx, 0, 0, 17, 3, 0);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#ff4d8d";
  polygon(ctx, 2, 0, 10, 3, 0);
  ctx.fill();
  ctx.fillStyle = "#37d5ff";
  ctx.beginPath();
  ctx.arc(1, 0, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawEnemy(ctx, enemy, time) {
  const halo = ctx.createRadialGradient(enemy.x, enemy.y, 0, enemy.x, enemy.y, enemy.radius * 2.6);
  halo.addColorStop(0, enemy.color + "55");
  halo.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(enemy.x, enemy.y, enemy.radius * 2.6, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(enemy.x, enemy.y);
  const flashMix = enemy.flash > 0.4;
  ctx.shadowColor = enemy.color;
  ctx.shadowBlur = 18;

  if (enemy.kind === "dart") {
    ctx.rotate(enemy.angle);
    ctx.fillStyle = flashMix ? "#ffffff" : enemy.color;
    polygon(ctx, 0, 0, enemy.radius, 3, 0);
    ctx.fill();
    ctx.fillStyle = "#2a0a18";
    ctx.beginPath();
    ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (enemy.kind === "bulwark") {
    ctx.rotate(enemy.spin);
    ctx.fillStyle = flashMix ? "#ffffff" : enemy.color;
    polygon(ctx, 0, 0, enemy.radius, 4, Math.PI / 4);
    ctx.fill();
    ctx.fillStyle = "#3a1c05";
    polygon(ctx, 0, 0, enemy.radius * 0.55, 4, Math.PI / 4);
    ctx.fill();
    ctx.fillStyle = "#ffd166";
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (enemy.kind === "lancer") {
    ctx.rotate(enemy.angle);
    ctx.fillStyle = flashMix ? "#ffffff" : enemy.color;
    polygon(ctx, 0, 0, enemy.radius + 4, 4, 0);
    ctx.fill();
    ctx.fillStyle = "#06303f";
    polygon(ctx, 0, 0, enemy.radius * 0.5, 4, 0);
    ctx.fill();
  } else {
    ctx.rotate(enemy.angle);
    ctx.fillStyle = flashMix ? "#ffffff" : enemy.color;
    polygon(ctx, 0, 0, enemy.radius, 5, -Math.PI / 2);
    ctx.fill();
    ctx.fillStyle = "#0c2b14";
    ctx.beginPath();
    ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  if (enemy.kind === "lancer" && enemy.state === "telegraph") {
    const blink = Math.sin(time * 26) > 0;
    ctx.strokeStyle = blink ? "rgba(55, 213, 255, 0.9)" : "rgba(55, 213, 255, 0.35)";
    ctx.lineWidth = 3;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.moveTo(enemy.x, enemy.y);
    ctx.lineTo(enemy.x + Math.cos(enemy.angle) * 300, enemy.y + Math.sin(enemy.angle) * 300);
    ctx.stroke();
    ctx.setLineDash([]);
    text(ctx, "!", enemy.x, enemy.y - enemy.radius - 16, 26, "#37d5ff", "center", 900);
  }

  if (enemy.maxHitPoints > 1 && enemy.hitPoints < enemy.maxHitPoints) {
    const width = enemy.radius * 2;
    ctx.fillStyle = "rgba(255,255,255,0.22)";
    ctx.fillRect(enemy.x - width / 2, enemy.y - enemy.radius - 12, width, 5);
    ctx.fillStyle = enemy.color;
    ctx.fillRect(enemy.x - width / 2, enemy.y - enemy.radius - 12, width * (enemy.hitPoints / enemy.maxHitPoints), 5);
  }
}

function drawProjectiles(ctx, state) {
  for (const bullet of state.bullets) {
    ctx.fillStyle = "#fff3b0";
    ctx.shadowColor = "#ffd166";
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(bullet.x, bullet.y, bullet.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.shadowBlur = 0;
  for (const orb of state.orbs) {
    ctx.fillStyle = "#7CFC9B";
    ctx.shadowColor = "#7CFC9B";
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(orb.x, orb.y, orb.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#eaffea";
    ctx.beginPath();
    ctx.arc(orb.x, orb.y, 2.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.shadowBlur = 0;
}

function drawCores(ctx, state) {
  for (const core of state.cores) {
    if (core.life < 2 && Math.sin(state.time * 14) > 0.3) continue;
    ctx.save();
    ctx.translate(core.x, core.y);
    ctx.rotate(core.spin);
    ctx.fillStyle = "#ffd166";
    ctx.shadowColor = "#ffd166";
    ctx.shadowBlur = 10;
    polygon(ctx, 0, 0, core.radius, 4, 0);
    ctx.fill();
    ctx.restore();
  }
  ctx.shadowBlur = 0;
}

function drawParticles(ctx, state) {
  for (const particle of state.particles) {
    const alpha = Math.max(0, particle.life / particle.maxLife);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.size * alpha + 0.6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawFloaters(ctx, state) {
  const placed = [];
  const ordered = [...state.floaters].sort((a, b) => a.y - b.y);
  for (const floater of ordered) {
    let y = floater.y;
    for (const other of placed) {
      if (Math.abs(other.x - floater.x) < 150 && Math.abs(other.y - y) < 22) {
        y = other.y + 22;
      }
    }
    placed.push({ x: floater.x, y });
    const alpha = Math.max(0, floater.life / floater.maxLife);
    ctx.globalAlpha = alpha;
    text(ctx, floater.text, floater.x, y, floater.size, floater.color, "center", 900);
  }
  ctx.globalAlpha = 1;
}

function drawBanner(ctx, state) {
  if (state.banner.timer <= 0 || !state.banner.title) return;
  const alpha = Math.min(1, state.banner.timer / 0.5);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = "rgba(4, 10, 22, 0.55)";
  ctx.fillRect(0, ARENA.height / 2 - 96, ARENA.width, 150);
  text(ctx, state.banner.title, ARENA.width / 2, ARENA.height / 2 - 36, 64, "#ffd166", "center", 900);
  text(ctx, state.banner.sub, ARENA.width / 2, ARENA.height / 2 + 18, 22, "#eaf6ff", "center", 800);
  ctx.globalAlpha = 1;
}

function drawTitle(ctx, state) {
  ctx.fillStyle = "rgba(3, 8, 18, 0.62)";
  ctx.fillRect(0, ARENA.top, ARENA.width, ARENA.height - ARENA.top);
  text(ctx, "PRISM DASH", ARENA.width / 2, 240, 92, "#ffd166", "center", 900);
  text(ctx, "GRAZE THE STORM · CASH THE MULTIPLIER", ARENA.width / 2, 298, 24, "#aef3ff", "center", 800);
  text(ctx, "Skim past danger to build CHAIN. Every 5 grazes raises your MULTIPLIER to x8.", ARENA.width / 2, 352, 21, "#eaf6ff", "center", 700);
  text(ctx, "Dash through bullets for bonus chain. Grab gold cores. Survive the waves.", ARENA.width / 2, 384, 21, "#eaf6ff", "center", 700);
  const blink = Math.sin(state.time * 4) > -0.2;
  if (blink) {
    text(ctx, "CLICK OR PRESS ENTER TO LAUNCH", ARENA.width / 2, 468, 30, "#7CFC9B", "center", 900);
  }
  text(ctx, "WASD MOVE · MOUSE AIM · HOLD CLICK FIRE · SHIFT DASH", ARENA.width / 2, 530, 19, "#8fb8d8", "center", 800);
  text(ctx, "BEST " + String(state.best).padStart(6, "0"), ARENA.width / 2, 576, 20, "#ffd166", "center", 800);
  text(ctx, "3 LIVES · EXTRA LIFE EVERY 12,000 · CLEAR WAVES FOR BONUS", ARENA.width / 2, 626, 17, "#8fb8d8", "center", 700);
}

function drawGameOver(ctx, state) {
  ctx.fillStyle = "rgba(10, 3, 10, 0.72)";
  ctx.fillRect(0, ARENA.top, ARENA.width, ARENA.height - ARENA.top);
  text(ctx, "GAME OVER", ARENA.width / 2, 210, 84, "#ff4d8d", "center", 900);
  text(ctx, "FINAL SCORE", ARENA.width / 2, 282, 22, "#8fb8d8", "center", 800);
  text(ctx, String(state.score).padStart(6, "0"), ARENA.width / 2, 336, 76, "#ffffff", "center", 900);
  text(ctx, state.lastKillCause || "THE STORM CLAIMED THE PRISM", ARENA.width / 2, 402, 22, "#ffd166", "center", 800);
  text(ctx, "WAVE REACHED " + state.wave + " · KILLS " + state.kills + " · GRAZES " + state.grazes + " · CORES " + state.coresCollected, ARENA.width / 2, 452, 21, "#eaf6ff", "center", 800);
  text(ctx, "BEST " + String(state.best).padStart(6, "0"), ARENA.width / 2, 496, 22, "#7CFC9B", "center", 800);
  const blink = Math.sin(state.time * 4) > -0.2;
  if (blink) {
    text(ctx, "PRESS R OR CLICK TO FLY AGAIN", ARENA.width / 2, 570, 28, "#aef3ff", "center", 900);
  }
}

function drawPause(ctx) {
  ctx.fillStyle = "rgba(3, 8, 18, 0.66)";
  ctx.fillRect(0, ARENA.top, ARENA.width, ARENA.height - ARENA.top);
  text(ctx, "PAUSED", ARENA.width / 2, ARENA.height / 2 - 20, 64, "#ffffff", "center", 900);
  text(ctx, "PRESS P TO RESUME · R TO RESTART", ARENA.width / 2, ARENA.height / 2 + 36, 22, "#8fb8d8", "center", 800);
}

export function drawWorld(ctx, state) {
  ctx.save();
  if (state.shake > 0.2) {
    const dx = (Math.random() - 0.5) * state.shake;
    const dy = (Math.random() - 0.5) * state.shake;
    ctx.translate(dx, dy);
  }
  drawBackground(ctx, state);
  drawCores(ctx, state);
  for (const enemy of state.enemies) drawEnemy(ctx, enemy, state.time);
  drawProjectiles(ctx, state);
  if (state.mode !== "title") drawPlayer(ctx, state);
  drawParticles(ctx, state);
  drawFloaters(ctx, state);
  ctx.restore();

  drawHud(ctx, state);
  if (state.mode === "playing") drawBanner(ctx, state);
  if (state.mode === "title") drawTitle(ctx, state);
  if (state.mode === "over") drawGameOver(ctx, state);
  if (state.mode === "paused") drawPause(ctx);

  if (state.hurtFlash > 0) {
    ctx.fillStyle = "rgba(255, 40, 80, " + (state.hurtFlash * 0.5).toFixed(3) + ")";
    ctx.fillRect(0, 0, ARENA.width, ARENA.height);
  }
}
