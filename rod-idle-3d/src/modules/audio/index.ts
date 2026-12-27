import type { BiomeId } from '../../shared/types';
import type { AudioBiome, SfxType } from './audioEngine';
import { canPlayThrottled, getReadyBus, initAudioUnlock } from './audioEngine';
import {
  playCrit,
  playEnemyDeath,
  playEnemySkill,
  playGenericSkill,
  playSkillCleave,
  playSkillWarcry,
  playSkillWhirlwind,
  playSlash,
} from './combatSfx';
import {
  playSkillBulwark,
  playSkillExecution,
  playSkillSunder,
  playSkillTremor,
} from './skillSfx';
import {
  playBossRoar,
  playBossSpawn,
  playButton,
  playDismantle,
  playFootstep,
  playLevelUp,
  playMonsterCry,
  playPortalWarp,
  playUpgrade,
} from './worldUiSfx';

export { initAudioUnlock };
export type { AudioBiome, SfxType };

function toAudioBiome(biome: BiomeId): AudioBiome {
  if (biome === 'volcano') return 'desert';
  if (biome === 'ruins') return 'forest';
  if (biome === 'sanctum') return 'icefield';
  return biome;
}

export function playSfx(
  type: SfxType,
  muted: boolean,
  biome: BiomeId = 'forest',
): void {
  if (muted) return;

  const bus = getReadyBus();
  if (!bus) return;
  const audioBiome = toAudioBiome(biome);

  try {
    if (!canPlayThrottled(type)) return;

    const now = bus.ctx.currentTime;

    switch (type) {
      case 'slash':
        playSlash(bus, now);
        break;
      case 'crit':
        playCrit(bus, now);
        break;
      case 'footstep':
        playFootstep(bus, now, audioBiome);
        break;
      case 'monster_cry':
        playMonsterCry(bus, now, audioBiome);
        break;
      case 'boss_roar':
        playBossRoar(bus, now, audioBiome);
        break;
      case 'boss_spawn':
        playBossSpawn(bus, now);
        break;
      case 'skill':
        playGenericSkill(bus, now);
        break;
      case 'skill_cleave':
        playSkillCleave(bus, now);
        break;
      case 'skill_whirlwind':
        playSkillWhirlwind(bus, now);
        break;
      case 'skill_warcry':
        playSkillWarcry(bus, now);
        break;
      case 'skill_bulwark':
        playSkillBulwark(bus, now);
        break;
      case 'skill_sunder':
        playSkillSunder(bus, now);
        break;
      case 'skill_tremor':
        playSkillTremor(bus, now);
        break;
      case 'skill_execution':
        playSkillExecution(bus, now);
        break;
      case 'enemy_skill':
        playEnemySkill(bus, now);
        break;
      case 'portal_warp':
        playPortalWarp(bus, now);
        break;
      case 'enemy_death':
        playEnemyDeath(bus, now);
        break;
      case 'level_up':
        playLevelUp(bus, now);
        break;
      case 'upgrade':
        playUpgrade(bus, now);
        break;
      case 'dismantle':
        playDismantle(bus, now);
        break;
      case 'button':
        playButton(bus, now);
        break;
    }
  } catch {
    // Never throw from procedural audio synthesis
  }
}
