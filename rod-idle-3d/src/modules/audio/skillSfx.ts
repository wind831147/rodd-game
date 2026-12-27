import type { AudioBus } from './audioEngine';
import { jitter, playFilteredNoise, playTone } from './audioEngine';

/** 不動壁壘: a heavy shield is planted (dull boom), then the steel rings out. About 0.45s */
export function playSkillBulwark(bus: AudioBus, now: number): void {
  const pitch = jitter(1, 0.03);
  playTone(bus, {
    type: 'sine',
    startFreq: 165 * pitch,
    endFreq: 58 * pitch,
    startTime: now,
    duration: 0.24,
    volume: 0.36,
    attack: 0.004,
  });
  playFilteredNoise(bus, {
    startTime: now,
    duration: 0.12,
    filterType: 'lowpass',
    startFreq: 900,
    endFreq: 220,
    q: 0.9,
    volume: 0.2,
    attack: 0.004,
  });
  // Two partials that do not fit each other sound like struck metal
  playTone(bus, {
    type: 'triangle',
    startFreq: 640 * pitch,
    endFreq: 610 * pitch,
    startTime: now + 0.03,
    duration: 0.42,
    volume: 0.16,
    attack: 0.006,
  });
  playTone(bus, {
    type: 'sine',
    startFreq: 1490 * pitch,
    endFreq: 1440 * pitch,
    startTime: now + 0.03,
    duration: 0.36,
    volume: 0.09,
    attack: 0.006,
  });
}

/** 裂甲突刺: a thin high stab, then plates break. About 0.35s and never louder than 重劈斬 */
export function playSkillSunder(bus: AudioBus, now: number): void {
  const pitch = jitter(1, 0.05);
  playFilteredNoise(bus, {
    startTime: now,
    duration: 0.09,
    filterType: 'bandpass',
    startFreq: 2200 * pitch,
    endFreq: 5200 * pitch,
    q: 2.4,
    volume: 0.24,
    attack: 0.004,
  });
  playTone(bus, {
    type: 'triangle',
    startFreq: 1250 * pitch,
    endFreq: 2500 * pitch,
    startTime: now,
    duration: 0.08,
    volume: 0.14,
    attack: 0.004,
  });
  playTone(bus, {
    type: 'sine',
    startFreq: 210 * pitch,
    endFreq: 82 * pitch,
    startTime: now + 0.05,
    duration: 0.15,
    volume: 0.28,
    attack: 0.003,
  });
  for (let i = 0; i < 3; i += 1) {
    playFilteredNoise(bus, {
      startTime: now + 0.07 + i * 0.055,
      duration: 0.08,
      filterType: 'highpass',
      startFreq: (3200 - i * 500) * pitch,
      endFreq: (1500 - i * 200) * pitch,
      q: 0.8,
      volume: 0.17 - i * 0.04,
      attack: 0.003,
    });
  }
}

/** 震地柄擊: deep earth-shaking sub thud + gravelly rock crumble. About 0.46s */
export function playSkillTremor(bus: AudioBus, now: number): void {
  const pitch = jitter(1, 0.04);
  playTone(bus, {
    type: 'sine',
    startFreq: 135 * pitch,
    endFreq: 42 * pitch,
    startTime: now,
    duration: 0.34,
    volume: 0.42,
    attack: 0.004,
  });
  playTone(bus, {
    type: 'triangle',
    startFreq: 260 * pitch,
    endFreq: 78 * pitch,
    startTime: now,
    duration: 0.22,
    volume: 0.22,
    attack: 0.003,
  });
  playFilteredNoise(bus, {
    startTime: now + 0.01,
    duration: 0.28,
    filterType: 'lowpass',
    startFreq: 1200,
    endFreq: 180,
    q: 1.1,
    volume: 0.26,
    attack: 0.005,
  });
  for (let i = 0; i < 2; i += 1) {
    playFilteredNoise(bus, {
      startTime: now + 0.12 + i * 0.08,
      duration: 0.1,
      filterType: 'bandpass',
      startFreq: (950 - i * 220) * pitch,
      endFreq: (420 - i * 100) * pitch,
      q: 1.4,
      volume: 0.15 - i * 0.04,
      attack: 0.004,
    });
  }
}

/** 蓄力處決斬: charged low hum -> razor metallic guillotine cleave + execute chime. About 0.48s */
export function playSkillExecution(bus: AudioBus, now: number): void {
  const pitch = jitter(1, 0.04);
  playTone(bus, {
    type: 'sawtooth',
    startFreq: 180 * pitch,
    endFreq: 72 * pitch,
    startTime: now,
    duration: 0.26,
    volume: 0.24,
    attack: 0.004,
    filter: { type: 'lowpass', startFreq: 1400, endFreq: 280, q: 1.4 },
  });
  playFilteredNoise(bus, {
    startTime: now,
    duration: 0.14,
    filterType: 'bandpass',
    startFreq: 3800 * pitch,
    endFreq: 1100 * pitch,
    q: 1.8,
    volume: 0.28,
    attack: 0.003,
  });
  playTone(bus, {
    type: 'sine',
    startFreq: 148 * pitch,
    endFreq: 48 * pitch,
    startTime: now + 0.02,
    duration: 0.3,
    volume: 0.38,
    attack: 0.004,
  });
  playTone(bus, {
    type: 'triangle',
    startFreq: 880 * pitch,
    endFreq: 1320 * pitch,
    startTime: now + 0.04,
    duration: 0.26,
    volume: 0.14,
    attack: 0.005,
  });
}
