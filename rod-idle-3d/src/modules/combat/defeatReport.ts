import type {
  EnemyTraitId,
  ActiveEnemy,
  DefeatReport,
  EquipSlot,
  EquipmentItem,
  FloatingDamage,
  GameState,
  HeroState,
  Rarity,
  SkillId,
  SkillSet,
  SkillSets,
} from '../../shared/types';
import { formatNum } from '../../shared/format';
import { getBiomeForStage, getStageTier } from '../world/worldData';
import { TRAIT_META } from '../enemies/enemyTraits';
import {
  computeBulkUpgrade,
  computeHeroStats,
  countEffectiveLevels,
  getSecondaryUpgradeCost,
  getUpgradeMaxLevel,
} from '../hero/heroData';
import {
  getAppliedBuildId,
  getBuildTotal,
  getBuildTotalCap,
  getCheapestUpgradeCost,
  getMainUpgradeCost,
} from '../hero/heroBuilds';
import { getBossPlan } from '../hero/bossPlan';
import {
  describeTraitPlacement,
  getTraitBuildLabel,
} from '../hero/traitBuild';
import {
  CRAFT_RECIPES,
  getRecipeDynamicCost,
  getRecipePreviewPower,
} from '../crafting/craftingData';
import {
  AFFIX_META,
  BIOME_AFFIX_MAP,
  findBestBagItemWithAffix,
  getActiveAffixes,
  getMegaBossRequiredAffix,
  planAutoEquipBest,
} from '../equipment/equipmentAffixes';
import { RARITY_ORDER, getDismantleBatch } from '../equipment/equipmentData';
import { describeSkills, getFreeSkillPoints, isKeySkillMissing } from '../skills/skillSets';
import { getSkillCapForId, getUnlockedSkills } from '../skills/skillsData';
import { getHudMainEnemy } from './combatPack';

export const MAX_DEFEAT_SUGGESTIONS = 3;
/** Same hero, same Boss, 30 fights: most losses end within about this many points of each other */
const LUCK_SPREAD_PCT = 10;
/** A bag this full is worth emptying; it holds 40 */
const FULL_BAG_COUNT = 30;

/** A living enemy never reads as 0% */
function getHpPct(enemy: ActiveEnemy): number {
  if (enemy.hp <= 0) return 0;
  return Math.max(1, Math.min(100, Math.round((enemy.hp / Math.max(1, enemy.maxHp)) * 100)));
}

/** Snapshot of the lost fight, taken in the step the hero falls. Never saved */
export function createDefeatReport(
  s: Pick<
    GameState,
    'stage' | 'killsInStage' | 'wavesInStage' | 'enemies' | 'equipped' | 'bossTimer' | 'heroDebuffs'
  >,
  hero: HeroState,
  killerName: string,
  floatingDamages: FloatingDamage[],
): DefeatReport {
  const { stage, enemies } = s;
  const isBoss = getStageTier(stage) !== 'normal';
  const main = getHudMainEnemy(enemies);
  const heroMaxHp = computeHeroStats(hero, s.equipped, false).maxHp;
  let lastHit: FloatingDamage | undefined;
  for (const d of floatingDamages) if (d.isHeroDamage) lastHit = d;
  return {
    stage,
    enemyName: isBoss && main ? main.name : killerName,
    killerName,
    trait: isBoss ? (main?.trait ?? null) : null,
    bossHpPct: isBoss && main ? getHpPct(main) : null,
    wave: s.killsInStage + 1,
    wavesInStage: s.wavesInStage,
    enemiesLeft: enemies.filter((e) => e.hp > 0).length,
    lastHitName: lastHit?.label ?? '普通攻擊',
    lastHitAmount: lastHit?.amount ?? 0,
    lastHitPct: Math.round(((lastHit?.amount ?? 0) / Math.max(1, heroMaxHp)) * 100),
    fightSeconds: Math.round(s.bossTimer),
    killerRole: isBoss ? null : (enemies.find((e) => e.name === killerName)?.role ?? null),
    statuses: isBoss ? [] : s.heroDebuffs.map((d) => d.id),
  };
}

export function getDefeatVerdict(report: DefeatReport): string {
  if (report.bossHpPct === null) return '敵人的傷害超過你的承受力，先補強再推進';
  if (report.bossHpPct <= 15) return '只差一點！';
  if (report.bossHpPct <= 40) return '再強一些就能過';
  return '差距還大，先照下面補強，再農怪升 1–2 級';
}

/** The record of the Boss fought last; another Boss replaces it */
export function updateBossRecord(
  record: GameState['bossRecord'],
  report: DefeatReport,
): GameState['bossRecord'] {
  if (report.bossHpPct === null) return record;
  const isSame = record?.stage === report.stage;
  return {
    stage: report.stage,
    defeats: (isSame ? record.defeats : 0) + 1,
    bestHpPct: isSame ? Math.min(record.bestHpPct, report.bossHpPct) : report.bossHpPct,
  };
}

/** Shown from the second defeat on: a worse try with the same build is luck, not a mistake */
export function getBossRecordText(
  report: DefeatReport,
  record: GameState['bossRecord'],
): string | null {
  if (report.bossHpPct === null || record?.stage !== report.stage || record.defeats < 2) return null;
  return `最佳紀錄剩 ${record.bestHpPct}%・同樣配點每次會差 ${LUCK_SPREAD_PCT}% 左右`;
}

/** Where 「退回農怪」 goes: never a Boss, and one stage further down when the farm stage itself was lost */
export function getRetreatStage(s: Pick<GameState, 'stage' | 'isFarmingFallback'>): number {
  const target = s.stage - (s.isFarmingFallback ? 2 : 1);
  return Math.max(1, getStageTier(Math.max(1, target)) === 'normal' ? target : target - 1);
}

/** Farming can kill, so no button calls a stage safe */
export function getFarmLabel(stage: number): string {
  return getStageTier(stage) === 'normal' ? `🗺️ 前往 #${stage} 農怪` : `👑 挑戰 #${stage} Boss`;
}

/** The stage picker: only the furthest stage is a real attempt, everything below it repeats */
export function getPickLabel(stage: number, maxStageReached: number): string {
  const isBoss = getStageTier(stage) !== 'normal';
  if (stage >= maxStageReached) return isBoss ? `👑 挑戰 #${stage} Boss` : `⚔️ 挑戰第 #${stage} 關`;
  return isBoss ? `👑 重複打 #${stage} Boss` : getFarmLabel(stage);
}

/** One line for the bars shown while a panel is open */
export function getDefeatSummary(report: DefeatReport): string {
  if (report.bossHpPct === null) {
    return `第 ${report.stage} 關・第 ${report.wave}/${report.wavesInStage} 波，敗於${report.killerName}`;
  }
  if (!report.trait) return `Boss 剩 ${report.bossHpPct}%`;
  const meta = TRAIT_META[report.trait];
  return `${meta.icon} ${meta.name}・Boss 剩 ${report.bossHpPct}%・建議${getTraitBuildLabel(report.trait)}`;
}

export type DefeatAction =
  | 'equip_affix'
  | 'place_by_trait'
  | 'open_hero'
  | 'auto_equip'
  | 'open_skills'
  | 'open_boss_card'
  | 'open_craft'
  | 'dismantle'
  | 'farm';

export interface DefeatSuggestion {
  id:
    | 'seal_affix'
    | 'free_points'
    | 'gear'
    | 'craft'
    | 'mismatch'
    | 'boss_build'
    | 'skills'
    | 'skill_set'
    | 'gold'
    | 'dismantle'
    | 'farm';
  text: string;
  button: string;
  action: DefeatAction;
}

export interface DefeatAdviceState {
  hero: HeroState;
  isFarmingFallback: boolean;
  gold: number;
  materials: number;
  maxStageReached: number;
  dismantleRarities: Record<Rarity, boolean>;
  equipped: Record<EquipSlot, EquipmentItem | null>;
  inventory: EquipmentItem[];
  skillSets: SkillSets;
  learnedSkills: SkillId[];
}

interface GoldAdvice {
  text: string;
  /** Levels the gold pays for */
  count: number;
}

/** Skills that wait to be carried or raised in the set of the lost fight */
function getSkillAdvice(s: DefeatAdviceState, set: SkillSet): string | null {
  const unlocked = getUnlockedSkills(s.hero.level);
  if (unlocked.some((id) => !set.slots.includes(id)) && set.slots.includes(null)) {
    return '有技能還沒放進配置欄';
  }
  const free = getFreeSkillPoints(set, s.hero.level);
  return free > 0 && unlocked.some((id) => set.levels[id] < getSkillCapForId(id, s.hero.level))
    ? `有 ${free} 點技能點還沒用`
    : null;
}

/** Names what the gold can buy; levels without any effect are never offered */
function getGoldAdvice({ hero, equipped }: DefeatAdviceState, gold: number): GoldAdvice | null {
  if (gold < getCheapestUpgradeCost(hero, equipped)) return null;
  const total = getBuildTotal(hero.builds.mob);
  const room = getBuildTotalCap(hero.level) - total;
  const { count } =
    room > 0 ? computeBulkUpgrade(total, gold, room, getMainUpgradeCost) : { count: 0 };
  if (count > 0) return { text: `金幣夠再強化 ${count} 級攻擊、生命或防禦`, count };
  const names = [
    { key: 'critLevel' as const, name: '暴擊' },
    { key: 'aspdLevel' as const, name: '攻速' },
  ].filter(({ key }) => {
    const level = hero.upgrades[key];
    const room = getUpgradeMaxLevel(key, hero.level) - level;
    return room > 0 && gold >= getSecondaryUpgradeCost(key, level) && countEffectiveLevels(hero, equipped, key, 1) > 0;
  });
  return { text: `金幣夠強化${names.map((n) => n.name).join('或')}`, count: 1 };
}

/** The biggest gain among recipes that are reached, affordable and better than anything already owned */
function getCraftAdvice(s: DefeatAdviceState): string | null {
  let best: { name: string; from: number; to: number } | null = null;
  for (const recipe of CRAFT_RECIPES) {
    if (recipe.minStage > s.maxStageReached) continue;
    const { goldCost, materialCost } = getRecipeDynamicCost(recipe, s.maxStageReached);
    if (s.gold < goldCost || s.materials < materialCost) continue;
    const from = s.equipped[recipe.slot]?.powerScore ?? 0;
    const owned = s.inventory
      .filter((item) => item.slot === recipe.slot)
      .reduce((max, item) => Math.max(max, item.powerScore), from);
    const to = getRecipePreviewPower(recipe, s.maxStageReached);
    if (to > owned && (!best || to - from > best.to - best.from)) best = { name: recipe.name, from, to };
  }
  return best && `可鍛造${best.name}：戰力 ${formatNum(best.from)} → ${formatNum(best.to)}`;
}

function getMissingFeeAdvice(trait: EnemyTraitId, fee: number, gold: number): DefeatSuggestion {
  return {
    id: 'mismatch',
    text: `想改成${getTraitBuildLabel(trait)}，重配費還差 💰 ${formatNum(Math.ceil(fee - gold))}`,
    button: '先農金幣',
    action: 'farm',
  };
}

/** What the player can do right now, in the order that helped most. Recomputed from live state, so finished items vanish */
export function getDefeatSuggestions(
  report: DefeatReport,
  s: DefeatAdviceState,
): DefeatSuggestion[] {
  const { hero, gold } = s;
  const { trait, stage } = report;
  const retreatStage = getRetreatStage({ stage, isFarmingFallback: s.isFarmingFallback });
  const buildId = getAppliedBuildId(hero.builds, stage);
  const build = hero.builds[buildId];
  const skillSet = s.skillSets[buildId];
  const position = { stage, pendingStage: null, combatPhase: 'defeated' as const };
  const list: DefeatSuggestion[] = [];
  // Top priority: unbroken Mega Boss chapter seal
  const requiredAffix = report.bossHpPct !== null ? getMegaBossRequiredAffix(stage) : null;
  if (requiredAffix && !getActiveAffixes(s.equipped).has(requiredAffix)) {
    const meta = AFFIX_META[requiredAffix];
    const bagItem = findBestBagItemWithAffix(s.inventory, requiredAffix);
    if (bagItem) {
      list.push({
        id: 'seal_affix',
        text: `🔒 ${meta.sealName}未破除（受創 -75%、攻 +50%）！背包已有【${meta.shortLabel}】${bagItem.name}`,
        button: '⚡ 一鍵穿戴破盾裝',
        action: 'equip_affix',
      });
    } else {
      list.push({
        id: 'seal_affix',
        text: `🔒 ${meta.sealName}未破除（受創 -75%、攻 +50%）！需穿戴 1 件【${meta.shortLabel}】（${meta.biomeName}紫／金裝）`,
        button: '⚒️ 前往製作',
        action: 'open_craft',
      });
    }
  }
  // Same plan as the next Boss card, which the suggestions about points and skills open
  const bossPlan = trait ? getBossPlan(hero, s.skillSets, stage, trait, gold, position) : null;
  const rebuild = bossPlan?.kind === 'rebuild' ? bossPlan.plan : null;
  const wantedSkills = rebuild?.preview.skills;

  // First, because the right skill changes more than anything else here
  const unlearned = getUnlockedSkills(hero.level).filter((id) => !s.learnedSkills.includes(id));
  if (unlearned.length > 0) {
    list.push({
      id: 'skills',
      text: `有新技能可以學：${describeSkills(unlearned)}`,
      button: '前往技能',
      action: 'open_skills',
    });
  }
  const isSkillsOnly = rebuild !== null && !rebuild.preview.isEnabling && !rebuild.preview.isResetting;
  if (trait && isSkillsOnly && wantedSkills && isKeySkillMissing(skillSet, trait, hero.level)) {
    list.push({
      id: 'skill_set',
      text: `對付${TRAIT_META[trait].name}，技能改帶 ${describeSkills(wantedSkills.slots)}（免費）`,
      button: '前往更換',
      action: 'open_boss_card',
    });
  }

  if (build.free > 0) {
    list.push({
      id: 'free_points',
      ...(trait
        ? {
            text: `${build.free} 點自由點：${describeTraitPlacement(build, trait, hero.level).points}`,
            button: '依特性放點',
            action: 'place_by_trait',
          }
        : {
            text: `有 ${build.free} 點自由點還沒放`,
            button: '前往放點',
            action: 'open_hero',
          }),
    });
  }

  const betterCount = planAutoEquipBest(
    s.inventory,
    s.equipped,
    BIOME_AFFIX_MAP[getBiomeForStage(stage).id],
  ).equippedCount;
  if (betterCount > 0) {
    list.push({
      id: 'gear',
      text: `背包有 ${betterCount} 件更強裝備`,
      button: '一鍵裝備',
      action: 'auto_equip',
    });
  }

  const craftText = getCraftAdvice(s);
  if (craftText) {
    list.push({ id: 'craft', text: craftText, button: '前往製作', action: 'open_craft' });
  }

  if (trait && rebuild && !isSkillsOnly) {
    const { preview, block } = rebuild;
    const wanted = getTraitBuildLabel(trait);
    const price = preview.fee > 0 ? `重配費 💰 ${formatNum(preview.fee)}` : '首次免費';
    const skillNote = wantedSkills ? `，帶 ${describeSkills(wantedSkills.slots)}` : '';
    if (block === 'gold') {
      list.push(getMissingFeeAdvice(trait, preview.fee, gold));
    } else if (block === null && preview.isEnabling) {
      list.push({
        id: 'boss_build',
        text: `Boss 可以用另一套配點${preview.isResetting ? `：${wanted}${skillNote}（${price}）` : skillNote}`,
        button: '啟用並設定',
        action: 'open_boss_card',
      });
    } else if (block === null) {
      list.push({
        id: 'mismatch',
        text: `配點改成${wanted}${skillNote}（${price}）`,
        button: '前往重配',
        action: 'open_boss_card',
      });
    }
  }

  if (trait && rebuild?.postponed?.block === 'gold') {
    list.push(getMissingFeeAdvice(trait, rebuild.postponed.fee, gold));
  }

  const skillText = getSkillAdvice(s, skillSet);
  if (skillText && unlearned.length === 0) {
    list.push({ id: 'skills', text: skillText, button: '前往技能', action: 'open_skills' });
  }

  const goldAdvice = getGoldAdvice(s, gold);
  if (goldAdvice) list.push({ id: 'gold', text: goldAdvice.text, button: '前往強化', action: 'open_hero' });

  const rarities = RARITY_ORDER.filter((r) => s.dismantleRarities[r]);
  const { count, goldGain } = getDismantleBatch(s.inventory, s.equipped, rarities);
  const buysAnotherLevel = (getGoldAdvice(s, gold + goldGain)?.count ?? 0) > (goldAdvice?.count ?? 0);
  if (count > 0 && (s.inventory.length >= FULL_BAG_COUNT || buysAnotherLevel)) {
    list.push({
      id: 'dismantle',
      text: `背包 ${s.inventory.length}/40，分解 ${count} 件可得 💰 ${formatNum(goldGain)}`,
      button: '一鍵分解',
      action: 'dismantle',
    });
  }

  if (list.length === 0) {
    list.push({
      id: 'farm',
      text: `現在沒有可立即變強的，先農第 ${retreatStage} 關升 1–2 級，或直接再戰`,
      button: '前往農怪',
      action: 'farm',
    });
  }
  return list.slice(0, MAX_DEFEAT_SUGGESTIONS);
}

/** Skills are only ready again on Boss stages, see `retryFight` */
export function getRetryLabel(stage: number): string {
  return getStageTier(stage) === 'normal' ? '⚔️ 滿血再戰' : '⚔️ 滿血・技能就緒再戰';
}
