import type {
  EnemyTraitId,
  GameSlice,
  GameState,
  HeroBuildId,
  HeroState,
  HeroStats,
  HeroUpgrades,
  RebuildPreview,
} from '../../shared/types';
import { formatNum, pushLog } from '../../shared/format';
import { playSfx } from '../audio';
import {
  INITIAL_HERO,
  computeBulkUpgrade,
  computeHeroStats,
  countEffectiveLevels,
  getSecondaryUpgradeCost,
  getUpgradeMaxLevel,
} from './heroData';
import {
  BUILD_LABEL,
  buyMainLevels,
  getBossToggleBlock,
  getBuildStage,
  getResetBlock,
  getResetFee,
  isMainUpgradeKey,
  keepHpRatio,
  placeFreePoints,
  resetBuildPoints,
  syncHeroBuild,
} from './heroBuilds';
import { changeSkillSets, describeSkills, withSkillSet } from '../skills/skillSets';
import { SKILL_ORDER } from '../skills/skillsData';
import { planRebuild } from './bossPlan';
import { describeBuild, placeFreePointsByTrait } from './traitBuild';

export interface HeroSlice {
  party: HeroState[];
  getHeroStats: () => HeroStats;
  upgradeStat: (key: keyof HeroUpgrades, buildId?: HeroBuildId) => void;
  upgradeStatBulk: (key: keyof HeroUpgrades, maxSteps: number, buildId?: HeroBuildId) => number;
  placeBuildPoints: (buildId: HeroBuildId, key: keyof HeroUpgrades, maxSteps: number) => number;
  placeBuildPointsByTrait: (buildId: HeroBuildId, trait: EnemyTraitId) => number;
  resetBuild: (buildId: HeroBuildId) => boolean;
  rebuildForTrait: (buildId: HeroBuildId, trait: EnemyTraitId) => RebuildPreview | null;
  setBossBuildEnabled: (enabled: boolean) => boolean;
  bossCardRequest: GameState['bossCardRequest'];
  openBossCard: (request: GameState['bossCardRequest']) => void;
}

function isEditable(hero: HeroState, buildId: HeroBuildId): boolean {
  return buildId === 'mob' || hero.builds.bossEnabled;
}

/** Re-applies the build for the current stage and keeps the HP bar percentage */
function withBuilds(s: GameState, hero: HeroState, builds: HeroState['builds']): HeroState {
  return keepHpRatio(hero, syncHeroBuild({ ...hero, builds }, getBuildStage(s)), s.equipped);
}

export const createHeroSlice: GameSlice<HeroSlice> = (set, get) => ({
  party: [INITIAL_HERO],

  getHeroStats: () => {
    const s = get();
    // For display: war cry and debuffs come and go, combat adds them itself
    return computeHeroStats(s.party[0], s.equipped, false);
  },

  upgradeStat: (key, buildId) => {
    get().upgradeStatBulk(key, 1, buildId);
  },

  upgradeStatBulk: (key, maxSteps, buildId = 'mob') => {
    const s = get();
    const hero = syncHeroBuild(s.party[0], getBuildStage(s));
    const steps = Math.floor(maxSteps);
    if (!isEditable(hero, buildId) || !(steps >= 1)) return 0;

    let updatedHero: HeroState;
    let count: number;
    let totalCost: number;
    if (isMainUpgradeKey(key)) {
      const bought = buyMainLevels(hero, buildId, key, steps, s.gold);
      ({ count, totalCost } = bought);
      updatedHero = syncHeroBuild({ ...hero, builds: bought.builds }, getBuildStage(s));
    } else {
      const curLv = hero.upgrades[key];
      const room = Math.max(0, getUpgradeMaxLevel(key, hero.level) - curLv);
      const useful = countEffectiveLevels(hero, s.equipped, key, Math.min(steps, room));
      if (useful <= 0) return 0;
      ({ count, totalCost } = computeBulkUpgrade(curLv, s.gold, useful, (lv) => getSecondaryUpgradeCost(key, lv)));
      updatedHero = { ...hero, upgrades: { ...hero.upgrades, [key]: curLv + count } };
    }
    if (count <= 0) return 0;

    playSfx('upgrade', s.muted, s.biome);
    if (key === 'hpLevel' && hero.hp > 0 && s.combatPhase !== 'defeated') {
      const oldMax = computeHeroStats(hero, s.equipped, false).maxHp;
      const newMax = computeHeroStats(updatedHero, s.equipped, false).maxHp;
      updatedHero.hp = Math.min(newMax, hero.hp + Math.max(0, newMax - oldMax));
    }

    set({
      gold: s.gold - totalCost,
      party: [updatedHero],
      lastSavedAt: Date.now(),
    });
    return count;
  },

  placeBuildPoints: (buildId, key, maxSteps) => {
    const s = get();
    const hero = syncHeroBuild(s.party[0], getBuildStage(s));
    if (!isEditable(hero, buildId) || !isMainUpgradeKey(key)) return 0;
    const { builds, count } = placeFreePoints(hero, buildId, key, maxSteps);
    if (count <= 0) return 0;

    playSfx('upgrade', s.muted, s.biome);
    set({ party: [withBuilds(s, hero, builds)], lastSavedAt: Date.now() });
    return count;
  },

  placeBuildPointsByTrait: (buildId, trait) => {
    const s = get();
    const hero = syncHeroBuild(s.party[0], getBuildStage(s));
    if (!isEditable(hero, buildId)) return 0;
    const { builds, count } = placeFreePointsByTrait(hero, buildId, trait);
    if (count <= 0) return 0;

    playSfx('upgrade', s.muted, s.biome);
    set({ party: [withBuilds(s, hero, builds)], lastSavedAt: Date.now() });
    return count;
  },

  resetBuild: (buildId) => {
    const s = get();
    const hero = syncHeroBuild(s.party[0], getBuildStage(s));
    if (!isEditable(hero, buildId) || getResetBlock(hero, buildId, s.gold, s) !== null) return false;

    const fee = getResetFee(hero);
    const builds = resetBuildPoints(hero, buildId);
    playSfx('button', s.muted, s.biome);
    set({
      gold: s.gold - fee,
      party: [withBuilds(s, hero, builds)],
      logs: pushLog(
        s.logs,
        'system',
        `🔄 已重置【${BUILD_LABEL[buildId]}】（${fee > 0 ? `花費 ${formatNum(fee)} 金幣` : '首次免費'}），可自由分配 ${builds[buildId].free} 點。`,
      ),
      lastSavedAt: Date.now(),
    });
    return true;
  },

  // All or nothing: one `set`, so there is never a paid build without its points
  rebuildForTrait: (buildId, trait) => {
    const s = get();
    const hero = syncHeroBuild(s.party[0], getBuildStage(s));
    const plan = planRebuild(hero, s.skillSets, buildId, trait, s.gold, s);
    if (!plan || plan.block !== null) return null;

    const { preview, builds } = plan;
    const { skills } = preview;
    const skillSets = skills ? withSkillSet(s.skillSets, builds, buildId, () => skills) : s.skillSets;
    const carried = skills?.slots.filter((id) => id !== null) ?? [];
    const changes = [
      preview.isEnabling || preview.isResetting ? describeBuild(preview.after) : null,
      skills ? `帶 ${describeSkills(skills.slots)}` : null,
    ].filter((text) => text !== null);
    playSfx('upgrade', s.muted, s.biome);
    set({
      gold: s.gold - preview.fee,
      party: [withBuilds(s, hero, builds)],
      ...changeSkillSets(s, skillSets, builds),
      learnedSkills: SKILL_ORDER.filter((id) => s.learnedSkills.includes(id) || carried.includes(id)),
      logs: pushLog(
        s.logs,
        'system',
        `👑 ${preview.isEnabling ? '已啟用並配好' : '已重配'}【${BUILD_LABEL[buildId]}】：${changes.join('；')}（${preview.fee > 0 ? `花費 ${formatNum(preview.fee)} 金幣` : '免費'}）。`,
      ),
      lastSavedAt: Date.now(),
    });
    return preview;
  },

  bossCardRequest: null,
  openBossCard: (bossCardRequest) =>
    set(bossCardRequest ? { bossCardRequest, activeTab: 'hero' } : { bossCardRequest }),

  setBossBuildEnabled: (enabled) => {
    const s = get();
    const hero = syncHeroBuild(s.party[0], getBuildStage(s));
    if (hero.builds.bossEnabled === enabled || getBossToggleBlock(hero.builds, s) !== null) return false;

    playSfx('button', s.muted, s.biome);
    // From the first enable on, the Boss allocation is its own and survives being switched off
    const builds = { ...hero.builds, bossEnabled: enabled, bossSplit: true };
    set({
      party: [withBuilds(s, hero, builds)],
      ...changeSkillSets(s, s.skillSets, builds),
      logs: pushLog(
        s.logs,
        'system',
        enabled
          ? '👑 已啟用 Boss 配點：Boss 關自動套用這套屬性與技能，其他關卡使用小怪配點。'
          : '👑 已停用 Boss 配點：所有關卡都使用小怪配點，Boss 的屬性與技能會保留。',
      ),
      lastSavedAt: Date.now(),
    });
    return true;
  },
});
