import type {
  ActiveEnemy,
  EnemyModelId,
} from '../../shared/types';
import { getStageWaveConfig } from './stageWaves';
import { CAMPAIGN_MAX_STAGE, getBiomeForStage, getMajorBossId, getStageTier } from '../world/worldData';
import { getNormalRoster } from './biomeRosters';
import { ENEMY_TEMPLATES } from './enemyTemplates';
export { ENEMY_TEMPLATES } from './enemyTemplates';
import { RUSH_OPENING_ACC, getMobAtkFactor, getMobGoldFactor, getMobRole } from './mobRoles';
import {
  EARLY_PAIR_ATK_MULT,
  LAST_EARLY_STAGE,
  getEarlyAtkMult,
} from './earlyStages';
import {
  ELITE_ATK_MULT,
  ELITE_HP_MULT,
  getBossAtkMultiplier,
  getBossHpMultiplier,
  getNormalMobHpMult,
  getBossTrait,
  getEliteTrait,
  getEnemySkillCadence,
  getTraitAtkMult,
  getTraitIntervalMult,
  isEliteStage,
} from './enemyTraits';

let enemyInstanceCounter = 1;
function nextEnemyInstanceId(modelId: EnemyModelId): string {
  enemyInstanceCounter += 1;
  return `${modelId}_${enemyInstanceCounter}`;
}

export function getPackSlotPosition(
  slotIndex: number,
  packSize: number,
  isBossWave = false,
): { x: number; z: number } {
  if (isBossWave) {
    if (slotIndex === 0) return { x: 0, z: -2.2 };
    if (packSize === 2) return { x: 1.75, z: -2.45 };
    return slotIndex === 1 ? { x: -1.85, z: -2.55 } : { x: 1.85, z: -2.55 };
  }
  if (packSize <= 1) return { x: 0, z: -2.2 };
  if (packSize === 2) {
    return slotIndex === 0 ? { x: -1.05, z: -2.1 } : { x: 1.05, z: -2.3 };
  }
  if (slotIndex === 0) return { x: 0, z: -1.95 };
  return slotIndex === 1 ? { x: -1.45, z: -2.45 } : { x: 1.45, z: -2.45 };
}

const NORMAL_MOB_ATK_PEAK_BONUS = 0.4;

/** V7.14: non-escort mobs hit harder mid-game: ramps S50->S80, holds, fades out S120->S145 */
export function getNormalMobAtkMult(stage: number): number {
  const rampIn = Math.min(1, Math.max(0, (stage - 50) / 30));
  const rampOut = Math.min(1, Math.max(0, (145 - stage) / 25));
  return 1 + NORMAL_MOB_ATK_PEAK_BONUS * rampIn * rampOut;
}

export function createEnemyForStage(
  stage: number,
  killIndex: number,
  options?: {
    slotIndex?: number;
    packSize?: number;
    isEscort?: boolean;
    forceNormal?: boolean;
    isBossWave?: boolean;
    isElite?: boolean;
  },
): ActiveEnemy {
  const safeStage = Math.max(1, Math.floor(stage));
  const biome = getBiomeForStage(safeStage);
  const slotIndex = options?.slotIndex ?? 0;
  const packSize = Math.max(1, options?.packSize ?? 1);
  const isEscort = Boolean(options?.isEscort);
  const tier = options?.forceNormal || isEscort ? 'normal' : getStageTier(safeStage);

  const isElite = Boolean(options?.isElite) && tier === 'normal' && !isEscort;
  const trait = tier !== 'normal' ? getBossTrait(safeStage) : isElite ? getEliteTrait(safeStage) : null;

  let modelId: EnemyModelId;
  if (tier === 'mega_boss') {
    modelId = biome.megaBoss;
  } else if (tier === 'major_boss') {
    modelId = getMajorBossId(safeStage);
  } else {
    const roster = getNormalRoster(safeStage, biome.normalEnemies);
    modelId = roster[Math.abs(safeStage + killIndex + slotIndex) % roster.length];
  }

  const template = ENEMY_TEMPLATES[modelId];
  const role = tier === 'normal' && !isEscort && !isElite ? getMobRole(modelId, safeStage) : null;
  const openingAcc = role === 'rush' ? RUSH_OPENING_ACC : isEscort ? 0 : (template.openingAcc ?? 0);
  const s = safeStage - 1;

  // Progressive TTK toughness + smooth gear/skill-maturity curve (early 4-7s -> mid 7-11s -> late 10-15s)
  const stageToughness = 1 + s * 0.03;
  const gearRamp = 1 + 42 * (1 - Math.exp(-s / 20)) * (1 - Math.exp(-s / 7.5));
  // Gentle hump matching War Cry (Lv.21) + ASPD/Crit maturity without S80-S130 sponginess
  const midMaturityHump = 1 + 1.24 * Math.exp(-Math.pow((s - 66) / 40, 2));
  const endlessStage = Math.max(0, safeStage - CAMPAIGN_MAX_STAGE);
  const endlessHpMult = Math.pow(1.016, endlessStage);
  const endlessAtkMult = Math.pow(1.016, endlessStage);
  const lateCampaignStages = Math.max(0, Math.min(150, safeStage - 150));
  const lateCampaignHp = Math.pow(
    tier !== 'normal' ? 0.9962 : isElite ? 0.9922 : 0.9925,
    lateCampaignStages,
  );
  const lateCampaignAtk = Math.pow(
    tier !== 'normal' ? 1.0006 : isElite ? 0.99 : 0.9925,
    lateCampaignStages,
  );

  const hpScale = Math.pow(1.0365, s) * lateCampaignHp * endlessHpMult;
  const atkScale = Math.pow(1.0298, s) * lateCampaignAtk * endlessAtkMult;
  const goldScale = Math.pow(1.052, s);
  // Flatter expScale than hpScale to reinforce classic RO-style steep leveling progression
  const expScale = Math.pow(1.084, s);

  const tierHpMult = tier === 'mega_boss' ? 3.05 : tier === 'major_boss' ? 2.08 : 1.0;
  // Gentle early ATK so No-Upgrade players fall around Stage 6-8 while all 3 biomes stay intense HP duels
  const earlyAtkRamp = 0.135 + 0.865 * Math.pow(Math.min(1, s / 10.2), 1.5);
  const atkPowerRamp = 1 + 2.85 * (1 - Math.exp(-s / 24));
  const midAtkHump = 1 + 0.34 * Math.exp(-Math.pow((s - 58) / 38, 2));
  const tierAtkMult = tier === 'mega_boss' ? 0.78 : tier === 'major_boss' ? 0.89 : 1.0;
  const tierGoldMult = tier === 'mega_boss' ? 42 : tier === 'major_boss' ? 14 : 1;
  const tierExpMult = tier === 'mega_boss' ? 24 : tier === 'major_boss' ? 9 : 1;

  // Multi-enemy pack & Boss escort scaling
  let packHpMult = 1.0;
  let packAtkMult = 1.0;
  let packRewardMult = 1.0;
  if (isEscort) {
    packHpMult = 0.36;
    packAtkMult = 0.28;
    packRewardMult = 0.35;
  } else if (tier === 'normal' && packSize === 2) {
    packHpMult = 0.62;
    // Ramps to full strength by S35 so duo packs keep real HP pressure without a new-player spike
    packAtkMult =
      safeStage <= LAST_EARLY_STAGE
        ? EARLY_PAIR_ATK_MULT
        : 0.62 + 0.38 * Math.min(1, (safeStage - 11) / 24);
    packRewardMult = 0.85;
  } else if (tier === 'normal' && packSize >= 3) {
    packHpMult = 0.48;
    packAtkMult = 0.8;
    packRewardMult = 0.84;
  }

  let roleAtkMult = getTraitAtkMult(trait);
  if (tier !== 'normal') roleAtkMult *= getBossAtkMultiplier(safeStage);
  else if (!isEscort) {
    roleAtkMult *=
      getNormalMobAtkMult(safeStage) * getEarlyAtkMult(safeStage, isElite) * (isElite ? ELITE_ATK_MULT : 1) * getMobAtkFactor(role, safeStage);
  }

  const maxHp = Math.max(
    40,
    Math.round(
      template.baseHp *
        2.02 *
        gearRamp *
        midMaturityHump *
        stageToughness *
        hpScale *
        tierHpMult *
        packHpMult *
        (isElite ? ELITE_HP_MULT : 1) *
        (tier !== 'normal'
          ? getBossHpMultiplier(safeStage)
          : isEscort
            ? 1
            : getNormalMobHpMult(safeStage)),
    ),
  );
  const atk = Math.max(
    3,
    Math.round(
      template.baseAtk *
        3.5 *
        earlyAtkRamp *
        atkPowerRamp *
        midAtkHump *
        atkScale *
        tierAtkMult *
        packAtkMult *
        roleAtkMult,
    ),
  );
  const goldReward = Math.max(
    10,
    Math.round(24 * goldScale * template.goldWeight * tierGoldMult * packRewardMult * getMobGoldFactor(role, safeStage)),
  );
  const expReward = Math.max(
    10,
    Math.round(17 * expScale * template.expWeight * tierExpMult * packRewardMult),
  );

  const attackInterval = template.attackInterval * getTraitIntervalMult(trait);
  const pos = getPackSlotPosition(slotIndex, packSize, Boolean(options?.isBossWave));
  // Slight initial attackAcc stagger so multi-enemy packs don't swing on the exact same millisecond
  const staggerOffset = slotIndex === 0 ? 0 : Math.min(template.attackInterval * 0.65, slotIndex * 0.48);

  return {
    instanceId: nextEnemyInstanceId(template.id),
    id: template.id,
    name: isEscort ? `${template.name}・護衛` : isElite ? `${template.name}・精英` : template.name,
    biome: biome.id,
    tier,
    isEscort,
    isElite,
    trait,
    role,
    slotIndex,
    originX: pos.x,
    originZ: pos.z,
    hp: maxHp,
    maxHp,
    atk,
    attackInterval,
    goldReward,
    expReward,
    attackAcc: openingAcc > 0 ? attackInterval * openingAcc : staggerOffset,
    // One short of the cadence: the very first attack is the skill
    attackCount: role || (!isEscort && template.opensWithSkill) ? getEnemySkillCadence({ tier, trait, isElite }) - 1 : 0,
    telegraphing: false,
    telegraphRatio: 0,
    nextIsSkill: false,
    lastHitAt: 0,
    lastAttackAt: 0,
    lastSkillAt: 0,
    lastHitComboDir: 1,
  };
}

export function createEnemyWaveForStage(stage: number, waveIndex: number): ActiveEnemy[] {
  const safeStage = Math.max(1, Math.floor(stage));
  const tier = getStageTier(safeStage);
  const cfg = getStageWaveConfig(safeStage);

  if (tier !== 'normal') {
    const boss = createEnemyForStage(safeStage, 0, {
      slotIndex: 0,
      packSize: cfg.packSize,
      isBossWave: true,
    });
    const list: ActiveEnemy[] = [boss];
    for (let i = 1; i <= cfg.escortCount; i += 1) {
      list.push(
        createEnemyForStage(safeStage, waveIndex + i, {
          slotIndex: i,
          packSize: cfg.packSize,
          isEscort: true,
          forceNormal: true,
          isBossWave: true,
        }),
      );
    }
    return list;
  }

  // The first enemy of the last wave is the Elite, also while farming (wave index cycles 0..n-1 there)
  const hasElite = isEliteStage(safeStage) && waveIndex === cfg.wavesInStage - 1;
  const list: ActiveEnemy[] = [];
  for (let i = 0; i < cfg.packSize; i += 1) {
    list.push(
      createEnemyForStage(safeStage, waveIndex, {
        slotIndex: i,
        packSize: cfg.packSize,
        forceNormal: true,
        isElite: hasElite && i === 0,
      }),
    );
  }
  return list;
}
