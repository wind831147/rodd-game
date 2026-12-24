import * as THREE from 'three';

export type CrescentPreset =
  | 'hero_slash_outer'
  | 'hero_slash_inner'
  | 'hero_heavy_outer'
  | 'hero_heavy_inner'
  | 'hero_whirl_outer'
  | 'hero_whirl_inner'
  | 'enemy_claw_outer'
  | 'enemy_claw_inner'
  | 'enemy_dark_outer';

interface CrescentSpec {
  radius: number;
  outerWidth: number;
  innerWidth: number;
  halfThickness: number;
  arcSpan: number;
  segments: number;
  /** Peak taper bias along arc (0.5 = symmetric, >0.5 = sharper leading head). */
  peakBias: number;
}

const CRESCENT_SPECS: Record<CrescentPreset, CrescentSpec> = {
  hero_slash_outer: {
    radius: 1.08,
    outerWidth: 0.2,
    innerWidth: 0.14,
    halfThickness: 0.048,
    arcSpan: Math.PI * 0.9,
    segments: 16,
    peakBias: 0.56,
  },
  hero_slash_inner: {
    radius: 0.96,
    outerWidth: 0.11,
    innerWidth: 0.08,
    halfThickness: 0.03,
    arcSpan: Math.PI * 0.84,
    segments: 14,
    peakBias: 0.56,
  },
  hero_heavy_outer: {
    radius: 1.44,
    outerWidth: 0.28,
    innerWidth: 0.18,
    halfThickness: 0.068,
    arcSpan: Math.PI * 0.96,
    segments: 18,
    peakBias: 0.58,
  },
  hero_heavy_inner: {
    radius: 1.24,
    outerWidth: 0.16,
    innerWidth: 0.11,
    halfThickness: 0.042,
    arcSpan: Math.PI * 0.9,
    segments: 16,
    peakBias: 0.58,
  },
  hero_whirl_outer: {
    radius: 1.32,
    outerWidth: 0.24,
    innerWidth: 0.16,
    halfThickness: 0.052,
    arcSpan: Math.PI * 1.15,
    segments: 18,
    peakBias: 0.55,
  },
  hero_whirl_inner: {
    radius: 1.06,
    outerWidth: 0.14,
    innerWidth: 0.1,
    halfThickness: 0.034,
    arcSpan: Math.PI * 1.04,
    segments: 16,
    peakBias: 0.55,
  },
  enemy_claw_outer: {
    radius: 0.96,
    outerWidth: 0.16,
    innerWidth: 0.11,
    halfThickness: 0.04,
    arcSpan: Math.PI * 0.86,
    segments: 14,
    peakBias: 0.55,
  },
  enemy_claw_inner: {
    radius: 0.86,
    outerWidth: 0.09,
    innerWidth: 0.065,
    halfThickness: 0.025,
    arcSpan: Math.PI * 0.78,
    segments: 12,
    peakBias: 0.55,
  },
  enemy_dark_outer: {
    radius: 1.34,
    outerWidth: 0.22,
    innerWidth: 0.14,
    halfThickness: 0.056,
    arcSpan: Math.PI * 0.74,
    segments: 16,
    peakBias: 0.52,
  },
};

const crescentCache = new Map<CrescentPreset, THREE.BufferGeometry>();
let starSpikeCache: THREE.BufferGeometry | null = null;
let dashRingCache: THREE.BufferGeometry | null = null;

function pushTri(
  out: number[],
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  cx: number,
  cy: number,
  cz: number,
): void {
  out.push(ax, ay, az, bx, by, bz, cx, cy, cz);
}

/**
 * Builds a razor-tapered Low-Poly crescent blade in the canonical XY plane
 * (arc angle `0` -> `arcSpan`, matching `THREE.TorusGeometry` arc convention),
 * with diamond cross-section thickness along `+-Z` and needle-sharp tips.
 */
function buildCrescentBladeGeometry(spec: CrescentSpec): THREE.BufferGeometry {
  const { radius, outerWidth, innerWidth, halfThickness, arcSpan, segments, peakBias } = spec;
  const positions: number[] = [];

  // Ring layout per station: [out, top, in, bot], each 3 floats (12 floats/station)
  const rings = new Float32Array((segments + 1) * 12);

  for (let i = 0; i <= segments; i += 1) {
    const u = i / segments;
    const angle = u * arcSpan;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);

    // Smooth asymmetric bell that hits exact 0 at u=0 and u=1
    const warped = u < peakBias ? (u / peakBias) * 0.5 : 0.5 + ((u - peakBias) / (1 - peakBias)) * 0.5;
    const s = Math.sin(warped * Math.PI);
    const widthEnv = Math.pow(Math.max(0, s), 0.78);
    const thickEnv = Math.max(0, s);

    const rOut = radius + outerWidth * widthEnv;
    const rIn = Math.max(0.08, radius - innerWidth * widthEnv);
    const rMid = rIn + (rOut - rIn) * 0.62;
    const zHalf = halfThickness * thickEnv;

    const base = i * 12;
    // 0: outer leading edge
    rings[base] = rOut * cosA;
    rings[base + 1] = rOut * sinA;
    rings[base + 2] = 0;
    // 1: top bevel ridge (+Z)
    rings[base + 3] = rMid * cosA;
    rings[base + 4] = rMid * sinA;
    rings[base + 5] = zHalf;
    // 2: inner trailing feather edge
    rings[base + 6] = rIn * cosA;
    rings[base + 7] = rIn * sinA;
    rings[base + 8] = 0;
    // 3: bottom bevel ridge (-Z)
    rings[base + 9] = rMid * cosA;
    rings[base + 10] = rMid * sinA;
    rings[base + 11] = -zHalf;
  }

  // Start needle tip (i = 0 -> i = 1)
  const tipStartX = rings[0];
  const tipStartY = rings[1];
  const tipStartZ = rings[2];
  const s1 = 12;
  for (let k = 0; k < 4; k += 1) {
    const kNext = (k + 1) % 4;
    const a = s1 + k * 3;
    const b = s1 + kNext * 3;
    pushTri(
      positions,
      tipStartX,
      tipStartY,
      tipStartZ,
      rings[a],
      rings[a + 1],
      rings[a + 2],
      rings[b],
      rings[b + 1],
      rings[b + 2],
    );
  }

  // Faceted middle body quads (i = 1 .. segments - 2)
  for (let i = 1; i < segments - 1; i += 1) {
    const cur = i * 12;
    const nxt = (i + 1) * 12;
    for (let k = 0; k < 4; k += 1) {
      const kNext = (k + 1) % 4;
      const c0 = cur + k * 3;
      const c1 = cur + kNext * 3;
      const n0 = nxt + k * 3;
      const n1 = nxt + kNext * 3;

      pushTri(
        positions,
        rings[c0],
        rings[c0 + 1],
        rings[c0 + 2],
        rings[n0],
        rings[n0 + 1],
        rings[n0 + 2],
        rings[c1],
        rings[c1 + 1],
        rings[c1 + 2],
      );
      pushTri(
        positions,
        rings[n0],
        rings[n0 + 1],
        rings[n0 + 2],
        rings[n1],
        rings[n1 + 1],
        rings[n1 + 2],
        rings[c1],
        rings[c1 + 1],
        rings[c1 + 2],
      );
    }
  }

  // End needle tip (i = segments - 1 -> i = segments)
  const prev = (segments - 1) * 12;
  const endBase = segments * 12;
  const tipEndX = rings[endBase];
  const tipEndY = rings[endBase + 1];
  const tipEndZ = rings[endBase + 2];
  for (let k = 0; k < 4; k += 1) {
    const kNext = (k + 1) % 4;
    const a = prev + k * 3;
    const b = prev + kNext * 3;
    pushTri(
      positions,
      rings[a],
      rings[a + 1],
      rings[a + 2],
      tipEndX,
      tipEndY,
      tipEndZ,
      rings[b],
      rings[b + 1],
      rings[b + 2],
    );
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Lazily cached faceted 8-point tapered diamond star (4 long cardinal rays +
 * 4 crisp secondary diagonal rays, diamond ridge along +-Z).
 */
function buildStarSpikeGeometry(): THREE.BufferGeometry {
  const positions: number[] = [];
  const points = 16; // alternating tip/valley around 360 deg
  const perimX = new Float32Array(points);
  const perimY = new Float32Array(points);
  const apexZ = 0.14;

  for (let i = 0; i < points; i += 1) {
    const angle = (i / points) * Math.PI * 2;
    let r = 0.13;
    if (i % 4 === 0) {
      r = 1.0; // primary cardinal needle spikes
    } else if (i % 2 === 0) {
      r = 0.42; // crisp secondary diagonal spikes
    }
    perimX[i] = Math.cos(angle) * r;
    perimY[i] = Math.sin(angle) * r;
  }

  for (let i = 0; i < points; i += 1) {
    const j = (i + 1) % points;
    // Front (+Z) facet
    pushTri(positions, 0, 0, apexZ, perimX[i], perimY[i], 0, perimX[j], perimY[j], 0);
    // Back (-Z) facet
    pushTri(positions, 0, 0, -apexZ, perimX[j], perimY[j], 0, perimX[i], perimY[i], 0);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Lazily cached faceted low-poly takeoff dash ring lying in the XY plane
 * (rotate X by PI/2 to lay flat on ground).
 */
function buildDashRingGeometry(): THREE.BufferGeometry {
  const geo = new THREE.RingGeometry(0.62, 1.0, 14, 1);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

export function getCrescentBladeGeometry(preset: CrescentPreset): THREE.BufferGeometry {
  let cached = crescentCache.get(preset);
  if (!cached) {
    cached = buildCrescentBladeGeometry(CRESCENT_SPECS[preset]);
    crescentCache.set(preset, cached);
  }
  return cached;
}

export function getStarSpikeGeometry(): THREE.BufferGeometry {
  if (!starSpikeCache) {
    starSpikeCache = buildStarSpikeGeometry();
  }
  return starSpikeCache;
}

export function getDashRingGeometry(): THREE.BufferGeometry {
  if (!dashRingCache) {
    dashRingCache = buildDashRingGeometry();
  }
  return dashRingCache;
}
