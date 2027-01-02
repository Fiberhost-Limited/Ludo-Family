export interface ClubMusicTrack {
  id: 'lofi_breeze' | 'royal_table' | 'festive_beat' | 'midnight_tea';
  title: string;
  mood: string;
  bpm: number;
  accent: string;
  notes: number[];
  bass: number[];
}

export const CLUB_MUSIC_TRACKS: ClubMusicTrack[] = [
  {
    id: 'lofi_breeze',
    title: 'Lo-Fi Breeze',
    mood: 'Chill Lounge',
    bpm: 78,
    accent: 'from-sky-400 to-indigo-500',
    notes: [261.63, 329.63, 392.0, 493.88, 392.0, 329.63, 293.66, 349.23],
    bass: [130.81, 130.81, 146.83, 146.83],
  },
  {
    id: 'royal_table',
    title: 'Royal Night',
    mood: 'Smooth Harp',
    bpm: 92,
    accent: 'from-amber-400 to-orange-500',
    notes: [293.66, 349.23, 440.0, 523.25, 440.0, 349.23, 329.63, 392.0],
    bass: [146.83, 110.0, 130.81, 110.0],
  },
  {
    id: 'festive_beat',
    title: 'Party Pulse',
    mood: 'Upbeat Club',
    bpm: 112,
    accent: 'from-fuchsia-400 to-pink-600',
    notes: [329.63, 392.0, 493.88, 587.33, 523.25, 493.88, 392.0, 440.0],
    bass: [164.81, 196.0, 146.83, 164.81],
  },
  {
    id: 'midnight_tea',
    title: 'Midnight Tea',
    mood: 'Calm Chimes',
    bpm: 68,
    accent: 'from-emerald-400 to-teal-500',
    notes: [220.0, 261.63, 329.63, 392.0, 329.63, 293.66, 261.63, 220.0],
    bass: [110.0, 110.0, 130.81, 98.0],
  },
];

export function getMusicTrackById(id: string): ClubMusicTrack {
  return CLUB_MUSIC_TRACKS.find((t) => t.id === id) ?? CLUB_MUSIC_TRACKS[0];
}

/**
 * Lightweight Web Audio synthesizer for royalty-free looping club lounge music.
 * Zero external audio assets needed; works smoothly offline & in mobile webviews.
 */
class ClubMusicEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private timer: number | null = null;
  private step = 0;
  private trackId: ClubMusicTrack['id'] = 'lofi_breeze';
  private volume = 0.28;
  private playing = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(freq: number, duration: number, type: OscillatorType, gainAmt: number) {
    const ctx = this.ctx;
    const master = this.masterGain;
    if (!ctx || !master) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(gainAmt, now + 0.035);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(g);
    g.connect(master);
    osc.start(now);
    osc.stop(now + duration + 0.05);
  }

  private scheduleLoop() {
    this.clearTimer();
    const track = getMusicTrackById(this.trackId);
    const intervalMs = Math.round((60 / track.bpm) * 500);
    const tick = () => {
      if (!this.playing) return;
      const note = track.notes[this.step % track.notes.length];
      this.playTone(note, intervalMs / 820, track.id === 'festive_beat' ? 'triangle' : 'sine', 0.24);
      if (this.step % 2 === 0) {
        const bass = track.bass[Math.floor(this.step / 2) % track.bass.length];
        this.playTone(bass, intervalMs / 460, 'sine', 0.16);
      }
      if (track.id === 'festive_beat' && this.step % 4 === 0) {
        // Soft warm kick thump
        this.playTone(72, 0.16, 'sine', 0.28);
      }
      this.step += 1;
    };
    tick();
    this.timer = window.setInterval(tick, intervalMs);
  }

  private clearTimer() {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
  }

  play(trackId?: string) {
    if (trackId) {
      this.trackId = getMusicTrackById(trackId).id;
    }
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.playing = true;
    this.scheduleLoop();
  }

  stop() {
    this.playing = false;
    this.clearTimer();
  }

  setTrack(trackId: string) {
    const next = getMusicTrackById(trackId).id;
    this.trackId = next;
    this.step = 0;
    if (this.playing) {
      this.scheduleLoop();
    }
  }

  setVolume(val: number) {
    this.volume = Math.max(0, Math.min(0.6, val));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.05);
    }
  }

  isPlaying() {
    return this.playing;
  }
}

export const clubMusic = new ClubMusicEngine();
