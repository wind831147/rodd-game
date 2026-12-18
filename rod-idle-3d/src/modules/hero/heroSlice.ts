import type { GameSlice, HeroState, HeroStats, HeroUpgrades } from '../../shared/types';
import { playSfx } from '../audio';
import { INITIAL_HERO, computeBulkUpgrade, computeHeroStats, getUpgradeMaxLevel } from './heroData';

export interface HeroSlice {
  party: HeroState[];
  getHeroStats: () => HeroStats;
  upgradeStat: (key: keyof HeroUpgrades) => void;
  upgradeStatBulk: (key: keyof HeroUpgrades, maxSteps: number) => number;
}

export const createHeroSlice: GameSlice<HeroSlice> = (set, get) => ({
  party: [INITIAL_HERO],

  getHeroStats: () => {
    const s = get();
    return computeHeroStats(
      s.party[0],
      s.equipped,
      s.warCryRemaining > 0,
      s.skills.war_cry.level,
    );
  },

  upgradeStat: (key) => {
    get().upgradeStatBulk(key, 1);
  },

  upgradeStatBulk: (key, maxSteps) => {
    const s = get();
    const hero = s.party[0];
    const curLv = hero.upgrades[key];
    const maxLv = getUpgradeMaxLevel(key);
    const remainingCap = Number.isFinite(maxLv) ? Math.max(0, maxLv - curLv) : maxSteps;
    const effectiveSteps = Math.min(maxSteps, remainingCap);
    if (effectiveSteps <= 0) return 0;

    const { count, totalCost } = computeBulkUpgrade(curLv, s.gold, effectiveSteps);
    if (count <= 0) return 0;

    playSfx('upgrade', s.muted, s.biome);
    const updatedHero: HeroState = {
      ...hero,
      upgrades: { ...hero.upgrades, [key]: curLv + count },
    };
    const oldStats = computeHeroStats(
      hero,
      s.equipped,
      s.warCryRemaining > 0,
      s.skills.war_cry.level,
    );
    const newStats = computeHeroStats(
      updatedHero,
      s.equipped,
      s.warCryRemaining > 0,
      s.skills.war_cry.level,
    );
    if (key === 'hpLevel' && s.combatPhase !== 'defeated') {
      const hpGain = Math.max(0, newStats.maxHp - oldStats.maxHp);
      updatedHero.hp = Math.min(newStats.maxHp, hero.hp + hpGain);
    }

    set({
      gold: s.gold - totalCost,
      party: [updatedHero],
      lastSavedAt: Date.now(),
    });
    return count;
  },
});
