export type SfxType =
  | 'slash'
  | 'crit'
  | 'skill'
  | 'enemy_death'
  | 'level_up'
  | 'boss_spawn'
  | 'button';

let audioCtx: AudioContext | null = null;
let noiseBuffer: AudioBuffer | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;

  try {
    if (!audioCtx) {
      const AudioCtxCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtxCtor) return null;
      audioCtx = new AudioCtxCtor();
    }

    if (audioCtx.state === 'suspended') {
      void audioCtx.resume().catch(() => {
        // Ignore autoplay policy rejection until user interacts
      });
    }

    if (audioCtx.state !== 'running') {
      return null;
    }

    return audioCtx;
  } catch {
    return null;
  }
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) {
    return noiseBuffer;
  }
  const length = Math.floor(ctx.sampleRate * 0.25);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }
  noiseBuffer = buffer;
  return buffer;
}

function playTone(
  ctx: AudioContext,
  type: OscillatorType,
  startFreq: number,
  endFreq: number,
  startTime: number,
  duration: number,
  volume: number,
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(startFreq, startTime);
  if (endFreq !== startFreq) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration);
  }

  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.linearRampToValueAtTime(volume, startTime + Math.min(0.015, duration * 0.25));
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(startTime);
  osc.stop(startTime + duration + 0.01);
}

function playFilteredNoise(
  ctx: AudioContext,
  startTime: number,
  duration: number,
  filterType: BiquadFilterType,
  startFreq: number,
  endFreq: number,
  volume: number,
): void {
  const source = ctx.createBufferSource();
  source.buffer = getNoiseBuffer(ctx);

  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.setValueAtTime(startFreq, startTime);
  filter.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), startTime + duration);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.linearRampToValueAtTime(volume, startTime + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

  source.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);

  source.start(startTime);
  source.stop(startTime + duration + 0.01);
}

export function playSfx(type: SfxType, muted: boolean): void {
  if (muted) return;

  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;

    switch (type) {
      case 'slash':
        playFilteredNoise(ctx, now, 0.11, 'bandpass', 2200, 480, 0.11);
        playTone(ctx, 'triangle', 420, 140, now, 0.09, 0.08);
        break;

      case 'crit':
        playTone(ctx, 'sawtooth', 260, 75, now, 0.14, 0.12);
        playTone(ctx, 'triangle', 980, 1480, now + 0.01, 0.16, 0.11);
        playFilteredNoise(ctx, now, 0.12, 'highpass', 1800, 600, 0.09);
        break;

      case 'skill':
        playTone(ctx, 'sawtooth', 320, 640, now, 0.2, 0.09);
        playTone(ctx, 'triangle', 480, 960, now + 0.04, 0.24, 0.1);
        playFilteredNoise(ctx, now, 0.18, 'bandpass', 1200, 3200, 0.08);
        break;

      case 'enemy_death':
        playTone(ctx, 'square', 340, 110, now, 0.16, 0.07);
        playTone(ctx, 'triangle', 520, 780, now + 0.07, 0.14, 0.08);
        playFilteredNoise(ctx, now, 0.14, 'lowpass', 1400, 260, 0.09);
        break;

      case 'level_up': {
        const notes = [523.25, 659.25, 783.99, 1046.5];
        for (let i = 0; i < notes.length; i += 1) {
          playTone(ctx, 'triangle', notes[i], notes[i], now + i * 0.07, 0.22, 0.1);
        }
        break;
      }

      case 'boss_spawn':
        playTone(ctx, 'sawtooth', 110, 82, now, 0.55, 0.13);
        playTone(ctx, 'triangle', 165, 123, now + 0.04, 0.5, 0.1);
        playFilteredNoise(ctx, now, 0.24, 'lowpass', 600, 140, 0.1);
        break;

      case 'button':
        playTone(ctx, 'sine', 660, 880, now, 0.055, 0.06);
        break;
    }
  } catch {
    // Never throw from audio synthesis
  }
}
