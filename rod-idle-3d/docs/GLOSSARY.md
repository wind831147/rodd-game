# 《羅德放置 3D》專案專屬術語表與設計紅線（GLOSSARY）

> **用途**：統一開發者與 AI 之間的溝通詞彙，並明文化「不可隨意推翻的玩家體驗偏好（Do-Not-Break）」。  
> **使用原則**：凡本表列出的術語與紅線，後續任何改版均須嚴格遵守，**禁止 AI 以「常見慣例」擅自改回相反行為**。

---

## 1. 不可推翻的玩家專屬偏好紅線（Do-Not-Break）

| 紅線名稱 | 程式對應 | 強制規則（絕對不可擅改） | 所屬模組 |
| :--- | :--- | :--- | :--- |
| **紅優綠劣** | `.equip-stat-diff.diff-better` / `.diff-worse` | 裝備雙欄比較時，**較優數值一律顯示紅色（`#f87171`、`+X ▲`）**、**較劣數值一律顯示綠色（`#4ade80`、`-X ▼`）**。嚴禁改成西方慣例的綠優紅劣。 | `modules/equipment/EquipmentCompareBar.tsx` |
| **即時一鍵分解** | `dismantleRarities` + `handleInstantDismantle` | 點擊「♻️ 一鍵分解」必須**立刻直接分解，不跳二次確認視窗**；品質勾選僅透過旁邊的 `⚙` 小按鈕開啟設定彈窗調整（預設僅勾選「普通」），且設定彈窗內須明示「點一鍵分解將直接分解」。 | `modules/equipment/EquipmentPanel.tsx` |
| **分解復原** | `undoSalvage` / `SalvageUndoBar` | 任何分解後 8 秒內可整批還原，只能一次。金幣或素材花掉、背包放不下時停用並寫原因；不做部分還原。它是事後補救，不是確認視窗。 | `modules/equipment/bag.ts` |
| **滿包自動分解** | `addToBag` | 背包 40 件已滿又得到裝備時，分解最弱的一件：先挑「不比身上強、且非唯一未穿戴特殊詞條保護裝」的裝備，再比顯示戰力；身上穿的與剛鍛造的不算。 | `modules/equipment/bag.ts` |
| **唯一詞條防誤拆與破盾保護** | `getProtectedAffixUids` / `protectAffix` | 尚未穿戴於身上的每種特殊詞條，自動保護背包中該詞條戰力最高的那 1 件：一鍵分解與滿包自動分解絕不誤拆，手動單件分解走兩段確認（`確認？含詞條`）；開啟 `autoEquipStronger` 時，絕不拿無詞條裝備覆蓋當前章節破盾裝。 | `modules/equipment/equipmentAffixes.ts`、`bag.ts` |
| **進度備份** | `backupCurrentSave` / `restoreBackup` | 匯入、重新開始、還原之前自動存在本機，最多 3 份。存不進去或讀回來不一致就停止，不動目前進度。 | `modules/save/saveBackup.ts` |
| **普通暴擊免晃動** | `combatSimulation.ts` / `lastShakeAt` | **普通普攻暴擊嚴禁觸發鏡頭晃動（防視覺疲勞）**；鏡頭震動僅保留給**主動技能命中**與**敵方／Boss 技能**，並強制加 `600ms` 節流冷卻。 | `modules/combat/combatSimulation.ts` |
| **技能等級靠名稱右側** | `.skill-card-name-group` | 技能頁卡片中，`Lv.X` 徽章必須緊貼在**技能名稱正右側**，禁止拆到卡片最右端造成視線跳躍。 | `modules/skills/SkillsPanel.tsx` |
| **冷卻灰階留清晰字** | `.skill-btn.on-cd` / `.skill-btn-bg` | 底部技能列冷卻中按鈕需對背景與進度掃描層套用**灰階濾鏡**強化冷卻感，但技能名稱與倒數秒數文字層（`z-index: 2`）必須保持高對比 100% 清晰可讀。 | `modules/skills/skills.css` |
| **標題列返回鈕** | `.drawer-header-home-btn` | 所有非主戰鬥畫面的功能分頁（角色、裝備、紀錄、技能、製作），標題列右上角皆須保留固定「🏠 返回主畫面」按鈕。 | `shared/ui/AppShellHud.tsx` |
| **分頁命名「裝備」** | `TABS` (`id: 'items'`) | 底部導覽列與分頁標題一律稱作 **`裝備`**（不再稱作「裝備欄」或「物品」）。 | `shared/ui/AppShellHud.tsx` |
| **兩段確認** | `useTimedConfirm` | 只用於**技能重置、鍛造較弱裝備、Boss 戰中選關離開、單件分解比身上強／傳說／唯一詞條保護的裝備、匯入存檔、還原備份**：第一次按改變按鈕文字，4 秒內再按才執行。一鍵分解**不得**套用。 | `shared/ui/useTimedConfirm.ts` |

---

## 2. UI 區塊與介面互動術語

| 中文術語 | 程式代號 / 元件 | 精確定義 | 所屬模組 |
| :--- | :--- | :--- | :--- |
| **封面主目錄** | `TitleScreenOverlay` / `showTitleScreen` | 每次開啟遊戲顯示的全畫面標題覆蓋層；期間背景 3D 浮空島待機展示但**暫停戰鬥模擬**，提供「繼續冒險／開始遊戲」與「重新開始遊戲（二次確認清檔）」。 | `modules/save/` |
| **裝備頁（左右分欄）** | `EquipmentPanel` | 左欄為 3 格已穿戴裝備＋左下方「一鍵裝備／即時一鍵分解＋⚙」；右欄為部位分類頁籤＋小格背包網格。 | `modules/equipment/` |
| **雙欄比較（面板）** | `EquipmentCompareBar` | 點選背包裝備後出現的左右對照區。**寬 ≥641px 時取代左側的已穿戴欄（V7.18），背包維持高度；手機在下方展開**。左＝目前同部位已裝備、右＝點選的背包裝備，逐項顯示屬性差值（紅優綠劣），單件「裝備／分解」位於右側下方。 | `modules/equipment/` |
| **技能組** | `skillSets.{mob,boss}` = `{ slots, levels }` | 小怪與 Boss 各一組技能欄與技能等級（V7.19），點數總量相同，跟著配點自動切換。`skills`、`equippedSkillSlots` 是目前套用的那一組，**只能透過 `skillSets.ts` 改**，直接改會被下一次切換蓋掉。學會的技能與冷卻兩組共用。 | `modules/skills/skillSets.ts` |
| **技能配置欄** | `equippedSkillSlots` (長度固定 3) | 位於「技能」分頁上方的 **固定 3 格主動技能欄位**；支援桌機／手機拖曳與點擊配置、互換、卸下。僅已放入此欄的技能會在戰鬥中施放。 | `modules/skills/` |
| **底部技能列** | `SkillActionBar` | 主戰鬥畫面底部 Dock 上方顯示的 3 格戰鬥快捷施放列＋「自動施放 ON/OFF」鈕，1:1 對應「技能配置欄」。 | `modules/skills/` |
| **製作升級角標** | `.recipe-upgrade-badge` (`▲ 提升`) | 製作分頁中，依 `getRecipePreviewPower` 比較配方預期戰力與目前同部位裝備；預期更強時於圖示角落顯示 `▲ 提升`，否則標註「低於現有裝備」。 | `modules/crafting/` |
| **智慧強化 +10** | `computeBulkUpgrade` / `.upgrade-bulk-btn` | 角色強化頁點一下某屬性後，於其左側彈出「強化10次」（金幣不足 10 次則自動顯示「強化N次」），並支援長按連續強化。 | `modules/hero/` |
| **選關（選擇地圖）** | `StagePicker` / `selectFarmMapStage` | 戰敗畫面的「🗺️ 選擇地圖」與頂部關卡膠囊共用，可挑選已到達的關卡：較低的關進入**農怪模式**，最遠的關是真的挑戰、打贏會前進（V7.20）。選正在打的關顯示「正在這一關」且不能按（V7.21）。 | `modules/combat/` |

---

## 3. 戰鬥、技能與關卡狀態術語

| 中文術語 | 程式代號 | 精確定義 | 所屬模組 |
| :--- | :--- | :--- | :--- |
| **推關模式** | `isFarmingFallback: false` | 正常推進進度：一般關清完該關所有波次或擊敗 Boss 後自動進下一關並更新 `maxStageReached`。 | `modules/combat/` |
| **農怪模式** | `isFarmingFallback: true` | （V7.18 起不稱「安全」：這裡也可能倒下。）退回低關卡或透過「戰敗選地圖」切換後的狀態；清完該關波次後循環留在本關不自動撞下一關王，隨時可點紅色「挑戰」重返 `maxStageReached`。狀態會存檔（V7.22）。 | `modules/combat/` |
| **換關等待** | `getStageArrival` | 沒倒下時手動換關，新的一波要等 0.55 秒（最遠的一般關 1.5 秒）；去較低的關保留血量比例，去最遠的關補滿。倒下後立即滿血（V7.21）。 | `modules/combat/stageArrival.ts` |
| **借來的滿血** | `hpBeforeAttempt` | 手動去最遠關時記下的血量比例（0–1，會存檔）。沒打贏就回較低的關，血量不超過它；打贏、倒下、新遊戲清掉。只在主角站在最遠關時有值（V7.21）。 | `modules/combat/stageArrival.ts` |
| **自動退關** | `getRetreat` / `autoRetreatAt` | 主角倒下後自己去較低的關農怪：農怪倒下等 3 秒，挑戰失敗倒數 15 秒且可取消，前 0.5 秒的點擊不算（V7.22）。 | `modules/combat/retreatRule.ts`、`autoRetreat.ts` |
| **退關記憶** | `retreatMemory` | 連續守不住幾關（`falls`）、在這一關清了幾波（`wins`）、挑戰前農怪的關（`homeStage`）。會存檔；自己選關、打贏或新遊戲就清掉，挑戰時只留 `homeStage`（V7.22）。 | `modules/combat/retreatRule.ts` |
| **退關說明** | `retreatNote` | 左下角可關閉的一行：從哪退到哪、倒下幾次。會存檔（V7.22）。 | `modules/combat/AutoRetreatViews.tsx` |
| **開場技能** | `opensWithSkill` / `openingAcc` | 第一次攻擊就是技能。第 11 關起所有一般小怪都是（V7.23）；精英只有荊背野豬與炸孢菇，Boss 護衛沒有（V7.21）。 | `modules/enemies/enemyData.ts` |
| **不動壁壘** | `iron_bulwark` / `bulwarkRemaining` | 主角 8 秒內敵方**技能**傷害減少 45%–75%，並清除負面狀態。沉默中可放、不佔動作。狀態列第一個徽章。 | `modules/skills/skillCast.ts` |
| **裂甲** | `ActiveEnemy.sunderRemaining` | 被裂甲突刺命中的敵人，護甲與再生減少 60%，6 秒，不疊加。標籤在敵人血條內。與敵人施加給主角的「破甲」是兩回事。 | `modules/enemies/enemyTraits.ts` |
| **動作硬直** | `heroActionLockRemaining` | 施放特定演出型技能（如《戰吼》`0.65s`）時，**僅暫停主角普攻與其他技能施放**，敵人攻擊與回血照常進行；動作結束後才接續後續戰鬥。 | `modules/combat/`、`modules/skills/` |
| **頓幀（Hit-stop）** | `hitStopRemaining` | 強力技能命中瞬間的全場短暫定格（約 `0.05s～0.06s`），用以放大打擊重量感，與「動作硬直」不同。 | `modules/combat/` |
| **延遲多段命中** | `pendingSkillHits` | 用於《旋風斬》等持續演出技能，將第 2、3 段傷害依旋轉節奏（`0.34s`、`0.68s`）依序結算與跳字，而非瞬間同時扣血。 | `modules/combat/combatPhases.ts` |
| **頭頂喊招** | `FloatingDamage.isSkillCallout` | 主角施放任一主動技能時，於 3D 主角頭頂 `[0, 2.95, 2.2]` 彈出的招式名稱膠囊（如 `⚡ 重劈斬！`），與怪物頭頂傷害數字錯開。 | `modules/health/FloatingDamageNumbers.tsx` |
| **每 10 級解鎖規則** | `SkillDef.unlockLevel` | 技能漸進解鎖節奏：`Lv.1` 純普攻 → `Lv.2`（首次升級）第 1 招 → `Lv.11` 第 2 招 → `Lv.21` 第 3 招 → `Lv.26` 不動壁壘 → `Lv.31` 裂甲突刺（V7.19）。 | `modules/skills/skillsData.ts` |
| **三階敵人** | `EnemyTier` (`normal` / `major_boss` / `mega_boss`) | 一般小怪（依關卡 第 5 關前 5 波 × 1 隻、之後 3 波 × 2 隻、2 波 × 3 隻）、每 10 關大 Boss（無時間倒數生死戰）、每 50 關終極大 Boss（擊敗觸發生態區世界光柱切換）。 | `modules/enemies/` |
| **A → 傳送門 → B** | `combatPhase: 'walking' \| 'biome_transition'` | 通關後主角實景奔跑進傳送門，在傳送閃光瞬間原子切換關卡／生態區／天氣與下一隻怪物，再從入口跑回戰場。 | `modules/combat/combatPhases.ts`、`modules/world/` |
| **呼吸停頓** | `combatPhase: 'respawning'` | 同關卡清完一波小怪後的 `0.55s` 停頓，搭配 `⚔️ 擊倒！` 飛字，避免新怪瞬間閃現。 | `modules/combat/combatPhases.ts` |
| **天氣連動地板** | `FloatingIsland` (`weather` prop) | 浮空島地表依當前 `weather` 即時切換材質：晴朗原地表、雷雨深色濕潤反光＋水窪、暴雪積雪白霜＋雪堆、火山玄武岩＋脈動熔岩邊緣與裂縫。 | `modules/world/FloatingIsland.tsx` |
| **再戰（Boss 關技能就緒）** | `retryCurrentStage` / `retryFight` | 主角倒下後在戰敗畫面滿血重打，戰吼剩餘時間清除。**只有 Boss 關**技能冷卻歸零；一般關保留原本冷卻，按鈕寫「滿血再戰」。與農怪時的「挑戰」（`retryBoss`）不同：沒有倒下就不重置冷卻。離開由 `leaveFight` 處理：戰敗後改去別關只失去戰吼（並重新冷卻），Boss 戰沒打完就離開則三招完整冷卻。 | `modules/combat/combatSlice.ts` |
| **小怪配點／Boss 配點** | `hero.builds.mob` / `.boss` | 兩套獨立儲存的攻擊／生命／防禦分配，總點數永遠相等。Boss 配點啟用後於每 10 關自動套用；`hero.upgrades` 是目前套用中的結果。 | `modules/hero/heroBuilds.ts` |
| **自由點** | `HeroBuild.free` | 已付費但尚未放入攻擊／生命／防禦的點數，放入免費。來源為另一套購買強化，或重新配點。 | `modules/hero/heroBuilds.ts` |
| **重新配點** | `resetBuild` | 把一套配點的點數全部收回成自由點。首次免費，之後收 2% 累計強化花費；Boss 戰進行中禁止。與技能頁的「免費重置」不同。 | `modules/hero/heroSlice.ts` |
| **依特性放點** | `placeBuildPointsByTrait` | 把某套配點的自由點依 Boss 特性以 `2 / 2 / 1` 放入（V7.16，原為 `1.4`），按下前先顯示各項會加幾點。只動自由點、不收費，與「重新配點」不同。 | `modules/hero/traitBuild.ts` |
| **下一隻 Boss 卡** | `NextBossCard` / `getBossPlan` | 角色頁的備戰卡：特性、對策、是否適合，以及唯一的下一步按鈕。戰敗時講剛輸的那隻 Boss，其他時候講下一隻。頂部 Boss 標籤與戰敗建議會打開它。 | `modules/hero/` |
| **依特性重配** | `rebuildForTrait` | 啟用 Boss 配點、收回、依特性放點一次完成；全部成功或完全不動，費用只扣一次。要按兩次。 | `modules/hero/bossPlan.ts` |
| **零效果強化** | `countEffectiveLevels` | 目前裝備下，下一級不改變任何數值（暴擊率與暴傷都到上限）。不能買、不收金幣，換下暴擊裝備後恢復。 | `modules/hero/heroData.ts` |
| **最佳紀錄** | `bossRecord` | 目前這隻 Boss 的戰敗次數與最低剩餘血量；換 Boss 就重算，打贏就清掉，不存檔。 | `modules/combat/defeatReport.ts` |
| **戰敗報告** | `defeatReport: DefeatReport` | 倒下那一刻的紀錄（Boss 剩血、特性、最後一擊、秒數）。暫態資料，不寫入存檔；再戰、農怪、選地圖、匯入或重新開始時清空。建議依當下狀態即時計算，只列做得到的事，最多 3 條。 | `modules/combat/defeatReport.ts` |
| **特性** | `EnemyTraitId` (`armor` / `flurry` / `crush` / `regen`) | Boss 與精英的專屬規則：岩甲、裂傷、重擊、再生。與 Boss 技能施加的 Debuff（虛弱／沉默／破甲）是兩回事。 | `modules/enemies/enemyTraits.ts` |
| **特性外觀** | `getTraitPieces` / `BossTraitParts` | Boss 模型上標示特性的零件（最多 6 個）：岩板、紅核心與裂痕、橘色重拳、綠核心與光點。只加在 Boss 身上，精英與護衛沒有。 | `modules/enemies/` |
| **Boss 微閃** | `stepBossFlash` | Boss 受擊時提亮原色的短閃光，兩次至少隔 300 毫秒。一般怪仍用原本的暖白受擊高亮。 | `modules/enemies/bossFlash.ts` |
| **小怪分工** | `MobRoleId` (`rush` / `poison` / `break` / `heavy`) | 第 11 關起一般小怪的突襲、中毒、破甲、猛擊（V7.23）。精英、Boss、護衛沒有。小怪的「猛擊」💥 與 Boss 特性「重擊」🔨 是兩回事。 | `modules/enemies/mobRoles.ts` |
| **咬傷** | `getBiteShare` / `computeBiteDamage` | 小怪每次命中另外扣掉的「目前生命」比例，併入同一個傷害數字；血越少扣越少，不會單獨致命（V7.23）。畫面上不用這個詞，紀錄寫「其中 N 點依目前生命」。 | `modules/enemies/mobRoles.ts` |
| **中毒** | `HeroDebuffId: 'poison'` | 6 秒內持續失去目前生命的一部分，不疊加、不會致命；清完一波就解除（V7.23）。 | `modules/combat/combatDebuffs.ts` |
| **精英怪** | `ActiveEnemy.isElite` | 第 3、5、7、9 關與第 15、25、35… 關最後一波第一隻強化小怪；體型 1.2 倍、腳下有特性色光環；階級仍為 `normal`，不施加 Boss Debuff。 | `modules/enemies/enemyData.ts` |
| **裝備特殊詞條** | `EquipAffixId` / `specialAffix` | 6 大章節紫／金裝 100% 附帶的專屬詞條（枯萎印記／破砂貫穿／暖焰護心／鎮火鐵壁／破咒星印／弒神銘文）；白／藍裝無詞條，同詞條唯一生效不疊加，兼具破除對應終極王結界與溫和平時效果。 | `modules/equipment/equipmentAffixes.ts` |
| **終極王章節結界** | `isMegaBossSealActive` | 每 50 關終極大 Boss（含無盡輪迴 `S350/S400…`）自帶的章節結界；未穿戴對應詞條裝備時受創 `-75%`、原始攻擊 `+50%`，穿戴任意 1 件對應詞條裝即立即破除。 | `modules/equipment/equipmentAffixes.ts`、`enemies/enemyTraits.ts` |
