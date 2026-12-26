import { generateGridFromSettings } from './utils/gridUtils';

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

// Helper to set a zone in the grid (bounds-checked against grid dimensions)
function setZone(grid: (ZoneType | null | 'void')[][], zone: ZoneType, cells: [number, number][]) {
  for (const [r, c] of cells) {
    if (r >= 0 && r < grid.length && c >= 0 && c < grid[0].length) {
      grid[r][c] = zone;
    }
  }
}

// HOPE Analog: 2 crew, 10 days, two-module
// All zones are spaced beyond the noise radius (3) so no zone hears another,
// and exits sit mid-left/mid-right so every cell is within egress range.
function createHopeLayout(): Layout {
  const settings: Settings = { crewSize: 2, missionDays: 10, shape: 'two-module', width: 20, height: 20 };
  const grid = generateGridFromSettings(settings);

  // All zones within habitat circle + connector, spaced to avoid noise
  setZone(grid, 'sleep', [[17, 5], [17, 6], [18, 6], [18, 7]]); // 4 cells (above 3 min)
  setZone(grid, 'medical', [[13, 6]]); // 1 cell (at 1 min)
  setZone(grid, 'hygiene', [[14, 11]]); // 1 cell (at 1 min)
  setZone(grid, 'food', [[11, 6], [11, 7], [11, 8]]); // 3 cells (above 2 min)
  setZone(grid, 'work', [[11, 9], [12, 9], [12, 10]]); // 3 cells (above 2 min)
  setZone(grid, 'exercise', [[13, 4], [14, 4], [15, 4]]); // 3 cells (above 2 min)
  setZone(grid, 'exit', [[15, 15]]); // 1 exit (crew ≤ 3), in connector

  return {
    id: 'preset-hope',
    name: 'HOPE Analog',
    settings,
    grid,
    createdAt: new Date().toISOString(),
  };
}

// HOPE Analog (Needs Work): same mission profile as HOPE but with deliberate flaws
// for the demo tour: exercise beside sleep (noise), a blocked exit route (egress),
// and an undersized sleep area (volume).
function createHopeFlawedLayout(): Layout {
  const settings: Settings = { crewSize: 2, missionDays: 10, shape: 'two-module', width: 20, height: 20 };
  const grid = generateGridFromSettings(settings);

  // Sleep: undersized (1 cell, need 3 m² for 2 crew)
  setZone(grid, 'sleep', [[14, 4]]);
  // Exercise RIGHT NEXT TO sleep → noise conflict
  setZone(grid, 'exercise', [[14, 5], [14, 6]]);
  // Storage blocks the corridor to the exit → egress blocked (critical)
  setZone(grid, 'storage', [[15, 12], [15, 13], [15, 14], [16, 12], [16, 13], [16, 14]]);
  // Single exit at far right, unreachable through the storage block
  setZone(grid, 'exit', [[15, 18]]);
  // Other required zones present (adequately sized)
  setZone(grid, 'food', [[16, 10], [16, 11], [17, 10]]);
  setZone(grid, 'hygiene', [[16, 8]]);
  setZone(grid, 'medical', [[14, 12]]);
  setZone(grid, 'work', [[13, 20], [14, 20], [15, 20]]);
  setZone(grid, 'eclss', [[14, 16]]);

  return {
    id: 'preset-hope-flawed',
    name: 'HOPE Analog (Needs Work)',
    settings,
    grid,
    createdAt: new Date().toISOString(),
  };
}

// Gaganyaan LEO: 3 crew, 7 days, short mission, tight capsule.
// Zones are placed in the corners so no zone hears another (zero noise), and
// the single central exit is within egress range of every cell.
function createGaganyaanLayout(): Layout {
  const settings: Settings = { crewSize: 3, missionDays: 7, shape: 'circle', width: 10, height: 10 };
  const grid = generateGridFromSettings(settings);

  // Circle mask radius 5 at [15,15]. Place zones compactly inside.
  setZone(grid, 'sleep', [[13, 11], [13, 12], [13, 13], [14, 11], [14, 12]]); // 5 cells (above 4.5 min)
  setZone(grid, 'food', [[15, 17], [15, 18], [16, 17]]); // 3 cells (at 3 min)
  setZone(grid, 'hygiene', [[16, 11], [16, 12]]); // 2 cells (above 1.5 min)
  setZone(grid, 'medical', [[17, 17], [18, 17]]); // 2 cells (above 1.5 min)
  setZone(grid, 'work', [[16, 18], [16, 19], [17, 18]]); // 3 cells (at 3 min)
  setZone(grid, 'exit', [[15, 15]]); // 1 exit, central (crew ≤ 3)

  return {
    id: 'preset-gaganyaan',
    name: 'Gaganyaan LEO',
    settings,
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
  const settings: Settings = { crewSize: 6, missionDays: 180, shape: 'rectangle', width: 20, height: 20 };
  const grid = generateGridFromSettings(settings);

  setZone(grid, 'exit', [[11, 6], [24, 24]]); // 2 exits, crew > 3
  // Sensitive cluster near exit [5,5]
  setZone(grid, 'sleep', [[5, 5], [5, 6], [5, 7], [6, 5], [6, 6], [6, 7], [7, 5], [7, 6], [7, 7]]); // 9 cells (at 9 min)
  setZone(grid, 'medical', [[5, 15], [5, 16], [5, 17], [6, 15], [6, 16], [6, 17]]); // 6 cells (at 6 min)
  setZone(grid, 'food', [[15, 5], [15, 6], [15, 7], [16, 5], [16, 6], [16, 7]]); // 6 cells (at 6 min)
  setZone(grid, 'work', [[15, 15], [15, 16], [16, 15], [16, 16], [17, 15], [17, 16]]); // 6 cells (at 6 min)
  // Noisy cluster near exit [24,24]
  setZone(grid, 'exercise', [[20, 20], [20, 21], [20, 22], [21, 20], [21, 21], [21, 22], [22, 20], [22, 21], [22, 22], [23, 20], [23, 21], [23, 22]]); // 12 cells (at 12 min)
  setZone(grid, 'hygiene', [[20, 15], [20, 16], [21, 15]]); // 3 cells (at 3 min)
  setZone(grid, 'eclss', [[18, 20], [18, 21], [19, 20]]); // 3 cells (above 3 min)

  return {
    id: 'preset-station',
    name: 'Station-Class (BAS)',
    settings,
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
  const settings: Settings = { crewSize: 4, missionDays: 500, shape: 'L', width: 14, height: 14 };
  const grid = generateGridFromSettings(settings);

  setZone(grid, 'exit', [[8, 8], [21, 15]]); // 2 exits, crew > 3
  // Sensitive cluster near exit [10,10]
  setZone(grid, 'sleep', [[10, 10], [10, 11], [11, 10], [11, 11], [12, 10], [12, 11]]); // 6 cells (at 6 min)
  setZone(grid, 'medical', [[10, 13], [10, 14], [11, 13], [11, 14]]); // 4 cells (at 4 min)
  setZone(grid, 'food', [[12, 10], [12, 11], [13, 10], [13, 11]]); // 4 cells (at 4 min)
  // Noisy cluster near exit [20,15]
  setZone(grid, 'exercise', [[18, 17], [18, 18], [18, 19], [18, 20], [19, 17], [19, 18], [19, 19], [19, 20]]); // 8 cells (at 8 min)
  setZone(grid, 'work', [[20, 20], [20, 21], [21, 20], [21, 21]]); // 4 cells (at 4 min)
  setZone(grid, 'hygiene', [[20, 15], [20, 16]]); // 2 cells (at 2 min)
  setZone(grid, 'eclss', [[18, 15], [18, 16]]); // 2 cells (at 2 min)

  return {
    id: 'preset-lunar',
    name: 'Lunar Surface 2040',
    settings,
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
    description: 'Demo layout with deliberate flaws: blocked egress, undersized sleep, noisy neighbours.',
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