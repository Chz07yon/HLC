import type { Issue, Severity, Category } from './rules';
import type { Layout, ZoneType } from './types';

// ============================================================================
// Types
// ============================================================================

export interface ScoreBreakdown {
  volume: number;
  adjacency: number;
  exits: number;
  completeness: number;
}

export interface ScoreResult {
  total: number;
  breakdown: ScoreBreakdown;
}

export interface Suggestion {
  issueId: string;
  text: string;
  priority: Severity;
}

// ============================================================================
// Configuration
// ============================================================================

const PENALTIES: Record<Severity, number> = {
  critical: 25,
  warning: 10,
  info: 3,
};

const WEIGHTS = {
  volume: 0.30,
  exits: 0.30,
  adjacency: 0.25,
  completeness: 0.15,
} as const;

// ============================================================================
// Helper Functions
// ============================================================================

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function getCategoryScore(issues: Issue[], category: Category): number {
  let score = 100;
  for (const issue of issues) {
    if (issue.category === category) {
      // For adjacency, use touchingCount to scale penalty
      if (category === 'adjacency' && issue.touchingCount) {
        // Base penalty is 10, scaled by touchingCount
        // This is already reflected in the issue message, but we apply the same logic here
        const basePenalty = 10;
        const additionalPenalty = Math.max(0, (issue.touchingCount || 1) - 1) * 5;
        const penalty = Math.min(basePenalty + additionalPenalty, 20);
        score -= penalty;
      } else {
        score -= PENALTIES[issue.severity];
      }
    }
  }
  return clamp(score, 0, 100);
}

// ============================================================================
// Score Computation
// ============================================================================

/**
 * Computes the habitat layout score based on issues.
 * Each category starts at 100, penalties applied per issue severity,
 * then weighted combination produces total score.
 */
export function computeScore(issues: Issue[], _layout: Layout): ScoreResult {
  const breakdown: ScoreBreakdown = {
    volume: getCategoryScore(issues, 'volume'),
    adjacency: getCategoryScore(issues, 'adjacency'),
    exits: getCategoryScore(issues, 'egress'),
    completeness: getCategoryScore(issues, 'requirements'),
  };

  const total = Math.round(
    breakdown.volume * WEIGHTS.volume +
    breakdown.exits * WEIGHTS.exits +
    breakdown.adjacency * WEIGHTS.adjacency +
    breakdown.completeness * WEIGHTS.completeness
  );

  return { total: clamp(total, 0, 100), breakdown };
}

// ============================================================================
// Suggestion Generation
// ============================================================================

interface ZoneAreaInfo {
  zone: ZoneType;
  currentArea: number;
  requiredArea: number;
  shortfall: number;
}

/**
 * Generates actionable suggestions for each issue.
 */
export function generateSuggestions(issues: Issue[], layout: Layout): Suggestion[] {
  const suggestions: Suggestion[] = [];
  const { settings, grid } = layout;

  // Pre-compute zone areas for volume suggestions
  const zoneAreas = computeZoneAreas(grid, settings.crewSize);

  for (const issue of issues) {
    const suggestion = createSuggestionForIssue(issue, zoneAreas, settings);
    if (suggestion) {
      suggestions.push(suggestion);
    }
  }

  return suggestions;
}

function computeZoneAreas(grid: (ZoneType | null | 'void')[][], crewSize: number): Map<ZoneType, ZoneAreaInfo> {
  const map = new Map<ZoneType, ZoneAreaInfo>();
  const minAreaPerPerson: Record<ZoneType, number> = {
    sleep: 1.5,
    hygiene: 0.5,
    food: 1.0,
    exercise: 1.5,
    work: 1.0,
    medical: 0.5,
    storage: 0.5,
    exit: 0,
  };

  // Count cells per zone
  const counts = new Map<ZoneType, number>();
  for (const row of grid) {
    for (const cell of row) {
      if (cell && cell !== 'void') {
        counts.set(cell, (counts.get(cell) || 0) + 1);
      }
    }
  }

  // Build area info
  for (const [zone, count] of counts) {
    const required = Math.ceil(minAreaPerPerson[zone] * crewSize);
    map.set(zone, {
      zone,
      currentArea: count,
      requiredArea: required,
      shortfall: Math.max(0, required - count),
    });
  }

  return map;
}

function createSuggestionForIssue(
  issue: Issue,
  zoneAreas: Map<ZoneType, ZoneAreaInfo>,
  settings: Layout['settings']
): Suggestion | null {
  const { category, severity, message, id, cells } = issue;

  switch (category) {
    case 'volume': {
      if (message.includes('gross volume per person')) {
        // Total volume shortfall
        const totalCells = Array.from(zoneAreas.values()).reduce((sum, z) => sum + z.currentArea, 0);
        const totalVolume = totalCells * 2.5;
        const requiredVolume = settings.crewSize * getMinVolumePerPerson(settings.missionDays);
        const shortfall = Math.ceil(requiredVolume - totalVolume);
        return {
          issueId: issue.id,
          text: `Increase habitat volume by ~${shortfall} m³ (add floor area or increase ceiling height)`,
          priority: severity,
        };
      }

      // Per-zone area shortfall
      for (const [zone, info] of zoneAreas) {
        if (message.toLowerCase().includes(zone.toLowerCase()) && info.shortfall > 0) {
          return {
            issueId: id,
            text: `Add ~${info.shortfall} m² to ${formatZoneName(zone)} for ${settings.crewSize} crew`,
            priority: severity,
          };
        }
      }
      break;
    }

    case 'adjacency': {
      // Extract zones from message like "Noise conflict: exercise adjacent to sleep"
      const match = message.match(/Noise conflict: (\w+) adjacent to (\w+)/);
      if (match) {
        const [, zoneA, zoneB] = match;
        return {
          issueId: id,
          text: `Move ${formatZoneName(zoneA)} at least 2 cells away from ${formatZoneName(zoneB)}`,
          priority: severity,
        };
      }
      break;
    }

    case 'egress': {
      if (message.includes('no path to any exit') || message.includes('unreachable')) {
        const zoneMatch = message.match(/Zone "(\w+)"/);
        if (zoneMatch) {
          return {
            issueId: id,
            text: `Connect ${formatZoneName(zoneMatch[1])} to an exit via corridor`,
            priority: severity,
          };
        }
      }

      if (message.includes('exceeds max egress distance')) {
        const zoneMatch = message.match(/Zone "(\w+)"/);
        const maxMatch = message.match(/max egress distance \((\d+)m/);
        if (zoneMatch && maxMatch) {
          return {
            issueId: id,
            text: `Shorten path from ${formatZoneName(zoneMatch[1])} to exit (max ${maxMatch[1]}m)`,
            priority: severity,
          };
        }
      }

      if (message.includes('Insufficient exits')) {
        const needed = settings.crewSize > 3 ? 2 : 1;
        const exits = cells?.length || 0;
        const toAdd = needed - exits;
        return {
          issueId: id,
          text: `Add ${toAdd} more exit${toAdd > 1 ? 's' : ''} on the opposite side of the habitat`,
          priority: severity,
        };
      }
      break;
    }

    case 'requirements': {
      if (message.includes('Missing required zone:')) {
        const zoneMatch = message.match(/Missing required zone: (\w+)/);
        if (zoneMatch) {
          return {
            issueId: id,
            text: `Add required ${formatZoneName(zoneMatch[1])} zone`,
            priority: severity,
          };
        }
      }

      if (message.includes('Exercise zone required')) {
        return {
          issueId: id,
          text: 'Add exercise zone for missions longer than 30 days',
          priority: severity,
        };
      }

      if (message.includes('buffer')) {
        const match = message.match(/buffer from (\w+) zone/);
        if (match) {
          return {
            issueId: id,
            text: `Add 1-cell buffer between Sleep and ${formatZoneName(match[1])}`,
            priority: severity,
          };
        }
      }

      if (message.includes('Medical area must be')) {
        return {
          issueId: id,
          text: `Increase Medical area to at least 1 m² per person`,
          priority: severity,
        };
      }
      break;
    }
  }

  // Fallback generic suggestion
  return {
    issueId: issue.id,
    text: `Address ${category} issue: ${message}`,
    priority: severity,
  };
}

function getMinVolumePerPerson(missionDays: number): number {
  if (missionDays < 30) return 10;
  if (missionDays <= 180) return 15;
  return 20;
}

function formatZoneName(zone: string): string {
  const names: Record<string, string> = {
    sleep: 'Sleep Quarters',
    exercise: 'Exercise',
    hygiene: 'Hygiene',
    food: 'Food Prep/Dining',
    work: 'Workstations',
    medical: 'Medical Bay',
    storage: 'Storage',
    exit: 'Airlock/Exit',
  };
  return names[zone] || zone;
}

// ============================================================================
// Score Color Helpers
// ============================================================================

export function getScoreColor(score: number): { bg: string; text: string; label: string } {
  if (score >= 80) return { bg: '#2ecc71', text: '#2ecc71', label: 'Good' };
  if (score >= 50) return { bg: '#f39c12', text: '#f39c12', label: 'Fair' };
  return { bg: '#e74c3c', text: '#e74c3c', label: 'Poor' };
}

export function getSeverityColor(severity: Severity): { bg: string; border: string; text: string; icon: string } {
  switch (severity) {
    case 'critical':
      return { bg: 'rgba(231, 76, 60, 0.15)', border: '#e74c3c', text: '#e74c3c', icon: '🔴' };
    case 'warning':
      return { bg: 'rgba(243, 156, 18, 0.15)', border: '#f39c12', text: '#f39c12', icon: '🟡' };
    case 'info':
      return { bg: 'rgba(52, 152, 219, 0.15)', border: '#3498db', text: '#3498db', icon: '🔵' };
  }
}