import type { Layout } from '../../types';
import { GRID_SIZE } from '../../constants';
import { chebyshevDistance, RULES_CONFIG, getNoiseBufferCells } from '../rules';

export interface OverlayData {
  type: 'noise' | 'egress' | 'zoneArea';
  cellValues: Map<string, number>;
  minValue: number;
  maxValue: number;
  legend: { label: string; color: string; value: number }[];
}

export function computeNoiseOverlay(layout: any): any {
  const { grid, settings } = layout;
  const noiseConfig = RULES_CONFIG.noise;
  const bufferCells = getNoiseBufferCells(settings.missionDays);

  // Collect noise sources
  const noiseSources: Array<{ x: number; y: number; level: number }> = [];
  for (let y = 0; y < GRID_SIZE; y++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const zone = layout.grid[y][x];
      if (zone && zone !== 'void') {
        const level = noiseConfig.noiseLevels[zone] || 0;
        if (level > 0) {
          noiseSources.push({ x, y, level });
        }
      }
    }

    // Compute noise at each sensitive cell
    const cellValues = new Map<string, number>();
    let minValue = Infinity;
    let maxValue = -Infinity;

    for (let y = 0; y < GRID_SIZE; y++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        const zone = layout.grid[y][x];
        if (!zone || zone === 'void') continue;

        const sensitivity = noiseConfig.sensitivities[zone] || 0;
        if (sensitivity === 0) continue;

        let totalNoise = 0;
        for (const source of noiseSources) {
          const dist = chebyshevDistance(x, y, source.x, source.y);
          if (dist <= noiseConfig.radius) {
            totalNoise += source.level / (dist + 1);
          }
        }

        // Check buffer requirement for long missions
        if (bufferCells > 0 && (zone === 'sleep' || zone === 'medical')) {
          for (const source of noiseSources) {
            const dist = chebyshevDistance(x, y, source.x, source.y);
            if (dist <= bufferCells && source.level >= 2) {
              totalNoise = Math.max(totalNoise, noiseConfig.threshold + 0.1);
            }
          }
        }

        const effectiveNoise = totalNoise * noiseConfig.sensitivities[zone] || 0;
        if (effectiveNoise > noiseConfig.threshold) {
          const normalized = Math.min(1, (effectiveNoise - noiseConfig.threshold) / (5 - noiseConfig.threshold));
          cellValues.set(`${x},${y}`, normalized);
          minValue = Math.min(minValue, normalized);
          maxValue = Math.max(maxValue, normalized);
        }
      }
    }

    const legend = [
      { label: 'Low', color: '#00441b', value: 0 },
      { label: 'Medium', color: '#66c2a4', value: 0.5 },
      { label: 'High', color: '#bd0026', value: 1 },
    ];

    return {
      type: 'noise',
      cellValues,
      minValue,
      maxValue: maxValue === -Infinity ? 1 : maxValue,
      legend,
    };
  }
}