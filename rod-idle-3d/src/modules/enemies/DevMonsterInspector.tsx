import { useEffect, useRef, useState } from 'react';
import type { CombatVfxEvent, EnemyModelId, FloatingDamage, WeatherType } from '../../shared/types';
import { nextId } from '../../shared/format';
import { getCombatNow, resetInspectClock } from '../../shared/devInspectClock';
import { getEnemyCastOriginY, getEnemyRangedImpactDelay, pushCappedVfxEvent } from '../combat/combatVfxQueue';
import { useGameStore } from '../../store/gameStore';
import { ENEMY_TEMPLATES } from './enemyData';
import { ENEMY_SKILLS } from './enemySkills';

export const ALL_ENEMY_IDS: EnemyModelId[] = [
  'forest_slime', 'forest_goblin', 'forest_wolf', 'forest_wasp', 'forest_boar', 'forest_mushroom',
  'boss_moss_golem', 'boss_horn_bison', 'mega_world_treant',
  'desert_scorpion', 'desert_mummy', 'desert_beetle', 'desert_vulture', 'desert_priest', 'desert_worm',
  'boss_sand_pharaoh', 'boss_anubis_warden', 'mega_sun_sphinx',
  'ice_wisp', 'ice_yeti', 'ice_knight', 'ice_owl', 'ice_shaman', 'ice_mammoth',
  'boss_frost_giant', 'boss_fenrir_wolf', 'mega_frost_dragon',
  'volcano_slime', 'volcano_goblin', 'volcano_hound', 'volcano_gargoyle', 'volcano_tortoise', 'volcano_shroom',
  'boss_obsidian_colossus', 'boss_inferno_bull', 'mega_balrog_overlord',
  'ruins_wraith', 'ruins_sentinel', 'ruins_stalker', 'ruins_eye', 'ruins_gorgon', 'ruins_crystal',
  'boss_rune_warden', 'boss_void_scorpion', 'mega_astral_arbiter',
  'sanctum_seraph', 'sanctum_paladin', 'sanctum_pegasus', 'sanctum_wheel', 'sanctum_griffin', 'sanctum_mage',
  'boss_sky_templar', 'boss_celestial_titan', 'mega_genesis_dragon',
];

const WEATHERS: { id: WeatherType; label: string }[] = [
  { id: 'sunny', label: '晴朗' },
  { id: 'rain', label: '雷雨' },
  { id: 'blizzard', label: '暴雪' },
  { id: 'volcano', label: '火山' },
];

interface ScheduledInspectAction {
  fireAt: number;
  run: (now: number) => void;
}

function pushManyVfx(list: CombatVfxEvent[], items: Omit<CombatVfxEvent, 'id' | 'createdAt'>[], now: number) {
  return items.reduce((acc, item) => pushCappedVfxEvent(acc, { ...item, id: nextId(), createdAt: now }, now), list);
}

function pushDmg(list: FloatingDamage[], item: Omit<FloatingDamage, 'id' | 'createdAt'>, now: number): FloatingDamage[] {
  return [...list.slice(-8), { ...item, id: nextId(), createdAt: now }];
}

export function DevMonsterInspector() {
  const isInspectUrl =
    typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('inspect') === '1';

  const [paused, setPaused] = useState(true);
  const [timeScale, setTimeScale] = useState<1 | 0.25>(1);
  const [frozen, setFrozen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const scheduledRef = useRef<ScheduledInspectAction[]>([]);

  const enemy = useGameStore((s) => s.enemy);
  const weather = useGameStore((s) => s.weather);

  useEffect(() => {
    if (!isInspectUrl) return;
    window.__ROD_INSPECT_PAUSED__ = paused;
    window.__ROD_INSPECT_TIME_SCALE__ = timeScale;
    window.__ROD_INSPECT_FROZEN__ = frozen;
    if (useGameStore.getState().showTitleScreen) {
      useGameStore.setState({ showTitleScreen: false, combatPhase: 'fighting' });
    }
  }, [isInspectUrl, paused, timeScale, frozen]);

  useEffect(() => {
    if (!isInspectUrl) return;
    return () => {
      window.__ROD_INSPECT_PAUSED__ = false;
      window.__ROD_INSPECT_TIME_SCALE__ = 1;
      window.__ROD_INSPECT_FROZEN__ = false;
      scheduledRef.current = [];
      resetInspectClock();
    };
  }, [isInspectUrl]);

  useEffect(() => {
    if (!isInspectUrl) return;
    const timer = window.setInterval(() => {
      const now = getCombatNow();
      if (!window.__ROD_INSPECT_FROZEN__ && scheduledRef.current.length > 0) {
        const due: ScheduledInspectAction[] = [];
        const keep: ScheduledInspectAction[] = [];
        for (const task of scheduledRef.current) (now >= task.fireAt ? due : keep).push(task);
        scheduledRef.current = keep;
        for (const task of due) task.run(now);
      }
      if (!paused || window.__ROD_INSPECT_FROZEN__) return;
      const s = useGameStore.getState();
      const nextVfx = s.vfxEvents.filter((e) => now - e.createdAt < 1150);
      const nextDmg = s.floatingDamages.filter((d) => now - d.createdAt < 1150);
      if (nextVfx.length !== s.vfxEvents.length || nextDmg.length !== s.floatingDamages.length) {
        useGameStore.setState({ vfxEvents: nextVfx, floatingDamages: nextDmg });
      }
    }, 20);
    return () => window.clearInterval(timer);
  }, [isInspectUrl, paused]);

  if (!isInspectUrl) return null;

  const currentIdx = Math.max(0, ALL_ENEMY_IDS.indexOf(enemy.id));
  const scheduleAt = (delayMs: number, run: (now: number) => void) => {
    const fireAt = getCombatNow() + delayMs;
    if (delayMs <= 0) run(fireAt);
    else scheduledRef.current.push({ fireAt, run });
  };

  const selectEnemy = (id: EnemyModelId) => {
    scheduledRef.current = [];
    const tpl = ENEMY_TEMPLATES[id];
    const inspected = {
      instanceId: `inspect_${tpl.id}_${Date.now()}`,
      id: tpl.id,
      name: tpl.name,
      biome: tpl.biome,
      tier: tpl.tier,
      slotIndex: 0,
      originX: 0,
      originZ: -2.2,
      hp: 9999,
      maxHp: 9999,
      atk: 10,
      attackInterval: tpl.attackInterval,
      goldReward: 10,
      expReward: 10,
      attackAcc: 0,
      attackCount: 0,
      telegraphing: false,
      telegraphRatio: 0,
      nextIsSkill: false,
      lastHitAt: 0,
      lastAttackAt: 0,
      lastSkillAt: 0,
      lastHitComboDir: 1 as const,
    };
    useGameStore.setState({
      showTitleScreen: false,
      combatPhase: 'fighting',
      biome: tpl.biome,
      enemyTelegraphing: false,
      enemyTelegraphRatio: 0,
      enemyNextIsSkill: false,
      lastEnemyAttackAt: 0,
      lastEnemySkillAt: 0,
      lastEnemyHitAt: 0,
      enemies: [inspected],
      enemy: inspected,
    });
  };

  const triggerEnemy = (action: 'idle' | 'tele_normal' | 'tele_skill' | 'melee' | 'skill' | 'hit') => {
    const now = getCombatNow();
    const skillDef = ENEMY_SKILLS[enemy.id];
    const patchEnemies = (patch: Partial<typeof enemy>) => (s: ReturnType<typeof useGameStore.getState>) =>
      s.enemies.map((e, idx) => (idx === 0 ? { ...e, ...patch } : e));

    if (action === 'idle') {
      scheduledRef.current = [];
      useGameStore.setState((s) => ({
        enemyTelegraphing: false, enemyTelegraphRatio: 0, enemyNextIsSkill: false, lastEnemyAttackAt: 0, lastEnemySkillAt: 0, lastEnemyHitAt: 0,
        enemies: patchEnemies({ telegraphing: false, telegraphRatio: 0, nextIsSkill: false, lastAttackAt: 0, lastSkillAt: 0, lastHitAt: 0 })(s),
      }));
    } else if (action === 'tele_normal' || action === 'tele_skill') {
      const nextIsSkill = action === 'tele_skill';
      useGameStore.setState((s) => ({
        enemyTelegraphing: true, enemyNextIsSkill: nextIsSkill, enemyTelegraphRatio: 0.85, lastEnemyAttackAt: 0, lastEnemySkillAt: 0,
        enemies: patchEnemies({ telegraphing: true, nextIsSkill, telegraphRatio: 0.85, lastAttackAt: 0, lastSkillAt: 0 })(s),
      }));
    } else if (action === 'melee') {
      useGameStore.setState((s) => ({
        enemyTelegraphing: false, enemyTelegraphRatio: 0, lastEnemyAttackAt: now, lastEnemySkillAt: 0, lastHeroHitAt: now,
        enemies: patchEnemies({ telegraphing: false, telegraphRatio: 0, lastAttackAt: now, lastSkillAt: 0 })(s),
        vfxEvents: pushManyVfx(s.vfxEvents, [{ type: 'enemy_strike', color: '#ef4444' }], now),
      }));
    } else if (action === 'skill') {
      const originY = getEnemyCastOriginY(enemy.id);
      const rangedDelayMs = Math.round(getEnemyRangedImpactDelay(enemy.id) * 1000);
      useGameStore.setState((s) => {
        const items: Omit<CombatVfxEvent, 'id' | 'createdAt'>[] = [{ type: skillDef.vfxType, color: skillDef.color, originY }];
        if (rangedDelayMs === 0) items.push({ type: 'dash_ring', originZ: -2.2, color: skillDef.color });
        return {
          enemyTelegraphing: false, enemyTelegraphRatio: 0, lastEnemySkillAt: now, lastEnemyAttackAt: 0,
          activeEnemySkillName: skillDef.name, activeEnemySkillAt: now,
          lastHeroHitAt: rangedDelayMs === 0 ? now : s.lastHeroHitAt,
          lastShakeAt: rangedDelayMs === 0 ? now : s.lastShakeAt,
          enemies: patchEnemies({ telegraphing: false, telegraphRatio: 0, lastSkillAt: now, lastAttackAt: 0 })(s),
          vfxEvents: pushManyVfx(s.vfxEvents, items, now),
        };
      });
      if (rangedDelayMs > 0) {
        scheduleAt(rangedDelayMs, (tNow) => {
          useGameStore.setState((s) => ({
            lastHeroHitAt: tNow, lastShakeAt: tNow,
            floatingDamages: pushDmg(s.floatingDamages, { amount: 520, isCrit: false, isSkill: true, isHeroDamage: true }, tNow),
          }));
        });
      }
    } else if (action === 'hit') {
      useGameStore.setState((s) => {
        const comboDir: 1 | -1 = s.lastEnemyHitComboDir === 1 ? -1 : 1;
        return {
          lastEnemyHitAt: now, lastEnemyHitComboDir: comboDir,
          enemies: patchEnemies({ lastHitAt: now, lastHitComboDir: comboDir })(s),
          vfxEvents: pushManyVfx(s.vfxEvents, [{ type: 'enemy_hit', isCrit: false, comboDir }], now),
        };
      });
    }
  };

  const triggerHero = (
    action:
      | 'attack'
      | 'crit'
      | 'cleave'
      | 'whirlwind'
      | 'war_cry'
      | 'bulwark'
      | 'sunder'
      | 'tremor'
      | 'execution'
      | 'hero_hit',
  ) => {
    const now = getCombatNow();
    if (action === 'attack' || action === 'crit') {
      const isCrit = action === 'crit';
      useGameStore.setState((s) => {
        const nextStep: 0 | 1 = s.lastAttackAt === 0 ? 0 : s.heroComboStep === 0 ? 1 : 0;
        const comboDir: 1 | -1 = nextStep === 0 ? 1 : -1;
        return {
          heroWindupRatio: 0, heroComboStep: nextStep, lastAttackAt: now, lastEnemyHitAt: now, lastEnemyHitComboDir: comboDir,
          vfxEvents: pushManyVfx(s.vfxEvents, [{ type: 'slash', isCrit, comboDir }, { type: 'enemy_hit', isCrit, comboDir }], now),
          floatingDamages: pushDmg(s.floatingDamages, { amount: isCrit ? 3450 : 1280, isCrit, isSkill: false }, now),
        };
      });
    } else if (action === 'cleave') {
      useGameStore.setState((s) => ({
        heroWindupRatio: 0, lastSkillAt: now, lastSkillId: 'heavy_cleave',
        vfxEvents: pushManyVfx(s.vfxEvents, [{ type: 'dash_ring', originZ: 2.2, color: '#fbbf24' }], now),
        floatingDamages: pushDmg(s.floatingDamages, { amount: 0, isCrit: false, isSkill: true, isSkillCallout: true, label: '重劈斬！' }, now),
      }));
      scheduleAt(240, (slamNow) => {
        useGameStore.setState((s) => ({
          lastEnemyHitAt: slamNow, lastEnemyHitComboDir: 1, lastShakeAt: slamNow,
          vfxEvents: pushManyVfx(s.vfxEvents, [{ type: 'heavy_cleave', isCrit: true, comboDir: 1 }, { type: 'enemy_hit', isCrit: true, comboDir: 1 }], slamNow),
          floatingDamages: pushDmg(s.floatingDamages, { amount: 6820, isCrit: true, isSkill: true }, slamNow),
        }));
      });
    } else if (action === 'whirlwind') {
      useGameStore.setState((s) => ({
        heroWindupRatio: 0, lastSkillAt: now, lastSkillId: 'whirlwind', lastEnemyHitAt: now, lastEnemyHitComboDir: 1, lastShakeAt: now,
        vfxEvents: pushManyVfx(s.vfxEvents, [{ type: 'whirlwind' }, { type: 'enemy_hit', isCrit: false, comboDir: 1 }], now),
        floatingDamages: pushDmg(
          pushDmg(s.floatingDamages, { amount: 0, isCrit: false, isSkill: true, isSkillCallout: true, label: '旋風斬！' }, now),
          { amount: 2480, isCrit: false, isSkill: true },
          now,
        ),
      }));
      ([340, 680] as const).forEach((delay, idx) => {
        const dir: 1 | -1 = idx === 0 ? -1 : 1;
        scheduleAt(delay, (hitNow) => {
          useGameStore.setState((s) => ({
            lastEnemyHitAt: hitNow, lastEnemyHitComboDir: dir,
            vfxEvents: pushManyVfx(s.vfxEvents, [{ type: 'enemy_hit', isCrit: idx === 1, comboDir: dir }], hitNow),
            floatingDamages: pushDmg(s.floatingDamages, { amount: idx === 1 ? 3920 : 2540, isCrit: idx === 1, isSkill: true }, hitNow),
          }));
        });
      });
    } else if (action === 'war_cry') {
      useGameStore.setState((s) => ({
        heroWindupRatio: 0, lastSkillAt: now, lastSkillId: 'war_cry', warCryRemaining: 8,
        vfxEvents: pushManyVfx(s.vfxEvents, [{ type: 'war_cry' }], now),
        floatingDamages: pushDmg(s.floatingDamages, { amount: 0, isCrit: false, isSkill: true, isSkillCallout: true, label: '戰吼！' }, now),
      }));
    } else if (action === 'bulwark') {
      useGameStore.setState((s) => ({
        heroWindupRatio: 0, lastSkillAt: now, lastSkillId: 'iron_bulwark',
        // A hair above the last value, so pressing it again unfolds the shield again
        bulwarkRemaining: s.bulwarkRemaining === 8 ? 8.01 : 8,
        floatingDamages: pushDmg(s.floatingDamages, { amount: 0, isCrit: false, isSkill: true, isSkillCallout: true, label: '不動壁壘！' }, now),
      }));
    } else if (action === 'sunder') {
      useGameStore.setState((s) => ({
        heroWindupRatio: 0, lastSkillAt: now, lastSkillId: 'sunder_thrust',
        floatingDamages: pushDmg(s.floatingDamages, { amount: 0, isCrit: false, isSkill: true, isSkillCallout: true, label: '裂甲突刺！' }, now),
      }));
      scheduleAt(200, (hitNow) => {
        useGameStore.setState((s) => ({
          lastEnemyHitAt: hitNow, lastEnemyHitComboDir: 1,
          vfxEvents: pushManyVfx(s.vfxEvents, [{ type: 'sunder_thrust' }, { type: 'enemy_hit', isCrit: true, comboDir: 1 }], hitNow),
          floatingDamages: pushDmg(s.floatingDamages, { amount: 5210, isCrit: true, isSkill: true }, hitNow),
        }));
      });
    } else if (action === 'tremor') {
      useGameStore.setState((s) => ({
        heroWindupRatio: 0, lastSkillAt: now, lastSkillId: 'pommel_tremor',
        vfxEvents: pushManyVfx(s.vfxEvents, [{ type: 'dash_ring', originZ: 2.2, color: '#a78bfa' }], now),
        floatingDamages: pushDmg(s.floatingDamages, { amount: 0, isCrit: false, isSkill: true, isSkillCallout: true, label: '震地柄擊！' }, now),
      }));
      scheduleAt(220, (hitNow) => {
        useGameStore.setState((s) => ({
          lastEnemyHitAt: hitNow, lastEnemyHitComboDir: 1, lastShakeAt: hitNow,
          vfxEvents: pushManyVfx(s.vfxEvents, [{ type: 'pommel_tremor', isCrit: true }, { type: 'enemy_hit', isCrit: false, comboDir: 1 }], hitNow),
          floatingDamages: pushDmg(s.floatingDamages, { amount: 4860, isCrit: false, isSkill: true }, hitNow),
        }));
      });
    } else if (action === 'execution') {
      useGameStore.setState((s) => ({
        heroWindupRatio: 0, lastSkillAt: now, lastSkillId: 'execution_cleave',
        vfxEvents: pushManyVfx(s.vfxEvents, [{ type: 'dash_ring', originZ: 2.2, color: '#f43f5e' }], now),
        floatingDamages: pushDmg(s.floatingDamages, { amount: 0, isCrit: false, isSkill: true, isSkillCallout: true, label: '蓄力處決斬！' }, now),
      }));
      scheduleAt(240, (hitNow) => {
        useGameStore.setState((s) => ({
          lastEnemyHitAt: hitNow, lastEnemyHitComboDir: 1, lastShakeAt: hitNow,
          vfxEvents: pushManyVfx(s.vfxEvents, [{ type: 'execution_cleave', isCrit: true }, { type: 'enemy_hit', isCrit: true, comboDir: 1 }], hitNow),
          floatingDamages: pushDmg(s.floatingDamages, { amount: 11420, isCrit: true, isSkill: true, label: '⚡ 處決！' }, hitNow),
        }));
      });
    } else if (action === 'hero_hit') {
      useGameStore.setState((s) => ({
        lastHeroHitAt: now,
        floatingDamages: pushDmg(s.floatingDamages, { amount: 420, isCrit: false, isSkill: false, isHeroDamage: true }, now),
      }));
    }
  };

  const triggerBilateralClash = () => {
    const now = getCombatNow();
    useGameStore.setState((s) => {
      const nextStep: 0 | 1 = s.lastAttackAt === 0 ? 0 : s.heroComboStep === 0 ? 1 : 0;
      const comboDir: 1 | -1 = nextStep === 0 ? 1 : -1;
      return {
        heroWindupRatio: 0, heroComboStep: nextStep, enemyTelegraphing: false, enemyTelegraphRatio: 0,
        lastAttackAt: now, lastEnemyAttackAt: now, lastEnemySkillAt: 0, lastEnemyHitAt: now, lastEnemyHitComboDir: comboDir, lastHeroHitAt: now,
        vfxEvents: pushManyVfx(s.vfxEvents, [
          { type: 'slash', isCrit: false, comboDir },
          { type: 'enemy_strike', color: '#ef4444' },
          { type: 'clash_spark', comboDir },
        ], now),
      };
    });
  };

  const btnStyle = (active = false, accent = '#38bdf8'): React.CSSProperties => ({
    padding: '4px 7px', fontSize: 11, borderRadius: 6, cursor: 'pointer', fontWeight: active ? 700 : 500,
    border: active ? `1px solid ${accent}` : '1px solid rgba(148,163,184,0.35)',
    background: active ? 'rgba(14,165,233,0.32)' : 'rgba(15,23,42,0.78)', color: '#f8fafc',
  });

  return (
    <div
      style={{
        position: 'fixed', top: 10, right: 10, zIndex: 9999, width: collapsed ? 'auto' : 332,
        maxWidth: 'calc(100vw - 20px)', maxHeight: 'calc(100dvh - 20px)', overflowY: 'auto',
        background: 'rgba(15, 23, 42, 0.9)', backdropFilter: 'blur(10px)',
        border: '1px solid rgba(56, 189, 248, 0.45)', borderRadius: 12, padding: 10,
        color: '#f8fafc', fontFamily: 'system-ui, sans-serif', boxShadow: '0 8px 28px rgba(0,0,0,0.45)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
        <span style={{ fontSize: 12, fontWeight: 700, color: '#38bdf8' }}>DEV 戰鬥檢視 ({currentIdx + 1}/{ALL_ENEMY_IDS.length})</span>
        <div style={{ display: 'flex', gap: 4 }}>
          <button type="button" data-inspect="pause" style={btnStyle(paused)} onClick={() => setPaused((p) => !p)}>
            {paused ? '⏸ 暫停檢視' : '▶ 即時戰鬥'}
          </button>
          <button type="button" data-inspect="collapse" style={btnStyle()} onClick={() => setCollapsed((c) => !c)}>
            {collapsed ? '展開' : '收合'}
          </button>
        </div>
      </div>

      {!collapsed && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 7, marginTop: 8 }}>
          <div style={{ display: 'flex', gap: 4 }}>
            <button type="button" data-inspect="speed-toggle" style={{ ...btnStyle(timeScale === 0.25, '#f59e0b'), flex: 1 }} onClick={() => setTimeScale((sc) => (sc === 1 ? 0.25 : 1))}>
              {timeScale === 1 ? '🎬 1×' : '🎬 0.25×'}
            </button>
            <button type="button" data-inspect="freeze-toggle" style={{ ...btnStyle(frozen, '#ec4899'), flex: 1 }} onClick={() => setFrozen((f) => !f)}>
              {frozen ? '❄️ Frozen' : '📸 Freeze'}
            </button>
            <button type="button" data-inspect="clash" style={{ ...btnStyle(false, '#fbbf24'), flex: 1.3, borderColor: 'rgba(251,191,36,0.65)', color: '#fef08a' }} onClick={triggerBilateralClash}>
              ⚔️ 同步交鋒
            </button>
          </div>

          <div style={{ fontSize: 10, color: '#94a3b8', fontWeight: 600 }}>怪物動作</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4 }}>
            <button type="button" data-inspect="enemy-idle" style={btnStyle()} onClick={() => triggerEnemy('idle')}>待機</button>
            <button type="button" data-inspect="enemy-tele-normal" style={btnStyle()} onClick={() => triggerEnemy('tele_normal')}>普攻蓄力</button>
            <button type="button" data-inspect="enemy-tele-skill" style={btnStyle()} onClick={() => triggerEnemy('tele_skill')}>技能蓄力</button>
            <button type="button" data-inspect="enemy-melee" style={btnStyle()} onClick={() => triggerEnemy('melee')}>普攻</button>
            <button type="button" data-inspect="enemy-skill" style={btnStyle()} onClick={() => triggerEnemy('skill')}>技能</button>
            <button type="button" data-inspect="enemy-hit" style={btnStyle()} onClick={() => triggerEnemy('hit')}>受擊</button>
          </div>

          <div style={{ fontSize: 10, color: '#94a3b8', fontWeight: 600 }}>主角招式</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4 }}>
            <button type="button" data-inspect="hero-attack" style={btnStyle()} onClick={() => triggerHero('attack')}>普攻</button>
            <button type="button" data-inspect="hero-crit" style={btnStyle()} onClick={() => triggerHero('crit')}>暴擊</button>
            <button type="button" data-inspect="hero-cleave" style={btnStyle()} onClick={() => triggerHero('cleave')}>重劈斬</button>
            <button type="button" data-inspect="hero-whirlwind" style={btnStyle()} onClick={() => triggerHero('whirlwind')}>旋風斬</button>
            <button type="button" data-inspect="hero-warcry" style={btnStyle()} onClick={() => triggerHero('war_cry')}>戰吼</button>
            <button type="button" data-inspect="hero-bulwark" style={btnStyle()} onClick={() => triggerHero('bulwark')}>不動壁壘</button>
            <button type="button" data-inspect="hero-sunder" style={btnStyle()} onClick={() => triggerHero('sunder')}>裂甲突刺</button>
            <button type="button" data-inspect="hero-tremor" style={btnStyle()} onClick={() => triggerHero('tremor')}>震地柄擊</button>
            <button type="button" data-inspect="hero-execution" style={btnStyle()} onClick={() => triggerHero('execution')}>處決斬</button>
            <button type="button" data-inspect="hero-hit" style={btnStyle()} onClick={() => triggerHero('hero_hit')}>主角受擊</button>
          </div>

          <div style={{ display: 'flex', gap: 4 }}>
            {WEATHERS.map((w) => (
              <button key={w.id} type="button" data-inspect={`weather-${w.id}`} style={{ ...btnStyle(weather === w.id), flex: 1 }} onClick={() => useGameStore.setState({ weather: w.id })}>
                {w.label}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
            <button type="button" data-inspect="prev-enemy" style={btnStyle()} onClick={() => selectEnemy(ALL_ENEMY_IDS[(currentIdx + ALL_ENEMY_IDS.length - 1) % ALL_ENEMY_IDS.length])}>◀ 上一隻</button>
            <div style={{ fontSize: 11, fontWeight: 700, textAlign: 'center', flex: 1 }}>
              {enemy.name}
              <div style={{ fontSize: 9.5, color: '#94a3b8' }}>{enemy.id} · {enemy.tier}</div>
            </div>
            <button type="button" data-inspect="next-enemy" style={btnStyle()} onClick={() => selectEnemy(ALL_ENEMY_IDS[(currentIdx + 1) % ALL_ENEMY_IDS.length])}>下一隻 ▶</button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4 }}>
            {ALL_ENEMY_IDS.map((id) => {
              const tpl = ENEMY_TEMPLATES[id];
              const badge = tpl.tier === 'mega_boss' ? '👑' : tpl.tier === 'major_boss' ? '⭐' : '';
              return (
                <button
                  key={id}
                  type="button"
                  data-inspect={`monster-${id}`}
                  style={{ ...btnStyle(enemy.id === id), fontSize: 10, padding: '4px 4px', textAlign: 'left', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                  onClick={() => selectEnemy(id)}
                  title={`${tpl.name} (${id})`}
                >
                  {badge}{tpl.name.split('・')[0]}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
