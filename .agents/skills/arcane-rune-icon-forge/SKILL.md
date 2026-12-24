---
name: arcane-rune-icon-forge
description: Dual-track (SVG-First + Nano Banana Finish) multi-style 2D game icon creation skill for Rod Idle 3D (《羅德放置 3D》). Covers both Skills/Buffs/Emblems and Equipment/Items with user-selectable style presets (defaulting to Style 10 Arcane Neon Rune for skills and Style 01 Painterly Fantasy for equipment), procedural SVG primitives (runePrimitives.mjs), high-speed @resvg/resvg-js + sharp 46px HUD stress-test rendering (icon:render), and GitHub Pages relative asset paths.
---

# 2D Game Icon Forge v2 (`arcane-rune-icon-forge`)

Craft crisp, action-first 2D RPG icons for **Rod Idle 3D (《羅德放置 3D》)** across **Skills, Buffs, Emblems, Equipment, and Items** using a **zero-waste Dual-Track Pipeline**:
- **Stage A (Composition & Choice — 100% SVG, Zero Quota)**: Rapidly draft action silhouettes and multiple style/pose options in SVG using `scripts/runePrimitives.mjs`, then render an instant `256px + 46px Ready/Cooldown` HUD stress-test sheet via `npm --prefix rod-idle-3d run icon:render`.
- **Stage B (Final Production Output — User Choice)**:
  - **Path 1 — Precision SVG Direct Final**: Refine SVG layers/filters and export optimized `512×512` `.jpg`/`.webp` directly to `public/icons/`.
  - **Path 2 — Nano Banana Guided Finish (1-Shot)**: Pass the approved SVG-rendered PNG as a strict composition/palette reference to `image-generator` so Nano Banana upgrades lighting and texture in **1 shot** (zero wasted quota). If Nano Banana is in a 5-hour quota cooldown, seamlessly fall back to Path 1.

> **Canonical Visual Anchor (Style 10)**: Inspect `references/style_10_anchor.jpg` alongside this file when targeting Style 10 (Arcane Neon Rune).

---

## 1. Multi-Style Preset Catalog (User-Selectable)

Always let the user choose or confirm the target style before Stage A drafting. Defaults by category:
- **Skills / Buffs / Emblems** → Default **Style 10 (Arcane Neon Rune)**
- **Equipment / Crafted Items** → Default **Style 01 (Painterly Fantasy)** (matching existing `public/icons/{forest,desert,icefield}_*.jpg`)

| Style ID | Name | Best For | Visual Signature |
| :--- | :--- | :--- | :--- |
| **Style 01** | Painterly Fantasy（歐美奇幻手繪厚塗） | Equipment, Weapons, Armor | Clean dark ink outlines, rich painterly shading, glowing magical accents, dark slate radial vignette |
| **Style 02** | Classic JRPG / RO（經典日系奇幻） | Nostalgic Skills, Items | Crisp lineart, luminous high-saturation colors, glossy cel-painted shading, iconic readable silhouettes |
| **Style 03** | Dark Fantasy Oil（暗黑哥德油畫） | Boss Relics, Dark Skills | Dramatic chiaroscuro oil strokes, embers, moody grim bronze/iron atmosphere |
| **Style 04** | Stylized Low-Poly 3D（低多邊形立體） | 3D World Icons, Biomes | Faceted flat-shaded geometric polygons with vibrant studio rim light |
| **Style 05** | Sumi-e Ink Wash（東方水墨金箔） | Martial / Blade Skills | Expressive dry-brush ink strokes + gold leaf & vermilion/jade mineral pigments |
| **Style 06** | Flat Vector Minimalist（極簡矢量徽章） | Status Buffs, Tiny HUD Badges | Bold two-tone geometric silhouettes, zero visual noise, extreme 24px–44px clarity |
| **Style 07** | Stained Glass & Gold（彩繪玻璃金線） | Arcane / Holy Relics | Backlit jewel-toned mosaic facets divided by gleaming antique gold lead lines |
| **Style 08** | Anime Cel-Shaded（賽璐璐動漫張力） | High-Impact Ultimate Skills | Bold black ink, hard cel shadows, diagonal speed lines, explosive neon flashes |
| **Style 09** | 16-bit Pixel Art（復古點陣像素） | Retro Events / Easter Eggs | Sharp pixel clusters, limited palette dithering glow, chunky pixel-bevel charm |
| **Style 10** | **Arcane Neon Rune（霓虹符文魔導）** | **Active Skills, Buffs, Emblems** | Deep obsidian `#0B0E14` backdrop, action-first holographic neon energy, precision polar rune arcs, 3-layer glow |

---

## 2. Dual-Track Production Workflow

### Stage A — Zero-Quota SVG Drafting & 46px Stress Test (Mandatory First Step)
1. **Never spend Nano Banana quota on blind trial-and-error.**
2. Draft 1–3 candidate compositions as `512×512` SVG files (put scratch files in `<Artifact Directory>/scratch/`), importing reusable helpers from `scripts/runePrimitives.mjs` (`PALETTES`, `buildNeonDefs`, `buildArcaneRuneRing`, `buildPerspectiveImpactRing`, `buildSparks`).
3. Run the local high-speed renderer (~0.2s) to generate a **256px Detail + 46px Ready/Cooldown HUD Stress-Test Sheet**:
   ```powershell
   npm --prefix rod-idle-3d run icon:render -- `
     --in "<svg1>,<svg2>,<svg3>" `
     --sheet "<Artifact Directory>/icon_stress_sheet.png"
   ```
4. Inspect the stress-test sheet with `read_file` and present it to the user for composition/readability approval. Iterate on SVG poses, line weights, or colors freely at zero quota cost.

### Stage B — Final Production Export (User Choice)
Once the user approves the Stage A composition:
- **Path 1 (Precision SVG Direct Final)**:
  ```powershell
  npm --prefix rod-idle-3d run icon:render -- `
    --in "<svg1>,<svg2>,<svg3>" `
    --out-dir "public/icons/skills" `
    --format jpg --quality 92 --size 512 `
    --sheet "<Artifact Directory>/final_sheet.png"
  ```
- **Path 2 (Nano Banana Guided 1-Shot Upgrade)**:
  - Pass the approved Stage A `512×512` PNG to `image-generator` with the **Guided Upgrade Prompt** below so Nano Banana preserves the exact action silhouette and semantic color while elevating painterly/holographic detail.
  - **Quota Guardrail**: If `image-generator` returns `RESOURCE_EXHAUSTED` (5-hour rolling quota), do NOT retry in a loop—automatically ship Path 1 (Precision SVG Direct Final) so development is never blocked.

---

## 3. Style 10 Visual DNA & Action-First Iron Rules

| Rule | Specification |
| :--- | :--- |
| **Action-First Silhouette** | **Motion & skill meaning come FIRST (65%–78% of frame).** NEVER default to a static upright/diagonal weapon floating inside a flat circle. Visually depict the exact skill name & description (e.g., downward ground-shattering cleave, 3-ring spinning cyclone, roaring war-crest + rising buff chevrons). |
| **Backdrop & Framing** | Full-bleed `1:1` deep obsidian (`#0B0E14` → `#121722`) with centered radial hue aura. Keep all glowing elements inside a **10%–12% safe margin**. **NO baked-in outer frames/bezels** (HUD CSS owns borders and cooldown sweeps). |
| **3-Layer Neon & Plasma Polish** | Use `buildNeonDefs()` from `scripts/runePrimitives.mjs`: tight hot-white core (`1.2px`), saturated mid-bloom (`4.8px`), soft ambient glow (`13px`), plus `plasmaEdge` (`feTurbulence` + `feDisplacementMap`) for organic flame/slash trails. |
| **Precision Polar Runes** | Use `buildArcaneRuneRing()` / `buildPerspectiveImpactRing()` for mathematically equidistant 36-tick dials, 4-point cardinal diamonds, and purely abstract geometric glyphs. |
| **Zero Text Rule** | **NO readable English/Chinese letters, NO numbers, NO watermarks** anywhere in the image. |

### Semantic Color Palette System (`PALETTES` in `runePrimitives.mjs`)

| Archetype | Palette Key | Primary Neon | Hot Core | Existing / Future Skills |
| :--- | :--- | :--- | :--- | :--- |
| **Physical Burst / Heavy Strike** | `gold` | `#F59E0B` / `#FCD34D` | `#FFFDF5` | `heavy_cleave` (重劈斬) |
| **Wind / Multi-Hit / Speed** | `cyan` | `#0EA5E9` / `#38BDF8` | `#FFFFFF` | `whirlwind` (旋風斬) |
| **Buff / Fury / War Roar** | `crimson` | `#F43F5E` / `#FB7185` | `#FFE4EC` | `war_cry` (戰吼) |
| **Defense / Shield / Holy** | `silver` | `#94A3B8` / `#E2E8F0` | `#FFFFFF` | Future guard / parry / shield skills |
| **Arcane / Lightning / Magic** | `violet` | `#8B5CF6` / `#A78BFA` | `#F5F3FF` | Future thunder / spell skills |
| **Nature / Poison / Sustain** | `emerald` | `#10B981` / `#34D399` | `#ECFDF5` | Future regen / venom skills |

> **Adjacent-Slot Contrast Rule**: Never assign two adjacent equipped skill slots the same primary hue.

---

## 4. Nano Banana Guided 1-Shot Prompt Template (Stage B — Path 2)

```text
Upgrade the provided Stage A SVG composition into a polished 1:1 full-bleed RPG icon in [TARGET_STYLE — e.g. Style 10 Arcane Neon Rune / Holographic Glow].
STRICTLY preserve the exact action pose, silhouette proportions, focal angle, and [PRIMARY_NEON_COLOR] semantic palette from the reference image.
NO text, NO readable letters, NO numbers, NO outer UI borders or frames. Keep all glowing elements within a 10% safe margin on a deep #0B0E14 obsidian background.
Enhance with crisp holographic specular facets, luminous energy bloom, fine floating sparks, and razor-sharp silhouette readability at 46x46 pixels.
Subject ([ICON_NAME]): [CONCISE_ACTION_DESCRIPTION]
```

---

## 5. Asset Integration & Quality Checklist

1. **Output Paths (GitHub Pages `base: './'` Red Line)**:
   - Skills: `rod-idle-3d/public/icons/skills/<skillId>.jpg` → referenced as `./icons/skills/<skillId>.jpg`
   - Equipment / Items: `rod-idle-3d/public/icons/<itemId>.jpg` → referenced as `./icons/<itemId>.jpg`
   - **NEVER use root-relative `/icons/...`**.
   - Keep each `512×512` `.jpg` / `.webp` under **80 KB** for instant mobile loading.
2. **Pre-Commit Verification Checklist**:
   - [ ] **46px Stress-Test Sheet Inspected**: Verified Ready state (`Lv.5` corner pill) AND Cooldown state (grayscale dim + `3.2s` overlay) remain instantaneously distinguishable in `< 0.3s`.
   - [ ] **Action-First Audit**: Icon unmistakably communicates the skill's name & description without reading text.
   - [ ] **Zero Text / Zero Bezel Audit**: Confirmed zero accidental characters or baked-in outer frames.
   - [ ] **Build & Verify**: Run `npm --prefix rod-idle-3d run build` and `npm --prefix rod-idle-3d run verify` (0 circular deps, all CSS loaded, all files `< 500` lines).
