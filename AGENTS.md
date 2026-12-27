# 《羅德放置 3D》AI 協作與開發參考守則（AGENTS.md）

> 本文件為本專案最高層級的 AI 開發與交接守則。任何新開對話或接手開發的 AI，在修改程式碼前**必須先閱讀本文件與 `rod-idle-3d/docs/HANDOFF.md`**。

---

## 0. 改程式的固定流程（必走）

- 凡是新增功能、修 bug、調整數值或重構等**任何程式修改**，一律照 **[.agents/skills/implement-review-loop/SKILL.md](.agents/skills/implement-review-loop/SKILL.md)** 執行：協調者派出實作者與審查者，審查通過後交給使用者測試。只回答問題、只改文件時不適用。
- 被派出來的實作者或審查者只做自己的角色，不再重複啟動這個流程。
- 第 4 節的「提交並推送」要等使用者測試完並同意才做。

---

## 1. 必讀文件清單（接手第一步）

1. **[rod-idle-3d/docs/HANDOFF.md](rod-idle-3d/docs/HANDOFF.md)** — 目前最新版本架構地圖、核心玩法規則、驗證與部署方式。
2. **[rod-idle-3d/docs/GLOSSARY.md](rod-idle-3d/docs/GLOSSARY.md)** — 專案專屬術語表與不可推翻的玩家體驗紅線（紅優綠劣、即時一鍵分解、普通暴擊免晃動等）。
3. **[rod-idle-3d/docs/BALANCE.md](rod-idle-3d/docs/BALANCE.md)** — 核心數值公式、RO 節奏目標、150 關雙重模擬紅線與新技能比例原則。
4. **[rod-idle-3d/docs/CHANGELOG.md](rod-idle-3d/docs/CHANGELOG.md)** — 歷次改版紀錄（V1 → V6+），避免重複踩坑或推翻既有決策。
5. **[rod-idle-3d/docs/ART_BIBLE.md](rod-idle-3d/docs/ART_BIBLE.md)** — Low-Poly 3D 美術聖經（座標系、尺寸比例、三區色票、天氣地板與效能紅線）。
6. **[rod-idle-3d/docs/GAME_SPEC.md](rod-idle-3d/docs/GAME_SPEC.md)** — 企劃與系統規格。
7. **[.agents/skills/procedural-game-audio/SKILL.md](.agents/skills/procedural-game-audio/SKILL.md)** — 本專案專屬的 Web Audio 零素材音效合成 Skill（修改音效前必讀）。
8. **[.agents/skills/lowpoly-monster-forge/SKILL.md](.agents/skills/lowpoly-monster-forge/SKILL.md)** — 本專案專屬的 Low-Poly 怪物與 Boss 3D 建模 Skill（新增或修改怪物模型與動畫前必讀）。
9. **[.agents/skills/rod-playtest-telemetry/SKILL.md](.agents/skills/rod-playtest-telemetry/SKILL.md)** — 本專案專屬的雙軌真實引擎試玩與遙測 Skill（數值平衡改版前後必讀，強制採 Helium High／Medium 分工跑局與瀏覽器實測）。
10. **[.agents/skills/combat-vfx-choreography/SKILL.md](.agents/skills/combat-vfx-choreography/SKILL.md)** — 本專案專屬的雙邊戰鬥動作編排與純 Three.js 程式化 VFX Skill（修改主角／怪物攻擊演出、刀光幾何、對拍同步與雙邊交鋒視覺前必讀）。
11. **[.agents/skills/combat-visual-critic/SKILL.md](.agents/skills/combat-visual-critic/SKILL.md)** — 本專案專屬的獨立戰鬥視覺評論員與量化驗收 Skill（戰鬥 VFX／動畫改版後必讀，定義 `?inspect=1` 慢動作／凍結幀工具契約、雙視口截圖矩陣與 100 分制 `>= 85` 通過門檻）。
12. **[.agents/skills/arcane-rune-icon-forge/SKILL.md](.agents/skills/arcane-rune-icon-forge/SKILL.md)** — 本專案專屬的雙階段多風格 2D 技能／裝備作圖工坊 Skill（v2：階段 A 以 `runePrimitives.mjs` + `icon:render` 零配額產出 SVG 動作草圖與 46px 實景壓力測試表；階段 B 支援精細 SVG 直出或帶構圖參考交 Nano Banana 單次完稿，涵蓋風格 01～10 與 `./icons/...` 相對路徑規範）。
13. **[.agents/skills/chapter-expansion-pipeline/SKILL.md](.agents/skills/chapter-expansion-pipeline/SKILL.md)** — 本專案專屬的 50 關章節與魔物擴充 SOP Skill（定義 50 關 Chapter Pack 契約、新增魔物 9 點必補清單、`CAMPAIGN_MAX_STAGE` 解耦與 `verifyChapterSop.mjs` 自動驗證）。

---

## 2. 架構鐵律（「一功能一模組」）

本專案位於 `rod-idle-3d/`（Vite + React 19 + TypeScript + Three.js / R3F / Drei + Zustand），採用 **10 大領域模組 + 共用核心** 結構：

- **共用核心**：`src/shared/{types.ts, format.ts, styles/{base,shell}.css, ui/AppShellHud.tsx}`
- **10 大領域模組（各附 `index.ts` 對外入口）**：
  - `src/modules/health/`（血量計算、主角／怪物血條、3D 飄浮傷害與擊倒飛字）
  - `src/modules/hero/`（RO 升級曲線、人物 Slice、長按／智慧 `+10` 面板、3D 大劍戰士）
  - `src/modules/equipment/`（掉寶公式、裝備 Slice、左右分欄裝備欄、詳情與品質分解彈窗）
  - `src/modules/skills/`（等級技能點與免費重置 Slice、配點面板、清晰冷卻列、主角刀光 VFX）
  - `src/modules/crafting/`（生態區配方與關卡上限、鍛造 Slice、製作面板）
  - `src/modules/enemies/`（19 種三階怪物與技能、一般／Boss 3D 模型、6 種敵方技能 VFX）
  - `src/modules/world/`（生態區與天氣規則、浮空島、傳送門、4 大 3D 天氣、無框頂部列與通關橫幅）
  - `src/modules/combat/`（核心模擬迴圈 Slice、`BattleScene`、戰鬥紀錄、戰敗畫面）
  - `src/modules/save/`（離線收益、Base64 存檔 Slice、主頁與結算彈窗）
  - `src/modules/audio/`（手機觸控解鎖壓縮器引擎、17 種分層音效配方）
- **總組裝入口**：`src/store/gameStore.ts`（合併 Slices + `persist`）、`src/App.tsx`、`src/main.tsx`。

### 模組化紅線
1. **單檔行數上限**：任何 `.ts` / `.tsx` / `.css` 檔案目標維持在 **100～450 行**，嚴禁再次寫出超過 **500 行**的肥大單檔；功能擴充時應在所屬模組內合理拆檔。
2. **禁止循環依賴**：
   - 共用純型別一律放 `src/shared/types.ts`（僅使用 `import type`）。
   - 純資料檔（`*Data.ts`、`healthMath.ts`）跨模組引用時，請直接引用對方的 `*Data` 純資料檔（如 `../world/worldData`），避免把 React / Three.js 捲入純邏輯層。
3. **不留死碼**：重構或更名後必須徹底刪除舊檔，不留無用 shim。

---

## 3. 歷史踩坑紅線（絕對不可再犯）

1. **統一時間基準 `performance.now()`**：所有戰鬥動畫與 VFX 時間戳（`lastAttackAt`、`lastHitAt` 等）一律使用 `performance.now()`，**嚴禁混用 `Date.now()`**（混用會導致動畫完全凍結）。
2. **Three.js `<color attach="background">` 與 `<fog>` 必須掛在 `<Canvas>` 根層級**：不可包在 `<group>` 裡面，否則背景會變全黑。
3. **`useFrame` 效能紅線**：禁止在 `useFrame` 中每幀 `new THREE.Vector3()` 或呼叫 React `setState`，高頻動畫一律直接操作 `ref`。
4. **GitHub Pages 相對路徑**：`vite.config.ts` 必須維持 `base: './'`，所有靜態圖檔（如裝備 `.jpg`）必須使用相對路徑 `./icons/...`，**禁止使用根路徑 `/icons/...`**。
5. **存檔向下相容**：Zustand `persist` 鍵名必須維持 `rod-idle-3d-save-v2`，新增欄位須在 `rehydrateGameState` 與 `importSaveCode` 中提供安全預設值，確保既有玩家存檔與 Base64 存檔碼不會損壞。
6. **手機瀏覽器相容**：全螢幕容器使用 `100dvh` 搭配 `env(safe-area-inset-bottom)`；長按連點按鈕須加 `touch-action: none` 防手機捲動或跳出右鍵選單。

---

## 4. 每次改版／設計完成後的強制交接流程

**每次完成功能設計、重大改版或架構重構後，必須完成以下 4 步才算交付結束：**

1. **建置與自動化驗證**：執行 `npm --prefix rod-idle-3d run build`（`tsc -b && vite build` 零錯誤）與 `npm --prefix rod-idle-3d run verify`（驗證 0 循環依賴、全 CSS 載入、單檔 `< 500 行`、核心功能與 150 關雙重回歸模擬）。
2. **更新交接文件（必做）**：
   - 更新 **`rod-idle-3d/docs/HANDOFF.md`**（同步最新的模組清單、核心規則或新增系統）。
   - 在 **`rod-idle-3d/docs/CHANGELOG.md`** 最上方追加本次改版紀錄（包含：版本／日期、改動重點、涉及檔案、驗證結果與給下一位 AI 的注意事項）。
   - 若改動涉及美術規範或核心企劃，同步更新 `ART_BIBLE.md` / `GAME_SPEC.md`。
3. **數值回歸檢查**：若修改了怪物、英雄、裝備或經驗公式，必須執行無強化 vs 積極玩家的 150 關雙重模擬，確保無卡關斷層。
4. **提交並推送**：推上 `main` 分支後，GitHub Actions（`.github/workflows/deploy-pages.yml`）會自動打包並部署至 GitHub Pages。
