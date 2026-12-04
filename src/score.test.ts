import { describe, it, expect } from 'vitest';
import { computeScore, generateSuggestions, getScoreColor, getSeverityColor } from './score';
import { Issue } from './rules';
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

function createIssue(overrides: Partial<Issue> = {}): Issue {
  return {
    id: 'test-issue',
    severity: 'warning',
    category: 'volume',
    message: 'Test issue',
    cells: [],
    ...overrides,
  };
}

// ============================================================================
// Tests
// ============================================================================

describe('computeScore', () => {
  it('perfect layout = 100 total', () => {
    const layout = createLayout();
    const issues: Issue[] = [];
    const result = computeScore(issues, layout);
    expect(result.total).toBe(100);
    expect(result.breakdown.volume).toBe(100);
    expect(result.breakdown.adjacency).toBe(100);
    expect(result.breakdown.exits).toBe(100);
    expect(result.breakdown.completeness).toBe(100);
  });

  it('critical penalties reduce category by 25', () => {
    const layout = createLayout();
    const issues: Issue[] = [
      createIssue({ severity: 'critical', category: 'volume', id: '1' }),
    ];
    const result = computeScore(issues, layout);
    expect(result.breakdown.volume).toBe(75);
  });

  it('warning penalties reduce category by 10', () => {
    const layout = createLayout();
    const issues: Issue[] = [
      createIssue({ severity: 'warning', category: 'adjacency', id: '1' }),
    ];
    const result = computeScore(issues, layout);
    expect(result.breakdown.adjacency).toBe(90);
  });

  it('info penalties reduce category by 3', () => {
    const layout = createLayout();
    const issues: Issue[] = [
      createIssue({ severity: 'info', category: 'egress', id: '1' }),
    ];
    const result = computeScore(issues, layout);
    expect(result.breakdown.exits).toBe(97);
  });

  it('multiple issues in same category stack penalties', () => {
    const layout = createLayout();
    const issues: Issue[] = [
      createIssue({ severity: 'critical', category: 'volume', id: '1' }),
      createIssue({ severity: 'warning', category: 'volume', id: '2' }),
    ];
    const result = computeScore(issues, layout);
    expect(result.breakdown.volume).toBe(65); // 100 - 25 - 10
  });

  it('category score floors at 0', () => {
    const layout = createLayout();
    const issues: Issue[] = [
      createIssue({ severity: 'critical', category: 'volume', id: '1' }),
      createIssue({ severity: 'critical', category: 'volume', id: '2' }),
      createIssue({ severity: 'critical', category: 'volume', id: '3' }),
      createIssue({ severity: 'critical', category: 'volume', id: '4' }),
      createIssue({ severity: 'critical', category: 'volume', id: '5' }),
    ];
    const result = computeScore(issues, layout);
    expect(result.breakdown.volume).toBe(0);
  });

  it('weights combine correctly', () => {
    const layout = createLayout();
    // Volume 75, others 100
    // 75*0.30 + 100*0.30 + 100*0.25 + 100*0.15 = 22.5 + 30 + 25 + 15 = 92.5 -> 93
    const issues: Issue[] = [
      createIssue({ severity: 'critical', category: 'volume', id: '1' }),
    ];
    const result = computeScore(issues, layout);
    expect(result.total).toBe(93);
  });

  it('total score floors at 0', () => {
    const layout = createLayout();
    const issues: Issue[] = [
      createIssue({ severity: 'critical', category: 'volume', id: '1' }),
      createIssue({ severity: 'critical', category: 'volume', id: '2' }),
      createIssue({ severity: 'critical', category: 'volume', id: '3' }),
      createIssue({ severity: 'critical', category: 'volume', id: '4' }),
      createIssue({ severity: 'critical', category: 'adjacency', id: '5' }),
      createIssue({ severity: 'critical', category: 'adjacency', id: '6' }),
      createIssue({ severity: 'critical', category: 'adjacency', id: '7' }),
      createIssue({ severity: 'critical', category: 'adjacency', id: '8' }),
      createIssue({ severity: 'critical', category: 'egress', id: '9' }),
      createIssue({ severity: 'critical', category: 'egress', id: '10' }),
      createIssue({ severity: 'critical', category: 'egress', id: '11' }),
      createIssue({ severity: 'critical', category: 'egress', id: '12' }),
      createIssue({ severity: 'critical', category: 'requirements', id: '13' }),
      createIssue({ severity: 'critical', category: 'requirements', id: '14' }),
      createIssue({ severity: 'critical', category: 'requirements', id: '15' }),
      createIssue({ severity: 'critical', category: 'requirements', id: '16' }),
    ];
    const result = computeScore(issues, layout);
    expect(result.total).toBe(0);
  });
});

describe('generateSuggestions', () => {
  it('volume total issue → volume increase suggestion', () => {
    const grid = createGrid(20, 20, (r, c) => {
      const startR = 8, startC = 8;
      if (r >= startR && r < startR + 3 && c >= startC && c < startC + 3) return null;
      return 'void';
    });
    const layout = createLayout({
      settings: { crewSize: 10, missionDays: 7, shape: 'rectangle', width: 3, height: 3 },
      grid,
    });
    const issues: Issue[] = [
      createIssue({
        id: 'vol-1',
        severity: 'critical',
        category: 'volume',
        message: 'Insufficient volume per person: 2.2 m³/person (minimum 10 m³ for 7-day mission)',
      }),
    ];
    const suggestions = generateSuggestions(issues, layout);
    expect(suggestions.length).toBe(1);
    expect(suggestions[0].text).toContain('Increase habitat volume');
    expect(suggestions[0].text).toContain('m³');
    expect(suggestions[0].priority).toBe('critical');
  });

  it('volume zone shortfall → add area suggestion', () => {
    const grid = createGrid(20, 20, (r, c) => {
      const startR = 5, startC = 5;
      if (r >= startR && r < startR + 10 && c >= startC && c < startC + 10) return null;
      return 'void';
    });
    // Only 2 sleep cells for 4 crew (need 6)
    setZone(grid, 'sleep', [[5, 5], [5, 6]]);

    const layout = createLayout({ grid });
    const issues: Issue[] = [
      createIssue({
        id: 'vol-2',
        severity: 'warning',
        category: 'volume',
        message: 'Insufficient sleep area: 2 m² (minimum 6 m² for 4 crew)',
      }),
    ];
    const suggestions = generateSuggestions(issues, layout);
    expect(suggestions.length).toBe(1);
    expect(suggestions[0].text).toContain('Add ~4 m² to Sleep Quarters');
    expect(suggestions[0].priority).toBe('warning');
  });

  it('adjacency conflict → move suggestion', () => {
    const grid = createGrid(20, 20, (r, c) => {
      const startR = 5, startC = 5;
      if (r >= startR && r < startR + 10 && c >= startC && c < startC + 10) return null;
      return 'void';
    });
    setZone(grid, 'sleep', [[5, 5]]);
    setZone(grid, 'exercise', [[5, 6]]);

    const layout = createLayout({ grid });
    const issues: Issue[] = [
      createIssue({
        id: 'adj-1',
        severity: 'warning',
        category: 'adjacency',
        message: 'Noise conflict: exercise adjacent to sleep',
        cells: [[5, 5], [5, 6]],
      }),
    ];
    const suggestions = generateSuggestions(issues, layout);
    expect(suggestions.length).toBe(1);
    expect(suggestions[0].text).toContain('Move Exercise at least 2 cells away from Sleep Quarters');
    expect(suggestions[0].priority).toBe('warning');
  });

  it('egress unreachable → connect suggestion', () => {
    const grid = createGrid(20, 20, (r, c) => {
      const startR = 5, startC = 5;
      if (r >= startR && r < startR + 10 && c >= startC && c < startC + 10) return null;
      return 'void';
    });
    setZone(grid, 'sleep', [[5, 5], [5, 6]]);
    // No exits

    const layout = createLayout({ grid });
    const issues: Issue[] = [
      createIssue({
        id: 'egr-1',
        severity: 'critical',
        category: 'egress',
        message: 'Zone "sleep" has no path to any exit',
        cells: [[5, 5], [5, 6]],
      }),
    ];
    const suggestions = generateSuggestions(issues, layout);
    expect(suggestions.length).toBe(1);
    expect(suggestions[0].text).toContain('Connect Sleep Quarters to an exit via corridor');
    expect(suggestions[0].priority).toBe('critical');
  });

  it('egress long path → shorten path suggestion', () => {
    const grid = createGrid(20, 20, (r, c) => {
      const startR = 5, startC = 5;
      if (r >= startR && r < startR + 10 && c >= startC && c < startC + 10) return null;
      return 'void';
    });
    setZone(grid, 'exit', [[5, 5]]);
    setZone(grid, 'sleep', [[14, 14]]);

    const layout = createLayout({
      settings: { crewSize: 4, missionDays: 30, shape: 'rectangle', width: 10, height: 10 },
      grid,
    });
    const issues: Issue[] = [
      createIssue({
        id: 'egr-2',
        severity: 'warning',
        category: 'egress',
        message: 'Zone "sleep" exceeds max egress distance (10m)',
        cells: [[14, 14]],
      }),
    ];
    const suggestions = generateSuggestions(issues, layout);
    expect(suggestions.length).toBe(1);
    expect(suggestions[0].text).toContain('Shorten path from Sleep Quarters to exit (max 10m)');
    expect(suggestions[0].priority).toBe('warning');
  });

  it('egress insufficient exits → add exits suggestion', () => {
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
    const issues: Issue[] = [
      createIssue({
        id: 'egr-3',
        severity: 'critical',
        category: 'egress',
        message: 'Insufficient exits: 1 (minimum 2 for crew of 4)',
        cells: [[5, 5]],
      }),
    ];
    const suggestions = generateSuggestions(issues, layout);
    expect(suggestions.length).toBe(1);
    expect(suggestions[0].text).toContain('Add 1 more exit');
    expect(suggestions[0].text).toContain('opposite side');
    expect(suggestions[0].priority).toBe('critical');
  });

  it('requirements missing zone → add zone suggestion', () => {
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
    const issues: Issue[] = [
      createIssue({
        id: 'req-1',
        severity: 'critical',
        category: 'requirements',
        message: 'Missing required zone: sleep',
      }),
    ];
    const suggestions = generateSuggestions(issues, layout);
    expect(suggestions.length).toBe(1);
    expect(suggestions[0].text).toContain('Add required Sleep Quarters zone');
    expect(suggestions[0].priority).toBe('critical');
  });

  it('requirements exercise for long mission → add exercise suggestion', () => {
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
    const issues: Issue[] = [
      createIssue({
        id: 'req-2',
        severity: 'critical',
        category: 'requirements',
        message: 'Exercise zone required for missions > 30 days',
      }),
    ];
    const suggestions = generateSuggestions(issues, layout);
    expect(suggestions.length).toBe(1);
    expect(suggestions[0].text).toContain('Add exercise zone for missions longer than 30 days');
    expect(suggestions[0].priority).toBe('critical');
  });
});

describe('getScoreColor', () => {
  it('green for >= 80', () => {
    expect(getScoreColor(80).text).toBe('#2ecc71');
    expect(getScoreColor(100).label).toBe('Good');
  });
  it('amber for 50-79', () => {
    expect(getScoreColor(50).text).toBe('#f39c12');
    expect(getScoreColor(79).label).toBe('Fair');
  });
  it('red for < 50', () => {
    expect(getScoreColor(49).text).toBe('#e74c3c');
    expect(getScoreColor(0).label).toBe('Poor');
  });
});

describe('getSeverityColor', () => {
  it('critical → red', () => {
    const c = getSeverityColor('critical');
    expect(c.text).toBe('#e74c3c');
    expect(c.icon).toBe('🔴');
  });
  it('warning → amber', () => {
    const c = getSeverityColor('warning');
    expect(c.text).toBe('#f39c12');
    expect(c.icon).toBe('🟡');
  });
  it('info → blue', () => {
    const c = getSeverityColor('info');
    expect(c.text).toBe('#3498db');
    expect(c.icon).toBe('🔵');
  });
});

// Helper for tests
function setZone(grid: (ZoneType | null | 'void')[][], zone: ZoneType, cells: [number, number][]) {
  for (const [r, c] of cells) {
    if (r >= 0 && r < grid.length && c >= 0 && c < grid[0].length) {
      grid[r][c] = zone;
    }
  }
}