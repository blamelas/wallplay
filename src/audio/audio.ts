/**
 * WALLPLAY audio — 100% procedural, original, generated in the browser.
 * No samples, no external audio, no royalties. Web Audio API only.
 */
export type SongId =
  | 'home'
  | 'lava'
  | 'monster'
  | 'sky'
  | 'jungle'
  | 'bubbles'
  | 'dance'
  | 'paint'
  | 'ninja'
  | 'results'
  | 'orchestra'
  | 'garden'
  | 'light'
  | 'universe'
  | 'sculpture'
  | 'lazyDream'
  | 'lazyCosmic'
  | 'lazyAquarium'
  | 'lazyCloud'
  | 'none';

export type SfxName =
  | 'jump' | 'land' | 'pop' | 'coin' | 'collect' | 'sparkle' | 'success' | 'soft'
  | 'whoosh' | 'splash' | 'giggle' | 'bonk' | 'tick' | 'shuriken' | 'paint'
  | 'roar' | 'boing' | 'heart' | 'hover' | 'select' | 'start' | 'star'
  | 'bubbleGiant' | 'fire' | 'drum' | 'swing';

interface SongDef {
  bpm: number;
  root: number;
  scale: number[];
  progression: number[];
  timbre: 'pluck' | 'marimba' | 'bell' | 'flute' | 'pizz' | 'glass';
  drums: 'none' | 'soft' | 'tribal' | 'funk' | 'taiko' | 'disco' | 'tick';
  bass: 'round' | 'pluck' | 'sub' | 'wood';
  pad: boolean;
  arp: boolean;
  ambient: 'night' | 'fire' | 'wind' | 'jungle' | 'water' | 'sparkle' | 'nightwind' | 'none';
  energy: number;
}

const SONGS: Record<Exclude<SongId, 'none'>, SongDef> = {
  home: {
    bpm: 76, root: 62, scale: [0, 2, 4, 7, 9], progression: [0, 4, 5, 3],
    timbre: 'glass', drums: 'soft', bass: 'round', pad: true, arp: false,
    ambient: 'night', energy: 0.25,
  },
  lava: {
    bpm: 110, root: 55, scale: [0, 3, 5, 7, 10], progression: [0, 3, 4, 2],
    timbre: 'marimba', drums: 'tribal', bass: 'sub', pad: true, arp: false,
    ambient: 'fire', energy: 0.75,
  },
  monster: {
    bpm: 124, root: 60, scale: [0, 2, 4, 7, 9], progression: [0, 5, 3, 4],
    timbre: 'pizz', drums: 'funk', bass: 'pluck', pad: false, arp: true,
    ambient: 'wind', energy: 0.8,
  },
  sky: {
    bpm: 88, root: 64, scale: [0, 2, 4, 7, 9], progression: [0, 4, 2, 5],
    timbre: 'bell', drums: 'soft', bass: 'round', pad: true, arp: true,
    ambient: 'wind', energy: 0.4,
  },
  jungle: {
    bpm: 102, root: 57, scale: [0, 2, 3, 5, 7, 10], progression: [0, 3, 4, 2],
    timbre: 'flute', drums: 'tribal', bass: 'wood', pad: true, arp: false,
    ambient: 'jungle', energy: 0.6,
  },
  bubbles: {
    bpm: 92, root: 65, scale: [0, 2, 4, 7, 9], progression: [0, 5, 3, 4],
    timbre: 'glass', drums: 'tick', bass: 'round', pad: true, arp: true,
    ambient: 'water', energy: 0.35,
  },
  dance: {
    bpm: 116, root: 57, scale: [0, 2, 3, 5, 7, 10], progression: [0, 5, 3, 4],
    timbre: 'pizz', drums: 'disco', bass: 'pluck', pad: false, arp: true,
    ambient: 'sparkle', energy: 0.9,
  },
  paint: {
    bpm: 68, root: 60, scale: [0, 2, 4, 7, 9], progression: [0, 3, 4, 5],
    timbre: 'glass', drums: 'none', bass: 'round', pad: true, arp: false,
    ambient: 'sparkle', energy: 0.2,
  },
  ninja: {
    bpm: 128, root: 50, scale: [0, 2, 3, 5, 7, 8, 10], progression: [0, 5, 3, 6],
    timbre: 'pluck', drums: 'taiko', bass: 'sub', pad: false, arp: false,
    ambient: 'nightwind', energy: 0.85,
  },
  results: {
    bpm: 104, root: 60, scale: [0, 2, 4, 7, 9], progression: [0, 4, 5, 3],
    timbre: 'bell', drums: 'tick', bass: 'round', pad: true, arp: true,
    ambient: 'sparkle', energy: 0.5,
  },
  orchestra: {
    bpm: 96, root: 62, scale: [0, 2, 3, 5, 7, 10], progression: [0, 4, 3, 5],
    timbre: 'glass', drums: 'soft', bass: 'round', pad: true, arp: false,
    ambient: 'sparkle', energy: 0.6,
  },
  garden: {
    bpm: 72, root: 67, scale: [0, 2, 4, 7, 9], progression: [0, 3, 4, 5],
    timbre: 'flute', drums: 'none', bass: 'round', pad: true, arp: true,
    ambient: 'jungle', energy: 0.25,
  },
  light: {
    bpm: 84, root: 64, scale: [0, 2, 4, 7, 9], progression: [0, 4, 3, 5],
    timbre: 'glass', drums: 'none', bass: 'round', pad: true, arp: false,
    ambient: 'sparkle', energy: 0.3,
  },
  universe: {
    bpm: 68, root: 60, scale: [0, 2, 4, 7, 9], progression: [0, 5, 3, 4],
    timbre: 'bell', drums: 'none', bass: 'round', pad: true, arp: false,
    ambient: 'nightwind', energy: 0.2,
  },
  sculpture: {
    bpm: 76, root: 65, scale: [0, 2, 4, 7, 9], progression: [0, 4, 3, 5],
    timbre: 'marimba', drums: 'soft', bass: 'round', pad: true, arp: false,
    ambient: 'sparkle', energy: 0.3,
  },
  lazyDream: {
    bpm: 58, root: 60, scale: [0, 2, 4, 7, 9], progression: [0, 5, 3, 4],
    timbre: 'glass', drums: 'none', bass: 'round', pad: true, arp: true,
    ambient: 'nightwind', energy: 0.14,
  },
  lazyCosmic: {
    bpm: 52, root: 57, scale: [0, 3, 5, 7, 10], progression: [0, 4, 5, 2],
    timbre: 'bell', drums: 'none', bass: 'round', pad: true, arp: false,
    ambient: 'nightwind', energy: 0.12,
  },
  lazyAquarium: {
    bpm: 64, root: 59, scale: [0, 2, 3, 7, 9], progression: [0, 3, 4, 5],
    timbre: 'glass', drums: 'tick', bass: 'round', pad: true, arp: true,
    ambient: 'water', energy: 0.2,
  },
  lazyCloud: {
    bpm: 68, root: 65, scale: [0, 2, 4, 7, 9], progression: [0, 4, 3, 5],
    timbre: 'flute', drums: 'none', bass: 'round', pad: true, arp: true,
    ambient: 'sparkle', energy: 0.18,
  },
};

const DRUM_PATTERNS: Record<SongDef['drums'], number[][]> = {
  none: [[], [], [], []],
  soft: [[1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0], [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0], []],
  tribal: [[1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 0], [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0], [1, 0, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1, 0, 1, 1, 0], [0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0]],
  funk: [[1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0], [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1], [1, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1, 0], [0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0]],
  taiko: [[1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1], [0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 1, 0], [0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0], [1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 1, 0]],
  disco: [[1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1], [1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 1, 1], [0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0]],
  tick: [[1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0], [], [0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0], []],
};

const midiToFreq = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

export class AudioEngine {
  ctx: AudioContext | null = null;
  private master!: GainNode;
  private musicBus!: GainNode;
  private sfxBus!: GainNode;
  private comp!: DynamicsCompressorNode;
  private reverbSend!: GainNode;
  private delaySend!: GainNode;
  private recordDest: MediaStreamAudioDestinationNode | null = null;
  private lastBodyAccent = 0;
  private noiseBuffer: AudioBuffer | null = null;
  private songId: SongId = 'none';
  private song: SongDef | null = null;
  private timer: number | null = null;
  private nextNoteTime = 0;
  private step = 0;
  private bar = 0;
  private motif: number[] = [];
  private melodyGate: boolean[] = [];
  private energy = 0.3;
  private ambientNodes: Array<AudioScheduledSourceNode> = [];
  private ambientGains: GainNode[] = [];
  private switchTimer: number | null = null;
  private volumes = { master: 0.85, music: 0.7, sfx: 0.9, muted: false };
  unlocked = false;
  private rngState = 1234567;

  get ready() {
    return !!this.ctx && this.ctx.state === 'running';
  }

  async unlock() {
    if (!this.ctx) {
      try {
        const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        this.ctx = new AC({ latencyHint: 'interactive' });
        this.setupGraph();
      } catch (err) {
        console.warn('Web Audio unavailable', err);
        return;
      }
    }
    try {
      await this.ctx.resume();
    } catch {
      /* ignore */
    }
    this.unlocked = this.ctx.state === 'running';
    if (this.songId !== 'none' && !this.timer) this.startSong(this.songId, true);
  }

  private setupGraph() {
    const ctx = this.ctx!;
    this.master = ctx.createGain();
    this.comp = ctx.createDynamicsCompressor();
    this.comp.threshold.value = -18;
    this.comp.knee.value = 18;
    this.comp.ratio.value = 5;
    this.comp.attack.value = 0.004;
    this.comp.release.value = 0.22;
    this.musicBus = ctx.createGain();
    this.sfxBus = ctx.createGain();
    this.musicBus.connect(this.comp);
    this.sfxBus.connect(this.comp);
    this.comp.connect(this.master);
    this.master.connect(ctx.destination);
    // shared space: a small convolution room and a soft echo
    const convolver = ctx.createConvolver();
    const seconds = 2.2;
    const impulse = ctx.createBuffer(2, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
    for (let channel = 0; channel < 2; channel++) {
      const data = impulse.getChannelData(channel);
      for (let i = 0; i < data.length; i++) {
        const p = i / data.length;
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - p, 3.2) * (channel ? 0.7 : 0.85);
      }
    }
    convolver.buffer = impulse;
    this.reverbSend = ctx.createGain();
    this.reverbSend.gain.value = 0.16;
    const reverbOut = ctx.createGain();
    reverbOut.gain.value = 0.55;
    this.musicBus.connect(this.reverbSend).connect(convolver).connect(reverbOut).connect(this.master);
    this.delaySend = ctx.createGain();
    this.delaySend.gain.value = 0.08;
    const delay = ctx.createDelay(1);
    delay.delayTime.value = 0.31;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.24;
    const delayOut = ctx.createGain();
    delayOut.gain.value = 0.4;
    this.musicBus.connect(this.delaySend).connect(delay).connect(delayOut).connect(this.master);
    delay.connect(feedback).connect(delay);
    this.applyVolumes();
    const len = Math.floor(ctx.sampleRate * 2);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = 0.96 * last + 0.04 * white;
      data[i] = last * 2.2;
    }
    this.noiseBuffer = buf;
  }

  setVolumes(v: { master: number; music: number; sfx: number; muted: boolean }) {
    this.volumes = { ...v };
    this.applyVolumes();
  }

  private applyVolumes() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const m = this.volumes.muted ? 0 : this.volumes.master;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setTargetAtTime(m, t, 0.08);
    this.musicBus.gain.setTargetAtTime(this.volumes.music * 0.42, t, 0.08);
    this.sfxBus.gain.setTargetAtTime(this.volumes.sfx * 0.62, t, 0.08);
  }

  setEnergy(e: number) {
    this.energy = Math.max(0, Math.min(1, e));
  }

  // ---------------------------------------------------------------- music
  setSong(id: SongId, immediate = false) {
    if (id === this.songId) return;
    this.songId = id;
    if (!this.ctx) return;
    if (this.switchTimer) {
      clearTimeout(this.switchTimer);
      this.switchTimer = null;
    }
    this.stopSong();
    if (id === 'none') return;
    const begin = () => {
      if (this.songId !== id) return;
      this.startSong(id, immediate);
    };
    if (immediate) begin();
    else {
      this.musicBus.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.12);
      this.switchTimer = window.setTimeout(begin, 380);
    }
  }

  private startSong(id: Exclude<SongId, 'none'>, immediate: boolean) {
    if (!this.ctx) return;
    const def = SONGS[id];
    if (!def) return;
    this.song = def;
    this.step = 0;
    this.bar = 0;
    this.seedMotif();
    this.nextNoteTime = this.ctx.currentTime + 0.08;
    if (immediate || this.musicBus.gain.value < 0.01) {
      this.musicBus.gain.cancelScheduledValues(this.ctx.currentTime);
      this.musicBus.gain.setValueAtTime(0.0001, this.ctx.currentTime);
      this.musicBus.gain.setTargetAtTime(this.volumes.music * 0.42, this.ctx.currentTime, 0.5);
    }
    this.startAmbient(def.ambient);
    if (this.timer) clearInterval(this.timer);
    this.timer = window.setInterval(() => this.scheduler(), 25);
    this.scheduler();
  }

  private stopSong() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.stopAmbient();
    this.song = null;
  }

  private seedMotif() {
    // a gentle deterministic motif from the song's own scale
    this.rngState = (this.rngState * 1664525 + 1013904223) >>> 0;
    const rand = () => {
      this.rngState = (this.rngState * 1664525 + 1013904223) >>> 0;
      return this.rngState / 4294967296;
    };
    this.motif = [];
    this.melodyGate = [];
    const contour = [0, 2, 1, 4, 3, 2, 4, 1, 2, 0, 3, 4, 2, 1, 3, 0];
    for (let i = 0; i < 16; i++) {
      const gate = rand() < (i % 4 === 0 ? 0.75 : i % 2 === 0 ? 0.45 : 0.22);
      this.melodyGate.push(gate);
      this.motif.push(contour[i] + (rand() < 0.2 ? 1 : 0));
    }
  }

  private scheduler() {
    const ctx = this.ctx;
    const song = this.song;
    if (!ctx || !song) return;
    if (ctx.state !== 'running') return;
    const stepDur = 60 / song.bpm / 4;
    if (this.nextNoteTime < ctx.currentTime - 0.2) this.nextNoteTime = ctx.currentTime + 0.05;
    while (this.nextNoteTime < ctx.currentTime + 0.18) {
      this.scheduleStep(this.step, this.nextNoteTime, stepDur);
      this.nextNoteTime += stepDur;
      this.step++;
      if (this.step >= 16) {
        this.step = 0;
        this.bar++;
      }
    }
  }

  private chordAt(bar: number): number[] {
    const s = this.song!;
    const rootDeg = s.progression[bar % s.progression.length];
    const idx = ((rootDeg % s.scale.length) + s.scale.length) % s.scale.length;
    const notes: number[] = [];
    for (const step of [0, 2, 4]) {
      const si = (idx + step) % s.scale.length;
      const oct = Math.floor((idx + step) / s.scale.length) * 12;
      notes.push(s.root + s.scale[si] + oct);
    }
    return notes;
  }

  private scheduleStep(step: number, t: number, stepDur: number) {
    const s = this.song;
    if (!s) return;
    const bar = this.bar;
    const chord = this.chordAt(bar);
    const energy = Math.max(0.12, Math.min(1, (this.energy + s.energy) / 2));
    const pat = DRUM_PATTERNS[s.drums];
    // percussion
    if (pat[0][step]) this.kick(t, s.drums === 'taiko' ? 0.16 : 0.1);
    if (pat[1][step]) this.snare(t, 0.055);
    if (pat[2][step]) this.hat(t, 0.028);
    if (pat[3][step]) this.wood(t, s.drums === 'taiko' ? 0.06 : 0.04);
    if (energy > 0.65 && s.drums !== 'none' && step % 2 === 1 && Math.random() < 0.22) this.hat(t, 0.012);

    // bass
    if (step % 4 === 0) {
      const note = chord[0] - 24 + (step === 8 ? 0 : 0);
      this.bass(note, t, stepDur * 3.4, s.bass, 0.16);
      if (energy > 0.62 && step === 14) this.bass(chord[2] - 24, t + stepDur * 0.5, stepDur * 0.9, s.bass, 0.1);
    }

    // pad on bar start
    if (s.pad && step === 0) {
      for (const n of chord) this.pad(n, t, stepDur * 15, 0.032 + energy * 0.012);
    }

    // arpeggio
    if (s.arp && step % 2 === 0) {
      const idx = (step / 2) % 4;
      const n = chord[idx % chord.length] + 12 + (idx === 3 ? 12 : 0);
      this.pluck(n, t, 0.32, 0.035, s.timbre);
    }

    // melody
    if (this.melodyGate[step] && energy > 0.2) {
      const deg = this.motif[step];
      const chordOffset = chord[0] - s.root;
      const idx = (deg + Math.round(chordOffset / 3)) % s.scale.length;
      const note = s.root + s.scale[(idx + s.scale.length) % s.scale.length] + 12 + (deg >= 4 ? 12 : 0);
      const swing = step % 2 === 0 ? 0 : stepDur * 0.28;
      this.lead(note, t + swing, 0.5, 0.045 + energy * 0.02, s.timbre);
      if (energy > 0.8 && step % 8 === 0) this.lead(note + 7, t + stepDur * 2, 0.4, 0.028, s.timbre);
    }

    // ambient sparkle / nature
    if (step === 0 && bar % 2 === 0) {
      if (s.ambient === 'jungle' && Math.random() < 0.7) this.chirp(t + Math.random() * stepDur * 8);
      if (s.ambient === 'fire' && Math.random() < 0.8) this.crackle(t + Math.random() * stepDur * 8);
      if (s.ambient === 'water' && Math.random() < 0.6) this.drop(t + Math.random() * stepDur * 8);
      if (s.ambient === 'sparkle' && Math.random() < 0.5) this.pluck(s.root + 24 + s.scale[(bar * 3) % s.scale.length], t + stepDur * 6, 0.5, 0.02, 'glass');
    }
  }

  private startAmbient(kind: SongDef['ambient']) {
    if (!this.ctx || kind === 'none') return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    let level = 0.018;
    filter.type = 'lowpass';
    filter.frequency.value = 500;
    if (kind === 'wind' || kind === 'nightwind') {
      filter.type = 'bandpass';
      filter.frequency.value = 420;
      filter.Q.value = 0.5;
      level = 0.02;
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.value = 0.09;
      lfoGain.gain.value = 220;
      lfo.connect(lfoGain).connect(filter.frequency);
      lfo.start();
      this.ambientNodes.push(lfo);
    } else if (kind === 'fire') {
      filter.type = 'lowpass';
      filter.frequency.value = 700;
      level = 0.02;
    } else if (kind === 'water') {
      filter.type = 'lowpass';
      filter.frequency.value = 300;
      level = 0.024;
    } else if (kind === 'jungle') {
      filter.type = 'bandpass';
      filter.frequency.value = 900;
      filter.Q.value = 0.4;
      level = 0.012;
    } else if (kind === 'sparkle') {
      filter.type = 'highpass';
      filter.frequency.value = 2000;
      level = 0.006;
    } else if (kind === 'night') {
      filter.type = 'lowpass';
      filter.frequency.value = 380;
      level = 0.012;
    }
    src.connect(filter).connect(gain).connect(this.musicBus);
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.setTargetAtTime(this.volumes.music * level, ctx.currentTime, 1.2);
    try {
      src.start();
    } catch {
      /* ignore */
    }
    this.ambientNodes.push(src);
    this.ambientGains.push(gain);
  }

  private stopAmbient() {
    const ctx = this.ctx;
    for (const g of this.ambientGains) {
      try {
        g.gain.setTargetAtTime(0.0001, ctx!.currentTime, 0.2);
      } catch {
        /* ignore */
      }
    }
    window.setTimeout(() => {
      for (const n of this.ambientNodes) {
        try {
          n.stop();
        } catch {
          /* ignore */
        }
      }
      this.ambientNodes = [];
      this.ambientGains = [];
    }, 400);
  }

  // ------------------------------------------------------------- instruments
  private note(
    freq: number,
    t: number,
    dur: number,
    gain: number,
    type: OscillatorType,
    opts: { attack?: number; release?: number; filter?: number; detune?: number; bus?: 'music' | 'sfx' } = {},
  ) {
    const ctx = this.ctx;
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    const filt = ctx.createBiquadFilter();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), t);
    if (opts.detune) osc.detune.value = opts.detune;
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(opts.filter ?? 4200, t);
    filt.frequency.exponentialRampToValueAtTime(Math.max(200, (opts.filter ?? 4200) * 0.45), t + dur);
    const attack = Math.min(opts.attack ?? 0.01, dur * 0.5);
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(Math.max(0.0002, gain), t + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(attack + 0.03, dur));
    osc.connect(filt).connect(env).connect(this.busNode(opts.bus));
    osc.start(t);
    osc.stop(t + Math.max(attack + 0.04, dur) + 0.05);
  }

  private busNode(bus: 'music' | 'sfx' = 'music') {
    return bus === 'music' ? this.musicBus : this.sfxBus;
  }

  private noiseBurst(t: number, dur: number, gain: number, type: BiquadFilterType, freq: number, bus: 'music' | 'sfx' = 'sfx', q = 1) {
    const ctx = this.ctx;
    if (!ctx || !this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(bus === 'music' ? this.musicBus : this.sfxBus);
    src.start(t, Math.random() * 1.5, dur + 0.05);
  }

  private kick(t: number, gain: number) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(46, t + 0.14);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    o.connect(g).connect(this.musicBus);
    o.start(t);
    o.stop(t + 0.24);
  }

  private snare(t: number, gain: number) {
    this.noiseBurst(t, 0.12, gain, 'bandpass', 1800, 'music', 0.8);
    if (!this.ctx) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(210, t);
    g.gain.setValueAtTime(gain * 0.5, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    o.connect(g).connect(this.musicBus);
    o.start(t);
    o.stop(t + 0.12);
  }

  private hat(t: number, gain: number) {
    this.noiseBurst(t, 0.045, gain, 'highpass', 7500, 'music', 0.7);
  }

  private wood(t: number, gain: number) {
    if (!this.ctx) return;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(880, t);
    o.frequency.exponentialRampToValueAtTime(560, t + 0.05);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
    o.connect(g).connect(this.musicBus);
    o.start(t);
    o.stop(t + 0.1);
  }

  private bass(note: number, t: number, dur: number, kind: SongDef['bass'], gain: number) {
    const f = midiToFreq(note);
    if (kind === 'sub') {
      this.note(f, t, dur, gain, 'sine', { filter: 320, attack: 0.02 });
      this.note(f * 2, t, dur * 0.7, gain * 0.25, 'triangle', { filter: 600, attack: 0.02 });
    } else if (kind === 'pluck') {
      this.note(f, t, Math.min(0.3, dur), gain, 'triangle', { filter: 900, attack: 0.005 });
    } else if (kind === 'wood') {
      this.note(f, t, Math.min(0.24, dur), gain, 'triangle', { filter: 700, attack: 0.005 });
      this.noiseBurst(t, 0.03, gain * 0.25, 'lowpass', 400, 'music');
    } else {
      this.note(f, t, dur, gain, 'sine', { filter: 600, attack: 0.03 });
    }
  }

  private pad(note: number, t: number, dur: number, gain: number) {
    const f = midiToFreq(note);
    this.note(f, t, dur, gain, 'sine', { filter: 1800, attack: 0.5, release: 1.2, detune: -4 });
    this.note(f * 1.005, t, dur, gain * 0.6, 'triangle', { filter: 1600, attack: 0.6, release: 1.2, detune: 4 });
  }

  private pluck(note: number, t: number, dur: number, gain: number, timbre: SongDef['timbre']) {
    const f = midiToFreq(note);
    if (timbre === 'marimba') {
      this.note(f, t, dur, gain * 1.1, 'sine', { filter: 5000, attack: 0.004 });
      this.note(f * 4, t, dur * 0.18, gain * 0.25, 'sine', { filter: 8000, attack: 0.002 });
    } else if (timbre === 'bell' || timbre === 'glass') {
      this.note(f, t, dur * 1.2, gain, 'sine', { filter: 9000, attack: 0.004 });
      this.note(f * 2.76, t, dur * 0.7, gain * 0.3, 'sine', { filter: 11000, attack: 0.002 });
    } else if (timbre === 'flute') {
      this.note(f, t, dur * 1.1, gain, 'sine', { filter: 2600, attack: 0.06 });
      this.note(f * 2, t, dur * 0.8, gain * 0.12, 'triangle', { filter: 3000, attack: 0.06 });
    } else if (timbre === 'pizz') {
      this.note(f, t, dur * 0.6, gain, 'triangle', { filter: 1800, attack: 0.004 });
    } else {
      this.note(f, t, dur, gain, 'triangle', { filter: 3200, attack: 0.004 });
    }
  }

  private lead(note: number, t: number, dur: number, gain: number, timbre: SongDef['timbre']) {
    const f = midiToFreq(note);
    if (timbre === 'flute') {
      this.note(f, t, dur, gain, 'sine', { filter: 2200, attack: 0.05 });
      this.note(f * 2, t, dur * 0.8, gain * 0.1, 'sine', { filter: 2800, attack: 0.05 });
    } else if (timbre === 'pizz' || timbre === 'pluck') {
      this.note(f, t, dur * 0.6, gain, 'triangle', { filter: 2400, attack: 0.004 });
    } else {
      this.note(f, t, dur, gain, 'sine', { filter: 6000, attack: 0.006 });
      this.note(f * 2.01, t, dur * 0.5, gain * 0.2, 'sine', { filter: 6000, attack: 0.004 });
    }
  }

  private chirp(t: number) {
    if (!this.ctx) return;
    const base = 1400 + Math.random() * 900;
    this.note(base, t, 0.05, 0.012, 'sine', { bus: 'music', filter: 6000, attack: 0.005 });
    this.note(base * 1.35, t + 0.07, 0.06, 0.01, 'sine', { bus: 'music', filter: 7000, attack: 0.005 });
  }

  private crackle(t: number) {
    this.noiseBurst(t, 0.04 + Math.random() * 0.05, 0.012, 'bandpass', 900 + Math.random() * 1800, 'music', 2);
  }

  private drop(t: number) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(760 + Math.random() * 500, t);
    o.frequency.exponentialRampToValueAtTime(360, t + 0.12);
    g.gain.setValueAtTime(0.008, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    o.connect(g).connect(this.musicBus);
    o.start(t);
    o.stop(t + 0.18);
  }

  // ------------------------------------------------------------------- sfx
  sfx(name: SfxName, opts: { pitch?: number; volume?: number } = {}) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime + 0.001;
    const p = opts.pitch ?? 1;
    const v = opts.volume ?? 1;
    const note = (midi: number, dur: number, gain: number, type: OscillatorType = 'sine', filter = 5000) =>
      this.note(midiToFreq(midi) * p, t, dur, gain * v, type, { filter, attack: 0.004, bus: 'sfx' });
    switch (name) {
      case 'jump':
        note(64, 0.16, 0.13, 'sine');
        note(71, 0.12, 0.08, 'triangle');
        this.noiseBurst(t, 0.1, 0.02 * v, 'highpass', 2200);
        break;
      case 'land':
        note(38, 0.16, 0.16, 'sine');
        this.noiseBurst(t, 0.09, 0.04 * v, 'lowpass', 600);
        break;
      case 'pop':
        note(76 + Math.random() * 8, 0.07, 0.14, 'sine');
        this.noiseBurst(t, 0.05, 0.05 * v, 'bandpass', 2000, 'sfx', 2);
        break;
      case 'bubbleGiant':
        note(45, 0.3, 0.16, 'sine');
        note(57, 0.35, 0.09, 'triangle');
        this.noiseBurst(t, 0.3, 0.05 * v, 'lowpass', 900);
        break;
      case 'coin':
        note(79, 0.09, 0.1, 'triangle');
        note(84, 0.16, 0.09, 'triangle');
        break;
      case 'collect':
        [72, 76, 79, 84].forEach((n, i) => this.note(midiToFreq(n * p), t + i * 0.055, 0.16, 0.06 * v, 'triangle', { filter: 6000, attack: 0.003, bus: 'sfx' }));
        break;
      case 'star':
        [84, 88, 91].forEach((n, i) => this.note(midiToFreq(n * p), t + i * 0.04, 0.3, 0.05 * v, 'sine', { filter: 9000, attack: 0.002, bus: 'sfx' }));
        break;
      case 'sparkle':
        for (let i = 0; i < 5; i++) this.note(midiToFreq(84 + Math.random() * 14) * p, t + i * 0.03, 0.2, 0.025 * v, 'sine', { filter: 9000, attack: 0.002, bus: 'sfx' });
        break;
      case 'success':
        [60, 64, 67, 72].forEach((n, i) => {
          this.note(midiToFreq(n * p), t + i * 0.12, 0.5, 0.08 * v, 'triangle', { filter: 4000, attack: 0.01, bus: 'sfx' });
          this.note(midiToFreq(n * 2 * p), t + i * 0.12, 0.3, 0.03 * v, 'sine', { filter: 8000, attack: 0.01, bus: 'sfx' });
        });
        break;
      case 'soft':
        note(62, 0.2, 0.08, 'triangle');
        this.note(midiToFreq(57 * p), t + 0.12, 0.28, 0.06 * v, 'sine', { filter: 1800, attack: 0.01, bus: 'sfx' });
        break;
      case 'whoosh':
        this.noiseBurst(t, 0.32, 0.08 * v, 'bandpass', 700, 'sfx', 0.6);
        break;
      case 'swing':
        this.noiseBurst(t, 0.18, 0.06 * v, 'bandpass', 1200, 'sfx', 1.2);
        break;
      case 'splash':
        this.noiseBurst(t, 0.28, 0.09 * v, 'lowpass', 1400, 'sfx', 0.9);
        note(55, 0.16, 0.06, 'sine');
        break;
      case 'giggle':
        [76, 80, 77, 82].forEach((n, i) => this.note(midiToFreq(n * p), t + i * 0.075, 0.09, 0.04 * v, 'triangle', { filter: 3000, attack: 0.004, bus: 'sfx' }));
        break;
      case 'bonk':
        note(42, 0.18, 0.14, 'triangle');
        note(46, 0.1, 0.08, 'sine');
        this.noiseBurst(t, 0.06, 0.03 * v, 'lowpass', 500);
        break;
      case 'tick':
        this.noiseBurst(t, 0.025, 0.03 * v, 'bandpass', 3200, 'sfx', 3);
        break;
      case 'shuriken':
        this.noiseBurst(t, 0.18, 0.05 * v, 'highpass', 5000, 'sfx', 1);
        note(96, 0.06, 0.05, 'triangle');
        break;
      case 'paint':
        note(72 + Math.floor(Math.random() * 12), 0.22, 0.035 * v, 'sine');
        break;
      case 'roar':
        if (!this.ctx) break;
        {
          const ctx = this.ctx;
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          const f = ctx.createBiquadFilter();
          o.type = 'sawtooth';
          o.frequency.setValueAtTime(90 * p, t);
          o.frequency.linearRampToValueAtTime(130 * p, t + 0.2);
          o.frequency.linearRampToValueAtTime(80 * p, t + 0.5);
          f.type = 'lowpass';
          f.frequency.value = 700;
          g.gain.setValueAtTime(0.0001, t);
          g.gain.linearRampToValueAtTime(0.07 * v, t + 0.05);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
          o.connect(f).connect(g).connect(this.sfxBus);
          o.start(t);
          o.stop(t + 0.6);
        }
        break;
      case 'boing':
        note(60, 0.2, 0.1, 'sine');
        this.note(midiToFreq(67 * p), t + 0.1, 0.2, 0.06 * v, 'sine', { filter: 2000, attack: 0.005, bus: 'sfx' });
        break;
      case 'heart':
        note(81, 0.18, 0.07, 'sine');
        note(88, 0.24, 0.05, 'sine');
        break;
      case 'hover':
        this.noiseBurst(t, 0.03, 0.012 * v, 'highpass', 4000, 'sfx', 2);
        break;
      case 'select':
        note(72, 0.08, 0.06, 'triangle');
        note(79, 0.12, 0.05, 'triangle');
        break;
      case 'start':
        [60, 67, 72].forEach((n, i) => this.note(midiToFreq(n * p), t + i * 0.09, 0.3, 0.06 * v, 'triangle', { filter: 5000, attack: 0.006, bus: 'sfx' }));
        break;
      case 'fire':
        this.noiseBurst(t, 0.4, 0.06 * v, 'lowpass', 800);
        break;
      case 'drum':
        note(43, 0.2, 0.12, 'sine');
        break;
      default:
        break;
    }
  }

  /** pitched note for musical gameplay (bubbles, dance) */
  noteNow(midi: number, opts: { voice?: SongDef['timbre']; gain?: number; dur?: number; pan?: number } = {}) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + 0.001;
    this.pluck(midi, t, opts.dur ?? 0.4, (opts.gain ?? 0.07) * 0.9, opts.voice ?? 'glass');
  }

  /** Public musical atoms for CREATE / EXPLORE experiences. */
  scaleNote(degree: number, octave = 0): number {
    const song = this.song;
    if (!song) return 60 + degree * 2 + octave * 12;
    const len = song.scale.length;
    const d = ((Math.round(degree) % len) + len) % len;
    const oct = Math.floor(Math.round(degree) / len) + octave;
    return song.root + song.scale[d] + oct * 12;
  }

  get songRoot(): number {
    return this.song?.root ?? 60;
  }

  get songScale(): number[] {
    return this.song?.scale ?? [0, 2, 4, 7, 9];
  }

  playNote(midi: number, opts: { voice?: SongDef['timbre']; gain?: number; dur?: number; when?: number } = {}) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + 0.002 + (opts.when ?? 0);
    this.pluck(midi, t, opts.dur ?? 0.45, (opts.gain ?? 0.06) * 0.85, opts.voice ?? 'glass');
  }

  playChord(midis: number[], opts: { voice?: SongDef['timbre']; gain?: number; dur?: number } = {}) {
    if (!this.ctx) return;
    midis.slice(0, 5).forEach((midi, i) => {
      const t = this.ctx!.currentTime + 0.002 + i * 0.035;
      this.pluck(midi, t, opts.dur ?? 1.1, (opts.gain ?? 0.035) * 0.85, opts.voice ?? 'bell');
    });
  }

  drum(kind: 'kick' | 'snare' | 'hat' | 'wood' | 'taiko' | 'shaker', gain = 1) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const t = this.ctx.currentTime + 0.002;
    if (kind === 'kick') this.kick(t, 0.12 * gain);
    else if (kind === 'snare') this.snare(t, 0.06 * gain);
    else if (kind === 'hat' || kind === 'shaker') this.hat(t, 0.025 * gain);
    else if (kind === 'wood') this.wood(t, 0.05 * gain);
    else {
      this.kick(t, 0.14 * gain);
      this.wood(t + 0.015, 0.06 * gain);
    }
  }

  /** A soft, musical body accent used by the PLAY worlds. */
  bodyAccent(height: number, energy: number, accent: 'move' | 'jump' | 'crouch' | 'arms' = 'move') {
    if (!this.ctx || this.ctx.state !== 'running' || !this.song) return;
    const now = this.ctx.currentTime;
    if (now - this.lastBodyAccent < 0.24) return;
    this.lastBodyAccent = now;
    const song = this.song;
    const deg = Math.floor(clamp01(1 - height) * song.scale.length * 2);
    const midi = this.scaleNote(deg, accent === 'crouch' ? -1 : 1);
    if (accent === 'jump') {
      this.drum('taiko', 0.5);
      this.pluck(midi + 12, now + 0.002, 0.35, 0.025 + energy * 0.02, 'glass');
    } else if (accent === 'crouch') {
      this.bass(song.root - 24 + song.scale[deg % song.scale.length], now, 0.7, 'sub', 0.035);
    } else if (accent === 'arms') {
      this.playChord([midi, midi + 7, midi + 12], { voice: 'bell', gain: 0.018, dur: 0.8 });
    } else {
      this.pluck(midi, now + 0.002, 0.4, 0.012 + energy * 0.018, 'glass');
    }
  }

  /** A local audio stream for parent-initiated canvas recording. */
  getRecordingAudio(): MediaStream | null {
    if (!this.ctx) return null;
    if (!this.recordDest) {
      this.recordDest = this.ctx.createMediaStreamDestination();
      this.master.connect(this.recordDest);
    }
    return this.recordDest.stream;
  }

  get contextTime() {
    return this.ctx?.currentTime ?? 0;
  }

  stopAll() {
    this.setSong('none');
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  /** test aid: schedule a short chime without user audio unlocked */
  get contextState() {
    return this.ctx?.state ?? 'closed';
  }
}

