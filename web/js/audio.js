// Procedural WebAudio sound effects — synthesized, no audio files, no music.

import { getSettings, setSetting } from './settings.js';

const BASE_GAIN = 0.42;

let ctx = null;
let master = null;

const lastPlayed = {};      // throttle repeats per effect name

/** Must be called from a user gesture at least once (autoplay policy). */
export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = BASE_GAIN * getSettings().volume;
    master.connect(ctx.destination);
  } catch (e) { ctx = null; }
}

export function isMuted() { return getSettings().muted; }
export function setMuted(v) { setSetting('muted', !!v); }
export function setVolume(v) {
  setSetting('volume', Math.max(0, Math.min(1, v)));
  if (master) master.gain.value = BASE_GAIN * getSettings().volume;
}

function ready(name, minGap = 0.045) {
  if (!ctx || getSettings().muted) return false;
  const now = ctx.currentTime;
  if (lastPlayed[name] && now - lastPlayed[name] < minGap) return false;
  lastPlayed[name] = now;
  return true;
}

/** Single enveloped oscillator tone. */
function tone({ freq = 440, freqEnd = null, dur = 0.12, type = 'square', vol = 0.2, delay = 0 }) {
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (freqEnd) osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g); g.connect(master);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}

/** Filtered noise burst (impacts, whooshes). */
function noise({ dur = 0.15, vol = 0.25, freq = 1800, q = 0.7, type = 'lowpass', delay = 0 }) {
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const f = ctx.createBiquadFilter();
  f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f); f.connect(g); g.connect(master);
  src.start(t0);
}

const SCHOOL_TONES = {
  ember:      { freq: 220, freqEnd: 90,  type: 'sawtooth', noise: 900 },
  rime:       { freq: 880, freqEnd: 1400, type: 'sine',    noise: 4200 },
  storm:      { freq: 1200, freqEnd: 300, type: 'square',  noise: 2600 },
  blood:      { freq: 160, freqEnd: 60,  type: 'sawtooth', noise: 500 },
  necromancy: { freq: 320, freqEnd: 480, type: 'triangle', noise: 1200 },
  void:       { freq: 90,  freqEnd: 240, type: 'sine',     noise: 700 },
};

export const sfx = {
  hit() {
    if (!ready('hit')) return;
    noise({ dur: 0.07, vol: 0.16, freq: 2400 });
    tone({ freq: 190 + Math.random() * 60, freqEnd: 90, dur: 0.07, type: 'triangle', vol: 0.14 });
  },
  crit() {
    if (!ready('crit')) return;
    noise({ dur: 0.1, vol: 0.2, freq: 3400 });
    tone({ freq: 520, freqEnd: 140, dur: 0.13, type: 'square', vol: 0.16 });
    tone({ freq: 780, freqEnd: 220, dur: 0.1, type: 'square', vol: 0.1, delay: 0.03 });
  },
  kill() {
    if (!ready('kill', 0.09)) return;
    tone({ freq: 300, freqEnd: 40, dur: 0.28, type: 'sawtooth', vol: 0.2 });
    noise({ dur: 0.22, vol: 0.18, freq: 800 });
  },
  playerHit() {
    if (!ready('phit', 0.12)) return;
    tone({ freq: 130, freqEnd: 55, dur: 0.12, type: 'square', vol: 0.15 });
  },
  death() {
    if (!ready('death', 0.5)) return;
    tone({ freq: 220, freqEnd: 30, dur: 1.1, type: 'sawtooth', vol: 0.24 });
    tone({ freq: 110, freqEnd: 22, dur: 1.3, type: 'triangle', vol: 0.2, delay: 0.1 });
    noise({ dur: 0.9, vol: 0.12, freq: 400 });
  },
  chest() {
    if (!ready('chest', 0.15)) return;
    tone({ freq: 660, dur: 0.09, type: 'sine', vol: 0.16 });
    tone({ freq: 990, dur: 0.12, type: 'sine', vol: 0.14, delay: 0.07 });
  },
  chestOpen() {
    if (!ready('copen', 0.2)) return;
    noise({ dur: 0.18, vol: 0.14, freq: 1200 });
    tone({ freq: 440, dur: 0.1, type: 'sine', vol: 0.14, delay: 0.12 });
    tone({ freq: 660, dur: 0.12, type: 'sine', vol: 0.14, delay: 0.2 });
    tone({ freq: 880, dur: 0.16, type: 'sine', vol: 0.14, delay: 0.28 });
  },
  ring() {
    if (!ready('ring', 0.15)) return;
    tone({ freq: 1180, dur: 0.3, type: 'sine', vol: 0.14 });
    tone({ freq: 1770, dur: 0.24, type: 'sine', vol: 0.08, delay: 0.04 });
  },
  soul() {
    if (!ready('soul', 0.2)) return;
    tone({ freq: 240, freqEnd: 720, dur: 0.5, type: 'sine', vol: 0.16 });
    tone({ freq: 360, freqEnd: 1080, dur: 0.5, type: 'sine', vol: 0.1, delay: 0.06 });
  },
  cast(school) {
    if (!ready('cast', 0.08)) return;
    const t = SCHOOL_TONES[school] || SCHOOL_TONES.void;
    tone({ freq: t.freq, freqEnd: t.freqEnd, dur: 0.16, type: t.type, vol: 0.16 });
    noise({ dur: 0.12, vol: 0.1, freq: t.noise });
  },
  buy() {
    if (!ready('buy', 0.1)) return;
    tone({ freq: 880, dur: 0.06, type: 'sine', vol: 0.13 });
    tone({ freq: 1320, dur: 0.09, type: 'sine', vol: 0.11, delay: 0.05 });
  },
  equip() {
    if (!ready('equip', 0.1)) return;
    noise({ dur: 0.09, vol: 0.13, freq: 3000, type: 'highpass' });
    tone({ freq: 340, freqEnd: 240, dur: 0.08, type: 'triangle', vol: 0.12 });
  },
  ui() {
    if (!ready('ui', 0.05)) return;
    tone({ freq: 620, dur: 0.04, type: 'sine', vol: 0.07 });
  },
  banner() {
    if (!ready('banner', 0.4)) return;
    tone({ freq: 98, dur: 0.5, type: 'sawtooth', vol: 0.14 });
    tone({ freq: 147, dur: 0.5, type: 'sawtooth', vol: 0.1, delay: 0.05 });
  },
  ng() {
    if (!ready('ng', 0.5)) return;
    [220, 277, 330, 440].forEach((f, i) =>
      tone({ freq: f, dur: 0.5, type: 'triangle', vol: 0.14, delay: i * 0.14 }));
    noise({ dur: 0.8, vol: 0.06, freq: 600, delay: 0.3 });
  },
};
