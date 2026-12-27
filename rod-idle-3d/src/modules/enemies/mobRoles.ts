import type { EnemyModelId, MobRoleId } from '../../shared/types';

/**
 * V7.23: normal monsters hurt again. Every one of them has a role, bites off a share of the hero's
 * CURRENT HP on top of its attack, and opens with its skill. Bosses, escorts and elites have no role,
 * so nothing in this file reaches them.
 */
export const FIRST_ROLE_STAGE = 11;

export const MOB_ROLES: Partial<Record<EnemyModelId, MobRoleId>> = {
  forest_wolf: 'rush',
  forest_boar: 'rush',
  desert_beetle: 'rush',
  desert_vulture: 'rush',
  ice_owl: 'rush',
  forest_slime: 'poison',
  forest_wasp: 'poison',
  desert_scorpion: 'poison',
  desert_priest: 'poison',
  ice_wisp: 'poison',
  forest_goblin: 'break',
  desert_mummy: 'break',
  ice_knight: 'break',
  ice_shaman: 'break',
  forest_mushroom: 'heavy',
  desert_worm: 'heavy',
  ice_yeti: 'heavy',
  ice_mammoth: 'heavy',
  volcano_hound: 'rush',
  volcano_gargoyle: 'rush',
  volcano_slime: 'poison',
  volcano_shroom: 'poison',
  volcano_goblin: 'break',
  volcano_tortoise: 'heavy',
  ruins_stalker: 'rush',
  ruins_wraith: 'poison',
  ruins_eye: 'poison',
  ruins_sentinel: 'break',
  ruins_gorgon: 'break',
  ruins_crystal: 'heavy',
  sanctum_seraph: 'rush',
  sanctum_pegasus: 'rush',
  sanctum_wheel: 'poison',
  sanctum_mage: 'poison',
  sanctum_paladin: 'break',
  sanctum_griffin: 'heavy',
};

export interface MobRoleMeta {
  name: string;
  icon: string;
  effect: string;
}

export const MOB_ROLE_META: Record<MobRoleId, MobRoleMeta> = {
  rush: { name: '突襲', icon: '💨', effect: '搶先攻擊' },
  poison: { name: '中毒', icon: '🟢', effect: '持續扣血' },
  break: { name: '破甲', icon: '💔', effect: '防禦 -35%' },
  heavy: { name: '猛擊', icon: '💥', effect: '血越滿越痛' },
};

type StageTable = readonly (readonly [stage: number, value: number])[];

/** Raw attack: lower than before, because the bite does most of the work */
export const MOB_ATK_TABLE: StageTable = [
  [11, 0.8], [30, 0.6], [37, 0.7], [42, 0.68], [50, 0.62], [60, 0.58], [75, 0.645],
  [95, 0.62], [120, 0.625], [150, 0.56], [200, 0.55], [250, 0.54], [300, 0.53],
];
/** Strength of bite and poison */
export const BITE_TABLE: StageTable = [
  [11, 0.65], [21, 0.55], [30, 0.57], [33, 0.62], [38, 0.58], [42, 0.47], [50, 0.425],
  [60, 0.38], [75, 0.235], [90, 0.19], [120, 0.2], [135, 0.225], [150, 0.255],
  [200, 0.26], [250, 0.265], [300, 0.27],
];
/** Share of max HP that a cleared wave gives back */
export const WAVE_HEAL_TABLE: StageTable = [[50, 0.08], [95, 0.037]];

/** Gold: a hero who holds out here now settles where kills take longer, and would earn a tenth less per hour */
export const MOB_GOLD_TABLE: StageTable = [[33, 1], [36, 1.05], [39, 1.05], [43, 1]];

/** Straight lines between the points, the end values beyond them */
export function readStageTable(table: StageTable, stage: number): number {
  if (stage <= table[0][0]) return table[0][1];
  for (let i = 1; i < table.length; i += 1) {
    const [toStage, to] = table[i];
    if (stage > toStage) continue;
    const [fromStage, from] = table[i - 1];
    return from + ((to - from) * (stage - fromStage)) / (toStage - fromStage);
  }
  return table[table.length - 1][1];
}

/** For a plain normal monster; the caller leaves out Bosses, escorts and elites */
export function getMobRole(id: EnemyModelId, stage: number): MobRoleId | null {
  return stage >= FIRST_ROLE_STAGE ? (MOB_ROLES[id] ?? null) : null;
}

export function getMobAtkFactor(role: MobRoleId | null, stage: number): number {
  return role ? readStageTable(MOB_ATK_TABLE, stage) : 1;
}

export function getMobGoldFactor(role: MobRoleId | null, stage: number): number {
  return role ? readStageTable(MOB_GOLD_TABLE, stage) : 1;
}

export function getWaveHealShare(stage: number): number {
  return readStageTable(WAVE_HEAL_TABLE, stage);
}

/** Share of the first attack interval already over when a rusher arrives */
export const RUSH_OPENING_ACC = 0.55;

/** Per second between two hits, so fast and slow monsters bite equally over time */
const HIT_BITE_PER_SEC = 0.004;
const SKILL_BITE: Record<MobRoleId, number> = { rush: 0.12, poison: 0.05, break: 0.08, heavy: 0.13 };

/** Share of the hero's current HP that one hit takes on top of its attack; never anywhere near all of it */
export function getBiteShare(
  enemy: { role?: MobRoleId | null; attackInterval: number },
  stage: number,
  isSkill: boolean,
): number {
  if (!enemy.role) return 0;
  const strength = readStageTable(BITE_TABLE, stage);
  return strength * (isSkill ? SKILL_BITE[enemy.role] : HIT_BITE_PER_SEC * enemy.attackInterval);
}

/** Like the rest of a hit: 不動壁壘 weakens skills only */
export function computeBiteDamage(heroHp: number, share: number, isSkill: boolean, bulwarkReduction: number): number {
  return Math.round(Math.max(0, heroHp) * share * (isSkill ? 1 - bulwarkReduction : 1));
}

export const POISON_SECONDS = 6;
export const MOB_BREAK_SECONDS = 4;
const POISON_PER_SEC = 0.02;

/** HP lost to `seconds` of poison. A share of what is left, so it never kills, in steps of any length */
export function computePoisonLoss(heroHp: number, stage: number, seconds: number): number {
  const rate = readStageTable(BITE_TABLE, stage) * POISON_PER_SEC;
  return Math.max(0, heroHp) * (1 - Math.exp(-rate * Math.max(0, seconds)));
}

/** A heavy hit announces itself longer than other skills */
export const HEAVY_WARNING_SECONDS = 1;
