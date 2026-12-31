import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { initAudioUnlock } from './modules/audio';

// Shared base & shell styles first
import './shared/styles/base.css';
import './shared/styles/shell.css';

// Domain module styles
import './modules/world/world.css';
import './modules/world/renderStyle.css';
import './modules/health/health.css';
import './modules/health/floatingText.css';
import './modules/health/enemyTrait.css';
import './modules/hero/hero.css';
import './modules/hero/heroBuilds.css';
import './modules/hero/weaponPreview.css';
import './modules/equipment/equipment.css';
import './modules/equipment/equipmentModals.css';
import './modules/equipment/equipmentAffixes.css';
import './modules/skills/skills.css';
import './modules/skills/skillGuide.css';
import './modules/skills/skillSets.css';
import './modules/skills/skillMastery.css';
import './modules/skills/skillIcons.css';
import './modules/crafting/crafting.css';
import './modules/combat/combat.css';
import './modules/combat/defeatReport.css';
import './modules/combat/autoRetreat.css';
import './modules/save/save.css';
import './modules/save/titleScreen.css';

// Last, so the minimum button sizes win over every panel
import './shared/styles/touchTarget.css';

import App from './App';
// 123213
initAudioUnlock();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
