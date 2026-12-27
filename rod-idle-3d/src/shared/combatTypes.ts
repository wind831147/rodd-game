import type { EnemyTraitId } from './types';
import type { HeroDebuffId, MobRoleId } from './statusTypes';

export type CombatPhase = 'fighting' | 'respawning' | 'walking' | 'biome_transition' | 'defeated';

export type DefeatReason = 'hero_died';

export type NavTab = 'hero' | 'items' | 'home' | 'skills' | 'craft';

export type LogCategory = 'combat' | 'skill' | 'loot' | 'exp' | 'system';

export type VfxEventType =
  | 'slash'
  | 'heavy_cleave'
  | 'whirlwind'
  | 'war_cry'
  | 'sunder_thrust'
  | 'pommel_tremor'
  | 'execution_cleave'
  | 'enemy_hit'
  | 'enemy_death'
  | 'boss_spawn'
  | 'enemy_strike'
  | 'enemy_acid'
  | 'enemy_slam'
  | 'enemy_solar'
  | 'enemy_frost'
  | 'enemy_dark_slash'
  | 'portal_flash'
  | 'clash_spark'
  | 'dash_ring';

export interface CombatVfxEvent {
  id: number;
  type: VfxEventType;
  isCrit?: boolean;
  comboDir?: 1 | -1;
  originX?: number;
  originY?: number;
  originZ?: number;
  color?: string;
  createdAt: number;
}

export interface BattleLogEntry {
  id: number;
  category: LogCategory;
  message: string;
}

export interface FloatingDamage {
  id: number;
  amount: number;
  isCrit: boolean;
  isSkill: boolean;
  isHeroDamage?: boolean;
  isKillCallout?: boolean;
  isSkillCallout?: boolean;
  isDebuffCallout?: boolean;
  /** Sum of a few seconds of poison; not a hit */
  isPoison?: boolean;
  originX?: number;
  originZ?: number;
  /** Fixed place 0..4 so numbers on one target do not cover each other */
  lane?: number;
  label?: string;
  createdAt: number;
}

/** Transient summary of the last lost fight; cleared on retry, farming, loading and reset */
export interface DefeatReport {
  stage: number;
  /** The Boss on Boss stages, otherwise whoever landed the last hit */
  enemyName: string;
  killerName: string;
  trait: EnemyTraitId | null;
  /** null on normal stages */
  bossHpPct: number | null;
  wave: number;
  wavesInStage: number;
  enemiesLeft: number;
  lastHitName: string;
  lastHitAmount: number;
  /** Last hit as a share of the hero's max HP */
  lastHitPct: number;
  fightSeconds: number;
  /** Normal stages: the role of whoever landed the last hit, and what the hero was suffering from */
  killerRole: MobRoleId | null;
  statuses: HeroDebuffId[];
}

export interface BossRecord {
  stage: number;
  defeats: number;
  bestHpPct: number;
}

export interface BossClearBanner {
  id: number;
  stage: number;
  bossName: string;
  tier: 'major_boss' | 'mega_boss';
  goldGain: number;
  expGain: number;
  createdAt: number;
  durationMs: number;
}
