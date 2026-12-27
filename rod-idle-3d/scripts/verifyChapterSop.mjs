import fs from 'node:fs';
import path from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const TRAITS = ['armor', 'flurry', 'crush', 'regen', 'thorns', 'berserk'];
const ROLES = ['rush', 'poison', 'break', 'heavy'];
const SLOTS = ['weapon', 'armor', 'accessory'];

/**
 * V8.0 Chapter & Monster Expansion SOP automated gate.
 * Enforces the 50-stage Chapter Pack contract and the 9-point monster checklist across all biomes.
 */
export async function runChapterSopChecks({ assert, server, source }) {
  const load = (file) => server.ssrLoadModule(`/src/modules/${file}`);
  const { BIOMES, BIOME_ORDER, CAMPAIGN_MAX_STAGE, STAGES_PER_BIOME } = await load('world/worldData.ts');
  const { BIOME_ROSTERS } = await load('enemies/biomeRosters.ts');
  const { ENEMY_TEMPLATES } = await load('enemies/enemyTemplates.ts');
  const { ENEMY_SKILLS, BOSS_DEBUFF_ROTATION } = await load('enemies/enemySkills.ts');
  const { MOB_ROLES } = await load('enemies/mobRoles.ts');
  const { ENEMY_RIG_PROFILES } = await load('enemies/enemyRig.ts');
  const { computeEnemyBodyMotion, createEnemyBodyMotion } = await load('enemies/enemyChoreography.ts');
  const { getTraitPieces } = await load('enemies/bossTraitLook.ts');
  const { ALL_ENEMY_IDS } = await load('enemies/DevMonsterInspector.tsx');
  const { EnemySilhouette } = await load('enemies/EnemySilhouette.tsx');
  const { CRAFT_RECIPES } = await load('crafting/craftingData.ts');

  // 1. Chapter Pack contract: contiguous 50-stage biomes, bosses, 10-group rosters, 3 recipes + icon files
  const chapterErrors = [];
  if (CAMPAIGN_MAX_STAGE !== BIOME_ORDER.length * STAGES_PER_BIOME) {
    chapterErrors.push(`CAMPAIGN_MAX_STAGE=${CAMPAIGN_MAX_STAGE} != ${BIOME_ORDER.length * STAGES_PER_BIOME}`);
  }
  BIOME_ORDER.forEach((biomeId, idx) => {
    const b = BIOMES[biomeId];
    if (!b) {
      chapterErrors.push(`missing BIOMES.${biomeId}`);
      return;
    }
    const wantStart = idx * STAGES_PER_BIOME + 1;
    const wantEnd = (idx + 1) * STAGES_PER_BIOME;
    if (b.startStage !== wantStart || b.endStage !== wantEnd) {
      chapterErrors.push(`${biomeId} range ${b.startStage}-${b.endStage} != ${wantStart}-${wantEnd}`);
    }
    if (b.normalEnemies.length !== 3) {
      chapterErrors.push(`${biomeId} normalEnemies=${b.normalEnemies.length}`);
    }
    if (!b.majorBoss || !b.secondaryMajorBoss || !b.megaBoss) {
      chapterErrors.push(`${biomeId} missing boss fields`);
    }

    const biomeNormals = Object.values(ENEMY_TEMPLATES)
      .filter((t) => t.biome === biomeId && t.tier === 'normal')
      .map((t) => t.id);
    if (biomeNormals.length !== 6) {
      chapterErrors.push(`${biomeId} normal count=${biomeNormals.length} != 6`);
    }
    const coveredRoles = new Set(biomeNormals.map((id) => MOB_ROLES[id]));
    for (const r of ROLES) {
      if (!coveredRoles.has(r)) chapterErrors.push(`${biomeId} missing role ${r}`);
    }

    const roster = BIOME_ROSTERS[biomeId];
    if (!roster || roster.length !== 10 || roster[0] !== null || roster[1] !== null) {
      chapterErrors.push(`${biomeId} BIOME_ROSTERS must have 10 groups with [0..1]=null`);
    } else {
      const seen = new Set();
      let prevKey = '';
      for (let g = 2; g < 10; g += 1) {
        const trio = roster[g];
        if (!Array.isArray(trio) || trio.length !== 3 || new Set(trio).size !== 3) {
          chapterErrors.push(`${biomeId} roster[${g}] invalid trio`);
          continue;
        }
        const key = [...trio].sort().join(',');
        if (key === prevKey) chapterErrors.push(`${biomeId} roster[${g}] repeats neighbour`);
        prevKey = key;
        trio.forEach((id) => seen.add(id));
      }
      for (const id of biomeNormals) {
        if (!seen.has(id)) chapterErrors.push(`${biomeId} normal ${id} never appears in BIOME_ROSTERS`);
      }
    }

    const recipes = CRAFT_RECIPES.filter((r) => r.biome === biomeId);
    const recipeSlots = new Set(recipes.map((r) => r.slot));
    if (recipes.length !== 3 || SLOTS.some((slot) => !recipeSlots.has(slot))) {
      chapterErrors.push(`${biomeId} recipes count=${recipes.length}`);
    }
    for (const r of recipes) {
      if (!r.icon.startsWith('./icons/')) {
        chapterErrors.push(`${biomeId} recipe ${r.id} icon must be relative ./icons/... (${r.icon})`);
      } else {
        const iconPath = path.resolve('public', r.icon.slice(2));
        if (!fs.existsSync(iconPath)) {
          chapterErrors.push(`${biomeId} missing icon file ${r.icon}`);
        } else if (idx >= 3 && fs.statSync(iconPath).size > 80_000) {
          chapterErrors.push(`${biomeId} icon ${r.icon} exceeds 80KB`);
        }
      }
    }
  });
  assert(
    chapterErrors.length === 0,
    `Chapter SOP: all ${BIOME_ORDER.length} biomes (${CAMPAIGN_MAX_STAGE} stages) satisfy 50-stage pack contract (${chapterErrors.join('; ') || 'ok'})`,
  );

  // 2. 9-point monster checklist across all EnemyModelIds
  const typesSrc = source('shared/types.ts');
  const typeStart = typesSrc.indexOf('type EnemyModelId');
  const typeIds = [...typesSrc.slice(typeStart, typesSrc.indexOf(';', typeStart)).matchAll(/'(\w+)'/g)]
    .map((m) => m[1])
    .sort();
  const expectedTotal = BIOME_ORDER.length * 9;
  const checklistErrors = [];
  if (typeIds.length !== expectedTotal) {
    checklistErrors.push(`EnemyModelId count=${typeIds.length} != ${expectedTotal}`);
  }
  for (const [label, list] of [
    ['ENEMY_TEMPLATES', Object.keys(ENEMY_TEMPLATES)],
    ['ENEMY_SKILLS', Object.keys(ENEMY_SKILLS)],
    ['ENEMY_RIG_PROFILES', Object.keys(ENEMY_RIG_PROFILES)],
    ['ALL_ENEMY_IDS', ALL_ENEMY_IDS],
  ]) {
    const sorted = [...list].sort();
    if (sorted.join(',') !== typeIds.join(',')) {
      checklistErrors.push(`${label} mismatch`);
    }
  }

  const meshBudgetErrors = [];
  const bossAnchorErrors = [];
  for (const id of typeIds) {
    const tpl = ENEMY_TEMPLATES[id];
    if (!tpl) continue;
    if (tpl.tier === 'normal') {
      if (!MOB_ROLES[id]) checklistErrors.push(`normal ${id} missing MOB_ROLES`);
    } else {
      if (MOB_ROLES[id]) checklistErrors.push(`boss ${id} must not have MOB_ROLES`);
      if (!BOSS_DEBUFF_ROTATION[id]?.length) checklistErrors.push(`boss ${id} missing BOSS_DEBUFF_ROTATION`);
    }

    const markup = renderToStaticMarkup(createElement(EnemySilhouette, { enemyId: id }));
    const meshCount = (markup.match(/<mesh[\s>]/g) ?? []).length;
    if (meshCount === 0) {
      checklistErrors.push(`${id} renders 0 meshes in EnemySilhouette`);
      continue;
    }
    const [minMesh, maxMesh] =
      tpl.tier === 'mega_boss' ? [18, 26] : tpl.tier === 'major_boss' ? [14, 22] : [8, 18];
    if (meshCount < minMesh || meshCount > maxMesh) {
      meshBudgetErrors.push(`${id} (${tpl.tier}) has ${meshCount} meshes (budget ${minMesh}-${maxMesh})`);
    }

    if (tpl.tier !== 'normal') {
      for (const trait of TRAITS) {
        const pieces = getTraitPieces(id, trait);
        const missing = pieces.filter((p) => p.anchor !== 'body' && !markup.includes(`name="${p.anchor}"`));
        if (pieces.length < 2 || missing.length > 0) {
          bossAnchorErrors.push(`${id}/${trait}: ${pieces.length} parts, missing [${missing.map((p) => p.anchor).join(',')}]`);
        }
      }
    }
  }
  assert(
    checklistErrors.length === 0,
    `Chapter SOP: all ${typeIds.length} monsters pass 9-point registration (${checklistErrors.join('; ') || 'ok'})`,
  );
  assert(
    bossAnchorErrors.length === 0,
    `Chapter SOP: all ${BIOME_ORDER.length * 3} bosses carry ${TRAITS.length} traits on existing rig anchors (${bossAnchorErrors.join('; ') || 'ok'})`,
  );

  // 3. Mesh budgets & flatShading check across all mesh files
  const meshDir = path.resolve('src/modules/enemies');
  const meshFiles = fs.readdirSync(meshDir).filter((f) => f.endsWith('Meshes.tsx') || f === 'meshPrimitives.tsx');
  const flatShadingErrors = [];
  for (const file of meshFiles) {
    const src = source(`modules/enemies/${file}`);
    const mats = [...src.matchAll(/<meshStandardMaterial\b[^>]*>/gs)];
    if (mats.some((m) => !m[0].includes('flatShading'))) {
      flatShadingErrors.push(file);
    }
  }
  assert(
    meshBudgetErrors.length === 0 && flatShadingErrors.length === 0,
    `Chapter SOP: all ${typeIds.length} models pass mesh budgets & flatShading (${[...meshBudgetErrors, ...flatShadingErrors].join('; ') || 'ok'})`,
  );

  // 4. Quadruped & floating lean ceiling (normal <= 0.23, boss <= 0.15)
  const leanErrors = [];
  const idle = {
    t: 0, isTelegraphing: false, enemyNextIsSkill: false, telegraphRatio: 0,
    isMelee: false, meleeElapsed: 0, isSkill: false, skillElapsed: 0,
    isHit: false, hitStrength: 0, hitComboDir: 1,
  };
  const legacyExempt = new Set(['forest_wolf', 'ice_wisp']);
  for (const id of typeIds) {
    const profile = ENEMY_RIG_PROFILES[id];
    const tpl = ENEMY_TEMPLATES[id];
    if (!profile || !tpl || legacyExempt.has(id)) continue;
    if (profile.archetype !== 'quadruped' && profile.archetype !== 'floating') continue;
    const limit = tpl.tier === 'normal' ? 0.23 : 0.15;
    const poses = [false, true].map((isSkill) => ({ isTelegraphing: true, enemyNextIsSkill: isSkill, telegraphRatio: 1 }));
    for (let ms = 0; ms <= 580; ms += 10) {
      poses.push({ isMelee: true, meleeElapsed: Math.min(ms, 440) }, { isSkill: true, skillElapsed: ms });
    }
    const maxLean = Math.max(
      ...poses.map((pose) =>
        Math.abs(computeEnemyBodyMotion(profile, tpl.tier, { ...idle, ...pose }, createEnemyBodyMotion()).bodyRotX),
      ),
    );
    if (maxLean > limit) leanErrors.push(`${id} leans ${maxLean.toFixed(2)} > ${limit}`);
  }
  assert(
    leanErrors.length === 0,
    `Chapter SOP: all quadruped & floating monsters obey lean ceiling (${leanErrors.join('; ') || 'ok'})`,
  );
}
