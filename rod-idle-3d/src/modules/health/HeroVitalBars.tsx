import { formatNum } from '../../shared/format';
import { useGameStore } from '../../store/gameStore';
import { DEBUFF_META } from '../combat/combatDebuffs';
import { getExpToNextLevel } from '../hero';

export function HeroVitalBars() {
  const hero = useGameStore((s) => s.party[0]);
  const getHeroStats = useGameStore((s) => s.getHeroStats);
  // Time stops on a defeat, so a running shout would stay on screen there
  const warCryRemaining = useGameStore((s) => (s.combatPhase === 'defeated' ? 0 : s.warCryRemaining));
  const bulwarkRemaining = useGameStore((s) => (s.combatPhase === 'defeated' ? 0 : s.bulwarkRemaining));
  const heroDebuffs = useGameStore((s) => s.heroDebuffs);

  const stats = getHeroStats();
  // More than three badges only fit one line without their names
  const buffCount = Number(bulwarkRemaining > 0) + Number(warCryRemaining > 0);
  const isCrowded = heroDebuffs.length + buffCount > 3;
  const expNeeded = getExpToNextLevel(hero.level);
  const hpPct = Math.max(0, Math.min(100, (hero.hp / Math.max(1, stats.maxHp)) * 100));
  const hpTone = hpPct <= 25 ? 'is-critical' : hpPct <= 50 ? 'is-low' : '';
  const expPct = Math.max(0, Math.min(100, (hero.exp / Math.max(1, expNeeded)) * 100));

  return (
    <div className="hero-bars">
      <div className="hero-bar-line">
        <span className="hero-bar-label">HP</span>
        <div className="hero-bar-track">
          <div className={`hero-hp-fill ${hpTone}`} style={{ width: `${hpPct}%` }} />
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
          {formatNum(hero.exp)}/{formatNum(expNeeded)}
        </span>
      </div>
      {/* Always there, so the dock keeps its height when a status comes or goes */}
      <div className="hero-status-row" aria-label="目前戰鬥狀態">
        {bulwarkRemaining > 0 && (
          <span className="warcry-badge bulwark-badge" title="受到的技能傷害降低，普通攻擊不減">
            🛡️ {!isCrowded && '壁壘 '}
            {bulwarkRemaining.toFixed(1)}s
          </span>
        )}
        {warCryRemaining > 0 && (
          <span className="warcry-badge">
            🔥 {!isCrowded && '戰吼 '}
            {warCryRemaining.toFixed(1)}s
          </span>
        )}
        {heroDebuffs.map((d) => {
          const meta = DEBUFF_META[d.id];
          return (
            <span
              key={d.id}
              className={`debuff-badge debuff-${d.id}`}
              title={`${meta.name}：${meta.summary}（來自 ${d.sourceName}）`}
            >
              {meta.icon} {!isCrowded && `${meta.name} `}
              {d.remaining.toFixed(1)}s
            </span>
          );
        })}
      </div>
    </div>
  );
}
