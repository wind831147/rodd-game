import { useEffect, useState } from 'react';
import { formatNum } from '../../shared/format';
import type { HeroBuildId, HeroState } from '../../shared/types';
import { useEscLayer } from '../../shared/ui/useEscLayer';
import { blockHeldKey } from '../../shared/ui/useTimedConfirm';
import { useGameStore } from '../../store/gameStore';
import { BuildTabs } from './BuildTabs';
import {
  BUILD_LABEL,
  getBossToggleBlock,
  getResetBlock,
  getResetFee,
  isBossFightLive,
  type BossToggleBlock,
  type ResetBlock,
} from './heroBuilds';
import { getNextBossTraitFor, isBuildMismatched } from './traitBuild';

export const RESET_BLOCK_TEXT: Record<ResetBlock, string> = {
  boss_fight: 'Boss 戰中無法重新配點',
  nothing_placed: '目前沒有可收回的點數',
  over_cap: '角色等級不足，收回後會放不回去',
  gold: '金幣不足',
};

export const TOGGLE_BLOCK_TEXT: Record<BossToggleBlock, string> = {
  boss_fight: 'Boss 戰中無法切換',
  unplaced_points: '請先把小怪配點的自由點放完',
};

interface HeroBuildBarProps {
  hero: HeroState;
  gold: number;
  selected: HeroBuildId;
  applied: HeroBuildId;
  onSelect: (id: HeroBuildId) => void;
}

/** Build tabs, free points and the re-allocate button with its fee confirmation */
export function HeroBuildBar({ hero, gold, selected, applied, onSelect }: HeroBuildBarProps) {
  const [confirming, setConfirming] = useState(false);
  useEscLayer(confirming, () => setConfirming(false));
  const stage = useGameStore((s) => s.stage);
  const pendingStage = useGameStore((s) => s.pendingStage);
  const combatPhase = useGameStore((s) => s.combatPhase);
  const bossTrait = useGameStore((s) => getNextBossTraitFor(s, selected));
  const resetBuild = useGameStore((s) => s.resetBuild);
  const setBossBuildEnabled = useGameStore((s) => s.setBossBuildEnabled);

  useEffect(() => setConfirming(false), [selected]);

  const { builds } = hero;
  const position = { stage, pendingStage, combatPhase };
  const canEdit = selected === 'mob' || builds.bossEnabled;
  const free = builds[selected].free;
  const fee = getResetFee(hero);
  const block = getResetBlock(hero, selected, gold, position);
  const isNearAdvice =
    bossTrait !== null && !isBuildMismatched(builds[selected], bossTrait, hero.level);
  const feeText = builds.freeResetUsed ? `💰 ${formatNum(fee)}` : '首次免費';

  return (
    <div className="hero-build-bar">
      <BuildTabs
        label="配點切換"
        builds={builds}
        free={{ mob: builds.mob.free, boss: builds.boss.free }}
        selected={selected}
        applied={applied}
        onSelect={onSelect}
      />

      {canEdit && !confirming && (
        <div className="hero-build-tools">
          <span className={`hero-build-free ${free > 0 ? 'has-free' : ''}`}>自由點 {free}</span>
          <button
            type="button"
            className="hud-btn hero-build-reset-btn"
            disabled={block !== null && block !== 'gold'}
            title={block ? RESET_BLOCK_TEXT[block] : '收回攻擊、生命、防禦點數，重新分配'}
            onClick={() => setConfirming(true)}
          >
            🔄 重新配點（{feeText}）
          </button>
          {selected === 'boss' && (
            <button
              type="button"
              className="hud-btn hero-build-off-btn"
              disabled={isBossFightLive(position)}
              onClick={() => setBossBuildEnabled(false)}
            >
              停用
            </button>
          )}
        </div>
      )}

      {canEdit && confirming && (
        <div className="hero-build-confirm" role="alertdialog" aria-label="確認重新配點">
          <span className="hero-build-confirm-text">
            {block
              ? `${RESET_BLOCK_TEXT[block]}${block === 'gold' ? `，需要 💰 ${formatNum(fee)}` : ''}`
              : `收回「${BUILD_LABEL[selected]}」的攻擊、生命、防禦點數？費用：${feeText}`}
            {!block && isNearAdvice && (
              <strong className="hero-build-near-advice">目前已接近建議配點</strong>
            )}
          </span>
          <div className="hero-build-confirm-actions">
            <button type="button" className="hud-btn" onClick={() => setConfirming(false)}>
              取消
            </button>
            <button
              type="button"
              className="hud-btn hud-btn-gold"
              disabled={block !== null}
              onKeyDown={blockHeldKey}
              onClick={() => {
                resetBuild(selected);
                setConfirming(false);
              }}
            >
              確認
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Shown on the Boss tab while the Boss build is switched off */
export function BossBuildIntro({ hero }: { hero: HeroState }) {
  const stage = useGameStore((s) => s.stage);
  const pendingStage = useGameStore((s) => s.pendingStage);
  const combatPhase = useGameStore((s) => s.combatPhase);
  const setBossBuildEnabled = useGameStore((s) => s.setBossBuildEnabled);
  const block = getBossToggleBlock(hero.builds, { stage, pendingStage, combatPhase });

  return (
    <div className="hero-build-intro">
      <strong>👑 為 Boss 準備另一套配點與技能</strong>
      <p>
        啟用後，每 10 關的 Boss 會自動套用這套攻擊、生命、防禦配點與三招技能，其他關卡使用小怪那套，切換免費。
        暴擊與攻速由兩套共用。
      </p>
      <p>
        {hero.builds.bossSplit
          ? '先前的 Boss 配點與技能仍保留，重新啟用即可套用。'
          : '一開始會複製目前的小怪配點與技能；之後每買一級，另一套也會得到 1 點自由點，技能點則兩套各有一份。'}
      </p>
      <button
        type="button"
        className="hud-btn hud-btn-gold"
        disabled={block !== null}
        onClick={() => setBossBuildEnabled(true)}
      >
        {block ? TOGGLE_BLOCK_TEXT[block] : '啟用 Boss 配點'}
      </button>
    </div>
  );
}
