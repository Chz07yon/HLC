# Habitat Layout Creator

An interactive habitat layout design tool for space missions. Design, validate, and compare habitat layouts with real-time analysis.

![Habitat Layout Creator](https://img.shields.io/badge/React-18-61DAFB?logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript)
![Vite](https://img.shields.io/badge/Vite-5-646CFF?logo=vite)
![Tailwind](https://img.shields.io/badge/Tailwind-3-38B2AC?logo=tailwindcss)
![Tests](https://img.shields.io/badge/Tests-44_passing-brightgreen)

## Features

### 🎨 Interactive Grid Editor
- **30×30 grid** — 1 cell = 1m², 30px rendering
- **8 zone types**: Sleep, Exercise, Hygiene, Food, Work, Medical, Storage, Exit
- **Click & drag** to paint zones, right-click to erase
- **Keyboard shortcuts**: `1-8` for zones, `E` for eraser
- **Void cells** automatically masked by habitat shape (rectangle, L-shape, circle)

### 📊 Real-time Analysis
- **Volume per crew** vs mission-length thresholds (<30d: 10m³, 30-180d: 15m³, >180d: 20m³)
- **Per-zone minimums** scaled by crew size
- **Adjacency conflicts**: Exercise/Work ↔ Sleep/Medical, Hygiene ↔ Food
- **Egress paths**: BFS to exits, max distance (≤3 crew: 15m, >3: 10m)
- **Requirements**: Sleep, Food, Hygiene, Medical, Work always required; Exercise for >30d missions

### 🏆 Scoring System
- **0-100 score** with weighted categories:
  - Volume: 30%
  - Exits: 30%
  - Adjacency: 25%
  - Completeness: 15%
- **Penalties**: Critical -25, Warning -10, Info -3
- **Color-coded gauge**: 🔴 <50, 🟡 50-79, 🟢 ≥80

### 💡 Actionable Suggestions
- "Move Exercise at least 2 cells away from Sleep"
- "Add ~12 m² to Sleep for 6 crew"
- "Add a second exit on the opposite side"
- Click any issue to highlight affected cells on grid

### 💾 Persistence & Sharing
- **localStorage** — layouts survive browser refresh
- **Save/Load/Delete/Duplicate** named layouts
- **Export JSON** — download or copy to clipboard
- **Import JSON** — file upload or paste, with validation
- **3 Preset layouts**: "Bad Example", "Good Example", "ISS Style"

### ⚖️ Layout Comparison
- **Side-by-side** read-only grids
- **Dual score gauges** with category breakdown bars
- **Winner badges** per category (🟢 Better / 🔴 Worse)
- **Key metrics**: Volume/crew, floor area, issue counts

### ⌨️ Keyboard Shortcuts
| Key | Action |
|-----|--------|
| `1-8` | Select zone (Sleep, Exercise, Hygiene, Food, Work, Medical, Storage, Exit) |
| `E` | Eraser / Clear selection |
| `Ctrl+Z` | Undo |
| `Ctrl+Y` / `Ctrl+Shift+Z` | Redo |
| `?` / `Ctrl+H` | Show shortcuts help |
| `Click+Drag` | Paint selected zone |
| `Right-click` | Erase cell |
| `Click issue` | Highlight affected cells |

## Quick Start

```bash
# Install dependencies
npm install

# Start development server
npm run dev
# → http://localhost:5173

# Run tests
npx vitest run

# Production build
npm run build
# → dist/ folder ready for deployment
```

## Deploy to Vercel

1. Push to GitHub
2. Import repository in Vercel
3. Vercel auto-detects Vite:
   - Build Command: `npm run build`
   - Output Directory: `dist`
4. Deploy!

The `vercel.json` includes SPA rewrites and asset caching headers.

## Project Structure

```
src/
├── data/
│   └── presets.ts          # 3 preset layouts
├── utils/
│   ├── gridUtils.ts        # Grid generation, shape masks, stats
│   ├── storage.ts          # localStorage persistence
│   └── history.ts          # Undo/redo logic
├── components/
│   ├── Sidebar.tsx         # Settings + LayoutManager
│   ├── Grid.tsx            # Grid editor with live stats
│   ├── GridCell.tsx        # Individual cell with highlight
│   ├── ResultsPanel.tsx    # Score gauge, issues, suggestions
│   ├── LayoutManager.tsx   # Save/load/export/import UI
│   ├── CompareModal.tsx    # Side-by-side comparison
│   ├── OnboardingTooltip.tsx # First-time user tour
│   └── ShortcutsHelp.tsx   # Keyboard cheatsheet modal
├── store/
│   └── useLayoutStore.ts   # Zustand store with history
├── rules.ts                # Pure analyze() → Issue[]
├── score.ts                # computeScore() + generateSuggestions()
├── types.ts                # TypeScript interfaces
├── constants.ts            # Colors, labels, config
└── App.tsx                 # Main shell + keyboard handler
```

## Tech Stack

- **React 18** + **TypeScript 5**
- **Vite 5** for fast dev/build
- **Zustand** for state management + persistence
- **Tailwind CSS 3** for styling
- **Vitest** for unit testing (44 tests)
- **ESLint** + **TypeScript strict mode**

## Development

```bash
# Lint
npm run lint

# Type check
npx tsc --noEmit

# Test with UI
npx vitest --ui
```

## License

MIT