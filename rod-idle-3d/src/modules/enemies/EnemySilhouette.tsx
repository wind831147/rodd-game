import type { EnemyModelId } from '../../shared/types';
import { ENEMY_TEMPLATES } from './enemyTemplates';
import { ForestEnemyMeshes } from './ForestEnemyMeshes';
import { ForestNewcomerMeshes, isForestNewcomer } from './ForestNewcomerMeshes';
import { DesertEnemyMeshes } from './DesertEnemyMeshes';
import { DesertNewcomerMeshes, isDesertNewcomer } from './DesertNewcomerMeshes';
import { IcefieldEnemyMeshes } from './IcefieldEnemyMeshes';
import { IcefieldNewcomerMeshes, isIcefieldNewcomer } from './IcefieldNewcomerMeshes';
import { VolcanoEnemyMeshes } from './VolcanoEnemyMeshes';
import { RuinsEnemyMeshes } from './RuinsEnemyMeshes';
import { SanctumEnemyMeshes } from './SanctumEnemyMeshes';

export function EnemySilhouette({ enemyId }: { enemyId: EnemyModelId }) {
  if (isForestNewcomer(enemyId)) return <ForestNewcomerMeshes enemyId={enemyId} />;
  if (isDesertNewcomer(enemyId)) return <DesertNewcomerMeshes enemyId={enemyId} />;
  if (isIcefieldNewcomer(enemyId)) return <IcefieldNewcomerMeshes enemyId={enemyId} />;
  const biome = ENEMY_TEMPLATES[enemyId].biome;
  if (biome === 'forest') return <ForestEnemyMeshes enemyId={enemyId} />;
  if (biome === 'desert') return <DesertEnemyMeshes enemyId={enemyId} />;
  if (biome === 'icefield') return <IcefieldEnemyMeshes enemyId={enemyId} />;
  if (biome === 'volcano') return <VolcanoEnemyMeshes enemyId={enemyId} />;
  if (biome === 'ruins') return <RuinsEnemyMeshes enemyId={enemyId} />;
  return <SanctumEnemyMeshes enemyId={enemyId} />;
}
