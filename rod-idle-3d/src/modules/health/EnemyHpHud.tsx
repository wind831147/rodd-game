import { formatNum } from '../../shared/format';
import { useGameStore } from '../../store/gameStore';

export function EnemyHpHud() {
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
