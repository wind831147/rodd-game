import { useGameStore } from '../../store/gameStore';
import { SKILLS, SKILL_ORDER } from './skillsData';

export function SkillsPanel() {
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

export function SkillActionBar() {
  const skills = useGameStore((s) => s.skills);
  const autoCastSkills = useGameStore((s) => s.autoCastSkills);
  const castSkill = useGameStore((s) => s.castSkill);
  const toggleAutoCast = useGameStore((s) => s.toggleAutoCast);

  return (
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
  );
}
