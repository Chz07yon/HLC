import { describe, it, expect } from 'vitest';
import { 
  analyze, 
  checkNoise, 
  checkEgress, 
  checkRequirements, 
  checkVolume, 
  RULES_CONFIG, 
  getNetHabitableCells,
  getMissionProfile,
  getProfileConfig,
  getMaxPathLength,
  getMinVolumePerPerson,
  getMedicalMinAreaPerPerson,
  getExerciseMinAreaPerPerson,
  getNoiseBufferCells,
  PROFILE_THRESHOLDS,
  chebyshevDistance
} from './rules';
import type { Layout, ZoneType, Settings } from './types';

// ============================================================================
// Test Helpers
// ============================================================================

function createLayout(overrides: Partial<Layout> = {}): Layout {
  const defaultSettings: Settings = {
    crewSize: 4,
    missionDays: 30,
    shape: 'rectangle',
    width: 10,
    height: 10,
  };

  const grid = createGrid(20, 20, (r, c) => {
    const startR = 5, startC = 5;
    if (r >= startR && r < startR + 10 && c >= startC && c < startC + 10) {
      return null;
    }
    return 'void';
  });

  return {
    id: 'test-layout',
    name: 'Test Layout',
    settings: defaultSettings,
    grid,
    createdAt: new Date().toISOString(),
    ...overrides,
  };
}

function createGrid(
  rows: number,
  cols: number,
  filler: (r: number, c: number) => ZoneType | null | 'void'
): (ZoneType | null | 'void')[][] {
  const grid: (ZoneType | null | 'void')[][] = [];
  for (let r = 0; r < rows; r++) {
    grid[r] = [];
    for (let c = 0; c < cols; c++) {
      grid[r][c] = filler(r, c);
    }
  }
  return grid;
}

function setZone(grid: (ZoneType | null | 'void')[][], zone: ZoneType, cells: [number, number][]) {
  for (const [r, c] of cells) {
    if (r >= 0 && r < grid.length && c >= 0 && c < grid[0].length) {
      grid[r][c] = zone;
    }
  }
}

// ============================================================================
// Tests
// ============================================================================

describe('Rules Config', () => {
  it('has correct profile thresholds', () => {
    expect(PROFILE_THRESHOLDS.short.volume.minVolumePerPerson).toBe(10);
    expect(PROFILE_THRESHOLDS.medium.volume.minVolumePerPerson).toBe(15);
    expect(PROFILE_THRESHOLDS.long.volume.minVolumePerPerson).toBe(20);
    
    expect(PROFILE_THRESHOLDS.short.egress.maxPathLength.crewLE3).toBe(15);
    expect(PROFILE_THRESHOLDS.short.egress.maxPathLength.crewGT3).toBe(10);
    expect(PROFILE_THRESHOLDS.medium.egress.maxPathLength.crewLE3).toBe(12);
    expect(PROFILE_THRESHOLDS.medium.egress.maxPathLength.crewGT3).toBe(8);
    expect(PROFILE_THRESHOLDS.long.egress.maxPathLength.crewLE3).toBe(10);
    expect(PROFILE_THRESHOLDS.long.egress.maxPathLength.crewGT3).toBe(6);
    
    expect(PROFILE_THRESHOLDS.short.noise.bufferCells).toBe(0);
    expect(PROFILE_THRESHOLDS.medium.noise.bufferCells).toBe(1);
    expect(PROFILE_THRESHOLDS.long.noise.bufferCells).toBe(2);
    
    expect(PROFILE_THRESHOLDS.short.medical.minAreaPerPerson).toBe(0.5);
    expect(PROFILE_THRESHOLDS.medium.medical.minAreaPerPerson).toBe(0.75);
    expect(PROFILE_THRESHOLDS.long.medical.minAreaPerPerson).toBe(1.0);
    
    expect(PROFILE_THRESHOLDS.short.exercise.minAreaPerPerson).toBe(1.0);
    expect(PROFILE_THRESHOLDS.medium.exercise.minAreaPerPerson).toBe(1.5);
    expect(PROFILE_THRESHOLDS.long.exercise.minAreaPerPerson).toBe(2.0);
  });

  it('has noise configuration', () => {
    expect(RULES_CONFIG.noise.noiseLevels.exercise).toBe(3);
    expect(RULES_CONFIG.noise.noiseLevels.work).toBe(3);
    expect(RULES_CONFIG.noise.noiseLevels.sleep).toBe(0);
    expect(RULES_CONFIG.noise.sensitivities.sleep).toBe(3);
    expect(RULES_CONFIG.noise.sensitivities.medical).toBe(3);
    expect(RULES_CONFIG.noise.radius).toBe(3);
    expect(RULES_CONFIG.noise.threshold).toBe(1.5);
  });

  it('has correct required zones', () => {
    expect(RULES_CONFIG.requirements.requiredZones).toContain('sleep');
    expect(RULES_CONFIG.requirements.requiredZones).toContain('food');
    expect(RULES_CONFIG.requirements.requiredZones).toContain('hygiene');
    expect(RULES_CONFIG.requirements.requiredZones).toContain('medical');
    expect(RULES_CONFIG.requirements.requiredZones).toContain('work');
    expect(RULES_CONFIG.requirements.exerciseRequiredAfterDays).toBe(30);
  });

  it('has storage as obstacle zone', () => {
    expect(RULES_CONFIG.egress.obstacleZones).toContain('storage');
  });

  it('has storage and exit excluded from net volume', () => {
    expect(RULES_CONFIG.volume.excludedFromNetVolume).toContain('storage');
    expect(RULES_CONFIG.volume.excludedFromNetVolume).toContain('exit');
  });
});

describe('getMissionProfile', () => {
  it('returns short for missions < 30 days', () => {
    expect(getMissionProfile(7)).toBe('short');
    expect(getMissionProfile(29)).toBe('short');
  });

  it('returns medium for missions 30-180 days', () => {
    expect(getMissionProfile(30)).toBe('medium');
    expect(getMissionProfile(100)).toBe('medium');
    expect(getMissionProfile(180)).toBe('medium');
  });

  it('returns long for missions > 180 days', () => {
    expect(getMissionProfile(181)).toBe('long');
    expect(getMissionProfile(500)).toBe('long');
  });
});

describe('getProfileConfig', () => {
  it('returns correct config for short mission', () => {
    const config = getProfileConfig(7);
    expect(config.volume.minVolumePerPerson).toBe(10);
    expect(config.egress.maxPathLength.crewLE3).toBe(15);
    expect(config.noise.bufferCells).toBe(0);
    expect(config.medical.minAreaPerPerson).toBe(0.5);
    expect(config.exercise.minAreaPerPerson).toBe(1.0);
  });

  it('returns correct config for medium mission', () => {
    const config = getProfileConfig(90);
    expect(config.volume.minVolumePerPerson).toBe(15);
    expect(config.egress.maxPathLength.crewLE3).toBe(12);
    expect(config.noise.bufferCells).toBe(1);
    expect(config.medical.minAreaPerPerson).toBe(0.75);
    expect(config.exercise.minAreaPerPerson).toBe(1.5);
  });

  it('returns correct config for long mission', () => {
    const config = getProfileConfig(200);
    expect(config.volume.minVolumePerPerson).toBe(20);
    expect(config.egress.maxPathLength.crewLE3).toBe(10);
    expect(config.noise.bufferCells).toBe(2);
    expect(config.medical.minAreaPerPerson).toBe(1.0);
    expect(config.exercise.minAreaPerPerson).toBe(2.0);
  });
});

describe('getMinVolumePerPerson', () => {
  it('uses profile config by default', () => {
    expect(getMinVolumePerPerson(7)).toBe(10);
    expect(getMinVolumePerPerson(30)).toBe(15);
    expect(getMinVolumePerPerson(200)).toBe(20);
  });
});

describe('getMaxPathLength', () => {
  it('uses profile config by default', () => {
    expect(getMaxPathLength(2, 7)).toBe(15);
    expect(getMaxPathLength(4, 7)).toBe(10);
    expect(getMaxPathLength(2, 90)).toBe(12);
    expect(getMaxPathLength(4, 90)).toBe(8);
    expect(getMaxPathLength(2, 200)).toBe(10);
    expect(getMaxPathLength(4, 200)).toBe(6);
  });
});

describe('getNoiseBufferCells', () => {
  it('returns correct buffer for each profile', () => {
    expect(getNoiseBufferCells(7)).toBe(0);
    expect(getNoiseBufferCells(90)).toBe(1);
    expect(getNoiseBufferCells(200)).toBe(2);
  });
});

describe('getMedicalMinAreaPerPerson', () => {
  it('returns correct area for each profile', () => {
    expect(getMedicalMinAreaPerPerson(7)).toBe(0.5);
    expect(getMedicalMinAreaPerPerson(90)).toBe(0.75);
    expect(getMedicalMinAreaPerPerson(200)).toBe(1.0);
  });
});

describe('getExerciseMinAreaPerPerson', () => {
  it('returns correct area for each profile', () => {
    expect(getExerciseMinAreaPerPerson(7)).toBe(1.0);
    expect(getExerciseMinAreaPerPerson(90)).toBe(1.5);
    expect(getExerciseMinAreaPerPerson(200)).toBe(2.0);
  });
});

describe('chebyshevDistance', () => {
  it('calculates correct distances', () => {
    expect(chebyshevDistance(0, 0, 0, 0)).toBe(0);
    expect(chebyshevDistance(0, 0, 3, 4)).toBe(4);
    expect(chebyshevDistance(5, 5, 8, 9)).toBe(4);
    expect(chebyshevDistance(10, 10, 10, 15)).toBe(5);
  });
});

describe('getNetHabitableCells', () => {
  it('excludes storage and exit from count', () => {
    const grid = createGrid(20, 20, (r, c) => {
      const startR = 5, startC = 5;
      if (r >= startR && r < startR + 10 && c >= startC && c < startC + 10) return null;
      return 'void';
    });
    setZone(grid, 'sleep', [[5, 5], [5, 6]]);
    setZone(grid, 'storage', [[6, 5], [6, 6]]);
    setZone(grid, 'exit', [[7, 5]]);

    expect(getNetHabitableCells(grid)).toBe(2);
  });
});

describe('Volume Checks', () => {
  it('passes when volume per person meets threshold', () => {
    const layout = createLayout({
      settings: { crewSize: 4, missionDays: 30, shape: 'rectangle', width: 10, height: 10 },
    });
    const issues = checkVolume(layout);
    const volumeIssues = issues.filter(i => i.category === 'volume' && i.severity === 'critical');
    expect(volumeIssues.length).toBe(0);
  });

  it('fails when total volume too low for mission length', () => {
    const grid = createGrid(20, 20, (r, c) => {
      const startR = 8, startC = 8;
      if (r >= startR && r < startR + 3 && c >= startC && c < startC + 3) return null;
      return 'void';
    });
    const layout = createLayout({
      settings: { crewSize: 10, missionDays: 7, shape: 'rectangle', width: 3, height: 3 },
      grid,
    });
    const issues = checkVolume(layout);
    const volumeIssues = issues.filter(i => i.category === 'volume' && i.severity === 'critical');
    expect(volumeIssues.length).toBeGreaterThan(0);
    expect(volumeIssues[0].message).toContain('Insufficient gross volume per person');
  });

  it('fails per-zone minimum area', () => {
    const grid = createGrid(20, 20, (r, c) => {
      const startR = 5, startC = 5;
      if (r >= startR && r < startR + 10 && c >= startC && c < startC + 10) return null;
      return 'void';
    });
    setZone(grid, 'sleep', [[5, 5], [5, 6]]); // Only 2 sleep cells

    const layout = createLayout({
      settings: { crewSize: 4, missionDays: 30, shape: 'rectangle', width: 10, height: 10 },
      grid,
    });
    const issues = checkVolume(layout);
    const sleepIssues = issues.filter(i => i.message.includes('sleep'));
    expect(sleepIssues.length).toBeGreaterThan(0);
    expect(sleepIssues[0].severity).toBe('warning');
  });

  it('uses profile-based medical area', () => {
    // Long mission requires 1 m²/person medical
    const grid = createGrid(20, 20, (r, c) => {
      const startR = 5, startC = 5;
      if (r >= startR && r < startR + 10 && c >= startC && c < startC + 10) return null;
      return 'void';
    });
    setZone(grid, 'sleep', [[5, 5], [5, 6], [5, 7], [5, 8]]);
    setZone(grid, 'exercise', [[6, 5], [6, 6], [6, 7], [6, 8]]);
    setZone(grid, 'food', [[7, 5], [7, 6], [7, 7], [7, 8]]);
    setZone(grid, 'hygiene', [[8, 5], [8, 6]]);
    setZone(grid, 'medical', [[9, 5]]); // Only 1 cell for 4 crew (need 4)
    setZone(grid, 'work', [[10, 5], [10, 6], [10, 7], [10, 8]]);
    setZone(grid, 'exit', [[5, 9], [10, 9]]);

    const layout = createLayout({
      settings: { crewSize: 4, missionDays: 181, shape: 'rectangle', width: 10, height: 10 },
      grid,
    });
    const issues = checkVolume(layout);
    const medicalIssues = issues.filter(i => i.message.includes('medical'));
    expect(medicalIssues.length).toBeGreaterThan(0);
    expect(medicalIssues[0].severity).toBe('warning');
  });

  it('uses profile-based exercise area', () => {
    // Long mission requires 2 m²/person exercise
    const grid = createGrid(20, 20, (r, c) => {
      const startR = 5, startC = 5;
      if (r >= startR && r < startR + 10 && c >= startC && c < startC + 10) return null;
      return 'void';
    });
    setZone(grid, 'sleep', [[5, 5], [5, 6], [5, 7], [5, 8]]);
    setZone(grid, 'exercise', [[6, 5], [6, 6]]); // Only 2 cells for 4 crew (need 8)
    setZone(grid, 'food', [[7, 5], [7, 6], [7, 7], [7, 8]]);
    setZone(grid, 'hygiene', [[8, 5], [8, 6]]);
    setZone(grid, 'medical', [[9, 5], [9, 6], [9, 7], [9, 8]]);
    setZone(grid, 'work', [[10, 5], [10, 6], [10, 7], [10, 8]]);
    setZone(grid, 'exit', [[5, 9], [10, 9]]);

    const layout = createLayout({
      settings: { crewSize: 4, missionDays: 181, shape: 'rectangle', width: 10, height: 10 },
      grid,
    });
    const issues = checkVolume(layout);
    const exerciseIssues = issues.filter(i => i.message.includes('exercise'));
    expect(exerciseIssues.length).toBeGreaterThan(0);
    expect(exerciseIssues[0].severity).toBe('warning');
  });

  it('has deterministic IDs for volume issues', () => {
    const grid = createGrid(20, 20, (r, c) => {
      const startR = 8, startC = 8;
      if (r >= startR && r < startR + 3 && c >= startC && c < startC + 3) return null;
      return 'void';
    });
    const layout = createLayout({
      settings: { crewSize: 10, missionDays: 7, shape: 'rectangle', width: 3, height: 3 },
      grid,
    });
    const issues = checkVolume(layout);
    const volumeIssues = issues.filter(i => i.category === 'volume' && i.severity === 'critical');
    expect(volumeIssues[0].id).toBe('volume:gross:7d:10crew');
  });
});

describe('Noise Checks', () => {
  it('flags noise exceedance with deterministic ID', () => {
    const grid = createGrid(20, 20, (r, c) => {
      const startR = 5, startC = 5;
      if (r >= startR && r < startR + 10 && c >= startC && c < startC + 10) return null;
      return 'void';
    });
    // Sleep zone next to exercise (noise level 3)
    setZone(grid, 'sleep', [[5, 5]]);
    setZone(grid, 'exercise', [[5, 6]]);

    const layout = createLayout({ grid });
    const issues = checkNoise(layout);
    expect(issues.length).toBeGreaterThan(0);
    expect(issues[0].id).toContain('noise:sleep');
    expect(issues[0].message).toContain('Noise exposure');
  });

  it('does not flag non-sensitive zones', () => {
    const grid = createGrid(20, 20, (r, c) => {
      const startR = 5, startC = 5;
      if (r >= startR && r < startR + 10 && c >= startC && c < startC + 10) return null;
      return 'void';
    });
    setZone(grid, 'storage', [[5, 5]]);
    setZone(grid, 'exercise', [[5, 6]]);

    const layout = createLayout({ grid });
    const issues = checkNoise(layout);
    expect(issues.length).toBe(0);
  });

  it('flags buffer violation for long missions', () => {
    const grid = createGrid(20, 20, (r, c) => {
      const startR = 5, startC = 5;
      if (r >= startR && r < startR + 10 && c >= startC && c < startC + 10) return null;
      return 'void';
    });
    // Long mission (200 days): bufferCells = 2
    // Sleep at (5,5), exercise at (5,7) - distance 2, within buffer
    setZone(grid, 'sleep', [[5, 5]]);
    setZone(grid, 'exercise', [[5, 7]]);

    const layout = createLayout({
      settings: { crewSize: 4, missionDays: 200, shape: 'rectangle', width: 10, height: 10 },
      grid,
    });
    const issues = checkNoise(layout);
    const bufferIssues = issues.filter(i => i.message.includes('threshold'));
    expect(bufferIssues.length).toBeGreaterThan(0);
  });

  it('aggregates multiple affected cells into one issue per zone', () => {
    const grid = createGrid(20, 20, (r, c) => {
      const startR = 5, startC = 5;
      if (r >= startR && r < startR + 10 && c >= startC && c < startC + 10) return null;
      return 'void';
    });
    // Multiple sleep cells affected by noise
    setZone(grid, 'sleep', [[5, 5], [5, 6], [6, 5], [6, 6]]);
    setZone(grid, 'exercise', [[5, 8], [6, 8]]);

    const layout = createLayout({ grid });
    const issues = checkNoise(layout);
    const sleepIssues = issues.filter(i => i.id.includes('sleep'));
    expect(sleepIssues.length).toBe(1);
    expect(sleepIssues[0].touchingCount).toBeGreaterThan(1);
  });
});

describe('Egress Checks', () => {
  it('critical when no exit reachable', () => {
    const grid = createGrid(20, 20, (r, c) => {
      const startR = 5, startC = 5;
      if (r >= startR && r < startR + 10 && c >= startC && c < startC + 10) return null;
      return 'void';
    });
    setZone(grid, 'sleep', [[5, 5], [5, 6]]);

    const layout = createLayout({
      settings: { crewSize: 2, missionDays: 30, shape: 'rectangle', width: 10, height: 10 },
      grid,
    });
    const issues = checkEgress(layout);
    const exitIssues = issues.filter(i => i.category === 'egress');
    expect(exitIssues.length).toBeGreaterThan(0);
    expect(exitIssues[0].severity).toBe('critical');
  });

  it('critical when exit count insufficient for crew > 3', () => {
    const grid = createGrid(20, 20, (r, c) => {
      const startR = 5, startC = 5;
      if (r >= startR && r < startR + 10 && c >= startC && c < startC + 10) return null;
      return 'void';
    });
    setZone(grid, 'exit', [[5, 5]]); // Only 1 exit
    setZone(grid, 'sleep', [[7, 7]]);

    const layout = createLayout({
      settings: { crewSize: 4, missionDays: 30, shape: 'rectangle', width: 10, height: 10 },
      grid,
    });
    const issues = checkEgress(layout);
    const exitCountIssues = issues.filter(i => i.message.includes('Insufficient exits'));
    expect(exitCountIssues.length).toBe(1);
    expect(exitCountIssues[0].severity).toBe('critical');
  });

  it('uses multi-source BFS - reports unreachable zones correctly', () => {
    const grid = createGrid(20, 20, (r, c) => {
      const startR = 5, startC = 5;
      if (r >= startR && r < startR + 10 && c >= startC && c < startC + 10) return null;
      return 'void';
    });
    setZone(grid, 'exit', [[5, 5]]);
    setZone(grid, 'sleep', [[7, 7]]);
    setZone(grid, 'storage', [[6, 5], [6, 6], [6, 7]]);

    const layout = createLayout({
      settings: { crewSize: 4, missionDays: 30, shape: 'rectangle', width: 10, height: 10 },
      grid,
    });
    const issues = checkEgress(layout);
    // The storage wall blocks the direct path, but there should be alternative paths
    const unreachableIssues = issues.filter(i => i.message.includes('no path to any exit'));
    expect(unreachableIssues.length).toBe(0);
  });

  it('flags zones beyond max path length with deterministic ID', () => {
    const grid = createGrid(20, 20, (r, c) => {
      const startR = 5, startC = 5;
      if (r >= startR && r < startR + 10 && c >= startC && c < startC + 10) return null;
      return 'void';
    });
    // Short mission (7 days): max path for crew > 3 is 10m
    setZone(grid, 'exit', [[5, 5]]);
    setZone(grid, 'sleep', [[14, 14]]);

    const layout = createLayout({
      settings: { crewSize: 4, missionDays: 7, shape: 'rectangle', width: 10, height: 10 },
      grid,
    });
    const issues = checkEgress(layout);
    const longPathIssues = issues.filter(i => i.message.includes('exceeds max'));
    expect(longPathIssues.length).toBeGreaterThan(0);
    expect(longPathIssues[0].id).toBe('egress:long-path:sleep:10m');
    expect(longPathIssues[0].severity).toBe('warning');
  });

  it('treats storage as obstacle', () => {
    const grid = createGrid(20, 20, (r, c) => {
      const startR = 5, startC = 5;
      if (r >= startR && r < startR + 10 && c >= startC && c < startC + 10) return null;
      return 'void';
    });
    setZone(grid, 'exit', [[5, 5]]);
    setZone(grid, 'sleep', [[7, 5]]);
    setZone(grid, 'storage', [[6, 5]]);

    const layout = createLayout({
      settings: { crewSize: 2, missionDays: 30, shape: 'rectangle', width: 10, height: 10 },
      grid,
    });
    const issues = checkEgress(layout);
    const unreachableIssues = issues.filter(i => i.message.includes('no path to any exit'));
    expect(unreachableIssues.length).toBe(0);
  });
});

describe('Requirements Checks', () => {
  it('flags missing sleep zone', () => {
    const grid = createGrid(20, 20, (r, c) => {
      const startR = 5, startC = 5;
      if (r >= startR && r < startR + 10 && c >= startC && c < startC + 10) return null;
      return 'void';
    });
    setZone(grid, 'food', [[5, 5]]);
    setZone(grid, 'hygiene', [[6, 5]]);
    setZone(grid, 'medical', [[7, 5]]);
    setZone(grid, 'work', [[8, 5]]);
    setZone(grid, 'exit', [[9, 5]]);

    const layout = createLayout({ grid });
    const issues = checkRequirements(layout);
    const missingIssues = issues.filter(i => i.message.includes('sleep'));
    expect(missingIssues.length).toBe(1);
    expect(missingIssues[0].id).toBe('requirements:missing:sleep');
    expect(missingIssues[0].severity).toBe('critical');
  });

  it('flags missing food zone', () => {
    const grid = createGrid(20, 20, (r, c) => {
      const startR = 5, startC = 5;
      if (r >= startR && r < startR + 10 && c >= startC && c < startC + 10) return null;
      return 'void';
    });
    setZone(grid, 'sleep', [[5, 5]]);
    setZone(grid, 'hygiene', [[6, 5]]);
    setZone(grid, 'medical', [[7, 5]]);
    setZone(grid, 'work', [[8, 5]]);
    setZone(grid, 'exit', [[9, 5]]);

    const layout = createLayout({ grid });
    const issues = checkRequirements(layout);
    const missingIssues = issues.filter(i => i.message.includes('food'));
    expect(missingIssues.length).toBe(1);
    expect(missingIssues[0].id).toBe('requirements:missing:food');
  });

  it('requires exercise for missions > 30 days', () => {
    const grid = createGrid(20, 20, (r, c) => {
      const startR = 5, startC = 5;
      if (r >= startR && r < startR + 10 && c >= startC && c < startC + 10) return null;
      return 'void';
    });
    setZone(grid, 'sleep', [[5, 5]]);
    setZone(grid, 'food', [[6, 5]]);
    setZone(grid, 'hygiene', [[7, 5]]);
    setZone(grid, 'medical', [[8, 5]]);
    setZone(grid, 'work', [[9, 5]]);
    setZone(grid, 'exit', [[10, 5]]);

    const layout = createLayout({
      settings: { crewSize: 4, missionDays: 31, shape: 'rectangle', width: 10, height: 10 },
      grid,
    });
    const issues = checkRequirements(layout);
    const exerciseIssues = issues.filter(i => i.message.includes('Exercise'));
    expect(exerciseIssues.length).toBe(1);
    expect(exerciseIssues[0].id).toBe('requirements:exercise:31d');
    expect(exerciseIssues[0].severity).toBe('critical');
  });

  it('does not require exercise for missions <= 30 days', () => {
    const grid = createGrid(20, 20, (r, c) => {
      const startR = 5, startC = 5;
      if (r >= startR && r < startR + 10 && c >= startC && c < startC + 10) return null;
      return 'void';
    });
    setZone(grid, 'sleep', [[5, 5]]);
    setZone(grid, 'food', [[6, 5]]);
    setZone(grid, 'hygiene', [[7, 5]]);
    setZone(grid, 'medical', [[8, 5]]);
    setZone(grid, 'work', [[9, 5]]);
    setZone(grid, 'exit', [[10, 5]]);

    const layout = createLayout({
      settings: { crewSize: 4, missionDays: 30, shape: 'rectangle', width: 10, height: 10 },
      grid,
    });
    const issues = checkRequirements(layout);
    const exerciseIssues = issues.filter(i => i.message.includes('Exercise'));
    expect(exerciseIssues.length).toBe(0);
  });

  it('requires buffer between sleep and noisy zones for long missions', () => {
    const grid = createGrid(20, 20, (r, c) => {
      const startR = 5, startC = 5;
      if (r >= startR && r < startR + 10 && c >= startC && c < startC + 10) return null;
      return 'void';
    });
    setZone(grid, 'sleep', [[5, 5]]);
    setZone(grid, 'exercise', [[5, 7]]); // Distance 2 - within buffer for long mission (buffer=2)
    setZone(grid, 'food', [[6, 5]]);
    setZone(grid, 'hygiene', [[7, 5]]);
    setZone(grid, 'medical', [[8, 5]]);
    setZone(grid, 'work', [[9, 5]]);
    setZone(grid, 'exit', [[10, 5]]);

    const layout = createLayout({
      settings: { crewSize: 4, missionDays: 200, shape: 'rectangle', width: 10, height: 10 },
      grid,
    });
    const issues = checkRequirements(layout);
    const bufferIssues = issues.filter(i => i.id.startsWith('requirements:buffer:'));
    expect(bufferIssues.length).toBeGreaterThan(0);
    expect(bufferIssues[0].severity).toBe('critical');
    expect(bufferIssues[0].message).toContain('2-cell buffer');
  });

  it('requires medical area >= 1 m² per person for long missions', () => {
    const grid = createGrid(20, 20, (r, c) => {
      const startR = 5, startC = 5;
      if (r >= startR && r < startR + 10 && c >= startC && c < startC + 10) return null;
      return 'void';
    });
    setZone(grid, 'sleep', [[5, 5], [5, 6]]);
    setZone(grid, 'exercise', [[5, 7], [5, 8]]);
    setZone(grid, 'food', [[6, 5], [6, 6]]);
    setZone(grid, 'hygiene', [[7, 5]]);
    setZone(grid, 'medical', [[8, 5]]); // Only 1 cell for 4 crew (need 4)
    setZone(grid, 'work', [[9, 5], [9, 6]]);
    setZone(grid, 'exit', [[10, 5]]);

    const layout = createLayout({
      settings: { crewSize: 4, missionDays: 181, shape: 'rectangle', width: 10, height: 10 },
      grid,
    });
    const issues = checkRequirements(layout);
    const medicalIssues = issues.filter(i => i.id === 'requirements:medical:long-mission:4crew');
    expect(medicalIssues.length).toBe(1);
    expect(medicalIssues[0].severity).toBe('critical');
    expect(medicalIssues[0].message).toContain('Medical area must be >= 4 m²');
  });

  it('requires exercise area based on mission profile', () => {
    const grid = createGrid(20, 20, (r, c) => {
      const startR = 5, startC = 5;
      if (r >= startR && r < startR + 10 && c >= startC && c < startC + 10) return null;
      return 'void';
    });
    setZone(grid, 'sleep', [[5, 5], [5, 6], [5, 7], [5, 8]]);
    setZone(grid, 'exercise', [[5, 9], [5, 10]]); // Only 2 cells for 4 crew (need 8 for long mission)
    setZone(grid, 'food', [[6, 5], [6, 6]]);
    setZone(grid, 'hygiene', [[7, 5]]);
    setZone(grid, 'medical', [[8, 5], [8, 6], [8, 7], [8, 8]]);
    setZone(grid, 'work', [[9, 5], [9, 6]]);
    setZone(grid, 'exit', [[10, 5]]);

    const layout = createLayout({
      settings: { crewSize: 4, missionDays: 200, shape: 'rectangle', width: 10, height: 10 },
      grid,
    });
    const issues = checkRequirements(layout);
    const exerciseAreaIssues = issues.filter(i => i.id.startsWith('requirements:exercise:long-mission:'));
    expect(exerciseAreaIssues.length).toBe(1);
    expect(exerciseAreaIssues[0].severity).toBe('critical');
    expect(exerciseAreaIssues[0].message).toContain('Exercise area must be');
  });

  it('does not require buffer for medium missions', () => {
    const grid = createGrid(20, 20, (r, c) => {
      const startR = 5, startC = 5;
      if (r >= startR && r < startR + 10 && c >= startC && c < startC + 10) return null;
      return 'void';
    });
    setZone(grid, 'sleep', [[5, 5]]);
    setZone(grid, 'exercise', [[5, 6]]); // Directly adjacent - no buffer
    setZone(grid, 'food', [[6, 5]]);
    setZone(grid, 'hygiene', [[7, 5]]);
    setZone(grid, 'medical', [[8, 5]]);
    setZone(grid, 'work', [[9, 5]]);
    setZone(grid, 'exit', [[10, 5]]);

    const layout = createLayout({
      settings: { crewSize: 4, missionDays: 90, shape: 'rectangle', width: 10, height: 10 },
      grid,
    });
    const issues = checkRequirements(layout);
    const bufferIssues = issues.filter(i => i.id.startsWith('requirements:buffer:'));
    expect(bufferIssues.length).toBe(0);
  });
});

describe('Full Analyze', () => {
  it('returns all issue types for a problematic layout', () => {
    const grid = createGrid(20, 20, (r, c) => {
      const startR = 5, startC = 5;
      if (r >= startR && r < startR + 10 && c >= startC && c < startC + 10) return null;
      return 'void';
    });
    setZone(grid, 'sleep', [[5, 5]]);
    setZone(grid, 'exercise', [[5, 6]]);

    const layout = createLayout({
      settings: { crewSize: 4, missionDays: 31, shape: 'rectangle', width: 10, height: 10 },
      grid,
    });
    const issues = analyze(layout);

    expect(issues.length).toBeGreaterThan(0);
    const categories = new Set(issues.map(i => i.category));
    expect(categories.has('requirements')).toBe(true);
    expect(categories.has('egress')).toBe(true);
    expect(categories.has('noise')).toBe(true);
  });

  it('returns empty array for a valid layout', () => {
    const grid = createGrid(20, 20, (r, c) => {
      const startR = 5, startC = 5;
      if (r >= startR && r < startR + 10 && c >= startC && c < startC + 10) return null;
      return 'void';
    });
    setZone(grid, 'sleep', [[5, 5], [5, 6], [5, 7], [5, 8]]);
    setZone(grid, 'food', [[6, 5], [6, 6], [6, 7], [6, 8]]);
    setZone(grid, 'hygiene', [[7, 5], [7, 6]]);
    setZone(grid, 'medical', [[8, 5], [8, 6], [8, 7], [8, 8]]);
    setZone(grid, 'work', [[9, 5], [9, 6], [9, 7], [9, 8]]);
    setZone(grid, 'exercise', [[10, 5], [10, 6], [10, 7], [10, 8]]);
    setZone(grid, 'exit', [[5, 9], [10, 9]]);

    const layout = createLayout({
      settings: { crewSize: 4, missionDays: 30, shape: 'rectangle', width: 10, height: 10 },
      grid,
    });
    const issues = analyze(layout);
    const criticalIssues = issues.filter(i => i.severity === 'critical');
    expect(criticalIssues.length).toBe(0);
  });

  it('sorts issues by severity: critical > warning > info', () => {
    const grid = createGrid(20, 20, (r, c) => {
      const startR = 5, startC = 5;
      if (r >= startR && r < startR + 10 && c >= startC && c < startC + 10) return null;
      return 'void';
    });
    setZone(grid, 'sleep', [[5, 5]]);
    setZone(grid, 'exercise', [[5, 6]]);

    const layout = createLayout({
      settings: { crewSize: 4, missionDays: 30, shape: 'rectangle', width: 10, height: 10 },
      grid,
    });
    const issues = analyze(layout);
    const severities = issues.map(i => i.severity);
    const criticalIndex = severities.indexOf('critical');
    const warningIndex = severities.indexOf('warning');
    if (criticalIndex !== -1 && warningIndex !== -1) {
      expect(criticalIndex).toBeLessThan(warningIndex);
    }
  });

  it('has deterministic IDs across runs', () => {
    const grid = createGrid(20, 20, (r, c) => {
      const startR = 5, startC = 5;
      if (r >= startR && r < startR + 10 && c >= startC && c < startC + 10) return null;
      return 'void';
    });
    setZone(grid, 'sleep', [[5, 5]]);
    setZone(grid, 'exercise', [[5, 6]]);

    const layout = createLayout({
      settings: { crewSize: 4, missionDays: 30, shape: 'rectangle', width: 10, height: 10 },
      grid,
    });
    const issues1 = analyze(layout);
    const issues2 = analyze(layout);

    expect(issues1.map(i => i.id)).toEqual(issues2.map(i => i.id));
  });
});

describe('Storage as obstacle in egress', () => {
  it('flags unreachable when storage completely blocks', () => {
    const grid = createGrid(20, 20, (r, c) => {
      const startR = 5, startC = 5;
      if (r >= startR && r < startR + 10 && c >= startC && c < startC + 10) return null;
      return 'void';
    });
    setZone(grid, 'exit', [[5, 5]]);
    setZone(grid, 'sleep', [[9, 5]]);
    for (let r = 6; r <= 8; r++) {
      for (let c = 5; c <= 14; c++) {
        grid[r][c] = 'storage';
      }
    }

    const layout = createLayout({
      settings: { crewSize: 2, missionDays: 30, shape: 'rectangle', width: 10, height: 10 },
      grid,
    });
    const issues = checkEgress(layout);
    const unreachableIssues = issues.filter(i => i.message.includes('no path to any exit'));
    expect(unreachableIssues.length).toBe(1);
    expect(unreachableIssues[0].id).toBe('egress:unreachable:sleep');
    expect(unreachableIssues[0].severity).toBe('critical');
  });
});

describe('Noise: zones do not count their own noise', () => {
  function baseGrid(): (ZoneType | null | 'void')[][] {
    return createGrid(20, 20, (r, c) => {
      const startR = 5, startC = 5;
      if (r >= startR && r < startR + 10 && c >= startC && c < startC + 10) return null;
      return 'void';
    });
  }

  function noNoiseIssues(layout: Layout): void {
    const issues = analyze(layout);
    const noiseIssues = issues.filter(i => i.category === 'noise');
    expect(noiseIssues.length).toBe(0);
  }

  function hasNoiseIssue(layout: Layout, zone: ZoneType): void {
    const issues = analyze(layout);
    const noiseIssues = issues.filter(i => i.category === 'noise' && i.message.includes(zone));
    expect(noiseIssues.length).toBeGreaterThan(0);
  }

  it('(a) medical block alone has no noise issue', () => {
    const grid = baseGrid();
    setZone(grid, 'medical', [[7, 7], [7, 8], [8, 7], [8, 8]]);
    setZone(grid, 'exit', [[5, 5]]);
    noNoiseIssues(createLayout({ grid }));
  });

  it('(b) work block alone has no noise issue', () => {
    const grid = baseGrid();
    setZone(grid, 'work', [[7, 7], [7, 8], [8, 7], [8, 8]]);
    setZone(grid, 'exit', [[5, 5]]);
    noNoiseIssues(createLayout({ grid }));
  });

  it('(c) food block alone has no noise issue', () => {
    const grid = baseGrid();
    setZone(grid, 'food', [[7, 7], [7, 8], [8, 7], [8, 8]]);
    setZone(grid, 'exit', [[5, 5]]);
    noNoiseIssues(createLayout({ grid }));
  });

  it('(d) exercise adjacent to medical still flags medical', () => {
    const grid = baseGrid();
    setZone(grid, 'medical', [[7, 7]]);
    setZone(grid, 'exercise', [[7, 8]]); // directly adjacent
    setZone(grid, 'exit', [[5, 5]]);
    hasNoiseIssue(createLayout({ grid }), 'medical');
  });

  it('(e) work adjacent to sleep still flags sleep', () => {
    const grid = baseGrid();
    setZone(grid, 'sleep', [[7, 7]]);
    setZone(grid, 'work', [[7, 8]]); // directly adjacent
    setZone(grid, 'exit', [[5, 5]]);
    hasNoiseIssue(createLayout({ grid }), 'sleep');
  });
});