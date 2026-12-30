import { createHash } from 'node:crypto';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { runV721ArrivalChecks } from './verifyV721Arrival.mjs';

/** Every wave of these stages as approved (Phase 1 equip-share calibration updated S60-S150 Boss multipliers; normal mobs S1-S150 unchanged). Change only together with a wanted change of those stages */
const V720_WAVES = { '1-10': 'd6ebdb5140e0448fd006ee79ac9fac6da1f8e93b', '51-150': '4ac0a11951eed91cfe9fdf4cd79385a8f4096d8c' };
const NEW_IDS = ['forest_wasp', 'forest_boar', 'forest_mushroom', 'boss_horn_bison'];
const TRAITS = ['armor', 'flurry', 'crush', 'regen'];
/** The approved table: which three normal monsters every five stages from S11 on */
const ROSTERS = {
  11: 'wasp goblin wolf', 16: 'slime wasp goblin', 21: 'boar wolf slime', 26: 'wasp boar goblin',
  31: 'mushroom goblin wasp', 36: 'slime mushroom boar', 41: 'wolf mushroom boar', 46: 'wasp mushroom boar',
};

/** V7.21: new monsters and a second Boss in the forest */
export async function runV721Checks(tools) {
  const { check, load, source, splitHero, oldSave, loadAs, g } = tools;
  const { ENEMY_TEMPLATES, createEnemyForStage, createEnemyWaveForStage } = await load('enemies/enemyData.ts');
  const { ENEMY_SKILLS, BOSS_DEBUFF_ROTATION } = await load('enemies/enemySkills.ts');
  const { BIOME_ORDER, CAMPAIGN_MAX_STAGE, getMajorBossId } = await load('world/worldData.ts');
  const { getStageWaveConfig } = await load('enemies/stageWaves.ts');

  await check('Stages 1-10 and 51-150 are built exactly as in V7.20', () => {
    const wrong = Object.keys(V720_WAVES).filter((range) => {
      const [from, to] = range.split('-').map(Number);
      const rows = [];
      for (let stage = from; stage <= to; stage += 1) for (let wave = 0; wave < 5; wave += 1) for (const e of createEnemyWaveForStage(stage, wave)) {
        // V7.23 gives these monsters their own attack and opening; verifyV723 checks them
        const hasRole = stage > 10 && e.tier === 'normal' && !e.isEscort && !e.isElite;
        rows.push([stage, wave, e.id, e.name, e.tier, e.trait, e.maxHp, hasRole || e.atk, e.attackInterval, hasRole || e.attackAcc, hasRole || e.attackCount, e.goldReward, e.expReward, e.originX, e.originZ]);
      }
      return createHash('sha1').update(JSON.stringify(rows)).digest('hex') !== V720_WAVES[range];
    });
    return wrong.length === 0 || wrong.join();
  });

  await check('S11-49 change their three monsters every five stages, escorts included, and the third forest does the same', () => {
    const errors = [];
    const seen = new Set();
    for (const offset of [0, CAMPAIGN_MAX_STAGE]) for (let stage = 11; stage <= 50; stage += 1) {
      const names = ROSTERS[Math.floor((stage - 1) / 5) * 5 + 1].split(' ').map((x) => `forest_${x}`);
      const found = new Set();
      for (let wave = 0; wave < 3; wave += 1) for (const e of createEnemyWaveForStage(stage + offset, wave)) if (e.tier === 'normal') {
        found.add(e.id);
        // Same index rule as before: stage + wave + slot; Boss escorts count their slot twice
        const want = names[(stage + offset + wave + (e.isEscort ? 2 : 1) * e.slotIndex) % 3];
        if (e.id !== want) errors.push(`#${stage + offset} wave ${wave} slot ${e.slotIndex}: ${e.id}, not ${want}`);
      }
      if (stage % 10 !== 0 && found.size !== 3) errors.push(`#${stage}: ${[...found]}`);
      found.forEach((id) => seen.add(id));
    }
    const groups = Object.values(ROSTERS);
    if (groups.some((x, i) => i > 0 && [...x.split(' ')].sort().join() === [...groups[i - 1].split(' ')].sort().join())) errors.push('two neighbours are the same');
    if (NEW_IDS.slice(0, 3).some((id) => !seen.has(id))) errors.push(`seen ${[...seen]}`);
    return errors.length === 0 || errors.slice(0, 4).join('; ');
  });

  await check('Plain monsters open with their skill (V7.23), of the elites only boar and spore cap (also with the longer 裂傷 cycle), escorts never', () => {
    const errors = [];
    const kinds = new Set();
    /** Plays the real enemy turn against a hero who cannot fall and returns the first attack */
    const firstAttack = (enemy) => {
      splitHero(45);
      const { setState } = tools.useGameStore;
      setState((s) => ({ autoCastSkills: false, enemies: [{ ...enemy, hp: 1e12, maxHp: 1e12 }], heroAttackAcc: -1e9, heroActionLockRemaining: 1e9, party: [{ ...s.party[0], hp: 1e9 }] }));
      for (let t = 0; t < 20; t += 0.05) {
        g().stepSimulation(0.05);
        const [e] = g().enemies;
        if (e.attackCount !== enemy.attackCount) return { at: t + 0.05, isSkill: e.lastSkillAt > 0 };
        setState({ hitStopRemaining: 0 });
      }
      return { at: 99, isSkill: false };
    };
    for (let stage = 11; stage <= 49; stage += 1) for (let wave = 0; wave < 3; wave += 1) for (const e of createEnemyWaveForStage(stage, wave)) {
      if (e.tier !== 'normal') continue;
      const kind = `${e.id}/${e.isEscort ? 'escort' : e.isElite ? `elite ${e.trait}` : 'plain'}`;
      if (kinds.has(kind)) continue;
      kinds.add(kind);
      const { at, isSkill } = firstAttack(e);
      const opens = !e.isEscort && (!e.isElite || e.id === 'forest_boar' || e.id === 'forest_mushroom');
      const share = at / e.attackInterval;
      if (isSkill !== opens) errors.push(`${kind}: first attack is skill ${isSkill}`);
      if (e.id === 'forest_boar' && !e.isEscort && Math.abs(share - 0.45) > 0.05) errors.push(`${kind}: at ${share.toFixed(2)} of the interval`);
      // An escort keeps the normal stagger between monsters and gets no head start
      if (e.isEscort && at < e.attackInterval - e.slotIndex * 0.48 - 0.1) errors.push(`${kind}: at ${share.toFixed(2)} of the interval`);
      if (e.id === 'forest_mushroom' && !e.isEscort && e.slotIndex === 0 && Math.abs(share - 1) > 0.05) errors.push(`${kind}: at ${share.toFixed(2)}`);
    }
    // The table only holds some of them, so every elite trait is made here as well
    for (const [stage, trait] of [[25, 'flurry'], [35, 'crush'], [45, 'regen'], [55, 'armor']]) {
      const e = createEnemyForStage(stage, 0, { forceNormal: true, isElite: true });
      if (e.trait !== trait) errors.push(`S${stage} elite ${e.trait}`);
    }
    if (!kinds.has('forest_boar/escort') || !kinds.has('forest_mushroom/escort') || ![...kinds].some((k) => k.startsWith('forest_boar/elite flurry'))) errors.push(`only ${[...kinds]}`);
    return errors.length === 0 || errors.join('; ');
  });

  await check('All three early biomes alternate their two Major Bosses (+10/+30 vs +20/+40) with equal stats', () => {
    const ids = [10, 20, 30, 40, 50, CAMPAIGN_MAX_STAGE + 10, CAMPAIGN_MAX_STAGE + 20, CAMPAIGN_MAX_STAGE + 30, CAMPAIGN_MAX_STAGE + 40].map((s) => createEnemyWaveForStage(s, 0)[0].id.replace('boss_', '')).join();
    const desertBosses = [60, 70, 80, 90].map(getMajorBossId).join();
    const iceBosses = [110, 120, 130, 140].map(getMajorBossId).join();
    const statsOf = (id) => { const { id: _, name: __, ...rest } = ENEMY_TEMPLATES[id]; return JSON.stringify([rest, ENEMY_SKILLS[id].multiplier, BOSS_DEBUFF_ROTATION[id]]); };
    const allEqual =
      statsOf('boss_horn_bison') === statsOf('boss_moss_golem') &&
      statsOf('boss_anubis_warden') === statsOf('boss_sand_pharaoh') &&
      statsOf('boss_fenrir_wolf') === statsOf('boss_frost_giant');
    return (
      ids === 'moss_golem,horn_bison,moss_golem,horn_bison,mega_world_treant,moss_golem,horn_bison,moss_golem,horn_bison' &&
      desertBosses === 'boss_sand_pharaoh,boss_anubis_warden,boss_sand_pharaoh,boss_anubis_warden' &&
      iceBosses === 'boss_frost_giant,boss_fenrir_wolf,boss_frost_giant,boss_fenrir_wolf' &&
      allEqual
    ) || [ids, desertBosses, iceBosses, allEqual].join(' ');
  });

  await check('Every monster has numbers, a skill, an animation, a model and a place in the inspector', async () => {
    const { ENEMY_RIG_PROFILES } = await load('enemies/enemyRig.ts');
    const { ALL_ENEMY_IDS } = await load('enemies/DevMonsterInspector.tsx');
    const { isForestNewcomer } = await load('enemies/ForestNewcomerMeshes.tsx');
    const { EnemySilhouette } = await load('enemies/EnemySilhouette.tsx');
    const types = tools.source('shared/types.ts');
    const typeIds = [...types.slice(types.indexOf('type EnemyModelId'), types.indexOf(';', types.indexOf('type EnemyModelId'))).matchAll(/'(\w+)'/g)].map((m) => m[1]).sort();
    const same = [ENEMY_TEMPLATES, ENEMY_SKILLS, ENEMY_RIG_PROFILES].map((x) => Object.keys(x)).concat([ALL_ENEMY_IDS]).every((ids) => [...ids].sort().join() === typeIds.join());
    const noModel = typeIds.filter((id) => !renderToStaticMarkup(createElement(EnemySilhouette, { enemyId: id })).includes('mesh'));
    return (typeIds.length === BIOME_ORDER.length * 9 && same && noModel.length === 0 && NEW_IDS.every(isForestNewcomer)) || [typeIds.length, same, noModel].join();
  });

  await check('The new monsters keep their approved numbers, and lean so little that no foot sinks deep into the ground', async () => {
    const { ENEMY_RIG_PROFILES } = await load('enemies/enemyRig.ts');
    const { computeEnemyBodyMotion, createEnemyBodyMotion } = await load('enemies/enemyChoreography.ts');
    // HP, attack, interval, skill multiplier, gold and experience weight
    const want = { forest_wasp: [38, 4.9, 1.1, 1.5, 1.05, 1], forest_boar: [72, 8.8, 2.4, 1.8, 1.15, 1.05], forest_mushroom: [60, 12, 3.8, 2, 1.1, 1.05], boss_horn_bison: [62, 10, 2.3, 1.9, 1.2, 1.2] };
    const errors = Object.entries(want).flatMap(([id, row]) => {
      const t = ENEMY_TEMPLATES[id];
      const got = [t.baseHp, t.baseAtk, t.attackInterval, ENEMY_SKILLS[id].multiplier, t.goldWeight, t.expWeight];
      return got.join() === row.join() ? [] : [`${id}: ${got}`];
    });
    // Radians a long body may tip. Without `leanScale` the bison reached 0.46, which put a hoof 0.30 deep
    const idle = { t: 0, isTelegraphing: false, enemyNextIsSkill: false, telegraphRatio: 0, isMelee: false, meleeElapsed: 0, isSkill: false, skillElapsed: 0, isHit: false, hitStrength: 0, hitComboDir: 1 };
    for (const [id, limit] of [['forest_wasp', 0.23], ['forest_boar', 0.21], ['boss_horn_bison', 0.14]]) {
      const poses = [false, true].map((isSkill) => ({ isTelegraphing: true, enemyNextIsSkill: isSkill, telegraphRatio: 1 }));
      for (let ms = 0; ms <= 580; ms += 10) poses.push({ isMelee: true, meleeElapsed: Math.min(ms, 440) }, { isSkill: true, skillElapsed: ms });
      const lean = Math.max(...poses.map((pose) => Math.abs(computeEnemyBodyMotion(ENEMY_RIG_PROFILES[id], ENEMY_TEMPLATES[id].tier, { ...idle, ...pose }, createEnemyBodyMotion()).bodyRotX)));
      if (lean > limit) errors.push(`${id} leans ${lean.toFixed(2)}`);
    }
    return errors.length === 0 || errors.join('; ');
  });

  await check('The bison carries all four traits on parts that its model really has', async () => {
    const { getTraitPieces } = await load('enemies/bossTraitLook.ts');
    const { ForestNewcomerMeshes } = await load('enemies/ForestNewcomerMeshes.tsx');
    const markup = renderToStaticMarkup(createElement(ForestNewcomerMeshes, { enemyId: 'boss_horn_bison' }));
    const errors = TRAITS.flatMap((trait) => {
      const pieces = getTraitPieces('boss_horn_bison', trait);
      const missing = pieces.filter((p) => p.anchor !== 'body' && !markup.includes(`name="${p.anchor}"`));
      return pieces.length >= 2 && missing.length === 0 ? [] : [`${trait}: ${pieces.length} parts, missing ${missing.map((p) => p.anchor)}`];
    });
    return errors.length === 0 || errors.join('; ');
  });

  await check('Old saves in the middle of S15, S20, S33 and S40 load with the monsters of today and keep the hero', async () => {
    const golem = [{ ...createEnemyWaveForStage(10, 0)[0], hp: 7 }];
    const errors = [];
    for (const [stage, wantId] of [[20, 'boss_horn_bison'], [40, 'boss_horn_bison'], [15, null], [33, null]]) {
      for (const how of ['start', 'import', 'reload']) {
        const save = oldSave(38, stage, { gold: 1234, materials: 56, enemies: golem, enemy: golem[0] });
        await loadAs[how](save);
        const s = g();
        const want = createEnemyWaveForStage(stage, 0).map((e) => [e.id, e.maxHp]).join();
        const got = s.enemies.map((e) => [e.id, e.hp]).join();
        const isKept = s.stage === stage && s.party[0].level === 38 && s.gold === 1234 && s.materials === 56 && s.wavesInStage === getStageWaveConfig(stage).wavesInStage;
        if (got !== want || (wantId && s.enemy.id !== wantId) || !isKept) errors.push(`S${stage} ${how}: ${got} kept ${isKept}`);
      }
    }
    return errors.length === 0 || errors.join('; ');
  });

  await runV721ArrivalChecks(tools);
}
