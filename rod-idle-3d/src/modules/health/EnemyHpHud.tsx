import { formatNum } from '../../shared/format';
import { useGameStore } from '../../store/gameStore';
import { getHudMainEnemy } from '../combat/combatPack';
import { MOB_ROLE_META } from '../enemies/mobRoles';
import {
  AFFIX_META,
  getMegaBossRequiredAffix,
  isMegaBossSealActive,
} from '../equipment/equipmentAffixes';
import { EnemyTraitRow, NextBossTraitChip } from './EnemyTraitRow';

export function EnemyHpHud() {
  const combatPhase = useGameStore((s) => s.combatPhase);
  const enemies = useGameStore((s) => s.enemies);
  const fallbackEnemy = useGameStore((s) => s.enemy);
  const killsInStage = useGameStore((s) => s.killsInStage);
  const wavesInStage = useGameStore((s) => s.wavesInStage);
  const isFarmingFallback = useGameStore((s) => s.isFarmingFallback);
  const maxStageReached = useGameStore((s) => s.maxStageReached);
  const retryBoss = useGameStore((s) => s.retryBoss);
  const focusBoss = useGameStore((s) => s.focusBoss);
  const toggleFocusBoss = useGameStore((s) => s.toggleFocusBoss);
  const activeEnemySkillName = useGameStore((s) => s.activeEnemySkillName);
  const enemyNextIsSkill = useGameStore((s) => s.enemyNextIsSkill);
  const enemyTelegraphing = useGameStore((s) => s.enemyTelegraphing);
  const pendingStage = useGameStore((s) => s.pendingStage);
  const stage = useGameStore((s) => s.stage);
  const equipped = useGameStore((s) => s.equipped);

  if (combatPhase === 'defeated') return null;
  if (combatPhase === 'walking') {
    return (
      <div className="walking-banner-pill">
        🌀 羅德正跑向傳送門 — 前往第 #{pendingStage ?? stage} 關！
      </div>
    );
  }

  const pack = enemies.length > 0 ? enemies : [fallbackEnemy];
  const mainEnemy = getHudMainEnemy(pack) ?? fallbackEnemy;
  const subEnemies = pack.filter((e) => e.instanceId !== mainEnemy.instanceId);
  const escortsAlive = subEnemies.filter((e) => e.hp > 0).length;
  const aliveCount = pack.filter((e) => e.hp > 0).length;
  const hpPct = Math.max(0, Math.min(100, (mainEnemy.hp / Math.max(1, mainEnemy.maxHp)) * 100));
  const isBoss = mainEnemy.tier !== 'normal';
  const requiredAffix = mainEnemy.tier === 'mega_boss' ? getMegaBossRequiredAffix(stage) : null;
  const affixMeta = requiredAffix ? AFFIX_META[requiredAffix] : null;
  const sealActive =
    requiredAffix !== null && isMegaBossSealActive(stage, mainEnemy.tier, equipped);
  const isHeavyComing = pack.some((e) => e.hp > 0 && e.role === 'heavy' && e.nextIsSkill && e.telegraphing);
  const pipCount = Math.max(1, wavesInStage || 5);

  return (
    <>
      <div
        className={`enemy-hud ${isBoss ? 'glass-panel-gold is-boss' : 'glass-panel is-normal'}`}
      >
        <div className="enemy-header">
          <div className="enemy-title-group">
            {mainEnemy.tier === 'major_boss' && <span className="tier-badge major">大 BOSS</span>}
            {mainEnemy.tier === 'mega_boss' && (
              <span className="tier-badge mega" title="終極大 BOSS">👑</span>
            )}
            <span className="enemy-name-text">
              {mainEnemy.name}
            </span>
            {pack.length > 1 && (!isBoss || escortsAlive > 0) && (
              <span className="pack-count-badge">
                {isBoss
                  ? `護衛 ${escortsAlive}/${subEnemies.length}`
                  : `${aliveCount}/${pack.length} 隻`}
              </span>
            )}
            {isBoss && escortsAlive > 0 && (
              <button
                type="button"
                className={`focus-boss-toggle ${focusBoss ? 'is-on' : ''}`}
                onClick={toggleFocusBoss}
                title={focusBoss ? '目前全招集火 Boss 本體（點擊切換先清護衛）' : '目前普攻先清護衛、裂甲直刺 Boss（點擊切換集火 Boss）'}
              >
                {focusBoss ? '🎯 集火 Boss' : '🎯 先清護衛'}
              </button>
            )}
          </div>
        </div>

        <div className="bar-track">
          <div
            className={`bar-fill-enemy ${mainEnemy.tier === 'mega_boss' ? 'mega' : mainEnemy.tier === 'major_boss' ? 'major' : ''}`}
            style={{ width: `${hpPct}%` }}
          />
          <span className="enemy-hp-numbers">
            {formatNum(mainEnemy.hp)} / {formatNum(mainEnemy.maxHp)}
          </span>
          {/* Inside the bar, so the card keeps its height */}
          {mainEnemy.hp > 0 && ((mainEnemy.sunderRemaining ?? 0) > 0 || (mainEnemy.slowRemaining ?? 0) > 0) && (
            <div className="enemy-bar-tags">
              {(mainEnemy.sunderRemaining ?? 0) > 0 && (
                <span className="enemy-sunder-tag" title="裂甲：護甲與回血減少 60%">
                  裂甲 {(mainEnemy.sunderRemaining ?? 0).toFixed(1)}s
                </span>
              )}
              {(mainEnemy.slowRemaining ?? 0) > 0 && (
                <span
                  className="enemy-slow-tag"
                  title={`緩速：攻速降低 ${Math.round((mainEnemy.slowRatio ?? 0.25) * 100)}%`}
                >
                  緩速 {(mainEnemy.slowRemaining ?? 0).toFixed(1)}s
                </span>
              )}
            </div>
          )}
        </div>

        <div className="enemy-detail-row">
          <EnemyTraitRow enemy={mainEnemy} />
          {affixMeta && (
            <div
              className={`mega-seal-badge ${sealActive ? 'is-locked' : 'is-broken'}`}
              title={
                sealActive
                  ? `${affixMeta.sealName}生效中：終極王受創 -75%、攻擊 +50%！穿戴任 1 件【${affixMeta.shortLabel}】裝備即可破除`
                  : `已穿戴【${affixMeta.shortLabel}】，${affixMeta.sealName}已破除！`
              }
            >
              {sealActive
                ? `🔒 ${affixMeta.sealName}（需 ${affixMeta.icon} ${affixMeta.name}）`
                : `🔓 ${affixMeta.sealName}已破除`}
            </div>
          )}
          {subEnemies.length > 0 && (
            <div className="enemy-pack-subbars">
              {subEnemies.map((sub) => {
                const subPct = Math.max(0, Math.min(100, (sub.hp / Math.max(1, sub.maxHp)) * 100));
                return (
                  <div
                    key={sub.instanceId}
                    className={`enemy-sub-chip ${sub.hp <= 0 ? 'is-dead' : ''} ${sub.isEscort ? 'is-escort' : ''}`}
                  >
                    <div className="enemy-sub-head">
                      <span className="enemy-sub-name">{sub.role && `${MOB_ROLE_META[sub.role].icon} `}{sub.name.replace('・護衛', '')}</span>
                      <span className="enemy-sub-hp">{sub.hp <= 0 ? '擊破' : formatNum(sub.hp)}</span>
                    </div>
                    <div className="enemy-sub-track">
                      <div className="enemy-sub-fill" style={{ width: `${subPct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {!isBoss && (
          <div className="enemy-subrow enemy-subrow-normal">
            <span style={{ color: '#94a3b8' }}>{pack.length > 1 ? '討伐波次' : '討伐進度'}</span>
            <div className="kill-pips" aria-label={`討伐進度 ${killsInStage}/${pipCount}`}>
              {Array.from({ length: pipCount }, (_, idx) => (
                <span key={idx} className={`pip ${idx < killsInStage ? 'filled' : ''}`} />
              ))}
            </div>
            {!mainEnemy.trait && <NextBossTraitChip />}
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

      {/* Its own fixed-height line below the card, so a message never makes the card grow */}
      <div className="enemy-message-slot">
        {isHeavyComing ? (
          <div className="enemy-charge-warning">💥 猛擊要來了！血越滿越痛</div>
        ) : activeEnemySkillName ? (
          <div className="enemy-skill-callout">⚡ {activeEnemySkillName}！</div>
        ) : (
          enemyNextIsSkill &&
          enemyTelegraphing && <div className="enemy-charge-warning">⚠️ 正在蓄力必殺技！</div>
        )}
      </div>
    </>
  );
}
