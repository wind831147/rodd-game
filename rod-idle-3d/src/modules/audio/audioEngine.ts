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
  | 'skill_bulwark'
  | 'skill_sunder'
  | 'skill_tremor'
  | 'skill_execution'
  | 'enemy_skill'
  | 'portal_warp'
  | 'enemy_death'
  | 'level_up'
  | 'boss_spawn'
  | 'upgrade'
  | 'dismantle'
  | 'button';

export type AudioBiome = 'forest' | 'desert' | 'icefield';

export interface AudioBus {
  ctx: AudioContext;
  input: DynamicsCompressorNode;
  masterGain: GainNode;
}

export interface FilterOptions {
  type: BiquadFilterType;
  startFreq: number;
  endFreq?: number;
  midFreq?: number;
  midRatio?: number;
  q?: number;
}

export interface ToneOptions {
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

export interface NoiseOptions {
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
const lastPlayedMs: Partial<Record<SfxType, number>> = {};

export function jitter(value: number, ratio = 0.06): number {
  return value * (1 + (Math.random() * 2 - 1) * ratio);
}

export function clampFreq(freq: number, sampleRate = 48000): number {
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

export function getReadyBus(): AudioBus | null {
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

export function canPlayThrottled(type: SfxType): boolean {
  const minInterval = MIN_INTERVAL_MS[type];
  if (minInterval === undefined) return true;

  const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const prevMs = lastPlayedMs[type] ?? -Infinity;
  if (nowMs - prevMs < minInterval) {
    return false;
  }
  lastPlayedMs[type] = nowMs;
  return true;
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

export function playTone(bus: AudioBus, opts: ToneOptions): void {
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

export function playFilteredNoise(bus: AudioBus, opts: NoiseOptions): void {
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
