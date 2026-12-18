import { RARITY_META, SLOT_LABELS, getEquipmentIcon } from '../equipment';
import { BIOMES } from '../world';
import { formatCompactNum, formatNum } from '../../shared/format';
import { useGameStore } from '../../store/gameStore';
import { CRAFT_RECIPES, getRecipeDynamicCost, getRecipePreviewPower } from './craftingData';
import './crafting.css';

export function CraftingPanel() {
  const maxStageReached = useGameStore((s) => s.maxStageReached);
  const equipped = useGameStore((s) => s.equipped);
  const gold = useGameStore((s) => s.gold);
  const materials = useGameStore((s) => s.materials);
  const craftRecipe = useGameStore((s) => s.craftRecipe);

  return (
    <div className="tab-scroll-list">
      <div className="recipe-grid">
        {CRAFT_RECIPES.map((recipe) => {
          const meta = RARITY_META[recipe.rarity];
          const { goldCost, materialCost, effectiveStage } = getRecipeDynamicCost(
            recipe,
            maxStageReached,
          );
          const canAfford = gold >= goldCost && materials >= materialCost;
          const previewPower = getRecipePreviewPower(recipe, maxStageReached);
          const currentPower = equipped[recipe.slot]?.powerScore ?? 0;
          const isUpgrade = previewPower > currentPower;

          return (
            <div
              key={recipe.id}
              className={`recipe-card ${isUpgrade ? 'is-upgrade' : 'is-weaker'}`}
              style={{
                borderColor: isUpgrade ? meta.color : `${meta.color}44`,
                boxShadow: isUpgrade ? `0 0 14px ${meta.color}33` : undefined,
              }}
            >
              <div className="recipe-card-top">
                <div className="recipe-icon-wrap">
                  <div
                    className="equip-icon-frame equip-icon-lg"
                    style={{
                      borderColor: meta.color,
                      boxShadow: `0 0 12px ${meta.color}66, inset 0 0 6px ${meta.color}33`,
                    }}
                  >
                    <img
                      className="equip-icon-img"
                      src={recipe.icon || getEquipmentIcon(recipe.biome, recipe.slot)}
                      alt={recipe.name}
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
                    {!isUpgrade && <span className="recipe-weaker-tag">低於現有裝備</span>}
                  </div>
                  <div style={{ fontSize: 11.5, color: '#e2e8f0' }}>
                    💰 {formatNum(goldCost)} ／ 💎 {materialCost}
                  </div>
                </div>
              </div>
              <button
                className="hud-btn hud-btn-gold"
                disabled={!canAfford}
                onClick={() => craftRecipe(recipe.id)}
              >
                鍛造
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
