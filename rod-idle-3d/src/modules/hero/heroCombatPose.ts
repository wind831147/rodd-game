import type { CombatPhase, SkillId } from '../../shared/types';

export interface HeroPoseInput {
  now: number;
  t: number;
  combatPhase: CombatPhase;
  phaseProgress: number;
  collapseProgress: number;
  lastAttackAt: number;
  lastSkillAt: number;
  lastSkillId: SkillId | null;
  lastHeroHitAt: number;
  warCryActive: boolean;
  heroWindupRatio: number;
  heroComboStep: 0 | 1;
}

export interface HeroPoseState {
  offsetZ: number;
  offsetY: number;
  rootScale: number;
  spinY: number;
  bodyRotX: number;
  bodyRotY: number;
  bodyRotZ: number;
  headRotX: number;
  headRotY: number;
  rightArmRotX: number;
  rightArmRotY: number;
  rightArmRotZ: number;
  leftArmRotX: number;
  leftArmRotY: number;
  leftArmRotZ: number;
  capeRotX: number;
  leftLegRotX: number;
  rightLegRotX: number;
  bladeGlowHex: number;
  bladeGlowBoost: number;
  chestEmissiveHex: number;
  chestEmissiveIntensity: number;
}

export function createHeroPoseInput(): HeroPoseInput {
  return {
    now: 0, t: 0, combatPhase: 'fighting', phaseProgress: 0, collapseProgress: 0,
    lastAttackAt: 0, lastSkillAt: 0, lastSkillId: null, lastHeroHitAt: 0,
    warCryActive: false, heroWindupRatio: 0, heroComboStep: 0,
  };
}

export function createHeroPoseState(): HeroPoseState {
  return {
    offsetZ: 0, offsetY: 0, rootScale: 1, spinY: 0,
    bodyRotX: 0, bodyRotY: 0, bodyRotZ: 0, headRotX: 0, headRotY: 0,
    rightArmRotX: 0.25, rightArmRotY: -0.15, rightArmRotZ: -0.18,
    leftArmRotX: 0.25, leftArmRotY: 0, leftArmRotZ: 0.12,
    capeRotX: -0.22, leftLegRotX: 0, rightLegRotX: 0,
    bladeGlowHex: 0, bladeGlowBoost: 0, chestEmissiveHex: 0, chestEmissiveIntensity: 0,
  };
}

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const easeOut = (x: number): number => 1 - (1 - x) * (1 - x);

function setArms(o: HeroPoseState, rx: number, ry: number, rz: number, lx: number, ly: number, lz: number): void {
  o.rightArmRotX = rx; o.rightArmRotY = ry; o.rightArmRotZ = rz;
  o.leftArmRotX = lx; o.leftArmRotY = ly; o.leftArmRotZ = lz;
}

function blendArms(o: HeroPoseState, rx: number, ry: number, rz: number, lx: number, ly: number, lz: number, w: number): void {
  o.rightArmRotX = lerp(o.rightArmRotX, rx, w); o.rightArmRotY = lerp(o.rightArmRotY, ry, w); o.rightArmRotZ = lerp(o.rightArmRotZ, rz, w);
  o.leftArmRotX = lerp(o.leftArmRotX, lx, w); o.leftArmRotY = lerp(o.leftArmRotY, ly, w); o.leftArmRotZ = lerp(o.leftArmRotZ, lz, w);
}

function applyWindupCoil(o: HeroPoseState, step: 0 | 1, ratio: number): void {
  const w = easeOut(Math.max(0, Math.min(1, ratio)));
  if (w <= 0.0001) return;
  if (step === 0) {
    // Forehand right-high coil + left arm raised forward for balance
    o.offsetZ = lerp(o.offsetZ, 0.1, w); o.offsetY = lerp(o.offsetY, -0.08, w);
    o.bodyRotX = lerp(o.bodyRotX, 0.18, w); o.bodyRotY = lerp(o.bodyRotY, -0.52, w); o.bodyRotZ = lerp(o.bodyRotZ, -0.08, w);
    o.headRotX = lerp(o.headRotX, -0.08, w); o.headRotY = lerp(o.headRotY, 0.42, w);
    blendArms(o, 1.95, -0.62, -0.42, 1.05, 0.22, 0.22, w);
    o.capeRotX = lerp(o.capeRotX, -0.14, w); o.leftLegRotX = lerp(o.leftLegRotX, 0.24, w); o.rightLegRotX = lerp(o.rightLegRotX, -0.24, w);
  } else {
    // Backhand left-low coil + left arm cleared outward
    o.offsetZ = lerp(o.offsetZ, 0.08, w); o.offsetY = lerp(o.offsetY, -0.09, w);
    o.bodyRotX = lerp(o.bodyRotX, -0.14, w); o.bodyRotY = lerp(o.bodyRotY, 0.56, w); o.bodyRotZ = lerp(o.bodyRotZ, 0.1, w);
    o.headRotX = lerp(o.headRotX, -0.06, w); o.headRotY = lerp(o.headRotY, -0.42, w);
    blendArms(o, 0.06, 1.02, 0.84, -0.42, -0.18, -0.46, w);
    o.capeRotX = lerp(o.capeRotX, -0.18, w); o.leftLegRotX = lerp(o.leftLegRotX, -0.22, w); o.rightLegRotX = lerp(o.rightLegRotX, 0.24, w);
  }
}

/** 500ms: sword swings across the body, both arms brace behind it, then back to the stance */
function applyBulwarkPose(o: HeroPoseState, p: number): void {
  const w = p < 0.3 ? easeOut(p / 0.3) : p < 0.72 ? 1 : 1 - easeOut((p - 0.72) / 0.28);
  o.offsetY = lerp(o.offsetY, -0.14, w); o.offsetZ = 0.14 * w;
  o.bodyRotX = 0.06 * w; o.bodyRotY = -0.12 * w; o.headRotY = 0.1 * w;
  blendArms(o, 1.5, 1.42, 0.1, 1.35, -0.45, 0.3, w);
  o.leftLegRotX = 0.36 * w; o.rightLegRotX = -0.4 * w; o.capeRotX = lerp(o.capeRotX, -0.5, w);
  o.bladeGlowHex = 0x38bdf8; o.bladeGlowBoost = 1.3 * w;
}

/** 450ms: draw back -> straight dash, tip lands at 200ms with the hit -> slide home */
function applyThrustPose(o: HeroPoseState, p: number): void {
  const draw = Math.min(1, p / 0.18);
  const dash = Math.max(0, Math.min(1, (p - 0.18) / 0.26));
  const back = Math.max(0, (p - 0.62) / 0.38);
  const lunge = easeOut(dash) * (1 - easeOut(back));
  const hold = draw * (1 - easeOut(back));
  o.offsetZ = 0.16 * draw * (1 - dash) - 2.6 * lunge; o.offsetY = lerp(o.offsetY, -0.16, hold);
  o.bodyRotX = -0.34 * lunge; o.bodyRotY = lerp(-0.4 * hold, 0.34 * hold, dash); o.headRotX = 0.24 * lunge;
  blendArms(o, lerp(0.5, 0.16, dash), 0.04, 0, lerp(0.8, -0.5, dash), 0, -0.2, hold);
  o.capeRotX = lerp(o.capeRotX, -1.15, lunge); o.leftLegRotX = 0.7 * lunge; o.rightLegRotX = -0.7 * lunge;
  o.bladeGlowHex = 0xf97316; o.bladeGlowBoost = 1.7 * hold;
}

/** 520ms: raise inverted greatsword high -> slam pommel into the earth at ~220ms -> recover */
function applyPommelTremorPose(o: HeroPoseState, p: number): void {
  if (p < 0.34) {
    const u = easeOut(p / 0.34);
    o.offsetY = lerp(0, 0.34, u); o.offsetZ = lerp(0, -1.35, u);
    o.bodyRotX = lerp(0, 0.24, u); o.headRotX = lerp(0, -0.14, u);
    setArms(o, lerp(0.25, 2.35, u), lerp(-0.15, 0.1, u), lerp(-0.18, 0.22, u), lerp(0.25, 2.15, u), 0.18 * u, lerp(0.12, 0.36, u));
    o.capeRotX = lerp(-0.22, -0.82, u); o.leftLegRotX = 0.34 * u; o.rightLegRotX = -0.34 * u;
    o.bladeGlowHex = 0xa78bfa; o.bladeGlowBoost = 1.1 * u;
  } else if (p < 0.64) {
    const slam = Math.min(1, (p - 0.34) / 0.18);
    const s = slam * slam;
    o.offsetY = lerp(0.34, -0.24, s); o.offsetZ = -1.35;
    o.bodyRotX = lerp(0.24, -0.58, s); o.headRotX = lerp(-0.14, 0.2, s);
    setArms(o, lerp(2.35, -0.55, s), 0.06, 0.08, lerp(2.15, 0.48, s), -0.1, -0.2,);
    o.capeRotX = lerp(-0.82, -1.05, s); o.leftLegRotX = 0.42; o.rightLegRotX = -0.48;
    o.bladeGlowHex = 0xf59e0b; o.bladeGlowBoost = 1.85 * (1 - (p - 0.34) * 1.2);
  } else {
    const rec = easeOut((p - 0.64) / 0.36);
    o.offsetY = lerp(-0.24, 0, rec); o.offsetZ = lerp(-1.35, 0, rec);
    o.bodyRotX = lerp(-0.58, 0, rec); o.headRotX = lerp(0.2, 0, rec);
    setArms(o, lerp(-0.55, 0.25, rec), lerp(0.06, -0.15, rec), lerp(0.08, -0.18, rec), lerp(0.48, 0.25, rec), lerp(-0.1, 0, rec), lerp(-0.2, 0.12, rec));
    o.capeRotX = lerp(-1.05, -0.22, rec); o.leftLegRotX = lerp(0.42, 0, rec); o.rightLegRotX = lerp(-0.48, 0, rec);
    o.bladeGlowHex = 0xa78bfa; o.bladeGlowBoost = 0.9 * (1 - rec);
  }
}

/** 560ms: deep crouched crimson charge -> surging guillotine overhead cleave at ~240ms -> return */
function applyExecutionCleavePose(o: HeroPoseState, p: number): void {
  if (p < 0.36) {
    const u = easeOut(p / 0.36);
    o.offsetY = -0.22 * u; o.offsetZ = lerp(0.18 * u, -1.9, Math.max(0, (p - 0.14) / 0.22));
    o.bodyRotX = lerp(-0.16, 0.32, u); o.bodyRotY = -0.34 * u; o.headRotX = -0.12 * u;
    setArms(o, lerp(0.25, 2.42, u), lerp(-0.15, -0.18, u), lerp(-0.18, 0.18, u), lerp(0.25, 2.25, u), 0.2 * u, lerp(0.12, 0.42, u));
    o.capeRotX = lerp(-0.22, -0.96, u); o.leftLegRotX = 0.46 * u; o.rightLegRotX = -0.46 * u;
    o.bladeGlowHex = 0xf43f5e; o.bladeGlowBoost = 1.2 + 0.9 * u;
  } else if (p < 0.66) {
    const down = Math.min(1, (p - 0.36) / 0.16);
    const s = down * down;
    o.offsetY = lerp(-0.1, -0.26, s); o.offsetZ = -2.45;
    o.bodyRotX = lerp(0.32, -0.64, s); o.bodyRotY = lerp(-0.34, 0.42, s); o.headRotX = lerp(-0.12, 0.18, s);
    setArms(o, lerp(2.42, -0.62, s), lerp(-0.18, 0.22, s), lerp(0.18, 0.12, s), lerp(2.25, 0.38, s), -0.18, -0.3);
    o.capeRotX = -1.1; o.leftLegRotX = 0.54; o.rightLegRotX = -0.58;
    o.bladeGlowHex = 0xfde047; o.bladeGlowBoost = 2.1 * (1 - (p - 0.36) * 1.1);
  } else {
    const rec = easeOut((p - 0.66) / 0.34);
    o.offsetY = lerp(-0.26, 0, rec); o.offsetZ = lerp(-2.45, 0, rec);
    o.bodyRotX = lerp(-0.64, 0, rec); o.bodyRotY = lerp(0.42, 0, rec); o.headRotX = lerp(0.18, 0, rec);
    setArms(o, lerp(-0.62, 0.25, rec), lerp(0.22, -0.15, rec), lerp(0.12, -0.18, rec), lerp(0.38, 0.25, rec), lerp(-0.18, 0, rec), lerp(-0.3, 0.12, rec));
    o.capeRotX = lerp(-1.1, -0.22, rec); o.leftLegRotX = lerp(0.54, 0, rec); o.rightLegRotX = lerp(-0.58, 0, rec);
    o.bladeGlowHex = 0xf43f5e; o.bladeGlowBoost = 1.0 * (1 - rec);
  }
}

export function evaluateHeroCombatPose(inp: HeroPoseInput, out: HeroPoseState): void {
  const { now, t, combatPhase, phaseProgress, warCryActive } = inp;
  const breathe = Math.sin(t * 3.2);

  // Base idle stance
  out.offsetZ = 0; out.offsetY = breathe * 0.035; out.rootScale = 1; out.spinY = 0;
  out.bodyRotX = 0; out.bodyRotY = 0; out.bodyRotZ = 0;
  out.headRotX = breathe * 0.025; out.headRotY = 0;
  setArms(out, 0.25 + breathe * 0.04, -0.15, -0.18, 0.25 - breathe * 0.04, 0, 0.12);
  out.capeRotX = -0.22 - Math.sin(t * 2.8) * 0.07;
  out.leftLegRotX = 0; out.rightLegRotX = 0;
  out.bladeGlowHex = warCryActive ? 0xfde047 : 0;
  out.bladeGlowBoost = warCryActive ? 0.26 + 0.16 * (0.5 + 0.5 * Math.sin(t * 6.5)) : 0;
  out.chestEmissiveHex = 0; out.chestEmissiveIntensity = 0;

  if (combatPhase === 'defeated') {
    const c = easeOut(inp.collapseProgress);
    out.offsetZ = 0.16 * c; out.offsetY = -0.48 * c; out.bodyRotX = 1.15 * c;
    out.headRotX = -0.35 * c; out.headRotY = 0.18 * c;
    setArms(out, lerp(0.25, 0.9, c), lerp(-0.15, -1.48, c), lerp(-0.18, 0.45, c), lerp(0.25, 0.65, c), 0.25 * c, lerp(0.12, -0.58, c));
    out.capeRotX = lerp(-0.22, -0.08, c); out.leftLegRotX = -0.3 * c; out.rightLegRotX = 0.22 * c;
    out.bladeGlowHex = 0; out.bladeGlowBoost = 0;
    out.chestEmissiveHex = 0x991b1b; out.chestEmissiveIntensity = 0.45 + 0.45 * (0.5 + 0.5 * Math.sin(t * 5));
    return;
  }

  const isWalking = combatPhase === 'walking' || combatPhase === 'biome_transition';
  const skillElapsed = now - inp.lastSkillAt;
  const isWarCry = inp.lastSkillAt > 0 && inp.lastSkillId === 'war_cry' && skillElapsed >= 0 && skillElapsed < 650;
  const isHeavy = inp.lastSkillAt > 0 && inp.lastSkillId === 'heavy_cleave' && skillElapsed >= 0 && skillElapsed < 580;
  const isWhirl = inp.lastSkillAt > 0 && inp.lastSkillId === 'whirlwind' && skillElapsed >= 0 && skillElapsed < 1000;
  const isBulwark = inp.lastSkillAt > 0 && inp.lastSkillId === 'iron_bulwark' && skillElapsed >= 0 && skillElapsed < 500;
  const isThrust = inp.lastSkillAt > 0 && inp.lastSkillId === 'sunder_thrust' && skillElapsed >= 0 && skillElapsed < 450;
  const isTremor = inp.lastSkillAt > 0 && inp.lastSkillId === 'pommel_tremor' && skillElapsed >= 0 && skillElapsed < 520;
  const isExec = inp.lastSkillAt > 0 && inp.lastSkillId === 'execution_cleave' && skillElapsed >= 0 && skillElapsed < 560;
  const atkElapsed = now - inp.lastAttackAt;
  const isNormal = inp.lastAttackAt > 0 && atkElapsed >= 0 && atkElapsed < 400;
  const upcomingStep: 0 | 1 = inp.lastAttackAt === 0 ? 0 : inp.heroComboStep === 0 ? 1 : 0;

  if (isWalking) {
    const p = Math.max(0, Math.min(1, phaseProgress));
    const flashPoint = combatPhase === 'biome_transition' ? 0.48 : 0.62;
    const stride = Math.sin(t * 16);
    if (p < flashPoint) {
      const runOut = p / flashPoint;
      out.offsetZ = -5.6 * runOut;
      if (runOut > 0.72) {
        const shrinkT = (runOut - 0.72) / 0.28;
        out.rootScale = 1 - shrinkT * shrinkT * 0.85;
      }
      out.leftLegRotX = stride * 0.72; out.rightLegRotX = -stride * 0.72;
      out.bodyRotX = -0.26; out.headRotX = 0.18; out.offsetY = Math.abs(stride) * 0.13;
      out.capeRotX = -0.78 - stride * 0.15;
      setArms(out, 0.42 + stride * 0.26, -0.14, -0.22, 0.35 - stride * 0.56, 0, -0.08);
    } else {
      const runIn = (p - flashPoint) / (1 - flashPoint);
      out.offsetZ = 2.0 * (1 - easeOut(runIn));
      if (runIn < 0.35) out.rootScale = 0.15 + easeOut(runIn / 0.35) * 0.85;
      const amp = runIn > 0.82 ? 1 - (runIn - 0.82) / 0.18 : 1;
      out.leftLegRotX = stride * 0.72 * amp; out.rightLegRotX = -stride * 0.72 * amp;
      out.bodyRotX = -0.26 * amp; out.headRotX = 0.18 * amp; out.offsetY = Math.abs(stride) * 0.13 * amp;
      out.capeRotX = -0.22 - (0.56 + stride * 0.15) * amp;
      setArms(out, 0.25 + (0.17 + stride * 0.26) * amp, -0.14, -0.2, 0.25 + (0.1 - stride * 0.56) * amp, 0, lerp(0.12, -0.08, amp));
    }
  } else if (isWarCry) {
    // 650ms: 0-22% crouch gather -> 22-76% skyward roar -> 76-100% settle into gold pulse
    const p = skillElapsed / 650;
    out.bladeGlowHex = 0xfde047;
    if (p < 0.22) {
      const u = easeOut(p / 0.22);
      out.offsetY = -0.18 * u; out.offsetZ = 0.12 * u; out.bodyRotX = -0.22 * u; out.headRotX = -0.22 * u;
      setArms(out, lerp(0.25, 0.05, u), lerp(-0.15, 0.28, u), lerp(-0.18, 0.25, u), lerp(0.25, 0.95, u), 0.35 * u, lerp(0.12, 0.48, u));
      out.capeRotX = lerp(-0.22, -0.14, u); out.leftLegRotX = 0.24 * u; out.rightLegRotX = -0.24 * u;
      out.bladeGlowBoost = 0.45 + 0.65 * u;
    } else if (p < 0.76) {
      const rp = (p - 0.22) / 0.54;
      const e = easeOut(Math.min(1, rp / 0.2));
      const wave = Math.sin(rp * Math.PI * 5) * e;
      out.offsetY = lerp(-0.18, 0.15, e) + wave * 0.028; out.offsetZ = lerp(0.12, -0.08, e);
      out.bodyRotX = lerp(-0.22, 0.24, e) + wave * 0.045; out.headRotX = lerp(-0.22, 0.44, e) + wave * 0.04;
      setArms(out, lerp(0.05, 1.18, e) + wave * 0.06, lerp(0.28, -0.06, e), lerp(0.25, 0.12, e), lerp(0.95, 1.48, e) + wave * 0.05, lerp(0.35, -0.25, e), lerp(0.48, -0.78, e));
      out.capeRotX = lerp(-0.14, -0.98, e) - Math.abs(wave) * 0.14; out.leftLegRotX = 0.22; out.rightLegRotX = -0.22;
      out.bladeGlowBoost = 1.45 + Math.abs(wave) * 0.45;
    } else {
      const rec = easeOut((p - 0.76) / 0.24);
      out.offsetY = lerp(0.15, 0, rec); out.offsetZ = lerp(-0.08, 0, rec);
      out.bodyRotX = lerp(0.24, 0, rec); out.headRotX = lerp(0.44, 0, rec);
      setArms(out, lerp(1.18, 0.25, rec), lerp(-0.06, -0.15, rec), lerp(0.12, -0.18, rec), lerp(1.48, 0.25, rec), lerp(-0.25, 0, rec), lerp(-0.78, 0.12, rec));
      out.capeRotX = lerp(-0.98, -0.22, rec); out.leftLegRotX = lerp(0.22, 0, rec); out.rightLegRotX = lerp(-0.22, 0, rec);
      out.bladeGlowBoost = lerp(1.45, 0.36, rec);
    }
  } else if (isHeavy) {
    // 580ms: 0-12% crouch -> 12-42% leap y+1.72 to z=-0.5 -> 42-66% vertical slam (~240ms impact) -> 66-100% return
    const p = skillElapsed / 580;
    if (p < 0.12) {
      const u = easeOut(p / 0.12);
      out.offsetY = -0.2 * u; out.offsetZ = 0.1 * u; out.bodyRotX = -0.28 * u; out.headRotX = 0.18 * u;
      setArms(out, lerp(0.25, 0.08, u), lerp(-0.15, -0.05, u), lerp(-0.18, 0.12, u), lerp(0.25, 0.75, u), 0, lerp(0.12, 0.38, u));
      out.capeRotX = lerp(-0.22, -0.34, u); out.leftLegRotX = 0.34 * u; out.rightLegRotX = -0.34 * u;
      out.bladeGlowHex = 0xf97316; out.bladeGlowBoost = 0.9 * u;
    } else if (p < 0.42) {
      const u = (p - 0.12) / 0.3;
      const e = easeOut(u);
      out.offsetY = lerp(-0.2, 1.72, Math.sin(u * Math.PI * 0.5)); out.offsetZ = lerp(0.1, -2.7, e);
      out.bodyRotX = lerp(-0.28, 0.3, e); out.headRotX = lerp(0.18, -0.16, e);
      setArms(out, lerp(0.08, 2.08, e), lerp(-0.05, -0.02, e), lerp(0.12, 0.16, e), lerp(0.75, 2.35, e), 0.22 * e, lerp(0.38, 0.44, e));
      out.capeRotX = lerp(-0.34, -1.08, e); out.leftLegRotX = lerp(0.34, 0.52, e); out.rightLegRotX = lerp(-0.34, -0.52, e);
      out.bladeGlowHex = u > 0.55 ? 0xfde047 : 0xf97316; out.bladeGlowBoost = 0.9 + u * 1.1;
    } else if (p < 0.66) {
      const down = (p - 0.42) / 0.24;
      const slamRaw = Math.min(1, down / 0.56);
      const slam = slamRaw * slamRaw;
      const rebound = down > 0.56 ? (down - 0.56) / 0.44 : 0;
      out.offsetY = (1 - slam) * 1.72 - slam * (1 - rebound) * 0.08; out.offsetZ = -2.7;
      out.bodyRotX = lerp(0.3, -0.56, slam); out.headRotX = lerp(-0.16, 0.14, slam);
      setArms(out, lerp(2.08, -0.44, slam), 0, lerp(0.16, 0.04, slam), lerp(2.35, 0.68, slam), lerp(0.22, -0.1, slam), lerp(0.44, -0.28, slam));
      out.capeRotX = lerp(-1.08, -0.92, slam); out.leftLegRotX = lerp(0.52, 0.26, slam); out.rightLegRotX = lerp(-0.52, -0.58, slam);
      out.bladeGlowHex = 0xf97316; out.bladeGlowBoost = 2.0 * (1 - down * 0.45);
    } else {
      const ret = (p - 0.66) / 0.34;
      const e = easeOut(ret);
      out.offsetZ = -2.7 * (1 - e); out.offsetY = Math.sin(ret * Math.PI) * 0.36;
      out.bodyRotX = lerp(-0.56, 0, e); out.headRotX = lerp(0.14, 0, e);
      setArms(out, lerp(-0.44, 0.25, e), lerp(0, -0.15, e), lerp(0.04, -0.18, e), lerp(0.68, 0.25, e), lerp(-0.1, 0, e), lerp(-0.28, 0.12, e));
      out.capeRotX = lerp(-0.92, -0.22, e); out.leftLegRotX = lerp(0.26, 0, e); out.rightLegRotX = lerp(-0.58, 0, e);
      out.bladeGlowHex = 0xf97316; out.bladeGlowBoost = 1.1 * (1 - e);
    }
  } else if (isWhirl) {
    // 1000ms: 0-10% low windup -> 10-82% clean 2 rotations (4*PI) at z=-0.35 -> 82-100% brake hop back
    const p = skillElapsed / 1000;
    out.bladeGlowHex = 0x38bdf8;
    if (p < 0.1) {
      const u = easeOut(p / 0.1);
      out.offsetZ = -2.55 * (u * 0.65); out.offsetY = -0.1 * u; out.bodyRotX = -0.22 * u; out.bodyRotY = -0.45 * u;
      setArms(out, lerp(0.25, 0.2, u), lerp(-0.15, -1.36, u), lerp(-0.18, -0.82, u), lerp(0.25, 0.22, u), 0.25 * u, lerp(0.12, -1.08, u));
      out.capeRotX = lerp(-0.22, -0.82, u); out.bladeGlowBoost = 1.45 * u;
    } else if (p < 0.82) {
      const s = (p - 0.1) / 0.72;
      const enter = Math.min(1, s / 0.08);
      out.spinY = s * Math.PI * 4;
      out.offsetZ = lerp(-2.55 * 0.65, -2.55, easeOut(enter));
      out.offsetY = 0.16 + Math.sin(s * Math.PI) * 0.12;
      out.bodyRotX = -0.2; out.bodyRotY = lerp(-0.45, 0, enter); out.bodyRotZ = 0.08 * Math.sin(s * Math.PI * 4);
      setArms(out, 0.2, -1.36, -0.82, 0.22, 0.25, -1.08);
      out.capeRotX = -1.02; out.leftLegRotX = 0.24; out.rightLegRotX = -0.24;
      out.bladeGlowBoost = 1.5 + 0.35 * Math.sin(s * Math.PI * 6);
    } else {
      const r = (p - 0.82) / 0.18;
      const e = easeOut(r);
      out.spinY = 0; out.offsetZ = -2.55 * (1 - e); out.offsetY = Math.sin(r * Math.PI) * 0.32; out.bodyRotX = lerp(-0.2, 0, e);
      setArms(out, lerp(0.2, 0.25, e), lerp(-1.36, -0.15, e), lerp(-0.82, -0.18, e), lerp(0.22, 0.25, e), lerp(0.25, 0, e), lerp(-1.08, 0.12, e));
      out.capeRotX = lerp(-1.02, -0.22, e); out.leftLegRotX = lerp(0.24, 0, e); out.rightLegRotX = lerp(-0.24, 0, e);
      out.bladeGlowBoost = 1.5 * (1 - e);
    }
  } else if (isBulwark) {
    applyBulwarkPose(out, skillElapsed / 500);
  } else if (isThrust) {
    applyThrustPose(out, skillElapsed / 450);
  } else if (isTremor) {
    applyPommelTremorPose(out, skillElapsed / 520);
  } else if (isExec) {
    applyExecutionCleavePose(out, skillElapsed / 560);
  } else if (isNormal) {
    // 400ms: 0-130ms burst lunge -2.75 + ~190-deg sweep matching heroComboStep, 130-400ms spring recoil
    const forehand = inp.heroComboStep === 0;
    if (atkElapsed < 130) {
      const c = atkElapsed / 130;
      const d = easeOut(c);
      out.offsetZ = lerp(forehand ? 0.1 : 0.08, -2.75, d);
      out.offsetY = Math.sin(c * Math.PI) * (forehand ? 0.15 : 0.12);
      if (forehand) {
        out.bodyRotX = lerp(0.18, -0.36, d); out.bodyRotY = lerp(-0.52, 0.76, d); out.bodyRotZ = lerp(-0.08, 0.14, d);
        out.headRotX = lerp(-0.08, 0.08, d); out.headRotY = lerp(0.42, -0.48, d);
        setArms(out, lerp(1.95, -0.48, d), lerp(-0.62, 0.92, d), lerp(-0.42, 0.72, d), lerp(1.05, -0.55, d), lerp(0.22, -0.18, d), lerp(0.22, -0.36, d));
        out.capeRotX = lerp(-0.14, -0.94, d); out.leftLegRotX = lerp(0.24, 0.56, d); out.rightLegRotX = lerp(-0.24, -0.56, d);
      } else {
        out.bodyRotX = lerp(-0.14, -0.26, d); out.bodyRotY = lerp(0.56, -0.8, d); out.bodyRotZ = lerp(0.1, -0.14, d);
        out.headRotX = lerp(-0.06, 0.06, d); out.headRotY = lerp(-0.42, 0.5, d);
        setArms(out, lerp(0.06, 0.52, d), lerp(1.02, -1.32, d), lerp(0.84, -0.98, d), lerp(-0.42, 0.82, d), lerp(-0.18, 0.18, d), lerp(-0.46, -0.24, d));
        out.capeRotX = lerp(-0.18, -0.92, d); out.leftLegRotX = lerp(-0.22, 0.52, d); out.rightLegRotX = lerp(0.24, -0.52, d);
      }
    } else {
      const r = (atkElapsed - 130) / 270;
      const e = easeOut(r);
      const inv = 1 - e;
      out.offsetZ = -2.75 * inv * inv; out.offsetY = Math.sin(r * Math.PI) * 0.28;
      if (forehand) {
        out.bodyRotX = -0.36 * inv; out.bodyRotY = 0.76 * inv; out.bodyRotZ = 0.14 * inv;
        out.headRotX = 0.08 * inv; out.headRotY = -0.48 * inv;
        setArms(out, lerp(-0.48, 0.25, e), lerp(0.92, -0.15, e), lerp(0.72, -0.18, e), lerp(-0.55, 0.25, e), -0.18 * inv, lerp(-0.36, 0.12, e));
        out.capeRotX = lerp(-0.94, -0.22, e); out.leftLegRotX = 0.56 * inv; out.rightLegRotX = -0.56 * inv;
      } else {
        out.bodyRotX = -0.26 * inv; out.bodyRotY = -0.8 * inv; out.bodyRotZ = -0.14 * inv;
        out.headRotX = 0.06 * inv; out.headRotY = 0.5 * inv;
        setArms(out, lerp(0.52, 0.25, e), lerp(-1.32, -0.15, e), lerp(-0.98, -0.18, e), lerp(0.82, 0.25, e), 0.18 * inv, lerp(-0.24, 0.12, e));
        out.capeRotX = lerp(-0.92, -0.22, e); out.leftLegRotX = 0.52 * inv; out.rightLegRotX = -0.52 * inv;
      }
      if (inp.heroWindupRatio > 0.01 && r > 0.35) {
        applyWindupCoil(out, upcomingStep, inp.heroWindupRatio * Math.min(1, (r - 0.35) / 0.45));
      }
    }
  } else if (inp.heroWindupRatio > 0.001) {
    applyWindupCoil(out, upcomingStep, inp.heroWindupRatio);
  }

  // Additive Hero Hit Recoil (200ms): left-arm guard lift + head snap back + torso kickback + red flash
  const hitElapsed = now - inp.lastHeroHitAt;
  if (inp.lastHeroHitAt > 0 && hitElapsed >= 0 && hitElapsed < 200) {
    const hp = 1 - hitElapsed / 200;
    out.offsetZ += hp * 0.28; out.bodyRotX += hp * 0.22; out.headRotX += hp * 0.34;
    out.leftArmRotX = lerp(out.leftArmRotX, 1.38, hp * 0.85);
    out.leftArmRotY = lerp(out.leftArmRotY, 0.28, hp * 0.85);
    out.leftArmRotZ = lerp(out.leftArmRotZ, 0.56, hp * 0.85);
    out.chestEmissiveHex = 0xef4444; out.chestEmissiveIntensity = hp * 1.1;
  }
}
