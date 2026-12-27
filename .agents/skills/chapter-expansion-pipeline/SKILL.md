---
name: chapter-expansion-pipeline
description: Standard operating procedure for adding new 50-stage chapters (biomes) and Low-Poly 3D monsters/bosses to Rod Idle 3D (《羅德放置 3D》). Enforces the 50-stage Chapter Pack contract, the 9-point monster checklist, CAMPAIGN_MAX_STAGE decoupling, and automated verification via verifyChapterSop.mjs.
---

# Chapter & Monster Expansion Pipeline (`chapter-expansion-pipeline`)

本 Skill 定義《羅德放置 3D》擴充「**50 關生態區章節（Chapter Pack）**」與「**單隻魔物／Boss**」的標準作業程序（SOP）。未來新增第 4 章（S151–200）、第 5 章或任何新魔物，皆必須完整遵守本契約並通過 `scripts/verifyChapterSop.mjs` 自動驗證。

---

## 1. 50 關章節標準包（Chapter Pack）契約

每一個生態區章節固定為 **50 關**（`STAGES_PER_BIOME = 50`），包含 **6 隻一般怪 + 2 隻大 Boss + 1 隻終極大 Boss = 9 隻魔物**。

### 1.1 禁止寫死總關數紅線
- 全專案嚴禁寫死 `150`、`200` 等主線總關數常數。
- 一律從 `src/modules/world/worldData.ts` 引用：
  - `STAGES_PER_BIOME = 50`
  - `BIOME_ORDER: BiomeId[]`（依主線章節順序排列）
  - `CAMPAIGN_MAX_STAGE = BIOME_ORDER.length * STAGES_PER_BIOME`
- 通關判定、破關彈窗、輪迴偏移（`getEndlessCycle`、`StagePicker`）、無盡裝備動態鍛造（`craftingData.ts`）、無盡怪物倍率（`enemyData.ts`）皆必須從上述常數動態衍生。

### 1.2 `worldData.ts` 章節定義契約
每個新 `BiomeDef` 必須提供：
- `id`: 唯一 `BiomeId`（並同步加入 `BIOME_ORDER`）
- `name`: 生態區繁中名稱
- `startStage` / `endStage`: 嚴格連續 50 關（`endStage - startStage + 1 === STAGES_PER_BIOME`），與前一章無縫銜接
- `normalEnemies`: **3 隻基礎一般怪**（用於該章前 10 關 `+1..+10`）
- `majorBoss`: 該章 `+10 / +30` 關大 Boss
- `secondaryMajorBoss`: 該章 `+20 / +40` 關第二大 Boss（雙圍與原大 Boss 對齊，確保已校準的 5 流派平衡表不漂移）
- `megaBoss`: 該章 `+50` 關終極大 Boss
- `getWeatherForStage`: 定義該生態區合理的天氣輪替規則（每 3 關輪替一般天氣，並指定 Major / Mega Boss 天氣）

### 1.3 `FloatingIsland.tsx` 場景與美術紅線
- 地表色票對暗色主角（深藍鋼甲羅德）維持 **`>= 15%` 亮度差**，確保戰鬥主角輪廓清晰。
- 裝飾物件擺放於外圈 **`r = 4.8 ~ 6.8`**，**戰鬥淨空區 `r < 4.5`** 嚴禁擺放遮擋物。
- 凡位於前景（`+Z` 側）的高大物件必須掛載 `useForegroundFade`，避免遮擋手機直屏戰鬥畫面。

### 1.4 `biomeRosters.ts` 10 組陣容契約
- 每章共 **6 隻一般怪**，涵蓋 `rush`（突襲）、`poison`（中毒）、`break`（破甲）、`heavy`（猛擊）四大分工（至少各 1 隻）。
- `BIOME_ROSTERS[biomeId]` 為長度 10 的陣列（每 5 關一組）：
  - 索引 `0, 1`（該章第 `1–10` 關）：固定為 `null, null`（回退使用 `biome.normalEnemies` 基礎 3 怪，保留生態區入場辨識度）。
  - 索引 `2..9`（該章第 `11–50` 關）：每 5 關切換一組 3 隻不同一般怪，**相鄰兩組不得完全重複**，且該章全部 6 隻一般怪皆須出場。

### 1.5 `craftingData.ts` 鍛造配方契約
- 每章固定提供 **3 件配方**（`weapon`、`armor`、`accessory` 各 1 件）。
- 解鎖門檻 `minStage`：
  - 一般章節固定為該章 `startStage + 4`（武器）、`startStage + 4`（防具）、`startStage + 24`（飾品），即 `+5 / +5 / +25` 關（如沙漠 `55/55/75`、冰原 `105/105/125`）。
  - 第 1 章森林教學特例為 `10 / 10 / 25`。
- 圖示路徑強制使用相對路徑 `./icons/<biome>_<slot>.jpg`（由 `arcane-rune-icon-forge` 產出），嚴禁 `/icons/...` 根路徑。

---

## 2. 新增單隻魔物 9 點必補清單

每新增一隻魔物（無論一般怪、大 Boss 或終極大 Boss），必須逐項完成以下 9 個登記點：

1. **`src/shared/types.ts` — `EnemyModelId`**：
   - 於 `EnemyModelId` 聯合型別加入新 ID（命名慣例：`<biome>_<name>`、`boss_<name>`、`mega_<name>`）。
2. **`src/modules/enemies/enemyTemplates.ts` — `ENEMY_TEMPLATES`**：
   - 登記名稱、生態區、階級、`baseHp`、`baseAtk`、`attackInterval`、`goldWeight`、`expWeight`（必要時設定 `opensWithSkill` / `openingAcc`）。
   - 副大 Boss（`secondaryMajorBoss`）雙圍與攻速必須對齊該章原 `majorBoss`，避免破壞數值曲線。
3. **`src/modules/enemies/enemySkills.ts` — `ENEMY_SKILLS` 與 `BOSS_DEBUFF_ROTATION`**：
   - 為新魔物定義專屬技能名稱、倍率、`vfxType` 與特效主色。
   - 若為 Boss（`major_boss` / `mega_boss`），須於 `BOSS_DEBUFF_ROTATION` 登記減益輪替（含空窗格）。
4. **`src/modules/enemies/mobRoles.ts` — `MOB_ROLES`**：
   - 若為一般怪（`tier === 'normal'`），必須指定四分工之一：`rush` / `poison` / `break` / `heavy`（Boss 不設 role）。
5. **`src/modules/enemies/enemyRig.ts` — `ENEMY_RIG_PROFILES`**：
   - 指定 `archetype`、`attackStyle`、`skillStyle`、`meleeLunge`、`skillLunge`、`bobAmp`、`bobSpeed`。
   - **四足與飛行怪防插地紅線**：必須設定 `leanScale: 0.3 ~ 0.5`（一般怪最大 `|bodyRotX| <= 0.23`、Boss `<= 0.15`），防止前傾攻擊時蹄／爪／尾插入地表。
6. **Low-Poly 3D 模型（`src/modules/enemies/*Meshes.tsx` 與 `EnemySilhouette.tsx`）**：
   - 嚴格遵守 `lowpoly-monster-forge/SKILL.md`：
     - 所有 `<meshStandardMaterial>` 啟用 `flatShading`。
     - 面數預算：一般怪 `8–18` meshes、大 Boss `14–22` meshes、終極大 Boss `18–26` meshes。
     - 接地紅線：接地怪最低點 `y = 0 ± 0.02`，下肢顏色與生態區地表高對比；武器／翅膀／四肢父子巢狀連接零懸空。
     - Mega Boss 頭部、眼睛與下顎須低於 `y = 2.85`，避免被頂部血條遮擋。
     - 透過 `EnemySilhouette.tsx` 路由，並確保 `EnemyModel.tsx` 維持 `<EnemySilhouette key={enemyId} enemyId={enemyId} />` 防 R3F 材質洩漏。
     - 單檔嚴格維持 `< 500` 行，新怪群組建議獨立 `*NewcomerMeshes.tsx` 或按章節拆檔。
7. **`src/modules/enemies/bossTraitLook.ts` — `BOSS_BODIES`**：
   - 若為 Boss，必須於 `BOSS_BODIES` 補齊量測後的 `coreRadius`、`shoulder`、`back`、`chest`、`limbs`（`'arms' | 'paws'`）、`fist`、`motes`。
   - 所有 4 種特性（`armor` / `flurry` / `crush` / `regen`）的非 `body` 錨點（如 `rig_core`、`rig_leftArm`、`rig_frontLeftLeg` 等）必須實際存在於模型 JSX 中。
8. **`src/modules/combat/combatVfxQueue.ts` — `ENEMY_RANGED_DELAY_SEC` 與 `ENEMY_CAST_ORIGIN_Y`**：
   - 僅當該魔物 `skillStyle` 為 `ranged_*`（遠程投射／射線）時，設定飛行命中延遲與發射高度 `originY`。近戰怪不設延遲。
9. **`src/modules/enemies/DevMonsterInspector.tsx` — `ALL_ENEMY_IDS` 與自動驗證**：
   - 將新 ID 加入 `ALL_ENEMY_IDS`，確保 `?inspect=1` 檢視器可切換檢視。
   - 執行 `npm --prefix rod-idle-3d run build` 與 `npm --prefix rod-idle-3d run verify`（含 `scripts/verifyChapterSop.mjs` 全量檢核）。

---

## 3. 自動化驗收門檻

每次擴充章節或新增魔物後，必須通過以下全部關卡：
1. `npm --prefix rod-idle-3d run build`：TypeScript 與 Vite 建置零錯誤。
2. `npm --prefix rod-idle-3d run verify`：
   - 0 循環依賴、全 CSS 載入、單檔 `< 500` 行。
   - `verifyChapterSop.mjs`：章節連續性、陣容覆蓋與相鄰去重、配方與 `./icons/...` 路徑、全魔物 9 點完整度、Boss 4 特性錨點 SSR 實測、面數預算、`flatShading`、四足／飛行前傾上限。
   - 5 流派主線平衡模擬全數達標，**不可放寬既有關卡血線、戰敗次數或防刷錢門檻**。
3. 同步更新交接文件：`HANDOFF.md`、`CHANGELOG.md`、`GAME_SPEC.md`、`ART_BIBLE.md`、`BALANCE.md`。
