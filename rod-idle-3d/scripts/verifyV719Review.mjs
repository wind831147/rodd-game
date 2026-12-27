/** V7.19 review 1: guide texts that must work, skill changes in a Boss fight, offline income */
export async function runV719ReviewChecks({ check, load, ALL, OLD, splitHero, oldSave, storage, g, useGameStore }) {
  const { getSkillGuide, openGuide, reduceGuide } = await load('skills/skillGuide.ts');
  const { SKILLS } = await load('skills/skillsData.ts');
  const { getAppliedBuildId, getBuildStage } = await load('hero/heroBuilds.ts');

  /** The skills page without its markup: the same reducer, guide and store calls as SkillsPanel */
  const openPage = () => {
    const context = () => ({ hero: g().party[0], skillSets: g().skillSets, learnedSkills: g().learnedSkills });
    let state = openGuide(context(), getAppliedBuildId(g().party[0].builds, getBuildStage(g())));
    const send = (action) => { state = reduceGuide(state, action); };
    const guide = () => getSkillGuide(state, context());
    return {
      send,
      guide,
      banner: () => { const { banner } = guide(); return banner ? `${banner.kind}:${banner.id}` : ''; },
      slots: () => g().skillSets[state.buildId].slots,
      tab: (buildId) => send({ type: 'tab', buildId }),
      learn: (id) => { if (g().learnSkill(id)) send({ type: 'learned', id }); },
      press: (idx) => {
        const id = guide().getSlotSkill(idx);
        if (!id) return;
        g().equipSkillToSlot(id, idx, state.buildId);
        send({ type: 'placed', id });
      },
    };
  };
  /** Presses every slot the banner allows, one at a time, and returns the first that does not do what it says */
  const findBrokenBanner = (page) => {
    const { banner, getSlotSkill } = page.guide();
    if (banner?.kind !== 'fill' && banner?.kind !== 'replace') return null;
    const asked = page.slots().flatMap((id, i) => (banner.kind === 'replace' || id === null ? [i] : []));
    const bad = asked.find((i) => getSlotSkill(i) !== banner.id);
    return asked.length > 0 && bad === undefined ? null : `${page.banner()} slot ${bad}`;
  };

  await check('What the skills banner says works by every route: tab, 去放, two skills in a row, picking and letting go', () => {
    const errors = [];
    const learnBoth = () => {
      splitHero(29);
      const page = openPage();
      page.learn('iron_bulwark');
      if (page.banner() !== 'learn:sunder_thrust') errors.push(`after one ${page.banner()}`);
      page.learn('sunder_thrust');
      if (page.banner() !== 'suggest:sunder_thrust') errors.push(`mob ${page.banner()}`);
      return page;
    };
    for (const route of [[], [['pick', 'whirlwind'], ['pick', null]], [['pick', 'sunder_thrust'], ['pick', null]]]) {
      const page = learnBoth();
      page.tab('boss');
      for (const [type, id] of route) page.send({ type, id });
      // Both new skills are named, one after the other, and one press each puts them in
      for (const [id, idx] of [['iron_bulwark', 0], ['sunder_thrust', 1]]) {
        if (page.banner() === `replace:${id}`) { page.press(idx); if (page.slots()[idx] !== id) errors.push(`${id} not placed`); }
        else errors.push(`${route} wanted ${id}: ${page.banner()}`);
      }
      if (page.banner() !== '') errors.push(`left over ${page.banner()}`);
      if (g().skillSets.mob.slots.join() !== OLD.join()) errors.push('mob set changed');
    }
    // An empty slot, and a pick that differs from the banner
    const page = learnBoth();
    g().unequipSkillSlot(2, 'boss');
    page.tab('boss');
    page.press(2);
    if (page.slots()[2] !== 'iron_bulwark' || page.banner() !== 'replace:sunder_thrust') errors.push(`empty slot ${page.slots()} ${page.banner()}`);
    page.send({ type: 'pick', id: 'war_cry' });
    if (page.banner() !== '') errors.push('banner against the pick');
    // Hidden slots and cards must not be talked about
    useGameStore.setState((s) => ({ learnedSkills: OLD, party: [{ ...s.party[0], builds: { ...s.party[0].builds, bossEnabled: false } }] }));
    if (page.banner() !== '') errors.push(`intro ${page.banner()}`);
    // 「點此配置技能」 opens the set that has the gap
    splitHero(29, { learnedSkills: ALL });
    g().unequipSkillSlot(1, 'boss');
    if (openPage().banner() !== 'fill:whirlwind') errors.push(`gap ${openPage().banner()}`);
    return errors.length === 0 || errors.join('; ');
  });

  await check('No banner is wrong in 400 random visits to the skills page', () => {
    let seed = 5;
    const rand = (n) => { seed = (seed * 48271) % 2147483647; return seed % n; };
    let seen = 0;
    for (let run = 0; run < 400; run += 1) {
      splitHero(29, { learnedSkills: ALL.slice(0, 1 + rand(5)) });
      for (let i = 0; i < 3; i += 1) if (rand(3) === 0) g().unequipSkillSlot(i, rand(2) ? 'mob' : 'boss');
      const page = openPage();
      for (let step = 0; step < 14; step += 1) {
        const act = rand(5);
        const known = g().learnedSkills;
        if (act === 0) page.learn(ALL[rand(5)]);
        else if (act === 1) page.tab(rand(2) ? 'mob' : 'boss');
        else if (act === 2) page.send({ type: 'pick', id: rand(2) ? known[rand(known.length)] : null });
        else if (act === 3) page.press(rand(3));
        else g().unequipSkillSlot(rand(9), 'boss');
        const broken = findBrokenBanner(page);
        if (broken) return `run ${run} step ${step}: ${broken}`;
        if (page.guide().banner) seen += 1;
      }
    }
    return seen > 500 || `only ${seen} banners`;
  });

  await check('Changing skills in a live Boss fight: the newcomer waits its full cooldown, the others are untouched', () => {
    const cd = () => ALL.map((id) => Math.round(g().skills[id].cooldownRemaining * 10) / 10).join();
    const start = (phase, stage, extra = {}) => {
      splitHero(stage, { combatPhase: phase, learnedSkills: ALL, ...extra });
      useGameStore.setState((s) => ({ skills: Object.fromEntries(ALL.map((id) => [id, { ...s.skills[id], cooldownRemaining: { heavy_cleave: 2, iron_bulwark: 20 }[id] ?? 0 }])) }));
    };
    const read = (edit, phase = 'fighting', stage = 30, extra = {}) => { start(phase, stage, extra); edit(); return cd(); };
    const equip = (id, idx) => () => g().equipSkillToSlot(id, idx, 'boss');
    const full = (id) => SKILLS[id].cooldown;
    const got = {
      newcomer: read(equip('sunder_thrust', 1)) === `2,0,0,20,${full('sunder_thrust')},0,0`,
      longerStays: read(equip('iron_bulwark', 1)) === '2,0,0,20,0,0,0',
      swap: read(() => g().swapSkillSlots(0, 2, 'boss')) === '2,0,0,20,0,0,0',
      outAndIn: read(() => { g().unequipSkillSlot(1, 'boss'); g().equipSkillToSlot('whirlwind', 1, 'boss'); }) === `2,${full('whirlwind')},0,20,0,0,0`,
      upgrade: read(() => { useGameStore.setState((s) => ({ party: [{ ...s.party[0], level: 50 }] })); g().upgradeSkillBulk('whirlwind', 3, 'boss'); }) === '2,0,0,20,0,0,0',
      reset: read(() => g().resetSkills('boss')) === `${full('heavy_cleave')},${full('whirlwind')},${full('war_cry')},20,0,0,0`,
      card: read(() => g().rebuildForTrait('boss', 'armor')) === `2,0,0,20,${full('sunder_thrust')},0,0`,
      otherSet: read(() => g().equipSkillToSlot('sunder_thrust', 1, 'mob')) === '2,0,0,20,0,0,0',
      defeated: read(equip('sunder_thrust', 1), 'defeated') === '2,0,0,20,0,0,0',
      walking: read(equip('sunder_thrust', 1), 'walking', 29, { pendingStage: 30 }) === '2,0,0,20,0,0,0',
      normalStage: read(() => { g().equipSkillToSlot('sunder_thrust', 1, 'mob'); g().resetSkills('mob'); }, 'fighting', 29) === '2,0,0,20,0,0,0',
      retry: read(() => { g().equipSkillToSlot('sunder_thrust', 1, 'boss'); g().retryCurrentStage(); }, 'defeated') === '0,0,0,0,0,0,0',
    };
    const wrong = Object.keys(got).filter((key) => !got[key]);
    return wrong.length === 0 || wrong.join();
  });

  await check('Offline income counts the skills of the mob build, also for a save made on a Boss stage', async () => {
    const kills = async (mobSlots, bossSlots) => {
      splitHero(30);
      const { skillSets } = g();
      const save = oldSave(40, 30, {
        skillSets: { mob: { ...skillSets.mob, slots: mobSlots }, boss: { ...skillSets.boss, slots: bossSlots } },
        lastSavedAt: Date.now() - 400_000,
      });
      storage.set('rod-idle-3d-save-v2', JSON.stringify({ state: save, version: 0 }));
      await useGameStore.persist.rehydrate();
      const atStart = g().offlineSummary?.goldEarned;
      // The same after a while in the background
      useGameStore.setState({ offlineSummary: null, lastSavedAt: Date.now() - 400_000 });
      g().checkOfflineProgress();
      return [atStart, g().offlineSummary?.goldEarned];
    };
    const income = async (...sets) => (await kills(...sets)).join('/');
    const none = [null, null, null];
    const [both, onlyMob, onlyBoss] = [await income(OLD, OLD), await income(OLD, none), await income(none, OLD)];
    useGameStore.setState({ offlineSummary: null });
    const amounts = (text) => text.split('/').map(Number);
    return (amounts(both).every((x) => x > 0) && onlyMob === both && amounts(onlyBoss).every((x, i) => x < amounts(both)[i])) || [both, onlyMob, onlyBoss].join();
  });
}
