import type { Layout, Settings } from '../../types';
import { GRID_SIZE } from '../../constants';
import { getExitCells, multiSourceBFSWithOptions, getMaxPathLength } from '../rules';

export interface OverlayData {
  type: 'noise' | 'egress' | 'zoneArea';
  cellValues: Map<string, number>;
  minValue: number;
  maxValue: number;
  legend: { label: string; color: string; value: number }[];
}

export function computeEgressOverlay(layout: any): any {
  const { grid, settings } = layout;
  const exits = getExitCells(grid);
  const maxPathLength = getMaxPathLength(settings.crewSize, settings.missionDays);
  const obstacleZones = new Set(['storage']);

  if (exits.length === 0) {
    // No exits - all cells are unreachable
    const cellValues = new Map<string, number>();
    for (let y = 0; y < GRID_SIZE; y++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        if (layout.grid[y][x] && layout.grid[y][x] !== 'void' && layout.grid[y][x] !== 'exit' && layout.grid[y][x] !== 'storage') {
          cellValues.set(`${x},${y}`, 1); // Max value = unreachable
        }
      }
      return {
        type: 'egress',
        cellValues,
        minValue: 0,
        maxValue: 1,
        legend: [
          { label: 'Close', color: '#006d2c', value: 0 },
          { label: 'Medium', color: '#66c2a4', value: 0.5 },
          { label: 'Far', color: '#bd0026', value: 1 },
        ],
      };
    }

    // Multi-source BFS from all exits
    const distances = multiSourceBFSWithOptions(layout.grid, exits, obstacleZones);

    const cellValues = new Map<string, number>();
    let minValue = Infinity;
    let maxValue = -Infinity;

    for (let y = 0; y < GRID_SIZE; y++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        const zone = layout.grid[y][x];
        if (!zone || zone === 'void' || zone === 'exit' || zone === 'storage') continue;

        const key = `${x},${y}`;
        const dist = distances.get(key);

        if (dist === undefined) {
          // Unreachable
          cellValues.set(`${x},${y}`, 1);
          maxValue = Math.max(maxValue, 1);
        } else if (dist > maxPathLength) {
          // Beyond max path length
          const normalized = Math.min(1, (dist - maxPathLength) / (maxPathLength * 2));
          cellValues.set(`${x},${y}`, 0.5 + normalized * 0.5);
          minValue = Math.min(minValue, 0.5 + normalized * 0.5);
          maxValue = Math.max(maxValue, 0.5 + normalized * 0.5);
        } else {
          // Within range
          const normalized = dist / maxPathLength;
          cellValues.set(`${x},${y}`, normalized * 0.4); // 0 to 0.4
          minValue = Math.min(minValue, normalized * 0.4);
          maxValue = Math.max(maxValue, normalized * 0.4);
        }
      }
    }

    const legend = [
      { label: 'Close', color: '#006d2c', value: 0 },
      { label: 'Medium', color: '#66c2a4', value: 0.5 },
      { label: 'Far', color: '#fd8d3c', value: 0.75 },
      { label: 'Unreachable', color: '#bd0026', value: 1 },
    ];

    return {
      type: 'egress',
      cellValues,
      minValue,
      maxValue: maxValue === -Infinity ? 1 : maxValue,
      legend,
    };
  }
}