import { BattleScene, CompactBattleLog, DefeatOverlay } from './modules/combat';
import { DevMonsterInspector } from './modules/enemies';
import { EnemyHpHud } from './modules/health';
import {
  OfflineAndVictoryModals,
  SaveTransferModal,
  TitleScreenOverlay,
  useOfflineLifecycle,
} from './modules/save';
import { TopBar, WorldBanners } from './modules/world';
import { BottomDock, TabDrawer } from './shared/ui/AppShellHud';
import { useGameStore } from './store/gameStore';

export default function App() {
  useOfflineLifecycle();
  const activeTab = useGameStore((s) => s.activeTab);
  const showTitleScreen = useGameStore((s) => s.showTitleScreen);

  return (
    <>
      <div className="viewport-3d-full">
        <BattleScene />
      </div>

      {showTitleScreen ? (
        <TitleScreenOverlay />
      ) : (
        <>
          <div className="hud-layer">
            <div className={`top-hud-wrap ${activeTab ? 'is-panel-open drawer-open-hide-mobile' : ''}`}>
              <TopBar />
              <EnemyHpHud />
            </div>

            <CompactBattleLog />

            <div className={`bottom-hud-wrap ${activeTab ? 'has-drawer' : ''}`}>
              <TabDrawer />
              <BottomDock />
            </div>
          </div>

          <WorldBanners />
          <DefeatOverlay />
          <OfflineAndVictoryModals />
        </>
      )}

      <SaveTransferModal />
      {import.meta.env.DEV && <DevMonsterInspector />}
    </>
  );
}
