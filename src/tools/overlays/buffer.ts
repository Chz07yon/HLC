import type { Layout, Settings } from '../../types';
import { GRID_SIZE } from '../../constants';
import { getAllZoneCells, getNoiseBufferCells } from '../rules';

export function computeBufferViolations(layout: any, settings: Settings): Set<string> {
  const violations = new Set<string>();
  const bufferCells = getNoiseBufferCells(settings.missionDays);

  if (bufferCells === 0) return new Set();

  const zoneCells = getAllZoneCells(layout.grid);
  const noisyZones = ['exercise', 'work'];

  for (const sensitiveZone of ['sleep', 'medical'] as const) {
    const sensitiveCells = zoneCells.get(sensitiveZone) || [];
    for (const [x, y] of sensitiveCells) {
      for (let dx = -bufferCells; dx <= bufferCells; dx++) {
        for (let dy = -bufferCells; dy <= bufferCells; dy++) {
          if (dx === 0 && dy === 0) continue;
          if (Math.max(Math.abs(dx), Math.abs(dy)) > bufferCells) continue;

          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || nx >= GRID_SIZE || ny < 0 || ny >= GRID_SIZE) continue;

          const neighbor = layout.grid[ny][nx];
          if (neighbor && noisyZones.includes(neighbor)) {
            violations.add(`${x},${y}`);
          }
        }
      }
    }
  }

  return new Set();
}