import type { Layout, ZoneType, Settings, ScenarioType } from './types';
import type { Issue } from './rules';
import { getAllZoneCells, getZoneCells, getExitCells, multiSourceBFSWithOptions } from './rules';

// ============================================================================
// Types
// ============================================================================

export interface ScenarioResult {
  type: ScenarioType;
  description: string;
  issues: Issue[]; // Tagged with category: 'scenario'
  resilienceScore: number; // 0-100
  affectedZones: Map<ZoneType, { unreachable: number; longPath: number; evacuationTime: number }>;
}

interface ZoneEgressInfo {
  unreachable: number;
  longPath: number;
  maxEvacuationTime: number;
  avgEvacuationTime: number;
}

// ============================================================================
// Helpers
// ============================================================================

const WALKING_SPEED = 1; // m/s (1 cell = 1m)

function getMaxPathLength(crewSize: number, missionDays: number): number {
  if (missionDays < 30) return crewSize <= 3 ? 15 : 10;
  if (missionDays <= 180) return crewSize <= 3 ? 12 : 8;
  return crewSize <= 3 ? 10 : 6;
}

function getObstacleZones(settings: Settings): Set<ZoneType> {
  const base = new Set(['storage'] as ZoneType[]);
  // Add any custom obstacle zones from rules config
  if (settings.rulesConfig?.noise?.noiseLevels) {
    // No additional obstacles from noise config currently
  }
  return base;
}

function analyzeEgress(
  grid: (ZoneType | null | 'void')[][],
  exits: [number, number][],
  obstacleZones: Set<ZoneType>,
  settings: Settings
): Map<ZoneType, ZoneEgressInfo> {
  const maxPathLength = getMaxPathLength(settings.crewSize, settings.missionDays);
  const distances = multiSourceBFSWithOptions(grid, exits, obstacleZones);
  
  const zoneCells = getAllZoneCells(grid);
  const result = new Map<ZoneType, ZoneEgressInfo>();
  
  const skipZones = new Set(['exit', ...obstacleZones]);

  for (const [zone, cells] of zoneCells) {
    if (skipZones.has(zone)) continue;

    let unreachable = 0;
    let longPath = 0;
    let maxEvacuationTime = 0;
    let totalEvacuationTime = 0;
    let reachableCount = 0;

    for (const [r, c] of cells) {
      const key = `${r},${c}`;
      const dist = distances.get(key);

      if (dist === undefined) {
        unreachable++;
      } else {
        reachableCount++;
        const evacuationTime = dist / WALKING_SPEED;
        totalEvacuationTime += evacuationTime;
        maxEvacuationTime = Math.max(maxEvacuationTime, evacuationTime);
        if (dist > maxPathLength) {
          longPath++;
        }
      }
    }

    result.set(zone, {
      unreachable,
      longPath,
      maxEvacuationTime,
      avgEvacuationTime: reachableCount > 0 ? totalEvacuationTime / reachableCount : 0,
    });
  }

  return result;
}

function createScenarioIssue(
  type: ScenarioType,
  severity: 'critical' | 'warning' | 'info',
  message: string,
  cells?: [number, number][],
  zone?: ZoneType
): Issue {
  const zoneSuffix = zone ? `:${zone}` : '';
  let rule = '';
  let basis = '';
  
  if (type === 'exit-blocked') {
    if (severity === 'critical') {
      rule = 'scenario:exit-blocked:unreachable';
      basis = 'Configurable assumption';
    } else if (severity === 'warning') {
      rule = 'scenario:exit-blocked:long-path';
      basis = 'Configurable assumption';
    } else {
      rule = 'scenario:exit-blocked:info';
      basis = 'Configurable assumption';
    }
  } else if (type === 'fire') {
    if (severity === 'critical') {
      rule = 'scenario:fire:unreachable';
      basis = 'Configurable assumption';
    } else if (severity === 'warning') {
      if (message.includes('evacuation time')) {
        rule = 'scenario:fire:evacuation-time';
        basis = 'Configurable assumption';
      } else {
        rule = 'scenario:fire:long-path';
        basis = 'Configurable assumption';
      }
    } else {
      rule = 'scenario:fire:info';
      basis = 'Configurable assumption';
    }
  }
  
  return {
    id: `scenario:${type}${zoneSuffix}:${Date.now()}`,
    severity,
    category: 'scenario',
    message,
    cells,
    scenarioType: type,
    rule,
    basis,
  };
}

// ============================================================================
// Exit Blocked Scenario
// ============================================================================

/**
 * Runs the "Exit Blocked" scenario.
 * User picks one exit to block; re-run egress without it.
 * Reports zones that lose access or exceed distance.
 */
export function runExitBlockedScenario(
  layout: Layout,
  blockedExitIndex: number
): ScenarioResult {
  const { settings, grid } = layout;
  const exits = getExitCells(grid);
  
  if (exits.length === 0) {
    return {
      type: 'exit-blocked',
      description: 'No exits to block',
      issues: [],
      resilienceScore: 0,
      affectedZones: new Map(),
    };
  }

  if (blockedExitIndex < 0 || blockedExitIndex >= exits.length) {
    return {
      type: 'exit-blocked',
      description: 'Invalid exit index',
      issues: [],
      resilienceScore: 0,
      affectedZones: new Map(),
    };
  }

  // Remove the blocked exit
  const remainingExits = exits.filter((_, i) => i !== blockedExitIndex);
  const blockedExit = exits[blockedExitIndex];

  if (remainingExits.length === 0) {
    // All exits blocked - everything is unreachable
    const issues: Issue[] = [];
    const zoneCells = getAllZoneCells(grid);
    for (const [zone, cells] of zoneCells) {
      if (zone === 'exit' || zone === 'storage') continue;
      issues.push(createScenarioIssue(
        'exit-blocked',
        'critical',
        `Zone "${zone}" has no path to any exit (all exits blocked)`,
        cells,
        zone
      ));
    }

    return {
      type: 'exit-blocked',
      description: `Exit at (${blockedExit[0]},${blockedExit[1]}) blocked - no exits remaining`,
      issues,
      resilienceScore: 0,
      affectedZones: new Map(),
    };
  }

  const obstacleZones = getObstacleZones(settings);
  const egressInfo = analyzeEgress(grid, remainingExits, obstacleZones, settings);

  const issues: Issue[] = [];
  const affectedZones = new Map<ZoneType, { unreachable: number; longPath: number; evacuationTime: number }>();

  for (const [zone, info] of egressInfo) {
    const hasIssues = info.unreachable > 0 || info.longPath > 0;
    
    if (hasIssues) {
      affectedZones.set(zone, {
        unreachable: info.unreachable,
        longPath: info.longPath,
        evacuationTime: info.maxEvacuationTime,
      });
    }

    if (info.unreachable > 0) {
      const zoneCells = getZoneCells(grid, zone);
      issues.push(createScenarioIssue(
        'exit-blocked',
        'critical',
        `Zone "${zone}" has no path to any exit (${info.unreachable} cell${info.unreachable > 1 ? 's' : ''} unreachable)`,
        zoneCells.slice(0, info.unreachable),
        zone
      ));
    }

    if (info.longPath > 0) {
      const zoneCells = getZoneCells(grid, zone);
      const maxPathLength = getMaxPathLength(settings.crewSize, settings.missionDays);
      issues.push(createScenarioIssue(
        'exit-blocked',
        'warning',
        `Zone "${zone}" exceeds max egress distance (${maxPathLength}m, ${info.longPath} cell${info.longPath > 1 ? 's' : ''} affected)`,
        zoneCells.slice(0, info.longPath),
        zone
      ));
    }
  }

  // Also report if the blocked exit itself was critical
  const resilienceScore = computeResilienceScore(issues);

  return {
    type: 'exit-blocked',
    description: `Exit at (${blockedExit[0]},${blockedExit[1]}) blocked`,
    issues,
    resilienceScore,
    affectedZones,
  };
}

// ============================================================================
// Fire Scenario
// ============================================================================

/**
 * Runs the "Fire in Zone X" scenario.
 * Mark zone impassable; report evacuation time for remaining zones.
 */
export function runFireScenario(
  layout: Layout,
  fireZone: ZoneType,
  fireCells?: [number, number][]
): ScenarioResult {
  const { settings, grid } = layout;
  const exits = getExitCells(grid);

  if (exits.length === 0) {
    return {
      type: 'fire',
      description: 'No exits available',
      issues: [],
      resilienceScore: 0,
      affectedZones: new Map(),
    };
  }

  // Create a copy of the grid with fire zone marked as obstacle
  const fireGrid = grid.map(row => [...row]);
  
  // Determine which cells are on fire
  let cellsToBlock: [number, number][] = [];
  
  if (fireCells && fireCells.length > 0) {
    cellsToBlock = fireCells;
  } else {
    // Block all cells of the specified zone type
    cellsToBlock = getZoneCells(grid, fireZone);
  }

  // Mark fire cells as obstacles (impassable) - use 'storage' as marker since it's already an obstacle zone
  for (const [r, c] of cellsToBlock) {
    if (r >= 0 && r < fireGrid.length && c >= 0 && c < fireGrid[0].length) {
      fireGrid[r][c] = 'storage';
    }
  }

  const obstacleZones = getObstacleZones(settings);
  const egressInfo = analyzeEgress(fireGrid, exits, obstacleZones, settings);

  const issues: Issue[] = [];
  const affectedZones = new Map<ZoneType, { unreachable: number; longPath: number; evacuationTime: number }>();

  for (const [zone, info] of egressInfo) {
    const hasIssues = info.unreachable > 0 || info.longPath > 0 || info.maxEvacuationTime > 60;
    
    if (hasIssues) {
      affectedZones.set(zone, {
        unreachable: info.unreachable,
        longPath: info.longPath,
        evacuationTime: info.maxEvacuationTime,
      });
    }

    if (info.unreachable > 0) {
      const zoneCells = getZoneCells(grid, zone);
      issues.push(createScenarioIssue(
        'fire',
        'critical',
        `Zone "${zone}" cut off by fire in ${fireZone} (${info.unreachable} cell${info.unreachable > 1 ? 's' : ''} unreachable)`,
        zoneCells.slice(0, info.unreachable),
        zone
      ));
    }

    if (info.longPath > 0) {
      const zoneCells = getZoneCells(grid, zone);
      const maxPathLength = getMaxPathLength(settings.crewSize, settings.missionDays);
      issues.push(createScenarioIssue(
        'fire',
        'warning',
        `Zone "${zone}" exceeds max egress distance due to fire (${maxPathLength}m, ${info.longPath} cell${info.longPath > 1 ? 's' : ''} affected)`,
        zoneCells.slice(0, info.longPath),
        zone
      ));
    }

    if (info.maxEvacuationTime > 60) {
      const zoneCells = getZoneCells(grid, zone);
      issues.push(createScenarioIssue(
        'fire',
        'warning',
        `Zone "${zone}" evacuation time ${Math.round(info.maxEvacuationTime)}s (>60s) due to fire`,
        zoneCells.slice(0, Math.min(5, zoneCells.length)),
        zone
      ));
    }
  }

  // Add issue about the fire zone itself
  if (cellsToBlock.length > 0) {
    issues.push(createScenarioIssue(
      'fire',
      'info',
      `Fire in ${fireZone} zone: ${cellsToBlock.length} cell${cellsToBlock.length > 1 ? 's' : ''} impassable`,
      cellsToBlock.slice(0, 10),
      fireZone
    ));
  }

  const resilienceScore = computeResilienceScore(issues);

  return {
    type: 'fire',
    description: `Fire in ${fireZone} zone (${cellsToBlock.length} cells)`,
    issues,
    resilienceScore,
    affectedZones,
  };
}

// ============================================================================
// Resilience Scoring
// ============================================================================

function computeResilienceScore(issues: Issue[]): number {
  let score = 100;
  
  for (const issue of issues) {
    if (issue.category === 'scenario') {
      if (issue.severity === 'critical') {
        score -= 15; // Zone loses access
      } else if (issue.severity === 'warning') {
        score -= 8;  // Zone exceeds distance or long evacuation
      } else {
        score -= 3;  // Info about fire zone
      }
    }
  }
  
  return Math.max(0, score);
}

// ============================================================================
// Export for Testing
// ============================================================================

export { analyzeEgress, getMaxPathLength, getObstacleZones };