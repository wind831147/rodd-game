import fs from 'node:fs';
import path from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { skillKit } from './skillKit.mjs';

/** V8.0 Phase 3 checks: pommel_tremor, execution_cleave, Lv.50 A/B masteries, VFX/SFX/icons & save compat */
export async function runV80P3Checks({ assert, server, source, setupHero, makeHero, g, useGameStore }) {
  const load = (file) => server.ssrLoadModule(`/src/modules/${file}`);
  const { SKILLS, SKILL_ORDER, getBulwarkReduction, getSkillMultiplier } = await load('skills/skillsData.ts');
  const { MASTERY_UNLOCK_LEVEL } = await load('skills/skillMasteries.ts');
  const { createEnemyWaveForStage } = await load('enemies/enemyData.ts');
  const { computeHeroStats } = await load('hero/heroData.ts');
  const { EnemyHpHud } = await load('health/EnemyHpHud.tsx');
  const { HeroPanel } = await load('hero/HeroPanel.tsx');
  const { SkillActionBar } = await load('skills/SkillActionBar.tsx');
  const { SkillCard } = await load('skills/SkillCard.tsx');

  const check = async (name, run) => {
    let result;
    try {
      result = await run();
    } catch (error) {
      result = `${error?.message} ${String(error?.stack).split('\n')[1]}`;
    }
    assert(result === true, `V8.0-P3: ${name}${result === true ? '' : ` (${String(result).slice(0, 400)})`}`);
  };

  const setupFight = (stage, level, slots, variants = {}, extra = {}) => {
    setupHero({ atkLevel: 20, hpLevel: 20, defLevel: 20 }, stage);
    const wave = createEnemyWaveForStage(stage, 0).map((e) => ({
      ...e,
      hp: 5_000_000,
      maxHp: 5_000_000,
      atk: 1,
      trait: null,
      attackAcc: e.attackInterval * 0.6,
    }));
    const hero = makeHero(level, { atkLevel: 20, hpLevel: 20, defLevel: 20, free: 0 });
    hero.hp = 50_000;
    useGameStore.setState({
      party: [hero],
      stage,
      maxStageReached: Math.max(stage, 100),
      combatPhase: 'fighting',
      showTitleScreen: false,
      offlineSummary: null,
      autoCastSkills: false,
      speed: 1,
      hitStopRemaining: 0,
      heroActionLockRemaining: 0,
      heroAttackAcc: -99,
      pendingSkillHits: [],
      pendingEnemyHits: [],
      enemies: wave,
      enemy: wave[0],
      ...skillKit({ level: 5, slots, learned: SKILL_ORDER, variants }),
      ...extra,
    });
  };

  // 1. pommel_tremor: Lv.45 unlock, 10s CD, AoE, normal 35%/Boss 25% pushback, 5s 25% slow
  await check('pommel_tremor (Lv.45, 10s CD, AoE, pushback & 5s 25% slow slows enemy cadence)', () => {
    const def = SKILLS.pommel_tremor;
    const valsOk =
      def.unlockLevel === 45 &&
      def.cooldown === 10 &&
      Math.abs(getSkillMultiplier('pommel_tremor', 1) - 1.8) < 0.001 &&
      Math.abs(getSkillMultiplier('pommel_tremor', 2) - 1.94) < 0.001;

    // Blocked at Lv.44
    setupFight(50, 44, ['pommel_tremor', null, null]);
    g().castSkill('pommel_tremor', true);
    const blocked44 = g().skills.pommel_tremor.cooldownRemaining === 0;

    // Works at Lv.45 on S50 (Boss + 2 escorts)
    setupFight(50, 45, ['pommel_tremor', null, null]);
    const beforeAcc = g().enemies.map((e) => e.attackAcc);
    const intervals = g().enemies.map((e) => e.attackInterval);
    g().castSkill('pommel_tremor', true);
    const cdSet = g().skills.pommel_tremor.cooldownRemaining === 10;
    // Step 0.25s (5 steps of 0.05s) so 0.22s delayed hit lands
    for (let i = 0; i < 5; i += 1) {
      useGameStore.setState({ heroAttackAcc: -99, hitStopRemaining: 0 });
      g().stepSimulation(0.05);
    }
    const after = g().enemies;
    const allHit = after.length === 3 && after.every((e) => e.hp < e.maxHp);
    const allSlowed = after.every((e) => (e.slowRemaining ?? 0) > 4.5 && e.slowRatio === 0.25);
    // Boss pushback 25%, escorts 35% (even after 0.25s tick, acc dropped significantly below beforeAcc)
    const bossPushed = after[0].attackAcc < beforeAcc[0] - intervals[0] * 0.1;
    const escortPushed = after[1].attackAcc < beforeAcc[1] - intervals[1] * 0.2;

    // Verify slow measurably reduces attackAcc gain over 1s
    const acc0 = after[0].attackAcc;
    useGameStore.setState((s) => ({
      enemies: s.enemies.map((e, i) => (i === 0 ? { ...e, attackAcc: 0, attackInterval: 10 } : e)),
    }));
    for (let i = 0; i < 20; i += 1) {
      useGameStore.setState({ heroAttackAcc: -99, hitStopRemaining: 0 });
      g().stepSimulation(0.05);
    }
    const slowGain = g().enemies[0].attackAcc; // expected ~0.75 instead of 1.0
    const slowWorks = slowGain > 0.7 && slowGain < 0.8 && Number.isFinite(acc0);

    return (
      (valsOk && blocked44 && cdSet && allHit && allSlowed && bossPushed && escortPushed && slowWorks) ||
      JSON.stringify({ valsOk, blocked44, cdSet, allHit, allSlowed, bossPushed, escortPushed, slowGain })
    );
  });

  // 2. execution_cleave: Lv.60 unlock, 8s CD, Boss priority, <=50% HP triggers 1.65x execute
  await check('execution_cleave (Lv.60, 8s CD, Boss priority, <=50% HP triggers 1.65x execute)', () => {
    const def = SKILLS.execution_cleave;
    const valsOk =
      def.unlockLevel === 60 &&
      def.cooldown === 8 &&
      Math.abs(getSkillMultiplier('execution_cleave', 1) - 3.2) < 0.001 &&
      Math.abs(getSkillMultiplier('execution_cleave', 2) - 3.44) < 0.001;

    const realRandom = Math.random;
    Math.random = () => 0.99; // disable crit for deterministic damage comparison
    try {
      const castAtHpRatio = (hpRatio) => {
        setupFight(50, 60, ['execution_cleave', null, null], {}, { focusBoss: false });
        useGameStore.setState((s) => ({
          enemies: s.enemies.map((e, i) =>
            i === 0 ? { ...e, hp: Math.round(e.maxHp * hpRatio), trait: null } : e,
          ),
        }));
        const beforeBossHp = g().enemies[0].hp;
        const beforeEscortHp = g().enemies[1].hp;
        g().castSkill('execution_cleave', true);
        for (let i = 0; i < 6; i += 1) {
          useGameStore.setState({ heroAttackAcc: -99, hitStopRemaining: 0 });
          g().stepSimulation(0.05);
        }
        return {
          bossDmg: beforeBossHp - g().enemies[0].hp,
          escortUntouched: g().enemies[1].hp === beforeEscortHp,
          hasExecLog: g().logs.some((l) => l.message.includes('⚡ 處決命中')),
        };
      };
      const high = castAtHpRatio(0.8);
      const low = castAtHpRatio(0.45);
      const ratio = low.bossDmg / Math.max(1, high.bossDmg);
      return (
        (valsOk &&
          high.escortUntouched &&
          low.escortUntouched &&
          !high.hasExecLog &&
          low.hasExecLog &&
          Math.abs(ratio - 1.65) < 0.02) ||
        JSON.stringify({ valsOk, high, low, ratio })
      );
    } finally {
      Math.random = realRandom;
    }
  });

  // 3. Lv.50 Mastery switching & build isolation + all 7 B-variants effective
  await check('Lv.50 mastery locked below 50, independent per mob/boss build, and all 7 B-variants apply real math', () => {
    setupFight(29, 49, ['heavy_cleave', 'whirlwind', 'war_cry']);
    g().setSkillVariant('heavy_cleave', 'b', 'mob');
    const locked49 = MASTERY_UNLOCK_LEVEL === 50 && g().skillSets.mob.variants.heavy_cleave === 'a';

    setupFight(29, 50, ['heavy_cleave', 'whirlwind', 'war_cry']);
    g().setSkillVariant('heavy_cleave', 'b', 'boss');
    const splitOk =
      g().skillSets.boss.variants.heavy_cleave === 'b' && g().skillSets.mob.variants.heavy_cleave === 'a';

    const realRandom = Math.random;
    Math.random = () => 0.99;
    try {
      // heavy_cleave B: single target +22%, no splash
      const runCleave = (v) => {
        setupFight(55, 60, ['heavy_cleave', null, null], { heavy_cleave: v });
        g().castSkill('heavy_cleave', true);
        for (let i = 0; i < 6; i += 1) {
          useGameStore.setState({ heroAttackAcc: -99, hitStopRemaining: 0 });
          g().stepSimulation(0.05);
        }
        return {
          dmg0: g().enemies[0].maxHp - g().enemies[0].hp,
          hitCount: g().enemies.filter((e) => e.hp < e.maxHp).length,
        };
      };
      const hcA = runCleave('a');
      const hcB = runCleave('b');
      const hcOk = hcA.hitCount === 3 && hcB.hitCount === 1 && Math.abs(hcB.dmg0 / hcA.dmg0 - 1.22) < 0.02;

      // whirlwind B: single target +18%
      const runWhirl = (v) => {
        setupFight(55, 60, ['whirlwind', null, null], { whirlwind: v });
        g().castSkill('whirlwind', true);
        return {
          dmg0: g().enemies[0].maxHp - g().enemies[0].hp,
          hitCount: g().enemies.filter((e) => e.hp < e.maxHp).length,
        };
      };
      const wwA = runWhirl('a');
      const wwB = runWhirl('b');
      // 3 targets A has 0.6x split, B is single target 1.18x => ratio ~1.18 / 0.6 = 1.9667
      const wwOk = wwA.hitCount === 3 && wwB.hitCount === 1 && Math.abs(wwB.dmg0 / wwA.dmg0 - 1.18 / 0.6) < 0.03;

      // war_cry B: 11s duration & 0.85x atk bonus
      setupFight(55, 60, ['war_cry', null, null], { war_cry: 'b' });
      g().castSkill('war_cry', true);
      const wcDurOk = g().warCryRemaining === 11;
      const baseAtk = computeHeroStats(g().party[0], g().equipped, false).atk;
      const wcA = computeHeroStats(g().party[0], g().equipped, true, 5, [], 'a').atk - baseAtk;
      const wcB = computeHeroStats(g().party[0], g().equipped, true, 5, [], 'b').atk - baseAtk;
      const wcScaleOk = Math.abs(wcB / Math.max(1, wcA) - 0.85) < 0.03;

      // iron_bulwark B: -10% reduction + 12% heal on cast
      setupFight(55, 60, ['iron_bulwark', null, null], { iron_bulwark: 'b' });
      const maxHp = g().getHeroStats().maxHp;
      const lowHp = Math.round(maxHp * 0.5);
      useGameStore.setState((s) => ({ party: [{ ...s.party[0], hp: lowHp }] }));
      g().castSkill('iron_bulwark', true);
      const ibHealOk = Math.abs(g().party[0].hp - (lowHp + Math.round(maxHp * 0.12))) <= 2;
      const ibRedOk = Math.abs(getBulwarkReduction(10, 'a') - getBulwarkReduction(10, 'b') - 0.1) < 0.001;

      // sunder_thrust B: 4s sunder + 1.25x dmg
      const runSunder = (v) => {
        setupFight(60, 60, ['sunder_thrust', null, null], { sunder_thrust: v });
        g().castSkill('sunder_thrust', true);
        for (let i = 0; i < 5; i += 1) {
          useGameStore.setState({ heroAttackAcc: -99, hitStopRemaining: 0 });
          g().stepSimulation(0.05);
        }
        return { dmg: g().enemies[0].maxHp - g().enemies[0].hp, dur: g().enemies[0].sunderRemaining ?? 0 };
      };
      const stA = runSunder('a');
      const stB = runSunder('b');
      const stOk = stA.dur > 5.5 && stB.dur > 3.5 && stB.dur <= 4.0 && Math.abs(stB.dmg / stA.dmg - 1.25) < 0.02;

      // pommel_tremor B: 7s slow 32%
      setupFight(55, 60, ['pommel_tremor', null, null], { pommel_tremor: 'b' });
      g().castSkill('pommel_tremor', true);
      for (let i = 0; i < 5; i += 1) {
        useGameStore.setState({ heroAttackAcc: -99, hitStopRemaining: 0 });
        g().stepSimulation(0.05);
      }
      const ptBOk = (g().enemies[0].slowRemaining ?? 0) > 6.5 && g().enemies[0].slowRatio === 0.32;

      // execution_cleave B: <=55% triggers 1.45x + 8% heal on cast
      setupFight(50, 60, ['execution_cleave', null, null], { execution_cleave: 'b' });
      const exMaxHp = g().getHeroStats().maxHp;
      const exStartHp = Math.round(exMaxHp * 0.5);
      useGameStore.setState((s) => ({
        party: [{ ...s.party[0], hp: exStartHp }],
        enemies: s.enemies.map((e, i) => (i === 0 ? { ...e, hp: Math.round(e.maxHp * 0.53), trait: null } : e)),
      }));
      g().castSkill('execution_cleave', true);
      const exHealed = Math.abs(g().party[0].hp - (exStartHp + Math.round(exMaxHp * 0.08))) <= 2;
      for (let i = 0; i < 6; i += 1) {
        useGameStore.setState({ heroAttackAcc: -99, hitStopRemaining: 0 });
        g().stepSimulation(0.05);
      }
      const exBExec = g().logs.some((l) => l.message.includes('⚡ 處決命中'));

      return (
        (locked49 && splitOk && hcOk && wwOk && wcDurOk && wcScaleOk && ibHealOk && ibRedOk && stOk && ptBOk && exHealed && exBExec) ||
        JSON.stringify({ locked49, splitOk, hcOk, wwOk, wcDurOk, wcScaleOk, ibHealOk, ibRedOk, stOk, ptBOk, exHealed, exBExec })
      );
    } finally {
      Math.random = realRandom;
    }
  });

  // 4. Assets, VFX, Pose, Audio & useFrame zero-allocation checks
  await check('New icons (<80KB), audio SFX, 3D VFX, Hero poses wired with zero new THREE/setState in useFrame', () => {
    const newIds = ['pommel_tremor', 'execution_cleave'];
    const iconsOk = newIds.every((id) => {
      const p = path.resolve(`public/icons/skills/${id}.jpg`);
      return fs.existsSync(p) && fs.statSync(p).size < 80_000 && SKILLS[id].icon === `./icons/skills/${id}.jpg`;
    });
    const audioIdx = source('modules/audio/index.ts');
    const vfxRouter = source('modules/combat/ImpactVfx3D.tsx');
    const poseSrc = source('modules/hero/heroCombatPose.ts');
    const lateVfx = source('modules/skills/LateSkillVfx.tsx');
    const afterExport = lateVfx.slice(lateVfx.indexOf('export function'));
    const cleanVfx = !/setState|useState/.test(lateVfx) && !afterExport.includes('new THREE');
    return (
      (iconsOk &&
        audioIdx.includes("'skill_tremor'") &&
        audioIdx.includes("'skill_execution'") &&
        vfxRouter.includes('<PommelTremorVfx') &&
        vfxRouter.includes('<ExecutionCleaveVfx') &&
        poseSrc.includes("'pommel_tremor'") &&
        poseSrc.includes("'execution_cleave'") &&
        cleanVfx) ||
      JSON.stringify({ iconsOk, cleanVfx })
    );
  });

  // 5. Legacy 5-skill save without variants migrates cleanly
  await check('Legacy 5-skill save without variants migrates cleanly via importSaveCode', () => {
    const old5 = ['heavy_cleave', 'whirlwind', 'war_cry', 'iron_bulwark', 'sunder_thrust'];
    const legacyHero = makeHero(65, { atkLevel: 30, hpLevel: 30, defLevel: 30, free: 0 });
    const legacyPayload = {
      stage: 90,
      maxStageReached: 90,
      campaignCap: 300,
      party: [legacyHero],
      skills: Object.fromEntries(old5.map((id) => [id, { id, level: 4, cooldownRemaining: 0 }])),
      learnedSkills: old5,
      equippedSkillSlots: ['heavy_cleave', 'whirlwind', 'war_cry'],
      skillSets: {
        mob: { slots: ['heavy_cleave', 'whirlwind', 'war_cry'], levels: Object.fromEntries(old5.map((id) => [id, 4])) },
        boss: { slots: ['war_cry', 'iron_bulwark', 'sunder_thrust'], levels: Object.fromEntries(old5.map((id) => [id, 4])) },
      },
      gold: 12345,
      materials: 50,
    };
    const code = btoa(unescape(encodeURIComponent(JSON.stringify(legacyPayload))));
    const ok = g().importSaveCode(code);
    const s = g();
    const has7 = SKILL_ORDER.every((id) => s.skills[id] && s.skillSets.mob.variants[id] === 'a' && s.skillSets.boss.variants[id] === 'a');
    return (ok && has7 && s.skillSets.mob.levels.pommel_tremor === 1 && s.skillSets.boss.levels.execution_cleave === 1) || JSON.stringify({ ok, has7 });
  });

  // 6. SSR checks: EnemyHpHud shows 緩速 tag & SkillCard shows Lv.50 mastery UI
  await check('EnemyHpHud renders 緩速 tag inside HP bar & SkillCard renders Lv.50 mastery selector', () => {
    setupFight(50, 49, ['heavy_cleave', 'pommel_tremor', null]);
    Object.assign(useGameStore.getInitialState(), g(), {
      enemies: g().enemies.map((e) => ({ ...e, slowRemaining: 4.3, slowRatio: 0.25 })),
    });
    const hudHtml = renderToStaticMarkup(createElement(EnemyHpHud));
    const card49Html = renderToStaticMarkup(
      createElement(SkillCard, {
        id: 'heavy_cleave',
        buildId: 'mob',
        isPicked: false,
        isGuided: false,
        onPick: () => {},
        onLearned: () => {},
      }),
    );
    setupFight(50, 50, ['heavy_cleave', 'pommel_tremor', null]);
    Object.assign(useGameStore.getInitialState(), g());
    const card50Html = renderToStaticMarkup(
      createElement(SkillCard, {
        id: 'heavy_cleave',
        buildId: 'mob',
        isPicked: false,
        isGuided: false,
        onPick: () => {},
        onLearned: () => {},
      }),
    );
    return (
      (hudHtml.includes('緩速 4.3s') &&
        card49Html.includes('Lv.50 解鎖專精分支') &&
        card50Html.includes('寬域順劈') &&
        card50Html.includes('重刃破勢')) ||
      JSON.stringify({
        hudHasSlow: hudHtml.includes('緩速 4.3s'),
        card49Locked: card49Html.includes('Lv.50 解鎖專精分支'),
        card50HasAB: card50Html.includes('寬域順劈') && card50Html.includes('重刃破勢'),
      })
    );
  });

  // 7. Round 1 review fixes: HeroPanel war_cry B display, rebuildForTrait preserves variants, SkillActionBar tooltip
  await check('HeroPanel war_cry B ratio, rebuildForTrait preserves variants, and SkillActionBar tooltip reflects mastery', () => {
    // HeroPanel: Lv.60 war_cry Lv.31 -> A is +75% (x1.8), B is +63.75% (x1.6)
    setupFight(55, 60, ['war_cry', 'heavy_cleave', null], { war_cry: 'b' }, { warCryRemaining: 9 });
    useGameStore.setState((s) => ({
      skills: { ...s.skills, war_cry: { ...s.skills.war_cry, level: 31 } },
      skillSets: {
        ...s.skillSets,
        mob: { ...s.skillSets.mob, levels: { ...s.skillSets.mob.levels, war_cry: 31 } },
        boss: { ...s.skillSets.boss, levels: { ...s.skillSets.boss.levels, war_cry: 31 } },
      },
    }));
    const sNow = g();
    const baseStats = computeHeroStats(sNow.party[0], sNow.equipped, false, 31, [], 'b');
    const shoutB = computeHeroStats(sNow.party[0], sNow.equipped, true, 31, [], 'b');
    const shoutA = computeHeroStats(sNow.party[0], sNow.equipped, true, 31, [], 'a');
    const wantRatioB = (shoutB.atk / baseStats.atk).toFixed(1);
    const ratioA = (shoutA.atk / baseStats.atk).toFixed(1);
    Object.assign(useGameStore.getInitialState(), g());
    const heroHtml = renderToStaticMarkup(createElement(HeroPanel));
    const barHtml = renderToStaticMarkup(createElement(SkillActionBar));
    const heroPanelOk = wantRatioB !== ratioA && heroHtml.includes(`攻擊 ×${wantRatioB}`);
    const barTooltipOk = barHtml.includes('11 秒內攻擊力');

    // rebuildForTrait preserves custom variants on Boss build
    setupFight(29, 60, ['heavy_cleave', 'whirlwind', 'war_cry'], { war_cry: 'b', iron_bulwark: 'b' }, { gold: 1e9 });
    g().rebuildForTrait('boss', 'armor');
    const variantsKept =
      g().skillSets.boss.variants.war_cry === 'b' && g().skillSets.boss.variants.iron_bulwark === 'b';

    return (
      (heroPanelOk && barTooltipOk && variantsKept) ||
      JSON.stringify({ wantRatioB, ratioA, heroPanelOk, barTooltipOk, variantsKept })
    );
  });
}
