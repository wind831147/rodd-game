/**
 * Simplified 150-stage balance simulation used by verify.mjs.
 * All formulas (stats, prices, traits, damage, regen, cadence, debuffs) come from the real game modules.
 * Simplifications: expected crit value instead of rolls, and skill cooldowns restart every wave.
 */
const EMPTY_EQUIPPED = { weapon: null, armor: null, accessory: null };
const MAIN_KEYS = ['atkLevel', 'hpLevel', 'defLevel'];
const UPGRADE_KEYS = [...MAIN_KEYS, 'critLevel', 'aspdLevel'];
const DT = 0.05;
const MAX_WAVE_SEC = 240;
/** A run that fails the same stage this often is reported as stuck */
const MAX_DEATHS_PER_STAGE = 60;
const MAX_FARM_LOOPS_PER_RETRY = 400;

function getRealisticGearSpec(stage, slot) {
  // Realistic active progression: gear lags ~4-6 stages early and ~6-10 stages late,
  // matching actual drop/craft cadence across all 6 chapters (Forest -> Sanctum)
  const lag = stage >= 105 ? 9 : stage >= 55 ? 6 : 4;
  const gearStage = Math.max(1, stage - lag);
  const biome =
    gearStage <= 50
      ? 'forest'
      : gearStage <= 100
        ? 'desert'
        : gearStage <= 150
          ? 'icefield'
          : gearStage <= 200
            ? 'volcano'
            : gearStage <= 250
              ? 'ruins'
              : 'sanctum';
  let rarity = 'common';
  if (stage >= 155) {
    rarity = 'legendary';
  } else if (stage >= 125) {
    rarity = slot === 'accessory' ? 'epic' : 'legendary';
  } else if (stage >= 105) {
    rarity = slot === 'weapon' ? 'legendary' : 'epic';
  } else if (stage >= 55) {
    rarity = slot === 'accessory' ? 'rare' : 'epic';
  } else if (stage >= 25) {
    rarity = slot === 'accessory' ? 'epic' : 'rare';
  } else if (stage >= 10) {
    rarity = slot === 'accessory' ? 'common' : 'rare';
  }
  return { gearStage, biome, rarity };
}

export function createBalanceSim(game) {
  const {
    CAMPAIGN_MAX_STAGE = 300,
    INITIAL_HERO, computeHeroStats, getExpToNextLevel, getUpgradeCost, getSecondaryUpgradeCost, getUpgradeMaxLevel,
    buyMainLevels, getBuildTotal, getResetFee, placeFreePoints,
    resetBuildPoints, syncHeroBuild, createEnemyWaveForStage, getStageWaveConfig, getBossSkillDebuffs,
    ENEMY_SKILLS, computeEnemyHitDamage, computeEnemyRegenHp, computeHitOnEnemy, computeThornsRecoil,
    getBerserkFactor, getEnemySkillCadence,
    applyHeroDebuffs, isHeroSilenced, tickHeroDebuffs, HEAVY_CLEAVE_SPLASH_RATIO, getPrimaryTarget,
    getWhirlwindSplitFactor, computeHeroRegen, computeMitigatedDamage, SKILLS, BASIC_ATTACK_MULT, getSkillMaxLevel,
    createEquipmentItem, stepPoison, computeBiteDamage, getBiteShare, getWaveHealShare, getMobSkillDebuffs,
    getActiveAffixes, isMegaBossSealActive, ICE_HEARTH_DEBUFF_DURATION_MULT = 0.8,
  } = game;

  /** One full clear attempt of a stage with the build that the game would apply there */
  function fightStage(hero0, stage, equipped, skills) {
    const hero = syncHeroBuild(hero0, stage);
    const level = hero.level;
    const warLv = skills.war_cry.level;
    const activeAffixes = getActiveAffixes ? getActiveAffixes(equipped) : new Set();
    const debuffDurationMult = activeAffixes.has('ice_hearth') ? ICE_HEARTH_DEBUFF_DURATION_MULT : 1;
    const baseSt = computeHeroStats(hero, equipped, false, warLv);
    let heroHp = baseSt.maxHp;
    let stageMinHpPct = 100;
    let gold = 0;
    let exp = 0;
    let elapsed = 0;
    let checkpoint = null;

    const hitExpected = (target, dmg, critRate, critDmg) => {
      const sealActive = isMegaBossSealActive ? isMegaBossSealActive(stage, target.tier, activeAffixes) : false;
      const ctx = { activeAffixes, sealActive };
      const expected =
        (1 - critRate) * computeHitOnEnemy(dmg, target, false, ctx) +
        critRate * computeHitOnEnemy(dmg * critDmg, target, false, ctx);
      target.hp = Math.max(0, target.hp - expected);
    };

    for (let w = 0; w < getStageWaveConfig(stage).wavesInStage; w++) {
      const wave = createEnemyWaveForStage(stage, w);
      const mainEnemy = wave.find((e) => e.tier !== 'normal') ?? wave[0];
      let minHpPct = (heroHp / baseSt.maxHp) * 100;
      let maxMitDmg = 0;
      let warCryRem = 0;
      let lockRem = 0;
      let hAcc = 0;
      let debuffs = [];
      const cds = { heavy_cleave: 0, whirlwind: 0, war_cry: 0 };
      let t = 0;

      while (wave.some((e) => e.hp > 0) && heroHp > 0 && t < MAX_WAVE_SEC) {
        t += DT;
        warCryRem = Math.max(0, warCryRem - DT);
        lockRem = Math.max(0, lockRem - DT);
        const debuffsBefore = debuffs;
        debuffs = tickHeroDebuffs(debuffs, DT);
        for (const id of Object.keys(cds)) cds[id] = Math.max(0, cds[id] - DT);

        const st = computeHeroStats(hero, equipped, warCryRem > 0, warLv, debuffs);
        heroHp = computeHeroRegen(heroHp, st.maxHp, st.regen, DT);
        ({ heroHp, heroDebuffs: debuffs } = stepPoison(debuffsBefore, debuffs, heroHp, stage, DT));
        const silenced = isHeroSilenced(debuffs);
        const primary = getPrimaryTarget(wave);
        const alive = wave.filter((e) => e.hp > 0);
        const ready = (id) => !silenced && level >= SKILLS[id].unlockLevel && cds[id] <= 0;
        const skillMult = (id) =>
          SKILLS[id].baseMultiplier + (skills[id].level - 1) * SKILLS[id].perLevelMultiplier;
        const skillCrit = Math.min(0.95, st.critRate + 0.15);

        if (lockRem <= 0) {
          if (ready('war_cry')) {
            cds.war_cry = SKILLS.war_cry.cooldown;
            warCryRem = SKILLS.war_cry.buffDuration ?? 8;
            lockRem = 0.65;
          } else if (ready('heavy_cleave')) {
            cds.heavy_cleave = SKILLS.heavy_cleave.cooldown;
            const dmg = st.atk * skillMult('heavy_cleave');
            for (const e of alive) {
              const scale = e.instanceId === primary.instanceId ? 1 : HEAVY_CLEAVE_SPLASH_RATIO;
              hitExpected(e, dmg * scale, skillCrit, st.critDmg);
              const recoil = computeThornsRecoil({
                target: e,
                isSkill: true,
                heroDef: st.def,
                heroMaxHp: st.maxHp,
                activeAffixes,
              });
              if (recoil > 0) {
                heroHp = Math.max(1, heroHp - recoil);
                minHpPct = Math.min(minHpPct, (heroHp / st.maxHp) * 100);
              }
            }
          } else if (ready('whirlwind')) {
            cds.whirlwind = SKILLS.whirlwind.cooldown;
            const dmg = st.atk * skillMult('whirlwind') * getWhirlwindSplitFactor(alive.length);
            for (const e of alive) {
              for (let h = 0; h < 3; h++) {
                hitExpected(e, dmg, skillCrit, st.critDmg);
                const recoil = computeThornsRecoil({
                  target: e,
                  isSkill: true,
                  heroDef: st.def,
                  heroMaxHp: st.maxHp,
                  activeAffixes,
                });
                if (recoil > 0) {
                  heroHp = Math.max(1, heroHp - recoil);
                  minHpPct = Math.min(minHpPct, (heroHp / st.maxHp) * 100);
                }
              }
            }
          } else {
            hAcc += DT;
            const interval = 1 / Math.max(0.45, st.aspd);
            if (hAcc >= interval) {
              hAcc -= interval;
              hitExpected(primary, st.atk * BASIC_ATTACK_MULT, st.critRate, st.critDmg);
            }
          }
        }

        for (const e of wave) {
          if (e.hp <= 0) continue;
          e.hp = computeEnemyRegenHp(e, DT, activeAffixes);
          const berserk = getBerserkFactor(e, activeAffixes);
          e.attackAcc += DT * berserk.speedMult;
          if (e.attackAcc < e.attackInterval) continue;
          e.attackAcc -= e.attackInterval;
          e.attackCount += 1;
          const cadence = getEnemySkillCadence(e);
          const isSkill = e.attackCount % cadence === 0;
          const effSt = computeHeroStats(hero, equipped, warCryRem > 0, warLv, debuffs);
          const effAtk = e.atk * berserk.atkMult;
          const sealActive = isMegaBossSealActive ? isMegaBossSealActive(stage, e.tier, activeAffixes) : false;
          const taken = computeEnemyHitDamage({
            raw: effAtk * (isSkill ? ENEMY_SKILLS[e.id].multiplier : 1),
            isSkill,
            trait: e.trait,
            heroDef: effSt.def,
            heroMaxHp: effSt.maxHp,
            activeAffixes,
            sealActive,
          }) + computeBiteDamage(heroHp, getBiteShare(e, stage, isSkill), isSkill, 0);
          maxMitDmg = Math.max(maxMitDmg, taken);
          heroHp -= taken;
          minHpPct = Math.min(minHpPct, (Math.max(0, heroHp) / effSt.maxHp) * 100);
          if (heroHp <= 0) break;
          if (isSkill) {
            const castIdx = Math.max(0, Math.floor(e.attackCount / cadence) - 1);
            const inflicted = e.tier === 'normal' ? getMobSkillDebuffs(e.role) : getBossSkillDebuffs(e.id, castIdx);
            debuffs = applyHeroDebuffs(debuffs, inflicted, e.name, debuffDurationMult).next;
          }
        }
      }

      elapsed += t;
      stageMinHpPct = Math.min(stageMinHpPct, minHpPct);
      if (heroHp <= 0 || wave.some((e) => e.hp > 0)) {
        return { won: false, elapsed, minHpPct: 0, timedOut: heroHp > 0 };
      }
      for (const e of wave) {
        gold += e.goldReward;
        exp += e.expReward;
      }

      const bodySt = computeHeroStats(hero, EMPTY_EQUIPPED, false, warLv);
      checkpoint = {
        stage,
        trait: mainEnemy.trait ?? null,
        level,
        upgrades: { ...hero.upgrades },
        upCapPct:
          (UPGRADE_KEYS.reduce((acc, k) => acc + hero.upgrades[k], 0) /
            UPGRADE_KEYS.reduce((acc, k) => acc + getUpgradeMaxLevel(k, level), 0)) *
          100,
        aspd: baseSt.aspd,
        mitRatioPct: (computeMitigatedDamage(mainEnemy.atk, baseSt.def) / mainEnemy.atk) * 100,
        maxMitDmg,
        minHpPct,
        ttkSec: t,
        atkBodyShare: bodySt.atk / baseSt.atk,
        defBodyShare: bodySt.def / baseSt.def,
        hpBodyShare: bodySt.maxHp / baseSt.maxHp,
      };
      heroHp = Math.min(baseSt.maxHp, heroHp + baseSt.maxHp * getWaveHealShare(stage));
    }
    return { won: true, elapsed, minHpPct: stageMinHpPct, gold, exp, checkpoint };
  }

  /** Boss allocations a player might try: every split of the points in steps of 1/8 that respects the cap */
  function listAllocations(total, cap) {
    const spare = total - 3;
    const seen = new Set();
    const out = [];
    for (let a = 0; a <= 8; a++) {
      for (let h = 0; h <= 8 - a; h++) {
        const alloc = { atkLevel: 1, hpLevel: 1, defLevel: 1 };
        const want = [Math.round((spare * a) / 8), Math.round((spare * h) / 8)];
        alloc.atkLevel += Math.min(cap - 1, want[0]);
        alloc.hpLevel += Math.min(cap - 1, want[1]);
        let left = total - alloc.atkLevel - alloc.hpLevel - 1;
        for (const k of ['defLevel', 'hpLevel', 'atkLevel']) {
          const add = Math.min(left, cap - alloc[k]);
          alloc[k] += add;
          left -= add;
        }
        const id = MAIN_KEYS.map((k) => alloc[k]).join('/');
        if (left === 0 && !seen.has(id)) {
          seen.add(id);
          out.push(alloc);
        }
      }
    }
    return out;
  }

  /**
   * @param policy.keys      attributes this player buys
   * @param policy.gear      wears realistic gear and spends gold / skill points
   * @param policy.retry     farms and tries again after a defeat (otherwise the run ends there)
   * @param policy.twoBuilds uses the Boss build and re-allocates it after losing to a Boss
   */
  function runSim({ keys = UPGRADE_KEYS, gear = true, retry = false, twoBuilds = false, maxStage = CAMPAIGN_MAX_STAGE }) {
    let hero = syncHeroBuild(INITIAL_HERO, 1);
    let gold = 0;
    let stage = 1;
    let saving = false;
    let farmSec = 0;
    let feesPaid = 0;
    let resets = 0;
    const equipped = { ...EMPTY_EQUIPPED };
    const skills = {
      heavy_cleave: { level: 1 },
      whirlwind: { level: 1 },
      war_cry: { level: 1 },
    };
    const deaths = {};
    const checkpoints = {};
    const stageMinHp = {};

    const refreshGear = () => {
      const milestones = [1, 10, 25, 55, 105, 125, 155, 175, 205, 225, 255, 275];
      if (!milestones.includes(stage) && stage % 8 !== 0) return;
      for (const slot of Object.keys(equipped)) {
        const { gearStage, biome, rarity } = getRealisticGearSpec(stage, slot);
        const cand = createEquipmentItem(gearStage, biome, slot, rarity);
        if (!equipped[slot] || cand.powerScore > equipped[slot].powerScore * 1.05) equipped[slot] = cand;
      }
    };

    let bossShape = { atkLevel: 1, hpLevel: 1, defLevel: 1 };
    /** Keeps the Boss build's free points placed in proportion to what is already there */
    const placeBossPoints = () => {
      while (hero.builds.boss.free > 0) {
        const build = hero.builds.boss;
        const key = [...MAIN_KEYS]
          .filter((k) => build[k] < hero.level)
          .sort((a, b) => build[a] / bossShape[a] - build[b] / bossShape[b])[0];
        if (!key) break;
        hero = { ...hero, builds: placeFreePoints(hero, 'boss', key, 1).builds };
      }
    };
    const spend = () => {
      if (!gear) return;
      let bought = !saving;
      while (bought) {
        bought = false;
        const order = [...keys].sort((a, b) => hero.upgrades[a] - hero.upgrades[b]);
        for (const k of order) {
          if (MAIN_KEYS.includes(k)) {
            const res = buyMainLevels(hero, 'mob', k, 1, gold);
            if (res.count === 0) continue;
            gold -= res.totalCost;
            hero = syncHeroBuild({ ...hero, builds: res.builds }, 1);
          } else {
            const cost = getSecondaryUpgradeCost(k, hero.upgrades[k]);
            if (hero.upgrades[k] >= getUpgradeMaxLevel(k, hero.level) || gold < cost) continue;
            gold -= cost;
            hero = { ...hero, upgrades: { ...hero.upgrades, [k]: hero.upgrades[k] + 1 } };
          }
          bought = true;
          break;
        }
      }
      if (twoBuilds) placeBossPoints();
      let points =
        hero.level - 1 - Object.values(skills).reduce((acc, sk) => acc + sk.level - 1, 0);
      while (points > 0) {
        const open = Object.keys(skills)
          .filter(
            (id) =>
              hero.level >= SKILLS[id].unlockLevel && skills[id].level < getSkillMaxLevel(hero.level),
          )
          .sort((a, b) => skills[a].level - skills[b].level);
        if (open.length === 0) break;
        skills[open[0]].level += 1;
        points -= 1;
      }
    };

    const collect = (res) => {
      gold += res.gold;
      let { level, exp } = hero;
      exp += res.exp;
      while (exp >= getExpToNextLevel(level)) {
        exp -= getExpToNextLevel(level);
        level += 1;
      }
      const leveledUp = level > hero.level;
      hero = { ...hero, level, exp };
      return leveledUp;
    };

    /** Farms the closest beatable stage below until `enough()`; upgrades are bought along the way */
    const farmUntil = (enough) => {
      let farmStage = stage - 1;
      let res = null;
      for (let i = 0; i < MAX_FARM_LOOPS_PER_RETRY; i++) {
        if (!res) {
          res = fightStage(hero, farmStage, equipped, skills);
          while (!res.won && farmStage > 1) {
            farmStage -= 1;
            res = fightStage(hero, farmStage, equipped, skills);
          }
          if (!res.won) return false;
        }
        farmSec += res.elapsed + 0.55 * getStageWaveConfig(farmStage).wavesInStage;
        const leveledUp = collect(res);
        const before = getBuildTotal(hero.builds.mob) + hero.upgrades.critLevel + hero.upgrades.aspdLevel;
        spend();
        const after = getBuildTotal(hero.builds.mob) + hero.upgrades.critLevel + hero.upgrades.aspdLevel;
        if (enough(leveledUp)) return true;
        if (leveledUp || after !== before) res = null;
      }
      return true;
    };

    const reallocateForBoss = () => {
      const total = getBuildTotal(hero.builds.boss);
      let best = null;
      for (const alloc of listAllocations(total, hero.level)) {
        const trial = { ...hero, builds: { ...hero.builds, boss: { ...alloc, free: 0 } } };
        const res = fightStage(trial, stage, equipped, skills);
        if (res.won && (!best || res.minHpPct > best.minHpPct)) best = { alloc, minHpPct: res.minHpPct };
      }
      if (!best) return false;
      saving = true;
      if (gold < getResetFee(hero)) farmUntil(() => gold >= getResetFee(hero));
      saving = false;
      const fee = getResetFee(hero);
      if (gold < fee) return false;
      gold -= fee;
      feesPaid += fee;
      resets += 1;
      hero = { ...hero, builds: resetBuildPoints(hero, 'boss') };
      for (const k of MAIN_KEYS) {
        hero = { ...hero, builds: placeFreePoints(hero, 'boss', k, best.alloc[k] - 1).builds };
      }
      bossShape = best.alloc;
      return true;
    };

    while (stage <= maxStage) {
      if (gear) refreshGear();
      if (twoBuilds && stage === 20 && !hero.builds.bossEnabled) {
        hero = { ...hero, builds: { ...hero.builds, bossEnabled: true, bossSplit: true } };
      }
      spend();
      const res = fightStage(hero, stage, equipped, skills);
      if (res.won) {
        if (res.checkpoint && stage % 10 === 0) checkpoints[stage] = res.checkpoint;
        else stageMinHp[stage] = res.minHpPct;
        collect(res);
        stage += 1;
        continue;
      }
      deaths[stage] = (deaths[stage] ?? 0) + 1;
      if (!retry || deaths[stage] >= MAX_DEATHS_PER_STAGE) break;
      if (twoBuilds && stage % 10 === 0 && reallocateForBoss()) continue;
      if (!farmUntil((leveledUp) => leveledUp)) break;
    }

    return {
      cleared: stage > maxStage,
      diedAt: stage > maxStage ? null : stage,
      finalLevel: hero.level,
      finalHero: hero,
      deaths,
      totalDeaths: Object.values(deaths).reduce((a, b) => a + b, 0),
      bossDeaths: Object.entries(deaths).reduce((acc, [st, n]) => acc + (st % 10 === 0 ? n : 0), 0),
      farmMinutes: farmSec / 60,
      feesPaid,
      resets,
      checkpoints,
      stageMinHp,
    };
  }

  return { runSim, fightStage };
}
