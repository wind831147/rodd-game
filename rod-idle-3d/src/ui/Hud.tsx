import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { createPortal } from 'react-dom';
import {
  BIOMES,
  CRAFT_RECIPES,
  RARITY_META,
  SKILLS,
  WEATHER_META,
  computeBulkUpgrade,
  getEquipmentIcon,
  getExpToNextLevel,
  getUpgradeCost,
} from '../game/data/gameData';
import type {
  EquipSlot,
  EquipmentItem,
  HeroUpgrades,
  LogCategory,
  NavTab,
  Rarity,
  SkillId,
  WeatherType,
} from '../game/types';
import { useGameStore } from '../store/gameStore';

const TABS: { id: NavTab; label: string }[] = [
  { id: 'hero', label: '角色' },
  { id: 'items', label: '裝備欄' },
  { id: 'home', label: '主頁' },
  { id: 'skills', label: '技能' },
  { id: 'craft', label: '製作' },
];

const RARITY_ORDER: Rarity[] = ['common', 'rare', 'epic', 'legendary'];

const DEFAULT_DISMANTLE_RARITIES: Record<Rarity, boolean> = {
  common: true,
  rare: true,
  epic: false,
  legendary: false,
};

const EQUIP_CAT_TABS: { id: 'all' | EquipSlot; label: string }[] = [
  { id: 'all', label: '全部' },
  { id: 'weapon', label: '大劍' },
  { id: 'armor', label: '護甲' },
  { id: 'accessory', label: '飾品' },
];

const LOG_FILTERS: { id: 'all' | LogCategory; label: string }[] = [
  { id: 'all', label: '全部' },
  { id: 'combat', label: '戰鬥' },
  { id: 'skill', label: '技能' },
  { id: 'loot', label: '掉寶' },
  { id: 'system', label: '系統' },
];

const SKILL_ORDER: SkillId[] = ['heavy_cleave', 'whirlwind', 'war_cry'];

const SLOT_LABELS: Record<EquipSlot, string> = {
  weapon: '大劍',
  armor: '護甲',
  accessory: '飾品',
};

const SLOT_EMPTY_ICONS: Record<EquipSlot, string> = {
  weapon: '⚔️',
  armor: '🛡️',
  accessory: '💍',
};

const DEBUG_WEATHERS: { value: WeatherType | null; label: string }[] = [
  { value: null, label: '自動' },
  { value: 'sunny', label: '☀️ 晴天' },
  { value: 'rain', label: '⛈️ 雷雨' },
  { value: 'blizzard', label: '❄️ 暴雪' },
  { value: 'volcano', label: '🌋 火山' },
];

const UPGRADE_META: { key: keyof HeroUpgrades; label: string; desc: string }[] = [
  { key: 'atkLevel', label: '攻擊強化', desc: '提升基礎攻擊力' },
  { key: 'hpLevel', label: '生命強化', desc: '提升最大生命值' },
  { key: 'defLevel', label: '防禦強化', desc: '降低敵人反擊傷害' },
  { key: 'critLevel', label: '暴擊強化', desc: '提升暴擊率與暴擊傷害' },
  { key: 'aspdLevel', label: '攻速強化', desc: '加快揮劍攻擊頻率' },
];

const DEBUG_JUMPS: { stage: number; label: string }[] = [
  { stage: 1, label: '#1 森林' },
  { stage: 10, label: '#10 大Boss' },
  { stage: 50, label: '#50 終極Boss' },
  { stage: 51, label: '#51 沙漠' },
  { stage: 100, label: '#100 沙漠終極' },
  { stage: 101, label: '#101 冰原' },
  { stage: 150, label: '#150 冰原終極' },
];

function formatNum(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 10_000) return `${(n / 1_000).toFixed(1)}K`;
  return Math.floor(n).toLocaleString();
}

function formatCompactNum(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return String(Math.floor(n));
}

function getItemDismantleReward(item: EquipmentItem): { gold: number; mat: number } {
  const meta = RARITY_META[item.rarity];
  return {
    gold: meta.dismantleGold * Math.max(1, Math.floor(item.stageFound / 5)),
    mat: meta.dismantleMat,
  };
}

function useHoldRepeat(onTick: () => void, disabled: boolean) {
  const onTickRef = useRef(onTick);
  const disabledRef = useRef(disabled);
  const delayRef = useRef<number | null>(null);
  const intervalRef = useRef<number | null>(null);
  const activeRef = useRef(false);

  onTickRef.current = onTick;
  disabledRef.current = disabled;

  const stop = useCallback(() => {
    activeRef.current = false;
    if (delayRef.current !== null) {
      window.clearTimeout(delayRef.current);
      delayRef.current = null;
    }
    if (intervalRef.current !== null) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    window.removeEventListener('pointerup', stop);
    window.removeEventListener('pointercancel', stop);
    window.removeEventListener('blur', stop);
  }, []);

  useEffect(() => {
    if (disabled) {
      stop();
    }
  }, [disabled, stop]);

  useEffect(() => stop, [stop]);

  const onPointerDown = useCallback(
    (e: ReactPointerEvent<HTMLButtonElement>) => {
      if (disabledRef.current) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      stop();
      activeRef.current = true;
      onTickRef.current();

      window.addEventListener('pointerup', stop);
      window.addEventListener('pointercancel', stop);
      window.addEventListener('blur', stop);

      delayRef.current = window.setTimeout(() => {
        delayRef.current = null;
        if (!activeRef.current || disabledRef.current) {
          stop();
          return;
        }
        onTickRef.current();
        intervalRef.current = window.setInterval(() => {
          if (!activeRef.current || disabledRef.current) {
            stop();
            return;
          }
          onTickRef.current();
        }, 80);
      }, 300);
    },
    [stop],
  );

  const onKeyDown = useCallback((e: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (disabledRef.current) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onTickRef.current();
    }
  }, []);

  const onContextMenu = useCallback((e: ReactMouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
  }, []);

  return {
    onPointerDown,
    onPointerUp: stop,
    onPointerLeave: stop,
    onPointerCancel: stop,
    onKeyDown,
    onContextMenu,
  };
}

function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  if (h > 0) return `${h}小時 ${m}分`;
  if (m > 0) return `${m}分 ${s}秒`;
  return `${s}秒`;
}

function formatItemStats(item: EquipmentItem): string {
  const parts: string[] = [];
  if (item.atkBonus > 0) parts.push(`ATK +${formatNum(item.atkBonus)}`);
  if (item.hpBonus > 0) parts.push(`HP +${formatNum(item.hpBonus)}`);
  if (item.defBonus > 0) parts.push(`DEF +${formatNum(item.defBonus)}`);
  if (item.critBonus > 0) parts.push(`CRIT +${Math.round(item.critBonus * 100)}%`);
  return parts.join(' / ');
}

function useUpgradeHints() {
  const hero = useGameStore((s) => s.party[0]);
  const gold = useGameStore((s) => s.gold);
  const materials = useGameStore((s) => s.materials);
  const equipped = useGameStore((s) => s.equipped);
  const inventory = useGameStore((s) => s.inventory);
  const availableSkillPoints = useGameStore((s) => s.getAvailableSkillPoints());

  const u = hero.upgrades;
  const minStatCost = Math.min(
    getUpgradeCost(u.atkLevel),
    getUpgradeCost(u.hpLevel),
    getUpgradeCost(u.defLevel),
    getUpgradeCost(u.critLevel),
    getUpgradeCost(u.aspdLevel),
  );
  const canUpgradeStat = gold >= minStatCost;
  const canUpgradeSkill = availableSkillPoints > 0;

  const slots: EquipSlot[] = ['weapon', 'armor', 'accessory'];
  let betterEquipCount = 0;
  for (const slot of slots) {
    const curPower = equipped[slot]?.powerScore ?? 0;
    if (inventory.some((item) => item.slot === slot && item.powerScore > curPower)) {
      betterEquipCount += 1;
    }
  }

  const canCraft = CRAFT_RECIPES.some((r) => gold >= r.goldCost && materials >= r.materialCost);

  let topHint: { tab: NavTab; text: string; tone: 'equip' | 'craft' | 'skill' | 'stat' } | null =
    null;
  if (betterEquipCount > 0) {
    topHint = {
      tab: 'items',
      text: `✨ 裝備欄有 ${betterEquipCount} 件更強裝備！點此穿戴`,
      tone: 'equip',
    };
  } else if (availableSkillPoints > 0) {
    topHint = {
      tab: 'skills',
      text: `⚡ 有 ${availableSkillPoints} 點技能點可分配！`,
      tone: 'skill',
    };
  } else if (canCraft) {
    topHint = { tab: 'craft', text: '⚒️ 素材齊全！可鍛造全新裝備', tone: 'craft' };
  } else if (canUpgradeStat) {
    topHint = { tab: 'hero', text: '⬆️ 金幣充足！點此強化角色屬性', tone: 'stat' };
  }

  return {
    canUpgradeStat,
    betterEquipCount,
    canUpgradeSkill,
    availableSkillPoints,
    canCraft,
    topHint,
  };
}

export function TopBar() {
  const [debugOpen, setDebugOpen] = useState(false);
  const stage = useGameStore((s) => s.stage);
  const zoneName = useGameStore((s) => s.zoneName);
  const weather = useGameStore((s) => s.weather);
  const weatherOverride = useGameStore((s) => s.weatherOverride);
  const killsInStage = useGameStore((s) => s.killsInStage);
  const enemyTier = useGameStore((s) => s.enemy.tier);
  const heroLevel = useGameStore((s) => s.party[0].level);
  const gold = useGameStore((s) => s.gold);
  const materials = useGameStore((s) => s.materials);
  const speed = useGameStore((s) => s.speed);
  const muted = useGameStore((s) => s.muted);
  const cycleSpeed = useGameStore((s) => s.cycleSpeed);
  const toggleMute = useGameStore((s) => s.toggleMute);
  const debugJumpStage = useGameStore((s) => s.debugJumpStage);
  const debugGrantResources = useGameStore((s) => s.debugGrantResources);
  const debugSetWeather = useGameStore((s) => s.debugSetWeather);

  const weatherMeta = WEATHER_META[weather];

  return (
    <header className="top-bar glass-panel-gold">
      <div className="top-row-main">
        <div className="top-zone-group">
          <span className="stage-pill">
            {zoneName} #{stage}
          </span>
          {enemyTier === 'normal' && (
            <div className="kill-pips top-pips-mobile" aria-label={`討伐進度 ${killsInStage}/5`}>
              {[0, 1, 2, 3, 4].map((idx) => (
                <span key={idx} className={`pip ${idx < killsInStage ? 'filled' : ''}`} />
              ))}
            </div>
          )}
          <span className={`weather-pill weather-${weather}`} title={`目前天氣：${weatherMeta.label}`}>
            <span>{weatherMeta.icon}</span>
            <span className="weather-label">{weatherMeta.label}</span>
          </span>
        </div>

        <div className="top-actions top-actions-mobile">
          <button className="hud-btn hud-btn-gold" onClick={cycleSpeed} title="切換戰鬥倍速">
            {speed}x
          </button>
          <button
            className={`hud-btn ${debugOpen ? 'hud-btn-gold' : ''}`}
            onClick={() => setDebugOpen((v) => !v)}
            title="更多功能與預覽選單"
            aria-label="展開功能選單"
          >
            ⋯
          </button>
        </div>
      </div>

      <div className="top-row-resources">
        <span className="stat-chip">Lv.{heroLevel}</span>
        <span className="stat-chip">💰 {formatNum(gold)}</span>
        <span className="stat-chip">💎 {formatNum(materials)}</span>
      </div>

      <div className="top-actions top-actions-desktop">
        <button className="hud-btn hud-btn-gold" onClick={cycleSpeed} title="切換戰鬥倍速">
          {speed}x
        </button>
        <button className="hud-btn" onClick={toggleMute} title="音效開關">
          {muted ? '🔇' : '🔊'}
        </button>
        <button
          className="hud-btn"
          onClick={() => setDebugOpen((v) => !v)}
          title="預覽／除錯選單"
        >
          ⚙
        </button>
      </div>

      {debugOpen && (
        <div className="debug-menu glass-panel-gold">
          <div className="debug-menu-header">
            <span className="debug-menu-title">⚙ 功能與預覽選單</span>
            <button className="hud-btn" onClick={() => setDebugOpen(false)}>
              ✕
            </button>
          </div>
          <button className="hud-btn debug-sound-row" onClick={toggleMute}>
            {muted ? '🔇 音效目前：關閉（點此開啟）' : '🔊 音效目前：開啟（點此靜音）'}
          </button>
          <div className="debug-grid">
            {DEBUG_JUMPS.map((j) => (
              <button
                key={j.stage}
                className="hud-btn"
                onClick={() => {
                  debugJumpStage(j.stage);
                  setDebugOpen(false);
                }}
              >
                {j.label}
              </button>
            ))}
          </div>

          <div className="debug-section-label">🌦 天氣預覽</div>
          <div className="debug-weather-grid">
            {DEBUG_WEATHERS.map((w) => (
              <button
                key={w.value ?? 'auto'}
                className={`hud-btn ${weatherOverride === w.value ? 'hud-btn-gold' : ''}`}
                onClick={() => debugSetWeather(w.value)}
              >
                {w.label}
              </button>
            ))}
          </div>

          <button
            className="hud-btn hud-btn-gold"
            onClick={() => debugGrantResources(100000, 50)}
          >
            +100K 金幣 / +50 素材
          </button>
        </div>
      )}
    </header>
  );
}

export function EnemyHud() {
  const combatPhase = useGameStore((s) => s.combatPhase);
  const enemy = useGameStore((s) => s.enemy);
  const killsInStage = useGameStore((s) => s.killsInStage);
  const isFarmingFallback = useGameStore((s) => s.isFarmingFallback);
  const maxStageReached = useGameStore((s) => s.maxStageReached);
  const retryBoss = useGameStore((s) => s.retryBoss);
  const activeEnemySkillName = useGameStore((s) => s.activeEnemySkillName);
  const enemyNextIsSkill = useGameStore((s) => s.enemyNextIsSkill);
  const enemyTelegraphing = useGameStore((s) => s.enemyTelegraphing);

  if (combatPhase === 'defeated') return null;

  const hpPct = Math.max(0, Math.min(100, (enemy.hp / Math.max(1, enemy.maxHp)) * 100));

  return (
    <div
      className={`enemy-hud ${enemy.tier !== 'normal' ? 'glass-panel-gold is-boss' : 'glass-panel is-normal'}`}
    >
      <div className="enemy-header">
        <div className="enemy-title-group">
          {enemy.tier === 'major_boss' && <span className="tier-badge major">大 BOSS</span>}
          {enemy.tier === 'mega_boss' && <span className="tier-badge mega">👑 終極大 BOSS</span>}
          <span className="enemy-name-text">{enemy.name}</span>
        </div>
        <div className="enemy-header-right">
          <span className="enemy-hp-numbers">
            {formatNum(enemy.hp)} / {formatNum(enemy.maxHp)}
          </span>
        </div>
      </div>

      <div className="bar-track">
        <div
          className={`bar-fill-enemy ${enemy.tier === 'mega_boss' ? 'mega' : enemy.tier === 'major_boss' ? 'major' : ''}`}
          style={{ width: `${hpPct}%` }}
        />
      </div>

      <div className={`enemy-subrow ${enemy.tier === 'normal' ? 'enemy-subrow-normal' : ''}`}>
        {enemy.tier === 'normal' ? (
          <>
            <span style={{ color: '#94a3b8' }}>討伐進度</span>
            <div className="kill-pips" aria-label={`討伐進度 ${killsInStage}/5`}>
              {[0, 1, 2, 3, 4].map((idx) => (
                <span key={idx} className={`pip ${idx < killsInStage ? 'filled' : ''}`} />
              ))}
            </div>
          </>
        ) : (
          <div className={`boss-duel-subrow ${enemy.tier === 'mega_boss' ? 'is-mega' : 'is-major'}`}>
            <span className="boss-duel-badge">
              {enemy.tier === 'mega_boss' ? '👑 霸主死鬥' : '⚔️ 決死對決'}
            </span>
            <span className="boss-duel-note">無時間限制・純血量對決</span>
          </div>
        )}
      </div>

      {activeEnemySkillName && (
        <div className="enemy-skill-callout">
          ⚡ 敵方技能：{activeEnemySkillName}！
        </div>
      )}

      {enemyNextIsSkill && enemyTelegraphing && (
        <div className="enemy-charge-warning">
          ⚠️ 敵方正在蓄力必殺技！
        </div>
      )}

      {isFarmingFallback && (
        <button className="retry-boss-btn" onClick={retryBoss}>
          {maxStageReached % 10 === 0
            ? `⚔️ 挑戰 Boss (#${maxStageReached})`
            : `⚔️ 挑戰第 #${maxStageReached} 關`}
        </button>
      )}
    </div>
  );
}

export function CompactBattleLog() {
  const [collapsed, setCollapsed] = useState(
    () => (typeof window !== 'undefined' ? window.innerWidth < 640 : false)
  );
  const activeTab = useGameStore((s) => s.activeTab);
  const logs = useGameStore((s) => s.logs);
  const logFilter = useGameStore((s) => s.logFilter);
  const setLogFilter = useGameStore((s) => s.setLogFilter);

  const filtered =
    logFilter === 'all' ? logs : logs.filter((entry) => entry.category === logFilter);

  return (
    <aside
      className={`compact-log-dock glass-panel ${collapsed ? 'is-collapsed' : ''} ${activeTab ? 'drawer-open-hide-mobile' : ''}`}
    >
      <div className="compact-log-header" onClick={() => setCollapsed((v) => !v)}>
        <span>📜 {collapsed ? '紀錄' : '戰鬥紀錄'}</span>
        <button
          className="hud-btn"
          onClick={(e) => {
            e.stopPropagation();
            setCollapsed((v) => !v);
          }}
        >
          {collapsed ? '展開' : '收合'}
        </button>
      </div>

      {!collapsed && (
        <>
          <div className="log-filters">
            {LOG_FILTERS.map((f) => (
              <button
                key={f.id}
                className={`filter-chip ${logFilter === f.id ? 'active' : ''}`}
                onClick={() => setLogFilter(f.id)}
              >
                {f.label}
              </button>
            ))}
          </div>
          <div className="compact-log-list">
            {filtered.slice(0, 18).map((entry) => (
              <div key={entry.id} className={`log-entry ${entry.category}`}>
                • {entry.message}
              </div>
            ))}
          </div>
        </>
      )}
    </aside>
  );
}

interface UpgradeRowProps {
  upgradeKey: keyof HeroUpgrades;
  label: string;
  desc: string;
  level: number;
  gold: number;
  isSmartActive: boolean;
  onSingleUpgrade: (key: keyof HeroUpgrades) => void;
  onBulkUpgrade: (key: keyof HeroUpgrades) => void;
}

function UpgradeRow({
  upgradeKey,
  label,
  desc,
  level,
  gold,
  isSmartActive,
  onSingleUpgrade,
  onBulkUpgrade,
}: UpgradeRowProps) {
  const cost = getUpgradeCost(level);
  const canAffordSingle = gold >= cost;
  const bulk = isSmartActive ? computeBulkUpgrade(level, gold, 10) : null;
  const bulkDisabled = !bulk || bulk.count === 0;

  const singleHoldProps = useHoldRepeat(
    useCallback(() => onSingleUpgrade(upgradeKey), [onSingleUpgrade, upgradeKey]),
    !canAffordSingle,
  );

  const bulkHoldProps = useHoldRepeat(
    useCallback(() => onBulkUpgrade(upgradeKey), [onBulkUpgrade, upgradeKey]),
    bulkDisabled,
  );

  const bulkLabel = bulk && bulk.count >= 1 && bulk.count < 10 ? `強化${bulk.count}次` : '強化10次';
  const bulkDisplayCost = bulk ? (bulk.count > 0 ? bulk.totalCost : bulk.fullTenCost) : 0;

  return (
    <div className={`upgrade-row ${isSmartActive ? 'has-smart-bulk' : ''}`}>
      <div className="upgrade-row-info">
        <div className="upgrade-row-title">
          {label} <span className="upgrade-row-lv">Lv.{level}</span>
        </div>
        <div className="upgrade-row-desc">{desc}</div>
      </div>

      <div className="upgrade-row-actions">
        {isSmartActive && bulk && (
          <button
            type="button"
            className="hud-btn upgrade-bulk-btn hold-upgrade-btn"
            disabled={bulkDisabled}
            {...bulkHoldProps}
          >
            <span className="upgrade-btn-main">{bulkLabel}</span>
            <span className="upgrade-btn-cost">💰 {formatNum(bulkDisplayCost)}</span>
          </button>
        )}

        <button
          type="button"
          className="hud-btn hud-btn-gold upgrade-single-btn hold-upgrade-btn"
          disabled={!canAffordSingle}
          {...singleHoldProps}
        >
          <span className="upgrade-btn-main">強化 +1</span>
          <span className="upgrade-btn-cost">💰 {formatNum(cost)}</span>
        </button>
      </div>
    </div>
  );
}

function HeroTabDrawer() {
  const [lastUpgradedKey, setLastUpgradedKey] = useState<keyof HeroUpgrades | null>(null);
  const hero = useGameStore((s) => s.party[0]);
  const gold = useGameStore((s) => s.gold);
  const getHeroStats = useGameStore((s) => s.getHeroStats);
  const upgradeStatBulk = useGameStore((s) => s.upgradeStatBulk);

  const stats = getHeroStats();

  const handleSingleUpgrade = useCallback(
    (key: keyof HeroUpgrades) => {
      setLastUpgradedKey(key);
      upgradeStatBulk(key, 1);
    },
    [upgradeStatBulk],
  );

  const handleBulkUpgrade = useCallback(
    (key: keyof HeroUpgrades) => {
      setLastUpgradedKey(key);
      upgradeStatBulk(key, 10);
    },
    [upgradeStatBulk],
  );

  return (
    <>
      <div className="tab-sticky-top">
        <div className="stats-summary-grid">
          <div className="stat-card">
            <span className="stat-card-label">攻擊力 ATK</span>
            <span className="stat-card-value">{formatNum(stats.atk)}</span>
          </div>
          <div className="stat-card">
            <span className="stat-card-label">最大生命 HP</span>
            <span className="stat-card-value">{formatNum(stats.maxHp)}</span>
          </div>
          <div className="stat-card">
            <span className="stat-card-label">防禦力 DEF</span>
            <span className="stat-card-value">{formatNum(stats.def)}</span>
          </div>
          <div className="stat-card">
            <span className="stat-card-label">暴擊率 / 暴傷</span>
            <span className="stat-card-value">
              {Math.round(stats.critRate * 100)}% / {Math.round(stats.critDmg * 100)}%
            </span>
          </div>
          <div className="stat-card">
            <span className="stat-card-label">攻速 ASPD</span>
            <span className="stat-card-value">{stats.aspd.toFixed(2)}/s</span>
          </div>
        </div>
        <div className="upgrade-hold-tip">💡 點擊強化可滑出智慧多階鈕・長按按鈕即可連續強化</div>
      </div>

      <div className="tab-scroll-list">
        <div className="upgrade-list">
          {UPGRADE_META.map((u) => (
            <UpgradeRow
              key={u.key}
              upgradeKey={u.key}
              label={u.label}
              desc={u.desc}
              level={hero.upgrades[u.key]}
              gold={gold}
              isSmartActive={lastUpgradedKey === u.key}
              onSingleUpgrade={handleSingleUpgrade}
              onBulkUpgrade={handleBulkUpgrade}
            />
          ))}
        </div>
      </div>
    </>
  );
}

function ItemsTabDrawer() {
  const equipped = useGameStore((s) => s.equipped);
  const inventory = useGameStore((s) => s.inventory);
  const equipItem = useGameStore((s) => s.equipItem);
  const autoEquipBest = useGameStore((s) => s.autoEquipBest);
  const dismantleItem = useGameStore((s) => s.dismantleItem);
  const dismantleByRarities = useGameStore((s) => s.dismantleByRarities);

  const [category, setCategory] = useState<'all' | EquipSlot>('all');
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [inspectedEquippedSlot, setInspectedEquippedSlot] = useState<EquipSlot | null>(null);
  const [dismantleModalOpen, setDismantleModalOpen] = useState(false);
  const [selectedRarities, setSelectedRarities] = useState<Record<Rarity, boolean>>({
    ...DEFAULT_DISMANTLE_RARITIES,
  });

  const slots: EquipSlot[] = ['weapon', 'armor', 'accessory'];

  const filteredInventory = useMemo(
    () => (category === 'all' ? inventory : inventory.filter((item) => item.slot === category)),
    [inventory, category],
  );

  const selectedItem = useMemo(
    () => inventory.find((item) => item.uid === selectedUid) ?? null,
    [inventory, selectedUid],
  );

  const dismantlePreview = useMemo(() => {
    const byRarity: Record<Rarity, number> = {
      common: 0,
      rare: 0,
      epic: 0,
      legendary: 0,
    };
    let count = 0;
    let goldGain = 0;
    let matGain = 0;

    for (const item of inventory) {
      byRarity[item.rarity] += 1;
      if (selectedRarities[item.rarity]) {
        const reward = getItemDismantleReward(item);
        count += 1;
        goldGain += reward.gold;
        matGain += reward.mat;
      }
    }

    return { byRarity, count, goldGain, matGain };
  }, [inventory, selectedRarities]);

  const handleOpenDismantleModal = () => {
    setSelectedRarities({ ...DEFAULT_DISMANTLE_RARITIES });
    setDismantleModalOpen(true);
  };

  const handleToggleRarity = (rarity: Rarity) => {
    setSelectedRarities((prev) => ({ ...prev, [rarity]: !prev[rarity] }));
  };

  const handleConfirmDismantle = () => {
    const activeRarities = RARITY_ORDER.filter((r) => selectedRarities[r]);
    if (activeRarities.length === 0 || dismantlePreview.count === 0) return;
    dismantleByRarities(activeRarities);
    if (selectedItem && selectedRarities[selectedItem.rarity]) {
      setSelectedUid(null);
    }
    setDismantleModalOpen(false);
  };

  const handleEquipSelected = () => {
    if (!selectedItem) return;
    equipItem(selectedItem.uid);
    setSelectedUid(null);
  };

  const handleDismantleSelected = () => {
    if (!selectedItem) return;
    dismantleItem(selectedItem.uid);
    setSelectedUid(null);
  };

  const selectedEquipped = selectedItem ? equipped[selectedItem.slot] : null;
  const selectedPowerDiff = selectedItem
    ? selectedItem.powerScore - (selectedEquipped?.powerScore ?? 0)
    : 0;
  const inspectedEquippedItem = inspectedEquippedSlot ? equipped[inspectedEquippedSlot] : null;

  return (
    <>
      <div className="tab-sticky-top equip-top-toolbar">
        <span className="equip-bag-counter">背包 {inventory.length}/40</span>
        <div className="equip-toolbar-actions">
          <button type="button" className="hud-btn hud-btn-gold" onClick={autoEquipBest}>
            ⚡ 一鍵裝備
          </button>
          <button
            type="button"
            className="hud-btn hud-btn-danger"
            onClick={handleOpenDismantleModal}
          >
            ♻️ 一鍵分解
          </button>
        </div>
      </div>

      <div className="equip-split-layout">
        <div className="equip-left-col" aria-label="已穿戴裝備">
          {slots.map((slot) => {
            const item = equipped[slot];
            const color = item ? RARITY_META[item.rarity].color : 'rgba(148,163,184,0.28)';
            const isComparing = selectedItem?.slot === slot;
            return (
              <button
                key={slot}
                type="button"
                className={`equip-equipped-card ${isComparing ? 'is-comparing' : ''}`}
                style={{
                  borderColor: isComparing ? '#fde047' : color,
                  boxShadow: isComparing
                    ? '0 0 14px rgba(253, 224, 71, 0.35)'
                    : item
                      ? `0 0 10px ${color}24`
                      : undefined,
                }}
                onClick={() => {
                  if (item) {
                    setInspectedEquippedSlot(slot);
                  } else {
                    setCategory((prev) => (prev === slot ? 'all' : slot));
                  }
                }}
                title={item ? `點擊查看【${item.name}】詳細資訊` : `篩選${SLOT_LABELS[slot]}`}
              >
                <div className="equip-equipped-head">
                  <span className="equip-slot-label">{SLOT_LABELS[slot]}</span>
                  {item && (
                    <span className="equip-rarity-chip" style={{ color }}>
                      {RARITY_META[item.rarity].label}
                    </span>
                  )}
                </div>
                {item ? (
                  <div className="equip-equipped-body">
                    <div
                      className="equip-icon-frame equip-icon-sm"
                      style={{
                        borderColor: color,
                        boxShadow: `0 0 10px ${color}66, inset 0 0 5px ${color}33`,
                      }}
                    >
                      <img
                        className="equip-icon-img"
                        src={item.icon || getEquipmentIcon(item.biome, item.slot)}
                        alt={item.name}
                      />
                    </div>
                    <div className="equip-equipped-info">
                      <div className="equip-item-name" style={{ color }}>
                        {item.name}
                      </div>
                      <div className="equip-item-power">戰力 {formatCompactNum(item.powerScore)}</div>
                    </div>
                  </div>
                ) : (
                  <div className="equip-equipped-body">
                    <div className="equip-icon-empty equip-icon-sm" aria-hidden="true">
                      {SLOT_EMPTY_ICONS[slot]}
                    </div>
                    <div className="equip-empty-text">未裝備</div>
                  </div>
                )}
              </button>
            );
          })}
        </div>

        <div className="equip-right-col">
          <div className="equip-cat-tabs" role="tablist" aria-label="裝備部位篩選">
            {EQUIP_CAT_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={category === tab.id}
                className={`equip-cat-tab ${category === tab.id ? 'active' : ''}`}
                onClick={() => setCategory(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="equip-inv-grid-scroll">
            {filteredInventory.length === 0 ? (
              <div className="equip-inv-empty">
                {inventory.length === 0
                  ? '尚無閒置裝備，擊敗魔物或鍛造可獲得新裝備。'
                  : `目前沒有閒置的${category === 'all' ? '' : SLOT_LABELS[category]}裝備。`}
              </div>
            ) : (
              <div className="equip-inv-grid">
                {filteredInventory.map((item) => {
                  const meta = RARITY_META[item.rarity];
                  const curPower = equipped[item.slot]?.powerScore ?? 0;
                  const isUpgrade = item.powerScore > curPower;
                  const isSelected = selectedItem?.uid === item.uid;
                  return (
                    <button
                      key={item.uid}
                      type="button"
                      className={`equip-tile ${isSelected ? 'selected' : ''}`}
                      style={{
                        borderColor: isSelected ? '#ffffff' : meta.color,
                        boxShadow: isSelected
                          ? `0 0 0 2px #facc15, 0 0 14px ${meta.color}99`
                          : `0 0 10px ${meta.color}4d, inset 0 0 6px ${meta.color}33`,
                      }}
                      onClick={() =>
                        setSelectedUid((prev) => (prev === item.uid ? null : item.uid))
                      }
                      title={`${item.name}（戰力 ${formatNum(item.powerScore)}）`}
                    >
                      <img
                        className="equip-tile-img"
                        src={item.icon || getEquipmentIcon(item.biome, item.slot)}
                        alt={item.name}
                      />
                      {isUpgrade && (
                        <span className="equip-tile-up" aria-label="戰力高於目前裝備">
                          ▲
                        </span>
                      )}
                      <span className="equip-tile-power">{formatCompactNum(item.powerScore)}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className={`equip-compare-bar ${selectedItem ? 'has-selection' : ''}`}>
        {selectedItem ? (
          <>
            <div className="equip-compare-main">
              <div
                className="equip-icon-frame equip-icon-xs"
                style={{
                  borderColor: RARITY_META[selectedItem.rarity].color,
                  boxShadow: `0 0 8px ${RARITY_META[selectedItem.rarity].color}66`,
                }}
              >
                <img
                  className="equip-icon-img"
                  src={selectedItem.icon || getEquipmentIcon(selectedItem.biome, selectedItem.slot)}
                  alt={selectedItem.name}
                />
              </div>
              <div className="equip-compare-info">
                <div className="equip-compare-title-row">
                  <span
                    className="equip-compare-name"
                    style={{ color: RARITY_META[selectedItem.rarity].color }}
                  >
                    [{SLOT_LABELS[selectedItem.slot]}] {selectedItem.name}
                  </span>
                  <span
                    className={`equip-diff-badge ${
                      selectedPowerDiff > 0 ? 'up' : selectedPowerDiff < 0 ? 'down' : 'flat'
                    }`}
                  >
                    {selectedPowerDiff > 0
                      ? `+${formatCompactNum(selectedPowerDiff)} ▲`
                      : selectedPowerDiff < 0
                        ? `-${formatCompactNum(Math.abs(selectedPowerDiff))} ▼`
                        : '±0'}
                  </span>
                </div>
                <div className="equip-compare-stats">
                  {formatItemStats(selectedItem)} · 戰力 {formatNum(selectedItem.powerScore)}
                </div>
              </div>
            </div>

            <div className="equip-compare-actions">
              <button type="button" className="hud-btn hud-btn-gold" onClick={handleEquipSelected}>
                裝備
              </button>
              <button
                type="button"
                className="hud-btn hud-btn-danger"
                onClick={handleDismantleSelected}
              >
                分解
              </button>
            </div>
          </>
        ) : (
          <div className="equip-compare-placeholder">
            👆 點選左側已裝備圖示查看詳情，或點選右側背包格比較與裝備
          </div>
        )}
      </div>

      {inspectedEquippedItem &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="modal-backdrop equip-detail-backdrop"
            onClick={() => setInspectedEquippedSlot(null)}
          >
            <div
              className="modal-card glass-panel-gold equip-detail-card"
              style={{
                borderColor: RARITY_META[inspectedEquippedItem.rarity].color,
                boxShadow: `0 18px 46px rgba(0,0,0,0.72), 0 0 28px ${RARITY_META[inspectedEquippedItem.rarity].color}44`,
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="equip-detail-head">
                <div
                  className="equip-icon-frame equip-detail-icon"
                  style={{
                    borderColor: RARITY_META[inspectedEquippedItem.rarity].color,
                    boxShadow: `0 0 18px ${RARITY_META[inspectedEquippedItem.rarity].color}77, inset 0 0 8px ${RARITY_META[inspectedEquippedItem.rarity].color}33`,
                  }}
                >
                  <img
                    className="equip-icon-img"
                    src={
                      inspectedEquippedItem.icon ||
                      getEquipmentIcon(inspectedEquippedItem.biome, inspectedEquippedItem.slot)
                    }
                    alt={inspectedEquippedItem.name}
                  />
                </div>
                <div className="equip-detail-title-wrap">
                  <div className="equip-detail-badges">
                    <span className="equip-detail-tag equipped-tag">已裝備</span>
                    <span
                      className="equip-detail-tag"
                      style={{
                        color: RARITY_META[inspectedEquippedItem.rarity].color,
                        borderColor: `${RARITY_META[inspectedEquippedItem.rarity].color}66`,
                      }}
                    >
                      {RARITY_META[inspectedEquippedItem.rarity].label}
                    </span>
                    <span className="equip-detail-tag">
                      {SLOT_LABELS[inspectedEquippedItem.slot]}
                    </span>
                  </div>
                  <div
                    className="equip-detail-name"
                    style={{ color: RARITY_META[inspectedEquippedItem.rarity].color }}
                  >
                    {inspectedEquippedItem.name}
                  </div>
                  <div className="equip-detail-meta">
                    {BIOMES[inspectedEquippedItem.biome].name}・取得關卡 #{inspectedEquippedItem.stageFound}
                  </div>
                </div>
              </div>

              <div className="equip-detail-power-box">
                <span>裝備總戰力</span>
                <strong>⚔️ {formatNum(inspectedEquippedItem.powerScore)}</strong>
              </div>

              <div className="equip-detail-stats-grid">
                {inspectedEquippedItem.atkBonus > 0 && (
                  <div className="equip-detail-stat-row">
                    <span>攻擊力 ATK</span>
                    <strong>+{formatNum(inspectedEquippedItem.atkBonus)}</strong>
                  </div>
                )}
                {inspectedEquippedItem.hpBonus > 0 && (
                  <div className="equip-detail-stat-row">
                    <span>最大生命 HP</span>
                    <strong>+{formatNum(inspectedEquippedItem.hpBonus)}</strong>
                  </div>
                )}
                {inspectedEquippedItem.defBonus > 0 && (
                  <div className="equip-detail-stat-row">
                    <span>防禦力 DEF</span>
                    <strong>+{formatNum(inspectedEquippedItem.defBonus)}</strong>
                  </div>
                )}
                {inspectedEquippedItem.critBonus > 0 && (
                  <div className="equip-detail-stat-row">
                    <span>暴擊率 CRIT</span>
                    <strong>+{Math.round(inspectedEquippedItem.critBonus * 100)}%</strong>
                  </div>
                )}
              </div>

              <div className="equip-detail-actions">
                <button
                  type="button"
                  className="hud-btn hud-btn-gold"
                  onClick={() => {
                    setCategory(inspectedEquippedItem.slot);
                    setInspectedEquippedSlot(null);
                  }}
                >
                  🔍 篩選同部位背包
                </button>
                <button
                  type="button"
                  className="hud-btn"
                  onClick={() => setInspectedEquippedSlot(null)}
                >
                  關閉
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}

      {dismantleModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="modal-backdrop dismantle-modal-backdrop"
            onClick={() => setDismantleModalOpen(false)}
          >
            <div
              className="modal-card glass-panel-gold dismantle-modal-card"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="modal-title">♻️ 品質篩選一鍵分解</div>
              <p className="dismantle-modal-desc">
                勾選要批次分解的背包品質（身上已穿戴裝備絕不會被分解）：
              </p>

              <div className="dismantle-rarity-list">
                {RARITY_ORDER.map((rarity) => {
                  const meta = RARITY_META[rarity];
                  const checked = selectedRarities[rarity];
                  const count = dismantlePreview.byRarity[rarity];
                  return (
                    <label
                      key={rarity}
                      className={`dismantle-rarity-row ${checked ? 'checked' : ''}`}
                      style={{
                        borderColor: checked ? meta.color : 'rgba(148, 163, 184, 0.22)',
                      }}
                    >
                      <span className="dismantle-rarity-left">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => handleToggleRarity(rarity)}
                        />
                        <span
                          className="dismantle-rarity-dot"
                          style={{ background: meta.color, boxShadow: `0 0 8px ${meta.color}` }}
                        />
                        <span className="dismantle-rarity-name" style={{ color: meta.color }}>
                          {meta.label}
                        </span>
                      </span>
                      <span className="dismantle-rarity-count">{count} 件</span>
                    </label>
                  );
                })}
              </div>

              <div className="dismantle-preview-box">
                預計分解 <strong>{dismantlePreview.count}</strong> 件裝備 → 💰{' '}
                <strong>{formatNum(dismantlePreview.goldGain)}</strong> 金幣 / 💎{' '}
                <strong>{formatNum(dismantlePreview.matGain)}</strong> 素材
              </div>

              <div className="dismantle-modal-actions">
                <button
                  type="button"
                  className="hud-btn"
                  onClick={() => setDismantleModalOpen(false)}
                >
                  取消
                </button>
                <button
                  type="button"
                  className="hud-btn hud-btn-danger"
                  disabled={dismantlePreview.count === 0}
                  onClick={handleConfirmDismantle}
                >
                  確認分解
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}

function SkillsTabDrawer() {
  const skills = useGameStore((s) => s.skills);
  const availableSkillPoints = useGameStore((s) => s.getAvailableSkillPoints());
  const upgradeSkill = useGameStore((s) => s.upgradeSkill);

  return (
    <div className="tab-scroll-list">
      <div className="skill-cards-grid">
        {SKILL_ORDER.map((id) => {
          const def = SKILLS[id];
          const rt = skills[id];
          const canAllocate = availableSkillPoints > 0;
          const multPct = Math.round(
            (def.baseMultiplier + (rt.level - 1) * def.perLevelMultiplier) * 100,
          );
          const scaledSummary =
            id === 'war_cry'
              ? `8 秒內攻擊力 +${multPct}%、攻速 +25%`
              : id === 'whirlwind'
                ? `目前倍率：3 段 × ${multPct}% 攻擊力`
                : `目前倍率：${multPct}% 攻擊力`;
          return (
            <div key={id} className="skill-card">
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                  <strong style={{ color: '#fde68a' }}>{def.name}</strong>
                  <span style={{ color: '#38bdf8', fontWeight: 700 }}>Lv.{rt.level}</span>
                </div>
                <p style={{ fontSize: 11.5, color: '#cbd5e1', lineHeight: 1.45 }}>
                  {def.description}
                </p>
                <div style={{ fontSize: 11, color: '#7dd3fc', marginTop: 4, fontWeight: 600 }}>
                  {scaledSummary}
                </div>
                <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 4 }}>
                  冷卻時間：{def.cooldown} 秒
                </div>
              </div>
              <button
                type="button"
                className="hud-btn hud-btn-gold"
                disabled={!canAllocate}
                onClick={() => upgradeSkill(id)}
              >
                分配 1 點（剩餘 {availableSkillPoints}）
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function CraftTabDrawer() {
  const gold = useGameStore((s) => s.gold);
  const materials = useGameStore((s) => s.materials);
  const craftRecipe = useGameStore((s) => s.craftRecipe);

  return (
    <div className="tab-scroll-list">
      <div className="recipe-grid">
      {CRAFT_RECIPES.map((recipe) => {
        const meta = RARITY_META[recipe.rarity];
        const canAfford = gold >= recipe.goldCost && materials >= recipe.materialCost;
        return (
          <div
            key={recipe.id}
            className="recipe-card"
            style={{
              borderColor: `${meta.color}66`,
              boxShadow: `0 0 12px ${meta.color}1a`,
            }}
          >
            <div className="recipe-card-top">
              <div
                className="equip-icon-frame equip-icon-lg"
                style={{
                  borderColor: meta.color,
                  boxShadow: `0 0 12px ${meta.color}66, inset 0 0 6px ${meta.color}33`,
                }}
              >
                <img
                  className="equip-icon-img"
                  src={recipe.icon || getEquipmentIcon(recipe.biome, recipe.slot)}
                  alt={recipe.name}
                />
              </div>
              <div className="recipe-card-info">
                <div className="recipe-card-header">
                  <strong className="equip-item-name" style={{ color: meta.color }}>
                    {recipe.name}
                  </strong>
                  <span className="recipe-rarity-tag" style={{ color: meta.color }}>
                    {meta.label}
                  </span>
                </div>
                <div style={{ fontSize: 11, color: '#94a3b8' }}>
                  {BIOMES[recipe.biome].name}・{SLOT_LABELS[recipe.slot]}（#{recipe.minStage}+）
                </div>
                <div style={{ fontSize: 11.5, color: '#e2e8f0' }}>
                  💰 {formatNum(recipe.goldCost)} ／ 💎 {recipe.materialCost}
                </div>
              </div>
            </div>
            <button
              className="hud-btn hud-btn-gold"
              disabled={!canAfford}
              onClick={() => craftRecipe(recipe.id)}
            >
              鍛造
            </button>
          </div>
        );
      })}
      </div>
    </div>
  );
}

function HomeTabDrawer() {
  const [saveCode, setSaveCode] = useState('');
  const [saveMsg, setSaveMsg] = useState('');
  const logs = useGameStore((s) => s.logs);
  const exportSaveCode = useGameStore((s) => s.exportSaveCode);
  const importSaveCode = useGameStore((s) => s.importSaveCode);

  const handleExport = () => {
    const code = exportSaveCode();
    setSaveCode(code);
    if (navigator.clipboard) {
      navigator.clipboard.writeText(code).catch(() => {});
      setSaveMsg('已產生並複製 Base64 存檔碼！');
    } else {
      setSaveMsg('已產生 Base64 存檔碼，請手動複製。');
    }
  };

  const handleImport = () => {
    const ok = importSaveCode(saveCode);
    setSaveMsg(ok ? '存檔匯入成功！' : '存檔碼格式錯誤，請確認後再試。');
  };

  return (
    <>
      <div className="tab-sticky-top">
        <div className="save-box">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
            <strong style={{ fontSize: 12.5 }}>💾 存檔碼管理（Base64）</strong>
            <div style={{ display: 'flex', gap: 6 }}>
              <button className="hud-btn hud-btn-gold" onClick={handleExport}>
                匯出存檔碼
              </button>
              <button className="hud-btn" onClick={handleImport}>
                匯入存檔碼
              </button>
            </div>
          </div>
          <textarea
            id="save-code-input"
            name="saveCode"
            className="save-textarea"
            value={saveCode}
            onChange={(e) => setSaveCode(e.target.value)}
            placeholder="點擊「匯出存檔碼」產生備份，或貼上存檔碼後點「匯入存檔碼」..."
          />
          {saveMsg && <div style={{ fontSize: 11.5, color: '#fde68a' }}>{saveMsg}</div>}
        </div>
        <div style={{ fontSize: 12, fontWeight: 700, color: '#cbd5e1' }}>
          完整戰鬥紀錄
        </div>
      </div>

      <div className="tab-scroll-list">
        <div className="full-log-box">
          {logs.map((entry) => (
            <div key={entry.id} className={`log-entry ${entry.category}`}>
              • {entry.message}
            </div>
          ))}
        </div>
      </div>
    </>
  );
}

export function TabDrawer() {
  const activeTab = useGameStore((s) => s.activeTab);
  const setTab = useGameStore((s) => s.setTab);
  const gold = useGameStore((s) => s.gold);
  const materials = useGameStore((s) => s.materials);
  const combatPhase = useGameStore((s) => s.combatPhase);
  const stage = useGameStore((s) => s.stage);
  const retreatToSafeFarm = useGameStore((s) => s.retreatToSafeFarm);
  const retryCurrentStage = useGameStore((s) => s.retryCurrentStage);
  const availableSkillPoints = useGameStore((s) => s.getAvailableSkillPoints());
  const spentSkillPoints = useGameStore((s) => s.getTotalSpentSkillPoints());
  const resetSkills = useGameStore((s) => s.resetSkills);

  if (!activeTab) return null;

  const title = TABS.find((t) => t.id === activeTab)?.label ?? '';

  return (
    <section className="drawer-panel glass-panel-gold">
      <div className="drawer-header">
        <div className="drawer-header-left">
          <span className="drawer-title">{title}</span>
          {activeTab === 'skills' ? (
            <div className="drawer-skill-tools">
              <span className={`drawer-sp-badge ${availableSkillPoints > 0 ? 'has-points' : ''}`}>
                剩餘點數：{availableSkillPoints}
              </span>
              <button
                type="button"
                className="hud-btn drawer-reset-sp-btn"
                disabled={spentSkillPoints === 0}
                onClick={resetSkills}
              >
                🔄 免費重置
              </button>
            </div>
          ) : (
            <span className="drawer-live-wallet">
              💰 {formatNum(gold)} · 💎 {formatNum(materials)}
            </span>
          )}
        </div>
        <button className="hud-btn drawer-close-btn" onClick={() => setTab(null)}>
          ✕ 關閉
        </button>
      </div>

      {combatPhase === 'defeated' && (
        <div className="drawer-defeat-bar">
          <span>☠️ 戰敗強化中</span>
          <div className="defeat-compact-actions">
            <button
              className="hud-btn defeat-compact-retry"
              onClick={() => {
                setTab(null);
                retryCurrentStage();
              }}
            >
              ⚔️ 滿血再戰 (#{stage})
            </button>
            <button
              className="hud-btn defeat-compact-retreat"
              onClick={() => {
                setTab(null);
                retreatToSafeFarm();
              }}
            >
              🔄 安全農怪
            </button>
          </div>
        </div>
      )}

      <div className="drawer-body">
        {activeTab === 'hero' && <HeroTabDrawer />}
        {activeTab === 'items' && <ItemsTabDrawer />}
        {activeTab === 'skills' && <SkillsTabDrawer />}
        {activeTab === 'craft' && <CraftTabDrawer />}
        {activeTab === 'home' && <HomeTabDrawer />}
      </div>
    </section>
  );
}

export function BottomDock() {
  const hero = useGameStore((s) => s.party[0]);
  const getHeroStats = useGameStore((s) => s.getHeroStats);
  const skills = useGameStore((s) => s.skills);
  const warCryRemaining = useGameStore((s) => s.warCryRemaining);
  const autoCastSkills = useGameStore((s) => s.autoCastSkills);
  const activeTab = useGameStore((s) => s.activeTab);
  const combatPhase = useGameStore((s) => s.combatPhase);
  const castSkill = useGameStore((s) => s.castSkill);
  const toggleAutoCast = useGameStore((s) => s.toggleAutoCast);
  const setTab = useGameStore((s) => s.setTab);
  const hints = useUpgradeHints();

  const stats = getHeroStats();
  const expNeeded = getExpToNextLevel(hero.level);
  const hpPct = Math.max(0, Math.min(100, (hero.hp / Math.max(1, stats.maxHp)) * 100));
  const expPct = Math.max(0, Math.min(100, (hero.exp / Math.max(1, expNeeded)) * 100));

  const getTabBadge = (tabId: NavTab): { show: boolean; count?: number } => {
    if (tabId === 'hero') return { show: hints.canUpgradeStat };
    if (tabId === 'items') return { show: hints.betterEquipCount > 0, count: hints.betterEquipCount };
    if (tabId === 'skills') {
      return { show: hints.canUpgradeSkill, count: hints.availableSkillPoints };
    }
    if (tabId === 'craft') return { show: hints.canCraft };
    return { show: false };
  };

  return (
    <>
      {activeTab === null &&
        combatPhase !== 'defeated' &&
        combatPhase !== 'walking' &&
        combatPhase !== 'biome_transition' &&
        hints.topHint && (
        <button
          className={`upgrade-hint-pill tone-${hints.topHint.tone}`}
          onClick={() => setTab(hints.topHint!.tab)}
        >
          {hints.topHint.text}
        </button>
      )}

      <footer className="bottom-dock glass-panel">
      <div className="hero-skill-row">
        <div className="hero-bars">
          <div className="hero-bar-line">
            <span className="hero-bar-label">HP</span>
            <div className="hero-bar-track">
              <div className="hero-hp-fill" style={{ width: `${hpPct}%` }} />
            </div>
            <span className="hero-bar-val">
              {formatNum(hero.hp)}/{formatNum(stats.maxHp)}
            </span>
          </div>
          <div className="hero-bar-line">
            <span className="hero-bar-label">EXP</span>
            <div className="hero-bar-track">
              <div className="hero-exp-fill" style={{ width: `${expPct}%` }} />
            </div>
            <span className="hero-bar-val">
              {warCryRemaining > 0 ? (
                <span className="warcry-badge">🔥 戰吼 {warCryRemaining.toFixed(1)}s</span>
              ) : (
                `${formatNum(hero.exp)}/${formatNum(expNeeded)}`
              )}
            </span>
          </div>
        </div>

        <div className="skill-bar">
          {SKILL_ORDER.map((id) => {
            const def = SKILLS[id];
            const rt = skills[id];
            const onCd = rt.cooldownRemaining > 0;
            const cdPct = onCd
              ? Math.max(0, Math.min(100, (rt.cooldownRemaining / Math.max(0.1, def.cooldown)) * 100))
              : 0;
            return (
              <button
                key={id}
                className={`skill-btn ${onCd ? 'on-cd' : ''}`}
                disabled={onCd}
                onClick={() => castSkill(id, true)}
                title={def.description}
              >
                {onCd && (
                  <span
                    className="skill-cd-sweep"
                    style={{ height: `${cdPct}%` }}
                    aria-hidden="true"
                  />
                )}
                <span className="skill-btn-name">{def.name}</span>
                {onCd ? (
                  <span className="skill-btn-cd">{rt.cooldownRemaining.toFixed(1)}s</span>
                ) : (
                  <span className="skill-btn-lv">Lv.{rt.level}</span>
                )}
              </button>
            );
          })}
          <button
            className={`auto-cast-btn ${autoCastSkills ? 'on' : ''}`}
            onClick={toggleAutoCast}
          >
            自動施放
            <br />
            {autoCastSkills ? 'ON' : 'OFF'}
          </button>
        </div>
      </div>

      <nav className="bottom-nav">
        {TABS.map((tab) => {
          const badge = getTabBadge(tab.id);
          return (
            <button
              key={tab.id}
              className={`nav-tab ${activeTab === tab.id ? 'active' : ''}`}
              onClick={() => setTab(tab.id)}
            >
              <span>{tab.label}</span>
              {badge.show && (
                <span
                  className={badge.count ? 'tab-alert-count' : 'tab-alert-dot'}
                  aria-label="可強化或裝備提示"
                >
                  {badge.count ?? ''}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </footer>
    </>
  );
}

export function GameModals() {
  const offlineSummary = useGameStore((s) => s.offlineSummary);
  const dismissOfflineSummary = useGameStore((s) => s.dismissOfflineSummary);
  const showVictoryModal = useGameStore((s) => s.showVictoryModal);
  const dismissVictoryModal = useGameStore((s) => s.dismissVictoryModal);
  const combatPhase = useGameStore((s) => s.combatPhase);
  const bossClearBanner = useGameStore((s) => s.bossClearBanner);
  const pendingStage = useGameStore((s) => s.pendingStage);
  const pendingBiomeName = useGameStore((s) => s.pendingBiomeName);
  const stage = useGameStore((s) => s.stage);
  const zoneName = useGameStore((s) => s.zoneName);
  const enemyName = useGameStore((s) => s.enemy.name);
  const defeatEnemyName = useGameStore((s) => s.defeatEnemyName);
  const activeTab = useGameStore((s) => s.activeTab);
  const setTab = useGameStore((s) => s.setTab);
  const retreatToSafeFarm = useGameStore((s) => s.retreatToSafeFarm);
  const retryCurrentStage = useGameStore((s) => s.retryCurrentStage);

  const safeFarmStage = Math.max(1, stage - 1);
  const targetStage = pendingStage ?? stage;
  const killerName = defeatEnemyName ?? enemyName;

  return (
    <>
      {bossClearBanner && (
        <div
          key={bossClearBanner.id}
          className={`boss-clear-overlay ${bossClearBanner.tier === 'mega_boss' ? 'mega' : 'major'}`}
        >
          <div className="boss-clear-ribbon">
            <div className="boss-clear-sub">
              {bossClearBanner.tier === 'mega_boss'
                ? `BIOME CONQUERED • STAGE #${bossClearBanner.stage}`
                : `STAGE #${bossClearBanner.stage} CLEARED`}
            </div>
            <div className="boss-clear-title">
              {bossClearBanner.tier === 'mega_boss'
                ? '👑 霸主討伐！區域通關！'
                : '⚔️ BOSS 擊破！通關成功！'}
            </div>
            <div className="boss-clear-rewards">
              擊敗【{bossClearBanner.bossName}】・💰 +{formatNum(bossClearBanner.goldGain)} ・ ✨ +
              {formatNum(bossClearBanner.expGain)}
            </div>
          </div>
        </div>
      )}

      {combatPhase === 'biome_transition' && (
        <div className="biome-banner-overlay">
          <div className="biome-banner-card">
            <div className="biome-banner-sub">✨ 浮空島傳送陣啟動・踏入全新領域 ✨</div>
            <div className="biome-banner-title">{pendingBiomeName ?? zoneName}</div>
            <div className="biome-banner-stage">STAGE #{targetStage}</div>
          </div>
        </div>
      )}

      {combatPhase === 'walking' && (
        <div className="walking-banner-pill">
          🌀 羅德正跑向傳送門 — 前往第 #{targetStage} 關！
        </div>
      )}

      {combatPhase === 'defeated' && activeTab === null && (
        <div className="defeat-overlay">
          <div className="defeat-card">
            <div className="defeat-badge">DEFEATED</div>
            <h2 className="defeat-title">☠️ 羅德力竭倒下</h2>
            <div className="defeat-enemy-pill">敗於：{killerName}</div>
            <p className="defeat-hint">
              怪物戰力大幅提升！建議先強化屬性、分配技能點或穿戴更強裝備。
            </p>

            <div className="defeat-primary-actions">
              <button className="defeat-btn-retreat" onClick={retreatToSafeFarm}>
                🔄 退回第 #{safeFarmStage} 關安全農怪
              </button>
              <button className="defeat-btn-retry" onClick={retryCurrentStage}>
                ⚔️ 滿血原地再戰 (#{stage})
              </button>
            </div>

            <div className="defeat-quick-links">
              <button className="hud-btn defeat-quick-btn" onClick={() => setTab('hero')}>
                🛡️ 前往強化角色
              </button>
              <button className="hud-btn defeat-quick-btn" onClick={() => setTab('items')}>
                🎒 整理裝備欄
              </button>
            </div>
          </div>
        </div>
      )}

      {combatPhase === 'defeated' && activeTab !== null && (
        <>
          <div className="defeat-vignette-passive" aria-hidden="true" />
          <div className="defeat-compact-banner">
            <span className="defeat-compact-text">☠️ 羅德戰敗（強化中）</span>
            <div className="defeat-compact-actions">
              <button className="hud-btn defeat-compact-retry" onClick={retryCurrentStage}>
                ⚔️ 滿血再戰
              </button>
              <button className="hud-btn defeat-compact-retreat" onClick={retreatToSafeFarm}>
                🔄 安全農怪
              </button>
            </div>
          </div>
        </>
      )}

      {offlineSummary && (
        <div className="modal-backdrop">
          <div className="modal-card glass-panel-gold">
            <div className="modal-title">🌙 離線掛機收益結算</div>
            <div style={{ fontSize: 13, color: '#cbd5e1' }}>
              離線時間：{formatDuration(offlineSummary.elapsedSeconds)}
            </div>
            <div className="modal-stats">
              <div className="stat-card">
                <span className="stat-card-label">獲得金幣</span>
                <span className="stat-card-value">💰 +{formatNum(offlineSummary.goldEarned)}</span>
              </div>
              <div className="stat-card">
                <span className="stat-card-label">獲得經驗</span>
                <span className="stat-card-value">✨ +{formatNum(offlineSummary.expEarned)}</span>
              </div>
              <div className="stat-card">
                <span className="stat-card-label">獲得素材</span>
                <span className="stat-card-value">💎 +{formatNum(offlineSummary.materialsEarned)}</span>
              </div>
              <div className="stat-card">
                <span className="stat-card-label">估算討伐數</span>
                <span className="stat-card-value">⚔️ {formatNum(offlineSummary.killsEstimated)} 隻</span>
              </div>
            </div>
            <button className="hud-btn hud-btn-gold" style={{ padding: '10px 14px', fontSize: 14 }} onClick={dismissOfflineSummary}>
              領取
            </button>
          </div>
        </div>
      )}

      {showVictoryModal && (
        <div className="modal-backdrop">
          <div className="modal-card glass-panel-gold">
            <div className="modal-title">👑 恭喜通關《羅德放置 3D》！</div>
            <p style={{ fontSize: 13.5, color: '#e2e8f0', lineHeight: 1.6 }}>
              大劍戰士羅德成功擊敗第 150 關終極大 Boss
              <br />
              <strong style={{ color: '#fde047' }}>【永凍冰晶巨龍・極地之王】</strong>！
              <br />
              你已征服翠綠森林、灼熱沙漠與永凍冰原，接下來可繼續挑戰無盡輪迴關卡！
            </p>
            <button
              className="hud-btn hud-btn-gold"
              style={{ padding: '10px 14px', fontSize: 14 }}
              onClick={dismissVictoryModal}
            >
              繼續無盡挑戰
            </button>
          </div>
        </div>
      )}
    </>
  );
}
