import { formatNum } from '../../shared/format';
import { useGameStore } from '../../store/gameStore';
import { getHudMainEnemy } from '../combat/combatPack';

export function EnemyHpHud() {
  const combatPhase = useGameStore((s) => s.combatPhase);
  const enemies = useGameStore((s) => s.enemies);
  const fallbackEnemy = useGameStore((s) => s.enemy);
  const killsInStage = useGameStore((s) => s.killsInStage);
  const wavesInStage = useGameStore((s) => s.wavesInStage);
  const isFarmingFallback = useGameStore((s) => s.isFarmingFallback);
  const maxStageReached = useGameStore((s) => s.maxStageReached);
  const retryBoss = useGameStore((s) => s.retryBoss);
  const activeEnemySkillName = useGameStore((s) => s.activeEnemySkillName);
  const enemyNextIsSkill = useGameStore((s) => s.enemyNextIsSkill);
  const enemyTelegraphing = useGameStore((s) => s.enemyTelegraphing);

  if (combatPhase === 'defeated') return null;

  const pack = enemies.length > 0 ? enemies : [fallbackEnemy];
  const mainEnemy = getHudMainEnemy(pack) ?? fallbackEnemy;
  const subEnemies = pack.filter((e) => e.instanceId !== mainEnemy.instanceId);
  const aliveCount = pack.filter((e) => e.hp > 0).length;
  const hpPct = Math.max(0, Math.min(100, (mainEnemy.hp / Math.max(1, mainEnemy.maxHp)) * 100));
  const pipCount = Math.max(1, wavesInStage || 5);

  return (
    <div
      className={`enemy-hud ${mainEnemy.tier !== 'normal' ? 'glass-panel-gold is-boss' : 'glass-panel is-normal'}`}
    >
      <div className="enemy-header">
        <div className="enemy-title-group">
          {mainEnemy.tier === 'major_boss' && <span className="tier-badge major">大 BOSS</span>}
          {mainEnemy.tier === 'mega_boss' && <span className="tier-badge mega">👑 終極大 BOSS</span>}
          <span className="enemy-name-text">{mainEnemy.name}</span>
          {pack.length > 1 && (
            <span className="pack-count-badge">
              {mainEnemy.tier !== 'normal'
                ? `護衛 ${subEnemies.filter((e) => e.hp > 0).length}/${subEnemies.length}`
                : `${aliveCount}/${pack.length} 隻`}
            </span>
          )}
        </div>
        <div className="enemy-header-right">
          <span className="enemy-hp-numbers">
            {formatNum(mainEnemy.hp)} / {formatNum(mainEnemy.maxHp)}
          </span>
        </div>
      </div>

      <div className="bar-track">
        <div
          className={`bar-fill-enemy ${mainEnemy.tier === 'mega_boss' ? 'mega' : mainEnemy.tier === 'major_boss' ? 'major' : ''}`}
          style={{ width: `${hpPct}%` }}
        />
      </div>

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
                  <span className="enemy-sub-name">{sub.name}</span>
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

      <div className={`enemy-subrow ${mainEnemy.tier === 'normal' ? 'enemy-subrow-normal' : ''}`}>
        {mainEnemy.tier === 'normal' ? (
          <>
            <span style={{ color: '#94a3b8' }}>
              {pack.length > 1 ? '討伐波次' : '討伐進度'}
            </span>
            <div className="kill-pips" aria-label={`討伐進度 ${killsInStage}/${pipCount}`}>
              {Array.from({ length: pipCount }, (_, idx) => (
                <span key={idx} className={`pip ${idx < killsInStage ? 'filled' : ''}`} />
              ))}
            </div>
          </>
        ) : (
          <div className={`boss-duel-subrow ${mainEnemy.tier === 'mega_boss' ? 'is-mega' : 'is-major'}`}>
            <span className="boss-duel-badge">
              {mainEnemy.tier === 'mega_boss' ? '👑 霸主死鬥' : '⚔️ 決死對決'}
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
