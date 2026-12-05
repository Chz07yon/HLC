export type ZoneType =
  | 'sleep'
  | 'exercise'
  | 'hygiene'
  | 'food'
  | 'work'
  | 'medical'
  | 'storage'
  | 'exit';

export type ShapeType = 'rectangle' | 'L' | 'circle';

export interface Settings {
  crewSize: number;
  missionDays: number;
  shape: ShapeType;
  width: number;
  height: number;
}

export interface Layout {
  id: string;
  name: string;
  settings: Settings;
  grid: (ZoneType | null | 'void')[][];
  createdAt: string;
}

export interface SavedLayout extends Layout {
  savedAt: string;
  version: number;
}

export const LAYOUT_VERSION = 1;

export const DEFAULT_SETTINGS: Settings = {
  crewSize: 4,
  missionDays: 30,
  shape: 'rectangle',
  width: 20,
  height: 20,
};

export const ZONE_TYPES: ZoneType[] = [
  'sleep',
  'exercise',
  'hygiene',
  'food',
  'work',
  'medical',
  'storage',
  'exit',
];

export const SHAPES: ShapeType[] = ['rectangle', 'L', 'circle'];

export const CREW_SIZE_RANGE = { min: 1, max: 12 } as const;
export const GRID_DIMENSION_RANGE = { min: 5, max: 30 } as const;
export const MISSION_DAYS_RANGE = { min: 1, max: 1000 } as const;
export const MISSION_PRESETS = [7, 30, 180, 500] as const;
export type MissionPreset = (typeof MISSION_PRESETS)[number];