# 《羅德放置 3D》改版與交接紀錄（CHANGELOG）

> **交接規範**：每次完成設計或改版，請依下方範本在最上方追加一筆紀錄，讓下一位接手的 AI 清楚知道最新變更與驗證狀態。
>
> ```markdown
> ## [vX.Y] YYYY-MM-DD — 改版簡短標題
> - **改動重點**：...
> - **影響模組**：...
> - **驗證結果**：`npm --prefix rod-idle-3d run build`（PASS/FAIL）、其他測試...
> - **交接備註**：給下一位 AI 的注意事項...
> ```

---

## [v5.0.1] 2026-12-18 — 修復模組化重構後的循環依賴初始化錯誤與漏載裝備彈窗 CSS
- **改動重點**：
  - 修復 `store/gameStore.ts` 與各純邏輯／Slice 檔透過 barrel `index.ts` 跨模組引入所造成的 **9 條循環依賴**（導致啟動時拋出 `ReferenceError: Cannot access 'createCombatSlice' before initialization`）。
  - 所有 `*Slice.ts`、`*Data.ts`、`combatSimulation.ts`、`combatPhases.ts` 與 `gameStore.ts` 改為直接引入對應純資料／純 Slice 檔，徹底切斷 Store 層與 React/Three.js UI 元件的循環引用（循環依賴降為 `0`）。
  - 補上 `src/main.tsx` 遺漏載入的 `src/modules/equipment/equipmentModals.css`（裝備詳情與一鍵分解彈窗樣式）。
- **影響模組**：`store/gameStore.ts`、`main.tsx`、`combat`、`crafting`、`save`、`skills`
- **驗證結果**：循環依賴檢查 `0` 條、Store 載入與戰鬥模擬測試 PASS、`npm run build`（`tsc -b && vite build`）零錯誤通過。
- **交接備註**：**`gameStore.ts` 與任何 `*Slice.ts` / `*Data.ts` 嚴禁透過模組 barrel `index.ts` 引入其他模組**（因 `index.ts` 會 re-export 依賴 `useGameStore` 的 `.tsx` 元件，必觸發循環依賴 TDZ 崩潰）。

---

## [v5.0] 2026-12-18 — 一功能一模組架構重構與 AI 交接守則建立
- **改動重點**：
  - 將全專案破千行巨型單檔（`index.css` 2,721 行、`CombatVfx.tsx` 2,274 行、`Hud.tsx` 1,636 行、`gameStore.ts` 1,350 行、`audio.ts` 1,286 行等）重構為 **10 大領域模組**（`health`、`hero`、`equipment`、`skills`、`crafting`、`enemies`、`world`、`combat`、`save`、`audio`）＋ `shared/` 共用層。
  - 全專案最大單檔壓縮至 `496 行` 以內，`gameStore.ts` 精簡為 `43 行` 純 Slice 組裝器；順手整併 V1–V4 重複 CSS 覆寫，徹底清除舊肥大檔案不留死碼。
  - 新增「點擊已裝備圖示彈出詳細資訊視窗」（Commit `cb2e24b`）。
  - 建立根目錄 `AGENTS.md`、`docs/HANDOFF.md` 與本 `docs/CHANGELOG.md` 作為長期 AI 交接守則。
- **影響模組**：全專案 `rod-idle-3d/src/`、`AGENTS.md`、`rod-idle-3d/docs/`
- **驗證結果**：`tsc -b && vite build` 零錯誤通過（658 模組）；V5 回歸測試套件（鍛造上限 50、智慧 `+10`、Base64 存檔、RO 150 關無強化第 8 關陣亡 vs 積極玩家 Lv.74 通關）全數 PASS；已推送至 `origin/main`（`f441484`）。
- **交接備註**：後續開發請嚴守 `AGENTS.md` 單檔 `< 500 行` 與純資料檔直引 `*Data.ts` 原則。

---

## [v4.0] 2026-12-18 — 專屬音效 Skill、RO 漸進節奏、左右分欄裝備欄、技能點重置與長按/+10
- **改動重點**：
  - 建立專案專屬 Skill `.agents/skills/procedural-game-audio/SKILL.md`，重構 17 種分層 Web Audio 音效並加入手機首次觸控自動解鎖與主壓縮器防爆音。
  - 實作 RO 4 段陡峭升級曲線與漸進拉長 TTK（保留俐落攻速）、取消 Boss 30 秒倒數改純血量對決、同關擊殺增加 `0.55s` `respawning` 停頓。
  - 技能改由等級給予技能點（Lv.2 起每級 +1、舊存檔自動換算）＋標題旁無限次免費重置；底部技能冷卻改為清晰掃描進度遮罩不蓋字。
  - 「物品」更名「裝備欄」：左 3 已穿戴格＋右部位分類小格網格＋底部紅綠戰力差比較條＋品質勾選篩選「一鍵分解」彈窗。
  - 「角色」強化新增長按連續強化＋點擊後左側彈出智慧「最多強化 10 次」按鈕。
- **影響模組**：`.agents/skills/procedural-game-audio/`、`audio`、`gameData`、`gameStore`、`EnemyModel`、`Hud`、`index.css`
- **驗證結果**：`tsc -b && vite build` PASS、5 組隨機種子 150 關模擬 PASS、Store 6/6 實測 PASS（Commit `8a48076`）。

---

## [v3.0] 2026-12-18 — 手機端滿版功能頁、無框融合頂部 HUD 與玩家回饋體驗升級
- **改動重點**：
  - 手機端（`<= 640px`）頂部移除雙重厚重玻璃方塊，改為無框漸層頂條＋內嵌 5 進度豆＋`⋯` 收合選單＋極薄浮空怪物血條；直式手機自動調寬 3D 鏡頭 `fov`。
  - 手機端展開分頁改為佔滿 5 分頁列以上 100% 滿版 App 式介面，頂部即時金幣／素材與常用按鈕固定不捲動、僅清單區獨立滑動。
  - 新增強化裝備與技能雙重提示（分頁紅點＋底部浮動提醒膠囊）、小怪擊倒 3D 立體飛字、10／50 關 Boss 擊破史詩通關橫幅、`100dvh` 固定貼底 Dock。
- **影響模組**：`index.html`、`App.tsx`、`BattleScene.tsx`、`CombatVfx.tsx`、`gameStore.ts`、`Hud.tsx`、`index.css`
- **驗證結果**：`tsc -b && vite build` PASS（Commits `5e349d7`、`e1ccd52`）。

---

## [v2.0] 2026-12-18 — 3D 搏鬥打擊感、4 大動態天氣、A→傳送門→B、9 張裝備圖示與 GitHub Pages 部署
- **改動重點**：
  - 修復 `Date.now()` vs `performance.now()` 動畫凍結 Bug 與 `<color attach="background">` 包在 `<group>` 導致天黑 Bug。
  - 實作真近身衝鋒揮劍、怪物紅光蓄力撲擊與 15 種敵方技能 3D 特效、4 大動態天氣（晴／雷雨閃電／暴雪極光／火山熔岩）、A→傳送門→B 奔跑與跨生態區世界光柱、明確戰敗倒地畫面。
  - 產出 9 張專屬奇幻 RPG 裝備 `.jpg` 圖示至 `public/icons/`，並設定 `base: './'` 與 `.github/workflows/deploy-pages.yml` 自動部署 GitHub Pages。
- **驗證結果**：Chrome 實機全流程 QA 驗證 0 錯誤 0 404，並修復鍛造跨區倍率等 10 項細節（Commit `47c6141`）。

---

## [v1.0] 2026-12-17 — 技術選型與 Low-Poly 3D 原型建置
- **改動重點**：確定 Vite + React 19 + TypeScript + Three.js / R3F / Drei + Zustand 技術棧，建立 `rod-idle-3d/` 專案、視覺概念圖、`ART_BIBLE.md` 與 `GAME_SPEC.md`。
