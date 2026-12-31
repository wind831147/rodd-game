import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createBalanceSim } from './balanceSim.mjs';
import { skillKit } from './skillKit.mjs';
import { runV717Checks } from './verifyV717.mjs';
import { runV718Checks } from './verifyV718.mjs';
import { runV719Checks } from './verifyV719.mjs';
import { runChapterSopChecks } from './verifyChapterSop.mjs';
import { runV80P3Checks } from './verifyV80P3.mjs';
import { runPhase2AffixChecks } from './verifyPhase2Affixes.mjs';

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
  const heroData = await server.ssrLoadModule('/src/modules/hero/heroData.ts');
  const heroBuilds = await server.ssrLoadModule('/src/modules/hero/heroBuilds.ts');
  const enemyData = {
    ...(await server.ssrLoadModule('/src/modules/enemies/enemyData.ts')),
    ...(await server.ssrLoadModule('/src/modules/enemies/enemySkills.ts')),
    ...(await server.ssrLoadModule('/src/modules/enemies/mobRoles.ts')),
  };
  const enemyTraits = await server.ssrLoadModule('/src/modules/enemies/enemyTraits.ts');
  const combatDebuffs = await server.ssrLoadModule('/src/modules/combat/combatDebuffs.ts');
  const combatPack = await server.ssrLoadModule('/src/modules/combat/combatPack.ts');
  const healthMath = await server.ssrLoadModule('/src/modules/health/healthMath.ts');
  const skillsData = await server.ssrLoadModule('/src/modules/skills/skillsData.ts');
  const { INITIAL_HERO, computeHeroStats, getUpgradeCost } = heroData;
  const { createEnemyForStage, createEnemyWaveForStage, ENEMY_SKILLS } = enemyData;
  const { getStageWaveConfig } = await server.ssrLoadModule('/src/modules/enemies/stageWaves.ts');
  const { getWhirlwindSplitFactor } = combatPack;
  const { computeMitigatedDamage } = healthMath;
  const { getSkillMaxLevel, getUnlockedSkills } = skillsData;
  const { createFreshSkillSet, createTraitSkillSet } = await server.ssrLoadModule('/src/modules/skills/skillSets.ts');
  const {
    createEquipmentItem,
    computeEquipmentStats,
    normalizeItem,
    getStageDropRates,
    rollDropRarityForStage,
    rollNormalDropRarityForStage,
    rollEquipmentDrop,
    ELITE_DROP_RATE_MULT,
  } = await server.ssrLoadModule(
    '/src/modules/equipment/equipmentData.ts',
  );
  const equipmentAffixes = await server.ssrLoadModule('/src/modules/equipment/equipmentAffixes.ts');
  const { CRAFT_RECIPES, getRecipeDynamicCost, getRecipeEffectiveStage } = await server.ssrLoadModule(
    '/src/modules/crafting/craftingData.ts',
  );
  const {
    MAX_OFFLINE_KEPT_ITEMS,
    MAX_OFFLINE_SECONDS,
    MAX_OFFLINE_LEVEL_GAIN,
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
    ...skillKit({ level: 1 }),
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
    // K = 2.2 since V7.14 gives 1 / 3.2 of the raw hit when DEF equals ATK, at any scale
    highMit > 280_000 && highMit < 350_000 && Math.abs(highMit / 1000 - computeMitigatedDamage(1000, 1000)) <= 1,
    `Relative defense mitigation stays proportional at 1M scale (got ${highMit})`,
  );

  const sanctumWeapon = CRAFT_RECIPES.find((r) => r.id === 'craft_sanctum_weapon');
  const endlessEff = getRecipeEffectiveStage(sanctumWeapon, 330);
  const endlessCost = getRecipeDynamicCost(sanctumWeapon, 330);
  assert(
    endlessEff === 330 && endlessCost.goldCost > getRecipeDynamicCost(sanctumWeapon, 300).goldCost,
    `Sanctum crafting scales dynamically in endless mode (#330 cost=${endlessCost.goldCost})`,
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
    hero: { ...stBeforeOffline.party[0], level: 60, exp: 0 },
    equipped: stBeforeOffline.equipped,
    equippedSkillSlots: ['heavy_cleave', 'whirlwind', 'war_cry'],
    dismantleRarities: { common: true, rare: false, epic: false, legendary: false },
  });
  assert(
    summary48h.elapsedSeconds === MAX_OFFLINE_SECONDS,
    `Offline duration caps strictly at 24h (${summary48h.elapsedSeconds}s)`,
  );
  assert(
    summary48h.keptItems.length === MAX_OFFLINE_KEPT_ITEMS &&
      summary48h.dismantledCount > 0 &&
      summary48h.dismantleGold > 0,
    `Offline loot keeps the best ${MAX_OFFLINE_KEPT_ITEMS} (${summary48h.keptItems.length}) whatever the bag holds & auto-dismantles (${summary48h.dismantledCount})`,
  );

  const summaryCapped = computeOfflineSummary(8 * 3600, {
    stage: 25,
    hero: { ...stBeforeOffline.party[0], level: 22, exp: 0 },
    equipped: stBeforeOffline.equipped,
    equippedSkillSlots: ['heavy_cleave', 'whirlwind', 'war_cry'],
  });
  assert(
    summaryCapped.levelsGained >= 1 && summaryCapped.levelsGained <= MAX_OFFLINE_LEVEL_GAIN,
    `One 8h offline claim stays within ${MAX_OFFLINE_LEVEL_GAIN} levels (gained ${summaryCapped.levelsGained})`,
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

  // V8.0 300-stage balance simulation. Every rule comes from the real modules (see balanceSim.mjs):
  //   idle       never upgrades                     -> must fall early
  //   attackOnly ATK/crit/ASPD only                 -> falls at the first trait Boss; with retries, far more defeats
  //   even       spreads gold, one build            -> MEANT to lose to Bosses, farm, and get through S300
  //   switcher   even mob build + own Boss build    -> must do better than `even`
  const EMPTY_EQUIPPED = { weapon: null, armor: null, accessory: null };
  const { CAMPAIGN_MAX_STAGE } = await server.ssrLoadModule('/src/modules/world/worldData.ts');
  const { runSim, fightStage } = createBalanceSim({
    CAMPAIGN_MAX_STAGE,
    getStageWaveConfig,
    ...heroData,
    ...heroBuilds,
    ...enemyData,
    ...enemyTraits,
    ...combatDebuffs,
    ...combatPack,
    ...healthMath,
    ...skillsData,
    ...equipmentAffixes,
    createEquipmentItem,
  });
  const ATTACK_ONLY_KEYS = ['atkLevel', 'critLevel', 'aspdLevel'];
  const idleRes = runSim({ gear: false });
  const glassRes = runSim({ keys: ATTACK_ONLY_KEYS });
  const attackRetryRes = runSim({ keys: ATTACK_ONLY_KEYS, retry: true });
  const evenRes = runSim({ retry: true });
  const switchRes = runSim({ retry: true, twoBuilds: true });

  const printBossTable = (title, res) => {
    console.log(`\n--- ${title}: Boss checkpoints (winning attempt) ---`);
    console.log('| Stage | Trait | Defeats | Lv | A/H/D level | UpCap% | ASPD | Mit/Raw% | MinHP% | TTK | Body% (A/D/H) |');
    console.log('| ---: | :--- | ---: | ---: | :---: | ---: | ---: | ---: | ---: | ---: | :---: |');
    for (const cp of Object.values(res.checkpoints)) {
      const { atkLevel, hpLevel, defLevel } = cp.upgrades;
      const body = [cp.atkBodyShare, cp.defBodyShare, cp.hpBodyShare].map((v) => Math.round(v * 100));
      console.log(
        `| S${cp.stage} | ${cp.trait ?? '-'} | ${res.deaths[cp.stage] ?? 0} | ${cp.level} | ${atkLevel}/${hpLevel}/${defLevel} | ${Math.round(cp.upCapPct)}% | ${cp.aspd.toFixed(2)} | ${cp.mitRatioPct.toFixed(1)}% | ${cp.minHpPct.toFixed(1)}% | ${cp.ttkSec.toFixed(1)}s | ${body.join('/')}% |`,
      );
    }
  };
  printBossTable('Even build', evenRes);
  printBossTable('Two builds', switchRes);
  console.log('\n| Player | Cleared | Final Lv | Boss defeats | Other defeats | Farm min | Resets |');
  console.log('| :--- | :---: | ---: | ---: | ---: | ---: | ---: |');
  for (const [name, r] of [['even', evenRes], ['two builds', switchRes], ['attack only', attackRetryRes]]) {
    console.log(
      `| ${name} | ${r.cleared ? 'yes' : `no (S${r.diedAt})`} | ${r.finalLevel} | ${r.bossDeaths} | ${r.totalDeaths - r.bossDeaths} | ${r.farmMinutes.toFixed(1)} | ${r.resets} |`,
    );
  }
  console.log('');

  assert(
    !idleRes.cleared && idleRes.diedAt >= 5 && idleRes.diedAt <= 10,
    `No-upgrade idle player dies at stage #${idleRes.diedAt} (Lv.${idleRes.finalLevel})`,
  );
  assert(
    !glassRes.cleared && glassRes.diedAt >= 20 && glassRes.diedAt <= 40,
    `Attack-only player first dies at stage #${glassRes.diedAt} (Lv.${glassRes.finalLevel}, required S20..S40)`,
  );
  assert(
    evenRes.cleared && evenRes.bossDeaths >= 24 && evenRes.bossDeaths <= 65,
    `Even build is stopped by Bosses but clears S${CAMPAIGN_MAX_STAGE} after farming (${evenRes.bossDeaths} Boss defeats in 24..65, final Lv.${evenRes.finalLevel})`,
  );
  const worstBoss = Math.max(...Object.values(evenRes.deaths));
  assert(worstBoss <= 8, `Even build never needs more than 8 retries on one stage (worst ${worstBoss})`);
  assert(
    evenRes.totalDeaths === evenRes.bossDeaths,
    `Even build is only stopped by Bosses, not by normal or Elite stages (${evenRes.totalDeaths - evenRes.bossDeaths} other defeats)`,
  );
  assert(
    switchRes.cleared && switchRes.bossDeaths <= evenRes.bossDeaths * 0.75 && switchRes.resets >= 1,
    `Preparing a Boss build pays off (${switchRes.bossDeaths} vs ${evenRes.bossDeaths} Boss defeats, required at least 25% fewer)`,
  );
  assert(
    attackRetryRes.bossDeaths >= evenRes.bossDeaths * 1.5 &&
      attackRetryRes.farmMinutes >= evenRes.farmMinutes * 1.5,
    `Attack-only is clearly worse at Bosses (${attackRetryRes.bossDeaths} vs ${evenRes.bossDeaths} defeats, ${attackRetryRes.farmMinutes.toFixed(1)} vs ${evenRes.farmMinutes.toFixed(1)} farm minutes)`,
  );

  const normalMinHps = Object.entries(evenRes.stageMinHp)
    .filter(([st]) => Number(st) >= 31 && Number(st) <= 290)
    .map(([, pct]) => pct);
  const normalMinHpAvg = normalMinHps.reduce((a, b) => a + b, 0) / Math.max(1, normalMinHps.length);
  assert(
    normalMinHpAvg >= 66 && normalMinHpAvg <= 82,
    `Normal stages S31-S290 apply real HP pressure (avg MinHP ${normalMinHpAvg.toFixed(1)}% in 66%..82%)`,
  );

  for (const st of [30, 80, 130, 180, 230, 280]) {
    const cp = evenRes.checkpoints[st];
    assert(
      cp && cp.minHpPct <= 78,
      `Major Boss S${st} cannot be face-tanked (MinHP ${cp?.minHpPct.toFixed(1)}% <= 78%)`,
    );
  }
  for (const st of [50, 100, 150, 200, 250, 300]) {
    const cp = evenRes.checkpoints[st];
    assert(
      cp && cp.minHpPct <= 58,
      `Mega Boss S${st} cannot be face-tanked (MinHP ${cp?.minHpPct.toFixed(1)}% <= 58%)`,
    );
  }

  for (const st of [150, 200, 250, 300]) {
    const cp = evenRes.checkpoints[st];
    assert(
      cp && cp.ttkSec >= 24 && cp.ttkSec <= 50,
      `Stage ${st} Mega Boss TTK fits RO rhythm (${cp?.ttkSec.toFixed(1)}s)`,
    );
  }
  const cp150 = evenRes.checkpoints[150];
  const cp300 = evenRes.checkpoints[300];
  assert(
    cp150 &&
      cp150.atkBodyShare >= 0.72 &&
      cp150.hpBodyShare >= 0.72 &&
      cp150.defBodyShare >= 0.72 &&
      cp300 &&
      cp300.atkBodyShare >= 0.72 &&
      cp300.hpBodyShare >= 0.72 &&
      cp300.defBodyShare >= 0.72,
    `Stage 150 & 300 hero body share >= 72% (S150 A/D/H ${Math.round((cp150?.atkBodyShare ?? 0) * 100)}/${Math.round((cp150?.defBodyShare ?? 0) * 100)}/${Math.round((cp150?.hpBodyShare ?? 0) * 100)}%, S300 A/D/H ${Math.round((cp300?.atkBodyShare ?? 0) * 100)}/${Math.round((cp300?.defBodyShare ?? 0) * 100)}/${Math.round((cp300?.hpBodyShare ?? 0) * 100)}%)`,
  );
  // Direct same-stage legendary 3-piece check at S150 and S300 (equipment share ~15%-25%)
  const equipShareErrors = [];
  for (const [st, lv, upg, biome] of [
    [150, 77, 65, 'icefield'],
    [300, 140, 115, 'sanctum'],
  ]) {
    const h = {
      ...INITIAL_HERO,
      level: lv,
      upgrades: { atkLevel: upg, hpLevel: upg, defLevel: upg, critLevel: 49, aspdLevel: 48 },
    };
    const gear = {
      weapon: createEquipmentItem(st, biome, 'weapon', 'legendary'),
      armor: createEquipmentItem(st, biome, 'armor', 'legendary'),
      accessory: createEquipmentItem(st, biome, 'accessory', 'legendary'),
    };
    const bodySt = computeHeroStats(h, EMPTY_EQUIPPED, false);
    const fullSt = computeHeroStats(h, gear, false);
    const atkBody = bodySt.atk / fullSt.atk;
    const hpBody = bodySt.maxHp / fullSt.maxHp;
    const defBody = bodySt.def / fullSt.def;
    if (atkBody < 0.72 || hpBody < 0.72 || defBody < 0.72 || atkBody > 0.88 || hpBody > 0.88) {
      equipShareErrors.push(
        `S${st} A/D/H=${Math.round(atkBody * 100)}/${Math.round(defBody * 100)}/${Math.round(hpBody * 100)}%`,
      );
    }
  }
  assert(
    equipShareErrors.length === 0,
    `Same-stage legendary 3-piece keeps hero body dominant >=72% (errors: ${equipShareErrors.join('; ') || 'none'})`,
  );

  // Phase 1: Stage-tiered drop rates (online normal/elite/boss & offline sync)
  const sampleDrops = (fn, n = 20000) => {
    const counts = { none: 0, common: 0, rare: 0, epic: 0, legendary: 0 };
    for (let i = 0; i < n; i += 1) {
      const r = fn();
      counts[r ?? 'none'] += 1;
    }
    return Object.fromEntries(Object.entries(counts).map(([k, v]) => [k, v / n]));
  };
  const s15Norm = sampleDrops(() => rollDropRarityForStage(15, 'normal', false));
  const s15Off = sampleDrops(() => rollNormalDropRarityForStage(15));
  const s15Elite = sampleDrops(() => rollEquipmentDrop(15, 'normal', true)?.rarity ?? null);
  const s20Boss = sampleDrops(() => rollDropRarityForStage(20, 'major_boss'));
  const s45Norm = sampleDrops(() => rollDropRarityForStage(45, 'normal', false));
  const s45Elite = sampleDrops(() => rollDropRarityForStage(45, 'normal', true));
  const s40Boss = sampleDrops(() => rollDropRarityForStage(40, 'major_boss'));
  const s50Mega = sampleDrops(() => rollDropRarityForStage(50, 'mega_boss'));
  const s100Mega = sampleDrops(() => rollDropRarityForStage(100, 'mega_boss'));
  const s150Mega = sampleDrops(() => rollDropRarityForStage(150, 'mega_boss'));
  const totalRate = (d) => 1 - d.none;
  const nearRate = (got, want, tol = 0.015) => Math.abs(got - want) <= tol;
  assert(
    s15Norm.epic === 0 &&
      s15Norm.legendary === 0 &&
      s15Off.epic === 0 &&
      s15Off.legendary === 0 &&
      s15Elite.epic === 0 &&
      s15Elite.legendary === 0 &&
      s20Boss.epic === 0 &&
      s20Boss.legendary === 0 &&
      nearRate(s15Norm.common, 0.1) &&
      nearRate(s15Norm.rare, 0.02, 0.008) &&
      nearRate(s15Off.common, 0.1) &&
      nearRate(s20Boss.common, 0.25, 0.02) &&
      nearRate(s20Boss.rare, 0.6, 0.02),
    `S1-30 normal/offline/elite/major_boss strictly drop 0% epic/legendary (S15 norm=${(totalRate(s15Norm) * 100).toFixed(1)}%, off=${(totalRate(s15Off) * 100).toFixed(1)}%, S20 boss=${(totalRate(s20Boss) * 100).toFixed(1)}%)`,
  );
  assert(
    s45Norm.legendary === 0 &&
      s45Elite.legendary === 0 &&
      s40Boss.legendary === 0 &&
      nearRate(totalRate(s15Elite), 0.12 * ELITE_DROP_RATE_MULT, 0.015) &&
      nearRate(totalRate(s45Elite), 0.125 * ELITE_DROP_RATE_MULT, 0.015) &&
      nearRate(s40Boss.epic, 0.25, 0.02),
    `S31-60 drops 0% legendary & elites scale strictly 1.5x without tier-skipping (S15 elite=${(totalRate(s15Elite) * 100).toFixed(1)}%, S45 elite=${(totalRate(s45Elite) * 100).toFixed(1)}%)`,
  );
  assert(
    s50Mega.none === 0 &&
      s50Mega.common === 0 &&
      s50Mega.rare === 0 &&
      nearRate(s50Mega.epic, 0.9, 0.015) &&
      nearRate(s50Mega.legendary, 0.1, 0.015) &&
      s100Mega.none === 0 &&
      nearRate(s100Mega.epic, 0.75, 0.015) &&
      nearRate(s100Mega.legendary, 0.25, 0.015) &&
      s150Mega.none === 0 &&
      nearRate(s150Mega.epic, 0.55, 0.015) &&
      nearRate(s150Mega.legendary, 0.45, 0.015),
    `Mega Boss drop tiers match 100% drop S50(90/10), S100(75/25), S150+(55/45) (got ${(s50Mega.epic * 100).toFixed(1)}/${(s50Mega.legendary * 100).toFixed(1)}, ${(s100Mega.epic * 100).toFixed(1)}/${(s100Mega.legendary * 100).toFixed(1)}, ${(s150Mega.epic * 100).toFixed(1)}/${(s150Mega.legendary * 100).toFixed(1)})`,
  );
  // Offline 24h at S20 must also yield 0% epic/legendary items
  const off24S20 = computeOfflineSummary(86400, {
    stage: 20,
    hero: { ...INITIAL_HERO, level: 25, exp: 0 },
    equipped: EMPTY_EQUIPPED,
    equippedSkillSlots: ['heavy_cleave', 'whirlwind', 'war_cry'],
    dismantleRarities: { common: false, rare: false, epic: false, legendary: false },
  });
  assert(
    getStageDropRates(19, 'normal').epic === 0 &&
      off24S20.keptItems.every((i) => i.rarity === 'common' || i.rarity === 'rare'),
    `Offline 24h at S20 (farms S19) never drops epic/legendary (kept=${off24S20.keptItems.length})`,
  );
  assert(
    cp300 && cp300.maxMitDmg > 10,
    `Stage 300 Mega Boss deals meaningful mitigated damage (${cp300?.maxMitDmg})`,
  );
  // Enemy 3D Rig & R3F Zero-Leakage Guardrails
  const enemyModelSrc = fs.readFileSync(path.join(root, 'modules/enemies/EnemyModel.tsx'), 'utf8');
  assert(
    enemyModelSrc.includes('key={enemyId}'),
    'EnemyModel enforces key={enemyId} to prevent R3F material/transform leakage across swaps',
  );
  const { BIOME_ORDER } = await server.ssrLoadModule('/src/modules/world/worldData.ts');
  const { ENEMY_TEMPLATES } = await server.ssrLoadModule('/src/modules/enemies/enemyData.ts');
  const { ENEMY_RIG_PROFILES } = await server.ssrLoadModule('/src/modules/enemies/enemyRig.ts');
  const allEnemyIds = Object.keys(ENEMY_TEMPLATES);
  const missingRigProfiles = allEnemyIds.filter((id) => !ENEMY_RIG_PROFILES[id]);
  assert(
    allEnemyIds.length === BIOME_ORDER.length * 9 && missingRigProfiles.length === 0,
    `All ${allEnemyIds.length} enemies have articulated rig profiles (missing: ${missingRigProfiles.length})`,
  );

  // V7.3 Skills Bulk +5, High-Power Dismantle Protection & Portal-Synced Weather checks
  useGameStore.setState((s) => ({
    party: [{ ...s.party[0], level: 20 }],
    ...skillKit({ level: 1 }),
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
    ...skillKit({ level: 1, slots: ['war_cry', 'heavy_cleave', null] }),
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
  const { logUnlockedSkills } = await server.ssrLoadModule('/src/modules/combat/combatPhases.ts');
  const lv2Logs = logUnlockedSkills(1, 2, []);
  assert(
    lv2Logs.length === 1 && lv2Logs[0].message.includes('重劈斬') && useGameStore.getState().equippedSkillSlots.every((x) => x === null),
    'Lv.1 -> Lv.2 level-up does NOT auto-equip heavy_cleave (requires manual learn + equip)',
  );
  useGameStore.setState((s) => ({
    party: [{ ...s.party[0], level: 2 }],
    ...skillKit({ level: 1, slots: [null, null, null] }),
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
    getStageWaveConfig(5).packSize === 1 && getStageWaveConfig(5).wavesInStage === 5 &&
      [6, 7, 8, 9].every((st) => getStageWaveConfig(st).packSize === 2 && getStageWaveConfig(st).wavesInStage === 3) &&
      getStageWaveConfig(15).packSize === 2 &&
      getStageWaveConfig(55).packSize === 3 &&
      getStageWaveConfig(10).escortCount === 0 &&
      getStageWaveConfig(20).escortCount === 1 &&
      getStageWaveConfig(50).escortCount === 2,
    'Stage wave config matches S1-5(5x1), S6-50(3x2), S51+(2x3), Boss escorts S10(0)/S20(1)/S50(2)',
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
      ...skillKit({ level: 5 }),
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

  // V7.14 Shared price, two builds, re-allocation, Boss traits & Elites
  const buildTotal = heroBuilds.getBuildTotal;
  const totalsEqual = () => {
    const { mob, boss } = useGameStore.getState().party[0].builds;
    return buildTotal(mob) === buildTotal(boss);
  };
  const setupHero = (levels, stage) => {
    useGameStore.getState().resetNewGame();
    const enemies = createEnemyWaveForStage(stage, 0);
    useGameStore.setState((s) => {
      const base = { ...s.party[0], level: 25, upgrades: { ...s.party[0].upgrades, ...levels } };
      delete base.builds;
      const hero = heroBuilds.syncHeroBuild(base, stage);
      const hp = computeHeroStats(hero, s.equipped, false).maxHp;
      return {
        stage, maxStageReached: stage, enemies, enemy: enemies[0], gold: 1e12,
        autoCastSkills: false, party: [{ ...hero, hp }],
      };
    });
  };
  const levels15 = { atkLevel: 15, hpLevel: 15, defLevel: 15 };

  setupHero({ atkLevel: 20, hpLevel: 14, defLevel: 10 }, 12);
  const goldA = useGameStore.getState().gold;
  useGameStore.getState().upgradeStatBulk('defLevel', 3);
  const paid = goldA - useGameStore.getState().gold;
  const wantPaid = [44, 45, 46].reduce((acc, n) => acc + getUpgradeCost(Math.floor(n / 3)), 0);
  assert(paid === wantPaid, `ATK/HP/DEF share one price that steps every 3 levels (${paid} = ${wantPaid})`);

  setupHero(levels15, 12);
  const g = () => useGameStore.getState();
  g().upgradeStatBulk('atkLevel', 2);
  const mirrored = JSON.stringify(g().party[0].builds.mob) === JSON.stringify(g().party[0].builds.boss);
  const enabled = g().setBossBuildEnabled(true);
  g().upgradeStatBulk('hpLevel', 2, 'mob');
  g().upgradeStatBulk('defLevel', 1, 'boss');
  const { mob: mob1, boss: boss1 } = g().party[0].builds;
  assert(
    mirrored && enabled && totalsEqual() && boss1.free === 2 && mob1.free === 1 && boss1.hpLevel === 15,
    `Boss build mirrors until enabled, then each purchase gives the other build a free point (mob ${mob1.free}, boss ${boss1.free})`,
  );

  const goldBeforeReset = g().gold;
  const totalBefore = buildTotal(g().party[0].builds.boss);
  const firstOk = g().resetBuild('boss');
  const firstFee = goldBeforeReset - g().gold;
  for (const k of ['hpLevel', 'defLevel', 'atkLevel']) g().placeBuildPoints('boss', k, 99);
  const heroNow = g().party[0];
  let spent = 0;
  for (let i = 3; i < totalBefore; i += 1) spent += getUpgradeCost(Math.floor(i / 3));
  const goldBeforeSecond = g().gold;
  const secondOk = g().resetBuild('boss');
  const secondFee = goldBeforeSecond - g().gold;
  assert(
    firstOk && firstFee === 0 && secondOk && secondFee === Math.round(spent * 0.02),
    `First re-allocation is free, the next costs 2% of all upgrade gold (${secondFee})`,
  );
  assert(
    heroNow.builds.boss.hpLevel === 25 &&
      heroNow.builds.boss.free === 0 &&
      totalBefore === buildTotal(g().party[0].builds.boss) &&
      totalsEqual(),
    `Re-allocation never loses or duplicates points (${totalBefore} kept, cap Lv.25 respected)`,
  );
  useGameStore.setState({ gold: 0 });
  g().placeBuildPoints('boss', 'hpLevel', 99);
  g().placeBuildPoints('boss', 'defLevel', 99);
  assert(g().resetBuild('boss') === false, 'Re-allocation is refused without enough gold');

  useGameStore.setState((s) => ({
    gold: 1e12, stage: 9, killsInStage: 4, enemies: s.enemies.map((e) => ({ ...e, hp: 0 })),
  }));
  const applied = (id) => g().party[0].upgrades.hpLevel === g().party[0].builds[id].hpLevel;
  const walk = () => {
    for (let i = 0; i < 80 && g().combatPhase !== 'fighting'; i += 1) g().stepSimulation(0.05);
  };
  g().stepSimulation(0.05);
  walk();
  const onBoss = g().stage === 10 && applied('boss') && g().party[0].hp === g().getHeroStats().maxHp;
  const blockedLive =
    !g().resetBuild('mob') && !g().resetBuild('boss') && !g().setBossBuildEnabled(false);
  useGameStore.setState({ combatPhase: 'defeated' });
  const allowedDefeated = g().resetBuild('boss');
  g().placeBuildPoints('boss', 'hpLevel', 99);
  g().placeBuildPoints('boss', 'defLevel', 99);
  g().retryCurrentStage();
  useGameStore.setState((s) => ({ enemies: s.enemies.map((e) => ({ ...e, hp: 0 })) }));
  g().stepSimulation(0.05);
  walk();
  assert(
    onBoss && g().stage === 11 && applied('mob') && !applied('boss'),
    'Boss build is applied automatically on S10 and the mob build again on S11',
  );
  assert(
    blockedLive && allowedDefeated,
    'Re-allocation and toggling are blocked in a live Boss fight but allowed after a defeat',
  );

  const buildsJson = JSON.stringify(g().party[0].builds);
  const buildCode = g().exportSaveCode();
  const persisted = JSON.parse(storage.get('rod-idle-3d-save-v2')).state.party[0].builds;
  g().resetNewGame();
  const resetClean = JSON.stringify(g().party[0].builds) === JSON.stringify(INITIAL_HERO.builds);
  g().importSaveCode(buildCode);
  assert(
    resetClean && JSON.stringify(g().party[0].builds) === buildsJson && JSON.stringify(persisted) === buildsJson,
    'Builds survive localStorage and export/import, and reset-game clears them',
  );

  const oldHero = { ...INITIAL_HERO, level: 22, hp: 300, upgrades: { atkLevel: 14, hpLevel: 12, defLevel: 9, critLevel: 10, aspdLevel: 8 } };
  delete oldHero.builds;
  g().importSaveCode(btoa(unescape(encodeURIComponent(JSON.stringify({ stage: 20, party: [oldHero] })))));
  const migrated = g().party[0];
  assert(
    JSON.stringify(migrated.upgrades) === JSON.stringify(oldHero.upgrades) &&
      JSON.stringify(migrated.builds.mob) === JSON.stringify(migrated.builds.boss) &&
      buildTotal(migrated.builds.mob) === 35 &&
      !migrated.builds.bossEnabled &&
      !migrated.builds.freeResetUsed,
    'Old save on a Boss stage loads without loss: Boss build is a disabled copy',
  );
  const brokenBuilds = { mob: { atkLevel: null, hpLevel: 12, defLevel: 9, free: -5 }, boss: { atkLevel: 14, hpLevel: 12, defLevel: 9, free: 0 }, bossEnabled: true };
  g().importSaveCode(btoa(unescape(encodeURIComponent(JSON.stringify({ stage: 12, party: [{ ...oldHero, builds: brokenBuilds }] })))));
  assert(
    totalsEqual() && buildTotal(g().party[0].builds.mob) === 35 && g().party[0].builds.mob.free === 13,
    'Damaged builds are repaired with free points instead of losing levels',
  );
  const beforeNaN = JSON.stringify(g().party[0].builds);
  const placedNaN = g().placeBuildPoints('mob', 'atkLevel', NaN);
  assert(
    placedNaN === 0 && JSON.stringify(g().party[0].builds) === beforeNaN,
    `Placing an invalid number of points changes nothing (placed ${placedNaN})`,
  );

  // Missing or partial upgrades must load with living HP, from a save code and from localStorage
  const damagedErrors = [];
  for (const [name, upgrades] of [['none', undefined], ['atk only', { atkLevel: 5 }]]) {
    const damagedHero = { ...oldHero, upgrades };
    const isHealthy = () => {
      const { hp, upgrades: up } = g().party[0];
      return (
        hp > 0 && hp <= g().getHeroStats().maxHp && up.atkLevel === (upgrades?.atkLevel ?? 1) &&
        [up.hpLevel, up.defLevel, up.critLevel, up.aspdLevel].every((lv) => lv === 1)
      );
    };
    g().resetNewGame();
    try {
      const code = btoa(unescape(encodeURIComponent(JSON.stringify({ stage: 20, party: [damagedHero] }))));
      if (!g().importSaveCode(code) || !isHealthy()) damagedErrors.push(`import ${name}`);
    } catch (err) {
      damagedErrors.push(`import ${name}: ${err.message}`);
    }
    g().resetNewGame();
    const saved = JSON.parse(storage.get('rod-idle-3d-save-v2'));
    saved.state = { ...saved.state, stage: 20, party: [damagedHero] };
    storage.set('rod-idle-3d-save-v2', JSON.stringify(saved));
    await useGameStore.persist.rehydrate();
    if (g().stage !== 20 || !g().showTitleScreen || !isHealthy()) damagedErrors.push(`rehydrate ${name}`);
  }
  assert(
    damagedErrors.length === 0,
    `Saves with missing upgrades load with living HP (failed: ${damagedErrors.join('; ') || 'none'})`,
  );

  // Importing while walking to another stage must drop that trip
  g().resetNewGame();
  g().debugJumpStage(20);
  const wasWalking = g().pendingStage === 20;
  g().importSaveCode(btoa(unescape(encodeURIComponent(JSON.stringify({ stage: 3, party: [oldHero] })))));
  assert(
    wasWalking && g().stage === 3 && g().combatPhase === 'fighting' &&
      g().phaseTimer === 0 && !g().portalFlashed &&
      [g().pendingStage, g().pendingBiomeId, g().pendingBiomeName, g().pendingWeather].every((v) => v === null),
    'Importing a save mid-walk clears the pending trip',
  );
  const { NextBossCard } = await server.ssrLoadModule('/src/modules/hero/NextBossCard.tsx');
  // Server rendering reads the store's initial state
  Object.assign(useGameStore.getInitialState(), {
    stage: 3, pendingStage: 20, combatPhase: 'fighting', isFarmingFallback: false,
  });
  const hintText = renderToStaticMarkup(createElement(NextBossCard)).replace(/<[^>]+>/g, '');
  assert(
    hintText.includes('第 10 關 Boss'),
    `Next-Boss card ignores a stale pending stage outside of walking (${hintText})`,
  );

  const {
    BOSS_ATK_MULT_BY_STAGE, computeEnemyHitDamage, computeEnemyRegenHp, computeHitOnEnemy,
    getBossAtkMultiplier, getBossTrait, getEnemySkillCadence,
  } = enemyTraits;
  const traitOrder = [10, 20, 30, 40, 50, 60, 150, 160, 170, 180, 190, 200, 210, 300].map((st) => getBossTrait(st) ?? 'none').join(',');
  assert(
    traitOrder === 'none,armor,flurry,crush,regen,armor,flurry,thorns,armor,berserk,flurry,crush,regen,berserk',
    `Boss traits keep 4-trait cycle S20-S150 and expand to 6-trait cycle from S160 (${traitOrder})`,
  );
  assert(
    Object.keys(BOSS_ATK_MULT_BY_STAGE).length === 30 &&
      getBossAtkMultiplier(10) === 1.6 && getBossAtkMultiplier(70) === BOSS_ATK_MULT_BY_STAGE[70] &&
      getBossAtkMultiplier(310) === enemyTraits.UNCALIBRATED_ENDLESS_BOSS_ATK_MULT.flurry,
    'Boss ATK multipliers cover S10-S300 and reuse calibrated endless values beyond',
  );
  assert(
    createEnemyWaveForStage(50, 0).slice(1).every((e) => e.isEscort && !e.trait),
    'Boss escorts carry no trait',
  );

  const earlyElites = { 3: 'crush', 5: 'flurry', 7: 'armor', 9: 'regen' };
  let eliteErrors = 0;
  for (let st = 1; st <= 160; st += 1) {
    const { wavesInStage } = getStageWaveConfig(st);
    for (let w = 0; w < wavesInStage; w += 1) {
      createEnemyWaveForStage(st, w).forEach((e, i) => {
        const isEliteStage = st in earlyElites || (st >= 15 && st % 10 === 5);
        const want = isEliteStage && w === wavesInStage - 1 && i === 0;
        if (Boolean(e.isElite) !== want || (want && e.trait !== (earlyElites[st] ?? getBossTrait(st + 5)))) eliteErrors += 1;
      });
    }
  }
  assert(eliteErrors === 0, 'Elites are only the first enemy of the last wave on S3, S5, S7, S9, S15, S25, S35...');

  const hitCase = { raw: 1000, heroDef: 500, heroMaxHp: 4000 };
  const near = (a, b) => Math.abs(a - b) <= 0.5;
  assert(
    near(computeHitOnEnemy(100, { trait: 'armor', maxHp: 10000 }), 10000 / 400) &&
      near(computeHitOnEnemy(100, { trait: 'armor', isElite: true, maxHp: 10000 }), 10000 / 300) &&
      computeHitOnEnemy(0.01, { trait: 'armor', maxHp: 10000 }) === 1 &&
      near(computeEnemyHitDamage({ ...hitCase, trait: 'flurry', isSkill: false }), (1 / 2.1) * 480) &&
      near(computeEnemyHitDamage({ ...hitCase, trait: 'flurry', isSkill: true }), (1 / 2.1) * 760) &&
      computeEnemyHitDamage({ ...hitCase, trait: 'crush', isSkill: false }) === computeMitigatedDamage(1000, 275) &&
      computeEnemyHitDamage({ ...hitCase, trait: 'crush', isSkill: true }) === computeMitigatedDamage(1420, 190) &&
      near(computeEnemyRegenHp({ trait: 'regen', hp: 500, maxHp: 1000 }, 1), 517) &&
      computeEnemyRegenHp({ trait: 'regen', hp: 999, maxHp: 1000 }, 1) === 1000 &&
      computeEnemyRegenHp({ trait: 'regen', hp: 0, maxHp: 1000 }, 1) === 0,
    'Trait formulas match the design (armor, flurry, crush, regen)',
  );

  // Delayed ranged hits must use the same trait rules as direct hits (S80 crush Pharaoh, S150 flurry Frost Dragon)
  const rangedErrors = [80, 150].filter((st) => {
    setupHero(levels15, st);
    const spawned = g().enemies[0];
    const boss = {
      ...spawned,
      attackCount: getEnemySkillCadence(spawned) - 1,
      attackAcc: spawned.attackInterval,
    };
    useGameStore.setState({ enemies: [boss], enemy: boss, heroActionLockRemaining: 9 });
    const { def, maxHp } = g().getHeroStats();
    g().stepSimulation(0.05);
    const queued = g().pendingEnemyHits[0]?.trait === boss.trait;
    for (let i = 0; i < 6; i += 1) g().stepSimulation(0.05);
    const shown = g().floatingDamages.find((d) => d.isHeroDamage)?.amount;
    const want = computeEnemyHitDamage({
      raw: boss.atk * ENEMY_SKILLS[boss.id].multiplier,
      isSkill: true,
      trait: boss.trait,
      heroDef: def,
      heroMaxHp: maxHp,
      activeAffixes: equipmentAffixes.getActiveAffixes(g().equipped),
      sealActive: equipmentAffixes.isMegaBossSealActive(st, boss.tier, g().equipped),
    });
    return !queued || shown !== want;
  });
  assert(rangedErrors.length === 0, `Delayed ranged Boss skills keep their trait (failed: ${rangedErrors.join(',') || 'none'})`);

  // V7.15 Boss HP multipliers, trait placement, defeat report
  const hpTable = enemyTraits.BOSS_HP_MULT_BY_STAGE;
  const wantHpTable = [0.66, 0.82, 0.88, 0.56, 0.6, 0.9, 0.82, 0.64, 0.56, 1.1, 1.0, 0.7, 0.54, 0.64];
  const { getBossHpMultiplier } = enemyTraits;
  const hpWithout = (st, i) => {
    const wave = createEnemyWaveForStage(st, 0);
    const keep = hpTable[st];
    hpTable[st] = 1;
    const plain = createEnemyWaveForStage(st, 0);
    hpTable[st] = keep;
    return [wave[i].maxHp, plain[i].maxHp];
  };
  const [boss100, plain100] = hpWithout(100, 0);
  // V7.19: an armor Boss fights alone from S60, so the escort comes from the regen Boss of S90
  const [escort90, plainEscort90] = hpWithout(90, 1);
  assert(
    wantHpTable.every((v, i) => getBossHpMultiplier(20 + i * 10) === v) &&
      Object.keys(hpTable).length === 29 &&
      getBossHpMultiplier(10) === 1 && getBossHpMultiplier(55) === 1 &&
      getBossHpMultiplier(310) === enemyTraits.UNCALIBRATED_ENDLESS_BOSS_HP_MULT.flurry &&
      Math.abs(boss100 / plain100 - hpTable[100]) < 0.001 && escort90 === plainEscort90,
    `Boss HP multipliers cover S20-S300, reuse calibrated endless values beyond, and touch only the Boss (S100 x${(boss100 / plain100).toFixed(2)})`,
  );

  const { describeTraitPlacement, getTraitBuildLabel, isBuildMismatched, placeFreePointsByTrait } = await server.ssrLoadModule(
    '/src/modules/hero/traitBuild.ts',
  );
  const {
    MAX_DEFEAT_SUGGESTIONS, createDefeatReport, getDefeatSuggestions, getDefeatSummary, getDefeatVerdict,
  } = await server.ssrLoadModule('/src/modules/combat/defeatReport.ts');
  const makeHero = (level, build) => ({
    ...INITIAL_HERO,
    level,
    upgrades: { ...INITIAL_HERO.upgrades, critLevel: level, aspdLevel: level },
    builds: { mob: { ...build }, boss: { ...build }, bossEnabled: true, bossSplit: true, freeResetUsed: true },
  });
  const placed = (level, build, trait) => {
    const { builds, count } = placeFreePointsByTrait(makeHero(level, build), 'boss', trait);
    const { atkLevel, hpLevel, defLevel, free } = builds.boss;
    return `${atkLevel}/${hpLevel}/${defLevel}/${free}:${count}:${builds.mob.free}`;
  };
  const empty38 = { atkLevel: 1, hpLevel: 1, defLevel: 1, free: 35 };
  const placeResults = [
    placed(40, empty38, 'armor'),
    placed(40, empty38, 'flurry'),
    placed(10, { atkLevel: 10, hpLevel: 2, defLevel: 9, free: 12 }, 'crush'),
    placed(40, { atkLevel: 5, hpLevel: 5, defLevel: 20, free: 0 }, 'regen'),
  ].join(' ');
  assert(
    placeResults === '15/15/8/0:35:35 15/8/15/0:35:35 10/10/10/3:9:12 5/5/20/0:0:0',
    `Trait placement spreads only free points 2/2/1, keeps placed points, the level cap and the other build (${placeResults})`,
  );
  assert(
    ['armor', 'crush', 'regen'].every((t) => getTraitBuildLabel(t) === '攻擊＋生命') &&
      getTraitBuildLabel('flurry') === '攻擊＋防禦' &&
      isBuildMismatched({ atkLevel: 13, hpLevel: 13, defLevel: 12, free: 0 }, 'armor', 40) &&
      !isBuildMismatched({ atkLevel: 14, hpLevel: 14, defLevel: 10, free: 0 }, 'armor', 40) &&
      isBuildMismatched({ atkLevel: 14, hpLevel: 14, defLevel: 10, free: 0 }, 'flurry', 40) &&
      !isBuildMismatched({ atkLevel: 40, hpLevel: 40, defLevel: 40, free: 0 }, 'armor', 40),
    'Trait advice names the right attributes and skips a build that a re-allocation cannot improve',
  );
  // V7.16: "does not fit" counts the points a re-allocation would move (at least 3 and 8% of the total)
  const misfit = (atkLevel, hpLevel, defLevel, trait, level = 40) =>
    isBuildMismatched({ atkLevel, hpLevel, defLevel, free: 0 }, trait, level);
  assert(
    misfit(26, 13, 21, 'regen') && misfit(34, 13, 13, 'armor') && !misfit(24, 24, 12, 'armor') &&
      !misfit(22, 23, 15, 'armor') && !misfit(3, 3, 3, 'armor') && !misfit(20, 20, 20, 'armor', 20),
    'A build is reported as not fitting only when a re-allocation moves enough points',
  );
  const cappedPlan = describeTraitPlacement({ atkLevel: 40, hpLevel: 32, defLevel: 10, free: 28 }, 'regen', 40);
  const openPlan = describeTraitPlacement(empty38, 'regen', 40);
  assert(
    cappedPlan.points === '攻擊 +0、生命 +8、防禦 +20' &&
      cappedPlan.capNote === '攻擊、生命已達 Lv.40 上限，其餘放防禦' &&
      openPlan.points === '攻擊 +14、生命 +14、防禦 +7' && openPlan.capNote === null,
    `Trait placement tells where points go and why a cap sends them elsewhere (${cappedPlan.points}・${cappedPlan.capNote})`,
  );

  // Lose a real fight: the simulation itself lands the killing blow
  const loseFight = (stage) => {
    setupHero(levels15, stage);
    const wave = g().enemies.map((e, i) => ({ ...e, hp: i === 0 ? Math.round(e.maxHp * 0.12) : 0 }));
    const boss = { ...wave[0], atk: 1e9, attackAcc: wave[0].attackInterval };
    useGameStore.setState((s) => ({
      combatPhase: 'fighting', enemies: [boss, ...wave.slice(1)], enemy: boss, heroActionLockRemaining: 99,
      wavesInStage: getStageWaveConfig(stage).wavesInStage,
      party: [{ ...s.party[0], hp: 10 }],
    }));
    for (let i = 0; i < 60 && g().combatPhase !== 'defeated'; i += 1) g().stepSimulation(0.05);
    return g().defeatReport;
  };
  const report60 = loseFight(60);
  assert(
    g().combatPhase === 'defeated' && report60?.stage === 60 && report60.trait === 'armor' &&
      report60.bossHpPct === 12 && report60.enemiesLeft === 1 && report60.lastHitAmount > 10 &&
      report60.lastHitPct >= 1 && report60.enemyName === g().enemies[0].name &&
      getDefeatSummary(report60) === '🪨 岩甲・Boss 剩 12%・建議攻擊＋生命' &&
      getDefeatVerdict(report60) === '只差一點！',
    `Boss defeat report holds the cause (${report60 && getDefeatSummary(report60)})`,
  );
  // Counts game time of the current wave: the same number of ticks is twice as long at 2x
  const fightSecondsAt = (speed) => {
    setupHero(levels15, 60);
    useGameStore.setState((s) => ({
      combatPhase: 'fighting', speed, bossTimer: 0, heroActionLockRemaining: 99,
      enemies: s.enemies.map((e) => ({ ...e, attackAcc: -999 })), hitStopRemaining: 0,
    }));
    for (let i = 0; i < 100; i += 1) g().stepSimulation(0.05);
    useGameStore.setState((s) => ({
      party: [{ ...s.party[0], hp: 1 }],
      enemies: s.enemies.map((e) => ({ ...e, atk: 1e9, attackAcc: e.attackInterval })),
    }));
    for (let i = 0; i < 20 && g().combatPhase !== 'defeated'; i += 1) g().stepSimulation(0.05);
    return g().defeatReport?.fightSeconds;
  };
  const [seconds1x, seconds2x] = [fightSecondsAt(1), fightSecondsAt(2)];
  useGameStore.setState({ speed: 1 });
  assert(
    seconds1x >= 5 && seconds1x <= 6 && seconds2x >= 10 && seconds2x <= 12,
    `Defeat report counts the seconds fought, at 1x and 2x (${seconds1x}s / ${seconds2x}s)`,
  );

  // A skill hit kills the Boss in the very step an escort kills the hero (S90: armor Bosses have no escorts)
  setupHero(levels15, 90);
  useGameStore.setState((s) => ({
    combatPhase: 'fighting', hitStopRemaining: 0, heroActionLockRemaining: 99,
    pendingSkillHits: [{ skillId: 'whirlwind', delayRemaining: 0, hitIndex: 1 }],
    enemies: s.enemies.map((e, i) => ({
      ...e, atk: 1e9, hp: i === 0 ? 1 : 1e12, maxHp: i === 0 ? e.maxHp : 1e12,
      attackAcc: i === 1 ? e.attackInterval : -999,
    })),
    party: [{ ...s.party[0], hp: 1 }],
  }));
  g().stepSimulation(0.05);
  const sameStep = g().defeatReport;
  assert(
    sameStep?.bossHpPct === 0 && sameStep.enemiesLeft === 2,
    `Defeat report includes the hero damage of the fatal step (Boss ${sameStep?.bossHpPct}%, ${sameStep?.enemiesLeft} left)`,
  );
  const inStorage = storage.get('rod-idle-3d-save-v2');
  const reportCode = g().exportSaveCode();
  const decoded = decodeURIComponent(escape(atob(reportCode)));
  assert(
    !inStorage.includes('defeatReport') && !decoded.includes('defeatReport') && !inStorage.includes('bossHpPct'),
    'Defeat report is never written to localStorage or a save code',
  );
  const clearedBy = {
    retryCurrentStage: () => g().retryCurrentStage(),
    retreatToSafeFarm: () => g().retreatToSafeFarm(),
    selectFarmMapStage: () => g().selectFarmMapStage(58),
    importSaveCode: () => g().importSaveCode(reportCode),
    resetNewGame: () => g().resetNewGame(),
  };
  const notCleared = Object.keys(clearedBy).filter((name) => {
    const had = loseFight(60) !== null;
    clearedBy[name]();
    return !had || g().defeatReport !== null;
  });
  assert(notCleared.length === 0, `Defeat report is cleared by retry, retreat, map, import and reset (left by: ${notCleared.join(',') || 'none'})`);

  const report58 = loseFight(58);
  assert(
    report58.trait === null && report58.bossHpPct === null && report58.wave === 1 && report58.wavesInStage === 2 &&
      getDefeatSummary(report58) === `第 58 關・第 1/2 波，敗於${report58.killerName}`,
    `Normal-stage defeat report shows the wave and no trait (${getDefeatSummary(report58)})`,
  );
  const pct = (enemy) =>
    createDefeatReport(
      { stage: 60, killsInStage: 0, wavesInStage: 1, enemies: [{ ...g().enemies[0], tier: 'major_boss', ...enemy }], equipped: EMPTY_EQUIPPED, bossTimer: 0 },
      INITIAL_HERO, 'x', [],
    ).bossHpPct;
  assert(pct({ hp: 1, maxHp: 1e6 }) === 1, 'A Boss that survived never reads as 0% left');

  const allSkills = ['heavy_cleave', 'whirlwind', 'war_cry'];
  // Every skill learned and the set for an armor Boss with all points spent, so only the named problem is left
  const fitKit = (change = {}) => {
    const set = { ...createTraitSkillSet('armor', 40), ...change };
    return { learnedSkills: getUnlockedSkills(40), skillSets: { mob: set, boss: set } };
  };
  const goodBuild = { atkLevel: 14, hpLevel: 14, defLevel: 10, free: 0 };
  const evenBuild = { atkLevel: 13, hpLevel: 13, defLevel: 12, free: 0 };
  const adviceState = (hero, extra = {}) => ({
    hero, gold: 0, equipped: EMPTY_EQUIPPED, inventory: [], ...fitKit(), materials: 0, maxStageReached: 60,
    dismantleRarities: { common: true, rare: true, epic: false, legendary: false }, ...extra,
  });
  const ids = (report, state) => getDefeatSuggestions(report, state).map((x) => `${x.id}:${x.action}`).join(' ');
  const betterItem2 = () => ({ uid: 'b2', slot: 'weapon', rarity: 'common', stageFound: 50, powerScore: 99999 });
  const betterItem = { uid: 'better', slot: 'weapon', powerScore: 999 };
  const noBossBuild = (hero) => ({ ...hero, builds: { ...hero.builds, bossEnabled: false } });
  const wornAt = (powerScore) =>
    Object.fromEntries(['weapon', 'armor', 'accessory'].map((slot) => [slot, { uid: `${slot}${powerScore}`, slot, rarity: 'epic', stageFound: 50, powerScore: powerScore * 10 }]));
  const junk = (n, rarity = 'common') =>
    Array.from({ length: n }, (_, i) => ({ uid: `j${i}`, slot: 'weapon', rarity, stageFound: 50, powerScore: 1 }));
  const adviceErrors = [
    ['all, capped at 3', ids(report60, adviceState(makeHero(40, { ...goodBuild, free: 9 }), { gold: 1e9, inventory: [betterItem], ...fitKit({ levels: createFreshSkillSet().levels }) })),
      'free_points:place_by_trait gear:auto_equip skills:open_skills'],
    ['gold before boss build', ids(report60, adviceState(noBossBuild(makeHero(40, goodBuild)), { gold: 1e9 })), 'boss_build:open_boss_card gold:open_hero'],
    ['Boss build off, points do not fit', ids(report60, adviceState(noBossBuild(makeHero(40, evenBuild)), { gold: 1e9 })), 'boss_build:open_boss_card gold:open_hero'],
    ['mismatch paid', ids(report60, adviceState(makeHero(40, evenBuild), { gold: 1e9 })), 'mismatch:open_boss_card gold:open_hero'],
    ['craft comes before mismatch', ids(report60, adviceState(makeHero(40, evenBuild), { gold: 1e9, materials: 99 })), 'craft:open_craft mismatch:open_boss_card gold:open_hero'],
    ['craft without materials', ids(report60, adviceState(makeHero(40, goodBuild), { gold: 1e4, materials: 1 })), 'gold:open_hero'],
    ['craft not reached yet', ids(report60, adviceState(makeHero(40, goodBuild), { gold: 1e9, materials: 99, maxStageReached: 50, equipped: wornAt(400) })), 'gold:open_hero'],
    ['craft no better than the bag', ids(report60, adviceState(makeHero(40, goodBuild), { gold: 1e9, materials: 99, maxStageReached: 50, equipped: wornAt(1), inventory: [400].flatMap((p) => Object.values(wornAt(p))) })), 'gear:auto_equip gold:open_hero'],
    ['full bag', ids(report60, adviceState(makeHero(40, goodBuild), { equipped: wornAt(400), inventory: junk(30) })), 'dismantle:dismantle'],
    ['a few items that buy no level', ids(report60, adviceState(makeHero(40, goodBuild), { gold: 0, equipped: wornAt(400), inventory: [{ ...junk(1)[0], stageFound: 1 }] })), 'farm:farm'],
    ['bag not full, but the gold buys a level', ids(report60, adviceState(makeHero(40, goodBuild), { equipped: wornAt(400), inventory: junk(29) })), 'dismantle:dismantle'],
    ['full bag, nothing ticked', ids(report60, adviceState(makeHero(40, goodBuild), { equipped: wornAt(400), inventory: junk(30, 'epic') })), 'farm:farm'],
    ['mismatch too poor', ids(report60, adviceState(makeHero(40, evenBuild))), 'mismatch:farm'],
    ['nothing left', ids(report60, adviceState(makeHero(40, goodBuild))), 'farm:farm'],
    ['unequipped skill', ids(report60, adviceState(makeHero(40, goodBuild), fitKit({ slots: ['iron_bulwark', 'sunder_thrust', null] }))), 'skills:open_skills'],
    ['normal stage', ids(report58, adviceState(makeHero(40, { ...evenBuild, free: 4 }))), 'free_points:open_hero'],
  ].filter(([, got, want]) => got !== want);
  assert(
    MAX_DEFEAT_SUGGESTIONS === 3 && adviceErrors.length === 0,
    `Defeat suggestions keep their priority order, actions and limit (wrong: ${JSON.stringify(adviceErrors)})`,
  );

  // The salvage advice must promise exactly what one tap pays
  setupHero(levels15, 60);
  useGameStore.setState({ equipped: wornAt(400), inventory: [...junk(31), betterItem2(), ...junk(1, 'epic')], dismantleRarities: { common: true, rare: true, epic: false, legendary: false } });
  const salvageText = getDefeatSuggestions(report60, { ...adviceState(makeHero(40, goodBuild)), equipped: g().equipped, inventory: g().inventory.filter((i) => i.uid !== 'b2') })[0]?.text ?? '';
  const salvaged = g().dismantleByRarities(['common', 'rare']);
  assert(
    salvaged.count === 31 && g().inventory.length === 2 && salvageText.includes('分解 31 件') &&
      salvageText.replace(/,/g, '').includes(String(salvaged.goldGain)),
    `Salvage advice shows the real gold and never takes a stronger item (${salvageText} / ${salvaged.goldGain})`,
  );
  useGameStore.setState({ equipped: EMPTY_EQUIPPED, inventory: [] });

  // V7.16: only the two retry actions make the skills ready
  const busySkills = () => ({
    skills: Object.fromEntries(Object.entries(g().skills).map(([id, sk]) => [id, { ...sk, cooldownRemaining: 5 }])),
    warCryRemaining: 4,
  });
  const cooldowns = () => [...allSkills.map((id) => g().skills[id].cooldownRemaining), g().warCryRemaining].join('/');
  const afterDefeat = (action) => {
    loseFight(60);
    useGameStore.setState({ ...busySkills(), maxStageReached: 60 });
    action();
    return cooldowns();
  };
  const readiness = {
    retryCurrentStage: afterDefeat(() => g().retryCurrentStage()),
    retryBoss: afterDefeat(() => g().retryBoss()),
    retreatToSafeFarm: afterDefeat(() => g().retreatToSafeFarm()),
    selectFarmMapStage: afterDefeat(() => g().selectFarmMapStage(58)),
  };
  readiness.retryTwice = afterDefeat(() => {
    g().retryCurrentStage();
    useGameStore.setState(busySkills());
    g().retryCurrentStage();
    g().retryBoss();
  });
  readiness.pickThenChallenge = afterDefeat(() => {
    g().selectFarmMapStage(59);
    g().retryBoss();
  });
  readiness.farmThenRetry = afterDefeat(() => {
    g().retreatToSafeFarm();
    g().retryCurrentStage();
  });
  setupHero(levels15, 59);
  useGameStore.setState({
    ...busySkills(), combatPhase: 'walking', phaseTimer: 0.01, phaseDuration: 1.5, hitStopRemaining: 0,
    pendingStage: 60, pendingEnemies: enemyData.createEnemyWaveForStage(60, 0),
  });
  for (let i = 0; i < 40 && g().combatPhase !== 'fighting'; i += 1) g().stepSimulation(0.05);
  readiness.walking = cooldowns();
  // A hero who fell and goes elsewhere keeps the other cooldowns but gives up the war cry
  const { SKILLS } = await server.ssrLoadModule('/src/modules/skills/skillsData.ts');
  const left = `5/5/${SKILLS.war_cry.cooldown}/0`;
  const wantReadiness = `0/0/0/0 0/0/0/0 ${left} ${left} 5/5/5/4 ${left} ${left} 5/5/5/4`;
  assert(
    Object.values(readiness).join(' ') === wantReadiness,
    `Skills are ready only when a fallen hero retries, not after farming, a second retry, a stage change or walking in (${JSON.stringify(readiness)})`,
  );

  // Farming with a challenge and a way back every 2 s must not cast more war cries than its cooldown allows
  const castWarCries = (withChallenge) => {
    setupHero(levels15, 60);
    useGameStore.setState((s) => ({
      maxStageReached: 60, speed: 1, warCryRemaining: 0, autoCastSkills: true, ...skillKit({ level: 1 }), party: [{ ...s.party[0], level: 40 }],
    }));
    g().selectFarmMapStage(59);
    let casts = 0;
    let before = 0;
    for (let i = 0; i < 2400; i += 1) {
      if (withChallenge && i % 40 === 0) {
        g().retryBoss();
        g().selectFarmMapStage(59);
      }
      useGameStore.setState((s) => ({ party: [{ ...s.party[0], hp: 1e6 }] }));
      g().stepSimulation(0.05);
      const left = g().warCryRemaining;
      if (left > before + 1) casts += 1;
      before = left;
    }
    return casts;
  };
  const farmCasts = castWarCries(false);
  const challengeCasts = castWarCries(true);
  assert(
    farmCasts > 0 && challengeCasts <= farmCasts + 1,
    `Challenge and back again gives no extra war cry (${farmCasts} casts farming, ${challengeCasts} with a challenge every 2 s, 120 s)`,
  );

  // V7.16: a stage can be picked in the middle of anything
  // V7.21: the hero is not down, so the new stage begins with a short pause and the wave is already waiting
  const pickFrom = (state, target, wait = 0.55) => {
    setupHero(levels15, 60);
    useGameStore.setState({ maxStageReached: 61, combatPhase: 'fighting', ...state });
    const before = { gold: g().gold, exp: g().party[0].exp, bag: g().inventory.length, max: g().maxStageReached };
    g().selectFarmMapStage(target);
    const s = g();
    const wrong = [];
    if (s.stage !== target || !s.isFarmingFallback || s.combatPhase !== 'respawning') wrong.push('stage');
    if (s.killsInStage !== 0 || s.bossTimer !== 0 || s.phaseTimer !== wait || s.hitStopRemaining !== 0) wrong.push('timers');
    if (s.pendingStage !== null || s.pendingEnemies !== s.enemies || s.pendingEnemy !== null || s.pendingBiomeId !== null || s.pendingBiomeName !== null || s.pendingWeather !== null) wrong.push('trip');
    if (s.pendingEnemyHits.length || s.pendingSkillHits.length || s.heroDebuffs.length || s.vfxEvents.length || s.floatingDamages.length) wrong.push('leftovers');
    if (s.defeatReport !== null || s.bossClearBanner !== null || s.enemyTelegraphing || s.enemyNextIsSkill || s.activeEnemySkillName !== null) wrong.push('report');
    if (s.enemies.some((e) => e.hp !== e.maxHp || e.tier !== 'normal') || s.enemies.length !== enemyData.createEnemyWaveForStage(target, 0).length) wrong.push('enemies');
    if (s.gold !== before.gold || s.party[0].exp !== before.exp || s.inventory.length !== before.bag || s.maxStageReached !== before.max) wrong.push('reward');
    return wrong.join('+') || 'ok';
  };
  const picks = [
    pickFrom({
      bossTimer: 12, hitStopRemaining: 0.05, enemyNextIsSkill: true, enemyTelegraphing: true, activeEnemySkillName: 'x',
      heroDebuffs: [{ type: 'silence', remaining: 5, duration: 5 }], pendingEnemyHits: [{ delayRemaining: 1 }],
      pendingSkillHits: [{ skillId: 'whirlwind', delayRemaining: 1, hitIndex: 1 }], vfxEvents: [{ id: 1, type: 'boss_spawn', createdAt: 0 }],
    }, 15),
    pickFrom({ killsInStage: 1, enemies: g().enemies.map((e) => ({ ...e, hp: 0 })) }, 58),
    pickFrom({ combatPhase: 'walking', phaseTimer: 1, pendingStage: 61, pendingEnemies: [], pendingWeather: 'rain', bossClearBanner: { id: 1 } }, 59, 1),
    pickFrom({ combatPhase: 'biome_transition', phaseTimer: 2, pendingStage: 101, pendingBiomeId: 'icefield', pendingBiomeName: 'x' }, 51, 2),
  ];
  setupHero(levels15, 60);
  g().selectFarmMapStage(999);
  assert(
    picks.every((p) => p === 'ok') && g().stage === g().maxStageReached,
    `Picking a stage mid-fight or mid-walk leaves nothing behind, gives nothing and stops at the furthest stage (${picks.join(' ')})`,
  );
  const source = (file) => fs.readFileSync(path.join(root, file), 'utf8');
  const { useTimedConfirm } = await server.ssrLoadModule('/src/shared/ui/useTimedConfirm.ts').catch(() => ({}));
  assert(
    typeof useTimedConfirm === 'function' &&
      !/onClick=\{resetSkills\}/.test(source('shared/ui/AppShellHud.tsx') + source('modules/skills/SkillResetButton.tsx')) &&
      /isUpgrade\s*\?\s*handleCraft\(recipe\.id\)\s*:\s*press\(/.test(source('modules/crafting/CraftingPanel.tsx')) &&
      /onClick=\{handleInstantDismantle\}/.test(source('modules/equipment/EquipmentPanel.tsx')),
    'Skill reset and crafting a worse item need a second press; salvage stays one press',
  );

  const { getPressResult, blockHeldKey } = await server.ssrLoadModule('/src/shared/ui/useTimedConfirm.ts');
  const isBlocked = (repeat) => {
    let blocked = false;
    blockHeldKey({ repeat, preventDefault: () => { blocked = true; } });
    return blocked;
  };
  const unguarded = ['modules/skills/SkillResetButton.tsx', 'modules/crafting/CraftingPanel.tsx', 'modules/combat/StagePicker.tsx']
    .filter((file) => !/onKeyDown=\{[^}]*blockHeldKey\}\s*onClick=\{\(\) =>[^}]*press\(/.test(source(file)));
  assert(
    getPressResult(null, 'a', 0) === 'arm' && getPressResult('b', 'a', 9999) === 'arm' &&
      getPressResult('a', 'a', 299) === 'ignore' && getPressResult('a', 'a', 300) === 'run' &&
      isBlocked(true) && !isBlocked(false) && unguarded.length === 0,
    `A double tap within 0.3 s or a held key never confirms (unguarded: ${unguarded.join() || 'none'})`,
  );
  assert(
    /if \(!canPickStage\) setStagePickerOpen\(false\)/.test(source('modules/world/WorldTopHud.tsx')),
    'The top bar stage picker closes on defeat',
  );

  loseFight(60);
  useGameStore.setState((s) => {
    const b = { atkLevel: 5, hpLevel: 5, defLevel: 5, free: 30 };
    const builds = { mob: { ...b }, boss: { ...b }, bossEnabled: true, bossSplit: true, freeResetUsed: true };
    return { gold: 500, party: [heroBuilds.syncHeroBuild({ ...s.party[0], builds, upgrades: { ...s.party[0].upgrades, atkLevel: 5, hpLevel: 5, defLevel: 5 } }, 60)] };
  });
  const placedCount = g().placeBuildPointsByTrait('boss', 'armor');
  const { mob: mobAfter, boss: bossAfter } = g().party[0].builds;
  assert(
    placedCount === 30 && g().gold === 500 && bossAfter.free === 0 && mobAfter.free === 30 && totalsEqual() &&
      g().party[0].upgrades.atkLevel === bossAfter.atkLevel && g().party[0].hp === 0,
    `Placing by trait costs no gold, changes one build and never revives a fallen hero (${placedCount} points)`,
  );

  let floats = [];
  const { pushDamageFloat } = await server.ssrLoadModule('/src/modules/combat/combatVfxQueue.ts');
  for (let i = 0; i < 6; i += 1) floats = pushDamageFloat(floats, { id: i, amount: 1, createdAt: i * 300, originX: 0, originZ: -2 });
  floats = pushDamageFloat(floats, { id: 9, amount: 1, createdAt: 0, isHeroDamage: true });
  assert(
    floats.map((f) => f.lane).join() === '0,1,2,3,4,0,0',
    `Damage numbers rotate through 5 lanes per target (${floats.map((f) => f.lane).join()})`,
  );

  // V7.16: Boss looks
  const { createBossFlash, stepBossFlash, BOSS_FLASH_PEAK, BOSS_FLASH_PEAK_STRONG } = await server.ssrLoadModule('/src/modules/enemies/bossFlash.ts');
  const { getTraitPieces } = await server.ssrLoadModule('/src/modules/enemies/bossTraitLook.ts');
  const flashStarts = [];
  let flashMax = 0;
  const flash = createBossFlash();
  for (let now = 1000; now < 4000; now += 10) {
    const hitAt = 1000 + Math.floor((now - 1000) / 160) * 160;
    const before = flash.startedAt;
    flashMax = Math.max(flashMax, stepBossFlash(flash, hitAt, false, now));
    if (flash.startedAt !== before) flashStarts.push(flash.startedAt);
  }
  const strong = createBossFlash();
  assert(
    BOSS_FLASH_PEAK <= 0.1 && BOSS_FLASH_PEAK_STRONG <= 0.18 && flashMax <= 0.1 &&
      flashStarts.length > 5 && flashStarts.every((at, i) => i === 0 || at - flashStarts[i - 1] >= 300) &&
      stepBossFlash(strong, 500, true, 500) <= 0.18 && stepBossFlash(strong, 500, true, 640) === 0,
    `Boss hit flash stays weak, at least 300 ms apart and ends by itself (${flashStarts.length} flashes in 3 s of 6 hits per second)`,
  );
  const bossIds = Object.values(ENEMY_TEMPLATES).filter((e) => e.id.startsWith('boss_') || e.id.startsWith('mega_')).map((e) => e.id);
  const pieceCounts = bossIds.flatMap((id) => ['armor', 'flurry', 'crush', 'regen', 'thorns', 'berserk'].map((trait) => getTraitPieces(id, trait).length));
  assert(
    bossIds.length === BIOME_ORDER.length * 3 && pieceCounts.every((n) => n >= 2 && n <= 6) &&
      getTraitPieces('boss_moss_golem', null).length === 0 && getTraitPieces('forest_slime', 'armor').length === 0,
    `Every Boss body shows all 6 traits with 2 to 6 parts, other enemies show none (${bossIds.length} bosses)`,
  );

  await runChapterSopChecks({ assert, server, source });
  await runV717Checks({ assert, server, source, storage, setupHero, g, useGameStore });
  await runV718Checks({ assert, server, source, storage, setupHero, makeHero, g, useGameStore });
  await runV719Checks({ assert, server, source, storage, setupHero, makeHero, g, useGameStore });
  await runV80P3Checks({ assert, server, source, setupHero, makeHero, g, useGameStore });
  await runPhase2AffixChecks({ assert, server, source, useGameStore, fightStage, evenRes });

  // V7.24 Checks: recipe lock, 0 dismantle mat, decoupled 24h offline, Boss sunder targeting, endless zone name, crit overflow
  const { getZoneDisplayName } = await server.ssrLoadModule('/src/modules/world/worldData.ts');
  useGameStore.getState().resetNewGame();
  useGameStore.setState({ gold: 1e9, materials: 999, maxStageReached: 12 });
  assert(
    useGameStore.getState().craftRecipe('craft_desert_weapon') === null &&
      useGameStore.getState().craftRecipe('craft_forest_weapon') !== null,
    'V7.24: Crafting locks unreached recipes (minStage) while allowing unlocked ones',
  );
  const { RARITY_META } = await server.ssrLoadModule('/src/modules/equipment/equipmentData.ts');
  assert(
    Object.values(RARITY_META).every((m) => m.dismantleMat === 0),
    'V7.24: Equipment dismantling produces 0 materials (gold only)',
  );
  const off24 = computeOfflineSummary(86400, {
    stage: 150,
    hero: { ...INITIAL_HERO, level: 79, exp: 0, upgrades: { atkLevel: 65, hpLevel: 65, defLevel: 65, critLevel: 49, aspdLevel: 48 } },
    equipped: EMPTY_EQUIPPED,
    equippedSkillSlots: ['heavy_cleave', 'whirlwind', 'war_cry'],
  });
  assert(
    off24.killsEstimated > 500 && off24.levelsGained <= MAX_OFFLINE_LEVEL_GAIN && off24.efficiencyPct === 45,
    `V7.24: 24h offline decouples kills (${off24.killsEstimated}) from +2 level EXP cap (${off24.levelsGained} lv)`,
  );
  const s50Wave = createEnemyWaveForStage(50, 0);
  const sunderHit = combatPack.applyPackDamage({
    enemies: s50Wave, mode: 'single', isSunder: true, baseDamage: 1000, critRate: 0, critDmg: 2,
    isSkill: true, comboDir: 1, now: 0, vfxEvents: [], floatingDamages: [],
  });
  assert(
    sunderHit.enemies[0].hp < s50Wave[0].hp && sunderHit.enemies[0].sunderRemaining > 0 &&
      sunderHit.enemies.slice(1).every((e, idx) => e.hp === s50Wave[idx + 1].hp),
    'V7.24: Sunder Thrust prioritizes Boss directly over living escorts',
  );
  assert(
    getZoneDisplayName(10) === '翠綠森林' && getZoneDisplayName(157) === '熔岩黑曜火山' && getZoneDisplayName(307) === '翠綠森林・輪迴II',
    `V8.0: Endless zone name shows 輪迴 badge past #300 (${getZoneDisplayName(307)})`,
  );

  // V8.0 Phase 2: Legacy #151+ endless save lossless alignment migration
  const highGear = createEquipmentItem(165, 'icefield', 'weapon', 'legendary');
  const legacyEndlessHero = { ...INITIAL_HERO, level: 82, hp: 5000, upgrades: { atkLevel: 72, hpLevel: 72, defLevel: 72, critLevel: 49, aspdLevel: 48 } };
  const legacyEndlessCode = btoa(unescape(encodeURIComponent(JSON.stringify({
    stage: 160,
    maxStageReached: 168,
    clearedFinalBoss: true,
    isFarmingFallback: true,
    party: [legacyEndlessHero],
    equipped: { weapon: highGear, armor: null, accessory: null },
    gold: 9_876_543,
    materials: 321,
  }))));
  const legacyMigOk = useGameStore.getState().importSaveCode(legacyEndlessCode);
  const stMig = useGameStore.getState();
  assert(
    legacyMigOk &&
      stMig.stage === 151 &&
      stMig.maxStageReached === 151 &&
      stMig.biome === 'volcano' &&
      stMig.campaignCap === 300 &&
      stMig.clearedFinalBoss === false &&
      stMig.isFarmingFallback === false &&
      stMig.party[0].level === 82 &&
      stMig.gold === 9_876_543 &&
      stMig.materials === 321 &&
      stMig.equipped.weapon?.stageFound === 165,
    `V8.0: Legacy #160 endless save losslessly aligns to #151 Volcano while keeping Lv.82 & #165 gear`,
  );
  const v8Code = btoa(unescape(encodeURIComponent(JSON.stringify({
    stage: 180,
    maxStageReached: 185,
    campaignCap: 300,
    party: [legacyEndlessHero],
    equipped: { weapon: highGear, armor: null, accessory: null },
    gold: 1_234_567,
    materials: 99,
  }))));
  const v8Ok = useGameStore.getState().importSaveCode(v8Code);
  const stV8 = useGameStore.getState();
  assert(
    v8Ok && stV8.stage === 180 && stV8.maxStageReached === 185 && stV8.campaignCap === 300,
    `V8.0: Modern campaignCap=300 save at #180 stays at #180 without realignment`,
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
