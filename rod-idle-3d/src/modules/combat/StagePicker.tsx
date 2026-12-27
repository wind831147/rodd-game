import { useState } from 'react';
import { formatNum } from '../../shared/format';
import type { BiomeId } from '../../shared/types';
import { blockHeldKey, useTimedConfirm } from '../../shared/ui/useTimedConfirm';
import { useGameStore } from '../../store/gameStore';
import { isBossFightLive } from '../hero/heroBuilds';
import { OFFLINE_EFFICIENCY, computeOfflineRatePreview } from '../save/saveData';
import {
  BIOMES,
  BIOME_ORDER,
  CAMPAIGN_MAX_STAGE,
  getBiomeForStage,
  getEndlessCycle,
  getStageTier,
  getZoneDisplayName,
} from '../world/worldData';
import { getPickLabel } from './defeatReport';
import { getHpRatio, getStageArrival, isAlreadyThere, isSettledIn } from './stageArrival';

const BIOME_LIST = BIOME_ORDER.map((id) => BIOMES[id]);

/** Start, every fifth stage and the furthest one the player has reached in this biome */
function getQuickNodes(startStage: number, lastUnlocked: number): number[] {
  if (lastUnlocked < startStage) return [];
  const nodes = new Set([startStage]);
  for (let st = startStage + 4; st <= lastUnlocked; st += 5) nodes.add(st);
  nodes.add(lastUnlocked);
  return [...nodes];
}

interface StagePickerProps {
  initialStage: number;
  onClose: () => void;
}

/** Shared by the defeat screen and the stage capsule in the top bar. Offers reached stages only */
export function StagePicker({ initialStage, onClose }: StagePickerProps) {
  const maxStageReached = useGameStore((s) => s.maxStageReached);
  const hero = useGameStore((s) => s.party[0]);
  const equipped = useGameStore((s) => s.equipped);
  const mobSkillSlots = useGameStore((s) => s.skillSets.mob.slots);
  const speed = useGameStore((s) => s.speed);
  const [pickedStage, setPickedStage] = useState(() =>
    Math.max(1, Math.min(maxStageReached, initialStage)),
  );
  const isBossLive = useGameStore((s) => isBossFightLive(s));
  const isSettled = useGameStore((s) => isSettledIn(s, pickedStage));
  const isHere = useGameStore((s) => isAlreadyThere(s, pickedStage));
  const hpNote = useGameStore((s) => {
    const { hpLimit } = getStageArrival(s, pickedStage);
    if (hpLimit === null || isAlreadyThere(s, pickedStage)) return null;
    return hpLimit < getHpRatio(s)
      ? `血量會回到挑戰前的 ${Math.max(1, Math.round(hpLimit * 100))}%`
      : '換關會保留目前血量';
  });
  const selectFarmMapStage = useGameStore((s) => s.selectFarmMapStage);
  const { armedKey, press, cancel } = useTimedConfirm();
  const [cycle, setCycle] = useState<number>(() => getEndlessCycle(pickedStage));
  const [biomeId, setBiomeId] = useState<BiomeId>(() => getBiomeForStage(pickedStage).id);

  const maxCycle = getEndlessCycle(maxStageReached);
  const cycleOffset = (cycle - 1) * CAMPAIGN_MAX_STAGE;
  const biome = BIOMES[biomeId];
  const biomeStart = biome.startStage + cycleOffset;
  const biomeEnd = biome.endStage + cycleOffset;
  const lastUnlocked = Math.min(biomeEnd, maxStageReached);
  const pick = (stage: number) => {
    cancel();
    setPickedStage(stage);
  };
  const go = () => {
    onClose();
    selectFarmMapStage(pickedStage);
  };

  const farmPreview =
    pickedStage < maxStageReached && getStageTier(pickedStage) === 'normal'
      ? computeOfflineRatePreview({
          stage: pickedStage,
          hero,
          equipped,
          equippedSkillSlots: mobSkillSlots,
        })
      : null;
  const onlineScale = speed / OFFLINE_EFFICIENCY;

  return (
    <div className="defeat-map-picker" role="group" aria-label="選擇關卡">
      {maxCycle > 1 && (
        <div className="defeat-map-biomes" style={{ marginBottom: 4 }}>
          {Array.from({ length: maxCycle }, (_, idx) => {
            const c = idx + 1;
            const cStart = (c - 1) * CAMPAIGN_MAX_STAGE + 1;
            const cEnd = Math.min(c * CAMPAIGN_MAX_STAGE, maxStageReached);
            return (
              <button
                key={c}
                type="button"
                className={`defeat-biome-btn ${cycle === c ? 'active' : ''}`}
                onClick={() => {
                  setCycle(c);
                  const nextBiome = getBiomeForStage(cEnd);
                  setBiomeId(nextBiome.id);
                  pick(cEnd);
                }}
              >
                <span>{c === 1 ? '主線' : `輪迴 ${c}`}</span>
                <span className="defeat-biome-range">
                  #{cStart}–{cEnd}
                </span>
              </button>
            );
          })}
        </div>
      )}

      <div className="defeat-map-biomes">
        {BIOME_LIST.map((b) => {
          const start = b.startStage + cycleOffset;
          const end = b.endStage + cycleOffset;
          const unlocked = maxStageReached >= start;
          return (
            <button
              key={b.id}
              type="button"
              disabled={!unlocked}
              className={`defeat-biome-btn ${biomeId === b.id ? 'active' : ''}`}
              onClick={() => {
                setBiomeId(b.id);
                pick(Math.min(end, maxStageReached));
              }}
            >
              <span>{b.name}</span>
              <span className="defeat-biome-range">
                {unlocked ? `#${start}–${Math.min(end, maxStageReached)}` : '未解鎖'}
              </span>
            </button>
          );
        })}
      </div>

      <div className="defeat-stage-stepper">
        <button
          type="button"
          className="hud-btn"
          disabled={pickedStage <= biomeStart}
          onClick={() => pick(pickedStage - 1)}
        >
          −1
        </button>
        <strong className="defeat-stage-picked">
          {getZoneDisplayName(pickedStage)} 第 #{pickedStage} 關
        </strong>
        <button
          type="button"
          className="hud-btn"
          disabled={pickedStage >= lastUnlocked}
          onClick={() => pick(pickedStage + 1)}
        >
          +1
        </button>
      </div>

      <div className="defeat-quick-nodes">
        {getQuickNodes(biomeStart, lastUnlocked).map((st) => (
          <button
            key={st}
            type="button"
            className={`defeat-node-chip ${pickedStage === st ? 'active' : ''}`}
            onClick={() => pick(st)}
          >
            #{st}
          </button>
        ))}
      </div>

      {farmPreview && (
        <div className="stage-picker-note">
          預估農怪（{speed}x）：約 💰 {formatNum(Math.round(farmPreview.goldPerMinute * onlineScale))}/分 · ✨{' '}
          {formatNum(Math.round(farmPreview.expPerMinute * onlineScale))}/分
        </div>
      )}
      {hpNote && <div className="stage-picker-note">{hpNote}</div>}

      <div className="defeat-map-actions">
        <button type="button" className="hud-btn" onClick={onClose}>
          返回
        </button>
        <button
          type="button"
          className="hud-btn hud-btn-gold stage-picker-go"
          disabled={isSettled}
          onKeyDown={blockHeldKey}
          onClick={() => (isBossLive && !isHere ? press('go', go) : go())}
        >
          {isSettled
            ? '正在這一關'
            : isBossLive && !isHere && armedKey
              ? '確認離開 Boss 戰？'
              : getPickLabel(pickedStage, maxStageReached)}
        </button>
      </div>
    </div>
  );
}
