# 《羅德放置 3D》AI 交接現況總覽（HANDOFF）

> **最後更新**：2026-12-18（對應 Commit `f441484` / V5 領域模組化完成）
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
  - 保留俐落大劍攻速，漸進拉長 TTK（前期小怪 4–6s → 中期 7–11s → 後期 10–15s；大王 18–30s；終極王 28–45s）。
  - 4 段陡峭 RO 經驗曲線（Lv.1–15 快升 → Lv.16–45 穩升 → Lv.46–80 陡升 → Lv.81+ 高等練功）。
  - 無強化／無換裝玩家約於第 7–8 關陣亡，無法靠純掛機硬通關。
- **五大核心分頁**：
  - **`角色`**：5 屬性總覽、金幣強化、長按連續強化、點一下左側彈出智慧 `強化10次 / 強化N次`。
  - **`裝備欄`**：頂部 `⚡ 一鍵裝備` 與 `♻️ 一鍵分解`（品質勾選篩選＋獎勵預覽彈窗）；左半邊 3 格已穿戴（點擊圖示可彈窗查看完整詳情）；右半邊部位分類＋小格圖示網格（含 9 張 AI 繪製 `.jpg` 裝備圖 `public/icons/*.jpg` 與紅綠戰力差比較條）；穿戴不同稀有度大劍同步改變 3D 手中武器發光顏色。
  - **`技能`**：Lv.2 起每升 1 級給 1 點技能點（舊存檔自動依等級換算）、標題旁 `🔄 免費重置`（無限次）；底部技能列支援自動／手動施放且冷卻時保持技能名 100% 清晰。
  - **`製作`**：9 種生態區鍛造配方（產出裝備關卡鎖定於該生態區上限，避免低價跨區做神裝）。
  - **`主頁`**：Base64 存檔碼匯出／匯入、完整戰鬥紀錄、12 小時離線收益結算彈窗。
- **動態天氣與音效**：
  - 4 種 3D 動態天氣（晴朗烈陽／狂風雷雨閃電／漫天暴雪極光／火山爆發熔岩火星），右上角 `⋯`（桌機 `⚙`）可隨時預覽跳關、天氣與發放測試資源。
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
| `modules/enemies/` | 15 種怪物與技能資料、一般／Boss 3D 模型、6 種敵方技能 3D 特效 |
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

# 推送至 main 分支即由 GitHub Actions 自動建置並部署至 GitHub Pages
git add -A
git commit -m "Feat/Fix: 簡述本次改版內容"
git push origin main
```

---

## 4. 給下一位 AI 的建議起點

- 修改任何功能前，先定位所屬 `src/modules/<domain>/`，只動該模組檔案，並保持單檔 `< 500 行`。
- 若要新增第 2 位夥伴（雙人小隊），`party: HeroState[]` 已預留陣列結構，可從 `modules/hero/` 與 `modules/combat/combatSimulation.ts` 擴充。
- 完成改版後，**務必同步更新本檔與 `rod-idle-3d/docs/CHANGELOG.md`**！
