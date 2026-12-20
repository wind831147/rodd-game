---
name: rod-playtest-telemetry
description: Dual-track real-engine playtest and telemetry workflow for Rod Idle 3D (《羅德放置 3D》). Use before and after combat, hero, equipment, crafting, or enemy balance changes to drive the real Zustand game store across Stages 1-150, collect multi-persona/multi-seed telemetry snapshots and Base64 save codes, compare before/after diffs, and verify live 3D combat feel in a browser using strict Helium model delegation.
---

# Rod Idle 3D — Dual-Track Playtest & Telemetry Skill (`rod-playtest-telemetry`)

Use this skill whenever calibrating combat numbers, defense mitigation, hero regen/ASPD, equipment scaling, crafting costs, or enemy curves in `rod-idle-3d/`. Always collect a **Before** baseline snapshot before editing formulas, and run an **After** snapshot with identical seeds afterward to produce an objective before-vs-after comparison.

---

## 1. Mandatory Dual-Track Helium Model Delegation SOP

Balance playtesting is split into two strict tracks with explicit model assignments:

| Track | Scope & Deliverable | Mandatory Model | Invocation Mechanism |
| --- | --- | --- | --- |
| **Track 1 — Real-Engine 1–150 Telemetry & Bottleneck Diagnosis** | Runs `scripts/playtest_bot.mjs` across all 4 personas and 5 deterministic seeds (`101,202,303,404,505`), saves JSON snapshot + S50/S80/S100/S150 Base64 save codes, and writes a deep stage-by-stage bottleneck diagnosis (or `--compare` diff report). | **`Gemini Helium (High)`** | Swarm: `model: "gemini-helium-high"`<br>Subagent: `invoke_subagent` (`TypeName: "self"`, `Model: "Gemini Helium (High)"`) |
| **Track 2 — Live Browser Playtest & Visual Feel Observation** | Starts `npm --prefix rod-idle-3d run dev`, plays live from Stage 1 → Stage 10 Major Boss, then imports Track 1's real S50/S80/S100/S150 Base64 save codes via the top-right `⋯ -> 💾 存檔備份／還原` modal to inspect live 3D HP-bar pressure, boss skills, ASPD swing rhythm, and capture screenshots. | **`Gemini Helium (Medium)`** | Swarm: `model: "gemini-helium-medium"`<br>Subagent: `invoke_subagent` (`TypeName: "browser"`, `Model: "Gemini Helium (Medium)"`) |

> **Sequencing Rule**: Run **Track 1 first** so it generates the real S50/S80/S100/S150 Base64 save codes inside the telemetry JSON snapshot, then pass those save codes (or snapshot path) directly to **Track 2**.

---

## 2. Track 1 — Real-Engine Playtest Bot Usage

Script path (CWD-independent; automatically locates `rod-idle-3d/` via `import.meta.url`):
```text
.agents/skills/rod-playtest-telemetry/scripts/playtest_bot.mjs
```

### Personas Simulated Against Real `useGameStore`
1. **`idle_no_upgrade`**: Never upgrades stats/skills, never equips, never crafts; stops on first `defeated` (verifies early-stage wall around Stages 5–10).
2. **`balanced_active`**: Auto-equips best gear, dismantles weaker items, upgrades all 5 stats evenly within `getUpgradeMaxLevel`, distributes skill points evenly within `getSkillMaxLevel`, crafts unlocked biome recipes when `getRecipePreviewPower` beats the equipped slot, and retreats to safe-farm (`retreatToSafeFarm` → bounded farm → `retryBoss`) if defeated. Exports real Base64 save codes at entry to Stages 50, 80, 100, and 150 (seed 1, full HP, `fighting` phase).
3. **`dps_focused`**: True DPS-biased glass-cannon controller — holds gold for offense upgrades (`atkLevel`, `aspdLevel`, `critLevel`) during normal push while keeping `hpLevel / defLevel` lagging (`defTargetRatio` starts at `0.20`), then reactively bumps `defTargetRatio` (`+0.11` per Boss defeat, capped at `0.76`) to catch up HP/DEF during safe-farm retreats. Also exports `saveCodes.glassCannonS30` (seed 1 entry to Stage 30) for live browser defeat-and-recovery testing.
4. **`drops_only_no_craft`**: Same balanced upgrades/equip/retreat behavior, **never** calls `craftRecipe`. Tests bad-RNG drop resilience without crafting.

### CLI Commands

1. **Collect Before Baseline Snapshot** (store under `<artifactDir>/scratch/`):
   ```powershell
   node .agents/skills/rod-playtest-telemetry/scripts/playtest_bot.mjs `
     --seeds 101,202,303,404,505 `
     --out "<artifactDir>/scratch/telemetry_before.json"
   ```

2. **Collect After Snapshot & Print Immediate Before-vs-After Diff**:
   ```powershell
   node .agents/skills/rod-playtest-telemetry/scripts/playtest_bot.mjs `
     --seeds 101,202,303,404,505 `
     --out "<artifactDir>/scratch/telemetry_after.json" `
     --compare "<artifactDir>/scratch/telemetry_before.json" "<artifactDir>/scratch/telemetry_after.json"
   ```

3. **Standalone Diff Comparison (No Re-Simulation)**:
   ```powershell
   node .agents/skills/rod-playtest-telemetry/scripts/playtest_bot.mjs `
     --compare "<artifactDir>/scratch/telemetry_before.json" "<artifactDir>/scratch/telemetry_after.json"
   ```

### Track 1 Deep Diagnosis Checklist (For `Gemini Helium (High)`)
When summarizing Track 1 output, always call out:
- **Tankiness & Regen Dominance**: Flag any Boss checkpoint where `regenVsInDpsPct >= 80%` or `minHpPct > 80%` (standing face-tank syndrome).
- **Lethality & Deadlock Walls**: Flag any active persona (`balanced_active`, `dps_focused`, `drops_only_no_craft`) with `clearRatePct < 100%`, `stuckAt != null`, or excessive farming (`farmSecondsTotal > 600s`).
- **Pacing & Progression**: Check `aspd` ramp timing (avoid hitting cap too early), `upgradeCapRatioPct` (avoid permanent 100% gold overflow in mid/late game), `ttkSec` against RO targets (normal mobs `4–15s`, major bosses `18–30s`, mega bosses `28–45s`), and body-vs-gear share (`atkBodySharePct / defBodySharePct / hpBodySharePct`).
- **Save Code Integrity**: Verify `saveCodes.stages["50" | "80" | "100" | "150"]` are all non-null and decodable before handing off to Track 2.

---

## 3. Track 2 — Live Browser Playtest Checklist (For `Gemini Helium (Medium)`)

1. Start dev server (or reuse running instance):
   ```powershell
   npm --prefix rod-idle-3d run dev
   ```
   Open `http://localhost:5173/` (ensure mobile/portrait or standard desktop viewport is clearly legible).
2. **Fresh Start Live Playtest (Stage 1 → Stage 10 Major Boss)**:
   - Click start from Title Screen, play through early waves, level up, tap stat upgrades, equip dropped gear, and fight the Stage 10 Major Boss (`古樹青苔魔像`).
   - Observe early ASPD swing cadence, skill unlock/cast feel, damage numbers, and Stage 10 boss HP pressure.
3. **Mid/Late/Endgame Real Save Import (Stages 50, 80, 100, 150)**:
   - Open top-right menu **`⋯` → `💾 存檔備份／還原`**.
   - Paste each real Base64 save code from Track 1's JSON (`saveCodes.stages["50"]`, `"80"`, `"100"`, `"150"`) and click import.
   - Watch at least one full enemy skill cycle (and full boss fight where feasible) at each checkpoint:
     - **3D HP Bar Pressure**: Does hero HP visibly dip on normal hits and take chunky impact from Boss skills?
     - **ASPD & Combat Feel**: Does swing speed feel distinct across S10 → S50 → S80 → S100 → S150?
     - **Defeat / Recovery UX** (if hero falls): Confirm `retreatToSafeFarm` / `retryBoss` works cleanly with zero frozen animations or console errors.
   - Capture screenshots of key checkpoints (e.g., S10, S50, S100, S150 boss fights) and save them to `<artifactDir>/scratch/` (or artifact dir for Walkthrough embedding).

---

## 4. Standard Checkpoint Table Format

Always report telemetry using the **14 standard checkpoints**:
- **Boss Stages (7)**: `10, 30, 50, 80, 100, 130, 150`
- **Normal Mob Stages (7)**: `9, 29, 49, 79, 99, 129, 149`

### Standard Single-Snapshot Table
```markdown
| Stage | Lv | UpCap% | ASPD | Mit/Raw% | Hit%HP | Skill%HP | Regen/InDPS% | MinHP% [Worst] | TTK | Body% A/D/H | Lag | Deaths |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- | ---: | --- | ---: | ---: |
| S9 | ... | ... | ... | ... | ... | ... | ... | ... | ... | ... | ... | ... |
| **S10** | ... | ... | ... | ... | ... | ... | ... | ... | ... | ... | ... | ... |
```

### Standard Before-vs-After Comparison Table
```markdown
| Stage | Lv (B→A) | UpCap% (B→A) | ASPD (B→A) | Mit/Raw% (B→A) | Hit%HP / Skill%HP (A) | Regen/InDPS% (B→A) | MinHP% Mean [Worst] (B→A) | TTK (B→A) | Deaths (B→A) |
| ---: | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| S10 | ... | ... | ... | ... | ... | ... | ... | ... | ... |
| S30 | ... | ... | ... | ... | ... | ... | ... | ... | ... |
| S50 | ... | ... | ... | ... | ... | ... | ... | ... | ... |
| S80 | ... | ... | ... | ... | ... | ... | ... | ... | ... |
| S100 | ... | ... | ... | ... | ... | ... | ... | ... | ... |
| S130 | ... | ... | ... | ... | ... | ... | ... | ... | ... |
| S150 | ... | ... | ... | ... | ... | ... | ... | ... | ... |
```

### Target Pressure Benchmarks (Reference)
| Stage Type | Target `MinHP%` | Target `TTK` | Target `Regen/InDPS%` |
| --- | --- | --- | --- |
| Normal Mob (`9, 29, 49, 79, 99, 129, 149`) | `70%–85%` | `4–15s` / mob | `< 75%` |
| Major Boss (`10, 30, 80, 130`) | `45%–65%` | `18–30s` | `< 50%` |
| Mega Boss (`50, 100, 150`) | `20%–45%` | `28–45s` | `< 35%` |
