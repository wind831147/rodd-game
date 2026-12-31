import type {
  ActiveEnemy,
  BattleLogEntry,
  BiomeId,
  BossClearBanner,
  CombatVfxEvent,
  EquipAffixId,
  EquipmentItem,
  FloatingDamage,
  GameState,
} from '../../shared/types';
import { nextId, pushLog } from '../../shared/format';
import { describeAutoSalvage, resolveIncomingLoot } from '../equipment/bag';
import { BIOME_AFFIX_MAP, isMegaBossSealActive } from '../equipment/equipmentAffixes';
import { RARITY_META, rollEquipmentDrop } from '../equipment/equipmentData';
import { ELITE_BONUS_MATERIALS, computeHitOnEnemy } from '../enemies/enemyTraits';
import { SUNDER_DURATION } from '../skills/skillsData';
import { playSfx } from '../audio';
import { pushCappedVfxEvent, pushDamageFloat } from './combatVfxQueue';

export const HEAVY_CLEAVE_SPLASH_RATIO = 0.45;

/**
 * Gentle AoE split curve for Whirlwind:
 * 1 target -> 100%, 2 targets -> 75% each (150% total), 3+ targets -> 60% each (180%+ total).
 */
export function getWhirlwindSplitFactor(aliveCount: number): number {
  if (aliveCount <= 1) return 1.0;
  if (aliveCount === 2) return 0.75;
  return 0.6;
}

/**
 * Primary Hero target:
 * - When `focusBoss` is true on a Boss wave, prioritizes the living Boss directly.
 * - Otherwise in Boss waves with alive escort minions, prioritizes escorts first so the player
 *   clears escorts to relieve pressure before focusing down the Boss.
 */
export function getPrimaryTarget(enemies: ActiveEnemy[], focusBoss = false): ActiveEnemy | null {
  if (enemies.length === 0) return null;
  if (focusBoss) {
    const aliveBoss = enemies.find((e) => e.tier !== 'normal' && e.hp > 0);
    if (aliveBoss) return aliveBoss;
  }
  const aliveEscort = enemies.find((e) => e.isEscort && e.hp > 0);
  if (aliveEscort) return aliveEscort;
  const firstAlive = enemies.find((e) => e.hp > 0);
  return firstAlive ?? enemies[0];
}

/** Counter-skill target (裂甲突刺): always prioritizes the living Boss over escorts */
export function getBossPriorityTarget(enemies: ActiveEnemy[]): ActiveEnemy | null {
  if (enemies.length === 0) return null;
  const aliveBoss = enemies.find((e) => e.tier !== 'normal' && e.hp > 0);
  if (aliveBoss) return aliveBoss;
  return getPrimaryTarget(enemies, false);
}

/**
 * Main HUD enemy bar anchor:
 * - Always keeps the Boss pinned to the big golden top bar during Boss waves,
 *   even while Hero is clearing escort minions.
 */
export function getHudMainEnemy(enemies: ActiveEnemy[]): ActiveEnemy | null {
  if (enemies.length === 0) return null;
  const boss = enemies.find((e) => e.tier !== 'normal');
  if (boss) return boss;
  return getPrimaryTarget(enemies);
}

export function getAliveEnemies(enemies: ActiveEnemy[]): ActiveEnemy[] {
  return enemies.filter((e) => e.hp > 0);
}

export function isWaveCleared(enemies: ActiveEnemy[]): boolean {
  return enemies.length === 0 || enemies.every((e) => e.hp <= 0);
}

export interface PackDamageResult {
  enemies: ActiveEnemy[];
  killed: ActiveEnemy[];
  primaryDmg: number;
  primaryWasCrit: boolean;
  totalDmg: number;
  hitCount: number;
  vfxEvents: CombatVfxEvent[];
  floatingDamages: FloatingDamage[];
}

export function applyPackDamage(params: {
  enemies: ActiveEnemy[];
  mode: 'single' | 'cleave_splash' | 'whirlwind_aoe' | 'all_aoe';
  baseDamage: number;
  critRate: number;
  critDmg: number;
  isSkill: boolean;
  comboDir: 1 | -1;
  /** 裂甲突刺: goes through armor, then leaves the target 裂甲 */
  isSunder?: boolean;
  /** Custom 裂甲 duration (default 6s, variant B uses 4s) */
  sunderDuration?: number;
  /** Prioritize living Boss over escorts (sunder_thrust, execution_cleave) */
  bossPriority?: boolean;
  /** Optional callout label on primary damage float (e.g. '⚡ 處決！') */
  damageLabel?: string;
  /** Focus Boss directly when escorts are alive */
  focusBoss?: boolean;
  /** Current stage (for Mega Boss seal checks) */
  stage?: number;
  /** Active non-stacking equipment affixes currently worn */
  activeAffixes?: ReadonlySet<EquipAffixId>;
  now: number;
  vfxEvents: CombatVfxEvent[];
  floatingDamages: FloatingDamage[];
}): PackDamageResult {
  const {
    mode,
    baseDamage,
    critRate,
    critDmg,
    isSkill,
    comboDir,
    now,
  } = params;

  const nextEnemies = params.enemies.map((e) => ({ ...e }));
  const primary =
    params.isSunder || params.bossPriority
      ? getBossPriorityTarget(nextEnemies)
      : getPrimaryTarget(nextEnemies, params.focusBoss);
  if (!primary || primary.hp <= 0) {
    return {
      enemies: nextEnemies,
      killed: [],
      primaryDmg: 0,
      primaryWasCrit: false,
      totalDmg: 0,
      hitCount: 0,
      vfxEvents: params.vfxEvents,
      floatingDamages: params.floatingDamages,
    };
  }

  const aliveList = nextEnemies.filter((e) => e.hp > 0);
  const splitFactor = mode === 'whirlwind_aoe' ? getWhirlwindSplitFactor(aliveList.length) : 1.0;

  let nextVfx = params.vfxEvents;
  let nextFloats = params.floatingDamages;
  const killed: ActiveEnemy[] = [];
  let primaryDmg = 0;
  let primaryWasCrit = false;
  let totalDmg = 0;
  let hitCount = 0;

  for (const target of aliveList) {
    const isPrimary = target.instanceId === primary.instanceId;
    if (mode === 'single' && !isPrimary) continue;

    const dmgScale =
      mode === 'whirlwind_aoe'
        ? splitFactor
        : mode === 'cleave_splash' && !isPrimary
          ? HEAVY_CLEAVE_SPLASH_RATIO
          : 1.0;

    const isCrit = Math.random() < critRate;
    const sealActive =
      params.stage !== undefined && params.activeAffixes !== undefined
        ? isMegaBossSealActive(params.stage, target.tier, params.activeAffixes)
        : false;
    const dmg = computeHitOnEnemy(baseDamage * dmgScale * (isCrit ? critDmg : 1), target, params.isSunder, {
      activeAffixes: params.activeAffixes,
      sealActive,
    });

    target.hp = Math.max(0, target.hp - dmg);
    if (params.isSunder) target.sunderRemaining = params.sunderDuration ?? SUNDER_DURATION;
    target.lastHitAt = now;
    target.lastHitComboDir = comboDir;
    hitCount += 1;
    totalDmg += dmg;
    if (isPrimary) {
      primaryDmg = dmg;
      primaryWasCrit = isCrit;
    }

    nextVfx = pushCappedVfxEvent(
      nextVfx,
      {
        id: nextId(),
        type: 'enemy_hit',
        isCrit,
        comboDir,
        originX: target.originX,
        originZ: target.originZ,
        createdAt: now,
      },
      now,
    );
    nextFloats = pushDamageFloat(nextFloats, {
      id: nextId(),
      amount: dmg,
      isCrit,
      isSkill,
      originX: target.originX,
      originZ: target.originZ,
      ...(isPrimary && params.damageLabel ? { label: params.damageLabel } : {}),
      createdAt: now,
    });

    if (target.hp <= 0) {
      killed.push(target);
    }
  }

  return {
    enemies: nextEnemies,
    killed,
    primaryDmg,
    primaryWasCrit,
    totalDmg,
    hitCount,
    vfxEvents: nextVfx,
    floatingDamages: nextFloats,
  };
}

export function settleNewlyKilledEnemies(params: {
  enemies: ActiveEnemy[];
  stage: number;
  biome: BiomeId;
  muted: boolean;
  now: number;
  inventory: EquipmentItem[];
  equipped: GameState['equipped'];
  autoEquipStronger?: boolean;
  dismantleRarities?: GameState['dismantleRarities'];
  vfxEvents: CombatVfxEvent[];
  floatingDamages: FloatingDamage[];
  logs: BattleLogEntry[];
  bossClearBanner: BossClearBanner | null;
}): {
  enemies: ActiveEnemy[];
  goldGain: number;
  expGain: number;
  matGain: number;
  killedCount: number;
  killedBossTier: 'major_boss' | 'mega_boss' | null;
  equipped: GameState['equipped'];
  inventory: EquipmentItem[];
  vfxEvents: CombatVfxEvent[];
  floatingDamages: FloatingDamage[];
  logs: BattleLogEntry[];
  bossClearBanner: BossClearBanner | null;
} {
  let goldGain = 0;
  let expGain = 0;
  let matGain = 0;
  let killedCount = 0;
  let killedBossTier: 'major_boss' | 'mega_boss' | null = null;
  let equipped = params.equipped;
  let inventory = params.inventory;
  let vfxEvents = params.vfxEvents;
  let floatingDamages = params.floatingDamages;
  let logs = params.logs;
  let bossClearBanner = params.bossClearBanner;

  const nextEnemies = params.enemies.map((e) => {
    if (e.hp > 0 || e.rewarded) return e;

    killedCount += 1;
    goldGain += e.goldReward;
    expGain += e.expReward;
    const baseMat =
      e.tier === 'mega_boss'
        ? 12
        : e.tier === 'major_boss'
          ? 4
          : e.isEscort
            ? 0
            : Math.random() < 0.24
              ? 1
              : 0;
    const enemyMat = baseMat + (e.isElite ? ELITE_BONUS_MATERIALS : 0);
    matGain += enemyMat;

    playSfx('enemy_death', params.muted, params.biome);
    vfxEvents = pushCappedVfxEvent(
      vfxEvents,
      {
        id: nextId(),
        type: 'enemy_death',
        originX: e.originX,
        originZ: e.originZ,
        createdAt: params.now,
      },
      params.now,
    );

    if (e.tier === 'normal') {
      floatingDamages = [
        ...floatingDamages,
        {
          id: nextId(),
          amount: e.goldReward,
          isCrit: false,
          isSkill: false,
          isKillCallout: true,
          originX: e.originX,
          originZ: e.originZ,
          label: e.isEscort ? '⚔️ 護衛擊破！' : e.isElite ? '⚔️ 精英擊破！' : '⚔️ 擊倒！',
          createdAt: params.now,
        },
      ];
    } else {
      killedBossTier = e.tier;
      bossClearBanner = {
        id: nextId(),
        stage: params.stage,
        bossName: e.name,
        tier: e.tier,
        goldGain: e.goldReward,
        expGain: e.expReward,
        createdAt: params.now,
        durationMs: e.tier === 'mega_boss' ? 2600 : 2100,
      };
    }

    if (!e.isEscort) {
      const dropped = rollEquipmentDrop(params.stage, e.tier, e.isElite);
      if (dropped) {
        const bag = resolveIncomingLoot({
          equipped,
          inventory,
          incoming: [dropped],
          autoEquip: params.autoEquipStronger === true,
          dismantleRarities: params.dismantleRarities,
          protectAffix: BIOME_AFFIX_MAP[params.biome],
        });
        equipped = bag.equipped;
        inventory = bag.inventory;
        goldGain += bag.gold;
        matGain += bag.mat;
        logs = pushLog(
          logs,
          'loot',
          `獲得【${RARITY_META[dropped.rarity].label}】${dropped.name}（戰力 ${dropped.powerScore}）${bag.autoEquipped.length > 0 ? '⚡已自動穿戴' : ''}`,
        );
        if (bag.salvaged.length > 0) {
          logs = pushLog(logs, 'loot', describeAutoSalvage(bag.salvaged, bag.gold, bag.mat));
        }
      }
    }

    logs = pushLog(
      logs,
      'loot',
      `擊敗 ${e.name}！+${e.goldReward.toLocaleString()} 金幣、+${e.expReward.toLocaleString()} 經驗${enemyMat > 0 ? `、+${enemyMat} 素材` : ''}`,
    );

    return { ...e, hp: 0, telegraphing: false, telegraphRatio: 0, rewarded: true };
  });

  return {
    enemies: nextEnemies,
    goldGain,
    expGain,
    matGain,
    killedCount,
    killedBossTier,
    equipped,
    inventory,
    vfxEvents,
    floatingDamages,
    logs,
    bossClearBanner,
  };
}
