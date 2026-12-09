import type { Issue, Severity, Category } from './rules';
import type { Layout, ZoneType } from './types';
import { getMinVolumePerPerson as getMinVolumePerPersonRules } from './rules';

// ============================================================================
// Types
// ============================================================================

export interface ScoreBreakdown {
  volume: number;
  noise: number;
  exits: number;
  completeness: number;
}

export interface ScoreResult {
  total: number;
  breakdown: ScoreBreakdown;
  resilience?: number; // Separate resilience sub-score for scenarios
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
  volume: 0.25,
  noise: 0.25,
  exits: 0.30,
  completeness: 0.20,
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
      // For noise, use touchingCount to scale penalty
      if (category === 'noise' && issue.touchingCount) {
        // Base penalty is 10, scaled by number of affected cells
        // Cap at 20 per zone
        const penalty = Math.min(10 + Math.floor((issue.touchingCount - 1) / 2) * 5, 20);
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
 * Resilience score is computed separately for scenarios.
 */
export function computeScore(issues: Issue[]): ScoreResult {
  const breakdown: ScoreBreakdown = {
    volume: getCategoryScore(issues, 'volume'),
    noise: getCategoryScore(issues, 'noise'),
    exits: getCategoryScore(issues, 'egress'),
    completeness: getCategoryScore(issues, 'requirements'),
  };

  const total = Math.round(
    breakdown.volume * WEIGHTS.volume +
    breakdown.noise * WEIGHTS.noise +
    breakdown.exits * WEIGHTS.exits +
    breakdown.completeness * WEIGHTS.completeness
  );

  return { total: clamp(total, 0, 100), breakdown };
}

/**
 * Computes resilience score from scenario issues.
 * Separate from base score.
 */
export function computeResilienceScore(scenarioIssues: Issue[]): number {
  let score = 100;
  
  for (const issue of scenarioIssues) {
    if (issue.category === 'scenario') {
      if (issue.severity === 'critical') {
        score -= 15; // Zone loses access
      } else if (issue.severity === 'warning') {
        score -= 8;  // Zone exceeds distance
      } else {
        score -= 3;  // Long evacuation time
      }
    }
  }
  
  return clamp(score, 0, 100);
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
  const zoneAreas = computeZoneAreas(grid, settings.crewSize, settings.missionDays);

  for (const issue of issues) {
    const suggestion = createSuggestionForIssue(issue, zoneAreas, settings);
    if (suggestion) {
      suggestions.push(suggestion);
    }
  }

  return suggestions;
}

function computeZoneAreas(grid: (ZoneType | null | 'void')[][], crewSize: number, missionDays: number): Map<ZoneType, ZoneAreaInfo> {
  const map = new Map<ZoneType, ZoneAreaInfo>();
  const minAreaPerPerson: Record<ZoneType, number> = {
    sleep: 1.5,
    hygiene: 0.5,
    food: 1.0,
    exercise: getExerciseMinAreaPerPerson(missionDays),
    work: 1.0,
    medical: getMedicalMinAreaPerPerson(missionDays),
    storage: 0.5,
    eclss: 0.5,
    exit: 0,
  };

  // Count cells per zone
  const counts = new Map<ZoneType, number>();
  for (const row of grid) {
    for (const cell of row) {
      if (cell && cell !== 'void') {
        counts.set(cell, (counts.get(cell) ?? 0) + 1);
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

function getExerciseMinAreaPerPerson(missionDays: number): number {
  if (missionDays < 30) return 1.0;
  if (missionDays <= 180) return 1.5;
  return 2.0;
}

function getMedicalMinAreaPerPerson(missionDays: number): number {
  if (missionDays < 30) return 0.5;
  if (missionDays <= 180) return 0.75;
  return 1.0;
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
        const requiredVolume = settings.crewSize * getMinVolumePerPersonRules(settings.missionDays);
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

    case 'noise': {
      // Extract zones from message like "Noise exposure in sleep zone: ... sources: exercise, work"
      const match = /Noise exposure in (\w+) zone:.*sources: ([^)]+)/.exec(message);
      if (match) {
        const [, sensitiveZone, sourceZones] = match;
        return {
          issueId: id,
          text: `Reduce noise from ${sourceZones.split(', ').map(s => formatZoneName(s.trim())).join(', ')} near ${formatZoneName(sensitiveZone)} (add distance or barriers)`,
          priority: severity,
        };
      }
      break;
    }

    case 'egress': {
      if (message.includes('no path to any exit') || message.includes('unreachable')) {
        const zoneMatch = /Zone "(\w+)"/.exec(message);
        if (zoneMatch) {
          return {
            issueId: id,
            text: `Connect ${formatZoneName(zoneMatch[1])} to an exit via corridor`,
            priority: severity,
          };
        }
      }

      if (message.includes('exceeds max egress distance')) {
        const zoneMatch = /Zone "(\w+)"/.exec(message);
        const maxMatch = /max egress distance \((\d+)m/.exec(message);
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
        const exits = cells?.length ?? 0;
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
        const zoneMatch = /Missing required zone: (\w+)/.exec(message);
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
        const match = /(\w+) zone requires (\d+)-cell buffer from (\w+) zone/.exec(message);
        if (match) {
          const [, sensitiveZone, bufferCount, sourceZone] = match;
          return {
            issueId: id,
            text: `Add ${bufferCount}-cell buffer between ${formatZoneName(sensitiveZone)} and ${formatZoneName(sourceZone)}`,
            priority: severity,
          };
        }
      }

      if (message.includes('Medical area must be')) {
        return {
          issueId: id,
          text: `Increase Medical area to at least ${getMedicalMinAreaPerPerson(settings.missionDays)} m² per person`,
          priority: severity,
        };
      }

      if (message.includes('Exercise area must be')) {
        return {
          issueId: id,
          text: `Increase Exercise area to at least ${getExerciseMinAreaPerPerson(settings.missionDays)} m² per person`,
          priority: severity,
        };
      }
      break;
    }

    case 'scenario': {
      if (issue.scenarioType === 'exit-blocked') {
        if (message.includes('no path to any exit') || message.includes('unreachable')) {
          const zoneMatch = /Zone "(\w+)"/.exec(message);
          if (zoneMatch) {
            return {
              issueId: id,
              text: `[Exit Blocked] Connect ${formatZoneName(zoneMatch[1])} to remaining exits via corridor`,
              priority: severity,
            };
          }
        }
        if (message.includes('exceeds max egress distance')) {
          const zoneMatch = /Zone "(\w+)"/.exec(message);
          const maxMatch = /max egress distance \((\d+)m\)/.exec(message);
          if (zoneMatch && maxMatch) {
            return {
              issueId: id,
              text: `[Exit Blocked] Shorten path from ${formatZoneName(zoneMatch[1])} to exit (max ${maxMatch[1]}m)`,
              priority: severity,
            };
          }
        }
      }
      if (issue.scenarioType === 'fire') {
        if (message.includes('no path to any exit') || message.includes('unreachable')) {
          const zoneMatch = /Zone "(\w+)"/.exec(message);
          if (zoneMatch) {
            return {
              issueId: id,
              text: `[Fire] ${formatZoneName(zoneMatch[1])} cut off - add alternative exit route`,
              priority: severity,
            };
          }
        }
        if (message.includes('evacuation time')) {
          const zoneMatch = /Zone "(\w+)"/.exec(message);
          const timeMatch = /evacuation time (\d+)s/.exec(message);
          if (zoneMatch && timeMatch) {
            return {
              issueId: id,
              text: `[Fire] ${formatZoneName(zoneMatch[1])} evacuation time ${timeMatch[1]}s - consider closer exit`,
              priority: severity,
            };
          }
        }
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
    eclss: 'ECLSS (Life Support)',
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

export function getResilienceColor(score: number): { bg: string; text: string; label: string } {
  if (score >= 80) return { bg: '#2ecc71', text: '#2ecc71', label: 'Resilient' };
  if (score >= 50) return { bg: '#f39c12', text: '#f39c12', label: 'Moderate' };
  return { bg: '#e74c3c', text: '#e74c3c', label: 'Vulnerable' };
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