import type { CSSProperties } from 'react';
import { Html } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { Vector3, type Camera, type Object3D } from 'three';
import type { FloatingDamage } from '../../shared/types';
import { useGameStore } from '../../store/gameStore';
import { getTextScale, type GetCameraView } from '../combat/cameraViews';
import { DEBUFF_META } from '../combat/combatDebuffs';

export interface FloatingDamageNumbersProps {
  floatingDamages: FloatingDamage[];
  /** Camera of the look on screen; left out in 3D */
  getView?: GetCameraView;
}

type Vec3 = [number, number, number];

const LANE_ROW_PX = 34;
const LANE_GAP_PX = 4;
const EDGE_SHIFT_PX = 64;
/** Outline plus a little air between a number and the edge of the screen */
const EDGE_MARGIN_PX = 8;
/** Text size under the 3D camera. Always go through `getFactor`: HD-2D stands much farther away */
const DISTANCE_FACTOR = 8;
/** Half of a 「破甲！」 pill at its largest */
const DEBUFF_HALF_PX = 61;
const POISON_CALLOUT_SHIFT_PX = 116;

/** Same limit as the portrait camera in cameraViews */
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

const anchor = new Vector3();
const eye = new Vector3();

/** Where drei puts the text, but never so close to a side edge that `left` or `right` of it (px before scaling) is cut off */
function placeInsideScreen(factor: number, left: number, right: number, el: Object3D, camera: Camera, size: { width: number; height: number }): number[] {
  anchor.setFromMatrixPosition(el.matrixWorld);
  const distance = anchor.distanceTo(eye.setFromMatrixPosition(camera.matrixWorld));
  const fov = 'fov' in camera ? (camera.fov as number) : 50;
  const scale = factor / (2 * Math.tan((fov * Math.PI) / 360) * distance);
  anchor.project(camera);
  const x = ((anchor.x + 1) * size.width) / 2;
  const min = left * scale + EDGE_MARGIN_PX;
  const max = size.width - right * scale - EDGE_MARGIN_PX;
  return [Math.max(min, Math.min(max, x)), ((1 - anchor.y) * size.height) / 2];
}

/**
 * Poison and armor break of one wave often land together, so poison stands to the right of the
 * others. A row above would cover the skill names, a row below the dock of a small phone.
 */
function getCalloutShiftX(item: FloatingDamage): number {
  return item.isDebuffCallout && item.label?.includes(DEBUFF_META.poison.name) ? POISON_CALLOUT_SHIFT_PX : 0;
}

function getCalloutPosition(item: FloatingDamage, isPortrait: boolean): Vec3 {
  if (item.isKillCallout) return [item.originX ?? 0, 2.55, item.originZ ?? -2.2];
  // Beside the hero's feet, next to the lasting status row; the Boss stays uncovered
  if (item.isDebuffCallout) return isPortrait ? [-1.0, 0.05, 2.2] : [1.15, 0.6, 2.2];
  // Beside the hero's head, on the side with room. Above the head it covered the enemy's body
  return isPortrait ? [-1.1, 0.75, 2.2] : [1.35, 1.75, 2.2];
}

/** Gives text at `position` the size it has in 3D */
type GetFactor = (position: Vec3) => number;

function Callout({ item, isPortrait, getFactor }: { item: FloatingDamage; isPortrait: boolean; getFactor: GetFactor }) {
  const kind = item.isDebuffCallout ? 'debuff' : item.isSkillCallout ? 'skill' : 'kill';
  const position = getCalloutPosition(item, isPortrait);
  const factor = getFactor(position);
  return (
    <Html
      position={position}
      center
      distanceFactor={factor}
      zIndexRange={[26, 0]}
      style={{ pointerEvents: 'none' }}
      {...(kind === 'debuff' && {
        // One limit for every state, so that two of them keep their distance at the edge of the screen
        calculatePosition: (el, camera, size) =>
          placeInsideScreen(factor, DEBUFF_HALF_PX, POISON_CALLOUT_SHIFT_PX + DEBUFF_HALF_PX, el, camera, size),
      })}
    >
      <div className={`float-text float-callout is-${kind}`} style={{ '--lane-x': `${getCalloutShiftX(item)}px` } as CSSProperties}>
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
  getFactor: GetFactor;
}

function DamageNumber({ item, showCritTag, isPortrait, getFactor }: DamageNumberProps) {
  const kind = item.isPoison ? 'poison' : item.isHeroDamage ? 'hurt' : item.isCrit ? 'crit' : item.isSkill ? 'skill' : 'normal';
  const fontSize = item.isCrit ? FONT_SIZE.crit : item.isSkill ? FONT_SIZE.skill : FONT_SIZE.normal;
  const text = `${item.isHeroDamage || item.isPoison ? '-' : ''}${formatDamageNumber(item.amount)}`;
  const { x, y } = getLaneOffset(item.lane ?? 0, text, fontSize);
  // The left Boss escort stands at the edge of a phone screen
  const edgeShift = isPortrait && !item.isHeroDamage && (item.originX ?? 0) < -1.6 ? EDGE_SHIFT_PX : 0;
  // Hero damage: left of the hero. On phones the callouts stand there too, so it goes above them
  const position: Vec3 = item.isPoison
    ? [isPortrait ? 0.9 : 0.95, 1.05, 2.2]
    : item.isHeroDamage
    ? [-1.0, isPortrait ? 1.75 : 1.3, 2.2]
    : [item.originX ?? 0, 1.85, item.originZ ?? -2.2];

  const factor = getFactor(position);
  // The number grows to 1.1 times its size for a moment
  const halfWidth = Math.max(3, text.length) * fontSize * 0.33 * 1.1;

  return (
    <Html
      position={position}
      center
      distanceFactor={factor}
      zIndexRange={[20, 0]}
      style={{ pointerEvents: 'none' }}
      {...(item.isPoison && { calculatePosition: (el, camera, size) => placeInsideScreen(factor, halfWidth, halfWidth, el, camera, size) })}
    >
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

export function FloatingDamageNumbers({ floatingDamages, getView }: FloatingDamageNumbersProps) {
  const activeTab = useGameStore((s) => s.activeTab);
  const showTitleScreen = useGameStore((s) => s.showTitleScreen);
  const showSaveModal = useGameStore((s) => s.showSaveModal);
  const hasOfflineModal = useGameStore((s) => s.offlineSummary !== null);
  const aspect = useThree((s) => s.size.width / Math.max(1, s.size.height));
  const isPortrait = aspect < PORTRAIT_ASPECT;
  const getFactor: GetFactor = (position) =>
    getView ? DISTANCE_FACTOR * getTextScale(getView(aspect), aspect, position) : DISTANCE_FACTOR;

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
          <Callout key={item.id} item={item} isPortrait={isPortrait} getFactor={getFactor} />
        ) : (
          <DamageNumber key={item.id} item={item} showCritTag={item.id === newestCritId} isPortrait={isPortrait} getFactor={getFactor} />
        ),
      )}
    </group>
  );
}
