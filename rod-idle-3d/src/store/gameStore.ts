import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { createCombatSlice } from '../modules/combat/combatSlice';
import { createCraftingSlice } from '../modules/crafting/craftingSlice';
import { createEquipmentSlice } from '../modules/equipment/equipmentSlice';
import { createHeroSlice } from '../modules/hero/heroSlice';
import { rehydrateGameState } from '../modules/save/loadState';
import { createSaveSlice } from '../modules/save/saveSlice';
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
        hpBeforeAttempt: s.hpBeforeAttempt,
        isFarmingFallback: s.isFarmingFallback,
        retreatMemory: s.retreatMemory,
        retreatNote: s.retreatNote,
        party: s.party,
        equipped: s.equipped,
        inventory: s.inventory,
        dismantleRarities: s.dismantleRarities,
        autoEquipStronger: s.autoEquipStronger,
        focusBoss: s.focusBoss,
        skills: s.skills,
        learnedSkills: s.learnedSkills,
        equippedSkillSlots: s.equippedSkillSlots,
        skillSets: s.skillSets,
        autoCastSkills: s.autoCastSkills,
        gold: s.gold,
        materials: s.materials,
        speed: s.speed,
        muted: s.muted,
        clearedFinalBoss: s.clearedFinalBoss,
        campaignCap: s.campaignCap,
        lastSavedAt: s.lastSavedAt,
      }),
      // Fields an old save lacks must read as missing, not as those of a new game: `restoreProgress` tells them apart
      merge: (saved, fresh) => ({
        ...fresh,
        ...({ skillSets: undefined, isFarmingFallback: undefined, retreatMemory: undefined, retreatNote: undefined, campaignCap: undefined, ...(saved as object | undefined) } as Partial<GameState>),
      }),
      onRehydrateStorage: () => (state) => {
        rehydrateGameState(state);
      },
    },
  ),
);
