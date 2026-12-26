import type { ActiveEnemy } from '../../shared/types';
import { useGameStore } from '../../store/gameStore';
import { TRAIT_META, getBossTrait } from '../enemies/enemyTraits';
import { getNextBossStage, getTraitBuildLabel } from '../hero/traitBuild';

/** Trait name + one-line effect under a Boss or Elite HP bar */
export function EnemyTraitRow({ enemy }: { enemy: ActiveEnemy }) {
  if (!enemy.trait) return null;
  const meta = TRAIT_META[enemy.trait];
  return (
    <div className={`enemy-trait-row trait-${meta.id}`}>
      <strong className="enemy-trait-name">
        {meta.icon} {meta.name}
      </strong>
      <span className="enemy-trait-effect">{enemy.isElite ? meta.eliteEffect : meta.bossEffect}</span>
    </div>
  );
}

/** On the way to a Boss: its trait and what beats it. One tap opens the card that prepares for it */
export function NextBossTraitChip() {
  const bossStage = useGameStore(getNextBossStage);
  const openBossCard = useGameStore((s) => s.openBossCard);
  const trait = getBossTrait(bossStage);
  if (!trait) return null;
  const meta = TRAIT_META[trait];
  return (
    <button
      type="button"
      className="next-boss-trait-chip"
      title={`${meta.bossEffect}。點一下準備配點`}
      onClick={() => openBossCard('open')}
    >
      👑 #{bossStage} {meta.icon} {meta.name} → {getTraitBuildLabel(trait)} ›
    </button>
  );
}
