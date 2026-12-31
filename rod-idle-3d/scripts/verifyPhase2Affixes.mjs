/**
 * Phase 2 Verification Suite:
 * 1. Equipment special affixes generation, legacy migration & endless cycle mapping
 * 2. All 6 Mega Boss chapter seals (S50/100/150/200/250/300): unbroken vs broken hard-gate proof
 * 3. All 6 passive effects accuracy & strict non-stacking (2 items === 1 item)
 * 4. Anti-accidental-dismantle, full-bag protection, autoEquipStronger protection & equipAffixItem
 * 5. Defeat report priority #1 seal guidance & UI surface checks
 * 6. Deterministic getStageDropRates boundary assertions (including NaN guard)
 */
export async function runPhase2AffixChecks({
  assert,
  server,
  source,
  useGameStore,
  fightStage,
  evenRes,
}) {
  const affixes = await server.ssrLoadModule('/src/modules/equipment/equipmentAffixes.ts');
  const eqData = await server.ssrLoadModule('/src/modules/equipment/equipmentData.ts');
  const bagLib = await server.ssrLoadModule('/src/modules/equipment/bag.ts');
  const enemyTraits = await server.ssrLoadModule('/src/modules/enemies/enemyTraits.ts');
  const combatDebuffs = await server.ssrLoadModule('/src/modules/combat/combatDebuffs.ts');
  const heroData = await server.ssrLoadModule('/src/modules/hero/heroData.ts');
  const heroBuilds = await server.ssrLoadModule('/src/modules/hero/heroBuilds.ts');
  const skillsData = await server.ssrLoadModule('/src/modules/skills/skillsData.ts');
  const defeatReport = await server.ssrLoadModule('/src/modules/combat/defeatReport.ts');
  const saveData = await server.ssrLoadModule('/src/modules/save/saveData.ts');
  const { createFreshSkillSet } = await server.ssrLoadModule('/src/modules/skills/skillSets.ts');

  const {
    AFFIX_META,
    BIOME_AFFIX_MAP,
    MEGA_SEAL_DMG_TAKEN_MULT,
    MEGA_SEAL_ENEMY_ATK_MULT,
    FOREST_BLIGHT_REGEN_MULT,
    DESERT_PIERCE_ARMOR_MULT,
    ICE_HEARTH_DEBUFF_DURATION_MULT,
    VOLCANO_WARD_SKILL_DMG_MULT,
    RUINS_NULL_THORNS_MULT,
    SANCTUM_BREAKER_BERSERK_MULT,
    getAffixForItem,
    getActiveAffixes,
    getMegaBossRequiredAffix,
    isMegaBossSealActive,
    getProtectedAffixUids,
    planAutoEquipBest,
  } = affixes;
  const { createEquipmentItem, normalizeItem, getDismantleBatch, getStageDropRates } = eqData;

  const EMPTY_EQ = { weapon: null, armor: null, accessory: null };

  // 1. Affix generation, legacy migration, and endless cycle mapping
  const biomes = ['forest', 'desert', 'icefield', 'volcano', 'ruins', 'sanctum'];
  const genOk = biomes.every((b) => {
    const c = createEquipmentItem(30, b, 'weapon', 'common');
    const r = createEquipmentItem(30, b, 'armor', 'rare');
    const e = createEquipmentItem(30, b, 'accessory', 'epic');
    const l = createEquipmentItem(30, b, 'weapon', 'legendary');
    return (
      c.specialAffix === undefined &&
      r.specialAffix === undefined &&
      e.specialAffix === BIOME_AFFIX_MAP[b] &&
      l.specialAffix === BIOME_AFFIX_MAP[b]
    );
  });
  assert(genOk, 'Phase 2: Epic/Legendary items 100% carry chapter affix; Common/Rare carry none');

  const legacyEpic = normalizeItem({
    uid: 'leg_p2_epic',
    name: '舊冰原紫劍',
    slot: 'weapon',
    rarity: 'epic',
    biome: 'icefield',
    icon: './icons/icefield_weapon.jpg',
    stageFound: 120,
    atkBonus: 100,
    hpBonus: 0,
    defBonus: 0,
    atkPct: 0.05,
    hpPct: 0,
    defPct: 0,
    critBonus: 0.05,
    powerScore: 500,
  });
  const legacyCommonBad = normalizeItem({
    ...createEquipmentItem(20, 'forest', 'weapon', 'common'),
    specialAffix: 'forest_blight',
  });
  assert(
    legacyEpic?.specialAffix === 'ice_hearth' && legacyCommonBad?.specialAffix === undefined,
    `Phase 2: normalizeItem backfills legacy epic/legendary affix (${legacyEpic?.specialAffix}) and strips common/rare affix`,
  );

  const endlessMappingOk =
    getMegaBossRequiredAffix(50) === 'forest_blight' &&
    getMegaBossRequiredAffix(300) === 'sanctum_breaker' &&
    getMegaBossRequiredAffix(350) === 'forest_blight' &&
    getMegaBossRequiredAffix(400) === 'desert_pierce' &&
    getMegaBossRequiredAffix(450) === 'ice_hearth' &&
    getMegaBossRequiredAffix(500) === 'volcano_ward' &&
    getMegaBossRequiredAffix(550) === 'ruins_null' &&
    getMegaBossRequiredAffix(600) === 'sanctum_breaker' &&
    getMegaBossRequiredAffix(40) === null &&
    isMegaBossSealActive(350, 'mega_boss', EMPTY_EQ) === true &&
    isMegaBossSealActive(350, 'major_boss', EMPTY_EQ) === false &&
    isMegaBossSealActive(350, 'mega_boss', {
      weapon: createEquipmentItem(45, 'forest', 'weapon', 'epic'),
      armor: null,
      accessory: null,
    }) === false;
  assert(endlessMappingOk, 'Phase 2: Endless Mega Bosses (S350..S600) inherit matching biome seal & affix');

  // 2. All 6 Mega Bosses hard-gate proof (unbroken seal vs broken seal on realistic達標 hero)
  const MEGA_CASES = [
    { stage: 50, biome: 'forest', wrongBiome: 'desert', rarity: 'epic', affix: 'forest_blight' },
    { stage: 100, biome: 'desert', wrongBiome: 'forest', rarity: 'epic', affix: 'desert_pierce' },
    { stage: 150, biome: 'icefield', wrongBiome: 'desert', rarity: 'legendary', affix: 'ice_hearth' },
    { stage: 200, biome: 'volcano', wrongBiome: 'icefield', rarity: 'legendary', affix: 'volcano_ward' },
    { stage: 250, biome: 'ruins', wrongBiome: 'volcano', rarity: 'legendary', affix: 'ruins_null' },
    { stage: 300, biome: 'sanctum', wrongBiome: 'ruins', rarity: 'legendary', affix: 'sanctum_breaker' },
  ];

  console.log('\n--- Phase 2: Mega Boss Seal Hard-Gate Comparison (Unbroken vs Broken) ---');
  console.log('| Stage | Seal | Unbroken (No Affix) | Broken (With 1 Affix) |');
  console.log('| ---: | :--- | :--- | :--- |');
  let allMegaGateOk = true;
  for (const mc of MEGA_CASES) {
    const cp = evenRes.checkpoints[mc.stage];
    const heroBase = heroBuilds.syncHeroBuild(
      {
        ...heroData.INITIAL_HERO,
        level: cp.level,
        upgrades: { ...cp.upgrades },
        builds: {
          mob: { atkLevel: cp.upgrades.atkLevel, hpLevel: cp.upgrades.hpLevel, defLevel: cp.upgrades.defLevel, free: 0 },
          boss: { atkLevel: cp.upgrades.atkLevel, hpLevel: cp.upgrades.hpLevel, defLevel: cp.upgrades.defLevel, free: 0 },
          bossEnabled: false,
          bossSplit: false,
          freeResetUsed: false,
        },
      },
      mc.stage,
    );
    const skLv = Math.min(skillsData.getSkillMaxLevel(cp.level), Math.max(1, Math.floor(cp.level / 3)));
    const skills = { heavy_cleave: { level: skLv }, whirlwind: { level: skLv }, war_cry: { level: skLv } };
    const gearStage = Math.max(1, mc.stage - 6);
    // Identical stats on weapon/armor/accessory; only the biome affix differs!
    const brokenGear = {
      weapon: createEquipmentItem(gearStage, mc.biome, 'weapon', mc.rarity),
      armor: createEquipmentItem(gearStage, mc.wrongBiome, 'armor', mc.rarity),
      accessory: createEquipmentItem(gearStage, mc.wrongBiome, 'accessory', mc.rarity),
    };
    const sealedGear = {
      weapon: createEquipmentItem(gearStage, mc.wrongBiome, 'weapon', mc.rarity),
      armor: createEquipmentItem(gearStage, mc.wrongBiome, 'armor', mc.rarity),
      accessory: createEquipmentItem(gearStage, mc.wrongBiome, 'accessory', mc.rarity),
    };
    const sealedRes = fightStage(heroBase, mc.stage, sealedGear, skills);
    const brokenRes = fightStage(heroBase, mc.stage, brokenGear, skills);
    const sealName = AFFIX_META[mc.affix].sealName;
    console.log(
      `| S${mc.stage} | ${sealName} | ${sealedRes.won ? 'WON(!)' : `DEFEATED (${sealedRes.elapsed.toFixed(1)}s)`} | ${brokenRes.won ? `CLEARED (${brokenRes.elapsed.toFixed(1)}s, MinHP ${brokenRes.minHpPct.toFixed(1)}%)` : 'DEFEATED(!)'} |`,
    );
    if (sealedRes.won || !brokenRes.won) allMegaGateOk = false;
  }
  console.log('');
  assert(
    allMegaGateOk,
    'Phase 2: All 6 Mega Bosses (S50..S300) defeat a benchmark hero without matching affix and fall once 1 matching affix is worn',
  );

  // Direct Seal math check (-75% dmg taken, +50% raw ATK)
  const hitNormal = enemyTraits.computeHitOnEnemy(1000, { trait: null, maxHp: 10000 }, false, { sealActive: false });
  const hitSealed = enemyTraits.computeHitOnEnemy(1000, { trait: null, maxHp: 10000 }, false, { sealActive: true });
  const hitSealedSunder = enemyTraits.computeHitOnEnemy(1000, { trait: 'armor', maxHp: 10000 }, true, { sealActive: true });
  const eHitNormal = enemyTraits.computeEnemyHitDamage({ raw: 1000, isSkill: false, heroDef: 500, heroMaxHp: 10000, sealActive: false });
  const eHitSealed = enemyTraits.computeEnemyHitDamage({ raw: 1000, isSkill: false, heroDef: 500, heroMaxHp: 10000, sealActive: true });
  const eHitExpected = enemyTraits.computeEnemyHitDamage({
    raw: 1000 * MEGA_SEAL_ENEMY_ATK_MULT,
    isSkill: false,
    heroDef: 500,
    heroMaxHp: 10000,
    sealActive: false,
  });
  assert(
    hitSealed === Math.round(hitNormal * MEGA_SEAL_DMG_TAKEN_MULT) &&
      hitSealedSunder === hitSealed &&
      eHitSealed === eHitExpected &&
      eHitSealed > eHitNormal,
    `Phase 2: Seal formula enforces -75% damage taken (${hitNormal}->${hitSealed}) and +50% raw ATK (${eHitNormal}->${eHitSealed})`,
  );

  // 3. All 6 passive effects accuracy & strict non-stacking (2 worn items === 1 worn item)
  const makePair = (biome) => ({
    one: getActiveAffixes({ weapon: createEquipmentItem(100, biome, 'weapon', 'epic'), armor: null, accessory: null }),
    two: getActiveAffixes({
      weapon: createEquipmentItem(100, biome, 'weapon', 'epic'),
      armor: createEquipmentItem(100, biome, 'armor', 'legendary'),
      accessory: null,
    }),
  });

  // 3a. forest_blight (-15% regen)
  const fb = makePair('forest');
  const regenBase = enemyTraits.computeEnemyRegenHp({ trait: 'regen', hp: 5000, maxHp: 10000 }, 1) - 5000;
  const regenOne = enemyTraits.computeEnemyRegenHp({ trait: 'regen', hp: 5000, maxHp: 10000 }, 1, fb.one) - 5000;
  const regenTwo = enemyTraits.computeEnemyRegenHp({ trait: 'regen', hp: 5000, maxHp: 10000 }, 1, fb.two) - 5000;
  assert(
    Math.abs(regenOne - regenBase * FOREST_BLIGHT_REGEN_MULT) < 0.01 && regenOne === regenTwo,
    `Phase 2 passive [forest_blight]: enemy regen -15% & non-stacking (${regenBase.toFixed(1)} -> ${regenOne.toFixed(1)})`,
  );

  // 3b. desert_pierce (ignore 15% rock armor)
  const dp = makePair('desert');
  const armTarget = { trait: 'armor', maxHp: 100000 };
  const armBase = enemyTraits.computeHitOnEnemy(2000, armTarget);
  const armOne = enemyTraits.computeHitOnEnemy(2000, armTarget, false, { activeAffixes: dp.one });
  const armTwo = enemyTraits.computeHitOnEnemy(2000, armTarget, false, { activeAffixes: dp.two });
  const expectedArmOne = Math.round((2000 * 2000) / (2000 + 3000 * DESERT_PIERCE_ARMOR_MULT));
  assert(
    armOne === expectedArmOne && armOne > armBase && armOne === armTwo,
    `Phase 2 passive [desert_pierce]: ignore 15% Rock Armor & non-stacking (${armBase} -> ${armOne})`,
  );

  // 3c. ice_hearth (-20% debuff duration)
  const ih = makePair('icefield');
  const debBase = combatDebuffs.applyHeroDebuffs([], [{ id: 'silence', duration: 5 }], 'Boss', 1).next[0].remaining;
  const debOne = combatDebuffs.applyHeroDebuffs(
    [],
    [{ id: 'silence', duration: 5 }],
    'Boss',
    ih.one.has('ice_hearth') ? ICE_HEARTH_DEBUFF_DURATION_MULT : 1,
  ).next[0].remaining;
  const debTwo = combatDebuffs.applyHeroDebuffs(
    [],
    [{ id: 'silence', duration: 5 }],
    'Boss',
    ih.two.has('ice_hearth') ? ICE_HEARTH_DEBUFF_DURATION_MULT : 1,
  ).next[0].remaining;
  assert(
    debBase === 5 && debOne === 4 && debOne === debTwo,
    `Phase 2 passive [ice_hearth]: debuff duration -20% & non-stacking (${debBase}s -> ${debOne}s)`,
  );

  // 3d. volcano_ward (-8% enemy skill damage, normal untouched)
  const vw = makePair('volcano');
  const skBase = enemyTraits.computeEnemyHitDamage({ raw: 4000, isSkill: true, heroDef: 500, heroMaxHp: 20000 });
  const skOne = enemyTraits.computeEnemyHitDamage({ raw: 4000, isSkill: true, heroDef: 500, heroMaxHp: 20000, activeAffixes: vw.one });
  const skTwo = enemyTraits.computeEnemyHitDamage({ raw: 4000, isSkill: true, heroDef: 500, heroMaxHp: 20000, activeAffixes: vw.two });
  const normBase = enemyTraits.computeEnemyHitDamage({ raw: 4000, isSkill: false, heroDef: 500, heroMaxHp: 20000 });
  const normOne = enemyTraits.computeEnemyHitDamage({ raw: 4000, isSkill: false, heroDef: 500, heroMaxHp: 20000, activeAffixes: vw.one });
  assert(
    skOne === Math.round(skBase * VOLCANO_WARD_SKILL_DMG_MULT) && skOne === skTwo && normOne === normBase,
    `Phase 2 passive [volcano_ward]: enemy skill dmg -8%, normal untouched & non-stacking (${skBase} -> ${skOne})`,
  );

  // 3e. ruins_null (-25% thorns recoil)
  const rn = makePair('ruins');
  const thTarget = { trait: 'thorns', atk: 1000 };
  const thBase = enemyTraits.computeThornsRecoil({ target: thTarget, isSkill: true, heroDef: 500, heroMaxHp: 20000 });
  const thOne = enemyTraits.computeThornsRecoil({ target: thTarget, isSkill: true, heroDef: 500, heroMaxHp: 20000, activeAffixes: rn.one });
  const thTwo = enemyTraits.computeThornsRecoil({ target: thTarget, isSkill: true, heroDef: 500, heroMaxHp: 20000, activeAffixes: rn.two });
  assert(
    Math.abs(thOne - Math.round(thBase * RUINS_NULL_THORNS_MULT)) <= 1 && thOne < thBase && thOne === thTwo,
    `Phase 2 passive [ruins_null]: thorns recoil -25% & non-stacking (${thBase} -> ${thOne})`,
  );

  // 3f. sanctum_breaker (-25% berserk ATK bonus, speed untouched)
  const sb = makePair('sanctum');
  const bzEnemy = { trait: 'berserk', hp: 1, maxHp: 10000 };
  const bzBase = enemyTraits.getBerserkFactor(bzEnemy);
  const bzOne = enemyTraits.getBerserkFactor(bzEnemy, sb.one);
  const bzTwo = enemyTraits.getBerserkFactor(bzEnemy, sb.two);
  assert(
    Math.abs((bzOne.atkMult - 1) - (bzBase.atkMult - 1) * SANCTUM_BREAKER_BERSERK_MULT) < 0.0001 &&
      bzOne.atkMult === bzTwo.atkMult &&
      bzOne.speedMult === bzBase.speedMult,
    `Phase 2 passive [sanctum_breaker]: berserk ATK bonus -25% & non-stacking (${bzBase.atkMult.toFixed(3)} -> ${bzOne.atkMult.toFixed(3)})`,
  );

  // 4. Anti-accidental-dismantle, full-bag protection, autoEquipStronger protection & equipAffixItem
  const strongDesertWep = createEquipmentItem(120, 'desert', 'weapon', 'legendary');
  const forestEpicStrong = createEquipmentItem(45, 'forest', 'weapon', 'epic');
  const forestEpicWeak = createEquipmentItem(25, 'forest', 'weapon', 'epic');
  const wornNoForest = { weapon: strongDesertWep, armor: null, accessory: null };
  const batchUnworn = getDismantleBatch([forestEpicStrong, forestEpicWeak], wornNoForest, ['epic']);
  const protUids = getProtectedAffixUids([forestEpicStrong, forestEpicWeak], wornNoForest);
  assert(
    protUids.has(forestEpicStrong.uid) &&
      !protUids.has(forestEpicWeak.uid) &&
      batchUnworn.count === 1 &&
      batchUnworn.kept.length === 1 &&
      batchUnworn.kept[0].uid === forestEpicStrong.uid,
    'Phase 2: getDismantleBatch protects strongest unequipped affix item while dismantling weaker duplicates',
  );
  // Once forest_blight IS worn, weaker forest_blight in bag is no longer protected
  const wornHasForest = {
    weapon: strongDesertWep,
    armor: createEquipmentItem(40, 'forest', 'armor', 'epic'),
    accessory: null,
  };
  const batchWorn = getDismantleBatch([forestEpicWeak], wornHasForest, ['epic']);
  assert(
    batchWorn.count === 1 && batchWorn.kept.length === 0,
    'Phase 2: Once affix is worn on hero, weaker bag duplicates can be dismantled normally',
  );

  // Full bag (40 items): low-power sole unequipped affix item outlives stronger unprotected junk
  const fullBagEquipped = {
    weapon: createEquipmentItem(150, 'icefield', 'weapon', 'legendary'),
    armor: createEquipmentItem(150, 'icefield', 'armor', 'legendary'),
    accessory: createEquipmentItem(150, 'icefield', 'accessory', 'legendary'),
  };
  const preciousForest = createEquipmentItem(25, 'forest', 'weapon', 'epic'); // low power, sole forest_blight
  const strongerJunk = Array.from({ length: 39 }, () => createEquipmentItem(80, 'desert', 'weapon', 'common'));
  const incomingJunk = createEquipmentItem(85, 'desert', 'weapon', 'common');
  const fullBagRes = bagLib.addToBag([preciousForest, ...strongerJunk], [incomingJunk], fullBagEquipped);
  assert(
    fullBagRes.inventory.length === 40 &&
      fullBagRes.inventory.some((i) => i.uid === preciousForest.uid) &&
      fullBagRes.salvaged[0].uid !== preciousForest.uid,
    'Phase 2: Full-bag auto-salvage protects sole unequipped affix item over stronger unprotected junk',
  );

  // autoEquipStronger protection (protectAffix)
  const wornForestAcc = createEquipmentItem(25, 'forest', 'accessory', 'epic');
  const strongerRareAcc = createEquipmentItem(48, 'forest', 'accessory', 'rare');
  const strongerForestLeg = createEquipmentItem(50, 'forest', 'accessory', 'legendary');
  const resBlocked = bagLib.resolveIncomingLoot({
    equipped: { weapon: null, armor: null, accessory: wornForestAcc },
    inventory: [],
    incoming: [strongerRareAcc],
    autoEquip: true,
    protectAffix: 'forest_blight',
  });
  const resAllowed = bagLib.resolveIncomingLoot({
    equipped: { weapon: null, armor: null, accessory: wornForestAcc },
    inventory: [],
    incoming: [strongerForestLeg],
    autoEquip: true,
    protectAffix: 'forest_blight',
  });
  assert(
    resBlocked.equipped.accessory?.uid === wornForestAcc.uid &&
      resBlocked.inventory.some((i) => i.uid === strongerRareAcc.uid) &&
      resAllowed.equipped.accessory?.uid === strongerForestLeg.uid,
    'Phase 2: autoEquipStronger never overwrites chapter seal-breaker with non-affix gear, but upgrades to matching-affix gear',
  );

  // equipAffixItem action (preserves HP ratio when alive, never revives when dead)
  useGameStore.getState().resetNewGame();
  const bagForestA = createEquipmentItem(30, 'forest', 'accessory', 'epic');
  const bagForestB = createEquipmentItem(45, 'forest', 'accessory', 'epic');
  useGameStore.setState((s) => ({
    party: [{ ...s.party[0], level: 30, hp: 500 }],
    equipped: EMPTY_EQ,
    inventory: [bagForestA, bagForestB],
    combatPhase: 'fighting',
  }));
  const beforeRatio =
    useGameStore.getState().party[0].hp / useGameStore.getState().getHeroStats().maxHp;
  const equippedOk = useGameStore.getState().equipAffixItem('forest_blight');
  const afterSt = useGameStore.getState();
  const afterRatio = afterSt.party[0].hp / afterSt.getHeroStats().maxHp;
  assert(
    equippedOk &&
      afterSt.equipped.accessory?.uid === bagForestB.uid &&
      Math.abs(afterRatio - beforeRatio) < 0.03 &&
      useGameStore.getState().equipAffixItem('sanctum_breaker') === false,
    `Phase 2: equipAffixItem equips strongest matching item & preserves HP ratio (${beforeRatio.toFixed(2)} -> ${afterRatio.toFixed(2)})`,
  );
  // Dead hero must stay at 0 HP on equipAffixItem
  const bagDesert = createEquipmentItem(80, 'desert', 'weapon', 'epic');
  useGameStore.setState((s) => ({
    party: [{ ...s.party[0], hp: 0 }],
    combatPhase: 'defeated',
    inventory: [bagDesert],
  }));
  const deadEquipOk = useGameStore.getState().equipAffixItem('desert_pierce');
  assert(
    deadEquipOk &&
      useGameStore.getState().equipped.weapon?.uid === bagDesert.uid &&
      useGameStore.getState().party[0].hp === 0,
    'Phase 2: equipAffixItem on defeat screen never revives a fallen hero (hp stays 0)',
  );

  // 4b. Review fixes: S50 defeat flow, mixed-bag autoEquipBest, displaced affix, dismantleAllLower, offline protection
  // Exact S50 repro: S48 Forest Rare acc (stronger) vs S25 Forest Epic acc (forest_blight)
  const s25ForestEpicAcc = createEquipmentItem(25, 'forest', 'accessory', 'epic');
  const s48ForestRareAcc = createEquipmentItem(48, 'forest', 'accessory', 'rare');
  useGameStore.getState().resetNewGame();
  useGameStore.setState({
    stage: 50,
    biome: 'forest',
    autoEquipStronger: false,
    combatPhase: 'defeated',
    equipped: { weapon: null, armor: null, accessory: s48ForestRareAcc },
    inventory: [s25ForestEpicAcc],
  });
  useGameStore.getState().equipAffixItem('forest_blight');
  const stAfterEquipAffix = useGameStore.getState();
  const s50SugAfterEquip = defeatReport.getDefeatSuggestions(
    {
      stage: 50,
      enemyName: '世界樹巨像',
      killerName: '世界樹巨像',
      trait: 'regen',
      bossHpPct: 60,
      wave: 1,
      wavesInStage: 1,
      enemiesLeft: 1,
      lastHitName: '世界樹之怒',
      lastHitAmount: 500,
      lastHitPct: 30,
      fightSeconds: 15,
      killerRole: null,
      statuses: [],
    },
    {
      hero: stAfterEquipAffix.party[0],
      isFarmingFallback: false,
      gold: 0,
      materials: 0,
      maxStageReached: 50,
      dismantleRarities: stAfterEquipAffix.dismantleRarities,
      equipped: stAfterEquipAffix.equipped,
      inventory: stAfterEquipAffix.inventory,
      skillSets: stAfterEquipAffix.skillSets,
      learnedSkills: stAfterEquipAffix.learnedSkills,
    },
  );
  useGameStore.getState().autoEquipBest();
  const stAfterAutoEquipOff = useGameStore.getState();
  useGameStore.setState({ autoEquipStronger: true });
  useGameStore.getState().autoEquipBest();
  const stAfterAutoEquipOn = useGameStore.getState();
  assert(
    s48ForestRareAcc.powerScore > s25ForestEpicAcc.powerScore &&
      !s50SugAfterEquip.some((x) => x.id === 'gear') &&
      stAfterAutoEquipOff.equipped.accessory?.uid === s25ForestEpicAcc.uid &&
      stAfterAutoEquipOn.equipped.accessory?.uid === s25ForestEpicAcc.uid &&
      planAutoEquipBest(stAfterEquipAffix.inventory, stAfterEquipAffix.equipped, 'forest_blight').equippedCount === 0,
    'Phase 2 review fix #2: S50 defeat equipAffixItem + autoEquipBest (autoEquipStronger off/on) never strips seal-breaker or shows false gear hint',
  );

  // Mixed-bag autoEquipBest: skips stronger non-affix S55 Desert Rare sword, equips S45 Forest Legendary sword
  const s25ForestEpicWep = createEquipmentItem(25, 'forest', 'weapon', 'epic');
  const s45ForestLegWep = createEquipmentItem(45, 'forest', 'weapon', 'legendary');
  const s55DesertRareWep = createEquipmentItem(55, 'desert', 'weapon', 'rare');
  // Ensure strict power ordering for test determinism (non-affix > forest leg > worn forest epic)
  const testNonAffixWep = { ...s55DesertRareWep, powerScore: s45ForestLegWep.powerScore + 50 };
  useGameStore.setState({
    biome: 'forest',
    autoEquipStronger: false,
    equipped: { weapon: s25ForestEpicWep, armor: null, accessory: null },
    inventory: [testNonAffixWep, s45ForestLegWep],
  });
  useGameStore.getState().autoEquipBest();
  assert(
    useGameStore.getState().equipped.weapon?.uid === s45ForestLegWep.uid,
    'Phase 2 review fix #3: autoEquipBest skips higher-power non-affix weapon and upgrades to matching-affix Forest Legendary',
  );

  // Two-carrier sole-carrier rule: wearing 2 forest_blight pieces upgrades 1st slot, then protects 2nd slot
  const twoCarrierPlan = planAutoEquipBest(
    [testNonAffixWep, s48ForestRareAcc],
    { weapon: s25ForestEpicWep, armor: null, accessory: s25ForestEpicAcc },
    'forest_blight',
  );
  assert(
    twoCarrierPlan.equippedCount === 1 &&
      twoCarrierPlan.equipped.weapon?.uid === testNonAffixWep.uid &&
      twoCarrierPlan.equipped.accessory?.uid === s25ForestEpicAcc.uid,
    'Phase 2 review fix #2/#3: Wearing 2 seal-breaker pieces allows upgrading one slot while still protecting the last carrier',
  );

  // Fix #4: resolveIncomingLoot keeps displaced stronger affix item even when bag has a weaker copy & epic dismantle is ticked
  const s95DesertEpic = createEquipmentItem(95, 'desert', 'weapon', 'epic');
  const s60DesertEpic = createEquipmentItem(60, 'desert', 'weapon', 'epic');
  const s110IceLeg = createEquipmentItem(110, 'icefield', 'weapon', 'legendary');
  const displacedRes = bagLib.resolveIncomingLoot({
    equipped: { weapon: s95DesertEpic, armor: null, accessory: null },
    inventory: [s60DesertEpic],
    incoming: [s110IceLeg],
    autoEquip: true,
    dismantleRarities: { common: true, rare: true, epic: true, legendary: false },
    protectAffix: 'ice_hearth',
  });
  assert(
    displacedRes.equipped.weapon?.uid === s110IceLeg.uid &&
      displacedRes.inventory.some((i) => i.uid === s95DesertEpic.uid) &&
      !displacedRes.salvaged.some((i) => i.uid === s95DesertEpic.uid),
    'Phase 2 review fix #4: resolveIncomingLoot keeps displaced stronger affix item instead of auto-salvaging when bag only has weaker copy',
  );

  // Fix #5: dismantleAllLower protects sole unequipped affix item
  const s120IceWep = createEquipmentItem(120, 'icefield', 'weapon', 'legendary');
  const s30ForestCommon = createEquipmentItem(30, 'forest', 'weapon', 'common');
  const s30ForestEpic = createEquipmentItem(30, 'forest', 'weapon', 'epic');
  useGameStore.setState({
    equipped: { weapon: s120IceWep, armor: null, accessory: null },
    inventory: [s30ForestCommon, s30ForestEpic],
  });
  useGameStore.getState().dismantleAllLower();
  assert(
    useGameStore.getState().inventory.length === 1 &&
      useGameStore.getState().inventory[0].uid === s30ForestEpic.uid,
    'Phase 2 review fix #5: dismantleAllLower protects sole unequipped affix item while dismantling unprotected lower gear',
  );

  // Fix #1: Offline 24h farming at S105 (Icefield) with S100 Desert Legendary 3-piece + epic auto-dismantle enabled
  const s100DesertGear = {
    weapon: createEquipmentItem(100, 'desert', 'weapon', 'legendary'),
    armor: createEquipmentItem(100, 'desert', 'armor', 'legendary'),
    accessory: createEquipmentItem(100, 'desert', 'accessory', 'legendary'),
  };
  const offHero = {
    ...heroData.INITIAL_HERO,
    level: 65,
    exp: 0,
    upgrades: { atkLevel: 55, hpLevel: 55, defLevel: 55, critLevel: 45, aspdLevel: 45 },
  };
  const offS105Filtered = saveData.computeOfflineSummary(86400, {
    stage: 105,
    hero: offHero,
    equipped: s100DesertGear,
    equippedSkillSlots: ['heavy_cleave', 'whirlwind', 'war_cry'],
    dismantleRarities: { common: true, rare: true, epic: true, legendary: false },
  });
  const offS105Truncated = saveData.computeOfflineSummary(86400, {
    stage: 105,
    hero: offHero,
    equipped: s100DesertGear,
    equippedSkillSlots: ['heavy_cleave', 'whirlwind', 'war_cry'],
    dismantleRarities: { common: false, rare: false, epic: false, legendary: false },
  });
  assert(
    offS105Filtered.keptItems.length <= saveData.MAX_OFFLINE_KEPT_ITEMS &&
      offS105Filtered.keptItems.some((i) => i.specialAffix === 'ice_hearth') &&
      offS105Truncated.keptItems.length === saveData.MAX_OFFLINE_KEPT_ITEMS &&
      offS105Truncated.keptItems.some((i) => i.specialAffix === 'ice_hearth'),
    `Phase 2 review fix #1: 24h offline at S105 protects unequipped ice_hearth under epic dismantle (kept=${offS105Filtered.keptItems.length}) and 12-item cap (kept=${offS105Truncated.keptItems.length})`,
  );

  // 5. Defeat report priority #1 seal guidance & UI surface checks
  const s50Report = {
    stage: 50,
    enemyName: '世界樹巨像',
    killerName: '世界樹巨像',
    trait: 'regen',
    bossHpPct: 80,
    wave: 1,
    wavesInStage: 1,
    enemiesLeft: 1,
    lastHitName: '世界樹之怒',
    lastHitAmount: 900,
    lastHitPct: 45,
    fightSeconds: 18,
    killerRole: null,
    statuses: [],
  };
  const baseAdviceState = {
    hero: { ...heroData.INITIAL_HERO, level: 40 },
    isFarmingFallback: false,
    gold: 0,
    materials: 0,
    maxStageReached: 50,
    dismantleRarities: { common: true, rare: false, epic: false, legendary: false },
    equipped: EMPTY_EQ,
    inventory: [],
    skillSets: { mob: createFreshSkillSet(), boss: createFreshSkillSet() },
    learnedSkills: [],
  };
  const sugNoBag = defeatReport.getDefeatSuggestions(s50Report, baseAdviceState);
  const sugHasBag = defeatReport.getDefeatSuggestions(s50Report, {
    ...baseAdviceState,
    inventory: [createEquipmentItem(35, 'forest', 'accessory', 'epic')],
  });
  const sugEquipped = defeatReport.getDefeatSuggestions(s50Report, {
    ...baseAdviceState,
    equipped: { weapon: null, armor: null, accessory: createEquipmentItem(35, 'forest', 'accessory', 'epic') },
  });
  assert(
    sugNoBag[0]?.id === 'seal_affix' &&
      sugNoBag[0]?.action === 'open_craft' &&
      sugHasBag[0]?.id === 'seal_affix' &&
      sugHasBag[0]?.action === 'equip_affix' &&
      !sugEquipped.some((x) => x.id === 'seal_affix'),
    'Phase 2: Defeat report puts Mega Boss seal guidance at priority #1 (craft vs one-tap equip) and clears once worn',
  );

  // UI wiring checks
  assert(
    source('modules/health/EnemyHpHud.tsx').includes('mega-seal-badge') &&
      source('modules/hero/NextBossCard.tsx').includes('一鍵穿戴破盾裝') &&
      source('modules/equipment/EquipmentCompareBar.tsx').includes('確認？含詞條') &&
      source('modules/equipment/EquipmentModals.tsx').includes('特殊詞條') &&
      source('modules/crafting/CraftingPanel.tsx').includes('recipe-affix-tag') &&
      source('shared/ui/AppShellHud.tsx').includes('planAutoEquipBest'),
    'Phase 2: HUD seal badge, NextBossCard one-tap equip, CompareBar confirm label, DetailModal, CraftingPanel & AppShellHud badge wired',
  );

  // 6. Phase 1 review follow-up: deterministic getStageDropRates boundary & NaN assertions
  const r30n = getStageDropRates(30, 'normal');
  const r31n = getStageDropRates(31, 'normal');
  const r60n = getStageDropRates(60, 'normal');
  const r61n = getStageDropRates(61, 'normal');
  const r100n = getStageDropRates(100, 'normal');
  const r101n = getStageDropRates(101, 'normal');
  const r150n = getStageDropRates(150, 'normal');
  const r151n = getStageDropRates(151, 'normal');
  const r160b = getStageDropRates(160, 'major_boss');
  const rNan = getStageDropRates(Number.NaN, 'normal');
  const rInf = getStageDropRates(Number.POSITIVE_INFINITY, 'normal');
  assert(
    r30n.epic === 0 && r31n.epic === 0.005 &&
      r60n.legendary === 0 && r61n.legendary === 0.0015 &&
      r100n.epic === 0.015 && r101n.epic === 0.025 &&
      r150n.legendary === 0.004 && r151n.legendary === 0.008 &&
      r160b.rare === 0.05 && r160b.epic === 0.55 && r160b.legendary === 0.25 &&
      rNan.common === 0.1 && rNan.rare === 0.02 && rNan.epic === 0 &&
      rInf.common === 0.1 && rInf.epic === 0,
    'Phase 1 review fix: getStageDropRates deterministic boundaries (S30/31, S60/61, S100/101, S150/151, S160, NaN/Inf) verified',
  );
}
