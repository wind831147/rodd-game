import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { createCombatSlice } from '../modules/combat/combatSlice';
import { createCraftingSlice } from '../modules/crafting/craftingSlice';
import { createEquipmentSlice } from '../modules/equipment/equipmentSlice';
import { createHeroSlice } from '../modules/hero/heroSlice';
import { createSaveSlice, rehydrateGameState } from '../modules/save/saveSlice';
import { createSkillsSlice } from '../modules/skills/skillsSlice';
import type { GameState } from '../shared/types';

export type { GameState };

export const useGameStore = create<GameState>()(
  persist(
    (...a) => ({
      ...createHeroSlice(...a),
      ...createEquipmentSlice(...a),
      ...createSkillsSlice(...a),
      ...createCraftingSlice(...a),
      ...createCombatSlice(...a),
      ...createSaveSlice(...a),
    }),
    {
      name: 'rod-idle-3d-save-v2',
      partialize: (s) => ({
        stage: s.stage,
        killsInStage: s.killsInStage,
        maxStageReached: s.maxStageReached,
        party: s.party,
        equipped: s.equipped,
        inventory: s.inventory,
        dismantleRarities: s.dismantleRarities,
        skills: s.skills,
        learnedSkills: s.learnedSkills,
        equippedSkillSlots: s.equippedSkillSlots,
        autoCastSkills: s.autoCastSkills,
        gold: s.gold,
        materials: s.materials,
        speed: s.speed,
        muted: s.muted,
        clearedFinalBoss: s.clearedFinalBoss,
        lastSavedAt: s.lastSavedAt,
      }),
      onRehydrateStorage: () => (state) => {
        rehydrateGameState(state);
      },
    },
  ),
);
