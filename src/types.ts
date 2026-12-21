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
function createHopeLayout(): Layout {
  const grid = createVoidGrid();
  const centerR = 10, centerC = 10;
  
  // Habitat circle (radius 4) - left side
  for (let r = 0; r < 20; r++) {
    for (let c = 0; c < 20; c++) {
      const dr = r - centerR;
      const dc = c - (centerC - 7);
      if (dr * dr + dc * dc <= 16) {
        grid[r][c] = null;
      }
    }
  }
  
  // Utility circle (radius 2.5) - right side
  for (let r = 0; r < 20; r++) {
    for (let c = 0; c < 20; c++) {
      const dr = r - centerR;
      const dc = c - (centerC + 7);
      if (dr * dr + dc * dc <= 6.25) {
        grid[r][c] = null;
      }
    }
  }
  
  // Connector (2x3) between circles
  for (let r = centerR - 1; r <= centerR + 1; r++) {
    for (let c = centerC - 6; c <= centerC + 6; c++) {
      if (r >= 0 && r < 20 && c >= 0 && c < 20) {
        grid[r][c] = null;
      }
    }
  }

  // Place zones for 2 crew, short mission
  setZone(grid, 'sleep', [[8, 6], [8, 7]]);
  setZone(grid, 'eclss', [[9, 5], [9, 6]]); // 0.5 m²/person * 2 = 1 m²
  setZone(grid, 'exercise', [[10, 6], [10, 7]]); // 1.0 m²/person * 2 = 2 m²
  setZone(grid, 'hygiene', [[11, 6]]); // 0.5 m²/person * 2 = 1 m²
  setZone(grid, 'food', [[11, 7]]); // 1.0 m²/person * 2 = 2 m²
  setZone(grid, 'medical', [[9, 8]]); // 0.5 m²/person * 2 = 1 m²
  setZone(grid, 'work', [[10, 8], [10, 9]]);
  setZone(grid, 'storage', [[8, 8], [8, 9]]);
  setZone(grid, 'exit', [[6, 5], [12, 15]]);

  return {
    id: 'preset-hope',
    name: 'HOPE Analog',
    settings: { crewSize: 2, missionDays: 10, shape: 'two-module', width: 20, height: 20 },
    grid,
    createdAt: new Date().toISOString(),
  };
}

// Gaganyaan LEO: 3 crew, 7 days, circle
function createGaganyaanLayout(): Layout {
  const grid = createVoidGrid();
  const centerR = 10, centerC = 10;
  const radius = 5; // Small circle for 3 crew
  
  for (let r = 0; r < 20; r++) {
    for (let c = 0; c < 20; c++) {
      const dr = r - centerR;
      const dc = c - centerC;
      if (dr * dr + dc * dc <= radius * radius) {
        grid[r][c] = null;
      }
    }
  }

  setZone(grid, 'sleep', [[8, 9], [8, 10], [9, 9]]);
  setZone(grid, 'eclss', [[10, 8], [10, 9]]); // 0.5 * 3 = 1.5 → 2
  setZone(grid, 'exercise', [[9, 11], [10, 11]]); // 1.0 * 3 = 3
  setZone(grid, 'hygiene', [[11, 9]]); // 0.5 * 3 = 1.5 → 2
  setZone(grid, 'food', [[11, 10], [11, 11]]); // 1.0 * 3 = 3
  setZone(grid, 'medical', [[12, 9]]); // 0.5 * 3 = 1.5 → 2
  setZone(grid, 'work', [[12, 10], [12, 11]]);
  setZone(grid, 'storage', [[7, 9], [7, 10]]);
  setZone(grid, 'exit', [[6, 10], [14, 10]]);

  return {
    id: 'preset-gaganyaan',
    name: 'Gaganyaan LEO',
    settings: { crewSize: 3, missionDays: 7, shape: 'circle', width: 10, height: 10 },
    grid,
    createdAt: new Date().toISOString(),
  };
}

// Station-Class (BAS): 6 crew, 180 days, rectangle
function createStationLayout(): Layout {
  const grid = createVoidGrid();
  const startR = 3, startC = 3;
  const width = 14, height = 14;
  
  for (let r = startR; r < startR + height; r++) {
    for (let c = startC; c < startC + width; c++) {
      grid[r][c] = null;
    }
  }

  // 6 crew, medium mission (180 days)
  setZone(grid, 'sleep', [[4, 4], [4, 5], [4, 6], [4, 7], [5, 4], [5, 5]]); // 1.5 * 6 = 9
  setZone(grid, 'eclss', [[6, 4], [6, 5], [6, 6]]); // 0.75 * 6 = 4.5 → 5
  setZone(grid, 'exercise', [[7, 4], [7, 5], [7, 6], [7, 7], [8, 4], [8, 5], [8, 6], [8, 7]]); // 1.5 * 6 = 9
  setZone(grid, 'hygiene', [[9, 4], [9, 5], [9, 6]]); // 0.5 * 6 = 3
  setZone(grid, 'food', [[10, 4], [10, 5], [10, 6], [10, 7], [11, 4], [11, 5]]); // 1.0 * 6 = 6
  setZone(grid, 'medical', [[12, 4], [12, 5], [12, 6], [12, 6]]); // 0.75 * 6 = 4.5 → 5
  setZone(grid, 'work', [[13, 4], [13, 5], [13, 6], [13, 7]]);
  setZone(grid, 'storage', [[4, 12], [4, 13], [5, 12], [5, 13]]);
  setZone(grid, 'exit', [[3, 10], [16, 10]]);

  return {
    id: 'preset-station',
    name: 'Station-Class (BAS)',
    settings: { crewSize: 6, missionDays: 180, shape: 'rectangle', width: 14, height: 14 },
    grid,
    createdAt: new Date().toISOString(),
  };
}

// Lunar 2040: 4 crew, 500 days, L-shape
function createLunarLayout(): Layout {
  const grid = createVoidGrid();
  const startR = 3, startC = 3;
  const width = 14, height = 14;
  const cutoutSize = 7;
  
  for (let r = startR; r < startR + height; r++) {
    for (let c = startC; c < startC + width; c++) {
      const inMainRect = true;
      const inCutout = c >= startC + width - cutoutSize && r < startR + cutoutSize;
      if (inMainRect && !inCutout) {
        grid[r][c] = null;
      }
    }
  }

  // 4 crew, long mission (500 days)
  setZone(grid, 'sleep', [[4, 4], [4, 5], [5, 4], [5, 5], [6, 4], [6, 5]]); // 1.5 * 4 = 6
  setZone(grid, 'eclss', [[7, 4], [7, 5], [8, 4]]); // 1.0 * 4 = 4
  setZone(grid, 'exercise', [[9, 4], [9, 5], [9, 6], [10, 4], [10, 5], [10, 6], [11, 4], [11, 5]]); // 2.0 * 4 = 8
  setZone(grid, 'hygiene', [[12, 4], [12, 5]]); // 0.5 * 4 = 2
  setZone(grid, 'food', [[13, 4], [13, 5], [14, 4], [14, 5]]); // 1.0 * 4 = 4
  setZone(grid, 'medical', [[15, 4], [15, 5], [16, 4], [16, 5]]); // 1.0 * 4 = 4
  setZone(grid, 'work', [[4, 10], [4, 11], [5, 10], [5, 11]]);
  setZone(grid, 'storage', [[4, 6], [4, 7], [5, 6], [5, 7]]);
  setZone(grid, 'exit', [[3, 10], [10, 3]]);

  return {
    id: 'preset-lunar',
    name: 'Lunar Surface 2040',
    settings: { crewSize: 4, missionDays: 500, shape: 'L', width: 14, height: 14 },
    grid,
    createdAt: new Date().toISOString(),
  };
}

export const MISSION_PRESETS_DEFINED: MissionPreset[] = [
  {
    id: 'preset-hope',
    name: 'HOPE Analog',
    description: 'NASA HOPE transit habitat analog - dual-module design for transit + surface operations. Two connected circular modules.',
    crewSize: 2,
    missionDays: 10,
    shape: 'two-module',
    width: 20,
    height: 20,
    exampleLayout: createHopeLayout(),
  },
  {
    id: 'preset-gaganyaan',
    name: 'Gaganyaan LEO',
    description: 'ISRO Gaganyaan orbital mission - compact capsule layout for 3 crew, 7-day LEO mission.',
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
    description: 'ISS-style station module - long-duration research platform for 6 crew, 180 days. Rectangular layout with two exits.',
    crewSize: 6,
    missionDays: 180,
    shape: 'rectangle',
    width: 14,
    height: 14,
    exampleLayout: createStationLayout(),
  },
  {
    id: 'preset-lunar',
    name: 'Lunar Surface 2040',
    description: 'NASA Artemis Base Camp concept - extended lunar surface stay for 4 crew, 500 days. L-shaped habitat.',
    crewSize: 4,
    missionDays: 500,
    shape: 'L',
    width: 14,
    height: 14,
    exampleLayout: createLunarLayout(),
  },
];