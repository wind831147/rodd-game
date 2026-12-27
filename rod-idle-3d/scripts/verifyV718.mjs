// V7.18 checks: displays tell the truth, one-step preparation for the next Boss
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const RARITIES = [null, 'common', 'rare', 'epic', 'legendary'];
const TRAITS = ['armor', 'flurry', 'crush', 'regen'];

export async function runV718Checks({ assert, server, source, storage, setupHero, makeHero, g, useGameStore }) {
  const load = (file) => server.ssrLoadModule(`/src/modules/${file}`);
  const { computeHeroStats, countEffectiveLevels, getSecondaryUpgradeCost } = await load('hero/heroData.ts');
  const { getCheapestUpgradeCost, getResetFee, syncHeroBuild } = await load('hero/heroBuilds.ts');
  const { placeFreePointsByTrait } = await load('hero/traitBuild.ts');
  const { getBossPlan } = await load('hero/bossPlan.ts');
  const report = await load('combat/defeatReport.ts');
  const check = async (name, run) => {
    let result;
    try {
      result = await run();
    } catch (error) {
      result = error.message;
    }
    assert(result === true, result === true ? name : `${name} (${result})`);
  };

  const { createEquipmentItem } = await load('equipment/equipmentData.ts');
  const item = (slot, rarity) => (rarity ? createEquipmentItem(60, 'forest', slot, rarity) : null);
  const critGear = () => ({ weapon: item('weapon', 'legendary'), armor: null, accessory: item('accessory', 'legendary') });
  const noGear = { weapon: null, armor: null, accessory: null };
  const setLevels = (levels, equipped, gold = 1e12) => {
    setupHero({ atkLevel: 15, hpLevel: 15, defLevel: 15 }, 12);
    useGameStore.setState((s) => ({
      equipped, gold,
      party: [{ ...s.party[0], level: 60, upgrades: { ...s.party[0].upgrades, ...levels } }],
    }));
  };

  await check('With any gear, an upgrade that takes gold always changes a value and excess crit rate converts into crit damage', () => {
    for (const w of RARITIES) for (const a of RARITIES) for (const key of ['critLevel', 'aspdLevel']) {
      for (const level of [1, 20, 30, 36, 38, 42, 46, 47]) for (const steps of [1, 10]) {
        const equipped = { weapon: item('weapon', w), armor: null, accessory: item('accessory', a) };
        setLevels({ [key]: level }, equipped);
        const before = g();
        const count = before.upgradeStatBulk(key, steps);
        const paid = before.gold - g().gold;
        const at = (lv) => {
          const hero = before.party[0];
          return JSON.stringify(computeHeroStats({ ...hero, upgrades: { ...hero.upgrades, [key]: lv } }, equipped, false));
        };
        const where = `${w}/${a} ${key} ${level}+${steps}: ${count}, ${paid}`;
        if ((count > 0) !== paid > 0) return where;
        if (count === 0 && at(level) !== at(level + 1)) return `refused a useful level: ${where}`;
        for (let i = 0; i < count; i += 1) if (at(level + i) === at(level + i + 1)) return `useless level: ${where}`;
      }
    }
    const bare = computeHeroStats({ ...g().party[0], upgrades: { ...g().party[0].upgrades, critLevel: 49 } }, noGear, false);
    const geared = computeHeroStats({ ...g().party[0], upgrades: { ...g().party[0].upgrades, critLevel: 49 } }, critGear(), false);
    return (geared.critRate === 0.75 && geared.critDmg >= bare.critDmg + 0.25) || `${bare.critDmg} -> ${geared.critDmg}`;
  });

  await check('Hard caps stop upgrades cleanly; red dot, hints and advice use secondary cost and skip maxed caps', () => {
    setLevels({ critLevel: 49, aspdLevel: 48 }, critGear());
    const hero = g().party[0];
    const capped = { ...hero, builds: { ...hero.builds, mob: { ...hero.builds.mob, atkLevel: 60, hpLevel: 60, defLevel: 60, free: 0 }, boss: { ...hero.builds.boss, atkLevel: 60, hpLevel: 60, defLevel: 60, free: 0 } } };
    const maxedCost = getCheapestUpgradeCost(capped, critGear());
    const open = { ...capped, upgrades: { ...capped.upgrades, critLevel: 45 } };
    const openCost = getCheapestUpgradeCost(open, critGear());
    const blocked = g().upgradeStatBulk('critLevel', 1);
    return (blocked === 0 && maxedCost === Infinity && openCost === getSecondaryUpgradeCost('critLevel', 45)) || [blocked, maxedCost, openCost].join();
  });

  await check('The hero panel shows numbers without war cry and debuffs, and a war cry tag only while fighting', async () => {
    const { HeroPanel } = await load('hero/HeroPanel.tsx');
    setLevels({ critLevel: 45 }, critGear());
    const render = (extra) => {
      Object.assign(useGameStore.getInitialState(), g(), { combatPhase: 'fighting', warCryRemaining: 0, heroDebuffs: [] }, extra);
      return renderToStaticMarkup(createElement(HeroPanel));
    };
    const tag = /<strong class="hero-shout-tag">.*?<\/strong>/;
    const plain = render({});
    const shout = render({ warCryRemaining: 5, heroDebuffs: [{ type: 'weaken', remaining: 5, value: 0.3 }] });
    const dead = render({ warCryRemaining: 5, combatPhase: 'defeated' });
    const strip = (html) => html.replace(/<div class="upgrade-hold-tip.*?<\/div>/, '');
    return (tag.test(shout) && !tag.test(plain) && !tag.test(dead) && strip(shout) === strip(plain) && strip(dead) === strip(plain) &&
      plain.includes('溢出 +') && plain.includes('攻擊、生命、防禦同價')) ||
      [tag.test(shout), tag.test(plain), tag.test(dead), strip(shout) === strip(plain), plain.includes('溢出 +')].join();
  });

  await check('Farm buttons never promise safety, go two stages back after losing a farm stage and never to a Boss', () => {
    const at = (stage, isFarmingFallback) => report.getRetreatStage({ stage, isFarmingFallback });
    const got = [at(30, false), at(29, true), at(12, true), at(11, false), at(1, true)].join();
    setLevels({}, noGear);
    useGameStore.setState({ stage: 29, maxStageReached: 30, isFarmingFallback: true, combatPhase: 'defeated' });
    g().retreatToSafeFarm();
    const files = ['shared/ui/AppShellHud.tsx', 'modules/combat/BattleLogAndDefeat.tsx', 'modules/combat/combatSlice.ts', 'modules/combat/StagePicker.tsx', 'modules/save/SaveAndModals.tsx'];
    const safe = files.filter((file) => /安全農怪|關安全/.test(source(file)));
    return (got === '29,27,9,9,1' && g().stage === 27 && safe.length === 0 && report.getFarmLabel(29) === '🗺️ 前往 #29 農怪' &&
      report.getFarmLabel(30) === '👑 挑戰 #30 Boss') || [got, g().stage, safe].join();
  });

  await check('The Boss record needs two losses, keeps the best, belongs to one Boss and is never saved', () => {
    const lost = (stage, bossHpPct) => ({ stage, bossHpPct });
    const one = report.updateBossRecord(null, lost(30, 8));
    const two = report.updateBossRecord(one, lost(30, 20));
    const other = report.updateBossRecord(two, lost(40, 50));
    const text = report.getBossRecordText(lost(30, 20), two);
    useGameStore.setState({ bossRecord: two });
    const saved = [...storage.values()].join() + g().exportSaveCode();
    return (report.getBossRecordText(lost(30, 8), one) === null && text === '最佳紀錄剩 8%・同樣配點每次會差 10% 左右' &&
      other.defeats === 1 && other.bestHpPct === 50 && report.updateBossRecord(two, lost(29, null)) === two &&
      !saved.includes('bossRecord')) || [text, JSON.stringify(other)].join();
  });

  await check('A brand-new player is not told to continue; a stored save is recognised', async () => {
    const { rehydrateGameState } = await load('save/loadState.ts');
    const key = 'rod-idle-3d-save-v2';
    const kept = storage.get(key);
    storage.delete(key);
    const fresh = { ...g() };
    rehydrateGameState(fresh);
    storage.set(key, kept ?? '{}');
    const returning = { ...g() };
    rehydrateGameState(returning);
    return (fresh.hasExistingSave === false && returning.hasExistingSave === true) || [fresh.hasExistingSave, returning.hasExistingSave].join();
  });

  const even = { atkLevel: 13, hpLevel: 13, defLevel: 12, free: 0 };
  const { createTraitSkillSet } = await load('skills/skillSets.ts');
  const { getBossTrait } = await load('enemies/enemyTraits.ts');
  const prepare = (stage, extra = {}, builds = {}, skillTrait = getBossTrait(Math.ceil(stage / 10) * 10) ?? 'flurry') => {
    setupHero({}, stage);
    const base = makeHero(40, even);
    const hero = syncHeroBuild({ ...base, builds: { ...base.builds, ...builds } }, stage);
    // Skills carried for the same trait: these checks are about the points
    const set = createTraitSkillSet(skillTrait, 40);
    useGameStore.setState({ party: [hero], gold: 1e12, combatPhase: 'fighting', pendingStage: null, skillSets: { mob: set, boss: set }, ...extra });
  };

  await check('rebuildForTrait equals reset + place by trait, charges once and honours the free first use', () => {
    const errors = [];
    for (const trait of TRAITS) for (const freeResetUsed of [true, false]) for (const bossEnabled of [true, false]) {
      const label = `${trait} ${freeResetUsed} ${bossEnabled}`;
      const flags = { freeResetUsed, bossEnabled, bossSplit: bossEnabled };
      prepare(29, {}, flags, trait);
      if (!bossEnabled) g().setBossBuildEnabled(true);
      g().resetBuild('boss');
      const manual = placeFreePointsByTrait(g().party[0], 'boss', trait).builds;
      const manualGold = g().gold;
      prepare(29, {}, flags, trait);
      const fee = getResetFee(g().party[0]);
      const preview = g().rebuildForTrait('boss', trait);
      if (!preview) { errors.push(`${label}: refused`); continue; }
      const after = g();
      if (JSON.stringify(after.party[0].builds) !== JSON.stringify(manual)) errors.push(`${label}: points`);
      if (after.gold !== manualGold || after.gold !== 1e12 - fee || preview.fee !== fee || (fee === 0) === freeResetUsed) errors.push(`${label}: gold`);
      if (JSON.stringify(preview.after) !== JSON.stringify(after.party[0].builds.boss)) errors.push(`${label}: preview`);
      if (g().rebuildForTrait('boss', trait) !== null || g().gold !== after.gold) errors.push(`${label}: paid twice`);
    }
    return errors.length === 0 || errors.join('; ');
  });

  await check('rebuildForTrait changes nothing with too little gold or in a live Boss fight', () => {
    const snapshot = () => JSON.stringify([g().party[0].builds, g().gold]);
    const results = [
      [29, { gold: 1 }, {}],
      [29, { gold: 1 }, { bossEnabled: false, bossSplit: false }],
      [30, {}, {}],
      [30, {}, { bossEnabled: false, bossSplit: false }],
    ].map(([stage, extra, builds]) => {
      prepare(stage, extra, builds, 'armor');
      const before = snapshot();
      return g().rebuildForTrait('boss', 'armor') === null && snapshot() === before;
    });
    prepare(30, { combatPhase: 'defeated' });
    return (results.every(Boolean) && g().rebuildForTrait('boss', 'armor') !== null) || results.join();
  });

  await check('The next Boss card shows one step per state and only acts on the second press', async () => {
    const { NextBossCard } = await load('hero/NextBossCard.tsx');
    const { NextBossTraitChip } = await load('health/EnemyTraitRow.tsx');
    const show = (component = NextBossCard) => {
      Object.assign(useGameStore.getInitialState(), g());
      return renderToStaticMarkup(createElement(component)).replace(/<[^>]+>/g, '');
    };
    prepare(19, {}, { bossEnabled: false, bossSplit: false, freeResetUsed: false });
    const off = show();
    prepare(29);
    const mismatch = show();
    const chip = show(NextBossTraitChip);
    prepare(49, { gold: 1 });
    const poor = show();
    prepare(29);
    g().rebuildForTrait('boss', 'flurry');
    const fit = show();
    prepare(9);
    const plain = show();
    prepare(29, {}, { boss: { atkLevel: 5, hpLevel: 5, defLevel: 5, free: 23 } });
    const position = { stage: 30, pendingStage: null, combatPhase: 'defeated' };
    const place = getBossPlan(g().party[0], g().skillSets, 30, 'flurry', 1e9, position).kind;
    const view = source('modules/combat/DefeatReportView.tsx') + source('modules/health/EnemyTraitRow.tsx');
    const wants = [
      [off, '並依岩甲配好（首次免費）'], [off, '（現在 13／13／12）'], [mismatch, '依裂傷重配（💰'], [poor, '重配還差 💰'],
      [fit, '✅ 已適合'], [plain, '沒有特性，照平常配點即可'], [chip, '→ 攻擊＋防禦'],
      [view, "openBossCard('open')"],
    ].filter(([text, want]) => !text.includes(want)).map(([text, want]) => `${want} in ${text.slice(0, 120)}`);
    return (wants.length === 0 && place === 'place' && !fit.includes('重配（') && !view.includes('rebuildForTrait') &&
      source('modules/hero/NextBossCard.tsx').includes('onClick={() => press(armKey, run)}')) || [...wants, place].join('; ');
  });
  await check('Defeat advice and Boss card always speak about the Boss just lost (every Boss stage, random builds, gold and farthest stage)', async () => {
    const { NextBossCard } = await load('hero/NextBossCard.tsx');
    const { TRAIT_META } = await load('enemies/enemyTraits.ts');
    const { getNextBossStage, getTraitBuildLabel, isBuildMismatched } = await load('hero/traitBuild.ts');
    const { getUnlockedSkills } = await load('skills/skillsData.ts');
    const skillsFor = (trait, level) => {
      const set = createTraitSkillSet(trait ?? 'flurry', level);
      return { learnedSkills: getUnlockedSkills(level), skillSets: { mob: set, boss: set } };
    };
    let seed = 7;
    const rand = (n) => { seed = (seed * 48271) % 2147483647; return seed % n; };
    const kinds = {};
    for (let round = 0; round < 640; round += 1) {
      const stage = 10 * (1 + (round % 16));
      const total = 15 + rand(100);
      const split = () => { const atkLevel = 1 + rand(total - 4); const hpLevel = 1 + rand(total - atkLevel - 2); return { atkLevel, hpLevel, defLevel: total - atkLevel - hpLevel, free: 0 }; };
      const mob = split();
      const bossEnabled = rand(3) > 0;
      const base = makeHero(total, mob);
      setupHero({}, stage);
      const hero = syncHeroBuild({ ...base, builds: { mob, boss: bossEnabled ? split() : { ...mob }, bossEnabled, bossSplit: bossEnabled, freeResetUsed: rand(2) === 0 } }, stage);
      const isFarmingFallback = rand(2) === 0;
      useGameStore.setState({
        party: [{ ...hero, hp: 0 }], gold: rand(4) === 0 ? 0 : 1e9, combatPhase: 'defeated', isFarmingFallback, pendingStage: null,
        // Skills that fit already, so only the points decide here; V7.19 checks the skills
        ...skillsFor(getBossTrait(stage), total),
        maxStageReached: isFarmingFallback ? stage + rand(90) : stage, inventory: [], materials: 0, equipped: noGear,
      });
      const trait = getBossTrait(stage);
      const advice = report.getDefeatSuggestions({ stage, trait }, { ...g(), hero: g().party[0], skillPoints: 0 }).find((x) => x.id === 'mismatch' || x.id === 'boss_build');
      Object.assign(useGameStore.getInitialState(), g());
      const text = renderToStaticMarkup(createElement(NextBossCard)).replace(/<[^>]+>/g, '');
      const where = `#${stage} max ${g().maxStageReached}: ${advice?.text} / ${text}`;
      if (getNextBossStage(g()) !== stage || !text.includes(`第 ${stage} 關 Boss`)) return `stage ${where}`;
      if (!trait) { if (advice || !text.includes('沒有特性')) return `no trait ${where}`; continue; }
      if (!text.includes(TRAIT_META[trait].name) || !text.includes(getTraitBuildLabel(trait))) return `trait ${where}`;
      if (Boolean(advice) === text.includes('已適合')) return `verdict ${where}`;
      const kind = advice ? `${advice.id}:${advice.action}` : 'fit';
      kinds[kind] = (kinds[kind] ?? 0) + 1;
      if (!advice) continue;
      const price = advice.text.match(/💰 [\d.,KMB]+/)?.[0];
      if (price && !text.includes(price)) return `price ${where}`;
      const gold = g().gold;
      const done = g().rebuildForTrait('boss', trait);
      if (advice.action === 'farm' ? done !== null || g().gold !== gold : !done || gold - g().gold !== done.fee || isBuildMismatched(g().party[0].builds.boss, trait, total)) return `action ${where}`;
      if (done && !text.includes(`攻 ${done.after.atkLevel}、命 ${done.after.hpLevel}、防 ${done.after.defLevel}`)) return `preview ${where}`;
    }
    const farming = { combatPhase: 'fighting', pendingStage: null, isFarmingFallback: true, maxStageReached: 49 };
    const others = [getNextBossStage({ ...farming, stage: 30 }), getNextBossStage({ ...farming, stage: 28, combatPhase: 'defeated' }), getNextBossStage({ ...farming, stage: 28, isFarmingFallback: false })].join();
    return (Object.keys(kinds).length === 4 && others === '50,50,30' && source('modules/hero/NextBossCard.tsx').includes('`再按一次確認（${price}）`')) || JSON.stringify([kinds, others]);
  });

  await check('rebuildForTrait keeps the HP share and refuses to enable in a live Boss fight or with loose points', () => {
    prepare(30, { combatPhase: 'defeated' });
    const share = () => g().party[0].hp / computeHeroStats(g().party[0], g().equipped, false).maxHp;
    useGameStore.setState((s) => ({ party: [{ ...s.party[0], hp: Math.round(computeHeroStats(s.party[0], s.equipped, false).maxHp / 2) }] }));
    const maxHp = () => computeHeroStats(g().party[0], g().equipped, false).maxHp;
    const oldMax = maxHp();
    g().rebuildForTrait('boss', 'armor');
    const kept = Math.abs(share() - 0.5) < 0.01 && maxHp() !== oldMax;
    const suited = placeFreePointsByTrait(makeHero(40, { atkLevel: 1, hpLevel: 1, defLevel: 1, free: 35 }), 'boss', 'armor').builds.boss;
    const off = { mob: suited, boss: suited, bossEnabled: false, bossSplit: false };
    prepare(30, {}, off);
    const live = g().rebuildForTrait('boss', 'armor');
    prepare(29, {}, off);
    const allowed = g().rebuildForTrait('boss', 'armor');
    const loose = { ...suited, atkLevel: suited.atkLevel - 3, free: 3 };
    prepare(29, {}, { ...off, mob: loose, boss: loose });
    const before = JSON.stringify(g().party[0].builds);
    const withLoose = g().rebuildForTrait('boss', 'armor');
    return (kept && live === null && allowed !== null && withLoose === null && JSON.stringify(g().party[0].builds) === before) || [kept, live, Boolean(allowed), withLoose].join();
  });

  await check('The Boss record is gone after beating that Boss, a new game or an import', () => {
    const record = { stage: 30, defeats: 2, bestHpPct: 8 };
    const beat = (stage) => {
      setupHero({ atkLevel: 25, hpLevel: 25, defLevel: 25 }, stage);
      useGameStore.setState({ bossRecord: record });
      for (let i = 0; i < 600 && g().combatPhase === 'fighting'; i += 1) {
        useGameStore.setState((s) => ({ enemies: s.enemies.map((e) => ({ ...e, hp: Math.min(e.hp, 1) })) }));
        g().stepSimulation(0.05);
      }
      return [g().combatPhase !== 'fighting', g().bossRecord === null].join();
    };
    const won = beat(30);
    const other = beat(40);
    const code = g().exportSaveCode();
    useGameStore.setState({ bossRecord: record });
    g().importSaveCode(code);
    const imported = g().bossRecord;
    useGameStore.setState({ bossRecord: record });
    g().resetNewGame();
    return (won === 'true,true' && other === 'true,false' && imported === null && g().bossRecord === null) || [won, other, imported, g().bossRecord].join();
  });

  await check('Lava chunks stay behind the Boss or beside the fighters, 80 as before', async () => {
    const { EMBER_GOLD_SEEDS, EMBER_RED_SEEDS } = await load('world/emberSeeds.ts');
    const all = [...EMBER_GOLD_SEEDS, ...EMBER_RED_SEEDS];
    const inFront = all.filter((e) => !(e.z + e.swirlAmp < -3.5 || Math.abs(e.x) - e.swirlAmp > 5));
    return (all.length === 80 && inFront.length === 0) || [all.length, inFront.length].join();
  });

  await check('The Boss card names the trait once, drops dead escorts and the status row never comes and goes', async () => {
    const { EnemyHpHud } = await load('health/EnemyHpHud.tsx');
    const { HeroVitalBars } = await load('health/HeroVitalBars.tsx');
    setupHero({}, 60);
    const render = (component, extra) => {
      Object.assign(useGameStore.getInitialState(), g(), { combatPhase: 'fighting', heroDebuffs: [], warCryRemaining: 0 }, extra);
      return renderToStaticMarkup(createElement(component));
    };
    const boss = g().enemies.find((e) => e.tier !== 'normal');
    const escort = { ...boss, instanceId: 'escort', tier: 'normal', trait: null, isEscort: true };
    const alive = render(EnemyHpHud, { enemies: [boss, escort] });
    const dead = render(EnemyHpHud, { enemies: [boss, { ...escort, hp: 0 }] });
    const debuff = (id) => ({ id, remaining: 2, duration: 4, sourceName: 'x' });
    const none = render(HeroVitalBars);
    const three = render(HeroVitalBars, { warCryRemaining: 5, heroDebuffs: [debuff('weaken'), debuff('silence')] });
    const four = render(HeroVitalBars, { warCryRemaining: 5, heroDebuffs: ['weaken', 'silence', 'armor_break'].map(debuff) });
    const lost = render(HeroVitalBars, { warCryRemaining: 5, combatPhase: 'defeated' });
    const traitCount = alive.split('岩甲').length - 1;
    return (traitCount === 1 && alive.includes('護衛 1/1') && !dead.includes('護衛 0/') && none.includes('hero-status-row') &&
      three.includes('戰吼 5.0s') && three.includes('沉默') && !four.includes('戰吼') && !four.includes('沉默 ') && !lost.includes('warcry-badge') &&
      /\.hero-status-row \{[^}]*height: \d+px;/.test(source('modules/health/health.css'))) ||
      [traitCount, alive.includes('護衛 1/1'), dead.includes('護衛 0/'), none.includes('hero-status-row'), three.includes('戰吼 5.0s'), four.includes('戰吼')].join();
  });

  await check('The bag keeps its place: undo and notices float on its bottom edge, comparing replaces the worn gear on wide screens', () => {
    const panel = source('modules/equipment/EquipmentPanel.tsx');
    const css = source('modules/equipment/equipment.css');
    const touch = source('shared/styles/touchTarget.css');
    const rightCol = panel.slice(panel.indexOf('equip-right-col'), panel.indexOf('<EquipmentCompareBar'));
    const log = source('modules/combat/combat.css').match(/bottom: calc\(var\(--dock-height/g)?.length;
    return (rightCol.includes('<SalvageUndoBar />') && rightCol.includes('equip-dismantle-toast') &&
      /\.equip-right-col \.salvage-undo-bar \{\s+position: absolute;/.test(touch) && /has-undo \.equip-inv-grid \{\s+padding-bottom/.test(touch) &&
      /min-width: 641px\)[\s\S]+has-selection \.equip-left-col \{ display: none; \}/.test(css) && log === 2) || [rightCol.length, log].join();
  });
}
