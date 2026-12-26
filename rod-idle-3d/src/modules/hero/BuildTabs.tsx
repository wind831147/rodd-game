import type { HeroBuildId, HeroBuilds } from '../../shared/types';
import { BUILD_LABEL } from './heroBuilds';

const BUILD_TABS: { id: HeroBuildId; icon: string }[] = [
  { id: 'mob', icon: '🗡️' },
  { id: 'boss', icon: '👑' },
];

interface BuildTabsProps {
  label: string;
  builds: HeroBuilds;
  /** Points each build can still use: attribute points or skill points */
  free: Record<HeroBuildId, number>;
  selected: HeroBuildId;
  applied: HeroBuildId;
  onSelect: (id: HeroBuildId) => void;
}

/** The same two tabs for attributes and skills, so it is always clear which build is being edited */
export function BuildTabs({ label, builds, free, selected, applied, onSelect }: BuildTabsProps) {
  return (
    <div className="hero-build-tabs" role="tablist" aria-label={label}>
      {BUILD_TABS.map(({ id, icon }) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={selected === id}
          className={`hero-build-tab ${selected === id ? 'active' : ''}`}
          onClick={() => onSelect(id)}
        >
          <span>
            {icon} {BUILD_LABEL[id]}
          </span>
          {id === 'boss' && !builds.bossEnabled ? (
            <span className="hero-build-tag is-off">未啟用</span>
          ) : free[id] > 0 ? (
            <span className="hero-build-tag is-free">{free[id]} 點可放</span>
          ) : applied === id ? (
            <span className="hero-build-tag is-on">使用中</span>
          ) : null}
        </button>
      ))}
    </div>
  );
}
