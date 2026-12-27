import * as React from 'react';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createRandom } from './verifyV717.mjs';

/** V7.22: a hero who falls goes on farming by itself */
export async function runV722Checks({ check, load, ALL, splitHero, storage, g, useGameStore, loadAs }) {
  const rule = await load('combat/retreatRule.ts');
  const { DefeatOverlay, CompactBattleLog } = await load('combat/BattleLogAndDefeat.tsx');
  const { AttemptCountdown } = await load('combat/AutoRetreatViews.tsx');
  const { TopBar } = await load('world/WorldTopHud.tsx');
  const { TabDrawer } = await load('../shared/ui/AppShellHud.tsx');
  const { SKILLS } = await load('skills/skillsData.ts');
  const { CAMPAIGN_MAX_STAGE, getStageTier } = await load('world/worldData.ts');
  const { isEliteStage } = await load('enemies/enemyTraits.ts');

  let clock = 0;
  /** Runs a check on its own clock: simulation steps and real time can part, as they do in a hidden tab */
  const timed = (name, fn) => check(name, async () => {
    const realNow = performance.now;
    clock = realNow.call(performance);
    performance.now = () => clock;
    try { return await fn(); } finally { performance.now = realNow; }
  });
  const step = (seconds = 0.05) => { clock += seconds * 1000; g().stepSimulation(seconds); };
  const run = (seconds) => { for (let i = 0; i < Math.round(seconds / 0.05); i += 1) step(); };
  const ratio = () => g().party[0].hp / g().getHeroStats().maxHp;
  const memory = (falls = 0, wins = 0, homeStage = null) => ({ falls, wins, homeStage });

  const put = (stage, max, isFarming, extra = {}) => splitHero(stage, {
    maxStageReached: max, isFarmingFallback: isFarming, learnedSkills: ALL, showTitleScreen: false, showSaveModal: false, showVictoryModal: false,
    offlineSummary: null, activeTab: null, speed: 1, killsInStage: 0, hitStopRemaining: 0, warCryRemaining: 0, bulwarkRemaining: 0,
    autoRetreatAt: null, retreatMemory: memory(), retreatNote: null, defeatReport: null, hpBeforeAttempt: null, ...extra,
  });
  /** The enemies really finish him off, through the normal steps */
  const fall = () => {
    for (let i = 0; i < 400 && g().combatPhase !== 'defeated'; i += 1) {
      useGameStore.setState((s) => ({
        heroAttackAcc: -1e9, autoCastSkills: false, bulwarkRemaining: 0, party: [{ ...s.party[0], hp: Math.min(s.party[0].hp, 0.001) }],
        enemies: s.enemies.map((e) => ({ ...e, atk: 1e6, attackAcc: 99 })),
      }));
      step();
    }
    if (g().combatPhase !== 'defeated') throw new Error(`no defeat at #${g().stage}`);
  };
  const show = (component, props = {}) => {
    Object.assign(useGameStore.getInitialState(), g());
    return renderToStaticMarkup(createElement(component, props)).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  };

  await check('The rule: 2, 4, 4... stages down (capped at 4), never a Boss, an elite or below 1; a stage held for 40 waves is kept', () => {
    const errors = [];
    const from = (stage, retreatMemory = memory(), isFarmingFallback = true, max = 150) => rule.getRetreat({ stage, maxStageReached: max, isFarmingFallback, retreatMemory, retreatNote: null });
    const path = (stage) => {
      let at = { stage, retreatMemory: memory() };
      const list = [];
      for (let i = 0; i < 8; i += 1) { at = from(at.stage, at.retreatMemory); list.push(at.stage); }
      return list.join();
    };
    // 145 and 135 are elites, 130 is a Boss
    if (path(147) !== '144,139,134,129,124,119,114,109') errors.push(path(147));
    if (path(98) !== '96,92,88,84,79,74,69,64') errors.push(path(98));
    for (let stage = 1; stage <= 160; stage += 1) for (const falls of [0, 1, 2, 5]) for (const isFarming of [true, false]) {
      const { stage: to, isFarmingFallback } = from(stage, memory(falls), isFarming, 160);
      const isLower = to < stage || stage === 1;
      if (to < 1 || !isLower || getStageTier(to) !== 'normal' || isEliteStage(to) || isFarmingFallback !== to < 160) errors.push(`#${stage} falls ${falls}: #${to}`);
    }
    const held = from(133, memory(3, 40));
    if (held.stage !== 133 || JSON.stringify(held.retreatMemory) !== JSON.stringify(memory())) errors.push(`held ${JSON.stringify(held)}`);
    const almost = from(133, memory(1, 39));
    if (almost.stage !== 129 || almost.retreatMemory.falls !== 2) errors.push(`almost ${JSON.stringify(almost)}`);
    if (from(120, memory(0, 999)).stage !== 118) errors.push('a Boss is never kept');
    // A lost attempt leads home, or one lower; at stage 1 of a new game it stays an attempt
    if (from(148, memory(0, 0, 133), false, 148).stage !== 133 || from(148, memory(), false, 148).stage !== 147) errors.push('home');
    const first = from(1, memory(), false, 1);
    if (first.stage !== 1 || first.isFarmingFallback) errors.push(`stage 1 ${JSON.stringify(first)}`);
    return errors.length === 0 || errors.slice(0, 5).join('; ');
  });

  await timed('Falling while farming: 3 real seconds at every speed, then lower, healed and still farming, also behind an open panel and at an old Boss', () => {
    const errors = [];
    for (const speed of [1, 2, 3]) for (const [stage, want, tab] of [[47, 44, null], [47, 44, 'hero'], [20, 18, null], [1, 1, null]]) {
      const name = `#${stage} ${speed}x ${tab}`;
      put(stage, 50, true, { speed, activeTab: tab });
      const gold = g().gold;
      fall();
      const report = g().defeatReport;
      const text = show(DefeatOverlay);
      if (!text.includes('3 秒後') || !text.includes(`第 ${want} 關`) || text.includes('DEFEATED') || text.includes('再戰')) errors.push(`${name}: ${text.slice(0, 60)}`);
      run(2.9);
      if (g().combatPhase !== 'defeated' || g().stage !== stage || g().party[0].hp !== 0 || g().defeatReport !== report) errors.push(`${name}: left early`);
      run(0.15);
      const s = g();
      if (s.combatPhase !== 'fighting' || s.stage !== want || !s.isFarmingFallback || Math.abs(ratio() - 1) > 1e-6 || s.activeTab !== tab || s.maxStageReached !== 50 || s.autoRetreatAt !== null) errors.push(`${name}: #${s.stage} ${s.combatPhase} ${ratio()}`);
      if (s.gold !== gold || !s.logs[0].message.includes(`第 ${want} 關`) || !s.logs[0].message.includes(`第 ${stage} 關`)) errors.push(`${name}: ${s.logs[0].message}`);
    }
    // Twice more: steps cap at 4, and the note sums up all of it
    put(47, 50, true);
    for (const want of [44, 39, 34]) { fall(); run(3.1); if (g().stage !== want) errors.push(`#${g().stage} instead of #${want}`); }
    const text = show(CompactBattleLog);
    if (!text.includes('在第 47 關農怪時倒下（共 3 次），已自動退到第 34 關') || !text.includes('紅色「挑戰」')) errors.push(text.slice(0, 120));
    return errors.length === 0 || errors.join('; ');
  });

  await timed('Losing at the furthest stage: the defeat screen stays 15 real seconds, then one lower, or back to the stage farmed before', () => {
    const errors = [];
    for (const speed of [1, 3]) for (const [max, home, want] of [[50, null, 49], [48, null, 47], [46, null, 44], [50, 42, 42]]) {
      const name = `#${max} home ${home} ${speed}x`;
      if (home) { put(home, max, true, { speed }); g().retryBoss(); } else put(max, max, false, { speed });
      fall();
      const text = show(DefeatOverlay);
      if (!/1[45] 秒後自動/.test(text) || !text.includes(`第 ${want} 關`) || !text.includes('下一步可以做') || !text.includes('再戰') || !text.includes(`前往 #${max - 1} 農怪`)) errors.push(`${name}: ${text.slice(0, 90)}`);
      run(14.8);
      if (g().combatPhase !== 'defeated' || g().stage !== max) errors.push(`${name}: left early`);
      run(0.4);
      const s = g();
      if (s.combatPhase !== 'fighting' || s.stage !== want || !s.isFarmingFallback || Math.abs(ratio() - 1) > 1e-6 || s.maxStageReached !== max) errors.push(`${name}: #${s.stage} ${s.combatPhase}`);
      const note = show(CompactBattleLog);
      if (!note.includes(`挑戰第 ${max} 關失敗，已自動改去第 ${want} 關農怪`)) errors.push(`${name}: ${note.slice(0, 80)}`);
    }
    // Stage 1 of a new game: nothing lower, so he tries again and may still move on
    put(1, 1, false); fall(); run(15.2);
    if (g().stage !== 1 || g().isFarmingFallback || g().combatPhase !== 'fighting') errors.push(`stage 1: ${g().combatPhase} ${g().isFarmingFallback}`);
    return errors.length === 0 || errors.join('; ');
  });

  await timed('Any tap, key, wheel, bare click or open panel stops the countdown for that defeat only, but not in the first half second; farming never waits for anybody', () => {
    const errors = [];
    const listeners = new Map();
    const realWindow = globalThis.window;
    const fakes = { addEventListener: (type, fn) => listeners.set(type, fn), removeEventListener: (type) => listeners.delete(type), setInterval: () => 0, clearInterval: () => {} };
    const internals = React.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;
    /** One render by hand: its elements and its effects, which server rendering leaves out */
    const render = (component) => {
      const effects = [];
      const before = internals.H;
      internals.H = {
        useState: (init) => [typeof init === 'function' ? init() : init, () => {}], useRef: (init) => ({ current: init }), useCallback: (fn) => fn, useMemo: (fn) => fn(),
        useDebugValue: () => {}, useSyncExternalStore: (_, getSnapshot) => getSnapshot(), useEffect: (fn) => effects.push(fn),
      };
      try { return { element: component({}), effects }; } finally { internals.H = before; }
    };
    const mount = (component) => render(component).effects.map((fn) => fn()).filter(Boolean);
    const findButton = (node, isIt) => (Array.isArray(node)
      ? node.reduce((found, child) => found ?? findButton(child, isIt), undefined)
      : node?.props && (isIt(node.props) ? node.props : findButton(node.props.children, isIt)));
    try {
      globalThis.window = new Proxy(realWindow, { get: (target, key) => fakes[key] ?? target[key] });
      for (const type of ['pointerdown', 'keydown', 'wheel', 'click']) {
        put(30, 30, false); fall(); run(5);
        const cleanups = mount(AttemptCountdown);
        if (!listeners.has(type)) { errors.push(`${type}: no listener`); continue; }
        listeners.get(type)({ type });
        cleanups.forEach((fn) => fn());
        if (g().autoRetreatAt !== null || listeners.size > 0) errors.push(`${type}: not stopped, ${listeners.size} left`);
        run(60); clock += 3_600_000; step();
        if (g().combatPhase !== 'defeated' || g().stage !== 30 || !show(DefeatOverlay).includes('不會自動離開')) errors.push(`${type}: moved to #${g().stage}`);
        mount(AttemptCountdown);
        if (listeners.size > 0) errors.push(`${type}: still listening after the stop`);
      }
      // [seconds after the fall, event, does it stop?]. The end of a press that began too early is still that press
      for (const [name, events] of Object.entries({
        'early tap': [[0.05, 'pointerdown', false], [0.15, 'click', false], [0.45, 'keydown', false], [0.45, 'wheel', false], [0.55, 'pointerdown', true]],
        'slow early tap': [[0.45, 'pointerdown', false], [0.6, 'click', false], [1.05, 'click', true]],
        'early tap, then a bare click': [[0.2, 'pointerdown', false], [0.3, 'click', false], [0.6, 'click', true]],
        'held key': [[0.4, 'keydown', false], [0.9, 'keydown', false, { repeat: true }], [3, 'keydown', false, { repeat: true }], [3.1, 'keydown', true]],
      })) {
        put(30, 30, false); fall();
        const fellAt = clock;
        const cleanups = mount(AttemptCountdown);
        for (const [at, type, isStop, extra] of events) {
          clock = fellAt + at * 1000;
          listeners.get(type)({ type, ...extra });
          if ((g().autoRetreatAt === null) !== isStop) errors.push(`${name}: ${type} at ${at} s`);
        }
        cleanups.forEach((fn) => fn());
      }
      // Buttons and panels work from the start, and a panel or the save window stops it even then
      for (const [name, press] of Object.entries({
        panel: () => { g().setTab('hero'); step(); g().setTab(null); }, 'save window': () => { g().openSaveModal(); g().closeSaveModal(); },
        'stage picker': () => findButton(render(DefeatOverlay).element, (p) => p.className === 'defeat-btn-map').onClick(), 'system menu': () => findButton(render(TopBar).element, (p) => p['aria-label'] === '展開功能選單').onClick(),
      })) {
        put(30, 30, false); fall(); press(); run(16);
        if (g().combatPhase !== 'defeated') errors.push(`${name} opened at once: moved to #${g().stage}`);
      }
      put(30, 30, false); fall(); g().retryCurrentStage();
      if (g().combatPhase !== 'fighting' || g().stage !== 30) errors.push('retry at once');
    } finally {
      globalThis.window = realWindow;
    }
    put(30, 30, false); fall(); run(5); g().setTab('hero'); step(); g().setTab(null); run(30);
    if (g().combatPhase !== 'defeated') errors.push('panel opened later');
    put(30, 30, false, { activeTab: 'items' }); fall(); g().setTab(null); run(30);
    if (g().combatPhase !== 'defeated') errors.push('panel open at the defeat');
    // The buttons still work, and the next defeat counts down again
    g().retryCurrentStage(); fall(); run(15.2);
    if (g().stage !== 29) errors.push(`second defeat: #${g().stage}`);
    put(27, 30, true); fall(); g().cancelAutoRetreat(); run(3.1);
    if (g().combatPhase !== 'fighting' || g().stage !== 24) errors.push('farming was stopped');
    return errors.length === 0 || errors.join('; ');
  });

  await timed('A hidden tab stops every step: a time that ran out meanwhile is acted on once after coming back, offline window first', () => {
    const errors = [];
    for (const [stage, max, isFarming, want] of [[27, 30, true, 24], [30, 30, false, 29]]) for (const away of [20, 59, 7200]) {
      const name = `#${stage} away ${away} s`;
      put(stage, max, isFarming); fall(); run(1);
      const logs = g().logs.length;
      clock += away * 1000;
      // The listeners on the page must not win against a time that is up
      g().cancelAutoRetreat();
      if (away >= 60) {
        useGameStore.setState({ lastSavedAt: Date.now() - away * 1000 });
        g().checkOfflineProgress();
        if (!g().offlineSummary) errors.push(`${name}: no offline income`);
        run(2);
        if (g().combatPhase !== 'defeated') errors.push(`${name}: moved behind the window`);
        g().claimOfflineSummary();
        if (g().party[0].hp !== 0) errors.push(`${name}: alive on the defeat screen`);
      }
      const before = g().logs.length;
      step(away);
      if (g().stage !== want || g().combatPhase !== 'fighting' || Math.abs(ratio() - 1) > 1e-6 || g().retreatNote.falls !== 1 || g().logs.length !== before + 1 || before - logs > 1) errors.push(`${name}: #${g().stage} ${g().combatPhase}`);
      run(1);
      if (g().stage !== want || g().retreatNote.falls !== 1) errors.push(`${name}: moved twice`);
    }
    return errors.length === 0 || errors.join('; ');
  });

  const saveNow = () => JSON.parse(JSON.stringify(useGameStore.persist.getOptions().partialize(g())));
  const ways = {
    // A new page knows nothing that was not stored
    page: async () => {
      const saved = saveNow();
      useGameStore.setState({ retreatMemory: memory(9, 9, 9), retreatNote: { from: 9, to: 9, falls: 9, isAttempt: true }, isFarmingFallback: !saved.isFarmingFallback, autoRetreatAt: 1 });
      await loadAs.start(saved);
    },
    code: () => { const code = g().exportSaveCode(); g().resetNewGame(); if (!g().importSaveCode(code)) throw new Error('import'); },
    backup: () => { storage.delete('rod-idle-3d-save-v2-backup'); g().resetNewGame(); if (!g().restoreBackup(JSON.parse(storage.get('rod-idle-3d-save-v2-backup'))[0].savedAt)) throw new Error('restore'); },
  };
  const read = () => {
    const s = g();
    return JSON.stringify([s.stage, s.maxStageReached, s.isFarmingFallback, s.retreatMemory, s.retreatNote, s.combatPhase, s.killsInStage, s.hpBeforeAttempt, s.gold, +ratio().toFixed(6), Object.values(s.skills).map((x) => x.cooldownRemaining), s.equippedSkillSlots, s.party[0].upgrades]);
  };

  await timed('A save made at any moment of a defeat loads as if the hero had waited it out: same stage, skills and note, no second fall', async () => {
    const errors = [];
    const moments = {
      'farm notice': [47, 50, true, () => run(1)], 'farm, third fall': [47, 50, true, () => run(1), memory(2, 5)], 'farm, held stage': [47, 50, true, () => {}, memory(1, 40)],
      'old Boss': [20, 50, true, () => run(1)], countdown: [50, 50, false, () => run(7)], 'countdown with a home': [50, 50, false, () => run(7), memory(0, 0, 42)],
      'stage 1': [1, 1, false, () => run(3)], 'farming at stage 1': [1, 5, true, () => run(1)],
    };
    for (const how of Object.keys(ways)) for (const [name, [stage, max, isFarming, wait, retreatMemory = memory()]] of Object.entries(moments)) {
      const prepare = () => {
        put(stage, max, isFarming, { retreatMemory });
        useGameStore.setState((s) => ({ skills: Object.fromEntries(Object.entries(s.skills).map(([id, x]) => [id, { ...x, cooldownRemaining: 3 }])) }));
        fall(); wait();
      };
      prepare();
      while (g().combatPhase === 'defeated') step();
      // The first step after the retreat has not run yet, exactly like a page that has just loaded
      const want = read();
      for (const times of [1, 2]) {
        prepare();
        for (let i = 0; i < times; i += 1) await ways[how]();
        if (read() !== want) errors.push(`${name} by ${how} x${times}: ${read().slice(0, 150)} instead of ${want.slice(0, 150)}`);
        if (g().autoRetreatAt !== null) errors.push(`${name} by ${how}: countdown left`);
      }
      useGameStore.setState({ showTitleScreen: false, offlineSummary: null });
      run(1);
      if (g().combatPhase === 'defeated' || !(g().party[0].hp > 0)) errors.push(`${name} by ${how}: fell again`);
    }
    // Stopped by the player, then the page closed: nobody is reading any more
    put(50, 50, false); fall(); run(2); g().cancelAutoRetreat(); await ways.page();
    if (g().stage !== 49 || !g().isFarmingFallback) errors.push(`stopped countdown: #${g().stage}`);
    return errors.length === 0 || errors.slice(0, 4).join('; ');
  });

  const winWaves = (count) => {
    useGameStore.setState({ showTitleScreen: false, offlineSummary: null });
    for (let i = 0, won = 0; i < 4000 && won < count && g().pendingStage === null; i += 1) {
      useGameStore.setState((s) => ({ party: [{ ...s.party[0], hp: g().getHeroStats().maxHp }], enemies: s.enemies.map((e) => ({ ...e, hp: Math.min(e.hp, 1) })), heroAttackAcc: 99 }));
      const before = g().combatPhase;
      step();
      if (before === 'fighting' && g().combatPhase !== 'fighting') won += 1;
    }
  };

  await timed('A reload while farming keeps farming there; saves without the flag behave as in V7.21, damaged ones count as none', async () => {
    const errors = [];
    for (const how of Object.keys(ways)) {
      put(47, 50, true); fall(); run(3.1); winWaves(3);
      if (g().retreatMemory.wins !== 3) errors.push(`${how}: ${g().retreatMemory.wins} wins`);
      await ways[how]();
      winWaves(8);
      const s = g();
      if (s.stage !== 44 || !s.isFarmingFallback || s.pendingStage !== null || s.maxStageReached !== 50 || s.retreatMemory.wins !== 11 || s.retreatMemory.falls !== 1 || s.retreatNote?.to !== 44) errors.push(`${how}: #${s.stage} ${s.isFarmingFallback} ${JSON.stringify(s.retreatMemory)}`);
    }
    put(47, 50, true);
    const { isFarmingFallback: _, retreatMemory: __, retreatNote: ___, ...old } = saveNow();
    for (const how of ['start', 'import', 'reload']) {
      const isNone = () => g().isFarmingFallback === false && JSON.stringify(g().retreatMemory) === JSON.stringify(memory()) && g().retreatNote === null;
      await loadAs[how](old);
      if (g().stage !== 47 || !isNone()) errors.push(`old ${how}`);
      winWaves(3);
      if (g().pendingStage !== 48 && g().stage !== 48) errors.push(`old ${how}: does not move on`);
      // Fallen: the lost fight again, with ready skills at a Boss
      const cooling = Object.fromEntries(Object.entries(old.skills).map(([id, x]) => [id, { ...x, cooldownRemaining: 3 }]));
      await loadAs[how]({ ...old, stage: 50, killsInStage: 0, skills: cooling, party: [{ ...old.party[0], hp: 0 }] });
      if (g().stage !== 50 || !isNone() || Math.abs(ratio() - 1) > 1e-6 || Object.values(g().skills).some((x) => x.cooldownRemaining > 0)) errors.push(`old fallen ${how}: #${g().stage}`);
      for (const bad of [{ isFarmingFallback: 'yes', retreatMemory: 'x', retreatNote: 7 }, { isFarmingFallback: null, retreatMemory: { falls: -1, wins: 'a', homeStage: 57 }, retreatNote: { from: 0, to: 1, falls: 1 } }]) {
        await loadAs[how]({ ...old, ...bad });
        if (g().stage !== 47 || !isNone()) errors.push(`damaged ${how}: ${JSON.stringify([g().isFarmingFallback, g().retreatMemory, g().retreatNote])}`);
      }
      // 45 is an elite; steps of 2 ** 100 would end at stage 1 for good
      for (const [homeStage, want] of [[45, null], [40, null], [44, 44]]) {
        await loadAs[how]({ ...old, retreatMemory: { falls: 99, wins: 3, homeStage } });
        if (JSON.stringify(g().retreatMemory) !== JSON.stringify(memory(10, 3, want))) errors.push(`damaged ${how}: ${JSON.stringify(g().retreatMemory)}`);
      }
      await loadAs[how]({ ...old, stage: 50, isFarmingFallback: true });
      if (g().isFarmingFallback) errors.push(`${how}: farming the furthest stage would never open the next one`);
    }
    put(47, 50, true); fall();
    if ('autoRetreatAt' in saveNow() || g().exportSaveCode().includes(btoa('autoRetreatAt').slice(0, 12))) errors.push('countdown is saved');
    return errors.length === 0 || errors.slice(0, 4).join('; ');
  });

  await timed('Every way to create or replace a game leaves the right farm flag, memory, note and countdown', async () => {
    const errors = [];
    const none = memory();
    const kept = [true, memory(2, 5), { from: 47, to: 44, falls: 2, isAttempt: false }];
    const get = () => [g().isFarmingFallback, g().retreatMemory, g().retreatNote, g().autoRetreatAt];
    const [flag, saved, note] = kept;
    const farming = () => put(44, 50, flag, { retreatMemory: saved, retreatNote: note });
    /** The worst moment to replace a game: farming, and down with the time running */
    const fallen = () => { farming(); fall(); };
    const attempt = (home) => () => put(50, 50, false, { retreatMemory: memory(0, 0, home), retreatNote: note });
    const over = (run) => async () => {
      const code = g().exportSaveCode();
      const browser = saveNow();
      put(30, 30, false, { autoRetreatAt: 1, retreatMemory: memory(9, 9, 9) });
      await run(code, browser);
    };
    const old = ({ isFarmingFallback: _, retreatMemory: __, retreatNote: ___, ...rest }) => rest;
    const cleared = [false, none, null, null];
    const places = {
      'new game while farming': [farming, () => g().resetNewGame(), cleared], 'new game while down': [fallen, () => g().resetNewGame(), cleared], 'new game in an attempt': [attempt(42), () => g().resetNewGame(), cleared],
      'preview jump': [farming, () => g().debugJumpStage(48), cleared], 'preview jump while down': [fallen, () => g().debugJumpStage(48), cleared],
      import: [farming, over((code) => g().importSaveCode(code)), [...kept, null]], backup: [farming, ways.backup, [...kept, null]], page: [farming, ways.page, [...kept, null]],
      'old save, import': [farming, over((_, save) => loadAs.import(old(save))), cleared], 'old save, page': [farming, over((_, save) => loadAs.start(old(save))), cleared],
      'title and back': [farming, () => { g().returnToTitle(); g().startGameFromTitle(); }, [...kept, null]],
      'offline income': [farming, () => { useGameStore.setState({ lastSavedAt: Date.now() - 7.2e6 }); g().checkOfflineProgress(); g().claimOfflineSummary(); }, [...kept, null]],
      'red button': [farming, () => g().retryBoss(), [false, memory(0, 0, 44), null, null]], 'furthest stage picked': [farming, () => g().selectFarmMapStage(50), [false, memory(0, 0, 44), null, null]],
      'lower stage picked': [fallen, () => g().selectFarmMapStage(35), [true, none, null, null]], 'retreat button': [() => { attempt(42)(); fall(); }, () => g().retreatToSafeFarm(), [true, none, null, null]],
      'again after a lost attempt': [() => { attempt(42)(); fall(); }, () => g().retryCurrentStage(), [false, memory(0, 0, 42), null, null]],
      'after final boss': [() => put(CAMPAIGN_MAX_STAGE, CAMPAIGN_MAX_STAGE, false, { retreatMemory: memory(0, 0, CAMPAIGN_MAX_STAGE - 17), retreatNote: note, clearedFinalBoss: false }), () => { winWaves(1); if (!g().showVictoryModal) errors.push('no victory'); g().dismissVictoryModal(); while (g().pendingStage !== null) step(); if (g().stage !== CAMPAIGN_MAX_STAGE + 1) errors.push(`#${g().stage} after ${CAMPAIGN_MAX_STAGE}`); }, cleared],
    };
    for (const [name, [prepare, act, want]] of Object.entries(places)) {
      prepare(); await act();
      if (JSON.stringify(get()) !== JSON.stringify(want)) errors.push(`${name}: ${JSON.stringify(get())}`);
    }
    // Whatever was going on, a new game saves the same as any other new game and moves on from stage 1
    const fresh = () => { g().resetNewGame(); const { lastSavedAt: _, ...rest } = saveNow(); return JSON.stringify(rest); };
    put(1, 1, false); fresh();
    const want = fresh();
    for (const [name, prepare] of Object.entries({ farming, fallen, attempt: attempt(42) })) {
      prepare();
      if (fresh() !== want) errors.push(`new game after ${name} differs`);
      winWaves(20); run(4);
      if (g().stage !== 2 || g().maxStageReached !== 2 || g().isFarmingFallback) errors.push(`new game after ${name}: still at #${g().stage}`);
    }
    return errors.length === 0 || errors.join('; ');
  });

  await timed('The defeat bar above a panel is for lost attempts only: falling while farming never moves the panel', () => {
    const bar = (stage, isFarming) => { put(stage, 50, isFarming, { activeTab: 'craft' }); fall(); return show(TabDrawer).includes('戰敗強化中'); };
    const got = [bar(47, true), bar(20, true), bar(50, false)];
    return got.join() === 'false,false,true' || got.join();
  });

  await timed('It never climbs by itself; the red button is one tap back, switches the build, and a win, a pick or a new game clears the memory', () => {
    const errors = [];
    const isClear = (home = null) => JSON.stringify(g().retreatMemory) === JSON.stringify(memory(0, 0, home)) && g().retreatNote === null && g().autoRetreatAt === null;
    const retreated = () => { put(47, 50, true); useGameStore.setState((s) => ({ party: [{ ...s.party[0], builds: { ...s.party[0].builds, boss: { atkLevel: 5, hpLevel: 28, defLevel: 5, free: 0 } } }] })); fall(); run(3.1); };
    retreated();
    const mob = g().party[0].upgrades.hpLevel;
    useGameStore.setState((s) => ({ party: [{ ...s.party[0], hp: g().getHeroStats().maxHp * 0.4 }] }));
    g().retryBoss();
    let s = g();
    if (s.stage !== 50 || s.isFarmingFallback || s.party[0].upgrades.hpLevel !== 28 || Math.abs(s.hpBeforeAttempt - 0.4) > 0.01 || !isClear(44)) errors.push(`red button: #${s.stage} ${s.party[0].upgrades.hpLevel} ${s.hpBeforeAttempt} ${JSON.stringify(s.retreatMemory)}`);
    fall(); run(15.2); s = g();
    if (s.stage !== 44 || s.party[0].upgrades.hpLevel !== mob || s.hpBeforeAttempt !== null || s.maxStageReached !== 50) errors.push(`home: #${s.stage} ${s.party[0].upgrades.hpLevel} ${s.hpBeforeAttempt}`);
    // Trying again keeps the way home
    g().retryBoss(); fall(); g().retryCurrentStage(); fall(); g().retryBoss();
    if (!isClear(44)) errors.push(`retry: ${JSON.stringify(g().retreatMemory)}`);
    for (const [name, go] of Object.entries({
      pick: () => g().selectFarmMapStage(35), 'pick from the defeat': () => { fall(); g().selectFarmMapStage(35); }, retreat: () => { fall(); g().retreatToSafeFarm(); },
      jump: () => g().debugJumpStage(48), 'new game': () => g().resetNewGame(),
    })) { retreated(); go(); if (!isClear()) errors.push(`${name}: ${JSON.stringify([g().retreatMemory, g().retreatNote])}`); }
    retreated(); g().dismissRetreatNote();
    if (g().retreatNote !== null || g().stage !== 44 || g().retreatMemory.falls !== 1) errors.push('dismiss');
    if (show(CompactBattleLog).includes('紅色「挑戰」')) errors.push('note still shown');
    // Winning the attempt
    put(49, 49, false, { retreatMemory: memory(0, 0, 42), retreatNote: { from: 1, to: 1, falls: 1, isAttempt: true } });
    for (let i = 0; i < 2000 && g().pendingStage === null; i += 1) { useGameStore.setState((st) => ({ party: [{ ...st.party[0], hp: 1e6 }], enemies: st.enemies.map((e) => ({ ...e, hp: Math.min(e.hp, 1) })), heroAttackAcc: 99 })); step(); }
    if (g().pendingStage !== 50 || !isClear()) errors.push(`win: ${JSON.stringify(g().retreatMemory)}`);
    return errors.length === 0 || errors.join('; ');
  });

  await timed('The automatic way gives no more than the button: same HP, buffs and cooldowns, a Boss defeat costs the war cry', () => {
    const errors = [];
    const skills = () => [g().warCryRemaining, g().bulwarkRemaining, ...Object.entries(g().skills).map(([id, x]) => (x.cooldownRemaining === SKILLS[id].cooldown ? 'full' : x.cooldownRemaining))].join();
    for (const [stage, max, isFarming, want] of [[50, 50, false, '0,0,3,3,full,3,3,3,3'], [20, 50, true, '0,0,3,3,full,3,3,3,3'], [47, 50, true, '0,0,3,3,3,3,3,3,3'], [48, 48, false, '0,0,3,3,3,3,3,3,3']]) {
      for (const go of ['auto', 'button']) {
        put(stage, max, isFarming); fall();
        useGameStore.setState((s) => ({ warCryRemaining: 4, bulwarkRemaining: 2, skills: Object.fromEntries(Object.entries(s.skills).map(([id, x]) => [id, { ...x, cooldownRemaining: 3 }])) }));
        if (go === 'auto') { while (g().combatPhase === 'defeated') step(); } else g().retreatToSafeFarm();
        if (skills() !== want || Math.abs(ratio() - 1) > 1e-6 || g().gold !== 1e9) errors.push(`#${stage} ${go}: ${skills()} ${ratio()}`);
      }
    }
    return errors.length === 0 || errors.join('; ');
  });

  await timed('Fallen at the furthest stage, challenged again and turned back: full HP, nothing of the 0 HP is remembered', () => {
    const errors = [];
    for (const [stage, max, isFarming] of [[30, 30, false], [29, 29, false], [26, 30, true]]) for (const go of [() => g().retryBoss(), () => g().selectFarmMapStage(max)]) {
      put(stage, max, isFarming); fall(); go();
      if (g().stage !== max || g().hpBeforeAttempt !== null || Math.abs(ratio() - 1) > 1e-6) errors.push(`#${stage}: ${g().hpBeforeAttempt} ${ratio()}`);
      g().selectFarmMapStage(28);
      if (g().stage !== 28 || Math.abs(ratio() - 1) > 1e-6) errors.push(`#${stage} turned back with ${ratio()}`);
    }
    return errors.length === 0 || errors.join('; ');
  });

  await timed('200 random hours of falls, reloads, taps and long absences: never a living hero with 0 HP, never stuck, never a Boss by itself', async () => {
    const rand = createRandom(22);
    const int = (n) => Math.floor(rand() * n);
    for (let game = 0; game < 200; game += 1) {
      const max = 1 + int(60);
      put(1 + int(max), max, false);
      if (g().stage < max) useGameStore.setState({ isFarmingFallback: true });
      const trail = [];
      for (let i = 0; i < 12; i += 1) {
        const act = ['fall', 'fall', 'fall', 'page', 'code', 'pick', 'red', 'away', 'cancel'][int(9)];
        trail.push(act);
        const isWaiting = g().combatPhase === 'defeated';
        if (act === 'fall' && !isWaiting) fall();
        else if (act === 'page' || act === 'code') await ways[act]();
        else if (act === 'pick') g().selectFarmMapStage(1 + int(max));
        else if (act === 'red') g().retryBoss();
        else if (act === 'away') { clock += 1e6; step(1000); } else if (act === 'cancel') g().cancelAutoRetreat();
        useGameStore.setState({ showTitleScreen: false, offlineSummary: null });
        const s = g();
        const isDown = s.combatPhase === 'defeated';
        const problem = isDown !== !(s.party[0].hp > 0) ? 'HP' : s.stage < 1 || s.stage > s.maxStageReached || s.maxStageReached !== max ? 'stage'
          : s.isFarmingFallback && s.stage === s.maxStageReached ? 'farms the furthest' : !isDown && s.autoRetreatAt !== null ? 'time left' : null;
        if (problem) return `game ${game}: ${problem} at #${s.stage}/${max} after ${trail.join(' > ')}`;
        if (isDown && s.autoRetreatAt !== null) {
          const from = s.stage;
          run(15.2);
          if (g().stage !== from && (getStageTier(g().stage) !== 'normal' || g().stage > from)) return `game ${game}: #${from} to #${g().stage}`;
          if (g().logs.every((l) => !l.message.startsWith('🏕️'))) return `game ${game}: did not go on after ${trail.join(' > ')}`;
        }
      }
    }
    return true;
  });
}
