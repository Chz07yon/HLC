# Habitat Layout Creator

A browser-based habitat layout design and analysis tool for space missions. Design, analyze, and validate habitat layouts with automated rule checking, scoring, and emergency scenario simulation.

## Features

### Layout Design
- **Interactive Grid Editor** - Paint zones on a responsive grid with mouse/touch
- **Zone Palette** - 11 zone types: Sleep, Hygiene, Food, Exercise, Work, Medical, Storage, ECLSS, Exit, Void
- **Mission Profiles** - Short (<30 days), Medium (30-180 days), Long (>180 days) with profile-based rules
- **Habitat Shapes** - Rectangle, L-Shape, Circle, Two-Module with configurable dimensions

### Analysis & Validation
- **Automated Rule Engine** - 4 categories: Volume, Noise, Egress, Requirements
- **Profile-Based Thresholds** - Rules adapt to mission duration and crew size
- **Scoring System** - Weighted composite score (Volume 25%, Noise 25%, Egress 30%, Completeness 20%)
- **Actionable Suggestions** - Specific fix recommendations for every issue

### Emergency Scenarios
- **Exit Blocked** - Simulate any exit blocked, recalculates egress paths
- **Fire Scenario** - Simulate fire in any zone, computes evacuation times
- **Resilience Scoring** - Separate resilience score for scenario readiness

### Advanced Features
- **Rules Editor** - Live override of all thresholds (volume, noise, egress, requirements)
- **Rule Sources Modal** - View all rules with NASA/ESA/ISRO references
- **Mission Presets** - 4 inspired-by-real-missions starting points
- **Demo Tour** - 8-step guided walkthrough
- **Local Persistence** - Layouts saved to localStorage with version migration
- **Layout Management** - Save, rename, duplicate, delete, export/import layouts
- **Undo/Redo** - Full history support for layout editing

---

## Quick Start

```bash
# Install dependencies
npm install

# Development server
npm run dev

# Production build
npm run build

# Preview production build
npm run preview

# Run tests
npx vitest run

# Lint
npm run lint

# Playwright smoke tests
npx playwright test
```

---

## Mission Presets

| Preset | Crew | Duration | Shape | Expected Score | Inspiration |
|--------|------|----------|-------|----------------|-------------|
| **HOPE Analog** | 2 | 10 days | Two-Module | 100 | ISRO Human Space Flight Centre (Ladakh) - inspired by publicly described mission concepts |
| **HOPE Analog (Needs Work)** | 2 | 10 days | Two-Module | ~89 (flawed demo) | ISRO HOPE analog with deliberate flaws (demo layout) |
| **Gaganyaan LEO** | 3 | 7 days | Circle | 100 | ISRO Gaganyaan orbital mission - inspired by publicly described mission concepts |
| **Station-Class (BAS)** | 6 | 180 days | Rectangle | 100 | ISS-style station module - inspired by publicly described mission concepts |
| **Lunar Surface 2040** | 4 | 500 days | L-Shape | 100 | NASA Artemis Base Camp concept - inspired by publicly described mission concepts |

> **Note**: These presets are *inspired by* real mission concepts and architectures. They are **not official designs** from NASA, ESA, ISRO, or any space agency.

---

## Rule Categories

### Volume
- Minimum gross volume per person (profile-based: 10/15/20 m³)
- Per-zone minimum area per person (Sleep 1.5, Hygiene 0.5, Food 1.0, Exercise 1.0-2.0, Work 1.0, Medical 0.5-1.0, Storage 0.5, ECLSS 0.5)
- Storage and Exit excluded from net habitable volume

### Noise
- Noise levels per zone (0-3): Exercise/Work=3, Hygiene=2, ECLSS=2, Food/Medical=1, Sleep/Storage/Exit=0
- Sensitivity per zone (0-3): Sleep/Medical=3, Work=2, Food=1, Exercise/Hygiene/Storage/Exit/ECLSS=0
- Attenuation: noise at distance d = level / (d + 1) using Chebyshev distance
- Threshold: effective noise × sensitivity > 1.5
- Long missions (>180 days): mandatory buffer cells between Sleep/Medical and noisy zones

### Egress
- Minimum exits: 1 for crew ≤3, 2 for crew >3
- Maximum path length to exit (profile-based): Short 15/10, Medium 12/8, Long 10/6 meters
- Storage treated as obstacle (not walkable)
- Multi-source BFS from all exits computes distance map

### Requirements
- Always required: Sleep, Food, Hygiene, Medical, Work
- Exercise required for missions >30 days
- ECLSS required for missions >30 days
- Long missions (>180 days): Medical ≥1 m²/person, Exercise ≥2 m²/person
- Long missions: buffer cells between Sleep/Medical and Exercise/Work zones

---

## Architecture

```
src/
├── rules.ts              # Pure rule engine (analyze, checkVolume, checkNoise, checkEgress, checkRequirements)
├── score.ts              # Scoring & suggestions (computeScore, generateSuggestions)
├── scenarios.ts          # Emergency scenarios (exit-blocked, fire)
├── score.test.ts         # 39 scoring tests
├── rules.test.ts         # 46 rule engine tests
├── types.ts              # TypeScript types
├── constants.ts          # Zone colors, labels, icons, grid constants
├── store/
│   └── useLayoutStore.ts # Zustand store with persistence, history, saved layouts
├── hooks/
│   ├── useDemoTour.ts    # Demo tour state machine
│   └── useMemoizedAnalyze.ts # Memoized analyze with cache key
├── components/
│   ├── App.tsx           # Root component
│   ├── Header.tsx        # Top bar with New Layout
│   ├── Sidebar.tsx       # Settings, zone palette, actions
│   ├── Grid.tsx          # Grid canvas with debounced painting
│   ├── GridCell.tsx      # Memoized cell (React.memo + selector)
│   ├── ResultsPanel.tsx  # Score, issues, suggestions, scenarios
│   ├── DemoTour.tsx      # 8-step guided tour
│   ├── RulesEditorDrawer.tsx # Live rules override
│   └── RuleSourcesModal.tsx  # Rule references
└── utils/
    ├── gridUtils.ts      # Grid generation, stats, merging
    ├── history.ts        # Undo/redo history
    ├── storage.ts        # Layout persistence with migration
    └── storage.test.ts   # Storage unit tests
```

---

## Performance Optimizations

1. **Memoized `analyze()`** - Cache key based on grid + relevant settings; only re-runs when layout actually changes
2. **Debounced Drag Painting** - Pointer moves batched at ~60fps (16ms) via `setTimeout`
3. **Memoized Grid Cells** - `React.memo` + Zustand selector for `selectedZone` only
4. **Memoized Results** - `useMemo` for issues, score, suggestions, scenarios

---

## ISRO Disclaimer

> **Important**: This tool is an independent, open-source educational and conceptual design aid. It is **not affiliated with, endorsed by, or officially connected to** the Indian Space Research Organisation (ISRO), NASA, ESA, or any other space agency.
>
> The rule thresholds, mission profiles, and preset configurations are based on publicly available research, NASA STD-3000/STD-3001, ESA guidelines, and ISRO-AIIMS space medicine research publications. They represent **configurable assumptions** for conceptual design exploration only.
>
> **All analyses, scores, and suggestions are for informational purposes only** and must not be used for flight-critical decisions, mission certification, or crew safety assessments without independent verification by qualified space agency engineers and flight surgeons.
>
> References to ISRO research areas (e.g., ISRO-AIIMS space medicine research in behavioural health, musculoskeletal, life support) indicate **inspiration from public research domains**, not official ISRO standards or requirements.

---

## Rule Sources & References

The **Rule Sources Modal** (📚 button in Results panel) documents every rule with:
- Rule ID & category
- Configurable assumption disclaimer
- Public reference (NASA STD-3000/3001, ESA, ISRO-AIIMS space medicine, etc.)
- Link to source document where available

Key references include:
- NASA STD-3001 Vol 2: Space Flight Human-System Standard
- NASA STD-3000: Man-Systems Integration Standards (historical)
- ESA Human Spaceflight Standards
- ISRO-AIIMS Collaborative Space Medicine Research (behavioural health, musculoskeletal, life support)
- International Space Station (ISS) heritage requirements
- Deep Space Gateway / Lunar Gateway concept studies

---

## Testing

```bash
# Unit tests (Vitest)
npx vitest run
# 107 tests: 39 scoring + 46 rules + 22 storage

# E2E smoke tests (Playwright)
npx playwright test
# 11 passing tests covering load, presets, analysis, scenarios, rules editor
```

---

## Building for Production

```bash
npm run build
# Outputs to dist/
# Run `npm run preview` to test production build locally
```

---

## Deployment (Vercel)

1. Push to GitHub
2. Import repository in Vercel
3. Framework preset: **Vite**
4. Build command: `npm run build`
5. Output directory: `dist`
6. Deploy

---

## License

MIT License - See LICENSE file for details.

---

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make changes with tests
4. Run `npm run lint && npx vitest run && npx playwright test`
5. Submit PR

---

## Roadmap

- [ ] Multi-floor support
- [ ] Export to JSON/CSV
- [ ] Import from JSON
- [ ] 3D visualization (Three.js)
- [ ] More scenario types (depressurization, power loss)
- [ ] Comparison mode (side-by-side layouts)