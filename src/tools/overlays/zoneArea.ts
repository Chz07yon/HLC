import type { Layout, ZoneType, Settings } from '../../types';
import { GRID_SIZE } from '../../constants';
import { getAllZoneCells, getMedicalMinAreaPerPerson, getExerciseMinAreaPerPerson } from '../rules';

export interface OverlayData {
  type: 'noise' | 'egress' | 'zoneArea';
  cellValues: Map<string, number>;
  minValue: number;
  maxValue: number;
  legend: { label: string; color: string; value: number }[];
}

export interface ZoneAreaInfo {
  zone: ZoneType;
  currentArea: number;
  requiredArea: number;
  shortfall: number;
  adequacy: 'critical' | 'warning' | 'good' | 'excellent';
}

export function computeZoneAreaOverlay(layout: any): { overlay: any; zoneInfos: ZoneAreaInfo[] } {
  const { grid, settings } = layout;
  const zoneCells = getAllZoneCells(grid);

  const minAreaPerPerson: Record<string, number> = {
    sleep: 1.5,
    hygiene: 0.5,
    food: 1.0,
    exercise: getExerciseMinAreaPerPerson(settings.missionDays),
    work: 1.0,
    medical: getMedicalMinAreaPerPerson(settings.missionDays),
    storage: 0.5,
    exit: 0,
    eclss: 0.5,
  };

  const cellValues = new Map<string, number>();
  const zoneInfos: ZoneAreaInfo[] = [];
  let minValue = Infinity;
  let maxValue = -Infinity;

  for (const [zone, cells] of zoneCells) {
    const required = Math.ceil(minAreaPerPerson[zone] * settings.crewSize);
    const actual = cells.length;
    const shortfall = Math.max(0, required - actual);

    let adequacy: ZoneAreaInfo['adequacy'] = 'excellent';
    let normalizedValue = 0;

    if (shortfall > 0) {
      const ratio = shortfall / required;
      if (ratio > 0.5) {
        adequacy = 'critical';
        normalizedValue = 0.75 + 0.25 * Math.min(1, ratio);
      } else {
        adequacy = 'warning';
        normalizedValue = 0.25 + 0.5 * ratio;
      }
    } else if (actual === required) {
      adequacy = 'good';
      normalizedValue = 0.25;
    } else {
      adequacy = 'excellent';
      normalizedValue = 0.1;
    }

    zoneInfos.push({
      zone: zone as ZoneType,
      currentArea: actual,
      requiredArea: required,
      shortfall,
      adequacy,
    });

    // Apply to all cells of this zone
    for (const [x, y] of zoneCells.get(zone) || []) {
      cellValues.set(`${x},${y}`, normalizedValue);
      minValue = Math.min(minValue, normalizedValue);
      maxValue = Math.max(maxValue, normalizedValue);
    }
  }

  const legend = [
    { label: 'Excellent', color: '#00441b', value: 0.1 },
    { label: 'Good', color: '#238b45', value: 0.25 },
    { label: 'Low', color: '#fd8d3c', value: 0.5 },
    { label: 'Critical', color: '#bd0026', value: 1 },
  ];

  return {
    overlay: {
      type: 'zoneArea',
      cellValues,
      minValue,
      maxValue: maxValue === -Infinity ? 1 : maxValue,
      legend,
    },
    zoneInfos,
  };
}