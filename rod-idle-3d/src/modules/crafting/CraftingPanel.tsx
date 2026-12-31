import { useEffect, useRef, useState } from 'react';
import type { CraftRecipe, EquipmentItem } from '../../shared/types';
import {
  AFFIX_META,
  RARITY_META,
  SLOT_LABELS,
  getAffixForItem,
  getEquipmentIcon,
  getItemAffix,
} from '../equipment';
import { BIOMES } from '../world';
import { formatCompactNum, formatNum } from '../../shared/format';
import { blockHeldKey, useTimedConfirm } from '../../shared/ui/useTimedConfirm';
import { useGameStore } from '../../store/gameStore';
import {
  CRAFT_RECIPES,
  getRecipeDynamicCost,
  getRecipePreviewPower,
  isRecipeUnlocked,
} from './craftingData';
import './crafting.css';

export function CraftingPanel() {
  const maxStageReached = useGameStore((s) => s.maxStageReached);
  const equipped = useGameStore((s) => s.equipped);
  const gold = useGameStore((s) => s.gold);
  const materials = useGameStore((s) => s.materials);
  const craftRecipe = useGameStore((s) => s.craftRecipe);
  const equipItem = useGameStore((s) => s.equipItem);

  const [craftedToast, setCraftedToast] = useState<EquipmentItem | null>(null);
  const { armedKey, press } = useTimedConfirm();
  const toastTimerRef = useRef<number | null>(null);

  // Preload all 9 crafting icons so frames never flash blank on first open
  useEffect(() => {
    for (const r of CRAFT_RECIPES) {
      const img = new Image();
      img.src = r.icon || getEquipmentIcon(r.biome, r.slot);
    }
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const handleCraft = (recipeId: string) => {
    const item = craftRecipe(recipeId);
    if (!item) return;
    setCraftedToast(item);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setCraftedToast(null);
      toastTimerRef.current = null;
    }, 3200);
  };

  const handleQuickEquip = () => {
    if (!craftedToast) return;
    equipItem(craftedToast.uid);
    setCraftedToast(null);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
  };

  const getPowers = (recipe: CraftRecipe) => {
    const unlocked = isRecipeUnlocked(recipe, maxStageReached);
    const previewPower = getRecipePreviewPower(recipe, maxStageReached);
    const currentPower = equipped[recipe.slot]?.powerScore ?? 0;
    return { recipe, unlocked, previewPower, currentPower, isUpgrade: unlocked && previewPower > currentPower };
  };
  const all = CRAFT_RECIPES.map(getPowers);
  const recipes = [
    ...all.filter((r) => r.unlocked && r.isUpgrade),
    ...all.filter((r) => r.unlocked && !r.isUpgrade),
    ...all.filter((r) => !r.unlocked),
  ];
  const toastIsUpgrade =
    craftedToast !== null &&
    craftedToast.powerScore > (equipped[craftedToast.slot]?.powerScore ?? 0);

  return (
    <div className="craft-panel-root">
      {craftedToast && (
        <div
          className="craft-toast-bar"
          style={{ borderColor: RARITY_META[craftedToast.rarity].color }}
        >
          <div className="craft-toast-text">
            <span>🔨 鍛造成功！獲得</span>
            <strong style={{ color: RARITY_META[craftedToast.rarity].color }}>
              [{RARITY_META[craftedToast.rarity].label}] {craftedToast.name}
            </strong>
            {(() => {
              const affixId = getItemAffix(craftedToast);
              if (!affixId) return null;
              const am = AFFIX_META[affixId];
              return <span style={{ color: am.color, fontWeight: 700 }}>{am.shortLabel}</span>;
            })()}
            <span className="craft-toast-power">（戰力 {formatCompactNum(craftedToast.powerScore)}）</span>
          </div>
          {toastIsUpgrade ? (
            <button
              type="button"
              className="hud-btn hud-btn-gold craft-toast-equip-btn"
              onClick={handleQuickEquip}
            >
              ⚡ 立即穿戴
            </button>
          ) : (
            <span className="craft-toast-power">已放入背包</span>
          )}
        </div>
      )}

      <div className="tab-scroll-list">
        <div className="recipe-grid">
          {recipes.map(({ recipe, unlocked, previewPower, currentPower, isUpgrade }) => {
            const meta = RARITY_META[recipe.rarity];
            const { goldCost, materialCost, effectiveStage } = getRecipeDynamicCost(
              recipe,
              maxStageReached,
            );
            const canAfford = unlocked && gold >= goldCost && materials >= materialCost;
            const affixId = getAffixForItem(recipe.biome, recipe.rarity);
            const affixMeta = affixId ? AFFIX_META[affixId] : null;

            return (
              <div
                key={recipe.id}
                className={`recipe-card ${!unlocked ? 'is-locked' : isUpgrade ? 'is-upgrade' : 'is-weaker'}`}
                style={{
                  borderColor: !unlocked
                    ? 'rgba(148,163,184,0.22)'
                    : isUpgrade
                      ? meta.color
                      : `${meta.color}44`,
                  boxShadow: isUpgrade ? `0 0 14px ${meta.color}33` : undefined,
                }}
              >
                <div className="recipe-card-top">
                  <div className="recipe-icon-wrap">
                    <div
                      className="equip-icon-frame equip-icon-lg craft-icon-placeholder"
                      style={{
                        borderColor: unlocked ? meta.color : 'rgba(148,163,184,0.35)',
                        boxShadow: unlocked
                          ? `0 0 12px ${meta.color}66, inset 0 0 6px ${meta.color}33`
                          : undefined,
                      }}
                    >
                      <img
                        className="equip-icon-img"
                        src={recipe.icon || getEquipmentIcon(recipe.biome, recipe.slot)}
                        alt={recipe.name}
                        loading="eager"
                        decoding="sync"
                      />
                    </div>
                    {isUpgrade && (
                      <span className="recipe-upgrade-badge" title="預期戰力高於目前裝備">
                        ▲ 提升
                      </span>
                    )}
                  </div>
                  <div className="recipe-card-info">
                    <div className="recipe-card-header">
                      <strong className="equip-item-name" style={{ color: meta.color }}>
                        {recipe.name}
                      </strong>
                      <span className="recipe-rarity-tag" style={{ color: meta.color }}>
                        {meta.label}
                      </span>
                    </div>
                    <div style={{ fontSize: 11, color: '#94a3b8' }}>
                      {BIOMES[recipe.biome].name}・{SLOT_LABELS[recipe.slot]}（鑄造階級 #{effectiveStage}）
                    </div>
                    <div className="recipe-power-line">
                      <span>預期戰力 {formatCompactNum(previewPower)}</span>
                      {!unlocked ? (
                        <span className="recipe-locked-tag">🔒 第 #{recipe.minStage} 關解鎖</span>
                      ) : !isUpgrade ? (
                        <span className="recipe-weaker-tag">低於現有裝備</span>
                      ) : null}
                    </div>
                    <div style={{ fontSize: 11.5, color: '#e2e8f0' }}>
                      💰 {formatNum(goldCost)} ／ 💎 {materialCost}
                    </div>
                    {affixMeta && (
                      <div className="recipe-affix-tag" style={{ borderColor: `${affixMeta.color}77` }}>
                        <strong style={{ color: affixMeta.color }}>{affixMeta.shortLabel}</strong>
                        <span>
                          ：破 #{affixMeta.bossStage} {affixMeta.sealName}・{affixMeta.passiveEffect}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  className={`hud-btn ${!unlocked ? 'recipe-locked-btn' : isUpgrade ? 'hud-btn-gold' : 'recipe-weaker-btn'}`}
                  disabled={!canAfford}
                  onKeyDown={blockHeldKey}
                  onClick={() =>
                    isUpgrade
                      ? handleCraft(recipe.id)
                      : press(recipe.id, () => handleCraft(recipe.id))
                  }
                >
                  {!unlocked
                    ? `🔒 抵達第 #${recipe.minStage} 關解鎖`
                    : isUpgrade
                      ? '鍛造'
                      : armedKey === recipe.id
                        ? `確認？戰力 ${formatCompactNum(currentPower)} → ${formatCompactNum(previewPower)}`
                        : '仍要鍛造'}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
