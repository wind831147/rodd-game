/** V7.17: salvage undo, full bag, backups, touch buttons, leaving a Boss, stages 1-10, readable numbers */
import { runV717ReviewChecks } from './verifyV717Review.mjs';

export function createRandom(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const RARITIES = ['common', 'rare', 'epic', 'legendary'];
const SLOTS = ['weapon', 'armor', 'accessory'];

export async function runV717Checks({ assert, server, source, storage, setupHero, g, useGameStore }) {
  const load = (file) => server.ssrLoadModule(`/src/${file}`).catch(() => ({}));
  /** A check that throws, for example on a build without the feature, counts as failed */
  const check = async (name, fn) => {
    try {
      const result = await fn();
      assert(result === true, result === true ? name : `${name} (${result})`);
    } catch (err) {
      assert(false, `${name} (${err.message})`);
    }
  };
  const bagLib = await load('modules/equipment/bag.ts');
  const { createEquipmentItem, getSalvageReward } = await load('modules/equipment/equipmentData.ts');
  const { createHoldPress } = await load('shared/ui/useHoldRepeat.ts');
  const { getEarlyAtkMult, getFirstEliteHint } = await load('modules/enemies/earlyStages.ts');
  const { createEnemyForStage, createEnemyWaveForStage } = await load('modules/enemies/enemyData.ts');
  const { pushDamageFloat } = await load('modules/combat/combatVfxQueue.ts');
  const { CRAFT_RECIPES, getRecipeDynamicCost } = await load('modules/crafting/craftingData.ts');
  const { SKILLS } = await load('modules/skills/skillsData.ts');
  const { readBackups, BACKUP_KEY } = await load('modules/save/saveBackup.ts');

  const make = (stage, slot, rarity) => createEquipmentItem(stage, 'forest', slot, rarity);
  const bagOf = (n, stage = 5) =>
    Array.from({ length: n }, (_, i) => make(stage, SLOTS[i % 3], RARITIES[i % 2]));
  const reset = (extra = {}) => {
    g().resetNewGame();
    useGameStore.setState({ showTitleScreen: false, combatPhase: 'defeated', maxStageReached: 10, gold: 5000, materials: 50, ...extra });
  };
  const uids = () => g().inventory.map((i) => i.uid).join();
  const realNow = performance.now.bind(performance);
  let clock = realNow();
  performance.now = () => clock;

  try {
    await check('Undo restores the bag, gold and materials exactly, and only once', () => {
      reset({ inventory: bagOf(12), equipped: { weapon: make(50, 'weapon', 'epic'), armor: null, accessory: null } });
      const before = uids();
      const { count } = g().dismantleByRarities(['common', 'rare']);
      const paid = g().gold;
      const isUndone = g().undoSalvage();
      const same = uids() === before && g().gold === 5000 && g().materials === 50;
      const again = g().undoSalvage();
      return (count > 0 && paid > 5000 && isUndone && same && !again && g().gold === 5000) || `${count} ${isUndone} ${same} ${again}`;
    });

    await check('Undo is refused with a reason once the gold or materials are spent, the bag is full or 8 s passed', () => {
      const attempt = (change) => {
        reset({ inventory: bagOf(6), equipped: { weapon: make(50, 'weapon', 'epic'), armor: null, accessory: null }, gold: 0, materials: 0 });
        g().dismantleByRarities(['common', 'rare']);
        change();
        const reason = bagLib.getUndoBlock(g(), performance.now());
        const snapshot = JSON.stringify([uids(), g().gold, g().materials]);
        return g().undoSalvage() || JSON.stringify([uids(), g().gold, g().materials]) !== snapshot ? 'changed' : reason;
      };
      const got = [
        attempt(() => useGameStore.setState({ gold: 1 })),
        attempt(() => useGameStore.setState((s) => ({ materials: 0, salvageUndo: s.salvageUndo ? { ...s.salvageUndo, mat: 2 } : null }))),
        attempt(() => useGameStore.setState({ inventory: bagOf(40) })),
        attempt(() => { clock += 8001; }),
        attempt(() => g().resetNewGame()),
      ].join();
      return got === 'gold,materials,bag,expired,expired' || got;
    });

    await check('300 random salvage, undo, spend, equip, craft and drop sequences never create or lose value', () => {
      const random = createRandom(717);
      const pick = (list) => list[Math.floor(random() * list.length)];
      let undone = 0;
      for (let run = 0; run < 300; run += 1) {
        reset({
          inventory: bagOf(Math.floor(random() * 41), 1 + Math.floor(random() * 30)),
          equipped: { weapon: make(10, 'weapon', 'rare'), armor: null, accessory: null },
          gold: Math.floor(random() * 4000), materials: Math.floor(random() * 30),
        });
        // Every item is worth its salvage price, so bag + purse only changes by what is spent or found
        const owned = () => [...g().inventory, ...Object.values(g().equipped).filter(Boolean)];
        const worth = (list) => list.reduce((sum, i) => {
          const r = getSalvageReward(i);
          return [sum[0] + r.gold, sum[1] + r.mat];
        }, [0, 0]);
        const total = () => { const w = worth(owned()); return [w[0] + g().gold, w[1] + g().materials]; };
        let expected = total();
        for (let step = 0; step < 12; step += 1) {
          const action = pick(['batch', 'single', 'lower', 'undo', 'undo', 'spend', 'equip', 'best', 'craft', 'drop', 'wait']);
          if (action === 'batch') g().dismantleByRarities(RARITIES.filter(() => random() < 0.5));
          if (action === 'single' && g().inventory.length) g().dismantleItem(pick(g().inventory).uid);
          if (action === 'lower') g().dismantleAllLower();
          if (action === 'undo' && g().undoSalvage()) undone += 1;
          if (action === 'spend') {
            const cost = Math.floor(g().gold * random());
            useGameStore.setState((s) => ({ gold: s.gold - cost }));
            expected = [expected[0] - cost, expected[1]];
          }
          if (action === 'equip' && g().inventory.length) g().equipItem(pick(g().inventory).uid);
          if (action === 'best') g().autoEquipBest();
          if (action === 'craft') {
            const { goldCost, materialCost } = getRecipeDynamicCost(CRAFT_RECIPES[0], g().maxStageReached);
            const known = new Set(owned().map((i) => i.uid));
            const crafted = g().craftRecipe(CRAFT_RECIPES[0].id);
            if (crafted) {
              if (known.has(crafted.uid) || !g().inventory.some((i) => i.uid === crafted.uid)) return `run ${run}: crafted item missing`;
              const r = getSalvageReward(crafted);
              expected = [expected[0] - goldCost + r.gold, expected[1] - materialCost + r.mat];
            }
          }
          if (action === 'drop') {
            const item = make(1 + Math.floor(random() * 40), pick(SLOTS), pick(RARITIES));
            const bag = bagLib.addToBag(g().inventory, [item], g().equipped);
            useGameStore.setState((s) => ({ inventory: bag.inventory, gold: s.gold + bag.gold, materials: s.materials + bag.mat }));
            const r = getSalvageReward(item);
            expected = [expected[0] + r.gold, expected[1] + r.mat];
          }
          if (action === 'wait') clock += Math.floor(random() * 5000);
          const now = total();
          const list = owned().map((i) => i.uid);
          if (now.join() !== expected.join()) return `run ${run} step ${step} ${action}: ${now} instead of ${expected}`;
          if (new Set(list).size !== list.length) return `run ${run} ${action}: item twice`;
          if (g().gold < 0 || g().materials < 0 || g().inventory.length > 40) return `run ${run} ${action}: negative or over 40`;
        }
      }
      return undone > 100 || `only ${undone} undos happened`;
    });

    await check('A full bag salvages its weakest item: new upgrades stay, worn items are never touched', () => {
      const worn = { weapon: make(1, 'weapon', 'common'), armor: make(60, 'armor', 'epic'), accessory: make(60, 'accessory', 'epic') };
      const upgrade = make(30, 'weapon', 'epic');
      const junkBag = Array.from({ length: 40 }, (_, i) => make(5 + (i % 7), 'armor', 'common'));
      const weakest = [...junkBag].sort((a, b) => a.powerScore - b.powerScore)[0].powerScore;
      const good = bagLib.addToBag(junkBag, [upgrade], worn);
      const trash = make(1, 'armor', 'common');
      const bad = bagLib.addToBag(junkBag.map((i) => ({ ...i, powerScore: i.powerScore + 1000 })), [trash], worn);
      const reward = getSalvageReward(good.salvaged[0]);
      // Upgrades in the bag outlive stronger-looking spares for a slot that is already better
      const smallUpgrade = { ...make(2, 'weapon', 'common'), powerScore: worn.weapon.powerScore + 1 };
      const mixed = bagLib.addToBag([smallUpgrade, ...junkBag.slice(1).map((i) => ({ ...i, powerScore: 500 }))], [upgrade], worn);
      return (
        good.inventory.length === 40 && good.inventory[0] === upgrade && good.salvaged.length === 1 &&
        good.salvaged[0].powerScore === weakest && good.gold === reward.gold && good.mat === reward.mat &&
        bad.salvaged[0] === trash && mixed.inventory.includes(smallUpgrade) && mixed.salvaged[0].powerScore === 500
      ) || JSON.stringify([good.salvaged.length, weakest, bad.salvaged[0]?.powerScore]);
    });

    await check('Crafting in a full bag uses the same rule and writes it in the log', () => {
      const upgrades = Array.from({ length: 40 }, () => make(40, 'weapon', 'legendary'));
      reset({ inventory: upgrades, gold: 1e7, materials: 999 });
      const crafted = g().craftRecipe(CRAFT_RECIPES[0].id);
      const craftOk = g().inventory.length === 40 && g().inventory.some((i) => i.uid === crafted.uid) && g().logs.some((l) => l.message.includes('背包已滿'));
      return craftOk || 'crafted item or log missing';
    });

    await check('Import and new game keep a backup outside the save key, and restoring it brings everything back', () => {
      storage.delete(BACKUP_KEY);
      reset({ stage: 7, maxStageReached: 7, inventory: bagOf(5), gold: 777, materials: 33 });
      const bagBefore = uids();
      const code = g().exportSaveCode();
      g().dismantleByRarities(['common', 'rare']);
      g().undoSalvage();
      g().resetNewGame();
      const [first] = readBackups();
      const isFresh = g().gold === 0 && g().inventory.length === 0 && g().salvageUndo === null;
      const isRestored = g().restoreBackup(first.savedAt);
      const same = g().stage === 7 && g().gold === 777 && g().materials === 33 && uids() === bagBefore;
      useGameStore.setState({ gold: 999 });
      const imported = g().importSaveCode(code);
      const newest = readBackups()[0];
      const isListed = newest.gold === 999 && newest.reason === 'import' && readBackups().length <= 3;
      storage.set(BACKUP_KEY, '{broken');
      const isTolerant = readBackups().length === 0 && g().importSaveCode(code);
      const saved = storage.get('rod-idle-3d-save-v2');
      return (
        BACKUP_KEY !== 'rod-idle-3d-save-v2' && isFresh && isRestored && same && imported && isListed && isTolerant &&
        !saved.includes('salvageUndo') && !saved.includes('"backup')
      ) || JSON.stringify({ isFresh, isRestored, same, imported, isListed, isTolerant });
    });

    await check('Leaving an unfinished Boss fight clears war cry and spends all skills; untouched normal stages do not', () => {
      const state = (stage, combatPhase) => {
        setupHero({ atkLevel: 5, hpLevel: 5, defLevel: 5 }, stage);
        useGameStore.setState((s) => ({
          stage, combatPhase, maxStageReached: 20, isFarmingFallback: false, warCryRemaining: 5,
          skills: Object.fromEntries(Object.entries(s.skills).map(([id, sk]) => [id, { ...sk, cooldownRemaining: 0 }])),
        }));
      };
      const read = () => [g().warCryRemaining, ...Object.values(g().skills).map((s) => s.cooldownRemaining)].join();
      const full = [0, SKILLS.heavy_cleave.cooldown, SKILLS.whirlwind.cooldown, SKILLS.war_cry.cooldown, SKILLS.iron_bulwark.cooldown, SKILLS.sunder_thrust.cooldown].join();
      const results = [];
      state(20, 'fighting'); g().selectFarmMapStage(19); results.push(read() === full);
      state(20, 'fighting'); g().retreatToSafeFarm(); results.push(read() === full);
      state(19, 'fighting'); g().selectFarmMapStage(18); results.push(read() === '5,0,0,0,0,0');
      state(20, 'respawning'); g().selectFarmMapStage(19); results.push(read() === '5,0,0,0,0,0');
      state(20, 'defeated'); g().retryBoss(); results.push(read().endsWith(',0,0,0'));
      return results.every(Boolean) || results.join();
    });

    await check('Spending buttons act on release for touch, ignore swipes and still repeat while held', async () => {
      const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });
      let count = 0;
      const press = createHoldPress({ tick: () => { count += 1; }, isDisabled: () => false, getTiming: () => ({ delayMs: 40, intervalMs: 10 }) });
      const got = [];
      const record = (label) => { got.push(`${label}${count}`); count = 0; };
      press.press(true, 0, 0); record('down'); press.release(); record('up');
      press.press(true, 0, 0); press.move(0, 14); await wait(90); press.release(); record('swipe');
      press.press(true, 0, 0); press.move(3, 3); press.release(); record('wobble');
      press.press(false, 0, 0); record('mouse'); press.release(); record('mouseup');
      press.press(true, 0, 0); await wait(120); press.release(); const held = count; await wait(40);
      const stopped = count === held;
      return (got.join() === 'down0,up1,swipe0,wobble1,mouse1,mouseup0' && held >= 3 && stopped) || `${got} held ${held} ${stopped}`;
    });

    await check('Settings preview, debug tools and confirm buttons follow the V7.17 rules', () => {
      const panel = source('modules/equipment/EquipmentPanel.tsx');
      const top = source('modules/world/WorldTopHud.tsx');
      const rules = [
        /getDismantleBatch\(inventory, equipped, ticked\)/.test(panel),
        /import\.meta\.env\.DEV \|\|[\s\S]*get\('debug'\) === '1'/.test(top) && (top.match(/HAS_DEBUG_TOOLS &&/g) ?? []).length === 2,
        ['modules/hero/HeroBuildBar.tsx', 'modules/save/SaveTransferModal.tsx', 'modules/save/TitleScreenOverlay.tsx', 'modules/save/SaveBackupList.tsx', 'modules/equipment/EquipmentCompareBar.tsx']
          .every((f) => source(f).includes('onKeyDown={blockHeldKey}')),
      ];
      return rules.every(Boolean) || rules.join();
    });

    await check('Stages 1-10 use the early table: mob, elite and pair attack, and a hint for each first trait', () => {
      const random = Math.random;
      Math.random = () => 0.5;
      try {
        const table = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((st) => getEarlyAtkMult(st, false)).join();
        const elites = [3, 5, 7, 9, 15].map((st) => Math.round(getEarlyAtkMult(st, true) * 100) / 100).join();
        const single = createEnemyForStage(6, 0, { forceNormal: true });
        const pair = createEnemyForStage(6, 0, { forceNormal: true, packSize: 2 });
        const hints = [3, 5, 7, 9].map((st) => getFirstEliteHint(createEnemyWaveForStage(st, st < 6 ? 4 : 2), st));
        const none = getFirstEliteHint(createEnemyWaveForStage(3, 0), 3) ?? getFirstEliteHint(createEnemyWaveForStage(15, 2), 15);
        return (
          table === '1,1,1,1.2,1,1,1.3,1.9,1.2,1,1' && elites === '2.2,1.5,2.99,1.32,1' && single.atk === pair.atk &&
          hints.every(Boolean) && new Set(hints).size === 4 && none === null
        ) || `${table} | ${elites} | ${hints}`;
      } finally {
        Math.random = random;
      }
    });

    await check('One target shows at most 4 numbers; further hits join the newest and no damage is lost', () => {
      let list = [];
      let dealt = 0;
      for (let i = 0; i < 40; i += 1) {
        const amount = 10 + i;
        dealt += amount;
        list = pushDamageFloat(list, { id: i, amount, isCrit: i === 7, isSkill: false, createdAt: i * 10, originX: 1, originZ: -2 });
      }
      const shown = list.reduce((sum, f) => sum + f.amount, 0);
      const other = pushDamageFloat(list, { id: 99, amount: 5, createdAt: 400, originX: -1, originZ: -2 });
      return (list.length === 4 && shown === dealt && list[3].isCrit && new Set(list.map((f) => f.lane)).size === 4 && other.length === 5) || `${list.length} ${shown}/${dealt}`;
    });
    await runV717ReviewChecks({
      check, reset, make, bagOf, load, source, storage, setupHero, g, useGameStore, createRandom,
      advance: (ms) => { clock += ms; },
    });
  } finally {
    performance.now = realNow;
    storage.delete(BACKUP_KEY);
    g().resetNewGame();
  }
}
