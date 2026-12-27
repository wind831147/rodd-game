const IDS = [
  'heavy_cleave',
  'whirlwind',
  'war_cry',
  'iron_bulwark',
  'sunder_thrust',
  'pommel_tremor',
  'execution_cleave',
];

/** Store state for tests with the same skills in both sets: the store keeps them in four places */
export function skillKit({
  level = 1,
  slots = IDS.slice(0, 3),
  learned = slots.filter(Boolean),
  cooldown = 0,
  variants = {},
} = {}) {
  const levelOf = (id) => (slots.includes(id) ? level : 1);
  const fullVariants = Object.fromEntries(IDS.map((id) => [id, variants[id] === 'b' ? 'b' : 'a']));
  const set = {
    slots,
    levels: Object.fromEntries(IDS.map((id) => [id, levelOf(id)])),
    variants: fullVariants,
  };
  return {
    skills: Object.fromEntries(IDS.map((id) => [id, { id, level: levelOf(id), cooldownRemaining: cooldown }])),
    learnedSkills: learned,
    equippedSkillSlots: slots,
    skillSets: { mob: set, boss: set },
  };
}
