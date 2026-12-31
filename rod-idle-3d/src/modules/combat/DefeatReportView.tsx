import { useState } from 'react';
import type { DefeatReport } from '../../shared/types';
import { formatNum } from '../../shared/format';
import { blockHeldKey } from '../../shared/ui/useTimedConfirm';
import { useGameStore } from '../../store/gameStore';
import { SalvageUndoBar } from '../equipment/SalvageUndoBar';
import { AFFIX_META, getMegaBossRequiredAffix } from '../equipment/equipmentAffixes';
import { RARITY_ORDER } from '../equipment/equipmentData';
import { TRAIT_META } from '../enemies/enemyTraits';
import { MOB_ROLE_META } from '../enemies/mobRoles';
import { getAppliedBuildId } from '../hero/heroBuilds';
import { describeTraitPlacement, getTraitBuildLabel } from '../hero/traitBuild';
import { DEBUFF_META } from './combatDebuffs';
import {
  getBossRecordText,
  getDefeatSuggestions,
  getDefeatSummary,
  getDefeatVerdict,
  type DefeatSuggestion,
} from './defeatReport';

function DefeatSuggestionList({ report }: { report: DefeatReport }) {
  const [doneText, setDoneText] = useState<string | null>(null);
  const hero = useGameStore((s) => s.party[0]);
  const isFarmingFallback = useGameStore((s) => s.isFarmingFallback);
  const gold = useGameStore((s) => s.gold);
  const materials = useGameStore((s) => s.materials);
  const maxStageReached = useGameStore((s) => s.maxStageReached);
  const dismantleRarities = useGameStore((s) => s.dismantleRarities);
  const equipped = useGameStore((s) => s.equipped);
  const inventory = useGameStore((s) => s.inventory);
  const skillSets = useGameStore((s) => s.skillSets);
  const learnedSkills = useGameStore((s) => s.learnedSkills);
  const setTab = useGameStore((s) => s.setTab);
  const autoEquipBest = useGameStore((s) => s.autoEquipBest);
  const equipAffixItem = useGameStore((s) => s.equipAffixItem);
  const placeBuildPointsByTrait = useGameStore((s) => s.placeBuildPointsByTrait);
  const openBossCard = useGameStore((s) => s.openBossCard);
  const dismantleByRarities = useGameStore((s) => s.dismantleByRarities);
  const retreatToSafeFarm = useGameStore((s) => s.retreatToSafeFarm);

  // Right after a fix here the next step is a retry, so the farm fallback would be wrong advice
  const suggestions = getDefeatSuggestions(report, {
    hero, isFarmingFallback, gold, materials, maxStageReached, dismantleRarities, equipped, inventory, skillSets, learnedSkills,
  }).filter((item) => !(doneText && item.id === 'farm'));

  const run = ({ action }: DefeatSuggestion) => {
    if (action === 'equip_affix') {
      const req = getMegaBossRequiredAffix(report.stage);
      if (req && equipAffixItem(req)) {
        const meta = AFFIX_META[req];
        setDoneText(`✅ 已穿戴【${meta.shortLabel}】，${meta.sealName}已破除`);
      }
    } else if (action === 'place_by_trait' && report.trait) {
      const buildId = getAppliedBuildId(hero.builds, report.stage);
      const { points, capNote } = describeTraitPlacement(
        hero.builds[buildId],
        report.trait,
        hero.level,
      );
      placeBuildPointsByTrait(buildId, report.trait);
      setDoneText(`✅ 已放入：${points}${capNote ? `。${capNote}` : ''}`);
    } else if (action === 'auto_equip') {
      autoEquipBest();
      setDoneText('✅ 已穿上更強的裝備');
    } else if (action === 'open_boss_card') {
      // Unarmed: a quick second tap here must not spend gold before the price was read
      openBossCard('open');
    } else if (action === 'dismantle') {
      dismantleByRarities(RARITY_ORDER.filter((r) => dismantleRarities[r]));
      setDoneText(null);
    } else if (action === 'open_craft') {
      setTab('craft');
    } else if (action === 'open_skills') {
      setTab('skills');
    } else if (action === 'open_hero') {
      setTab('hero');
    } else {
      retreatToSafeFarm();
    }
  };

  return (
    <div className="defeat-suggestions">
      <div className="defeat-suggestions-title">💡 下一步可以做</div>
      {suggestions.map((item) => (
        <div key={item.id} className="defeat-suggestion">
          <span className="defeat-suggestion-text">{item.text}</span>
          <button
            type="button"
            className="hud-btn hud-btn-gold defeat-suggestion-btn"
            data-suggestion={item.id}
            onKeyDown={blockHeldKey}
            onClick={() => run(item)}
          >
            {item.button}
          </button>
        </div>
      ))}
      <SalvageUndoBar />
      {doneText && <div className="defeat-suggestion-done">{doneText}，可以再戰一次</div>}
    </div>
  );
}

/** Why the fight was lost and what to do next */
export function DefeatReportView({ report }: { report: DefeatReport }) {
  const recordText = useGameStore((s) => getBossRecordText(report, s.bossRecord));
  const meta = report.trait ? TRAIT_META[report.trait] : null;
  const role = report.killerRole ? MOB_ROLE_META[report.killerRole] : null;
  return (
    <div className="defeat-report">
      {report.bossHpPct !== null ? (
        <div className="defeat-boss-left">
          <div className="defeat-boss-track">
            <div className="defeat-boss-fill" style={{ width: `${report.bossHpPct}%` }} />
          </div>
          <span className="defeat-boss-pct">Boss 剩 {report.bossHpPct}%</span>
        </div>
      ) : (
        <div className="defeat-wave-line">
          第 {report.wave}/{report.wavesInStage} 波，還剩 {report.enemiesLeft} 隻敵人
        </div>
      )}
      <div className="defeat-verdict">{getDefeatVerdict(report)}</div>
      {recordText && <div className="defeat-record">{recordText}</div>}

      {meta && report.trait && (
        <div className={`defeat-trait trait-${meta.id}`}>
          <strong>
            {meta.icon} {meta.name}
          </strong>
          <span>{meta.bossEffect}</span>
          <span className="defeat-trait-counter">對策：多點{getTraitBuildLabel(report.trait)}</span>
        </div>
      )}

      <div className="defeat-last-hit">
        {report.bossHpPct === null && '這一波'}撐了 {report.fightSeconds} 秒，倒在
        {report.killerName !== report.enemyName && `${report.killerName}的`}
        「{report.lastHitName}」
        <strong>
          −{formatNum(report.lastHitAmount)}（最大生命 {report.lastHitPct}%）
        </strong>
      </div>
      {role && (
        <div className="defeat-last-hit">
          {role.icon} {role.name}：{role.effect}
        </div>
      )}
      {report.statuses.length > 0 && (
        <div className="defeat-last-hit">
          倒下時身上有 {report.statuses.map((id) => `${DEBUFF_META[id].icon} ${DEBUFF_META[id].name}`).join('、')}
        </div>
      )}

      <DefeatSuggestionList report={report} />
    </div>
  );
}

/** Same finding in one line, for the bars shown while a panel is open */
export function DefeatSummaryLine() {
  const report = useGameStore((s) => s.defeatReport);
  if (!report) return null;
  return <span className="defeat-summary-line">{getDefeatSummary(report)}</span>;
}
