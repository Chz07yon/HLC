import type { Layout, ZoneType } from './types';
import { CEILING_HEIGHT } from './constants';

// ============================================================================
// Types
// ============================================================================

export type Severity = 'critical' | 'warning' | 'info';
export type Category = 'volume' | 'noise' | 'egress' | 'requirements' | 'scenario';

export type MissionProfile = 'short' | 'medium' | 'long';

export interface Issue {
  id: string;
  severity: Severity;
  category: Category;
  message: string;
  cells?: [number, number][];
  touchingCount?: number; // For noise: number of cells exceeding threshold
  scenarioType?: string; // For scenario issues: 'exit-blocked' | 'fire'
  rule: string;      // Rule identifier (e.g., 'volume:minAreaPerPerson', 'noise:threshold')
  basis: string;     // Human-readable justification
}

type ZoneAreaRequirement = Record<string, number>;

// ============================================================================
// Profile Resolution
// ============================================================================

function getMissionProfile(missionDays: number): MissionProfile {
  if (missionDays < 30) return 'short';
  if (missionDays <= 180) return 'medium';
  return 'long';
}

// ============================================================================
// Configuration
// ============================================================================

interface ProfileThresholds {
  noise: {
    bufferCells: number;
  };
  medical: {
    minAreaPerPerson: number;
  };
  exercise: {
    minAreaPerPerson: number;
  };
  egress: {
    maxPathLength: { crewLE3: number; crewGT3: number };
  };
  volume: {
    minVolumePerPerson: number;
  };
}

const PROFILE_THRESHOLDS: Record<MissionProfile, ProfileThresholds> = {
  short: {
    noise: { bufferCells: 0 },
    medical: { minAreaPerPerson: 0.5 },
    exercise: { minAreaPerPerson: 1.0 },
    egress: { maxPathLength: { crewLE3: 15, crewGT3: 10 } },
    volume: { minVolumePerPerson: 10 },
  },
  medium: {
    noise: { bufferCells: 1 },
    medical: { minAreaPerPerson: 0.75 },
    exercise: { minAreaPerPerson: 1.5 },
    egress: { maxPathLength: { crewLE3: 12, crewGT3: 8 } },
    volume: { minVolumePerPerson: 15 },
  },
  long: {
    noise: { bufferCells: 2 },
    medical: { minAreaPerPerson: 1.0 },
    exercise: { minAreaPerPerson: 2.0 },
    egress: { maxPathLength: { crewLE3: 10, crewGT3: 6 } },
    volume: { minVolumePerPerson: 20 },
  },
};

function getProfileConfig(missionDays: number): ProfileThresholds {
  const profile = getMissionProfile(missionDays);
  return PROFILE_THRESHOLDS[profile];
}

function getMaxPathLength(crewSize: number, missionDays: number): number {
  const profile = getProfileConfig(missionDays);
  return crewSize <= 3 ? profile.egress.maxPathLength.crewLE3 : profile.egress.maxPathLength.crewGT3;
}

function getMinVolumePerPerson(missionDays: number): number {
  return getProfileConfig(missionDays).volume.minVolumePerPerson;
}

function getMedicalMinAreaPerPerson(missionDays: number): number {
  return getProfileConfig(missionDays).medical.minAreaPerPerson;
}

function getExerciseMinAreaPerPerson(missionDays: number): number {
  return getProfileConfig(missionDays).exercise.minAreaPerPerson;
}

function getNoiseBufferCells(missionDays: number): number {
  return getProfileConfig(missionDays).noise.bufferCells;
}

export const RULES_CONFIG = {
  volume: {
    // Minimum area per person per zone type (m²) - base values, modified by profile for medical/exercise
    minAreaPerPerson: {
      sleep: 1.5,
      hygiene: 0.5,
      food: 1.0,
      exercise: 1.5, // base, overridden by profile
      work: 1.0,
      medical: 0.5, // base, overridden by profile
      storage: 0.5,
      eclss: 0.5, // 0.5 m² per person for life support
    } as ZoneAreaRequirement,
    // Zones excluded from net habitable volume
    excludedFromNetVolume: ['storage', 'exit'] as ZoneType[],
  },
  egress: {
    // Minimum exits based on crew size
    getMinExits: (crewSize: number): number => (crewSize > 3 ? 2 : 1),
    // Zones treated as obstacles (not walkable)
    obstacleZones: ['storage'] as ZoneType[],
  },
  noise: {
    // Noise matrix: zone -> noise level (0-3)
    noiseLevels: {
      sleep: 0,
      exercise: 3,
      hygiene: 2,
      food: 1,
      work: 3,
      medical: 1,
      storage: 0,
      exit: 0,
      eclss: 2, // fans, pumps, compressors
    } as Record<ZoneType, number>,
    // Sensitivity matrix: zone -> sensitivity (0-3)
    sensitivities: {
      sleep: 3,
      exercise: 0,
      hygiene: 0,
      food: 1,
      work: 2,
      medical: 3,
      storage: 0,
      exit: 0,
      eclss: 0, // equipment doesn't mind noise
    } as Record<ZoneType, number>,
    // Attenuation: noise at distance d = level / (d + 1)
    radius: 3,
    // Flag cells where summed attenuated noise * sensitivity > threshold
    threshold: 1.5,
  },
  requirements: {
    // Zones that must always exist
    requiredZones: ['sleep', 'food', 'hygiene', 'medical', 'work'] as ZoneType[],
    // Exercise required for missions longer than this many days
    exerciseRequiredAfterDays: 30,
    // ECLSS required for missions longer than this many days
    eclssRequiredAfterDays: 30,
    // For missions > 180 days: require 1 empty cell buffer between sleep and noisy zones
    longMissionBufferDays: 180,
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

// BFS with custom exits and obstacles (for scenarios)
function multiSourceBFSWithOptions(
  grid: (ZoneType | null | 'void')[][],
  exits: [number, number][],
  obstacleZones: Set<ZoneType>
): Map<string, number> {
  return multiSourceBFS(grid, exits, obstacleZones);
}

// Chebyshev distance (8-neighbor) for noise propagation
function chebyshevDistance(r1: number, c1: number, r2: number, c2: number): number {
  return Math.max(Math.abs(r1 - r2), Math.abs(c1 - c2));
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
  const minVolumePerPerson = getMinVolumePerPerson(settings.missionDays);

  // Total (gross) volume check
  if (volumePerPerson < minVolumePerPerson) {
    issues.push({
      id: `volume:gross:${settings.missionDays}d:${settings.crewSize}crew`,
      severity: 'critical',
      category: 'volume',
      message: `Insufficient gross volume per person: ${volumePerPerson.toFixed(1)} m³/person (minimum ${minVolumePerPerson} m³ for ${settings.missionDays}-day mission)`,
      rule: 'volume:minVolumePerPerson',
      basis: 'Configurable assumption',
    });
  }

  // Per-zone area checks
  const zoneCells = getAllZoneCells(grid);
  for (const [zone, cells] of zoneCells) {
    let minAreaPerPerson = RULES_CONFIG.volume.minAreaPerPerson[zone];
    
    // Override with profile-specific values for medical and exercise
    if (zone === 'medical') {
      minAreaPerPerson = getMedicalMinAreaPerPerson(settings.missionDays);
    } else if (zone === 'exercise') {
      minAreaPerPerson = getExerciseMinAreaPerPerson(settings.missionDays);
    }
    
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
          rule: 'volume:minAreaPerPerson',
          basis: 'Configurable assumption',
        });
      }
    }
  }

  return issues;
}

function checkNoise(layout: Layout): Issue[] {
  const issues: Issue[] = [];
  const { settings, grid } = layout;
  const rows = grid.length;
  const cols = grid[0].length;
  const noiseConfig = RULES_CONFIG.noise;
  const bufferCells = getNoiseBufferCells(settings.missionDays);

  // Step 1: Collect all noise sources
  const noiseSources: { r: number; c: number; level: number; zone: ZoneType }[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const zone = grid[r][c];
      if (zone && zone !== 'void') {
        const level = noiseConfig.noiseLevels[zone];
        if (level > 0) {
          noiseSources.push({ r, c, level, zone });
        }
      }
    }
  }

  // Step 2: For each sensitive cell, compute total noise exposure
  const sensitiveCells: { r: number; c: number; zone: ZoneType; sensitivity: number; totalNoise: number }[] = [];
  
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const zone = grid[r][c];
      if (zone && zone !== 'void') {
        const sensitivity = noiseConfig.sensitivities[zone];
        if (sensitivity > 0) {
          // Compute noise from all sources within radius
          let totalNoise = 0;
          for (const source of noiseSources) {
            // A zone never counts noise from its own cells (removes self-term).
            if (source.zone === zone) continue;
            const dist = chebyshevDistance(r, c, source.r, source.c);
            if (dist <= noiseConfig.radius) {
              // Attenuation: level / (distance + 1)
              const attenuatedNoise = source.level / (dist + 1);
              totalNoise += attenuatedNoise;
            }
          }
          
          // Apply sensitivity multiplier
          let effectiveNoise = totalNoise * sensitivity;
          
          // Also check buffer requirement for long missions
          if (bufferCells > 0 && (zone === 'sleep' || zone === 'medical')) {
            // Check if any noisy zone is within bufferCells distance
            for (const source of noiseSources) {
              const dist = chebyshevDistance(r, c, source.r, source.c);
              if (dist <= bufferCells && source.level >= 2) { // noisy zones have level >= 2
                effectiveNoise = Math.max(effectiveNoise, noiseConfig.threshold + 0.1); // Force flag
              }
            }
          }
          
          if (effectiveNoise > noiseConfig.threshold) {
            sensitiveCells.push({ r, c, zone, sensitivity, totalNoise: effectiveNoise });
          }
        }
      }
    }
  }

  // Step 3: Group by zone type and create issues
  const zoneGroups = new Map<ZoneType, { r: number; c: number; totalNoise: number }[]>();
  for (const cell of sensitiveCells) {
    if (!zoneGroups.has(cell.zone)) zoneGroups.set(cell.zone, []);
    zoneGroups.get(cell.zone)!.push({ r: cell.r, c: cell.c, totalNoise: cell.totalNoise });
  }

  for (const [zone, cells] of zoneGroups) {
    // Find dominant noise sources for this zone
    const sourceZones = new Set<ZoneType>();
    for (const cell of cells) {
      for (const source of noiseSources) {
        const dist = chebyshevDistance(cell.r, cell.c, source.r, source.c);
        if (dist <= noiseConfig.radius) {
          sourceZones.add(source.zone);
        }
      }
    }
    
    const sourceList = Array.from(sourceZones).sort().join(', ');
    const maxNoise = Math.max(...cells.map(c => c.totalNoise));
    const avgNoise = cells.reduce((sum, c) => sum + c.totalNoise, 0) / cells.length;
    
    issues.push({
      id: `noise:${zone}:${sourceList.replace(/, /g, '-')}`,
      severity: 'warning',
      category: 'noise',
      message: `Noise exposure in ${zone} zone: ${cells.length} cell${cells.length > 1 ? 's' : ''} exceed threshold (avg ${avgNoise.toFixed(1)}, max ${maxNoise.toFixed(1)}; sources: ${sourceList})`,
      cells: cells.map(c => [c.r, c.c]),
      touchingCount: cells.length,
      rule: 'noise:threshold',
      basis: 'Configurable assumption',
    });
  }

  return issues;
}

function checkEgress(layout: Layout): Issue[] {
  const issues: Issue[] = [];
  const { settings, grid } = layout;

  const exits = getExitCells(grid);
  const minExits = RULES_CONFIG.egress.getMinExits(settings.crewSize);
  const maxPathLength = getMaxPathLength(settings.crewSize, settings.missionDays);
  const obstacleZones = new Set(RULES_CONFIG.egress.obstacleZones);

  // Check minimum exits
  if (exits.length < minExits) {
    issues.push({
      id: `egress:exits:${exits.length}:${minExits}req`,
      severity: 'critical',
      category: 'egress',
      message: `Insufficient exits: ${exits.length} (minimum ${minExits} for crew of ${settings.crewSize})`,
      cells: exits,
      rule: 'egress:minExits',
      basis: 'Configurable assumption',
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
      rule: 'egress:maxPathLength',
      basis: 'Configurable assumption',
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
      rule: 'egress:maxPathLength',
      basis: 'Configurable assumption',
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
        rule: 'requirements:requiredZones',
        basis: 'Configurable assumption',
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
        rule: 'requirements:exerciseRequiredAfterDays',
        basis: 'Supports crew health goals (musculoskeletal) in ISRO-AIIMS space medicine research areas',
      });
    }
  }

  // Check ECLSS for missions > 30 days
  if (settings.missionDays > RULES_CONFIG.requirements.eclssRequiredAfterDays) {
    if (!presentZones.has('eclss')) {
      issues.push({
        id: `requirements:eclss:${settings.missionDays}d`,
        severity: 'critical',
        category: 'requirements',
        message: `ECLSS (Life Support) zone required for missions > ${RULES_CONFIG.requirements.eclssRequiredAfterDays} days`,
        rule: 'requirements:eclssRequiredAfterDays',
        basis: 'Supports crew health goals (life support, air/water recycling) in ISRO-AIIMS space medicine research areas',
      });
    }
  }

  // Long mission (>180 days) requirements
  if (settings.missionDays > RULES_CONFIG.requirements.longMissionBufferDays) {
    // Medical area >= 1 m² per person for long missions (profile-based)
    const medicalCells = zoneCells.get('medical') ?? [];
    const requiredMedicalArea = settings.crewSize * getMedicalMinAreaPerPerson(settings.missionDays);
    if (medicalCells.length < requiredMedicalArea) {
      issues.push({
        id: `requirements:medical:long-mission:${settings.crewSize}crew`,
        severity: 'critical',
        category: 'requirements',
        message: `Long mission (${settings.missionDays} days): Medical area must be >= ${requiredMedicalArea} m² (${getMedicalMinAreaPerPerson(settings.missionDays)} m²/person) for ${settings.crewSize} crew, have ${medicalCells.length} m²`,
        rule: 'requirements:medicalMinAreaPerPerson',
        basis: 'Configurable assumption',
      });
    }

    // Exercise area >= profile value for long missions
    const exerciseCells = zoneCells.get('exercise') ?? [];
    const requiredExerciseArea = settings.crewSize * getExerciseMinAreaPerPerson(settings.missionDays);
    if (exerciseCells.length < requiredExerciseArea) {
      issues.push({
        id: `requirements:exercise:long-mission:${settings.crewSize}crew`,
        severity: 'critical',
        category: 'requirements',
        message: `Long mission (${settings.missionDays} days): Exercise area must be >= ${requiredExerciseArea} m² (${getExerciseMinAreaPerPerson(settings.missionDays)} m²/person) for ${settings.crewSize} crew, have ${exerciseCells.length} m²`,
        rule: 'requirements:exerciseMinAreaPerPerson',
        basis: 'Supports crew health goals (musculoskeletal) in ISRO-AIIMS space medicine research areas',
      });
    }

    // Noise buffer between sleep/medical and noisy zones
    const bufferCells = getNoiseBufferCells(settings.missionDays);
    if (bufferCells > 0) {
      const noisyZones = ['exercise', 'work'];
      
      for (const sensitiveZone of ['sleep', 'medical'] as const) {
        const sensitiveCells = zoneCells.get(sensitiveZone) ?? [];
        for (const [r, c] of sensitiveCells) {
          for (let dr = -bufferCells; dr <= bufferCells; dr++) {
            for (let dc = -bufferCells; dc <= bufferCells; dc++) {
              if (dr === 0 && dc === 0) continue;
              if (Math.max(Math.abs(dr), Math.abs(dc)) > bufferCells) continue; // Chebyshev
              const nr = r + dr;
              const nc = c + dc;
              if (nr < 0 || nr >= grid.length || nc < 0 || nc >= grid[0].length) continue;
              const neighbor = grid[nr][nc];
              if (neighbor && noisyZones.includes(neighbor)) {
                issues.push({
                  id: `requirements:buffer:${sensitiveZone}-${neighbor}`,
                  severity: 'critical',
                  category: 'requirements',
                  message: `Long mission (${settings.missionDays} days): ${sensitiveZone} zone requires ${bufferCells}-cell buffer from ${neighbor} zone (violation at ${r},${c})`,
                  rule: 'requirements:longMissionBufferDays',
                  basis: 'Supports crew health goals (behavioural health) in ISRO-AIIMS space medicine research areas',
                });
              }
            }
          }
        }
      }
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
  issues.push(...checkNoise(layout));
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
  checkNoise,
  checkEgress,
  checkRequirements,
  getUsableCells,
  getNetHabitableCells,
  getZoneCells,
  getAllZoneCells,
  getExitCells,
  multiSourceBFS,
  multiSourceBFSWithOptions,
  getMissionProfile,
  getProfileConfig,
  getMaxPathLength,
  getMinVolumePerPerson,
  getMedicalMinAreaPerPerson,
  getExerciseMinAreaPerPerson,
  getNoiseBufferCells,
  PROFILE_THRESHOLDS,
  chebyshevDistance,
};