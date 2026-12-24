import type { SkillDef, SkillId, SkillRuntime } from '../../shared/types';

export const SKILL_SLOT_COUNT = 3;

export const SKILL_ORDER: SkillId[] = ['heavy_cleave', 'whirlwind', 'war_cry'];

export const SKILLS: Record<SkillId, SkillDef> = {
  heavy_cleave: {
    id: 'heavy_cleave',
    name: '重劈斬',
    icon: './icons/skills/heavy_cleave.jpg',
    description: '高舉大劍奮力劈下，對主目標造成巨額傷害並對周圍敵人造成 45% 順劈濺射。',
    unlockLevel: 2,
    cooldown: 6,
    baseMultiplier: 2.35,
    perLevelMultiplier: 0.18,
  },
  whirlwind: {
    id: 'whirlwind',
    name: '旋風斬',
    icon: './icons/skills/whirlwind.jpg',
    description: '迴旋揮舞大劍，對全場所有敵人造成 3 段連擊刀氣（多目標溫和分攤：2隻75%/3隻60%）。',
    unlockLevel: 11,
    cooldown: 9,
    baseMultiplier: 1.2,
    perLevelMultiplier: 0.095,
  },
  war_cry: {
    id: 'war_cry',
    name: '戰吼',
    icon: './icons/skills/war_cry.jpg',
    description: '高舉大劍仰天咆哮，8 秒內大幅提升攻擊力與攻速 +25%。',
    unlockLevel: 21,
    cooldown: 16,
    baseMultiplier: 0.45,
    perLevelMultiplier: 0.045,
    buffDuration: 8,
  },
};

export const INITIAL_SKILLS: Record<SkillId, SkillRuntime> = {
  heavy_cleave: { id: 'heavy_cleave', level: 1, cooldownRemaining: 0 },
  whirlwind: { id: 'whirlwind', level: 1, cooldownRemaining: 0 },
  war_cry: { id: 'war_cry', level: 1, cooldownRemaining: 0 },
};

export function isSkillUnlocked(skillId: SkillId, heroLevel: number): boolean {
  return heroLevel >= SKILLS[skillId].unlockLevel;
}

export function getUnlockedSkills(heroLevel: number): SkillId[] {
  return SKILL_ORDER.filter((id) => isSkillUnlocked(id, heroLevel));
}

export function getDefaultEquippedSkillSlots(heroLevel: number): (SkillId | null)[] {
  const unlocked = getUnlockedSkills(heroLevel);
  return Array.from({ length: SKILL_SLOT_COUNT }, (_, i) => unlocked[i] ?? null);
}

export function normalizeLearnedSkills(
  rawLearned: unknown,
  rawSlots: unknown,
  skills: Partial<Record<SkillId, SkillRuntime>> | undefined,
  heroLevel: number,
): SkillId[] {
  // Backward compatibility: legacy saves without learnedSkills auto-learn all unlocked skills
  if (!Array.isArray(rawLearned)) {
    return getUnlockedSkills(heroLevel);
  }
  const learned = new Set<SkillId>();
  for (const val of rawLearned) {
    if (typeof val === 'string' && val in SKILLS && isSkillUnlocked(val as SkillId, heroLevel)) {
      learned.add(val as SkillId);
    }
  }
  if (Array.isArray(rawSlots)) {
    for (const val of rawSlots) {
      if (typeof val === 'string' && val in SKILLS && isSkillUnlocked(val as SkillId, heroLevel)) {
        learned.add(val as SkillId);
      }
    }
  }
  if (skills) {
    for (const id of SKILL_ORDER) {
      if (isSkillUnlocked(id, heroLevel) && (skills[id]?.level ?? 1) > 1) {
        learned.add(id);
      }
    }
  }
  return SKILL_ORDER.filter((id) => learned.has(id));
}

export function normalizeEquippedSkillSlots(
  rawSlots: unknown,
  heroLevel: number,
  learnedSkills?: SkillId[],
): (SkillId | null)[] {
  if (!Array.isArray(rawSlots)) {
    return getDefaultEquippedSkillSlots(heroLevel);
  }
  const learnedSet = learnedSkills ? new Set(learnedSkills) : null;
  const seen = new Set<SkillId>();
  const normalized: (SkillId | null)[] = Array.from({ length: SKILL_SLOT_COUNT }, (_, i) => {
    const val = rawSlots[i];
    if (
      typeof val === 'string' &&
      val in SKILLS &&
      isSkillUnlocked(val as SkillId, heroLevel) &&
      (!learnedSet || learnedSet.has(val as SkillId)) &&
      !seen.has(val as SkillId)
    ) {
      seen.add(val as SkillId);
      return val as SkillId;
    }
    return null;
  });
  return normalized;
}

export function getSkillMaxLevel(heroLevel: number): number {
  return 1 + Math.floor(Math.max(1, Math.floor(heroLevel)) / 2);
}

export function getSkillUpgradeCost(skillLevel: number): number {
  const lv = Math.max(1, Math.floor(skillLevel));
  return Math.round(120 * Math.pow(1.45, lv - 1));
}
