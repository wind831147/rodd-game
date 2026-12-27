import type { ActiveEnemy, EnemyTraitId } from '../../shared/types';

/**
 * V7.17: the first ten stages. One elite introduces each trait before the first trait Boss (S20),
 * and pairs start at S6, so upgrades are felt early while a player without any still falls at S6-S8.
 */
export const LAST_EARLY_STAGE = 10;
export const EARLY_PAIR_FROM_STAGE = 6;
/** Early pairs hit at full strength; the ramp for pairs starts again at S11 */
export const EARLY_PAIR_ATK_MULT = 1;

interface EarlyStage {
  /** Attack of every normal enemy on the stage, the elite included */
  mobAtk?: number;
  elite?: { trait: EnemyTraitId; atk: number };
}

const EARLY_STAGES: Partial<Record<number, EarlyStage>> = {
  3: { elite: { trait: 'crush', atk: 2.2 } },
  4: { mobAtk: 1.2 },
  5: { elite: { trait: 'flurry', atk: 1.5 } },
  7: { mobAtk: 1.3, elite: { trait: 'armor', atk: 2.3 } },
  8: { mobAtk: 1.9 },
  9: { mobAtk: 1.2, elite: { trait: 'regen', atk: 1.1 } },
};

/** What to do about a trait; shown when it appears for the first time */
const TRAIT_COUNTER: Record<EnemyTraitId, string> = {
  crush: '出手慢但很痛，防禦擋不了多少，多點生命',
  flurry: '出手很快，傷害看你的最大生命，防禦可以減輕',
  armor: '輕攻擊會被抵銷，多點攻擊、用重劈斬',
  regen: '會一直回血，多點攻擊快速打倒',
  thorns: '技能命中會反震，帶裂甲突刺與不動壁壘並撐高防禦',
  berserk: '半血後攻速與攻擊飆升，撐高生命與攻擊快速斬殺',
};

export function getEarlyEliteTrait(stage: number): EnemyTraitId | null {
  return EARLY_STAGES[stage]?.elite?.trait ?? null;
}

export function getEarlyAtkMult(stage: number, isElite: boolean): number {
  const early = EARLY_STAGES[stage];
  return (early?.mobAtk ?? 1) * (isElite ? (early?.elite?.atk ?? 1) : 1);
}

/** Log line for the elite that introduces a trait, null for every other wave */
export function getFirstEliteHint(
  wave: Pick<ActiveEnemy, 'name' | 'isElite' | 'trait'>[],
  stage: number,
): string | null {
  const trait = getEarlyEliteTrait(stage);
  const elite = wave.find((e) => e.isElite && e.trait === trait);
  return trait && elite ? `💡 ${elite.name}：${TRAIT_COUNTER[trait]}。` : null;
}
