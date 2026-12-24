/**
 * Procedural Style 10 (Arcane Neon Rune) SVG Primitives Library
 * Generates precision polar-math arcane rune rings, 3-layer neon glow filters,
 * plasma edge turbulence filters, perspective ground impact rings, and sparks.
 */

export const PALETTES = {
  gold: {
    name: 'Physical Burst / Heavy Strike',
    bgCenter: '#3D2608',
    bgMid: '#18120E',
    bgEdge: '#090C12',
    primary: '#F59E0B',
    bright: '#FCD34D',
    hot: '#FEF08A',
    core: '#FFFDF5',
    darkFill: '#78350F',
  },
  cyan: {
    name: 'Wind / Multi-Hit / Speed',
    bgCenter: '#0C3B58',
    bgMid: '#0A1D2E',
    bgEdge: '#080B10',
    primary: '#0EA5E9',
    bright: '#38BDF8',
    hot: '#A5F3FC',
    core: '#FFFFFF',
    darkFill: '#0C4A6E',
  },
  crimson: {
    name: 'Buff / Fury / War Roar',
    bgCenter: '#520D21',
    bgMid: '#220912',
    bgEdge: '#080A10',
    primary: '#F43F5E',
    bright: '#FB7185',
    hot: '#FDA4AF',
    core: '#FFE4EC',
    darkFill: '#881337',
  },
  silver: {
    name: 'Defense / Shield / Holy',
    bgCenter: '#1E293B',
    bgMid: '#111827',
    bgEdge: '#090C12',
    primary: '#94A3B8',
    bright: '#E2E8F0',
    hot: '#FDE68A',
    core: '#FFFFFF',
    darkFill: '#334155',
  },
  violet: {
    name: 'Arcane / Lightning / Magic',
    bgCenter: '#2E1065',
    bgMid: '#160B2E',
    bgEdge: '#090A12',
    primary: '#8B5CF6',
    bright: '#A78BFA',
    hot: '#DDD6FE',
    core: '#F5F3FF',
    darkFill: '#4C1D95',
  },
  emerald: {
    name: 'Nature / Poison / Sustain',
    bgCenter: '#064E3B',
    bgMid: '#07221B',
    bgEdge: '#080C10',
    primary: '#10B981',
    bright: '#34D399',
    hot: '#A7F3D0',
    core: '#ECFDF5',
    darkFill: '#065F46',
  },
};

/**
 * Builds 3-layer neon glow filters, plasma turbulence edge filter, and obsidian radial backdrop.
 */
export function buildNeonDefs(paletteKey = 'gold', { bgCx = '50%', bgCy = '50%' } = {}) {
  const p = typeof paletteKey === 'string' ? PALETTES[paletteKey] ?? PALETTES.gold : paletteKey;
  return `
    <radialGradient id="obsidianBg" cx="${bgCx}" cy="${bgCy}" r="66%">
      <stop offset="0%" stop-color="${p.bgCenter}" />
      <stop offset="44%" stop-color="${p.bgMid}" />
      <stop offset="80%" stop-color="#0D1118" />
      <stop offset="100%" stop-color="${p.bgEdge}" />
    </radialGradient>

    <radialGradient id="impactBurst" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="${p.core}" stop-opacity="1" />
      <stop offset="26%" stop-color="${p.hot}" stop-opacity="0.92" />
      <stop offset="58%" stop-color="${p.primary}" stop-opacity="0.45" />
      <stop offset="100%" stop-color="${p.primary}" stop-opacity="0" />
    </radialGradient>

    <!-- 3-layer neon bloom: tight white core (1.2) + saturated mid (4.8) + soft ambient (13) -->
    <filter id="neonTriGlow" x="-40%" y="-40%" width="180%" height="180%">
      <feGaussianBlur stdDeviation="13" result="ambient" />
      <feGaussianBlur stdDeviation="4.8" result="mid" />
      <feGaussianBlur stdDeviation="1.2" result="core" />
      <feMerge>
        <feMergeNode in="ambient" />
        <feMergeNode in="mid" />
        <feMergeNode in="core" />
        <feMergeNode in="SourceGraphic" />
      </feMerge>
    </filter>

    <filter id="neonCrisp" x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur stdDeviation="4.2" result="mid" />
      <feGaussianBlur stdDeviation="1.3" result="tight" />
      <feMerge>
        <feMergeNode in="mid" />
        <feMergeNode in="tight" />
        <feMergeNode in="SourceGraphic" />
      </feMerge>
    </filter>

    <!-- Subtle plasma/flame edge turbulence for energy slashes & auras -->
    <filter id="plasmaEdge" x="-35%" y="-35%" width="170%" height="170%">
      <feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="2" seed="7" result="noise" />
      <feDisplacementMap in="SourceGraphic" in2="noise" scale="4.5" xChannelSelector="R" yChannelSelector="G" result="warped" />
      <feGaussianBlur in="warped" stdDeviation="6" result="bloom" />
      <feMerge>
        <feMergeNode in="bloom" />
        <feMergeNode in="warped" />
      </feMerge>
    </filter>
  `;
}

// Pure abstract geometric fantasy rune strokes (strictly zero readable Latin/CJK letters)
const ABSTRACT_GLYPHS = [
  'M -4,-5 L 0,5 L 4,-5 M -3,0 L 3,0',
  'M 0,-6 L 0,6 M -4,-2 L 4,2 M -3,4 L 3,-4',
  'M -4,-4 L 4,-4 L 0,5 Z',
  'M 0,-6 L 4,0 L 0,6 L -4,0 Z',
  'M -4,4 L 0,-5 L 4,4 M 0,-1 L 0,5',
  'M -4,-5 L 4,5 M 4,-5 L -4,5 M 0,-6 L 0,6',
];

/**
 * Generates a polar-math precision arcane rune magic circle with equidistant ticks,
 * cardinal 4-point diamond compass nodes, and abstract geometric glyphs.
 */
export function buildArcaneRuneRing({
  cx = 256,
  cy = 256,
  r = 186,
  palette = 'gold',
  ticks = 36,
  glyphCount = 12,
  opacity = 0.62,
  dashArray = '28 10 8 10',
} = {}) {
  const p = typeof palette === 'string' ? PALETTES[palette] ?? PALETTES.gold : palette;
  const innerR = r - 18;
  const midR = r - 9;

  const tickLines = [];
  for (let i = 0; i < ticks; i++) {
    const rad = (i * 2 * Math.PI) / ticks;
    const isMajor = i % 3 === 0;
    const r0 = isMajor ? innerR - 4 : innerR;
    const r1 = isMajor ? r + 3 : r - 13;
    const x1 = (cx + Math.cos(rad) * r0).toFixed(1);
    const y1 = (cy + Math.sin(rad) * r0).toFixed(1);
    const x2 = (cx + Math.cos(rad) * r1).toFixed(1);
    const y2 = (cy + Math.sin(rad) * r1).toFixed(1);
    tickLines.push(
      `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${isMajor ? p.hot : p.primary}" stroke-width="${isMajor ? 1.8 : 1.1}" opacity="${isMajor ? 0.85 : 0.55}" />`,
    );
  }

  const glyphs = [];
  for (let i = 0; i < glyphCount; i++) {
    const deg = (i * 360) / glyphCount + 15;
    const rad = (deg * Math.PI) / 180;
    const gx = (cx + Math.cos(rad) * midR).toFixed(1);
    const gy = (cy + Math.sin(rad) * midR).toFixed(1);
    const d = ABSTRACT_GLYPHS[i % ABSTRACT_GLYPHS.length];
    glyphs.push(
      `<g transform="translate(${gx},${gy}) rotate(${(deg + 90).toFixed(1)})"><path d="${d}" fill="none" stroke="${p.hot}" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" /></g>`,
    );
  }

  const cardinals = [0, 90, 180, 270].map((deg) => {
    const rad = (deg * Math.PI) / 180;
    const nx = (cx + Math.cos(rad) * r).toFixed(1);
    const ny = (cy + Math.sin(rad) * r).toFixed(1);
    return `<g transform="translate(${nx},${ny}) rotate(${deg})"><polygon points="0,-10 7,0 0,10 -7,0" fill="${p.core}" stroke="${p.bright}" stroke-width="1.4" /></g>`;
  });

  return `
    <g opacity="${opacity}" filter="url(#neonCrisp)">
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${p.primary}" stroke-width="2.2" stroke-dasharray="${dashArray}" />
      <circle cx="${cx}" cy="${cy}" r="${innerR}" fill="none" stroke="${p.bright}" stroke-width="1.3" opacity="0.78" />
      ${tickLines.join('\n      ')}
      ${glyphs.join('\n      ')}
      ${cardinals.join('\n      ')}
    </g>
  `;
}

/**
 * Generates a perspective foreshortened ground impact rune ring.
 */
export function buildPerspectiveImpactRing({
  cx = 256,
  cy = 392,
  rx = 182,
  ry = 44,
  palette = 'gold',
  ticks = 24,
} = {}) {
  const p = typeof palette === 'string' ? PALETTES[palette] ?? PALETTES.gold : palette;
  const radialTicks = [];
  for (let i = 0; i < ticks; i++) {
    const rad = (i * 2 * Math.PI) / ticks;
    const x1 = (cx + Math.cos(rad) * (rx * 0.8)).toFixed(1);
    const y1 = (cy + Math.sin(rad) * (ry * 0.8)).toFixed(1);
    const x2 = (cx + Math.cos(rad) * rx).toFixed(1);
    const y2 = (cy + Math.sin(rad) * ry).toFixed(1);
    radialTicks.push(
      `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${p.bright}" stroke-width="1.4" opacity="0.68" />`,
    );
  }
  return `
    <g filter="url(#neonTriGlow)">
      <ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="none" stroke="${p.primary}" stroke-width="2.8" stroke-dasharray="52 12 22 10" opacity="0.82" />
      <ellipse cx="${cx}" cy="${cy}" rx="${(rx * 0.8).toFixed(1)}" ry="${(ry * 0.8).toFixed(1)}" fill="none" stroke="${p.hot}" stroke-width="1.8" opacity="0.9" />
      ${radialTicks.join('\n      ')}
      <polygon points="${cx - rx},${cy} ${cx - rx + 11},${cy - 5} ${cx - rx + 22},${cy} ${cx - rx + 11},${cy + 5}" fill="${p.core}" />
      <polygon points="${cx + rx},${cy} ${cx + rx - 11},${cy - 5} ${cx + rx - 22},${cy} ${cx + rx - 11},${cy + 5}" fill="${p.core}" />
      <polygon points="${cx},${cy + ry} ${cx + 8},${cy + ry - 7} ${cx},${cy + ry - 14} ${cx - 8},${cy + ry - 7}" fill="${p.core}" />
    </g>
  `;
}

/**
 * Generates glowing diamond + dot energy sparks.
 */
export function buildSparks(points, palette = 'gold') {
  const p = typeof palette === 'string' ? PALETTES[palette] ?? PALETTES.gold : palette;
  const items = points.map(([x, y, r = 3, diamond = false]) => {
    if (diamond) {
      const s = r * 2.2;
      return `<polygon points="${x},${y - s} ${x + r},${y} ${x},${y + s} ${x - r},${y}" fill="${p.core}" />`;
    }
    return `<circle cx="${x}" cy="${y}" r="${r}" fill="${r >= 3 ? p.core : p.bright}" />`;
  });
  return `<g filter="url(#neonCrisp)">\n  ${items.join('\n  ')}\n</g>`;
}
