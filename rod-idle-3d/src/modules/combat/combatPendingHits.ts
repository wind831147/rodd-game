import type {
  ActiveEnemy,
  BattleLogEntry,
  CombatVfxEvent,
  FloatingDamage,
  GameState,
  HeroDebuffRuntime,
  HeroStats,
  PendingEnemyHit,
  PendingSkillHit,
} from '../../shared/types';
import { nextId, pushLog } from '../../shared/format';
import {
  ICE_HEARTH_DEBUFF_DURATION_MULT,
  getActiveAffixes,
  isMegaBossSealActive,
} from '../equipment/equipmentAffixes';
import { computeEnemyHitDamage, computeThornsRecoil } from '../enemies/enemyTraits';
import { computeBiteDamage } from '../enemies/mobRoles';
import {
  getExecutionCleaveParams,
  getHeavyCleaveParams,
  getPommelTremorParams,
  getSunderParams,
  getWhirlwindParams,
} from '../skills/skillMasteries';
import { getAppliedSkillVariant } from '../skills/skillSets';
import { SKILLS, getBulwarkReduction, getSkillMultiplier } from '../skills/skillsData';
import { playSfx } from '../audio';
import { formatEnemySkillLog, inflictHeroDebuffs } from './combatDebuffs';
import { applyPackDamage, getBossPriorityTarget, getPrimaryTarget, isWaveCleared } from './combatPack';
import { pushCappedVfxEvent, pushDamageFloat, shouldTriggerClashSpark } from './combatVfxQueue';

export function resolvePendingSkillHits(
  s: GameState,
  enemies: ActiveEnemy[],
  stats: HeroStats,
  heroHp: number,
  bulwarkRemaining: number,
  dt: number,
  now: number,
  lastShakeAt: number,
  vfxEvents: CombatVfxEvent[],
  floatingDamages: FloatingDamage[],
  logs: BattleLogEntry[],
): {
  enemies: ActiveEnemy[];
  heroHp: number;
  remainingHits: PendingSkillHit[];
  lastEnemyHitAt: number;
  lastEnemyHitComboDir: 1 | -1;
  lastShakeAt: number;
  hitStopRemaining: number;
  vfxEvents: CombatVfxEvent[];
  floatingDamages: FloatingDamage[];
  logs: BattleLogEntry[];
} {
  if (s.pendingSkillHits.length === 0 || isWaveCleared(enemies)) {
    return {
      enemies,
      heroHp,
      remainingHits: [],
      lastEnemyHitAt: s.lastEnemyHitAt,
      lastEnemyHitComboDir: s.lastEnemyHitComboDir,
      lastShakeAt,
      hitStopRemaining: 0,
      vfxEvents,
      floatingDamages,
      logs,
    };
  }

  let curEnemies = enemies;
  let curHeroHp = heroHp;
  let nextVfx = vfxEvents;
  let nextFloats = floatingDamages;
  let nextLogs = logs;
  let lastEnemyHitAt = s.lastEnemyHitAt;
  let lastEnemyHitComboDir = s.lastEnemyHitComboDir;
  let nextShakeAt = lastShakeAt;
  let hitStopRemaining = 0;
  const remainingHits: PendingSkillHit[] = [];
  const bulwarkReduction =
    bulwarkRemaining > 0
      ? getBulwarkReduction(s.skills.iron_bulwark.level, getAppliedSkillVariant(s, 'iron_bulwark'))
      : 0;
  const activeAffixes = getActiveAffixes(s.equipped);

  for (const hit of s.pendingSkillHits) {
    const nextDelay = hit.delayRemaining - dt;
    if (nextDelay > 0) {
      remainingHits.push({ ...hit, delayRemaining: nextDelay });
      continue;
    }
    if (isWaveCleared(curEnemies)) continue;

    const def = SKILLS[hit.skillId];
    const rt = s.skills[hit.skillId];
    const variant = getAppliedSkillVariant(s, hit.skillId);
    const isSunder = hit.skillId === 'sunder_thrust';
    const isHeavy = hit.skillId === 'heavy_cleave';
    const isTremor = hit.skillId === 'pommel_tremor';
    const isExec = hit.skillId === 'execution_cleave';
    const comboDir: 1 | -1 = isHeavy || isSunder || isTremor || isExec ? 1 : hit.hitIndex % 2 === 1 ? -1 : 1;

    const targetsBefore = curEnemies;
    const bossTarget = isSunder || isExec ? getBossPriorityTarget(targetsBefore) : null;
    const sunderParams = isSunder ? getSunderParams(variant) : null;
    const heavyParams = isHeavy ? getHeavyCleaveParams(variant) : null;
    const whirlParams = hit.skillId === 'whirlwind' ? getWhirlwindParams(variant) : null;
    const execParams = isExec ? getExecutionCleaveParams(variant) : null;
    const isExecute = Boolean(
      isExec && execParams && bossTarget && bossTarget.hp > 0 && bossTarget.hp <= bossTarget.maxHp * execParams.hpThreshold,
    );

    const mode = isSunder || isExec
      ? 'single'
      : isTremor
        ? 'all_aoe'
        : heavyParams
          ? heavyParams.mode
          : (whirlParams?.mode ?? 'whirlwind_aoe');
    const dmgScale = isSunder
      ? (sunderParams?.dmgScale ?? 1)
      : heavyParams
        ? heavyParams.dmgScale
        : whirlParams
          ? whirlParams.dmgScale
          : isExecute && execParams
            ? execParams.executeMult
            : 1;

    const packRes = applyPackDamage({
      enemies: curEnemies,
      mode,
      isSunder,
      sunderDuration: sunderParams?.duration,
      bossPriority: isSunder || isExec,
      damageLabel: isExecute ? '⚡ 處決！' : undefined,
      focusBoss: s.focusBoss,
      stage: s.stage,
      activeAffixes,
      baseDamage: stats.atk * getSkillMultiplier(hit.skillId, rt.level) * dmgScale,
      critRate: Math.min(0.95, stats.critRate + 0.15),
      critDmg: stats.critDmg,
      isSkill: true,
      comboDir,
      now,
      vfxEvents: nextVfx,
      floatingDamages: nextFloats,
    });

    curEnemies = packRes.enemies;
    nextVfx = packRes.vfxEvents;
    nextFloats = packRes.floatingDamages;
    lastEnemyHitAt = now;
    lastEnemyHitComboDir = comboDir;

    // Thorns recoil (non-lethal self-damage when a skill hits a Thorns enemy)
    const struckTargets =
      mode === 'single'
        ? [isSunder || isExec ? bossTarget : getPrimaryTarget(targetsBefore, s.focusBoss)].filter(
            (t): t is ActiveEnemy => Boolean(t && t.hp > 0),
          )
        : targetsBefore.filter((t) => t.hp > 0);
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
    if (totalRecoil > 0 && curHeroHp > 1) {
      curHeroHp = Math.max(1, curHeroHp - totalRecoil);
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

    if (isTremor) {
      const p = getPommelTremorParams(variant);
      curEnemies = curEnemies.map((e) => {
        if (e.hp <= 0) return e;
        const pushRatio = e.tier !== 'normal' ? p.bossPushback : p.normalPushback;
        const nextAcc = Math.max(0, e.attackAcc - e.attackInterval * pushRatio);
        return {
          ...e,
          attackAcc: nextAcc,
          slowRemaining: p.slowDuration,
          slowRatio: p.slowRatio,
        };
      });
      if (now - nextShakeAt >= 600) nextShakeAt = now;
      hitStopRemaining = Math.max(hitStopRemaining, 0.055);
      playSfx('skill_tremor', s.muted, s.biome);
      nextVfx = pushCappedVfxEvent(
        nextVfx,
        { id: nextId(), type: 'pommel_tremor', isCrit: packRes.primaryWasCrit, createdAt: now },
        now,
      );
      nextLogs = pushLog(
        nextLogs,
        'skill',
        `【${def.name}】震傷 ${packRes.hitCount} 名敵人（合計 ${packRes.totalDmg.toLocaleString()} 點傷害），擊退攻速條並緩速 ${p.slowDuration} 秒！`,
      );
      continue;
    }

    if (isExec) {
      if (now - nextShakeAt >= 600) nextShakeAt = now;
      hitStopRemaining = Math.max(hitStopRemaining, 0.065);
      playSfx('skill_execution', s.muted, s.biome);
      nextVfx = pushCappedVfxEvent(
        nextVfx,
        {
          id: nextId(),
          type: 'execution_cleave',
          isCrit: isExecute || packRes.primaryWasCrit,
          originX: bossTarget?.originX,
          originZ: bossTarget?.originZ,
          createdAt: now,
        },
        now,
      );
      if (shouldTriggerClashSpark(now, s.lastEnemyAttackAt)) {
        nextVfx = pushCappedVfxEvent(nextVfx, { id: nextId(), type: 'clash_spark', createdAt: now }, now);
      }
      nextLogs = pushLog(
        nextLogs,
        'skill',
        isExecute
          ? `【${def.name}】⚡ 處決命中 ${bossTarget?.name ?? '敵人'}，造成 ${packRes.totalDmg.toLocaleString()} 點重創！`
          : `【${def.name}】重斬 ${bossTarget?.name ?? '敵人'}，造成 ${packRes.totalDmg.toLocaleString()} 點傷害！`,
      );
      continue;
    }

    if (isHeavy) {
      if (now - nextShakeAt >= 600) nextShakeAt = now;
      hitStopRemaining = Math.max(hitStopRemaining, 0.06);
      playSfx('skill_cleave', s.muted, s.biome);
      nextVfx = pushCappedVfxEvent(
        nextVfx,
        { id: nextId(), type: 'heavy_cleave', isCrit: true, comboDir, createdAt: now },
        now,
      );
      if (shouldTriggerClashSpark(now, s.lastEnemyAttackAt)) {
        nextVfx = pushCappedVfxEvent(nextVfx, { id: nextId(), type: 'clash_spark', createdAt: now }, now);
      }
      nextLogs = pushLog(
        nextLogs,
        'skill',
        packRes.hitCount > 1
          ? `【${def.name}】重劈命中並濺射 ${packRes.hitCount} 名敵人，合計造成 ${packRes.totalDmg.toLocaleString()} 點傷害！`
          : `【${def.name}】造成 ${packRes.totalDmg.toLocaleString()} 點傷害！`,
      );
      continue;
    }

    if (isSunder) {
      playSfx('skill_sunder', s.muted, s.biome);
      const sunderSec = sunderParams?.duration ?? 6;
      nextVfx = pushCappedVfxEvent(
        nextVfx,
        { id: nextId(), type: 'sunder_thrust', originX: bossTarget?.originX, originZ: bossTarget?.originZ, createdAt: now },
        now,
      );
      nextLogs = pushLog(
        nextLogs,
        'skill',
        `【${def.name}】刺穿 ${bossTarget?.name ?? '敵人'} 造成 ${packRes.totalDmg.toLocaleString()} 點傷害，裂甲 ${sunderSec} 秒！`,
      );
      continue;
    }

    playSfx('slash', s.muted, s.biome);
    if (hit.hitIndex === 2 || isWaveCleared(curEnemies)) {
      nextLogs = pushLog(
        nextLogs,
        'skill',
        `【${def.name}】第 ${hit.hitIndex + 1} 段橫掃 ${packRes.hitCount} 名敵人，合計造成 ${packRes.totalDmg.toLocaleString()} 點傷害！`,
      );
    }
  }

  return {
    enemies: curEnemies,
    heroHp: curHeroHp,
    remainingHits: isWaveCleared(curEnemies) ? [] : remainingHits,
    lastEnemyHitAt,
    lastEnemyHitComboDir,
    lastShakeAt: nextShakeAt,
    hitStopRemaining,
    vfxEvents: nextVfx,
    floatingDamages: nextFloats,
    logs: nextLogs,
  };
}

export function resolvePendingEnemyHits(
  s: GameState,
  heroHp: number,
  heroDebuffs: HeroDebuffRuntime[],
  stats: HeroStats,
  /** Whether 不動壁壘 is up when the hit lands counts, not when it was cast */
  bulwarkRemaining: number,
  dt: number,
  now: number,
  lastHeroHitAt: number,
  lastShakeAt: number,
  floatingDamages: FloatingDamage[],
  logs: BattleLogEntry[],
): {
  remainingHits: PendingEnemyHit[];
  heroHp: number;
  heroDebuffs: HeroDebuffRuntime[];
  lastHeroHitAt: number;
  lastShakeAt: number;
  floatingDamages: FloatingDamage[];
  logs: BattleLogEntry[];
  fatalEnemyName: string | null;
} {
  if (s.pendingEnemyHits.length === 0) {
    return {
      remainingHits: [],
      heroHp,
      heroDebuffs,
      lastHeroHitAt,
      lastShakeAt,
      floatingDamages,
      logs,
      fatalEnemyName: null,
    };
  }

  let nextHp = heroHp;
  let nextDebuffs = heroDebuffs;
  let nextHeroHitAt = lastHeroHitAt;
  let nextShakeAt = lastShakeAt;
  let nextFloats = floatingDamages;
  let nextLogs = logs;
  let fatalEnemyName: string | null = null;
  const remainingHits: PendingEnemyHit[] = [];
  const bulwarkVariant = getAppliedSkillVariant(s, 'iron_bulwark');
  const activeAffixes = getActiveAffixes(s.equipped);
  const debuffDurationMult = activeAffixes.has('ice_hearth') ? ICE_HEARTH_DEBUFF_DURATION_MULT : 1;

  for (const hit of s.pendingEnemyHits) {
    const nextDelay = hit.delayRemaining - dt;
    if (nextDelay > 0) {
      remainingHits.push({ ...hit, delayRemaining: nextDelay });
      continue;
    }
    if (nextHp <= 0) continue;

    const bulwarkReduction =
      bulwarkRemaining > 0 ? getBulwarkReduction(s.skills.iron_bulwark.level, bulwarkVariant) : 0;
    const bite = computeBiteDamage(nextHp, hit.biteShare ?? 0, true, bulwarkReduction);
    const sealActive = isMegaBossSealActive(s.stage, hit.tier ?? 'normal', activeAffixes);
    const damage = bite + computeEnemyHitDamage({
      raw: hit.rawDamage,
      isSkill: true,
      trait: hit.trait,
      heroDef: stats.def,
      heroMaxHp: stats.maxHp,
      bulwarkReduction,
      activeAffixes,
      sealActive,
    });
    nextHp = Math.max(0, nextHp - damage);
    nextHeroHitAt = now;
    if (now - nextShakeAt >= 600) nextShakeAt = now;
    playSfx('slash', s.muted, s.biome);
    nextFloats = pushDamageFloat(nextFloats, {
      id: nextId(),
      amount: damage,
      isCrit: true,
      isSkill: true,
      isHeroDamage: true,
      label: hit.skillName,
      createdAt: now,
    });
    nextLogs = pushLog(nextLogs, 'combat', formatEnemySkillLog(hit.enemyName, hit.skillName, damage, bite));

    if (nextHp > 0 && hit.debuffs && hit.debuffs.length > 0) {
      ({ heroDebuffs: nextDebuffs, floatingDamages: nextFloats, logs: nextLogs } = inflictHeroDebuffs(
        { heroDebuffs: nextDebuffs, floatingDamages: nextFloats, logs: nextLogs },
        hit.debuffs,
        { name: hit.enemyName, isMob: (hit.biteShare ?? 0) > 0 },
        now,
        debuffDurationMult,
      ));
    }

    if (nextHp <= 0 && !fatalEnemyName) fatalEnemyName = hit.enemyName;
  }

  return {
    remainingHits: nextHp <= 0 ? [] : remainingHits,
    heroHp: nextHp,
    heroDebuffs: nextDebuffs,
    lastHeroHitAt: nextHeroHitAt,
    lastShakeAt: nextShakeAt,
    floatingDamages: nextFloats,
    logs: nextLogs,
    fatalEnemyName,
  };
}
