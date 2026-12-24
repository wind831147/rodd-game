---
name: arcane-rune-icon-forge
description: Arcane Neon Rune / Holographic Glow 2D skill & emblem icon creation skill for Rod Idle 3D (《羅德放置 3D》). Locks Style 10 visual DNA (obsidian backdrop, concentric glowing rune magic circles, luminous holographic weapon/action silhouettes, semantic color palettes, 44px mobile readability, and GitHub Pages relative asset paths) for consistent AI icon generation.
---

# Arcane Neon Rune Icon Forge (2D 技能與徽章作圖 Skill — Style 10)

Generate cohesive, ultra-readable **Arcane Neon Rune / Holographic Glow** 2D RPG skill icons for **Rod Idle 3D (《羅德放置 3D》)** that blend seamlessly into dark-mode glassmorphic HUDs and remain razor-sharp down to `44×44 px` on mobile portrait screens.

> **Canonical Visual Anchor**: Always inspect `references/style_10_anchor.jpg` alongside this file before generating new icons so line weight, rune ring proportions, bloom intensity, and obsidian backdrop tone stay 100% consistent across batches.

---

## 1. Visual DNA (Style 10 Locked Specification)

Every icon generated under this skill MUST obey these 6 visual invariants:

| Dimension | Specification |
| :--- | :--- |
| **Backdrop** | Deep obsidian charcoal-navy (`#0B0E14` → `#121722`) with a soft centered radial aura tinted by the skill's primary hue (never pure flat `#000000` and never bright/white backgrounds). |
| **Framing & Margin** | **1:1 square, full-bleed** for production icons (`public/icons/skills/<id>.jpg`). Keep the entire glowing sigil and VFX inside a **12% safe margin** from all edges so CSS `border-radius` and borders never clip the rune circle. **Do NOT bake thick ornate bezels** into production icons (the HUD CSS owns borders and cooldown frames). |
| **Concentric Rune Ring** | Use glowing **arcane rune arcs / partial magic rings / ground impact sigils** as atmospheric framing that supports the skill's motion—NEVER trap a static weapon inside a rigid symmetrical seal when the skill is a dynamic attack or shout. |
| **Action-First Silhouette** | **Motion & skill identity come FIRST** (occupying **65%–78%** of the frame). Do NOT default to a static upright/diagonal weapon pose. Every skill must visually depict its exact name & effect (e.g., downward ground-shattering cleave, 360° spinning cyclone of 3 blade trails, roaring warrior / booming shockwave + upward buff aura) using sharp holographic energy linework and near-white hot core highlights. |
| **Dynamic Action VFX** | Layer 1 clear motion cue over or around the silhouette (e.g., tapered crescent cleave arc, 3-ring swirling wind vortex, radial shockwave spikes) plus restrained floating energy sparks. Never overcrowd with noisy smoke or clutter. |
| **Zero Text Rule** | **NO text, NO letters, NO numbers, NO watermarks** anywhere in the image. Runic marks inside the magic circle must be purely abstract geometric fantasy glyphs, never readable Latin/CJK characters. |

---

## 2. Semantic Color Palette System

Assign each skill a single dominant neon hue (plus its hot near-white core and dark obsidian aura) so players can distinguish skills purely by peripheral color vision during fast idle combat:

| Skill Archetype | Primary Neon Glow | Hot Core Highlight | Dark Aura Tint | Existing / Example Skills |
| :--- | :--- | :--- | :--- | :--- |
| **Physical Burst / Heavy Strike** | Radiant Amber-Gold (`#FFD166` / `#F59E0B`) | Warm Ivory (`#FFF8DC`) | `#2A1D08` | `heavy_cleave` (重劈斬) |
| **Wind / Multi-Hit / Speed** | Electric Cyan-Ice (`#38BDF8` / `#22D3EE`) | Ice White (`#E0F9FF`) | `#082032` | `whirlwind` (旋風斬) |
| **Buff / Fury / War Roar** | Crimson-Rose (`#FB7185` / `#F43F5E`) | Rose White (`#FFE4EC`) | `#2B0A14` | `war_cry` (戰吼) |
| **Defense / Shield / Holy** | Astral Silver & Pale Gold (`#E2E8F0` / `#FDE68A`) | Pure White (`#FFFFFF`) | `#141B29` | Future guard / parry skills |
| **Arcane / Lightning / Magic** | Neon Violet-Indigo (`#A78BFA` / `#8B5CF6`) | Lavender White (`#F3E8FF`) | `#1E1033` | Future spell / thunder skills |
| **Nature / Poison / Sustain** | Luminous Emerald (`#34D399` / `#10B981`) | Mint White (`#ECFDF5`) | `#08261C` | Future regen / venom skills |

> **Adjacent-Slot Contrast Rule**: Never assign two adjacent equipped skill slots the same primary hue. Always keep Gold / Cyan / Crimson (or distinct semantic hues) visually separated.

---

## 3. Master Prompt Template (`image-generator`)

When generating a **single production icon** (`1:1`), fill in the bracketed variables and pass this prompt to the `image-generator` subagent:

```text
Generate a single 1:1 square RPG skill icon in Arcane Neon Rune / Holographic Glow style (Style 10).
NO text, NO readable letters, NO numbers, NO UI frames or outer bezels (full-bleed square canvas).

Visual style:
- Deep obsidian charcoal-navy background (#0B0E14) with a subtle centered [DARK_AURA_TINT] radial glow.
- Centered glowing [PRIMARY_NEON_COLOR] concentric arcane rune magic circle with double thin luminous rings, 4-point diamond compass nodes, and abstract geometric fantasy glyphs.
- Crisp holographic energy linework with near-white hot core highlights ([HOT_CORE_COLOR]), translucent glowing facets, intense clean bloom, and sharp high-contrast silhouette readable even at 44x44 pixels.
- Keep all glowing elements comfortably inside a 12% margin from the edges.

Subject ([SKILL_NAME_EN]):
[SUBJECT_AND_POSE_DESCRIPTION — e.g., "A diagonal greatsword cleaving downward with a sweeping tapered golden crescent slash arc and fine floating golden sparks."]
```

### Canonical Prompts for Current 3 Skills
1. **`heavy_cleave` (重劈斬)**:
   - Palette: `Radiant Amber-Gold (#FFD166 / #F59E0B)`, hot core `#FFF8DC`, dark aura `#2A1D08`.
   - Subject: `A massive luminous golden holographic greatsword slamming fiercely straight downward from top to bottom, carving a colossal blazing golden crescent slash trail that shatters the ground at the bottom into radiant golden shockwave cracks, impact rune fissures, and flying incandescent sparks.`
2. **`whirlwind` (旋風斬)**:
   - Palette: `Electric Cyan-Ice (#38BDF8 / #22D3EE)`, hot core `#E0F9FF`, dark aura `#082032`.
   - Subject: `A high-speed 360-degree spinning cyclone seen from a dynamic three-quarter top angle: three sharp, overlapping electric-cyan holographic crescent blade trails whipping around a vortex core with motion-blurred glowing sword afterimages, fierce wind streaks, and subtle swirling arcane rune arcs.`
3. **`war_cry` (戰吼)**:
   - Palette: `Crimson-Rose (#FB7185 / #F43F5E)`, hot core `#FFE4EC`, dark aura `#2B0A14`.
   - Subject: `A fierce holographic neon silhouette of a roaring warrior helmet/profile tilting skyward in a primal battle shout, emitting explosive concentric crimson-rose soundwave shockwave rings, jagged roar energy flares, and rising luminous crimson-gold power-up aura streaks with subtle arcane rune accents.`

---

## 4. Production Asset & Code Integration Contract

1. **Output Path & Format**:
   - Save production skill icons to: `rod-idle-3d/public/icons/skills/<skillId>.jpg` (or `.webp`, max `512×512` px, optimized under ~80 KB per icon for fast mobile loading).
2. **GitHub Pages Relative Path Red Line**:
   - Always reference icons using relative paths **`./icons/skills/<skillId>.jpg`** (matching `vite.config.ts` `base: './'`). **NEVER use `/icons/...`**.
3. **Data Wiring**:
   - Store icon paths cleanly in `rod-idle-3d/src/modules/skills/skillsData.ts` (e.g., `icon: './icons/skills/heavy_cleave.jpg'`) so both `SkillsPanel.tsx` and the combat cooldown HUD read from a single source of truth.
4. **Cooldown & Locked State Compatibility**:
   - Because Style 10 icons have a dark obsidian backdrop and bright neon foreground, CSS cooldown dim (`filter: brightness(0.45) saturate(0.4)` or dark radial curtain overlay) works cleanly without washing out the HUD.

---

## 5. Quality Verification Checklist

Before committing any newly generated icon(s):
- [ ] **Style Anchor Match**: Compare side-by-side against `references/style_10_anchor.jpg` — background darkness, ring line thickness, bloom glow, and neon saturation match.
- [ ] **44px Mobile Silhouette Test**: Squint / preview at `44×44 px` — each skill must be recognizable in < 0.3 seconds without reading its name.
- [ ] **Zero Text / Zero Bezel Audit**: Confirm no accidental English/Chinese letters, numbers, or thick baked-in outer frames that clash with CSS rounded borders.
- [ ] **Build & Verify**: Run `npm --prefix rod-idle-3d run build` and `npm --prefix rod-idle-3d run verify` after wiring any new icons into TypeScript/UI.
