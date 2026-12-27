import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

/** V7.20: the stage picker is a real attempt at the furthest stage, the Boss card opens unarmed */
export async function runV720Checks({ check, load, ALL, splitHero, g, useGameStore }) {
  const { StagePicker } = await load('combat/StagePicker.tsx');
  const { NextBossCard } = await load('hero/NextBossCard.tsx');
  const { DefeatReportView } = await load('combat/DefeatReportView.tsx');
  const skillGuide = await load('skills/skillGuide.ts');

  const show = (component, props) => {
    Object.assign(useGameStore.getInitialState(), g());
    return renderToStaticMarkup(createElement(component, props)).replace(/<[^>]+>/g, '');
  };
  const start = (stage, max, phase, isFarming) => {
    splitHero(stage, { maxStageReached: max, combatPhase: phase, isFarmingFallback: isFarming, warCryRemaining: 6, bulwarkRemaining: 4, learnedSkills: ALL });
    useGameStore.setState((s) => ({
      skills: Object.fromEntries(ALL.map((id) => [id, { ...s.skills[id], cooldownRemaining: 3 }])),
      party: [{ ...s.party[0], hp: phase === 'defeated' ? 0 : 5 }],
    }));
  };
  /** Kills every wave of the stage and returns where the hero is afterwards */
  const winStage = () => {
    const from = g().stage;
    for (let i = 0; i < 900 && g().stage === from; i += 1) {
      useGameStore.setState((s) => ({
        party: [{ ...s.party[0], hp: 1e9 }], enemies: s.enemies.map((e) => ({ ...e, hp: Math.min(e.hp, 1), def: 0, trait: null })),
      }));
      g().stepSimulation(0.05);
    }
    return g().stage;
  };
  /** Everything the choice decides, without random enemy numbers */
  const read = () => {
    const s = g();
    return JSON.stringify([
      s.stage, s.combatPhase, s.isFarmingFallback, s.killsInStage, s.warCryRemaining, s.bulwarkRemaining, s.equippedSkillSlots,
      ALL.map((id) => s.skills[id].cooldownRemaining), Math.round(s.party[0].hp), s.party[0].upgrades, s.logs.at(-1)?.message, s.enemies.length,
    ]);
  };

  await check('Picking the furthest stage is a real attempt: the win opens the next one, from farming and from the defeat screen', () => {
    const errors = [];
    for (const max of [29, 30, 50]) for (const [stage, phase] of [[max - 5, 'fighting'], [max - 5, 'defeated'], [max, 'defeated']]) {
      start(stage, max, phase, stage !== max);
      g().selectFarmMapStage(max);
      const isFull = Math.round(g().party[0].hp) === g().getHeroStats().maxHp;
      const isFarming = g().isFarmingFallback;
      const next = winStage();
      if (!isFull || isFarming || next !== max + 1 || g().maxStageReached !== max + 1) errors.push(`#${max} from #${stage} ${phase}: full ${isFull}, farm ${isFarming}, then #${next}`);
    }
    // A lower stage repeats, Boss or not
    for (const lower of [28, 20]) {
      start(29, 30, 'fighting', false);
      g().selectFarmMapStage(lower);
      if (!g().isFarmingFallback || winStage() !== lower || g().maxStageReached !== 30) errors.push(`lower #${lower} moved on`);
    }
    // Trying again after a defeat: farming stays farming, an attempt stays an attempt
    for (const [stage, isFarming, next] of [[25, true, 25], [20, true, 20], [30, false, 31], [30, true, 31], [25, false, 26]]) {
      start(stage, 30, 'defeated', isFarming);
      g().retryCurrentStage();
      const reached = winStage();
      if (reached !== next) errors.push(`retry #${stage} farming ${isFarming}: then #${reached}`);
    }
    return errors.length === 0 || errors.join('; ');
  });

  await check('The picker follows the red button in cooldowns, war cry, healing and build; picking the live Boss again changes nothing', () => {
    const errors = [];
    for (const [stage, max, phase, farming] of [
      [28, 30, 'fighting', true], [28, 30, 'defeated', true], [20, 30, 'fighting', true], [20, 30, 'defeated', true],
      [30, 30, 'defeated', false], [29, 29, 'defeated', false], [29, 29, 'fighting', false], [25, 29, 'fighting', true], [20, 29, 'fighting', true],
    ]) {
      const [picker, button] = [() => g().selectFarmMapStage(max), () => g().retryBoss()].map((go) => { start(stage, max, phase, farming); go(); return read(); });
      if (picker !== button) errors.push(`#${stage} ${phase} to #${max}: ${picker} / ${button}`);
    }
    // V7.21: it used to restart the fight at the price of all cooldowns
    start(30, 30, 'fighting', false);
    const before = read();
    const { enemies } = g();
    g().selectFarmMapStage(30);
    if (read() !== before || g().enemies !== enemies) errors.push(`live Boss touched: ${before} / ${read()}`);
    return errors.length === 0 || errors.join('; ');
  });

  await check('Every button of the stage picker says what it does: 挑戰 moves on, 農怪 and 重複打 stay', () => {
    const errors = [];
    for (const max of [30, 29, 11]) for (const stage of [max, max - 1, 10, 20, 5].filter((x) => x <= max)) {
      start(1, max, 'defeated', true);
      const label = show(StagePicker, { initialStage: stage, onClose: () => {} });
      const saysMove = label.includes('挑戰');
      const saysStay = /農怪|重複打/.test(label);
      g().selectFarmMapStage(stage);
      const moved = winStage() === stage + 1;
      if (saysMove === saysStay || saysMove !== moved) errors.push(`#${stage} of ${max}: ${label.slice(-14)} moved ${moved}`);
    }
    return errors.length === 0 || errors.join('; ');
  });

  await check('The banner for full slots always names a trait, for every skill', () => {
    const texts = ALL.flatMap((id) => ['replace', 'suggest'].map((kind) => skillGuide.getFullSlotsText(kind, id)));
    const bad = texts.filter((text) => !/適合對付\S+ (岩甲|裂傷|重擊|再生|荊棘|狂暴)(、\S+ (岩甲|裂傷|重擊|再生|荊棘|狂暴))*，(點一下|建議)/.test(text));
    return bad.length === 0 || bad.join('; ');
  });

  await check('The defeat advice opens the Boss card unarmed, with price and preview; a live Boss fight adds the cooldown note', () => {
    // Presses the real button of the report, without a browser
    const requests = [];
    const real = g().openBossCard;
    start(30, 30, 'defeated', false);
    const uneven = { atkLevel: 5, hpLevel: 28, defLevel: 5, free: 0 };
    useGameStore.setState((s) => ({
      gold: 1e6, bossRecord: null, openBossCard: (request) => requests.push(request),
      party: [{ ...s.party[0], builds: { ...s.party[0].builds, boss: uneven, freeResetUsed: true } }],
    }));
    Object.assign(useGameStore.getInitialState(), g());
    let button = null;
    const report = { stage: 30, trait: 'flurry', bossHpPct: 50, wave: 1, wavesInStage: 1, enemyName: 'x', killerName: 'x', killerRole: null, statuses: [] };
    const Probe = () => {
      const find = (node) => {
        if (!node || typeof node !== 'object') return;
        if (Array.isArray(node)) { node.forEach(find); return; }
        if (node.props?.className?.includes?.('defeat-suggestion-btn') && node.props.children === '前往重配') button = node;
        if (typeof node.type === 'function' && node.type.name === 'DefeatSuggestionList') find(node.type(node.props));
        find(node.props?.children);
      };
      const tree = DefeatReportView({ report });
      find(tree);
      return null;
    };
    renderToStaticMarkup(createElement(Probe));
    button?.props.onClick();
    useGameStore.setState({ openBossCard: real });
    if (requests.join() !== 'open') return `request ${requests.join()} button ${Boolean(button)}`;

    const goldBefore = g().gold;
    g().openBossCard('open');
    const card = show(NextBossCard);
    const opened = /依裂傷重配（💰 [\d,.KM]+）/.test(card) && card.includes('配好後') && !card.includes('再按一次') && g().gold === goldBefore;
    const note = '要等完整冷卻才能放';
    const quiet = !card.includes(note);
    splitHero(30, { learnedSkills: ALL, skillSets: { mob: g().skillSets.mob, boss: { ...g().skillSets.boss, slots: ['sunder_thrust', null, null] } } });
    const live = show(NextBossCard).includes(note);
    // The same swap after the fight costs nothing, so nothing is said
    useGameStore.setState({ combatPhase: 'defeated' });
    const after = !show(NextBossCard).includes(note);
    return (opened && quiet && live && after) || [opened, quiet, live, after, card].join();
  });
}
