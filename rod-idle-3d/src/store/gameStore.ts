import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { createCombatSlice } from '../modules/combat';
import { createCraftingSlice } from '../modules/crafting';
import { createEquipmentSlice } from '../modules/equipment';
import { createHeroSlice } from '../modules/hero';
import { createSaveSlice, rehydrateGameState } from '../modules/save';
import { createSkillsSlice } from '../modules/skills';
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
        maxStageReached: s.maxStageReached,
        party: s.party,
        equipped: s.equipped,
        inventory: s.inventory,
        skills: s.skills,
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
