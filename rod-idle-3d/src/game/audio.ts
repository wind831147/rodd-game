export type SfxType =
  | 'slash'
  | 'crit'
  | 'footstep'
  | 'monster_cry'
  | 'boss_roar'
  | 'skill'
  | 'skill_cleave'
  | 'skill_whirlwind'
  | 'skill_warcry'
  | 'enemy_skill'
  | 'portal_warp'
  | 'enemy_death'
  | 'level_up'
  | 'boss_spawn'
  | 'upgrade'
  | 'dismantle'
  | 'button';

export type AudioBiome = 'forest' | 'desert' | 'icefield';

interface AudioBus {
  ctx: AudioContext;
  input: DynamicsCompressorNode;
  masterGain: GainNode;
}

interface FilterOptions {
  type: BiquadFilterType;
  startFreq: number;
  endFreq?: number;
  midFreq?: number;
  midRatio?: number;
  q?: number;
}

interface ToneOptions {
  type: OscillatorType;
  startFreq: number;
  endFreq?: number;
  midFreq?: number;
  midRatio?: number;
  startTime: number;
  duration: number;
  volume: number;
  attack?: number;
  detune?: number;
  filter?: FilterOptions;
  vibratoHz?: number;
  vibratoDepth?: number;
}

interface NoiseOptions {
  startTime: number;
  duration: number;
  filterType: BiquadFilterType;
  startFreq: number;
  endFreq: number;
  midFreq?: number;
  midRatio?: number;
  q?: number;
  volume: number;
  attack?: number;
}

const UNLOCK_EVENTS: ReadonlyArray<keyof WindowEventMap> = [
  'pointerdown',
  'touchstart',
  'keydown',
];

const MIN_INTERVAL_MS: Partial<Record<SfxType, number>> = {
  slash: 45,
  crit: 45,
  footstep: 110,
  monster_cry: 90,
  upgrade: 45,
  button: 30,
  enemy_death: 50,
};

let audioBus: AudioBus | null = null;
let noiseBuffer: AudioBuffer | null = null;
let unlockInitialized = false;
let listenersAttached = false;
let silentUnlocked = false;
let footstepAlternate = false;
const lastPlayedMs: Partial<Record<SfxType, number>> = {};

function jitter(value: number, ratio = 0.06): number {
  return value * (1 + (Math.random() * 2 - 1) * ratio);
}

function clampFreq(freq: number, sampleRate = 48000): number {
  const maxFreq = Math.min(20000, sampleRate * 0.45);
  return Math.max(20, Math.min(maxFreq, freq));
}

function createAudioBus(): AudioBus | null {
  if (typeof window === 'undefined') return null;

  try {
    if (audioBus) {
      return audioBus;
    }

    const AudioCtxCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtxCtor) return null;

    const ctx = new AudioCtxCtor();
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-14, ctx.currentTime);
    compressor.knee.setValueAtTime(18, ctx.currentTime);
    compressor.ratio.setValueAtTime(6, ctx.currentTime);
    compressor.attack.setValueAtTime(0.003, ctx.currentTime);
    compressor.release.setValueAtTime(0.15, ctx.currentTime);

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.85, ctx.currentTime);

    compressor.connect(masterGain);
    masterGain.connect(ctx.destination);

    ctx.onstatechange = () => {
      if (ctx.state !== 'running') {
        attachUnlockListeners();
      }
    };

    audioBus = {
      ctx,
      input: compressor,
      masterGain,
    };
    return audioBus;
  } catch {
    return null;
  }
}

function playSilentUnlockBuffer(ctx: AudioContext): void {
  if (silentUnlocked) return;
  try {
    const buffer = ctx.createBuffer(1, 1, 22050);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.start(0);
    silentUnlocked = true;
  } catch {
    // Ignore silent buffer failures on restricted contexts
  }
}

function detachUnlockListeners(): void {
  if (!listenersAttached || typeof window === 'undefined') return;
  for (const eventName of UNLOCK_EVENTS) {
    window.removeEventListener(eventName, handleUnlockGesture, true);
  }
  listenersAttached = false;
}

function attachUnlockListeners(): void {
  if (listenersAttached || typeof window === 'undefined') return;
  const options: AddEventListenerOptions = { capture: true, passive: true };
  for (const eventName of UNLOCK_EVENTS) {
    window.addEventListener(eventName, handleUnlockGesture, options);
  }
  listenersAttached = true;
}

function handleUnlockGesture(): void {
  try {
    const bus = createAudioBus();
    if (!bus) return;

    const { ctx } = bus;
    playSilentUnlockBuffer(ctx);

    if (ctx.state === 'running') {
      detachUnlockListeners();
      return;
    }

    const resumePromise = ctx.resume();
    if (resumePromise && typeof resumePromise.then === 'function') {
      void resumePromise
        .then(() => {
          if (ctx.state === 'running') {
            detachUnlockListeners();
          }
        })
        .catch(() => {
          // Keep listeners armed until a valid user gesture unlocks audio
        });
    }
  } catch {
    // Never throw from unlock gesture handler
  }
}

export function initAudioUnlock(): void {
  if (unlockInitialized || typeof window === 'undefined') return;
  unlockInitialized = true;

  try {
    attachUnlockListeners();

    if (typeof document !== 'undefined') {
      document.addEventListener(
        'visibilitychange',
        () => {
          if (document.visibilityState === 'visible' && audioBus && audioBus.ctx.state !== 'running') {
            attachUnlockListeners();
          }
        },
        { passive: true },
      );
    }
  } catch {
    // Never throw during bootstrap
  }
}

function getReadyBus(): AudioBus | null {
  if (!audioBus && unlockInitialized && listenersAttached) {
    // Wait for first user gesture to construct AudioContext cleanly in 'running' state
    return null;
  }

  const bus = createAudioBus();
  if (!bus) return null;

  try {
    if (bus.ctx.state !== 'running') {
      attachUnlockListeners();
      void bus.ctx.resume().catch(() => {
        // Ignore autoplay rejection until user interacts
      });
      return null;
    }
    return bus;
  } catch {
    return null;
  }
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) {
    return noiseBuffer;
  }

  const durationSec = 1.2;
  const length = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }
  noiseBuffer = buffer;
  return buffer;
}

function playTone(bus: AudioBus, opts: ToneOptions): void {
  const { ctx, input } = bus;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  const startFreq = clampFreq(opts.startFreq, ctx.sampleRate);
  const endFreq = clampFreq(opts.endFreq ?? opts.startFreq, ctx.sampleRate);
  const duration = Math.max(0.012, opts.duration);
  const attack = Math.min(opts.attack ?? 0.006, duration * 0.45);
  const peak = Math.max(0.0005, opts.volume);

  osc.type = opts.type;
  if (opts.detune) {
    osc.detune.setValueAtTime(opts.detune, opts.startTime);
  }

  osc.frequency.setValueAtTime(startFreq, opts.startTime);
  if (opts.midFreq !== undefined) {
    const midTime = opts.startTime + duration * (opts.midRatio ?? 0.45);
    osc.frequency.exponentialRampToValueAtTime(clampFreq(opts.midFreq, ctx.sampleRate), midTime);
    osc.frequency.exponentialRampToValueAtTime(endFreq, opts.startTime + duration);
  } else if (endFreq !== startFreq) {
    osc.frequency.exponentialRampToValueAtTime(endFreq, opts.startTime + duration);
  }

  if (opts.vibratoHz && opts.vibratoDepth) {
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(opts.vibratoHz, opts.startTime);
    lfoGain.gain.setValueAtTime(opts.vibratoDepth, opts.startTime);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    lfo.start(opts.startTime);
    lfo.stop(opts.startTime + duration + 0.02);
  }

  gain.gain.setValueAtTime(0.0001, opts.startTime);
  gain.gain.linearRampToValueAtTime(peak, opts.startTime + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, opts.startTime + duration);

  if (opts.filter) {
    const filter = ctx.createBiquadFilter();
    filter.type = opts.filter.type;
    filter.Q.setValueAtTime(opts.filter.q ?? 1.2, opts.startTime);
    const fStart = clampFreq(opts.filter.startFreq, ctx.sampleRate);
    const fEnd = clampFreq(opts.filter.endFreq ?? opts.filter.startFreq, ctx.sampleRate);
    filter.frequency.setValueAtTime(fStart, opts.startTime);
    if (opts.filter.midFreq !== undefined) {
      const fMidTime = opts.startTime + duration * (opts.filter.midRatio ?? 0.45);
      filter.frequency.exponentialRampToValueAtTime(
        clampFreq(opts.filter.midFreq, ctx.sampleRate),
        fMidTime,
      );
      filter.frequency.exponentialRampToValueAtTime(fEnd, opts.startTime + duration);
    } else if (fEnd !== fStart) {
      filter.frequency.exponentialRampToValueAtTime(fEnd, opts.startTime + duration);
    }
    osc.connect(filter);
    filter.connect(gain);
  } else {
    osc.connect(gain);
  }

  gain.connect(input);

  osc.start(opts.startTime);
  osc.stop(opts.startTime + duration + 0.02);
}

function playFilteredNoise(bus: AudioBus, opts: NoiseOptions): void {
  const { ctx, input } = bus;
  const buffer = getNoiseBuffer(ctx);
  const source = ctx.createBufferSource();
  source.buffer = buffer;

  const duration = Math.max(0.012, opts.duration);
  const attack = Math.min(opts.attack ?? 0.006, duration * 0.45);
  const peak = Math.max(0.0005, opts.volume);

  const filter = ctx.createBiquadFilter();
  filter.type = opts.filterType;
  filter.Q.setValueAtTime(opts.q ?? 1.2, opts.startTime);

  const startFreq = clampFreq(opts.startFreq, ctx.sampleRate);
  const endFreq = clampFreq(opts.endFreq, ctx.sampleRate);
  filter.frequency.setValueAtTime(startFreq, opts.startTime);
  if (opts.midFreq !== undefined) {
    const midTime = opts.startTime + duration * (opts.midRatio ?? 0.45);
    filter.frequency.exponentialRampToValueAtTime(clampFreq(opts.midFreq, ctx.sampleRate), midTime);
    filter.frequency.exponentialRampToValueAtTime(endFreq, opts.startTime + duration);
  } else if (endFreq !== startFreq) {
    filter.frequency.exponentialRampToValueAtTime(endFreq, opts.startTime + duration);
  }

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, opts.startTime);
  gain.gain.linearRampToValueAtTime(peak, opts.startTime + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, opts.startTime + duration);

  source.connect(filter);
  filter.connect(gain);
  gain.connect(input);

  const maxOffset = Math.max(0, buffer.duration - duration - 0.04);
  if (maxOffset > 0.01) {
    const offset = Math.random() * maxOffset;
    source.start(opts.startTime, offset, duration + 0.02);
  } else {
    source.loop = true;
    source.start(opts.startTime);
    source.stop(opts.startTime + duration + 0.02);
  }
}

function playSlash(bus: AudioBus, now: number): void {
  const pitch = jitter(1, 0.06);
  // 1. Air-cutting greatsword whoosh
  playFilteredNoise(bus, {
    startTime: now,
    duration: 0.13,
    filterType: 'bandpass',
    startFreq: 2800 * pitch,
    endFreq: 520 * pitch,
    q: 1.6,
    volume: 0.28,
    attack: 0.006,
  });
  // 2. Heavy blade body weight
  playTone(bus, {
    type: 'triangle',
    startFreq: 380 * pitch,
    endFreq: 115 * pitch,
    startTime: now,
    duration: 0.11,
    volume: 0.24,
    attack: 0.004,
  });
  // 3. Subtle steel edge glint
  playTone(bus, {
    type: 'triangle',
    startFreq: 1650 * pitch,
    endFreq: 2400 * pitch,
    startTime: now + 0.012,
    duration: 0.065,
    volume: 0.11,
    attack: 0.004,
    filter: { type: 'highpass', startFreq: 1200 },
  });
}

function playCrit(bus: AudioBus, now: number): void {
  const pitch = jitter(1, 0.06);
  // 1. Deep punchy impact thump
  playTone(bus, {
    type: 'sine',
    startFreq: 210 * pitch,
    endFreq: 58 * pitch,
    startTime: now,
    duration: 0.17,
    volume: 0.36,
    attack: 0.003,
  });
  // 2. Steel clang primary ring
  playTone(bus, {
    type: 'triangle',
    startFreq: 1180 * pitch,
    endFreq: 1760 * pitch,
    startTime: now + 0.008,
    duration: 0.2,
    volume: 0.22,
    attack: 0.004,
  });
  // 3. Inharmonic metallic shimmer overtone
  playTone(bus, {
    type: 'sawtooth',
    startFreq: 1890 * pitch,
    endFreq: 1420 * pitch,
    startTime: now + 0.01,
    duration: 0.17,
    volume: 0.14,
    attack: 0.004,
    filter: { type: 'highpass', startFreq: 1300 },
  });
  // 4. Crisp explosive blade snap
  playFilteredNoise(bus, {
    startTime: now,
    duration: 0.14,
    filterType: 'highpass',
    startFreq: 2400 * pitch,
    endFreq: 700 * pitch,
    q: 1.1,
    volume: 0.24,
    attack: 0.004,
  });
}

function playFootstep(bus: AudioBus, now: number, biome: AudioBiome): void {
  footstepAlternate = !footstepAlternate;
  const gaitPitch = footstepAlternate ? 1.03 : 0.97;
  const gaitGain = footstepAlternate ? 1.0 : 0.88;
  const pitch = jitter(gaitPitch, 0.06);

  if (biome === 'desert') {
    playTone(bus, {
      type: 'triangle',
      startFreq: 165 * pitch,
      endFreq: 78 * pitch,
      startTime: now,
      duration: 0.055,
      volume: 0.14 * gaitGain,
      attack: 0.004,
    });
    playFilteredNoise(bus, {
      startTime: now + 0.005,
      duration: 0.075,
      filterType: 'bandpass',
      startFreq: 2200 * pitch,
      endFreq: 1100 * pitch,
      q: 1.1,
      volume: 0.17 * gaitGain,
      attack: 0.006,
    });
    return;
  }

  if (biome === 'icefield') {
    playTone(bus, {
      type: 'sine',
      startFreq: 180 * pitch,
      endFreq: 88 * pitch,
      startTime: now,
      duration: 0.055,
      volume: 0.14 * gaitGain,
      attack: 0.004,
    });
    playFilteredNoise(bus, {
      startTime: now + 0.004,
      duration: 0.07,
      filterType: 'bandpass',
      startFreq: 3600 * pitch,
      endFreq: 1800 * pitch,
      q: 2.0,
      volume: 0.18 * gaitGain,
      attack: 0.005,
    });
    playTone(bus, {
      type: 'sine',
      startFreq: 2450 * pitch,
      endFreq: 2950 * pitch,
      startTime: now + 0.01,
      duration: 0.035,
      volume: 0.05 * gaitGain,
      attack: 0.004,
    });
    return;
  }

  // Forest (default): damp turf & leaf thud
  playTone(bus, {
    type: 'sine',
    startFreq: 145 * pitch,
    endFreq: 62 * pitch,
    startTime: now,
    duration: 0.065,
    volume: 0.17 * gaitGain,
    attack: 0.004,
  });
  playFilteredNoise(bus, {
    startTime: now + 0.004,
    duration: 0.055,
    filterType: 'bandpass',
    startFreq: 950 * pitch,
    endFreq: 420 * pitch,
    q: 1.4,
    volume: 0.12 * gaitGain,
    attack: 0.005,
  });
}

function playMonsterCry(bus: AudioBus, now: number, biome: AudioBiome): void {
  const pitch = jitter(1, 0.06);

  if (biome === 'desert') {
    // Raspy scorpion/mummy chitter + dry hiss
    playTone(bus, {
      type: 'sawtooth',
      startFreq: 480 * pitch,
      endFreq: 290 * pitch,
      startTime: now,
      duration: 0.09,
      volume: 0.2,
      attack: 0.008,
      filter: { type: 'bandpass', startFreq: 1650 * pitch, endFreq: 950 * pitch, q: 3.6 },
    });
    playTone(bus, {
      type: 'sawtooth',
      startFreq: 560 * pitch,
      endFreq: 240 * pitch,
      startTime: now + 0.085,
      duration: 0.12,
      volume: 0.21,
      attack: 0.008,
      filter: { type: 'bandpass', startFreq: 1500 * pitch, endFreq: 800 * pitch, q: 3.8 },
    });
    playFilteredNoise(bus, {
      startTime: now + 0.01,
      duration: 0.2,
      filterType: 'highpass',
      startFreq: 2800 * pitch,
      endFreq: 1400 * pitch,
      q: 1.5,
      volume: 0.15,
      attack: 0.012,
    });
    return;
  }

  if (biome === 'icefield') {
    // Eerie frosty wisp/yeti howl-shriek
    playTone(bus, {
      type: 'triangle',
      startFreq: 620 * pitch,
      midFreq: 710 * pitch,
      midRatio: 0.3,
      endFreq: 410 * pitch,
      startTime: now,
      duration: 0.25,
      volume: 0.2,
      attack: 0.02,
      vibratoHz: 18,
      vibratoDepth: 16,
    });
    playTone(bus, {
      type: 'sine',
      startFreq: 930 * pitch,
      endFreq: 615 * pitch,
      startTime: now + 0.015,
      duration: 0.23,
      volume: 0.13,
      attack: 0.025,
      detune: 12,
    });
    playFilteredNoise(bus, {
      startTime: now,
      duration: 0.22,
      filterType: 'bandpass',
      startFreq: 2600 * pitch,
      endFreq: 1200 * pitch,
      q: 2.8,
      volume: 0.15,
      attack: 0.02,
    });
    return;
  }

  // Forest (default): primal slime/goblin/wolf growl-chirp
  playTone(bus, {
    type: 'sawtooth',
    startFreq: 260 * pitch,
    midFreq: 390 * pitch,
    midRatio: 0.32,
    endFreq: 185 * pitch,
    startTime: now,
    duration: 0.22,
    volume: 0.24,
    attack: 0.014,
    vibratoHz: 24,
    vibratoDepth: 14,
    filter: {
      type: 'bandpass',
      startFreq: 750 * pitch,
      midFreq: 1300 * pitch,
      midRatio: 0.35,
      endFreq: 500 * pitch,
      q: 3.2,
    },
  });
  playTone(bus, {
    type: 'triangle',
    startFreq: 160 * pitch,
    endFreq: 110 * pitch,
    startTime: now,
    duration: 0.18,
    volume: 0.16,
    attack: 0.01,
  });
  playFilteredNoise(bus, {
    startTime: now + 0.01,
    duration: 0.16,
    filterType: 'bandpass',
    startFreq: 1100 * pitch,
    endFreq: 550 * pitch,
    q: 1.8,
    volume: 0.12,
    attack: 0.012,
  });
}

function playBossRoar(bus: AudioBus, now: number, biome: AudioBiome): void {
  const pitch = jitter(1, 0.04);
  const formantTilt = biome === 'desert' ? 1.12 : biome === 'icefield' ? 1.06 : 1.0;

  // 1. Sub chest rumble
  playTone(bus, {
    type: 'sine',
    startFreq: 72 * pitch,
    endFreq: 44 * pitch,
    startTime: now,
    duration: 0.65,
    volume: 0.28,
    attack: 0.03,
  });
  // 2. Low sawtooth seismic growl
  playTone(bus, {
    type: 'sawtooth',
    startFreq: 98 * pitch,
    endFreq: 62 * pitch,
    startTime: now,
    duration: 0.68,
    volume: 0.32,
    attack: 0.035,
    filter: { type: 'lowpass', startFreq: 380 * formantTilt, endFreq: 170 * formantTilt, q: 1.6 },
  });
  // 3. Guttural vocal formant with fierce vibrato
  playTone(bus, {
    type: 'sawtooth',
    startFreq: 152 * pitch,
    midFreq: 118 * pitch,
    midRatio: 0.35,
    endFreq: 84 * pitch,
    startTime: now + 0.02,
    duration: 0.62,
    volume: 0.28,
    attack: 0.04,
    vibratoHz: 28,
    vibratoDepth: 11,
    filter: {
      type: 'bandpass',
      startFreq: 480 * formantTilt,
      midFreq: 880 * formantTilt,
      midRatio: 0.32,
      endFreq: 260 * formantTilt,
      q: 2.8,
    },
  });
  // 4. Massive roaring breath blast
  playFilteredNoise(bus, {
    startTime: now + 0.015,
    duration: 0.58,
    filterType: 'bandpass',
    startFreq: 920 * formantTilt,
    midFreq: 1200 * formantTilt,
    midRatio: 0.25,
    endFreq: 220,
    q: 1.0,
    volume: 0.25,
    attack: 0.05,
  });

  if (biome === 'icefield') {
    // Chilling frost-dragon / giant harmonic shriek layer
    playTone(bus, {
      type: 'triangle',
      startFreq: 540 * pitch,
      endFreq: 340 * pitch,
      startTime: now + 0.04,
      duration: 0.52,
      volume: 0.11,
      attack: 0.05,
      vibratoHz: 16,
      vibratoDepth: 12,
    });
  }
}

function playBossSpawn(bus: AudioBus, now: number): void {
  // War-drum impact
  playTone(bus, {
    type: 'sine',
    startFreq: 135,
    endFreq: 48,
    startTime: now,
    duration: 0.36,
    volume: 0.34,
    attack: 0.008,
  });
  // Ominous brassy fifth
  playTone(bus, {
    type: 'sawtooth',
    startFreq: 110,
    endFreq: 92,
    startTime: now + 0.02,
    duration: 0.6,
    volume: 0.24,
    attack: 0.035,
    filter: { type: 'lowpass', startFreq: 950, endFreq: 320, q: 1.4 },
  });
  playTone(bus, {
    type: 'sawtooth',
    startFreq: 165,
    endFreq: 138,
    startTime: now + 0.04,
    duration: 0.56,
    volume: 0.19,
    attack: 0.04,
    detune: 6,
    filter: { type: 'lowpass', startFreq: 1050, endFreq: 360, q: 1.4 },
  });
  // Low rumble swell
  playFilteredNoise(bus, {
    startTime: now,
    duration: 0.45,
    filterType: 'lowpass',
    startFreq: 720,
    endFreq: 160,
    q: 1.0,
    volume: 0.2,
    attack: 0.03,
  });
}

function playSkillCleave(bus: AudioBus, now: number): void {
  const pitch = jitter(1, 0.04);
  // Phase A: Brief metallic wind-up
  playFilteredNoise(bus, {
    startTime: now,
    duration: 0.08,
    filterType: 'bandpass',
    startFreq: 700 * pitch,
    endFreq: 2400 * pitch,
    q: 1.8,
    volume: 0.18,
    attack: 0.008,
  });
  playTone(bus, {
    type: 'triangle',
    startFreq: 420 * pitch,
    endFreq: 780 * pitch,
    startTime: now,
    duration: 0.075,
    volume: 0.14,
    attack: 0.008,
  });

  // Phase B: Heavy seismic overhead slam
  const hitTime = now + 0.065;
  playTone(bus, {
    type: 'sine',
    startFreq: 185 * pitch,
    endFreq: 46 * pitch,
    startTime: hitTime,
    duration: 0.28,
    volume: 0.4,
    attack: 0.004,
  });
  playTone(bus, {
    type: 'sawtooth',
    startFreq: 240 * pitch,
    endFreq: 72 * pitch,
    startTime: hitTime,
    duration: 0.22,
    volume: 0.26,
    attack: 0.005,
    filter: { type: 'lowpass', startFreq: 1200, endFreq: 280 },
  });
  playFilteredNoise(bus, {
    startTime: hitTime,
    duration: 0.26,
    filterType: 'bandpass',
    startFreq: 1800 * pitch,
    endFreq: 260 * pitch,
    q: 1.1,
    volume: 0.3,
    attack: 0.005,
  });
  playTone(bus, {
    type: 'triangle',
    startFreq: 1320 * pitch,
    endFreq: 1080 * pitch,
    startTime: hitTime + 0.008,
    duration: 0.22,
    volume: 0.14,
    attack: 0.004,
  });
}

function playSkillWhirlwind(bus: AudioBus, now: number): void {
  const pitch = jitter(1, 0.05);
  // 4 staggered spinning wind-cut sweeps
  for (let i = 0; i < 4; i += 1) {
    const t = now + i * 0.085;
    const stepMul = 1 + i * 0.1;
    playFilteredNoise(bus, {
      startTime: t,
      duration: 0.115,
      filterType: 'bandpass',
      startFreq: 900 * pitch * stepMul,
      midFreq: 3100 * pitch * stepMul,
      midRatio: 0.42,
      endFreq: 1050 * pitch,
      q: 2.2,
      volume: 0.23,
      attack: 0.01,
    });
    playTone(bus, {
      type: 'triangle',
      startFreq: (340 + i * 55) * pitch,
      endFreq: (680 + i * 70) * pitch,
      startTime: t,
      duration: 0.095,
      volume: 0.17,
      attack: 0.008,
    });
  }

  // Underlying vortex air bed
  playFilteredNoise(bus, {
    startTime: now,
    duration: 0.38,
    filterType: 'bandpass',
    startFreq: 620 * pitch,
    midFreq: 1800 * pitch,
    midRatio: 0.55,
    endFreq: 480 * pitch,
    q: 1.3,
    volume: 0.16,
    attack: 0.025,
  });

  // Final steel flourish
  playTone(bus, {
    type: 'triangle',
    startFreq: 1480 * pitch,
    endFreq: 1960 * pitch,
    startTime: now + 0.28,
    duration: 0.12,
    volume: 0.12,
    attack: 0.006,
  });
}

function playSkillWarcry(bus: AudioBus, now: number): void {
  const pitch = jitter(1, 0.03);
  // Heroic brass/horn D-major power chord (D3, A3, D4, F#4)
  const chord = [
    { freq: 146.83, vol: 0.18, detune: -4 },
    { freq: 220.0, vol: 0.17, detune: 3 },
    { freq: 293.66, vol: 0.16, detune: -3 },
    { freq: 369.99, vol: 0.14, detune: 5 },
  ];

  for (let i = 0; i < chord.length; i += 1) {
    const note = chord[i];
    playTone(bus, {
      type: 'sawtooth',
      startFreq: note.freq * pitch,
      midFreq: note.freq * pitch * 1.02,
      midRatio: 0.35,
      endFreq: note.freq * pitch * 1.005,
      startTime: now + i * 0.012,
      duration: 0.48,
      volume: note.vol,
      attack: 0.04,
      detune: note.detune,
      filter: {
        type: 'lowpass',
        startFreq: 450,
        midFreq: 1900,
        midRatio: 0.3,
        endFreq: 1100,
        q: 1.5,
      },
    });
  }

  // Chest shout punch + breathy roar
  playTone(bus, {
    type: 'triangle',
    startFreq: 175 * pitch,
    endFreq: 95 * pitch,
    startTime: now + 0.01,
    duration: 0.18,
    volume: 0.24,
    attack: 0.008,
  });
  playFilteredNoise(bus, {
    startTime: now + 0.015,
    duration: 0.32,
    filterType: 'bandpass',
    startFreq: 1200 * pitch,
    midFreq: 2200 * pitch,
    midRatio: 0.4,
    endFreq: 800 * pitch,
    q: 1.4,
    volume: 0.16,
    attack: 0.025,
  });
}

function playGenericSkill(bus: AudioBus, now: number): void {
  const pitch = jitter(1, 0.04);
  playTone(bus, {
    type: 'sine',
    startFreq: 180 * pitch,
    endFreq: 80 * pitch,
    startTime: now,
    duration: 0.14,
    volume: 0.22,
    attack: 0.005,
  });
  playTone(bus, {
    type: 'sawtooth',
    startFreq: 330 * pitch,
    endFreq: 660 * pitch,
    startTime: now,
    duration: 0.22,
    volume: 0.18,
    attack: 0.01,
    filter: { type: 'lowpass', startFreq: 1800, endFreq: 2800 },
  });
  playTone(bus, {
    type: 'triangle',
    startFreq: 495 * pitch,
    endFreq: 990 * pitch,
    startTime: now + 0.035,
    duration: 0.24,
    volume: 0.18,
    attack: 0.01,
  });
  playFilteredNoise(bus, {
    startTime: now,
    duration: 0.22,
    filterType: 'bandpass',
    startFreq: 1000 * pitch,
    endFreq: 3000 * pitch,
    q: 1.5,
    volume: 0.22,
    attack: 0.01,
  });
}

function playEnemySkill(bus: AudioBus, now: number): void {
  const pitch = jitter(1, 0.05);
  // Sinister tritone energy charge
  playTone(bus, {
    type: 'sawtooth',
    startFreq: 220 * pitch,
    endFreq: 415 * pitch,
    startTime: now,
    duration: 0.15,
    volume: 0.18,
    attack: 0.012,
    filter: { type: 'bandpass', startFreq: 700, endFreq: 2200, q: 2.2 },
  });
  playTone(bus, {
    type: 'sawtooth',
    startFreq: 311 * pitch,
    endFreq: 587 * pitch,
    startTime: now + 0.01,
    duration: 0.14,
    volume: 0.16,
    attack: 0.012,
    filter: { type: 'bandpass', startFreq: 800, endFreq: 2400, q: 2.2 },
  });

  // Dark strike release
  const strikeTime = now + 0.11;
  playTone(bus, {
    type: 'sine',
    startFreq: 160 * pitch,
    endFreq: 52 * pitch,
    startTime: strikeTime,
    duration: 0.24,
    volume: 0.34,
    attack: 0.005,
  });
  playTone(bus, {
    type: 'square',
    startFreq: 520 * pitch,
    endFreq: 130 * pitch,
    startTime: strikeTime,
    duration: 0.2,
    volume: 0.2,
    attack: 0.006,
    filter: { type: 'lowpass', startFreq: 1800, endFreq: 380 },
  });
  playFilteredNoise(bus, {
    startTime: strikeTime,
    duration: 0.22,
    filterType: 'bandpass',
    startFreq: 2100 * pitch,
    endFreq: 340 * pitch,
    q: 1.4,
    volume: 0.24,
    attack: 0.006,
  });
}

function playPortalWarp(bus: AudioBus, now: number): void {
  // Warm spatial portal hum
  playTone(bus, {
    type: 'sine',
    startFreq: 130.81,
    midFreq: 261.63,
    midRatio: 0.5,
    endFreq: 196.0,
    startTime: now,
    duration: 0.48,
    volume: 0.2,
    attack: 0.04,
  });
  // Resonant dimension sweep
  playFilteredNoise(bus, {
    startTime: now,
    duration: 0.52,
    filterType: 'bandpass',
    startFreq: 350,
    midFreq: 3600,
    midRatio: 0.55,
    endFreq: 900,
    q: 4.5,
    volume: 0.2,
    attack: 0.04,
  });
  // Ethereal Lydian shimmer chord (C5, G5, B5, D6, E6)
  const notes = [523.25, 783.99, 987.77, 1174.66, 1318.51];
  for (let i = 0; i < notes.length; i += 1) {
    const start = now + i * 0.045;
    playTone(bus, {
      type: i % 2 === 0 ? 'triangle' : 'sine',
      startFreq: notes[i],
      endFreq: notes[i] * 1.015,
      startTime: start,
      duration: 0.34,
      volume: 0.14,
      attack: 0.015,
    });
  }
}

function playEnemyDeath(bus: AudioBus, now: number): void {
  const pitch = jitter(1, 0.06);
  playTone(bus, {
    type: 'sine',
    startFreq: 150 * pitch,
    endFreq: 55 * pitch,
    startTime: now,
    duration: 0.14,
    volume: 0.24,
    attack: 0.004,
  });
  playTone(bus, {
    type: 'square',
    startFreq: 320 * pitch,
    endFreq: 88 * pitch,
    startTime: now,
    duration: 0.16,
    volume: 0.19,
    attack: 0.005,
    filter: { type: 'lowpass', startFreq: 1200, endFreq: 260 },
  });
  playTone(bus, {
    type: 'triangle',
    startFreq: 587.33 * pitch,
    endFreq: 880 * pitch,
    startTime: now + 0.06,
    duration: 0.15,
    volume: 0.17,
    attack: 0.006,
  });
  playFilteredNoise(bus, {
    startTime: now,
    duration: 0.18,
    filterType: 'lowpass',
    startFreq: 1600 * pitch,
    endFreq: 260 * pitch,
    q: 1.0,
    volume: 0.2,
    attack: 0.005,
  });
}

function playLevelUp(bus: AudioBus, now: number): void {
  const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
  for (let i = 0; i < notes.length; i += 1) {
    const start = now + i * 0.065;
    const isFinal = i === notes.length - 1;
    playTone(bus, {
      type: 'triangle',
      startFreq: notes[i],
      endFreq: notes[i],
      startTime: start,
      duration: isFinal ? 0.36 : 0.22,
      volume: isFinal ? 0.24 : 0.2,
      attack: 0.008,
    });
    if (i >= 3) {
      playTone(bus, {
        type: 'sine',
        startFreq: notes[i] * 2,
        endFreq: notes[i] * 2,
        startTime: start + 0.01,
        duration: 0.26,
        volume: 0.09,
        attack: 0.01,
      });
    }
  }
  playFilteredNoise(bus, {
    startTime: now + 0.18,
    duration: 0.25,
    filterType: 'highpass',
    startFreq: 2800,
    endFreq: 5200,
    q: 1.4,
    volume: 0.08,
    attack: 0.02,
  });
}

function playUpgrade(bus: AudioBus, now: number): void {
  const pitch = jitter(1, 0.04);
  // Crisp anvil/forge ping + bright harmonic overtone
  playTone(bus, {
    type: 'triangle',
    startFreq: 1380 * pitch,
    endFreq: 1340 * pitch,
    startTime: now,
    duration: 0.085,
    volume: 0.22,
    attack: 0.003,
  });
  playTone(bus, {
    type: 'sine',
    startFreq: 2760 * pitch,
    endFreq: 2680 * pitch,
    startTime: now,
    duration: 0.065,
    volume: 0.13,
    attack: 0.003,
  });
  // Confirming upward chime
  playTone(bus, {
    type: 'triangle',
    startFreq: 880 * pitch,
    endFreq: 1108.73 * pitch,
    startTime: now + 0.024,
    duration: 0.11,
    volume: 0.18,
    attack: 0.005,
  });
  // Subtle crisp impact transient
  playFilteredNoise(bus, {
    startTime: now,
    duration: 0.028,
    filterType: 'highpass',
    startFreq: 3200 * pitch,
    endFreq: 1800 * pitch,
    q: 1.2,
    volume: 0.12,
    attack: 0.002,
  });
}

function playDismantle(bus: AudioBus, now: number): void {
  const pitch = jitter(1, 0.06);
  // Initial break crunch
  playTone(bus, {
    type: 'triangle',
    startFreq: 220 * pitch,
    endFreq: 90 * pitch,
    startTime: now,
    duration: 0.1,
    volume: 0.22,
    attack: 0.004,
  });
  playFilteredNoise(bus, {
    startTime: now,
    duration: 0.13,
    filterType: 'bandpass',
    startFreq: 2600 * pitch,
    endFreq: 650 * pitch,
    q: 1.3,
    volume: 0.26,
    attack: 0.004,
  });

  // Staggered shattering crystal/metal shard tinkles
  const shardOffsets = [0.022, 0.052, 0.088, 0.13];
  const shardFreqs = [2150, 3120, 2580, 3480];
  for (let i = 0; i < shardOffsets.length; i += 1) {
    const f = jitter(shardFreqs[i], 0.08);
    playTone(bus, {
      type: i % 2 === 0 ? 'triangle' : 'sine',
      startFreq: f,
      endFreq: f * 0.92,
      startTime: now + shardOffsets[i],
      duration: 0.075,
      volume: 0.14 - i * 0.015,
      attack: 0.003,
    });
  }
}

function playButton(bus: AudioBus, now: number): void {
  playTone(bus, {
    type: 'sine',
    startFreq: 720,
    endFreq: 960,
    startTime: now,
    duration: 0.048,
    volume: 0.16,
    attack: 0.003,
  });
  playFilteredNoise(bus, {
    startTime: now,
    duration: 0.018,
    filterType: 'highpass',
    startFreq: 2800,
    endFreq: 1800,
    q: 1.2,
    volume: 0.07,
    attack: 0.002,
  });
}

export function playSfx(
  type: SfxType,
  muted: boolean,
  biome: AudioBiome = 'forest',
): void {
  if (muted) return;

  const bus = getReadyBus();
  if (!bus) return;

  try {
    const minInterval = MIN_INTERVAL_MS[type];
    if (minInterval !== undefined) {
      const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const prevMs = lastPlayedMs[type] ?? -Infinity;
      if (nowMs - prevMs < minInterval) {
        return;
      }
      lastPlayedMs[type] = nowMs;
    }

    const now = bus.ctx.currentTime;

    switch (type) {
      case 'slash':
        playSlash(bus, now);
        break;
      case 'crit':
        playCrit(bus, now);
        break;
      case 'footstep':
        playFootstep(bus, now, biome);
        break;
      case 'monster_cry':
        playMonsterCry(bus, now, biome);
        break;
      case 'boss_roar':
        playBossRoar(bus, now, biome);
        break;
      case 'boss_spawn':
        playBossSpawn(bus, now);
        break;
      case 'skill':
        playGenericSkill(bus, now);
        break;
      case 'skill_cleave':
        playSkillCleave(bus, now);
        break;
      case 'skill_whirlwind':
        playSkillWhirlwind(bus, now);
        break;
      case 'skill_warcry':
        playSkillWarcry(bus, now);
        break;
      case 'enemy_skill':
        playEnemySkill(bus, now);
        break;
      case 'portal_warp':
        playPortalWarp(bus, now);
        break;
      case 'enemy_death':
        playEnemyDeath(bus, now);
        break;
      case 'level_up':
        playLevelUp(bus, now);
        break;
      case 'upgrade':
        playUpgrade(bus, now);
        break;
      case 'dismantle':
        playDismantle(bus, now);
        break;
      case 'button':
        playButton(bus, now);
        break;
    }
  } catch {
    // Never throw from procedural audio synthesis
  }
}
