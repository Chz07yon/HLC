import type { SavedLayout, ZoneType } from '../types';
import { GRID_SIZE } from '../constants';

// Helper to create a grid with shape mask applied
function createBaseGrid(shape: SavedLayout['settings']['shape'], width: number, height: number): (ZoneType | null | 'void')[][] {
  const grid: (ZoneType | null | 'void')[][] = Array<ZoneType | null | 'void'>(GRID_SIZE)
    .fill(null)
    .map(() => Array<ZoneType | null | 'void'>(GRID_SIZE).fill(null));

  const centerX = GRID_SIZE / 2;
  const centerY = GRID_SIZE / 2;

  for (let y = 0; y < GRID_SIZE; y++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      let isInside = false;

      switch (shape) {
        case 'rectangle': {
          const startX = Math.floor((GRID_SIZE - width) / 2);
          const startY = Math.floor((GRID_SIZE - height) / 2);
          isInside = x >= startX && x < startX + width && y >= startY && y < startY + height;
          break;
        }
        case 'L': {
          const startX = Math.floor((GRID_SIZE - width) / 2);
          const startY = Math.floor((GRID_SIZE - height) / 2);
          const cutoutSize = Math.min(width, height) / 2;
          const inMainRect = x >= startX && x < startX + width && y >= startY && y < startY + height;
          const inCutout =
            x >= startX + width - cutoutSize &&
            x < startX + width &&
            y >= startY &&
            y < startY + cutoutSize;
          isInside = inMainRect && !inCutout;
          break;
        }
        case 'circle': {
          const radius = Math.min(width, height) / 2;
          const dx = x - centerX + 0.5;
          const dy = y - centerY + 0.5;
          isInside = dx * dx + dy * dy <= radius * radius;
          break;
        }
      }

      if (!isInside) {
        grid[y][x] = 'void';
      }
    }
  }

  return grid;
}

function setZones(grid: (ZoneType | null | 'void')[][], zones: { zone: ZoneType; cells: [number, number][] }[]) {
  for (const { zone, cells } of zones) {
    for (const [r, c] of cells) {
      if (r >= 0 && r < GRID_SIZE && c >= 0 && c < GRID_SIZE && grid[r][c] !== 'void') {
        grid[r][c] = zone;
      }
    }
  }
}

// ============================================================================
// Bad Example - Multiple violations for demo
// ============================================================================
function createBadExampleGrid(): (ZoneType | null | 'void')[][] {
  const grid = createBaseGrid('rectangle', 10, 10);

  // Violations:
  // 1. Exercise next to Sleep (adjacency)
  // 2. Hygiene next to Food (adjacency)
  // 3. No exits
  // 4. Insufficient sleep area
  // 5. No medical, no work

  setZones(grid, [
    // Sleep - only 2 cells (need 6 for 4 crew)
    { zone: 'sleep', cells: [[5, 5], [5, 6]] },
    // Exercise RIGHT NEXT TO sleep (conflict!)
    { zone: 'exercise', cells: [[5, 7], [5, 8], [6, 7], [6, 8]] },
    // Food
    { zone: 'food', cells: [[7, 5], [7, 6], [8, 5], [8, 6]] },
    // Hygiene RIGHT NEXT TO food (conflict!)
    { zone: 'hygiene', cells: [[7, 7], [8, 7]] },
    // No medical, no work, no storage, no exits
  ]);

  return grid;
}

// ============================================================================
// Good Example - Passes all checks
// ============================================================================
function createGoodExampleGrid(): (ZoneType | null | 'void')[][] {
  const grid = createBaseGrid('rectangle', 10, 10);

  setZones(grid, [
    // Sleep - 6 cells (1.5 * 4 crew = 6)
    { zone: 'sleep', cells: [[5, 5], [5, 6], [5, 7], [5, 8], [6, 5], [6, 6]] },
    // Exercise - 6 cells (1.5 * 4 = 6), placed away from sleep
    { zone: 'exercise', cells: [[5, 9], [6, 9], [7, 9], [8, 9], [9, 9], [9, 8]] },
    // Food - 4 cells (1.0 * 4 = 4)
    { zone: 'food', cells: [[7, 5], [7, 6], [8, 5], [8, 6]] },
    // Hygiene - 2 cells (0.5 * 4 = 2), away from food
    { zone: 'hygiene', cells: [[9, 5], [9, 6]] },
    // Medical - 2 cells
    { zone: 'medical', cells: [[9, 7], [9, 8]] },
    // Work - 4 cells
    { zone: 'work', cells: [[6, 7], [6, 8], [7, 7], [7, 8]] },
    // Storage - 2 cells
    { zone: 'storage', cells: [[8, 7], [8, 8]] },
    // Exits - 2 (crew > 3 needs 2), at opposite corners
    { zone: 'exit', cells: [[5, 9], [9, 5]] },
  ]);

  return grid;
}

// ============================================================================
// ISS Style - Circular, long mission (180 days), 6 crew
// ============================================================================
function createISSStyleGrid(): (ZoneType | null | 'void')[][] {
  const grid = createBaseGrid('circle', 16, 16);

  setZones(grid, [
    // Sleep - 9 cells (1.5 * 6 = 9)
    { zone: 'sleep', cells: [
      [12, 13], [12, 14], [12, 15],
      [13, 13], [13, 14], [13, 15],
      [14, 13], [14, 14], [14, 15],
    ]},
    // Exercise - 9 cells (1.5 * 6 = 9), opposite side
    { zone: 'exercise', cells: [
      [16, 15], [16, 16], [16, 17],
      [17, 15], [17, 16], [17, 17],
      [18, 15], [18, 16], [18, 17],
    ]},
    // Food - 6 cells (1.0 * 6 = 6)
    { zone: 'food', cells: [
      [12, 16], [12, 17], [13, 16], [13, 17], [14, 16], [14, 17],
    ]},
    // Hygiene - 3 cells (0.5 * 6 = 3)
    { zone: 'hygiene', cells: [
      [11, 14], [11, 15], [11, 16],
    ]},
    // Medical - 3 cells
    { zone: 'medical', cells: [
      [15, 11], [15, 12], [16, 11],
    ]},
    // Work - 6 cells
    { zone: 'work', cells: [
      [16, 11], [16, 12], [17, 11], [17, 12], [18, 11], [18, 12],
    ]},
    // Storage - 3 cells
    { zone: 'storage', cells: [
      [11, 11], [11, 12], [12, 11],
    ]},
    // Exits - 2 at opposite sides
    { zone: 'exit', cells: [
      [10, 15], [20, 15],
    ]},
  ]);

  return grid;
}

const baseLayout = {
  createdAt: '2024-01-01T00:00:00.000Z',
  savedAt: '2024-01-01T00:00:00.000Z',
  version: 1,
};

export const PRESET_LAYOUTS: SavedLayout[] = [
  {
    ...baseLayout,
    id: 'preset-bad',
    name: 'Bad Example (Violations)',
    settings: { crewSize: 4, missionDays: 30, shape: 'rectangle', width: 10, height: 10 },
    grid: createBadExampleGrid(),
  },
  {
    ...baseLayout,
    id: 'preset-good',
    name: 'Good Example (Passing)',
    settings: { crewSize: 4, missionDays: 30, shape: 'rectangle', width: 10, height: 10 },
    grid: createGoodExampleGrid(),
  },
  {
    ...baseLayout,
    id: 'preset-iss',
    name: 'ISS Style (180 Days)',
    settings: { crewSize: 6, missionDays: 180, shape: 'circle', width: 16, height: 16 },
    grid: createISSStyleGrid(),
  },
];

// Helper to load presets into localStorage if empty
export function seedPresetsIfEmpty(): void {
  try {
    const existing = localStorage.getItem('habitat-saved-layouts');
    if (!existing) {
      localStorage.setItem('habitat-saved-layouts', JSON.stringify(PRESET_LAYOUTS));
      return;
    }
    const parsed = JSON.parse(existing) as unknown;
    if (!Array.isArray(parsed) || parsed.length === 0) {
      localStorage.setItem('habitat-saved-layouts', JSON.stringify(PRESET_LAYOUTS));
    }
  } catch {
    // Ignore errors
  }
}