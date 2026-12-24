import type { EquipSlot, NavTab } from '../types';
import { formatNum } from '../format';
import { useGameStore } from '../../store/gameStore';
import { HeroPanel, getUpgradeCost, getUpgradeMaxLevel } from '../../modules/hero';
import { EquipmentPanel } from '../../modules/equipment';
import {
  SKILL_ORDER,
  SkillActionBar,
  SkillsPanel,
  getSkillMaxLevel,
  isSkillUnlocked,
} from '../../modules/skills';
import {
  CRAFT_RECIPES,
  CraftingPanel,
  getRecipeDynamicCost,
  getRecipePreviewPower,
} from '../../modules/crafting';
import { HomeSavePanel } from '../../modules/save';
import { HeroVitalBars } from '../../modules/health';

const TABS: { id: NavTab; label: string; drawerTitle?: string }[] = [
  { id: 'hero', label: '角色' },
  { id: 'items', label: '裝備' },
  { id: 'home', label: '紀錄', drawerTitle: '📜 冒險紀錄' },
  { id: 'skills', label: '技能' },
  { id: 'craft', label: '製作' },
];

export function useUpgradeHints() {
  const maxStageReached = useGameStore((s) => s.maxStageReached);
  const hero = useGameStore((s) => s.party[0]);
  const skills = useGameStore((s) => s.skills);
  const learnedSkills = useGameStore((s) => s.learnedSkills);
  const equippedSkillSlots = useGameStore((s) => s.equippedSkillSlots);
  const gold = useGameStore((s) => s.gold);
  const materials = useGameStore((s) => s.materials);
  const equipped = useGameStore((s) => s.equipped);
  const inventory = useGameStore((s) => s.inventory);
  const availableSkillPoints = useGameStore((s) => s.getAvailableSkillPoints());

  const u = hero.upgrades;
  const upgradeKeys: (keyof typeof u)[] = ['atkLevel', 'hpLevel', 'defLevel', 'critLevel', 'aspdLevel'];
  const minStatCost = Math.min(
    ...upgradeKeys
      .filter((k) => u[k] < getUpgradeMaxLevel(k, hero.level))
      .map((k) => getUpgradeCost(u[k])),
  );
  const canUpgradeStat = Number.isFinite(minStatCost) && gold >= minStatCost;
  const maxSkillLv = getSkillMaxLevel(hero.level);
  const unlearnedCount = SKILL_ORDER.filter(
    (id) => isSkillUnlocked(id, hero.level) && !learnedSkills.includes(id),
  ).length;
  const hasEmptySkillSlot = equippedSkillSlots.some((slot) => slot === null);
  const unequippedLearnedCount = learnedSkills.filter(
    (id) => isSkillUnlocked(id, hero.level) && !equippedSkillSlots.includes(id),
  ).length;
  const skillGuideLabel =
    unlearnedCount > 0
      ? '👇 點此學技能'
      : unequippedLearnedCount > 0 && hasEmptySkillSlot
        ? '👇 點此配置技能'
        : null;
  const hasAllocatableSkill = SKILL_ORDER.some(
    (id) =>
      isSkillUnlocked(id, hero.level) &&
      learnedSkills.includes(id) &&
      skills[id].level < maxSkillLv,
  );
  const canUpgradeSkill = availableSkillPoints > 0 && hasAllocatableSkill;

  const slots: EquipSlot[] = ['weapon', 'armor', 'accessory'];
  let betterEquipCount = 0;
  for (const slot of slots) {
    const curPower = equipped[slot]?.powerScore ?? 0;
    if (inventory.some((item) => item.slot === slot && item.powerScore > curPower)) {
      betterEquipCount += 1;
    }
  }

  const canCraft = CRAFT_RECIPES.some((r) => {
    const { goldCost, materialCost } = getRecipeDynamicCost(r, maxStageReached);
    return (
      gold >= goldCost &&
      materials >= materialCost &&
      getRecipePreviewPower(r, maxStageReached) > (equipped[r.slot]?.powerScore ?? 0)
    );
  });

  let topHint: { tab: NavTab; text: string; tone: 'equip' | 'craft' | 'skill' | 'stat' } | null =
    null;
  if (betterEquipCount > 0) {
    topHint = {
      tab: 'items',
      text: `✨ 裝備有 ${betterEquipCount} 件更強裝備！點此穿戴`,
      tone: 'equip',
    };
  } else if (canUpgradeSkill) {
    topHint = {
      tab: 'skills',
      text: `⚡ 有 ${availableSkillPoints} 點技能點可分配！`,
      tone: 'skill',
    };
  } else if (canCraft) {
    topHint = { tab: 'craft', text: '⚒️ 素材齊全！可鍛造全新裝備', tone: 'craft' };
  } else if (canUpgradeStat) {
    topHint = { tab: 'hero', text: '⬆️ 金幣充足！點此強化角色屬性', tone: 'stat' };
  }

  return {
    canUpgradeStat,
    betterEquipCount,
    canUpgradeSkill,
    unlearnedCount,
    unequippedLearnedCount,
    skillGuideLabel,
    availableSkillPoints,
    canCraft,
    topHint,
  };
}

export function TabDrawer() {
  const activeTab = useGameStore((s) => s.activeTab);
  const setTab = useGameStore((s) => s.setTab);
  const gold = useGameStore((s) => s.gold);
  const materials = useGameStore((s) => s.materials);
  const combatPhase = useGameStore((s) => s.combatPhase);
  const stage = useGameStore((s) => s.stage);
  const retreatToSafeFarm = useGameStore((s) => s.retreatToSafeFarm);
  const retryCurrentStage = useGameStore((s) => s.retryCurrentStage);
  const spentSkillPoints = useGameStore((s) => s.getTotalSpentSkillPoints());
  const resetSkills = useGameStore((s) => s.resetSkills);

  if (!activeTab) return null;

  const tabMeta = TABS.find((t) => t.id === activeTab);
  const title = tabMeta?.drawerTitle ?? tabMeta?.label ?? '';

  return (
    <section className="drawer-panel glass-panel-gold">
      <div className="drawer-header">
        <div className="drawer-header-left">
          <span className="drawer-title">{title}</span>
          {activeTab === 'skills' ? (
            <div className="drawer-skill-tools">
              <button
                type="button"
                className="hud-btn drawer-reset-sp-btn"
                disabled={spentSkillPoints === 0}
                onClick={resetSkills}
              >
                🔄 免費重置
              </button>
            </div>
          ) : (
            <span className="drawer-live-wallet">
              💰 {formatNum(gold)} · 💎 {formatNum(materials)}
            </span>
          )}
        </div>
        <button
          type="button"
          className="hud-btn drawer-close-btn drawer-header-home-btn"
          onClick={() => setTab(null)}
          title="返回主戰鬥畫面"
        >
          🏠 返回主畫面
        </button>
      </div>

      {combatPhase === 'defeated' && (
        <div className="drawer-defeat-bar">
          <span>☠️ 戰敗強化中</span>
          <div className="defeat-compact-actions">
            <button
              className="hud-btn defeat-compact-retry"
              onClick={() => {
                setTab(null);
                retryCurrentStage();
              }}
            >
              ⚔️ 滿血再戰 (#{stage})
            </button>
            <button
              className="hud-btn defeat-compact-retreat"
              onClick={() => {
                setTab(null);
                retreatToSafeFarm();
              }}
            >
              🔄 安全農怪
            </button>
          </div>
        </div>
      )}

      <div className="drawer-body">
        {activeTab === 'hero' && <HeroPanel />}
        {activeTab === 'items' && <EquipmentPanel />}
        {activeTab === 'skills' && <SkillsPanel />}
        {activeTab === 'craft' && <CraftingPanel />}
        {activeTab === 'home' && <HomeSavePanel />}
      </div>
    </section>
  );
}

export function BottomDock() {
  const activeTab = useGameStore((s) => s.activeTab);
  const setTab = useGameStore((s) => s.setTab);
  const hints = useUpgradeHints();

  const getTabBadge = (tabId: NavTab): { show: boolean; count?: number } => {
    if (tabId === 'hero') return { show: hints.canUpgradeStat };
    if (tabId === 'items') return { show: hints.betterEquipCount > 0, count: hints.betterEquipCount };
    if (tabId === 'skills') {
      if (hints.unlearnedCount > 0) {
        return { show: true, count: hints.unlearnedCount };
      }
      if (hints.skillGuideLabel) {
        return { show: true, count: hints.unequippedLearnedCount };
      }
      return { show: hints.canUpgradeSkill, count: hints.availableSkillPoints };
    }
    if (tabId === 'craft') return { show: hints.canCraft };
    return { show: false };
  };

  return (
    <footer className="bottom-dock glass-panel">
      <div className="hero-skill-row">
        <HeroVitalBars />
        <SkillActionBar />
      </div>

      <nav className="bottom-nav">
        {TABS.map((tab) => {
          const badge = getTabBadge(tab.id);
          const showSkillGuide =
            tab.id === 'skills' && activeTab !== 'skills' && Boolean(hints.skillGuideLabel);
          return (
            <button
              key={tab.id}
              type="button"
              className={`nav-tab ${activeTab === tab.id ? 'active' : ''} ${showSkillGuide ? 'skill-guide-pulse' : ''}`}
              onClick={() => setTab(tab.id)}
            >
              {showSkillGuide && (
                <span className="nav-guide-pill" aria-hidden="true">
                  {hints.skillGuideLabel}
                </span>
              )}
              <span>{tab.label}</span>
              {badge.show && (
                <span
                  className={badge.count ? 'tab-alert-count' : 'tab-alert-dot'}
                  aria-label="可強化或裝備提示"
                >
                  {badge.count ?? ''}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </footer>
  );
}
