import type { EnemyTier } from '../../shared/types';

export type EnemyRigArchetype =
  | 'slime'
  | 'biped'
  | 'quadruped'
  | 'crawler'
  | 'floating'
  | 'winged_colossus';

export type EnemyAttackStyle =
  | 'bounce'
  | 'club_chop'
  | 'double_slam'
  | 'pounce_bite'
  | 'pincer_snap'
  | 'mummy_claw'
  | 'horn_gore'
  | 'staff_wave'
  | 'lance_thrust'
  | 'wisp_dash'
  | 'colossus_claw';

export type EnemySkillStyle =
  | 'ranged_spit'
  | 'ranged_tail'
  | 'ranged_staff'
  | 'ranged_breath'
  | 'ranged_shards'
  | 'melee_heavy_slam'
  | 'melee_horn_charge'
  | 'melee_frenzy_slash';

export interface EnemyRigProfile {
  archetype: EnemyRigArchetype;
  attackStyle: EnemyAttackStyle;
  skillStyle: EnemySkillStyle;
  meleeLunge: number;
  skillLunge: number;
  bobAmp: number;
  bobSpeed: number;
  /** Idle wing beat; default 2.4 */
  wingRate?: number;
  /** Share of the body lean that is kept; long bodies would push their feet through the ground. Default 1 */
  leanScale?: number;
}

export interface EnemyBodyMotion {
  offsetX: number;
  offsetY: number;
  offsetZ: number;
  bodyRotX: number;
  bodyRotY: number;
  bodyRotZ: number;
  scaleX: number;
  scaleY: number;
  scaleZ: number;
}

export interface EnemyBodyMotionInput {
  t: number;
  isTelegraphing: boolean;
  enemyNextIsSkill: boolean;
  telegraphRatio: number;
  isMelee: boolean;
  meleeElapsed: number;
  isSkill: boolean;
  skillElapsed: number;
  isHit: boolean;
  hitStrength: number;
  hitComboDir: 1 | -1;
}

export function isRangedSkillStyle(style: EnemySkillStyle): boolean {
  return (
    style === 'ranged_spit' ||
    style === 'ranged_tail' ||
    style === 'ranged_staff' ||
    style === 'ranged_breath' ||
    style === 'ranged_shards'
  );
}

export function createEnemyBodyMotion(): EnemyBodyMotion {
  return { offsetX: 0, offsetY: 0, offsetZ: 0, bodyRotX: 0, bodyRotY: 0, bodyRotZ: 0, scaleX: 1, scaleY: 1, scaleZ: 1 };
}

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const easeOut = (p: number) => { const c = clamp01(p); return 1 - (1 - c) * (1 - c); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function setScl(out: EnemyBodyMotion, x: number, y: number, z: number) {
  out.scaleX = x; out.scaleY = y; out.scaleZ = z;
}

function applyNormalTelegraph(style: EnemyAttackStyle, c: number, t: number, out: EnemyBodyMotion) {
  switch (style) {
    case 'bounce':
      out.offsetZ -= 0.24 * c; out.bodyRotX -= 0.14 * c;
      setScl(out, 1 + 0.26 * c, 1 - 0.34 * c, 1 + 0.26 * c); break;
    case 'club_chop':
      out.offsetZ -= 0.24 * c; out.bodyRotX -= 0.2 * c; out.bodyRotY -= 0.36 * c;
      setScl(out, 1 + 0.04 * c, 1 - 0.06 * c, 1); break;
    case 'double_slam':
      out.offsetZ -= 0.22 * c; out.bodyRotX -= 0.22 * c; out.bodyRotY -= 0.24 * c;
      setScl(out, 1 + 0.07 * c, 1 - 0.07 * c, 1 + 0.07 * c); break;
    case 'pounce_bite':
      out.offsetZ -= 0.34 * c; out.bodyRotX += 0.14 * c;
      setScl(out, 1 + 0.08 * c, 1 - 0.18 * c, 1 + 0.12 * c); break;
    case 'pincer_snap':
      out.offsetZ -= 0.22 * c; out.bodyRotX -= 0.14 * c;
      setScl(out, 1 + 0.1 * c, 1 - 0.08 * c, 1); break;
    case 'mummy_claw':
      out.offsetZ -= 0.2 * c; out.bodyRotX -= 0.2 * c; out.bodyRotZ += 0.16 * c; break;
    case 'horn_gore':
      out.offsetZ -= 0.32 * c; out.offsetX += Math.sin(t * 26) * 0.03 * c; out.bodyRotX += 0.22 * c;
      setScl(out, 1, 1 - 0.1 * c, 1 + 0.08 * c); break;
    case 'staff_wave':
      out.offsetZ -= 0.2 * c; out.bodyRotX -= 0.16 * c; out.bodyRotY -= 0.3 * c; break;
    case 'lance_thrust':
      out.offsetZ -= 0.28 * c; out.bodyRotY -= 0.4 * c; out.bodyRotX += 0.08 * c;
      out.scaleY = 1 - 0.07 * c; break;
    case 'wisp_dash':
      out.offsetY += 0.3 * c; out.offsetZ -= 0.34 * c; out.bodyRotX += 0.24 * c;
      setScl(out, 1 - 0.1 * c, 1 - 0.1 * c, 1 + 0.12 * c); break;
    case 'colossus_claw':
      out.offsetZ -= 0.24 * c; out.bodyRotX -= 0.24 * c; out.bodyRotY -= 0.22 * c;
      setScl(out, 1 + 0.06 * c, 1 + 0.04 * c, 1); break;
  }
}

function applySkillTelegraph(style: EnemySkillStyle, arch: EnemyRigArchetype, c: number, t: number, out: EnemyBodyMotion) {
  const throb = Math.sin(t * 30) * 0.03 * c;
  out.offsetX += Math.sin(t * 50) * 0.045 * c;
  out.bodyRotZ += Math.cos(t * 46) * 0.04 * c;

  switch (style) {
    case 'ranged_spit':
      out.offsetZ -= 0.28 * c; out.bodyRotX -= 0.16 * c;
      setScl(out, 1 + 0.32 * c + throb, 1 - 0.34 * c - throb, 1 + 0.32 * c + throb); break;
    case 'ranged_tail':
      out.offsetZ -= 0.24 * c; out.bodyRotX -= 0.18 * c;
      setScl(out, 1 + 0.14 * c + throb, 1 - 0.14 * c, 1); break;
    case 'ranged_staff':
      out.offsetY += 0.12 * c; out.offsetZ -= 0.24 * c; out.bodyRotX -= 0.22 * c;
      setScl(out, 1 + 0.08 * c + throb, 1 + 0.06 * c, 1 + 0.08 * c + throb); break;
    case 'ranged_breath':
      out.offsetY += 0.14 * c; out.offsetZ -= 0.32 * c; out.bodyRotX -= 0.32 * c;
      setScl(out, 1 + 0.08 * c + throb, 1 + 0.06 * c, 1 + 0.06 * c); break;
    case 'ranged_shards':
      out.offsetY += 0.42 * c; out.offsetZ -= 0.36 * c;
      setScl(out, 1 + 0.12 * c + throb, 1 + 0.12 * c + throb, 1 + 0.12 * c + throb); break;
    case 'melee_heavy_slam':
      out.offsetZ -= 0.36 * c; out.bodyRotX -= 0.3 * c;
      setScl(out, 1 + 0.14 * c + throb, 1 - 0.14 * c - throb, 1 + 0.14 * c + throb); break;
    case 'melee_horn_charge':
      out.offsetZ -= 0.44 * c; out.offsetX += Math.sin(t * 34) * 0.05 * c; out.bodyRotX += 0.28 * c;
      setScl(out, 1, 1 - 0.14 * c, 1 + 0.14 * c); break;
    case 'melee_frenzy_slash':
      out.offsetZ -= 0.42 * c; out.bodyRotX += (arch === 'quadruped' ? 0.18 : -0.24) * c; out.bodyRotY -= 0.38 * c;
      setScl(out, 1 + 0.1 * c + throb, 1 - 0.16 * c, 1 + 0.12 * c); break;
  }
}

function applyMeleeBurst(style: EnemyAttackStyle, tier: EnemyTier, dist: number, elapsed: number, out: EnemyBodyMotion) {
  const hopBase = tier === 'mega_boss' ? 0.12 : tier === 'major_boss' ? 0.18 : 0.24;

  if (elapsed < 110) {
    const p = elapsed / 110;
    const e = easeOut(p);
    if (style === 'bounce') {
      const stretch = Math.sin(p * Math.PI);
      out.offsetZ = lerp(-0.24, dist, e); out.offsetY += stretch * 0.72; out.bodyRotX = lerp(-0.14, 0.24, e);
      setScl(out, lerp(1.26, 0.84, stretch), lerp(0.66, 1.28, stretch), lerp(1.26, 0.88, stretch));
    } else if (style === 'pounce_bite') {
      out.offsetZ = lerp(-0.34, dist, e); out.offsetY += Math.sin(p * Math.PI) * 0.56;
      out.bodyRotX = lerp(0.14, 0.28, e); setScl(out, 1, lerp(0.82, 1.08, e), lerp(1.12, 1.18, e));
    } else if (style === 'wisp_dash') {
      out.offsetZ = lerp(-0.34, dist, e); out.offsetY += lerp(0.3, -0.1, e);
      out.bodyRotX = lerp(0.24, 0.44, e); out.scaleZ = lerp(1.12, 1.24, e);
    } else if (style === 'lance_thrust') {
      out.offsetZ = lerp(-0.28, dist, e); out.offsetY += Math.sin(p * Math.PI) * 0.08;
      out.bodyRotY = lerp(-0.4, 0.3, e); out.bodyRotX = lerp(0.08, 0.28, e);
    } else if (style === 'horn_gore') {
      out.offsetZ = lerp(-0.32, dist, e); out.offsetY += Math.max(0, (p - 0.35) / 0.65) * 0.2;
      out.bodyRotX = p < 0.45 ? 0.24 : lerp(0.24, -0.38, (p - 0.45) / 0.55);
    } else if (style === 'pincer_snap') {
      out.offsetZ = lerp(-0.22, dist, e); out.offsetY += Math.sin(p * Math.PI) * 0.08;
      out.bodyRotX = lerp(-0.14, 0.2, e); out.scaleX = lerp(1.1, 0.94, e);
    } else if (style === 'mummy_claw') {
      out.offsetZ = lerp(-0.2, dist, e); out.offsetY += Math.sin(p * Math.PI) * 0.16;
      out.bodyRotX = lerp(-0.2, 0.3, e); out.bodyRotZ = lerp(0.16, -0.18, e);
    } else {
      out.offsetZ = lerp(-0.24, dist, e); out.offsetY += Math.sin(p * Math.PI) * hopBase;
      out.bodyRotX = lerp(-0.22, 0.26, e); out.bodyRotY = lerp(-0.34, 0.46, e); out.bodyRotZ = -0.14 * Math.sin(p * Math.PI);
    }
  } else if (elapsed < 220) {
    const s = (elapsed - 110) / 110;
    out.offsetZ = dist * (1 - s * 0.14);
    if (style === 'bounce') {
      const sq = Math.sin(s * Math.PI);
      setScl(out, 1 + sq * 0.26, 1 - sq * 0.28, 1 + sq * 0.24); out.bodyRotX = 0.24 * (1 - s * 0.4);
    } else if (style === 'horn_gore') {
      out.bodyRotX = -0.38 * (1 - s * 0.3); out.offsetY += 0.16 * (1 - s);
    } else if (style === 'lance_thrust') {
      out.bodyRotY = lerp(0.3, 0.12, s); out.bodyRotX = lerp(0.28, 0.18, s);
    } else if (style === 'mummy_claw') {
      out.bodyRotX = 0.3 - s * 0.1; out.bodyRotZ = lerp(-0.18, 0.12, s);
    } else {
      out.bodyRotX = 0.26 - s * 0.1; out.bodyRotY = lerp(0.46, -0.26, s); out.bodyRotZ = 0.12 * Math.sin(s * Math.PI);
    }
  } else {
    const r = (elapsed - 220) / 220;
    const inv = 1 - clamp01(r);
    out.offsetZ = dist * 0.86 * inv * inv;
    out.offsetY += Math.sin(r * Math.PI) * (tier === 'mega_boss' ? 0.06 : 0.14);
    out.bodyRotX = (style === 'horn_gore' ? -0.26 : 0.16) * inv;
    out.bodyRotY = (style === 'lance_thrust' ? 0.12 : -0.26) * inv;
  }
}

function applySkillBurst(style: EnemySkillStyle, tier: EnemyTier, dist: number, elapsed: number, out: EnemyBodyMotion) {
  if (isRangedSkillStyle(style)) {
    const standoff = style === 'ranged_staff' ? 0.22 : style === 'ranged_breath' ? 0.3 : style === 'ranged_tail' ? 0.38 : style === 'ranged_spit' ? 0.44 : 0.48;
    const startZ = style === 'ranged_shards' ? -0.36 : style === 'ranged_breath' ? -0.32 : -0.24;
    if (elapsed < 140) {
      const e = easeOut(elapsed / 140);
      out.offsetZ = lerp(startZ, standoff, e);
      if (style === 'ranged_spit') {
        out.bodyRotX = lerp(-0.16, 0.28, e); setScl(out, lerp(1.32, 0.86, e), lerp(0.66, 1.24, e), lerp(1.32, 1.24, e));
      } else if (style === 'ranged_shards') {
        out.offsetY += lerp(0.42, 0.24, e); out.bodyRotX = lerp(-0.12, 0.22, e); setScl(out, 1 + 0.14 * (1 - e), 1 + 0.14 * (1 - e), 1);
      } else if (style === 'ranged_breath') {
        out.offsetY += lerp(0.14, 0.04, e); out.bodyRotX = lerp(-0.32, 0.14, e); out.scaleZ = 1 + 0.08 * e;
      } else {
        out.offsetY += style === 'ranged_staff' ? lerp(0.12, 0.04, e) : 0; out.bodyRotX = lerp(-0.2, 0.22, e);
      }
    } else if (elapsed < 360) {
      const s = (elapsed - 140) / 220;
      out.offsetZ = standoff * (1 - s * 0.2) + Math.sin(s * Math.PI * 6) * 0.03;
      out.bodyRotX = (style === 'ranged_breath' ? 0.14 : 0.22) * (1 - s * 0.25);
      if (style === 'ranged_shards') out.offsetY += 0.24 * (1 - s * 0.35);
      if (style === 'ranged_spit') { out.scaleY = lerp(1.24, 0.96, s); out.scaleZ = lerp(1.24, 1.0, s); }
    } else {
      const inv = 1 - clamp01((elapsed - 360) / 220);
      out.offsetZ = standoff * 0.8 * inv * inv; out.bodyRotX = 0.16 * inv;
      if (style === 'ranged_shards') out.offsetY += 0.15 * inv;
    }
    return;
  }

  const leapH = tier === 'mega_boss' ? 0.34 : tier === 'major_boss' ? 0.46 : 0.54;
  if (elapsed < 130) {
    const p = elapsed / 130;
    const e = easeOut(p);
    out.offsetZ = lerp(-0.38, dist, e);
    if (style === 'melee_heavy_slam') {
      out.offsetY += Math.sin(p * Math.PI) * leapH; out.bodyRotX = lerp(-0.3, 0.36, e);
      setScl(out, lerp(1.14, 1.18, e), lerp(0.86, 0.84, e), lerp(1.14, 1.16, e));
    } else if (style === 'melee_horn_charge') {
      out.offsetY += Math.max(0, (p - 0.5) / 0.5) * 0.28;
      out.bodyRotX = p < 0.55 ? 0.3 : lerp(0.3, -0.46, (p - 0.55) / 0.45); out.scaleZ = 1.16;
    } else {
      out.offsetY += Math.sin(p * Math.PI) * leapH * 0.65; out.bodyRotX = lerp(-0.22, 0.28, e); out.bodyRotY = lerp(-0.38, 0.52, e);
    }
  } else if (elapsed < 310) {
    const s = (elapsed - 130) / 180;
    out.offsetZ = dist * (1 - s * 0.15);
    if (style === 'melee_heavy_slam') {
      const imp = Math.sin(Math.min(1, s * 2) * Math.PI) * 0.08;
      out.bodyRotX = 0.36 * (1 - s * 0.35); setScl(out, 1 + 0.18 * (1 - s) + imp, 1 - 0.18 * (1 - s) - imp, 1 + 0.16 * (1 - s));
    } else if (style === 'melee_horn_charge') {
      out.offsetY += 0.26 * (1 - s); out.bodyRotX = -0.46 * (1 - s * 0.35);
    } else {
      out.bodyRotX = 0.26 * (1 - s * 0.3); out.bodyRotZ = Math.sin(s * Math.PI * 2) * 0.16;
      out.bodyRotY = s < 0.45 ? lerp(0.52, -0.54, s / 0.45) : lerp(-0.54, 0.38, (s - 0.45) / 0.55);
    }
  } else {
    const r = (elapsed - 310) / 270;
    const inv = 1 - clamp01(r);
    out.offsetZ = dist * 0.85 * inv * inv;
    out.offsetY += Math.sin(r * Math.PI) * (tier === 'mega_boss' ? 0.06 : 0.12);
    out.bodyRotX = (style === 'melee_horn_charge' ? -0.3 : 0.22) * inv;
    out.bodyRotY = (style === 'melee_frenzy_slash' ? 0.38 : 0) * inv;
  }
}

export function computeEnemyBodyMotion(
  profile: EnemyRigProfile,
  tier: EnemyTier,
  inp: EnemyBodyMotionInput,
  out: EnemyBodyMotion,
): EnemyBodyMotion {
  const breath = Math.sin(inp.t * profile.bobSpeed);
  out.offsetX = 0;
  out.offsetY = profile.archetype === 'floating' ? breath * profile.bobAmp : 0;
  out.offsetZ = 0; out.bodyRotX = 0; out.bodyRotY = 0; out.bodyRotZ = 0;
  setScl(out, 1, profile.archetype === 'floating' ? 1 : 1 + breath * 0.012, 1);

  const maxLunge = tier === 'mega_boss' ? 1.62 : tier === 'major_boss' ? 2.0 : 2.42;
  const meleeDist = Math.min(profile.meleeLunge, maxLunge);
  const skillDist = Math.min(profile.skillLunge, maxLunge);

  if (inp.isSkill) {
    applySkillBurst(profile.skillStyle, tier, skillDist, inp.skillElapsed, out);
  } else if (inp.isMelee) {
    applyMeleeBurst(profile.attackStyle, tier, meleeDist, inp.meleeElapsed, out);
  } else if (inp.isTelegraphing) {
    const c = Math.pow(clamp01(inp.telegraphRatio), 0.85);
    if (inp.enemyNextIsSkill) applySkillTelegraph(profile.skillStyle, profile.archetype, c, inp.t, out);
    else applyNormalTelegraph(profile.attackStyle, c, inp.t, out);
  }

  if (inp.isHit && inp.hitStrength > 0) {
    const h = inp.hitStrength;
    const isMega = tier === 'mega_boss';
    const isMajor = tier === 'major_boss';
    out.offsetZ -= h * (isMega ? 0.22 : isMajor ? 0.3 : 0.38);
    out.bodyRotX -= h * (isMega ? 0.14 : isMajor ? 0.18 : 0.22);
    out.bodyRotY += inp.hitComboDir * h * (isMega ? 0.18 : isMajor ? 0.26 : 0.36);
    out.bodyRotZ -= inp.hitComboDir * h * (isMega ? 0.1 : isMajor ? 0.14 : 0.22);
    out.scaleX *= 1 + h * 0.1; out.scaleY *= 1 - h * 0.1; out.scaleZ *= 1 + h * 0.06;
  }

  if (profile.leanScale !== undefined) out.bodyRotX *= profile.leanScale;
  if (profile.archetype !== 'floating' && out.offsetY < 0) out.offsetY = 0;
  return out;
}
