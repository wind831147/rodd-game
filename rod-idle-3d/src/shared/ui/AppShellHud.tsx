import { useEffect, useRef } from 'react';
import type { EquipSlot, NavTab } from '../types';
import { formatNum } from '../format';
import { useEscLayer } from './useEscLayer';
import { useGameStore } from '../../store/gameStore';
import { HeroPanel, getCheapestUpgradeCost, getUnplacedPoints } from '../../modules/hero';
import { EquipmentPanel } from '../../modules/equipment';
import { SkillActionBar, SkillsPanel, getSkillTodo } from '../../modules/skills';
import {
  CRAFT_RECIPES,
  CraftingPanel,
  getRecipeDynamicCost,
  getRecipePreviewPower,
  isRecipeUnlocked,
} from '../../modules/crafting';
import { HomeSavePanel } from '../../modules/save';
import { HeroVitalBars } from '../../modules/health';
import { DefeatSummaryLine, getFarmLabel, getRetreatStage, getRetryLabel } from '../../modules/combat';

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
  const learnedSkills = useGameStore((s) => s.learnedSkills);
  const skillSets = useGameStore((s) => s.skillSets);
  const gold = useGameStore((s) => s.gold);
  const materials = useGameStore((s) => s.materials);
  const equipped = useGameStore((s) => s.equipped);
  const inventory = useGameStore((s) => s.inventory);

  const canUpgradeStat =
    gold >= getCheapestUpgradeCost(hero, equipped) || getUnplacedPoints(hero.builds) > 0;
  const skillTodo = getSkillTodo(skillSets, learnedSkills, hero);
  const skillGuideLabel =
    skillTodo.unlearned > 0
      ? '👇 點此學技能'
      : skillTodo.unequipped > 0
        ? '👇 點此配置技能'
        : null;
  const canUpgradeSkill = skillTodo.points > 0;

  const slots: EquipSlot[] = ['weapon', 'armor', 'accessory'];
  let betterEquipCount = 0;
  for (const slot of slots) {
    const curPower = equipped[slot]?.powerScore ?? 0;
    if (inventory.some((item) => item.slot === slot && item.powerScore > curPower)) {
      betterEquipCount += 1;
    }
  }

  const canCraft = CRAFT_RECIPES.some((r) => {
    if (!isRecipeUnlocked(r, maxStageReached)) return false;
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
      text: `⚡ 有 ${skillTodo.points} 點技能點可分配！`,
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
    unlearnedCount: skillTodo.unlearned,
    unequippedLearnedCount: skillTodo.unequipped,
    skillGuideLabel,
    availableSkillPoints: skillTodo.points,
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
  const isFarmingFallback = useGameStore((s) => s.isFarmingFallback);
  const retreatToSafeFarm = useGameStore((s) => s.retreatToSafeFarm);
  const retryCurrentStage = useGameStore((s) => s.retryCurrentStage);

  useEscLayer(activeTab !== null, () => setTab(null));

  if (!activeTab) return null;

  const tabMeta = TABS.find((t) => t.id === activeTab);
  const title = tabMeta?.drawerTitle ?? tabMeta?.label ?? '';

  return (
    <section className="drawer-panel glass-panel-gold">
      <div className="drawer-header">
        <div className="drawer-header-left">
          <span className="drawer-title">{title}</span>
          {/* Skills cost no gold, and their points stand next to the set they belong to */}
          {activeTab !== 'skills' && (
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

      {combatPhase === 'defeated' && !isFarmingFallback && (
        <div className="drawer-defeat-bar">
          <DefeatSummaryLine />
          <span>☠️ 戰敗強化中</span>
          <div className="defeat-compact-actions">
            <button
              className="hud-btn defeat-compact-retry"
              onClick={() => {
                setTab(null);
                retryCurrentStage();
              }}
            >
              {getRetryLabel(stage)}
            </button>
            <button
              className="hud-btn defeat-compact-retreat"
              onClick={() => {
                setTab(null);
                retreatToSafeFarm();
              }}
            >
              {getFarmLabel(getRetreatStage({ stage, isFarmingFallback }))}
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
  const isDefeated = useGameStore((s) => s.combatPhase === 'defeated');
  const dockRef = useRef<HTMLElement | null>(null);

  // The battle log pill stands on the dock, whose height differs per screen and font
  useEffect(() => {
    const dock = dockRef.current;
    if (!dock) return;
    const observer = new ResizeObserver(() => {
      document.documentElement.style.setProperty('--dock-height', `${dock.offsetHeight}px`);
    });
    observer.observe(dock);
    return () => observer.disconnect();
  }, []);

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

  const showSkillGuide = activeTab !== 'skills' && Boolean(hints.skillGuideLabel);
  // The bubble makes the dock taller, which would push an open panel into the defeat banner; the tab still pulses
  const showGuideBubble = showSkillGuide && activeTab === null && !isDefeated;

  return (
    <footer ref={dockRef} className="bottom-dock glass-panel">
      <div className="hero-skill-row">
        <HeroVitalBars />
        <SkillActionBar />
      </div>

      <nav className={`bottom-nav ${showGuideBubble ? 'has-guide' : ''}`}>
        {TABS.map((tab) => {
          const badge = getTabBadge(tab.id);
          const isGuided = showSkillGuide && tab.id === 'skills';
          return (
            <button
              key={tab.id}
              type="button"
              className={`nav-tab ${activeTab === tab.id ? 'active' : ''} ${isGuided ? 'skill-guide-pulse' : ''}`}
              onClick={() => setTab(tab.id)}
            >
              {isGuided && showGuideBubble && (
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
