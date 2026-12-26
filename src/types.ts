export type ZoneType =
  | 'sleep'
  | 'exercise'
  | 'hygiene'
  | 'food'
  | 'work'
  | 'medical'
  | 'storage'
  | 'exit'
  | 'eclss';

export type ShapeType = 'rectangle' | 'L' | 'circle' | 'two-module';

export type MissionProfile = 'short' | 'medium' | 'long';

export type ScenarioType = 'exit-blocked' | 'fire';

export type OverlayType = 'none' | 'noise' | 'egress' | 'zoneArea';

export type ToolType = 'brush' | 'rectangle' | 'flood' | 'line' | 'eraser' | 'select';

export type TabType = 'score' | 'issues' | 'scenarios' | 'rules';

export type Theme = 'light' | 'dark';

export interface Settings {
  crewSize: number;
  missionDays: number;
  shape: ShapeType;
  width: number;
  height: number;
  // Configurable rules overrides (stored per layout)
  rulesConfig?: RulesConfigOverride;
}

export interface RulesConfigOverride {
  volume?: {
    minVolumePerPerson?: { short: number; medium: number; long: number };
  };
  egress?: {
    maxPathLength?: { crewLE3: number; crewGT3: number };
  };
  noise?: {
    noiseLevels?: Record<ZoneType, number>;
    sensitivities?: Record<ZoneType, number>;
    radius?: number;
    threshold?: number;
    bufferCells?: { short: number; medium: number; long: number };
  };
  requirements?: {
    medicalMinAreaPerPerson?: { short: number; medium: number; long: number };
    exerciseMinAreaPerPerson?: { short: number; medium: number; long: number };
  };
}

export interface Layout {
  id: string;
  name: string;
  settings: Settings;
  grid: (ZoneType | null | 'void')[][];
  createdAt: string;
}

export interface LayoutState {
  currentLayout: Layout | null;
  settings: Settings;
  selectedZone: ZoneType | null;
  isPainting: boolean;
  paintAction: 'paint' | 'erase' | null;
  rulesEditorOpen: boolean;
  activeTool: ToolType;
  toolState: ToolState | null;
  viewport: Viewport;
  overlayMode: OverlayType;
  selection: Selection | null;
  highlightedCells: Set<string>;
  showGridLines: boolean;
  activeTab: TabType;
  activeScenario: 'exit-blocked' | 'fire' | null;
  exitBlockedIndex: number;
  fireZone: ZoneType;
  sourcesModalOpen: boolean;
}

export interface Viewport {
  x: number;
  y: number;
  scale: number;
}

export interface Selection {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ToolState {
  type: ToolType;
  startX?: number;
  startY?: number;
  currentX?: number;
  currentY?: number;
  previewCells?: [number, number][];
}

export interface HoverInfo {
  x: number;
  y: number;
  zone: ZoneType | null | 'void';
  distanceToExit: number | null;
  noiseLevel: number | null;
}

export interface Issue {
  id: string;
  severity: 'critical' | 'warning' | 'info';
  category: 'volume' | 'noise' | 'egress' | 'requirements' | 'scenario';
  message: string;
  cells?: [number, number][];
  touchingCount?: number;
  scenarioType?: string;
  rule?: string;
  basis?: string;
}

export interface ScoreBreakdown {
  volume: number;
  noise: number;
  exits: number;
  completeness: number;
}

export interface ScoreResult {
  total: number;
  breakdown: ScoreBreakdown;
  resilience?: number;
}

export interface Suggestion {
  issueId: string;
  text: string;
  priority: 'critical' | 'warning' | 'info';
}

export interface ScenarioResult {
  type: ScenarioType;
  description: string;
  issues: Issue[];
  resilienceScore: number;
  affectedZones: Map<ZoneType, { unreachable: number; longPath: number; evacuationTime: number }>;
}

export interface ZoneAreaInfo {
  zone: ZoneType;
  currentArea: number;
  requiredArea: number;
  shortfall: number;
  adequacy: 'critical' | 'warning' | 'good' | 'excellent';
}

export interface OverlayData {
  type: OverlayType;
  cellValues: Map<string, number>;
  minValue: number;
  maxValue: number;
  legend: { label: string; color: string; value: number }[];
}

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
  'eclss',
];

export const SHAPES: ShapeType[] = ['rectangle', 'L', 'circle', 'two-module'];

export const CREW_SIZE_RANGE = { min: 1, max: 12 } as const;
export const GRID_DIMENSION_RANGE = { min: 5, max: 30 } as const;
export const MISSION_DAYS_RANGE = { min: 1, max: 1000 } as const;
export const MISSION_PRESETS = [7, 30, 90, 180, 365, 500, 1000] as const;

export interface MissionPreset {
  id: string;
  name: string;
  description: string;
  crewSize: number;
  missionDays: number;
  shape: ShapeType;
  width: number;
  height: number;
  exampleLayout: Layout;
}

export const DEFAULT_RULES_CONFIG_OVERRIDE: RulesConfigOverride = {
  volume: {
    minVolumePerPerson: { short: 10, medium: 15, long: 20 },
  },
  egress: {
    maxPathLength: { crewLE3: 15, crewGT3: 10 },
  },
  noise: {
    noiseLevels: {
      sleep: 0,
      exercise: 3,
      hygiene: 2,
      food: 1,
      work: 3,
      medical: 1,
      storage: 0,
      exit: 0,
      eclss: 2,
    },
    sensitivities: {
      sleep: 3,
      exercise: 0,
      hygiene: 0,
      food: 1,
      work: 2,
      medical: 3,
      storage: 0,
      exit: 0,
      eclss: 0,
    },
    radius: 3,
    threshold: 1.5,
    bufferCells: { short: 0, medium: 1, long: 2 },
  },
  requirements: {
    medicalMinAreaPerPerson: { short: 0.5, medium: 0.75, long: 1.0 },
    exerciseMinAreaPerPerson: { short: 1.0, medium: 1.5, long: 2.0 },
  },
};

export const LAYOUT_VERSION = 2;

export interface SavedLayout extends Layout {
  savedAt: string;
  version: number;
}

/**
 * Migrates a layout from an older version to the current version.
 * Handles:
 * - v0/v1: Adds default rulesConfig if missing
 * - v1: Ensures version is current
 */
export function migrateLayout(layout: Layout | SavedLayout): SavedLayout {
  const base: SavedLayout = {
    ...layout,
    savedAt: 'savedAt' in layout ? layout.savedAt : new Date().toISOString(),
    version: 'version' in layout ? layout.version : 0,
    settings: {
      ...layout.settings,
      rulesConfig: layout.settings.rulesConfig ?? DEFAULT_RULES_CONFIG_OVERRIDE,
    },
  };

  // v0/v1 migration: ensure rulesConfig exists with defaults
  base.settings.rulesConfig ??= DEFAULT_RULES_CONFIG_OVERRIDE;

  // Ensure all nested rulesConfig objects have defaults
  base.settings.rulesConfig = {
    volume: base.settings.rulesConfig.volume ?? DEFAULT_RULES_CONFIG_OVERRIDE.volume,
    egress: base.settings.rulesConfig.egress ?? DEFAULT_RULES_CONFIG_OVERRIDE.egress,
    noise: base.settings.rulesConfig.noise ?? DEFAULT_RULES_CONFIG_OVERRIDE.noise,
    requirements: base.settings.rulesConfig.requirements ?? DEFAULT_RULES_CONFIG_OVERRIDE.requirements,
  };

  // Update version to current
  base.version = LAYOUT_VERSION;

  return base;
}

// ============================================================================
// Mission Presets with Example Layouts
// ============================================================================

// Helper to create a 20x20 void grid
function createVoidGrid(): (ZoneType | null | 'void')[][] {
  const grid: (ZoneType | null | 'void')[][] = [];
  for (let r = 0; r < 20; r++) {
    grid[r] = [];
    for (let c = 0; c < 20; c++) {
      grid[r][c] = 'void';
    }
  }
  return grid;
}

// Helper to set a zone in the grid
function setZone(grid: (ZoneType | null | 'void')[][], zone: ZoneType, cells: [number, number][]) {
  for (const [r, c] of cells) {
    if (r >= 0 && r < 20 && c >= 0 && c < 20) {
      grid[r][c] = zone;
    }
  }
}

// HOPE Analog: 2 crew, 10 days, two-module
// All zones are spaced beyond the noise radius (3) so no zone hears another,
// and exits sit mid-left/mid-right so every cell is within egress range.
function createHopeLayout(): Layout {
  const grid = createVoidGrid();
  for (let r = 0; r < 20; r++) {
    for (let c = 0; c < 20; c++) {
      grid[r][c] = null;
    }
  }

  setZone(grid, 'sleep', [[5, 2], [5, 3], [6, 2]]); // 1.5 * 2 = 3 m²
  setZone(grid, 'medical', [[5, 17]]); // 0.5 * 2 = 1 m²
  setZone(grid, 'hygiene', [[14, 2]]); // 0.5 * 2 = 1 m²
  setZone(grid, 'work', [[14, 16], [14, 17]]); // 1.0 * 2 = 2 m²
  setZone(grid, 'food', [[10, 10], [10, 11]]); // 1.0 * 2 = 2 m²
  setZone(grid, 'exercise', [[10, 18], [10, 19]]); // 1.0 * 2 = 2 m²
  setZone(grid, 'eclss', [[2, 10]]); // 0.5 * 2 = 1 m²
  setZone(grid, 'storage', [[17, 10]]); // extra (obstacle, skipped in egress)
  setZone(grid, 'exit', [[5, 0], [5, 19]]); // 2 exits at mid-left / mid-right

  return {
    id: 'preset-hope',
    name: 'HOPE Analog',
    settings: { crewSize: 2, missionDays: 10, shape: 'two-module', width: 20, height: 20 },
    grid,
    createdAt: new Date().toISOString(),
  };
}

// HOPE Analog (Needs Work): same mission profile as HOPE but with deliberate flaws
// for the demo tour: exercise beside sleep (noise), a blocked exit route (egress),
// and an undersized sleep area (volume).
function createHopeFlawedLayout(): Layout {
  const grid = createVoidGrid();
  for (let r = 0; r < 20; r++) {
    for (let c = 0; c < 20; c++) {
      grid[r][c] = null;
    }
  }

  // Sleep: undersized (1 cell, need 3 m² for 2 crew)
  setZone(grid, 'sleep', [[5, 5]]);
  // Exercise RIGHT NEXT TO sleep → noise conflict
  setZone(grid, 'exercise', [[5, 6], [5, 7]]);
  // Storage blocks the corridor to the exit → egress blocked
  setZone(grid, 'storage', [[5, 8], [5, 9], [5, 10], [6, 8], [6, 9], [6, 10]]);
  // Single exit at far right, unreachable through the storage block
  setZone(grid, 'exit', [[5, 19]]);
  // Other required zones present (minimal, adequately sized)
  setZone(grid, 'food', [[10, 10], [10, 11]]);
  setZone(grid, 'hygiene', [[14, 2]]);
  setZone(grid, 'medical', [[5, 17]]);
  setZone(grid, 'work', [[14, 16], [14, 17]]);
  setZone(grid, 'eclss', [[2, 10]]);

  return {
    id: 'preset-hope-flawed',
    name: 'HOPE Analog (Needs Work)',
    settings: { crewSize: 2, missionDays: 10, shape: 'two-module', width: 20, height: 20 },
    grid,
    createdAt: new Date().toISOString(),
  };
}

// Gaganyaan LEO: 3 crew, 7 days, short mission, tight capsule.
// Zones are placed in the corners so no zone hears another (zero noise), and
// the single central exit is within egress range of every cell.
function createGaganyaanLayout(): Layout {
  const grid = createVoidGrid();
  for (let r = 0; r < 20; r++) {
    for (let c = 0; c < 20; c++) {
      grid[r][c] = null;
    }
  }

  setZone(grid, 'sleep', [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1]]); // 1.5 * 3 = 4.5 → 5 cells
  setZone(grid, 'food', [[0, 10], [0, 11], [0, 12]]); // 1.0 * 3 = 3 cells
  setZone(grid, 'hygiene', [[10, 0], [10, 1]]); // 0.5 * 3 = 1.5 → 2 cells
  setZone(grid, 'medical', [[10, 14], [10, 15]]); // 0.5 * 3 = 1.5 → 2 cells
  setZone(grid, 'work', [[9, 9], [9, 10], [10, 9]]); // 1.0 * 3 = 3 cells
  setZone(grid, 'exit', [[5, 5]]); // central exit, all cells within 15 m

  return {
    id: 'preset-gaganyaan',
    name: 'Gaganyaan LEO',
    settings: { crewSize: 3, missionDays: 7, shape: 'circle', width: 10, height: 10 },
    grid,
    createdAt: new Date().toISOString(),
  };
}

// Station-Class (BAS): 6 crew, 180 days, long mission, long profile.
// Long profile: volume 20 m³/person, medical 1.0 m²/person, exercise 2.0 m²/person,
// egress max path 8 m (crew > 3), noise buffer 2 cells.
// Sensitive zones (sleep, medical, food) cluster near exit [3,3], noisy zones
// (exercise, work, hygiene, eclss) cluster near exit [9,9]. The clusters are
// beyond the noise radius (3) of each other so no zone hears another.
function createStationLayout(): Layout {
  const grid = createVoidGrid();
  for (let r = 0; r < 20; r++) {
    for (let c = 0; c < 20; c++) {
      grid[r][c] = null;
    }
  }

  setZone(grid, 'exit', [[4, 4], [16, 16]]); // 2 exits, crew > 3
  // Sensitive cluster near exit [4,4]
  setZone(grid, 'sleep', [
    [0, 0], [0, 1], [0, 2],
    [1, 0], [1, 1], [1, 2],
    [2, 0], [2, 1], [2, 2],
  ]); // 1.5 * 6 = 9 cells
  setZone(grid, 'medical', [
    [0, 6], [0, 7], [0, 8],
    [1, 6], [1, 7], [1, 8],
  ]); // 1.0 * 6 = 6 cells
  setZone(grid, 'food', [
    [6, 0], [6, 1], [7, 0], [7, 1], [8, 0], [8, 1],
  ]); // 1.0 * 6 = 6 cells
  setZone(grid, 'work', [
    [6, 6], [6, 7],
    [7, 6], [7, 7],
    [8, 6], [8, 7],
  ]); // 1.0 * 6 = 6 cells
  // Noisy cluster near exit [16,16]
  setZone(grid, 'exercise', [
    [17, 13], [17, 14], [17, 15], [17, 16],
    [18, 13], [18, 14], [18, 15], [18, 16],
    [19, 13], [19, 14], [19, 15], [19, 16],
  ]); // 2.0 * 6 = 12 cells
  setZone(grid, 'hygiene', [[14, 10], [14, 11], [15, 10]]); // 0.5 * 6 = 3 cells
  setZone(grid, 'eclss', [[12, 13], [12, 14], [13, 13]]); // 0.5 * 6 = 3 cells

  return {
    id: 'preset-station',
    name: 'Station-Class (BAS)',
    settings: { crewSize: 6, missionDays: 180, shape: 'rectangle', width: 20, height: 20 },
    grid,
    createdAt: new Date().toISOString(),
  };
}

// Lunar Surface 2040: 4 crew, 500 days, long mission, L-shape.
// Long profile: volume 20 m³/person, medical 1.0 m²/person, exercise 2.0 m²/person,
// egress max path 6 m (crew > 3), noise buffer 2 cells.
// Zones sit in two clusters near the two exits (all within 6 m): sensitive zones
// (sleep, medical, food) in one cluster, noisy zones (exercise, work, hygiene,
// eclss) in the other, with the clusters beyond the noise radius of each other.
function createLunarLayout(): Layout {
  const grid = createVoidGrid();
  for (let r = 0; r < 20; r++) {
    for (let c = 0; c < 20; c++) {
      grid[r][c] = null;
    }
  }

  setZone(grid, 'exit', [[3, 3], [17, 15]]); // 2 exits covering both clusters
  // Sensitive cluster near exit [3,3]
  setZone(grid, 'sleep', [
    [0, 0], [0, 1], [0, 2],
    [1, 0], [1, 1], [2, 0],
  ]); // 1.5 * 4 = 6 cells
  setZone(grid, 'medical', [
    [0, 5], [0, 6], [1, 5], [1, 6],
  ]); // 1.0 * 4 = 4 cells
  setZone(grid, 'food', [
    [6, 0], [6, 1], [5, 0], [5, 1],
  ]); // 1.0 * 4 = 4 cells
  // Noisy cluster near exit [15,15]
  setZone(grid, 'exercise', [
    [13, 13], [13, 14], [13, 15], [13, 16],
    [14, 13], [14, 14], [14, 15], [14, 16],
  ]); // 2.0 * 4 = 8 cells
  setZone(grid, 'work', [[19, 11], [19, 12], [19, 13], [19, 14]]); // 1.0 * 4 = 4 cells
  setZone(grid, 'hygiene', [[15, 13], [15, 14]]); // 0.5 * 4 = 2 cells
  setZone(grid, 'eclss', [[15, 15], [15, 16]]); // 0.5 * 4 = 2 cells

  return {
    id: 'preset-lunar',
    name: 'Lunar Surface 2040',
    settings: { crewSize: 4, missionDays: 500, shape: 'L', width: 20, height: 20 },
    grid,
    createdAt: new Date().toISOString(),
  };
}

export const MISSION_PRESETS_DEFINED: MissionPreset[] = [
  {
    id: 'preset-hope',
    name: 'HOPE Analog',
    description: 'ISRO Human Space Flight Centre (Ladakh) HOPE analog habitat - inspired by publicly described mission concepts. Dual-module design for transit and surface operations.',
    crewSize: 2,
    missionDays: 10,
    shape: 'two-module',
    width: 20,
    height: 20,
    exampleLayout: createHopeLayout(),
  },
  {
    id: 'preset-hope-flawed',
    name: 'HOPE Analog (Needs Work)',
    description: 'Demo layout with deliberate flaws: noisy neighbours, blocked egress, undersized sleep.',
    crewSize: 2,
    missionDays: 10,
    shape: 'two-module',
    width: 20,
    height: 20,
    exampleLayout: createHopeFlawedLayout(),
  },
  {
    id: 'preset-gaganyaan',
    name: 'Gaganyaan LEO',
    description: 'ISRO Gaganyaan orbital mission - tight capsule layout for 3 crew, 7-day LEO mission. Inspired by publicly described mission concepts. Expect volume trade-offs.',
    crewSize: 3,
    missionDays: 7,
    shape: 'circle',
    width: 10,
    height: 10,
    exampleLayout: createGaganyaanLayout(),
  },
  {
    id: 'preset-station',
    name: 'Station-Class (BAS)',
    description: 'ISS-style station module - long-duration research platform for 6 crew, 180 days. Inspired by publicly described mission concepts. Rectangular layout with two exits.',
    crewSize: 6,
    missionDays: 180,
    shape: 'rectangle',
    width: 12,
    height: 12,
    exampleLayout: createStationLayout(),
  },
  {
    id: 'preset-lunar',
    name: 'Lunar Surface 2040',
    description: 'NASA Artemis Base Camp concept - extended lunar surface stay for 4 crew, 500 days. Inspired by publicly described mission concepts. L-shaped habitat.',
    crewSize: 4,
    missionDays: 500,
    shape: 'L',
    width: 14,
    height: 14,
    exampleLayout: createLunarLayout(),
  },
];