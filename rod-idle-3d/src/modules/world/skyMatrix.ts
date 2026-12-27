import type { BiomeId, WeatherType } from '../../shared/types';

export interface SkyConfig {
  bg: string;
  fog: string;
  dirColor: string;
  dirIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
}

export const SKY_MATRIX: Record<WeatherType, Record<BiomeId, SkyConfig>> = {
  sunny: {
    forest: {
      bg: '#68cbff', fog: '#b2e4ff', dirColor: '#fff8e7', dirIntensity: 1.75,
      hemiSky: '#bae6fd', hemiGround: '#3f6212', hemiIntensity: 0.95,
    },
    desert: {
      bg: '#f7c24e', fog: '#fde68a', dirColor: '#fef08a', dirIntensity: 1.85,
      hemiSky: '#fef3c7', hemiGround: '#9a3412', hemiIntensity: 0.9,
    },
    icefield: {
      bg: '#74bdff', fog: '#d4ecff', dirColor: '#e0f2fe', dirIntensity: 1.6,
      hemiSky: '#e0f2fe', hemiGround: '#1e3a8a', hemiIntensity: 0.98,
    },
    volcano: {
      bg: '#c2542b', fog: '#f59e0b', dirColor: '#ffedd5', dirIntensity: 1.75,
      hemiSky: '#fdba74', hemiGround: '#572414', hemiIntensity: 0.98,
    },
    ruins: {
      bg: '#5b599e', fog: '#a5b4fc', dirColor: '#e0e7ff', dirIntensity: 1.68,
      hemiSky: '#c7d2fe', hemiGround: '#312e81', hemiIntensity: 1.02,
    },
    sanctum: {
      bg: '#80ccff', fog: '#fef3c7', dirColor: '#fffbeb', dirIntensity: 1.82,
      hemiSky: '#e0f2fe', hemiGround: '#92400e', hemiIntensity: 1.05,
    },
  },
  rain: {
    forest: {
      bg: '#4b6582', fog: '#6886a6', dirColor: '#e2e8f0', dirIntensity: 1.48,
      hemiSky: '#cbd5e1', hemiGround: '#2e5244', hemiIntensity: 1.18,
    },
    desert: {
      bg: '#616b80', fog: '#7e8aa1', dirColor: '#f1f5f9', dirIntensity: 1.5,
      hemiSky: '#cbd5e1', hemiGround: '#6b3410', hemiIntensity: 1.16,
    },
    icefield: {
      bg: '#426082', fog: '#6284a8', dirColor: '#e0f2fe', dirIntensity: 1.46,
      hemiSky: '#bae6fd', hemiGround: '#334155', hemiIntensity: 1.2,
    },
    volcano: {
      bg: '#594247', fog: '#825c5a', dirColor: '#ffedd5', dirIntensity: 1.5,
      hemiSky: '#e2e8f0', hemiGround: '#451a03', hemiIntensity: 1.18,
    },
    ruins: {
      bg: '#414675', fog: '#656da3', dirColor: '#e0e7ff', dirIntensity: 1.5,
      hemiSky: '#cbd5e1', hemiGround: '#312e81', hemiIntensity: 1.22,
    },
    sanctum: {
      bg: '#4e6b8a', fog: '#7898b8', dirColor: '#f8fafc', dirIntensity: 1.52,
      hemiSky: '#e0f2fe', hemiGround: '#475569', hemiIntensity: 1.2,
    },
  },
  blizzard: {
    forest: {
      bg: '#32547c', fog: '#89bceb', dirColor: '#e0f2fe', dirIntensity: 1.2,
      hemiSky: '#bae6fd', hemiGround: '#1e3a5f', hemiIntensity: 0.95,
    },
    desert: {
      bg: '#3f5f85', fog: '#99c4ea', dirColor: '#e0f2fe', dirIntensity: 1.22,
      hemiSky: '#cfe8ff', hemiGround: '#475569', hemiIntensity: 0.92,
    },
    icefield: {
      bg: '#264674', fog: '#78b2e8', dirColor: '#dbeafe', dirIntensity: 1.2,
      hemiSky: '#bae6fd', hemiGround: '#1e3a8a', hemiIntensity: 0.98,
    },
    volcano: {
      bg: '#4a4a6e', fog: '#8ea8cf', dirColor: '#e0f2fe', dirIntensity: 1.28,
      hemiSky: '#bae6fd', hemiGround: '#3b1d1a', hemiIntensity: 0.98,
    },
    ruins: {
      bg: '#313d6e', fog: '#859ee0', dirColor: '#e0e7ff', dirIntensity: 1.26,
      hemiSky: '#c7d2fe', hemiGround: '#1e1b4b', hemiIntensity: 1.0,
    },
    sanctum: {
      bg: '#3b6491', fog: '#a3d0f5', dirColor: '#f0f9ff', dirIntensity: 1.32,
      hemiSky: '#e0f2fe', hemiGround: '#334155', hemiIntensity: 1.04,
    },
  },
  volcano: {
    forest: {
      bg: '#7d2612', fog: '#c94312', dirColor: '#fdba74', dirIntensity: 1.65,
      hemiSky: '#fb923c', hemiGround: '#450a0a', hemiIntensity: 0.92,
    },
    desert: {
      bg: '#8c2a0e', fog: '#de4d10', dirColor: '#fde047', dirIntensity: 1.78,
      hemiSky: '#fb923c', hemiGround: '#451a03', hemiIntensity: 0.92,
    },
    icefield: {
      bg: '#6d2229', fog: '#bd3930', dirColor: '#fed7aa', dirIntensity: 1.58,
      hemiSky: '#f97316', hemiGround: '#3b0764', hemiIntensity: 0.9,
    },
    volcano: {
      bg: '#852814', fog: '#d94816', dirColor: '#fed7aa', dirIntensity: 1.78,
      hemiSky: '#fb923c', hemiGround: '#431407', hemiIntensity: 0.98,
    },
    ruins: {
      bg: '#632446', fog: '#a83b52', dirColor: '#fde68a', dirIntensity: 1.62,
      hemiSky: '#f472b6', hemiGround: '#2e1065', hemiIntensity: 0.95,
    },
    sanctum: {
      bg: '#8a3520', fog: '#e0632c', dirColor: '#fef08a', dirIntensity: 1.72,
      hemiSky: '#fdba74', hemiGround: '#451a03', hemiIntensity: 0.98,
    },
  },
};

export function getSkyConfig(biome: BiomeId, weather: WeatherType): SkyConfig {
  return SKY_MATRIX[weather][biome];
}
