import { Settings, ZoneType } from '../types';
import { GRID_SIZE } from '../constants';

export function createEmptyGrid(): (ZoneType | null | 'void')[][] {
  return Array<ZoneType | null | 'void'>(GRID_SIZE)
    .fill(null)
    .map(() => Array<ZoneType | null | 'void'>(GRID_SIZE).fill(null));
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
        case 'two-module': {
          // Two circles joined by a connector (HOPE-style)
          // Habitat module: circle radius 4, centered at (centerX - 7, centerY)
          // Utility module: circle radius 2.5, centered at (centerX + 7, centerY)
          // Connector: 2 cells wide x 3 cells long, horizontal between circles
          const habitatCenterX = centerX - 7;
          const habitatCenterY = centerY;
          const habitatRadius = 4;
          const utilityCenterX = centerX + 7;
          const utilityCenterY = centerY;
          const utilityRadius = 2.5;
          
          const dxHabitat = x - habitatCenterX + 0.5;
          const dyHabitat = y - habitatCenterY + 0.5;
          const inHabitat = dxHabitat * dxHabitat + dyHabitat * dyHabitat <= habitatRadius * habitatRadius;
          
          const dxUtility = x - utilityCenterX + 0.5;
          const dyUtility = y - utilityCenterY + 0.5;
          const inUtility = dxUtility * dxUtility + dyUtility * dyUtility <= utilityRadius * utilityRadius;
          
          // Connector: horizontal corridor between circles
          // From x = centerX - 3 to centerX + 3, y = centerY - 1 to centerY + 1 (2 cells wide, 7 cells long)
          const inConnector = x >= centerX - 3 && x <= centerX + 3 && y >= centerY - 1 && y <= centerY + 1;
          
          isInside = inHabitat || inUtility || inConnector;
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

/**
 * Convert a clientX/clientY pointer event into grid cell coordinates.
 * rect is the bounding client rect of the grid element (the inner cells container),
 * cellSize is the pixel size of one cell, and bounds are the grid's logical min/max.
 * Returns null if the point falls outside the grid bounds.
 */
export function clientToCell(
  rect: DOMRect,
  clientX: number,
  clientY: number,
  cellSize: number,
  bounds: { minX: number; maxX: number; minY: number; maxY: number }
): { x: number; y: number } | null {
  if (rect.width <= 0 || rect.height <= 0) return null;

  const col = Math.floor((clientX - rect.left) / cellSize) + bounds.minX;
  const row = Math.floor((clientY - rect.top) / cellSize) + bounds.minY;

  if (col < bounds.minX || col > bounds.maxX || row < bounds.minY || row > bounds.maxY) {
    return null;
  }

  return { x: col, y: row };
}

/**
 * Bresenham line algorithm: returns every grid cell on the line from `a` to `b`
 * (inclusive of both endpoints). Works for horizontal, vertical, diagonal,
 * steep and reversed directions. Used to fill the gaps left by pointer moves
 * so dragging never skips cells.
 */
export function cellsBetween(
  a: { x: number; y: number },
  b: { x: number; y: number }
): { x: number; y: number }[] {
  const cells: { x: number; y: number }[] = [];
  let x0 = a.x;
  let y0 = a.y;
  const x1 = b.x;
  const y1 = b.y;
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    cells.push({ x: x0, y: y0 });
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x0 += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y0 += sy;
    }
  }
  return cells;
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

  const floorArea = totalCells * 1; // 1m² per cell
  const volume = floorArea * ceilingHeight;

  return { totalCells, zoneCounts, floorArea, volume };
}