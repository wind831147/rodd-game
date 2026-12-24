import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = path.resolve('src');
const LEGACY_LINE_WHITELIST = new Set(['modules/audio/worldUiSfx.ts']);

let failed = false;
function assert(cond, msg) {
  if (!cond) {
    console.error('FAIL:', msg);
    failed = true;
  } else {
    console.log('PASS:', msg);
  }
}

function walk(dir, extRe) {
  const res = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) res.push(...walk(full, extRe));
    else if (extRe.test(entry.name)) res.push(full);
  }
  return res;
}

// 1. Circular Dependency Check (non-type imports/exports)
const tsFiles = walk(root, /\.(ts|tsx)$/);
const graph = new Map();
for (const file of tsFiles) {
  const txt = fs.readFileSync(file, 'utf8');
  const deps = [];
  const re = /^\s*(?:import|export)\s+(?!type\b)(?:[\s\S]*?from\s+)?['"]([^'"]+)['"]/gm;
  let m;
  while ((m = re.exec(txt))) {
    const spec = m[1];
    if (!spec.startsWith('.')) continue;
    const base = path.resolve(path.dirname(file), spec);
    const cands = [
      base + '.ts',
      base + '.tsx',
      path.join(base, 'index.ts'),
      path.join(base, 'index.tsx'),
    ];
    const resolved = cands.find((c) => fs.existsSync(c));
    if (resolved) deps.push(resolved);
  }
  graph.set(file, deps);
}

const visited = new Set();
const onStack = new Set();
const stack = [];
const cycles = [];
function dfs(u) {
  visited.add(u);
  onStack.add(u);
  stack.push(u);
  for (const v of graph.get(u) || []) {
    if (!visited.has(v)) dfs(v);
    else if (onStack.has(v)) {
      const idx = stack.indexOf(v);
      cycles.push(stack.slice(idx).concat(v).map((p) => path.relative(root, p).replace(/\\/g, '/')));
    }
  }
  stack.pop();
  onStack.delete(u);
}
for (const file of tsFiles) if (!visited.has(file)) dfs(file);
assert(cycles.length === 0, `Zero circular dependencies (found ${cycles.length})`);
for (const c of cycles) console.error('  CYCLE:', c.join(' -> '));

// 2. CSS Import Completeness Check
const cssFiles = walk(root, /\.css$/);
const mainTsx = fs.readFileSync(path.join(root, 'main.tsx'), 'utf8');
const missingCss = cssFiles
  .map((f) => './' + path.relative(root, f).replace(/\\/g, '/'))
  .filter((rel) => !mainTsx.includes(rel));
assert(missingCss.length === 0, `All CSS files imported in main.tsx (missing: ${missingCss.length})`);
if (missingCss.length > 0) console.error('  MISSING CSS:', missingCss);

// 3. Single-File Line Count Audit (< 500 lines)
const allSrc = [...tsFiles, ...cssFiles];
const newOver500 = [];
for (const file of allSrc) {
  const rel = path.relative(root, file).replace(/\\/g, '/');
  const lines = fs.readFileSync(file, 'utf8').split('\n').length;
  if (lines > 500 && !LEGACY_LINE_WHITELIST.has(rel)) {
    newOver500.push(`${rel} (${lines} lines)`);
  }
}
assert(newOver500.length === 0, `No new files over 500 lines (violations: ${newOver500.length})`);
if (newOver500.length > 0) console.error('  OVER 500:', newOver500);

// 4. Runtime Store & 150-Stage Dual Balance Regression via Vite SSR Loader
const storage = new Map();
globalThis.window = {
  addEventListener() {},
  removeEventListener() {},
  localStorage: {
    getItem: (k) => storage.get(k) ?? null,
    setItem: (k, v) => storage.set(k, String(v)),
    removeItem: (k) => storage.delete(k),
  },
};
globalThis.localStorage = globalThis.window.localStorage;
globalThis.document = { addEventListener() {}, removeEventListener() {} };
Object.defineProperty(globalThis, 'navigator', {
  value: { userAgent: 'Mozilla/5.0' },
  configurable: true,
});
globalThis.window.navigator = globalThis.navigator;

const { createServer } = await import(
  pathToFileURL(path.resolve('node_modules/vite/dist/node/index.js')).href
);
const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' });

try {
  const { useGameStore } = await server.ssrLoadModule('/src/store/gameStore.ts');
  const { computeHeroStats, getExpToNextLevel, getUpgradeCost, getUpgradeMaxLevel } =
    await server.ssrLoadModule('/src/modules/hero/heroData.ts');
  const {
    createEnemyForStage,
    createEnemyWaveForStage,
    getBossSkillDebuffs,
    getStageWaveConfig,
    ENEMY_SKILLS,
  } = await server.ssrLoadModule('/src/modules/enemies/enemyData.ts');
  const { applyHeroDebuffs, isHeroSilenced, tickHeroDebuffs } = await server.ssrLoadModule(
    '/src/modules/combat/combatDebuffs.ts',
  );
  const {
    HEAVY_CLEAVE_SPLASH_RATIO,
    getPrimaryTarget,
    getWhirlwindSplitFactor,
  } = await server.ssrLoadModule('/src/modules/combat/combatPack.ts');
  const { computeHeroRegen, computeMitigatedDamage } = await server.ssrLoadModule(
    '/src/modules/health/healthMath.ts',
  );
  const { SKILLS, getSkillMaxLevel } = await server.ssrLoadModule('/src/modules/skills/skillsData.ts');
  const { createEquipmentItem, computeEquipmentStats, normalizeItem } = await server.ssrLoadModule(
    '/src/modules/equipment/equipmentData.ts',
  );
  const { CRAFT_RECIPES, getRecipeDynamicCost, getRecipeEffectiveStage } = await server.ssrLoadModule(
    '/src/modules/crafting/craftingData.ts',
  );
  const {
    MAX_OFFLINE_KEPT_ITEMS,
    MAX_OFFLINE_SECONDS,
    computeOfflineRatePreview,
    computeOfflineSummary,
  } = await server.ssrLoadModule('/src/modules/save/saveData.ts');

  // Store & V6 invariant checks
  const s0 = useGameStore.getState();
  assert(s0.showTitleScreen === true, 'Title screen shown on startup');
  assert(
    Math.abs(s0.getHeroStats().aspd - 1.04) < 0.001,
    `Base ASPD is 1.04 (got ${s0.getHeroStats().aspd})`,
  );

  const hpBefore = s0.enemy.hp;
  for (let i = 0; i < 20; i++) useGameStore.getState().stepSimulation(0.05);
  assert(useGameStore.getState().enemy.hp === hpBefore, 'Combat paused on title screen');

  useGameStore.getState().startGameFromTitle();
  assert(
    useGameStore.getState().equippedSkillSlots.every((x) => x === null),
    'Lv.1 starts with empty 3-slot skill bar',
  );

  useGameStore.setState({ lastShakeAt: 0 });
  for (let i = 0; i < 35; i++) useGameStore.getState().stepSimulation(0.05);
  assert(useGameStore.getState().lastShakeAt === 0, 'Normal attacks/crits do not shake camera');

  useGameStore.setState((s) => {
    const dummyBoss = { ...createEnemyForStage(10, 0), hp: 999999, maxHp: 999999 };
    return {
      party: [{ ...s.party[0], level: 21 }],
      equippedSkillSlots: ['heavy_cleave', 'whirlwind', 'war_cry'],
      enemies: [dummyBoss],
      enemy: dummyBoss,
      heroDebuffs: [],
      combatPhase: 'fighting',
      heroActionLockRemaining: 0,
      floatingDamages: [],
    };
  });
  useGameStore.getState().castSkill('war_cry', true);
  assert(
    useGameStore.getState().heroActionLockRemaining >= 0.64,
    'War Cry applies 0.65s hero action lock',
  );
  assert(
    useGameStore.getState().floatingDamages.some((d) => d.isSkillCallout),
    'Active skill spawns overhead hero callout',
  );

  useGameStore.setState({ heroActionLockRemaining: 0, pendingSkillHits: [] });
  useGameStore.getState().castSkill('whirlwind', true);
  assert(
    useGameStore.getState().pendingSkillHits.length === 2,
    'Whirlwind queues 2 delayed follow-up hits',
  );

  // V7 Level Cap Coupling, Relative Defense, Legacy Equipment Compat & Dynamic Crafting checks
  useGameStore.setState((s) => ({
    gold: 999_999_999,
    party: [{ ...s.party[0], level: 10, upgrades: { atkLevel: 1, hpLevel: 1, defLevel: 1, critLevel: 1, aspdLevel: 1 } }],
    skills: {
      heavy_cleave: { id: 'heavy_cleave', level: 1, cooldownRemaining: 0 },
      whirlwind: { id: 'whirlwind', level: 1, cooldownRemaining: 0 },
      war_cry: { id: 'war_cry', level: 1, cooldownRemaining: 0 },
    },
  }));
  useGameStore.getState().upgradeStatBulk('atkLevel', 50);
  assert(
    useGameStore.getState().party[0].upgrades.atkLevel === 10,
    'Stat upgrade is strictly 1:1 capped by hero level (Lv.10 -> max atkLevel 10)',
  );
  for (let i = 0; i < 20; i++) useGameStore.getState().upgradeSkill('heavy_cleave');
  assert(
    useGameStore.getState().skills.heavy_cleave.level === getSkillMaxLevel(10),
    `Skill upgrade is strictly capped by 1+floor(Lv/2) (Lv.10 -> max ${getSkillMaxLevel(10)})`,
  );

  const legacyItem = normalizeItem({
    uid: 'legacy_1',
    name: '舊版大劍',
    slot: 'weapon',
    rarity: 'epic',
    biome: 'desert',
    icon: '/icons/desert_weapon.jpg',
    stageFound: 60,
    atkBonus: 500,
    hpBonus: 0,
    defBonus: 0,
    critBonus: 0.05,
    powerScore: 2025,
  });
  assert(
    legacyItem && legacyItem.atkPct > 0 && legacyItem.icon === './icons/desert_weapon.jpg',
    `Legacy equipment auto-migrates percent affixes and relative icon path (atkPct=${legacyItem?.atkPct})`,
  );

  const overpoweredLegacyArmor = normalizeItem({
    uid: 'legacy_armor_overpowered',
    name: '舊版超模冰甲',
    slot: 'armor',
    rarity: 'legendary',
    biome: 'icefield',
    icon: './icons/icefield_armor.jpg',
    stageFound: 150,
    atkBonus: 0,
    hpBonus: 199999,
    defBonus: 9999,
    atkPct: 0,
    hpPct: 0.47,
    defPct: 0.47,
    critBonus: 0,
    powerScore: 999999,
  });
  const expectedArmor150 = computeEquipmentStats(150, 'armor', 'legendary');
  assert(
    overpoweredLegacyArmor &&
      overpoweredLegacyArmor.hpBonus === expectedArmor150.hpBonus &&
      overpoweredLegacyArmor.defBonus === expectedArmor150.defBonus &&
      overpoweredLegacyArmor.hpPct === expectedArmor150.hpPct &&
      overpoweredLegacyArmor.defPct === expectedArmor150.defPct &&
      overpoweredLegacyArmor.powerScore === expectedArmor150.powerScore &&
      overpoweredLegacyArmor.hpPct < 0.3 &&
      overpoweredLegacyArmor.defPct < 0.3,
    `normalizeItem recalculates legacy overpowered armor stats down to formula (hpPct=${overpoweredLegacyArmor?.hpPct}, defPct=${overpoweredLegacyArmor?.defPct})`,
  );

  const highMit = computeMitigatedDamage(1_000_000, 1_000_000);
  assert(
    highMit > 350_000 && highMit < 600_000,
    `Relative defense mitigation stays proportional at 1M scale (got ${highMit})`,
  );

  const iceWeapon = CRAFT_RECIPES.find((r) => r.id === 'craft_ice_weapon');
  const endlessEff = getRecipeEffectiveStage(iceWeapon, 180);
  const endlessCost = getRecipeDynamicCost(iceWeapon, 180);
  assert(
    endlessEff === 180 && endlessCost.goldCost > getRecipeDynamicCost(iceWeapon, 150).goldCost,
    `Icefield crafting scales dynamically in endless mode (#180 cost=${endlessCost.goldCost})`,
  );

  // V7.2 Offline & Background Idle System checks
  const stBeforeOffline = useGameStore.getState();
  const bossRate = computeOfflineRatePreview({
    stage: 50,
    hero: stBeforeOffline.party[0],
    equipped: stBeforeOffline.equipped,
    equippedSkillSlots: stBeforeOffline.equippedSkillSlots,
  });
  assert(
    bossRate.farmStage === 49 && bossRate.goldPerMinute > 0 && bossRate.expPerMinute > 0,
    `Offline rate preview falls back from Boss stage #50 to safe #49 (${bossRate.goldPerMinute}g/m)`,
  );

  const summary48h = computeOfflineSummary(48 * 3600, {
    stage: 30,
    hero: stBeforeOffline.party[0],
    equipped: stBeforeOffline.equipped,
    equippedSkillSlots: ['heavy_cleave', 'whirlwind', 'war_cry'],
    dismantleRarities: { common: true, rare: false, epic: false, legendary: false },
    inventoryCount: 35,
  });
  assert(
    summary48h.elapsedSeconds === MAX_OFFLINE_SECONDS,
    `Offline duration caps strictly at 24h (${summary48h.elapsedSeconds}s)`,
  );
  assert(
    summary48h.keptItems.length <= Math.min(MAX_OFFLINE_KEPT_ITEMS, 5) &&
      summary48h.dismantledCount > 0 &&
      summary48h.dismantleGold > 0,
    `Offline loot respects bag space (kept=${summary48h.keptItems.length}/5) & auto-dismantles (${summary48h.dismantledCount})`,
  );

  useGameStore.setState({
    stage: 15,
    gold: 1000,
    materials: 10,
    inventory: [],
    offlineSummary: null,
    lastSavedAt: Date.now() - 3600 * 1000,
  });
  useGameStore.getState().checkOfflineProgress();
  const stPending = useGameStore.getState();
  assert(
    stPending.offlineSummary !== null && stPending.gold === 1000,
    'Offline progress stages pending summary without prematurely crediting gold',
  );
  useGameStore.getState().claimOfflineSummary();
  const stClaimed = useGameStore.getState();
  assert(
    stClaimed.offlineSummary === null && stClaimed.gold > 1000,
    `claimOfflineSummary credits rewards cleanly (gold=${stClaimed.gold})`,
  );

  // 150-stage 3-way balance simulation (idle / glass_cannon / balanced active)
  const CHECKPOINT_STAGES = new Set([10, 30, 50, 80, 100, 130, 150]);
  const EMPTY_EQUIPPED = { weapon: null, armor: null, accessory: null };
  const UPGRADE_KEYS = ['atkLevel', 'hpLevel', 'defLevel', 'critLevel', 'aspdLevel'];
  const GLASS_CANNON_KEYS = ['atkLevel', 'critLevel', 'aspdLevel'];

  function getRealisticGearSpec(stage, slot) {
    // Realistic active progression: gear lags ~4-6 stages early and ~6-10 stages late,
    // matching actual drop/craft cadence (Forest rare/epic -> Desert epic -> Icefield epic/legendary)
    const lag = stage >= 105 ? 9 : stage >= 55 ? 6 : 4;
    const gearStage = Math.max(1, stage - lag);
    const biome = gearStage <= 50 ? 'forest' : gearStage <= 100 ? 'desert' : 'icefield';
    let rarity = 'common';
    if (stage >= 125) {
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

  function runSim(mode) {
    const isActiveLike = mode === 'active' || mode === 'glass_cannon';
    const allowedUpgradeKeys = mode === 'glass_cannon' ? GLASS_CANNON_KEYS : UPGRADE_KEYS;
    let stage = 1;
    let level = 1;
    let exp = 0;
    let gold = 0;
    const upgrades = { atkLevel: 1, hpLevel: 1, defLevel: 1, critLevel: 1, aspdLevel: 1 };
    const equipped = { weapon: null, armor: null, accessory: null };
    const skills = {
      heavy_cleave: { id: 'heavy_cleave', level: 1, cooldownRemaining: 0 },
      whirlwind: { id: 'whirlwind', level: 1, cooldownRemaining: 0 },
      war_cry: { id: 'war_cry', level: 1, cooldownRemaining: 0 },
    };

    let diedAt = null;
    const checkpoints = {};

    while (stage <= 150) {
      if (isActiveLike) {
        // Refresh gear at realistic drop/craft milestones (every ~8 stages + craft unlocks)
        const shouldRefreshGear =
          stage === 1 || stage === 10 || stage === 25 || stage === 55 || stage === 105 || stage === 125 || stage % 8 === 0;
        if (shouldRefreshGear) {
          for (const slot of ['weapon', 'armor', 'accessory']) {
            const { gearStage, biome, rarity } = getRealisticGearSpec(stage, slot);
            const cand = createEquipmentItem(gearStage, biome, slot, rarity);
            if (!equipped[slot] || cand.powerScore > equipped[slot].powerScore * 1.05) {
              equipped[slot] = cand;
            }
          }
        }
        let bought = true;
        while (bought) {
          bought = false;
          const keys = [...allowedUpgradeKeys].sort((a, b) => upgrades[a] - upgrades[b]);
          for (const k of keys) {
            if (upgrades[k] >= getUpgradeMaxLevel(k, level)) continue;
            const c = getUpgradeCost(upgrades[k]);
            if (gold >= c) {
              gold -= c;
              upgrades[k] += 1;
              bought = true;
              break;
            }
          }
        }
        const totalSp = Math.max(0, level - 1);
        const spent =
          skills.heavy_cleave.level - 1 + (skills.whirlwind.level - 1) + (skills.war_cry.level - 1);
        let avail = totalSp - spent;
        const maxSkillLv = getSkillMaxLevel(level);
        while (avail > 0) {
          const unlocked = ['heavy_cleave', 'whirlwind', 'war_cry'].filter(
            (id) => level >= SKILLS[id].unlockLevel && skills[id].level < maxSkillLv,
          );
          if (unlocked.length === 0) break;
          unlocked.sort((a, b) => skills[a].level - skills[b].level);
          skills[unlocked[0]].level += 1;
          avail -= 1;
        }
      }

      const waveCfg = getStageWaveConfig(stage);
      const waves = waveCfg.wavesInStage;
      const heroStartObj = {
        id: 'hero_rod',
        name: '羅德',
        role: 'greatsword_warrior',
        level,
        exp,
        hp: 1,
        upgrades,
      };
      let heroHp = computeHeroStats(heroStartObj, equipped, false, skills.war_cry.level).maxHp;

      for (let w = 0; w < waves; w++) {
        const waveEnemies = createEnemyWaveForStage(stage, w);
        const mainBoss = waveEnemies.find((e) => e.tier !== 'normal') ?? waveEnemies[0];
        const skillDef = ENEMY_SKILLS[mainBoss.id];
        const enemySkillMult = skillDef ? skillDef.multiplier : 1.6;
        const heroObj = {
          id: 'hero_rod',
          name: '羅德',
          role: 'greatsword_warrior',
          level,
          exp,
          hp: heroHp,
          upgrades,
        };
        const baseSt = computeHeroStats(heroObj, equipped, false, skills.war_cry.level);
        const bodySt = computeHeroStats(heroObj, EMPTY_EQUIPPED, false, skills.war_cry.level);
        let minHpPct = (heroHp / Math.max(1, baseSt.maxHp)) * 100;
        let maxMitDmg = 0;

        let warCryRem = 0;
        let lockRem = 0;
        let hAcc = 0;
        let heroDebuffs = [];
        const cds = { heavy_cleave: 0, whirlwind: 0, war_cry: 0 };
        const dt = 0.05;
        let t = 0;

        while (waveEnemies.some((e) => e.hp > 0) && heroHp > 0 && t < 240) {
          t += dt;
          warCryRem = Math.max(0, warCryRem - dt);
          lockRem = Math.max(0, lockRem - dt);
          heroDebuffs = tickHeroDebuffs(heroDebuffs, dt);
          cds.heavy_cleave = Math.max(0, cds.heavy_cleave - dt);
          cds.whirlwind = Math.max(0, cds.whirlwind - dt);
          cds.war_cry = Math.max(0, cds.war_cry - dt);

          const st = computeHeroStats(
            heroObj,
            equipped,
            warCryRem > 0,
            skills.war_cry.level,
            heroDebuffs,
          );
          heroHp = computeHeroRegen(heroHp, st.maxHp, st.regen, dt);

          const silenced = isHeroSilenced(heroDebuffs);
          const primary = getPrimaryTarget(waveEnemies);
          const alive = waveEnemies.filter((e) => e.hp > 0);

          if (lockRem <= 0 && primary && primary.hp > 0) {
            if (!silenced && level >= SKILLS.war_cry.unlockLevel && cds.war_cry <= 0) {
              cds.war_cry = SKILLS.war_cry.cooldown;
              warCryRem = SKILLS.war_cry.buffDuration ?? 8;
              lockRem = 0.65;
            } else if (!silenced && level >= SKILLS.heavy_cleave.unlockLevel && cds.heavy_cleave <= 0) {
              cds.heavy_cleave = SKILLS.heavy_cleave.cooldown;
              const mult =
                SKILLS.heavy_cleave.baseMultiplier +
                (skills.heavy_cleave.level - 1) * SKILLS.heavy_cleave.perLevelMultiplier;
              const expCrit = 1 + Math.min(0.95, st.critRate + 0.15) * (st.critDmg - 1);
              const baseDmg = st.atk * mult * expCrit;
              for (const e of alive) {
                const scale = e.instanceId === primary.instanceId ? 1.0 : HEAVY_CLEAVE_SPLASH_RATIO;
                e.hp = Math.max(0, e.hp - baseDmg * scale);
              }
            } else if (!silenced && level >= SKILLS.whirlwind.unlockLevel && cds.whirlwind <= 0) {
              cds.whirlwind = SKILLS.whirlwind.cooldown;
              const mult =
                SKILLS.whirlwind.baseMultiplier +
                (skills.whirlwind.level - 1) * SKILLS.whirlwind.perLevelMultiplier;
              const expCrit = 1 + Math.min(0.95, st.critRate + 0.15) * (st.critDmg - 1);
              const split = getWhirlwindSplitFactor(alive.length);
              const baseDmg = st.atk * mult * 3 * expCrit * split;
              for (const e of alive) {
                e.hp = Math.max(0, e.hp - baseDmg);
              }
            } else {
              hAcc += dt;
              const interval = 1 / Math.max(0.45, st.aspd);
              if (hAcc >= interval) {
                hAcc -= interval;
                const expCrit = 1 + st.critRate * (st.critDmg - 1);
                primary.hp = Math.max(0, primary.hp - st.atk * expCrit);
              }
            }
          }

          if (waveEnemies.every((e) => e.hp <= 0)) break;

          for (const e of waveEnemies) {
            if (e.hp <= 0) continue;
            e.attackAcc += dt;
            if (e.attackAcc >= e.attackInterval) {
              e.attackAcc -= e.attackInterval;
              e.attackCount += 1;
              const cadence = e.tier === 'normal' ? 3 : 2;
              const isSkill = e.attackCount % cadence === 0;
              const eSkillDef = ENEMY_SKILLS[e.id];
              const mult = isSkill ? (eSkillDef ? eSkillDef.multiplier : 1.6) : 1.0;
              const effSt = computeHeroStats(
                heroObj,
                equipped,
                warCryRem > 0,
                skills.war_cry.level,
                heroDebuffs,
              );
              const dmgTaken = computeMitigatedDamage(e.atk * mult, effSt.def);
              maxMitDmg = Math.max(maxMitDmg, dmgTaken);
              heroHp -= dmgTaken;
              const pct = (Math.max(0, heroHp) / Math.max(1, effSt.maxHp)) * 100;
              if (pct < minHpPct) minHpPct = pct;
              if (heroHp > 0 && isSkill && e.tier !== 'normal') {
                const castIdx = Math.max(0, Math.floor(e.attackCount / cadence) - 1);
                const incoming = getBossSkillDebuffs(e.id, castIdx);
                heroDebuffs = applyHeroDebuffs(heroDebuffs, incoming, e.name).next;
              }
              if (heroHp <= 0) break;
            }
          }
        }

        if (heroHp <= 0 || waveEnemies.some((e) => e.hp > 0)) {
          diedAt = stage;
          break;
        }

        if (mode === 'active' && CHECKPOINT_STAGES.has(stage)) {
          const mitNormal = computeMitigatedDamage(mainBoss.atk, baseSt.def);
          const mitSkill = computeMitigatedDamage(mainBoss.atk * enemySkillMult, baseSt.def);
          const upSum = UPGRADE_KEYS.reduce((acc, k) => acc + upgrades[k], 0);
          const capSum = UPGRADE_KEYS.reduce((acc, k) => acc + getUpgradeMaxLevel(k, level), 0);
          checkpoints[stage] = {
            stage,
            level,
            upCapPct: (upSum / Math.max(1, capSum)) * 100,
            aspd: baseSt.aspd,
            mitRatioPct: (mitNormal / Math.max(1, mainBoss.atk)) * 100,
            hitPctHp: (mitNormal / Math.max(1, baseSt.maxHp)) * 100,
            skillPctHp: (mitSkill / Math.max(1, baseSt.maxHp)) * 100,
            minHpPct,
            ttkSec: t,
            maxMitDmg,
            atkBodyShare: bodySt.atk / Math.max(1, baseSt.atk),
            defBodyShare: bodySt.def / Math.max(1, baseSt.def),
            hpBodyShare: bodySt.maxHp / Math.max(1, baseSt.maxHp),
          };
        }

        for (const e of waveEnemies) {
          gold += e.goldReward;
          exp += e.expReward;
        }
        let leveledUp = false;
        while (exp >= getExpToNextLevel(level)) {
          exp -= getExpToNextLevel(level);
          level += 1;
          leveledUp = true;
        }
        const postHero = { ...heroObj, level, exp };
        const postSt = computeHeroStats(postHero, equipped, false, skills.war_cry.level);
        heroHp = leveledUp ? postSt.maxHp : Math.min(postSt.maxHp, heroHp + postSt.maxHp * 0.08);
      }
      if (diedAt !== null) break;
      stage += 1;
    }
    return {
      cleared: diedAt === null,
      diedAt,
      finalStage: stage - 1,
      finalLevel: level,
      checkpoints,
    };
  }

  const idleRes = runSim('idle');
  const glassRes = runSim('glass_cannon');
  const activeRes = runSim('active');

  console.log('\n--- Active Player Boss Checkpoint Summary (Realistic Sim) ---');
  console.log(
    '| Stage | Lv | UpCap% | ASPD | Mit/Raw% | Hit%/Skill% HP | MinHP% | TTK | Body% (A/D/H) |',
  );
  console.log('| ---: | ---: | ---: | ---: | ---: | --- | ---: | ---: | --- |');
  for (const st of [10, 30, 50, 80, 100, 130, 150]) {
    const cp = activeRes.checkpoints[st];
    if (!cp) continue;
    const bodyStr = `${Math.round(cp.atkBodyShare * 100)}/${Math.round(cp.defBodyShare * 100)}/${Math.round(cp.hpBodyShare * 100)}%`;
    console.log(
      `| S${st} | ${cp.level} | ${Math.round(cp.upCapPct)}% | ${cp.aspd.toFixed(2)} | ${cp.mitRatioPct.toFixed(1)}% | ${cp.hitPctHp.toFixed(1)}% / ${cp.skillPctHp.toFixed(1)}% | ${cp.minHpPct.toFixed(1)}% | ${cp.ttkSec.toFixed(1)}s | ${bodyStr} |`,
    );
  }
  console.log('');

  assert(
    !idleRes.cleared && idleRes.diedAt >= 5 && idleRes.diedAt <= 10,
    `No-upgrade idle player dies at stage #${idleRes.diedAt} (Lv.${idleRes.finalLevel})`,
  );
  assert(
    !glassRes.cleared && glassRes.diedAt >= 20 && glassRes.diedAt <= 40,
    `Glass-cannon (no HP/DEF upgrades) player dies at stage #${glassRes.diedAt} (Lv.${glassRes.finalLevel}, required S20..S40)`,
  );
  assert(
    activeRes.cleared && activeRes.finalStage === 150,
    `Active player clears all 150 stages smoothly (final Lv.${activeRes.finalLevel})`,
  );

  for (const st of [30, 80, 130]) {
    const cp = activeRes.checkpoints[st];
    assert(
      cp && cp.minHpPct >= 30 && cp.minHpPct <= 78,
      `Major Boss S${st} applies real HP pressure (${cp?.minHpPct.toFixed(1)}% in 30%..78%, no >82% facetanking)`,
    );
  }
  for (const st of [50, 100, 150]) {
    const cp = activeRes.checkpoints[st];
    assert(
      cp && cp.minHpPct >= 15 && cp.minHpPct <= 58,
      `Mega Boss S${st} creates thrilling HP duel (${cp?.minHpPct.toFixed(1)}% in 15%..58%)`,
    );
  }

  const cp150 = activeRes.checkpoints[150];
  assert(
    cp150 && cp150.atkBodyShare >= 0.38 && cp150.hpBodyShare >= 0.4,
    `Stage 150 hero+upgrade share stays balanced (ATK ${Math.round((cp150?.atkBodyShare ?? 0) * 100)}%, HP ${Math.round((cp150?.hpBodyShare ?? 0) * 100)}%)`,
  );
  assert(
    cp150 && cp150.ttkSec >= 24 && cp150.ttkSec <= 50,
    `Stage 150 Mega Boss TTK fits RO rhythm (${cp150?.ttkSec.toFixed(1)}s)`,
  );
  assert(
    cp150 && cp150.maxMitDmg > 10,
    `Stage 150 Mega Boss deals meaningful mitigated damage (${cp150?.maxMitDmg})`,
  );
  // Enemy 3D Rig & R3F Zero-Leakage Guardrails
  const enemyModelSrc = fs.readFileSync(path.join(root, 'modules/enemies/EnemyModel.tsx'), 'utf8');
  assert(
    enemyModelSrc.includes('key={enemyId}'),
    'EnemyModel enforces key={enemyId} to prevent R3F material/transform leakage across swaps',
  );
  const { ENEMY_TEMPLATES } = await server.ssrLoadModule('/src/modules/enemies/enemyData.ts');
  const { ENEMY_RIG_PROFILES } = await server.ssrLoadModule('/src/modules/enemies/enemyRig.ts');
  const allEnemyIds = Object.keys(ENEMY_TEMPLATES);
  const missingRigProfiles = allEnemyIds.filter((id) => !ENEMY_RIG_PROFILES[id]);
  assert(
    allEnemyIds.length === 15 && missingRigProfiles.length === 0,
    `All ${allEnemyIds.length} enemies have articulated rig profiles (missing: ${missingRigProfiles.length})`,
  );

  // V7.3 Skills Bulk +5, High-Power Dismantle Protection & Portal-Synced Weather checks
  useGameStore.setState((s) => ({
    party: [{ ...s.party[0], level: 20 }],
    skills: {
      heavy_cleave: { id: 'heavy_cleave', level: 1, cooldownRemaining: 0 },
      whirlwind: { id: 'whirlwind', level: 1, cooldownRemaining: 0 },
      war_cry: { id: 'war_cry', level: 1, cooldownRemaining: 0 },
    },
  }));
  const bulkApplied = useGameStore.getState().upgradeSkillBulk('heavy_cleave', 5);
  assert(
    bulkApplied === 5 && useGameStore.getState().skills.heavy_cleave.level === 6,
    `upgradeSkillBulk(+5) upgrades skill cleanly (applied=${bulkApplied}, lv=${useGameStore.getState().skills.heavy_cleave.level})`,
  );

  const weakWeapon = createEquipmentItem(1, 'forest', 'weapon', 'common');
  const strongCommon = createEquipmentItem(30, 'forest', 'weapon', 'common');
  useGameStore.setState({
    equipped: { weapon: weakWeapon, armor: null, accessory: null },
    inventory: [strongCommon],
  });
  const disRes = useGameStore.getState().dismantleByRarities(['common']);
  assert(
    disRes.count === 0 && useGameStore.getState().inventory.length === 1,
    'dismantleByRarities strictly protects items stronger than currently equipped',
  );

  useGameStore.setState((s) => {
    const lowEnemy = { ...createEnemyForStage(3, 4), hp: 1, maxHp: 10 };
    return {
      showTitleScreen: false,
      offlineSummary: null,
      showVictoryModal: false,
      autoCastSkills: false,
      party: [{ ...s.party[0], hp: 9999 }],
      stage: 3,
      killsInStage: 4,
      wavesInStage: 5,
      biome: 'forest',
      weather: 'sunny',
      weatherOverride: null,
      combatPhase: 'fighting',
      isFarmingFallback: false,
      enemies: [lowEnemy],
      enemy: lowEnemy,
      heroDebuffs: [],
      heroAttackAcc: 5,
      heroActionLockRemaining: 0,
      hitStopRemaining: 0,
    };
  });
  useGameStore.getState().stepSimulation(0.05);
  const stWalking = useGameStore.getState();
  assert(
    stWalking.combatPhase === 'walking' && stWalking.weather === 'sunny' && stWalking.pendingWeather !== null,
    `Weather stays locked until portal flash (phase=${stWalking.combatPhase}, weather=${stWalking.weather}, pending=${stWalking.pendingWeather})`,
  );

  // V7.5 Return-to-Title, Save Modal Pause & Base64 Backward-Compat checks
  const dummy5 = { ...createEnemyForStage(5, 0), hp: 99999, maxHp: 99999 };
  useGameStore.setState({
    showTitleScreen: false,
    showSaveModal: false,
    activeTab: 'home',
    combatPhase: 'fighting',
    enemies: [dummy5],
    enemy: dummy5,
    heroDebuffs: [],
    heroAttackAcc: 5,
    heroActionLockRemaining: 0,
    hitStopRemaining: 0,
  });
  useGameStore.getState().returnToTitle();
  const stAfterTitle = useGameStore.getState();
  const hpOnTitle = stAfterTitle.enemy.hp;
  for (let i = 0; i < 10; i++) useGameStore.getState().stepSimulation(0.05);
  assert(
    stAfterTitle.showTitleScreen === true &&
      stAfterTitle.activeTab === null &&
      useGameStore.getState().enemy.hp === hpOnTitle,
    'returnToTitle shows TitleScreenOverlay, closes drawer, and pauses combat simulation',
  );

  useGameStore.getState().startGameFromTitle();
  useGameStore.getState().openSaveModal();
  const hpOnSaveModal = useGameStore.getState().enemy.hp;
  for (let i = 0; i < 10; i++) useGameStore.getState().stepSimulation(0.05);
  assert(
    useGameStore.getState().showSaveModal === true &&
      useGameStore.getState().enemy.hp === hpOnSaveModal,
    'openSaveModal pauses combat simulation cleanly',
  );
  useGameStore.getState().closeSaveModal();
  assert(
    useGameStore.getState().showSaveModal === false,
    'closeSaveModal closes SaveTransferModal cleanly',
  );

  useGameStore.setState((s) => ({
    stage: 27,
    maxStageReached: 33,
    gold: 54321,
    materials: 88,
    party: [{ ...s.party[0], level: 25 }],
    equippedSkillSlots: ['war_cry', 'heavy_cleave', null],
    dismantleRarities: { common: true, rare: true, epic: false, legendary: false },
  }));
  const exportedCode = useGameStore.getState().exportSaveCode();
  useGameStore.getState().resetNewGame();
  const importedOk = useGameStore.getState().importSaveCode(exportedCode);
  const stRestored = useGameStore.getState();
  assert(
    importedOk &&
      stRestored.stage === 27 &&
      stRestored.maxStageReached === 33 &&
      stRestored.gold === 54321 &&
      stRestored.equippedSkillSlots[0] === 'war_cry' &&
      stRestored.dismantleRarities.rare === true,
    'Base64 exportSaveCode -> importSaveCode round-trip restores full state',
  );

  const legacyPayload = {
    stage: 12,
    maxStageReached: 15,
    party: [{ ...stRestored.party[0], hp: 99_999_999 }],
    gold: 7777,
    materials: 12,
  };
  const legacyCode = btoa(unescape(encodeURIComponent(JSON.stringify(legacyPayload))));
  const legacyOk = useGameStore.getState().importSaveCode(legacyCode);
  const stLegacy = useGameStore.getState();
  const legacyMaxHp = stLegacy.getHeroStats().maxHp;
  assert(
    legacyOk &&
      stLegacy.stage === 12 &&
      stLegacy.gold === 7777 &&
      stLegacy.dismantleRarities.common === true &&
      stLegacy.party[0].hp === legacyMaxHp,
    `Legacy Base64 save code imports cleanly & clamps HP to recomputed maxHp (${stLegacy.party[0].hp}/${legacyMaxHp})`,
  );
  // V7.9 Manual Skill Learning & Guided Loadout checks
  useGameStore.getState().resetNewGame();
  const { autoUnlockSkillsOnLevelUp } = await server.ssrLoadModule('/src/modules/combat/combatPhases.ts');
  const lv2Res = autoUnlockSkillsOnLevelUp(1, 2, [null, null, null], []);
  assert(
    lv2Res.equippedSkillSlots.every((x) => x === null),
    'Lv.1 -> Lv.2 level-up does NOT auto-equip heavy_cleave (requires manual learn + equip)',
  );
  useGameStore.setState((s) => ({
    party: [{ ...s.party[0], level: 2 }],
    learnedSkills: [],
    equippedSkillSlots: [null, null, null],
  }));
  useGameStore.getState().equipSkillToSlot('heavy_cleave', 0);
  assert(
    useGameStore.getState().equippedSkillSlots[0] === null,
    'Unlearned Lv.2 skill cannot be equipped into loadout slot before learnSkill()',
  );
  const learnedOk = useGameStore.getState().learnSkill('heavy_cleave');
  useGameStore.getState().equipSkillToSlot('heavy_cleave', 0);
  assert(
    learnedOk &&
      useGameStore.getState().learnedSkills.includes('heavy_cleave') &&
      useGameStore.getState().equippedSkillSlots[0] === 'heavy_cleave',
    'learnSkill(heavy_cleave) enables manual equipping into loadout slot 0',
  );

  // V7.12 Multi-Enemy Packs, Boss Escorts, Gentle AoE Split & High-Pressure Boss Debuffs checks
  assert(
    getStageWaveConfig(5).packSize === 1 &&
      getStageWaveConfig(15).packSize === 2 &&
      getStageWaveConfig(55).packSize === 3 &&
      getStageWaveConfig(10).escortCount === 0 &&
      getStageWaveConfig(20).escortCount === 1 &&
      getStageWaveConfig(50).escortCount === 2,
    'Stage wave config matches S1-10(5x1), S11-50(3x2), S51+(2x3), Boss escorts S10(0)/S20(1)/S50(2)',
  );
  assert(
    getWhirlwindSplitFactor(1) === 1.0 &&
      getWhirlwindSplitFactor(2) === 0.75 &&
      getWhirlwindSplitFactor(3) === 0.6,
    'Whirlwind gentle AoE split curve is 100% / 75% / 60%',
  );

  const testHero = useGameStore.getState().party[0];
  const baseHeroSt = computeHeroStats(testHero, EMPTY_EQUIPPED, false, 1, []);
  const weakHeroSt = computeHeroStats(testHero, EMPTY_EQUIPPED, false, 1, [
    { id: 'weaken', remaining: 5, duration: 5, sourceName: 'TestBoss' },
  ]);
  const brokenHeroSt = computeHeroStats(testHero, EMPTY_EQUIPPED, false, 1, [
    { id: 'armor_break', remaining: 5, duration: 5, sourceName: 'TestBoss' },
  ]);
  assert(
    weakHeroSt.atk < baseHeroSt.atk &&
      weakHeroSt.aspd < baseHeroSt.aspd &&
      brokenHeroSt.def < baseHeroSt.def,
    `Boss debuffs reduce stats cleanly (weaken ATK ${baseHeroSt.atk}->${weakHeroSt.atk}, ASPD ${baseHeroSt.aspd}->${weakHeroSt.aspd}; armor_break DEF ${baseHeroSt.def}->${brokenHeroSt.def})`,
  );

  useGameStore.setState((s) => {
    const trioWave = createEnemyWaveForStage(55, 0).map((e) => ({ ...e, hp: 999999, maxHp: 999999 }));
    return {
      showTitleScreen: false,
      combatPhase: 'fighting',
      party: [{ ...s.party[0], level: 25 }],
      learnedSkills: ['heavy_cleave', 'whirlwind', 'war_cry'],
      equippedSkillSlots: ['heavy_cleave', 'whirlwind', 'war_cry'],
      skills: {
        heavy_cleave: { id: 'heavy_cleave', level: 5, cooldownRemaining: 0 },
        whirlwind: { id: 'whirlwind', level: 5, cooldownRemaining: 0 },
        war_cry: { id: 'war_cry', level: 5, cooldownRemaining: 0 },
      },
      enemies: trioWave,
      enemy: trioWave[0],
      heroDebuffs: [{ id: 'silence', remaining: 5, duration: 5, sourceName: 'TestBoss' }],
      heroActionLockRemaining: 0,
    };
  });
  useGameStore.getState().castSkill('whirlwind', true);
  assert(
    useGameStore.getState().skills.whirlwind.cooldownRemaining === 0 &&
      useGameStore.getState().enemies.every((e) => e.hp === 999999),
    'Silence debuff strictly blocks castSkill without consuming cooldown',
  );
  useGameStore.setState({ heroDebuffs: [] });
  useGameStore.getState().castSkill('whirlwind', true);
  assert(
    useGameStore.getState().enemies.every((e) => e.hp < 999999),
    'Whirlwind hits all 3 enemies simultaneously when not silenced',
  );

  assert(
    storage.has('rod-idle-3d-save-v2'),
    'localStorage persistence key remains rod-idle-3d-save-v2',
  );
} finally {
  await server.close();
}

if (failed) {
  console.error('\nVerification FAILED.');
  process.exit(1);
}
console.log('\nALL VERIFICATION CHECKS PASSED!');
process.exit(0);
