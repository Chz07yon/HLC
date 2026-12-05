import type { Layout, ZoneType } from './types';
import { CEILING_HEIGHT } from './constants';

// ============================================================================
// Types
// ============================================================================

export type Severity = 'critical' | 'warning' | 'info';
export type Category = 'volume' | 'adjacency' | 'egress' | 'requirements';

export interface Issue {
  id: string;
  severity: Severity;
  category: Category;
  message: string;
  cells?: [number, number][];
  touchingCount?: number; // For adjacency: number of touching cell pairs
}

interface ZoneAreaRequirement {
  [key: string]: number;
}

// ============================================================================
// Configuration
// ============================================================================

export const RULES_CONFIG = {
  volume: {
    // Minimum volume per person based on mission length
    getMinVolumePerPerson: (missionDays: number): number => {
      if (missionDays < 30) return 10;
      if (missionDays <= 180) return 15;
      return 20;
    },
    // Minimum area per person per zone type (m²)
    minAreaPerPerson: {
      sleep: 1.5,
      hygiene: 0.5,
      food: 1.0,
      exercise: 1.5,
      work: 1.0,
      medical: 0.5,
      storage: 0.5,
    } as ZoneAreaRequirement,
    // Zones excluded from net habitable volume
    excludedFromNetVolume: ['storage', 'exit'] as ZoneType[],
  },
  egress: {
    // Minimum exits based on crew size
    getMinExits: (crewSize: number): number => (crewSize > 3 ? 2 : 1),
    // Maximum path length to exit (meters)
    getMaxPathLength: (crewSize: number): number => (crewSize <= 3 ? 15 : 10),
    // Zones treated as obstacles (not walkable)
    obstacleZones: ['storage'] as ZoneType[],
  },
  adjacency: {
    // Zone pairs that should not be adjacent (4-neighbour)
    // Order doesn't matter - both directions checked
    conflicts: [
      ['exercise', 'sleep'],
      ['work', 'sleep'],
      ['exercise', 'medical'],
      ['work', 'medical'],
      ['hygiene', 'food'],
    ] as [ZoneType, ZoneType][],
    // Base penalty per touching pair, capped at maxPenalty
    basePenalty: 10,
    maxPenalty: 20,
  },
  requirements: {
    // Zones that must always exist
    requiredZones: ['sleep', 'food', 'hygiene', 'medical', 'work'] as ZoneType[],
    // Exercise required for missions longer than this many days
    exerciseRequiredAfterDays: 30,
    // For missions > 180 days: require 1 empty cell buffer between sleep and noisy zones
    longMissionBufferDays: 180,
    // For missions > 180 days: medical area >= 1 m² per person
    longMissionMedicalAreaPerPerson: 1.0,
  },
} as const;

// ============================================================================
// Helper Functions
// ============================================================================

function getUsableCells(grid: (ZoneType | null | 'void')[][]): number {
  let count = 0;
  for (const row of grid) {
    for (const cell of row) {
      if (cell !== 'void') count++;
    }
  }
  return count;
}

function getNetHabitableCells(grid: (ZoneType | null | 'void')[][]): number {
  const excluded = new Set(RULES_CONFIG.volume.excludedFromNetVolume);
  let count = 0;
  for (const row of grid) {
    for (const cell of row) {
      if (cell !== 'void' && cell !== null && !excluded.has(cell)) {
        count++;
      }
    }
  }
  return count;
}

function getZoneCells(grid: (ZoneType | null | 'void')[][], zone: ZoneType): [number, number][] {
  const cells: [number, number][] = [];
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[r].length; c++) {
      if (grid[r][c] === zone) {
        cells.push([r, c]);
      }
    }
  }
  return cells;
}

function getAllZoneCells(grid: (ZoneType | null | 'void')[][]): Map<ZoneType, [number, number][]> {
  const map = new Map<ZoneType, [number, number][]>();
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[r].length; c++) {
      const cell = grid[r][c];
      if (cell && cell !== 'void') {
        if (!map.has(cell)) map.set(cell, []);
        map.get(cell)!.push([r, c]);
      }
    }
  }
  return map;
}

function getExitCells(grid: (ZoneType | null | 'void')[][]): [number, number][] {
  const cells: [number, number][] = [];
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[r].length; c++) {
      if (grid[r][c] === 'exit') {
        cells.push([r, c]);
      }
    }
  }
  return cells;
}

function isValidCell(grid: (ZoneType | null | 'void')[][], r: number, c: number, obstacleZones: Set<ZoneType>): boolean {
  if (r < 0 || r >= grid.length || c < 0 || c >= grid[0].length) return false;
  const cell = grid[r][c];
  if (cell === 'void') return false;
  if (cell && obstacleZones.has(cell)) return false;
  return true;
}

// Multi-source BFS from all exits to compute distance to nearest exit for every cell
function multiSourceBFS(
  grid: (ZoneType | null | 'void')[][],
  exits: [number, number][],
  obstacleZones: Set<ZoneType>
): Map<string, number> {
  const queue: [number, number, number][] = []; // [r, c, dist]
  const distances = new Map<string, number>();
  const visited = new Set<string>();

  const directions: [number, number][] = [
    [-1, 0], // up
    [1, 0],  // down
    [0, -1], // left
    [0, 1],  // right
  ];

  // Initialize queue with all exit cells
  for (const [r, c] of exits) {
    const key = `${r},${c}`;
    queue.push([r, c, 0]);
    visited.add(key);
    distances.set(key, 0);
  }

  while (queue.length > 0) {
    const [r, c, dist] = queue.shift()!;

    for (const [dr, dc] of directions) {
      const nr = r + dr;
      const nc = c + dc;
      const key = `${nr},${nc}`;

      if (isValidCell(grid, nr, nc, obstacleZones) && !visited.has(key)) {
        visited.add(key);
        distances.set(key, dist + 1);
        queue.push([nr, nc, dist + 1]);
      }
    }
  }

  return distances;
}

// ============================================================================
// Rule Checks
// ============================================================================

function checkVolume(layout: Layout): Issue[] {
  const issues: Issue[] = [];
  const { settings, grid } = layout;
  const usableCells = getUsableCells(grid);
  const totalVolume = usableCells * CEILING_HEIGHT;
  const volumePerPerson = settings.crewSize > 0 ? totalVolume / settings.crewSize : 0;
  const minVolumePerPerson = RULES_CONFIG.volume.getMinVolumePerPerson(settings.missionDays);

  // Total (gross) volume check
  if (volumePerPerson < minVolumePerPerson) {
    issues.push({
      id: `volume:gross:${settings.missionDays}d:${settings.crewSize}crew`,
      severity: 'critical',
      category: 'volume',
      message: `Insufficient gross volume per person: ${volumePerPerson.toFixed(1)} m³/person (minimum ${minVolumePerPerson} m³ for ${settings.missionDays}-day mission)`,
    });
  }

  // Per-zone area checks
  const zoneCells = getAllZoneCells(grid);
  for (const [zone, cells] of zoneCells) {
    const minAreaPerPerson = RULES_CONFIG.volume.minAreaPerPerson[zone];
    if (minAreaPerPerson && settings.crewSize > 0) {
      const requiredArea = minAreaPerPerson * settings.crewSize;
      const actualArea = cells.length; // 1 m² per cell
      if (actualArea < requiredArea) {
        issues.push({
          id: `volume:zone:${zone}:${settings.crewSize}crew`,
          severity: 'warning',
          category: 'volume',
          message: `Insufficient ${zone} area: ${actualArea} m² (minimum ${requiredArea} m² for ${settings.crewSize} crew)`,
          cells,
        });
      }
    }
  }

  return issues;
}

function checkAdjacency(layout: Layout): Issue[] {
  const issues: Issue[] = [];
  const { grid } = layout;
  const rows = grid.length;
  const cols = grid[0].length;

  // Build conflict lookup for O(1) checks
  const conflictMap = new Map<string, Set<ZoneType>>();
  for (const [a, b] of RULES_CONFIG.adjacency.conflicts) {
    if (!conflictMap.has(a)) conflictMap.set(a, new Set());
    if (!conflictMap.has(b)) conflictMap.set(b, new Set());
    conflictMap.get(a)!.add(b);
    conflictMap.get(b)!.add(a);
  }

  const directions = [
    [-1, 0], // up
    [1, 0],  // down
    [0, -1], // left
    [0, 1],  // right
  ];

  // Track all touching pairs for each zone pair
  const pairTouching = new Map<string, [number, number][]>();

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const zone = grid[r][c];
      if (!zone || zone === 'void') continue;

      const conflicts = conflictMap.get(zone);
      if (!conflicts) continue;

      for (const [dr, dc] of directions) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) continue;

        const neighbor = grid[nr][nc];
        if (!neighbor || neighbor === 'void' || neighbor === zone) continue;

        if (conflicts.has(neighbor)) {
          // Create canonical pair key (sorted)
          const pairKey = [zone, neighbor].sort().join('-');
          
          if (!pairTouching.has(pairKey)) {
            pairTouching.set(pairKey, []);
          }
          pairTouching.get(pairKey)!.push([r, c], [nr, nc]);
        }
      }
    }
  }

  // Generate one issue per conflicting pair
  for (const [pairKey, cells] of pairTouching) {
    const [zoneA, zoneB] = pairKey.split('-');
    const touchingCount = cells.length / 2; // Each pair adds 2 cells
    
    // Deduplicate cells (each touching pair adds both cells, so we may have duplicates)
    const uniqueCells = Array.from(new Set(cells.map(([r, c]) => `${r},${c}`))).map(s => s.split(',').map(Number)) as [number, number][];
    
    // Scale penalty: base -10 per pair, +5 per additional touching pair, capped at -20
    const penalty = Math.min(
      RULES_CONFIG.adjacency.basePenalty + (touchingCount - 1) * 5,
      RULES_CONFIG.adjacency.maxPenalty
    );

    issues.push({
      id: `adjacency:${pairKey}`,
      severity: 'warning',
      category: 'adjacency',
      message: `Noise conflict: ${zoneA} adjacent to ${zoneB} (${touchingCount} touching cell pair${touchingCount > 1 ? 's' : ''}, penalty -${penalty})`,
      cells: uniqueCells,
      touchingCount,
    });
  }

  return issues;
}

function checkEgress(layout: Layout): Issue[] {
  const issues: Issue[] = [];
  const { settings, grid } = layout;

  const exits = getExitCells(grid);
  const minExits = RULES_CONFIG.egress.getMinExits(settings.crewSize);
  const maxPathLength = RULES_CONFIG.egress.getMaxPathLength(settings.crewSize);
  const obstacleZones = new Set(RULES_CONFIG.egress.obstacleZones);

  // Check minimum exits
  if (exits.length < minExits) {
    issues.push({
      id: `egress:exits:${exits.length}:${minExits}req`,
      severity: 'critical',
      category: 'egress',
      message: `Insufficient exits: ${exits.length} (minimum ${minExits} for crew of ${settings.crewSize})`,
      cells: exits,
    });
  }

  if (exits.length === 0) {
    // Can't run BFS without exits
    return issues;
  }

  // Multi-source BFS from all exits
  const distances = multiSourceBFS(grid, exits, obstacleZones);

  const zoneCells = getAllZoneCells(grid);
  const unreachableZones = new Map<ZoneType, [number, number][]>();
  const longPathZones = new Map<ZoneType, [number, number][]>();

  // Zones to skip in reachability check (obstacles and exits)
  const skipZones = new Set(['exit', ...RULES_CONFIG.egress.obstacleZones]);

  for (const [zone, cells] of zoneCells) {
    if (skipZones.has(zone)) continue; // Skip obstacles and exits

    for (const [r, c] of cells) {
      const key = `${r},${c}`;
      const dist = distances.get(key);

      if (dist === undefined) {
        // Cell is unreachable (obstacle or disconnected)
        if (!unreachableZones.has(zone)) unreachableZones.set(zone, []);
        unreachableZones.get(zone)!.push([r, c]);
      } else if (dist > maxPathLength) {
        if (!longPathZones.has(zone)) longPathZones.set(zone, []);
        longPathZones.get(zone)!.push([r, c]);
      }
    }
  }

  // Report unreachable zones
  for (const [zone, cells] of unreachableZones) {
    issues.push({
      id: `egress:unreachable:${zone}`,
      severity: 'critical',
      category: 'egress',
      message: `Zone "${zone}" has no path to any exit (${cells.length} cell${cells.length > 1 ? 's' : ''} unreachable)`,
      cells,
    });
  }

  // Report zones beyond max path length
  for (const [zone, cells] of longPathZones) {
    issues.push({
      id: `egress:long-path:${zone}:${maxPathLength}m`,
      severity: 'warning',
      category: 'egress',
      message: `Zone "${zone}" exceeds max egress distance (${maxPathLength}m, ${cells.length} cell${cells.length > 1 ? 's' : ''} affected)`,
      cells,
    });
  }

  return issues;
}

function checkRequirements(layout: Layout): Issue[] {
  const issues: Issue[] = [];
  const { settings, grid } = layout;

  const zoneCells = getAllZoneCells(grid);
  const presentZones = new Set(zoneCells.keys());

  // Check required zones
  for (const zone of RULES_CONFIG.requirements.requiredZones) {
    if (!presentZones.has(zone)) {
      issues.push({
        id: `requirements:missing:${zone}`,
        severity: 'critical',
        category: 'requirements',
        message: `Missing required zone: ${zone}`,
      });
    }
  }

  // Check exercise for long missions
  if (settings.missionDays > RULES_CONFIG.requirements.exerciseRequiredAfterDays) {
    if (!presentZones.has('exercise')) {
      issues.push({
        id: `requirements:exercise:${settings.missionDays}d`,
        severity: 'critical',
        category: 'requirements',
        message: `Exercise zone required for missions > ${RULES_CONFIG.requirements.exerciseRequiredAfterDays} days`,
      });
    }
  }

  // Long mission (>180 days) requirements
  if (settings.missionDays > RULES_CONFIG.requirements.longMissionBufferDays) {
    // Require 1 empty cell buffer between sleep and noisy zones (exercise/work)
    const sleepCells = zoneCells.get('sleep') || [];
    const noisyZones = ['exercise', 'work'];
    
    for (const [r, c] of sleepCells) {
      // Check 4-neighbour + diagonals (8-neighbour) for buffer
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          const nr = r + dr;
          const nc = c + dc;
          if (nr < 0 || nr >= grid.length || nc < 0 || nc >= grid[0].length) continue;
          const neighbor = grid[nr][nc];
          if (neighbor && noisyZones.includes(neighbor)) {
            issues.push({
              id: `requirements:buffer:sleep-${neighbor}`,
              severity: 'critical',
              category: 'requirements',
              message: `Long mission (${settings.missionDays} days): Sleep zone requires 1-cell buffer from ${neighbor} zone (violation at ${r},${c})`,
            });
          }
        }
      }
    }

    // Medical area >= 1 m² per person for long missions
    const medicalCells = zoneCells.get('medical') || [];
    const requiredMedicalArea = settings.crewSize * RULES_CONFIG.requirements.longMissionMedicalAreaPerPerson;
    if (medicalCells.length < requiredMedicalArea) {
      issues.push({
        id: `requirements:medical:long-mission:${settings.crewSize}crew`,
        severity: 'critical',
        category: 'requirements',
        message: `Long mission (${settings.missionDays} days): Medical area must be >= ${requiredMedicalArea} m² (1 m²/person) for ${settings.crewSize} crew, have ${medicalCells.length} m²`,
      });
    }
  }

  return issues;
}

// ============================================================================
// Main Analyze Function
// ============================================================================

/**
 * Analyzes a habitat layout and returns a list of issues.
 * Pure function - no side effects.
 */
export function analyze(layout: Layout): Issue[] {
  const issues: Issue[] = [];

  issues.push(...checkVolume(layout));
  issues.push(...checkAdjacency(layout));
  issues.push(...checkEgress(layout));
  issues.push(...checkRequirements(layout));

  // Sort by severity: critical > warning > info
  const severityOrder = { critical: 0, warning: 1, info: 2 };
  issues.sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]);

  return issues;
}

// ============================================================================
// Exports for Testing
// ============================================================================

export {
  checkVolume,
  checkAdjacency,
  checkEgress,
  checkRequirements,
  getUsableCells,
  getNetHabitableCells,
  getZoneCells,
  getExitCells,
  multiSourceBFS,
};