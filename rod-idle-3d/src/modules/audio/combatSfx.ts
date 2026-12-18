import type { AudioBus } from './audioEngine';
import { jitter, playFilteredNoise, playTone } from './audioEngine';

export function playSlash(bus: AudioBus, now: number): void {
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

export function playCrit(bus: AudioBus, now: number): void {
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

export function playSkillCleave(bus: AudioBus, now: number): void {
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

export function playSkillWhirlwind(bus: AudioBus, now: number): void {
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

export function playSkillWarcry(bus: AudioBus, now: number): void {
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

export function playGenericSkill(bus: AudioBus, now: number): void {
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

export function playEnemySkill(bus: AudioBus, now: number): void {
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

export function playEnemyDeath(bus: AudioBus, now: number): void {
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
