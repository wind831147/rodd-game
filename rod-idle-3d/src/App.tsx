import { BattleScene } from './scene/BattleScene';
import { useGameStore } from './store/gameStore';
import {
  BottomDock,
  CompactBattleLog,
  EnemyHud,
  GameModals,
  TabDrawer,
  TopBar,
} from './ui/Hud';

export default function App() {
  const activeTab = useGameStore((s) => s.activeTab);

  return (
    <>
      <div className="viewport-3d-full">
        <BattleScene />
      </div>

      <div className="hud-layer">
        <div className={`top-hud-wrap ${activeTab ? 'drawer-open-hide-mobile' : ''}`}>
          <TopBar />
          <EnemyHud />
        </div>

        <CompactBattleLog />

        <div className={`bottom-hud-wrap ${activeTab ? 'has-drawer' : ''}`}>
          <TabDrawer />
          <BottomDock />
        </div>
      </div>

      <GameModals />
    </>
  );
}
