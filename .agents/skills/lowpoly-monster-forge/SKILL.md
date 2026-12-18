---
name: lowpoly-monster-forge
description: Low-Poly 3D enemy and boss modeling skill for Three.js / React Three Fiber RPGs. Enforces R3F zero-leakage key isolation, grounding and joint-connectivity math, six articulated monster rig archetypes, tiered mesh budgets, biome color contrast, and browser ?inspect=1 visual verification.
---

# Low-Poly Monster Forge (Enemy & Boss 3D Modeling Skill)

Craft crisp, expressive, bright-fantasy RO-style Low-Poly 3D enemies and bosses in Three.js / React Three Fiber (`@react-three/fiber`) with articulated limb animation, zero floating parts, zero material leakage across monster swaps, and 60 FPS mobile performance.

> Scope: **Enemy & Boss 3D models only** (`src/modules/enemies/`). Do not modify hero/party rigs with this skill.

---

## 1. The R3F Zero-Leakage Iron Rule

When swapping between enemy meshes inside a shared wrapper `<group>`, React reconciles child `<mesh>` and `<meshStandardMaterial>` elements **by array index** unless forced to remount. Unset props (`rotation`, `scale`, `emissive`, `emissiveIntensity`, `transparent`, `opacity`, `metalness`, `roughness`) leak from the previous monster onto unrelated body parts of the next monster (e.g., Slime's glowing green core turns the Goblin's right leg green; Goblin's tilted ear rotates the Wolf's torso sideways).

### Mandatory Contracts
1. **Always key the silhouette by `enemyId`**:
   ```tsx
   <group ref={bodyRef}>
     <EnemySilhouette key={enemyId} enemyId={enemyId} />
   </group>
   ```
2. **Cache original emissive state per mounted mesh**: On `enemyId` change, reset any emissive override state and never rely on stale `material.userData` from a previous enemy.
3. **Never share mutable material instances across different enemy templates** without resetting emissive overrides cleanly on unmount/swap.

---

## 2. World Coordinate System, Grounding & Size Tiers

All enemies render in local space inside `EnemyModel` placed at `(0, 0, -2.2)` facing `+Z` toward the hero at `(0, 0, 2.2)`:

| Rule | Specification |
| --- | --- |
| **Forward Direction** | `+Z` faces the Hero; `-Z` is the monster's back/tail; `-X` is monster's right (viewer's left when facing it? Note: facing `+Z`, `+X` is monster's left, `-X` is monster's right). Keep left/right symmetric (`±X`). |
| **Ground Plane (`y = 0`)** | Every grounded monster's lowest foot/paw/root/base geometry **must touch `y = 0`** (`centerY - halfHeight ≈ 0`, tolerance `±0.02`). Only explicitly floating archetypes (`floating`, e.g., `ice_wisp`) may hover above `y = 0`, and should include a subtle ground anchor/shadow ring or downward crystal taper. |
| **Normal Monster Height** | `1.0 ~ 1.45` units (clear readable silhouette against Hero `1.65`). |
| **Major Boss Height** | `2.4 ~ 2.85` units (plus glowing core + single rotating floor aura ring). |
| **Mega Boss Height** | `3.4 ~ 4.05` units (plus glowing core + crown/horns + dual counter-rotating floor aura rings). |
| **Melee Lunge Clearance** | Hero stands at `z = 2.2`, Monster at `z = -2.2` (distance `4.4` units). Scale melee lunge offset by tier/depth (`normal: +2.45`, `major_boss: +2.05`, `mega_boss: +1.65`) so large bosses stop cleanly in front of the hero without clipping through the hero's chest. |

---

## 3. Tiered Mesh Budgets, Shading & File Modularity

1. **Art Style**: Bright fantasy RO-inspired Low-Poly — crisp faceted silhouettes, clean color blocking, expressive glowing/contrasting eyes, playful-yet-distinct normals, imposing bosses.
2. **Shading**: Every `<meshStandardMaterial>` MUST enable `flatShading`. Use low-poly primitives (`boxGeometry`, `coneGeometry`, `cylinderGeometry`, `dodecahedronGeometry`, `icosahedronGeometry`, `octahedronGeometry`).
3. **Tiered Geometry Count Ceiling** (per monster, excluding floor aura rings):
   - **Normal Enemy**: `8 ~ 18` meshes
   - **Major Boss**: `14 ~ 22` meshes
   - **Mega Boss**: `18 ~ 26` meshes
4. **Module File Budget**: Split enemy meshes by biome (`ForestEnemyMeshes.tsx`, `DesertEnemyMeshes.tsx`, `IcefieldEnemyMeshes.tsx`) so every file stays well under **500 lines**.

---

## 4. Zero-Floating-Parts & Anatomical Connectivity Rules

Every monster must pass a strict structural audit before shipping:

1. **No Detached Weapons or Shields**: Clubs, spears, staffs, axes, shields, and pincers MUST be nested inside a connected arm/hand pivot `<group>` whose shoulder overlaps the torso by at least `0.04` units.
2. **Every Grounded Creature Needs Real Limbs/Base**:
   - Bipeds (`goblin`, `mummy`, `yeti`, `knight`, `boss_moss_golem`, `boss_frost_giant`): 2 distinct legs with feet/boots grounded at `y = 0`, plus 2 connected arms attached at shoulders.
   - Robed/Colossal Anchors (`boss_sand_pharaoh`, `mega_world_treant`): flared skirt/root base reaching `y = 0` with root toes or sculpted base trim, plus 2 full connected arms.
   - Quadrupeds (`forest_wolf`, `mega_sun_sphinx`, `mega_frost_dragon`): 4 distinct grounded legs/paws with shoulder/haunch volume, head + snout/jaw, and tail.
   - Crawlers / Arachnids (`desert_scorpion`, `desert_beetle`): 6 grounded angled legs (3 per side) connecting into the carapace, plus head/eyes/mandibles or pincer arms.
3. **Expressive Focal Point (Eyes / Face)**: Every creature MUST have readable eyes, glowing visor, or face markings facing `+Z` so the player immediately reads where the monster is looking from the default 3/4 camera `[-3.2, 3.6, 7.2]`.
4. **Biome Floor Contrast Rule**: Never color a monster's lower legs or feet the same shade as its biome ground:
   - **Forest (`#4ade80` grass)**: Use dark leather boots, bark brown (`#5c3a21`), slate charcoal (`#334155`), or bone wraps — avoid flat bright green leg blocks.
   - **Desert (`#f59e0b` sand)**: Contrast warm gold/ochre bodies with dark bronze (`#451a03`), obsidian/lapis (`#1e3a8a`), or crimson accents on feet/claws.
   - **Icefield (`#f1f5f9` snow)**: Ground pale snow/ice creatures with deep navy (`#1e3a8a`), dark slate (`#334155`), or saturated glacier cyan (`#0284c7`) hooves/boots/claws.
5. **Nested Multi-Segment Wings/Arms & Z-Rotation Sign Rule**:
   - NEVER place outer wing slabs or forearms as sibling meshes with guessed world offsets — always nest the outer segment inside a child `<group>` anchored at the inner segment's tip, and add a shoulder/elbow hub overlapping the torso!
   - Remember Three.js right-hand Z-rotation on horizontal wings: for `-X` (left wing), **negative `rotZ`** lifts the tip UPWARD; for `+X` (right wing), **positive `rotZ`** lifts the tip UPWARD.
6. **Mega Boss HUD Framing Clearance**: From the default camera `[-3.2, 3.6, 7.2]` looking at `[0, 1.0, -0.4]`, the top-center Mega-Boss HP card covers world heights above `y ≈ 3.05` at `z = -2.2`. Keep Mega Boss **heads, eyes, and jaws below `y = 2.85`** (or craned forward in `+Z`) so faces remain 100% unobstructed beneath the HP bar.
7. **Dark-Weather Silhouette Readability**: For dark-colored bosses that appear in `volcano` or `rain` weather, include subtle low-intensity emissive trim (`0.2–0.3`) or lighter belly/chest plates so the torso silhouette never merges into dark volcanic basalt.

---

## 5. Six Articulated Rig Archetypes (`rig_*` Naming Contract)

To achieve smooth, zero-allocation articulated animation in `EnemyModel.tsx`, place pivot `<group>`s **at the anatomical joint** (hip, shoulder, neck, wing root, tail base) and tag them with standard `name` attributes. `EnemyModel` scans the mounted monster **once** on `enemyId` change, captures each joint's rest rotation/position, and drives additive animations in `useFrame`.

### Standard Pivot Names
| Pivot Name | Anatomical Anchor | Driven Animation |
| --- | --- | --- |
| `rig_body` | Torso / main upper body (optional) | Breathing, crouch, rear-up |
| `rig_head` | Neck joint | Idle look/nod, attack snap, roar tilt |
| `rig_jaw` | Lower jaw hinge | Snarl/bite/roar open during telegraph & skill |
| `rig_leftLeg` / `rig_rightLeg` | Biped hip joints | Stride during spawn/walk, stance brace on attack |
| `rig_frontLeftLeg` / `rig_frontRightLeg` | Quadruped front shoulders | Stride, paw swipe / rear-up during skill |
| `rig_backLeftLeg` / `rig_backRightLeg` | Quadruped rear hips | Opposite-phase quadruped gait |
| `rig_crawlLeft` / `rig_crawlRight` | Grouped left/right crawler legs | Alternating scuttling wave |
| `rig_leftArm` / `rig_rightArm` | Left/right shoulder joints | Idle sway, wind-up raise, melee cleave/smash, skill slam |
| `rig_leftWing` / `rig_rightWing` | Wing roots on back | Rhythmic flapping (faster on telegraph/skill) |
| `rig_tail` / `rig_tailTip` | Tail base & stinger/tip | Swaying idle, whip forward on attack/skill |
| `rig_core` | Glowing crystal/heartwood/slime nucleus | Pulsing scale & slow spin |
| `rig_orbitA` / `rig_orbitB` | Floating shards/wisps | Counter-orbiting hover motion |

### Six Archetype Profiles (`EnemyRigArchetype`)
1. **`slime`**: Elastic squash-and-stretch jiggle on `rig_body`, floating inner `rig_core`.
2. **`biped`**: Counter-swinging `rig_leftLeg`/`rig_rightLeg`, weapon-hand `rig_rightArm` wind-up & slash, off-hand `rig_leftArm` shield/balance, subtle `rig_head` bob.
3. **`quadruped`**: 4-leg diagonal gait (`frontLeft + backRight` vs `frontRight + backLeft`), snapping `rig_jaw`, wagging/whipping `rig_tail`.
4. **`crawler`**: Alternating scuttling `rig_crawlLeft`/`rig_crawlRight`, snapping pincer arms (`rig_leftArm`/`rig_rightArm`), whipping arched `rig_tail` / `rig_tailTip`.
5. **`floating`**: High-amplitude smooth hover (`y` bob), counter-rotating `rig_orbitA`/`rig_orbitB`, pulsing `rig_core`.
6. **`winged_colossus`**: Heavy breathing `rig_body`, powerful wingbeats (`rig_leftWing`/`rig_rightWing`), grounded quadruped/colossus legs, roaring `rig_jaw`, sweeping `rig_tail`, pulsing `rig_core`.

### Zero-Allocation `useFrame` Rule
- NEVER call `new THREE.Vector3()`, `new THREE.Euler()`, or `setState` inside `useFrame`.
- Store captured joint refs and rest tuples (`[rx, ry, rz]`, `[px, py, pz]`) in a single `useRef` updated only when `enemyId` changes.

---

## 6. Mandatory Visual Verification Workflow (`?inspect=1`)

Before finalizing any new or updated monster model, verify every change live in the browser:

1. Start local dev server (`npm run dev`) and open `http://localhost:5173/?inspect=1`.
2. Cycle sequentially through **every affected monster** (especially back-to-back swaps like `forest_slime -> forest_goblin -> forest_wolf`) to verify:
   - **Zero R3F leakage**: No inherited glow, transparency, tint, or stray rotation on limbs/torso.
   - **Grounding**: Feet/paws/roots rest cleanly on the island surface (`y = 0`) without floating or sinking.
   - **Connectivity**: Orbit camera around front, 3/4, and side angles to confirm zero detached arms, weapons, shields, wings, or tails.
   - **Combat states**: Trigger **Melee**, **Skill**, and **Hit** in the inspector bar; confirm expressive limb animation, clean hero clearance (no clipping into the hero), and aligned VFX.
   - **Biome & Weather readability**: Verify silhouette contrast under Sunny, Storm, Blizzard, and Volcanic lighting.
3. Run `npm --prefix rod-idle-3d run build` and `npm --prefix rod-idle-3d run verify` (zero circular deps, `< 500` lines/file, 150-stage regression pass).
