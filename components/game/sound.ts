/**
 * Original 8-bit music and the select blip, played live with Web Audio (no sound files).
 * Browsers only allow sound after a user gesture, so nothing plays until `unlock()` runs
 * from a click; until then `play()` only remembers which track is wanted.
 */
import type { Track } from "@/lib/game/music";

/** One loop. Each channel is a step list: a note ("C5"), "-" to hold the previous one, "." for rest. */
interface Song {
  bpm: number;
  lead: string;
  bass: string;
  /** k kick, s snare, h hat, . rest */
  drums: string;
  /** square duty for the lead: 0.125 thin … 0.5 round */
  duty: number;
}

const SONGS: Record<Track, Song> = {
  // cozy room at night: C Am F G
  main: {
    bpm: 100,
    duty: 0.25,
    lead:
      "E5 . G5 . A5 G5 E5 . C5 . E5 . D5 C5 A4 . F5 . A5 . G5 F5 E5 . D5 . G5 - - - . . " +
      "E5 . G5 . C6 B5 A5 G5 A5 . E5 . C5 D5 E5 . F5 E5 D5 . C5 . D5 . C5 - - - . . . .",
    bass:
      "C3 . G3 . C3 . G3 . A2 . E3 . A2 . E3 . F2 . C3 . F2 . C3 . G2 . D3 . G2 . D3 . " +
      "C3 . G3 . C3 . G3 . A2 . E3 . A2 . E3 . F2 . C3 . F2 . C3 . G2 . D3 . C3 . . . ",
    drums: "k . . . h . . . k . . . h . . . ",
  },
  // shopping street: bouncy F Bb C F
  shop: {
    bpm: 132,
    duty: 0.125,
    lead:
      "A4 C5 F5 . A5 . F5 . Bb4 D5 F5 . Bb5 . F5 . G4 C5 E5 . G5 . E5 C5 F5 . A5 . F5 . . . " +
      "D5 F5 A5 . D6 . A5 . D5 . F5 . Bb5 A5 G5 F5 E5 . G5 . C6 . E5 . F5 . C5 . F5 - . .",
    bass:
      "F2 . C3 . F2 . C3 . Bb2 . F3 . Bb2 . F3 . C3 . G3 . C3 . G3 . F2 . C3 . F2 . C3 . " +
      "D3 . A3 . D3 . A3 . Bb2 . F3 . Bb2 . F3 . C3 . G3 . C3 . G3 . F2 . C3 . F2 . . . ",
    drums: "k . h . k . h . ",
  },
  // a busy work week: driving Am F C G
  activity: {
    bpm: 150,
    duty: 0.5,
    lead:
      "A4 . C5 E5 A5 . E5 C5 F4 . A4 C5 F5 . C5 A4 G4 . C5 E5 G5 . E5 C5 G4 B4 D5 G5 B5 - G5 . " +
      "E5 E5 . E5 D5 C5 D5 E5 F5 . E5 . C5 . A4 . C5 D5 E5 G5 E5 D5 C5 . B4 . D5 . G5 - - .",
    bass:
      "A2 A2 A3 A2 A2 A2 A3 A2 F2 F2 F3 F2 F2 F2 F3 F2 C3 C3 C4 C3 C3 C3 C4 C3 G2 G2 G3 G2 G2 G2 G3 G2 " +
      "A2 A2 A3 A2 A2 A2 A3 A2 F2 F2 F3 F2 F2 F2 F3 F2 C3 C3 C4 C3 C3 C3 C4 C3 G2 G2 G3 G2 G2 . G2 .",
    drums: "k h s h k h s h ",
  },
  // an urgent mail lands: tense Dm Bb Gm A
  event: {
    bpm: 112,
    duty: 0.25,
    lead:
      "D5 . . F5 E5 . D5 . F5 . . D5 C5 . Bb4 . G4 . Bb4 . D5 . G5 . C#5 . E5 . A5 - - . " +
      "D5 F5 A5 . G5 F5 E5 D5 Bb4 D5 F5 . E5 D5 C5 Bb4 G4 Bb4 D5 G5 F5 E5 D5 . E5 . C#5 . A4 - - .",
    bass:
      "D2 D2 . D2 D2 D2 . D2 Bb1 Bb1 . Bb1 Bb1 Bb1 . Bb1 G1 G1 . G1 G1 G1 . G1 A1 A1 . A1 A1 A1 . A1 " +
      "D2 D2 . D2 D2 D2 . D2 Bb1 Bb1 . Bb1 Bb1 Bb1 . Bb1 G1 G1 . G1 G1 G1 . G1 A1 A1 . A1 A1 . A1 .",
    drums: "k . . k s . . . ",
  },
  // year-end: warm and slow C G Am F C G F C
  ending: {
    bpm: 92,
    duty: 0.25,
    lead:
      "G5 - - E5 C6 - - . B5 - A5 G5 D5 - - . E5 - C5 E5 A5 - G5 . F5 - E5 F5 A5 - - . " +
      "G5 - E5 G5 C6 - - . D6 - C6 B5 G5 - - . A5 - G5 F5 E5 - D5 . C5 - - - - - . .",
    bass:
      "C3 - - - G2 - - - G2 - - - D3 - - - A2 - - - E3 - - - F2 - - - C3 - - - " +
      "C3 - - - G2 - - - G2 - - - D3 - - - F2 - - - C3 - - - C3 - - - - - - - ",
    drums: "k . . . . . . . s . . . . . . . ",
  },
};

const MUTE_KEY = "em-muted";
const NOTE = /^([A-G])(#|b)?(-?\d)$/;
const SEMI: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

function freq(note: string): number {
  const m = NOTE.exec(note);
  if (!m) return 0;
  const semi = SEMI[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0) + (Number(m[3]) + 1) * 12;
  return 440 * 2 ** ((semi - 69) / 12);
}

/** Step list → per step either null or { f, steps } with the held length folded in. */
function parse(line: string): ({ f: number; steps: number } | null)[] {
  const tokens = line.trim().split(/\s+/);
  return tokens.map((t, i) => {
    if (t === "." || t === "-") return null;
    let steps = 1;
    while (tokens[i + steps] === "-") steps++;
    return { f: freq(t), steps };
  });
}

type Parsed = { song: Song; lead: ReturnType<typeof parse>; bass: ReturnType<typeof parse>; drums: string[] };
const parsed = new Map<Track, Parsed>();
const parsedSong = (t: Track): Parsed => {
  let p = parsed.get(t);
  if (!p) {
    const song = SONGS[t];
    p = { song, lead: parse(song.lead), bass: parse(song.bass), drums: song.drums.trim().split(/\s+/) };
    parsed.set(t, p);
  }
  return p;
};

class Chip {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private music: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private wave = new Map<number, PeriodicWave>();
  private track: Track | null = null;
  private wanted: Track | null = null;
  private step = 0;
  private next = 0;
  private timer: ReturnType<typeof setInterval> | null = null;
  private listeners = new Set<() => void>();
  muted = typeof localStorage !== "undefined" && localStorage.getItem(MUTE_KEY) === "1";

  /** Call from a click: creates or resumes the audio context, then starts the wanted track. */
  unlock() {
    if (typeof window === "undefined" || !("AudioContext" in window)) return;
    if (!this.ctx) {
      const ctx = new AudioContext();
      this.ctx = ctx;
      this.master = ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.6;
      this.master.connect(ctx.destination);
      this.music = ctx.createGain();
      this.music.gain.value = 0.32;
      this.music.connect(this.master);
      const len = ctx.sampleRate;
      this.noise = ctx.createBuffer(1, len, ctx.sampleRate);
      const d = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
    if (this.wanted !== this.track) this.start(this.wanted);
  }

  /** Switch the background music; null stops it. */
  play(track: Track | null) {
    this.wanted = track;
    if (this.ctx && track !== this.track) this.start(track);
  }

  /** The short blip for picking something. */
  select() {
    const ctx = this.ctx;
    if (!ctx || !this.master) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "square";
    o.frequency.setValueAtTime(988, t);
    o.frequency.setValueAtTime(1319, t + 0.04);
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + 0.11);
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    try {
      localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
    } catch {
      // storage can be unavailable (private mode); muting still works for this visit
    }
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(muted ? 0 : 0.6, this.ctx.currentTime, 0.05);
    this.listeners.forEach((l) => l());
  }

  subscribe = (l: () => void) => {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  };

  private start(track: Track | null) {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.track = track;
    if (!track || !this.ctx) return;
    this.step = 0;
    this.next = this.ctx.currentTime + 0.08;
    this.timer = setInterval(() => this.schedule(), 25);
  }

  private schedule() {
    const ctx = this.ctx;
    if (!ctx || !this.track) return;
    const { song, lead, bass, drums } = parsedSong(this.track);
    const stepLen = 60 / song.bpm / 2; // eighth notes
    while (this.next < ctx.currentTime + 0.15) {
      const t = this.next;
      const l = lead[this.step % lead.length];
      if (l) this.tone(this.pulse(song.duty), l.f, t, l.steps * stepLen * 0.92, 0.22);
      const b = bass[this.step % bass.length];
      if (b) this.tone("triangle", b.f, t, b.steps * stepLen * 0.95, 0.45);
      const d = drums[this.step % drums.length];
      if (d !== ".") this.drum(d, t);
      this.next += stepLen;
      this.step++;
    }
  }

  /** A square-like wave with the given duty, built once per duty. */
  private pulse(duty: number): PeriodicWave {
    let w = this.wave.get(duty);
    if (!w && this.ctx) {
      const n = 32;
      const real = new Float32Array(n);
      const imag = new Float32Array(n);
      for (let k = 1; k < n; k++) imag[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty);
      w = this.ctx.createPeriodicWave(real, imag);
      this.wave.set(duty, w);
    }
    return w!;
  }

  private tone(type: OscillatorType | PeriodicWave, f: number, t: number, dur: number, vol: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    if (typeof type === "string") o.type = type as OscillatorType;
    else o.setPeriodicWave(type);
    o.frequency.value = f;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.setValueAtTime(vol, t + Math.max(0.01, dur - 0.04));
    g.gain.linearRampToValueAtTime(0, t + dur);
    o.connect(g).connect(this.music!);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  private drum(kind: string, t: number) {
    const ctx = this.ctx!;
    if (kind === "k") {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.setValueAtTime(150, t);
      o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
      g.gain.setValueAtTime(0.7, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      o.connect(g).connect(this.music!);
      o.start(t);
      o.stop(t + 0.15);
      return;
    }
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const filter = ctx.createBiquadFilter();
    filter.type = kind === "h" ? "highpass" : "bandpass";
    filter.frequency.value = kind === "h" ? 7000 : 1800;
    const g = ctx.createGain();
    const len = kind === "h" ? 0.04 : 0.12;
    g.gain.setValueAtTime(kind === "h" ? 0.12 : 0.35, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + len);
    src.connect(filter).connect(g).connect(this.music!);
    src.start(t);
    src.stop(t + len + 0.01);
  }

  /** for runtime checks: what is actually playing */
  get playing() {
    return this.ctx?.state === "running" ? this.track : null;
  }
}

export const sound = new Chip();
