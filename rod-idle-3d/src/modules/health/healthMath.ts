export const DEF_MITIGATION_K = 2.2;

/** Share of a raw hit that gets through defense (0..1] */
export function getMitigationRatio(rawAtk: number, def: number): number {
  const safeAtk = Math.max(1, rawAtk);
  const safeDef = Math.max(0, def);
  return safeAtk / (safeAtk + safeDef * DEF_MITIGATION_K);
}

export function computeMitigatedDamage(rawAtk: number, def: number): number {
  const safeAtk = Math.max(1, rawAtk);
  return Math.max(1, Math.round(safeAtk * getMitigationRatio(safeAtk, def)));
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
