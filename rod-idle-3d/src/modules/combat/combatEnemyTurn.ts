import type {
  ActiveEnemy,
  BattleLogEntry,
  CombatVfxEvent,
  FloatingDamage,
  GameState,
  HeroDebuffRuntime,
  HeroState,
  PendingEnemyHit,
} from '../../shared/types';
import { nextId, pushLog } from '../../shared/format';
import { computeHeroStats } from '../hero/heroData';
import { ENEMY_SKILLS, getBossSkillDebuffs } from '../enemies/enemySkills';
import {
  computeEnemyHitDamage,
  computeEnemyRegenHp,
  getEnemySkillCadence,
  getTelegraphWindow,
} from '../enemies/enemyTraits';
import { getBulwarkReduction } from '../skills/skillsData';
import { playSfx } from '../audio';
import { DEBUFF_META, applyHeroDebuffs, formatDebuffLogMessage } from './combatDebuffs';
import {
  getEnemyCastOriginY,
  getEnemyRangedImpactDelay,
  pushCappedVfxEvent,
  pushDamageFloat,
  shouldTriggerClashSpark,
} from './combatVfxQueue';

/** Fast attackers at 2x/3x speed finish a lunge before the next one restarts the animation */
const MIN_ATTACK_ANIM_GAP_MS = 240;

export interface EnemyPackTurnResult {
  heroHp: number;
  heroDebuffs: HeroDebuffRuntime[];
  pendingEnemyHits: PendingEnemyHit[];
  lastHeroHitAt: number;
  lastEnemyAttackAt: number;
  lastEnemySkillAt: number;
  lastShakeAt: number;
  activeEnemySkillName: string | null;
  activeEnemySkillAt: number;
  vfxEvents: CombatVfxEvent[];
  floatingDamages: FloatingDamage[];
  logs: BattleLogEntry[];
  fatalEnemyName: string | null;
}

export function resolveEnemyPackTurn(params: {
  s: GameState;
  hero: HeroState;
  enemies: ActiveEnemy[];
  dt: number;
  now: number;
  warCryRemaining: number;
  bulwarkRemaining: number;
  heroHp: number;
  heroDebuffs: HeroDebuffRuntime[];
  pendingEnemyHits: PendingEnemyHit[];
  lastAttackAt: number;
  lastEnemyHitAt: number;
  lastHeroHitAt: number;
  lastEnemyAttackAt: number;
  lastEnemySkillAt: number;
  lastShakeAt: number;
  activeEnemySkillName: string | null;
  activeEnemySkillAt: number;
  vfxEvents: CombatVfxEvent[];
  floatingDamages: FloatingDamage[];
  logs: BattleLogEntry[];
}): EnemyPackTurnResult {
  const { s, hero, enemies, dt, now, warCryRemaining, bulwarkRemaining, lastAttackAt, lastEnemyHitAt } = params;
  let {
    heroHp,
    heroDebuffs,
    pendingEnemyHits,
    lastHeroHitAt,
    lastEnemyAttackAt,
    lastEnemySkillAt,
    lastShakeAt,
    activeEnemySkillName,
    activeEnemySkillAt,
    vfxEvents,
    floatingDamages,
    logs,
  } = params;

  const pushVfx = (ev: Omit<CombatVfxEvent, 'id' | 'createdAt'>): void => {
    vfxEvents = pushCappedVfxEvent(vfxEvents, { ...ev, id: nextId(), createdAt: now }, now);
  };
  const pushFloat = (d: Omit<FloatingDamage, 'id' | 'createdAt'>): void => {
    const item = { ...d, id: nextId(), createdAt: now };
    floatingDamages = d.isHeroDamage
      ? pushDamageFloat(floatingDamages, item)
      : [...floatingDamages, item];
  };

  for (const e of enemies) {
    if (e.hp <= 0) {
      e.telegraphing = false;
      e.telegraphRatio = 0;
      continue;
    }

    e.hp = computeEnemyRegenHp(e, dt);
    if (e.sunderRemaining) e.sunderRemaining = Math.max(0, e.sunderRemaining - dt);
    e.attackAcc += dt;
    const skillCadence = getEnemySkillCadence(e);
    if (e.attackAcc >= e.attackInterval) {
      e.attackAcc -= e.attackInterval;
      e.attackCount += 1;
      const useEnemySkill = e.attackCount % skillCadence === 0;
      const skillDef = ENEMY_SKILLS[e.id];
      const rawEnemyAtk = useEnemySkill ? e.atk * skillDef.multiplier : e.atk;
      const rangedDelay = useEnemySkill ? getEnemyRangedImpactDelay(e.id) : 0;
      const skillCastIdx = Math.max(0, Math.floor(e.attackCount / skillCadence) - 1);
      const skillDebuffs =
        useEnemySkill && e.tier !== 'normal' ? getBossSkillDebuffs(e.id, skillCastIdx) : [];

      if (now - e.lastAttackAt >= MIN_ATTACK_ANIM_GAP_MS) e.lastAttackAt = now;
      lastEnemyAttackAt = now;

      if (useEnemySkill && rangedDelay > 0) {
        e.lastSkillAt = now;
        lastEnemySkillAt = now;
        activeEnemySkillName = skillDef.name;
        activeEnemySkillAt = now;
        playSfx('enemy_skill', s.muted, s.biome);
        pushVfx({
          type: skillDef.vfxType,
          originX: e.originX,
          originY: getEnemyCastOriginY(e.id),
          originZ: e.originZ,
          color: skillDef.color,
        });
        pendingEnemyHits = [
          ...pendingEnemyHits,
          {
            delayRemaining: rangedDelay,
            rawDamage: rawEnemyAtk,
            skillName: skillDef.name,
            enemyName: e.name,
            debuffs: skillDebuffs,
            trait: e.trait,
          },
        ];
      } else {
        const effStats = computeHeroStats(
          hero,
          s.equipped,
          warCryRemaining > 0,
          s.skills.war_cry.level,
          heroDebuffs,
        );
        const mitigated = computeEnemyHitDamage({
          raw: rawEnemyAtk,
          isSkill: useEnemySkill,
          trait: e.trait,
          heroDef: effStats.def,
          heroMaxHp: effStats.maxHp,
          bulwarkReduction: bulwarkRemaining > 0 ? getBulwarkReduction(s.skills.iron_bulwark.level) : 0,
        });
        heroHp = Math.max(0, heroHp - mitigated);
        lastHeroHitAt = now;

        if (useEnemySkill) {
          e.lastSkillAt = now;
          lastEnemySkillAt = now;
          if (now - lastShakeAt >= 600) lastShakeAt = now;
          activeEnemySkillName = skillDef.name;
          activeEnemySkillAt = now;
          playSfx('enemy_skill', s.muted, s.biome);
          pushVfx({
            type: skillDef.vfxType,
            originX: e.originX,
            originY: getEnemyCastOriginY(e.id),
            originZ: e.originZ,
            color: skillDef.color,
          });
          pushVfx({ type: 'dash_ring', originX: e.originX, originZ: e.originZ, color: skillDef.color });
          pushFloat({
            amount: mitigated,
            isCrit: true,
            isSkill: true,
            isHeroDamage: true,
            label: skillDef.name,
          });
          logs = pushLog(
            logs,
            'combat',
            `⚡ ${e.name} 施放【${skillDef.name}】對羅德造成 ${mitigated.toLocaleString()} 點重創！`,
          );

          if (heroHp > 0 && skillDebuffs.length > 0) {
            const debRes = applyHeroDebuffs(heroDebuffs, skillDebuffs, e.name);
            heroDebuffs = debRes.next;
            if (debRes.applied.length > 0) {
              const labels = debRes.applied.map(
                (d) => `${DEBUFF_META[d.id].icon} ${DEBUFF_META[d.id].name}！`,
              );
              pushFloat({
                amount: 0,
                isCrit: false,
                isSkill: false,
                isDebuffCallout: true,
                label: labels.join(' '),
              });
              logs = pushLog(
                logs,
                'combat',
                formatDebuffLogMessage(
                  e.name,
                  debRes.applied.map((d) => d.id),
                  debRes.applied.map((d) => d.duration),
                ),
              );
            }
          }
        } else {
          playSfx('slash', s.muted, s.biome);
          pushVfx({ type: 'enemy_strike', originX: e.originX, originZ: e.originZ });
          pushFloat({ amount: mitigated, isCrit: false, isSkill: false, isHeroDamage: true });
        }

        if (shouldTriggerClashSpark(now, Math.max(lastAttackAt, lastEnemyHitAt))) {
          pushVfx({ type: 'clash_spark' });
        }

        if (heroHp <= 0) {
          return {
            heroHp: 0,
            heroDebuffs,
            pendingEnemyHits,
            lastHeroHitAt,
            lastEnemyAttackAt,
            lastEnemySkillAt,
            lastShakeAt,
            activeEnemySkillName,
            activeEnemySkillAt,
            vfxEvents,
            floatingDamages,
            logs,
            fatalEnemyName: e.name,
          };
        }
      }
    }

    e.nextIsSkill = (e.attackCount + 1) % skillCadence === 0;
    const teleWin = getTelegraphWindow(e.attackInterval, e.nextIsSkill);
    const timeToHit = Math.max(0, e.attackInterval - e.attackAcc);
    e.telegraphing = timeToHit <= teleWin;
    e.telegraphRatio = e.telegraphing ? Math.max(0, Math.min(1, 1 - timeToHit / teleWin)) : 0;
  }

  return {
    heroHp,
    heroDebuffs,
    pendingEnemyHits,
    lastHeroHitAt,
    lastEnemyAttackAt,
    lastEnemySkillAt,
    lastShakeAt,
    activeEnemySkillName,
    activeEnemySkillAt,
    vfxEvents,
    floatingDamages,
    logs,
    fatalEnemyName: null,
  };
}
