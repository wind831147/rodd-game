import { formatNum } from '../../shared/format';
import { useGameStore } from '../../store/gameStore';
import { DEBUFF_META } from '../combat/combatDebuffs';
import { getExpToNextLevel } from '../hero';

export function HeroVitalBars() {
  const hero = useGameStore((s) => s.party[0]);
  const getHeroStats = useGameStore((s) => s.getHeroStats);
  const warCryRemaining = useGameStore((s) => s.warCryRemaining);
  const heroDebuffs = useGameStore((s) => s.heroDebuffs);

  const stats = getHeroStats();
  const expNeeded = getExpToNextLevel(hero.level);
  const hpPct = Math.max(0, Math.min(100, (hero.hp / Math.max(1, stats.maxHp)) * 100));
  const expPct = Math.max(0, Math.min(100, (hero.exp / Math.max(1, expNeeded)) * 100));

  return (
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
          {warCryRemaining > 0 && heroDebuffs.length === 0 ? (
            <span className="warcry-badge">🔥 戰吼 {warCryRemaining.toFixed(1)}s</span>
          ) : (
            `${formatNum(hero.exp)}/${formatNum(expNeeded)}`
          )}
        </span>
      </div>
      {(heroDebuffs.length > 0 || (warCryRemaining > 0 && heroDebuffs.length > 0)) && (
        <div className="hero-status-row" aria-label="目前戰鬥狀態">
          {warCryRemaining > 0 && (
            <span className="warcry-badge">🔥 戰吼 {warCryRemaining.toFixed(1)}s</span>
          )}
          {heroDebuffs.map((d) => {
            const meta = DEBUFF_META[d.id];
            return (
              <span
                key={d.id}
                className={`debuff-badge debuff-${d.id}`}
                title={`${meta.name}：${meta.summary}（來自 ${d.sourceName}）`}
              >
                {meta.icon} {meta.name} {d.remaining.toFixed(1)}s
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}
