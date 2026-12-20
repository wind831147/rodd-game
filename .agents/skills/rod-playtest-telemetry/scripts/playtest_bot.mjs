#!/usr/bin/env node
/**
 * Rod Idle 3D — Deterministic Real-Engine Playtest & Telemetry Bot
 *
 * Drives the REAL Zustand `useGameStore` via Vite SSR Loader (CWD-independent)
 * across 4 player personas and deterministic PRNG seeds (default: 101..505).
 *
 * Usage:
 *   node .agents/skills/rod-playtest-telemetry/scripts/playtest_bot.mjs [options]
 *
 * Options:
 *   --seeds 101,202,303,404,505   Comma-separated deterministic PRNG seeds
 *   --out <path.json>             Write structured telemetry JSON snapshot
 *   --compare <before> <after>    Print Markdown before-vs-after diff tables
 *                                 (runs standalone if --out is omitted)
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const BOSS_STAGES = [10, 30, 50, 80, 100, 130, 150];
const NORMAL_STAGES = [9, 29, 49, 79, 99, 129, 149];
const CHECKPOINT_STAGES = [9, 10, 29, 30, 49, 50, 79, 80, 99, 100, 129, 130, 149, 150];
const CHECKPOINT_SET = new Set(CHECKPOINT_STAGES);
const SAVE_CODE_STAGES = [50, 80, 100, 150];
const SAVE_CODE_SET = new Set(SAVE_CODE_STAGES);
const PERSONA_ORDER = ['idle_no_upgrade', 'balanced_active', 'dps_focused', 'drops_only_no_craft'];
const UPGRADE_KEYS = ['atkLevel', 'hpLevel', 'defLevel', 'critLevel', 'aspdLevel'];
const OFFENSE_KEYS = ['atkLevel', 'aspdLevel', 'critLevel'];
const DEFENSE_KEYS = ['hpLevel', 'defLevel'];
const EQUIP_SLOTS = ['weapon', 'armor', 'accessory'];
const EMPTY_EQUIPPED = { weapon: null, armor: null, accessory: null };

const SIM_FIGHT_DELTA = 0.05;
const SIM_TRANSITION_DELTA = 0.08;
const SIM_SPEED = 1;
const MAX_IN_GAME_SEC_PER_RUN = 40_000;
const MAX_FARM_SEC_PER_RUN = 7_200;
const MAX_DEATHS_PER_STAGE = 12;
const FARM_SESSION_MAX_SEC = 120;
const FARM_SESSION_MIN_SEC = 25;

// ---------------------------------------------------------------------------
// CLI Argument Parsing
// ---------------------------------------------------------------------------
function parseArgs(argv) {
  const opts = {
    seeds: [101, 202, 303, 404, 505],
    out: null,
    compare: null,
    personas: [...PERSONA_ORDER],
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--seeds' && argv[i + 1]) {
      opts.seeds = argv[++i]
        .split(',')
        .map((s) => Number.parseInt(s.trim(), 10))
        .filter((n) => Number.isFinite(n));
    } else if (arg === '--out' && argv[i + 1]) {
      opts.out = path.resolve(argv[++i]);
    } else if (arg === '--compare' && argv[i + 1] && argv[i + 2]) {
      opts.compare = [path.resolve(argv[++i]), path.resolve(argv[++i])];
    } else if (arg === '--personas' && argv[i + 1]) {
      const req = argv[++i]
        .split(',')
        .map((s) => s.trim())
        .filter((p) => PERSONA_ORDER.includes(p));
      if (req.length > 0) opts.personas = req;
    } else if (arg === '--help' || arg === '-h') {
      console.log(
        [
          'Usage: node playtest_bot.mjs [--seeds 101,202,303,404,505] [--out snapshot.json] [--compare before.json after.json]',
          '  --seeds      Comma-separated PRNG seeds (default: 101,202,303,404,505)',
          '  --out        Output path for telemetry JSON snapshot',
          '  --compare    Compare two telemetry JSON snapshots (standalone if --out omitted)',
        ].join('\n'),
      );
      process.exit(0);
    }
  }

  if (opts.seeds.length === 0) {
    throw new Error('At least one valid numeric seed is required for --seeds.');
  }
  return opts;
}

// ---------------------------------------------------------------------------
// Deterministic PRNG (Mulberry32)
// ---------------------------------------------------------------------------
function mulberry32(seed) {
  let a = seed >>> 0;
  return function nextRand() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// Math & Formatting Helpers
// ---------------------------------------------------------------------------
const round1 = (v) => Math.round(v * 10) / 10;
const round2 = (v) => Math.round(v * 100) / 100;
const meanOf = (arr) => (arr.length === 0 ? 0 : arr.reduce((a, b) => a + b, 0) / arr.length);

function fmt(v, digits = 1) {
  if (v === null || v === undefined || Number.isNaN(v)) return '—';
  return Number(v).toFixed(digits);
}

function fmtDelta(before, after, digits = 1, suffix = '') {
  if (before === null || before === undefined || after === null || after === undefined) return '—';
  const diff = after - before;
  const sign = diff > 0 ? '+' : '';
  return `${fmt(before, digits)}→${fmt(after, digits)}${suffix} (${sign}${fmt(diff, digits)})`;
}

// ---------------------------------------------------------------------------
// Standalone / Post-Run Markdown Comparison Report
// ---------------------------------------------------------------------------
function printComparisonReport(beforePath, afterPath) {
  const before = JSON.parse(fs.readFileSync(beforePath, 'utf8'));
  const after = JSON.parse(fs.readFileSync(afterPath, 'utf8'));

  console.log('\n# Rod Idle 3D — Before vs After Playtest Telemetry Comparison');
  console.log(`- **Before**: \`${path.basename(beforePath)}\` (seeds: ${(before.meta?.seeds ?? []).join(', ')})`);
  console.log(`- **After**:  \`${path.basename(afterPath)}\` (seeds: ${(after.meta?.seeds ?? []).join(', ')})`);

  console.log('\n## 1. Persona Summary Comparison');
  console.log(
    '| Persona | Clear Rate (B→A) | Died/Stuck (B→A) | Final Lv (B→A) | Mean Deaths (B→A) | Max Deaths (B→A) | Farm Sec (B→A) |',
  );
  console.log('| --- | --- | --- | --- | --- | --- | --- |');

  for (const persona of PERSONA_ORDER) {
    const bSum = before.personas?.[persona]?.summary;
    const aSum = after.personas?.[persona]?.summary;
    if (!bSum && !aSum) continue;

    const bClear = bSum ? `${Math.round(bSum.clearRatePct)}%` : '—';
    const aClear = aSum ? `${Math.round(aSum.clearRatePct)}%` : '—';
    const bStop = bSum?.meanDiedAt != null ? `S${fmt(bSum.meanDiedAt, 1)}` : bSum?.meanStuckAt != null ? `Stuck S${fmt(bSum.meanStuckAt, 1)}` : 'Cleared';
    const aStop = aSum?.meanDiedAt != null ? `S${fmt(aSum.meanDiedAt, 1)}` : aSum?.meanStuckAt != null ? `Stuck S${fmt(aSum.meanStuckAt, 1)}` : 'Cleared';

    console.log(
      `| \`${persona}\` | ${bClear}→${aClear} | ${bStop}→${aStop} | ${fmt(bSum?.meanFinalLevel, 1)}→${fmt(aSum?.meanFinalLevel, 1)} | ${fmt(bSum?.meanDeathsTotal, 1)}→${fmt(aSum?.meanDeathsTotal, 1)} | ${bSum?.maxDeathsTotal ?? '—'}→${aSum?.maxDeathsTotal ?? '—'} | ${fmt(bSum?.meanFarmSecondsTotal, 0)}s→${fmt(aSum?.meanFarmSecondsTotal, 0)}s |`,
    );
  }

  for (const persona of ['balanced_active', 'dps_focused', 'drops_only_no_craft']) {
    const bCps = before.personas?.[persona]?.checkpoints;
    const aCps = after.personas?.[persona]?.checkpoints;
    if (!bCps && !aCps) continue;

    console.log(`\n## 2. Boss Checkpoints — \`${persona}\` (Stages ${BOSS_STAGES.join(', ')})`);
    console.log(
      '| Stage | Lv (B→A) | UpCap% (B→A) | ASPD (B→A) | Mit/Raw% (B→A) | Hit%HP / Skill%HP (A) | Regen/InDPS% (B→A) | MinHP% Mean [Worst] (B→A) | TTK (B→A) | Deaths (B→A) |',
    );
    console.log('| ---: | --- | --- | --- | --- | --- | --- | --- | --- | --- |');

    for (const st of BOSS_STAGES) {
      const bm = bCps?.[String(st)]?.mean;
      const bw = bCps?.[String(st)]?.worst;
      const am = aCps?.[String(st)]?.mean;
      const aw = aCps?.[String(st)]?.worst;
      if (!bm && !am) continue;

      const minHpStr = `${fmt(bm?.minHpPct, 1)}% [${fmt(bw?.minHpPct, 1)}%] → ${fmt(am?.minHpPct, 1)}% [${fmt(aw?.minHpPct, 1)}%]`;
      const hitSkillA = am ? `${fmt(am.hitPctHp, 1)}% / ${fmt(am.skillPctHp, 1)}%` : '—';
      console.log(
        `| S${st} | ${fmt(bm?.level, 1)}→${fmt(am?.level, 1)} | ${fmt(bm?.upgradeCapRatioPct, 0)}→${fmt(am?.upgradeCapRatioPct, 0)}% | ${fmt(bm?.aspd, 2)}→${fmt(am?.aspd, 2)} | ${fmt(bm?.mitRatioPct, 1)}→${fmt(am?.mitRatioPct, 1)}% | ${hitSkillA} | ${fmt(bm?.regenVsInDpsPct, 0)}→${fmt(am?.regenVsInDpsPct, 0)}% | ${minHpStr} | ${fmt(bm?.ttkSec, 1)}→${fmt(am?.ttkSec, 1)}s | ${fmt(bm?.deathsTotal, 1)}→${fmt(am?.deathsTotal, 1)} |`,
      );
    }
  }

  const bNorm = before.personas?.balanced_active?.checkpoints;
  const aNorm = after.personas?.balanced_active?.checkpoints;
  if (bNorm || aNorm) {
    console.log(`\n## 3. Normal Mob Checkpoints — \`balanced_active\` (Stages ${NORMAL_STAGES.join(', ')})`);
    console.log(
      '| Stage | Lv (B→A) | Mit/Raw% (B→A) | Regen/InDPS% (B→A) | MinHP% Mean [Worst] (B→A) | TTK/mob (B→A) | Body% A/D/H (A) | GearLag (B→A) |',
    );
    console.log('| ---: | --- | --- | --- | --- | --- | --- | --- |');

    for (const st of NORMAL_STAGES) {
      const bm = bNorm?.[String(st)]?.mean;
      const bw = bNorm?.[String(st)]?.worst;
      const am = aNorm?.[String(st)]?.mean;
      const aw = aNorm?.[String(st)]?.worst;
      if (!bm && !am) continue;

      const minHpStr = `${fmt(bm?.minHpPct, 1)}% [${fmt(bw?.minHpPct, 1)}%] → ${fmt(am?.minHpPct, 1)}% [${fmt(aw?.minHpPct, 1)}%]`;
      const bodyA = am
        ? `${fmt(am.atkBodySharePct, 0)}/${fmt(am.defBodySharePct, 0)}/${fmt(am.hpBodySharePct, 0)}%`
        : '—';
      console.log(
        `| S${st} | ${fmt(bm?.level, 1)}→${fmt(am?.level, 1)} | ${fmt(bm?.mitRatioPct, 1)}→${fmt(am?.mitRatioPct, 1)}% | ${fmt(bm?.regenVsInDpsPct, 0)}→${fmt(am?.regenVsInDpsPct, 0)}% | ${minHpStr} | ${fmt(bm?.ttkSec, 1)}→${fmt(am?.ttkSec, 1)}s | ${bodyA} | ${fmt(bm?.avgGearLagStages, 1)}→${fmt(am?.avgGearLagStages, 1)} |`,
      );
    }
  }
  console.log('');
}

// ---------------------------------------------------------------------------
// Single-Run Markdown Summary Printer
// ---------------------------------------------------------------------------
function printSnapshotSummary(snapshot) {
  console.log('\n# Rod Idle 3D — Real-Engine Playtest Telemetry Summary');
  console.log(
    `- Seeds: [${snapshot.meta.seeds.join(', ')}] | Runtime: ${(snapshot.meta.runtimeMs / 1000).toFixed(2)}s | Speed: ${snapshot.meta.simSpeed}x (dt=${snapshot.meta.simStepSec}s)`,
  );

  console.log('\n## Persona Overview');
  console.log('| Persona | Clear% | Died/Stuck | Final Lv | Mean Deaths | Max Deaths | Retreats | Farm Sec |');
  console.log('| --- | ---: | --- | ---: | ---: | ---: | ---: | ---: |');
  for (const persona of Object.keys(snapshot.personas)) {
    const sum = snapshot.personas[persona].summary;
    const stop =
      sum.meanDiedAt != null
        ? `Died S${fmt(sum.meanDiedAt, 1)}`
        : sum.meanStuckAt != null
          ? `Stuck S${fmt(sum.meanStuckAt, 1)}`
          : 'Cleared S150';
    console.log(
      `| \`${persona}\` | ${Math.round(sum.clearRatePct)}% | ${stop} | ${fmt(sum.meanFinalLevel, 1)} | ${fmt(sum.meanDeathsTotal, 1)} | ${sum.maxDeathsTotal} | ${fmt(sum.meanFarmRetreatsTotal, 1)} | ${fmt(sum.meanFarmSecondsTotal, 0)}s |`,
    );
  }

  for (const persona of ['balanced_active', 'dps_focused', 'drops_only_no_craft']) {
    const pData = snapshot.personas[persona];
    if (!pData) continue;
    console.log(`\n## Checkpoints — \`${persona}\``);
    console.log(
      '| Stage | Lv | UpCap% | ASPD | Mit/Raw% | Hit%HP | Skill%HP | Regen/InDPS% | MinHP% [Worst] | TTK | Body% A/D/H | Lag | Deaths |',
    );
    console.log('| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- | ---: | --- | ---: | ---: |');
    for (const st of CHECKPOINT_STAGES) {
      const cp = pData.checkpoints[String(st)];
      if (!cp) continue;
      const m = cp.mean;
      const w = cp.worst;
      const tag = st % 10 === 0 ? `**S${st}**` : `S${st}`;
      console.log(
        `| ${tag} | ${fmt(m.level, 1)} | ${fmt(m.upgradeCapRatioPct, 0)}% | ${fmt(m.aspd, 2)} | ${fmt(m.mitRatioPct, 1)}% | ${fmt(m.hitPctHp, 1)}% | ${fmt(m.skillPctHp, 1)}% | ${fmt(m.regenVsInDpsPct, 0)}% | ${fmt(m.minHpPct, 1)}% [${fmt(w.minHpPct, 1)}%] | ${fmt(m.ttkSec, 1)}s | ${fmt(m.atkBodySharePct, 0)}/${fmt(m.defBodySharePct, 0)}/${fmt(m.hpBodySharePct, 0)} | ${fmt(m.avgGearLagStages, 1)} | ${fmt(m.deathsTotal, 1)} |`,
      );
    }
  }

  const sc = snapshot.saveCodes?.stages ?? {};
  const capturedList = SAVE_CODE_STAGES.map((st) => `S${st}:${sc[String(st)] ? `${sc[String(st)].length}ch` : 'MISSING'}`);
  console.log(`\n- Save Codes (${snapshot.saveCodes?.sourcePersona} seed ${snapshot.saveCodes?.sourceSeed}): ${capturedList.join(', ')}`);
}

// ---------------------------------------------------------------------------
// Main Simulation Harness
// ---------------------------------------------------------------------------
async function runTelemetrySimulation(opts) {
  const startWallMs = Date.now();
  const scriptDir = path.dirname(fileURLToPath(import.meta.url));
  const repoRoot = path.resolve(scriptDir, '../../../..');
  const rodIdleDir = path.join(repoRoot, 'rod-idle-3d');
  const viteEntryPath = path.join(rodIdleDir, 'node_modules/vite/dist/node/index.js');

  if (!fs.existsSync(viteEntryPath)) {
    throw new Error(`Vite entry not found at ${viteEntryPath}. Run npm install inside rod-idle-3d first.`);
  }

  // Mock browser globals required by store & audio modules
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
    value: { userAgent: 'RodPlaytestBot/1.0' },
    configurable: true,
  });
  globalThis.window.navigator = globalThis.navigator;

  // Deterministic simulated performance.now() clock
  let simNowMs = 1000;
  const origPerfNowDesc = Object.getOwnPropertyDescriptor(globalThis.performance, 'now');
  const origPerfNowFn = globalThis.performance.now.bind(globalThis.performance);
  Object.defineProperty(globalThis.performance, 'now', {
    value: () => simNowMs,
    configurable: true,
    writable: true,
  });

  const origMathRandom = Math.random;
  const { createServer } = await import(pathToFileURL(viteEntryPath).href);
  const server = await createServer({
    root: rodIdleDir,
    server: { middlewareMode: true },
    appType: 'custom',
    logLevel: 'error',
  });

  try {
    const { useGameStore } = await server.ssrLoadModule('/src/store/gameStore.ts');
    const { computeHeroStats, getUpgradeCost, getUpgradeMaxLevel } = await server.ssrLoadModule(
      '/src/modules/hero/heroData.ts',
    );
    const { ENEMY_SKILLS } = await server.ssrLoadModule('/src/modules/enemies/enemyData.ts');
    const { computeMitigatedDamage } = await server.ssrLoadModule('/src/modules/health/healthMath.ts');
    const { SKILL_ORDER, getSkillMaxLevel, isSkillUnlocked } = await server.ssrLoadModule(
      '/src/modules/skills/skillsData.ts',
    );
    const { CRAFT_RECIPES, getRecipeDynamicCost, getRecipePreviewPower } = await server.ssrLoadModule(
      '/src/modules/crafting/craftingData.ts',
    );

    // -----------------------------------------------------------------------
    // Hero Metric Snapshot Builder (Zero Hardcoded Formula Constants)
    // -----------------------------------------------------------------------
    function measureWaveContext(state) {
      const hero = state.party[0];
      const warCryLv = state.skills.war_cry.level;
      const stats = computeHeroStats(hero, state.equipped, false, warCryLv);
      const bodyStats = computeHeroStats(hero, EMPTY_EQUIPPED, false, warCryLv);
      const enemy = state.enemy;
      const skillDef = ENEMY_SKILLS[enemy.id];
      const skillMult = skillDef ? skillDef.multiplier : 1.6;

      const mitNormal = computeMitigatedDamage(enemy.atk, stats.def);
      const mitSkill = computeMitigatedDamage(enemy.atk * skillMult, stats.def);
      const mitRatioPct = (mitNormal / Math.max(1, enemy.atk)) * 100;
      const hitPctHp = (mitNormal / Math.max(1, stats.maxHp)) * 100;
      const skillPctHp = (mitSkill / Math.max(1, stats.maxHp)) * 100;

      const cadence = enemy.tier === 'normal' ? 3 : 2;
      const avgMitPerHit = ((cadence - 1) * mitNormal + mitSkill) / cadence;
      const inDps = avgMitPerHit / Math.max(0.2, enemy.attackInterval);
      const regenVsInDpsPct = (stats.regen / Math.max(0.01, inDps)) * 100;

      let upSum = 0;
      let capSum = 0;
      for (const k of UPGRADE_KEYS) {
        upSum += hero.upgrades[k];
        capSum += getUpgradeMaxLevel(k, hero.level);
      }
      const upgradeCapRatioPct = (upSum / Math.max(1, capSum)) * 100;

      const equipRarities = {
        weapon: state.equipped.weapon?.rarity ?? 'none',
        armor: state.equipped.armor?.rarity ?? 'none',
        accessory: state.equipped.accessory?.rarity ?? 'none',
      };
      let lagTotal = 0;
      for (const slot of EQUIP_SLOTS) {
        const item = state.equipped[slot];
        lagTotal += item ? Math.max(0, state.stage - item.stageFound) : state.stage;
      }
      const avgGearLagStages = lagTotal / EQUIP_SLOTS.length;

      return {
        level: hero.level,
        upgrades: { ...hero.upgrades },
        upgradeCapRatioPct,
        maxHp: stats.maxHp,
        atk: stats.atk,
        def: stats.def,
        aspd: stats.aspd,
        regen: stats.regen,
        enemyRawAtk: enemy.atk,
        mitNormal,
        mitRatioPct,
        mitSkill,
        hitPctHp,
        skillPctHp,
        regenVsInDpsPct,
        atkBodySharePct: (bodyStats.atk / Math.max(1, stats.atk)) * 100,
        defBodySharePct: (bodyStats.def / Math.max(1, stats.def)) * 100,
        hpBodySharePct: (bodyStats.maxHp / Math.max(1, stats.maxHp)) * 100,
        equipRarities,
        avgGearLagStages,
      };
    }

    // -----------------------------------------------------------------------
    // Persona Action Controller (Equip, Dismantle, Skills, Craft, Upgrades)
    // -----------------------------------------------------------------------
    function createPersonaController(persona) {
      let defTargetRatio = 0.2;
      let pendingDefCatchup = false;
      const canCraft = persona === 'balanced_active' || persona === 'dps_focused';
      const isDpsFocused = persona === 'dps_focused';

      function tryCraftUpgrade() {
        if (!canCraft) return false;
        let craftedAny = false;
        for (let iter = 0; iter < 3; iter += 1) {
          const s = useGameStore.getState();
          let bestRecipe = null;
          let bestGainRatio = 0;
          for (const recipe of CRAFT_RECIPES) {
            if (s.maxStageReached < recipe.minStage) continue;
            const { goldCost, materialCost } = getRecipeDynamicCost(recipe, s.maxStageReached);
            if (s.gold < goldCost || s.materials < materialCost) continue;
            const previewPower = getRecipePreviewPower(recipe, s.maxStageReached);
            const curPower = s.equipped[recipe.slot]?.powerScore ?? 0;
            const requiredPower = curPower > 0 ? curPower * 1.05 : 1;
            if (previewPower <= requiredPower) continue;
            const gainRatio = curPower > 0 ? (previewPower - curPower) / curPower : 10;
            if (gainRatio > bestGainRatio) {
              bestGainRatio = gainRatio;
              bestRecipe = recipe;
            }
          }
          if (!bestRecipe) break;
          const crafted = useGameStore.getState().craftRecipe(bestRecipe.id);
          if (!crafted) break;
          craftedAny = true;
          useGameStore.getState().autoEquipBest();
          useGameStore.getState().dismantleAllLower();
        }
        return craftedAny;
      }

      function shouldHoldGoldForCraft(s) {
        if (!canCraft) return false;
        for (const recipe of CRAFT_RECIPES) {
          if (s.maxStageReached < recipe.minStage) continue;
          const { goldCost, materialCost } = getRecipeDynamicCost(recipe, s.maxStageReached);
          if (s.materials < materialCost || s.gold >= goldCost) continue;
          const previewPower = getRecipePreviewPower(recipe, s.maxStageReached);
          const curPower = s.equipped[recipe.slot]?.powerScore ?? 0;
          if (previewPower > curPower * 1.25 && s.gold >= goldCost * 0.45) {
            return true;
          }
        }
        return false;
      }

      function spendSkillPoints() {
        let guard = 0;
        while (guard < 50) {
          guard += 1;
          const s = useGameStore.getState();
          if (s.getAvailableSkillPoints() <= 0) break;
          const heroLv = s.party[0].level;
          const cap = getSkillMaxLevel(heroLv);
          const unlocked = SKILL_ORDER.filter(
            (id) => isSkillUnlocked(id, heroLv) && s.skills[id].level < cap,
          );
          if (unlocked.length === 0) break;
          unlocked.sort((a, b) => s.skills[a].level - s.skills[b].level);
          useGameStore.getState().upgradeSkill(unlocked[0]);
        }
      }

      function spendStatUpgrades() {
        let guard = 0;
        while (guard < 200) {
          guard += 1;
          const s = useGameStore.getState();
          if (shouldHoldGoldForCraft(s)) break;
          const hero = s.party[0];
          const uncappedOf = (keys) =>
            keys
              .filter((k) => hero.upgrades[k] < getUpgradeMaxLevel(k, hero.level))
              .sort((a, b) => hero.upgrades[a] - hero.upgrades[b]);
          const affordableOf = (keys) =>
            uncappedOf(keys).filter((k) => s.gold >= getUpgradeCost(hero.upgrades[k]));

          let chosen = null;
          if (isDpsFocused) {
            const offenseRefLv = Math.max(
              hero.upgrades.atkLevel,
              Math.round((hero.upgrades.atkLevel + hero.upgrades.critLevel + hero.upgrades.aspdLevel) / 3),
            );
            const desiredDefLv = Math.max(1, Math.floor(offenseRefLv * defTargetRatio));
            const laggingDef = uncappedOf(DEFENSE_KEYS).filter(
              (k) => hero.upgrades[k] < desiredDefLv,
            );

            if (laggingDef.length > 0) {
              const targetKey = laggingDef[0];
              if (s.gold >= getUpgradeCost(hero.upgrades[targetKey])) {
                chosen = targetKey;
              } else if (pendingDefCatchup) {
                // Hold gold after a Boss defeat until HP/DEF catches up to the raised target
                break;
              }
            }

            if (!chosen) {
              pendingDefCatchup = false;
              const uncappedOff = uncappedOf(OFFENSE_KEYS);
              if (uncappedOff.length > 0) {
                const targetOff = uncappedOff[0];
                if (s.gold >= getUpgradeCost(hero.upgrades[targetOff])) {
                  chosen = targetOff;
                } else {
                  // True DPS-focused player holds gold for the next offense upgrade instead of dumping into HP/DEF
                  break;
                }
              } else {
                // All offense stats are capped; allow bounded defensive spending while keeping build identity
                const overflowCap = Math.max(
                  desiredDefLv,
                  Math.floor(hero.level * Math.min(0.78, defTargetRatio + 0.12)),
                );
                const overflowDef = affordableOf(DEFENSE_KEYS).filter(
                  (k) => hero.upgrades[k] < overflowCap,
                );
                if (overflowDef.length === 0) break;
                chosen = overflowDef[0];
              }
            }
          } else {
            const affAll = affordableOf(UPGRADE_KEYS);
            if (affAll.length === 0) break;
            chosen = affAll[0];
          }

          if (!chosen) break;
          const applied = useGameStore.getState().upgradeStatBulk(chosen, 1);
          if (applied <= 0) break;
        }
      }

      function onBossDefeat() {
        if (!isDpsFocused) return;
        defTargetRatio = Math.min(0.76, round2(defTargetRatio + 0.11));
        pendingDefCatchup = true;
      }

      function manageHero() {
        if (persona === 'idle_no_upgrade') return;
        const s = useGameStore.getState();
        if (s.inventory.length > 0) {
          s.autoEquipBest();
          useGameStore.getState().dismantleAllLower();
        }
        spendSkillPoints();
        tryCraftUpgrade();
        spendStatUpgrades();
      }

      return { manageHero, onBossDefeat };
    }

    // -----------------------------------------------------------------------
    // Single Persona × Single Seed Execution
    // -----------------------------------------------------------------------
    function runSinglePlaytest(persona, seed, captureSaveCodes) {
      Math.random = mulberry32(seed);
      simNowMs = 1000;
      storage.clear();

      const store = useGameStore.getState();
      store.resetNewGame();
      useGameStore.setState({ muted: true, speed: SIM_SPEED, showTitleScreen: false });

      const controller = createPersonaController(persona);
      const manageHero = controller.manageHero;
      const checkpoints = {};
      const saveCodes = {};
      let glassCannonS30Code = null;
      const stageTrackers = new Map();
      const stageDeaths = new Map();

      let deathsTotal = 0;
      let farmRetreatsTotal = 0;
      let farmSecondsTotal = 0;
      let totalInGameSec = 0;

      let activeWaveKey = null;
      let waveFightTime = 0;
      let activeWaveCtx = null;

      let farmingSession = null; // { elapsed, startLevel, startUpSum, startGearPower }

      const getUpgradeSum = (hero) =>
        UPGRADE_KEYS.reduce((acc, k) => acc + hero.upgrades[k], 0);
      const getGearPowerSum = (eq) =>
        EQUIP_SLOTS.reduce((acc, slot) => acc + (eq[slot]?.powerScore ?? 0), 0);

      function getOrInitTracker(stage) {
        if (!stageTrackers.has(stage)) {
          stageTrackers.set(stage, {
            minHpPct: 100,
            attemptMinHpPct: 100,
            waveTtks: [],
            waveMetrics: [],
          });
        }
        return stageTrackers.get(stage);
      }

      function finalizeCheckpoint(stage) {
        if (!CHECKPOINT_SET.has(stage) || checkpoints[stage]) return;
        const tracker = stageTrackers.get(stage);
        if (!tracker || tracker.waveMetrics.length === 0) return;

        const lastCtx = tracker.waveMetrics[tracker.waveMetrics.length - 1];
        const avgNum = (field) => meanOf(tracker.waveMetrics.map((w) => w[field]));

        checkpoints[stage] = {
          stage,
          level: lastCtx.level,
          upgrades: { ...lastCtx.upgrades },
          upgradeCapRatioPct: round1(lastCtx.upgradeCapRatioPct),
          maxHp: lastCtx.maxHp,
          atk: lastCtx.atk,
          def: lastCtx.def,
          aspd: round2(lastCtx.aspd),
          regen: lastCtx.regen,
          enemyRawAtk: round1(avgNum('enemyRawAtk')),
          mitNormal: round1(avgNum('mitNormal')),
          mitRatioPct: round1(avgNum('mitRatioPct')),
          mitSkill: round1(avgNum('mitSkill')),
          hitPctHp: round1(avgNum('hitPctHp')),
          skillPctHp: round1(avgNum('skillPctHp')),
          minHpPct: round1(tracker.minHpPct),
          clearMinHpPct: round1(tracker.attemptMinHpPct),
          regenVsInDpsPct: round1(avgNum('regenVsInDpsPct')),
          ttkSec: round2(meanOf(tracker.waveTtks)),
          atkBodySharePct: round1(lastCtx.atkBodySharePct),
          defBodySharePct: round1(lastCtx.defBodySharePct),
          hpBodySharePct: round1(lastCtx.hpBodySharePct),
          equipRarities: { ...lastCtx.equipRarities },
          avgGearLagStages: round1(lastCtx.avgGearLagStages),
          deathsTotal,
          farmRetreatsTotal,
          farmSecondsTotal: round1(farmSecondsTotal),
        };
      }

      let cleared = false;
      let diedAt = null;
      let stuckAt = null;

      while (totalInGameSec < MAX_IN_GAME_SEC_PER_RUN) {
        let s = useGameStore.getState();

        // Victory check (Stage 150 cleared)
        if (s.clearedFinalBoss || s.showVictoryModal || s.stage > 150) {
          finalizeCheckpoint(150);
          cleared = true;
          break;
        }

        // Defeat handling
        if (s.combatPhase === 'defeated') {
          deathsTotal += 1;
          if (!s.isFarmingFallback && CHECKPOINT_SET.has(s.stage)) {
            const tr = getOrInitTracker(s.stage);
            tr.minHpPct = 0;
            tr.attemptMinHpPct = 0;
          }

          if (persona === 'idle_no_upgrade') {
            diedAt = s.stage;
            break;
          }

          // If defeated while already in safe-farm fallback, step further back
          if (s.isFarmingFallback) {
            if (s.stage <= 1 || farmSecondsTotal >= MAX_FARM_SEC_PER_RUN) {
              stuckAt = s.maxStageReached;
              break;
            }
            let lower = Math.max(1, s.stage - 1);
            if (lower > 1 && lower % 10 === 0) lower -= 1;
            useGameStore.getState().selectFarmMapStage(lower);
            activeWaveKey = null;
            continue;
          }

          const targetStage = s.stage;
          const dCount = (stageDeaths.get(targetStage) ?? 0) + 1;
          stageDeaths.set(targetStage, dCount);

          if (dCount >= MAX_DEATHS_PER_STAGE || farmSecondsTotal >= MAX_FARM_SEC_PER_RUN) {
            stuckAt = targetStage;
            break;
          }

          controller.onBossDefeat();
          manageHero();
          farmRetreatsTotal += 1;
          useGameStore.getState().retreatToSafeFarm();

          // If retreated onto a boss stage (unlikely since Boss stages are %10===0), ensure safe normal stage
          let postRetreat = useGameStore.getState();
          if (postRetreat.stage > 1 && postRetreat.stage % 10 === 0) {
            postRetreat.selectFarmMapStage(postRetreat.stage - 1);
            postRetreat = useGameStore.getState();
          }

          farmingSession = {
            elapsed: 0,
            startLevel: postRetreat.party[0].level,
            startUpSum: getUpgradeSum(postRetreat.party[0]),
            startGearPower: getGearPowerSum(postRetreat.equipped),
          };
          activeWaveKey = null;
          continue;
        }

        // Handle entry into a fresh wave/boss fight on main progression
        if (s.combatPhase === 'fighting' && !s.isFarmingFallback) {
          const waveKey = `${s.stage}:${s.killsInStage}:${stageDeaths.get(s.stage) ?? 0}`;
          if (waveKey !== activeWaveKey) {
            manageHero();
            s = useGameStore.getState();

            // Capture real Base64 save codes right at entry to S50/S80/S100/S150 with full HP
            if (
              captureSaveCodes &&
              SAVE_CODE_SET.has(s.stage) &&
              !saveCodes[s.stage] &&
              s.killsInStage === 0
            ) {
              const curHero = s.party[0];
              const fullStats = computeHeroStats(
                curHero,
                s.equipped,
                false,
                s.skills.war_cry.level,
              );
              if (curHero.hp < fullStats.maxHp) {
                useGameStore.setState({
                  party: [{ ...curHero, hp: fullStats.maxHp }],
                });
                s = useGameStore.getState();
              }
              saveCodes[s.stage] = s.exportSaveCode();
            }

            // Capture dps_focused seed-1 S30 entry save code (pre-defeat glass cannon) for browser verification
            if (
              persona === 'dps_focused' &&
              seed === opts.seeds[0] &&
              s.stage === 30 &&
              !glassCannonS30Code &&
              s.killsInStage === 0
            ) {
              const curHero = s.party[0];
              const fullStats = computeHeroStats(
                curHero,
                s.equipped,
                false,
                s.skills.war_cry.level,
              );
              if (curHero.hp < fullStats.maxHp) {
                useGameStore.setState({
                  party: [{ ...curHero, hp: fullStats.maxHp }],
                });
                s = useGameStore.getState();
              }
              glassCannonS30Code = s.exportSaveCode();
            }

            activeWaveKey = waveKey;
            waveFightTime = 0;
            activeWaveCtx = CHECKPOINT_SET.has(s.stage) ? measureWaveContext(s) : null;
            if (CHECKPOINT_SET.has(s.stage)) {
              const tr = getOrInitTracker(s.stage);
              if (s.killsInStage === 0) {
                tr.attemptMinHpPct = 100;
                tr.waveTtks = [];
                tr.waveMetrics = [];
              }
            }
          }
        }

        // Choose simulation tick delta (0.05s in combat, 0.08s in transitions)
        const prevPhase = s.combatPhase;
        const prevStage = s.stage;
        const prevIsFarming = s.isFarmingFallback;
        const prevHitStop = s.hitStopRemaining;
        const prevKills = s.killsInStage;

        const rawDelta = prevPhase === 'fighting' ? SIM_FIGHT_DELTA : SIM_TRANSITION_DELTA;
        const effectiveDt =
          prevPhase === 'fighting' && prevHitStop <= 0 ? rawDelta * s.speed : 0;

        simNowMs += rawDelta * 1000;
        useGameStore.getState().stepSimulation(rawDelta);

        totalInGameSec += effectiveDt;
        if (prevIsFarming) {
          farmSecondsTotal += effectiveDt;
          if (farmingSession) farmingSession.elapsed += effectiveDt;
        } else if (prevPhase === 'fighting') {
          waveFightTime += effectiveDt;
        }

        const s2 = useGameStore.getState();

        // Track minimum HP% during checkpoint stages
        if (!prevIsFarming && prevPhase === 'fighting' && CHECKPOINT_SET.has(prevStage)) {
          const tr = getOrInitTracker(prevStage);
          if (s2.combatPhase === 'defeated') {
            tr.minHpPct = 0;
            tr.attemptMinHpPct = 0;
          } else if (s2.combatPhase === 'fighting' && s2.stage === prevStage) {
            const h2 = s2.party[0];
            const st2 = computeHeroStats(h2, s2.equipped, false, s2.skills.war_cry.level);
            const hpPct = (h2.hp / Math.max(1, st2.maxHp)) * 100;
            if (hpPct < tr.minHpPct) tr.minHpPct = hpPct;
            if (hpPct < tr.attemptMinHpPct) tr.attemptMinHpPct = hpPct;
          }
        }

        // Detect kill completion
        const enemyJustDied =
          prevPhase === 'fighting' &&
          s2.combatPhase !== 'fighting' &&
          s2.combatPhase !== 'defeated';

        if (enemyJustDied) {
          if (!prevIsFarming && CHECKPOINT_SET.has(prevStage) && activeWaveCtx) {
            const tr = getOrInitTracker(prevStage);
            tr.waveTtks.push(waveFightTime);
            tr.waveMetrics.push(activeWaveCtx);

            const stageJustCompleted =
              (s2.pendingStage !== null && s2.pendingStage > prevStage) ||
              s2.clearedFinalBoss ||
              s2.showVictoryModal;
            if (stageJustCompleted) {
              finalizeCheckpoint(prevStage);
            }
          }

          activeWaveKey = null;
          manageHero();

          // Check farming exit condition on each farm kill
          if (prevIsFarming && farmingSession) {
            const postFarm = useGameStore.getState();
            const gainedLevel = postFarm.party[0].level > farmingSession.startLevel;
            const gainedUpgrades =
              getUpgradeSum(postFarm.party[0]) >= farmingSession.startUpSum + 2;
            const gainedGear =
              getGearPowerSum(postFarm.equipped) > farmingSession.startGearPower * 1.05;
            const readyByProgress =
              farmingSession.elapsed >= FARM_SESSION_MIN_SEC &&
              (gainedLevel || gainedUpgrades || gainedGear);
            if (farmingSession.elapsed >= FARM_SESSION_MAX_SEC || readyByProgress) {
              manageHero();
              useGameStore.getState().retryBoss();
              farmingSession = null;
              activeWaveKey = null;
            }
          }
        } else if (prevIsFarming && farmingSession && farmingSession.elapsed >= FARM_SESSION_MAX_SEC) {
          manageHero();
          useGameStore.getState().retryBoss();
          farmingSession = null;
          activeWaveKey = null;
        } else if (prevKills !== s2.killsInStage && prevIsFarming) {
          manageHero();
        }
      }

      const endState = useGameStore.getState();
      if (!cleared && diedAt === null && stuckAt === null) {
        stuckAt = endState.maxStageReached;
      }

      return {
        seed,
        cleared,
        diedAt,
        stuckAt,
        finalStage: cleared ? 150 : endState.maxStageReached,
        finalLevel: endState.party[0].level,
        deathsTotal,
        farmRetreatsTotal,
        farmSecondsTotal: round1(farmSecondsTotal),
        totalInGameSec: round1(totalInGameSec),
        checkpoints,
        saveCodes,
        glassCannonS30Code,
      };
    }

    // -----------------------------------------------------------------------
    // Aggregate Multi-Seed Results per Persona
    // -----------------------------------------------------------------------
    function aggregatePersona(runs) {
      const clearCount = runs.filter((r) => r.cleared).length;
      const diedRuns = runs.filter((r) => r.diedAt !== null);
      const stuckRuns = runs.filter((r) => r.stuckAt !== null);

      const summary = {
        seeds: runs.length,
        clearCount,
        clearRatePct: round1((clearCount / Math.max(1, runs.length)) * 100),
        meanDiedAt: diedRuns.length > 0 ? round1(meanOf(diedRuns.map((r) => r.diedAt))) : null,
        meanStuckAt: stuckRuns.length > 0 ? round1(meanOf(stuckRuns.map((r) => r.stuckAt))) : null,
        meanFinalStage: round1(meanOf(runs.map((r) => r.finalStage))),
        meanFinalLevel: round1(meanOf(runs.map((r) => r.finalLevel))),
        meanDeathsTotal: round2(meanOf(runs.map((r) => r.deathsTotal))),
        maxDeathsTotal: Math.max(...runs.map((r) => r.deathsTotal)),
        meanFarmRetreatsTotal: round2(meanOf(runs.map((r) => r.farmRetreatsTotal))),
        meanFarmSecondsTotal: round1(meanOf(runs.map((r) => r.farmSecondsTotal))),
        meanTotalInGameSec: round1(meanOf(runs.map((r) => r.totalInGameSec))),
      };

      const checkpoints = {};
      const numericFields = [
        'level',
        'upgradeCapRatioPct',
        'maxHp',
        'atk',
        'def',
        'aspd',
        'regen',
        'enemyRawAtk',
        'mitNormal',
        'mitRatioPct',
        'mitSkill',
        'hitPctHp',
        'skillPctHp',
        'minHpPct',
        'clearMinHpPct',
        'regenVsInDpsPct',
        'ttkSec',
        'atkBodySharePct',
        'defBodySharePct',
        'hpBodySharePct',
        'avgGearLagStages',
        'deathsTotal',
        'farmRetreatsTotal',
        'farmSecondsTotal',
      ];

      for (const st of CHECKPOINT_STAGES) {
        const samples = runs.map((r) => r.checkpoints[st]).filter(Boolean);
        if (samples.length === 0) continue;

        const meanObj = {};
        for (const field of numericFields) {
          const vals = samples.map((s) => s[field]);
          meanObj[field] =
            field === 'aspd' || field === 'ttkSec' ? round2(meanOf(vals)) : round1(meanOf(vals));
        }
        const meanUpgrades = {};
        for (const k of UPGRADE_KEYS) {
          meanUpgrades[k] = round1(meanOf(samples.map((s) => s.upgrades[k])));
        }
        meanObj.upgrades = meanUpgrades;

        checkpoints[String(st)] = {
          samples: samples.length,
          mean: meanObj,
          worst: {
            minHpPct: round1(Math.min(...samples.map((s) => s.minHpPct))),
            clearMinHpPct: round1(Math.min(...samples.map((s) => s.clearMinHpPct))),
            maxDeathsTotal: Math.max(...samples.map((s) => s.deathsTotal)),
            maxTtkSec: round2(Math.max(...samples.map((s) => s.ttkSec))),
            maxGearLagStages: round1(Math.max(...samples.map((s) => s.avgGearLagStages))),
            maxHitPctHp: round1(Math.max(...samples.map((s) => s.hitPctHp))),
            maxSkillPctHp: round1(Math.max(...samples.map((s) => s.skillPctHp))),
          },
          sampleEquipRarities: samples[0].equipRarities,
        };
      }

      return {
        summary,
        checkpoints,
        perSeed: runs.map(({ saveCodes: _sc, glassCannonS30Code: _gc, ...rest }) => rest),
      };
    }

    const personasOut = {};
    let exportedSaveCodes = {
      sourcePersona: 'balanced_active',
      sourceSeed: opts.seeds[0],
      stages: {},
      glassCannonS30: null,
    };

    for (const persona of opts.personas) {
      const runs = [];
      for (let i = 0; i < opts.seeds.length; i += 1) {
        const seed = opts.seeds[i];
        const captureSaveCodes = persona === 'balanced_active' && i === 0;
        const result = runSinglePlaytest(persona, seed, captureSaveCodes);
        if (captureSaveCodes) {
          exportedSaveCodes = {
            ...exportedSaveCodes,
            sourcePersona: persona,
            sourceSeed: seed,
            stages: Object.fromEntries(
              SAVE_CODE_STAGES.map((st) => [String(st), result.saveCodes[st] ?? null]),
            ),
          };
        }
        if (persona === 'dps_focused' && i === 0 && result.glassCannonS30Code) {
          exportedSaveCodes.glassCannonS30 = result.glassCannonS30Code;
        }
        runs.push(result);
      }
      personasOut[persona] = aggregatePersona(runs);
    }

    return {
      meta: {
        generatedAt: new Date().toISOString(),
        seeds: opts.seeds,
        checkpointStages: CHECKPOINT_STAGES,
        bossStages: BOSS_STAGES,
        normalStages: NORMAL_STAGES,
        simStepSec: SIM_FIGHT_DELTA,
        simSpeed: SIM_SPEED,
        runtimeMs: Date.now() - startWallMs,
      },
      personas: personasOut,
      saveCodes: exportedSaveCodes,
    };
  } finally {
    Math.random = origMathRandom;
    if (origPerfNowDesc) {
      Object.defineProperty(globalThis.performance, 'now', origPerfNowDesc);
    } else {
      Object.defineProperty(globalThis.performance, 'now', {
        value: origPerfNowFn,
        configurable: true,
        writable: true,
      });
    }
    await server.close();
  }
}

// ---------------------------------------------------------------------------
// Entrypoint
// ---------------------------------------------------------------------------
async function main() {
  const opts = parseArgs(process.argv.slice(2));

  // Standalone compare mode when --compare is provided without --out
  if (opts.compare && !opts.out) {
    printComparisonReport(opts.compare[0], opts.compare[1]);
    return;
  }

  const snapshot = await runTelemetrySimulation(opts);
  if (opts.out) {
    fs.mkdirSync(path.dirname(opts.out), { recursive: true });
    fs.writeFileSync(opts.out, JSON.stringify(snapshot, null, 2), 'utf8');
    console.log(`Saved telemetry snapshot to ${opts.out}`);
  }

  printSnapshotSummary(snapshot);

  if (opts.compare) {
    printComparisonReport(opts.compare[0], opts.compare[1]);
  }
}

main().catch((err) => {
  console.error('playtest_bot failed:', err);
  process.exit(1);
});
