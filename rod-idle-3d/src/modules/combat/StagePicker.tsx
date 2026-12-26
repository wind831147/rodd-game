import { useState } from 'react';
import type { BiomeId } from '../../shared/types';
import { blockHeldKey, useTimedConfirm } from '../../shared/ui/useTimedConfirm';
import { useGameStore } from '../../store/gameStore';
import { isBossFightLive } from '../hero/heroBuilds';
import { BIOMES, getBiomeForStage } from '../world/worldData';
import { getPickLabel } from './defeatReport';
import { getHpRatio, getStageArrival, isAlreadyThere, isSettledIn } from './stageArrival';

const BIOME_LIST = [BIOMES.forest, BIOMES.desert, BIOMES.icefield];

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
  const [biomeId, setBiomeId] = useState<BiomeId>(() => getBiomeForStage(pickedStage).id);

  const biome = BIOMES[biomeId];
  const lastUnlocked = Math.min(biome.endStage, maxStageReached);
  const pick = (stage: number) => {
    cancel();
    setPickedStage(stage);
  };
  const go = () => {
    onClose();
    selectFarmMapStage(pickedStage);
  };

  return (
    <div className="defeat-map-picker" role="group" aria-label="選擇關卡">
      <div className="defeat-map-biomes">
        {BIOME_LIST.map((b) => {
          const unlocked = maxStageReached >= b.startStage;
          return (
            <button
              key={b.id}
              type="button"
              disabled={!unlocked}
              className={`defeat-biome-btn ${biomeId === b.id ? 'active' : ''}`}
              onClick={() => {
                setBiomeId(b.id);
                pick(Math.min(b.endStage, maxStageReached));
              }}
            >
              <span>{b.name}</span>
              <span className="defeat-biome-range">
                {unlocked ? `#${b.startStage}–${Math.min(b.endStage, maxStageReached)}` : '未解鎖'}
              </span>
            </button>
          );
        })}
      </div>

      <div className="defeat-stage-stepper">
        <button
          type="button"
          className="hud-btn"
          disabled={pickedStage <= biome.startStage}
          onClick={() => pick(pickedStage - 1)}
        >
          −1
        </button>
        <strong className="defeat-stage-picked">
          {biome.name} 第 #{pickedStage} 關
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
        {getQuickNodes(biome.startStage, lastUnlocked).map((st) => (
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
