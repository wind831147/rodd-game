---
name: procedural-game-audio
description: Zero-asset procedural Web Audio API sound design for browser and mobile RPGs. Covers iOS Safari and Android Chrome first-gesture AudioContext unlock, DynamicsCompressorNode mastering for phone speakers, layered synthesis (sub impact + tonal mid + filtered noise + pitch jitter), and reusable RPG SFX recipes.
---

# Procedural Game Audio Designer (Web Audio API)

Design punchy, zero-asset procedural sound effects for browser and mobile RPGs using only the native Web Audio API. Every sound is synthesized on the fly with zero network fetches, zero audio file decoding lag, and clear intelligibility on smartphone speakers.

---

## 1. Mobile & Desktop `AudioContext` Unlock Specification

Mobile browsers (iOS Safari, iPadOS WebKit, Android Chrome) suspend `AudioContext` until a synchronous user gesture occurs. Failing to unlock correctly leaves mobile players completely muted or triggers a harsh burst of queued audio on the first tap.

### Required Unlock Contract (`initAudioUnlock`)
1. **Idempotent Entry Point**: Expose `initAudioUnlock(): void` and invoke it once at application bootstrap (e.g., `src/main.tsx`). Guard with a module-level boolean so HMR or repeated calls never duplicate listeners.
2. **Capture-Phase Gesture Listeners**: Attach listeners to `window` for:
   - `pointerdown`
   - `touchstart`
   - `keydown`
   Use `{ capture: true, passive: true }` so unlock runs **before** React/UI `onClick` handlers fire, ensuring the very first tap already produces crisp UI/combat audio.
3. **Synchronous Create + Resume + 1-Sample Silent Buffer**:
   - Construct `window.AudioContext || window.webkitAudioContext` synchronously inside the gesture handler (not inside `setTimeout` or an `async` continuation).
   - Call `ctx.resume()` synchronously when `ctx.state !== 'running'`.
   - Play a 1-sample silent `AudioBuffer` (`ctx.createBuffer(1, 1, 22050)`) connected to `ctx.destination` once during unlock. This reliably wakes iOS Safari WebKit's hardware audio pipeline.
4. **Interruption & Tab-Switch Recovery**:
   - Listen to `ctx.addEventListener('statechange', ...)` (and `document` `visibilitychange`). If iOS transitions the context to `'suspended'` or `'interrupted'` after backgrounding or a phone call, re-attach the gesture listeners automatically so the next tap seamlessly restores audio.
5. **Never Queue Frozen Sounds**:
   - Inside `playSfx(...)`, if `ctx.state !== 'running'`, call `ctx.resume()` opportunistically and **return immediately** without scheduling oscillators. Scheduling into a suspended context causes dozens of queued sounds to blast simultaneously once unlocked.
6. **Zero-Throw Safety**:
   - Guard against SSR (`typeof window === 'undefined'`), missing `AudioContext`, and browser policy rejections. `initAudioUnlock` and `playSfx` must **never throw**.

---

## 2. Mastering Bus & Zero-Asset Layered Synthesis Architecture

### Phone-Speaker Mastering Chain
Raw oscillators summed directly into `ctx.destination` either sound whisper-quiet on mobile speakers or harshly clip during rapid combat bursts. Always route every SFX voice through a shared mastering bus:

```text
[SFX Voice Layers] ──▶ DynamicsCompressorNode ──▶ masterGain (0.85) ──▶ ctx.destination
```

Recommended `DynamicsCompressorNode` settings for RPG combat:
| Parameter | Value | Purpose |
| --- | --- | --- |
| `threshold` | `-14 dB` | Gently catches overlapping combat hits and skills |
| `knee` | `18 dB` | Smooth transition without audible pumping |
| `ratio` | `6` | Strong peak protection against digital clipping |
| `attack` | `0.003 s` | Preserves sharp metallic/percussive transient snap |
| `release` | `0.15 s` | Recovers quickly between rapid slashes and footsteps |
| `masterGain` | `0.85` | Keeps output loud and clear on tiny phone speakers with headroom |

### Three-Layer Synthesis Principle
Single-oscillator beeps feel flat and retro-cheap. Give every gameplay SFX physical presence by combining up to three complementary layers:

1. **Impact / Low Body (`55–220 Hz`)**:
   - Sine or triangle pitch-drop envelope giving weight and hit-stop punch.
   - **Mobile Speaker Tip**: Phone speakers roll off sharply below `~100 Hz`. Always start impact pitch sweeps around `140–220 Hz` before dropping to `50–80 Hz` so the punch translates on both earbuds and phone speakers.
2. **Tonal Mid / Harmonic Identity (`220–2600 Hz`)**:
   - Sawtooth, triangle, square, or detuned chord/formant oscillators routed through a `BiquadFilterNode`.
   - Defines character: steel ring (`1100–2400 Hz`), brass war-horn chords, vocal creature formants (`450–1600 Hz`), or sparkling chimes.
3. **Filtered Noise Texture (Air, Steel, Gravel, Breath)**:
   - Pre-generate and cache **one** reusable `1.2 s` mono white-noise `AudioBuffer` per `sampleRate`.
   - Start each `AudioBufferSourceNode` at a randomized offset within the cached buffer so consecutive impacts never replay identical noise phase.
   - Shape with sweeping `bandpass`, `highpass`, or `lowpass` `BiquadFilterNode` filters.

### Anti-Fatigue & Artifact Prevention Rules
- **Pitch Jitter (`±6%`)**: Multiply base frequencies by `1 + (Math.random() * 2 - 1) * 0.06` on repetitive sounds (`slash`, `crit`, `footstep`, `monster_cry`, `enemy_death`, `dismantle`). Use tighter jitter (`±3–4%`) on musical/pitched sounds (`upgrade`, `skill_warcry`, `boss_roar`) and zero jitter on pure fanfare chords (`level_up`, `portal_warp`).
- **Click-Free Envelopes**:
  - Always ramp gain from `0.0001` (never `0`, which throws in `exponentialRampToValueAtTime`) up to peak over `3–12 ms`, then decay exponentially back to `0.0001`.
  - Clamp target frequencies to `>= 20 Hz` before calling `exponentialRampToValueAtTime`.
- **Micro-Throttle Guard**:
  - Track last trigger timestamp per `SfxType` (e.g., `30–45 ms` for rapid UI/hold-upgrade/slash, `110 ms` for footsteps) to prevent same-frame phase stacking while preserving snappy 80 ms press-and-hold responsiveness.

---

## 3. RPG SFX Synthesis Recipes

| `SfxType` | Acoustic Role | Layered Synthesis Recipe |
| --- | --- | --- |
| `slash` | Greatsword arc swing | Bandpass noise whoosh (`2800 -> 520 Hz`, Q 1.6, 130 ms) + triangle blade weight (`380 -> 115 Hz`, 110 ms) + metallic glint (`1650 -> 2400 Hz`, 65 ms) + `±6%` jitter |
| `crit` | Heavy metallic critical cleave | Low sine/triangle slam (`210 -> 58 Hz`, 170 ms) + detuned metallic clang partials (`1180 -> 1760 Hz` & highpassed `1890 -> 1420 Hz`, 200 ms) + highpass burst (`2400 -> 700 Hz`) |
| `footstep` | Biome-tinted running steps | Alternating left/right gait weight + `±6%` jitter. **Forest**: soft `145 -> 62 Hz` thud + turf bandpass `950 -> 420 Hz`. **Desert**: dry `165 -> 78 Hz` + sand grit `2200 -> 1100 Hz`. **Icefield**: crisp `180 -> 88 Hz` + snow crunch `3600 -> 1800 Hz` + faint `2450 -> 2950 Hz` frost squeak |
| `monster_cry` | Biome-tinted creature call | **Forest**: vibrato sawtooth vocal formant (`260 -> 390 -> 185 Hz` through bandpass `750 -> 1300 -> 500 Hz`) + breath noise. **Desert**: double insectoid/mummy chitter (`480 -> 290 Hz`, `560 -> 240 Hz`) + dry highpass hiss. **Icefield**: eerie detuned fifth howl (`620 -> 410 Hz` + `930 -> 615 Hz`) + frosty bandpass wind |
| `boss_roar` | Major / Mega Boss roar | Sub-bass sine (`68 -> 44 Hz`) + lowpassed sawtooth rumble (`98 -> 62 Hz`, 680 ms) + FM-modulated guttural formant (`148 -> 112 -> 84 Hz`, bandpass `480 -> 880 -> 260 Hz`, Q 3.0) + wide breath roar (`900 -> 220 Hz`, 580 ms) |
| `boss_spawn` | Boss arrival omen | War-drum sub drop (`130 -> 48 Hz`) + dark brassy fifth (`110 -> 92 Hz` & `165 -> 138 Hz`, lowpass `950 -> 320 Hz`, 600 ms) + lowpass rumble swell |
| `skill_cleave` | Heavy Cleave (charged overhead slam) | 70 ms rising metallic wind-up (`700 -> 2400 Hz` noise + `420 -> 780 Hz` tone) -> seismic drop (`180 -> 46 Hz`, 280 ms) + sawtooth crunch (`240 -> 72 Hz`) + earth-shatter noise + steel ring (`1320 -> 1080 Hz`) |
| `skill_whirlwind` | Whirlwind (spinning blade vortex) | 4 staggered helical sweeps (`0, 85, 170, 255 ms`) of bandpass wind (`900 -> 3200 -> 1100 Hz`) + ascending blade triangles + continuous swirling air bed + final high steel flourish |
| `skill_warcry` | War Cry (heroic buff horn) | Warm lowpassed brass sawtooth chord (`D3, A3, D4, F#4`, 40 ms swell, 480 ms tail) + chest impact (`175 -> 95 Hz`) + breathy shout bandpass (`1200 -> 2200 -> 800 Hz`) |
| `skill` | Legacy generic skill surge | Rising sawtooth/triangle fifth (`330 -> 660 Hz`, `495 -> 990 Hz`) + upward bandpass whoosh (`1000 -> 3000 Hz`) + base punch |
| `enemy_skill` | Menacing enemy active attack | Sinister tritone charge (`220 -> 415 Hz` & `311 -> 587 Hz`, 150 ms) -> dark impact (`160 -> 52 Hz`) + biting descending sawtooth (`520 -> 130 Hz`) + dark filtered burst |
| `portal_warp` | Biome portal transition | Ascending Lydian shimmer chord (`C5, G5, B5, D6, E6`, 45 ms stagger) + resonant bandpass spatial sweep (`350 -> 3600 -> 900 Hz`, Q 4.5) + warm portal hum (`130 -> 260 -> 195 Hz`) |
| `enemy_death` | Monster defeat & dissolve | Lowpassed square knock-out (`320 -> 88 Hz`) + thud (`150 -> 55 Hz`) + ascending loot-soul chime (`587 -> 880 Hz`) + soft dust puff |
| `level_up` | Triumphant RPG level-up | Bright major fanfare arpeggio (`C5, E5, G5, C6, E6`) with triangle body + octave sine sparkle + delicate high shimmer noise |
| `upgrade` | Crisp stat/skill enhancement | Metallic anvil ping (`1380 Hz` + `2760 Hz` overtone) + confirming major-third chime (`880 -> 1108.7 Hz`) + micro highpass click (`±4%` jitter) |
| `dismantle` | Gear shatter & salvage | Initial break snap (bandpass noise `2600 -> 650 Hz` + low crunch `220 -> 90 Hz`) + 4 staggered crystalline shard tinkles (`1900–3600 Hz`) |
| `button` | Tactile UI press | Clean sine pop (`720 -> 960 Hz`, 48 ms) + 18 ms highpass micro-click |

---

## 4. Verification Checklist

- [ ] `initAudioUnlock()` is called once in `src/main.tsx` and is idempotent.
- [ ] First mobile touch (`touchstart` / `pointerdown`) unlocks audio cleanly without queued sound bursts.
- [ ] All voices route through `DynamicsCompressorNode -> masterGain (~0.85) -> destination`.
- [ ] Every `exponentialRampToValueAtTime` uses strictly positive targets (`>= 0.0001` gain, `>= 20` Hz).
- [ ] Noise buffer is cached per `sampleRate` and read with randomized start offsets.
- [ ] `playSfx` accepts optional `biome?: 'forest' | 'desert' | 'icefield'` and never throws under any browser state.
