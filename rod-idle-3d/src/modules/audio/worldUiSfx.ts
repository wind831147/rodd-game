import type { AudioBiome, AudioBus } from './audioEngine';
import { jitter, playFilteredNoise, playTone } from './audioEngine';

let footstepAlternate = false;

export function playFootstep(bus: AudioBus, now: number, biome: AudioBiome): void {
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

export function playMonsterCry(bus: AudioBus, now: number, biome: AudioBiome): void {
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

export function playBossRoar(bus: AudioBus, now: number, biome: AudioBiome): void {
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

export function playBossSpawn(bus: AudioBus, now: number): void {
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

export function playPortalWarp(bus: AudioBus, now: number): void {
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

export function playLevelUp(bus: AudioBus, now: number): void {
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

export function playUpgrade(bus: AudioBus, now: number): void {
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

export function playDismantle(bus: AudioBus, now: number): void {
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

export function playButton(bus: AudioBus, now: number): void {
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
