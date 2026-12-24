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

## V7.12（2026-12-25）— 多隻小怪群戰、Boss 護衛小怪、AOE 溫和分攤與高壓 Boss Debuff 系統
- **改動重點**：
  - **多隻小怪漸進群戰（`getStageWaveConfig` / `createEnemyWaveForStage`）**：
    - 一般關卡自第 11 關起升級為同場多怪圍攻：`S1–10` 維持 `5 波 × 1 隻`、`S11–50` 為 `3 波 × 2 隻`、`S51+` 為 `2 波 × 3 隻`（三角陣型），多怪同場合計承傷較 1v1 提升 `24%–35%` 同時總金幣／經驗維持原 RO 節奏。
    - 每隻敵人具備獨立 `instanceId`、3D 陣型座標（`originX/Z`）、錯開攻擊計時器與獨立蓄力預警，單隻擊倒即時結算掉寶與該點位死亡爆散，整波清空才進入重生或傳送門轉場。
  - **Boss 攜帶護衛小怪**：`S10` 維持 1v1 單挑入門、`S20–40` 大 Boss 開場攜帶 1 名護衛、`S50+` 大／終極 Boss 開場攜帶 2 名左右後翼護衛；主角優先清護衛減壓，同時頂部金色 Boss 主血條始終鎖定 Boss 本體、下方緊湊列出護衛迷你血條。
  - **AOE 技能定位差異與溫和遞減分攤（`combatPack.ts`）**：普攻單體 100%；《重劈斬》主目標 100%＋周圍每隻 45% 順劈濺射；《旋風斬》全場 AOE 依存活目標數遞減分攤（`1 隻 100%` / `2 隻各 75%` / `3 隻各 60%`）。
  - **高壓 Boss Debuff 系統（`combatDebuffs.ts` / `BOSS_DEBUFF_ROTATION`）**：
    - 實作三大負面狀態：**虛弱（攻 `-30%`、攻速 `-30%`）**、**沉默（封鎖手動與自動技能）**、**破甲（防禦 `-35%`）**，依生態區與 Boss 階級輪替施放（森林虛弱→沙漠沉默→冰原破甲，S50/S100/S150 終極王輪替雙重組合），並內建反打窗口避免 100% 永久鎖死。
    - 完整視覺回饋：主角血條旁紅／紫 Debuff 倒數膠囊、沉默期間底部技能列紫紅鎖定遮罩（`🔇 Xs`）、主角頭頂負面狀態浮字與 3D 腳底脈動負面符文環。
- **影響模組（涉及檔案）**：
  - `src/shared/types.ts`
  - `src/modules/enemies/{enemyData.ts,EnemyModel.tsx,DevMonsterInspector.tsx}`
  - `src/modules/combat/{combatDebuffs.ts(NEW),combatPack.ts(NEW),combatEnemyTurn.ts(NEW),combatSlice.ts,combatPhases.ts,combatSimulation.ts,BattleScene.tsx,ImpactVfx3D.tsx}`
  - `src/modules/hero/{heroData.ts,heroSlice.ts,HeroModel.tsx}`
  - `src/modules/skills/{skillsData.ts,skillsSlice.ts,SkillsPanel.tsx,skillIcons.css}`
  - `src/modules/health/{EnemyHpHud.tsx,HeroVitalBars.tsx,FloatingDamageNumbers.tsx,health.css}`
  - `src/modules/save/saveSlice.ts`、`scripts/verify.mjs`、`docs/{HANDOFF,BALANCE,CHANGELOG}.md`
- **驗證結果**：
  - `npm --prefix rod-idle-3d run build`：**PASS**（`tsc -b && vite build` 零錯誤）。
  - `npm --prefix rod-idle-3d run verify`：**ALL 45 CHECKS PASSED**（0 循環依賴、全 CSS 載入、全檔案 `< 500` 行；無強化 S7 陣亡、玻璃大砲 S20 陣亡、均衡積極 Lv.74 通關 150 關，S50 `31.7%` / S100 `51.6%` / S150 `37.5%` / `TTK 40.6s`）。
- **交接備註**：`GameState.enemy` 持續同步指向主目標／Boss，確保舊存檔與 `rehydrateGameState` 100% 向下相容；新增戰鬥邏輯時請將純函數拆入 `combatPack.ts` / `combatEnemyTurn.ts` / `combatDebuffs.ts` 以維持全檔 `< 500` 行。

---

## V7.11（2026-12-24）— `arcane-rune-icon-forge` v2 雙階段多風格 2D 圖示工坊與本機渲染工具鏈
- **改動重點**：
  - **Skill 全面升級為雙階段多風格 2D 圖示工坊**：`.agents/skills/arcane-rune-icon-forge/SKILL.md` 擴充支援「技能／Buff／徽章」與「裝備／道具」，內建風格 01～10 速查預設（技能預設 Style 10、裝備預設 Style 01，皆由用戶自選），並確立 **階段 A（100% SVG 零配額定構圖＋46px 實景壓力測試）→ 階段 B（精細 SVG 直出或帶 SVG 參考圖交 Nano Banana 單次精修，冷卻時自動降級）** 黃金管線。
  - **程式化精密 SVG 零件庫（`runePrimitives.mjs`）**：以極座標數學自動生成等距 36 刻度符文陣、四方位菱形羅盤節點、純抽象幾何符文、三層霓虹光暈（`1.2px / 4.8px / 13px`）、`<feTurbulence>` 電漿毛邊濾鏡與 6 大語意色票。
  - **本機高速渲染與 46px 壓力測試 CLI（`render-icon-sheet.mjs`）**：於 `rod-idle-3d` 安裝 `devDependencies`（`@resvg/resvg-js` + `sharp`，零正式包體影響）並新增 `npm run icon:render`，批次輸出 `512×512` 壓縮 `.jpg`/`.webp`（30–44 KB）並自動合成「256px 細節＋46px 就緒態＋46px 冷卻態」三合一驗收表。
- **影響模組（涉及檔案）**：`.agents/skills/arcane-rune-icon-forge/{SKILL.md,scripts/runePrimitives.mjs,scripts/render-icon-sheet.mjs}`、`AGENTS.md`、`rod-idle-3d/package.json`、`rod-idle-3d/package-lock.json`、`rod-idle-3d/docs/{HANDOFF,CHANGELOG}.md`
- **驗證結果**：
  - `npm --prefix rod-idle-3d run icon:render`：**PASS**（4 張 SVG 含 `runePrimitives.mjs` 示範圖成功匯出 512×512 JPG 29.7–43.7 KB 並合成 `1200×436` 46px 壓力測試對照表）。
  - `npm --prefix rod-idle-3d run build` & `verify`：**PASS**（前端 `dist/` 包體零膨脹、0 循環依賴、全檔案 `< 500` 行）。
- **交接備註**：之後新增技能或裝備圖時，請先走階段 A 產出 SVG 並用 `npm --prefix rod-idle-3d run icon:render -- --sheet ...` 產出 46px 對照表給用戶確認構圖，避免盲目消耗 Nano Banana 5 小時滾動配額。

---

## V7.10（2026-12-24）— 霓虹符文魔導 2D 技能圖示系統與 ARPG 正方冷卻按鈕
- **改動重點**：
  - **建立專案專屬 2D 技能作圖 Skill（`arcane-rune-icon-forge`）**：於 `.agents/skills/arcane-rune-icon-forge/` 鎖定風格 10（霓虹符文魔導光效）之黑曜石底、動作意象優先構圖、6 大語意色票與 GitHub Pages `./icons/skills/...` 相對路徑規範，並登錄至 `AGENTS.md` 必讀清單。
  - **產出三招動作版 1:1 正式技能圖**：以高精細霓虹發光 SVG 渲染並優化輸出 3 張 `512×512` JPG（`public/icons/skills/{heavy_cleave,whirlwind,war_cry}.jpg`，單張 33–49 KB）：重劈斬（巨劍劈地裂痕金月牙）、旋風斬（三層冰青刀氣龍捲）、戰吼（咆哮戰獅徽章＋聲波與上升 Buff 箭頭）。
  - **全套 3 處技能介面整合**：
    1. **戰鬥冷卻列（`SkillActionBar`）**：改版為經典 ARPG 正方純圖示按鈕（桌機 `52×52px` / 手機 `46×46px`），滿版呈現 1:1 符文圖示、右下角精簡等級標章、冷卻時灰階遮罩＋捲簾進度＋中央高對比倒數秒數，並同步對齊自動施放按鈕高度。
    2. **技能頁「主動技能配置欄」**：欄位左側新增 `36×36px`（手機 `30×30px`）圓角技能縮圖。
    3. **技能頁「技能卡片清單」**：卡片左側新增 `52×52px`（手機 `46×46px`）圓角技能縮圖，未解鎖自動套用灰階暗化。
- **影響模組（涉及檔案）**：`.agents/skills/arcane-rune-icon-forge/{SKILL.md,references/style_10_anchor.jpg}`、`AGENTS.md`、`public/icons/skills/{heavy_cleave,whirlwind,war_cry}.jpg`、`src/shared/types.ts`、`src/modules/skills/{skillsData.ts,SkillsPanel.tsx,skillIcons.css}`、`src/main.tsx`、`docs/{HANDOFF,CHANGELOG}.md`
- **驗證結果**：
  - `npm --prefix rod-idle-3d run build`：**PASS**（`tsc -b && vite build` 零錯誤）。
  - `npm --prefix rod-idle-3d run verify`：**ALL CHECKS PASSED**（0 循環依賴、全 CSS 載入含 `skillIcons.css`、全檔案 `< 500` 行、150 關三重回歸與存檔相容性全過）。
- **交接備註**：`skillIcons.css` 獨立承載技能圖示與正方冷卻列樣式，維持 `skills.css`（458 行）與 `SkillsPanel.tsx`（418 行）皆低於 500 行紅線；後續若微調 `arcane-rune-icon-forge` 並重新產圖，只需覆蓋 `public/icons/skills/<skillId>.jpg` 即可無痛替換。

---

## V7.9（2026-12-24）— Lv.2 技能手動學習與配置兩段式新手引導
- **改動重點**：
  - **移除升級自動塞技能，改為 `learnedSkills` 手動學習流程**：`combatPhases.ts` 的 `autoUnlockSkillsOnLevelUp` 升級至 Lv.2 / Lv.11 / Lv.21 時不再自動寫入 `equippedSkillSlots`，改發送引導日誌提醒玩家前往「技能」分頁學習與配置；`skillsSlice.ts` 新增 `learnedSkills: SkillId[]` 與 `learnSkill(skillId)`（免費學習並播放音效，未學習前不可配置入欄位）。
  - **三處聯動兩段式 UI 引導**：
    1. **主畫面底部導覽列與快捷列**：達 Lv.2（或新解鎖技能未學／已學未配置）時，底部「技能」分頁亮起金色脈動外框並浮出氣泡指針（`👇 點此學技能` / `👇 點此配置技能`），底部技能快捷列第 1 格空欄同步變為可點擊引導鈕（`✨ 學技能` / `✨ 去配置`）。
    2. **技能頁引導 1/2（學習）**：頂部顯示步驟橫幅，可學習技能卡片亮起金色脈動與 `✨ 可學習` 徽章，點擊「✨ 學習技能」後自動選取該招無縫銜接步驟 2。
    3. **技能頁引導 2/2（配置）**：頂部橫幅切換為配置引導，上方「🎯 主動技能配置欄」空欄位亮起金色脈動並顯示 `👇 點此放入`，拖曳或單點即可完成配置並自動收起引導。
  - **舊存檔 100% 向下相容**：`gameStore.ts` `partialize` 與 `saveData.ts` 納入 `learnedSkills`，`skillsData.ts` 新增 `normalizeLearnedSkills`，載入舊存檔或舊 Base64 碼（不含 `learnedSkills`）時自動將已達等級技能視為已學習，不打擾既有老玩家。
- **影響模組（涉及檔案）**：`src/shared/types.ts`、`src/shared/ui/AppShellHud.tsx`、`src/store/gameStore.ts`、`src/main.tsx`、`src/modules/skills/{skillsData.ts,skillsSlice.ts,SkillsPanel.tsx,skillGuide.css}`、`src/modules/combat/combatPhases.ts`、`src/modules/save/{saveData.ts,saveSlice.ts}`、`scripts/verify.mjs`、`docs/{HANDOFF,CHANGELOG}.md`
- **驗證結果**：
  - `npm --prefix rod-idle-3d run build`：**PASS**（`tsc -b && vite build` 零錯誤）。
  - `npm --prefix rod-idle-3d run verify`：**ALL CHECKS PASSED**（0 循環依賴、全 CSS 載入含 `skillGuide.css`、全檔案 `< 500` 行；新增 Lv.1→Lv.2 不自動配置、未學習前拒絕配置、`learnSkill` 後可手動配置 3 項斷言全過；150 關三重回歸與舊存檔往返全過）。
- **交接備註**：新增 `src/modules/skills/skillGuide.css` 以將引導樣式與 458 行的 `skills.css` 隔離，保持全檔案 `< 500` 行；所有引導狀態均由 `heroLevel / learnedSkills / equippedSkillSlots` 即時推導，無額外會卡死的布林開關。

---

## V7.8（2026-12-24）— 雙邊戰鬥動作編排、純 Three.js 程序化月牙 VFX、對拍同步與獨立視覺評論 91/100 通過
- **改動重點**：
  - **純 Three.js 程序化幾何與 DEV 虛擬時鐘**：新增 `src/shared/vfxGeometry.ts`（快取 9 組菱形剖面漸尖月牙 `BufferGeometry`、8 角 `StarSpike` 星芒與起跳環，零外部貼圖、零 `useFrame` 分配）與 `src/shared/devInspectClock.ts`（正式打包直通 `performance.now()` 與原始 `delta`，DEV `?inspect=1` 支援 `0.25×` 慢動作與精準凍結幀）。
  - **對拍同步與 3× 倍速防爆閃佇列（零 DPS 漂移）**：新增 `src/modules/combat/combatVfxQueue.ts` 強制併發上限（普攻刀光 ≤ 2、主動技每種 ≤ 1、敵方 VFX ≤ 2、交鋒火花／受擊爆點 ≤ 2 且 60ms 合併節流、總佇列 ≤ 8、超過 1150ms 淘汰）。於既存攻擊冷卻尾段推導 `heroWindupRatio` / `enemyTelegraphRatio`（不拉長攻擊間隔）；《重劈斬》改為起跳 + 地面起手環 + `0.24s` 實時（`clampedRaw`）落地同步結算；敵方遠程技能依各怪 `originY` 立即發射並於抵達時刻結算 `pendingEnemyHits`；雙方攻擊差 ≤ `140ms` 觸發中場 `(0, 1.15, 0)` `ClashSparkVfx`。所有編排暫態欄位皆排除於 `gameStore.ts` `partialize` 之外，存檔完全向下相容。
  - **主角動作解算與刀光全面翻新**：新增 `src/modules/hero/heroCombatPose.ts`（零分配），`HeroModel.tsx` 新增獨立 `headRef` 與 `leftArmRef` 關節（維持原 19 `<mesh>` 數＝18 角色武器＋1 戰吼光環）並驅動動態劍身發光；實裝正／反手 `heroComboStep` 交替蓄力與 ~190° 橫劈、重劈斬躍起舉劍高劈、`1.0s` 旋風斬 `4π` 兩圈迴旋（中心 `z = -0.35`、外層 ≤ `0.56`）、戰吼 `650ms` 仰天舉劍咆哮（光柱 ≤ `0.35`）與受擊左臂格擋彈頭。`HeroSkillVfx.tsx` 改用漸尖月牙，暴擊加入雙層金橘 `StarSpike` 星芒（嚴守普通暴擊**零鏡頭晃動**）。
  - **15 怪風格化編排與 4 輪視覺評論拋光**：新增 `src/modules/enemies/enemyChoreography.ts` 與 `enemyRig.ts` 對應 11 種普攻風格／8 種技能風格、體型突進鉗制與方向性受擊歪斜；升級 `EnemyAttackVfx.tsx` / `EnemyMagicVfx.tsx`（爪擊／暗黑十字斬月牙外層 ≤ `0.76`、內核細刃調降至 `0.65`；太陽射線外柱半徑 `0.36→0.28`、透明度 `0.66→0.50` 並依 `originY` 動態俯仰；酸液／冰錐精準對齊發射高度）；`DevMonsterInspector.tsx` 升級為雙邊戰鬥檢視列。經 `combat-visual-critic` 四輪獨立審查修復 Three.js 線性 PBR 蓄力洗白問題後，蓄力時僅針對真實發光點脈動（`origHex !== 0x000000 && origInt > 0.2`），不透明主體還原原色、`skill_cast` 立即恢復原色，且受擊暖白高亮收斂至 `0xfff3c4 ≤ 0.30`（`130ms`）。
- **影響模組（涉及檔案）**：
  - 新增：`src/shared/{devInspectClock,vfxGeometry}.ts`、`src/modules/combat/combatVfxQueue.ts`、`src/modules/hero/heroCombatPose.ts`、`src/modules/enemies/enemyChoreography.ts`
  - 修改：`src/shared/types.ts`、`src/modules/combat/{combatPhases,combatSimulation,combatSlice}.ts`、`src/modules/combat/{BattleScene,ImpactVfx3D}.tsx`、`src/modules/skills/{skillsSlice.ts,HeroSkillVfx.tsx}`、`src/modules/hero/HeroModel.tsx`、`src/modules/enemies/{enemyRig.ts,EnemyModel.tsx,EnemyAttackVfx.tsx,EnemyMagicVfx.tsx,DevMonsterInspector.tsx}`、`docs/{ART_BIBLE,HANDOFF,CHANGELOG}.md`、`.agents/skills/combat-vfx-choreography/SKILL.md`
  - 未更動：`*EnemyMeshes.tsx`、`src/store/gameStore.ts` `partialize`、`scripts/verify.mjs`
- **驗證結果**：
  - `npm --prefix rod-idle-3d run build`：**PASS**（`tsc -b && vite build` 零錯誤；確認 `dist/` 完全 Tree-shake 移除 `DEV 戰鬥檢視`、`data-inspect` 與 `__ROD_INSPECT_*` 全域變數）。
  - `npm --prefix rod-idle-3d run verify`：**ALL CHECKS PASSED**（0 循環依賴、0 漏載 CSS、所有檔案 `< 500` 行；150 關三重回歸：`idle` 死於 **S7 Lv.9**、`glass_cannon` 死於 **S20 Lv.19**、`active` 順通 **S150 Lv.74**，S150 `MinHP 37.6%` / `TTK 33.5s` / 體質 `48/59/52%` / 減傷傷 `15955`）。
  - **靜態紅線稽核**：零 `Date.now()` 動畫時間戳、零 `useFrame` 內 `new ` 或 `setState`、所有透明度／發光／`key={enemyId}`／`lastShakeAt` 紅線全過。
  - **獨立視覺評論員（`1280×720` 桌機 + `390×844` 手機直式｜`0` Console / Page 錯誤）**：Round 1 `77/100` → Round 2 `83/100` → Round 4 **`91/100` PASS**（蓄力辨識 `18/20`、弧度對拍 `18/20`、鋒利防遮擋 `18/20`、雙邊交鋒 `19/20`、多天氣穩定 `18/20`；0 紅線違規）。
- **交接備註（重要踩坑提醒）**：
  - **Three.js 預設 `MeshStandardMaterial.emissiveIntensity === 1.0`（搭配 `emissive: #000000`）**：未來若要區分「原本就會發光的眼睛／核心／符文」與「一般不透明主體」，**必須同時判斷 `origHex !== 0x000000 && origInt > 0.2`**，不可單靠 `origInt > 0.2`，否則會把整隻怪染成粉紅／橘色雕像。
  - 選配微調項（非阻斷）：`mega_frost_dragon` 本身軀體裝甲帶微弱內建 `emissive` hex，未來可視需要將 accent 門檻微調高（如 `origInt > 0.35`）讓蓄力脈動更集中於胸晶與雙眼；桌機 `1280×720` 同時出現 Boss 技能＋蓄力雙橫幅時會略為重疊霜龍頭部（手機直式已乾淨無遮擋）。

---

## V7.7（2026-12-20）— 防血剛需重構、150 關三重檢定與四段平滑花費曲線
- **改動重點**：
  - **根治防血 ROI 倒掛（免費基礎血防轉移至金幣強化＋提高相對減傷斜率）**：
    - `healthMath.ts` 維持純跨數量級相對減傷公式 `rawAtk / (rawAtk + def * K)`，將 `DEF_MITIGATION_K` 由 `0.85` 提升至 **`1.45`**（1M 對 1M 為 `408,163`，落於 `350k–600k` 紅線內），放大「點防 vs 跳過防禦」的實傷落差（均衡承傷 `48%–52%` vs 偏科輸出 `62%–71%`）。
    - `heroData.ts` 將角色升級免費贈送的 `baseHp / baseDef` 改為新手線性緩衝（`125 + (lv-1)*44`、`2.5 + (lv-1)*1.8`），並等價拉升 `hpUpgradeBonus`（`63 × 1.053^(u-1)`）與 `defUpgradeBonus`（`2.95 × 1.053^(u-1)`），使金幣強化自 S30 起佔角色本體血防 `85%–97%`；微收斂暴擊成長（每級 `+1.25%` 暴率、`+2.6%` 暴傷上限 `250%`）避免純輸出靠壓縮 TTK 抵銷防血價值。
    - `enemyData.ts` 配合 `K=1.45` 等比校準怪物攻擊（基數 `3.1 → 3.5`、`atkScale 1.0298^s`、`midAtkHump` 移至 `s=58`、`tierAtkMult 0.89 / 0.945`），讓均衡玩家維持黃金血線壓力與 14/14 TTK／Regen 達標，同時對不點防血的玻璃大砲形成剛性門檻。
  - **四段平滑金幣花費（保留 S150 流派分化＋解除無盡 151+ 鎖死）**：`getUpgradeCost` 第三段（Lv.36–75）由 `1.265` 平滑至 **`1.218`**，並新增無盡第四段（Lv.76+）底數 **`1.155`**；使 S150 `balanced_active`（`61/60/60/49/48`）與 `dps_focused`（`62.2/46.8/46.8/49/48`）保留 `-13.2` 級防血分化，且無盡 Lv.72 / 80 / 90 單級花費由 V7.6 `220 / 535 / 1,120` 隻一般怪降至 **`57 / 77 / 118` 隻**（`3.8×–9.5×` 紓緩）。
  - **升級 `scripts/verify.mjs` 為 150 關三重自動化模擬**：新增 `'glass_cannon'` 第 3 條紅線（同裝同技、全金幣投攻／暴／速且略過 `hpLevel/defLevel`），強制斷言必死於 **S20–S40** 之間，與 `'idle'`（S5–S10）及 `'active'`（順通 S150）構成三重防回歸鐵壁。
  - **修正 `playtest_bot.mjs` 偏科輸出控制器並匯出 `glassCannonS30` 存檔碼**：`dps_focused` 正常推關期真正存錢買輸出（不再把餘錢自動倒進防血），撞王戰敗退關後才動態拉高防血追趕比率（`0.20` 起每次 `+0.11`、上限 `0.76`），並自動匯出 S30 偏科存檔碼供 Track 2 瀏覽器實機驗證。
- **影響模組（涉及檔案）**：`src/modules/health/healthMath.ts`、`src/modules/hero/heroData.ts`、`src/modules/enemies/enemyData.ts`、`scripts/verify.mjs`、`.agents/skills/rod-playtest-telemetry/{SKILL.md,scripts/playtest_bot.mjs}`、`docs/{BALANCE,HANDOFF,CHANGELOG}.md`
- **驗證結果**：
  - `npm --prefix rod-idle-3d run build`：**PASS**（`tsc -b && vite build` 零錯誤、`6.89s`）。
  - `npm --prefix rod-idle-3d run verify`：**ALL CHECKS PASSED**（0 循環依賴、全 CSS 載入、全檔案 `< 500 行`；三重回歸：`idle` 死於 **S7 Lv.9**、`glass_cannon` 死於 **S20 Lv.19**、`active` 順通 S150 Lv.74，S30 `47.1%` / S50 `23.7%` / S80 `61.2%` / S100 `41.4%` / S130 `72.2%` / S150 `37.6%`・`33.5s`）。
  - **Helium High Track 1（5 種子 `101..505` V7.6 → V7.7 對照）**：
    - **0 / 7 防血 ROI 倒掛**（V7.6 為 5/7 倒掛）：全 7 大 Boss `dps_focused` 血線均明顯低於 `balanced_active`（S30 `22.4% vs 67.0%`、S50 `2.5% vs 51.0%`、S80 `16.3% vs 66.2%`、S100 `1.4% vs 45.2%`、S150 `5.8% vs 33.7%`）。
    - `balanced_active`：`100%` 零死通關，14/14 TTK 與 14/14 `Regen/InDPS%` 全數達標，S150 `33.7% [26.0%]`。
    - `dps_focused`：`100%` 通關，平均 `7.8` 死 / `279s` 農怪補防（最差種子 `361s < 600s`），S150 維持 `-13.2` 級防血分化。
    - `drops_only_no_craft`：`100%` 通關，平均 `0.8` 死（4/5 種子零死）、`54s` 農怪。
  - **Helium Medium Track 2（瀏覽器實機 `http://localhost:5173/`｜0 Console / Page 錯誤）**：
    - S30 低防純輸出（`hp:1/def:1`、`HP 1,937 / DEF 65`）遭古樹青苔魔像【大地震擊】`446` 傷實機陣亡觸發戰敗畫面 → 退關將生命／防禦升至 `Lv.20`（`HP 5,450 / DEF 224`）→ 再戰技傷降至 `324`、以 `83.5%` 血線擊破通關。
    - V7.7 均衡存檔 S50（`56.2%`）、S80（`75.3%`）、S100（通關進冰原）、S150（`18.6%` 驚險擊破永凍冰晶巨龍並觸發破關彈窗）全數通過。
- **交接備註**：
  - `verify.mjs` 已永久鎖定三條模擬紅線（`idle` S5–S10、`glass_cannon` S20–S40、`active` 150 關），後續任何平衡改動請務必維持三線齊過且 `dps_focused` 無 ROI 倒掛。
  - 既有老存檔若原本均衡強化，讀檔後總坦度幾乎無痛銜接；若原本跳過防血強化，讀檔後會自動鉗制血量並反映新防血檢定門檻。

---

## V7.6（2026-12-20）— 全階段數值再平衡與 Helium 雙軌試玩遙測 Skill
- **改動重點**：
  - **建立 `rod-playtest-telemetry` 雙軌真實引擎試玩 Skill**：新增 `.agents/skills/rod-playtest-telemetry/SKILL.md` 與 CWD 無關之實機引擎測試腳本 `scripts/playtest_bot.mjs`（以確定性 `mulberry32` PRNG + 模擬 `performance.now()` 驅動真實 `useGameStore`，涵蓋 4 流派 `idle_no_upgrade / balanced_active / dps_focused / drops_only_no_craft`、14 個關鍵檢核點、`--out / --compare` 改前改後對照與 S50/S80/S100/S150 真實 Base64 存檔碼輸出），並登錄於 `AGENTS.md` 與 `HANDOFF.md`，確立 Helium High（Track 1 實機遙測）與 Helium Medium（Track 2 實機瀏覽器試玩）雙軌驗證 SOP。
  - **防血裝備與相對減傷瘦身**：`healthMath.ts` 將 `DEF_MITIGATION_K` 由 `1.15` 調整為 **`0.85`**（1M 對 1M 減傷後 `540,541`，全段 `Mit/Raw%` 穩落 `57%–67%`）；`equipmentData.ts` 將 `EQUIP_STAGE_SCALE_BASE` 由 `1.041` 調為 **`1.0372`**，下修護甲（`hpBonus 105→80`、`defBonus 4.6→3.8`）與飾品（`hpBonus 55→44`）固定防血，並將 `%` 詞條差異化（武器 `atkPct 0.78×`、護甲 `hpPct/defPct 0.48×`、飾品 `atkPct 0.40× / hpPct 0.26×`），大幅收斂中後期防血膨脹。
  - **自然回血大幅下調消除中段無傷站樁**：`heroData.ts` 自然回血由 `2.2% maxHp/s（min 2）` 下調至 **`0.7% maxHp/s（min 1）`**，實機 `Regen/InDPS%` 由改版前 `108%–470%` 降至 `26%–43%`，徹底根治 S10–S130 全程 `93%–98%` 滿血站樁問題。
  - **攻速、體質成長與三段式金幣花費節奏放緩**：`aspdLevel` 硬上限由 `30` 擴充至 **`48`**、每級步進由 `+0.05` 調整為 **`+0.03`**（仍於 `2.45 次/秒` 達頂，改為橫跨三區至 S112–S129 漸進成長）；調整 `levelScale` 至 `1.053`、`baseHp/baseDef` 斜率與三項金幣強化曲線（`atk 1.054`、`hp 46×1.051`、`def 2.2×1.051`）；`getUpgradeCost` 改為三段平滑金幣曲線（`1.108 / 1.185 / 1.265`），使 S50–S150 `UpCap%` 維持 `79%–87%`。
  - **怪物血攻曲線修順與終極王離群壓平**：`enemyData.ts` 重校血量（`hpScale 1.0365^s`、`midMaturityHump 1.24`、Major `2.45×` / Mega `3.85×`）與攻擊（`atkScale 1.0292^s`、`earlyAtkRamp`、`atkPowerRamp`、`midAtkHump 0.34`、Major `0.935×` / Mega `0.875×`），並修平 S100 烈陽斯芬克斯（`baseAtk 10.8`、技倍 `2.12×`）與 S150 永凍冰晶巨龍（`baseAtk 11.2`、攻間 `2.3s`、技倍 `2.15×`）尖刺，消除改版前「S10–S130 無傷站樁 → S150 突發暴斃」斷層。
  - **舊存檔裝備自動遷移與血量鉗制**：抽出確定性 `computeEquipmentStats(stage, slot, rarity)` 供 `createEquipmentItem` 與 `normalizeItem` 共用，載入／匯入舊存檔時無條件依 `(stageFound, slot, rarity)` 重算裝備數值與 `powerScore`；`saveSlice.ts` 新增 `clampPartyHpToRecomputedMax` 於 `rehydrateGameState` 與 `importSaveCode` 鉗制存活血量至 `[1, maxHp]`。
  - **自動化驗證 `scripts/verify.mjs` 強化**：改用實裝 `ENEMY_SKILLS` 敵方技能倍率與貼近實戰落後裝進度，輸出 S10/30/50/80/100/130/150 七大 Boss 檢核表，並新增 Major Boss（`30–78%`）與 Mega Boss（`15–58%`）`MinHP%` 血線壓力斷言，以及舊存檔裝備降階遷移與血量鉗制斷言。
- **影響模組（涉及檔案）**：`.agents/skills/rod-playtest-telemetry/{SKILL.md,scripts/playtest_bot.mjs}`、`AGENTS.md`、`src/modules/health/healthMath.ts`、`src/modules/hero/heroData.ts`、`src/modules/equipment/equipmentData.ts`、`src/modules/save/saveSlice.ts`、`src/modules/enemies/enemyData.ts`、`scripts/verify.mjs`、`docs/{BALANCE,HANDOFF,CHANGELOG}.md`
- **驗證結果**：
  - `npm --prefix rod-idle-3d run build`：**PASS**（`tsc -b && vite build` 零錯誤）。
  - `npm --prefix rod-idle-3d run verify`：**ALL CHECKS PASSED**（0 循環依賴、全 CSS 載入、全檔案 `< 500 行`；無強化第 6 關 Lv.8 陣亡；積極玩家 Lv.72 通關 150 關，S30 `51.7%` / S50 `32.4%` / S80 `64.8%` / S100 `35.4%` / S130 `70.2%` / S150 `40.6%`・`35.5s`・體質 `46/58/50%`；舊裝備自動遷移與血量鉗制斷言全數通過）。
  - **Helium 5 種子（`101..505`）4 流派實機遙測改前 → 改後摘要**：
    - `idle_no_upgrade`：`0% → 0%`（改後 5/5 陣亡於 S6.0・Lv.8，落於 S5–S10 紅線內）。
    - `balanced_active`：`100% → 100%`（Lv.74、0 死 / 0 退關）；`Regen/InDPS%` 由 `108–470%` 降至 `26–43%`；Major Boss `MinHP%` 由 `93–96%` 修正為 `53.5–62.1%`（`19.1–27.2s`）、Mega Boss 由 S50/100 `93–94%` 與 S150 暴跌 `18.2% [6.5%]` 修正為全段平順 `36.8–42.4%`（S150 `39.4% [27.4%]`・`37.4s`）；ASPD 平順爬升 `1.19 → 1.80 → 2.18 → 2.33 → 2.45`。
    - `dps_focused`：`100% → 100%`（Lv.74、0 死）；前中期 Boss 擊殺更快（S30 `20.2s`、S50 `29.1s`、S80 `24.8s`），血線最差 `25.9–30.6%` 呈現高輸出高風險差異。
    - `drops_only_no_craft`：**`20% → 100%`**（5/5 全通關；平均死亡 `10.8 → 1.4`、退關 `10.0 → 1.2`、農怪耗時 `1014s → 58s`）。
- **交接備註**：
  - `getUpgradeCost` 於強化等級 `Lv.35` 以上採 `1.265^lv` 陡峭成長，在 S1–S150 主線內可完美將 `UpCap%` 控制在 `79%–87%`（且使 S150 `balanced_active` 與 `dps_focused` 強化等級略趨收斂）；但若未來深度開發 **`151+` 無盡輪迴**，請持續觀察高強化等級（如 `Lv.65+` 需百萬級、`Lv.72` 約 `12.2M` 金幣）之升級花費成長，視無盡金幣產出評估是否新增第 4 段緩和指數。
  - 之後凡調整戰鬥、英雄、裝備、鍛造或敵人公式，請先閱讀 `.agents/skills/rod-playtest-telemetry/SKILL.md` 執行改前／改後雙軌遙測對照。

---

## [v7.5] 2026-12-20 — 右上角「⋯」系統選單升級、回到目錄暫停與單手存檔備份／還原彈窗
- **改動重點**：
  - **右上角「⋯」系統選單與「回到目錄」**：桌機與手機右上角按鈕圖示統一為 `⋯`，選單置頂提供「🏠 回到目錄」、「💾 存檔備份／還原」與音效開關，並將原本跳關／天氣／+資源收折至預設閉合的「🔧 預覽與除錯工具 ▾」。點擊「🏠 回到目錄」（`returnToTitle`）會無損保留進度、收起抽屜、更新 `lastSavedAt` 並切換回 `TitleScreenOverlay` 暫停戰鬥模擬。
  - **單手友善 `SaveTransferModal` 存檔備份／還原彈窗**：新建獨立元件 `src/modules/save/SaveTransferModal.tsx` 掛載於 `App.tsx` 最外層，支援從遊戲內「⋯」選單與封面主目錄同步開啟；採上方「📋 複製存檔碼」（附成功回饋與可展開唯讀框降級備援）＋下方「還原存檔」（附 `📋 貼上` 快捷鈕、輸入時即時解碼預覽區域／關卡／等級／金幣與格式防呆提示）。開啟彈窗期間自動暫停戰鬥模擬並隱藏 3D 傷害浮字。
  - **聚焦「📜 冒險紀錄」分頁**：移除 `HomeSavePanel` 原有 Base64 存檔碼卡片，將抽屜標題由 `💾 存檔與紀錄` 更新為 `📜 冒險紀錄`，維持離線效率卡預設收合精簡列以保留最大完整戰鬥紀錄可視高度。
  - **存檔向下相容強化**：嚴格保留 `localStorage` 鍵名 `rod-idle-3d-save-v2` 與既有 Base64 編解碼相容性，新匯出選擇性附帶 `equippedSkillSlots` 與 `dismantleRarities`，舊版不含此兩欄的存檔碼仍可安全回退預設值還原。
- **影響模組**：`src/shared/{types.ts,ui/AppShellHud.tsx}`、`src/modules/save/{saveData.ts,saveSlice.ts,SaveTransferModal.tsx,SaveAndModals.tsx,TitleScreenOverlay.tsx,save.css,titleScreen.css,index.ts}`、`src/modules/world/{WorldTopHud.tsx,world.css}`、`src/modules/combat/combatSimulation.ts`、`src/modules/health/FloatingDamageNumbers.tsx`、`src/App.tsx`、`scripts/verify.mjs`、`docs/{HANDOFF,CHANGELOG}.md`
- **驗證結果**：`npm --prefix rod-idle-3d run build`（PASS，零 TS 錯誤）、`npm --prefix rod-idle-3d run verify`（PASS，0 循環依賴、全 CSS 載入、全檔案 `< 500 行`、V7.5 回到目錄／存檔彈窗暫停／新舊 Base64 往返斷言與 150 關雙重回歸全數通過）。
- **交接備註**：`showSaveModal` 為純介面執行期狀態，未寫入 `gameStore.ts` 的 `partialize`；`SaveTransferModal` 與 `TopBar` 僅透過 Zustand 動作解耦，避免 `modules/world` 與 `modules/save` 產生跨模組循環依賴。

---

## [v7.4] 2026-12-20 — 完整戰鬥紀錄手機視窗自適應、聊天室自動捲動與 6 大分類優化
- **改動重點**：
  - **手機版視窗自適應與預設收合卡片**：`HomeSavePanel` 上方「離線與背景掛機效率」與「存檔碼管理（Base64）」改為預設收合的精簡單行標題列（附關鍵摘要，點擊展開），讓下方「完整戰鬥紀錄」自動撐滿剩餘視窗高度、嚴格貼齊底部導覽列內獨立捲動不超出。
  - **聊天室模式與「自動捲動最新」勾選項**：完整戰鬥紀錄改為由舊到新（最新在最底）排列，標題列新增「自動捲動最新」勾選項（預設勾選）；有新紀錄或切換分類／展開卡片時自動捲至最底，手動往上滑看舊紀錄時自動暫停跟隨，滑回底部或重新勾選即恢復。
  - **6 大分類與「經驗值」涵蓋規則**：於 `src/shared/format.ts` 統一提供 `LOG_FILTER_OPTIONS`（所有、戰鬥、技能、掉寶、經驗值、系統）與 `matchesLogFilter`；切換「經驗值」時自動涵蓋升級通知、擊敗怪物獲得經驗與離線領取經驗，不額外洗版。
  - **200 筆上限與主畫面小紀錄框同步**：`pushLog` 保留上限由 60 筆提高至 200 筆；`CompactBattleLog` 同步補齊 6 大分類並與完整戰鬥紀錄維持各自獨立的篩選狀態。
  - **樣式模組拆檔**：將啟動封面樣式自 `save.css` 拆出至 `src/modules/save/titleScreen.css` 並於 `src/main.tsx` 匯入，維持所有單檔 `< 500 行`。
- **影響模組**：`src/shared/format.ts`、`src/modules/save/{SaveAndModals.tsx,save.css,titleScreen.css}`、`src/modules/combat/BattleLogAndDefeat.tsx`、`src/main.tsx`、`docs/{HANDOFF,CHANGELOG}.md`
- **驗證結果**：`npm --prefix rod-idle-3d run build`（PASS，零 TS 錯誤）、`npm --prefix rod-idle-3d run verify`（PASS，0 循環依賴、全 CSS 載入、所有檔案 `< 500 行` 與 150 關雙重回歸全數通過）。
- **交接備註**：`HomeSavePanel` 的 `homeLogFilter` 為面板區域狀態，與全域 store 的 `logFilter`（供 `CompactBattleLog` 使用）故意分離互不干擾；若未來新增獲得經驗的系統日誌，請確保訊息包含「經驗」字樣或直接使用 `'exp'` 分類即可自動命中 `matchesLogFilter`。

---

## [v7.3] 2026-12-18 — 試玩回饋全方位體驗優化（技能 +1/+5 長按、分解保護、過門換天氣、火山焦木與 3D/HUD 可讀性）
- **改動重點**：
  - **技能頁重構與長按連升**：移除「最多 3 招」與「槽位 1/2/3」贅字；升級鈕改為橫排雙格 `升級 +1` / `升級 +5` 並新增 `upgradeSkillBulk` 與穩重長按連升（400ms 首發 / 240ms 連點，`touch-action: none`）；剩餘技能點移至面板左下角顯示。
  - **一鍵分解高戰力保護**：`dismantleByRarities` 與離線自動分解皆嚴格保護「比目前身上同部位更強（或該部位尚未穿戴）」之裝備，即使該品質被勾選篩選也不會被分解。
  - **過傳送門才轉變天氣＋火山焦木火焰樹**：修正 `combatSimulation.ts` 同生態區過關提早換天氣問題，確保通過傳送門閃光後才切換天氣；`ForestProps` 於火山天氣下自動轉為焦黑炭化樹幹＋脈動火焰樹冠並隱藏野花。
  - **HUD 導覽防遮擋與製作回饋**：`主頁` 分頁更名 `紀錄`（標題 `💾 存檔與紀錄`）；`🏠 返回主畫面` 移至標題列右上角不再覆蓋內容；移除常駐下方中央升級橫幅改純紅點／數字徽章；開啟分頁／彈窗時自動隱藏 3D 傷害浮字；製作頁新增 3 秒成功橫幅（附「⚡ 立即穿戴」）並預載 9 張裝備圖示消除空白框。
  - **3D 戰鬥與天氣可讀性**：重劈斬刀光縮小半透明聚焦怪物身前、怪物受擊改短促輕微暖白高亮（`130ms / 0.42`）不洗白輪廓、傷害浮字收斂錨定頭頂、拉高雷雨亮度與柔化晴天太陽。
  - **離線 45% 效率與進度一致**：離線效率調降為線上 45%（維持 24h 上限）、`gameStore.ts` 持久化 `killsInStage` 不再重置 `2/5` 進度、領取後回滿血；同步將 3D 可讀性紅線寫入 `ART_BIBLE.md`。
- **影響模組**：`src/shared/{types.ts,ui/AppShellHud.tsx,styles/shell.css}`、`src/store/gameStore.ts`、`src/modules/skills/{SkillsPanel.tsx,skillsSlice.ts,skills.css,HeroSkillVfx.tsx}`、`src/modules/equipment/equipmentSlice.ts`、`src/modules/crafting/{CraftingPanel.tsx,craftingSlice.ts,crafting.css}`、`src/modules/health/FloatingDamageNumbers.tsx`、`src/modules/combat/combatSimulation.ts`、`src/modules/world/{FloatingIsland.tsx,BiomeProps3D.tsx,SunnyRainWeather3D.tsx}`、`src/modules/enemies/EnemyModel.tsx`、`src/modules/save/{saveData.ts,saveSlice.ts,SaveAndModals.tsx}`、`scripts/verify.mjs`、`docs/{ART_BIBLE,HANDOFF,CHANGELOG}.md`
- **驗證結果**：`npm --prefix rod-idle-3d run build`（PASS，零 TS 錯誤）、`npm --prefix rod-idle-3d run verify`（PASS，含 V7.3 技能連升、分解保護、過門天氣斷言與 150 關雙重回歸全數通過，並修復腳本結束後自動退出）。
- **交接備註**：`ART_BIBLE.md` 第 4 節已新增刀光不遮人、受擊不洗白、過門換天氣與火山焦木長期紅線；未來調整 VFX 或天氣光線前請先對照。

---

## [v7.2] 2026-12-18 — 離線與背景放置體驗大升級（純前端 24h 累計、切背景補算、自動分解掉寶與掛機效率卡）
- **改動重點**：
  - **全情境離線／背景補算（上限 24 小時）**：新增 `useOfflineLifecycle.ts` 掛載於 `App.tsx`，監聽 `visibilitychange` 與 `pagehide`；不論關閉瀏覽器重開、切換分頁或手機鎖屏返回，只要離開 ≥ 60 秒即觸發結算，最高累計 **24 小時（86,400 秒）**。
  - **對齊現行數值＋依角色戰力動態估算**：重寫 `saveData.ts` 離線公式，廢除舊版脫鉤的 `1.095` 金幣指數，改直接以 `createEnemyForStage(farmStage, 0)` 與 `computeHeroStats()` 估算真實擊殺節奏（約線上 **75%** 效率）；若停留在每 10 關 Boss 戰自動退回 `stage - 1` 安全農怪，不自動打王跳關。
  - **離線掉寶＋連動一鍵分解與背包保護**：依估算擊殺數執行小怪 18% 掉寶骰子，命中玩家 `dismantleRarities` 者直接自動分解為額外金幣與素材；剩餘候選裝備依 `powerScore` 排序，最多保留 `min(12, 40 - inventory.length)` 件進背包，溢出者同樣全數自動分解不浪費。
  - **修正領取流程＋標題頁與主頁 UI 升級**：`rehydrateGameState` 與 `checkOfflineProgress` 不再提前偷跑入帳，改為點擊「✨ 領取全部獎勵」（`claimOfflineSummary`）才正式發放金幣／經驗／升級／素材／裝備並播放音效與寫入日誌（未領取前重整不遺失）；標題頁新增待領取離線提示條，主頁分頁頂部新增「🌙 離線與背景掛機效率」卡片。
- **影響模組**：`src/shared/types.ts`、`src/modules/save/{saveData.ts,saveSlice.ts,useOfflineLifecycle.ts,SaveAndModals.tsx,TitleScreenOverlay.tsx,save.css,index.ts}`、`src/App.tsx`、`scripts/verify.mjs`、`docs/{HANDOFF,CHANGELOG}.md`
- **驗證結果**：`npm --prefix rod-idle-3d run build`（PASS，零 TS 錯誤）、`npm --prefix rod-idle-3d run verify`（PASS，含 0 循環依賴、單檔 `< 500` 行、5 項 V7.2 離線系統自動化斷言與 150 關雙重數值回歸全數通過）。
- **交接備註**：`offlineSummary` 不寫入 `localStorage` 持久化，且在未點擊領取前保留原 `lastSavedAt`，確保重整安全；任何新增掛機加成（如裝備或夥伴）只需在 `saveData.ts` 的 `estimateSecondsPerKill` 同步反映即可同時影響主頁效率卡片與離線結算。

---

## [v7.1] 2026-12-18 — 全面重製 15 隻可動關節 Low-Poly 怪物、修復 R3F 換怪殘留 Bug、新增 `?inspect=1` 檢視列與怪物建模 Skill
- **改動重點**：
  - **根治 R3F 換怪殘留污染（缺腳／綠腳／歪斜 Bug）**：於 `EnemyModel.tsx` 為 `<EnemySilhouette key={enemyId} />` 加上強制 `key` 隔離，徹底杜絕換怪時 React 復用 `<mesh>` 導致史萊姆核心發綠光殘留到哥布林／蒼狼右腳、透明縮放殘留左腳、尖耳旋轉污染蒼狼身體等跨怪屬性污染；並將此防線寫入 `scripts/verify.mjs` 自動檢查。
  - **六大體型零分配可動骨架（`enemyRig.ts`）**：建立 `slime / biped / quadruped / crawler / floating / winged_colossus` 六種骨架驅動與 `rig_*` 語意關節掃描，於 `useLayoutEffect` 單次綁定、在 `useFrame` 零分配驅動四肢步態、揮臂揮武、雙翼拍動、長尾擺動、下顎咬合／咆哮與核心脈動；並依體型分級校準突進距離，避免大型 Boss 普攻穿模主角。
  - **全面重製 15 隻怪物並依生態區拆檔**：移除舊 `NormalEnemyMeshes.tsx` 與 `BossEnemyMeshes.tsx`，重製拆為 `ForestEnemyMeshes.tsx`、`DesertEnemyMeshes.tsx`、`IcefieldEnemyMeshes.tsx`（單檔皆 `< 500 行`）。補齊沙蠍 6 隻腳、斯芬克斯與冰晶巨龍四足爪子、哥布林／凍骨騎士／法老／冰霜巨人雙臂與手持武器、全體貼齊 `y = 0`、生態區地板高對比腳部配色、雙眼五官與 Mega Boss 防上方血條遮擋框線優化。
  - **開發模式 `?inspect=1` 怪物檢視列**：新增 `DevMonsterInspector.tsx`（僅於 `import.meta.env.DEV` 載入，正式打包零殘留、不影響持久化存檔），支援一鍵切換 15 隻怪物、4 種天氣與觸發待機／蓄力／普攻／技能／受擊。
  - **建立純怪物專用 Agent Skill**：新增 `.agents/skills/lowpoly-monster-forge/SKILL.md` 並登錄至 `AGENTS.md` 與 `HANDOFF.md`，同步更新 `ART_BIBLE.md` 分級幾何體上限（小怪 `8–18`／Major Boss `14–22`／Mega Boss `18–26`）。
- **影響模組**：`.agents/skills/lowpoly-monster-forge/SKILL.md`、`AGENTS.md`、`src/modules/enemies/*`、`src/modules/combat/BattleScene.tsx`、`src/App.tsx`、`src/vite-env.d.ts`、`scripts/verify.mjs`、`docs/{ART_BIBLE,HANDOFF,CHANGELOG}.md`
- **驗證結果**：實機瀏覽器開荒試玩（翠綠森林 #1–#3 連續自然換怪零殘留、零 Console 錯誤）＋ `?inspect=1` 全 15 隻怪物逐隻截圖複檢全數 PASS（實測抓出並修補太古樹王雙臂、斯芬克斯與冰晶巨龍雙翼巢狀連接、巨龍姿態框線與雙眼位置、雪地幼獸肩縫、寒霜精靈眼眶對比、火山天氣辨識度）；`npm run build` 與 `npm run verify` 全數 PASS。
- **交接備註**：未來新增或調整任何怪物／Boss 3D 模型前，請必讀 `.agents/skills/lowpoly-monster-forge/SKILL.md`，並使用 `http://localhost:5173/?inspect=1` 完成瀏覽器截圖驗收。

---

## [v7.0] 2026-12-18 — V7 乘區協同數值重構、角色等級雙重牽制、相對抗衡減傷與動態無盡製作
- **改動重點**：
  - **乘區協同體質架構**：將角色等級（`1.052^(Lv-1)`）與金幣強化（`1.056^(Lv-1)`）構成基礎體質，搭配裝備「固定值（`1.041^(Stage-1)`）＋百分比詞條（`atkPct` / `hpPct` / `defPct`）」互相放大，徹底根治後期裝備佔 99%、等級與強化貶值到 0% 的單核化失衡（第 150 關基礎＋強化佔比提升至 `58%`）。
  - **金幣能力值 1:1 角色等級牽制**：`getUpgradeMaxLevel(key, heroLevel)` 鎖定 5 項能力強化上限等於角色等級（攻速 30／暴擊 49 硬上限維持）；同步校準金幣花費（`18 × 1.108^lv + 10×lv`）並於 `HeroPanel` 顯示 `Lv.X / 上限` 與 `需升級解鎖`，杜絕離線金幣跳級秒王。
  - **技能等級 `1 + floor(角色等級 / 2)` 牽制**：`getSkillMaxLevel(heroLevel)` 限制單一技能最高等級，杜絕全點灌《戰吼》輾壓所有配點；`SkillsPanel` 顯示 `Lv.X / 上限`，`AppShellHud` 同步修正紅點邏輯（達上限時不誤亮）。
  - **相對抗衡百分比減傷**：`healthMath.ts` 由線性減法改為 `rawAtk × rawAtk / (rawAtk + def × 1.15)`，根治後期「扣 1 滴血不死身 vs 一刀秒殺」二元化。
  - **裝備雙詞條與舊存檔無痛相容**：`EquipmentItem` 新增 `atkPct / hpPct / defPct`，`normalizeItem()` 對舊存檔自動補算百分比並重算 `powerScore`；`EquipmentCompareBar`（紅優綠劣）與 `EquippedDetailModal` 同步顯示 `%` 詞條。
  - **RO 漸進節奏、動態製作與 151+ 無盡壓力**：重校怪物血攻曲線，1–150 關全段精準貼合 RO TTK（第 10 關 `18.4s`、第 50 關 `25.6s`、第 75 關 `9.9s`、第 100 關 `37.5s`、第 125 關 `13.0s`、第 150 關 `40.1s`）；151+ 無盡輪迴加入漸增壓力，`craftingData` 改為依有效關卡動態計價並讓永凍冰原配方於無盡模式持續延伸。
- **影響模組**：`shared/{types,format,ui/AppShellHud}`、`modules/{health,hero,skills,equipment,enemies,crafting}`、`scripts/verify.mjs`、`docs/{BALANCE,HANDOFF,CHANGELOG}`
- **驗證結果**：`npm run build` 零錯誤 PASS；`npm run verify` 全數 21 項檢查 PASS（含 0 循環依賴、單檔 `< 500 行`、等級與技能上限鎖定、舊裝備相容、1M 規模減傷比例、無盡製作動態定價、無強化第 10 關陣亡、積極玩家 Lv.74 通關 150 關且終極王 `40.1s` / 承傷 `55,206` / 體質佔比 `58%`）。
- **交接備註**：`rod-idle-3d-save-v2` 維持完全向下相容；舊存檔中已超過新上限的強化或技能等級不會被沒收，僅鎖定不可繼續強化直到角色等級追上。

---

## [v6.0.1] 2026-12-18 — 建立 AI 協作術語表（GLOSSARY）、數值平衡基準（BALANCE）與 `npm run verify` 自動化驗證
- **改動重點**：
  - 新增 `docs/GLOSSARY.md`：明文化專案專屬術語（UI 區塊、戰鬥狀態）與 7 項不可推翻的玩家體驗紅線（紅優綠劣、即時一鍵分解、普通暴擊免晃動、技能等級靠名稱右側、冷卻灰階留清晰字、右下角返回鈕、裝備頁更名）。
  - 新增 `docs/BALANCE.md`：完整彙整 `1.04` 攻速、RO 四段經驗曲線、屬性強化與 `MAX` 上限、150 關雙重模擬紅線及新技能設計比例原則。
  - 新增 `scripts/verify.mjs` 與 `npm run verify`：一鍵自動檢查 `0` 循環依賴、全 CSS 引入完整性、單檔 `< 500 行`、核心 Store 規則與 150 關雙重數值回歸模擬。
  - 同步更新 `docs/HANDOFF.md`、`docs/ART_BIBLE.md`（修正普通暴擊不晃動與補上天氣連動地板規範）與 `AGENTS.md` 索引。
- **影響模組**：`docs/`、`scripts/verify.mjs`、`package.json`、`AGENTS.md`
- **驗證結果**：`npm run verify` 全數 PASS、`npm run build` 零錯誤 PASS。
- **交接備註**：之後任何改版交付前請一併執行 `npm run verify` 與 `npm run build`。

---

## [v6.0] 2026-12-18 — 封面主目錄、每 10 級漸進解鎖與 3 格拖曳技能、裝備雙欄紅優綠劣比較、戰鬥演出與天氣連動地板
- **改動重點**：
  - **啟動封面與主目錄**：新增 `TitleScreenOverlay`，每次開啟暫停 3D 戰鬥並展示主選單，提供「繼續冒險／開始遊戲」與「重新開始遊戲（二次確認清除存檔）」。
  - **漸進技能解鎖與固定 3 格配置欄**：改為 `Lv.1` 純普攻起手，`Lv.2` 重劈斬 → `Lv.11` 旋風斬 → `Lv.21` 戰吼（每 +10 級擴充）；技能頁頂部新增 3 格配置欄支援拖曳與點擊配置／互換／卸下；技能等級移至名稱右側；冷卻中按鈕套用灰階濾鏡且保持技能名與倒數清晰。
  - **裝備與製作介面重構**：「裝備欄」更名「裝備」；新增 `EquipmentCompareBar` 展開左已裝備／右選中裝備全屬性雙欄比較（**紅優綠劣**）；「一鍵裝備／一鍵分解＋⚙ 品質設定」移至左下方，一鍵分解改為點擊即分解（預設僅勾選普通，設定視窗附即時分解警語）；製作頁配方預期戰力高於現有裝備時於圖示顯示 `▲ 提升` 角標。
  - **戰鬥演出與防疲勞**：全主動技能施放於主角頭頂彈出喊招浮字；戰吼新增 `0.65s` 完整舉劍仰天動作硬直（暫停主角普攻與其他技能，敵人照常）；旋風斬拉長至 `1.0s` 慢速迴旋並透過 `pendingSkillHits` 依旋轉節奏依序跳出 3 段傷害；普通暴擊完全關閉鏡頭晃動（僅技能與 Boss 大招觸發且具 600ms 節流）。
  - **戰敗選地圖與全域返回**：戰敗畫面新增「🗺️ 選擇地圖」可於已解鎖生態區與關卡中挑選安全農怪點；所有非戰鬥功能分頁右下角固定「🏠 返回主畫面」按鈕。
  - **天氣連動浮空島地板與數值校準**：`FloatingIsland` 依 4 種天氣動態切換地表（晴朗原地表／雷雨濕潤反光＋水窪／暴雪積雪霜蓋／火山暗色玄武岩＋脈動熔岩邊緣與裂縫）；基礎攻速改為 `1.04 次/秒`（RO 單手劍士手感）、戰吼每級成長上調至 `+4.5%`、等級基礎成長微升至 `1.018^(Lv-1)`、暴擊／攻速達上限鎖定 `MAX`。
- **影響模組**：`shared/`、`store/gameStore.ts`、`App.tsx`、`save`、`skills`、`equipment`、`crafting`、`combat`、`hero`、`health`、`world`
- **驗證結果**：`npm run build`（`tsc -b && vite build`）零錯誤 PASS；循環依賴 `0` 條、CSS 漏載 `0` 件；19 項 V6 Store 功能測試全數 PASS；150 關雙重模擬 PASS（無強化第 7 關陣亡 vs 積極玩家 Lv.74 通關 150 關）。
- **交接備註**：`rod-idle-3d-save-v2` 新增持久化欄位 `equippedSkillSlots` 與 `dismantleRarities`，皆已於 `rehydrateGameState` 與 `importSaveCode` 向下相容補齊預設值。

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
