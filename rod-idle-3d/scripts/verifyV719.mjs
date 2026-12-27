import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { skillKit } from './skillKit.mjs';
import { runV719SkillSetChecks } from './verifyV719Sets.mjs';

const ALL = [
  'heavy_cleave',
  'whirlwind',
  'war_cry',
  'iron_bulwark',
  'sunder_thrust',
  'pommel_tremor',
  'execution_cleave',
];
const EVEN = { atkLevel: 5, hpLevel: 5, defLevel: 5 };

/** V7.19: game speed, 不動壁壘, 裂甲突刺, weaker 戰吼, enemy tables and leaving a lost fight */
export async function runV719Checks(tools) {
  const { assert, server, source, setupHero, g, useGameStore } = tools;
  const load = (file) => server.ssrLoadModule(`/src/modules/${file}`);
  const { SKILLS, getBulwarkReduction, getSkillMultiplier } = await load('skills/skillsData.ts');
  const { TRAIT_META, computeEnemyHitDamage, computeEnemyRegenHp, computeHitOnEnemy, getNormalMobHpMult } =
    await load('enemies/enemyTraits.ts');
  const { getStageWaveConfig } = await load('enemies/stageWaves.ts');
  const { computeHeroStats } = await load('hero/heroData.ts');
  const { createEquipmentItem } = await load('equipment/equipmentData.ts');
  const { applyPackDamage } = await load('combat/combatPack.ts');

  const check = async (name, run) => {
    let result;
    try {
      result = await run();
    } catch (error) {
      result = `${error?.message} ${String(error?.stack).split('\n')[1]}`;
    }
    assert(result === true, `${name}${result === true ? '' : ` (${String(result).slice(0, 500)})`}`);
  };

  /** A fight that nobody wins, so only the timing is seen */
  const longFight = (stage, kit, extra = {}) => {
    setupHero(EVEN, stage);
    useGameStore.setState((s) => {
      const enemies = s.enemies.map((e) => ({ ...e, hp: 1e12, maxHp: 1e12, atk: 1, ...extra.enemy }));
      return {
        ...skillKit(kit), combatPhase: 'fighting', speed: 1, autoCastSkills: true, enemies, enemy: enemies[0],
        party: [{ ...s.party[0], level: 60, hp: 1e9 }], ...extra.state,
      };
    });
  };
  const keepAlive = () => useGameStore.setState((s) => ({ party: [{ ...s.party[0], hp: 1e9 }] }));

  await check('Action locks and delayed hits run on game time: the same number of steps at 1x, 2x and 3x', () => {
    const measure = (skill, speed) => {
      longFight(30, { slots: [skill, null, null] }, { state: { autoCastSkills: false, speed } });
      g().castSkill(skill, true);
      const total = 1e12 * g().enemies.length;
      const left = () => g().enemies.reduce((sum, e) => sum + e.hp, 0);
      let lock = 0;
      let hit = 0;
      // Real time shrinks with the speed, so the game time per step stays 0.03s
      for (let i = 1; i <= 60; i += 1) {
        useGameStore.setState({ heroAttackAcc: -99, hitStopRemaining: 0 });
        g().stepSimulation(0.03 / speed);
        if (g().heroActionLockRemaining > 0) lock = i;
        if (!hit && left() < total) hit = i;
      }
      return [lock, hit].join('-');
    };
    const rows = [['heavy_cleave', '9-8'], ['sunder_thrust', '9-7'], ['war_cry', '21-0']]
      .map(([id, want]) => [id, want, ...[1, 2, 3].map((speed) => measure(id, speed))]);
    return rows.every(([, want, ...got]) => got.every((x) => x === got[0]) && Math.abs(parseInt(want) - parseInt(got[0])) <= 1) || JSON.stringify(rows);
  });

  await check('Heroes win as many Boss fights at 3x as at 1x (S70, the same 200 heroes)', () => {
    let seed = 1;
    const realRandom = Math.random;
    // mulberry32: fights that start with neighbouring seeds must not resemble each other
    Math.random = () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const wins = (speed) => {
      let won = 0;
      for (let i = 0; i < 200; i += 1) {
        seed = 100 + i * 7919;
        // 200 different heroes: with one hero a single extra hit can decide every fight at once
        const each = () => 38 + Math.floor(Math.random() * 7);
        setupHero({ atkLevel: each(), hpLevel: each() - 16, defLevel: each(), critLevel: each(), aspdLevel: each() }, 70);
        const gear = (slot) => createEquipmentItem(66, 'forest', slot, 'epic');
        useGameStore.setState((s) => {
          const party = [{ ...s.party[0], level: 44 }];
          const equipped = { weapon: gear('weapon'), armor: gear('armor'), accessory: gear('accessory') };
          party[0].hp = computeHeroStats(party[0], equipped, false).maxHp;
          return { ...skillKit({ level: 15 }), party, equipped, combatPhase: 'fighting', speed, autoCastSkills: true, maxStageReached: 70 };
        });
        for (let t = 0; t < 6000 && g().combatPhase === 'fighting'; t += 1) g().stepSimulation(1 / 30);
        if (g().combatPhase !== 'defeated') won += 1;
      }
      return won;
    };
    const [one, three] = [wins(1), wins(3)];
    Math.random = realRandom;
    useGameStore.setState({ speed: 1, equipped: { weapon: null, armor: null, accessory: null } });
    return (one > 40 && one < 160 && Math.abs(one - three) <= 12) || `1x ${one}, 3x ${three}`;
  });

  await check('War cry reads its numbers from the skill data: +30%, +1.5% per level', () => {
    const hero = { ...g().party[0], level: 60 };
    const gear = { weapon: null, armor: null, accessory: null };
    const base = computeHeroStats({ ...hero, upgrades: { ...hero.upgrades, atkLevel: 400 } }, gear, false).atk;
    const at = (level) => computeHeroStats({ ...hero, upgrades: { ...hero.upgrades, atkLevel: 400 } }, gear, true, level).atk / base;
    return (Math.abs(at(1) - 1.3) < 0.002 && Math.abs(at(21) - 1.6) < 0.002 && SKILLS.war_cry.cooldown === 16 &&
      !/WAR_CRY/.test(source('modules/hero/heroData.ts'))) || [at(1), at(21)].join();
  });

  await check('The new skills have the agreed values', () => {
    const { iron_bulwark: b, sunder_thrust: s } = SKILLS;
    const got = [b.unlockLevel, b.cooldown, b.buffDuration, getBulwarkReduction(1), getBulwarkReduction(10), getBulwarkReduction(40), s.unlockLevel, s.cooldown, getSkillMultiplier('sunder_thrust', 1), getSkillMultiplier('sunder_thrust', 11)];
    return got.map((x) => Math.round(x * 1000) / 1000).join() === '26,11,8,0.55,0.75,0.75,31,7,2.6,4.6' || got.join();
  });

  await check('The shield covers every skill of a Crush Boss in a row, silenced or not, at 1x, 2x and 3x', () => {
    const errors = [];
    for (const stage of [40, 80, 120]) for (const speed of [1, 2, 3]) for (const isSilenced of [false, true]) {
      longFight(stage, { slots: ['iron_bulwark', null, null], level: 10 }, { state: { speed } });
      useGameStore.setState((s) => ({ enemies: s.enemies.slice(0, 1) }));
      let hits = 0;
      let covered = 0;
      let last = g().enemies[0].lastSkillAt;
      for (let i = 0; i < 3000 && hits < 4; i += 1) {
        keepAlive();
        if (isSilenced && g().bulwarkRemaining === 0) {
          useGameStore.setState({ heroDebuffs: [{ id: 'silence', remaining: 5, duration: 5, sourceName: 'x' }] });
        }
        const before = g().bulwarkRemaining;
        g().stepSimulation(0.05);
        const { lastSkillAt } = g().enemies[0];
        if (lastSkillAt === last) continue;
        last = lastSkillAt;
        hits += 1;
        if (before > 0 || g().bulwarkRemaining > 0) covered += 1;
      }
      if (hits !== 4 || covered !== 4) errors.push(`#${stage} ${speed}x ${isSilenced}: ${covered}/${hits}`);
    }
    return errors.length === 0 || errors.join('; ');
  });

  await check('Auto-cast waits for the Boss: neither an escort skill nor a normal attack raises the shield', () => {
    const cast = (change) => {
      longFight(50, { slots: ['iron_bulwark', null, null] });
      useGameStore.setState((s) => ({ enemies: s.enemies.map((e, i) => ({ ...e, attackAcc: 0, ...change(e, i) })) }));
      g().stepSimulation(0.05);
      return g().bulwarkRemaining > 0;
    };
    // The attack before a skill comes up: the next one of this enemy is its skill
    const due = (e) => ({ attackCount: 2, attackAcc: e.attackInterval - 0.3 });
    const soon = [1, 2, 3, 4, 5].some((attackCount) => cast((e, i) => (i === 0 ? { ...due(e), attackCount } : {})));
    const escort = [1, 2, 3, 4, 5].some((attackCount) => cast((e, i) => (i > 0 ? { ...due(e), attackCount } : {})));
    const early = [1, 2, 3, 4, 5].some((attackCount) => cast((e, i) => (i === 0 ? { attackCount } : {})));
    longFight(50, { slots: ['iron_bulwark', null, null] }, { state: { autoCastSkills: false } });
    g().castSkill('iron_bulwark', true);
    return (soon && !escort && !early && g().bulwarkRemaining === 8) || [soon, escort, early, g().bulwarkRemaining].join();
  });

  await check('The shield clears debuffs, takes no action lock, weakens skills only and never below 1 damage', () => {
    longFight(40, { slots: ['iron_bulwark', 'heavy_cleave', null] }, { state: { autoCastSkills: false } });
    useGameStore.setState({ heroDebuffs: ['weaken', 'silence', 'armor_break'].map((id) => ({ id, remaining: 5, duration: 5, sourceName: 'x' })), heroActionLockRemaining: 0.4 });
    g().castSkill('heavy_cleave', true);
    const isBlocked = g().skills.heavy_cleave.cooldownRemaining === 0;
    g().castSkill('iron_bulwark', true);
    const cleared = g().heroDebuffs.length === 0 && g().heroActionLockRemaining === 0.4;
    const hit = (isSkill, bulwarkReduction, raw = 5000) => computeEnemyHitDamage({ raw, isSkill, trait: 'crush', heroDef: 100, heroMaxHp: 9000, bulwarkReduction });
    const skill = hit(true, 0.5) / hit(true, 0);
    return (isBlocked && cleared && Math.abs(skill - 0.5) < 0.01 && hit(false, 0.5) === hit(false, 0) && hit(true, 0.75, 1) >= 1) ||
      [isBlocked, cleared, skill, hit(false, 0.5), hit(false, 0)].join();
  });

  await check('裂甲突刺 ignores armor, then armor and regeneration are 60% weaker for 6s and do not stack', () => {
    const armored = { trait: 'armor', tier: 'major_boss', def: 100, maxHp: 2e4, hp: 2e4 };
    const plain = computeHitOnEnemy(1000, { ...armored, trait: null });
    const full = computeHitOnEnemy(1000, armored);
    const pierced = computeHitOnEnemy(1000, armored, true);
    const cracked = computeHitOnEnemy(1000, { ...armored, sunderRemaining: 3 });
    // 60% less armor is the armor of a Boss with 40% of the HP
    const weaker = computeHitOnEnemy(1000, { ...armored, maxHp: 8000 });
    const mend = { ...armored, trait: 'regen', hp: 1 };
    const heal = computeEnemyRegenHp({ ...mend, sunderRemaining: 3 }, 1) / computeEnemyRegenHp(mend, 1);

    longFight(60, { slots: ['sunder_thrust', null, null] }, { state: { autoCastSkills: false } });
    const strike = () => {
      useGameStore.setState((s) => ({ skills: { ...s.skills, sunder_thrust: { ...s.skills.sunder_thrust, cooldownRemaining: 0 } } }));
      g().castSkill('sunder_thrust', true);
      for (let i = 0; i < 5; i += 1) g().stepSimulation(0.05);
      return g().enemies[0].sunderRemaining;
    };
    const first = strike();
    for (let i = 0; i < 40; i += 1) g().stepSimulation(0.05);
    const later = g().enemies[0].sunderRemaining;
    const again = strike();
    for (let i = 0; i < 130; i += 1) { keepAlive(); g().stepSimulation(0.05); }
    const end = g().enemies[0].sunderRemaining ?? 0;
    return (full < plain && pierced === plain && cracked === weaker && cracked > full && Math.abs(heal - 0.4) < 0.01 && first > 5.8 && first <= 6 &&
      later < first - 1.5 && again > 5.8 && again <= 6 && end === 0) || [full, plain, pierced, cracked, weaker, heal, first, later, again, end].join();
  });

  await check('The thrust hits one enemy only and is dropped when the wave is gone', () => {
    longFight(90, { slots: ['sunder_thrust', null, null] }, { state: { autoCastSkills: false } });
    const enemies = g().enemies;
    const strike = (isSunder, list) => applyPackDamage({
      enemies: list, mode: 'single', isSunder, baseDamage: 1000, critRate: 0, critDmg: 2, isSkill: true, comboDir: 1,
      now: 0, vfxEvents: [], floatingDamages: [],
    }).enemies;
    const result = { enemies: strike(true, enemies) };
    // The very first thrust already goes through the armor of the Boss
    const rock = [{ ...enemies[0], trait: 'armor', maxHp: 2e4, hp: 2e4 }];
    const [pierce, blunt] = [strike(true, rock), strike(false, rock)].map(([e]) => 2e4 - e.hp);
    const marked = result.enemies.filter((e) => e.sunderRemaining > 0).length;
    const hurt = result.enemies.filter((e, i) => e.hp < enemies[i].hp).length;
    return (enemies.length > 1 && marked === 1 && hurt === 1 && pierce === 1000 && blunt < 700) || [enemies.length, marked, hurt, pierce, blunt].join();
  });

  await check('Normal mobs lose up to 12% HP between S20 and S40; armor Bosses fight alone from S60', () => {
    const mult = [1, 20, 30, 40, 150].map((s) => Math.round(getNormalMobHpMult(s) * 1000) / 1000).join();
    const escorts = [20, 60, 100, 140, 170, 50, 70, 80, 90].map((s) => getStageWaveConfig(s).escortCount).join();
    return (mult === '1,1,0.94,0.88,0.88' && escorts === '1,0,0,0,0,2,2,2,2') || `${mult} ${escorts}`;
  });

  await check('Falling on a normal stage and leaving keeps every cooldown and drops both buffs; a Boss defeat still costs the war cry', () => {
    const leave = (stage) => {
      setupHero(EVEN, stage);
      useGameStore.setState({ ...skillKit({ cooldown: 3 }), stage, maxStageReached: stage, combatPhase: 'defeated', warCryRemaining: 5, bulwarkRemaining: 5 });
      g().selectFarmMapStage(stage - 2);
      return [...ALL.map((id) => g().skills[id].cooldownRemaining), g().warCryRemaining, g().bulwarkRemaining].join();
    };
    const got = [leave(29), leave(30)].join(' ');
    return got === '3,3,3,3,3,3,3,0,0 3,3,16,3,3,3,3,0,0' || got;
  });

  await check('Icons, sounds, effects and texts of the new skills are in place', async () => {
    const { existsSync, statSync } = await import('node:fs');
    const icon = (id) => new URL(`../public/icons/skills/${id}.jpg`, import.meta.url);
    const missing = ALL.filter((id) => !existsSync(icon(id)) || statSync(icon(id)).size > 80_000 || SKILLS[id].icon !== `./icons/skills/${id}.jpg`);
    const audio = source('modules/audio/index.ts');
    const vfx = source('modules/combat/ImpactVfx3D.tsx');
    const pose = source('modules/hero/heroCombatPose.ts');
    const effects = source('modules/skills/NewSkillVfx.tsx');
    return (missing.length === 0 && /'skill_bulwark'/.test(audio) && /'skill_sunder'/.test(audio) && vfx.includes('<BulwarkShieldVfx />') &&
      vfx.includes('<SunderThrustVfx') && /'iron_bulwark'/.test(pose) && /'sunder_thrust'/.test(pose) &&
      !/setState|useState/.test(effects) && !effects.slice(effects.indexOf('export function')).includes('new THREE')) || missing.join();
  });

  await check('Status row and Boss bar show the shield first and 裂甲 inside the bar; silence never covers the shield button', async () => {
    const { HeroVitalBars } = await load('health/HeroVitalBars.tsx');
    const { EnemyHpHud } = await load('health/EnemyHpHud.tsx');
    const { SkillActionBar } = await load('skills/SkillActionBar.tsx');
    longFight(60, { slots: ['iron_bulwark', 'sunder_thrust', 'war_cry'] });
    const render = (component, extra) => {
      Object.assign(useGameStore.getInitialState(), g(), extra);
      return renderToStaticMarkup(createElement(component));
    };
    const silence = [{ id: 'silence', remaining: 3, duration: 5, sourceName: 'x' }];
    const bars = render(HeroVitalBars, { bulwarkRemaining: 6, warCryRemaining: 5, heroDebuffs: silence });
    const hud = render(EnemyHpHud, { enemies: g().enemies.map((e) => ({ ...e, sunderRemaining: 4.2 })) });
    const buttons = render(SkillActionBar, { heroDebuffs: silence }).split('<button').slice(1, 4);
    const order = bars.indexOf('壁壘 6.0s') < bars.indexOf('戰吼 5.0s') && bars.indexOf('戰吼 5.0s') < bars.indexOf('沉默');
    const track = hud.slice(hud.indexOf('bar-track'), hud.indexOf('enemy-detail-row'));
    return (bars.includes('壁壘 6.0s') && order && track.includes('裂甲 4.2s') && !buttons[0].includes('is-silenced') &&
      !buttons[0].includes('disabled') && buttons[0].includes('待命') && buttons[1].includes('is-silenced') && buttons[2].includes('is-silenced')) ||
      [order, track.includes('裂甲'), ...buttons.map((b) => b.slice(0, 80))].join();
  });

  await runV719SkillSetChecks({ ...tools, check, load, ALL, EVEN, TRAIT_META });
}
