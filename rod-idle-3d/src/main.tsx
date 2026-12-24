import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { initAudioUnlock } from './modules/audio';

// Shared base & shell styles first
import './shared/styles/base.css';
import './shared/styles/shell.css';

// Domain module styles
import './modules/world/world.css';
import './modules/health/health.css';
import './modules/hero/hero.css';
import './modules/hero/weaponPreview.css';
import './modules/equipment/equipment.css';
import './modules/equipment/equipmentModals.css';
import './modules/skills/skills.css';
import './modules/skills/skillGuide.css';
import './modules/skills/skillIcons.css';
import './modules/crafting/crafting.css';
import './modules/combat/combat.css';
import './modules/save/save.css';
import './modules/save/titleScreen.css';

import App from './App';
// 123213
initAudioUnlock();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
