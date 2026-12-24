---
name: combat-vfx-choreography
description: Combat animation choreography, pure Three.js procedural VFX geometry, simulation-to-visual hit sync, and bilateral clash readability skill for Rod Idle 3D (《羅德放置 3D》). Covers Hero and 15-Monster rig choreography, cached BufferGeometry slashes/sparks, pre-emptive wind-up without DPS drift, Z-axis clash layering, tiered telegraphing, and mobile portrait non-occlusion red lines.
---

# Combat VFX & Choreography Designer (`combat-vfx-choreography`)

Design crisp, weighty, zero-asset 3D combat choreography and procedural VFX for **both the Hero and all 15 Enemies** in `rod-idle-3d/` without ever altering 150-stage DPS balance, obscuring Low-Poly silhouettes on mobile portrait screens, or violating 60 FPS `useFrame` rules.

> **Scope**: Hero combat rig & skill VFX (`src/modules/hero/`, `src/modules/skills/`), Enemy combat choreography & skill VFX (`src/modules/enemies/`), shared procedural VFX geometry (`src/shared/vfxGeometry.ts`), and simulation-to-visual sync (`src/modules/combat/`).
> Pair with [lowpoly-monster-forge](../lowpoly-monster-forge/SKILL.md) for mesh/rig geometry and [combat-visual-critic](../combat-visual-critic/SKILL.md) for mandatory visual grading.

---

## 1. Zero-Asset Pure Three.js Procedural VFX Contract

All combat VFX MUST be generated procedurally in pure Three.js — **zero external PNG sprites, zero alpha textures, zero `.glb`/`.gltf` assets**.

### Shared Procedural Geometry Cache (`src/shared/vfxGeometry.ts`)
Construct and export reusable `BufferGeometry` singletons **once at module load** so VFX meshes mount with zero per-cast geometry allocation:

1. **Tapered Crescent Blade (`getCrescentBladeGeometry`)**:
   - Parametric arc sweep with a **diamond cross-section** (sharp leading outer bevel, thin trailing feather edge, tapered head & tail tips) so slashes read as razor-sharp Low-Poly steel arcs rather than flat torus tubes or blunt rectangles.
   - Compute crisp faceted normals (`computeVertexNormals()` on non-indexed or faceted rings) and pair with `flatShading: true`, `side: THREE.DoubleSide`, `depthWrite: false`, `transparent: true`.
2. **StarSpike / Glint Geometry (`getStarSpikeGeometry`)**:
   - Faceted 4-point or 8-point tapered diamond star (`flatShading: true`) for crisp critical glints, bilateral blade-clash sparks, and ranged muzzle flashes.
3. **Reusable Low-Poly Primitives**:
   - Cache shared rings, beveled cones, shard prisms, and impact ripples in `vfxGeometry.ts` whenever reused across multiple slash/skill effects.

### Performance & Modularity Red Lines
- **Zero Per-Frame Allocations**: NEVER call `new THREE.Vector3()`, `new THREE.Euler()`, `new THREE.Color()`, `new THREE.BufferGeometry()`, or React `setState` inside `useFrame`. Mutate `ref.current.position / rotation / scale` and cached `material.opacity / emissiveIntensity` directly.
- **File Budget**: Keep every `.ts` / `.tsx` file within **100–450 lines** (strict hard ceiling **`< 500` lines**). Split shared VFX geometry (`src/shared/vfxGeometry.ts`), VFX concurrency throttling (`src/modules/combat/combatVfxQueue.ts`), and Hero/Enemy VFX renderers cleanly.
- **Zero Circular Dependencies**: Put shared VFX event & choreography types in `src/shared/types.ts` (imported via `import type` only). Pure logic modules must never import React or Three.js components.

---

## 2. Simulation-to-Visual Timeline Sync Contract

Combat must feel tightly choreographed to the exact frame of impact **without shifting DPS, TTK, or 150-stage balance curves**.

### Unified Time Base
- All animation and VFX timestamps (`lastAttackAt`, `lastHitAt`, `lastEnemyAttackAt`, `lastEnemySkillAt`, `createdAt`) MUST use **`performance.now()`** (routed through `getCombatNow()` / `getCombatDelta(delta)` so DEV slow-motion & freeze-frame inspection work cleanly; production builds pass straight through `performance.now()` and raw `delta`).
- **NEVER mix `Date.now()`** with `performance.now()`.

### Pre-Emptive In-Interval Wind-Up (Zero DPS Drift)
- Do **NOT** append extra wind-up wait time onto Hero or Enemy attack intervals.
- Instead, derive normalized pre-emptive telegraph ratios from the **tail of the existing attack cooldown**:
  - `heroWindupRatio` (`0 → 1`): ramps during the final anticipation slice of `heroAttackTimer` before the Hero swing triggers, driving shoulder/blade draw-back and stance coil.
  - `enemyTelegraphRatio` (`0 → 1`): ramps during the enemy telegraph window before an enemy normal attack or skill resolves, driving progressive limb coil, jaw opening, and floor danger-ring contraction.
- Because damage cadence remains governed by the exact same interval timers, `npm --prefix rod-idle-3d run verify` and 150-stage dual regression telemetry stay **100% invariant**.

### Real-Time (`clampedRaw`) Visual-Sync Delays
- When a move has visible travel time before contact, schedule damage/hit-flash/floating-number/SFX resolution using **real-time `clampedRaw` delta** (decoupled from animation stutter, scaled cleanly with battle speed):
  - **Hero Heavy Cleave (leap-slam)**: `0.24s` real-time impact sync so damage, `hitStopRemaining`, ground shockwave, and enemy flinch fire the exact instant the greatsword slams down.
  - **Ranged Enemy Projectiles & Beams**: `0.10–0.28s` travel sync (scaled per projectile distance/archetype: e.g., quick ice shard `0.12–0.16s`, acid arc `0.18–0.22s`, solar beam / frost breath lock-in `0.22–0.28s`) so the Hero's hit-flash and HP dip coincide with projectile arrival at `z = 2.2`.
  - **Whirlwind Multi-Hit**: Preserve staggered `pendingSkillHits` rhythm (`0.34s`, `0.68s`) synced to the 360° blade revolution.

### `3×` Speed & High-ASPD Concurrency Caps (`combatVfxQueue.ts`)
At endgame ASPD or `3×` battle speed, uncapped VFX spawns stack opaque geometry and blur silhouettes. Enforce strict per-category caps and lifetimes in `src/modules/combat/combatVfxQueue.ts`:

| VFX Channel | Concurrency Cap | Behavior on Overflow |
| --- | --- | --- |
| Hero normal / crit slash | Max `2` active | Evict oldest slash; alternate `comboDir` cleanly |
| Active skill VFX (Cleave / Whirlwind / War Cry) | Max `1` per skill type | Refresh/replace same-type instance |
| Enemy melee / skill VFX | Max `2` active | Evict oldest enemy VFX on new cast |
| Clash sparks / hit bursts | Max `2` active | Coalesce / throttle within `<= 60ms` |
| Total `vfxEvents` queue | Hard cap `<= 8` | Drop expired events (`> 1150ms`) every tick |

---

## 3. Arena Z-Axis Layering & Bilateral Clash Visuals

Maintain strict spatial separation along the Z combat axis so the 3/4 camera (`[-3.2, 3.6, 7.2]` looking at `[0, 1.0, -0.4]`) always reads Hero, Clash Zone, and Enemy cleanly without clipping.

```text
  Enemy Anchor      Hero Slash Zone      Mid Clash       Enemy Melee Zone      Hero Anchor
  (0, 0, -2.2)      z = -1.65..-1.9       z = 0.0            z = 1.95          (0, 0, 2.2)
   faces +Z     ◀───────────────────  ⚔️ <=140ms  ───────────────────▶          faces -Z
```

### Mandatory Spatial Layering Rules
1. **Anchor Coordinates**:
   - Hero stands at `(0, 0, 2.2)` facing `-Z`.
   - Enemy stands at `(0, 0, -2.2)` facing `+Z` (`4.4` units separation; grounded at `y = 0`).
2. **Hero Slash Zone (`z = -1.65..-1.9`)**:
   - Focus normal and Heavy Cleave crescent arcs directly in front of the enemy's torso at `z = -1.65..-1.9` so the blade visibly carves into the target without wrapping over the Hero or swallowing the monster silhouette.
3. **Mid-Arena Simultaneous Clash Spark (`z = 0`)**:
   - Triggered whenever both Hero and Enemy attack timestamps fall within **`<= 140ms`** (`|lastHeroAttackAt - lastEnemyAttackOrSkillAt| <= 140`).
   - Spawns a crisp faceted StarSpike cross-burst + radial metallic sparks centered at `(0, ~1.15, 0)` to sell authentic bilateral weapon/claw clashes.
4. **Enemy Melee Hit Zone (`z = 1.95`)**:
   - Place enemy melee strikes, claw swipes, and dark slashes at `z = 1.95` (just ahead of the Hero's chest/shield line) while clamping melee lunge offsets by enemy tier (`normal: 2.30–2.45`, `major_boss: 1.90–2.05`, `mega_boss: 1.45–1.65`) so large bosses never clip through the Hero.
5. **Ranged Stand-Off Firing Lanes (`originY`)**:
   - Ranged attacks (acid spit, solar beam, ice shard, frost breath) keep the monster anchored at stand-off lunge (`0.0–0.6` units) and originate from each monster's exact anatomical emitter height **`originY`** (mouth, staff crystal, floating core, dragon maw) traveling smoothly along `+Z` to Hero chest height (`y ≈ 1.05, z = 2.05`).
6. **Alternating `comboDir` (`+1` / `-1`) & Directional Hit Feedback**:
   - Toggle Hero normal swings between **forehand** (`comboDir = +1`, right-to-left diagonal) and **backhand** (`comboDir = -1`, left-to-right diagonal).
   - Pass `comboDir` into both the slash VFX and hit-reaction layer so tangential hit sparks spray along the blade's exit vector and the enemy flinches/twists in the matching yaw/roll direction.
7. **Subtle Takeoff Dash Rings**:
   - Emit a low-opacity ground dust/dash ring (`y = 0.05`, opacity `<= 0.35`, fast expand + fade) at the attacker's takeoff footprint during Hero leap-slams and heavy enemy lunges to ground movement visually on the island surface.

---

## 4. 15-Monster Style Differentiation & Tiered Telegraphing

Every monster MUST remain grounded at `y = 0` (except `floating` archetype `ice_wisp`), use zero detached parts, isolate mounts via `key={enemyId}`, and express a distinct combat silhouette across all 6 archetypes:

| Archetype | Monsters (IDs) | Normal Attack Style | Skill Style & Emitter (`originY`) |
| --- | --- | --- | --- |
| **`slime`** | `forest_slime` | Elastic squash-coil → spring hop bump | Ranged `enemy_acid` spit arc (`originY ≈ 0.65`) |
| **`biped`** (agile/armed) | `forest_goblin`, `desert_mummy`, `ice_yeti`, `ice_knight` | Shoulder draw-back → weapon cleave / claw slash / sword cross | Melee rush `enemy_dark_slash` or `enemy_slam` (`ice_yeti` overhead pound, `ice_knight` cross-slash) |
| **`biped`** (colossal/caster) | `boss_moss_golem`, `boss_sand_pharaoh`, `boss_frost_giant` | Heavy torso twist → colossal fist/staff sweep | `boss_moss_golem` / `boss_frost_giant`: seismic ground `enemy_slam` / `enemy_frost`; `boss_sand_pharaoh`: stand-off `enemy_solar` staff beam (`originY ≈ 2.05`) |
| **`quadruped`** | `forest_wolf` | Low haunch crouch → fangs-open leap pounce | Fast pounce `enemy_dark_slash` fang tear (`rig_jaw` snap) |
| **`crawler`** | `desert_scorpion`, `desert_beetle` | Scuttle charge → pincer snap (`scorpion`) / horn ram (`beetle`) | `desert_scorpion`: arched tail whip `enemy_acid` (`originY ≈ 0.95`); `desert_beetle`: braced horn charge `enemy_slam` |
| **`floating`** | `ice_wisp` | Rapid orbital spin-up → darting frost bolt | Stand-off `enemy_frost` shard barrage (`originY ≈ 1.25`, counter-spinning `rig_orbitA/B`) |
| **`winged_colossus`** | `mega_world_treant`, `mega_sun_sphinx`, `mega_frost_dragon` | Wing/bough flare + heavy forelimb/root strike (clamped lunge `<= 1.65`) | `mega_world_treant`: rootquake `enemy_slam`; `mega_sun_sphinx`: stand-off `enemy_solar` judgement beam (`originY ≈ 2.15`); `mega_frost_dragon`: stand-off `enemy_frost` aurora breath (`originY ≈ 2.25`, wide `rig_jaw` roar) |

### Tiered Telegraphing Rules (Linear PBR — Never Wash Out Silhouettes)
1. **Normal Attack Telegraph**:
   - **Motion**: Bold anatomical coil (`enemyTelegraphRatio`: arm raised, body crouched, tail cocked, or wings tucked) readable from silhouette alone.
   - **Emissive**: Keep opaque body meshes at **`bodyIntensity = 0`** (restore original albedo); pulse **only** real emissive eyes/cores/runes guarded by `origHex !== 0x000000 && origInt > 0.2` in amber (`0xf59e0b <= 0.65`).
   - **Floor Ring**: None (keep ground clean during routine hits).
2. **Enemy Skill Telegraph**:
   - **Motion**: Exaggerated wind-up pose + jaw roar / rapid wingbeat / core pulse.
   - **Floor Danger Ring**: Crisp contracting ground telegraph ring at **`y = 0.08`** shrinking inward toward the attack lane as `enemyTelegraphRatio` approaches `1.0` (max opacity `<= 0.65`, `depthWrite: false`).
   - **Emissive**: Keep opaque body meshes at **`bodyIntensity = 0`** (restore original albedo immediately on `skill_cast` too!); pulse **only** real emissive eyes/cores/runes (`origHex !== 0x000000 && origInt > 0.2`) in magenta-rose (`0xec4899 <= 0.75`).

---

## 5. Mobile Portrait (`FOV 58°`, `<= 640px`) Non-Negotiable Red Lines

Mobile portrait viewports (`390×844`, `FOV 58°`) compress horizontal framing, making oversized or opaque VFX immediately cover both combatants. Every parameter below is a **hard ceiling**:

| Parameter | Hard Limit / Rule | Rationale |
| --- | --- | --- |
| **Hero Outer Slash Opacity** | **`<= 0.62`** | Keeps tapered crescent sharp without hiding the monster behind a solid wall |
| **Enemy Melee / Dark Slash Outer Opacity** | **`<= 0.78`** | Reads crisply against snow/sand/volcano floors without blinding the Hero |
| **Whirlwind Position & Outer Opacity** | Centered at Hero **`z = -0.35`**, outer opacity **`<= 0.58`** | Keeps Hero silhouette visible inside the vortex on portrait screens |
| **War Cry Pillar Opacity** | **`<= 0.36`** | Communicates buff aura during `650ms` lock without washing out Hero armor |
| **Enemy Hit-Flash** | Warm-white **`0xfff3c4`**, intensity **`<= 0.30`** (empirically tuned from `0.42` ceiling `<= 0.45`), duration **`130ms`** | Preserves pale fur, armor color blocking & eyes (strictly NO full-white washout) |
| **Enemy Telegraph Emissive (Linear PBR)** | **Opaque body `bodyIntensity = 0`**; pulse ONLY real emissive accents guarded by **`origHex !== 0x000000 && origInt > 0.2`** (`0xf59e0b <= 0.65` normal / `0xec4899 <= 0.75` skill); restore `'none'` immediately on `skill_cast` | Three.js defaults `MeshStandardMaterial.emissiveIntensity = 1.0` with `#000000`, so omitting `origHex !== 0x000000` washes out dark Low-Poly bodies into solid pink/orange statues under `ACESFilmicToneMapping` |
| **Normal Crit Camera Shake** | **Strictly `0` (ZERO shake)** | Anti-fatigue red line (`GLOSSARY.md`): sell crits via gold-orange StarSpike glint + enlarged gold-orange damage text + metallic SFX; keep shake (`600ms` throttle) exclusively for Active Skill Hits & Enemy/Boss Skills |
| **Persisted Save Compatibility** | **Zero schema breakage** | Transient choreography state (`heroWindupRatio`, `enemyTelegraphRatio`, `comboDir`, `vfxEvents`, pending visual-sync queues) MUST remain non-persisted; never break `rod-idle-3d-save-v2` or Base64 import/export |

---

## 6. Pre-Delivery Engineering Checklist

Before handing off to `combat-visual-critic` for visual grading:
- [ ] All procedural slash/glint geometries live in `src/shared/vfxGeometry.ts` and are cached once at module load (`flatShading: true`, zero external assets).
- [ ] Zero `new THREE.*()` or React `setState` calls inside any `useFrame`.
- [ ] Every animation/VFX timestamp uses `performance.now()` (via `getCombatNow()`), never `Date.now()`.
- [ ] `heroWindupRatio` / `enemyTelegraphRatio` coil inside existing intervals; `npm --prefix rod-idle-3d run verify` passes 150-stage regression with 0 circular deps and every file `< 500` lines.
- [ ] `combatVfxQueue.ts` enforces concurrency caps at `3×` speed & high ASPD.
- [ ] All mobile portrait opacity ceilings, `0xfff3c4 <= 0.45` (`<= 0.42` target) hit flash, and zero normal-crit camera shake are verified.
