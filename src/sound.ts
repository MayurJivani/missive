// Every sound is synthesised with WebAudio, so it is original and ships no assets.
// Nothing plays until the player turns sound on; effects and music have their own volume.
import { useSyncExternalStore } from 'react';

export interface SoundPrefs { on: boolean; fx: number; music: number }
const KEY = 'missive:sound';
let prefs: SoundPrefs = { on: false, fx: 0.7, music: 0.35, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
const listeners = new Set<() => void>();

let ctx: AudioContext | null = null;
let fxBus: GainNode, musicBus: GainNode, verb: ConvolverNode;
let musicTimer: number | null = null;

function ac() {
  if (!ctx) {
    ctx = new AudioContext();
    fxBus = ctx.createGain();
    musicBus = ctx.createGain();
    verb = ctx.createConvolver();
    verb.buffer = impulse(ctx, 2.6);
    const wet = ctx.createGain();
    wet.gain.value = 0.35;
    fxBus.connect(ctx.destination);
    musicBus.connect(ctx.destination);
    fxBus.connect(verb);
    musicBus.connect(verb);
    verb.connect(wet).connect(ctx.destination);
    applyVolumes();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

/** A soft decaying-noise impulse: a small stone room for the music box to ring in. */
function impulse(c: AudioContext, secs: number) {
  const len = Math.floor(c.sampleRate * secs);
  const b = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
  }
  return b;
}

function applyVolumes() {
  if (!ctx) return;
  const t = ctx.currentTime;
  fxBus.gain.setTargetAtTime(prefs.on ? prefs.fx * 0.8 : 0, t, 0.05);
  musicBus.gain.setTargetAtTime(prefs.on ? prefs.music * 0.5 : 0, t, 0.3);
}

function tone(freq: number, dur: number, { type = 'sine' as OscillatorType, vol = 0.2, at = 0, slide = 0, bus = 'fx' as 'fx' | 'music', attack = 0.005 } = {}) {
  const c = ac();
  const t = c.currentTime + at;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(bus === 'fx' ? fxBus : musicBus);
  o.start(t);
  o.stop(t + dur + 0.05);
}

function noise(dur: number, { freq = 2000, q = 1, vol = 0.15, at = 0, sweep = 0 } = {}) {
  const c = ac();
  const t = c.currentTime + at;
  const buf = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.sin((Math.PI * i) / d.length);
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.setValueAtTime(freq, t);
  if (sweep) f.frequency.exponentialRampToValueAtTime(freq * sweep, t + dur);
  f.Q.value = q;
  const g = c.createGain();
  g.gain.value = vol;
  src.connect(f).connect(g).connect(fxBus);
  src.start(t);
}

/** A plucked string: a bright partial over a soft fundamental. */
const pluck = (f: number, at = 0, vol = 0.12, bus: 'fx' | 'music' = 'fx') => {
  tone(f, 1.6, { type: 'triangle', vol, at, bus });
  tone(f * 2, 0.5, { vol: vol * 0.35, at, bus });
};
const bell = (f: number, at = 0, vol = 0.08) => [1, 2.76, 5.4].forEach((m, i) => tone(f * m, 2.2 / (i + 1), { vol: vol / (i + 1), at }));

const fx = {
  page: () => noise(0.42, { freq: 900, q: 0.7, vol: 0.5, sweep: 3.5 }),
  place: () => { noise(0.08, { freq: 1600, q: 0.8, vol: 0.45 }); tone(140, 0.12, { vol: 0.12, slide: 0.6 }); },
  draw: () => noise(0.22, { freq: 2600, q: 0.9, vol: 0.28, sweep: 0.5 }),
  seal: () => { tone(95, 0.35, { vol: 0.35, slide: 0.5 }); noise(0.18, { freq: 500, q: 1.4, vol: 0.4 }); noise(0.3, { freq: 5000, q: 2, vol: 0.06, at: 0.05 }); },
  chime: () => [1318.5, 1760, 2093].forEach((f, i) => bell(f, i * 0.07, 0.05)),
  reveal: () => [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => pluck(f, i * 0.06, 0.09)),
  protect: () => { [880, 1108.7, 1318.5].forEach((f, i) => bell(f, i * 0.12, 0.04)); noise(0.9, { freq: 6000, q: 3, vol: 0.04 }); },
  out: () => [392, 349.23, 293.66, 220].forEach((f, i) => pluck(f, i * 0.14, 0.1)),
  victory: () => { [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => pluck(f, i * 0.09, 0.1)); [1046.5, 1568].forEach((f, i) => bell(f, 0.5 + i * 0.2, 0.06)); },
  turn: () => bell(1174.7, 0, 0.05),
  tap: () => tone(1500, 0.05, { vol: 0.04 }),
  error: () => { tone(220, 0.25, { type: 'triangle', vol: 0.1 }); tone(207, 0.25, { type: 'triangle', vol: 0.08, at: 0.06 }); },
};
export type Fx = keyof typeof fx;

export function play(name: Fx) {
  if (prefs.on) try { fx[name](); } catch { /* audio unavailable */ }
}

// A slow music box in D major pentatonic over a soft drone, generated live and never repeating.
const SCALE = [293.66, 329.63, 369.99, 440, 493.88, 587.33, 659.25, 739.99, 880];
function startMusic() {
  if (musicTimer != null) return;
  const c = ac();
  const drone = c.createOscillator();
  const dg = c.createGain();
  drone.frequency.value = 146.83;
  dg.gain.value = 0.05;
  drone.connect(dg).connect(musicBus);
  drone.start();
  let step = 0;
  let i = 4;
  const tick = () => {
    if (!prefs.on) return;
    i = Math.max(0, Math.min(SCALE.length - 1, i + Math.round((Math.random() - 0.5) * 4)));
    if (Math.random() < 0.8) pluck(SCALE[i], 0, 0.06, 'music');
    if (step % 8 === 0) pluck(SCALE[0] / 2, 0, 0.05, 'music');
    step++;
  };
  musicTimer = window.setInterval(tick, 620);
  stopMusic = () => {
    window.clearInterval(musicTimer!);
    musicTimer = null;
    dg.gain.setTargetAtTime(0, c.currentTime, 0.3);
    drone.stop(c.currentTime + 1.5);
  };
}
let stopMusic = () => {};

export function setSound(next: Partial<SoundPrefs>) {
  prefs = { ...prefs, ...next };
  localStorage.setItem(KEY, JSON.stringify(prefs));
  listeners.forEach((l) => l());
  if (prefs.on) { ac(); applyVolumes(); if (prefs.music > 0) startMusic(); else stopMusic(); }
  else { applyVolumes(); stopMusic(); }
}

/** Browsers hold audio until a gesture; start the music on the first one if sound was left on. */
export function armSound() {
  window.addEventListener('pointerdown', () => { if (prefs.on) setSound({}); }, { once: true });
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) void ctx.suspend(); else if (prefs.on) void ctx.resume();
  });
}

export const useSound = () => useSyncExternalStore((l) => (listeners.add(l), () => listeners.delete(l)), () => prefs);
