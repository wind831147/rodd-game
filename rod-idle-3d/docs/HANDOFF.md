# 《羅德放置 3D》AI 交接現況總覽（HANDOFF）

> **最後更新**：2026-12-31（V8.1 Phase 2 — 裝備 6 大章節特殊詞條、每 50 關終極 Boss 結界硬門檻、唯一詞條防誤拆／自動穿戴保護與戰敗／備戰一鍵穿戴破盾引導）
> **線上正式網址**：https://wind831147.github.io/rodd-game/
> **GitHub 倉庫**：https://github.com/wind831147/rodd-game

---

## 1. 專案定位與核心玩法現況

- **類型**：全畫面 3D Low-Poly 放置動作 RPG（一人大劍戰士，底層保留 `party: HeroState[]` 擴充結構）。
- **視角與版面**：第三人稱主角斜後方視角（`1C`）、全畫面 3D 浮空島＋毛玻璃懸浮 HUD（`2B`）；手機端（`<= 640px`）為無框融合頂部 HUD＋滿版 App 式功能頁＋貼底固定 5 分頁 Dock，直式手機自動調寬 `fov`。
- **六生態區與三階敵人（300 關主線＋無盡輪迴）**：
  - `1–50 關` 翠綠森林 → `51–100 關` 灼熱沙漠 → `101–150 關` 永凍冰原 → `151–200 關` 熔岩黑曜火山 → `201–250 關` 幽光星隕古遺跡 → `251–300 關` 雲巔星穹聖殿（`301+` 進入無盡輪迴 `・輪迴II`）。
  - 一般關卡採**漸進多怪群戰制**（`1–5 關` 5 波 × 1 隻 → `6–50 關` 3 波 × 2 隻 → `51+ 關` 2 波 × 3 隻三角陣型；單隻擊倒即時結算掉寶與死亡碎裂，整波清完 `0.55s` `respawning` 呼吸停頓，清關開啟 A → 傳送門 → B 奔跑轉場）。
  - **Boss 攜帶護衛與高壓 Debuff**：每 10 關大 Boss（`S10` 單挑教學、`S20–40` 攜帶 1 名護衛、`S50+` 攜帶 2 名左右翼護衛、`S60+` 岩甲 Boss 單獨出場；血條區提供 `🎯 先清護衛 / 🎯 集火 Boss` 切換，頂部金色血條固定鎖定 Boss，且《裂甲突刺》`sunder_thrust` 永遠優先命中存活 Boss）與每 50 關終極大 Boss；Boss 施放技能依生態區輪替施加高壓 Debuff：**虛弱（攻/速 `-30%`）**、**沉默（封鎖主動與自動技能 `4.5–5.5s`）**、**破甲（防禦 `-35%`）**，搭配約 4 秒反打窗口維持壓迫感與操作節奏。
  - **六大 Boss 特性（V7.14 → V8.0 Phase 2）**：`S20–S150` 維持 `岩甲 → 裂傷 → 重擊 → 再生` 4 特性循環不變；`S160+` 擴展為 6 特性循環 **`⚡ 荊棘 → 🪨 岩甲 → 🔥 狂暴 → 🩸 裂傷 → 🔨 重擊 → 💚 再生`**（荊棘：技能命中非致命反震，防禦／裂甲／不動壁壘可大幅減輕；狂暴：半血以下攻擊與攻速隨殘血線性飆升至 Boss `+50% ATK / +32% 攻速`）。全 18 隻 Boss 模型皆具備 6 特性對應 3D 外觀零件（`bossTraitLook.ts`、`BossTraitParts.tsx`）。
  - **六區全 54 隻生態陣容與舊存檔無損遷移（V8.0 Phase 2）**：六座生態區皆為 **`6 一般怪 + 2 大 Boss + 1 終極大 Boss = 9 隻`**（全遊戲共 **54 隻魔物、18 隻 Boss**）。既有 `#151+` 舊無盡存檔（無 `campaignCap` 或 `< 300`）載入或匯入時於 `restoreProgress` 自動保留全部等級／屬性／金幣／素材／技能／高關卡裝備，並無損對齊至 `#151` 熔岩黑曜火山入口。
  - **精英怪（V7.14）**：第 15、25、35… 關最後一波的第一隻，帶有 5 關後 Boss 的特性，擊敗多得 3 素材。 V7.17 起第 3、5、7、9 關也有，依序教重擊、裂傷、岩甲、再生（`enemies/earlyStages.ts`）；精英放大 1.2 倍並有特性色光環。
  - **AOE 技能定位差異與溫和分攤**：普攻＝單體鎖定 100%；《重劈斬》＝主目標 100%＋周圍 45% 順劈濺射；《旋風斬》＝全場 AOE 溫和遞減分攤（1 隻 100% / 2 隻各 75% / 3 隻各 60%）。
  - **Boss 戰無時間倒數**：純血量與坦度生死對決；陣亡進入 `defeated` 倒地畫面，顯示戰敗報告（輸在哪、最多 3 條附按鈕的建議；開著面板時縮成一行），可在暫停狀態直接強化換裝後選擇再戰（**只有 Boss 關**戰敗後直接重打同一關會技能就緒，按鈕寫「滿血・技能就緒再戰」；一般關寫「滿血再戰」，保留原本冷卻、清除戰吼，否則一直死一直再戰比農怪還賺；**Boss 關**戰敗後改去別關會失去戰吼並重新冷卻，一般關倒下後離開冷卻照舊（V7.19），Boss 戰沒打完就離開則所有技能完整冷卻；農怪時按「挑戰」、選關、走路到 Boss 都不會）或「退回上一關農怪」。
- **RO 式漸進節奏**：
  - 基礎攻速 **`1.04 次/秒`**（參考 RO 剛轉職單手劍士），每級強化 `+0.03`、`aspdLevel` 硬上限 **`48`**（橫跨三區漸進拉升至 `2.45 次/秒`），漸進拉長 TTK（前期小怪 4–6s → 中期 7–11s → 後期 10–15s；大王 18–30s；終極王 28–45s）。
  - 4 段陡峭 RO 經驗曲線（Lv.1–15 快升 → Lv.16–45 穩升 → Lv.46–80 陡升 → Lv.81+ 高等練功），搭配自然回血 **`0.7% maxHp/s`** 與 **`DEF_MITIGATION_K = 2.2`** 相對抗衡減傷。
  - **難度定位（V7.15）**：平均配點的玩家**本來就會卡在 Boss**，農怪升級或準備 Boss 配點後才過關；只點攻擊的玩家明顯更辛苦。`verify.mjs` 以 `scripts/balanceSim.mjs` 模擬五種玩家：無強化（S8 陣亡）、只點攻擊（S20 首敗）、平均配點、兩套配點、只點攻擊並重試（目前數字見 `BALANCE.md` §2）。舊存檔裝備於載入／匯入時經 `normalizeItem` 自動遷移重算並鉗制血量上限；151+ 無盡輪迴的特性、Boss 攻擊與生命倍率沿用同特性最後數值，**尚未校準**。
  - 普通暴擊完全關閉鏡頭晃動防疲勞（僅主動技能與 Boss 技能觸發且具 600ms 節流）；施放技能主角頭頂喊招；戰吼 `0.65s` 完整舉劍咆哮硬直；旋風斬 `1.0s` 慢速迴旋＋3 段依序跳傷。
- **啟動封面與全域導覽**：
  - 每次開啟顯示 3D 待機封面與主目錄（暫停戰鬥模擬），提供「繼續冒險／開始遊戲」、「💾 存檔備份／還原」與「重新開始遊戲（二次確認清檔）」。
  - 右上角「⋯」選單（桌機／手機統一圖示）置頂提供「🏠 回到目錄（無損暫停並返回封面）」、「💾 存檔備份／還原（單手彈窗，附一鍵複製、貼上快捷與即時解碼預覽防呆，開啟期間暫停戰鬥與隱藏 3D 浮字）」與音效開關，並將跳關／天氣／+資源收折於「🔧 預覽與除錯工具 ▾」。
  - 所有非戰鬥功能分頁標題列右上角固定「🏠 返回主畫面」按鈕（不遮擋面板內容）；開啟分頁或彈窗時自動隱藏 3D 傷害浮字；戰敗視窗的「🗺️ 選擇地圖」與頂部關卡膠囊共用 `StagePicker`，任選已到達的關卡農怪，無盡 `#151+` 新增輪迴分頁並顯示「生態區・輪迴II」名稱；Boss 戰中離開需再按一次。
  - **3D 鏡頭與防遮擋（V7.24）**：拖曳鏡頭偏離預設視角時於畫面顯示「🎥 重設視角」浮動鈕，右上角「⋯」選單亦提供「🎥 重設視角」項（經 `cameraResetBus.ts` 通知 `BattleScene.tsx`）；前景樹木／仙人掌透過 `useForegroundFade.ts` 零配置半透明淡化，避免遮擋主角與怪物。
- **五大核心分頁**：
  - **`角色`**：5 屬性總覽（暴擊率超過 `75%` 自動溢出轉暴傷：每 `+1%` 溢出 → `+2%` 暴傷）、金幣強化（全部 **1:1 受角色等級牽制**，顯示 `Lv.X / 上限` 與 `需升級解鎖`）、長按連續強化、點一下左側彈出智慧 `強化10次 / 強化N次`、單項「灌滿 `+N`」與「⚖️ 一鍵平均灌滿」；攻擊／生命／防禦**共用價格**，攻速／暴擊採獨立漸進售價曲線；上方有 `🗡️ 小怪配點`／`👑 Boss 配點` 分頁、自由點、`🔄 重新配點`（首次免費，之後 2%）、下一隻 Boss 卡（特性、配點與推薦技能，按兩次一起換好）；暴擊（49）與攻速（48）達硬上限顯示 `MAX` 鎖定花費；首次開啟分頁顯示引導提示條。
  - **裝備**：左半邊 3 格已穿戴（點擊圖示彈窗查看詳情含 `%` 詞條與特殊詞條說明）＋左下方 `⚡ 一鍵裝備` 與 `♻️ 一鍵分解`（點擊即分解不詢問，旁附 `⚙` 品質設定彈窗，預設僅勾選普通，提供「✨ 一鍵勾選：普通～史詩」快捷與「自動穿戴戰力更高的新掉落裝備」開關 `autoEquipStronger`，且**絕不分解比身上同部位更強的裝備，亦自動保護尚未穿戴於身上的每種特殊詞條最強 1 件**；開啟自動穿戴時不拿無詞條裝覆蓋當前章節破盾裝；裝備分解僅返還金幣、`💎` 素材歸零）；右半邊部位分類＋小格網格（左上角顯示詞條圖示角標）；裝備具「固定值＋百分比雙詞條」＋ **6 大章節專屬特殊詞條**（紫／金裝 100% 必帶、白／藍裝無詞條、同詞條唯一生效不疊加，可破除每 50 關終極 Boss 結界並附溫和平時機能加成，舊存檔紫／金裝經 `normalizeItem` 自動補齊），採**關卡分段掉率**（一般小怪、離線掛機、精英 `1.5×`、大 Boss、終極 Boss 全由 `equipmentData.ts` 單一來源控管，S1–30 絕不越級掉紫／金裝）且數值收斂至總戰力 `15%–25%`（本體佔 `75%–85%` 絕對主導），點選背包裝備展開左右雙欄全屬性與詞條比較（寬 ≥641px 取代左欄，手機在下方；V7.18）（**紅優綠劣**，單件分解唯一詞條保護裝走兩段確認 `確認？含詞條`）；首次開啟分頁顯示引導提示條。
  - **`技能`**：每 10 級漸進解鎖學習（Lv.1 純普攻 → `Lv.2` 重劈斬 → `Lv.11` 旋風斬 → `Lv.21` 戰吼 → `Lv.26` 不動壁壘 → `Lv.31` 裂甲突刺 → `Lv.45` 震地柄擊 → `Lv.60` 蓄力處決斬，維持 3 格主動技能「7 選 3」），上方分頁切換小怪／Boss 兩組技能（V7.19，各有欄位、等級與 Lv.50 專精分支 `variants`、點數相同）；角色達 **Lv.50** 後於每張技能卡免費切換 **A／B 專精分支**（所有 A 分支與既有預設 100% 一致，不重置冷卻）。達標時**不再自動塞入配置欄**，改由底部「技能」分頁脈動氣泡（`👇 點此學技能` / `👇 點此配置技能`）與技能頁內 2 步橫幅引導玩家點擊「✨ 學習技能」並放入 3 格主動技能配置欄（拖曳＋點擊配置／互換／卸下）；單招橫排雙按鈕 **`升級 +1` / `升級 +5`** 並支援穩重節奏**長按連續升級**、剩餘技能點顯示於面板左下角、標題列保留免費重置（4 秒內按兩次才執行）；一般招式上限 **`1 + floor(角色等級 / 2)`**，《不動壁壘》上限固定為 **`Lv.10`**（Lv.1 即 `-55%`，Lv.10 達 `-75%`）。
  - **`製作`**：9 種生態區鍛造配方（具 `minStage` 關卡解鎖門檻、預載圖示無空白框、費用與預期戰力依有效關卡動態計算，永凍冰原配方於 151+ 無盡輪迴隨最高關卡延伸；`💎` 素材改由戰鬥掉落與離線收益供給，裝備分解不再產出素材）；預期戰力優於目前裝備時顯示 `▲ 提升` 角標，較弱的配方要按第二次才鍛造；鍛造成功於頂部顯示 3 秒橫幅含「⚡ 立即穿戴」。
  - **`紀錄`（`📜 冒險紀錄`）**：聚焦於「🌙 離線與背景掛機效率」卡片（預設收合精簡列、線上 45% 效率、支援最高 24 小時離線與切背景／鎖屏補算，僅經驗單次封頂約 `+2` 級，擊殺數／金幣／裝備／素材完整保留、保留 `killsInStage` 原進度且領取回滿血）與視窗自適應「完整戰鬥紀錄」（200 筆上限、聊天室模式最新在最底、預設勾選「自動捲動最新」且手動上滑暫停跟隨、6 大分類：所有／戰鬥／技能／掉寶／經驗值／系統，與主畫面小紀錄框各自獨立篩選）；Base64 存檔碼匯出／匯入已移至右上角「⋯」選單與封面頁共用彈窗。
- **動態天氣與音效**：
  - 4 種 3D 動態天氣（晴朗／雷雨／暴雪／火山；森林一般關已移除火山天氣）同步改變浮空島地板材質（雷雨濕透反光＋水窪、暴雪積雪霜蓋、火山暗色玄武岩＋脈動熔岩邊緣與裂縫）。
  - Web Audio 零素材 17 種分層音效（含手機首次觸控自動解鎖與壓縮器防爆音）。

---

## 2. 模組地圖（`rod-idle-3d/src/`）

| 路徑 | 職責摘要 |
| :--- | :--- |
| `shared/types.ts` / `shared/combatTypes.ts` | 全專案共用 TypeScript 介面與 `GameState` / `GameSlice`（V8.0 將純戰鬥／VFX／日誌／戰敗／導覽型別拆至 `combatTypes.ts`，`EnemyModelId` 維持於 `types.ts` 涵蓋全 27 隻魔物） |
| `shared/devInspectClock.ts` | DEV 專屬虛擬戰鬥時鐘（支援 `1× / 0.25×` 慢動作與凍結幀；正式打包零分配直通 `performance.now()`） |
| `shared/vfxGeometry.ts` | 模組層級快取的純 Three.js 程序化幾何（9 組漸尖菱形月牙 `BufferGeometry`、8 角星芒與起跳環） |
| `shared/format.ts` | 數字／時間／裝備屬性格式化與日誌輔助 |
| `shared/styles/{base,shell}.css` | 全域變數、毛玻璃基底、貼底 Dock 與手機滿版抽屜外殼 |
| `shared/ui/useTimedConfirm.ts` | 兩段確認（4 秒內再按一次才執行；前 0.3 秒的連點不算；呼叫 `press` 的按鈕都要加 `onKeyDown={blockHeldKey}`，避免按住 Enter 自動確認） |
| `shared/ui/useHoldRepeat.ts` | 花錢按鈕：滑鼠按下即執行；觸控放開才執行、滑動取消、長按 0.3 秒連續，連續中滑動超過 10px 或捲動也停止 |
| `shared/ui/useEscLayer.ts` | Esc 一次只關最上層；新的彈窗都要用它，不要自己聽 `keydown` |
| `shared/styles/touchTarget.css` | 按鈕最小高度（電腦 28／手機 36／花錢或破壞性 40），必須最後載入 |
| `shared/ui/AppShellHud.tsx` | 跨模組 `TabDrawer` 路由、`BottomDock` 與強化紅點／提示膠囊 |
| `modules/health/` | 減傷回血公式、主角血條、怪物／Boss 浮空血條、特性列與下一隻 Boss 特性標籤（`EnemyTraitRow.tsx`）、3D 飄浮傷害與擊倒飛字 |
| `modules/hero/` | RO 升級曲線、人物 Slice、兩套配點純邏輯（`heroBuilds.ts`）、依特性放點（`traitBuild.ts`）與介面（`HeroBuildBar.tsx`、`UpgradeRow.tsx`、`NextBossCard.tsx`）、一次重配（`bossPlan.ts`）、零分配動作解算器（`heroCombatPose.ts`）與可動頭／左臂 3D 大劍戰士 |
| `modules/equipment/` | 掉寶與分解公式、6 大章節特殊詞條與終極王結界規則（`equipmentAffixes.ts`）、防誤拆與自動穿戴保護（`bag.ts`）、裝備 Slice（含 `equipAffixItem`）、左右分欄裝備欄、詳情與品質分解彈窗 |
| `modules/skills/` | 7 招技能定義（`skillsData.ts`）、Lv.50 A/B 專精純資料（`skillMasteries.ts`）、技能點與專精 Slice（`skillsSlice.ts`）、配點面板與專精二選一（`SkillCard.tsx`、`skillMastery.css`）、ARPG 正方純圖示冷卻列（`skillIcons.css`）、程式化月牙／星芒／旋風／戰吼／壁壘／突刺／震地／處決 VFX（`HeroSkillVfx.tsx`、`NewSkillVfx.tsx`、`LateSkillVfx.tsx`） |
| `modules/crafting/` | 18 種配方（6 章 × 3 部位）與生態區上限、鍛造 Slice、製作面板 |
| `modules/enemies/` | 54 種怪物模板（`earlyEnemyTemplates.ts` + `lateEnemyTemplates.ts` → `enemyTemplates.ts`）、波次生成（`enemyData.ts`）、技能與 Debuff 輪替表（`enemySkills.ts`）、通用分區陣容表（`biomeRosters.ts`）、6 大 Boss／精英特性規則與公式（`enemyTraits.ts`）、風格動作編排（`enemyChoreography.ts`）、六大體型可動骨架（`enemyRig.ts`）、分區 Low-Poly 模型（`Forest/Desert/Icefield` + `Volcano/Ruins/SanctumEnemyMeshes` + `meshPrimitives.tsx`）、模型路由（`EnemySilhouette.tsx`）、R3F 隔離容器（`EnemyModel.tsx`）、Boss 受擊微閃（`bossFlash.ts`）與 6 特性外觀（`bossTraitLook.ts`、`BossTraitParts.tsx`）、雙邊檢視列（`DevMonsterInspector.tsx`）與 6 種敵方技能特效 |
| `modules/world/` | 6 大生態區與天氣規則（`worldData.ts`）、6×4 天空光影矩陣（`skyMatrix.ts`）、浮空島與傳送門、前期／後期外圈物件（`BiomeProps3D.tsx`、`LateBiomeProps3D.tsx`）、4 大 3D 天氣、無框頂部列與通關橫幅、`useForegroundFade.ts`、`cameraResetBus.ts` |
| `modules/combat/` | 核心模擬迴圈 Slice（單層高倍速子步進）、清波換關組裝（`combatStageAdvance.ts`）、多怪波次與 AOE 分傷（`combatPack.ts`）、敵群獨立回合含狂暴加速（`combatEnemyTurn.ts`）、延遲命中含荊棘反震（`combatPendingHits.ts`）、Boss Debuff 狀態引擎（`combatDebuffs.ts`）、VFX 併發節流與對拍映射（`combatVfxQueue.ts`）、`BattleScene` 總成、交鋒火花／起跳環、戰鬥紀錄、戰敗畫面與戰敗報告、戰敗後自動退關、重新開打、選關 |
| `modules/hd2d/`（**試作，未上線**） | HD-2D 畫面風格，選用時才以 `import()` 下載：把 3D 角色即時算成像素圖的平面（`ActorSprite.ts`、`spriteShaders.ts`）、像素地表（`pixelSurface.ts`）、天空與草叢（`PixelScenery.tsx`）、景深＋光暈＋暗角（`Hd2dPostFx.tsx`、`postShaders.ts`）、鏡頭視角與旋轉範圍（`hd2dView.ts`）、總成（`Hd2dStage.tsx`） |
| `modules/save/` | 24 小時／單次約 2 級上限的離線與背景掛機計算（動態戰力＋自動分解掉寶）、`useOfflineLifecycle` 切背景監聽、Base64 存檔 Slice、單手 `SaveTransferModal` 備份／還原彈窗、封面頁與離線／破關彈窗 |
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

# 架構紅線（0 循環依賴、CSS 完整性、單檔行數）＋ 150 關五種玩家數值回歸（必跑）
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

- **兩套配點的規則（改關卡、存檔或主角屬性前必讀）**：
  - `hero.builds` 是攻擊／生命／防禦的正本；`hero.upgrades` 是「目前套用」的等級。任何會改變 `stage`、匯入、載入或重置的程式，都必須先呼叫 `syncHeroBuild(hero, stage)` 再計算 `maxHp`。
  - 兩套的總點數（含自由點）永遠相等；價格依總點數計算，所以重新配點不會讓強化變便宜。
  - 傷害規則只寫在 `enemyTraits.ts`；直接命中（`combatEnemyTurn.ts`）、延遲遠程命中（`combatPhases.ts`）與 `balanceSim.mjs` 都呼叫同一份函式，不可複製公式。

- **接手必讀補充**：
  - [GLOSSARY.md](./GLOSSARY.md) — 專案專屬術語表與不可推翻的玩家體驗紅線（紅優綠劣、即時一鍵分解、普通暴擊免晃動、技能配置欄等）。
  - [BALANCE.md](./BALANCE.md) — 核心數值公式、RO 節奏目標、150 關模擬基準與新技能比例原則。
  - [.agents/skills/lowpoly-monster-forge/SKILL.md](../../.agents/skills/lowpoly-monster-forge/SKILL.md) — 怪物與 Boss 3D 建模專屬 Skill（含 R3F `key` 防殘留、六大骨架關節與 `?inspect=1` 瀏覽器視覺驗收流程）。
  - [.agents/skills/rod-playtest-telemetry/SKILL.md](../../.agents/skills/rod-playtest-telemetry/SKILL.md) — 雙軌真實引擎試玩與遙測 Skill（改動戰鬥、英雄、裝備、鍛造或敵人數值前後必讀；規範 Helium High 實機 Store 1–150 關多流派／多種子遙測與 Helium Medium 實機瀏覽器試玩驗證）。
  - [.agents/skills/combat-vfx-choreography/SKILL.md](../../.agents/skills/combat-vfx-choreography/SKILL.md) — 雙邊戰鬥動作編排與純 Three.js 程式化 VFX Skill（含快取幾何、對拍同步、Z 軸分層、線性 PBR 蓄力發光與手機直式防遮擋紅線）。
  - [.agents/skills/combat-visual-critic/SKILL.md](../../.agents/skills/combat-visual-critic/SKILL.md) — 獨立戰鬥視覺評論員與量化驗收 Skill（定義 `?inspect=1` 慢動作／凍結幀契約、雙視口截圖矩陣與 100 分制 `>= 85` 通過門檻）。
  - [.agents/skills/chapter-expansion-pipeline/SKILL.md](../../.agents/skills/chapter-expansion-pipeline/SKILL.md) — 50 關章節與魔物擴充標準流程 Skill（Chapter Pack 契約、新增魔物 9 點必補清單、`CAMPAIGN_MAX_STAGE` 解耦與 `scripts/verifyChapterSop.mjs` 自動驗證）。
- **畫面風格切換（試作，`feat/hd2d-style-trial`，等使用者比較後決定去留）**：
  - 「⋯」選單的「畫面風格」切換 `3D`／`HD-2D`；狀態在 `shared/renderStyle.ts`，存在獨立鍵 `rod-idle-3d-render-style`，不進主存檔與存檔碼。網址 `?style=hd2d`／`?style=3d` 優先於上次的選擇。預設 3D。
  - `modules/hd2d/` 只能由 `combat/useHd2dModule.ts` 動態載入，**不可靜態引用**，否則 3D 玩家也要下載。下載失敗會留在 3D。
  - 角色仍是同一份 `HeroModel`／`EnemyModel`，放在各自的獨立場景，每秒畫 12 次。新的腳下圈必須放進模型裡的 `<GroundMarks>`，否則在 HD-2D 會被畫進直立的平面；身體群組的名稱 `actor-body` 也不可拿掉（跳躍高度靠它）。
  - 怪物或招式變大時，要同步檢查 `SPRITE_FRAMES`，超出畫框的部分會被切掉。
  - 3D 場景裡的文字（`FloatingDamageNumbers` 的 `<Html>`）大小會隨鏡頭距離縮小。HD-2D 站得遠很多，所以 `distanceFactor` 一律經 `getFactor` 換算（`combat/cameraViews.ts` 的 `getTextScale`），兩種風格的字一樣大；新增場景文字也要這樣做，3D 視角表也在同一檔。
  - 半透明特效不寫深度，景深改看場景圖的 alpha 判斷並保持清晰。因此 HD-2D 的場景物件與天空不可寫入 alpha（`pixelSurface.ts` 的 `keepFocusAlpha`）。
  - 繪製順序靠 `useFrame` 優先序：模型與模擬 0 → 角色圖 1 → 後製 2。正數優先序會關掉 R3F 自動繪製，卸載後自動恢復，所以 3D 模式不可留下任何正數優先序。
- **跳關與預覽工具**：開發伺服器照舊顯示；正式版只有網址加 `?debug=1` 才出現在「⋯」選單，一般玩家看不到。
- **裝備進背包一律走 `addToBag`（`equipment/bag.ts`）**：滿 40 件時分解最弱的一件並給錢，不可再用 `slice` 丟棄。離線結算不看背包空位，視窗與領取都用 `previewOfflineClaim`。
- **會覆蓋進度的動作先備份**：`backupCurrentSave` 回傳 `false` 就必須停止，不可改動任何狀態。復原（`salvageUndo`）與備份（`rod-idle-3d-save-v2-backup`）都不寫進主存檔。
- **顯示用數值不含戰吼與負面狀態（V7.18）**：`getHeroStats` 與角色頁都是；戰鬥自己另外計算。買強化一律經過 `countEffectiveLevels`。
- **技能狀態的正本是 `skillSets`（V7.19）**：`skills[id].level` 與 `equippedSkillSlots` 只是目前套用的那一組。改技能一律走 `skillSets.ts` 的 `withSkillSet`／`syncSkillSet`，切換關卡或配點時會自動套用；玩家的改動用 `changeSkillSets`（Boss 戰中換上的技能從完整冷卻開始）。技能頁的橫幅與「點欄位會放哪一招」都由 `skillGuide.ts` 決定，不可在元件裡另外判斷；`skillPoints` 由等級算出，不可另外加減。學會、冷卻由兩組共用。
- **進入關卡（V7.20）**：選最遠的關一律走 `challengeFurthestStage`（紅色挑戰鈕與選關共用），打贏會前進；選較低的關是農怪。按鈕文字用 `getPickLabel`，寫「挑戰」就一定會前進。
- **換關的等待與血量（V7.21）**：規則只寫在 `combat/stageArrival.ts`，新的換關入口一律走 `startFreshFight`。選正在打的關不可重開（`isAlreadyThere`），否則又能跳過等待、免費補血。最遠關的滿血是借的：`hpBeforeAttempt` 記下出發時的比例，是選填存檔欄位，載入一律經 `readHpBeforeAttempt` 檢查。
- **戰敗後自動退關（V7.22）**：去哪一關只由 `combat/retreatRule.ts` 的 `getRetreat` 決定，畫面、模擬與讀檔共用，不可在別處另算。
  - `autoRetreatAt` 是 `performance.now()` 的時間點（真實時間，與倍速無關），不存檔；`null` 表示等玩家。`startFreshFight` 會清掉它與退關記憶，所以玩家自己選關就重新算起。
  - **分頁隱藏時**：`stepSimulation` 只由 `BattleScene` 的 `useFrame` 呼叫，瀏覽器停止畫格，遊戲就整個停住。回來後的第一步發現時間已過，就退一次；離開滿 60 秒會先出現離線收益視窗，領完才退。
  - 倒下時存的檔（血量 0）由 `restoreProgress` 直接套用同一條規則。沒有 `isFarmingFallback` 欄位的是舊存檔，照 V7.21 重打那一關；`gameStore.ts` 的 `merge` 必須讓缺少的欄位維持 `undefined`，兩者才分得出來。
  - 取消倒數的輸入只在 `AutoRetreatViews.tsx` 的 `createCancelInput` 判斷（剛倒下的前 0.5 秒，任何輸入都不算；那 0.5 秒內開始的按壓，它的 `click` 要到第 1.0 秒後才算；按住不放的重複按鍵一律不算）。新增會蓋住戰敗畫面的視窗時，開啟的動作要直接呼叫 `cancelAutoRetreat`。
  - 退關的四個欄位在每個入口應有的值如下（verify 逐一檢查）。新增入口或欄位時，這張表與檢查要一起改：

    | 入口 | `isFarmingFallback` | `retreatMemory` | `retreatNote` | `autoRetreatAt` |
    | :--- | :--- | :--- | :--- | :--- |
    | 新遊戲、預覽跳關 | `false` | 清空 | `null` | `null` |
    | 重新整理、匯入、還原備份 | 用存檔的 | 用存檔的 | 用存檔的 | `null` |
    | 同上，沒有這些欄位的舊存檔 | `false` | 清空 | `null` | `null` |
    | 打贏進下一關、第 150 關後繼續 | `false` | 清空 | `null` | `null` |
    | 紅色挑戰、選最遠的關 | `false` | 只留挑戰前農怪的關 | `null` | `null` |
    | 選較低的關、「前往農怪」按鈕 | `true` | 清空 | `null` | `null` |
    | 挑戰失敗後再戰 | `false` | 只留挑戰前農怪的關 | `null` | `null` |
    | 回標題再進來、領離線收益 | 不變 | 不變 | 不變 | 不變 |
- **新增怪物**：要補 `EnemyModelId`、樣板、`ENEMY_SKILLS`、`ENEMY_RIG_PROFILES`、模型、`combatVfxQueue` 兩張表與檢視器清單，Boss 另加 `BOSS_BODIES`；verify 會檢查有沒有漏。`opensWithSkill` 用 `getEnemySkillCadence() - 1`，不可寫死。
- **戰鬥計時一律用 `dt`（V7.19）**：`stepSimulation` 內決定勝負的倒數都用 `dt`（含速度），只有頓幀與轉場用真實秒數。
- **小怪分工（V7.23）**：規則與數值全在 `enemies/mobRoles.ts`（純函式，只引用型別）。
  - `ActiveEnemy.role` 只在 `createEnemyForStage` 設定一次，條件是第 11 關起、一般階級、不是護衛、不是精英。其他地方一律看 `role`，**不可**用怪物種類判斷，否則 Boss 護衛會跟著變強。
  - 咬傷（`getBiteShare`、`computeBiteDamage`）加在 `computeEnemyHitDamage` 的結果上，合成同一個傷害數字。直接命中在 `combatEnemyTurn.ts`，飛行中的命中在 `combatPendingHits.ts`（用命中當下的生命計算）。
  - 中毒在 `combatDebuffs.ts` 的 `stepPoison`：依實際經過的秒數扣目前生命的一個比例，永遠不會扣到 0，步長不影響結果。約 2 秒才跳一個綠色數字（`isPoison`），不算「最後一擊」。清完一波或被不動壁壘解除時，用 `showRemainingPoison` 補跳剩下的，所以畫面總和等於扣掉的血；0.4 秒內的兩個數字會合併。新增解除中毒的地方要一起呼叫。
  - 清完一波、倒下、換關、再戰、新遊戲、匯入、重新整理都會清掉中毒與破甲；兩者都不存檔。新增離開戰鬥的入口時也要清 `heroDebuffs` 與 `pendingEnemyHits`。
  - 猛擊的 1 秒預警只改畫面（`HEAVY_WARNING_SECONDS`）。`getTelegraphWindow` 不要動，自動不動壁壘的時機靠它。
  - 離線收益只看敵人的生命與獎勵，不看攻擊，所以沒有跟著改；金幣倍率（`MOB_GOLD_TABLE`）經 `createEnemyForStage` 自動生效。
- **讀檔、匯入、還原共用 `save/loadState.ts` 的 `restoreProgress`**：新增會存檔的欄位時改這一處；`gameStore.ts` 的 `merge` 讓沒有 `skillSets` 的舊存檔由舊欄位轉換，不可拿掉。V7.24 於 `rod-idle-3d-save-v2` 新增持久化欄位 `autoEquipStronger: boolean`（預設 `false`，於裝備 `⚙` 設定開啟後自動穿戴戰力更高的新掉落裝備）與 `focusBoss: boolean`（預設 `false`，Boss 戰可於血條區切換 `🎯 先清護衛 / 🎯 集火 Boss`），皆已於 `rehydrateGameState`（`loadState.ts`）與 `importSaveCode` 提供向下相容預設值。
- **敵人對主角的傷害一律用 `computeEnemyHitDamage`**（壁壘在最後一步）；主角對敵人用 `computeHitOnEnemy`（裂甲與無視護甲都在裡面）。
- **底部面板高度**寫在 CSS 變數 `--dock-height`（`BottomDock`），要貼著面板的元素用它，不要寫死像素。狀態列 `.hero-status-row` 高度固定，不可改成有狀態才出現。
- **驗證**：V7.17 的檢查在 `scripts/verifyV717.mjs` 與 `scripts/verifyV717Review.mjs`，V7.18 在 `scripts/verifyV718.mjs`，V7.19 在 `scripts/verifyV719.mjs` 、`scripts/verifyV719Sets.mjs` 與 `scripts/verifyV719Review.mjs`（測試要直接設定技能時用 `scripts/skillKit.mjs`，兩組一起設），由 `verify.mjs` 呼叫。 V7.20 在 `scripts/verifyV720.mjs`，V7.21 在 `scripts/verifyV721.mjs` 與 `scripts/verifyV721Arrival.mjs`，V7.22 在 `scripts/verifyV722.mjs`，V7.23 在 `scripts/verifyV723.mjs` 與 `scripts/verifyV723Numbers.mjs`（後者寫死核准的數值與怪物雜湊，改 `mobRoles.ts` 時要重跑模擬再一起改）。
- 開發模式下可開啟 `http://localhost:5173/?inspect=1` 使用輕量 **DEV 戰鬥檢視列**（正式打包確認 100% Tree-shake 移除、不污染存檔），支援 **`1× / 0.25×` 慢動作、`📸 Freeze` 凍結幀、`⚔️ 同步交鋒`**、19 隻怪物、4 種天氣、6 種怪物動作與 6 種主角招式觸發。
- 修改任何功能前，先定位所屬 `src/modules/<domain>/`，只動該模組檔案，並保持單檔 `< 500 行`。
- 若要新增第 2 位夥伴（雙人小隊），`party: HeroState[]` 已預留陣列結構，可從 `modules/hero/` 與 `modules/combat/combatSimulation.ts` 擴充。
- 完成改版後，**務必執行 `npm run build` 與 `npm run verify`，並同步更新本檔與 `rod-idle-3d/docs/CHANGELOG.md`**！
