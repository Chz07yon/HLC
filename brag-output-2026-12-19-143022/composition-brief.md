# Hyperframes Composition Brief: Habitat Layout Creator

## Objective
Create a short launch-style brag video for Habitat Layout Creator.

## Output
- Composition directory: `brag-output-2026-12-19-143022/composition/`
- Rendered video: `brag-output-2026-12-19-143022/brag.mp4`
- Format: landscape — 1920x1080
- Duration: 20 seconds

## Source Material
- Project root: `habitat-layout-creator/`
- Primary files read: `src/index.css`, `src/App.tsx`, `src/components/Sidebar.tsx`, `src/components/Grid.tsx`, `src/components/ResultsPanel.tsx`, `README.md`, `package.json`
- Product name: Habitat Layout Creator
- Tagline / strongest claim: "Your Mars base has a credit score. And a 'Fire Scenario' button."
- Key UI or visual moment to recreate: Three-panel mission control (Sidebar + Grid + ResultsPanel), zone palette with emoji icons, glowing score gauge, Fire Scenario dropdown
- Copy that must appear verbatim:
  - "Your Mars base has a credit score."
  - "Your habitat. Your rules. Your fault."
  - "Habitat Layout Creator v0.6.0"
  - "habitat-layout-creator.vercel.app"

## Creative Direction
- Tone preset: `polished`
- Creative direction: "NASA mission control meets credit score simulator"
- Interpretation: Clean, serious space tool aesthetic with a dry sense of humor about the fire scenario. Restrained pacing, premium feel, one deliberate laugh at the "Fire Scenario" reveal.
- Angle: A habitat layout tool that scores your design like a credit report, then lets you simulate it burning down.
- Hook: Black screen → crimson pulse → "Your Mars base has a credit score."
- Outro / punchline: "Your habitat. Your rules. Your fault."
- Avoid:
  - Generic SaaS language ("streamline your workflow")
  - Abstract filler visuals
  - Unrelated visual redesign

## Visual Identity
- Background: `#05050a` (--color-space-bg)
- Card: `#0d0d14` (--color-space-card)
- Border: `#1e1e2e` (--color-space-border)
- Text: `#e8e8ec` (--color-space-text)
- Text muted: `#8b8b9a` (--color-space-text-muted)
- Accent (Crimson): `#ef4444` (--color-accent-500)
- Cyan: `#06b6d4` (--color-cyan-500)
- Success: `#00d47e`
- Warning: `#ffb800`
- Error: `#ff3d5a`
- Display font: `Space Grotesk` (Google Fonts)
- Body font: `Space Grotesk` (Google Fonts)
- Mono font: `JetBrains Mono` (Google Fonts)
- Visual references from the project:
  - Zone palette with emoji icons (🛌 Sleep, 💪 Exercise, 🚿 Hygiene, 🍽️ Food, 💻 Work, 🏥 Medical, 📦 Storage, 🌬️ ECLSS, 🚪 Exit)
  - Three-panel layout: Sidebar (256px) | Grid (flex) | ResultsPanel (256px)
  - Score gauge with crimson glow
  - Fire Scenario dropdown with "Medical" / "Exercise" / "Work" options
  - Resilience score card with red alert glow

## Storyboard
Use the storyboard in `brag-output-2026-12-19-143022/brag-plan.md` as the creative contract.

Scene summary:
1. **Hook** — 2s — Black → crimson pulse → "Your Mars base has a credit score."
2. **Reveal** — 3s — Three-panel mission control slides in (Sidebar | Grid | ResultsPanel)
3. **Preset Load** — 3s — Click "HOPE Analog" → grid populates with emoji zone cells
4. **Score Reveal** — 3s — Gauge counts to 73, four breakdown bars animate (Volume/Noise/Egress/Complete)
5. **Fire Scenario** — 4s — Dropdown → select "Medical" → Run → Resilience 97→64 with red glow
6. **Punchline** — 3s — "Your habitat. Your rules. Your fault." → Logo + v0.6.0
7. **Outro** — 2s — Share frame with URL

## Audio
- Audio role: Cinematic support — low space ambient bed, subtle SFX, one swell on Fire Scenario
- Audio arc: Silence → bed enters → gentle SFX → swell + alarm on Fire Scenario → hard cut to logo hit → silence
- Music: `happy-beats-business-moves-vol-12-by-ende-dot-app.mp3` (Steady and clean, 1:58, best for polished/cinematic)
- Music treatment: Volume 0.25, fade in at 0:02, duck to 0.15 during Fire Scenario swell, hard cut at 0:15, full fade by 0:18
- Music cue guidance: Bundled preset at `<skill-dir>/assets/music/cues/happy-beats-business-moves-vol-12-by-ende-dot-app.music-cues.json` — use strongCues for major moments (Hook, Fire Scenario, Logo), beats for sequential bars
- Audio-reactive treatment: Subtle; use music RMS to make the crimson glow on the score gauge breathe. No waveform/equalizer visuals.
- Audio-coupled moments:
  - Scene 0 (Hook) — crimson pulse on sub-bass hit
  - Scene 3 (Score bars) — each bar animates on consecutive beat
  - Scene 4 (Fire Scenario) — swell lock to strongCue, alarm pulse on bass
  - Scene 5 (Punchline) — logo hit on strongCue
- SFX selection guidance: Polished tone — minimal but present. Use `interface/drop_001` for grid cell paint, `interface/click_001` for button taps, `impact/impactBell_heavy_000` for Fire Scenario alarm, `impact/impactSoft_medium_001` for logo hit. Volume 0.65-0.75.
- SFX analysis guidance: `<skill-dir>/assets/sfx/sfx-analysis.md` — prefer low HF-risk files for repeated moments.
- Exact SFX choice: Hyperframes should choose filenames, timestamps, density, and volume based on the implemented animation.

## Hyperframes Instructions
Load the composition-building Hyperframes skills (`hyperframes`, `hyperframes-registry`, `media-use`, `hyperframes-cli`) to create or update `brag-output-2026-12-19-143022/composition/`. /brag is its own workflow — skip the `hyperframes` storyline step: don't read `references/types/*` or `references/story.md`, don't propose storylines, and don't write a `SPEC.md`. The brag plan and composition brief replace them, including the LOOK line `references/look.md` asks for. Also skip its `usage`, `history`, `feedback` and REVIEW.md steps; `check` is brag's gate. Do not route into its generic launch-video workflow. Prefer native Hyperframes conventions over anything in `/brag`.

Requirements:
- Show at least one real UI, copy, or visual element from the source project.
- Keep all text readable in the final render.
- Keep the video within 15-25 seconds (target 20s).
- Include the planned music/SFX layer.
- Treat `/brag` audio notes as guidance, not a fixed cue sheet. Choose SFX after the visual animation exists.
- Treat music cue metadata as optional timing hints. Hyperframes decides exact animation timing and should ignore cues that hurt readability, scene pacing, or the product story.
- Major reveals may move toward nearby strong cues within about 0.15s. Smaller entrances may align to nearby beat points within about 0.10s. Use only 1-3 strong cue locks in a 15-25s video unless the edit clearly benefits from more.
- Use SFX to support motion and interaction.
- Honor planned music treatment such as fade-outs, ducking, beat-aligned reveals, or letting a final SFX ring over the music.
- When music is present and the treatment is not `none`, consider Hyperframes audio-reactive workflow: extract audio data and use RMS/frequency bands for subtle, brand-specific motion (glow on score gauge). Avoid waveform/equalizer visuals, strobing, or heavy pulsing.
- Use local assets for audio and any required runtime/media dependencies when possible.
- Run `hyperframes check` before render — it is brag's single gate.
- Keep creation and rendering local.

## Self-Review Checklist (Pre-Delivery)
- [ ] `composition-brief.md` exists.
- [ ] The brief clearly identifies the exact product moments to show.
- [ ] The composition uses the current Hyperframes workflow, not a hardcoded `/brag` template.
- [ ] Music file is copied into `composition/assets/music/`.
- [ ] At least one visual element subtly reacts to the music (crimson glow on score gauge breathes with RMS).
- [ ] At least 1 major tween is beat-locked to a strong cue (Hook, Fire Scenario, Logo) within ±0.15s.
- [ ] Sequential events (score bars) snap to consecutive beats (±0.10s).
- [ ] The composition shows real UI from the project (three-panel layout, zone palette, score gauge, Fire Scenario dropdown).
- [ ] Every factual claim on screen is grounded in the project.
- [ ] Total duration is 20 seconds.
- [ ] Hyperframes check passes.