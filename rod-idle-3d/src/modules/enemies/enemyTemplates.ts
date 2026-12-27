import type { EnemyModelId, EnemyTemplate } from '../../shared/types';
import { EARLY_ENEMY_TEMPLATES } from './earlyEnemyTemplates';
import { LATE_ENEMY_TEMPLATES } from './lateEnemyTemplates';

export const ENEMY_TEMPLATES: Record<EnemyModelId, EnemyTemplate> = {
  ...EARLY_ENEMY_TEMPLATES,
  ...LATE_ENEMY_TEMPLATES,
};
