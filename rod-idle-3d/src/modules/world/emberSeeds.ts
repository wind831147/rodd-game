import { seededUnit } from './SunnyRainWeather3D';

export interface EmberSeed {
  x: number;
  z: number;
  yOffset: number;
  riseSpeed: number;
  swirlAmp: number;
  swirlFreq: number;
  phase: number;
  scale: number;
}

export const EMBER_HALF_COUNT = 40; // 40 bright gold-orange + 40 crimson-orange = 80 rising embers
/**
 * Never between the camera and the fight: half rise behind the Boss, the rest left or right of the
 * fighters. The margins leave room for the swirl (up to 0.9).
 */
function placeEmber(index: number, a: number, b: number): { x: number; z: number } {
  if (index % 2 === 0) return { x: (a - 0.5) * 18, z: -4.5 - b * 5 };
  const side = index % 4 === 1 ? 1 : -1;
  return { x: side * (6 + a * 4), z: (b - 0.5) * 16 };
}

export const EMBER_GOLD_SEEDS: EmberSeed[] = Array.from({ length: EMBER_HALF_COUNT }, (_, i) => ({
  ...placeEmber(i, seededUnit(i * 5 + 41), seededUnit(i * 5 + 42)),
  yOffset: seededUnit(i * 5 + 43) * 12,
  riseSpeed: 2.0 + seededUnit(i * 5 + 44) * 2.1,
  swirlAmp: 0.35 + seededUnit(i * 5 + 45) * 0.55,
  swirlFreq: 1.5 + seededUnit(i * 5 + 46) * 1.4,
  phase: seededUnit(i * 5 + 47) * Math.PI * 2,
  scale: 0.65 + seededUnit(i * 5 + 48) * 0.85,
}));

export const EMBER_RED_SEEDS: EmberSeed[] = Array.from({ length: EMBER_HALF_COUNT }, (_, i) => ({
  ...placeEmber(i, seededUnit(i * 5 + 91), seededUnit(i * 5 + 92)),
  yOffset: seededUnit(i * 5 + 93) * 12,
  riseSpeed: 1.8 + seededUnit(i * 5 + 94) * 2.2,
  swirlAmp: 0.4 + seededUnit(i * 5 + 95) * 0.5,
  swirlFreq: 1.4 + seededUnit(i * 5 + 96) * 1.6,
  phase: seededUnit(i * 5 + 97) * Math.PI * 2,
  scale: 0.6 + seededUnit(i * 5 + 98) * 0.8,
}));
