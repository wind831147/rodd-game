import type { ActiveEnemy } from '../../shared/types';
import { useGameStore } from '../../store/gameStore';
import { TRAIT_META, getBossTrait } from '../enemies/enemyTraits';
import { MOB_ROLE_META } from '../enemies/mobRoles';
import { getNextBossStage, getTraitBuildLabel } from '../hero/traitBuild';

/** One line under the HP bar: the trait of a Boss or Elite, the role of a normal monster */
export function EnemyTraitRow({ enemy }: { enemy: ActiveEnemy }) {
  if (enemy.role) {
    const role = MOB_ROLE_META[enemy.role];
    return (
      <div className={`enemy-trait-row role-${enemy.role}`}>
        <strong className="enemy-trait-name">
          {role.icon} {role.name}
        </strong>
        <span className="enemy-trait-effect">{role.effect}</span>
      </div>
    );
  }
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
