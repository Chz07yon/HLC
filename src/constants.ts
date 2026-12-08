export const CEILING_HEIGHT = 2.5;
export const CELL_AREA = 1; // 1m² per cell
export const CELL_SIZE = 30; // 30px = 1m
export const GRID_SIZE = 30; // Max grid size

export const ZONE_COLORS: Record<string, string> = {
  sleep: '#4a90d9',
  exercise: '#e67e22',
  hygiene: '#2ecc71',
  food: '#e74c3c',
  work: '#9b59b6',
  medical: '#1abc9c',
  storage: '#95a5a6',
  exit: '#f39c12',
  eclss: '#ff6b6b',
  void: '#0a0a0f',
  null: '#1e1e2e',
};

export const ZONE_LABELS: Record<string, string> = {
  sleep: 'Sleep Quarters',
  exercise: 'Exercise',
  hygiene: 'Hygiene',
  food: 'Food Prep/Dining',
  work: 'Workstations',
  medical: 'Medical Bay',
  storage: 'Storage',
  exit: 'Airlock/Exit',
  eclss: 'ECLSS (Life Support)',
  void: 'Void',
  null: 'Empty',
};

export const ZONE_ICONS: Record<string, string> = {
  sleep: '🛏️',
  exercise: '🏋️',
  hygiene: '🚿',
  food: '🍽️',
  work: '💻',
  medical: '🏥',
  storage: '📦',
  exit: '🚪',
  eclss: '🌬️',
  void: '▢',
  null: '·',
};

export const MISSION_PRESETS = [7, 30, 180, 500] as const;
export type MissionPreset = (typeof MISSION_PRESETS)[number];