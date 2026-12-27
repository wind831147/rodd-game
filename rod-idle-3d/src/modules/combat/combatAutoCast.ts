import type { ActiveEnemy, GameState, HeroDebuffRuntime, SkillId } from '../../shared/types';
import { getEnemySkillCadence, getTelegraphWindow } from '../enemies/enemyTraits';
import { isSkillBlocked } from '../skills/skillCast';
import { isSkillUnlocked } from '../skills/skillsData';
import { isWaveCleared } from './combatPack';

const AUTO_CAST_ORDER: SkillId[] = [
  'iron_bulwark',
  'war_cry',
  'sunder_thrust',
  'pommel_tremor',
  'execution_cleave',
  'heavy_cleave',
  'whirlwind',
];

/**
 * A skill is about to land: the same moment its warning lights up. While a Boss lives only the Boss
 * counts, so an escort cannot draw the shield out early.
 */
export function isEnemySkillIncoming(enemies: ActiveEnemy[]): boolean {
  const hasBoss = enemies.some((e) => e.hp > 0 && e.tier !== 'normal');
  return enemies.some(
    (e) =>
      e.hp > 0 &&
      (!hasBoss || e.tier !== 'normal') &&
      (e.attackCount + 1) % getEnemySkillCadence(e) === 0 &&
      e.attackInterval - e.attackAcc <= getTelegraphWindow(e.attackInterval, true),
  );
}

/** The ready skill the hero casts by itself in this step, or null. 不動壁壘 waits for a threat */
export function pickAutoCastSkill(
  s: GameState,
  enemies: ActiveEnemy[],
  skills: GameState['skills'],
  heroActionLockRemaining: number,
  heroDebuffs: HeroDebuffRuntime[],
): SkillId | null {
  if (!s.autoCastSkills || isWaveCleared(enemies)) return null;
  for (const id of AUTO_CAST_ORDER) {
    if (
      s.equippedSkillSlots.includes(id) &&
      isSkillUnlocked(id, s.party[0].level) &&
      skills[id].cooldownRemaining <= 0 &&
      !isSkillBlocked(id, { heroActionLockRemaining, heroDebuffs }) &&
      (id !== 'iron_bulwark' || isEnemySkillIncoming(enemies))
    ) {
      return id;
    }
  }
  return null;
}
