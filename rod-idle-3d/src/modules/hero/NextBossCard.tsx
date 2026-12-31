import { useEffect, useRef } from 'react';
import { formatNum } from '../../shared/format';
import type { EnemyTraitId, SkillId } from '../../shared/types';
import { blockHeldKey, useTimedConfirm } from '../../shared/ui/useTimedConfirm';
import { useGameStore } from '../../store/gameStore';
import { TRAIT_META, getBossTrait } from '../enemies/enemyTraits';
import {
  AFFIX_META,
  findBestBagItemWithAffix,
  getActiveAffixes,
  getMegaBossRequiredAffix,
} from '../equipment/equipmentAffixes';
import { describeSkills, recommendSkills } from '../skills/skillSets';
import { SKILLS } from '../skills/skillsData';
import { SWAP_COOLDOWN_NOTE } from '../skills/skillGuide';
import { getBossPlan, type RebuildPlan } from './bossPlan';
import { isBossFightLive } from './heroBuilds';
import { RESET_BLOCK_TEXT, TOGGLE_BLOCK_TEXT } from './HeroBuildBar';
import {
  describeBuild,
  describeTraitPlacement,
  getNextBossStage,
  getTraitBuildLabel,
} from './traitBuild';

const BLOCK_TEXT = { ...RESET_BLOCK_TEXT, ...TOGGLE_BLOCK_TEXT };

const TRAIT_REASON: Record<EnemyTraitId, string> = {
  armor: '原理：岩甲會抵銷小額連擊，靠裂甲突刺破甲＋高單發傷害貫穿。',
  flurry: '原理：裂傷依最大生命 % 扣血，撐高防禦可減傷，盲目堆血反而更痛。',
  crush: '原理：重擊技能極痛且具前搖，不動壁壘可自動舉盾擋下大半技傷。',
  regen: '原理：裂甲突刺可壓制 60% 再生回血，搭配高輸出火力壓過回血線。',
  thorns: '原理：技能命中會反震自身，撐高防禦並帶不動壁壘＋蓄力處決斬（或裂甲突刺）大幅壓低反震並快速擊破。',
  berserk: '原理：半血以下攻擊與攻速飆升，帶震地柄擊退條緩速＋不動壁壘擋下狂暴技能。',
};

function getRebuildLabel(
  { preview, block }: RebuildPlan,
  traitName: string,
  gold: number,
  isArmed: boolean,
): string {
  if (block === 'gold') return `重配還差 💰 ${formatNum(Math.ceil(preview.fee - gold))}`;
  if (block) return BLOCK_TEXT[block];
  const isSkillsOnly = !preview.isEnabling && !preview.isResetting;
  const price =
    preview.fee > 0 ? `💰 ${formatNum(preview.fee)}` : preview.isResetting ? '首次免費' : '免費';
  // The price is repeated, because this press spends it
  if (isArmed) return `再按一次確認（${price}）`;
  if (isSkillsOnly) return `換成推薦技能（${price}）`;
  if (!preview.isResetting) return `啟用 Boss 配點（${price}）`;
  return preview.isEnabling
    ? `啟用 Boss 配點並依${traitName}配好（${price}）`
    : `依${traitName}重配（${price}）`;
}

/** What the next Boss does, what beats it, and the one step that prepares for it */
export function NextBossCard() {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const hero = useGameStore((s) => s.party[0]);
  const equipped = useGameStore((s) => s.equipped);
  const inventory = useGameStore((s) => s.inventory);
  const skillSets = useGameStore((s) => s.skillSets);
  const gold = useGameStore((s) => s.gold);
  const stage = useGameStore((s) => s.stage);
  const pendingStage = useGameStore((s) => s.pendingStage);
  const combatPhase = useGameStore((s) => s.combatPhase);
  const isInBossFight = useGameStore(isBossFightLive);
  const bossStage = useGameStore(getNextBossStage);
  const request = useGameStore((s) => s.bossCardRequest);
  const openBossCard = useGameStore((s) => s.openBossCard);
  const placeBuildPointsByTrait = useGameStore((s) => s.placeBuildPointsByTrait);
  const rebuildForTrait = useGameStore((s) => s.rebuildForTrait);
  const equipAffixItem = useGameStore((s) => s.equipAffixItem);
  const setTab = useGameStore((s) => s.setTab);
  const { armedKey, press } = useTimedConfirm();

  const trait = getBossTrait(bossStage);
  const plan = trait
    ? getBossPlan(hero, skillSets, bossStage, trait, gold, { stage, pendingStage, combatPhase })
    : null;
  const canRebuild = plan?.kind === 'rebuild' && plan.plan.block === null;
  const run = () => {
    if (trait && plan?.kind === 'rebuild') rebuildForTrait(plan.buildId, trait);
  };
  const armKey = `rebuild-${bossStage}`;

  // Coming from the Boss label or the defeat screen
  useEffect(() => {
    if (!request) return;
    cardRef.current?.scrollIntoView({ block: 'nearest' });
    openBossCard(null);
  });

  if (!trait || !plan) {
    return (
      <div ref={cardRef} className="next-boss-card">
        <div className="next-boss-head">
          <strong>👑 第 {bossStage} 關 Boss</strong>
          <span>沒有特性，照平常配點即可</span>
        </div>
      </div>
    );
  }

  const meta = TRAIT_META[trait];
  const isArmed = canRebuild && armedKey === armKey;
  const requiredAffix = getMegaBossRequiredAffix(bossStage);
  const affixMeta = requiredAffix ? AFFIX_META[requiredAffix] : null;
  const hasWornAffix = requiredAffix ? getActiveAffixes(equipped).has(requiredAffix) : false;
  const bagAffixItem =
    requiredAffix && !hasWornAffix ? findBestBagItemWithAffix(inventory, requiredAffix) : null;

  return (
    <div ref={cardRef} className={`next-boss-card is-${plan.kind} ${isArmed ? 'is-armed' : ''}`}>
      <div className="next-boss-head">
        <strong>
          👑 第 {bossStage} 關 Boss：{meta.icon} {meta.name}
        </strong>
        <span>{meta.bossEffect}</span>
      </div>
      {affixMeta && requiredAffix && (
        <div className={`next-boss-seal-row ${hasWornAffix ? 'is-ready' : 'is-missing'}`}>
          <span className="next-boss-seal-text">
            {hasWornAffix ? (
              <>
                ✅ 已穿戴 <strong style={{ color: affixMeta.color }}>{affixMeta.shortLabel}</strong>（可破除{' '}
                {affixMeta.sealName}）
              </>
            ) : bagAffixItem ? (
              <>
                🎒 背包已有 <strong style={{ color: affixMeta.color }}>{affixMeta.shortLabel}</strong>（
                {bagAffixItem.name}，破除 {affixMeta.sealName}）
              </>
            ) : (
              <>
                🔒 缺少 <strong style={{ color: affixMeta.color }}>{affixMeta.shortLabel}</strong>（
                {affixMeta.biomeName}紫／金裝，破除 {affixMeta.sealName}）
              </>
            )}
          </span>
          {!hasWornAffix && bagAffixItem && (
            <button
              type="button"
              className="hud-btn hud-btn-gold next-boss-seal-btn"
              onClick={() => equipAffixItem(requiredAffix)}
            >
              ⚡ 一鍵穿戴破盾裝
            </button>
          )}
          {!hasWornAffix && !bagAffixItem && (
            <button
              type="button"
              className="hud-btn next-boss-seal-btn"
              onClick={() => setTab('craft')}
            >
              ⚒️ 前往製作
            </button>
          )}
        </div>
      )}
      <div className="next-boss-counter">
        <span>
          對策：多點<strong>{getTraitBuildLabel(trait)}</strong>
        </span>
        <span className="next-boss-skills">
          帶<SkillNames ids={recommendSkills(trait, hero.level)} />
          {plan.kind === 'fit' && <span className="next-boss-fit">✅ 已適合</span>}
        </span>
      </div>
      <div style={{ fontSize: 11, color: '#cbd5e1', lineHeight: 1.35 }}>{TRAIT_REASON[trait]}</div>

      {plan.kind === 'place' && (
        <PlaceStep
          text={describeTraitPlacement(hero.builds[plan.buildId], trait, hero.level)}
          onPlace={() => placeBuildPointsByTrait(plan.buildId, trait)}
        />
      )}
      {plan.kind === 'rebuild' && (
        <>
          {(plan.plan.preview.isEnabling || plan.plan.preview.isResetting) && (
            <div className="next-boss-preview">
              配好後 <strong>{describeBuild(plan.plan.preview.after)}</strong>（現在{' '}
              {plan.plan.preview.before.atkLevel}／{plan.plan.preview.before.hpLevel}／
              {plan.plan.preview.before.defLevel}）
            </div>
          )}
          {plan.plan.preview.skills && (
            <div className="next-boss-preview">
              技能換成 <strong>{describeSkills(plan.plan.preview.skills.slots)}</strong>
              ，技能點平均分給這幾招（現在{' '}
              {describeSkills(skillSets[plan.buildId].slots) || '沒有帶技能'}）
            </div>
          )}
          {isInBossFight && canRebuild && plan.plan.preview.skills && (
            <div className="next-boss-preview">{SWAP_COOLDOWN_NOTE}</div>
          )}
          {plan.plan.postponed && (
            <div className="next-boss-preview next-boss-postponed">
              屬性另外重配：
              {plan.plan.postponed.block === 'gold'
                ? `還差 💰 ${formatNum(Math.ceil(plan.plan.postponed.fee - gold))}`
                : BLOCK_TEXT[plan.plan.postponed.block]}
            </div>
          )}
          <button
            type="button"
            className="hud-btn hud-btn-gold next-boss-btn"
            disabled={!canRebuild}
            onKeyDown={blockHeldKey}
            onClick={() => press(armKey, run)}
          >
            {getRebuildLabel(plan.plan, meta.name, gold, isArmed)}
          </button>
        </>
      )}
    </div>
  );
}

function SkillNames({ ids }: { ids: SkillId[] }) {
  return ids.map((id) => (
    <span key={id} className="next-boss-skill">
      <img src={SKILLS[id].icon} alt="" />
      {SKILLS[id].name}
    </span>
  ));
}

function PlaceStep({
  text,
  onPlace,
}: {
  text: { points: string; capNote: string | null };
  onPlace: () => void;
}) {
  return (
    <>
      <div className="next-boss-preview">
        自由點將放入 <strong>{text.points}</strong>
        {text.capNote && `（${text.capNote}）`}
      </div>
      <button
        type="button"
        className="hud-btn hud-btn-gold next-boss-btn"
        onKeyDown={blockHeldKey}
        onClick={onPlace}
      >
        依特性放點（免費）
      </button>
    </>
  );
}
