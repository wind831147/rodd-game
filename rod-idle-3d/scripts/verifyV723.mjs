import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { runV723NumberChecks } from './verifyV723Numbers.mjs';

const KINDS = {
  rush: 'forest_wolf forest_boar desert_beetle desert_vulture ice_owl volcano_hound volcano_gargoyle ruins_stalker sanctum_seraph sanctum_pegasus',
  poison: 'forest_slime forest_wasp desert_scorpion desert_priest ice_wisp volcano_slime volcano_shroom ruins_wraith ruins_eye sanctum_wheel sanctum_mage',
  break: 'forest_goblin desert_mummy ice_knight ice_shaman volcano_goblin ruins_sentinel ruins_gorgon sanctum_paladin',
  heavy: 'forest_mushroom desert_worm ice_yeti ice_mammoth volcano_tortoise ruins_crystal sanctum_griffin',
};

/** V7.23: normal monsters have roles and bite, and nothing else changed */
export async function runV723Checks({ check, load, ALL, splitHero, g, useGameStore, loadAs }) {
  const roles = await load('enemies/mobRoles.ts');
  const { createEnemyForStage, createEnemyWaveForStage, ENEMY_TEMPLATES } = await load('enemies/enemyData.ts');
  const { ELITE_ATK_MULT, getEnemySkillCadence, getTraitAtkMult } = await load('enemies/enemyTraits.ts');
  const { getMobSkillDebuffs } = await load('enemies/enemySkills.ts');
  const debuffs = await load('combat/combatDebuffs.ts');
  const { DefeatReportView } = await load('combat/DefeatReportView.tsx');
  const { EnemyHpHud } = await load('health/EnemyHpHud.tsx');
  const { HeroVitalBars } = await load('health/HeroVitalBars.tsx');

  let clock = 0;
  const timed = (name, fn) => check(name, async () => {
    const realNow = performance.now;
    clock = realNow.call(performance);
    performance.now = () => clock;
    try { return await fn(); } finally { performance.now = realNow; }
  });
  const step = (seconds = 0.05) => { clock += seconds * 1000; g().stepSimulation(seconds); };
  const poison = (remaining = 6) => ({ id: 'poison', remaining, duration: 6, sourceName: '毒蜂' });
  const broken = (remaining = 4) => ({ id: 'armor_break', remaining, duration: 4, sourceName: '哥布林' });
  const ids = () => g().heroDebuffs.map((d) => d.id).join();
  const put = (stage, extra = {}) => {
    splitHero(stage, {
      maxStageReached: stage, isFarmingFallback: false, learnedSkills: ALL, showTitleScreen: false, showSaveModal: false, showVictoryModal: false,
      offlineSummary: null, activeTab: null, speed: 1, killsInStage: 0, hitStopRemaining: 0, warCryRemaining: 0, bulwarkRemaining: 0,
      autoRetreatAt: null, retreatNote: null, defeatReport: null, hpBeforeAttempt: null, autoCastSkills: false, floatingDamages: [], logs: [],
      heroDebuffs: [], pendingEnemyHits: [], heroAttackAcc: -1e9, ...extra,
    });
    useGameStore.setState((s) => ({ party: [{ ...s.party[0], hp: g().getHeroStats().maxHp }] }));
  };
  /** One monster of this kind alone, too tough to die */
  const face = (stage, id, change = {}) => {
    const e = createEnemyForStage(stage, 0, { forceNormal: true });
    const enemy = { ...e, id, role: roles.getMobRole(id, stage), hp: 1e12, maxHp: 1e12, ...change };
    useGameStore.setState({ enemies: [enemy], enemy });
  };
  const markup = (component, props = {}) => {
    Object.assign(useGameStore.getInitialState(), g());
    return renderToStaticMarkup(createElement(component, props));
  };
  const text = (component, props) => markup(component, props).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

  await check('Every normal monster has its role from S11 on; Bosses, escorts, elites and S1-10 have none and keep their attack', () => {
    const errors = [];
    const want = Object.fromEntries(Object.entries(KINDS).flatMap(([role, list]) => list.split(' ').map((id) => [id, role])));
    const normal = Object.values(ENEMY_TEMPLATES).filter((t) => t.tier === 'normal').map((t) => t.id).sort().join();
    if (normal !== Object.keys(want).sort().join()) errors.push(`kinds ${normal}`);
    const seen = new Set();
    for (let stage = 1; stage <= 200; stage += 1) for (let wave = 0; wave < 4; wave += 1) for (const e of createEnemyWaveForStage(stage, wave)) {
      const isPlain = stage >= 11 && e.tier === 'normal' && !e.isEscort && !e.isElite;
      seen.add(isPlain ? 'plain' : e.isEscort ? 'escort' : e.isElite ? 'elite' : e.tier);
      const role = isPlain ? want[e.id] : null;
      const bites = [false, true].map((isSkill) => roles.getBiteShare(e, stage, isSkill));
      if (e.role !== role || bites.some((x) => (x > 0) !== isPlain)) errors.push(`#${stage} ${e.id}: ${e.role} ${bites}`);
      const cadence = getEnemySkillCadence(e);
      if (isPlain && e.attackCount !== cadence - 1) errors.push(`#${stage} ${e.id} opens at ${e.attackCount}/${cadence}`);
      const share = e.attackAcc / e.attackInterval;
      if (role === 'rush' && Math.abs(share - 0.55) > 0.001) errors.push(`#${stage} ${e.id} starts at ${share}`);
    }
    if (seen.size !== 6) errors.push([...seen].join());
    return errors.length === 0 || errors.slice(0, 4).join('; ');
  });

  await check('The three tables: ends, points and midpoints; only a role lowers the attack, and the wave heal is 8% to 3.7%', () => {
    const errors = [];
    for (const [name, table] of Object.entries({ atk: roles.MOB_ATK_TABLE, bite: roles.BITE_TABLE, heal: roles.WAVE_HEAL_TABLE })) {
      const read = (stage) => roles.readStageTable(table, stage);
      const near = (stage, want) => { if (Math.abs(read(stage) - want) > 1e-9) errors.push(`${name} #${stage}: ${read(stage)}, not ${want}`); };
      table.forEach(([stage, value], i) => {
        near(stage, value);
        if (i > 0 && stage <= table[i - 1][0]) errors.push(`${name}: order`);
        if (i > 0) near((stage + table[i - 1][0]) / 2, (value + table[i - 1][1]) / 2);
      });
      near(1, table[0][1]);
      near(400, table[table.length - 1][1]);
    }
    const heals = [1, 50, 95, 150].map(roles.getWaveHealShare).join();
    if (heals !== '0.08,0.08,0.037,0.037') errors.push(`heal ${heals}`);
    if (roles.getMobAtkFactor(null, 60) !== 1 || roles.getMobAtkFactor('rush', 60) !== roles.readStageTable(roles.MOB_ATK_TABLE, 60)) errors.push('factor');
    // An elite of the same kind shows what the attack would be without a role
    for (const stage of [24, 74, 104, 144]) {
      const [plain, elite] = [false, true].map((isElite) => createEnemyForStage(stage, 0, { isElite }));
      const traitMult = getTraitAtkMult(elite.trait);
      const got = plain.atk / (elite.atk / ELITE_ATK_MULT / traitMult);
      const want = roles.getMobAtkFactor(plain.role, stage);
      if (elite.role !== null || plain.id !== elite.id || Math.abs(got - want) > 0.02) errors.push(`#${stage}: attack x${got.toFixed(3)}, not ${want.toFixed(3)}`);
    }
    return errors.length === 0 || errors.join('; ');
  });

  await timed('A bite is part of the one number of its hit, follows the current HP, is named in the log, and 不動壁壘 weakens it in skills only', () => {
    const errors = [];
    const hit = (stage, id, isSkill, hpShare, extra = {}) => {
      put(stage, extra);
      face(stage, id, { attackCount: isSkill ? 2 : 0, attackAcc: 0 });
      const [e] = g().enemies;
      useGameStore.setState((s) => ({ enemies: [{ ...e, attackCount: isSkill ? getEnemySkillCadence(e) - 1 : 0, attackAcc: e.attackInterval }], party: [{ ...s.party[0], hp: g().getHeroStats().maxHp * hpShare }] }));
      const before = g().party[0].hp;
      const counted = [];
      for (let i = 0; i < 120 && counted.length === 0; i += 1) {
        step(0.01);
        useGameStore.setState({ hitStopRemaining: 0 });
        counted.push(...g().floatingDamages.filter((f) => f.isHeroDamage));
      }
      return { shown: counted.map((f) => f.amount), lost: before - g().party[0].hp, log: g().logs.map((l) => l.message ?? l.text).join('|') };
    };
    for (const isSkill of [false, true]) for (const id of ['desert_mummy', 'ice_yeti', 'desert_beetle', 'desert_scorpion', 'ice_wisp', 'forest_mushroom']) {
      const [full, half] = [1, 0.5].map((share) => hit(75, id, isSkill, share));
      const maxHp = g().getHeroStats().maxHp;
      const share = roles.getBiteShare({ role: roles.MOB_ROLES[id], attackInterval: g().enemies[0].attackInterval }, 75, isSkill);
      // A thrown hit lands later; regeneration goes on until then
      if (full.shown.length !== 1 || Math.abs(full.shown[0] - full.lost) > maxHp * 0.05 + 1) errors.push(`${id} ${isSkill}: shown ${full.shown}, lost ${full.lost.toFixed(1)}`);
      if (Math.abs(full.shown[0] - half.shown[0] - (maxHp * share) / 2) > maxHp * 0.002 + 2) errors.push(`${id} ${isSkill}: ${full.shown} at full, ${half.shown} at half, bite ${(maxHp * share).toFixed(1)}`);
      if (isSkill && !/其中 [\d,]+ 點依目前生命/.test(full.log)) errors.push(`${id}: log ${full.log}`);
    }
    const boss = put(80) ?? g().enemies[0];
    if (boss.role) errors.push('Boss role');
    const [plainHit, plainSkill, guardedHit, guardedSkill] = [[false, 0], [true, 0], [false, 0.4], [true, 0.4]].map(([isSkill, less]) => roles.computeBiteDamage(1000, 0.1, isSkill, less));
    if ([plainHit, plainSkill, guardedHit, guardedSkill].join() !== '100,100,100,60') errors.push([plainHit, plainSkill, guardedHit, guardedSkill].join());
    return errors.length === 0 || errors.join('; ');
  });

  await timed('Neither a bite nor poison can kill by itself, and poison takes the same HP at 1x, 2x, 3x and in long steps', () => {
    const errors = [];
    for (const hp of [0.0001, 0.4, 1, 3, 900]) for (const stage of [11, 33, 75, 150]) {
      const strongest = roles.computeBiteDamage(hp, roles.getBiteShare({ role: 'heavy', attackInterval: 10 }, stage, true), true, 0);
      if (strongest >= hp) errors.push(`bite ${strongest} of ${hp}`);
      if (!(roles.computePoisonLoss(hp, stage, 1e5) <= hp) || !(roles.computePoisonLoss(hp, stage, 60) < hp)) errors.push(`poison of ${hp}`);
    }
    const one = roles.computePoisonLoss(1000, 33, 6);
    let hp = 1000;
    for (let i = 0; i < 600; i += 1) hp -= roles.computePoisonLoss(hp, 33, 0.01);
    if (Math.abs(1000 - hp - one) > 1e-6) errors.push(`steps ${1000 - hp} / ${one}`);
    // Through the real loop; without regeneration only poison moves the HP
    const lostAt = (speed, seconds) => {
      put(33, { speed, heroDebuffs: [poison()] });
      face(33, 'forest_goblin', { attackAcc: -1e9 });
      useGameStore.setState((s) => ({ party: [{ ...s.party[0], hp: 100 }] }));
      const shown = [];
      for (let t = 0; t < 7; t += seconds * speed) { step(seconds); shown.push(...g().floatingDamages.filter((f) => f.isPoison && !shown.some((x) => x.id === f.id))); }
      return { hp: g().party[0].hp, shown, left: ids() };
    };
    const runs = [[1, 0.016], [2, 0.016], [3, 0.016], [3, 0.08], [1, 0.05]].map(([speed, seconds]) => lostAt(speed, seconds));
    if (runs.some((r) => Math.abs(r.hp - runs[0].hp) > runs[0].hp * 0.02)) errors.push(`speeds ${runs.map((r) => r.hp.toFixed(2))}`);
    if (runs.some((r) => r.shown.length !== 3 || r.shown.some((f) => f.isHeroDamage) || r.left !== '')) errors.push(`numbers ${runs.map((r) => r.shown.length)}`);
    const dying = () => {
      put(33, { heroDebuffs: [poison(1e6)] });
      face(33, 'forest_goblin', { attackAcc: -1e9 });
      useGameStore.setState((s) => ({ party: [{ ...s.party[0], hp: 0.01 }] }));
      for (let i = 0; i < 400; i += 1) step(0.08);
      return g().combatPhase === 'fighting' && g().party[0].hp > 0;
    };
    if (!dying()) errors.push('died of poison');
    return errors.length === 0 || errors.join('; ');
  });

  await timed('Skills of poison and break monsters inflict 6 s and 4 s, say so once, renew quietly and never stack; other roles inflict nothing', () => {
    const errors = [];
    const specs = ['rush', 'poison', 'break', 'heavy', null].map((role) => getMobSkillDebuffs(role).map((d) => `${d.id} ${d.duration}`).join());
    if (specs.join('/') !== '/poison 6/armor_break 4//') errors.push(specs.join('/'));
    for (const [id, wantId] of [['forest_wasp', 'poison'], ['forest_goblin', 'armor_break']]) {
      put(33);
      face(33, id, { attackCount: 0, attackAcc: 0 });
      let calls = 0;
      let casts = 0;
      const seen = new Set();
      for (let i = 0; i < 1200; i += 1) {
        useGameStore.setState((s) => ({ hitStopRemaining: 0, party: [{ ...s.party[0], hp: g().getHeroStats().maxHp }] }));
        const [e] = g().enemies;
        // Every hit a skill, so the next comes while the last still works
        useGameStore.setState({ enemies: [{ ...e, attackCount: getEnemySkillCadence(e) - 1 }] });
        const last = g().enemies[0].lastSkillAt;
        step();
        if (g().enemies[0].lastSkillAt !== last) casts += 1;
        for (const f of g().floatingDamages) if (f.isDebuffCallout && !seen.has(f.id)) { seen.add(f.id); calls += 1; }
        if (g().heroDebuffs.length > 1) errors.push(`${id}: ${ids()}`);
      }
      if (ids() !== wantId || casts < 5 || calls !== 1) errors.push(`${id}: ${ids()}, ${casts} casts, ${calls} callouts`);
    }
    const kept = debuffs.applyHeroDebuffs([{ ...poison(1), lostHp: 7, unshownSeconds: 1.5 }], [{ id: 'poison', duration: 6 }], 'x').next[0];
    if (kept.lostHp !== 7 || kept.remaining !== 6) errors.push(`renewed ${JSON.stringify(kept)}`);
    return errors.length === 0 || errors.slice(0, 4).join('; ');
  });

  await timed('Poison and armor break end with the wave, a defeat, a change of stage, a retry, a new game, a preview jump and a load; none reaches a Boss', async () => {
    const errors = [];
    const sick = (stage = 25, extra = {}) => put(stage, { heroDebuffs: [poison(), broken()], ...extra });
    const expect = (name) => { if (ids() !== '') errors.push(`${name}: ${ids()}`); if (g().pendingEnemyHits.length > 0) errors.push(`${name}: hit on its way`); };
    const winWave = () => {
      useGameStore.setState((s) => ({ enemies: s.enemies.map((e) => ({ ...e, hp: 0.001, attackAcc: -1e9 })), heroAttackAcc: 99 }));
      for (let i = 0; i < 200 && g().combatPhase === 'fighting'; i += 1) { useGameStore.setState({ heroAttackAcc: 99 }); step(); }
    };
    sick(); winWave(); expect('wave');
    if (g().combatPhase === 'fighting') errors.push('wave not won');
    // The wave gives back the share of the table, on top of a moment of regeneration
    for (const [stage, want] of [[25, 0.08], [98, 0.037]]) {
      sick(stage, { heroDebuffs: [] });
      useGameStore.setState((s) => ({ party: [{ ...s.party[0], exp: -1e12, hp: g().getHeroStats().maxHp / 2 }] }));
      winWave();
      const healed = g().party[0].hp / g().getHeroStats().maxHp - 0.5;
      if (healed < want - 0.001 || healed > want + 0.012) errors.push(`#${stage} heals ${healed.toFixed(3)}`);
    }
    sick(29); useGameStore.setState({ killsInStage: g().wavesInStage - 1 }); winWave(); expect('stage won');
    for (let i = 0; i < 400 && !(g().stage === 30 && g().combatPhase === 'fighting'); i += 1) step();
    if (g().stage !== 30 || g().combatPhase !== 'fighting') errors.push(`no Boss: #${g().stage} ${g().combatPhase}`);
    expect('Boss');
    sick();
    for (let i = 0; i < 400 && g().combatPhase !== 'defeated'; i += 1) {
      useGameStore.setState((s) => ({ party: [{ ...s.party[0], hp: 0.001 }], enemies: s.enemies.map((e) => ({ ...e, atk: 1e6, attackAcc: 99 })) }));
      step();
    }
    if (g().combatPhase !== 'defeated') errors.push('no defeat');
    g().retryCurrentStage(); expect('retry');
    for (const [name, leave] of [['pick', () => g().selectFarmMapStage(20)], ['jump', () => g().debugJumpStage(28)], ['new game', () => g().resetNewGame()]]) { sick(); leave(); expect(name); }
    sick();
    const code = g().exportSaveCode();
    const save = JSON.parse(decodeURIComponent(escape(atob(code))));
    if (JSON.stringify(save).includes('poison')) errors.push('saved');
    g().importSaveCode(code); expect('import');
    for (const how of ['start', 'import', 'reload']) {
      sick();
      await loadAs[how]({ ...save, heroDebuffs: [poison()], enemies: undefined, enemy: undefined, lastSavedAt: Date.now() });
      expect(`old save ${how}`);
      if (g().enemies.some((e) => e.role !== roles.getMobRole(e.id, g().stage) && !e.isElite)) errors.push(`${how}: roles`);
    }
    return errors.length === 0 || errors.join('; ');
  });

  await timed('The enemy plate names role and effect, warns a full second before a heavy hit, and the hero shows poison and armor break', () => {
    const errors = [];
    const lines = { forest_wolf: '💨 突襲 搶先攻擊', forest_wasp: '🟢 中毒 持續扣血', forest_goblin: '💔 破甲 防禦 -35%', forest_mushroom: '💥 猛擊 血越滿越痛' };
    for (const [id, line] of Object.entries(lines)) {
      put(33); face(33, id);
      const plate = text(EnemyHpHud);
      if (!plate.includes(line)) errors.push(`${id}: ${plate}`);
    }
    put(33, { heroDebuffs: [poison(), broken()] });
    const chips = text(HeroVitalBars);
    if (!chips.includes('中毒') || !chips.includes('破甲')) errors.push(`chips ${chips}`);
    // The warning belongs to the skill, not to a plain hit
    for (const [isSkill, want] of [[true, 1], [false, 0]]) {
      put(33); face(33, 'forest_mushroom');
      const [e] = g().enemies;
      useGameStore.setState({ enemies: [{ ...e, attackAcc: e.attackInterval - 2, attackCount: isSkill ? getEnemySkillCadence(e) - 1 : 0 }] });
      let warned = 0;
      for (let i = 0; i < 39; i += 1) { step(); if (text(EnemyHpHud).includes('猛擊要來了')) warned += 0.05; }
      if (Math.abs(warned - want) > 0.11) errors.push(`heavy ${isSkill}: ${warned.toFixed(2)} s`);
    }
    put(30);
    if (/突襲|中毒|血越滿越痛/.test(text(EnemyHpHud))) errors.push('Boss plate');
    return errors.length === 0 || errors.join('; ');
  });

  await timed('The defeat report names the killer, its role and the poison; poison numbers are never the last hit; Bosses read as before', () => {
    const errors = [];
    const fall = (stage, id) => {
      put(stage, { heroDebuffs: [poison()] });
      if (id) face(stage, id, { attackCount: 0, attackAcc: 0 });
      useGameStore.setState((s) => ({ floatingDamages: [{ id: 'p', amount: 77777, isPoison: true, isCrit: false, isSkill: false, createdAt: clock }], enemies: s.enemies.map((e) => ({ ...e, atk: 1e6, attackAcc: 99 })) }));
      for (let i = 0; i < 400 && g().combatPhase !== 'defeated'; i += 1) { useGameStore.setState((s) => ({ party: [{ ...s.party[0], hp: Math.min(1, s.party[0].hp) }] })); step(); }
      return g().defeatReport;
    };
    const mob = fall(25, 'forest_wolf');
    const seen = text(DefeatReportView, { report: mob });
    if (mob.killerRole !== 'rush' || mob.statuses.join() !== 'poison' || mob.lastHit === 77777) errors.push(JSON.stringify(mob));
    if (!seen.includes('突襲：搶先攻擊') || !seen.includes('倒下時身上有 🟢 中毒')) errors.push(seen);
    const boss = fall(30);
    if (boss.killerRole !== null || boss.statuses.length > 0 || text(DefeatReportView, { report: boss }).includes('倒下時身上有')) errors.push('Boss report');
    return errors.length === 0 || errors.join('; ');
  });

  await runV723NumberChecks({ check, timed, load, put, face, step, poison, g, useGameStore });
}
