import type { EnemyDebuffSpec, EnemyModelId, EnemySkillDef, MobRoleId } from '../../shared/types';
import { MOB_BREAK_SECONDS, POISON_SECONDS } from './mobRoles';

export const ENEMY_SKILLS: Record<EnemyModelId, EnemySkillDef> = {
  forest_slime: { name: '酸液飛濺', multiplier: 1.55, vfxType: 'enemy_acid', color: '#4ade80' },
  forest_goblin: { name: '狂暴重棒', multiplier: 1.6, vfxType: 'enemy_dark_slash', color: '#a3e635' },
  forest_wolf: { name: '蒼月撕咬', multiplier: 1.65, vfxType: 'enemy_dark_slash', color: '#94a3b8' },
  forest_wasp: { name: '連環毒刺', multiplier: 1.5, vfxType: 'enemy_acid', color: '#facc15' },
  forest_boar: { name: '荊刺衝撞', multiplier: 1.8, vfxType: 'enemy_slam', color: '#f59e0b' },
  forest_mushroom: { name: '孢子爆發', multiplier: 2.0, vfxType: 'enemy_acid', color: '#e879f9' },
  boss_horn_bison: { name: '裂地衝角', multiplier: 1.9, vfxType: 'enemy_slam', color: '#f59e0b' },
  boss_moss_golem: { name: '大地震擊', multiplier: 1.9, vfxType: 'enemy_slam', color: '#22c55e' },
  mega_world_treant: { name: '太古根脈崩裂', multiplier: 2.1, vfxType: 'enemy_slam', color: '#10b981' },
  desert_scorpion: { name: '劇毒尾刺', multiplier: 1.65, vfxType: 'enemy_acid', color: '#ef4444' },
  desert_mummy: { name: '冥砂咒縛', multiplier: 1.6, vfxType: 'enemy_dark_slash', color: '#38bdf8' },
  desert_beetle: { name: '黃金衝角', multiplier: 1.65, vfxType: 'enemy_slam', color: '#f59e0b' },
  desert_vulture: { name: '疾風俯衝', multiplier: 1.5, vfxType: 'enemy_dark_slash', color: '#fbbf24' },
  desert_priest: { name: '冥蝕咒彈', multiplier: 1.6, vfxType: 'enemy_acid', color: '#a855f7' },
  desert_worm: { name: '流沙吞噬', multiplier: 1.95, vfxType: 'enemy_slam', color: '#d97706' },
  boss_sand_pharaoh: { name: '法老烈日射線', multiplier: 1.95, vfxType: 'enemy_solar', color: '#fbbf24' },
  boss_anubis_warden: { name: '冥界審判斬', multiplier: 1.95, vfxType: 'enemy_dark_slash', color: '#f59e0b' },
  mega_sun_sphinx: { name: '天陽審判・熔岩爆', multiplier: 2.12, vfxType: 'enemy_solar', color: '#f97316' },
  ice_wisp: { name: '極寒冰錐', multiplier: 1.6, vfxType: 'enemy_frost', color: '#67e8f9' },
  ice_yeti: { name: '雪崩猛擊', multiplier: 1.7, vfxType: 'enemy_slam', color: '#bae6fd' },
  ice_knight: { name: '霜刃十字斬', multiplier: 1.7, vfxType: 'enemy_dark_slash', color: '#38bdf8' },
  ice_owl: { name: '冰羽急襲', multiplier: 1.5, vfxType: 'enemy_frost', color: '#7dd3fc' },
  ice_shaman: { name: '碎甲冰嵐', multiplier: 1.65, vfxType: 'enemy_frost', color: '#38bdf8' },
  ice_mammoth: { name: '冰河巨牙衝', multiplier: 1.95, vfxType: 'enemy_slam', color: '#bae6fd' },
  boss_frost_giant: { name: '冰川碎地擊', multiplier: 2.0, vfxType: 'enemy_frost', color: '#0ea5e9' },
  boss_fenrir_wolf: { name: '永凍狼嚎撕裂', multiplier: 2.0, vfxType: 'enemy_frost', color: '#0ea5e9' },
  mega_frost_dragon: { name: '永凍龍息・極光吐息', multiplier: 2.15, vfxType: 'enemy_frost', color: '#22d3ee' },
  volcano_slime: { name: '熔漿噴濺', multiplier: 1.6, vfxType: 'enemy_acid', color: '#f97316' },
  volcano_goblin: { name: '黑曜炎棒', multiplier: 1.68, vfxType: 'enemy_dark_slash', color: '#fb923c' },
  volcano_hound: { name: '獄火撲咬', multiplier: 1.7, vfxType: 'enemy_dark_slash', color: '#ef4444' },
  volcano_gargoyle: { name: '焦翼俯衝', multiplier: 1.55, vfxType: 'enemy_dark_slash', color: '#f97316' },
  volcano_tortoise: { name: '熔岩震地衝', multiplier: 1.98, vfxType: 'enemy_slam', color: '#ea580c' },
  volcano_shroom: { name: '爆炎孢子彈', multiplier: 1.95, vfxType: 'enemy_solar', color: '#fb923c' },
  boss_obsidian_colossus: { name: '熔岩崩裂擊', multiplier: 2.0, vfxType: 'enemy_slam', color: '#f97316' },
  boss_inferno_bull: { name: '烈焰衝角', multiplier: 2.0, vfxType: 'enemy_slam', color: '#ef4444' },
  mega_balrog_overlord: { name: '焚世煉獄吐息', multiplier: 2.15, vfxType: 'enemy_solar', color: '#f97316' },
  ruins_wraith: { name: '幽光噬魂箭', multiplier: 1.62, vfxType: 'enemy_frost', color: '#a855f7' },
  ruins_sentinel: { name: '符文破甲槍', multiplier: 1.72, vfxType: 'enemy_dark_slash', color: '#818cf8' },
  ruins_stalker: { name: '暗影瞬襲', multiplier: 1.7, vfxType: 'enemy_dark_slash', color: '#c084fc' },
  ruins_eye: { name: '星隕射線', multiplier: 1.58, vfxType: 'enemy_solar', color: '#38bdf8' },
  ruins_gorgon: { name: '石化咒束', multiplier: 1.68, vfxType: 'enemy_acid', color: '#a855f7' },
  ruins_crystal: { name: '星核爆裂', multiplier: 2.0, vfxType: 'enemy_solar', color: '#67e8f9' },
  boss_rune_warden: { name: '星隕符文光束', multiplier: 2.02, vfxType: 'enemy_solar', color: '#a855f7' },
  boss_void_scorpion: { name: '虛空劇毒尾針', multiplier: 2.02, vfxType: 'enemy_acid', color: '#c084fc' },
  mega_astral_arbiter: { name: '星穹湮滅審判', multiplier: 2.18, vfxType: 'enemy_solar', color: '#a855f7' },
  sanctum_seraph: { name: '熾羽聖斬', multiplier: 1.58, vfxType: 'enemy_solar', color: '#fde047' },
  sanctum_paladin: { name: '聖殿審判槍', multiplier: 1.75, vfxType: 'enemy_dark_slash', color: '#fbbf24' },
  sanctum_pegasus: { name: '天馬星衝', multiplier: 1.72, vfxType: 'enemy_slam', color: '#7dd3fc' },
  sanctum_wheel: { name: '聖光灼輪', multiplier: 1.65, vfxType: 'enemy_solar', color: '#fef08a' },
  sanctum_griffin: { name: '金翼裂空擊', multiplier: 2.02, vfxType: 'enemy_slam', color: '#f59e0b' },
  sanctum_mage: { name: '星穹神諭波', multiplier: 1.7, vfxType: 'enemy_solar', color: '#38bdf8' },
  boss_sky_templar: { name: '聖光破曉天斬', multiplier: 2.05, vfxType: 'enemy_solar', color: '#fbbf24' },
  boss_celestial_titan: { name: '天穹神罰重擊', multiplier: 2.05, vfxType: 'enemy_slam', color: '#38bdf8' },
  mega_genesis_dragon: { name: '創世星穹龍息', multiplier: 2.2, vfxType: 'enemy_solar', color: '#fde047' },
};

/**
 * High-Pressure Boss Debuff rotation per Boss skill cast (cycles each time the Boss casts its skill).
 * Empty slots create ~4s counterplay windows between high-pressure bursts (~55-60% uptime instead of 100% permanent lock).
 */
export const BOSS_DEBUFF_ROTATION: Partial<Record<EnemyModelId, EnemyDebuffSpec[][]>> = {
  boss_moss_golem: [[{ id: 'weaken', duration: 5.0 }], []],
  boss_horn_bison: [[{ id: 'weaken', duration: 5.0 }], []],
  mega_world_treant: [[{ id: 'weaken', duration: 5.5 }], [{ id: 'silence', duration: 4.5 }], []],
  boss_sand_pharaoh: [[{ id: 'silence', duration: 5.0 }], []],
  boss_anubis_warden: [[{ id: 'silence', duration: 5.0 }], []],
  mega_sun_sphinx: [[{ id: 'silence', duration: 5.0 }], [{ id: 'armor_break', duration: 5.5 }], []],
  boss_frost_giant: [[{ id: 'armor_break', duration: 5.5 }], []],
  boss_fenrir_wolf: [[{ id: 'armor_break', duration: 5.5 }], []],
  mega_frost_dragon: [
    [
      { id: 'weaken', duration: 5.0 },
      { id: 'armor_break', duration: 5.5 },
    ],
    [{ id: 'silence', duration: 5.0 }],
    [{ id: 'armor_break', duration: 5.5 }],
  ],
  boss_obsidian_colossus: [[{ id: 'weaken', duration: 5.0 }], [{ id: 'armor_break', duration: 5.0 }], []],
  boss_inferno_bull: [[{ id: 'weaken', duration: 5.0 }], [{ id: 'armor_break', duration: 5.0 }], []],
  mega_balrog_overlord: [
    [
      { id: 'weaken', duration: 5.0 },
      { id: 'armor_break', duration: 5.5 },
    ],
    [{ id: 'silence', duration: 5.0 }],
    [{ id: 'armor_break', duration: 5.5 }],
  ],
  boss_rune_warden: [[{ id: 'silence', duration: 5.0 }], [{ id: 'armor_break', duration: 5.5 }], []],
  boss_void_scorpion: [[{ id: 'silence', duration: 5.0 }], [{ id: 'armor_break', duration: 5.5 }], []],
  mega_astral_arbiter: [
    [
      { id: 'silence', duration: 5.0 },
      { id: 'armor_break', duration: 5.5 },
    ],
    [{ id: 'weaken', duration: 5.0 }],
    [{ id: 'silence', duration: 5.0 }],
  ],
  boss_sky_templar: [[{ id: 'armor_break', duration: 5.5 }], [{ id: 'weaken', duration: 5.0 }], []],
  boss_celestial_titan: [[{ id: 'armor_break', duration: 5.5 }], [{ id: 'weaken', duration: 5.0 }], []],
  mega_genesis_dragon: [
    [
      { id: 'weaken', duration: 5.0 },
      { id: 'armor_break', duration: 5.5 },
    ],
    [{ id: 'silence', duration: 5.0 }],
    [{ id: 'armor_break', duration: 5.5 }],
  ],
};

/** Poison and armor break come with the skill, never with a plain hit */
export function getMobSkillDebuffs(role: MobRoleId | null | undefined): EnemyDebuffSpec[] {
  if (role === 'poison') return [{ id: 'poison', duration: POISON_SECONDS }];
  if (role === 'break') return [{ id: 'armor_break', duration: MOB_BREAK_SECONDS }];
  return [];
}

export function getBossSkillDebuffs(
  enemyId: EnemyModelId,
  skillCastIndex: number,
): EnemyDebuffSpec[] {
  const rotation = BOSS_DEBUFF_ROTATION[enemyId];
  if (!rotation || rotation.length === 0) return [];
  return rotation[Math.abs(skillCastIndex) % rotation.length];
}
