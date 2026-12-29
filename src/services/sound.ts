/**
 * Synthesized Web Audio sound effects & optional Capacitor/Android haptic helper.
 */

let audioCtx: AudioContext | null = null;
let soundEnabled = true;
let musicEnabled = false;
let hapticsEnabled = true;
let musicTimer: number | null = null;
let musicStep = 0;

// Original calm parlor pentatonic progression (Hz) — zero external copyrighted audio.
const PARLOR_NOTES = [261.63, 329.63, 392.0, 493.88, 392.0, 329.63, 293.66, 392.0];

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    audioCtx = new Ctor();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playMusicTick() {
  if (!musicEnabled) return;
  const ctx = getCtx();
  if (!ctx || ctx.state !== 'running') return;
  const freq = PARLOR_NOTES[musicStep % PARLOR_NOTES.length];
  musicStep++;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.018, now + 0.16);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.65);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 1.7);
}

export function setMusicEnabled(enabled: boolean) {
  musicEnabled = enabled;
  if (typeof window === 'undefined') return;
  if (enabled) {
    if (musicTimer === null) {
      playMusicTick();
      musicTimer = window.setInterval(playMusicTick, 1750);
    }
  } else if (musicTimer !== null) {
    window.clearInterval(musicTimer);
    musicTimer = null;
  }
}

export function configureFeedback(sound: boolean, haptics: boolean, music = musicEnabled) {
  soundEnabled = sound;
  hapticsEnabled = haptics;
  setMusicEnabled(music);
}

export function vibrate(pattern: number | number[] = 18) {
  if (!hapticsEnabled) return;
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // Ignore unsupported platforms
  }
}

function playTone(
  freq: number,
  duration: number,
  type: OscillatorType = 'triangle',
  gainValue = 0.08,
  delay = 0,
  endFreq?: number,
) {
  if (!soundEnabled) return;
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
  }
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(gainValue, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

const DICE_SAMPLE_URLS = [
  '/assets/audio/dieThrow1.mp3',
  '/assets/audio/dieThrow2.mp3',
  '/assets/audio/dieThrow3.mp3',
];
const MOVE_SAMPLE_URL = '/assets/audio/chipLay1.mp3';

const decodedSamples = new Map<string, AudioBuffer>();
const loadingSamples = new Set<string>();
let lastDiceSampleIdx = -1;

async function preloadSample(url: string): Promise<void> {
  if (typeof window === 'undefined') return;
  if (decodedSamples.has(url) || loadingSamples.has(url)) return;
  const ctx = getCtx();
  if (!ctx) return;
  loadingSamples.add(url);
  try {
    const res = await fetch(url);
    if (!res.ok) return;
    const arrayBuf = await res.arrayBuffer();
    const audioBuf = await ctx.decodeAudioData(arrayBuf);
    decodedSamples.set(url, audioBuf);
  } catch {
    // Fallback will handle gracefully
  } finally {
    loadingSamples.delete(url);
  }
}

function preloadAllSamples() {
  for (const url of DICE_SAMPLE_URLS) {
    preloadSample(url).catch(() => {});
  }
  preloadSample(MOVE_SAMPLE_URL).catch(() => {});
}

// Kick off preload silently on browser load; re-attempted safely on first gesture.
if (typeof window !== 'undefined') {
  window.setTimeout(preloadAllSamples, 150);
}

function playSample(url: string, gainValue = 0.95, playbackRate = 1): boolean {
  const ctx = getCtx();
  const buf = ctx ? decodedSamples.get(url) : undefined;
  if (ctx && buf) {
    try {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.playbackRate.setValueAtTime(playbackRate, ctx.currentTime);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(gainValue, ctx.currentTime);
      src.connect(gain);
      gain.connect(ctx.destination);
      src.start(0);
      return true;
    } catch {
      // Fall through to HTMLAudioElement
    }
  }

  // Immediate HTMLAudio fallback (guarantees real recorded audio even on very first tap)
  try {
    const audio = new Audio(url);
    audio.volume = Math.max(0, Math.min(1, gainValue));
    audio.playbackRate = playbackRate;
    audio.play().catch(() => {});
    preloadSample(url).catch(() => {});
    return true;
  } catch {
    return false;
  }
}

export const sfx = {
  click() {
    playTone(520, 0.045, 'triangle', 0.045, 0, 380);
    vibrate(10);
  },

  roll() {
    vibrate([14, 26, 14, 16]);
    if (!soundEnabled) return;

    preloadAllSamples();

    let idx = Math.floor(Math.random() * DICE_SAMPLE_URLS.length);
    if (DICE_SAMPLE_URLS.length > 1 && idx === lastDiceSampleIdx) {
      idx = (idx + 1) % DICE_SAMPLE_URLS.length;
    }
    lastDiceSampleIdx = idx;

    const rate = 0.95 + Math.random() * 0.12;
    playSample(DICE_SAMPLE_URLS[idx], 0.95, rate);
  },

  move() {
    vibrate(14);
    if (!soundEnabled) return;
    const rate = 0.94 + Math.random() * 0.12;
    const played = playSample(MOVE_SAMPLE_URL, 0.72, rate);
    if (!played) {
      playTone(340, 0.07, 'sine', 0.055, 0, 490);
    }
  },

  capture() {
    playTone(620, 0.11, 'sawtooth', 0.06, 0, 290);
    playTone(440, 0.12, 'triangle', 0.08, 0.09, 760);
    vibrate([30, 35, 45]);
  },

  home() {
    playTone(523.25, 0.12, 'triangle', 0.08, 0);
    playTone(659.25, 0.12, 'triangle', 0.08, 0.09);
    playTone(783.99, 0.22, 'triangle', 0.09, 0.18);
    vibrate([20, 30, 25]);
  },

  tripleSix() {
    playTone(260, 0.14, 'sawtooth', 0.05, 0, 190);
    playTone(210, 0.22, 'sawtooth', 0.05, 0.13, 140);
    vibrate([45, 30, 45]);
  },

  noMove() {
    playTone(300, 0.11, 'sine', 0.05, 0, 220);
  },

  coin() {
    playTone(987.77, 0.09, 'sine', 0.07, 0);
    playTone(1318.51, 0.22, 'sine', 0.08, 0.07);
    vibrate(22);
  },

  win() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      playTone(n, idx === notes.length - 1 ? 0.45 : 0.16, 'triangle', 0.09, idx * 0.11);
    });
    vibrate([35, 40, 35, 40, 70]);
  },
};
