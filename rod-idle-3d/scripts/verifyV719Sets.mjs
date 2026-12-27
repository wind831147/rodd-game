import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { skillKit } from './skillKit.mjs';
import { runV721Checks } from './verifyV721.mjs';
import { runV722Checks } from './verifyV722.mjs';
import { runV723Checks } from './verifyV723.mjs';
import { runV720Checks } from './verifyV720.mjs';
import { runV719ReviewChecks } from './verifyV719Review.mjs';

/** V7.19: skill slots and levels per build, saves, the next Boss card, defeat advice and the learn guide */
export async function runV719SkillSetChecks({
  check, load, ALL, EVEN, TRAIT_META, source, storage, setupHero, makeHero, g, useGameStore,
}) {
  const sets = await load('skills/skillSets.ts');
  const { getSkillCapForId, getUnlockedSkills } = await load('skills/skillsData.ts');
  const { getAppliedBuildId, getBuildStage } = await load('hero/heroBuilds.ts');
  const report = await load('combat/defeatReport.ts');
  const { encodeSavePayload } = await load('save/saveData.ts');
  const { buildSaveCode } = await load('save/saveBackup.ts');
  const { rehydrateGameState } = await load('save/loadState.ts');
  const OLD = ALL.slice(0, 3);
  const TRAITS = ['armor', 'flurry', 'crush', 'regen'];

  /** What must always hold, whatever the player did */
  const findProblem = () => {
    const s = g();
    const { level, builds } = s.party[0];
    const total = level - 1;
    for (const id of ['mob', 'boss']) {
      const { slots, levels } = s.skillSets[id];
      const spent = ALL.reduce((sum, skill) => sum + levels[skill] - 1, 0);
      const free = sets.getFreeSkillPoints(s.skillSets[id], level);
      if (spent + free !== total || spent > total) return `${id} points ${spent}+${free} of ${total}`;
      if (ALL.some((skill) => !Number.isInteger(levels[skill]) || levels[skill] < 1 || levels[skill] > getSkillCapForId(skill, level))) return `${id} levels ${JSON.stringify(levels)}`;
      const used = slots.filter(Boolean);
      if (slots.length !== 3 || new Set(used).size !== used.length || used.some((x) => !s.learnedSkills.includes(x))) return `${id} slots ${slots}`;
    }
    if (!builds.bossSplit && JSON.stringify(s.skillSets.mob) !== JSON.stringify(s.skillSets.boss)) return 'sets differ before the split';
    const applied = s.skillSets[getAppliedBuildId(builds, getBuildStage(s))];
    if (applied.slots.join() !== s.equippedSkillSlots.join()) return `applied slots ${s.equippedSkillSlots} at #${s.stage}`;
    if (ALL.some((id) => s.skills[id].level !== applied.levels[id])) return `applied levels at #${s.stage}`;
    return null;
  };

  await check('Skill points are never made or lost: 40 random runs of learn, level, slot, reset, builds, travel, export, import and reload', () => {
    let seed = 11;
    const rand = (n) => { seed = (seed * 48271) % 2147483647; return seed % n; };
    const pick = (list) => list[rand(list.length)];
    const side = () => pick([undefined, 'mob', 'boss']);
    const actions = {
      learn: () => g().learnSkill(pick(ALL)),
      upgrade: () => g().upgradeSkillBulk(pick(ALL), pick([1, 5, 99, 0.5, -3, NaN]), side()),
      equip: () => g().equipSkillToSlot(pick(ALL), pick([0, 1, 2, 3, -1]), side()),
      unequip: () => g().unequipSkillSlot(rand(4), side()),
      swap: () => g().swapSkillSlots(rand(4), rand(3), side()),
      reset: () => rand(3) === 0 && g().resetSkills(side()),
      toggle: () => g().setBossBuildEnabled(rand(2) === 0),
      rebuild: () => g().rebuildForTrait(pick(['mob', 'boss']), pick(TRAITS)),
      resetBuild: () => g().resetBuild(pick(['mob', 'boss'])),
      travel: () => g().selectFarmMapStage(1 + rand(60)),
      retryBoss: () => g().retryBoss(),
      fall: () => useGameStore.setState((s) => ({ combatPhase: 'defeated', party: [{ ...s.party[0], hp: 0 }] })),
      retry: () => g().retryCurrentStage(),
      fight: () => { for (let i = 0; i < 30; i += 1) g().stepSimulation(0.05); },
      levelUp: () => useGameStore.setState((s) => ({ party: [{ ...s.party[0], level: Math.min(90, s.party[0].level + rand(6)) }] })),
      transfer: () => g().importSaveCode(g().exportSaveCode()),
      reload: () => {
        const state = { ...g(), ...JSON.parse(storage.get('rod-idle-3d-save-v2')).state };
        rehydrateGameState(state);
        useGameStore.setState(state);
      },
    };
    for (let run = 0; run < 40; run += 1) {
      g().resetNewGame();
      useGameStore.setState((s) => ({ showTitleScreen: false, gold: 1e9, maxStageReached: 60, party: [{ ...s.party[0], level: 1 + rand(60) }] }));
      const trail = [];
      for (let i = 0; i < 90; i += 1) {
        const name = pick(Object.keys(actions));
        trail.push(name);
        actions[name]();
        useGameStore.setState({ showTitleScreen: false, offlineSummary: null });
        const problem = findProblem();
        if (problem) return `run ${run}: ${problem} after ${trail.slice(-4).join(' > ')}`;
      }
    }
    return true;
  });

  const splitHero = (stage, extra = {}) => {
    setupHero(EVEN, stage);
    const hero = makeHero(40, { atkLevel: 13, hpLevel: 13, defLevel: 12, free: 0 });
    useGameStore.setState({ party: [hero], gold: 1e9, combatPhase: 'fighting', pendingStage: null, stage, maxStageReached: 60, isFarmingFallback: false, ...skillKit({ level: 14 }), ...extra });
  };

  await check('Each build has its own slots, levels and points; the Boss set goes on when leaving for a Boss and off after it', () => {
    splitHero(29);
    g().learnSkill('sunder_thrust');
    g().resetSkills('boss');
    g().equipSkillToSlot('sunder_thrust', 0, 'boss');
    g().upgradeSkillBulk('sunder_thrust', 10, 'boss');
    const isApart = g().equippedSkillSlots.join() === OLD.join() && g().skills.sunder_thrust.level === 1 &&
      g().getAvailableSkillPoints('boss') === 29 && g().getAvailableSkillPoints('mob') === 0 && g().getAvailableSkillPoints() === 0;
    useGameStore.setState((s) => ({ skills: { ...s.skills, whirlwind: { ...s.skills.whirlwind, cooldownRemaining: 7 } } }));
    // The last wave falls and the hero walks to the Boss
    useGameStore.setState((s) => ({ killsInStage: s.wavesInStage - 1, autoCastSkills: false, enemies: s.enemies.map((e, i) => ({ ...e, hp: i === 0 ? 1 : 0, def: 0 })), heroAttackAcc: 99, hitStopRemaining: 0 }));
    for (let i = 0; i < 20 && g().combatPhase === 'fighting'; i += 1) g().stepSimulation(0.05);
    const walking = g().combatPhase !== 'fighting' && g().equippedSkillSlots[0] === 'sunder_thrust' && g().skills.sunder_thrust.level === 11;
    const keepsCooldown = g().skills.whirlwind.cooldownRemaining > 5;
    for (let i = 0; i < 80 && g().combatPhase !== 'fighting'; i += 1) g().stepSimulation(0.05);
    const atBoss = g().stage === 30 && g().equippedSkillSlots[0] === 'sunder_thrust';
    g().selectFarmMapStage(28);
    const back = g().equippedSkillSlots.join() === OLD.join() && g().skills.sunder_thrust.level === 1;
    g().setBossBuildEnabled(false);
    g().selectFarmMapStage(30);
    const off = g().equippedSkillSlots.join() === OLD.join() && g().skillSets.boss.slots[0] === 'sunder_thrust';
    return (isApart && walking && keepsCooldown && atBoss && back && off) || [isApart, walking, keepsCooldown, atBoss, back, off].join();
  });

  await check('Until the Boss build is first used both sets are the same one, then the Boss set starts as a copy', () => {
    splitHero(12);
    useGameStore.setState((s) => ({ party: [{ ...s.party[0], builds: { ...s.party[0].builds, bossEnabled: false, bossSplit: false } }] }));
    g().unequipSkillSlot(2);
    const same = JSON.stringify(g().skillSets.mob) === JSON.stringify(g().skillSets.boss);
    const refused = g().upgradeSkillBulk('heavy_cleave', 1, 'boss');
    g().setBossBuildEnabled(true);
    g().equipSkillToSlot('war_cry', 2, 'boss');
    return (same && refused === 0 && g().skillSets.mob.slots[2] === null && g().skillSets.boss.slots[2] === 'war_cry') || [same, refused, JSON.stringify(g().skillSets)].join();
  });

  /** A save as V7.12-V7.18 wrote it: three skills and no sets */
  const oldSave = (level, stage, extra = {}) => {
    const hero = makeHero(level, { atkLevel: 4, hpLevel: 4, defLevel: 4, free: 0 });
    const { skillSets: _, ...kit } = skillKit({ level: 3 });
    const skills = Object.fromEntries(OLD.map((id) => [id, kit.skills[id]]));
    const { maxHp } = g().getHeroStats();
    return { version: 7, savedAt: Date.now(), ...kit, skills, stage, maxStageReached: stage, gold: 5, materials: 0, party: [{ ...hero, hp: maxHp }], equipped: { weapon: null, armor: null, accessory: null }, inventory: [], killsInStage: 0, ...extra };
  };
  const loadAs = {
    // The real start of the page: what the browser stored, through persist's own merge
    start: async (save) => {
      storage.set('rod-idle-3d-save-v2', JSON.stringify({ state: { ...save, lastSavedAt: Date.now() }, version: 0 }));
      await useGameStore.persist.rehydrate();
      return true;
    },
    import: (save) => g().importSaveCode(encodeSavePayload(save)),
    reload: (save) => {
      const state = { ...useGameStore.getInitialState(), ...g(), skillSets: undefined, isFarmingFallback: undefined, retreatMemory: undefined, retreatNote: undefined, ...save, lastSavedAt: Date.now() };
      rehydrateGameState(state);
      useGameStore.setState(state);
      return true;
    },
  };
  const fightOn = () => {
    useGameStore.setState({ showTitleScreen: false, offlineSummary: null, speed: 1 });
    for (let i = 0; i < 1200; i += 1) {
      if (g().combatPhase === 'defeated') g().retryCurrentStage();
      g().stepSimulation(0.05);
    }
    return Number.isFinite(g().party[0].hp) && findProblem() === null;
  };

  await check('Old saves (Lv.10, 30, 75) keep their levels and slots, get all five skills and start both builds with the same set', async () => {
    const errors = [];
    for (const [way, run] of Object.entries(loadAs)) for (const [level, stage] of [[10, 9], [30, 40], [75, 150]]) {
      g().resetNewGame();
      const ok = await run(oldSave(level, stage));
      const usable = OLD.map((id) => (getUnlockedSkills(level).includes(id) ? id : null));
      const { mob, boss } = g().skillSets;
      const levels = OLD.every((id) => mob.levels[id] === (usable.includes(id) ? 3 : 1));
      if (!ok || mob.slots.join() !== usable.join() || !levels || JSON.stringify(mob) !== JSON.stringify(boss) ||
        Object.keys(g().skills).join() !== ALL.join() || findProblem()) errors.push(`${way} Lv.${level}: ${findProblem()} ${JSON.stringify(mob)}`);
      if (!fightOn()) errors.push(`${way} Lv.${level} fight`);
    }
    return errors.length === 0 || errors.join('; ');
  });

  await check('Damaged skill data opens with safe values and can fight on', async () => {
    const cases = {
      null: { skills: null },
      missing: { skills: { heavy_cleave: { id: 'heavy_cleave', level: 3, cooldownRemaining: 0 } } },
      nan: { skills: { heavy_cleave: { level: NaN, cooldownRemaining: NaN }, whirlwind: { level: -5 }, war_cry: { level: 9999, cooldownRemaining: 1e9 } } },
      slots: { equippedSkillSlots: ['heavy_cleave', 'heavy_cleave', 'fireball', 'war_cry'], learnedSkills: 'x' },
      sets: { skillSets: { mob: 5, boss: { slots: 'x', levels: { heavy_cleave: '9', whirlwind: 2.7, war_cry: 999 } } } },
      tooMany: { skills: Object.fromEntries(OLD.map((id) => [id, { id, level: 999, cooldownRemaining: 0 }])) },
      setNull: { skillSets: { mob: null, boss: { slots: [1, null, 'sunder_thrust'], levels: null } } },
      wrong: { skills: 'x', equippedSkillSlots: 7, learnedSkills: [null, 'nope'], skillSets: [] },
    };
    const errors = [];
    for (const [way, run] of Object.entries(loadAs)) for (const [name, damage] of Object.entries(cases)) {
      g().resetNewGame();
      try {
        await run(oldSave(40, 30, damage));
        if (findProblem() || !fightOn()) errors.push(`${way} ${name}: ${findProblem()}`);
        if (ALL.some((id) => !(g().skills[id].cooldownRemaining >= 0 && g().skills[id].cooldownRemaining <= 16))) errors.push(`${way} ${name} cooldown`);
      } catch (error) { errors.push(`${way} ${name}: ${error.message}`); }
    }
    return errors.length === 0 || errors.join('; ');
  });

  await check('Both sets are in the browser save, save code and backup; a new game has five skills and empty sets; buffs are never saved', () => {
    splitHero(29);
    g().rebuildForTrait('boss', 'armor');
    useGameStore.setState({ bulwarkRemaining: 5, warCryRemaining: 5 });
    const want = JSON.stringify(g().skillSets);
    const saved = JSON.parse(storage.get('rod-idle-3d-save-v2')).state;
    const code = g().exportSaveCode();
    const backup = buildSaveCode(g());
    const readBack = [code, backup].map((text) => { g().resetNewGame(); g().importSaveCode(text); return JSON.stringify(g().skillSets) === want && g().bulwarkRemaining === 0 && g().warCryRemaining === 0; });
    g().resetNewGame();
    const isFresh = Object.keys(g().skills).join() === ALL.join() && g().learnedSkills.length === 0 &&
      ['mob', 'boss'].every((id) => g().skillSets[id].slots.every((x) => x === null) && ALL.every((x) => g().skillSets[id].levels[x] === 1));
    return (JSON.stringify(saved.skillSets) === want && !('bulwarkRemaining' in saved) && readBack.every(Boolean) && isFresh) ||
      [JSON.stringify(saved.skillSets) === want, 'bulwarkRemaining' in saved, ...readBack, isFresh].join();
  });

  await check('Loading on a Boss stage puts the Boss set on', async () => {
    const got = [];
    for (const run of Object.values(loadAs)) {
      splitHero(29);
      g().rebuildForTrait('boss', 'armor');
      const { skillSets, learnedSkills } = g();
      g().resetNewGame();
      await run(oldSave(40, 30, { skillSets, learnedSkills }));
      got.push(g().equippedSkillSlots.join() === 'war_cry,iron_bulwark,sunder_thrust' && g().skillSets.mob.slots.join() === OLD.join());
    }
    return got.every(Boolean) || got.join();
  });

  await check('A save from the defeat screen starts the fight again with full HP: no second defeat, ready skills only at a Boss', async () => {
    const cooling = Object.fromEntries(OLD.map((id) => [id, { id, level: 3, cooldownRemaining: 5 }]));
    const errors = [];
    for (const [way, run] of Object.entries(loadAs)) for (const stage of [29, 30]) for (const hp of [0, -5, null]) {
      g().resetNewGame();
      // Two waves were beaten: the lost fight starts over from the first one
      const save = oldSave(40, stage, { skills: cooling, killsInStage: 2 });
      save.party = [{ ...save.party[0], hp }];
      await run(save);
      const isFull = g().party[0].hp === g().getHeroStats().maxHp;
      const cooldown = g().skills.heavy_cleave.cooldownRemaining;
      useGameStore.setState({ showTitleScreen: false, offlineSummary: null });
      g().stepSimulation(0.05);
      if (!isFull || g().killsInStage !== 0 || g().combatPhase !== 'fighting' || g().defeatReport || cooldown !== (stage === 30 ? 0 : 5)) errors.push(`${way} #${stage} ${hp}: ${[isFull, g().combatPhase, g().killsInStage, cooldown]}`);
    }
    return errors.length === 0 || errors.join('; ');
  });

  await check('One press by trait changes skills for free, learns what it needs, and only does what the preview showed', () => {
    const errors = [];
    const want = { armor: 'war_cry,iron_bulwark,sunder_thrust', flurry: OLD.join(), crush: 'heavy_cleave,war_cry,iron_bulwark', regen: 'whirlwind,iron_bulwark,sunder_thrust' };
    for (const trait of TRAITS) {
      splitHero(29);
      const fullPreview = g().rebuildForTrait('boss', trait);
      const set = g().skillSets.boss;
      if (set.slots.join() !== want[trait]) errors.push(`${trait} ${set.slots}`);
      if (fullPreview.skills && JSON.stringify(fullPreview.skills) !== JSON.stringify(set)) errors.push(`${trait} preview`);
      if (sets.getFreeSkillPoints(set, 40) !== 0) errors.push(`${trait} points left`);
      if (g().skillSets.mob.slots.join() !== OLD.join()) errors.push(`${trait} touched the mob set`);
      // Only the skills are wrong now: free, and no point moves
      useGameStore.setState((s) => ({ skillSets: { ...s.skillSets, boss: { ...set, slots: [null, null, null] } } }));
      const before = JSON.stringify([g().gold, g().party[0].builds]);
      const second = g().rebuildForTrait('boss', trait);
      if (!second?.skills || second.fee !== 0 || second.isResetting || JSON.stringify([g().gold, g().party[0].builds]) !== before) errors.push(`${trait} skills only`);
      if (g().rebuildForTrait('boss', trait) !== null) errors.push(`${trait} twice`);
    }
    // Too poor for the points: the skills still change, and nothing is paid
    splitHero(29, { gold: 1 });
    const poor = g().rebuildForTrait('boss', 'armor');
    if (!poor?.skills || poor.isResetting || g().gold !== 1) errors.push('poor');
    const low = [10, 25, 26, 30].map((level) => sets.recommendSkills('armor', level).join('+')).join(' ');
    if (low !== 'heavy_cleave war_cry+heavy_cleave+whirlwind war_cry+iron_bulwark+heavy_cleave war_cry+iron_bulwark+heavy_cleave') errors.push(low);
    return errors.length === 0 || errors.join('; ');
  });

  const defeatAt = (stage, trait) => ({ stage, trait });
  await check('Defeat advice: new skills first, then the missing key skill, then the old order; never a skill hint that changes nothing', () => {
    const advise = (trait, extra, stage = 60) => {
      splitHero(stage, { combatPhase: 'defeated', learnedSkills: ALL, gold: 0, materials: 0, inventory: [], ...extra });
      return report.getDefeatSuggestions(defeatAt(stage, trait), { ...g(), hero: g().party[0] }).map((x) => `${x.id}:${x.action}`).join(' ');
    };
    const carry = (trait) => { const set = sets.createTraitSkillSet(trait, 40); return { skillSets: { mob: set, boss: set } }; };
    const suited = (trait) => ({ party: [{ ...makeHero(40, trait === 'flurry' ? { atkLevel: 14, hpLevel: 10, defLevel: 14, free: 0 } : { atkLevel: 14, hpLevel: 14, defLevel: 10, free: 0 }) }] });
    const got = {
      unlearned: advise('armor', { learnedSkills: OLD }).startsWith('skills:open_skills'),
      armor: advise('armor', suited('armor')).startsWith('skill_set:open_boss_card'),
      regen: advise('regen', suited('regen'), 50).startsWith('skill_set:open_boss_card'),
      crush: advise('crush', suited('crush'), 40).startsWith('skill_set:open_boss_card'),
      flurry: !advise('flurry', suited('flurry'), 30).includes('skill_set'),
      fit: !advise('armor', { ...suited('armor'), ...carry('armor') }).includes('skill'),
      normalStage: !advise(null, suited('armor'), 29).includes('skill_set'),
      swapped: !advise('crush', { ...suited('crush'), ...carry('regen') }, 40).includes('skill_set'),
    };
    const wrong = Object.keys(got).filter((key) => !got[key]);
    return wrong.length === 0 || wrong.join();
  });

  await check('The next Boss card names trait, points and skills, and says 已適合 only when both fit (skill order aside)', async () => {
    const { NextBossCard } = await load('hero/NextBossCard.tsx');
    const show = () => {
      Object.assign(useGameStore.getInitialState(), g());
      return renderToStaticMarkup(createElement(NextBossCard)).replace(/<[^>]+>/g, '');
    };
    const errors = [];
    for (const [stage, trait, names] of [[59, 'armor', '戰吼不動壁壘裂甲突刺'], [29, 'flurry', '重劈斬旋風斬戰吼'], [39, 'crush', '重劈斬戰吼不動壁壘'], [49, 'regen', '旋風斬不動壁壘裂甲突刺']]) {
      splitHero(stage);
      const before = show();
      if (!before.includes(TRAIT_META[trait].name) || !before.includes(`帶${names}`) || before.includes('已適合')) errors.push(`${trait} before: ${before}`);
      g().rebuildForTrait('boss', trait);
      if (!show().includes('✅ 已適合')) errors.push(`${trait} after`);
      useGameStore.setState((s) => ({ skillSets: { ...s.skillSets, boss: { ...s.skillSets.boss, slots: [...s.skillSets.boss.slots].reverse() } } }));
      if (!show().includes('✅ 已適合')) errors.push(`${trait} order`);
      g().unequipSkillSlot(0, 'boss');
      if (show().includes('已適合') || !show().includes('換成推薦技能（免費）')) errors.push(`${trait} skills only`);
    }
    return errors.length === 0 || errors.join('; ');
  });

  await check('The skills page edits the set on its tab, names it on reset, and shows what the new skills are for', async () => {
    const { SkillsPanel } = await load('skills/SkillsPanel.tsx');
    const show = () => {
      Object.assign(useGameStore.getInitialState(), g());
      return renderToStaticMarkup(createElement(SkillsPanel)).replace(/<[^>]+>/g, ' ');
    };
    splitHero(29);
    const mob = show();
    splitHero(30);
    const boss = show();
    const todo = sets.getSkillTodo(g().skillSets, OLD, g().party[0]);
    const kept = sets.getSkillTodo(g().skillSets, ALL, g().party[0]);
    const got = [mob.includes('免費重置 小怪技能'), boss.includes('免費重置 Boss 技能'), /適合對付：\s*🔨 重擊/.test(mob), /適合對付：\s*🪨 岩甲、💚 再生/.test(mob),
      mob.includes('已達到 Lv.26'), todo.unlearned === 2, kept.unlearned === 0 && kept.unequipped === 0];
    return got.every(Boolean) || got.join();
  });

  await runV719ReviewChecks({ check, load, ALL, OLD, splitHero, oldSave, storage, g, useGameStore });
  await runV720Checks({ check, load, ALL, splitHero, g, useGameStore });
  await runV721Checks({ check, load, source, ALL, splitHero, oldSave, loadAs, g, useGameStore });
  await runV722Checks({ check, load, ALL, splitHero, storage, g, useGameStore, loadAs });
  await runV723Checks({ check, load, ALL, splitHero, g, useGameStore, loadAs });
}
