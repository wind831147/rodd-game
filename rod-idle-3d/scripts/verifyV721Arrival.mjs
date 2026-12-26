import { skillKit } from './skillKit.mjs';
import * as React from 'react';
import { createElement } from 'react';
import { createRandom } from './verifyV717.mjs';
import { renderToStaticMarkup } from 'react-dom/server';

/** V7.21: choosing a stage by hand gives nothing that staying would not give */
export async function runV721ArrivalChecks({ check, load, ALL, splitHero, g, useGameStore, loadAs }) {
  const { StagePicker } = await load('combat/StagePicker.tsx');
  const { NextBossCard } = await load('hero/NextBossCard.tsx');
  const { createTraitSkillSet } = await load('skills/skillSets.ts');
  const { createEquipmentItem } = await load('equipment/equipmentData.ts');

  const show = (component, props) => {
    Object.assign(useGameStore.getInitialState(), g());
    return renderToStaticMarkup(createElement(component, props));
  };
  const start = (stage, max, phase, isFarming, extra = {}) => {
    splitHero(stage, { maxStageReached: max, combatPhase: phase, phaseTimer: phase === 'fighting' ? 0 : 0.3, isFarmingFallback: isFarming, warCryRemaining: 6, bulwarkRemaining: 4, killsInStage: 0, learnedSkills: ALL, ...extra });
    useGameStore.setState((s) => ({ party: [{ ...s.party[0], hp: phase === 'defeated' ? 0 : g().getHeroStats().maxHp * 0.4 }] }));
  };
  const ways = {
    picker: (stage) => g().selectFarmMapStage(stage),
    red: () => g().retryBoss(),
    again: () => g().retryCurrentStage(),
  };
  const data = () => JSON.stringify(g());

  /** Runs a component without a browser, but with its effects, which server rendering leaves out */
  const mount = (component) => {
    const internals = React.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;
    const cells = [];
    const render = () => {
      let i = 0;
      const effects = [];
      const cell = (init) => { const at = i; i += 1; if (!(at in cells)) cells[at] = init(); return at; };
      const before = internals.H;
      internals.H = {
        useState: (init) => {
          const at = cell(() => (typeof init === 'function' ? init() : init));
          return [cells[at], (next) => { cells[at] = typeof next === 'function' ? next(cells[at]) : next; }];
        },
        useRef: (init) => cells[cell(() => ({ current: init }))],
        useCallback: (fn) => fn,
        useMemo: (fn) => fn(),
        useDebugValue: () => {},
        useSyncExternalStore: (_, getSnapshot) => getSnapshot(),
        useEffect: (fn) => effects.push(fn),
        useLayoutEffect: (fn) => effects.push(fn),
      };
      try { return { tree: component({}), effects }; } finally { internals.H = before; }
    };
    return { render, cells };
  };

  await check('Choosing the stage you are in changes nothing, by every button; only a farm flag that does not fit is put right', () => {
    const errors = [];
    for (const phase of ['fighting', 'respawning']) for (const [stage, max, isFarming] of [[30, 30, false], [29, 29, false], [25, 30, true], [20, 30, true]]) {
      for (const [name, go] of Object.entries(ways)) {
        // The red button leads to the furthest stage, so it only stays when the hero is there
        if (name === 'red' && stage !== max) continue;
        start(stage, max, phase, isFarming);
        const before = data();
        go(stage);
        if (data() !== before) errors.push(`${name} #${stage} of ${max} ${phase}`);
      }
    }
    // Just reloaded on a stage that was cleared before: farming it must not walk on. And the other way round
    for (const [stage, max, was, want, names] of [[25, 30, false, true, ['picker', 'again']], [20, 30, false, true, ['picker']], [30, 30, true, false, ['picker', 'red', 'again']]]) for (const name of names) {
      start(stage, max, 'fighting', was);
      const { isFarmingFallback: _, ...before } = g();
      ways[name](stage);
      const { isFarmingFallback, ...after } = g();
      if (isFarmingFallback !== want || JSON.stringify(before) !== JSON.stringify(after)) errors.push(`flag by ${name} #${stage}: ${isFarmingFallback}`);
    }
    return errors.length === 0 || errors.join('; ');
  });

  await check('A living hero who changes stage waits, and keeps the HP share except at the furthest stage; a fallen one starts at once, healed', () => {
    const errors = [];
    const expect = (name, wait, hpShare) => {
      const s = g();
      const share = s.party[0].hp / s.getHeroStats().maxHp;
      const isWaiting = wait > 0
        ? s.combatPhase === 'respawning' && Math.abs(s.phaseTimer - wait) < 1e-9 && s.pendingEnemies === s.enemies && s.phaseDuration === wait
        : s.combatPhase === 'fighting' && s.phaseTimer === 0 && s.pendingEnemies === null;
      if (!isWaiting || Math.abs(share - hpShare) > 0.01) errors.push(`${name}: ${s.combatPhase} ${s.phaseTimer.toFixed(2)} s, HP ${share.toFixed(2)}`);
      for (let i = 0; i < 60 && g().combatPhase !== 'fighting'; i += 1) g().stepSimulation(0.05);
      if (g().combatPhase !== 'fighting' || g().enemies.some((e) => e.hp !== e.maxHp)) errors.push(`${name}: no fight afterwards`);
    };
    for (const [from, isFarming] of [[29, false], [27, true], [30, true]]) {
      const max = isFarming ? 35 : 29;
      for (const [to, wait, hp] of [[28, 0.55, 0.4], [20, 0.55, 0.4], [max, 1.5, 1]]) {
        if (to === from) continue;
        start(from, max, 'fighting', isFarming); g().selectFarmMapStage(to); expect(`#${from} to #${to}`, wait, hp);
        start(from, max, 'respawning', isFarming, {}); g().selectFarmMapStage(to); expect(`#${from} between waves to #${to}`, wait, hp);
        start(from, max, 'defeated', isFarming); g().selectFarmMapStage(to); expect(`#${from} fallen to #${to}`, 0, 1);
      }
    }
    start(28, 30, 'fighting', true); g().retryBoss(); expect('red button to the Boss', 0.55, 1);
    start(28, 29, 'fighting', true); g().retryBoss(); expect('red button to a normal stage', 1.5, 1);
    // The rest of a longer walk is not skipped
    start(29, 30, 'walking', false, { pendingStage: 30, phaseTimer: 1.4 });
    useGameStore.setState({ phaseTimer: 1.4 }); g().selectFarmMapStage(28); expect('walking away', 1.4, 0.4);
    // On the way out the stage being left is no longer "this stage": choosing it turns the hero back
    start(29, 30, 'walking', false, { pendingStage: 30 });
    useGameStore.setState({ phaseTimer: 1.4 }); g().selectFarmMapStage(29); expect('turning back', 1.4, 0.4);
    if (g().stage !== 29 || g().pendingStage !== null) errors.push(`turning back: at #${g().stage}`);
    start(28, 30, 'defeated', true); g().retryCurrentStage(); expect('again', 0, 1);
    start(28, 30, 'defeated', true); g().retreatToSafeFarm(); expect('retreat', 0, 1);
    return errors.length === 0 || errors.join('; ');
  });

  await check('Full HP at the furthest stage is lent: turning back without a win gives no more HP than before, whatever is done in between', async () => {
    const errors = [];
    const ratio = () => g().party[0].hp / g().getHeroStats().maxHp;
    const run = (seconds) => { for (let t = 0; t < seconds; t += 0.05) g().stepSimulation(0.05); };
    const reload = {
      import: () => { if (!g().importSaveCode(g().exportSaveCode())) throw new Error('import'); },
      // Exactly what the browser stores, through the real start of the page
      reload: () => {
        const stored = JSON.parse(JSON.stringify(useGameStore.persist.getOptions().partialize(g())));
        // A new page knows nothing that was not stored
        useGameStore.setState({ hpBeforeAttempt: null });
        return loadAs.start(stored);
      },
    };
    for (const [base, max] of [[20, 29], [20, 30], [28, 29], [25, 30]]) for (const stay of [0, 1, 2.5]) for (const between of ['nothing', 'import', 'reload']) {
      const name = `#${base} over #${max} ${stay} s, ${between}`;
      start(base, max, 'fighting', true);
      for (const go of [() => g().retryBoss(), () => g().selectFarmMapStage(max)]) {
        const before = ratio();
        go();
        if (Math.abs(ratio() - 1) > 1e-6) errors.push(`${name}: starts the attempt with ${ratio().toFixed(2)}`);
        // Nobody wins or falls here, and the skills stay out of it
        useGameStore.setState({ autoCastSkills: false, heroAttackAcc: -1e9 });
        run(stay);
        if (between !== 'nothing') await reload[between]();
        useGameStore.setState({ showTitleScreen: false, heroAttackAcc: -1e9 });
        if (g().stage !== max || g().combatPhase === 'defeated') errors.push(`${name}: at #${g().stage} ${g().combatPhase}`);
        g().selectFarmMapStage(base);
        if (ratio() > before + 0.001 || ratio() < Math.min(before, 0.2)) errors.push(`${name}: ${before.toFixed(2)} became ${ratio().toFixed(2)}`);
        if (g().hpBeforeAttempt !== null) errors.push(`${name}: memory left`);
      }
    }
    // Lost HP counts as well: less than before stays less
    start(20, 29, 'fighting', true); g().retryBoss();
    useGameStore.setState((s) => ({ party: [{ ...s.party[0], hp: g().getHeroStats().maxHp * 0.1 }] }));
    g().selectFarmMapStage(20);
    if (Math.abs(ratio() - 0.1) > 0.001) errors.push(`hurt at the furthest: ${ratio().toFixed(2)}`);
    return errors.length === 0 || errors.slice(0, 4).join('; ');
  });

  await check('The HP memory ends with a win, a defeat and a new game; old and damaged saves have none', async () => {
    const errors = [];
    const expect = (name, want) => { if (g().hpBeforeAttempt !== want) errors.push(`${name}: ${g().hpBeforeAttempt}`); };
    const attempt = () => { start(25, 29, 'fighting', true); g().retryBoss(); for (let i = 0; i < 40; i += 1) g().stepSimulation(0.05); };
    attempt();
    if (Math.abs(g().hpBeforeAttempt - 0.4) > 0.001) errors.push(`not remembered: ${g().hpBeforeAttempt}`);
    const code = JSON.parse(decodeURIComponent(escape(atob(g().exportSaveCode()))));
    const weaken = () => useGameStore.setState((s) => ({ enemies: s.enemies.map((e) => ({ ...e, hp: Math.min(e.hp, 1) })), heroAttackAcc: 99, party: [{ ...s.party[0], hp: g().getHeroStats().maxHp }] }));
    // Clearing one wave is not a win yet
    const waves = g().wavesInStage;
    for (let i = 0; i < 800 && g().pendingStage === null; i += 1) {
      if (g().killsInStage > 0 && g().killsInStage < waves && g().hpBeforeAttempt === null) { errors.push('gone after one wave'); break; }
      weaken(); g().stepSimulation(0.05);
    }
    if (g().pendingStage !== 30) errors.push(`no win: ${g().stage}`);
    expect('win', null);
    attempt();
    useGameStore.setState((s) => ({ autoCastSkills: false, heroAttackAcc: -1e9, party: [{ ...s.party[0], hp: 0.001 }], enemies: s.enemies.map((e) => ({ ...e, attackAcc: 99 })) }));
    for (let i = 0; i < 40 && g().combatPhase !== 'defeated'; i += 1) { useGameStore.setState((s) => ({ party: [{ ...s.party[0], hp: Math.min(s.party[0].hp, 0.001) }] })); g().stepSimulation(0.05); }
    if (g().combatPhase !== 'defeated') errors.push('no defeat');
    expect('defeat', null);
    attempt(); g().resetNewGame(); expect('new game', null);
    attempt(); g().debugJumpStage(28); expect('preview jump', null);
    const encode = (o) => btoa(unescape(encodeURIComponent(JSON.stringify(o))));
    for (const [name, change, want] of [['as saved', {}, code.hpBeforeAttempt], ['old save', { hpBeforeAttempt: undefined }, null], ['text', { hpBeforeAttempt: '0.4' }, null], ['negative', { hpBeforeAttempt: -1 }, null], ['zero', { hpBeforeAttempt: 0 }, null], ['above one', { hpBeforeAttempt: 7 }, null], ['object', { hpBeforeAttempt: {} }, null], ['lower stage', { stage: 25 }, null], ['no furthest stage', { maxStageReached: undefined }, code.hpBeforeAttempt], ['fallen', { party: [{ ...code.party[0], hp: 0 }] }, null]]) {
      g().importSaveCode(encode({ ...code, ...change })); expect(`import ${name}`, want);
      await loadAs.reload({ ...code, lastSavedAt: Date.now(), ...change }); expect(`reload ${name}`, want);
    }
    return errors.length === 0 || errors.join('; ');
  });

  await check('The picker is off for the stage you are in, and says that HP is kept only where it is', () => {
    const errors = [];
    const note = '換關會保留目前血量';
    const see = (name, picked, wants, isOff) => {
      const markup = show(StagePicker, { initialStage: picked, onClose: () => {} });
      const button = markup.slice(markup.lastIndexOf('<button'));
      const text = markup.replace(/<[^>]+>/g, '');
      if (!button.includes(wants) || button.includes('disabled') !== isOff) errors.push(`${name}: ${button.replace(/<[^>]+>/g, '')} off ${button.includes('disabled')}`);
      const before = g().party[0].hp / g().getHeroStats().maxHp;
      g().selectFarmMapStage(picked);
      const isChanged = g().combatPhase === 'respawning' && Math.abs(g().party[0].hp / g().getHeroStats().maxHp - before) < 0.01;
      if (text.includes(note) !== (isChanged && !isOff)) errors.push(`${name}: note ${text.includes(note)}, kept ${isChanged}`);
    };
    start(25, 30, 'fighting', true); see('farming here', 25, '正在這一關', true);
    start(30, 30, 'fighting', false); see('at the Boss', 30, '正在這一關', true);
    start(25, 30, 'fighting', false); see('reloaded', 25, '前往 #25 農怪', false);
    start(25, 30, 'fighting', true); see('lower', 22, '前往 #22 農怪', false);
    start(25, 30, 'fighting', true); see('old Boss', 20, '重複打 #20 Boss', false);
    start(25, 30, 'fighting', true); see('furthest', 30, '挑戰 #30 Boss', false);
    start(25, 30, 'defeated', true); see('fallen', 25, '前往 #25 農怪', false);
    // Back from the furthest stage without a win: the note names the share that is really left
    start(25, 30, 'fighting', true); g().retryBoss();
    const markup = show(StagePicker, { initialStage: 25, onClose: () => {} });
    g().selectFarmMapStage(25);
    const share = Math.round((g().party[0].hp / g().getHeroStats().maxHp) * 100);
    if (share !== 40 || !markup.includes('血量會回到挑戰前的 40%') || markup.includes(note)) errors.push(`turning back: ${share}%, ${markup.replace(/<[^>]+>/g, '')}`);
    // Only a Boss that is really left asks twice; putting the farm flag right after a reload does not
    for (const [picked, asks] of [[20, false], [19, true]]) {
      start(20, 30, 'fighting', false);
      Object.assign(useGameStore.getInitialState(), g());
      const page = mount(() => StagePicker({ initialStage: picked, onClose: () => {} }));
      const buttons = (node) => (Array.isArray(node) ? node.flatMap(buttons) : !node?.props ? [] : [...(node.props.className?.includes?.('stage-picker-go') ? [node] : []), ...buttons(node.props.children)]);
      const [go] = buttons(page.render().tree);
      go.props.onClick();
      if ((g().isFarmingFallback === false) !== asks) errors.push(`#20 to #${picked}: asks ${!asks}`);
    }
    return errors.length === 0 || errors.join('; ');
  });

  await check('No way of choosing stages again and again earns more than 103% of staying (10 min, 3 heroes), a detour over the furthest stage included', () => {
    const random = Math.random;
    const realNow = performance.now;
    let clock = performance.now();
    performance.now = () => clock;
    const tricks = {
      same: (st) => st - 1, neighbour: (st, at) => (at === st - 1 ? st - 2 : st - 1), furthest: (st) => st,
      furthestAndBack: (st, at) => (at === st ? st - 1 : st), oldBoss: (_, __, boss) => boss, oldBossAndBack: (_, at, boss) => (at === boss ? boss - 1 : boss),
    };
    /** Falls to the old Boss about once a minute, so free HP would be worth a lot (up to 188% before the fix) */
    const weakHero = [76, 66, 30, 28, 140];
    const play = (stage, seed, [level, each, shared, skillLevel, gearStage], base, trick, detour = null) => {
      Math.random = createRandom(seed);
      splitHero(stage, { ...skillKit({ level: skillLevel }), maxStageReached: stage, speed: 1, gold: 0, inventory: [], autoCastSkills: true });
      const build = { atkLevel: each, hpLevel: each, defLevel: each, free: 0 };
      const gear = (slot) => createEquipmentItem(gearStage, 'forest', slot, 'epic');
      useGameStore.setState((s) => ({
        equipped: { weapon: gear('weapon'), armor: gear('armor'), accessory: gear('accessory') },
        party: [{ ...s.party[0], level, upgrades: { ...build, critLevel: shared, aspdLevel: shared }, builds: { ...s.party[0].builds, mob: build, boss: build } }],
      }));
      const boss = Math.floor((stage - 1) / 10) * 10;
      g().selectFarmMapStage(base);
      useGameStore.setState((s) => ({ party: [{ ...s.party[0], hp: g().getHeroStats().maxHp }] }));
      let before = 'fighting';
      let backIn = null;
      for (let step = 0; step < 12000; step += 1) {
        clock += 50;
        g().stepSimulation(0.05);
        const s = g();
        if (backIn !== null) backIn -= 0.05;
        if (s.combatPhase === 'defeated') s.selectFarmMapStage(base);
        else if (backIn !== null && backIn < 1e-9) s.selectFarmMapStage(base);
        else if (s.pendingStage !== null) {
          // The furthest stage was won: the player goes back to it, as if it were still the furthest
          useGameStore.setState({ maxStageReached: stage });
          g().selectFarmMapStage(stage);
        } else if (trick && before === 'fighting' && s.combatPhase !== 'fighting') s.selectFarmMapStage(trick(stage, s.stage, boss));
        else if (detour !== null && backIn === null && before === 'fighting' && s.combatPhase === 'respawning' && s.party[0].hp < s.getHeroStats().maxHp * 0.6) {
          s.retryBoss();
          backIn = detour;
          if (detour === 0) g().selectFarmMapStage(base);
        }
        if (g().stage === base) backIn = null;
        before = g().combatPhase;
      }
      return g().gold;
    };
    try {
      const report = [];
      let isFair = true;
      for (const [stage, hero] of [[59, [40, 35, 14, 13, 49]], [149, [84, 80, 30, 28, 146]]]) {
        const boss = Math.floor((stage - 1) / 10) * 10;
        const sum = (base, trick) => [11, 12].reduce((total, seed) => total + play(stage, seed, hero, base, trick), 0);
        const [farm, bossFarm] = [sum(stage - 1, null), sum(boss, null)];
        for (const [name, trick] of Object.entries(tricks)) {
          const isBossTrick = name.startsWith('oldBoss');
          const share = sum(isBossTrick ? boss : name.startsWith('furthest') ? stage : stage - 1, trick) / (isBossTrick ? bossFarm : farm);
          if (!(share <= 1.03)) isFair = false;
          report.push(`S${stage} ${name} ${Math.round(share * 100)}%`);
        }
      }
      // Over the furthest stage and back after so many seconds, whenever a wave left less than 60% HP
      for (const [base, name] of [[140, 'old Boss'], [148, 'farm']]) {
        const sum = (detour) => [11, 12, 13, 14].reduce((total, seed) => total + play(149, seed, weakHero, base, null, detour), 0);
        const stay = sum(null);
        for (const detour of [0, 1, 2.5]) {
          const share = sum(detour) / stay;
          if (!(share <= 1.03)) isFair = false;
          report.push(`S149 ${name} over the furthest ${detour} s ${Math.round(share * 100)}%`);
        }
      }
      if (isFair) console.log(`  ${report.join('; ')}`);
      return isFair || report.join('; ');
    } finally {
      Math.random = random;
      performance.now = realNow;
    }
  });

  await check('Opening the Boss card scrolls to it once and presses nothing: the button stays unarmed and the gold stays', () => {
    const realWindow = globalThis.window;
    const timers = { setTimeout: () => 0, clearTimeout: () => {} };
    start(30, 30, 'defeated', false, { gold: 1e6 });
    const uneven = { atkLevel: 5, hpLevel: 28, defLevel: 5, free: 0 };
    useGameStore.setState((s) => ({ party: [{ ...s.party[0], builds: { ...s.party[0].builds, boss: uneven, freeResetUsed: true } }] }));
    g().openBossCard('open');
    const page = mount(NextBossCard);
    const builds = JSON.stringify(g().party[0].builds);
    let scrolls = 0;
    page.render();
    page.cells.filter((c) => c && typeof c === 'object' && 'current' in c && c.current === null).forEach((ref) => { ref.current = { scrollIntoView: () => { scrolls += 1; } }; });
    try {
      globalThis.window = new Proxy(realWindow, { get: (target, key) => timers[key] ?? target[key] });
      for (let i = 0; i < 3; i += 1) page.render().effects.forEach((run) => run());
    } finally {
      globalThis.window = realWindow;
    }
    const text = renderToStaticMarkup(page.render().tree).replace(/<[^>]+>/g, '');
    const isUnarmed = text.includes('依裂傷重配（💰') && !text.includes('再按一次');
    const isUntouched = g().gold === 1e6 && JSON.stringify(g().party[0].builds) === builds && g().bossCardRequest === null;
    return (isUnarmed && isUntouched && scrolls === 1) || `${isUnarmed} ${isUntouched} scrolls ${scrolls} ${g().bossCardRequest} ${text}`;
  });

  await check('In a live Boss fight the cooldown note needs a skill change: fitting skills with a wrong build show none', () => {
    const uneven = { atkLevel: 5, hpLevel: 28, defLevel: 5, free: 0 };
    const text = (isFitting) => {
      start(30, 30, 'fighting', false, { gold: 1e6 });
      const fit = createTraitSkillSet('flurry', 40);
      const boss = isFitting ? fit : { ...fit, slots: ['sunder_thrust', null, null] };
      useGameStore.setState((s) => ({ skillSets: { ...s.skillSets, boss }, party: [{ ...s.party[0], builds: { ...s.party[0].builds, boss: uneven, freeResetUsed: true } }] }));
      return show(NextBossCard).replace(/<[^>]+>/g, '');
    };
    const [fitting, swapping] = [text(true), text(false)];
    const note = '要等完整冷卻才能放';
    return (!fitting.includes(note) && fitting.includes('配好後') && swapping.includes(note)) || `${fitting} / ${swapping}`;
  });
}
