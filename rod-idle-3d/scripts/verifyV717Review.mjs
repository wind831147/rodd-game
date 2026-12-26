import { skillKit } from './skillKit.mjs';
/** V7.17 review fixes: offline loot with a full bag, failed backups, retried fights, sliding holds, held keys */
export async function runV717ReviewChecks({
  check, reset, make, bagOf, load, source, storage, setupHero, g, useGameStore, createRandom, advance,
}) {
  const bagLib = await load('modules/equipment/bag.ts');
  const { getSalvageReward } = await load('modules/equipment/equipmentData.ts');
  const { previewOfflineClaim } = await load('modules/save/saveData.ts');
  const { readBackups, BACKUP_KEY } = await load('modules/save/saveBackup.ts');
  const { createHoldPress } = await load('shared/ui/useHoldRepeat.ts');
  const { SKILLS } = await load('modules/skills/skillsData.ts');
  const { getRetryLabel } = await load('modules/combat/defeatReport.ts');
  const { getExpToNextLevel } = await load('modules/hero/heroData.ts');
  const SAVE_KEY = 'rod-idle-3d-save-v2';
  const uids = (items) => items.map((i) => i.uid);
  const withRandom = async (seed, fn) => {
    const random = Math.random;
    Math.random = createRandom(seed);
    try {
      return await fn();
    } finally {
      Math.random = random;
    }
  };
  const worn = () => ({
    weapon: make(20, 'weapon', 'common'), armor: make(20, 'armor', 'common'), accessory: make(20, 'accessory', 'common'),
  });

  /** Offline settlement as the game does it: only the clock and the bag are prepared */
  const checkClaim = (label, wantKept) => {
    const s = g();
    const summary = s.offlineSummary;
    if (!summary || !(wantKept > 0) || summary.keptItems.length !== wantKept) return `${label}: kept ${summary?.keptItems.length} instead of ${wantKept}`;
    const shown = previewOfflineClaim(summary, s.inventory, s.equipped);
    const upgrades = [...summary.keptItems, ...s.inventory].filter((i) => bagLib.isStrongerThanWorn(i, s.equipped));
    const before = uids(s.inventory);
    g().claimOfflineSummary();
    const after = uids(g().inventory);
    const broughtHome = summary.keptItems.filter((i) => after.includes(i.uid)).length;
    const gone = before.filter((uid) => !after.includes(uid)).length + summary.keptItems.length - broughtHome;
    const gold = g().gold - s.gold;
    const mat = g().materials - s.materials;
    if (after.length !== 40) return `${label}: bag ${after.length}`;
    if (upgrades.some((i) => !after.includes(i.uid))) return `${label}: an upgrade was lost`;
    if (shown.kept.length !== broughtHome || shown.overflowCount !== gone) return `${label}: shows ${shown.kept.length}/${shown.overflowCount}, really ${broughtHome}/${gone}`;
    if (shown.dismantledCount !== summary.dismantledCount + gone) return `${label}: wrong salvage count`;
    if (shown.totalGold !== gold || shown.totalMaterials !== mat) return `${label}: shows ${shown.totalGold} gold, paid ${gold}`;
    if (!g().logs.some((l) => l.message.includes(`其中 ${gone} 件因背包已滿`))) return `${label}: not in the log`;
    return true;
  };

  await check('8 h offline with 40 common items: no upgrade is lost and the window shows what is really paid (30 seeds + a reload)', async () => {
    const window = source('modules/save/SaveAndModals.tsx');
    if (!/previewOfflineClaim\(offlineSummary, inventory, equipped\)/.test(window) || /offlineSummary\.(keptItems|dismantled)/.test(window)) {
      return 'the window does not show the real settlement';
    }
    const prepare = (count = 40) => {
      setupHero({ atkLevel: 20, hpLevel: 14, defLevel: 10 }, 28);
      useGameStore.setState({
        showTitleScreen: false, offlineSummary: null, equipped: worn(), lastSavedAt: Date.now() - 8 * 3600 * 1000,
        inventory: Array.from({ length: count }, (_, i) => make(10, ['weapon', 'armor', 'accessory'][i % 3], 'common')),
      });
    };
    /** The same night with an empty bag, where nothing can be missing */
    const keptWhenEmpty = (seed) => withRandom(seed, () => {
      prepare(0);
      Math.random = createRandom(seed);
      g().checkOfflineProgress();
      return g().offlineSummary.keptItems.length;
    });
    for (let seed = 1; seed <= 30; seed += 1) {
      const wantKept = await keptWhenEmpty(seed);
      const result = await withRandom(seed, () => {
        prepare();
        Math.random = createRandom(seed);
        g().checkOfflineProgress();
        return checkClaim(`seed ${seed}`, wantKept);
      });
      if (result !== true) return result;
    }
    const wantKept = await keptWhenEmpty(31);
    return withRandom(31, async () => {
      prepare();
      const saved = storage.get(SAVE_KEY);
      g().resetNewGame();
      storage.set(SAVE_KEY, saved);
      Math.random = createRandom(31);
      await useGameStore.persist.rehydrate();
      return checkClaim('reload', wantKept);
    });
  });

  await check('Drops in a full bag: the weakest item goes, its price is paid and the log says so (real fights)', () =>
    withRandom(5, () => {
      setupHero({ atkLevel: 400, hpLevel: 400, defLevel: 400 }, 28);
      // The last places hold upgrades, so cutting the end of the list would lose them
      const junk = Array.from({ length: 34 }, () => make(3, 'armor', 'common'));
      const treasure = Array.from({ length: 6 }, () => make(90, 'weapon', 'legendary'));
      useGameStore.setState({ equipped: worn(), inventory: [...junk, ...treasure], speed: 1, isFarmingFallback: true });
      let drops = 0;
      for (let step = 0; step < 20000 && drops < 15; step += 1) {
        const before = g();
        const seen = new Set(before.logs.map((l) => l.id));
        advance(50);
        g().stepSimulation(0.05);
        const fresh = g().logs.filter((l) => !seen.has(l.id));
        const found = fresh.filter((l) => l.message.startsWith('獲得【')).length;
        const killGold = fresh.reduce((sum, l) => sum + Number(l.message.match(/^擊敗 .*！\+([\d,]+) 金幣/)?.[1].replace(/,/g, '') ?? 0), 0);
        const kept = new Set(uids(g().inventory));
        const removed = before.inventory.filter((i) => !kept.has(i.uid));
        if (removed.length !== found || g().inventory.length !== 40) return `${found} drops, ${removed.length} removed`;
        if (removed.some((i) => treasure.includes(i))) return 'an upgrade was removed';
        const price = removed.reduce((sum, i) => sum + getSalvageReward(i).gold, 0);
        if (g().gold - before.gold !== killGold + price) return `paid ${g().gold - before.gold} instead of ${killGold} + ${price}`;
        if (found > 0 && !fresh.some((l) => l.message.includes('背包已滿'))) return 'not in the log';
        drops += found;
      }
      return drops >= 15 || `only ${drops} drops`;
    }));

  await check('A full bag keeps a small upgrade over a stronger spare for a slot that is already better', () => {
    const equipped = { weapon: make(1, 'weapon', 'common'), armor: make(90, 'armor', 'legendary'), accessory: null };
    const smallUpgrade = { ...make(1, 'weapon', 'common'), powerScore: equipped.weapon.powerScore + 1 };
    const spares = Array.from({ length: 39 }, () => ({ ...make(30, 'armor', 'common'), powerScore: smallUpgrade.powerScore + 50 }));
    return [[smallUpgrade, ...spares], [...spares, smallUpgrade]].every((bag) => {
      const { inventory, salvaged } = bagLib.addToBag(bag, [make(90, 'weapon', 'epic')], equipped);
      return inventory.includes(smallUpgrade) && salvaged.length === 1 && spares.includes(salvaged[0]);
    }) || 'the small upgrade was salvaged';
  });

  await check('New game, import and restore stop untouched when the backup cannot be written or reads back damaged', () => {
    const local = globalThis.window.localStorage;
    const { setItem, getItem } = local;
    const prepare = () => {
      storage.delete(BACKUP_KEY);
      reset({ stage: 7, maxStageReached: 7, inventory: bagOf(5), gold: 111 });
      const code = g().exportSaveCode();
      g().resetNewGame();
      useGameStore.setState({ stage: 98, maxStageReached: 98, inventory: bagOf(9), gold: 98765, materials: 44 });
      return code;
    };
    const faults = {
      full: () => {
        local.setItem = (k, v) => {
          if (k === BACKUP_KEY && v.length > 10) throw new Error('QuotaExceededError');
          setItem(k, v);
        };
      },
      damaged: () => { local.setItem = (k, v) => setItem(k, k === BACKUP_KEY && v.includes('98765') ? v.slice(0, -40) : v); },
      lost: () => { local.setItem = (k, v) => { if (k !== BACKUP_KEY) setItem(k, v); }; },
      unreadable: () => {
        local.getItem = (k) => {
          if (k === BACKUP_KEY) throw new Error('SecurityError');
          return getItem(k);
        };
      },
    };
    const actions = {
      new_game: () => g().resetNewGame(),
      import: (code) => g().importSaveCode(code),
      restore: () => g().restoreBackup(readBackups()[0]?.savedAt),
    };
    for (const [fault, breakStorage] of Object.entries(faults)) {
      for (const [name, act] of Object.entries(actions)) {
        const code = prepare();
        const state = JSON.stringify(g());
        const saved = storage.get(SAVE_KEY);
        const oldBackups = storage.get(BACKUP_KEY);
        breakStorage();
        let result;
        try {
          result = act(code);
        } finally {
          Object.assign(local, { setItem, getItem });
        }
        if (result !== false) return `${name}/${fault}: went on`;
        if (JSON.stringify(g()) !== state || storage.get(SAVE_KEY) !== saved) return `${name}/${fault}: progress changed`;
        if (storage.get(BACKUP_KEY) !== oldBackups) return `${name}/${fault}: older backup changed`;
        if (act(code) !== true || readBackups()[0].gold !== 98765) return `${name}/${fault}: does not work afterwards`;
      }
    }
    const told = ['TitleScreenOverlay', 'SaveTransferModal', 'SaveBackupList'].filter((f) => !/\{BACKUP_FAILED_TEXT\}|\(BACKUP_FAILED_TEXT\)|\? BACKUP_FAILED_TEXT/.test(source(`modules/save/${f}.tsx`)));
    return told.length === 0 || `no message in ${told}`;
  });

  await check('After a defeat only the same Boss fight starts ready; going elsewhere never carries a war cry away', () => {
    const state = (stage, combatPhase, extra = {}) => {
      setupHero({ atkLevel: 5, hpLevel: 5, defLevel: 5 }, stage);
      useGameStore.setState((s) => ({
        stage, combatPhase, maxStageReached: stage, isFarmingFallback: false, warCryRemaining: 5, ...extra,
        skills: Object.fromEntries(Object.entries(s.skills).map(([id, sk]) => [id, { ...sk, cooldownRemaining: 1 }])),
      }));
    };
    const read = () => [g().warCryRemaining, ...Object.values(g().skills).map((s) => s.cooldownRemaining)].join();
    const full = [0, SKILLS.heavy_cleave.cooldown, SKILLS.whirlwind.cooldown, SKILLS.war_cry.cooldown, SKILLS.iron_bulwark.cooldown, SKILLS.sunder_thrust.cooldown].join();
    const fallen = `0,1,1,${SKILLS.war_cry.cooldown},1,1`;
    const got = [];
    const expect = (name, want) => { if (read() !== want) got.push(`${name}: ${read()} instead of ${want}`); };
    state(30, 'defeated'); g().retryCurrentStage(); expect('Boss retry', '0,0,0,0,0,0');
    useGameStore.setState({ warCryRemaining: 7 }); g().selectFarmMapStage(28); expect('Boss retry then farm', full);
    state(30, 'defeated'); g().retryBoss(); expect('Boss challenge', '0,0,0,0,0,0');
    useGameStore.setState({ warCryRemaining: 7 }); g().retreatToSafeFarm(); expect('Boss challenge then retreat', full);
    state(29, 'defeated'); g().retryCurrentStage(); expect('normal retry', '0,1,1,1,1,1');
    state(29, 'defeated'); g().retryBoss(); expect('normal challenge', '0,1,1,1,1,1');
    const texts = [getRetryLabel(29), getRetryLabel(30), getRetryLabel(150)].map((x) => x.includes('技能就緒')).join();
    if (texts !== 'false,true,true') got.push(`button text ${texts}`);
    // Really lost: the rest of the buffs is gone. Only a Boss defeat also costs the war cry (V7.19)
    state(29, 'defeated'); g().selectFarmMapStage(28); expect('defeat then farm', '0,1,1,1,1,1');
    state(30, 'defeated'); g().retreatToSafeFarm(); expect('Boss defeat then retreat', fallen);
    state(25, 'defeated', { maxStageReached: 29, isFarmingFallback: true }); g().retryBoss(); expect('farm defeat then challenge', '0,1,1,1,1,1');
    state(29, 'fighting'); g().selectFarmMapStage(28); expect('never lost', '5,1,1,1,1,1');
    // Farming a Boss stage and challenging the farthest one is leaving the Boss too
    state(30, 'fighting', { maxStageReached: 35, isFarmingFallback: true }); g().retryBoss(); expect('farmed Boss then challenge', full);
    return got.length === 0 || got.join('; ');
  });

  await check('Dying and retrying over and over on the farthest normal stage earns no more than farming (attack only, 10 min)', async () => {
    const play = (stage, seed, { level, each, shared, skillLevel, gearStage, isExploit }) => withRandom(seed, () => {
      const build = isExploit ? { atkLevel: level, hpLevel: 0, defLevel: 0 } : { atkLevel: each, hpLevel: each, defLevel: each };
      setupHero({ ...build, critLevel: shared, aspdLevel: shared }, stage);
      const gear = (slot) => make(gearStage, slot, 'epic');
      useGameStore.setState((s) => ({
        maxStageReached: stage, combatPhase: 'defeated', autoCastSkills: true, speed: 1, gold: 0,
        equipped: { weapon: gear('weapon'), armor: gear('armor'), accessory: gear('accessory') }, inventory: [],
        party: [{ ...s.party[0], level, exp: 0 }],
        ...skillKit({ level: skillLevel }),
      }));
      if (isExploit) g().retryCurrentStage();
      else g().selectFarmMapStage(stage - 1);
      let defeats = 0;
      for (let step = 0; step < 12000; step += 1) {
        advance(50);
        g().stepSimulation(0.05);
        // Now and then a stage is cleared; the player goes back to the same one
        if (isExploit && g().stage !== stage) g().selectFarmMapStage(stage);
        if (g().combatPhase !== 'defeated') continue;
        defeats += 1;
        if (isExploit) g().retryCurrentStage();
        else g().selectFarmMapStage(stage - 1);
      }
      let exp = g().party[0].exp;
      for (let l = level; l < g().party[0].level; l += 1) exp += getExpToNextLevel(l);
      return { gold: g().gold, exp, defeats };
    });
    // Hero of a normal run at that stage: level, points per stat, crit and speed level, skill level, gear stage
    const cases = [[59, 40, 35, 35, 14, 49], [99, 55, 46, 46, 19, 90], [149, 74, 63, 48, 25, 136]];
    // Not S29: 7 defeats in 10 min there is attack points farming a higher stage well, not the retry
    const report = [];
    let isFair = true;
    for (const [stage, level, each, shared, skillLevel, gearStage] of cases) {
      const hero = { level, each, shared, skillLevel, gearStage };
      const dying = { gold: 0, exp: 0, defeats: 0 };
      const farming = { gold: 0, exp: 0, defeats: 0 };
      for (const seed of [11, 12, 13]) {
        const runs = [[dying, true], [farming, false]];
        for (const [sum, isExploit] of runs) {
          const result = await play(stage, seed, { ...hero, isExploit });
          for (const key of Object.keys(sum)) sum[key] += result[key];
        }
      }
      if (dying.defeats < 90 || dying.gold > farming.gold || dying.exp > farming.exp) isFair = false;
      report.push(`S${stage} ${dying.defeats} defeats, gold ${Math.round((dying.gold / farming.gold) * 100)}%, exp ${Math.round((dying.exp / farming.exp) * 100)}%`);
    }
    if (isFair) console.log(`  ${report.join('; ')}`);
    return isFair || report.join('; ');
  });

  await check('A hold that already repeats stops when the finger slides, and never restarts', async () => {
    const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });
    let count = 0;
    const press = createHoldPress({ tick: () => { count += 1; }, isDisabled: () => false, getTiming: () => ({ delayMs: 20, intervalMs: 10 }) });
    press.press(true, 0, 0);
    await wait(80);
    press.move(6, 6);
    const held = count;
    await wait(40);
    const wobbled = count;
    press.move(0, 11);
    const slid = count;
    await wait(60);
    press.move(0, 0);
    press.release();
    const afterSlide = count;
    press.press(false, 0, 0);
    press.move(200, 0);
    await wait(60);
    press.release();
    const hook = source('shared/ui/useHoldRepeat.ts');
    const listens = ["'pointercancel', cancel", "'scroll', onScroll, true"].every((l) => hook.includes(`addEventListener(${l})`) && hook.includes(`removeEventListener(${l})`));
    return (held >= 2 && wobbled > held && afterSlide === slid && count > afterSlide + 1 && listens) || [held, wobbled, slid, afterSlide, count, listens].join();
  });

  await check('Held Enter or Space runs once on every spending or destroying button (long-press upgrades aside); strong gear still asks twice; elites are bigger', () => {
    const guarded = {
      'modules/crafting/CraftingPanel.tsx': /disabled=\{!canAfford\}\s+onKeyDown=\{blockHeldKey\}\s+onClick/,
      'modules/equipment/EquipmentPanel.tsx': /onKeyDown=\{blockHeldKey\}\s+onClick=\{handleInstantDismantle\}/,
      'modules/combat/DefeatReportView.tsx': /onKeyDown=\{blockHeldKey\}\s+onClick=\{\(\) => run\(item\)\}/,
      'modules/hero/NextBossCard.tsx': /onKeyDown=\{blockHeldKey\}\s+onClick=\{\(\) => press\(armKey, run\)\}[\s\S]+onKeyDown=\{blockHeldKey\}\s+onClick=\{onPlace\}/,
      'modules/hero/HeroBuildBar.tsx': /onKeyDown=\{blockHeldKey\}\s+onClick=\{\(\) => \{\s+resetBuild/,
      'modules/equipment/SalvageUndoBar.tsx': /onKeyDown=\{blockHeldKey\}\s+onClick=\{undoSalvage\}/,
      'modules/skills/SkillResetButton.tsx': /onKeyDown=\{blockHeldKey\}\s+onClick=\{\(\) => press\('reset', \(\) => resetSkills\(buildId\)\)\}/,
      'modules/combat/StagePicker.tsx': /onKeyDown=\{blockHeldKey\}/,
      'modules/save/SaveTransferModal.tsx': /onKeyDown=\{blockHeldKey\}\s+onClick=\{\(\) => press\(trimmedImport, handleRestore\)\}/,
      'modules/save/SaveBackupList.tsx': /onKeyDown=\{blockHeldKey\}\s+onClick=\{\(\) =>\s+press\(key/,
      'modules/save/TitleScreenOverlay.tsx': /onKeyDown=\{blockHeldKey\}/,
    };
    const open = Object.entries(guarded).filter(([file, rule]) => !rule.test(source(file))).map(([file]) => file);
    const single = source('modules/equipment/EquipmentCompareBar.tsx');
    if (!/isPrecious = powerGain > 0 \|\| selectedItem\.rarity === 'legendary'/.test(single) ||
      !/onKeyDown=\{blockHeldKey\}\s+onClick=\{\(\) =>\s+isPrecious \? press\(selectedItem\.uid, onDismantleSelected\) : onDismantleSelected\(\)/.test(single)) open.push('single salvage');
    const model = source('modules/enemies/EnemyModel.tsx');
    const scale = Number(model.match(/ELITE_SCALE = ([\d.]+)/)?.[1]);
    if (!(scale >= 1.15) || !model.includes('scale={isElite ? ELITE_SCALE : 1}')) open.push('elite size');
    return open.length === 0 || open.join();
  });
}
