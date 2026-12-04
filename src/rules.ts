import { Layout, ZoneType } from './types';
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
}

interface ZoneAreaRequirement {
  [zone: string]: number;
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
  },
  egress: {
    // Minimum exits based on crew size
    getMinExits: (crewSize: number): number => (crewSize > 3 ? 2 : 1),
    // Maximum path length to exit (meters)
    getMaxPathLength: (crewSize: number): number => (crewSize <= 3 ? 15 : 10),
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
  },
  requirements: {
    // Zones that must always exist
    requiredZones: ['sleep', 'food', 'hygiene', 'medical', 'work'] as ZoneType[],
    // Exercise required for missions longer than this many days
    exerciseRequiredAfterDays: 30,
  },
} as const;

// ============================================================================
// Helper Functions
// ============================================================================

function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function getUsableCells(grid: (ZoneType | null | 'void')[][]): number {
  let count = 0;
  for (const row of grid) {
    for (const cell of row) {
      if (cell !== 'void') count++;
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
  return getZoneCells(grid, 'exit');
}

function isValidCell(grid: (ZoneType | null | 'void')[][], r: number, c: number): boolean {
  return r >= 0 && r < grid.length && c >= 0 && c < grid[0].length && grid[r][c] !== 'void';
}

// BFS to find shortest path from start to any exit
function bfsToExit(
  grid: (ZoneType | null | 'void')[][],
  start: [number, number],
  exits: [number, number][]
): number {
  const queue: Array<[number, number, number]> = [[start[0], start[1], 0]]; // [r, c, dist]
  const visited = new Set<string>();
  visited.add(`${start[0]},${start[1]}`);

  const directions = [
    [-1, 0], // up
    [1, 0],  // down
    [0, -1], // left
    [0, 1],  // right
  ];

  const exitSet = new Set(exits.map(([r, c]) => `${r},${c}`));

  while (queue.length > 0) {
    const [r, c, dist] = queue.shift()!;

    if (exitSet.has(`${r},${c}`)) {
      return dist;
    }

    for (const [dr, dc] of directions) {
      const nr = r + dr;
      const nc = c + dc;
      const key = `${nr},${nc}`;

      if (isValidCell(grid, nr, nc) && !visited.has(key)) {
        visited.add(key);
        queue.push([nr, nc, dist + 1]);
      }
    }
  }

  return Infinity; // No path to exit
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

  // Total volume check
  if (volumePerPerson < minVolumePerPerson) {
    issues.push({
      id: generateId(),
      severity: 'critical',
      category: 'volume',
      message: `Insufficient volume per person: ${volumePerPerson.toFixed(1)} m³/person (minimum ${minVolumePerPerson} m³ for ${settings.missionDays}-day mission)`,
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
          id: generateId(),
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

  const reportedPairs = new Set<string>();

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
          // Create a canonical key to avoid duplicate reports
          const pairKey = [zone, neighbor].sort().join('-');
          const cellPair = `${r},${c}-${nr},${nc}`;
          const reportKey = `${pairKey}-${cellPair}`;

          if (!reportedPairs.has(reportKey)) {
            reportedPairs.add(reportKey);
            issues.push({
              id: generateId(),
              severity: 'warning',
              category: 'adjacency',
              message: `Noise conflict: ${zone} adjacent to ${neighbor}`,
              cells: [[r, c], [nr, nc]],
            });
          }
        }
      }
    }
  }

  return issues;
}

function checkEgress(layout: Layout): Issue[] {
  const issues: Issue[] = [];
  const { settings, grid } = layout;

  const exits = getExitCells(grid);
  const minExits = RULES_CONFIG.egress.getMinExits(settings.crewSize);
  const maxPathLength = RULES_CONFIG.egress.getMaxPathLength(settings.crewSize);

  // Check minimum exits
  if (exits.length < minExits) {
    issues.push({
      id: generateId(),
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

  // Check reachability and path length for all non-void cells
  const zoneCells = getAllZoneCells(grid);
  const unreachableZones = new Set<ZoneType>();
  const longPathZones = new Map<ZoneType, [number, number][]>();

  for (const [zone, cells] of zoneCells) {
    if (zone === 'exit') continue; // Exits are trivially reachable

    for (const [r, c] of cells) {
      const dist = bfsToExit(grid, [r, c], exits);

      if (dist === Infinity) {
        unreachableZones.add(zone);
      } else if (dist > maxPathLength) {
        if (!longPathZones.has(zone)) longPathZones.set(zone, []);
        longPathZones.get(zone)!.push([r, c]);
      }
    }
  }

  // Report unreachable zones
  for (const zone of unreachableZones) {
    const cells = zoneCells.get(zone) || [];
    issues.push({
      id: generateId(),
      severity: 'critical',
      category: 'egress',
      message: `Zone "${zone}" has no path to any exit`,
      cells,
    });
  }

  // Report zones beyond max path length
  for (const [zone, cells] of longPathZones) {
    issues.push({
      id: generateId(),
      severity: 'warning',
      category: 'egress',
      message: `Zone "${zone}" exceeds max egress distance (${maxPathLength}m)`,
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
        id: generateId(),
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
        id: generateId(),
        severity: 'critical',
        category: 'requirements',
        message: `Exercise zone required for missions > ${RULES_CONFIG.requirements.exerciseRequiredAfterDays} days`,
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
  getZoneCells,
  getExitCells,
  bfsToExit,
};