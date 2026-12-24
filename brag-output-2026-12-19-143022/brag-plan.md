# Brag Plan: Habitat Layout Creator

**Project:** Habitat Layout Creator  
**Version:** 0.6.0  
**Timestamp:** 2026-12-19-143022  
**Output Dir:** `brag-output-2026-12-19-143022/`

---

## 9-Question Rubric

1. **What is the app?** A browser-based habitat layout designer for space missions - paint zones (Sleep, Exercise, Medical, ECLSS, etc.) on a grid, get automated rule checks for volume/noise/egress/requirements, a composite score, and actionable suggestions.

2. **Funniest/impressive claim:** Has a "Fire Scenario" button that simulates your crew burning to death and computes evacuation times per zone, plus an "Exit Blocked" scenario - with resilience scoring.

3. **Visual hook:** Space-themed dark UI (#05050a bg) with deep crimson accent (#ef4444) and cyan secondary (#06b6d4), the grid of emoji-tagged zone cells (🛌 Sleep, 💪 Exercise, 🚿 Hygiene), glowing score gauge.

4. **Show from actual UI:** Three-panel mission control (Sidebar + Grid + ResultsPanel), zone palette with emoji icons, "HOPE Analog" preset loading, score breakdown bars, Fire Scenario dropdown.

5. **Shortest satisfying video:** 20 seconds.

6. **Tone:** Preset: `polished` with creative direction "NASA mission control meets credit score simulator"

7. **Audio:** Low cinematic space ambient bed, subtle SFX on grid clicks, swell on Fire Scenario reveal, final logo hit.

8. **Share caption:** "Built a habitat layout tool that gives your Mars base a credit score and lets you simulate it burning down. 🚀🔥"

9. **User flow:** Open app → click HOPE Analog preset → watch grid populate → see score → click Fire Scenario → pick Medical Bay → watch resilience score drop.

---

## Storyboard (20 seconds)

| Beat | Time | Visual | Text / UI | Audio / SFX |
|------|------|--------|-----------|-------------|
| **0. Hook** | 0:00–0:02 | Black screen → sudden glow, crimson pulse | "Your Mars base has a credit score." | Low hum, single sub-bass hit |
| **1. Reveal** | 0:02–0:05 | App opens, three-panel layout slides in | Mission Control UI: Sidebar | Grid | ResultsPanel | Space ambient bed fades in |
| **2. Preset Load** | 0:05–0:08 | Click "HOPE Analog" → grid populates with colored zones | Emoji zone cells appear: 🛌💪🚿 | Soft click SFX, gentle whoosh on paint |
| **3. Score Reveal** | 0:08–0:11 | Score gauge animates: 73 → breakdown bars fill | "Volume 78 | Noise 45 | Egress 82 | Complete 90" | Bars animate to beat, subtle chime per bar |
| **4. Fire Scenario** | 0:11–0:15 | Click "Fire Scenario" dropdown → pick "Medical" → Run | Resilience Score: 97 → 64 (red alert glow) | **Swell**, alarm pulse SFX, red glow flash |
| **5. Punchline** | 0:15–0:18 | Cut to: "Your habitat. Your rules. Your fault." | Logo + "Habitat Layout Creator v0.6.0" | Final logo hit, bed fades |
| **6. Outro** | 0:18–0:20 | Share frame: URL + QR ghost | "habitat-layout-creator.vercel.app" | Silence |

---

## Visual Identity

**Colors:**
- Background: `#05050a` (--color-space-bg)
- Card: `#0d0d14` (--color-space-card)
- Border: `#1e1e2e` (--color-space-border)
- Accent (Crimson): `#ef4444` (--color-accent-500)
- Cyan: `#06b6d4` (--color-cyan-500)
- Success: `#00d47e`
- Warning: `#ffb800`
- Error: `#ff3d5a`

**Typography:**
- Display: `Space Grotesk` (--font-display)
- Mono: `JetBrains Mono` (--font-mono)
- UI: `Space Grotesk` (--font-ui)

**Glow Effects:**
- Accent glow: `rgba(239, 68, 68, 0.35)`
- Cyan glow: `rgba(6, 182, 212, 0.35)`
- Success glow: `rgba(0, 212, 126, 0.35)`

---

## Music Cue Guidance

**Track:** Use bundled `happy-beats-business-moves-vol-10-by-ende-dot-app` (cinematic space ambient)

**Cues:**
- 0:00 - Sub-bass hit on "credit score" text reveal
- 0:02 - Bed enters with three-panel slide
- 0:05 - Soft percussive click on preset load
- 0:08 - Chime per score bar (4 bars = 4 beats)
- 0:11 - **Swell begins** on Fire Scenario dropdown open
- 0:13 - Alarm pulse on resilience drop 97→64
- 0:15 - **Hard cut**, single logo hit, bed dies
- 0:18 - Silence for share frame

---

## Composition Brief for Hyperframes

**Format:** Landscape (1920×1080) @ 30fps  
**Duration:** 20 seconds (600 frames)  
**Output:** `brag-output-2026-12-19-143022/brag.mp4`  
**Poster:** `brag-output-2026-12-19-143022/brag.jpg` (frame at 0:02 - three-panel reveal)

**Scenes:**

```typescript
// Scene 0: Hook (60 frames)
{ 
  bg: '#05050a', 
  text: "Your Mars base has a credit score.",
  font: 'Space Grotesk', weight: 600, size: 72,
  color: '#ef4444', glow: 'rgba(239,68,68,0.5)',
  animation: { opacity: [0,1], scale: [1.1,1] },
  audio: { sfx: 'sub-bass-hit' }
}

// Scene 1: Reveal (90 frames)
{
  bg: '#05050a',
  layers: [
    { type: 'panel', position: 'left', content: 'Sidebar with zone palette', animate: 'slide-in-left' },
    { type: 'panel', position: 'center', content: 'Grid with void cells', animate: 'fade-in' },
    { type: 'panel', position: 'right', content: 'ResultsPanel empty', animate: 'slide-in-right' }
  ],
  audio: { music: 'bed-enter', sfx: 'whoosh' }
}

// Scene 2: Preset Load (90 frames)
{
  interaction: 'click "HOPE Analog" dropdown option',
  grid: { animate: 'paint-cells', cells: ['sleep','exercise','eclss','hygiene','food','medical','work','storage','exit'] },
  audio: { sfx: ['click','paint-whoosh'] }
}

// Scene 3: Score Reveal (90 frames)
{
  gauge: { value: 73, animate: 'count-up', glow: '#ef4444' },
  bars: [
    { label: 'Volume', value: 78, color: '#ef4444' },
    { label: 'Noise', value: 45, color: '#ffb800' },
    { label: 'Egress', value: 82, color: '#00d47e' },
    { label: 'Complete', value: 90, color: '#06b6d4' }
  ],
  audio: { sfx: ['chime','chime','chime','chime'] }
}

// Scene 4: Fire Scenario (120 frames)
{
  interaction: 'click Fire Scenario dropdown → select "Medical" → click Run',
  resilience: { before: 97, after: 64, animate: 'count-down', color: '#ff3d5a', glow: true },
  alert: { pulse: true, color: '#ff3d5a' },
  audio: { music: 'swell', sfx: ['alarm-pulse','glow-flash'] }
}

// Scene 5: Punchline (90 frames)
{
  bg: '#05050a',
  text: "Your habitat. Your rules. Your fault.",
  font: 'Space Grotesk', weight: 500, size: 48,
  color: '#e8e8ec',
  logo: { text: 'Habitat Layout Creator', accent: '#ef4444', version: 'v0.6.0' },
  audio: { sfx: 'logo-hit', music: 'fade-out' }
}

// Scene 6: Share Frame (60 frames)
{
  bg: '#05050a',
  url: 'habitat-layout-creator.vercel.app',
  qr: 'ghost-qr-code',
  audio: { silence: true }
}
```

---

## Share Copy

> Built a habitat layout tool that gives your Mars base a credit score and lets you simulate it burning down. 🚀🔥
> 
> habitat-layout-creator.vercel.app