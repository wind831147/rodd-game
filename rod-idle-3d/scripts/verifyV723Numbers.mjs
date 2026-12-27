import { createHash } from 'node:crypto';
import { createRandom } from './verifyV717.mjs';
import { skillKit } from './skillKit.mjs';

/** The numbers of V7.23, written down a second time. Change them only together with a new run of every simulated player */
const TABLES = {
  MOB_ATK_TABLE: '11:0.8 30:0.6 37:0.7 42:0.68 50:0.62 60:0.58 75:0.645 95:0.62 120:0.625 150:0.56 200:0.55 250:0.54 300:0.53',
  BITE_TABLE: '11:0.65 21:0.55 30:0.57 33:0.62 38:0.58 42:0.47 50:0.425 60:0.38 75:0.235 90:0.19 120:0.2 135:0.225 150:0.255 200:0.26 250:0.265 300:0.27',
  WAVE_HEAL_TABLE: '50:0.08 95:0.037',
  MOB_GOLD_TABLE: '33:1 36:1.05 39:1.05 43:1',
};
/** Every normal wave as approved (V8.0 Phase 2 keeps S11-150 100% identical and adds S151-300 / S301-350) */
const NORMAL_WAVES = { '11-50': '89185fefba8c6b03e050ee6585caad87b0fb48fc', '51-150': 'e47d3c67a1f64a41342a56181bcf8dbfbf96e0cd' };
const FULL_SKILL_BITE = { rush: 0.12, poison: 0.05, break: 0.08, heavy: 0.13 };

export async function runV723NumberChecks({ check, timed, load, put, face, step, poison, g, useGameStore }) {
  const roles = await load('enemies/mobRoles.ts');
  const { createEnemyWaveForStage } = await load('enemies/enemyData.ts');
  const { getEnemySkillCadence } = await load('enemies/enemyTraits.ts');
  const { getStageTier } = await load('world/worldData.ts');
  const { createEquipmentItem } = await load('equipment/equipmentData.ts');

  await check('The approved numbers of V7.23: tables, bite of each role, poison speed, and every normal wave up to S200', () => {
    const errors = [];
    const same = (name, got, want) => { if (Math.abs(got - want) > 1e-9) errors.push(`${name} ${got}, not ${want}`); };
    for (const [name, want] of Object.entries(TABLES)) {
      const got = roles[name].map((row) => row.join(':')).join(' ');
      if (got !== want) errors.push(`${name} ${got}`);
    }
    // At S150 the strength is 0.255
    for (const [role, want] of Object.entries(FULL_SKILL_BITE)) same(`${role} skill`, roles.getBiteShare({ role, attackInterval: 2 }, 150, true), want * 0.255);
    same('hit', roles.getBiteShare({ role: 'rush', attackInterval: 2 }, 150, false), 0.255 * 0.004 * 2);
    same('poison', roles.computePoisonLoss(1000, 150, 1), 1000 * (1 - Math.exp(-0.255 * 0.02)));
    same('opening', roles.RUSH_OPENING_ACC, 0.55);
    for (const [range, want] of Object.entries(NORMAL_WAVES)) {
      const [from, to] = range.split('-').map(Number);
      const rows = [];
      for (let stage = from; stage <= to; stage += 1) if (getStageTier(stage) === 'normal') for (let wave = 0; wave < 5; wave += 1) for (const e of createEnemyWaveForStage(stage, wave)) {
        rows.push([stage, wave, e.id, e.role, e.maxHp, e.atk, e.attackInterval, +e.attackAcc.toFixed(6), e.attackCount, e.goldReward, e.expReward]);
      }
      const got = createHash('sha1').update(JSON.stringify(rows)).digest('hex');
      if (got !== want) errors.push(`waves ${range}: ${got}`);
    }
    return errors.length === 0 || errors.join('; ');
  });

  await timed('Thrown skills keep all rules: the bite follows the HP on impact, 不動壁壘 weakens it, and a renewed state is not called out again', () => {
    const errors = [];
    for (const id of ['desert_scorpion', 'ice_wisp', 'desert_mummy']) {
      const bite = (extra, hpShare = 1) => {
        put(75, extra);
        face(75, id);
        const [e] = g().enemies;
        useGameStore.setState((s) => ({ enemies: [{ ...e, attackCount: getEnemySkillCadence(e) - 1, attackAcc: e.attackInterval }], party: [{ ...s.party[0], hp: g().getHeroStats().maxHp * hpShare }] }));
        for (let i = 0; i < 120; i += 1) {
          step(0.01);
          useGameStore.setState({ hitStopRemaining: 0 });
          const line = g().logs.map((l) => /其中 ([\d,]+) 點/.exec(l.message)).find(Boolean);
          if (line) return Number(line[1].replaceAll(',', ''));
        }
        return NaN;
      };
      const [open, guarded, half] = [bite({}), bite({ bulwarkRemaining: 9 }), bite({}, 0.5)];
      if (!(guarded < open * 0.8) || !(guarded > open * 0.2)) errors.push(`${id}: ${open}, behind the shield ${guarded}`);
      if (!(Math.abs(half - open / 2) < open * 0.04 + 1)) errors.push(`${id}: ${open}, at half HP ${half}`);
      put(75);
      face(75, id);
      const seen = new Set();
      let casts = 0;
      for (let i = 0; i < 900; i += 1) {
        const [e] = g().enemies;
        useGameStore.setState((s) => ({ hitStopRemaining: 0, enemies: [{ ...e, attackCount: getEnemySkillCadence(e) - 1 }], party: [{ ...s.party[0], hp: g().getHeroStats().maxHp }] }));
        const last = g().enemies[0].lastSkillAt;
        step();
        if (g().enemies[0].lastSkillAt !== last) casts += 1;
        g().floatingDamages.filter((f) => f.isDebuffCallout).forEach((f) => seen.add(f.id));
      }
      if (casts < 5 || seen.size !== 1) errors.push(`${id}: ${casts} casts, ${seen.size} callouts`);
    }
    return errors.length === 0 || errors.join('; ');
  });

  await timed('The green numbers add up to the HP that poison took: over its whole time, when a wave ends early and behind 不動壁壘; none after a defeat or a change of stage', () => {
    const errors = [];
    const play = (end, seconds) => {
      put(33, { heroDebuffs: [poison()], ...skillKit({ slots: ['iron_bulwark', 'heavy_cleave', 'whirlwind'] }) });
      face(33, 'forest_goblin', { attackAcc: -1e9 });
      const amounts = new Map();
      const read = () => g().floatingDamages.filter((f) => f.isPoison).forEach((f) => amounts.set(f.id, f.amount));
      const hp = g().getHeroStats().maxHp / 2;
      let want = 0;
      for (let t = 0; t < seconds - 1e-9; t += 0.05) {
        // Without regeneration in between, so that only poison counts
        useGameStore.setState((s) => ({ hitStopRemaining: 0, party: [{ ...s.party[0], hp }] }));
        const rest = g().heroDebuffs.find((d) => d.id === 'poison')?.remaining ?? 0;
        want += roles.computePoisonLoss(hp, 33, Math.min(0.05, rest));
        step();
        read();
      }
      const before = amounts.size;
      want += end(hp, read) ?? 0;
      read();
      return { sum: [...amounts.values()].reduce((a, b) => a + b, 0), want, extra: amounts.size - before, count: amounts.size };
    };
    const winWave = (hp) => {
      useGameStore.setState((s) => ({ heroAttackAcc: 99, enemies: s.enemies.map((e) => ({ ...e, hp: 0.001 })), party: [{ ...s.party[0], hp }] }));
      step();
      if (g().combatPhase === 'fighting') errors.push('wave not won');
      return roles.computePoisonLoss(hp, 33, 0.05);
    };
    const cases = {
      whole: play(() => 0, 6.5), early: play(winWave, 1), late: play(winWave, 3.5), 'just after a number': play(winWave, 2.1),
      shield: play((hp) => { useGameStore.setState({ heroActionLockRemaining: 0 }); g().castSkill('iron_bulwark'); if (g().heroDebuffs.length > 0) errors.push('no shield'); return 0; }, 1),
    };
    for (const [name, r] of Object.entries(cases)) {
      // Regeneration of a single step stays below the tolerance
      if (Math.abs(r.sum - r.want) > r.want * 0.02 + 1 || r.sum === 0) errors.push(`${name}: shown ${r.sum}, lost ${r.want.toFixed(1)}`);
    }
    const counts = Object.values(cases).map((r) => r.count).join();
    if (counts !== '3,1,2,1,1') errors.push(`numbers ${counts}`);
    const left = [
      play(() => { useGameStore.setState((s) => ({ party: [{ ...s.party[0], hp: 1e-6 }], enemies: s.enemies.map((e) => ({ ...e, atk: 1e6, attackAcc: 99 })) })); for (let i = 0; i < 40 && g().combatPhase !== 'defeated'; i += 1) step(); }, 1),
      play(() => { g().selectFarmMapStage(20); step(); }, 1),
    ];
    if (left.some((r) => r.extra > 0)) errors.push(`after the end ${left.map((r) => r.extra)}`);
    return errors.length === 0 || errors.join('; ');
  });

  await timed('A player who trained five minutes too long is still hurt by normal monsters: lowest HP per stage at S23-S56 (real engine)', () => {
    const random = Math.random;
    /** Level and points of that player in the simulation; each attribute four below the level */
    const levels = { 23: 29, 28: 32, 33: 34, 38: 36, 43: 38, 48: 41, 56: 45 };
    const lows = {};
    try {
      for (const [stage, level] of Object.entries(levels).map(([a, b]) => [Number(a), b])) {
        Math.random = createRandom(stage);
        put(stage, { ...skillKit({ level: Math.floor(level / 3) }), maxStageReached: 60, isFarmingFallback: true, autoCastSkills: true, heroAttackAcc: 0 });
        const gear = (slot) => createEquipmentItem(stage - 3, stage > 53 ? 'desert' : 'forest', slot, 'epic');
        const each = level - 4;
        const build = { atkLevel: each, hpLevel: each, defLevel: each, free: 0 };
        const shared = Math.round(level * 0.7);
        useGameStore.setState((s) => ({ equipped: { weapon: gear('weapon'), armor: gear('armor'), accessory: gear('accessory') }, inventory: [], enemies: createEnemyWaveForStage(stage, 0),
          party: [{ ...s.party[0], level, upgrades: { ...build, critLevel: shared, aspdLevel: shared }, builds: { ...s.party[0].builds, mob: build, boss: build } }] }));
        useGameStore.setState((s) => ({ party: [{ ...s.party[0], hp: g().getHeroStats().maxHp }] }));
        let low = 1;
        for (let i = 0; i < 1200; i += 1) { step(); low = Math.min(low, g().party[0].hp / g().getHeroStats().maxHp); }
        lows[stage] = Math.round(low * 100);
      }
    } finally { Math.random = random; }
    const text = Object.entries(lows).map(([stage, low]) => `S${stage} ${low}%`).join(', ');
    const values = Object.values(lows);
    const isHurt = values.every((low) => low > 0 && low <= 88);
    if (isHurt) console.log(`  ${text}`);
    return isHurt || text;
  });
}
