export const DEF_MITIGATION_K = 1.15;

export function computeMitigatedDamage(rawAtk: number, def: number): number {
  const safeAtk = Math.max(1, rawAtk);
  const safeDef = Math.max(0, def);
  const ratio = safeAtk / (safeAtk + safeDef * DEF_MITIGATION_K);
  return Math.max(1, Math.round(safeAtk * ratio));
}

export function computeHeroRegen(
  currentHp: number,
  maxHp: number,
  regenPerSec: number,
  dt: number,
): number {
  return Math.min(maxHp, currentHp + regenPerSec * dt);
}

export function clampHp(hp: number, maxHp: number): number {
  return Math.max(0, Math.min(maxHp, hp));
}
