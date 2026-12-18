import { BattleScene } from './scene/BattleScene';
import {
  BottomDock,
  CompactBattleLog,
  EnemyHud,
  GameModals,
  TabDrawer,
  TopBar,
} from './ui/Hud';

export default function App() {
  return (
    <>
      <div className="viewport-3d-full">
        <BattleScene />
      </div>

      <div className="hud-layer">
        <div className="top-hud-wrap">
          <TopBar />
          <EnemyHud />
        </div>

        <CompactBattleLog />

        <div className="bottom-hud-wrap">
          <TabDrawer />
          <BottomDock />
        </div>
      </div>

      <GameModals />
    </>
  );
}
