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

## V8.1 Phase 2（2026-12-31）— 裝備 6 大章節特殊詞條、每 50 關終極王結界硬門檻與防誤拆／破盾引導
- **改動重點**：
  - **型別與純詞條邏輯模組（0 循環依賴）**：
    - `shared/types.ts` 新增 `EquipAffixId`（6 大章節詞條聯集）、`EquipmentItem.specialAffix?: EquipAffixId`、`PendingEnemyHit.tier?: EnemyTier` 與 `EquipmentSlice.equipAffixItem`。
    - 新增 `modules/equipment/equipmentAffixes.ts`（純資料與純函式，僅依賴 `shared/types` 與 `world/worldData`），定義 6 大章節詞條（`forest_blight` 🌿 枯萎印記 / S50 古木結界 / 敵再生 `-15%`；`desert_pierce` ☀️ 破砂貫穿 / S100 砂金結界 / 無視岩甲 `15%`；`ice_hearth` ❄️ 暖焰護心 / S150 極寒結界 / 負面持續 `-20%`；`volcano_ward` 🔥 鎮火鐵壁 / S200 獄火結界 / 敵技傷 `-8%`；`ruins_null` ✨ 破咒星印 / S250 星界結界 / 荊棘反震 `-25%`；`sanctum_breaker` 👑 弒神銘文 / S300 創世結界 / 狂暴增攻 `-25%`）、結界常數（`MEGA_SEAL_DMG_TAKEN_MULT = 0.25`、`MEGA_SEAL_ENEMY_ATK_MULT = 1.5`）及無盡輪迴 S350+ 映射、唯一生效集合 `getActiveAffixes` 與防誤拆保護集合 `getProtectedAffixUids`。
  - **裝備生成、舊存檔遷移、防誤拆與自動穿戴保護**：
    - `equipmentData.ts`：`createEquipmentItem` 與 `normalizeItem` 為紫／金裝 100% 寫入所屬章節 `specialAffix`（白／藍裝無詞條，舊存檔紫／金裝載入／匯入自動補齊）；`getDismantleBatch` 跳過 `getProtectedAffixUids`；補上 Phase 1 審查建議（`getStageDropRates` 對 `NaN`/非有限值輸入加 `Number.isFinite` 防護）。
    - `bag.ts`、`saveData.ts`、`equipmentSlice.ts`、`defeatReport.ts` 與 `AppShellHud.tsx`：`findWeakest` 與 `dismantleAllLower` 全面保護 `getProtectedAffixUids`；`computeOfflineSummary` 離線自動分解與 12 件截斷優先保留未穿戴當章詞條最強 1 件；`resolveIncomingLoot` 與 `autoEquipBest`／戰敗建議／Dock 紅點共用純函式 `canAutoEquipCandidate` 與 `planAutoEquipBest`，一律保護身上唯一當章破盾裝並能正確升級同部位更強同詞條裝，且被換下之更強詞條裝不誤拆；`equipAffixItem(affixId)` 存活維持血量比例、倒地絕不復活。
  - **單一公式來源全鏈路戰鬥串接（含 `balanceSim.mjs`）**：
    - `enemyTraits.ts` 擴充 `computeHitOnEnemy`（`desert_pierce`＋`sealActive`）、`computeEnemyRegenHp`（`forest_blight`）、`computeEnemyHitDamage`（`sealActive`＋`volcano_ward`）、`computeThornsRecoil`（`ruins_null`）、`getBerserkFactor`（`sanctum_breaker`）。
    - `combatDebuffs.ts` 擴充 `applyHeroDebuffs` / `inflictHeroDebuffs` 支援 `debuffDurationMult`（`ice_hearth` 為 `0.8`）。
    - `combatPack.ts`、`combatEnemyTurn.ts`、`combatPendingHits.ts`、`combatSimulation.ts`、`skillCast.ts`、`craftingSlice.ts` 與 `scripts/balanceSim.mjs` 全數串接。
  - **UI 呈現與一鍵破盾引導**：
    - `EnemyHpHud.tsx`（＋ `enemyTrait.css`）於終極王血條細節列顯示 `🔒 {結界名}（需 {詞條}）` / `🔓 {結界名}已破除`。
    - `NextBossCard.tsx`（＋ `heroBuilds.css`）針對每 50 關終極王顯示已穿戴／背包已有＋`⚡ 一鍵穿戴破盾裝`／尚未取得＋`⚒️ 前往製作`。
    - `defeatReport.ts` & `DefeatReportView.tsx` 敗於未破盾終極王時，第 1 順位插入破盾建議（`equip_affix` 一鍵穿戴或 `open_craft` 前往製作）。
    - `EquipmentCompareBar.tsx`、`EquipmentModals.tsx`、`EquipmentPanel.tsx`、`CraftingPanel.tsx` 與新樣式檔 `equipmentAffixes.css`（已於 `main.tsx` 匯入）完整顯示特殊詞條圖示、破盾對象與平時效果；單件分解唯一保護詞條裝走兩段確認 `確認？含詞條`。
  - **自動化驗證擴充**：
    - 新增 `scripts/verifyPhase2Affixes.mjs` 並掛入 `scripts/verify.mjs`，實證 6 隻終極王（S50/100/150/200/250/300）未破盾皆戰敗、穿 1 件對應詞條即破盾通關；6 條平時效果各自精準且穿 2 件不疊加；防誤拆、滿包保護、`autoEquipStronger`、`equipAffixItem`、舊存檔遷移、戰敗報告第 1 順位與 `getStageDropRates` 確定性邊界／`NaN` 防護全數通過。
- **影響模組**：`shared/{types.ts,ui/AppShellHud.tsx}`、`modules/equipment/{equipmentAffixes.ts,equipmentAffixes.css,equipmentData.ts,bag.ts,equipmentSlice.ts,index.ts,EquipmentCompareBar.tsx,EquipmentModals.tsx,EquipmentPanel.tsx}`、`modules/save/saveData.ts`、`modules/enemies/enemyTraits.ts`、`modules/combat/{combatDebuffs.ts,combatPack.ts,combatEnemyTurn.ts,combatPendingHits.ts,combatSimulation.ts,defeatReport.ts,DefeatReportView.tsx}`、`modules/skills/skillCast.ts`、`modules/health/{EnemyHpHud.tsx,enemyTrait.css}`、`modules/hero/{NextBossCard.tsx,heroBuilds.css}`、`modules/crafting/{CraftingPanel.tsx,craftingSlice.ts}`、`main.tsx`、`scripts/{balanceSim.mjs,verify.mjs,verifyPhase2Affixes.mjs,verifyV719Sets.mjs}`、`docs/{HANDOFF.md,BALANCE.md,GLOSSARY.md,CHANGELOG.md}`。
- **驗證結果**：
  - `npm --prefix rod-idle-3d run build`：PASS（`tsc -b && vite build` 零錯誤）。
  - `npm --prefix rod-idle-3d run verify`：ALL PASSED（0 循環依賴、0 缺漏 CSS、0 檔超 500 行；1–300 關五流派回歸：無強化 S7 陣亡、只點攻擊 S20 首敗且 96 Boss 敗／115.2 分、平均配點 44 Boss 敗／0 非 Boss 敗／61.2 分／Lv.140、兩套配點 13 Boss 敗／22.4 分／Lv.140；6 隻終極王未破盾 vs 破盾對照與所有 Phase 2 驗證全過）。
- **交接備註**：
  - 全部實作與自動化驗證已完成，尚未執行 `git commit` / `git push`，待審查者複核與使用者實機測試同意後再推送。

---

## V8.1 Phase 1（2026-12-30）— 裝備分段掉率、數值佔比壓低（15%–25%）與 1–300 關平衡校準
- **改動重點**：
  - **關卡分段掉率單一來源（線上戰鬥＋離線掛機＋精英 `1.5×` 全同步）**：
    - `equipmentData.ts` 新增 `ELITE_DROP_RATE_MULT = 1.5`、`getStageDropRates`、`rollDropRarityForStage`、`rollNormalDropRarityForStage`，並擴充 `rollEquipmentDrop(stage, tier, isElite = false)`：
      - 一般小怪：`S1–30` 白 `10%`／藍 `2%`（0% 紫金，合計 `12%`）；`S31–60` `8% / 4% / 0.5% / 0%`；`S61–100` `5% / 5% / 1.5% / 0.15%`；`S101–150` `3% / 5% / 2.5% / 0.4%`；`S151+` `1% / 4% / 3.5% / 0.8%`。
      - 精英怪：同區間各品質掉率 `×1.5`、絕不越級。
      - 大 Boss（合計 `85%`）：`S10–30` `25/60/0/0%`、`S40–60` `5/55/25/0%`、`S70–100` `0/35/45/5%`、`S110–150` `0/18/55/12%`、`S160+` `0/5/55/25%`。
      - 終極 Boss（合計 `100%`）：`S50` `90/10%`、`S100` `75/25%`、`S150+` `55/45%`。
    - `combatPack.ts` 傳入 `e.isElite`；`saveData.ts` 移除本地硬編碼 `NORMAL_DROP_CHANCE = 0.18` 與 `rollNormalDropRarity()`，改共用 `rollNormalDropRarityForStage(farmStage)`。
  - **裝備基礎數值壓低至總戰力 `15%–25%`（本體佔 `75%–85%` 絕對主導）**：
    - `RARITY_META.mult` 調整為 `1.0 / 1.20 / 1.50 / 1.90`；`RARITY_PCT_BASE` 調整為 `0.03 / 0.06 / 0.10 / 0.15`；`stageFactor` 軟封頂 `min(1.15, 0.25 + ln(1 + stage/24) × 0.42)`；`EQUIP_STAGE_SCALE_BASE` 由 `1.0372` 調整為 `1.033`，固定值基礎係數對齊調整（`weapon 8.4`、`armor 58 / 3.8`、`accessory 4.2 / 29`）。
    - `normalizeItem` 維持載入／匯入自動重算，確保既有存檔無損平滑遷移。
  - **中後期敵人與 Boss 血攻平滑校準（`heroData.ts` 100% 不動、S1–S150 一般怪 100% 不動）**：
    - `enemyData.ts` 對 `stage > 150` 新增 `lateCampaignHp` 與下修 `lateCampaignAtk`；`enemyTraits.ts` 校準 `BOSS_ATK_MULT_BY_STAGE`、`BOSS_HP_MULT_BY_STAGE` 與無盡端預設倍率。
    - 1–300 關五流派回歸全數通過：無強化 `S7` 陣亡、只點攻擊 `S20` 首敗（重試 100 Boss 敗／120.2 分）、平均配點 `49` Boss 敗／`0` 非 Boss 敗／`66.8` 分／`Lv.141`（S31–290 平均 MinHP `68.6%`；S150/S300 本體佔比 `79/84/79%` 與 `77/88/80%`）、兩套配點 `13` Boss 敗／`22.4` 分（少 `73.5%` Boss 敗）。
  - **自動化驗證擴充**：
    - `scripts/verify.mjs` 新增分段掉率大樣本統計測試（S1–30 0% 紫金、S31–60 0% 金、精英 1.5×、終極王 90/10・75/25・55/45、離線 24h S20 合規）與 S150／S300 本體佔比 `>= 72%` 斷言；同步更新 `verifyV721.mjs` 之 S51–150 波次雜湊（反映 S60–S150 Boss 倍率校準；S1–10 與 `verifyV723Numbers.mjs` S11–150 一般怪零變動）。
- **影響模組**：`modules/equipment/equipmentData.ts`、`modules/combat/combatPack.ts`、`modules/save/saveData.ts`、`modules/enemies/{enemyData.ts,enemyTraits.ts}`、`scripts/{verify.mjs,verifyV721.mjs}`、`docs/{HANDOFF.md,BALANCE.md,CHANGELOG.md}`。
- **驗證結果**：
  - `npm --prefix rod-idle-3d run build`：PASS（`tsc -b && vite build` 零錯誤）。
  - `npm --prefix rod-idle-3d run verify`：ALL PASSED（0 循環依賴、0 缺漏 CSS、0 檔超 500 行、全 300 關五流派回歸＋分段掉率與本體佔比＋V7.17～V8.0-P3 全數通過）。
- **交接備註**：
  - **Phase 2 裝備特殊詞條預留**：下一版將在本版 `15%–25%` 裝備基底上，於 `EquipmentItem` 新增可選欄位 `specialAffix?: { id: EquipAffixId; value: number }`，讓紫／金裝攜帶對策詞條破關。

---

## 試作・未上線（2026-12-29）— 「3D／HD-2D」畫面風格切換
- **狀態**：只在分支 `feat/hd2d-style-trial`，供使用者比較兩種風格後決定去留。沒有改動數值、戰鬥邏輯與存檔格式。
- **改動重點**：
  - 「⋯」選單新增「🎨 畫面風格」，即時切換、不中斷戰鬥；選擇存在 `rod-idle-3d-render-style`，網址 `?style=` 可指定。預設 3D。
  - HD-2D：角色由現有 3D 模型即時算成像素圖（每秒 12 格、深色外框、減色），以平面立在 3D 場景；逐像素寫入原本的深度，所以腳、地面圈與刀光的前後關係正確。地表有像素紋理，另有草叢、雲海、景深、光暈、暗角與較低較側面的長鏡頭。
  - 腳下光環、預警圈、目標圈移進共用的 `shared/GroundMarks.tsx`；3D 模式的結構不變。
  - 審查後修正：HD-2D 的傷害數字與提示字改為與 3D 相同大小（原本手機直式縮到約一半）；直式鏡頭較近、較正面，中右兩隻怪的重疊由約三分之一降到約兩成；刀光等半透明特效不再被景深糊掉；下載失敗的提示改為請玩家重新整理。
- **影響模組**：新增 `modules/hd2d/`、`shared/{renderStyle.ts,GroundMarks.tsx}`、`combat/{useHd2dModule.ts,cameraViews.ts}`、`world/{RenderStyleRow.tsx,renderStyle.css}`；修改 `BattleScene.tsx`、`ImpactVfx3D.tsx`、`FloatingDamageNumbers.tsx`、`HeroModel.tsx`、`EnemyModel.tsx`、`WorldTopHud.tsx`、`main.tsx`。
- **驗證結果**：`build`、`verify` PASS。隔離測試頁（不在 repo）：3D 畫面與改版前逐像素相同（切去 HD-2D 再切回也相同）；反覆切換 16 次貼圖與著色器數量不增加；54 隻怪物與主角全部招式都沒有超出畫框；無 WebGL／shader 錯誤。**畫面美觀與手機實機效能尚未驗證**，由使用者測試。
- **交接備註**：注意事項寫在 `HANDOFF.md` §4「畫面風格切換」。若決定不採用 HD-2D，放棄分支 `feat/hd2d-style-trial` 即可，不必逐檔還原。

---

## V8.0 Phase 3（2026-12-27）— 中後期重劍主動技擴充（「7 選 3」）＋ Lv.50 技能專精二選一
- **改動重點**：
  - **新增 2 招中後期重劍主動技（維持 3 格主動技能欄「7 選 3」）**：
    - **`Lv.45` 《震地柄擊》（`pommel_tremor`）**：冷卻 `10s`，基準倍率 `1.8`（每等 `+0.14`），`0.22s` 延遲砸地對全場存活敵人造成範圍衝擊，擊退敵方攻速進度條（普通 `35%`／Boss `25%`，下限 `0`）並施加 `5s` `25%` 緩速（不疊加只刷新，`combatEnemyTurn.ts` 乘以 `1 - slowRatio`）；於 `EnemyHpHud.tsx` 血條內同層級顯示 `緩速 X.Xs`（與 `裂甲` 並排不撐高卡片）。
    - **`Lv.60` 《蓄力處決斬》（`execution_cleave`）**：冷卻 `8s`，基準倍率 `3.2`（每等 `+0.24`），`0.24s` 延遲落刃優先鎖定存活 Boss（沿用 `getBossPriorityTarget`），目標血量 `<= 50%` 時額外觸發 `1.65×` 處決增傷（飄字顯示 `⚡ 處決！`、戰鬥紀錄標註 `⚡ 處決命中`）。
    - 更新 `combatAutoCast.ts` 之 `AUTO_CAST_ORDER` 納入兩招新技，並更新 `TRAIT_SKILLS`（`berserk` 推薦 `pommel_tremor / iron_bulwark / war_cry`、`thorns` 推薦 `iron_bulwark / execution_cleave / sunder_thrust`）與 `NextBossCard.tsx` 對策說明。
  - **Lv.50 技能專精二選一（綁定 `skillSets.{mob,boss}.variants`）**：
    - `skillTypes.ts` 新增 `SkillVariantChoice`、`SkillVariants` 與 `SkillSet.variants`；新增純資料模組 `src/modules/skills/skillMasteries.ts`（`MASTERY_UNLOCK_LEVEL = 50` 與全 7 招 A/B 分支參數，所有 `'a'` 分支與既有 V8.0-P2 行為 100% 一致，確保 S1–300 既有平衡與所有舊測試零變動）。
    - `skillsSlice.ts` 新增 `setSkillVariant`（需 `heroLevel >= 50`，免費切換且不重置冷卻，小怪／Boss 兩套獨立保存）；`SkillCard.tsx` ＋ `skillMastery.css` 呈現未滿 50 級鎖定提示與滿 50 級 A/B 膠囊切換列。
    - 完整串接全部 7 招 B 分支戰鬥計算：`heavy_cleave` B 單體 `+22%` 無濺射、`whirlwind` B 單體 3 段每段 `+18%`、`war_cry` B `11s` ＋ `0.85×` 增攻、`iron_bulwark` B 減傷 `-10%` ＋ 施放立即回血 `12%`、`sunder_thrust` B `4s` 裂甲 ＋ 傷害 `+25%`、`pommel_tremor` B 退條 `20%/15%` ＋ `7s` `32%` 緩速、`execution_cleave` B `<=55%` 觸發 `1.45×` 處決 ＋ 施放回血 `8%`。
  - **Style 10 技能圖示、3D VFX、主角動作與音效**：
    - 依 `arcane-rune-icon-forge` 透過 `icon:render` 產出 `public/icons/skills/pommel_tremor.jpg`（`32.1 KB`）與 `execution_cleave.jpg`（`30.2 KB`），皆為 `512×512`、無文字、無外框、`./icons/skills/...` 相對路徑。
    - 新增 `src/modules/skills/LateSkillVfx.tsx`（`PommelTremorVfx` 琥珀金＋紫晶雙震波與 6 塊浮石，透明度 `<= 0.60`；`ExecutionCleaveVfx` 緋紅金白垂直巨斬與十字星芒，透明度 `<= 0.62`；零 `new THREE.*`／`setState` 在 `useFrame`），掛入 `ImpactVfx3D.tsx`、`combatVfxQueue.ts` 與 `DevMonsterInspector.tsx`。
    - `heroCombatPose.ts` 新增 `applyPommelTremorPose` 與 `applyExecutionCleavePose`；`audio/skillSfx.ts` ＋ `audio/index.ts` 新增並註冊 `skill_tremor` 與 `skill_execution` 分層音效。
  - **舊存檔向下相容與自動化驗證**：
    - `skillSets.ts`（`normalizeSkills`）自動替不含新 2 招或 `variants` 的舊存檔與 Base64 存檔碼補齊預設等級 `1` 與預設專精 `'a'`。
    - 新增 `scripts/verifyV80P3.mjs` 掛入 `scripts/verify.mjs`，驗證兩招新技、全部 7 招 A/B 專精、圖示／VFX／Pose／SFX、舊 5 技存檔遷移、HUD `緩速` 標籤與 `SkillCard` 專精 UI。
- **影響模組**：`shared/`、`modules/skills/`、`modules/combat/`、`modules/hero/`、`modules/health/`、`modules/audio/`、`modules/enemies/`、`modules/save/`、`main.tsx`、`public/icons/skills/`、`scripts/`、`docs/`。
- **驗證結果**：
  - `npx --prefix rod-idle-3d tsc --noEmit`：PASS（0 錯誤）。
  - `npm --prefix rod-idle-3d run build`：PASS（`tsc -b && vite build` 零錯誤）。
  - `npm --prefix rod-idle-3d run verify`：ALL PASSED（0 循環依賴、0 缺漏 CSS、0 檔超 500 行、全 300 關五流派回歸＋V7.17～V7.24＋Chapter SOP＋V8.0-P3 全部通過）。
- **交接備註**：
  - 所有實作與自檢已完成，未執行 `git commit` / `git push`，待審查者複核與使用者實機測試同意後再推送。

---

## V8.0 Phase 2（2026-12-27）— 主線擴充至 300 關（6 章、54 魔物、18 Boss）、2 大新特性、9 張鍛造圖示與舊無盡存檔無損遷移
- **改動重點**：
  - **安全拆檔（零超 500 行、零循環依賴）**：
    - `combatSimulation.ts`（494 → 364 行）：高倍速子步進改為單層 `for` 迴圈，拆出 `src/modules/combat/combatStageAdvance.ts`（195 行）。
    - `enemyTemplates.ts`（311 → 8 行）：拆分為 `earlyEnemyTemplates.ts`（Ch.1–3, 311 行）＋ `lateEnemyTemplates.ts`（Ch.4–6, 310 行）。
    - `SunnyRainWeather3D.tsx`（350 → 279 行）：抽出 `src/modules/world/skyMatrix.ts`（122 行，6 生態區 × 4 天氣 = 24 組光影，全雨天維持 `dirIntensity >= 1.46` / `hemiIntensity >= 1.16`）。
    - 新增 `src/modules/world/LateBiomeProps3D.tsx`（241 行：`VolcanoProps`、`RuinsProps`、`SanctumProps`）與 `src/modules/enemies/meshPrimitives.tsx`（83 行）；`audio/index.ts` 將 `volcano/ruins/sanctum` 對應至既有 `AudioBiome` 不碰白名單 `worldUiSfx.ts`。
  - **三大新章節（`CAMPAIGN_MAX_STAGE = 300`）與 9 張傳說裝備圖示**：
    - 新增第 4 章 **`volcano`（熔岩黑曜火山，151–200）**、第 5 章 **`ruins`（幽光星隕古遺跡，201–250）**、第 6 章 **`sanctum`（雲巔星穹聖殿，251–300）** 三座浮空島主題、外圈裝飾與天氣輪替；DEV 跳關清單擴充至 `#1..#300`。
    - `craftingData.ts` 新增 9 件傳說配方（`minStage` `155/155/175`、`205/205/225`、`255/255/275`），並透過 `icon:render` 產出 9 張 512×512 `< 35 KB` `.jpg` 圖示至 `public/icons/{volcano,ruins,sanctum}_{weapon,armor,accessory}.jpg`。
  - **27 隻新 Low-Poly 3D 魔物（全 54 隻完整落實 9 點必補清單）**：
    - 新增 `VolcanoEnemyMeshes.tsx`（269 行）、`RuinsEnemyMeshes.tsx`（297 行）、`SanctumEnemyMeshes.tsx`（291 行），由 `EnemySilhouette.tsx` 路由；全部符合面數預算、`flatShading`、接地 `y = 0`、Mega Boss 頭眼 `< 2.85`、四足／飛行 `leanScale` 與 18 Boss × 6 特性錨點。
  - **S160+ 兩大新 Boss 特性（`⚡ 荊棘 thorns` 與 `🔥 狂暴 berserk`）**：
    - `S20–S150` 維持 4 特性與波次雜湊 100% 不變；`S160+` 改走 6 特性循環 `['thorns', 'armor', 'berserk', 'flurry', 'crush', 'regen']`。
    - `computeThornsRecoil` 接線於 `combatPendingHits.ts` 與 `skillCast.ts`（旋風斬首擊），技能命中反震非致命自傷（鉗制 `>= 1` HP）並跳出 `⚡ 荊棘反震` 浮字；`getBerserkFactor` 接線於 `combatEnemyTurn.ts`，半血以下線性提升 Boss 攻擊（最高 `+50%`）與攻速（最高 `+32%`）；`BossTraitParts.tsx` 補齊 `spike` 紫尖刺與赤紅狂暴光點，`NextBossCard.tsx` / `traitBuild.ts` / `skillSets.ts` / `earlyStages.ts` / `EnemyModel.tsx` 全鏈路同步。
  - **舊 `#151+` 無盡存檔無損對齊遷移**：
    - `SaveSlice` / `SavePayload` / `gameStore.ts`（`partialize` 與 `merge` 顯式 `campaignCap: undefined`）加入 `campaignCap: 300`；`restoreProgress` 偵測舊無盡存檔（`campaignCap ?? 150 < 300` 且 `stage > 150 || maxStageReached > 150`）時保留全部角色等級、屬性、金幣、`💎`、技能與高關卡裝備，對齊至 `#151` 熔岩黑曜火山入口，並於 `rehydrateGameState` 一併將 `killsInStage` 歸零（與 `importSaveCode` 一致）。
  - **151–300 關平衡校準與 Track 1 真實引擎收斂（S1–150 與 Lv.1–76 零變動）**：
    - `heroData.ts` 針對 `lv > 76` 套用有上限平台的平滑後期成長（`lateBodyMult = 1.0265^(lv-76)`、`lateHpUpMult = 1.019^(lv-76) × (1 + 2.85 × min(1, (lv-76)/36))`、`lateDefUpMult = 1.029^(lv-76) × (1 + 3.0 × min(1, (lv-76)/6))`），根除 `boss` 配點血量指數爆炸問題；`Lv.81–145` 經驗斜率 `1.208`、`Lv.76–145` 金幣斜率 `1.132`。
    - `enemyData.ts` 對 `stage > 150` 分層套用 `lateCampaignAtk`（Boss `1.0046^n`、一般怪 `1.0020^n`、精英 `0.9968^n`），消除 Ch.5 精英怪難度反超 Boss；`enemyTraits.ts` 校準 `BOSS_ATK_MULT_BY_STAGE[160..300]` 與 `BOSS_HP_MULT_BY_STAGE[160..300]`。
- **影響模組**：`shared/`、`audio/`、`world/`、`equipment/`、`crafting/`、`enemies/`、`hero/`、`skills/`、`combat/`、`save/`、`store/`、`public/icons/`、`scripts/`、`docs/`。
- **驗證結果**：
  - `npm --prefix rod-idle-3d run build`：PASS（`tsc -b && vite build` 零錯誤，gzip `449.41 kB`）。
  - `npm --prefix rod-idle-3d run verify`：ALL PASSED（0 循環依賴、0 缺漏 CSS、0 檔超 500 行、Chapter SOP 6 章 300 關 54 魔物 18 Boss × 6 特性全通過、舊 `#160` 存檔遷移與 V8 `#180` 保留全通過；1–300 關五流派回歸：無強化 S7 陣亡、只點攻擊 S20 首敗且 79 敗／70.8 分鐘、平均配點 43 敗／0 非 Boss 敗／41.5 分鐘／Lv.143 全破、兩套配點 18 敗／10.5 分鐘全破、一般關 S31–290 平均 MinHP `78.7%`、S200/S250/S300 TTK `24.2s / 28.8s / 24.5s`、MinHP `6.3% / 8.5% / 11.9%`、S300 體質佔比 `ATK 41% / HP 41%`）。
  - **Track 1 真實引擎 5 種子遙測（`probe_v80_p2.mjs`）**：1–300 關通關率 `100%`（5/5）、平均終局 `Lv.140`、總戰敗 `10.4`、期末 `💎` 結餘 `40.4`（`< 300`）、Ch.5 `S225 / S245` 精英死亡 `0 / 0`；里程碑 Boss：`S160` `29.23s / 38.9%`、`S180` `40.51s / 61.5%`、`S200` `46.25s / 57.3%`、`S250` `43.47s / 51.7%`、`S300` `40.01s / 56.0%`（消除 `98.5%` 臉坦與 S200 `56.55s` 拖時）。
- **交接備註**：
  - 所有實作與自檢已完成，未執行 `git commit` / `git push`，待審查者複核與使用者實機測試同意後再推送。

---

## V8.0 Phase 1（2026-12-27）— 章節擴充 SOP 落地、解除 150 關耦合、沙漠／冰原 8 隻新 Low-Poly 3D 魔物補齊
- **改動重點**：
  - **章節與魔物擴充 SOP Skill**：新增 `.agents/skills/chapter-expansion-pipeline/SKILL.md`（同步 `.claude/skills/chapter-expansion-pipeline` 連結與 `AGENTS.md` 第 13 項），定義 50 關 Chapter Pack 契約與單隻魔物 9 點必補清單。
  - **預防性拆檔（單檔 `< 500` 行）**：拆分 `src/shared/combatTypes.ts`（`types.ts` 降至 `418` 行）、`src/modules/enemies/enemyTemplates.ts`（`enemyData.ts` 降至 `272` 行）與 `src/modules/enemies/EnemySilhouette.tsx`（維持 `EnemyModel.tsx` 內 `<EnemySilhouette key={enemyId} enemyId={enemyId} />` 防 R3F 洩漏）。
  - **解除 `150` 寫死耦合**：`worldData.ts` 匯出 `STAGES_PER_BIOME = 50`、`BIOME_ORDER`、`CAMPAIGN_MAX_STAGE` 並於三區新增 `secondaryMajorBoss`；`StagePicker.tsx`、`craftingData.ts`、`enemyData.ts`、`combatSimulation.ts`、`SaveAndModals.tsx` 全面改由常數與終章資料動態衍生。
  - **通用化 `biomeRosters.ts` 與 8 隻新 Low-Poly 3D 魔物**（刪除舊 `forestRoster.ts`）：
    - 灼熱沙漠新增 4 隻：`desert_vulture`（沙暴禿鷲，`rush`）、`desert_priest`（噬魂聖甲祭司，`poison`）、`desert_worm`（巨岩沙蟲，`heavy`）、`boss_anubis_warden`（冥砂阿努比斯，S70/S90 副大 Boss，對齊法老雙圍與沉默輪替）。
    - 永凍冰原新增 4 隻：`ice_owl`（霜翼雪鴞，`rush`）、`ice_shaman`（極光冰巫，`break`）、`ice_mammoth`（凍原猛獁，`heavy`）、`boss_fenrir_wolf`（霜牙巨狼芬里爾，S120/S140 副大 Boss，對齊冰霜巨人雙圍與破甲輪替）。
    - 全遊戲魔物自 19 隻擴充至 **27 隻**（三區皆達 `6 小怪 + 2 大 Boss + 1 終極王`），全部通過 `flatShading`、面數預算、四足／飛行前傾上限與 Boss 4 特性 `BOSS_BODIES` 錨點檢查。
  - **高倍速戰鬥子步進（`combatSimulation.ts`）**：`fighting` 階段在 `speed > 1` 且 `rawDelta * speed > 0.055` 時自動拆為與 `1x` 等價之子步進，消除近戰裂傷 Boss（如 S70 阿努比斯）在 `3x` 下的勝率偏移。
  - **通用自動檢核腳本**：新增 `scripts/verifyChapterSop.mjs` 併入 `scripts/verify.mjs`，並更新 `verify.mjs`、`verifyV721.mjs`、`verifyV723.mjs`、`verifyV723Numbers.mjs`（維持 `1-10`、`11-50`、`151-200` 雜湊與所有平衡／防刷錢門檻完全不放寬）。
- **影響模組**：`.agents/skills/chapter-expansion-pipeline/`、`.claude/skills/chapter-expansion-pipeline`、`AGENTS.md`、`shared/`、`world/`、`enemies/`、`combat/`、`crafting/`、`save/`、`scripts/`、`docs/`。
- **驗證結果**：
  - `npm --prefix rod-idle-3d run build`：PASS（`tsc -b && vite build` 零錯誤，gzip `436.48 kB`）。
  - `npm --prefix rod-idle-3d run verify`：ALL PASSED（0 循環依賴、0 缺漏 CSS、0 檔超 500 行、Chapter SOP 5 大項全通過；150 關五流派回歸模擬：無強化 S7 陣亡、只點攻擊 S20 首敗且 49 敗／63.2 分鐘、平均配點 28 敗／29.1 分鐘／Lv.76 全破、兩套配點 17 敗／10.5 分鐘全破、一般關平均 MinHP `74.3%`）。
- **交接備註**：
  - 為了維持 S75 測試不超血與 S149 防刷錢／繞路紅線，`BIOME_ROSTERS.desert[4]` 採 `['desert_scorpion', 'desert_priest', 'desert_beetle']`、`BIOME_ROSTERS.icefield[9]` 採 `['ice_shaman', 'ice_owl', 'ice_mammoth']`（同三隻魔物、僅調槽位順序）。
  - 尚未提交與推送，待審查通過及使用者實機測試同意後再執行 commit 與 push。

---

## V7.24（2026-12-27）— 經濟與中後期戰鬥節奏全面調校、3D 鏡頭與多項 UX 體驗升級
- **改動重點（分兩批完成）**：
  - **Batch 1（經濟、裝備與操作便利性）**：
    - 鍛造配方加入 `minStage` 關卡解鎖門檻（森林 `10/10/25`、沙漠 `55/55/75`、冰原 `105/105/125`），裝備分解 `💎` 素材歸零（`dismantleMat = 0`，僅返還金幣），改由一般小怪掉落（`0.24`）與離線收益（`0.085`）供給，並重調鍛造素材消耗為 `8/8/12`、`16/16/24`、`32/32/40`。
    - 裝備設定 `⚙` 新增「自動穿戴戰力更高的新掉落裝備」（`autoEquipStronger`，預設 `false`）與分解彈窗「✨ 一鍵勾選：普通～史詩」快捷鈕。
    - 離線 24 小時改為「僅經驗單次封頂 `+2` 級」，不再同步截斷擊殺數／金幣／裝備／素材收益；主頁封面新增上次遊玩時間顯示。
    - Boss 戰於血條區新增 `🎯 先清護衛 / 🎯 集火 Boss` 切換（`focusBoss`，預設 `false`），且《裂甲突刺》永遠優先命中存活 Boss。
    - 角色強化面板新增單項「灌滿 `+N`」與「⚖️ 一鍵平均灌滿」；無盡 `#151+` 關卡選擇器新增輪迴分頁並顯示「生態區・輪迴II」名稱。
  - **Batch 2（戰鬥平衡、3D 視角與新手引導）**：
    - 重擊 Boss 防禦減傷上修：`CRUSH_NORMAL_DEF_SHARE = 0.55`、`CRUSH_SKILL_DEF_SHARE = 0.38`、`CRUSH_SKILL_RAW_MULT = 1.42`。
    - 暴擊率超過 `75%` 自動溢出轉暴傷（每 `+1%` 溢出 → `+2%` 暴傷）；攻速（`round(lv × 1.24)`）與暴擊（`round(lv × 1.15)`）採獨立金幣售價曲線（`getSecondaryUpgradeCost`）；`Lv.63–80` 經驗斜率由 `1.26` 緩和至 `1.215`。
    - 普攻基礎倍率上調 `+18%`（`BASIC_ATTACK_MULT = 1.18`），《重劈斬》（`2.05 + 0.155/lv`）與《旋風斬》（`1.04 + 0.082/lv`）微調使技能佔比穩定於 `40%–55%`；《不動壁壘》封頂 `Lv.10`（Lv.1 即 `-55%`、`+2.25%/lv`、滿級 `-75%`），重擊推薦技能改為 `['heavy_cleave', 'war_cry', 'iron_bulwark']`。
    - Boss 分段倍率微調（S20/S30 ATK `1.4 / 1.52`、HP `0.72 / 0.9`；S80–S140 HP 補厚為 `0.98 / 0.8 / 0.7 / 1.38 / 1.3 / 0.95 / 0.74`），自動撤退步長上限封頂 `4` 關（`MAX_RETREAT_STEP = 4`）。
    - 森林一般關移除火山天氣；新增 3D 鏡頭偏離偵測「🎥 重設視角」浮動鈕與「⋯」選單項（`cameraResetBus.ts`）及前景樹木／仙人掌零配置半透明淡化（`useForegroundFade.ts`）；角色與裝備分頁新增首次提示條，Boss 卡補齊對策原理文案。
- **Track 1 真實引擎 5 種子改前 → 改後遙測對照**：
  - `balanced_active` 通關率：`100%`（5/5）→ `100%`（5/5），平均總戰敗 `27.8 (max 62)` → `12.8 (max 15)`，平均農怪 `1,229.7s` → `503.4s`。
  - 全破 `💎` 結餘：`407`（戰鬥 513 + 分解 516 - 鍛造 622）→ `74.4`（區間 `46–101`，全 `< 300`，分解為 `0`）。
  - S120 重擊 Boss 防禦減傷（DEF 0→6,500）：技能減傷 `10.1%` → `16.8%`（`+66%`）。
  - 技能傷害佔比：S50 輸出組 `50.1%`、S150 標準組 `48.2%`、S150 輸出組 `52.0%`（全數落入 `40%–55%`）。
  - `3x` 倍速通關：`39.63 min`（19 敗）→ `37.52 min`（11 敗），`S101–110` 打破 50 關零死滑行。
- **涉及檔案**：
  - `world/`：新增 `cameraResetBus.ts`、`useForegroundFade.ts`；修改 `BiomeProps3D.tsx`、`WorldTopHud.tsx`、`index.ts`、`worldData.ts`
  - `combat/`：`BattleScene.tsx`、`StagePicker.tsx`、`combatPack.ts`、`combatPendingHits.ts`、`combatSimulation.ts`、`combatSlice.ts`、`defeatReport.ts`、`freshFight.ts`、`retreatRule.ts`
  - `hero/`：`HeroBuildBar.tsx`、`HeroPanel.tsx`、`NextBossCard.tsx`、`UpgradeRow.tsx`、`heroBuilds.ts`、`heroData.ts`、`heroSlice.ts`
  - `skills/`：`SkillCard.tsx`、`skillSets.ts`、`skillsData.ts`、`skillsSlice.ts`
  - `equipment/`：`EquipmentModals.tsx`、`EquipmentPanel.tsx`、`bag.ts`、`equipmentData.ts`、`equipmentSlice.ts`
  - `crafting/`：`CraftingPanel.tsx`、`crafting.css`、`craftingData.ts`、`craftingSlice.ts`、`index.ts`
  - `enemies/`：`enemyTraits.ts`
  - `health/`：`EnemyHpHud.tsx`、`enemyTrait.css`
  - `save/`：`SaveAndModals.tsx`、`TitleScreenOverlay.tsx`、`loadState.ts`、`saveBackup.ts`、`saveData.ts`、`saveSlice.ts`
  - `shared/` & `store/`：`saveTypes.ts`、`types.ts`、`ui/AppShellHud.tsx`、`store/gameStore.ts`
  - `scripts/`：`balanceSim.mjs`、`verify.mjs`、`verifyV717.mjs`、`verifyV718.mjs`、`verifyV719.mjs`、`verifyV719Sets.mjs`、`verifyV721.mjs`、`verifyV722.mjs`
- **驗證結果**：
  - `npm run build`：PASS（`tsc -b && vite build` 零錯誤，gzip `426.69 → 433.24 kB`）。
  - `npm run verify`：ALL PASSED（217 項，含 V7.24 新增 5 項檢查與 `even` / `two builds` / `attack only` / `idle` 150 關回歸模擬：無強化 S7 陣亡、只點攻擊 S20 首敗且 50 敗／62.5 分鐘農怪、平均配點 28 敗／30.6 分鐘農怪全破、一般關平均 MinHP `73.4%`）。
  - Track 1 實機 Store 5 種子遙測與 Track 2 實機瀏覽器驗證皆通過（0 Console Errors）。
- **給下一位 AI 的注意事項**：
  - `src/shared/types.ts` 目前已達 `491` 行，逼近 500 行紅線，後續新增型別請放 `src/shared/saveTypes.ts` 或 `src/shared/statusTypes.ts`。
  - Track 1 觀察到 `aspd` Lv.46+ 售價係數 `×1.24` 在極後期較高，以及 S120–140 Boss 本體偏軟，可列為後續平衡追蹤項目。
  - 尚未推送上線，待使用者測試同意後再執行 commit 與 push。

---

## V7.23（2026-12-26）— 小怪有分工，打得動角色了
> 原因：玩家回報 Boss 難度剛好，但打到中間時小怪完全打不動角色。
- **四種分工**（第 11 關起的一般小怪。精英本身、Boss、Boss 護衛不變，但和精英同一波的一般小怪也有分工）：💨 突襲（搶先攻擊）、🟢 中毒（6 秒持續扣血）、💔 破甲（4 秒防禦 −35%）、💥 猛擊（血越滿越痛，前 1 秒預警）。第一次攻擊就是技能。
- **依目前生命扣血**：每次命中另外扣主角目前生命的一部分，併入同一個傷害數字，紀錄寫「其中 N 點依目前生命」。血越少扣越少，單靠它或中毒不會倒下。原始攻擊調低，第 50 關後每波回血由 8% 漸減到 3.7%。
- **金幣**：第 34–42 關一般小怪的金幣最多 +5%（36–39 關）。掛機主角現在停在較高、殺得較慢的關，不補的話每小時少賺 12%。
- **畫面**：敵人血條下寫分工與效果，主角血條下有中毒標籤，中毒約 2 秒跳一個綠色數字，清完一波時補跳剩下的，「中毒！」與「破甲！」同時出現時左右並排，戰敗報告寫出擊倒你的分工與當時狀態。寬度 380px 以下、三隻一波時，旁邊兩隻只留血條不寫數字，名字才放得下。
- **清除**：清完一波、倒下、換關、再戰、新遊戲、匯入、重新整理都會解除中毒與破甲，不會帶進 Boss 戰。存檔格式沒有改。
- **影響模組**：`enemies/mobRoles`（新檔）、`enemies/{enemyData,enemySkills}`、`combat/{combatDebuffs,combatEnemyTurn,combatPendingHits,combatSimulation,defeatReport,DefeatReportView}`、`health/{EnemyTraitRow,EnemyHpHud,FloatingDamageNumbers,health.css,enemyTrait.css,floatingText.css}`、`hero/HeroModel`、`shared/{types,statusTypes}`（`statusTypes` 是從 `types` 拆出來的，因為超過 500 行）
- **驗證結果**：build PASS（gzip 424.86 → 426.69 kB）、verify ALL PASSED（212 項，新增 12 項在 `scripts/verifyV723.mjs` 與 `scripts/verifyV723Numbers.mjs`）。數值見 `BALANCE.md` 的「小怪分工與咬傷」。
- **驗證檢查變更**：一般關血線 `80–93%` → `68–82%`（目標改了）；V7.21 的怪物表雜湊改為不含一般小怪的攻擊與開場兩欄（新雜湊由 V7.22 算出，其他欄位仍逐一核對）；「第一次攻擊就是技能」由野豬與炸孢菇改為所有一般小怪。`balanceSim.mjs` 加入咬傷、中毒、破甲與新的回血。
- **交接備註**：尚未推送。數字的餘裕很小，改 `mobRoles.ts` 任何一格都要重跑各種玩家。順帶更正 `HANDOFF.md` 對戰敗倒數「前 0.5 秒」的說明。

---

## V7.22（2026-12-26）— 戰敗後自己回去農怪，不再停住
> 原因：從 V7.12 回來的後期存檔，農前一關會倒下（第 98 關約 9 次／10 分鐘），以前戰敗畫面會一直等人按。
- **農怪時倒下**：小提示 3 秒，接著自動退到較低的關繼續，不用按。依序退 2、4、8、16… 關，跳過 Boss 與精英關，最低第 1 關；同一關清滿 40 波後才倒下算運氣不好，留在原關。面板開著也照走，提示浮在上方，不會推動面板。
- **挑戰失敗**：戰敗報告與按鈕照舊，多一行 15 秒倒數。時間到就回到挑戰前農怪的那一關；沒有的話去低一關（同樣跳過 Boss 與精英）。點畫面、按任意鍵、滾輪或開著面板都會取消，只影響這一次戰敗。只送出 `click` 的輔助工具也能取消；剛倒下的前 0.5 秒，點擊與按鍵不算取消，但按鈕照常有用，打開面板、選關、系統選單或存檔視窗仍會取消。
- **不會自己往上爬**：回去要按紅色「挑戰」。左下角小說明寫從哪退到哪、倒下幾次，按 ✕ 或自己選關才消失，重新整理後還在；戰鬥紀錄也有一行。
- **存檔**：新增選填欄位 `isFarmingFallback`、`retreatMemory`、`retreatNote`（主存檔、存檔碼、備份都有）。農怪中重新整理會繼續農同一關，以前會自己往上推。倒下時存的檔，載入後直接到自動退關會去的那一關。舊存檔沒有這些欄位，行為與 V7.21 相同。
- **順帶修正**：倒在戰敗畫面時領取離線收益，血量不再變滿（否則重新整理後會當成還活著，回到打輸的地方）。
- **影響模組**：`combat/{retreatRule,autoRetreat,freshFight,AutoRetreatViews,autoRetreat.css}`（新檔；`freshFight` 是從 `combatSlice` 搬出來的，規則沒變）、`combat/{combatSlice,combatSimulation,combatPhases,BattleLogAndDefeat,combat.css}`、`save/{loadState,saveBackup,saveData,saveSlice}`、`store/gameStore`、`world/WorldTopHud`、`shared/{types,saveTypes}`、`main.tsx`
- **驗證結果**：build PASS（gzip 422.93 → 424.86 kB）、verify ALL PASSED（200 項，新增 13 項在 `scripts/verifyV722.mjs`；67 個故意改壞的版本全部被抓到）。四種模擬玩家（平均、兩套、攻擊偏重、只點攻擊）種子 1–40 與 V7.21 逐位元相同。掛機一小時與漏洞重測見 `BALANCE.md` §1.3。
- **驗證檢查變更**：只改 `verifyV719Sets.mjs` 的準備步驟（先把農怪旗標設成固定值），因為旗標現在會跟著存檔碼保留。沒有改任何期待值或門檻。
- **審查 1 修正**：農怪中按「重新開始遊戲」會停在第 1 關，因為 `resetNewGame` 少了 `isFarmingFallback: false`（這版開發中誤刪，沒有上線過）。已補回，並新增一項檢查，逐一核對每個建立或取代遊戲狀態的地方。
- **交接備註**：尚未推送上線。面板開著時挑戰失敗不會倒數，會停到玩家回來。分頁隱藏時遊戲整個停住（規則見 `HANDOFF.md`），離線收益照舊。

---

## V7.21（2026-12-25）— 森林三隻新小怪、第二隻 Boss、重選關卡不再有好處
- **改動重點 A：新小怪**（第 11–50 關，第 1–10 關完全不變）
  - **翠翼毒蜂**：唯一會飛的，出手快、每下很輕、很快被打倒。
  - **荊背野豬**：一進場就衝撞（第一下在攻擊間隔的 45% 就到），之後慢慢打。
  - **炸孢菇**：第一下就是孢子爆發，約 3.8 秒後才噴，在那之前打倒就不會中。
  - 每 5 關換一組三隻（`forestRoster.ts`），Boss 護衛用同一張表。護衛沒有「第一下就是技能」。
- **改動重點 B：第二隻 Boss 荊角巨牛**：每輪森林的第 20、40 關；第 10、30 關仍是魔像。數值與魔像完全相同，四種特性外觀都有。
- **改動重點 C：重選關卡**（規則都在 `combat/stageArrival.ts`）
  - 選正在打的這一關：什麼都不發生，選關按鈕停用並顯示「正在這一關」。取代 V7.20 的「重選打到一半的 Boss 會賠掉冷卻」。
  - 沒倒下時換到別關：先等 0.55 秒（最遠的一般關 1.5 秒）。去較低的關保留目前血量比例，選關畫面會寫「換關會保留目前血量」；去最遠的關照舊補滿。倒下後照舊立即滿血開始。
  - 理由：以前每清一波就重選，可跳過等待又補滿血，10 分鐘金幣最多是正常的 111%（重選舊 Boss 最多 134%）。現在重選、鄰關來回、繞經最遠關都在 103% 以內。
  - **最遠關的滿血是借的**（審查 1 修正）：沒倒下時手動去最遠關，記下出發時的血量比例（`hpBeforeAttempt`，會存檔）；沒打贏就回較低的關，只能帶回「目前」與「出發時」較低的那個，選關畫面寫「血量會回到挑戰前的 N%」。打贏、倒下、新遊戲會清掉。修正前「舊 Boss → 最遠關 → 舊 Boss」可免費補血，金幣最多 188%。
  - 仍高於 103% 的做法與數字見 `BALANCE.md` §1.3，尚未處理。
- **影響模組**：`enemies/{forestRoster,enemySkills,ForestNewcomerMeshes}`（新檔）、`enemies/{enemyData,enemyRig,enemyChoreography,EnemyModel,bossTraitLook,DevMonsterInspector,index}`、`world/worldData`、`combat/stageArrival`（新檔）、`combat/{combatSlice,StagePicker,combatEnemyTurn,combatVfxQueue,combatSimulation,combatPhases,combat.css}`、`save/{loadState,saveBackup,saveData,saveSlice}`、`store/gameStore.ts`、`shared/types.ts`
- **驗證結果**：build PASS（gzip 419.92 → 422.93 kB）、verify ALL PASSED（187 項，新增在 `scripts/verifyV721.mjs`、`scripts/verifyV721Arrival.mjs`）。數值重測見 `BALANCE.md` §2.2。版面腳本 6 種尺寸沒有問題；桌面與手機寬度都是 60 fps，與 V7.20 相同。
- **驗證檢查變更**（都因設計改變，沒有放寬門檻）：怪物 15 → 19 種、Boss 6 → 7 種；「打到一半選關」改為期待等待 0.55 秒後開打；V7.20 的「重選打到一半的 Boss 會賠冷卻」改為「什麼都不變」。
- **交接備註**：尚未推送上線。敵人不寫進存檔，所以舊存檔停在第 20、40 關時，載入後會看到巨牛。重複打舊 Boss 本來就比農怪賺得多（第 50 關約 10 倍），這版沒有處理。

---

## V7.20（2026-12-25）— 小修正：選最遠的關就是真的挑戰
- **修正 1：選關**。以前從選關畫面選目前最遠的關（不論 Boss 或一般關），按鈕寫「挑戰」，實際卻進入農怪模式：打贏不前進、不補滿血、Boss 馬上再出現。
  - 現在選最遠的關等於按紅色挑戰鈕，打贏就解鎖下一關；頂部關卡膠囊與戰敗畫面的選關都一樣。冷卻、戰吼、補血、配點切換與紅色按鈕共用同一段程式（`challengeFurthestStage`）。
  - 選較低的關仍是重複刷。按鈕文字跟著分開：`⚔️ 挑戰第 #N 關`／`👑 挑戰 #N Boss`（會前進）、`🗺️ 前往 #N 農怪`／`👑 重複打 #N Boss`（不前進）。
  - 正在打最遠的 Boss 時又選同一關，視為離開：技能付完整冷卻、戰吼清除，不能拿來免費補滿血。
  - 同類問題：在較低的農怪關倒下後按「再戰」，以前會悄悄變成往上推、紅色按鈕消失；現在維持農怪。
- **修正 2**：Boss 戰中，下一隻 Boss 卡會換技能時，也寫出「要等完整冷卻才能放」，與技能頁同一句。
- **修正 3**：三格已滿的橫幅，重劈斬、旋風斬、戰吼少了「適合對付」後面的特性；現在依推薦組合列出。
- **修正 4**：戰敗畫面的「前往重配」只打開 Boss 卡並顯示價格與預覽，不再替玩家先按第一下。以前快速連點會直接扣金幣。
- **影響模組**：`combat/{combatSlice,StagePicker,defeatReport,DefeatReportView,BattleLogAndDefeat}`、`hero/NextBossCard`、`skills/{skillGuide,skillSets,SkillsPanel,SkillCard}`、`shared/types.ts`
- **驗證結果**：build PASS、verify ALL PASSED（171 項，新增 5 項在 `scripts/verifyV720.mjs`，在 V7.19 上全部失敗；14 個故意改壞的版本全部被抓到）。種子 1–8 三種玩家共 24 局與 V7.19 逐位元相同，數值沒有變動。
- **驗證檢查變更**：`verifyV718.mjs` 不再要求 `openBossCard('armed')`，因為修正 4 拿掉了這個模式。沒有放寬門檻。
- **交接備註**：尚未推送上線。農怪狀態不寫進存檔（一直如此），所以在較低的關重新整理後會從那一關往上推。（V7.22 起會存檔。）

---

## V7.19（2026-12-25）— 兩招新技能、小怪與 Boss 各一組技能、快轉不再變難
> **給舊玩家的說明**：戰吼變弱了（攻擊 `+45%` → `+30%`，每級 `+4.5%` → `+1.5%`），同時一般怪生命最多降 12%、Boss 生命降約 11%–25%，整體難度與以前相近。技能等級、技能欄都保留；到 Lv.26、Lv.31 可學新技能，兩組技能都可免費重置。

- **改動重點 A：快轉修正**：動作硬直與延遲命中改用戰鬥時間。以前 3 倍速平均配點的 Boss 戰敗由 16.66 變 26.41，現在三種速度相同（16.66／17.25／16.64）。1 倍速結果與 V7.18 完全相同。
- **改動重點 B：新技能**
  - **不動壁壘**（Lv.26，冷卻 11 秒）：清除負面狀態，8 秒內敵人技能傷害 −45%，每級 +1.2%，最多 −75%；普攻不減。沉默中可放，自動施放會等 Boss 要出技能。
  - **裂甲突刺**（Lv.31，冷卻 7 秒）：單體 260% 無視護甲，每級 +20%；目標護甲與再生 −60%，6 秒。
  - 戰吼調弱、Boss 生命與攻擊表、一般怪生命重新校準；第 60 關起岩甲 Boss 沒有護衛。與原設計不同的四處與理由見 `BALANCE.md` §3.2。
- **改動重點 C：小怪與 Boss 各一組技能**
  - 技能欄與技能等級都分開，點數總量相同、免費，跟著配點自動切換（出發往 Boss 時就換好）。免費重置只影響正在編輯的那組。Boss 配點啟用前，兩組相同。
  - 下一隻 Boss 卡與戰敗建議寫出該特性的推薦技能；按鈕先預覽再執行，只有技能不合時免費。金幣不夠重配時可以只換技能。
- **改動重點 D：離開規則與舊 bug**
  - 一般關倒下後離開，冷卻照舊、只清增益。以前會把戰吼補滿冷卻，只點攻擊的玩家多花約 80 分鐘。
  - 在戰敗畫面重新整理，以前會馬上再算一次戰敗；現在滿血重新開打。
- **審查 1 修正**
  - 技能頁橫幅說「點一下要換掉的欄位即可放入」時，不論怎麼走到這一頁，點欄位一定放入它寫的那招；連學兩招會依序引導兩招。Boss 配點未啟用時不再顯示照做不到的引導；「點此配置技能」會打開真正有空欄的那一套。
  - Boss 戰中換上或重置的技能從完整冷卻開始（理由與數字見 `BALANCE.md` §3.2），技能頁有一行說明。
  - 突刺碎片改用共用幾何；切換關卡的紀錄文字改成與按鈕相同的「挑戰」。
- **影響模組**：新增 `skills/{skillSets.ts,skillGuide.ts,skillCast.ts,SkillCard.tsx,SkillActionBar.tsx,NewSkillVfx.tsx,skillSets.css}`、`combat/{combatPendingHits.ts,combatAutoCast.ts}`、`save/loadState.ts`、`hero/BuildTabs.tsx`、`audio/skillSfx.ts`、兩張圖示 `public/icons/skills/{iron_bulwark,sunder_thrust}.jpg`、`scripts/{skillKit.mjs,verifyV719.mjs,verifyV719Sets.mjs,verifyV719Review.mjs}`；修改 `skills`、`combat`、`hero`、`enemies`、`save`、`health`、`audio`、`store`、`shared`。
- **驗證結果**：build PASS、verify ALL PASSED（166 項，V7.18 為 137 項；39 個故意改壞的版本全部被抓到）。種子 1–60：平均 `19.13`、兩套 `8.82`、攻擊偏重 `13.82`，全部通關；依特性換技能的兩套玩家 `5.23`。
- **驗證檢查變更**（都因設計改變，沒有放寬門檻）：Boss 攻擊／生命表與無盡沿用值；護衛檢查改用第 90 關（第 60、100 關岩甲 Boss 已無護衛）；冷卻清單 3 → 5 招；一般關倒下後離開 `0,1,1,16` → `0,1,1,1,1,1`；按鈕文字「目前配點已適合」→「已適合」。
- **交接備註**：尚未推送上線。存檔鍵名不變，只多一個 `skillSets`，舊存檔讀入時自動轉換。第 160 關以後的 Boss 數值仍**未校準**。

---

## V7.18（2026-12-25）— 畫面說的都是真的、打 Boss 前一鍵備戰、版面不互蓋（**新技能加入前的最後一版**）
- **改動重點 A：說的都是真的**（唯一的規則變更：零效果的強化不能買）
  - 暴擊、攻速的下一級若在目前裝備下不改變任何數值，就不能買、不收金幣，按鈕寫「目前裝備下已滿」；換下暴擊裝備後可再強化。連點、長按、+10 都只買到最後一個有效等級；紅點、提示與戰敗建議也略過。沒有新上限，**已買的無效等級不退錢**。
  - 角色頁數字一律不含戰吼與負面狀態；戰吼加成另寫一行「🔥 戰吼中：攻擊 ×N（未計入上方）」，戰敗後不顯示。戰鬥計算不變。
  - 拿掉「安全」：農怪也會倒下，按鈕寫「前往 #N 農怪」或「挑戰 #N Boss」。在農怪關倒下時退兩關，且不會退到 Boss 關。
  - 同一隻 Boss 敗兩次以上，顯示「最佳紀錄剩 N%・同樣配點每次會差 10% 左右」（`bossRecord`，只放記憶體）。
  - 戰敗建議：分解能多買一級就會建議（不必等 30 件）；強化寫出是哪一項。全新玩家封面顯示「開始遊戲」。
- **改動重點 B：下一隻 Boss 卡**（`hero/NextBossCard.tsx`、`hero/bossPlan.ts`）
  - 寫出特性、效果、對策與目前是否適合，並依狀態只給一個按鈕：放自由點／啟用並配好／重配／金幣不足／已適合。啟用與重配要按兩次，先預覽配好後的點數。
  - `rebuildForTrait` 一次完成啟用、收回、放點：全部成功或完全不動，費用只扣一次，首次免費照舊。手動重新配點保留。頂部 Boss 標籤與戰敗建議都會打開這張卡，但不會替玩家執行。
- **改動重點 C：版面**
  - 底部狀態列永遠保留一行，戰吼固定在這裡，不再佔用 EXP 數字；「紀錄」膠囊跟著底部面板高度走。
  - 敵人名稱固定一行、特性只寫一次，血量數字移到血條上，護衛全倒後不顯示「護衛 0/2」。
  - 分解通知與復原列移到背包下緣；寬 ≥641px 選取裝備時，左欄改成比較區，背包維持高度。手機仍在下方展開。
  - 手機的受傷數字、技能名、負面狀態分在三個高度；火山碎塊只在 Boss 後方或兩側（80 顆不變），遠山調亮。
- **審查 1 修正**
  - 敗給 Boss 後，卡片一律講剛輸的那隻（`getNextBossStage`）。以前農較低的 Boss 戰敗，「前往重配」會打開最遠關卡的卡，收了錢卻配錯。
  - 第二次按之前，按鈕寫出金額「再按一次確認（💰 N）」；打贏該 Boss 後清掉最佳紀錄。
  - `RebuildPreview` 移到 `shared/types.ts`。
- **影響模組**：新增 `hero/{NextBossCard.tsx,bossPlan.ts}`、`world/emberSeeds.ts`、`shared/saveTypes.ts`、`scripts/verifyV718.mjs`；刪除 `hero/TraitPlaceRow.tsx`；修改 `hero`、`combat`、`equipment`、`health`、`world`、`save`、`shared`。
- **驗證結果**：build PASS、verify ALL PASSED（137 項，V7.17 為 122 項；原先新增的 12 項在 V7.17 程式上全部失敗，26 個故意改壞的版本全被抓到）。敵人、特性、技能、價格數值都沒動：關掉暴擊規則後，種子 1–20 × 4 種玩家的結果與 V7.17 完全相同。種子 1–60：平均 `16.85`、兩套 `8.43`、攻擊偏重 `13.33`，全部通關。
- **驗證檢查變更**：兩個建議的動作改為 `open_boss_card`；「背包 29 件」改為預期建議分解（因新規則），另加「分解買不到一級時不建議」。沒有放寬門檻。
- **交接備註**：尚未推送上線，存檔格式沒有變。`rebuildForTrait` 與預覽用物件，之後可加入技能組；目前沒有做任何技能部分。

---

## V7.17（2026-12-25）— 按錯能救回、前 10 關有起伏、每種天氣都看得清
- **改動重點 A：不可逆的操作有保護**
  - **分解後 8 秒內可復原**：批次、單件、戰敗建議的分解都照舊立刻執行，工具列改顯示「已分解 N 件：+金 +材〔復原〕」。復原是「全部還原或完全不動」：金幣、素材已花掉或背包放不下時按鈕停用並寫出原因；匯入、重新開始、重新整理後就沒有復原。
  - 單件分解**比身上強或傳說**的裝備要按第二次（顯示「比身上強 N」）。設定視窗的預覽改用實際分解的同一個公式，並寫出會保留幾件。
  - **背包滿 40 件**時，掉落與鍛造改成自動分解「最弱的一件」（先挑不比身上強的，再比畫面上的戰力），照一般價格給金幣與素材，並寫進紀錄；剛鍛造的那件不會被挑走。以前是直接丟掉最舊的。離線領取原本漏了，見下方「審查 1 修正」。
  - **匯入與重新開始前自動備份**：存在這台裝置的 `rod-idle-3d-save-v2-backup`（最多 3 份），在「存檔備份／還原」視窗最下方還原；還原前會再備份一次，所以還原也能反悔。匯入要按第二次。
  - 手機強化與技能升級改成**放開手指才執行**，滑動超過 10px 就取消，長按 0.3 秒照舊連續強化；強化列顯示「攻擊 78 → 83」。
  - 離開打到一半的 Boss 戰：戰吼清除、三招進入完整冷卻，避免帶著戰吼來回跳關。敗給 Boss 後再戰仍是技能就緒。
- **審查 1 修正**
  - **離線領取**：結算時一律保留最強的至多 12 件，不再看背包空位（以前滿包時連更強的裝備都直接分解）；領取時交給 `addToBag`，滿了就分解包含舊裝在內最弱的幾件。結算視窗與領取共用 `previewOfflineClaim`，顯示的件數、金幣、素材就是實際得到的。
  - **備份失敗就停止**：重新開始、匯入、還原前的備份寫不進去，或寫入後讀回來不一致，就完全不動目前進度與舊備份，並提示先複製存檔碼。以前重新開始會直接清掉。
  - **戰敗後離開**：戰敗後改去別關：戰吼清除並重新冷卻，其他技能照舊；Boss 關「再戰」後沒打完就離開：戰吼清除、三招完整冷卻。
  - **長按中滑動**：手指滑超過 10px、頁面捲動或觸控被取消，連續強化立刻停止。
  - **按住 Enter／空白鍵**：鍛造、一鍵分解、戰敗建議、依特性放點只執行一次。強化與技能升級的長按連續是功能，鍵盤也保留。
  - Esc 一次只關最上層；選單、選關與功能面板同時只開一個；手機按鈕至少 36px（花錢或破壞性 40px），電腦 28px。
  - 正式版的跳關工具只在網址加 `?debug=1` 時出現。
- **改動重點 B：第 1–10 關**（`enemies/earlyStages.ts`，理由見 `BALANCE.md`）
  - 第 3、5、7、9 關最後一波各有一隻精英，依序教重擊、裂傷、岩甲、再生，第一次遇到時在紀錄寫一句對策；第 6–9 關改成 3 波 × 2 隻；第 10 關 Boss 攻擊 `×1.6`。
  - 所有精英放大 1.2 倍，腳下有特性色的六角光環。
- **改動重點 C：看得清**
  - 飄字全部 2px 深色描邊，暴擊改亮黃 `#fde047`；每個目標 5 個位置、間距依字寬、同時最多 4 個，多的併成總和；「CRIT!」只留最新一個。
  - 技能名稱移到主角旁邊，不再蓋住敵人；火山與雨天地面提亮；手機鏡頭更斜，主角不再擋住目標。
- **審查 2 修正**
  - **只有 Boss 關戰敗後再戰才技能就緒**。一般關再戰保留原本冷卻、清除戰吼，按鈕改寫「滿血再戰」。原因：在最遠的一般關只點攻擊、一直死一直再戰，金幣是正常農怪的 132%–219%（V7.16 就有的漏洞）；現在第 59／99／149 關只剩 46%／29%／22%。
- **影響模組**：新增 `equipment/{bag.ts,SalvageUndoBar.tsx}`、`save/{saveBackup.ts,SaveBackupList.tsx}`、`enemies/{earlyStages.ts,stageWaves.ts}`、`shared/ui/{useHoldRepeat.ts,useEscLayer.ts}`、`shared/styles/touchTarget.css`、`health/floatingText.css`、`scripts/{verifyV717.mjs,verifyV717Review.mjs}`；修改 `equipment`、`crafting`、`combat`、`save`、`hero`、`skills`、`world`、`enemies`、`health`。`getStageWaveConfig` 由 `enemyData.ts` 搬到 `stageWaves.ts`（單檔行數）。
- **驗證常數變更**（都因設計改變）：Boss 攻擊倍率第 10 關 `1` → `1.6`、共 15 個；精英關加入 3／5／7／9；第 6–9 關 `5×1` → `3×2`；飄字位置 3 → 5。審查 1 修正再改兩項：離線保留件數「背包剩 5 格時 ≤ 5」→「一律 12」；戰敗後離開的戰吼／冷卻 `4／5` → `0／16`。沒有放寬任何門檻。
- **驗證結果**：`npm --prefix rod-idle-3d run build` PASS、`npm --prefix rod-idle-3d run verify` ALL PASSED（122 項，V7.16 為 103 項；17 個故意改壞的版本全部被抓到；新檢查放到 V7.16 程式上會失敗）。真實引擎調校種子 1–200 平均配點 Boss 戰敗 `17.50`、第 10 關 `20.7` 秒；無強化 40/40 倒在第 7 關（審查修正前）。修正後種子 1–60：平均 `17.57`、兩套 `8.62`、攻擊偏重 `13.25`。
- **交接備註**：尚未推送上線，存檔格式沒有變。離線收益的自動分解仍用另一個較高的價格公式（V7.12 就有），沒有動。

---

## V7.16（2026-12-25）— 面板操作、再戰不再吃虧、Boss 一眼認得出
- **改動重點 A：面板與操作**
  - 電腦版功能面板高度上限 `65dvh`；矮螢幕開面板時敵人卡片縮成一行，1280×800 不用捲動就看得到主要按鈕。
  - **技能重置、鍛造較弱裝備**要在 4 秒內按第二次才執行（`useTimedConfirm`）；0.3 秒內連點與按住 Enter／空白鍵都不算第二次。一鍵分解照舊按一次就執行。
  - 頂部關卡膠囊可點開選關（`StagePicker`，與戰敗畫面共用），只列出已到達的關卡；Boss 戰中離開要再按一次，戰敗時小窗自動關閉。
  - 裝備格較強箭頭改紅色（紅優綠劣）；開面板時收起戰鬥紀錄；可學的技能、可提升的配方排在前面。
- **改動重點 B：戰敗後再戰**
  - 主角倒下後按「再戰」，技能冷卻歸零、戰吼剩餘時間清除。（V7.17 起只限 Boss 關。）只在 `combatPhase === 'defeated'` 當下生效；農怪時按「挑戰」、連按兩次再戰、先選關再挑戰、走路到 Boss 都保留原本的冷卻，否則來回切換可以一直維持戰吼。
  - 依特性放點比例 `1.4` → `2`，按下前先顯示各項會加幾點；碰到等級上限時說明點數改放哪裡。
  - 建議順序：自由點 → 更強裝備 → 鍛造 → 配點不合特性 → 啟用 Boss 配點 → 技能 → 金幣強化 → 分解（背包 ≥ 30 件）→ 農怪。只列當下做得到的事。還沒啟用 Boss 配點時只建議啟用，不同時建議重配小怪配點。
- **改動重點 C：認得出 Boss**
  - Boss 受擊閃光最高 `0.10`（技能與暴擊 `0.18`），兩次至少隔 300 毫秒，而且是提亮原色，不再蓋上米白色。
  - 狀態膠囊（虛弱／沉默／破甲）移到主角身旁，不再擋住 Boss。
  - 四種特性各有外觀（岩板／紅核心與裂痕／橘色重拳／綠核心與光點），血條名稱加上特性，如「岩甲・古樹青苔魔像」。
- **影響模組**：新增 `shared/ui/useTimedConfirm.ts`、`combat/StagePicker.tsx`、`skills/SkillResetButton.tsx`、`enemies/{bossFlash.ts,bossTraitLook.ts,BossTraitParts.tsx}`；修改 `combat`、`hero`、`equipment`、`crafting`、`skills`、`health`、`world`、`enemies/EnemyModel.tsx`、`shared` 樣式與 `scripts/verify.mjs`。數值表、`enemyData.ts`、`combatPhases.ts` 沒有改。
- **驗證常數變更**：依特性放點的期望結果與說明文字隨比例 `1.4` → `2`；戰敗建議的期望順序隨新順序。沒有放寬任何門檻。
- **驗證結果**：`npm --prefix rod-idle-3d run build` PASS、`npm --prefix rod-idle-3d run verify` ALL PASSED（103 項，V7.15 為 92 項）。真實引擎調校種子 1–60 全部通關，Boss 戰敗：平均配點 18.07、兩套配點 8.67、攻擊偏重 13.68，與 V7.15 相同，因為模擬玩家戰敗後一律先農怪再挑戰，不會按「再戰」。
- **交接備註**：尚未推送上線，存檔格式沒有變。第 100 關（岩甲）再戰勝率反而由 16% 降到 8%，原因見 `BALANCE.md`。分解設定彈窗預覽的金幣與實際分解所得用不同公式（V7.15 就有），尚未處理。

---

## V7.15（2026-12-25）— 配點價值校準、戰敗報告、戰鬥畫面看得清
- **改動重點 A：數值**（每個數字的理由也寫在 `BALANCE.md`）
  - **每級攻擊** `2.3` → `2.95`、**攻擊強化** `5.5` → `4.4`：1 點攻擊太划算，一套攻擊偏重就比兩套配點更快；把部分攻擊改由升級給。
  - **每級生命** `70` → `45`、**生命強化** `44` → `50`；**每級防禦** `1.8` → `1.4`、**防禦強化** `2.95` → `3.3`：升級送的血防太多，花錢買沒有感覺。
  - **重新配點費** `10%` → `2%`：原本約 2.0–3.5 關收入，玩家付不起；現在 S28–S148 約為一關收入的 40%–71%。
  - **岩甲 Boss** `A` `4.5%` → `3%`：S20／S100 拖到約 50／66 秒。精英維持 `2%`。
  - **一般怪攻擊峰值** `0.35` → `0.4`：讓一般關平均最低血量回到約 80%，不貼著 82% 上限。
  - **Boss 攻擊倍率重新校準、新增 Boss 生命倍率**（S20–S150 每隻一組，表見 `BALANCE.md` §1.3）：讓戰鬥約 24／36 秒，難度平均分布。**S150 以後的數值未校準。**
  - **代價**：只買攻擊的玩家通關時間由約 `272` 分鐘變成約 `412` 分鐘（調校種子模擬）。仍能通關，沒有硬上限。
- **改動重點 B：戰敗報告**
  - 戰敗畫面顯示 Boss 剩餘血量、特性與對策、倒在哪一招，以及最多 3 條建議，每條一顆可直接操作的按鈕。順序：自由點 → 更強裝備 → 技能 → 金幣可強化 → 啟用 Boss 配點 → 配點不合特性 → 農怪。
  - 角色頁新增「依特性放點」，只放自由點、不收費。
  - 開著面板時，戰敗橫條加一行摘要。
  - `bossTimer` 改為每一波的戰鬥秒數，供報告使用；不影響戰鬥。
- **改動重點 C：戰鬥畫面**
  - 敵人卡片變矮，特性與護衛同列；移除「決死對決／無時間限制」列；喊招與蓄力警告移到卡片下方固定高度的一行；Boss 名稱不再截斷。
  - 鏡頭拉遠，Boss 頭部不再被卡片遮住；直式手機改用較正面的鏡頭，左右敵人都在畫面內。
  - 傷害數字分 3 條跑道；主角血條 50% 以下轉橘、25% 以下轉紅。
  - 頂部進度豆改用當關波次數；傳送門提示移到敵人卡片位置，不再與通關橫幅重疊；開著面板時不顯示通關橫幅。
- **影響模組**：新增 `modules/combat/{defeatReport.ts,DefeatReportView.tsx,defeatReport.css}`、`modules/hero/{traitBuild.ts,TraitPlaceRow.tsx}`；修改 `shared/{types.ts,styles/shell.css,ui/AppShellHud.tsx}`、`modules/enemies/{enemyData,enemyTraits}.ts`、`modules/hero/{heroData,heroBuilds,heroSlice}.ts`、`HeroPanel.tsx`、`heroBuilds.css`、`modules/combat/{combatPhases,combatPack,combatEnemyTurn,combatSimulation,combatSlice,combatVfxQueue,index}.ts`、`{BattleScene,BattleLogAndDefeat}.tsx`、`combat.css`、`modules/health/{EnemyHpHud,FloatingDamageNumbers,HeroVitalBars}.tsx`、`{health,enemyTrait}.css`、`modules/world/{WorldTopHud.tsx,world.css}`、`modules/save/saveSlice.ts`、`main.tsx`、`scripts/verify.mjs`。
- **驗證常數變更**：重配費 `0.1` → `0.02`；Boss 攻擊倍率 S70 `2.17` → `2.02`、S160 `1.7` → `1.31`、S170 `1.9` → `1.91`、S180 `1.28` → `1.77`、S190 `0.95` → `0.86`；岩甲 `10000/550` → `10000/400`。全部是新設計值，沒有放寬任何門檻。
- **驗證結果**：`npm --prefix rod-idle-3d run build` PASS、`npm --prefix rod-idle-3d run verify` ALL PASSED（新增 Boss 生命倍率、依特性放點、戰敗報告內容／順序／不進存檔／清空、浮字跑道檢查）。真實引擎調校種子 1–60：平均配點 60/60 通關、Boss 敗 18.07；兩套配點 8.67；攻擊偏重 13.68。
- **交接備註**：尚未推送上線。舊存檔可正常載入，但攻擊、生命、防禦會隨新公式小幅變動。`defeatReport` 是暫態資料，不要加入 `partialize` 或 `exportSaveCode`。

---

## V7.14（2026-12-25）— 平衡重製第一階段：兩套配點、Boss 特性與精英怪
- **改動重點**：
  - **主角公式**：基礎攻擊每級 `1.4` → `2.3`、基礎生命每級 `44` → `70`；攻擊強化係數 `7.2` → `5.5`、生命強化係數 `63` → `44`；`DEF_MITIGATION_K` `1.45` → `2.2`。
  - **共用價格**：攻擊／生命／防禦改依三項總點數計價，批次強化與價格預覽同步。
  - **兩套配點**：小怪與 Boss 各一套攻擊／生命／防禦，Boss 配點由玩家啟用，每 10 關自動套用；新增自由點與重新配點（首次免費，之後 10%）。
  - **Boss 特性**：第 20 關起循環岩甲／裂傷／重擊／再生，並加入各關 Boss 攻擊倍率；直接命中與延遲遠程命中共用同一份規則。
  - **精英怪**：第 15、25、35… 關；擊敗多得 3 素材。
  - **一般怪攻擊**：S51–S144 額外提高，最多 `×1.35`。
  - **介面**：血條下方的特性列、下一隻 Boss 特性預告、角色頁配點分頁與重新配點確認。
  - **順手修正**：匯入存檔與重新開始時清空 `pendingEnemyHits`，避免上一場的遠程攻擊打到新角色；匯入時一併清除未完成的傳送；缺少強化等級的損壞存檔可正常載入。
  - **`verify.mjs`**：模擬拆到 `scripts/balanceSim.mjs`，全部呼叫正式函式，並加入戰敗後農怪重試、兩套配點與只點攻擊的玩家；新增共用價格、總點數、費用、舊存檔、特性與精英檢查。門檻變更見下方。
- **影響模組**：`shared/{types.ts,ui/AppShellHud.tsx}`、`modules/hero/{heroBuilds.ts,HeroBuildBar.tsx,UpgradeRow.tsx,heroBuilds.css}`（新）與 `{heroData,heroSlice,index}.ts`、`HeroPanel.tsx`、`modules/enemies/{enemyTraits.ts(新),enemyData.ts}`、`modules/health/{EnemyTraitRow.tsx,enemyTrait.css}`（新）與 `{healthMath.ts,EnemyHpHud.tsx}`、`modules/combat/{combatPack,combatEnemyTurn,combatPhases,combatSimulation,combatSlice}.ts`、`modules/save/{saveData,saveSlice}.ts`、`main.tsx`、`scripts/{verify,balanceSim}.mjs`。
- **門檻變更**：1M 減傷 `350k–600k` → `280k–350k`（K 改變，理論值 `312,500`）；「積極玩家 0 敗通關」→「平均配點敗給 Boss 15–28 次後通關」（新設計本來就會卡 Boss；依現行模擬 21 次設定的防退步護欄），兩套配點的 Boss 戰敗須再少至少 25%；Boss `MinHP%` 取消下限 `30%`／`15%`，保留上限 `78%`／`58%`。其他門檻不變。
- **驗證結果**：`npm --prefix rod-idle-3d run build` PASS、`npm --prefix rod-idle-3d run verify` ALL PASSED。真實引擎 5 種子：平均配點 5/5 通關、Boss 敗 16–25 次；兩套配點 5/5、7–15 次；只點攻擊 5/5，但費時約 2 倍以上。
- **交接備註**：尚未推送上線，畫面尚未實機驗收。S150 以後的特性數值未校準；岩甲 Boss 的擊殺時間超出 TTK 目標（見 `BALANCE.md`）。新技能、戰吼調整、裝備特性與重鑄屬於後續階段。

---

## V7.13（2026-12-25）— 有感壓力難度：小怪攻擊、離線上限與 S150 血量
- **改動重點**：
  - **小怪攻擊倍率（`createEnemyForStage`）**：雙怪由固定 `0.62` 改為 S11 `0.62` 漸進至 S35 起 `1.0`；三怪由 `0.45` 提高至 `0.8`。S1–S10 不變。
  - **離線收益（`computeOfflineSummary`）**：新增 `MAX_OFFLINE_LEVEL_GAIN = 2`，以估算擊殺數為上限，經驗、金幣、掉寶一併受限；`紀錄` 分頁文字同步說明。
  - **S150 永凍冰晶巨龍**：`baseHp` `53` → `46`，攻擊不變。
  - **`verify.mjs`**：新增一般關卡 `MinHP%` 與離線 2 級上限檢查；48 小時離線掉寶測試改用 Lv.60 主角，才能產生足夠掉寶驗證背包上限。
- **影響模組**：`modules/enemies/`、`modules/save/`、`scripts/verify.mjs`。
- **驗證結果**：`npm --prefix rod-idle-3d run build` PASS、`npm --prefix rod-idle-3d run verify` ALL PASSED。真實引擎模擬（5 種子）：積極玩家 5/5 通關、0 死，一般關卡平均最低血量 `94%` → `78%`；每 10 關才強化一次者 5/5 通關、平均 4 死。
- **交接備註**：尚未推送上線。`playtest_bot.mjs` 沒有把技能放進配置欄，會誤報 0% 通關，請勿作為難度依據。

---

## 文件維護（2026-12-25）— 新增 Claude 專用入口並修正過時文件
- **改動重點**：新增 `CLAUDE.md`（引入 `AGENTS.md`，只補充 Claude 的替代做法）；新增 `.claude/skills/` 連結，與 `.agents/skills/` 共用同一份 skill；依程式現況修正 `GAME_SPEC.md`（Boss 無時限、離線 24 小時、波次制、技能數值、分頁名稱）與 `GLOSSARY.md`（返回鈕位置、波次制）。
- **影響模組**：僅文件與 skill 連結，未改動遊戲程式。
- **驗證結果**：未執行 build／verify（無程式變更）。
- **交接備註**：skill 只改 `.agents/skills/` 內的正本；新增 skill 時需同步補上 `.claude/skills/` 連結。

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
