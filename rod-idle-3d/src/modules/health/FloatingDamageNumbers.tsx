import type { CSSProperties } from 'react';
import { Html } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import type { FloatingDamage } from '../../shared/types';
import { useGameStore } from '../../store/gameStore';

export interface FloatingDamageNumbersProps {
  floatingDamages: FloatingDamage[];
}

type Vec3 = [number, number, number];

const LANE_ROW_PX = 34;
const LANE_GAP_PX = 4;
const EDGE_SHIFT_PX = 64;
/** Same limit as the portrait camera in BattleScene */
const PORTRAIT_ASPECT = 0.72;

const FONT_SIZE = { crit: 26, skill: 22, normal: 18 };

function formatDamageNumber(amount: number): string {
  const rounded = Math.max(0, Math.round(amount));
  if (rounded >= 1_000_000) return `${(rounded / 1_000_000).toFixed(1)}M`;
  if (rounded >= 10_000) return `${(rounded / 1_000).toFixed(1)}K`;
  return rounded.toLocaleString();
}

/**
 * Two columns by two rows and a fifth place on top. Both columns start at the middle, so two
 * numbers in one row touch but never overlap, however long they are.
 */
function getLaneOffset(lane: number, text: string, fontSize: number): { x: number; y: number } {
  if (lane === 4) return { x: 0, y: -2 * LANE_ROW_PX };
  const halfWidth = (text.length * fontSize * 0.6) / 2 + LANE_GAP_PX;
  return { x: lane % 2 === 0 ? -halfWidth : halfWidth, y: -Math.floor(lane / 2) * LANE_ROW_PX };
}

function getCalloutPosition(item: FloatingDamage, isPortrait: boolean): Vec3 {
  if (item.isKillCallout) return [item.originX ?? 0, 2.55, item.originZ ?? -2.2];
  // Beside the hero's feet, next to the lasting status row; the Boss stays uncovered
  if (item.isDebuffCallout) return isPortrait ? [-1.0, 0.05, 2.2] : [1.15, 0.6, 2.2];
  // Beside the hero's head, on the side with room. Above the head it covered the enemy's body
  return isPortrait ? [-1.1, 0.75, 2.2] : [1.35, 1.75, 2.2];
}

function Callout({ item, isPortrait }: { item: FloatingDamage; isPortrait: boolean }) {
  const kind = item.isDebuffCallout ? 'debuff' : item.isSkillCallout ? 'skill' : 'kill';
  return (
    <Html
      position={getCalloutPosition(item, isPortrait)}
      center
      distanceFactor={8}
      zIndexRange={[26, 0]}
      style={{ pointerEvents: 'none' }}
    >
      <div className={`float-text float-callout is-${kind}`}>
        <div className="float-callout-pill">
          {kind === 'debuff' && (item.label ?? '☠️ 負面狀態！')}
          {kind === 'skill' && `⚡ ${item.label ?? '技能施放！'}`}
          {kind === 'kill' && (item.label ?? '⚔️ 擊倒！')}
        </div>
        {kind === 'kill' && <div className="float-callout-gold">+💰 {formatDamageNumber(item.amount)}</div>}
      </div>
    </Html>
  );
}

interface DamageNumberProps {
  item: FloatingDamage;
  showCritTag: boolean;
  isPortrait: boolean;
}

function DamageNumber({ item, showCritTag, isPortrait }: DamageNumberProps) {
  const kind = item.isHeroDamage ? 'hurt' : item.isCrit ? 'crit' : item.isSkill ? 'skill' : 'normal';
  const fontSize = item.isCrit ? FONT_SIZE.crit : item.isSkill ? FONT_SIZE.skill : FONT_SIZE.normal;
  const text = `${item.isHeroDamage ? '-' : ''}${formatDamageNumber(item.amount)}`;
  const { x, y } = getLaneOffset(item.lane ?? 0, text, fontSize);
  // The left Boss escort stands at the edge of a phone screen
  const edgeShift = isPortrait && !item.isHeroDamage && (item.originX ?? 0) < -1.6 ? EDGE_SHIFT_PX : 0;
  // Hero damage: left of the hero. On phones the callouts stand there too, so it goes above them
  const position: Vec3 = item.isHeroDamage
    ? [-1.0, isPortrait ? 1.75 : 1.3, 2.2]
    : [item.originX ?? 0, 1.85, item.originZ ?? -2.2];

  return (
    <Html position={position} center distanceFactor={8} zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
      <div
        className={`float-text float-number is-${kind}`}
        style={{ fontSize, '--lane-x': `${x + edgeShift}px`, '--lane-y': `${y}px` } as CSSProperties}
      >
        {(showCritTag || item.label) && (
          <span className="float-number-tag">{showCritTag ? 'CRIT!' : item.label}</span>
        )}
        {text}
      </div>
    </Html>
  );
}

export function FloatingDamageNumbers({ floatingDamages }: FloatingDamageNumbersProps) {
  const activeTab = useGameStore((s) => s.activeTab);
  const showTitleScreen = useGameStore((s) => s.showTitleScreen);
  const showSaveModal = useGameStore((s) => s.showSaveModal);
  const hasOfflineModal = useGameStore((s) => s.offlineSummary !== null);
  const isPortrait = useThree((s) => s.size.width / Math.max(1, s.size.height) < PORTRAIT_ASPECT);

  if (activeTab !== null || showTitleScreen || showSaveModal || hasOfflineModal) {
    return null;
  }

  // One tag at a time: a whirlwind crit on three enemies would print it three times
  let newestCritId: number | null = null;
  // Skill names share one place beside the hero, so a new one replaces the last
  let newestSkillId: number | null = null;
  for (const d of floatingDamages) {
    if (d.isSkillCallout) newestSkillId = d.id;
    else if (d.isCrit && !d.isHeroDamage) newestCritId = d.id;
  }

  return (
    <group name="floating-damage-numbers">
      {floatingDamages.map((item) =>
        item.isSkillCallout && item.id !== newestSkillId ? null : item.isSkillCallout || item.isKillCallout || item.isDebuffCallout ? (
          <Callout key={item.id} item={item} isPortrait={isPortrait} />
        ) : (
          <DamageNumber key={item.id} item={item} showCritTag={item.id === newestCritId} isPortrait={isPortrait} />
        ),
      )}
    </group>
  );
}
