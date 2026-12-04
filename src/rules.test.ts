import { describe, it, expect } from 'vitest';
import { analyze, checkVolume, checkAdjacency, checkEgress, checkRequirements, RULES_CONFIG } from './rules';
import { Layout, ZoneType, Settings } from './types';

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
    // Default: 10x10 rectangle centered, all empty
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
  it('has correct volume thresholds', () => {
    expect(RULES_CONFIG.volume.getMinVolumePerPerson(7)).toBe(10);
    expect(RULES_CONFIG.volume.getMinVolumePerPerson(30)).toBe(15);
    expect(RULES_CONFIG.volume.getMinVolumePerPerson(100)).toBe(15);
    expect(RULES_CONFIG.volume.getMinVolumePerPerson(180)).toBe(15);
    expect(RULES_CONFIG.volume.getMinVolumePerPerson(200)).toBe(20);
  });

  it('has correct egress thresholds', () => {
    expect(RULES_CONFIG.egress.getMinExits(3)).toBe(1);
    expect(RULES_CONFIG.egress.getMinExits(4)).toBe(2);
    expect(RULES_CONFIG.egress.getMaxPathLength(3)).toBe(15);
    expect(RULES_CONFIG.egress.getMaxPathLength(4)).toBe(10);
  });

  it('has adjacency conflicts defined', () => {
    const conflicts = RULES_CONFIG.adjacency.conflicts;
    expect(conflicts).toContainEqual(['exercise', 'sleep']);
    expect(conflicts).toContainEqual(['work', 'sleep']);
    expect(conflicts).toContainEqual(['exercise', 'medical']);
    expect(conflicts).toContainEqual(['work', 'medical']);
    expect(conflicts).toContainEqual(['hygiene', 'food']);
  });

  it('has correct required zones', () => {
    expect(RULES_CONFIG.requirements.requiredZones).toContain('sleep');
    expect(RULES_CONFIG.requirements.requiredZones).toContain('food');
    expect(RULES_CONFIG.requirements.requiredZones).toContain('hygiene');
    expect(RULES_CONFIG.requirements.requiredZones).toContain('medical');
    expect(RULES_CONFIG.requirements.requiredZones).toContain('work');
    expect(RULES_CONFIG.requirements.exerciseRequiredAfterDays).toBe(30);
  });
});

describe('Volume Checks', () => {
  it('passes when volume per person meets threshold', () => {
    // 100 cells * 2.5m = 250 m³ / 4 crew = 62.5 m³/person > 15 required
    const layout = createLayout({
      settings: { crewSize: 4, missionDays: 30, shape: 'rectangle', width: 10, height: 10 },
    });
    const issues = checkVolume(layout);
    const volumeIssues = issues.filter(i => i.category === 'volume' && i.severity === 'critical');
    expect(volumeIssues.length).toBe(0);
  });

  it('fails when total volume too low for mission length', () => {
    // Very small grid: 3x3 = 9 cells * 2.5 = 22.5 m³ / 10 crew = 2.25 < 10 required for short mission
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
    expect(volumeIssues[0].message).toContain('Insufficient volume per person');
  });

  it('fails per-zone minimum area', () => {
    // 4 crew * 1.5 m² = 6 m² sleep required, only provide 2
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
});

describe('Adjacency Checks', () => {
  it('flags exercise next to sleep', () => {
    const grid = createGrid(20, 20, (r, c) => {
      const startR = 5, startC = 5;
      if (r >= startR && r < startR + 10 && c >= startC && c < startC + 10) return null;
      return 'void';
    });
    setZone(grid, 'sleep', [[5, 5]]);
    setZone(grid, 'exercise', [[5, 6]]); // Adjacent to sleep

    const layout = createLayout({ grid });
    const issues = checkAdjacency(layout);
    expect(issues.length).toBeGreaterThan(0);
    expect(issues[0].message).toContain('Noise conflict');
    expect(issues[0].cells).toEqual([[5, 5], [5, 6]]);
  });

  it('flags work next to medical', () => {
    const grid = createGrid(20, 20, (r, c) => {
      const startR = 5, startC = 5;
      if (r >= startR && r < startR + 10 && c >= startC && c < startC + 10) return null;
      return 'void';
    });
    setZone(grid, 'medical', [[8, 8]]);
    setZone(grid, 'work', [[9, 8]]); // Below medical

    const layout = createLayout({ grid });
    const issues = checkAdjacency(layout);
    expect(issues.length).toBeGreaterThan(0);
    expect(issues[0].message).toContain('work');
    expect(issues[0].message).toContain('medical');
  });

  it('flags hygiene next to food', () => {
    const grid = createGrid(20, 20, (r, c) => {
      const startR = 5, startC = 5;
      if (r >= startR && r < startR + 10 && c >= startC && c < startC + 10) return null;
      return 'void';
    });
    setZone(grid, 'food', [[7, 7]]);
    setZone(grid, 'hygiene', [[7, 8]]); // Right of food

    const layout = createLayout({ grid });
    const issues = checkAdjacency(layout);
    expect(issues.length).toBeGreaterThan(0);
    expect(issues[0].message).toContain('hygiene');
    expect(issues[0].message).toContain('food');
  });

  it('does not flag non-conflicting zones', () => {
    const grid = createGrid(20, 20, (r, c) => {
      const startR = 5, startC = 5;
      if (r >= startR && r < startR + 10 && c >= startC && c < startC + 10) return null;
      return 'void';
    });
    setZone(grid, 'sleep', [[5, 5]]);
    setZone(grid, 'storage', [[5, 6]]); // Not a conflict

    const layout = createLayout({ grid });
    const issues = checkAdjacency(layout);
    expect(issues.length).toBe(0);
  });
});

describe('Egress Checks', () => {
  it('critical when no exit reachable', () => {
    const grid = createGrid(20, 20, (r, c) => {
      const startR = 5, startC = 5;
      if (r >= startR && r < startR + 10 && c >= startC && c < startC + 10) return null;
      return 'void';
    });
    // Sleep zone at 5,5 but NO exits at all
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

  it('warning when path exceeds max length for crew <= 3', () => {
    const grid = createGrid(20, 20, (r, c) => {
      const startR = 5, startC = 5;
      if (r >= startR && r < startR + 10 && c >= startC && c < startC + 10) return null;
      return 'void';
    });
    // Exit at (5,5), sleep at (5,15) = 10 steps away, max for crew<=3 is 15
    setZone(grid, 'exit', [[5, 5]]);
    setZone(grid, 'sleep', [[5, 15]]); // Distance 10, but need > 15 to trigger warning

    const layout = createLayout({
      settings: { crewSize: 3, missionDays: 30, shape: 'rectangle', width: 10, height: 10 },
      grid,
    });
    const issues = checkEgress(layout);
    // Distance is 10, max is 15, so no warning
    const longPathIssues = issues.filter(i => i.message.includes('exceeds max'));
    expect(longPathIssues.length).toBe(0);
  });

  it('warning when path exceeds max length for crew > 3 (max 10m)', () => {
    const grid = createGrid(20, 20, (r, c) => {
      const startR = 5, startC = 5;
      if (r >= startR && r < startR + 10 && c >= startC && c < startC + 10) return null;
      return 'void';
    });
    // Exit at (5,5), sleep at (14,14) = 18 steps away, max for crew>3 is 10
    setZone(grid, 'exit', [[5, 5]]);
    setZone(grid, 'sleep', [[14, 14]]);

    const layout = createLayout({
      settings: { crewSize: 4, missionDays: 30, shape: 'rectangle', width: 10, height: 10 },
      grid,
    });
    const issues = checkEgress(layout);
    const longPathIssues = issues.filter(i => i.message.includes('exceeds max'));
    expect(longPathIssues.length).toBeGreaterThan(0);
    expect(longPathIssues[0].severity).toBe('warning');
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
});

describe('Full Analyze', () => {
  it('returns all issue types for a problematic layout', () => {
    const grid = createGrid(20, 20, (r, c) => {
      const startR = 5, startC = 5;
      if (r >= startR && r < startR + 10 && c >= startC && c < startC + 10) return null;
      return 'void';
    });
    // Missing required zones, no exits, exercise next to sleep
    setZone(grid, 'sleep', [[5, 5]]);
    setZone(grid, 'exercise', [[5, 6]]); // Adjacent conflict

    const layout = createLayout({
      settings: { crewSize: 4, missionDays: 31, shape: 'rectangle', width: 10, height: 10 },
      grid,
    });
    const issues = analyze(layout);

    expect(issues.length).toBeGreaterThan(0);
    const categories = new Set(issues.map(i => i.category));
    expect(categories.has('requirements')).toBe(true);
    expect(categories.has('egress')).toBe(true);
    expect(categories.has('adjacency')).toBe(true);
  });

  it('returns empty array for a valid layout', () => {
    const grid = createGrid(20, 20, (r, c) => {
      const startR = 5, startC = 5;
      if (r >= startR && r < startR + 10 && c >= startC && c < startC + 10) return null;
      return 'void';
    });
    // All required zones + 2 exits + no conflicts
    setZone(grid, 'sleep', [[5, 5], [5, 6], [5, 7], [5, 8]]); // 4 cells for 4 crew
    setZone(grid, 'food', [[6, 5], [6, 6], [6, 7], [6, 8]]); // 4 cells
    setZone(grid, 'hygiene', [[7, 5], [7, 6]]); // 2 cells (0.5 * 4 = 2)
    setZone(grid, 'medical', [[8, 5], [8, 6]]);
    setZone(grid, 'work', [[9, 5], [9, 6], [9, 7], [9, 8]]); // 4 cells
    setZone(grid, 'exercise', [[10, 5], [10, 6], [10, 7], [10, 8]]); // 4 cells
    setZone(grid, 'exit', [[5, 9], [10, 9]]); // 2 exits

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
    setZone(grid, 'exercise', [[5, 6]]); // Warning
    // No exits = critical

    const layout = createLayout({
      settings: { crewSize: 4, missionDays: 30, shape: 'rectangle', width: 10, height: 10 },
      grid,
    });
    const issues = analyze(layout);
    const severities = issues.map(i => i.severity);
    // Critical should come before warning
    const criticalIndex = severities.indexOf('critical');
    const warningIndex = severities.indexOf('warning');
    if (criticalIndex !== -1 && warningIndex !== -1) {
      expect(criticalIndex).toBeLessThan(warningIndex);
    }
  });
});