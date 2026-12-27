export type SkillId =
  | 'heavy_cleave'
  | 'whirlwind'
  | 'war_cry'
  | 'iron_bulwark'
  | 'sunder_thrust'
  | 'pommel_tremor'
  | 'execution_cleave';

export type SkillVariantChoice = 'a' | 'b';

export type SkillVariants = Record<SkillId, SkillVariantChoice>;

export interface SkillDef {
  id: SkillId;
  name: string;
  icon: string;
  description: string;
  unlockLevel: number;
  cooldown: number;
  /** Damage or attack bonus; for 不動壁壘 the share of skill damage it takes away */
  baseMultiplier: number;
  perLevelMultiplier: number;
  buffDuration?: number;
}

export interface SkillRuntime {
  id: SkillId;
  level: number;
  cooldownRemaining: number;
}

export type SkillLevels = Record<SkillId, number>;

/** The skills of one hero build. Both sets may spend the same number of points (hero level - 1) */
export interface SkillSet {
  slots: (SkillId | null)[];
  levels: SkillLevels;
  variants: SkillVariants;
}

/**
 * The saved truth. `skills[id].level` and `equippedSkillSlots` are only the applied copy,
 * just like `hero.upgrades` is the applied copy of `hero.builds`.
 */
export interface SkillSets {
  mob: SkillSet;
  boss: SkillSet;
}
