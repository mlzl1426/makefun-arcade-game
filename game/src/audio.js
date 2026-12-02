// Tiny synthesized sound effects. No audio files, everything is an oscillator.

let audioContext = null;
let muted = false;
let lastShootAt = 0;

export function ensureAudio() {
  if (audioContext) {
    if (audioContext.state === "suspended") audioContext.resume();
    return audioContext;
  }
  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (!Ctor) return null;
  audioContext = new Ctor();
  return audioContext;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}

function blip(freqStart, freqEnd, seconds, type, volume) {
  if (muted) return;
  const ctx = ensureAudio();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqStart, now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + seconds);
  gain.gain.setValueAtTime(volume, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + seconds + 0.02);
}

function noiseBurst(seconds, volume) {
  if (muted) return;
  const ctx = ensureAudio();
  if (!ctx) return;
  const now = ctx.currentTime;
  const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(volume, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
  source.connect(gain).connect(ctx.destination);
  source.start(now);
}

export function playShoot() {
  const now = performance.now();
  if (now - lastShootAt < 45) return;
  lastShootAt = now;
  blip(880, 420, 0.07, "square", 0.05);
}

export function playEnemyDown() {
  blip(300, 60, 0.16, "sawtooth", 0.1);
  noiseBurst(0.12, 0.08);
}

export function playGrazeTick(chain) {
  const base = 900 + Math.min(chain, 40) * 18;
  blip(base, base * 1.4, 0.05, "sine", 0.045);
}

export function playDash() {
  blip(240, 980, 0.14, "sine", 0.09);
}

export function playPlayerHit() {
  blip(200, 40, 0.4, "sawtooth", 0.16);
  noiseBurst(0.3, 0.14);
}

export function playCorePickup() {
  blip(660, 1320, 0.09, "triangle", 0.08);
}

export function playWaveHorn() {
  blip(196, 196, 0.18, "square", 0.09);
  setTimeout(() => blip(294, 294, 0.22, "square", 0.09), 130);
}

export function playGameOver() {
  blip(392, 392, 0.2, "triangle", 0.1);
  setTimeout(() => blip(262, 262, 0.24, "triangle", 0.1), 190);
  setTimeout(() => blip(196, 98, 0.5, "triangle", 0.12), 400);
}
