export function computeMitigatedDamage(rawAtk: number, def: number): number {
  return Math.max(1, Math.round(rawAtk - def * 0.62));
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
