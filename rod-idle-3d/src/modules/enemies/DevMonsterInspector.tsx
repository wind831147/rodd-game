import { useEffect, useState } from 'react';
import type { EnemyModelId, WeatherType } from '../../shared/types';
import { nextId } from '../../shared/format';
import { useGameStore } from '../../store/gameStore';
import { ENEMY_SKILLS, ENEMY_TEMPLATES } from './enemyData';

const ALL_ENEMY_IDS: EnemyModelId[] = [
  'forest_slime',
  'forest_goblin',
  'forest_wolf',
  'boss_moss_golem',
  'mega_world_treant',
  'desert_scorpion',
  'desert_mummy',
  'desert_beetle',
  'boss_sand_pharaoh',
  'mega_sun_sphinx',
  'ice_wisp',
  'ice_yeti',
  'ice_knight',
  'boss_frost_giant',
  'mega_frost_dragon',
];

const WEATHERS: { id: WeatherType; label: string }[] = [
  { id: 'sunny', label: '晴朗' },
  { id: 'rain', label: '雷雨' },
  { id: 'blizzard', label: '暴雪' },
  { id: 'volcano', label: '火山' },
];

type DevWindow = Window & { __ROD_INSPECT_PAUSED__?: boolean };

export function DevMonsterInspector() {
  const isInspectUrl =
    typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('inspect') === '1';

  const [paused, setPaused] = useState(true);
  const [collapsed, setCollapsed] = useState(false);

  const enemy = useGameStore((s) => s.enemy);
  const weather = useGameStore((s) => s.weather);

  useEffect(() => {
    if (!isInspectUrl) return;
    (window as DevWindow).__ROD_INSPECT_PAUSED__ = paused;
    // Dismiss title screen in inspect mode without modifying persisted fields
    if (useGameStore.getState().showTitleScreen) {
      useGameStore.setState({ showTitleScreen: false, combatPhase: 'fighting' });
    }
    return () => {
      (window as DevWindow).__ROD_INSPECT_PAUSED__ = false;
    };
  }, [isInspectUrl, paused]);

  // Clean up test VFX events while simulation is paused
  useEffect(() => {
    if (!isInspectUrl || !paused) return;
    const timer = window.setInterval(() => {
      const s = useGameStore.getState();
      if (s.vfxEvents.length === 0) return;
      const now = performance.now();
      const filtered = s.vfxEvents.filter((e) => now - e.createdAt < 1150);
      if (filtered.length !== s.vfxEvents.length) {
        useGameStore.setState({ vfxEvents: filtered });
      }
    }, 200);
    return () => window.clearInterval(timer);
  }, [isInspectUrl, paused]);

  if (!isInspectUrl) return null;

  const currentIdx = Math.max(0, ALL_ENEMY_IDS.indexOf(enemy.id));

  const selectEnemy = (id: EnemyModelId) => {
    const tpl = ENEMY_TEMPLATES[id];
    useGameStore.setState({
      showTitleScreen: false,
      combatPhase: 'fighting',
      biome: tpl.biome,
      enemyTelegraphing: false,
      enemyNextIsSkill: false,
      lastEnemyAttackAt: 0,
      lastEnemySkillAt: 0,
      lastEnemyHitAt: 0,
      enemy: {
        id: tpl.id,
        name: tpl.name,
        biome: tpl.biome,
        tier: tpl.tier,
        hp: 9999,
        maxHp: 9999,
        atk: 10,
        attackInterval: tpl.attackInterval,
        goldReward: 10,
        expReward: 10,
      },
    });
  };

  const triggerAction = (action: 'idle' | 'telegraph' | 'melee' | 'skill' | 'hit') => {
    const now = performance.now();
    const skillDef = ENEMY_SKILLS[enemy.id];
    if (action === 'idle') {
      useGameStore.setState({
        enemyTelegraphing: false,
        enemyNextIsSkill: false,
        lastEnemyAttackAt: 0,
        lastEnemySkillAt: 0,
        lastEnemyHitAt: 0,
      });
    } else if (action === 'telegraph') {
      useGameStore.setState({
        enemyTelegraphing: true,
        enemyNextIsSkill: true,
        lastEnemyAttackAt: 0,
        lastEnemySkillAt: 0,
      });
    } else if (action === 'melee') {
      useGameStore.setState((s) => ({
        enemyTelegraphing: false,
        lastEnemyAttackAt: now,
        lastEnemySkillAt: 0,
        vfxEvents: [
          ...s.vfxEvents.slice(-5),
          { id: nextId(), type: 'enemy_strike', createdAt: now, color: '#ef4444' },
        ],
      }));
    } else if (action === 'skill') {
      useGameStore.setState((s) => ({
        enemyTelegraphing: false,
        lastEnemySkillAt: now,
        lastEnemyAttackAt: 0,
        vfxEvents: [
          ...s.vfxEvents.slice(-5),
          { id: nextId(), type: skillDef.vfxType, createdAt: now, color: skillDef.color },
        ],
      }));
    } else if (action === 'hit') {
      useGameStore.setState({ lastEnemyHitAt: now });
    }
  };

  const btnStyle = (active = false): React.CSSProperties => ({
    padding: '4px 8px',
    fontSize: 11,
    borderRadius: 6,
    border: active ? '1px solid #38bdf8' : '1px solid rgba(148,163,184,0.35)',
    background: active ? 'rgba(14,165,233,0.32)' : 'rgba(15,23,42,0.78)',
    color: '#f8fafc',
    cursor: 'pointer',
    fontWeight: active ? 700 : 500,
  });

  return (
    <div
      style={{
        position: 'fixed',
        top: 10,
        right: 10,
        zIndex: 9999,
        width: collapsed ? 'auto' : 320,
        maxWidth: 'calc(100vw - 20px)',
        background: 'rgba(15, 23, 42, 0.88)',
        backdropFilter: 'blur(10px)',
        border: '1px solid rgba(56, 189, 248, 0.45)',
        borderRadius: 12,
        padding: 10,
        color: '#f8fafc',
        fontFamily: 'system-ui, sans-serif',
        boxShadow: '0 8px 28px rgba(0,0,0,0.45)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
        <span style={{ fontSize: 12, fontWeight: 700, color: '#38bdf8' }}>
          DEV 怪物檢視 ({currentIdx + 1}/15)
        </span>
        <div style={{ display: 'flex', gap: 4 }}>
          <button
            type="button"
            style={btnStyle(paused)}
            onClick={() => setPaused((p) => !p)}
          >
            {paused ? '⏸ 暫停檢視' : '▶ 即時戰鬥'}
          </button>
          <button
            type="button"
            style={btnStyle()}
            onClick={() => setCollapsed((c) => !c)}
          >
            {collapsed ? '展開' : '收合'}
          </button>
        </div>
      </div>

      {!collapsed && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
            <button
              type="button"
              style={btnStyle()}
              onClick={() => selectEnemy(ALL_ENEMY_IDS[(currentIdx + ALL_ENEMY_IDS.length - 1) % ALL_ENEMY_IDS.length])}
            >
              ◀ 上一隻
            </button>
            <div style={{ fontSize: 12, fontWeight: 700, textAlign: 'center', flex: 1 }}>
              {enemy.name}
              <div style={{ fontSize: 10, color: '#94a3b8' }}>
                {enemy.id} · {enemy.tier}
              </div>
            </div>
            <button
              type="button"
              style={btnStyle()}
              onClick={() => selectEnemy(ALL_ENEMY_IDS[(currentIdx + 1) % ALL_ENEMY_IDS.length])}
            >
              下一隻 ▶
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4 }}>
            {ALL_ENEMY_IDS.map((id) => {
              const tpl = ENEMY_TEMPLATES[id];
              const badge = tpl.tier === 'mega_boss' ? '👑' : tpl.tier === 'major_boss' ? '⭐' : '';
              return (
                <button
                  key={id}
                  type="button"
                  style={{ ...btnStyle(enemy.id === id), fontSize: 10, padding: '4px 4px', textAlign: 'left', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                  onClick={() => selectEnemy(id)}
                  title={`${tpl.name} (${id})`}
                >
                  {badge}
                  {tpl.name.split('・')[0]}
                </button>
              );
            })}
          </div>

          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
            <button type="button" style={btnStyle()} onClick={() => triggerAction('idle')}>待機</button>
            <button type="button" style={btnStyle()} onClick={() => triggerAction('telegraph')}>蓄力</button>
            <button type="button" style={btnStyle()} onClick={() => triggerAction('melee')}>普攻</button>
            <button type="button" style={btnStyle()} onClick={() => triggerAction('skill')}>技能</button>
            <button type="button" style={btnStyle()} onClick={() => triggerAction('hit')}>受擊</button>
          </div>

          <div style={{ display: 'flex', gap: 4 }}>
            {WEATHERS.map((w) => (
              <button
                key={w.id}
                type="button"
                style={{ ...btnStyle(weather === w.id), flex: 1 }}
                onClick={() => useGameStore.setState({ weather: w.id })}
              >
                {w.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
