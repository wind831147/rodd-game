import type { GameState } from '../../shared/types';
import { createEnemyWaveForStage } from '../enemies/enemyData';
import { getStageWaveConfig } from '../enemies/stageWaves';
import { computeHeroStats } from '../hero/heroData';
import { syncHeroBuild } from '../hero/heroBuilds';
import { syncSkillSet, withCooldowns } from '../skills/skillSets';
import { SKILLS } from '../skills/skillsData';
import { getBiomeForStage, getStageTier, getWeatherForStage, getZoneDisplayName } from '../world/worldData';
import { getHudMainEnemy } from './combatPack';
import { NO_RETREAT_MEMORY } from './retreatRule';
import { getHpRatio, getStageArrival } from './stageArrival';

/**
 * The first wave of a stage; `getStageArrival` decides the pause and the HP. It can be called in any phase,
 * so it also drops everything the interrupted fight or walk left behind: timers, pending hits, debuffs, effects and the report.
 * The memory of earlier falls goes too (V7.22): `autoRetreat.ts` and a challenge put back what they keep
 */
export function startFreshFight(
  s: GameState,
  stage: number,
  getReadiness: (s: GameState, skills: GameState['skills']) => Readiness,
): Partial<GameState> {
  const biome = getBiomeForStage(stage);
  const hero = syncHeroBuild(s.party[0], stage);
  const { wait, hpLimit } = getStageArrival(s, stage);
  const hpShare = hpLimit === null ? 1 : Math.min(hpLimit, getHpRatio(s));
  const wave = createEnemyWaveForStage(stage, 0);
  const skillSet = syncSkillSet(s.skills, s.skillSets, hero.builds, stage);
  return {
    ...skillSet,
    ...getReadiness(s, skillSet.skills),
    stage,
    biome: biome.id,
    zoneName: getZoneDisplayName(stage),
    weather: s.weatherOverride ?? getWeatherForStage(stage),
    killsInStage: 0,
    wavesInStage: getStageWaveConfig(stage).wavesInStage,
    bossTimer: 0,
    combatPhase: wait > 0 ? 'respawning' : 'fighting',
    phaseTimer: wait,
    phaseDuration: wait || 1,
    portalFlashed: false,
    pendingStage: null,
    pendingEnemy: null,
    pendingEnemies: wait > 0 ? wave : null,
    pendingBiomeId: null,
    pendingBiomeName: null,
    pendingWeather: null,
    defeatReason: null,
    defeatEnemyName: null,
    defeatReport: null,
    autoRetreatAt: null,
    retreatMemory: NO_RETREAT_MEMORY,
    retreatNote: null,
    bossClearBanner: null,
    enemies: wave,
    enemy: getHudMainEnemy(wave) ?? wave[0],
    party: [{ ...hero, hp: computeHeroStats(hero, s.equipped, false).maxHp * hpShare }],
    hpBeforeAttempt: null,
    heroDebuffs: [],
    enemyAttackCount: 0,
    enemyTelegraphing: false,
    enemyTelegraphRatio: 0,
    enemyNextIsSkill: false,
    activeEnemySkillName: null,
    hitStopRemaining: 0,
    heroActionLockRemaining: 0,
    heroWindupRatio: 0,
    heroComboStep: 0,
    lastEnemyHitComboDir: 1,
    pendingSkillHits: [],
    pendingEnemyHits: [],
    heroAttackAcc: 0,
    enemyAttackAcc: 0,
    footstepAcc: 0,
    vfxEvents: [],
    floatingDamages: [],
  };
}

type Readiness = Partial<Pick<GameState, 'skills' | 'warCryRemaining' | 'bulwarkRemaining'>>;

/** What the hero carries out of a fight in any case: the rest of a buff is lost */
const NO_BUFFS: Readiness = { warCryRemaining: 0, bulwarkRemaining: 0 };

/**
 * Walking out of an unfinished Boss fight costs the skills. Otherwise a lost fight could be used to
 * carry a fresh war cry back to the farm stage. A hero who has just fallen to a Boss gives up the
 * war cry only. Falling on a normal stage costs no cooldown (V7.19): it used to take the war cry
 * away from farming for good from a hero who keeps falling there.
 */
export function leaveFight(s: Pick<GameState, 'stage' | 'combatPhase'>, skills: GameState['skills']): Readiness {
  const isBoss = getStageTier(s.stage) !== 'normal';
  const hasFallen = s.combatPhase === 'defeated';
  if (!hasFallen && !(isBoss && s.combatPhase === 'fighting')) return {};
  if (!isBoss) return NO_BUFFS;
  return {
    ...NO_BUFFS,
    skills: withCooldowns(skills, (id) =>
      hasFallen && id !== 'war_cry' ? skills[id].cooldownRemaining : SKILLS[id].cooldown,
    ),
  };
}

/**
 * Only a hero who fell to a Boss and fights it again gets ready skills.
 * Normal stages pay for every kill, so dying there again and again would out-earn farming.
 * Challenging while farming keeps cooldowns: going back and forth would give endless war cries.
 */
export function retryFight(s: GameState, skills: GameState['skills']): Readiness {
  if (s.combatPhase !== 'defeated') return {};
  if (getStageTier(s.stage) === 'normal') return NO_BUFFS;
  return { ...NO_BUFFS, skills: withCooldowns(skills, () => 0) };
}
