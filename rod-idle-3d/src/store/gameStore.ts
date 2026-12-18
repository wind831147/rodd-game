import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  CRAFT_RECIPES,
  ENEMY_SKILLS,
  RARITY_META,
  SKILLS,
  computeHeroStats,
  computeOfflineSummary,
  craftEquipment,
  createEnemyForStage,
  getBiomeForStage,
  getEquipmentIcon,
  getExpToNextLevel,
  getSkillUpgradeCost,
  getStageTier,
  getUpgradeCost,
  getWeatherForStage,
  rollEquipmentDrop,
} from '../game/data/gameData';
import { playSfx } from '../game/audio';
import type {
  ActiveEnemy,
  BattleLogEntry,
  BiomeId,
  BossClearBanner,
  CombatPhase,
  CombatVfxEvent,
  DefeatReason,
  EquipSlot,
  EquipmentItem,
  FloatingDamage,
  HeroState,
  HeroStats,
  HeroUpgrades,
  LogCategory,
  NavTab,
  OfflineSummary,
  SkillId,
  SkillRuntime,
  WeatherType,
} from '../game/types';

let seqId = 1;
const nextId = () => seqId++;

const INITIAL_HERO: HeroState = {
  id: 'hero_rod',
  name: '羅德',
  role: 'greatsword_warrior',
  level: 1,
  exp: 0,
  hp: 110,
  upgrades: {
    atkLevel: 1,
    hpLevel: 1,
    defLevel: 1,
    critLevel: 1,
    aspdLevel: 1,
  },
};

const INITIAL_SKILLS: Record<SkillId, SkillRuntime> = {
  heavy_cleave: { id: 'heavy_cleave', level: 1, cooldownRemaining: 0 },
  whirlwind: { id: 'whirlwind', level: 1, cooldownRemaining: 0 },
  war_cry: { id: 'war_cry', level: 1, cooldownRemaining: 0 },
};

const INITIAL_EQUIPPED: Record<EquipSlot, EquipmentItem | null> = {
  weapon: null,
  armor: null,
  accessory: null,
};

export interface GameState {
  stage: number;
  maxStageReached: number;
  biome: BiomeId;
  zoneName: string;
  weather: WeatherType;
  weatherOverride: WeatherType | null;
  killsInStage: number;
  isFarmingFallback: boolean;
  bossTimer: number;
  clearedFinalBoss: boolean;
  showVictoryModal: boolean;

  party: HeroState[];
  equipped: Record<EquipSlot, EquipmentItem | null>;
  inventory: EquipmentItem[];
  skills: Record<SkillId, SkillRuntime>;
  autoCastSkills: boolean;
  warCryRemaining: number;

  gold: number;
  materials: number;
  speed: 1 | 2 | 3;
  muted: boolean;

  activeTab: NavTab | null;
  logFilter: 'all' | LogCategory;
  logs: BattleLogEntry[];

  enemy: ActiveEnemy;
  combatPhase: CombatPhase;
  phaseTimer: number;
  phaseDuration: number;
  portalFlashed: boolean;
  pendingStage: number | null;
  pendingEnemy: ActiveEnemy | null;
  pendingBiomeId: BiomeId | null;
  pendingBiomeName: string | null;
  pendingWeather: WeatherType | null;

  defeatReason: DefeatReason | null;
  defeatEnemyName: string | null;
  bossClearBanner: BossClearBanner | null;

  enemyTelegraphing: boolean;
  enemyNextIsSkill: boolean;
  enemyAttackCount: number;
  activeEnemySkillName: string | null;
  activeEnemySkillAt: number;

  hitStopRemaining: number;
  heroAttackAcc: number;
  enemyAttackAcc: number;

  // Ephemeral visual timestamps & VFX queues (ALL use performance.now())
  lastAttackAt: number;
  lastSkillAt: number;
  lastSkillId: SkillId | null;
  lastHeroHitAt: number;
  lastEnemyHitAt: number;
  lastEnemyAttackAt: number;
  lastEnemySkillAt: number;
  lastShakeAt: number;
  vfxEvents: CombatVfxEvent[];
  floatingDamages: FloatingDamage[];

  lastSavedAt: number;
  offlineSummary: OfflineSummary | null;

  getHeroStats: () => HeroStats;
  setTab: (tab: NavTab | null) => void;
  setLogFilter: (filter: 'all' | LogCategory) => void;
  cycleSpeed: () => void;
  toggleMute: () => void;
  toggleAutoCast: () => void;

  stepSimulation: (deltaSec: number) => void;
  castSkill: (skillId: SkillId, manual?: boolean) => void;
  retryBoss: () => void;
  retreatToSafeFarm: () => void;
  retryCurrentStage: () => void;

  upgradeStat: (key: keyof HeroUpgrades) => void;
  upgradeSkill: (skillId: SkillId) => void;
  equipItem: (uid: string) => void;
  autoEquipBest: () => void;
  dismantleItem: (uid: string) => void;
  dismantleAllLower: () => void;
  craftRecipe: (recipeId: string) => void;

  dismissOfflineSummary: () => void;
  dismissVictoryModal: () => void;
  exportSaveCode: () => string;
  importSaveCode: (code: string) => boolean;

  debugJumpStage: (targetStage: number) => void;
  debugGrantResources: (gold: number, materials: number) => void;
  debugSetWeather: (weather: WeatherType | null) => void;
}

function pushLog(logs: BattleLogEntry[], category: LogCategory, message: string): BattleLogEntry[] {
  return [{ id: nextId(), category, message }, ...logs.slice(0, 59)];
}

function normalizeItem(item: EquipmentItem | null): EquipmentItem | null {
  if (!item) return null;
  if (!item.icon) return { ...item, icon: getEquipmentIcon(item.biome, item.slot) };
  if (item.icon.startsWith('/icons/')) {
    return { ...item, icon: `.${item.icon}` };
  }
  return item;
}

export const useGameStore = create<GameState>()(
  persist(
    (set, get) => ({
      stage: 1,
      maxStageReached: 1,
      biome: 'forest',
      zoneName: '翠綠森林',
      weather: getWeatherForStage(1),
      weatherOverride: null,
      killsInStage: 0,
      isFarmingFallback: false,
      bossTimer: 0,
      clearedFinalBoss: false,
      showVictoryModal: false,

      party: [INITIAL_HERO],
      equipped: { ...INITIAL_EQUIPPED },
      inventory: [],
      skills: {
        heavy_cleave: { ...INITIAL_SKILLS.heavy_cleave },
        whirlwind: { ...INITIAL_SKILLS.whirlwind },
        war_cry: { ...INITIAL_SKILLS.war_cry },
      },
      autoCastSkills: true,
      warCryRemaining: 0,

      gold: 0,
      materials: 0,
      speed: 1,
      muted: false,

      activeTab: null,
      logFilter: 'all',
      logs: [
        { id: 0, category: 'system', message: '歡迎來到《羅德放置 3D》！大劍戰士羅德已踏上翠綠森林浮空島。' },
      ],

      enemy: createEnemyForStage(1, 0),
      combatPhase: 'fighting',
      phaseTimer: 0,
      phaseDuration: 1,
      portalFlashed: false,
      pendingStage: null,
      pendingEnemy: null,
      pendingBiomeId: null,
      pendingBiomeName: null,
      pendingWeather: null,

      defeatReason: null,
      defeatEnemyName: null,
      bossClearBanner: null,

      enemyTelegraphing: false,
      enemyNextIsSkill: false,
      enemyAttackCount: 0,
      activeEnemySkillName: null,
      activeEnemySkillAt: 0,

      hitStopRemaining: 0,
      heroAttackAcc: 0,
      enemyAttackAcc: 0,

      lastAttackAt: 0,
      lastSkillAt: 0,
      lastSkillId: null,
      lastHeroHitAt: 0,
      lastEnemyHitAt: 0,
      lastEnemyAttackAt: 0,
      lastEnemySkillAt: 0,
      lastShakeAt: 0,
      vfxEvents: [],
      floatingDamages: [],

      lastSavedAt: Date.now(),
      offlineSummary: null,

      getHeroStats: () => {
        const s = get();
        return computeHeroStats(s.party[0], s.equipped, s.warCryRemaining > 0);
      },

      setTab: (tab) => {
        playSfx('button', get().muted);
        set((s) => ({ activeTab: s.activeTab === tab ? null : tab }));
      },

      setLogFilter: (logFilter) => set({ logFilter }),

      cycleSpeed: () => {
        playSfx('button', get().muted);
        set((s) => ({ speed: s.speed === 1 ? 2 : s.speed === 2 ? 3 : 1 }));
      },

      toggleMute: () => set((s) => ({ muted: !s.muted })),

      toggleAutoCast: () => {
        playSfx('button', get().muted);
        set((s) => ({ autoCastSkills: !s.autoCastSkills }));
      },

      stepSimulation: (rawDelta) => {
        const s = get();
        const now = performance.now();
        const clampedRaw = Math.min(rawDelta, 0.08);

        // Pause combat while Offline Summary or Victory modal is open so player never gets killed behind a modal
        if (s.offlineSummary !== null || s.showVictoryModal) {
          return;
        }

        // Defeated screen: pause combat cleanly until player chooses Retreat or Retry!
        if (s.combatPhase === 'defeated') {
          const vfxEvents = s.vfxEvents.filter((e) => now - e.createdAt < 1100);
          const floatingDamages = s.floatingDamages.filter((d) => now - d.createdAt < 1000);
          if (vfxEvents.length !== s.vfxEvents.length || floatingDamages.length !== s.floatingDamages.length) {
            set({ vfxEvents, floatingDamages });
          }
          return;
        }

        // Hit-stop freeze-frame on crits/skills
        if (s.hitStopRemaining > 0) {
          set({ hitStopRemaining: Math.max(0, s.hitStopRemaining - clampedRaw) });
          return;
        }

        const dt = clampedRaw * s.speed;

        // Handle A -> Portal -> B walking & biome_transition phases
        if (s.combatPhase === 'walking' || s.combatPhase === 'biome_transition') {
          const nextTimer = Math.max(0, s.phaseTimer - clampedRaw);
          const progress = 1 - nextTimer / Math.max(0.01, s.phaseDuration);
          let vfxEvents = s.vfxEvents.filter((e) => now - e.createdAt < 1200);
          const floatingDamages = s.floatingDamages.filter(
            (d) => now - d.createdAt < (d.isKillCallout ? 1350 : 1000)
          );
          const bossClearBanner =
            s.bossClearBanner && now - s.bossClearBanner.createdAt < s.bossClearBanner.durationMs
              ? s.bossClearBanner
              : null;

          let portalFlashed = s.portalFlashed;
          let stage = s.stage;
          let enemy = s.enemy;
          let biome = s.biome;
          let zoneName = s.zoneName;
          let weather = s.weather;

          const flashThreshold = s.combatPhase === 'biome_transition' ? 0.48 : 0.62;
          if (!portalFlashed && progress >= flashThreshold) {
            portalFlashed = true;
            playSfx('skill', s.muted);
            vfxEvents = [...vfxEvents, { id: nextId(), type: 'portal_flash', createdAt: now }];
            // Atomically swap stage, enemy, biome, and weather right inside the portal flash!
            if (s.pendingStage !== null) stage = s.pendingStage;
            if (s.pendingEnemy !== null) enemy = s.pendingEnemy;
            if (s.pendingBiomeId) biome = s.pendingBiomeId;
            if (s.pendingBiomeName) zoneName = s.pendingBiomeName;
            if (s.pendingWeather) weather = s.weatherOverride ?? s.pendingWeather;
          }

          if (nextTimer <= 0) {
            set({
              combatPhase: 'fighting',
              phaseTimer: 0,
              portalFlashed: false,
              stage: s.pendingStage ?? stage,
              enemy: s.pendingEnemy ?? enemy,
              biome: s.pendingBiomeId ?? biome,
              zoneName: s.pendingBiomeName ?? zoneName,
              weather: s.weatherOverride ?? s.pendingWeather ?? weather,
              pendingStage: null,
              pendingEnemy: null,
              pendingBiomeId: null,
              pendingBiomeName: null,
              pendingWeather: null,
              enemyTelegraphing: false,
              bossClearBanner,
              vfxEvents,
              floatingDamages,
            });
          } else {
            set({
              phaseTimer: nextTimer,
              portalFlashed,
              stage,
              enemy,
              biome,
              zoneName,
              weather,
              bossClearBanner,
              vfxEvents,
              floatingDamages,
            });
          }
          return;
        }

        const hero = s.party[0];
        const stats = computeHeroStats(hero, s.equipped, s.warCryRemaining > 0);

        let warCryRemaining = Math.max(0, s.warCryRemaining - dt);
        const skills: Record<SkillId, SkillRuntime> = {
          heavy_cleave: {
            ...s.skills.heavy_cleave,
            cooldownRemaining: Math.max(0, s.skills.heavy_cleave.cooldownRemaining - dt),
          },
          whirlwind: {
            ...s.skills.whirlwind,
            cooldownRemaining: Math.max(0, s.skills.whirlwind.cooldownRemaining - dt),
          },
          war_cry: {
            ...s.skills.war_cry,
            cooldownRemaining: Math.max(0, s.skills.war_cry.cooldownRemaining - dt),
          },
        };

        let heroHp = Math.min(stats.maxHp, hero.hp + stats.regen * dt);

        // Boss 30s timer check -> dramatic defeat screen instead of silent retreat!
        let bossTimer = s.bossTimer;
        if (s.enemy.tier !== 'normal' && bossTimer > 0) {
          bossTimer = Math.max(0, bossTimer - dt);
          if (bossTimer <= 0) {
            playSfx('boss_spawn', s.muted);
            set({
              combatPhase: 'defeated',
              defeatReason: 'boss_timeout',
              defeatEnemyName: s.enemy.name,
              bossTimer: 0,
              enemyTelegraphing: false,
              heroAttackAcc: 0,
              enemyAttackAcc: 0,
              logs: pushLog(s.logs, 'system', `⏱ 挑戰 ${s.enemy.name} 逾時！請強化屬性或裝備後再戰。`),
            });
            return;
          }
        }

        let vfxEvents = s.vfxEvents.filter((e) => now - e.createdAt < 1100);
        let floatingDamages = s.floatingDamages.filter(
          (d) => now - d.createdAt < (d.isKillCallout ? 1350 : 1000)
        );
        let bossClearBanner =
          s.bossClearBanner && now - s.bossClearBanner.createdAt < s.bossClearBanner.durationMs
            ? s.bossClearBanner
            : null;

        let heroAttackAcc = s.heroAttackAcc + dt;
        let enemyAttackAcc = s.enemyAttackAcc + dt;
        const heroInterval = 1 / Math.max(0.5, stats.aspd);

        let enemy = { ...s.enemy };
        let logs = s.logs;
        let lastAttackAt = s.lastAttackAt;
        let lastEnemyHitAt = s.lastEnemyHitAt;
        let lastEnemyAttackAt = s.lastEnemyAttackAt;
        let lastEnemySkillAt = s.lastEnemySkillAt;
        let lastHeroHitAt = s.lastHeroHitAt;
        let lastShakeAt = s.lastShakeAt;
        let enemyAttackCount = s.enemyAttackCount;
        let activeEnemySkillName =
          now - s.activeEnemySkillAt < 1400 ? s.activeEnemySkillName : null;
        let activeEnemySkillAt = s.activeEnemySkillAt;

        // Auto-cast ready hero skill
        if (s.autoCastSkills) {
          const order: SkillId[] = ['war_cry', 'heavy_cleave', 'whirlwind'];
          for (const sid of order) {
            if (skills[sid].cooldownRemaining <= 0) {
              set({
                skills,
                warCryRemaining,
                bossTimer,
                party: [{ ...hero, hp: heroHp }],
                vfxEvents,
                floatingDamages,
              });
              get().castSkill(sid, false);
              return;
            }
          }
        }

        // Hero melee normal attack
        let enemyDied = false;
        if (heroAttackAcc >= heroInterval) {
          heroAttackAcc -= heroInterval;
          const isCrit = Math.random() < stats.critRate;
          const rawDmg = stats.atk * (0.92 + Math.random() * 0.16);
          const dmg = Math.max(1, Math.round(isCrit ? rawDmg * stats.critDmg : rawDmg));
          enemy.hp = Math.max(0, enemy.hp - dmg);
          lastAttackAt = now;
          lastEnemyHitAt = now;
          if (isCrit) lastShakeAt = now;

          playSfx(isCrit ? 'crit' : 'slash', s.muted);
          vfxEvents = [
            ...vfxEvents,
            { id: nextId(), type: 'slash', isCrit, createdAt: now },
            { id: nextId(), type: 'enemy_hit', isCrit, createdAt: now },
          ];
          floatingDamages = [
            ...floatingDamages,
            { id: nextId(), amount: dmg, isCrit, isSkill: false, createdAt: now },
          ];
          logs = pushLog(
            logs,
            'combat',
            `羅德揮砍 ${enemy.name} 造成 ${dmg.toLocaleString()} 點${isCrit ? '暴擊' : ''}傷害`
          );

          if (enemy.hp <= 0) {
            enemyDied = true;
          }
        }

        // Enemy melee strike OR enemy active skill!
        const skillCadence = enemy.tier === 'normal' ? 3 : 2;
        if (!enemyDied && enemyAttackAcc >= enemy.attackInterval) {
          enemyAttackAcc -= enemy.attackInterval;
          enemyAttackCount += 1;
          const useEnemySkill = enemyAttackCount % skillCadence === 0;
          const skillDef = ENEMY_SKILLS[enemy.id];

          const rawEnemyAtk = useEnemySkill ? enemy.atk * skillDef.multiplier : enemy.atk;
          const mitigated = Math.max(1, Math.round(rawEnemyAtk - stats.def * 0.62));
          heroHp = Math.max(0, heroHp - mitigated);
          lastEnemyAttackAt = now;
          lastHeroHitAt = now;

          if (useEnemySkill) {
            lastEnemySkillAt = now;
            lastShakeAt = now;
            activeEnemySkillName = `${enemy.name}・${skillDef.name}`;
            activeEnemySkillAt = now;
            playSfx('boss_spawn', s.muted);
            vfxEvents = [...vfxEvents, { id: nextId(), type: skillDef.vfxType, createdAt: now }];
            floatingDamages = [
              ...floatingDamages,
              {
                id: nextId(),
                amount: mitigated,
                isCrit: true,
                isSkill: true,
                isHeroDamage: true,
                label: skillDef.name,
                createdAt: now,
              },
            ];
            logs = pushLog(
              logs,
              'combat',
              `⚡ ${enemy.name} 施放【${skillDef.name}】對羅德造成 ${mitigated.toLocaleString()} 點重創！`
            );
          } else {
            playSfx('slash', s.muted);
            vfxEvents = [...vfxEvents, { id: nextId(), type: 'enemy_strike', createdAt: now }];
            floatingDamages = [
              ...floatingDamages,
              {
                id: nextId(),
                amount: mitigated,
                isCrit: false,
                isSkill: false,
                isHeroDamage: true,
                createdAt: now,
              },
            ];
          }

          if (heroHp <= 0) {
            playSfx('enemy_death', s.muted);
            set({
              party: [{ ...hero, hp: 0 }],
              combatPhase: 'defeated',
              defeatReason: 'hero_died',
              defeatEnemyName: enemy.name,
              enemyTelegraphing: false,
              lastHeroHitAt,
              lastEnemyAttackAt,
              lastEnemySkillAt,
              lastShakeAt: now,
              vfxEvents,
              floatingDamages,
              heroAttackAcc: 0,
              enemyAttackAcc: 0,
              logs: pushLog(logs, 'system', `☠️ 羅德遭 ${enemy.name} 擊倒！請強化屬性或穿戴裝備後再戰。`),
            });
            return;
          }
        }

        // Handle enemy defeat
        if (enemyDied) {
          playSfx('enemy_death', s.muted);
          vfxEvents = [...vfxEvents, { id: nextId(), type: 'enemy_death', createdAt: now }];

          const goldGain = enemy.goldReward;
          const expGain = enemy.expReward;
          const matGain =
            enemy.tier === 'mega_boss' ? 12 : enemy.tier === 'major_boss' ? 4 : Math.random() < 0.35 ? 1 : 0;

          if (enemy.tier === 'normal') {
            floatingDamages = [
              ...floatingDamages,
              {
                id: nextId(),
                amount: goldGain,
                isCrit: false,
                isSkill: false,
                isKillCallout: true,
                label: '⚔️ 擊倒！',
                createdAt: now,
              },
            ];
          } else {
            bossClearBanner = {
              id: nextId(),
              stage: s.stage,
              bossName: enemy.name,
              tier: enemy.tier,
              goldGain,
              expGain,
              createdAt: now,
              durationMs: enemy.tier === 'mega_boss' ? 2600 : 2100,
            };
          }

          let nextLevel = hero.level;
          let nextExp = hero.exp + expGain;
          let leveledUp = false;
          while (nextExp >= getExpToNextLevel(nextLevel)) {
            nextExp -= getExpToNextLevel(nextLevel);
            nextLevel += 1;
            leveledUp = true;
          }
          if (leveledUp) {
            playSfx('level_up', s.muted);
            logs = pushLog(logs, 'exp', `升級！羅德達到 Lv.${nextLevel}！`);
          }

          const dropped = rollEquipmentDrop(s.stage, enemy.tier);
          let inventory = s.inventory;
          if (dropped) {
            inventory = [dropped, ...inventory].slice(0, 40);
            logs = pushLog(
              logs,
              'loot',
              `獲得【${RARITY_META[dropped.rarity].label}】${dropped.name}（戰力 ${dropped.powerScore}）`
            );
          }

          logs = pushLog(
            logs,
            'loot',
            `擊敗 ${enemy.name}！+${goldGain.toLocaleString()} 金幣、+${expGain.toLocaleString()} 經驗${matGain > 0 ? `、+${matGain} 素材` : ''}`
          );

          let nextStage = s.stage;
          let nextKills = s.killsInStage + 1;
          let clearedFinalBoss = s.clearedFinalBoss;
          let showVictoryModal: boolean = s.showVictoryModal;

          if (s.isFarmingFallback) {
            nextKills = nextKills % 5;
          } else if (enemy.tier !== 'normal') {
            if (s.stage === 150 && !clearedFinalBoss) {
              clearedFinalBoss = true;
              showVictoryModal = true;
              logs = pushLog(logs, 'system', '🎉 恭喜擊敗第 150 關終極大 Boss【永凍冰晶巨龍・極地之王】！通關達成！');
            }
            nextStage = s.stage + 1;
            nextKills = 0;
          } else if (nextKills >= 5) {
            nextStage = s.stage + 1;
            nextKills = 0;
          }

          const nextBiome = getBiomeForStage(nextStage);
          const nextWeather = getWeatherForStage(nextStage);
          const nextTier = getStageTier(nextStage);
          const nextEnemy = createEnemyForStage(nextStage, nextKills);
          const nextBossTimer = nextTier !== 'normal' ? 30 : 0;

          const biomeChanged = nextBiome.id !== s.biome;
          const stageChanged = nextStage !== s.stage;
          const nextPhase: CombatPhase = biomeChanged
            ? 'biome_transition'
            : stageChanged
              ? 'walking'
              : 'fighting';
          const nextPhaseDuration = biomeChanged ? 2.9 : stageChanged ? 1.55 : 0;

          if (biomeChanged) {
            logs = pushLog(logs, 'system', `🌍 傳送門啟動！正前往全新生態區：【${nextBiome.name}】`);
          }
          if (nextTier !== 'normal' && stageChanged) {
            playSfx('boss_spawn', s.muted);
            vfxEvents = [...vfxEvents, { id: nextId(), type: 'boss_spawn', createdAt: now }];
            logs = pushLog(
              logs,
              'system',
              nextTier === 'mega_boss'
                ? `👑 第 ${nextStage} 關【生態區終極大 Boss】${nextEnemy.name} 降臨！（限時 30 秒）`
                : `⚠️ 第 ${nextStage} 關【大 Boss】${nextEnemy.name} 現身！（限時 30 秒）`
            );
          }

          const updatedHero: HeroState = { ...hero, level: nextLevel, exp: nextExp, hp: heroHp };
          const updatedStats = computeHeroStats(updatedHero, s.equipped, warCryRemaining > 0);
          updatedHero.hp =
            leveledUp || stageChanged
              ? updatedStats.maxHp
              : Math.min(updatedStats.maxHp, heroHp + updatedStats.maxHp * 0.08);

          set({
            stage: stageChanged ? s.stage : nextStage,
            maxStageReached: Math.max(s.maxStageReached, nextStage),
            // Keep old stage/biome/enemy until the portal flash mid-transition so A -> Portal -> B feels seamless!
            biome: biomeChanged ? s.biome : nextBiome.id,
            zoneName: biomeChanged ? s.zoneName : nextBiome.name,
            weather: biomeChanged ? s.weather : (s.weatherOverride ?? nextWeather),
            pendingStage: stageChanged ? nextStage : null,
            pendingEnemy: stageChanged ? nextEnemy : null,
            pendingBiomeId: biomeChanged ? nextBiome.id : null,
            pendingBiomeName: biomeChanged ? nextBiome.name : null,
            pendingWeather: biomeChanged ? nextWeather : null,
            killsInStage: nextKills,
            bossTimer: nextBossTimer,
            clearedFinalBoss,
            showVictoryModal,
            bossClearBanner,
            enemy: stageChanged ? enemy : nextEnemy,
            enemyAttackCount: 0,
            enemyNextIsSkill: false,
            combatPhase: nextPhase,
            phaseTimer: nextPhaseDuration,
            phaseDuration: Math.max(0.01, nextPhaseDuration),
            portalFlashed: false,
            enemyTelegraphing: false,
            hitStopRemaining: 0,
            party: [updatedHero],
            gold: s.gold + goldGain,
            materials: s.materials + matGain,
            inventory,
            skills,
            warCryRemaining,
            heroAttackAcc: 0,
            enemyAttackAcc: 0,
            lastAttackAt,
            lastEnemyHitAt,
            lastEnemyAttackAt,
            lastEnemySkillAt,
            lastHeroHitAt,
            lastShakeAt,
            vfxEvents,
            floatingDamages,
            logs,
            lastSavedAt: Date.now(),
          });
          return;
        }

        const nextIsSkill = (enemyAttackCount + 1) % skillCadence === 0;
        const enemyTelegraphing = enemy.attackInterval - enemyAttackAcc <= (nextIsSkill ? 0.65 : 0.45);
        const hitStopRemaining = lastShakeAt === now ? 0.055 : 0;

        set({
          party: [{ ...hero, hp: heroHp }],
          enemy,
          enemyAttackCount,
          enemyNextIsSkill: nextIsSkill,
          enemyTelegraphing,
          activeEnemySkillName,
          activeEnemySkillAt,
          hitStopRemaining,
          bossClearBanner,
          skills,
          warCryRemaining,
          bossTimer,
          heroAttackAcc,
          enemyAttackAcc,
          lastAttackAt,
          lastEnemyHitAt,
          lastEnemyAttackAt,
          lastEnemySkillAt,
          lastHeroHitAt,
          lastShakeAt,
          vfxEvents,
          floatingDamages,
          logs,
        });
      },

      castSkill: (skillId, manual = true) => {
        const s = get();
        if (s.combatPhase !== 'fighting') return;
        const rt = s.skills[skillId];
        if (!rt || rt.cooldownRemaining > 0) return;

        const def = SKILLS[skillId];
        const now = performance.now();
        const hero = s.party[0];
        const stats = computeHeroStats(hero, s.equipped, s.warCryRemaining > 0);
        const mult = def.baseMultiplier + (rt.level - 1) * def.perLevelMultiplier;

        playSfx('skill', s.muted);

        const nextSkills: Record<SkillId, SkillRuntime> = {
          ...s.skills,
          [skillId]: { ...rt, cooldownRemaining: def.cooldown },
        };

        if (skillId === 'war_cry') {
          const duration = def.buffDuration ?? 8;
          set({
            skills: nextSkills,
            warCryRemaining: duration,
            lastSkillAt: now,
            lastSkillId: 'war_cry',
            vfxEvents: [...s.vfxEvents, { id: nextId(), type: 'war_cry', createdAt: now }],
            floatingDamages: [
              ...s.floatingDamages,
              { id: nextId(), amount: 0, isCrit: false, isSkill: true, isHeroDamage: true, label: '戰吼！ATK+45%', createdAt: now },
            ],
            logs: pushLog(s.logs, 'skill', `${manual ? '[手動] ' : ''}施放【${def.name}】！攻擊力 +45%、攻速 +25%（${duration}秒）`),
          });
          return;
        }

        const isCrit = Math.random() < Math.min(0.95, stats.critRate + 0.15);
        const dmg = Math.max(1, Math.round(stats.atk * mult * (isCrit ? stats.critDmg : 1)));
        const nextEnemy = { ...s.enemy, hp: Math.max(0, s.enemy.hp - dmg) };

        set({
          skills: nextSkills,
          enemy: nextEnemy,
          lastSkillAt: now,
          lastSkillId: skillId,
          lastEnemyHitAt: now,
          lastShakeAt: now,
          hitStopRemaining: 0.06,
          vfxEvents: [
            ...s.vfxEvents,
            { id: nextId(), type: skillId, isCrit, createdAt: now },
            { id: nextId(), type: 'enemy_hit', isCrit, createdAt: now },
          ],
          floatingDamages: [
            ...s.floatingDamages,
            { id: nextId(), amount: dmg, isCrit, isSkill: true, label: def.name, createdAt: now },
          ],
          logs: pushLog(
            s.logs,
            'skill',
            `${manual ? '[手動] ' : ''}施放【${def.name}】對 ${nextEnemy.name} 造成 ${dmg.toLocaleString()} 點傷害！`
          ),
        });
      },

      retreatToSafeFarm: () => {
        const s = get();
        const safeStage = Math.max(1, s.stage - 1);
        const biome = getBiomeForStage(safeStage);
        const hero = s.party[0];
        const stats = computeHeroStats(hero, s.equipped, false);
        playSfx('button', s.muted);
        set({
          stage: safeStage,
          biome: biome.id,
          zoneName: biome.name,
          weather: s.weatherOverride ?? getWeatherForStage(safeStage),
          killsInStage: 0,
          isFarmingFallback: true,
          bossTimer: 0,
          combatPhase: 'fighting',
          defeatReason: null,
          defeatEnemyName: null,
          enemy: createEnemyForStage(safeStage, 0),
          enemyAttackCount: 0,
          enemyTelegraphing: false,
          party: [{ ...hero, hp: stats.maxHp }],
          heroAttackAcc: 0,
          enemyAttackAcc: 0,
          logs: pushLog(s.logs, 'system', `已退回第 ${safeStage} 關安全農怪累積金幣與裝備！強化完可隨時再次挑戰。`),
        });
      },

      retryCurrentStage: () => {
        const s = get();
        const tier = getStageTier(s.stage);
        const hero = s.party[0];
        const stats = computeHeroStats(hero, s.equipped, false);
        playSfx('boss_spawn', s.muted);
        set({
          killsInStage: 0,
          isFarmingFallback: false,
          bossTimer: tier !== 'normal' ? 30 : 0,
          combatPhase: 'fighting',
          defeatReason: null,
          defeatEnemyName: null,
          enemy: createEnemyForStage(s.stage, 0),
          enemyAttackCount: 0,
          enemyTelegraphing: false,
          party: [{ ...hero, hp: stats.maxHp }],
          heroAttackAcc: 0,
          enemyAttackAcc: 0,
          logs: pushLog(s.logs, 'system', `滿血復活！重新挑戰第 ${s.stage} 關！`),
        });
      },

      retryBoss: () => {
        const s = get();
        const targetStage = s.maxStageReached;
        const biome = getBiomeForStage(targetStage);
        const tier = getStageTier(targetStage);
        const hero = s.party[0];
        const stats = computeHeroStats(hero, s.equipped, false);
        playSfx('boss_spawn', s.muted);
        set({
          stage: targetStage,
          biome: biome.id,
          zoneName: biome.name,
          weather: s.weatherOverride ?? getWeatherForStage(targetStage),
          killsInStage: 0,
          isFarmingFallback: false,
          bossTimer: tier !== 'normal' ? 30 : 0,
          combatPhase: 'fighting',
          defeatReason: null,
          defeatEnemyName: null,
          enemy: createEnemyForStage(targetStage, 0),
          enemyAttackCount: 0,
          enemyTelegraphing: false,
          party: [{ ...hero, hp: stats.maxHp }],
          heroAttackAcc: 0,
          enemyAttackAcc: 0,
          logs: pushLog(s.logs, 'system', `再次挑戰第 ${targetStage} 關！`),
        });
      },

      upgradeStat: (key) => {
        const s = get();
        const hero = s.party[0];
        const curLv = hero.upgrades[key];
        const cost = getUpgradeCost(curLv);
        if (s.gold < cost) return;

        playSfx('button', s.muted);
        const updatedHero: HeroState = {
          ...hero,
          upgrades: { ...hero.upgrades, [key]: curLv + 1 },
        };
        const newStats = computeHeroStats(updatedHero, s.equipped, s.warCryRemaining > 0);
        if (key === 'hpLevel' && s.combatPhase !== 'defeated') {
          updatedHero.hp = newStats.maxHp;
        }

        set({
          gold: s.gold - cost,
          party: [updatedHero],
          lastSavedAt: Date.now(),
        });
      },

      upgradeSkill: (skillId) => {
        const s = get();
        const rt = s.skills[skillId];
        const cost = getSkillUpgradeCost(rt.level);
        if (s.gold < cost) return;

        playSfx('button', s.muted);
        set({
          gold: s.gold - cost,
          skills: { ...s.skills, [skillId]: { ...rt, level: rt.level + 1 } },
          lastSavedAt: Date.now(),
        });
      },

      equipItem: (uid) => {
        const s = get();
        const item = s.inventory.find((i) => i.uid === uid);
        if (!item) return;
        playSfx('button', s.muted);
        const prev = s.equipped[item.slot];
        const nextInv = s.inventory.filter((i) => i.uid !== uid);
        if (prev) nextInv.unshift(prev);
        set({
          equipped: { ...s.equipped, [item.slot]: normalizeItem(item) },
          inventory: nextInv,
          lastSavedAt: Date.now(),
        });
      },

      autoEquipBest: () => {
        const s = get();
        playSfx('button', s.muted);
        const equipped = { ...s.equipped };
        let inventory = [...s.inventory];

        const slots: EquipSlot[] = ['weapon', 'armor', 'accessory'];
        for (const slot of slots) {
          const candidates = inventory.filter((i) => i.slot === slot);
          if (candidates.length === 0) continue;
          candidates.sort((a, b) => b.powerScore - a.powerScore);
          const best = candidates[0];
          const cur = equipped[slot];
          if (!cur || best.powerScore > cur.powerScore) {
            inventory = inventory.filter((i) => i.uid !== best.uid);
            if (cur) inventory.push(cur);
            equipped[slot] = normalizeItem(best);
          }
        }
        set({ equipped, inventory, lastSavedAt: Date.now() });
      },

      dismantleItem: (uid) => {
        const s = get();
        const item = s.inventory.find((i) => i.uid === uid);
        if (!item) return;
        playSfx('button', s.muted);
        const meta = RARITY_META[item.rarity];
        set({
          inventory: s.inventory.filter((i) => i.uid !== uid),
          gold: s.gold + meta.dismantleGold * Math.max(1, Math.floor(item.stageFound / 5)),
          materials: s.materials + meta.dismantleMat,
          lastSavedAt: Date.now(),
        });
      },

      dismantleAllLower: () => {
        const s = get();
        playSfx('button', s.muted);
        let goldAdd = 0;
        let matAdd = 0;
        const kept: EquipmentItem[] = [];
        for (const item of s.inventory) {
          const cur = s.equipped[item.slot];
          if (cur && item.powerScore <= cur.powerScore) {
            const meta = RARITY_META[item.rarity];
            goldAdd += meta.dismantleGold * Math.max(1, Math.floor(item.stageFound / 5));
            matAdd += meta.dismantleMat;
          } else {
            kept.push(item);
          }
        }
        set({
          inventory: kept,
          gold: s.gold + goldAdd,
          materials: s.materials + matAdd,
          logs: goldAdd > 0 || matAdd > 0 ? pushLog(s.logs, 'loot', `批次分解完成：+${goldAdd} 金幣、+${matAdd} 素材`) : s.logs,
          lastSavedAt: Date.now(),
        });
      },

      craftRecipe: (recipeId) => {
        const s = get();
        const recipe = CRAFT_RECIPES.find((r) => r.id === recipeId);
        if (!recipe) return;
        if (s.gold < recipe.goldCost || s.materials < recipe.materialCost) return;
        playSfx('level_up', s.muted);
        const crafted = craftEquipment(recipe, s.maxStageReached);
        set({
          gold: s.gold - recipe.goldCost,
          materials: s.materials - recipe.materialCost,
          inventory: [crafted, ...s.inventory].slice(0, 40),
          logs: pushLog(s.logs, 'loot', `鍛造成功！獲得【${RARITY_META[crafted.rarity].label}】${crafted.name}`),
          lastSavedAt: Date.now(),
        });
      },

      dismissOfflineSummary: () => set({ offlineSummary: null }),
      dismissVictoryModal: () => set({ showVictoryModal: false }),

      exportSaveCode: () => {
        const s = get();
        const payload = {
          stage: s.stage,
          maxStageReached: s.maxStageReached,
          party: s.party,
          equipped: s.equipped,
          inventory: s.inventory,
          skills: s.skills,
          gold: s.gold,
          materials: s.materials,
          clearedFinalBoss: s.clearedFinalBoss,
          lastSavedAt: Date.now(),
        };
        return btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
      },

      importSaveCode: (code) => {
        try {
          const decoded = JSON.parse(decodeURIComponent(escape(atob(code.trim()))));
          if (!decoded || typeof decoded.stage !== 'number' || !Array.isArray(decoded.party)) {
            return false;
          }
          const biome = getBiomeForStage(decoded.stage);
          const tier = getStageTier(decoded.stage);
          const eq = decoded.equipped ?? INITIAL_EQUIPPED;
          set({
            stage: decoded.stage,
            maxStageReached: decoded.maxStageReached ?? decoded.stage,
            biome: biome.id,
            zoneName: biome.name,
            weather: getWeatherForStage(decoded.stage),
            killsInStage: 0,
            isFarmingFallback: false,
            bossTimer: tier !== 'normal' ? 30 : 0,
            combatPhase: 'fighting',
            defeatReason: null,
            defeatEnemyName: null,
            enemy: createEnemyForStage(decoded.stage, 0),
            enemyAttackCount: 0,
            party: decoded.party,
            equipped: {
              weapon: normalizeItem(eq.weapon),
              armor: normalizeItem(eq.armor),
              accessory: normalizeItem(eq.accessory),
            },
            inventory: (decoded.inventory ?? []).map((i: EquipmentItem) => normalizeItem(i)!),
            skills: decoded.skills ?? INITIAL_SKILLS,
            gold: decoded.gold ?? 0,
            materials: decoded.materials ?? 0,
            clearedFinalBoss: Boolean(decoded.clearedFinalBoss),
            logs: pushLog(get().logs, 'system', `存檔碼匯入成功！已回到第 ${decoded.stage} 關。`),
            lastSavedAt: Date.now(),
          });
          return true;
        } catch {
          return false;
        }
      },

      debugJumpStage: (targetStage) => {
        const s = get();
        const clamped = Math.max(1, targetStage);
        const nextBiome = getBiomeForStage(clamped);
        const nextWeather = getWeatherForStage(clamped);
        const tier = getStageTier(clamped);
        const hero = s.party[0];
        const stats = computeHeroStats(hero, s.equipped, false);
        const biomeChanged = nextBiome.id !== s.biome;
        const duration = biomeChanged ? 2.7 : 1.45;
        const targetEnemy = createEnemyForStage(clamped, 0);
        set({
          stage: s.stage,
          maxStageReached: Math.max(s.maxStageReached, clamped),
          biome: s.biome,
          zoneName: s.zoneName,
          weather: s.weather,
          pendingStage: clamped,
          pendingEnemy: targetEnemy,
          pendingBiomeId: nextBiome.id,
          pendingBiomeName: nextBiome.name,
          pendingWeather: nextWeather,
          killsInStage: 0,
          isFarmingFallback: false,
          bossTimer: tier !== 'normal' ? 30 : 0,
          enemyAttackCount: 0,
          combatPhase: biomeChanged ? 'biome_transition' : 'walking',
          phaseTimer: duration,
          phaseDuration: duration,
          portalFlashed: false,
          defeatReason: null,
          defeatEnemyName: null,
          enemyTelegraphing: false,
          hitStopRemaining: 0,
          party: [{ ...hero, hp: stats.maxHp }],
          heroAttackAcc: 0,
          enemyAttackAcc: 0,
          logs: pushLog(s.logs, 'system', `[預覽] 正傳送至第 ${clamped} 關（${nextBiome.name}）`),
        });
      },

      debugGrantResources: (gold, materials) => {
        set((s) => ({
          gold: s.gold + gold,
          materials: s.materials + materials,
          logs: pushLog(s.logs, 'system', `[預覽] 已發放 +${gold.toLocaleString()} 金幣、+${materials} 素材`),
        }));
      },

      debugSetWeather: (weatherOverride) => {
        set((s) => ({
          weatherOverride,
          weather: weatherOverride ?? getWeatherForStage(s.stage),
        }));
      },
    }),
    {
      name: 'rod-idle-3d-save-v2',
      partialize: (s) => ({
        stage: s.stage,
        maxStageReached: s.maxStageReached,
        party: s.party,
        equipped: s.equipped,
        inventory: s.inventory,
        skills: s.skills,
        autoCastSkills: s.autoCastSkills,
        gold: s.gold,
        materials: s.materials,
        speed: s.speed,
        muted: s.muted,
        clearedFinalBoss: s.clearedFinalBoss,
        lastSavedAt: s.lastSavedAt,
      }),
      onRehydrateStorage: () => (state) => {
        if (!state) return;
        const biome = getBiomeForStage(state.stage);
        state.biome = biome.id;
        state.zoneName = biome.name;
        state.weather = getWeatherForStage(state.stage);
        state.enemy = createEnemyForStage(state.stage, 0);
        state.bossTimer = getStageTier(state.stage) !== 'normal' ? 30 : 0;
        state.combatPhase = 'fighting';
        state.equipped = {
          weapon: normalizeItem(state.equipped.weapon),
          armor: normalizeItem(state.equipped.armor),
          accessory: normalizeItem(state.equipped.accessory),
        };
        state.inventory = state.inventory.map((i) => normalizeItem(i)!);

        const elapsed = Math.floor((Date.now() - (state.lastSavedAt || Date.now())) / 1000);
        if (elapsed >= 60) {
          const summary = computeOfflineSummary(elapsed, state.stage);
          state.gold += summary.goldEarned;
          state.materials += summary.materialsEarned;
          state.party[0].exp += summary.expEarned;
          state.offlineSummary = summary;
        }
        state.lastSavedAt = Date.now();
      },
    }
  )
);
