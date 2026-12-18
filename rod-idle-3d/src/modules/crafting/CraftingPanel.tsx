import { RARITY_META, SLOT_LABELS, getEquipmentIcon } from '../equipment';
import { BIOMES } from '../world';
import { formatNum } from '../../shared/format';
import { useGameStore } from '../../store/gameStore';
import { CRAFT_RECIPES } from './craftingData';
import './crafting.css';

export function CraftingPanel() {
  const gold = useGameStore((s) => s.gold);
  const materials = useGameStore((s) => s.materials);
  const craftRecipe = useGameStore((s) => s.craftRecipe);

  return (
    <div className="tab-scroll-list">
      <div className="recipe-grid">
        {CRAFT_RECIPES.map((recipe) => {
          const meta = RARITY_META[recipe.rarity];
          const canAfford = gold >= recipe.goldCost && materials >= recipe.materialCost;
          return (
            <div
              key={recipe.id}
              className="recipe-card"
              style={{
                borderColor: `${meta.color}66`,
                boxShadow: `0 0 12px ${meta.color}1a`,
              }}
            >
              <div className="recipe-card-top">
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
                    {BIOMES[recipe.biome].name}・{SLOT_LABELS[recipe.slot]}（#{recipe.minStage}+）
                  </div>
                  <div style={{ fontSize: 11.5, color: '#e2e8f0' }}>
                    💰 {formatNum(recipe.goldCost)} ／ 💎 {recipe.materialCost}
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
