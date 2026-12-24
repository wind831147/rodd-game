# 《羅德放置 3D》AI 交接現況總覽（HANDOFF）

> **最後更新**：2026-12-25（V7.12 多隻小怪群戰、Boss 護衛小怪、AOE 溫和遞減分攤與高壓 Boss Debuff 系統）
> **線上正式網址**：https://wind831147.github.io/rodd-game/
> **GitHub 倉庫**：https://github.com/wind831147/rodd-game

---

## 1. 專案定位與核心玩法現況

- **類型**：全畫面 3D Low-Poly 放置動作 RPG（一人大劍戰士，底層保留 `party: HeroState[]` 擴充結構）。
- **視角與版面**：第三人稱主角斜後方視角（`1C`）、全畫面 3D 浮空島＋毛玻璃懸浮 HUD（`2B`）；手機端（`<= 640px`）為無框融合頂部 HUD＋滿版 App 式功能頁＋貼底固定 5 分頁 Dock，直式手機自動調寬 `fov`。
- **三生態區與三階敵人（150 關主線＋無盡輪迴）**：
  - `1–50 關` 翠綠森林 → `51–100 關` 灼熱沙漠 → `101–150 關` 永凍冰原。
  - 一般關卡採**漸進多怪群戰制**（`1–10 關` 5 波 × 1 隻 → `11–50 關` 3 波 × 2 隻 → `51+ 關` 2 波 × 3 隻三角陣型；單隻擊倒即時結算掉寶與死亡碎裂，整波清完 `0.55s` `respawning` 呼吸停頓，清關開啟 A → 傳送門 → B 奔跑轉場）。
  - **Boss 攜帶護衛與高壓 Debuff**：每 10 關大 Boss（`S10` 單挑教學、`S20–40` 攜帶 1 名護衛、`S50+` 攜帶 2 名左右翼護衛；優先清護衛同時頂部金色血條固定鎖定 Boss）與每 50 關終極大 Boss；Boss 施放技能依生態區輪替施加高壓 Debuff：**虛弱（攻/速 `-30%`）**、**沉默（封鎖主動與自動技能 `4.5–5.5s`）**、**破甲（防禦 `-35%`）**，搭配約 4 秒反打窗口維持壓迫感與操作節奏。
  - **AOE 技能定位差異與溫和分攤**：普攻＝單體鎖定 100%；《重劈斬》＝主目標 100%＋周圍 45% 順劈濺射；《旋風斬》＝全場 AOE 溫和遞減分攤（1 隻 100% / 2 隻各 75% / 3 隻各 60%）。
  - **Boss 戰無時間倒數**：純血量與坦度生死對決；陣亡進入 `defeated` 倒地畫面，可在暫停狀態直接強化換裝後選擇「滿血再戰」或「退回上一關安全農怪」。
- **RO 式漸進節奏**：
  - 基礎攻速 **`1.04 次/秒`**（參考 RO 剛轉職單手劍士），每級強化 `+0.03`、`aspdLevel` 硬上限 **`48`**（橫跨三區漸進拉升至 `2.45 次/秒`），漸進拉長 TTK（前期小怪 4–6s → 中期 7–11s → 後期 10–15s；大王 18–30s；終極王 28–45s）。
  - 4 段陡峭 RO 經驗曲線（Lv.1–15 快升 → Lv.16–45 穩升 → Lv.46–80 陡升 → Lv.81+ 高等練功），搭配自然回血 **`0.7% maxHp/s`**、**`DEF_MITIGATION_K = 1.45`** 相對抗衡減傷與「線性新手基礎血防 → `hpLevel/defLevel` 佔中後期 85%–97% 本體坦度」設計，使全段 `S1–S150` 維持真實血線壓力並徹底根治純輸出防血 ROI 倒掛。
  - 三重自動化回歸把關：無強化／無換裝玩家於第 `7` 關（Lv.9）陣亡、不點防血之純輸出玻璃大砲於第 `20` 關大王（Lv.19）陣亡、積極均衡玩家於 `Lv.74` 順暢通關 150 關（`verify.mjs` S150 終極王 `33.5s` / `MinHP 37.6%` / 體質 `48/59/52%`；5 種子實機引擎 `balanced_active`、`dps_focused`、`drops_only_no_craft` 皆 100% 通關且 0/7 ROI 倒掛）；舊存檔裝備於載入／匯入時經 `normalizeItem` 自動遷移重算並鉗制血量上限；151+ 無盡輪迴搭配四段平滑費用維持長線推進節奏。
  - 普通暴擊完全關閉鏡頭晃動防疲勞（僅主動技能與 Boss 技能觸發且具 600ms 節流）；施放技能主角頭頂喊招；戰吼 `0.65s` 完整舉劍咆哮硬直；旋風斬 `1.0s` 慢速迴旋＋3 段依序跳傷。
- **啟動封面與全域導覽**：
  - 每次開啟顯示 3D 待機封面與主目錄（暫停戰鬥模擬），提供「繼續冒險／開始遊戲」、「💾 存檔備份／還原」與「重新開始遊戲（二次確認清檔）」。
  - 右上角「⋯」選單（桌機／手機統一圖示）置頂提供「🏠 回到目錄（無損暫停並返回封面）」、「💾 存檔備份／還原（單手彈窗，附一鍵複製、貼上快捷與即時解碼預覽防呆，開啟期間暫停戰鬥與隱藏 3D 浮字）」與音效開關，並將跳關／天氣／+資源收折於「🔧 預覽與除錯工具 ▾」。
  - 所有非戰鬥功能分頁標題列右上角固定「🏠 返回主畫面」按鈕（不遮擋面板內容）；開啟分頁或彈窗時自動隱藏 3D 傷害浮字；戰敗視窗提供「🗺️ 選擇地圖」任選已解鎖關卡安全農怪。
- **五大核心分頁**：
  - **`角色`**：5 屬性總覽、金幣強化（全部 **1:1 受角色等級牽制**，顯示 `Lv.X / 上限` 與 `需升級解鎖`）、長按連續強化、點一下左側彈出智慧 `強化10次 / 強化N次`；暴擊（49）與攻速（48）達硬上限顯示 `MAX` 鎖定花費。
  - **`裝備`**：左半邊 3 格已穿戴（點擊圖示彈窗查看詳情含 `%` 詞條）＋左下方 `⚡ 一鍵裝備` 與 `♻️ 一鍵分解`（點擊即分解不詢問，旁附 `⚙` 品質設定彈窗，預設僅勾選普通，且**絕不分解比身上同部位更強的裝備**）；右半邊部位分類＋小格網格；裝備具「固定值＋百分比雙詞條」，點選背包裝備於下方展開左右雙欄全屬性比較（**紅優綠劣**）。
  - **`技能`**：每 10 級漸進解鎖學習（Lv.1 純普攻 → `Lv.2` 重劈斬 → `Lv.11` 旋風斬 → `Lv.21` 戰吼），達標時**不再自動塞入配置欄**，改由底部「技能」分頁脈動氣泡（`👇 點此學技能` / `👇 點此配置技能`）與技能頁內 2 步橫幅引導玩家點擊「✨ 學習技能」並放入 3 格主動技能配置欄（拖曳＋點擊配置／互換／卸下）；單招橫排雙按鈕 **`升級 +1` / `升級 +5`** 並支援穩重節奏**長按連續升級**、剩餘技能點顯示於面板左下角、標題列保留免費重置；單招上限 **`1 + floor(角色等級 / 2)`**。
  - **`製作`**：9 種生態區鍛造配方（預載圖示無空白框、費用與預期戰力依有效關卡動態計算，永凍冰原配方於 151+ 無盡輪迴隨最高關卡延伸）；預期戰力優於目前裝備時顯示 `▲ 提升` 角標，鍛造成功於頂部顯示 3 秒橫幅含「⚡ 立即穿戴」。
  - **`紀錄`（`📜 冒險紀錄`）**：聚焦於「🌙 離線與背景掛機效率」卡片（預設收合精簡列、線上 45% 效率、支援最高 24 小時離線與切背景／鎖屏補算、保留 `killsInStage` 原進度且領取回滿血）與視窗自適應「完整戰鬥紀錄」（200 筆上限、聊天室模式最新在最底、預設勾選「自動捲動最新」且手動上滑暫停跟隨、6 大分類：所有／戰鬥／技能／掉寶／經驗值／系統，與主畫面小紀錄框各自獨立篩選）；Base64 存檔碼匯出／匯入已移至右上角「⋯」選單與封面頁共用彈窗。
- **動態天氣與音效**：
  - 4 種 3D 動態天氣（晴朗／雷雨／暴雪／火山）同步改變浮空島地板材質（雷雨濕透反光＋水窪、暴雪積雪霜蓋、火山暗色玄武岩＋脈動熔岩邊緣與裂縫）。
  - Web Audio 零素材 17 種分層音效（含手機首次觸控自動解鎖與壓縮器防爆音）。

---

## 2. 模組地圖（`rod-idle-3d/src/`）

| 路徑 | 職責摘要 |
| :--- | :--- |
| `shared/types.ts` | 全專案共用 TypeScript 介面與 `GameState` / `GameSlice`（含非持久化戰鬥編排暫態欄位） |
| `shared/devInspectClock.ts` | DEV 專屬虛擬戰鬥時鐘（支援 `1× / 0.25×` 慢動作與凍結幀；正式打包零分配直通 `performance.now()`） |
| `shared/vfxGeometry.ts` | 模組層級快取的純 Three.js 程序化幾何（9 組漸尖菱形月牙 `BufferGeometry`、8 角星芒與起跳環） |
| `shared/format.ts` | 數字／時間／裝備屬性格式化與日誌輔助 |
| `shared/styles/{base,shell}.css` | 全域變數、毛玻璃基底、貼底 Dock 與手機滿版抽屜外殼 |
| `shared/ui/AppShellHud.tsx` | 跨模組 `TabDrawer` 路由、`BottomDock` 與強化紅點／提示膠囊 |
| `modules/health/` | 減傷回血公式、主角血條、怪物／Boss 浮空血條、3D 飄浮傷害與擊倒飛字 |
| `modules/hero/` | RO 升級曲線、人物 Slice、長按／智慧 `+10` 面板、零分配動作解算器（`heroCombatPose.ts`）與可動頭／左臂 3D 大劍戰士 |
| `modules/equipment/` | 掉寶與分解公式、裝備 Slice、左右分欄裝備欄、詳情與品質分解彈窗 |
| `modules/skills/` | 技能定義（含 `./icons/skills/*.jpg` 圖示路徑）、技能點與免費重置 Slice、配點面板（卡片與配置欄縮圖）、ARPG 正方純圖示冷卻列（`skillIcons.css`）、程式化月牙／星芒／旋風／戰吼 VFX |
| `modules/crafting/` | 9 種配方與生態區上限、鍛造 Slice、製作面板 |
| `modules/enemies/` | 15 種怪物資料、風格動作編排（`enemyChoreography.ts`）、六大體型可動骨架（`enemyRig.ts`）、分區 Low-Poly 模型（`Forest/Desert/IcefieldEnemyMeshes`）、R3F 隔離容器（`EnemyModel`）、雙邊檢視列（`DevMonsterInspector`）與 6 種敵方技能特效 |
| `modules/world/` | 生態區與天氣規則、浮空島與傳送門、4 大 3D 天氣、無框頂部列與通關橫幅 |
| `modules/combat/` | 核心模擬迴圈 Slice、多怪波次與 AOE 分傷（`combatPack.ts`）、敵群獨立回合（`combatEnemyTurn.ts`）、Boss Debuff 狀態引擎（`combatDebuffs.ts`）、VFX 併發節流與對拍映射（`combatVfxQueue.ts`）、`BattleScene` 總成、交鋒火花／起跳環、戰鬥紀錄與戰敗畫面 |
| `modules/save/` | 24 小時離線與背景掛機計算（動態戰力＋自動分解掉寶）、`useOfflineLifecycle` 切背景監聽、Base64 存檔 Slice、單手 `SaveTransferModal` 備份／還原彈窗、封面頁與離線／破關彈窗 |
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

# 架構紅線（0 循環依賴、CSS 完整性、單檔行數）＋ 150 關三重數值回歸（必跑）
npm --prefix rod-idle-3d run verify

# 2D 技能／裝備 SVG 高速轉檔與 46px 實景壓力測試表（@resvg/resvg-js + sharp）
npm --prefix rod-idle-3d run icon:render -- --in a.svg,b.svg --out-dir public/icons/skills --sheet sheet.png

# 推送至 main 分支即由 GitHub Actions 自動建置並部署至 GitHub Pages
git add -A
git commit -m "Feat/Fix: 簡述本次改版內容"
git push origin main
```

---

## 4. 給下一位 AI 的建議起點

- **接手必讀補充**：
  - [GLOSSARY.md](./GLOSSARY.md) — 專案專屬術語表與不可推翻的玩家體驗紅線（紅優綠劣、即時一鍵分解、普通暴擊免晃動、技能配置欄等）。
  - [BALANCE.md](./BALANCE.md) — 核心數值公式、RO 節奏目標、150 關三重模擬基準與新技能比例原則。
  - [.agents/skills/lowpoly-monster-forge/SKILL.md](../../.agents/skills/lowpoly-monster-forge/SKILL.md) — 怪物與 Boss 3D 建模專屬 Skill（含 R3F `key` 防殘留、六大骨架關節與 `?inspect=1` 瀏覽器視覺驗收流程）。
  - [.agents/skills/rod-playtest-telemetry/SKILL.md](../../.agents/skills/rod-playtest-telemetry/SKILL.md) — 雙軌真實引擎試玩與遙測 Skill（改動戰鬥、英雄、裝備、鍛造或敵人數值前後必讀；規範 Helium High 實機 Store 1–150 關多流派／多種子遙測與 Helium Medium 實機瀏覽器試玩驗證）。
  - [.agents/skills/combat-vfx-choreography/SKILL.md](../../.agents/skills/combat-vfx-choreography/SKILL.md) — 雙邊戰鬥動作編排與純 Three.js 程式化 VFX Skill（含快取幾何、對拍同步、Z 軸分層、線性 PBR 蓄力發光與手機直式防遮擋紅線）。
  - [.agents/skills/combat-visual-critic/SKILL.md](../../.agents/skills/combat-visual-critic/SKILL.md) — 獨立戰鬥視覺評論員與量化驗收 Skill（定義 `?inspect=1` 慢動作／凍結幀契約、雙視口截圖矩陣與 100 分制 `>= 85` 通過門檻）。
- 開發模式下可開啟 `http://localhost:5173/?inspect=1` 使用輕量 **DEV 戰鬥檢視列**（正式打包確認 100% Tree-shake 移除、不污染存檔），支援 **`1× / 0.25×` 慢動作、`📸 Freeze` 凍結幀、`⚔️ 同步交鋒`**、15 隻怪物、4 種天氣、6 種怪物動作與 6 種主角招式觸發。
- 修改任何功能前，先定位所屬 `src/modules/<domain>/`，只動該模組檔案，並保持單檔 `< 500 行`。
- 若要新增第 2 位夥伴（雙人小隊），`party: HeroState[]` 已預留陣列結構，可從 `modules/hero/` 與 `modules/combat/combatSimulation.ts` 擴充。
- 完成改版後，**務必執行 `npm run build` 與 `npm run verify`，並同步更新本檔與 `rod-idle-3d/docs/CHANGELOG.md`**！
