// Boot, frame loop, mode switches and screenshot presets.

import { createWorld, startRun, updateWorld, autopilotInput, setupShotScene } from "./world.js";
import { createInput } from "./input.js";
import { drawWorld } from "./render.js";
import { ensureAudio, toggleMute } from "./audio.js";

const canvas = document.getElementById("screen");
const ctx = canvas.getContext("2d");
const input = createInput(canvas);

const params = new URLSearchParams(window.location.search);
const seedParam = Number(params.get("seed") || 20261202);
const shotParam = params.get("shot") || "";

const state = createWorld(seedParam);
state.best = Number(window.localStorage.getItem("prism-dash-best") || 0);

if (shotParam) {
  setupShotScene(state, shotParam);
}

let lastTimestamp = performance.now();
let shotClock = 0;

function currentInput(dt) {
  if (state.autopilot) return autopilotInput(state, dt);
  const move = input.moveVector();
  return {
    moveX: move.x,
    moveY: move.y,
    aimX: input.mouse.x,
    aimY: input.mouse.y,
    firing: input.firing(),
    dashHeld: input.dashing(),
  };
}

function handleModeKeys() {
  if (input.consumePress("KeyM")) toggleMute();
  if (state.mode === "title") {
    if (input.consumePress("Enter") || input.consumePress("MouseClick")) {
      ensureAudio();
      startRun(state);
    }
    return;
  }
  if (state.mode === "playing") {
    if (input.consumePress("KeyP") || input.consumePress("Escape")) {
      state.mode = "paused";
    }
    if (input.consumePress("KeyR")) {
      ensureAudio();
      startRun(state);
    }
    return;
  }
  if (state.mode === "paused") {
    if (input.consumePress("KeyP") || input.consumePress("Escape")) {
      state.mode = "playing";
    }
    if (input.consumePress("KeyR")) {
      ensureAudio();
      startRun(state);
    }
    return;
  }
  if (state.mode === "over") {
    if (input.consumePress("KeyR") || input.consumePress("Enter") || input.consumePress("MouseClick")) {
      ensureAudio();
      startRun(state);
    }
  }
}

function frame(now) {
  const dt = Math.min(0.033, Math.max(0.001, (now - lastTimestamp) / 1000));
  lastTimestamp = now;
  handleModeKeys();
  const frameInput = currentInput(dt);
  updateWorld(state, frameInput, dt);
  if (state.mode === "over") {
    window.localStorage.setItem("prism-dash-best", String(state.best));
  }
  drawWorld(ctx, state);
  input.endFrame();
  if (shotParam) {
    shotClock += dt;
    if (shotClock > 1.15) {
      document.title = "shot-ready";
      window.__shotReady = true;
    }
  }
  window.requestAnimationFrame(frame);
}

canvas.addEventListener("pointerdown", () => ensureAudio());
window.addEventListener("keydown", () => ensureAudio(), { once: true });

window.__prismDash = { state, startRun: () => startRun(state) };
window.requestAnimationFrame(frame);
