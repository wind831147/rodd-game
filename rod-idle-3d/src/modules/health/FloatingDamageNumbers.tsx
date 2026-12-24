import { useEffect, useMemo } from 'react';
import { Html } from '@react-three/drei';
import type { FloatingDamage } from '../../shared/types';
import { useGameStore } from '../../store/gameStore';

export interface FloatingDamageNumbersProps {
  floatingDamages: FloatingDamage[];
}

const FLOAT_STYLE_ID = 'rod-combat-vfx-float-style';

function ensureFloatKeyframes(): void {
  if (typeof document === 'undefined') return;
  if (document.getElementById(FLOAT_STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = FLOAT_STYLE_ID;
  style.textContent = `
    @keyframes rodFloatUpFade {
      0% {
        opacity: 0;
        transform: translate(-50%, 8px) scale(0.75);
      }
      16% {
        opacity: 1;
        transform: translate(-50%, -6px) scale(1.12);
      }
      35% {
        opacity: 1;
        transform: translate(-50%, -18px) scale(1);
      }
      100% {
        opacity: 0;
        transform: translate(-50%, -56px) scale(0.92);
      }
    }
  `;
  document.head.appendChild(style);
}

function formatDamageNumber(amount: number): string {
  const rounded = Math.max(0, Math.round(amount));
  if (rounded >= 1_000_000) return `${(rounded / 1_000_000).toFixed(1)}M`;
  if (rounded >= 10_000) return `${(rounded / 1_000).toFixed(1)}K`;
  return rounded.toLocaleString();
}

function FloatingDamageItem({ item }: { item: FloatingDamage }) {
  const position = useMemo<[number, number, number]>(() => {
    if (item.isSkillCallout) {
      return [0, 2.72, 2.2];
    }
    if (item.isDebuffCallout) {
      return [0, 2.38, 2.2];
    }
    if (item.isKillCallout) {
      return [item.originX ?? 0, 2.55, item.originZ ?? -2.2];
    }
    const jitterX = (((item.id * 53) % 7) - 3) * 0.08;
    const jitterY = ((item.id * 29) % 4) * 0.08;
    if (item.isHeroDamage) {
      return [jitterX, 1.75 + jitterY, 2.2];
    }
    return [(item.originX ?? 0) + jitterX, 1.85 + jitterY, item.originZ ?? -2.2];
  }, [item.id, item.isDebuffCallout, item.isHeroDamage, item.isKillCallout, item.isSkillCallout, item.originX, item.originZ]);

  if (item.isDebuffCallout) {
    return (
      <Html position={position} center distanceFactor={8} zIndexRange={[27, 0]} style={{ pointerEvents: 'none' }}>
        <div
          style={{
            pointerEvents: 'none',
            userSelect: 'none',
            whiteSpace: 'nowrap',
            textAlign: 'center',
            fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
            animation: 'rodFloatUpFade 1.15s ease-out forwards',
          }}
        >
          <div
            style={{
              display: 'inline-block',
              padding: '4px 12px',
              borderRadius: '999px',
              background: 'linear-gradient(135deg, rgba(147, 51, 234, 0.94), rgba(225, 29, 72, 0.94))',
              border: '1.5px solid #f9a8d4',
              color: '#ffffff',
              fontWeight: 900,
              fontSize: '14px',
              letterSpacing: '0.06em',
              boxShadow: '0 4px 18px rgba(225, 29, 72, 0.55)',
              textShadow: '0 1px 4px rgba(0, 0, 0, 0.8)',
            }}
          >
            {item.label ?? '☠️ 負面狀態！'}
          </div>
        </div>
      </Html>
    );
  }

  if (item.isSkillCallout) {
    return (
      <Html position={position} center distanceFactor={8} zIndexRange={[26, 0]} style={{ pointerEvents: 'none' }}>
        <div
          style={{
            pointerEvents: 'none',
            userSelect: 'none',
            whiteSpace: 'nowrap',
            textAlign: 'center',
            fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
            animation: 'rodFloatUpFade 1.05s ease-out forwards',
          }}
        >
          <div
            style={{
              display: 'inline-block',
              padding: '4px 12px',
              borderRadius: '999px',
              background: 'linear-gradient(135deg, rgba(14, 165, 233, 0.94), rgba(245, 158, 11, 0.94))',
              border: '1.5px solid #fef08a',
              color: '#ffffff',
              fontWeight: 900,
              fontSize: '15px',
              letterSpacing: '0.08em',
              boxShadow: '0 4px 18px rgba(56, 189, 248, 0.55)',
              textShadow: '0 1px 4px rgba(0, 0, 0, 0.78)',
            }}
          >
            ⚡ {item.label ?? '技能施放！'}
          </div>
        </div>
      </Html>
    );
  }

  if (item.isKillCallout) {
    return (
      <Html position={position} center distanceFactor={8} zIndexRange={[25, 0]} style={{ pointerEvents: 'none' }}>
        <div
          style={{
            pointerEvents: 'none',
            userSelect: 'none',
            whiteSpace: 'nowrap',
            textAlign: 'center',
            fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
            animation: 'rodFloatUpFade 1.2s ease-out forwards',
          }}
        >
          <div
            style={{
              display: 'inline-block',
              padding: '3px 10px',
              borderRadius: '999px',
              background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.92), rgba(245, 158, 11, 0.92))',
              border: '1.5px solid #fef08a',
              color: '#ffffff',
              fontWeight: 900,
              fontSize: '15px',
              letterSpacing: '0.06em',
              boxShadow: '0 4px 16px rgba(245, 158, 11, 0.55)',
              textShadow: '0 1px 4px rgba(0, 0, 0, 0.65)',
            }}
          >
            {item.label ?? '⚔️ 擊倒！'}
          </div>
          <div
            style={{
              marginTop: '2px',
              fontSize: '13px',
              fontWeight: 900,
              color: '#fde047',
              textShadow: '0 2px 6px rgba(0, 0, 0, 0.95)',
            }}
          >
            +💰 {formatDamageNumber(item.amount)}
          </div>
        </div>
      </Html>
    );
  }

  const color = item.isHeroDamage
    ? '#f87171'
    : item.isCrit
      ? '#fbbf24'
      : item.isSkill
        ? '#38bdf8'
        : '#ffffff';

  const fontSize = item.isCrit ? '26px' : item.isSkill ? '22px' : '18px';
  const textShadow = item.isHeroDamage
    ? '0 2px 6px rgba(127, 29, 29, 0.95), 0 0 2px #000'
    : item.isCrit
      ? '0 2px 8px rgba(234, 88, 12, 0.95), 0 0 3px #000'
      : item.isSkill
        ? '0 2px 8px rgba(14, 116, 144, 0.95), 0 0 2px #000'
        : '0 2px 5px rgba(15, 23, 42, 0.95), 0 0 2px #000';

  return (
    <Html position={position} center distanceFactor={8} zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
      <div
        style={{
          pointerEvents: 'none',
          userSelect: 'none',
          whiteSpace: 'nowrap',
          fontWeight: 900,
          fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
          color,
          fontSize,
          lineHeight: 1.05,
          letterSpacing: '0.02em',
          textAlign: 'center',
          textShadow,
          animation: 'rodFloatUpFade 0.85s ease-out forwards',
        }}
      >
        {item.isCrit && !item.isHeroDamage && (
          <div
            style={{
              fontSize: '11px',
              color: '#fb923c',
              letterSpacing: '0.12em',
              marginBottom: '1px',
            }}
          >
            CRIT!
          </div>
        )}
        {item.label && (
          <div
            style={{
              fontSize: '11px',
              color: item.isHeroDamage ? '#fecaca' : '#e0f2fe',
              marginBottom: '1px',
            }}
          >
            {item.label}
          </div>
        )}
        <div>
          {item.isHeroDamage ? '-' : ''}
          {formatDamageNumber(item.amount)}
        </div>
      </div>
    </Html>
  );
}

export function FloatingDamageNumbers({ floatingDamages }: FloatingDamageNumbersProps) {
  const activeTab = useGameStore((s) => s.activeTab);
  const showTitleScreen = useGameStore((s) => s.showTitleScreen);
  const showSaveModal = useGameStore((s) => s.showSaveModal);
  const hasOfflineModal = useGameStore((s) => s.offlineSummary !== null);

  useEffect(() => {
    ensureFloatKeyframes();
  }, []);

  if (activeTab !== null || showTitleScreen || showSaveModal || hasOfflineModal) {
    return null;
  }

  return (
    <group name="floating-damage-numbers">
      {floatingDamages.map((item) => (
        <FloatingDamageItem key={item.id} item={item} />
      ))}
    </group>
  );
}
