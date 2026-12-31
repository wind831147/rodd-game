import type {
  FloatingDamage,
  GameState,
  SkillDef,
  SkillId,
  SkillRuntime,
  SkillVariantChoice,
} from '../../shared/types';
import { getCombatNow } from '../../shared/devInspectClock';
import { nextId, pushLog } from '../../shared/format';
import { computeHeroStats } from '../hero/heroData';
import { getActiveAffixes } from '../equipment/equipmentAffixes';
import { computeThornsRecoil } from '../enemies/enemyTraits';
import { pushCappedVfxEvent, pushDamageFloat, shouldTriggerClashSpark } from '../combat/combatVfxQueue';
import { isHeroSilenced, showRemainingPoison } from '../combat/combatDebuffs';
import { applyPackDamage, getHudMainEnemy, getPrimaryTarget, isWaveCleared } from '../combat/combatPack';
import { playSfx } from '../audio';
import {
  getBulwarkParams,
  getExecutionCleaveParams,
  getWarCryParams,
  getWhirlwindParams,
} from './skillMasteries';
import { getAppliedSkillVariant } from './skillSets';
import { SKILLS, getBulwarkReduction, getSkillMultiplier, isSkillUnlocked } from './skillsData';

/** Everything the single skills share: values at cast time and the state every cast changes */
interface CastContext {
  s: GameState;
  def: SkillDef;
  level: number;
  variant: SkillVariantChoice;
  mult: number;
  now: number;
  nextSkills: Record<SkillId, SkillRuntime>;
  calloutFloat: FloatingDamage;
  nextShakeAt: number;
  manualNote: string;
}

function healHeroOnCast(s: GameState, healPct: number): { party: GameState['party']; healed: number } {
  if (healPct <= 0 || s.party[0].hp <= 0) return { party: s.party, healed: 0 };
  const stats = computeHeroStats(
    s.party[0],
    s.equipped,
    s.warCryRemaining > 0,
    s.skills.war_cry.level,
    s.heroDebuffs,
    getAppliedSkillVariant(s, 'war_cry'),
  );
  const rawHeal = Math.max(1, Math.round(stats.maxHp * healPct));
  const nextHp = Math.min(stats.maxHp, s.party[0].hp + rawHeal);
  const healed = Math.max(0, nextHp - s.party[0].hp);
  return {
    party: [{ ...s.party[0], hp: nextHp }, ...s.party.slice(1)],
    healed,
  };
}

function castWarCry({
  s,
  def,
  variant,
  mult,
  now,
  nextSkills,
  calloutFloat,
  nextShakeAt,
  manualNote,
}: CastContext): Partial<GameState> {
  playSfx('skill_warcry', s.muted, s.biome);
  const wcParams = getWarCryParams(variant);
  const duration = wcParams.duration;
  const atkBonusPct = Math.round(mult * wcParams.atkBonusScale * 100);
  const nextVfx = pushCappedVfxEvent(
    s.vfxEvents,
    { id: nextId(), type: 'war_cry', createdAt: now },
    now,
  );
  return {
    skills: nextSkills,
    warCryRemaining: duration,
    heroActionLockRemaining: 0.65,
    heroWindupRatio: 0,
    lastSkillAt: now,
    lastSkillId: 'war_cry',
    lastShakeAt: nextShakeAt,
    vfxEvents: nextVfx,
    floatingDamages: [...s.floatingDamages, calloutFloat],
    logs: pushLog(
      s.logs,
      'skill',
      `${manualNote}施放【${def.name}】！攻擊力 +${atkBonusPct}%、攻速 +25%（${duration}秒）`,
    ),
  };
}

function castWhirlwind({
  s,
  def,
  variant,
  mult,
  now,
  nextSkills,
  calloutFloat,
  nextShakeAt,
  manualNote,
}: CastContext): Partial<GameState> {
  const stats = computeHeroStats(
    s.party[0],
    s.equipped,
    s.warCryRemaining > 0,
    s.skills.war_cry.level,
    s.heroDebuffs,
    getAppliedSkillVariant(s, 'war_cry'),
  );
  playSfx('skill_whirlwind', s.muted, s.biome);
  const comboDir: 1 | -1 = 1;
  const baseEnemies = s.enemies.length > 0 ? s.enemies : [s.enemy];
  const wwParams = getWhirlwindParams(variant);
  const activeAffixes = getActiveAffixes(s.equipped);
  const packRes = applyPackDamage({
    enemies: baseEnemies,
    mode: wwParams.mode,
    focusBoss: s.focusBoss,
    stage: s.stage,
    activeAffixes,
    baseDamage: stats.atk * mult * wwParams.dmgScale,
    critRate: Math.min(0.95, stats.critRate + 0.15),
    critDmg: stats.critDmg,
    isSkill: true,
    comboDir,
    now,
    vfxEvents: s.vfxEvents,
    floatingDamages: [...s.floatingDamages, calloutFloat],
  });

  let nextVfx = pushCappedVfxEvent(
    packRes.vfxEvents,
    { id: nextId(), type: 'whirlwind', isCrit: packRes.hitCount > 1, createdAt: now },
    now,
  );
  if (shouldTriggerClashSpark(now, s.lastEnemyAttackAt)) {
    nextVfx = pushCappedVfxEvent(
      nextVfx,
      { id: nextId(), type: 'clash_spark', createdAt: now },
      now,
    );
  }

  const waveAlive = !isWaveCleared(packRes.enemies);
  const pendingHits = waveAlive
    ? [
        ...s.pendingSkillHits,
        { skillId: 'whirlwind' as SkillId, delayRemaining: 0.34, hitIndex: 1 },
        { skillId: 'whirlwind' as SkillId, delayRemaining: 0.68, hitIndex: 2 },
      ]
    : s.pendingSkillHits;
  const nextMainEnemy = getHudMainEnemy(packRes.enemies) ?? s.enemy;

  const bulwarkReduction =
    s.bulwarkRemaining > 0
      ? getBulwarkReduction(s.skills.iron_bulwark.level, getAppliedSkillVariant(s, 'iron_bulwark'))
      : 0;
  const struckTargets =
    wwParams.mode === 'single'
      ? [getPrimaryTarget(baseEnemies, s.focusBoss)].filter((t): t is typeof baseEnemies[number] => Boolean(t && t.hp > 0))
      : baseEnemies.filter((t) => t.hp > 0);
  let totalRecoil = 0;
  for (const target of struckTargets) {
    totalRecoil += computeThornsRecoil({
      target,
      isSkill: true,
      heroDef: stats.def,
      heroMaxHp: stats.maxHp,
      bulwarkReduction,
      activeAffixes,
    });
  }
  let nextFloats = packRes.floatingDamages;
  let nextParty = s.party;
  if (totalRecoil > 0 && s.party[0].hp > 1) {
    const nextHp = Math.max(1, s.party[0].hp - totalRecoil);
    nextParty = [{ ...s.party[0], hp: nextHp }, ...s.party.slice(1)];
    nextFloats = pushDamageFloat(nextFloats, {
      id: nextId(),
      amount: totalRecoil,
      isCrit: false,
      isSkill: true,
      isHeroDamage: true,
      isDebuffCallout: true,
      label: '⚡ 荊棘反震',
      createdAt: now,
    });
  }

  return {
    skills: nextSkills,
    party: nextParty,
    enemies: packRes.enemies,
    enemy: nextMainEnemy,
    pendingSkillHits: pendingHits,
    heroWindupRatio: 0,
    lastSkillAt: now,
    lastSkillId: def.id,
    lastEnemyHitAt: now,
    lastEnemyHitComboDir: comboDir,
    lastShakeAt: nextShakeAt,
    hitStopRemaining: 0.05,
    vfxEvents: nextVfx,
    floatingDamages: nextFloats,
    logs: pushLog(
      s.logs,
      'skill',
      `${manualNote}施放【${def.name}】橫掃 ${packRes.hitCount} 名敵人（首擊合計 ${packRes.totalDmg.toLocaleString()} 點傷害）！`,
    ),
  };
}

/** Immediate leap takeoff + ground dash ring; the slam lands 0.24s later in `resolvePendingSkillHits` */
function castHeavyCleave({ s, def, now, nextSkills, calloutFloat, manualNote }: CastContext): Partial<GameState> {
  playSfx('slash', s.muted, s.biome);
  const nextVfx = pushCappedVfxEvent(
    s.vfxEvents,
    { id: nextId(), type: 'dash_ring', originZ: 2.2, color: '#fb923c', createdAt: now },
    now,
  );

  return {
    skills: nextSkills,
    heroActionLockRemaining: 0.28,
    heroWindupRatio: 0,
    pendingSkillHits: [
      ...s.pendingSkillHits,
      { skillId: 'heavy_cleave', delayRemaining: 0.24, hitIndex: 0 },
    ],
    lastSkillAt: now,
    lastSkillId: def.id,
    vfxEvents: nextVfx,
    floatingDamages: [...s.floatingDamages, calloutFloat],
    logs: pushLog(s.logs, 'skill', `${manualNote}躍起施放【${def.name}】！`),
  };
}

/** Answers a Boss skill: no action lock of its own and none in its way, or it would come too late */
function castIronBulwark({
  s,
  def,
  level,
  variant,
  now,
  nextSkills,
  calloutFloat,
  manualNote,
}: CastContext): Partial<GameState> {
  playSfx('skill_bulwark', s.muted, s.biome);
  const duration = def.buffDuration ?? 8;
  const isBusy = s.heroActionLockRemaining > 0 || s.pendingSkillHits.length > 0;
  const cleansed = s.heroDebuffs.length > 0 ? '清除負面狀態，' : '';
  const { healPct } = getBulwarkParams(variant);
  const { party, healed } = healHeroOnCast(s, healPct);
  const healNote = healed > 0 ? `，回復 ${healed.toLocaleString()} 生命` : '';
  return {
    skills: nextSkills,
    party,
    bulwarkRemaining: duration,
    heroDebuffs: [],
    // A swing that is under way keeps its pose; the shield shows up in front of it
    ...(isBusy ? {} : { heroWindupRatio: 0, lastSkillAt: now, lastSkillId: def.id }),
    floatingDamages: [...showRemainingPoison(s.floatingDamages, s.heroDebuffs, now), calloutFloat],
    logs: pushLog(
      s.logs,
      'skill',
      `${manualNote}施放【${def.name}】！${cleansed}受到的技能傷害 -${Math.round(getBulwarkReduction(level, variant) * 100)}%（${duration}秒）${healNote}`,
    ),
  };
}

/** The thrust lands 0.2s later in `resolvePendingSkillHits`, where it also leaves 裂甲 */
function castSunderThrust({ s, def, now, nextSkills, calloutFloat, manualNote }: CastContext): Partial<GameState> {
  playSfx('slash', s.muted, s.biome);
  return {
    skills: nextSkills,
    heroActionLockRemaining: 0.28,
    heroWindupRatio: 0,
    pendingSkillHits: [...s.pendingSkillHits, { skillId: def.id, delayRemaining: 0.2, hitIndex: 0 }],
    lastSkillAt: now,
    lastSkillId: def.id,
    floatingDamages: [...s.floatingDamages, calloutFloat],
    logs: pushLog(s.logs, 'skill', `${manualNote}衝刺施放【${def.name}】！`),
  };
}

/** Pommel slams the ground 0.22s later in `resolvePendingSkillHits` (AoE + pushback + slow) */
function castPommelTremor({ s, def, now, nextSkills, calloutFloat, manualNote }: CastContext): Partial<GameState> {
  playSfx('slash', s.muted, s.biome);
  const nextVfx = pushCappedVfxEvent(
    s.vfxEvents,
    { id: nextId(), type: 'dash_ring', originZ: 2.2, color: '#a78bfa', createdAt: now },
    now,
  );
  return {
    skills: nextSkills,
    heroActionLockRemaining: 0.3,
    heroWindupRatio: 0,
    pendingSkillHits: [...s.pendingSkillHits, { skillId: 'pommel_tremor', delayRemaining: 0.22, hitIndex: 0 }],
    lastSkillAt: now,
    lastSkillId: def.id,
    vfxEvents: nextVfx,
    floatingDamages: [...s.floatingDamages, calloutFloat],
    logs: pushLog(s.logs, 'skill', `${manualNote}反握劍柄施放【${def.name}】！`),
  };
}

/** Charged execution slash lands 0.24s later in `resolvePendingSkillHits` (Boss-priority + execute) */
function castExecutionCleave({
  s,
  def,
  variant,
  now,
  nextSkills,
  calloutFloat,
  manualNote,
}: CastContext): Partial<GameState> {
  playSfx('slash', s.muted, s.biome);
  const { healPct } = getExecutionCleaveParams(variant);
  const { party, healed } = healHeroOnCast(s, healPct);
  const healNote = healed > 0 ? `（回復 ${healed.toLocaleString()} 生命）` : '';
  const nextVfx = pushCappedVfxEvent(
    s.vfxEvents,
    { id: nextId(), type: 'dash_ring', originZ: 2.2, color: '#f43f5e', createdAt: now },
    now,
  );
  return {
    skills: nextSkills,
    party,
    heroActionLockRemaining: 0.32,
    heroWindupRatio: 0,
    pendingSkillHits: [...s.pendingSkillHits, { skillId: 'execution_cleave', delayRemaining: 0.24, hitIndex: 0 }],
    lastSkillAt: now,
    lastSkillId: def.id,
    vfxEvents: nextVfx,
    floatingDamages: [...s.floatingDamages, calloutFloat],
    logs: pushLog(s.logs, 'skill', `${manualNote}蓄力施放【${def.name}】${healNote}！`),
  };
}

const CASTS: Record<SkillId, (c: CastContext) => Partial<GameState>> = {
  heavy_cleave: castHeavyCleave,
  whirlwind: castWhirlwind,
  war_cry: castWarCry,
  iron_bulwark: castIronBulwark,
  sunder_thrust: castSunderThrust,
  pommel_tremor: castPommelTremor,
  execution_cleave: castExecutionCleave,
};

/** 不動壁壘 is the answer to being locked down, so neither silence nor another swing blocks it */
export function isSkillBlocked(
  id: SkillId,
  s: Pick<GameState, 'heroActionLockRemaining' | 'heroDebuffs'>,
): boolean {
  return id !== 'iron_bulwark' && (s.heroActionLockRemaining > 0 || isHeroSilenced(s.heroDebuffs));
}

/** State changes of casting this skill now, or null when it cannot be cast */
export function getCastResult(
  s: GameState,
  skillId: SkillId,
  isManual: boolean,
): Partial<GameState> | null {
  if (s.combatPhase !== 'fighting' || s.showTitleScreen || isSkillBlocked(skillId, s)) return null;
  if (!isSkillUnlocked(skillId, s.party[0].level) || !s.equippedSkillSlots.includes(skillId)) return null;
  const rt = s.skills[skillId];
  if (!rt || rt.cooldownRemaining > 0) return null;

  const def = SKILLS[skillId];
  const now = getCombatNow();
  return CASTS[skillId]({
    s,
    def,
    level: rt.level,
    variant: getAppliedSkillVariant(s, skillId),
    mult: getSkillMultiplier(skillId, rt.level),
    now,
    nextSkills: { ...s.skills, [skillId]: { ...rt, cooldownRemaining: def.cooldown } },
    calloutFloat: {
      id: nextId(),
      amount: 0,
      isCrit: false,
      isSkill: true,
      isSkillCallout: true,
      label: `${def.name}！`,
      createdAt: now,
    },
    nextShakeAt: now - s.lastShakeAt >= 600 ? now : s.lastShakeAt,
    manualNote: isManual ? '[手動] ' : '',
  });
}
