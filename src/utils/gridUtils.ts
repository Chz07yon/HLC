import { Settings, ZoneType } from '../types';
import { GRID_SIZE } from '../constants';

export function createEmptyGrid(): (ZoneType | null | 'void')[][] {
  return Array(GRID_SIZE)
    .fill(null)
    .map(() => Array(GRID_SIZE).fill(null));
}

export function applyShapeMask(
  grid: (ZoneType | null | 'void')[][],
  settings: Settings
): (ZoneType | null | 'void')[][] {
  const newGrid = grid.map((row) => [...row]);
  const { shape, width, height } = settings;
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
        newGrid[y][x] = 'void';
      }
    }
  }

  return newGrid;
}

export function generateGridFromSettings(settings: Settings): (ZoneType | null | 'void')[][] {
  const emptyGrid = createEmptyGrid();
  return applyShapeMask(emptyGrid, settings);
}

export function mergeZones(
  oldGrid: (ZoneType | null | 'void')[][],
  newGrid: (ZoneType | null | 'void')[][]
): (ZoneType | null | 'void')[][] {
  return newGrid.map((row, y) =>
    row.map((cell, x) => {
      if (cell === 'void') return 'void';
      return oldGrid[y]?.[x] ?? null;
    })
  );
}

export function getGridBounds(
  grid: (ZoneType | null | 'void')[][]
): { minX: number; maxX: number; minY: number; maxY: number } | null {
  let minX = GRID_SIZE,
    maxX = -1,
    minY = GRID_SIZE,
    maxY = -1;
  let found = false;

  for (let y = 0; y < GRID_SIZE; y++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      if (grid[y][x] !== 'void') {
        found = true;
        minX = Math.min(minX, x);
        maxX = Math.max(maxX, x);
        minY = Math.min(minY, y);
        maxY = Math.max(maxY, y);
      }
    }
  }

  return found ? { minX, maxX, minY, maxY } : null;
}

export function calculateStats(grid: (ZoneType | null | 'void')[][], ceilingHeight: number) {
  let totalCells = 0;
  const zoneCounts: Record<string, number> = {};

  for (const row of grid) {
    for (const cell of row) {
      if (cell !== 'void') {
        totalCells++;
        if (cell) {
          zoneCounts[cell] = (zoneCounts[cell] || 0) + 1;
        }
      }
    }
  }

  const floorArea = totalCells * 1;
  const volume = floorArea * ceilingHeight;

  return { totalCells, zoneCounts, floorArea, volume };
}

export function getNetHabitableCells(grid: (ZoneType | null | 'void')[][]): number {
  const excluded = new Set(['storage', 'exit']);
  let count = 0;
  for (const row of grid) {
    for (const cell of row) {
      if (cell !== 'void' && cell !== null && !excluded.has(cell)) {
        count++;
      }
    }
  }
  return count;
}

export function getUsableCells(grid: (ZoneType | null | 'void')[][]): number {
  let count = 0;
  for (const row of grid) {
    for (const cell of row) {
      if (cell !== 'void') count++;
    }
  }
  return count;
}