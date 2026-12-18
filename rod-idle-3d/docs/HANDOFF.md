# 《羅德放置 3D》AI 交接現況總覽（HANDOFF）

> **最後更新**：2026-12-18（V7.1 全面重製 15 隻可動關節怪物模型、修復 R3F 換怪污染 Bug、新增 `?inspect=1` 開發檢視列與怪物建模專用 Skill）
> **線上正式網址**：https://wind831147.github.io/rodd-game/
> **GitHub 倉庫**：https://github.com/wind831147/rodd-game

---

## 1. 專案定位與核心玩法現況

- **類型**：全畫面 3D Low-Poly 放置動作 RPG（一人大劍戰士，底層保留 `party: HeroState[]` 擴充結構）。
- **視角與版面**：第三人稱主角斜後方視角（`1C`）、全畫面 3D 浮空島＋毛玻璃懸浮 HUD（`2B`）；手機端（`<= 640px`）為無框融合頂部 HUD＋滿版 App 式功能頁＋貼底固定 5 分頁 Dock，直式手機自動調寬 `fov`。
- **三生態區與三階敵人（150 關主線＋無盡輪迴）**：
  - `1–50 關` 翠綠森林 → `51–100 關` 灼熱沙漠 → `101–150 關` 永凍冰原。
  - 一般關卡 5 隻怪（擊殺後 `0.55s` `respawning` 呼吸停頓＋`⚔️ 擊倒！` 3D 飛字）；清關開啟 A → 傳送門 → B 奔跑轉場。
  - **每 10 關大 Boss（Major Boss）**、**每 50 關終極大 Boss（Mega Boss，擊敗觸發世界光柱切換浮空島）**。
  - **Boss 戰無時間倒數**：純血量與坦度生死對決；陣亡進入 `defeated` 倒地畫面，可在暫停狀態直接強化換裝後選擇「滿血再戰」或「退回上一關安全農怪」。
- **RO 式漸進節奏**：
  - 基礎攻速 **`1.04 次/秒`**（參考 RO 剛轉職單手劍士），漸進拉長 TTK（前期小怪 4–6s → 中期 7–11s → 後期 10–15s；大王 18–30s；終極王 28–45s）。
  - 4 段陡峭 RO 經驗曲線（Lv.1–15 快升 → Lv.16–45 穩升 → Lv.46–80 陡升 → Lv.81+ 高等練功）。
  - 無強化／無換裝玩家於第 10 關陣亡，積極強化玩家於 Lv.74 順暢通關 150 關（150 關終極王 `40.1s`、角色＋強化佔基礎體質 `58%`、相對抗衡減傷不出現 1 滴血不死身）；151+ 無盡輪迴維持漸增壓力。
  - 普通暴擊完全關閉鏡頭晃動防疲勞（僅主動技能與 Boss 技能觸發且具 600ms 節流）；施放技能主角頭頂喊招；戰吼 `0.65s` 完整舉劍咆哮硬直；旋風斬 `1.0s` 慢速迴旋＋3 段依序跳傷。
- **啟動封面與全域導覽**：
  - 每次開啟顯示 3D 待機封面與主目錄（暫停戰鬥模擬），提供「繼續冒險／開始遊戲」與「重新開始遊戲（二次確認清檔）」。
  - 所有非戰鬥功能分頁右下角固定「🏠 返回主畫面」按鈕；戰敗視窗新增「🗺️ 選擇地圖」可任選已解鎖生態區與關卡進入安全農怪。
- **五大核心分頁**：
  - **`角色`**：5 屬性總覽、金幣強化（全部 **1:1 受角色等級牽制**，顯示 `Lv.X / 上限` 與 `需升級解鎖`）、長按連續強化、點一下左側彈出智慧 `強化10次 / 強化N次`；暴擊（49）與攻速（30）達硬上限顯示 `MAX` 鎖定花費。
  - **`裝備`**：左半邊 3 格已穿戴（點擊圖示彈窗查看詳情含 `%` 詞條）＋左下方 `⚡ 一鍵裝備` 與 `♻️ 一鍵分解`（點擊即分解不詢問，旁附 `⚙` 品質設定彈窗，預設僅勾選普通）；右半邊部位分類＋小格網格；裝備具「固定值＋百分比雙詞條」，點選背包裝備於下方展開左右雙欄全屬性比較（**紅優綠劣**）。
  - **`技能`**：每 10 級漸進解鎖（Lv.1 純普攻 → `Lv.2` 重劈斬 → `Lv.11` 旋風斬 → `Lv.21` 戰吼）、固定 3 格主動技能配置欄（拖曳＋點擊配置／互換／卸下）、技能等級靠名稱右側並顯示 `Lv.X / 上限`（單招上限 **`1 + floor(角色等級 / 2)`**）、底部技能列冷卻套用灰階濾鏡並保持字體清晰；Lv.2 起每級 +1 技能點＋免費重置。
  - **`製作`**：9 種生態區鍛造配方（費用與預期戰力依有效關卡動態計算，永凍冰原配方於 151+ 無盡輪迴隨最高關卡延伸）；預期戰力優於目前裝備時圖示顯示 `▲ 提升` 角標。
  - **`主頁`**：Base64 存檔碼匯出／匯入、完整戰鬥紀錄、12 小時離線收益結算彈窗。
- **動態天氣與音效**：
  - 4 種 3D 動態天氣（晴朗／雷雨／暴雪／火山）同步改變浮空島地板材質（雷雨濕透反光＋水窪、暴雪積雪霜蓋、火山暗色玄武岩＋脈動熔岩邊緣與裂縫）。
  - Web Audio 零素材 17 種分層音效（含手機首次觸控自動解鎖與壓縮器防爆音）。

---

## 2. 模組地圖（`rod-idle-3d/src/`）

| 路徑 | 職責摘要 |
| :--- | :--- |
| `shared/types.ts` | 全專案共用 TypeScript 介面與 `GameState` / `GameSlice` |
| `shared/format.ts` | 數字／時間／裝備屬性格式化與日誌輔助 |
| `shared/styles/{base,shell}.css` | 全域變數、毛玻璃基底、貼底 Dock 與手機滿版抽屜外殼 |
| `shared/ui/AppShellHud.tsx` | 跨模組 `TabDrawer` 路由、`BottomDock` 與強化紅點／提示膠囊 |
| `modules/health/` | 減傷回血公式、主角血條、怪物／Boss 浮空血條、3D 飄浮傷害與擊倒飛字 |
| `modules/hero/` | RO 升級曲線、人物 Slice、長按／智慧 `+10` 面板、3D 大劍戰士模型 |
| `modules/equipment/` | 掉寶與分解公式、裝備 Slice、左右分欄裝備欄、詳情與品質分解彈窗 |
| `modules/skills/` | 技能定義、技能點與免費重置 Slice、配點面板、清晰冷卻列、主角刀光 VFX |
| `modules/crafting/` | 9 種配方與生態區上限、鍛造 Slice、製作面板 |
| `modules/enemies/` | 15 種怪物資料、六大體型可動骨架（`enemyRig.ts`）、分區 Low-Poly 模型（`Forest/Desert/IcefieldEnemyMeshes`）、R3F 隔離容器（`EnemyModel`）、開發檢視列（`DevMonsterInspector`）與 6 種敵方技能特效 |
| `modules/world/` | 生態區與天氣規則、浮空島與傳送門、4 大 3D 天氣、無框頂部列與通關橫幅 |
| `modules/combat/` | 核心模擬迴圈 Slice、`BattleScene` 總成、戰鬥紀錄與戰敗畫面 |
| `modules/save/` | 離線收益、Base64 存檔 Slice、主頁與離線／破關彈窗 |
| `modules/audio/` | 手機觸控解鎖壓縮器引擎與 17 種戰鬥／世界／UI 音效配方 |
| `store/gameStore.ts` | 43 行純 Slice 組合器＋`localStorage` 持久化（鍵名 `rod-idle-3d-save-v2`） |
| `App.tsx` / `main.tsx` | 總畫面組裝、載入所有模組 CSS 與呼叫 `initAudioUnlock()` |

---

## 3. 常用開發、驗證與部署指令

```powershell
# 本地開發預覽
cd rod-idle-3d
npm run dev

# 型別檢查與正式打包（必跑）
npm --prefix rod-idle-3d run build

# 架構紅線（0 循環依賴、CSS 完整性、單檔行數）＋ 150 關雙重數值回歸（必跑）
npm --prefix rod-idle-3d run verify

# 推送至 main 分支即由 GitHub Actions 自動建置並部署至 GitHub Pages
git add -A
git commit -m "Feat/Fix: 簡述本次改版內容"
git push origin main
```

---

## 4. 給下一位 AI 的建議起點

- **接手必讀補充**：
  - [GLOSSARY.md](./GLOSSARY.md) — 專案專屬術語表與不可推翻的玩家體驗紅線（紅優綠劣、即時一鍵分解、普通暴擊免晃動、技能配置欄等）。
  - [BALANCE.md](./BALANCE.md) — 核心數值公式、RO 節奏目標、150 關雙重模擬基準與新技能比例原則。
  - [.agents/skills/lowpoly-monster-forge/SKILL.md](../../.agents/skills/lowpoly-monster-forge/SKILL.md) — 怪物與 Boss 3D 建模專屬 Skill（含 R3F `key` 防殘留、六大骨架關節與 `?inspect=1` 瀏覽器視覺驗收流程）。
- 開發模式下可開啟 `http://localhost:5173/?inspect=1` 使用輕量 **DEV 怪物檢視列**（正式打包自動 Tree-shake 移除、不污染存檔），快速切換 15 隻怪物、4 種天氣與觸發待機／蓄力／普攻／技能／受擊進行視覺驗收。
- 修改任何功能前，先定位所屬 `src/modules/<domain>/`，只動該模組檔案，並保持單檔 `< 500 行`。
- 若要新增第 2 位夥伴（雙人小隊），`party: HeroState[]` 已預留陣列結構，可從 `modules/hero/` 與 `modules/combat/combatSimulation.ts` 擴充。
- 完成改版後，**務必執行 `npm run build` 與 `npm run verify`，並同步更新本檔與 `rod-idle-3d/docs/CHANGELOG.md`**！
