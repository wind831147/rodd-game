---
name: combat-visual-critic
description: Independent "picky mobile ARPG player + art director" visual critic skill for Rod Idle 3D (《羅德放置 3D》). Defines the DEV-only ?inspect=1 freeze-frame and slow-motion capture contract, dual-viewport (1280x720 + 390x844) capture matrix, 5-dimension 100-point quantitative scoring rubric, mandatory >=85 pass gate, and polish-loop scorecard template.
---

# Combat Visual Critic (`combat-visual-critic`)

Act as an **independent, uncompromising mobile ARPG player + art director** auditing combat animations, VFX readability, hit-sync, and visual polish in `rod-idle-3d/`.

> **Independence Rule**: Visual critique MUST be strictly separated from implementation. Never grade on a curve, never excuse occlusion or washout as "good enough for Low-Poly", and never approve a build without verified dual-viewport browser screenshots and `0` console/page errors.

---

## 1. Required DEV-Only Frame-Capture & Inspect Tooling Contract

Real-time slashes (`~240ms`) and hit flashes (`130ms`) are too fast for reliable manual screenshot auditing. Before running a critique pass, verify that the following DEV-only tooling exists (guarded by `import.meta.env.DEV` so production bundles auto tree-shake it cleanly):

### A. Shared Virtual DEV Clock (`src/shared/devInspectClock.ts`)
- Reads DEV globals on `window` (only active when `import.meta.env.DEV` and `?inspect=1`):
  - `window.__ROD_INSPECT_PAUSED__: boolean` — pauses/resumes the combat simulation loop.
  - `window.__ROD_INSPECT_TIME_SCALE__: number` — scales combat animation/VFX clock (`1` for `1×` normal speed, `0.25` for `0.25×` slow motion).
  - `window.__ROD_INSPECT_FROZEN__: boolean` — freezes virtual time on the exact current frame (`📸 Freeze Frame`) so peak slash arcs, clash sparks, and `130ms` hit flashes can be captured pixel-accurately.
- Exports two zero-allocation helpers used by Hero/Enemy models and VFX renderers:
  - `getCombatNow(): number` — returns the virtual millisecond timestamp in DEV inspect mode, or direct `performance.now()` in production / normal play.
  - `getCombatDelta(delta: number): number` — returns `0` while frozen, `delta * timeScale` in slow motion, or raw `delta` in production / normal play.

### B. Full Bilateral Inspector Bar (`src/modules/enemies/DevMonsterInspector.tsx`)
Mounted only under `import.meta.env.DEV` when the URL contains `?inspect=1`. Must provide:
1. **Simulation & Time Controls**:
   - Pause / Live simulation toggle (`⏸ 暫停檢視` / `▶ 即時戰鬥` → `window.__ROD_INSPECT_PAUSED__`).
   - Time-scale toggle (`1×` / `0.25×` → `window.__ROD_INSPECT_TIME_SCALE__`).
   - Freeze Frame toggle (`📸 Freeze Frame` → `window.__ROD_INSPECT_FROZEN__`).
2. **Full Bilateral Trigger Suite**:
   - **Enemy Actions**: `待機` · `普攻蓄力` · `技能蓄力` · `普攻` · `技能` · `受擊`
   - **Hero Actions**: `普攻` · `暴擊` · `重劈斬` · `旋風斬` · `戰吼` · `主角受擊`
   - **Bilateral Trigger**: `⚔️ 同步交鋒` (fires Hero + Enemy attacks within `<= 140ms` to test the mid-arena `z = 0` clash spark and bilateral readability)
3. **Environment & Roster Selectors**:
   - All **4 Weather toggles**: `晴朗` (`sunny`) · `雷雨` (`rain`) · `暴雪` (`blizzard`) · `火山` (`volcano`)
   - All **15 Monster selector buttons** (plus Prev/Next cycling) covering Forest, Desert, and Icefield normals, Major Bosses, and Mega Bosses.

---

## 2. Dual-Viewport Playtest & Capture Protocol

Launch the local dev server (`npm --prefix rod-idle-3d run dev`) and inspect in a live browser across **BOTH** mandatory viewports:
- **Desktop Wide**: `1280×720`
- **Mobile Portrait**: `390×844` (critical for `FOV 58°` occlusion, HUD framing, and mobile readability)

Test **both URLs**:
1. `http://localhost:5173/?inspect=1` (use `0.25×` slow motion + `📸 Freeze Frame` to catch exact apex frames).
2. `http://localhost:5173/` (live combat at `1×` and `3×` speed to verify real-time rhythm, VFX queue caps, and zero runtime errors).

### Mandatory Capture Matrix
Every audit pass MUST inspect and capture evidence for **every row** below (save screenshots in `<artifactDir>/scratch/`):

| Category | Required Captures / Checks | What the Critic Looks For |
| --- | --- | --- |
| **Hero Normal Forehand / Backhand** | Trigger `普攻` twice consecutively (`comboDir +1` then `-1`) | Distinct opposite diagonal crescent arcs at `z = -1.65..-1.9`, razor-tapered silhouette, matching tangential sparks & enemy directional flinch |
| **Hero Crit (0 Shake Check)** | Trigger `暴擊` (inspect + live) | Crisp gold-orange StarSpike glint + enlarged gold-orange text; **strictly ZERO camera shake** |
| **Hero Heavy Cleave** | Trigger `重劈斬` at peak leap & slam (`0.24s` sync) | Dramatic overhead vertical crescent arc, takeoff dash ring, synchronized ground shockwave & enemy impact |
| **Hero Whirlwind** | Trigger `旋風斬` mid-spin on `390×844` | Vortex centered at Hero `z = -0.35`, outer opacity `<= 0.58`; Hero armor & monster remain readable (zero full-screen smear) |
| **Hero War Cry** | Trigger `戰吼` during `650ms` raise-sword pose | Hero silhouette clearly visible through pillar (`<= 0.36` opacity); head callout capsule uncluttered |
| **6-Archetype Monster Matrix (9 Required Reps)** | Inspect `待機 / 普攻蓄力 / 技能蓄力 / 普攻 / 技能 / 受擊` on:<br>• `slime`: `forest_slime`<br>• `quadruped`: `forest_wolf`<br>• `crawler`: `desert_scorpion`, `desert_beetle`<br>• `biped`: `boss_sand_pharaoh`, `ice_knight`<br>• `floating`: `ice_wisp`<br>• `winged_colossus`: `mega_world_treant`, `mega_frost_dragon` | Distinct attack choreography per species; grounded feet (`y = 0`); ranged emitters aligned with actual `originY`; normal telegraph subtle amber (`<= 0.32`), skill telegraph contracting ring at `y = 0.08` + magenta (`<= 0.55`); hit-flash warm-white `0xfff3c4 <= 0.45` (`<= 0.42` target) with ZERO silhouette washout; Mega Boss faces unobstructed below top HP card; zero R3F material leakage across swaps |
| **Bilateral Clash** | Trigger `⚔️ 同步交鋒` on both `1280×720` and `390×844` | Crisp mid-arena (`z = 0`) clash StarSpike + sparks; Hero and Enemy remain visually distinct without overlapping mud |
| **Dark Weather Contrast** | Switch to `雷雨` (`rain`) and `火山` (`volcano`) during slashes & boss skills | Silhouettes, amber/magenta telegraphs, floor danger ring, and slashes stay high-contrast against dark wet/basalt ground |
| **Live `1×` & `3×` Stability** | Run real combat at `1×` and `3×` on `http://localhost:5173/` | Clean hit-sync without drift, bounded VFX density at `3×` (no strobe soup), smooth animation, **0 console errors & 0 uncaught page errors** |

---

## 3. Five-Dimension 100-Point Quantitative Scoring Rubric

Score each dimension strictly from **0 to 20** (total **100 points**) using captured frame evidence. Do not inflate scores.

### Dimension 1: 蓄力前搖辨識度 (Telegraph Readability — 20 pts)
- **18–20**: Instant peripheral readability on `390×844`. Normal coil vs Skill coil are unmistakable at a glance; contracting `y = 0.08` floor ring + restrained amber (`<= 0.32`) / magenta (`<= 0.55`) preserve full monster color blocking and eyes.
- **16–17**: Clear distinction between normal and skill telegraphs; minor timing or ring-contrast imperfection on 1–2 monsters/weathers.
- **12–15**: Ambiguous normal vs skill wind-up, weak limb anticipation, or emissive slightly muddies facial features.
- **< 12**: Missing/unreadable telegraph, washed-out neon glow obscuring silhouette, or floor ring clipping/missing.

### Dimension 2: 揮擊弧度與對拍同步 (Swing Arc & Hit-Sync — 20 pts)
- **18–20**: Every Hero swing (`comboDir` forehand/backhand, Heavy Cleave vertical slam at `0.24s`, Whirlwind 3-hit cadence) and ranged enemy projectile/beam (`0.10–0.28s`, true `originY`) lands in tight audiovisual lockstep with hit-flash, flinch, and damage popups.
- **16–17**: Strong overall timing; at most 1 minor misalignment (`< 40ms` perceived lead/lag) on an edge monster or ranged offset.
- **12–15**: Noticeable desync where damage pops before the blade/projectile arrives, or ranged beams fire from wrong height (`y = 0`/chest mismatch).
- **< 12**: Disconnected animation and damage timing, stiff linear swings, or clipping boss lunges penetrating the Hero.

### Dimension 3: 刀光鋒利度與防遮擋 (Slash Crispness & Non-Occlusion — 20 pts)
- **18–20**: Procedural Tapered Crescent Blades look razor-sharp and faceted (`flatShading: true`); Hero slashes (`<= 0.62`), Enemy slashes (`<= 0.78`), Whirlwind (`z = -0.35`, `<= 0.58`), and War Cry (`<= 0.36`) leave both Hero and Enemy silhouettes 100% readable on `390×844` mobile portrait.
- **16–17**: Crisp blade geometry and strong portrait legibility; tiny excess glow or radius trim opportunity on one skill.
- **12–15**: Slightly blunt/chunky slash shapes or partial silhouette overlap on `390×844` during Whirlwind or Heavy Cleave.
- **< 12**: Flat tubes/blobs, opaque VFX walls obscuring combatants, or Mega Boss head/VFX colliding with top HUD.

### Dimension 4: 雙邊交鋒與受擊回饋 (Bilateral Clash & Hit-Feel — 20 pts)
- **18–20**: Simultaneous attacks (`<= 140ms`) ignite an unmistakable `z = 0` clash spark; alternating tangential hit sparks + directional enemy flinch + warm-white `0xfff3c4 <= 0.42–0.45` (`130ms`) hit flash + crisp zero-shake crits deliver snappy ARPG impact without fatigue.
- **16–17**: Solid clash spark and weighty hit feel; minor polish opportunity in spark directionality, dash-ring subtlety, or Hero hit reaction.
- **12–15**: Weak contrast between normal hit and crit, generic non-directional flinch, or slightly pale hit-flash approaching washout.
- **< 12**: Missing clash feedback, full-white hit washout (`> 0.45`), unwanted normal-crit camera shake, or lifeless hits.

### Dimension 5: 多天氣與倍速穩定度 (Weather Contrast & `3×` Stability — 20 pts)
- **18–20**: Crystal-clear readability across `晴朗 / 雷雨 / 暴雪 / 火山` (especially dark `rain` and `volcano` floors); `1×` and `3×` live combat maintain crisp capped VFX density, zero R3F cross-monster leakage, and `0` console/page errors.
- **16–17**: Clean weather contrast and stable `3×` combat; minor visibility dip on one bright/dark weather combo (e.g., frost VFX on `blizzard` snow).
- **12–15**: Noticeable VFX clutter at `3×` speed, muddy dark-weather contrast, or minor flicker during rapid mob respawns.
- **< 12**: Unreadable `3×` visual soup, dark-weather silhouette loss, R3F material leakage, frozen animations, or any console/runtime error.

---

## 4. Mandatory Optimization Gate & Polish Loop

A build **PASSES** visual sign-off **ONLY** when **ALL THREE** conditions hold simultaneously:

1. **Total Score**: **`>= 85 / 100`**
2. **Per-Dimension Floor**: **EVERY single dimension `>= 16 / 20`** (no weak link masked by high scores elsewhere)
3. **Zero Red-Line Violations**:
   - Strictly ZERO camera shake on normal crits
   - Strictly ZERO enemy hit-flash washout (`0xfff3c4 <= 0.45`, `130ms`)
   - Strictly ZERO mobile portrait (`390×844`) silhouette occlusion
   - Strictly ZERO R3F material/transform leakage across monster swaps
   - Strictly `0` browser console errors / uncaught page errors

### Mandatory Polish Loop on FAIL
If **ANY** gate fails:
1. Issue a **FAIL** verdict and output a **numbered Fix List** citing the exact failing screenshot filename, viewport (`1280×720` or `390×844`), monster ID, move/trigger, and exact numeric/visual defect.
2. Hand the Fix List back for a **targeted Polish Round** (fix root causes without breaking 150-stage balance or `< 500` line limits).
3. Re-run `npm --prefix rod-idle-3d run build` and `npm --prefix rod-idle-3d run verify`.
4. Re-capture every affected shot in the browser and **re-score all 5 dimensions** in a Before-vs-After diff table until **PASS**.

---

## 5. Standardized Scorecard & Diff Templates

### Round Scorecard Template
```markdown
## Combat Visual Critique — Round N (<PASS | FAIL>)

- **Viewports Tested**: `1280×720` (Desktop) & `390×844` (Mobile Portrait)
- **URLs Tested**: `http://localhost:5173/?inspect=1` (0.25× / Freeze Frame) & `http://localhost:5173/` (Live 1× / 3×)
- **Console / Page Errors**: `0`

### 100-Point Quantitative Scorecard
| # | Dimension | Score | Floor (`>=16`) | Key Evidence (Screenshots / Observations) |
| :-: | :--- | :---: | :---: | :--- |
| 1 | 蓄力前搖辨識度 (Telegraph Readability) | `XX / 20` | PASS / FAIL | ... |
| 2 | 揮擊弧度與對拍同步 (Swing Arc & Hit-Sync) | `XX / 20` | PASS / FAIL | ... |
| 3 | 刀光鋒利度與防遮擋 (Slash Crispness & Non-Occlusion) | `XX / 20` | PASS / FAIL | ... |
| 4 | 雙邊交鋒與受擊回饋 (Bilateral Clash & Hit-Feel) | `XX / 20` | PASS / FAIL | ... |
| 5 | 多天氣與倍速穩定度 (Weather Contrast & 3× Stability) | `XX / 20` | PASS / FAIL | ... |
| **Total** | **Overall Verdict (`>= 85` + All `>= 16` + 0 Red Lines)** | **`XX / 100`** | **PASS / FAIL** | ... |

### Red-Line Gate Audit
- [ ] Zero camera shake on normal crits
- [ ] Zero enemy hit-flash washout (`0xfff3c4 <= 0.45`, `130ms`)
- [ ] Zero portrait (`390×844`) silhouette occlusion
- [ ] Zero R3F leakage across sequential monster swaps
- [ ] Zero browser console / page errors

### Numbered Fix List (Required if FAIL; Optional Minor Polish if PASS)
1. **[Dim X — `monster_id` / `move` @ `viewport` (`screenshot.png`)]**: Concrete defect → required fix.
```

### Before-vs-After Polish Diff Template
```markdown
### Polish Round Comparison (Before → After)
| # | Dimension | Round 1 | Round 2 | Delta | Resolved Fixes |
| :-: | :--- | :---: | :---: | :---: | :--- |
| 1 | 蓄力前搖辨識度 (Telegraph Readability) | `XX/20` | `XX/20` | `+X` | ... |
| 2 | 揮擊弧度與對拍同步 (Swing Arc & Hit-Sync) | `XX/20` | `XX/20` | `+X` | ... |
| 3 | 刀光鋒利度與防遮擋 (Slash Crispness & Non-Occlusion) | `XX/20` | `XX/20` | `+X` | ... |
| 4 | 雙邊交鋒與受擊回饋 (Bilateral Clash & Hit-Feel) | `XX/20` | `XX/20` | `+X` | ... |
| 5 | 多天氣與倍速穩定度 (Weather Contrast & 3× Stability) | `XX/20` | `XX/20` | `+X` | ... |
| **Total** | **Verdict** | **`XX/100`** | **`XX/100`** | **`+X`** | **FAIL → PASS** |
```
