# 《羅德放置 3D》專案專屬術語表與設計紅線（GLOSSARY）

> **用途**：統一開發者與 AI 之間的溝通詞彙，並明文化「不可隨意推翻的玩家體驗偏好（Do-Not-Break）」。  
> **使用原則**：凡本表列出的術語與紅線，後續任何改版均須嚴格遵守，**禁止 AI 以「常見慣例」擅自改回相反行為**。

---

## 1. 不可推翻的玩家專屬偏好紅線（Do-Not-Break）

| 紅線名稱 | 程式對應 | 強制規則（絕對不可擅改） | 所屬模組 |
| :--- | :--- | :--- | :--- |
| **紅優綠劣** | `.equip-stat-diff.diff-better` / `.diff-worse` | 裝備雙欄比較時，**較優數值一律顯示紅色（`#f87171`、`+X ▲`）**、**較劣數值一律顯示綠色（`#4ade80`、`-X ▼`）**。嚴禁改成西方慣例的綠優紅劣。 | `modules/equipment/EquipmentCompareBar.tsx` |
| **即時一鍵分解** | `dismantleRarities` + `handleInstantDismantle` | 點擊「♻️ 一鍵分解」必須**立刻直接分解，不跳二次確認視窗**；品質勾選僅透過旁邊的 `⚙` 小按鈕開啟設定彈窗調整（預設僅勾選「普通」），且設定彈窗內須明示「點一鍵分解將直接分解」。 | `modules/equipment/EquipmentPanel.tsx` |
| **普通暴擊免晃動** | `combatSimulation.ts` / `lastShakeAt` | **普通普攻暴擊嚴禁觸發鏡頭晃動（防視覺疲勞）**；鏡頭震動僅保留給**主動技能命中**與**敵方／Boss 技能**，並強制加 `600ms` 節流冷卻。 | `modules/combat/combatSimulation.ts` |
| **技能等級靠名稱右側** | `.skill-card-name-group` | 技能頁卡片中，`Lv.X` 徽章必須緊貼在**技能名稱正右側**，禁止拆到卡片最右端造成視線跳躍。 | `modules/skills/SkillsPanel.tsx` |
| **冷卻灰階留清晰字** | `.skill-btn.on-cd` / `.skill-btn-bg` | 底部技能列冷卻中按鈕需對背景與進度掃描層套用**灰階濾鏡**強化冷卻感，但技能名稱與倒數秒數文字層（`z-index: 2`）必須保持高對比 100% 清晰可讀。 | `modules/skills/skills.css` |
| **全域右下角返回鈕** | `.drawer-return-home-btn` | 所有非主戰鬥畫面的功能分頁（角色、裝備、技能、製作、主頁），右下角皆須保留固定「🏠 返回主畫面」按鈕。 | `shared/ui/AppShellHud.tsx` |
| **分頁命名「裝備」** | `TABS` (`id: 'items'`) | 底部導覽列與分頁標題一律稱作 **`裝備`**（不再稱作「裝備欄」或「物品」）。 | `shared/ui/AppShellHud.tsx` |

---

## 2. UI 區塊與介面互動術語

| 中文術語 | 程式代號 / 元件 | 精確定義 | 所屬模組 |
| :--- | :--- | :--- | :--- |
| **封面主目錄** | `TitleScreenOverlay` / `showTitleScreen` | 每次開啟遊戲顯示的全畫面標題覆蓋層；期間背景 3D 浮空島待機展示但**暫停戰鬥模擬**，提供「繼續冒險／開始遊戲」與「重新開始遊戲（二次確認清檔）」。 | `modules/save/` |
| **裝備頁（左右分欄）** | `EquipmentPanel` | 左欄為 3 格已穿戴裝備＋左下方「一鍵裝備／即時一鍵分解＋⚙」；右欄為部位分類頁籤＋小格背包網格。 | `modules/equipment/` |
| **雙欄比較（面板）** | `EquipmentCompareBar` | 點選右側背包裝備後展開於下方的左右對照區：左＝目前同部位已裝備、右＝點選的背包裝備，逐項顯示屬性差值（紅優綠劣），單件「裝備／分解」位於右側下方。 | `modules/equipment/` |
| **技能配置欄** | `equippedSkillSlots` (長度固定 3) | 位於「技能」分頁上方的 **固定 3 格主動技能欄位**；支援桌機／手機拖曳與點擊配置、互換、卸下。僅已放入此欄的技能會在戰鬥中施放。 | `modules/skills/` |
| **底部技能列** | `SkillActionBar` | 主戰鬥畫面底部 Dock 上方顯示的 3 格戰鬥快捷施放列＋「自動施放 ON/OFF」鈕，1:1 對應「技能配置欄」。 | `modules/skills/` |
| **製作升級角標** | `.recipe-upgrade-badge` (`▲ 提升`) | 製作分頁中，依 `getRecipePreviewPower` 比較配方預期戰力與目前同部位裝備；預期更強時於圖示角落顯示 `▲ 提升`，否則標註「低於現有裝備」。 | `modules/crafting/` |
| **智慧強化 +10** | `computeBulkUpgrade` / `.upgrade-bulk-btn` | 角色強化頁點一下某屬性後，於其左側彈出「強化10次」（金幣不足 10 次則自動顯示「強化N次」），並支援長按連續強化。 | `modules/hero/` |
| **戰敗選地圖** | `DefeatOverlay` / `selectFarmMapStage` | 戰敗遮罩內提供的「🗺️ 選擇地圖」功能，可從已解鎖生態區與關卡中挑選任意關卡並直接進入**安全農怪模式**。 | `modules/combat/` |

---

## 3. 戰鬥、技能與關卡狀態術語

| 中文術語 | 程式代號 | 精確定義 | 所屬模組 |
| :--- | :--- | :--- | :--- |
| **推關模式** | `isFarmingFallback: false` | 正常推進進度：一般關打滿 5 隻怪或擊敗 Boss 後自動進下一關並更新 `maxStageReached`。 | `modules/combat/` |
| **安全農怪模式** | `isFarmingFallback: true` | 退回低關卡或透過「戰敗選地圖」切換後的狀態；擊殺 5 隻怪後循環留在本關不自動撞下一關王，隨時可點頂部「再次挑戰」重返 `maxStageReached`。 | `modules/combat/` |
| **動作硬直** | `heroActionLockRemaining` | 施放特定演出型技能（如《戰吼》`0.65s`）時，**僅暫停主角普攻與其他技能施放**，敵人攻擊與回血照常進行；動作結束後才接續後續戰鬥。 | `modules/combat/`、`modules/skills/` |
| **頓幀（Hit-stop）** | `hitStopRemaining` | 強力技能命中瞬間的全場短暫定格（約 `0.05s～0.06s`），用以放大打擊重量感，與「動作硬直」不同。 | `modules/combat/` |
| **延遲多段命中** | `pendingSkillHits` | 用於《旋風斬》等持續演出技能，將第 2、3 段傷害依旋轉節奏（`0.34s`、`0.68s`）依序結算與跳字，而非瞬間同時扣血。 | `modules/combat/combatPhases.ts` |
| **頭頂喊招** | `FloatingDamage.isSkillCallout` | 主角施放任一主動技能時，於 3D 主角頭頂 `[0, 2.72, 2.2]` 彈出的招式名稱膠囊（如 `⚡ 重劈斬！`），與怪物頭頂傷害數字錯開。 | `modules/health/FloatingDamageNumbers.tsx` |
| **每 10 級解鎖規則** | `SkillDef.unlockLevel` | 技能漸進解鎖節奏：`Lv.1` 純普攻 → `Lv.2`（首次升級）第 1 招 → `Lv.11` 第 2 招 → `Lv.21` 第 3 招（未來新技能依 `Lv.31 / 41...` 遞增）。 | `modules/skills/skillsData.ts` |
| **三階敵人** | `EnemyTier` (`normal` / `major_boss` / `mega_boss`) | 一般小怪（每關 5 隻）、每 10 關大 Boss（無時間倒數生死戰）、每 50 關終極大 Boss（擊敗觸發生態區世界光柱切換）。 | `modules/enemies/` |
| **A → 傳送門 → B** | `combatPhase: 'walking' \| 'biome_transition'` | 通關後主角實景奔跑進傳送門，在傳送閃光瞬間原子切換關卡／生態區／天氣與下一隻怪物，再從入口跑回戰場。 | `modules/combat/combatPhases.ts`、`modules/world/` |
| **呼吸停頓** | `combatPhase: 'respawning'` | 同關卡擊殺一般小怪後的 `0.55s` 停頓，搭配 `⚔️ 擊倒！` 飛字，避免新怪瞬間閃現。 | `modules/combat/combatPhases.ts` |
| **天氣連動地板** | `FloatingIsland` (`weather` prop) | 浮空島地表依當前 `weather` 即時切換材質：晴朗原地表、雷雨深色濕潤反光＋水窪、暴雪積雪白霜＋雪堆、火山玄武岩＋脈動熔岩邊緣與裂縫。 | `modules/world/FloatingIsland.tsx` |
