import { describe, it, expect } from 'vitest';
import { computeScore, generateSuggestions, getScoreColor, getSeverityColor, computeResilienceScore, getResilienceColor } from './score';
import type { Issue } from './rules';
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

function createIssue(overrides: Partial<Issue> = {}): Issue {
  return {
    id: 'test-issue',
    severity: 'warning',
    category: 'volume',
    message: 'Test issue',
    cells: [],
    rule: 'test:rule',
    basis: 'Configurable assumption',
    ...overrides,
  };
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

describe('computeScore', () => {
  it('perfect layout = 100 total', () => {
    const issues: Issue[] = [];
    const result = computeScore(issues);
    expect(result.total).toBe(100);
    expect(result.breakdown.volume).toBe(100);
    expect(result.breakdown.noise).toBe(100);
    expect(result.breakdown.exits).toBe(100);
    expect(result.breakdown.completeness).toBe(100);
  });

  it('critical penalties reduce category by 25', () => {
    const issues: Issue[] = [
      createIssue({ severity: 'critical', category: 'volume', id: 'vol-1' }),
    ];
    const result = computeScore(issues);
    expect(result.breakdown.volume).toBe(75);
  });

  it('warning penalties reduce category by 10', () => {
    const issues: Issue[] = [
      createIssue({ severity: 'warning', category: 'noise', id: 'noise-1' }),
    ];
    const result = computeScore(issues);
    expect(result.breakdown.noise).toBe(90);
  });

  it('info penalties reduce category by 3', () => {
    const issues: Issue[] = [
      createIssue({ severity: 'info', category: 'egress', id: 'egr-1' }),
    ];
    const result = computeScore(issues);
    expect(result.breakdown.exits).toBe(97);
  });

  it('noise penalties scale with touchingCount', () => {
    const issues: Issue[] = [
      createIssue({ 
        severity: 'warning', 
        category: 'noise', 
        id: 'noise:sleep:exercise',
        touchingCount: 1 
      }),
    ];
    const result = computeScore(issues);
    // 1 touching pair = base penalty 10
    expect(result.breakdown.noise).toBe(90);
  });

  it('noise penalties scale with touchingCount > 1', () => {
    const issues: Issue[] = [
      createIssue({ 
        severity: 'warning', 
        category: 'noise', 
        id: 'noise:sleep:exercise',
        touchingCount: 3 
      }),
    ];
    const result = computeScore(issues);
    // 3 touching pairs = base 10 + 5 = 15
    expect(result.breakdown.noise).toBe(85);
  });

  it('noise penalties cap at maxPenalty', () => {
    const issues: Issue[] = [
      createIssue({ 
        severity: 'warning', 
        category: 'noise', 
        id: 'noise:sleep:exercise',
        touchingCount: 10 // Would be 10 + 4*5 = 30, capped at 20
      }),
    ];
    const result = computeScore(issues);
    // 10 touching pairs = base 10 + 4*5 = 30, capped at 20
    expect(result.breakdown.noise).toBe(80);
  });

  it('multiple issues in same category stack penalties', () => {
    const issues: Issue[] = [
      createIssue({ severity: 'critical', category: 'volume', id: 'vol-1' }),
      createIssue({ severity: 'warning', category: 'volume', id: 'vol-2' }),
    ];
    const result = computeScore(issues);
    expect(result.breakdown.volume).toBe(65); // 100 - 25 - 10
  });

  it('category score floors at 0', () => {
    const issues: Issue[] = [
      createIssue({ severity: 'critical', category: 'volume', id: 'vol-1' }),
      createIssue({ severity: 'critical', category: 'volume', id: 'vol-2' }),
      createIssue({ severity: 'critical', category: 'volume', id: 'vol-3' }),
      createIssue({ severity: 'critical', category: 'volume', id: 'vol-4' }),
      createIssue({ severity: 'critical', category: 'volume', id: 'vol-5' }),
    ];
    const result = computeScore(issues);
    expect(result.breakdown.volume).toBe(0);
  });

  it('weights combine correctly', () => {
    // Volume 75, others 100
    // 75*0.25 + 100*0.25 + 100*0.30 + 100*0.20 = 18.75 + 25 + 30 + 20 = 93.75 -> 94
    const issues: Issue[] = [
      createIssue({ severity: 'critical', category: 'volume', id: 'vol-1' }),
    ];
    const result = computeScore(issues);
    expect(result.total).toBe(94);
  });

  it('total score floors at 0', () => {
    // 16 critical issues across all categories = 0 each
    const issues: Issue[] = [
      ...Array.from({ length: 4 }, (_, i) => createIssue({ severity: 'critical', category: 'volume', id: `v${i}` })),
      ...Array.from({ length: 4 }, (_, i) => createIssue({ severity: 'critical', category: 'noise', id: `n${i}` })),
      ...Array.from({ length: 4 }, (_, i) => createIssue({ severity: 'critical', category: 'egress', id: `e${i}` })),
      ...Array.from({ length: 4 }, (_, i) => createIssue({ severity: 'critical', category: 'requirements', id: `r${i}` })),
    ];
    const result = computeScore(issues);
    expect(result.total).toBe(0);
  });

  it('scenario issues do not affect base score', () => {
    const issues: Issue[] = [
      createIssue({ severity: 'critical', category: 'scenario', id: 'scen-1', scenarioType: 'exit-blocked' }),
      createIssue({ severity: 'warning', category: 'scenario', id: 'scen-2', scenarioType: 'fire' }),
    ];
    const result = computeScore(issues);
    // Scenario issues are ignored in base score
    expect(result.total).toBe(100);
    expect(result.breakdown.volume).toBe(100);
    expect(result.breakdown.noise).toBe(100);
    expect(result.breakdown.exits).toBe(100);
    expect(result.breakdown.completeness).toBe(100);
  });
});

describe('computeResilienceScore', () => {
  it('perfect resilience = 100', () => {
    const issues: Issue[] = [];
    const result = computeResilienceScore(issues);
    expect(result).toBe(100);
  });

  it('critical scenario issues reduce resilience', () => {
    const issues: Issue[] = [
      createIssue({ severity: 'critical', category: 'scenario', id: 'scen-1', scenarioType: 'exit-blocked' }),
    ];
    const result = computeResilienceScore(issues);
    expect(result).toBe(85); // 100 - 15
  });

  it('warning scenario issues reduce resilience', () => {
    const issues: Issue[] = [
      createIssue({ severity: 'warning', category: 'scenario', id: 'scen-1', scenarioType: 'exit-blocked' }),
    ];
    const result = computeResilienceScore(issues);
    expect(result).toBe(92); // 100 - 8
  });

  it('info scenario issues reduce resilience slightly', () => {
    const issues: Issue[] = [
      createIssue({ severity: 'info', category: 'scenario', id: 'scen-1', scenarioType: 'fire' }),
    ];
    const result = computeResilienceScore(issues);
    expect(result).toBe(97); // 100 - 3
  });

  it('multiple scenario issues stack', () => {
    const issues: Issue[] = [
      createIssue({ severity: 'critical', category: 'scenario', id: 'scen-1', scenarioType: 'exit-blocked' }),
      createIssue({ severity: 'warning', category: 'scenario', id: 'scen-2', scenarioType: 'exit-blocked' }),
      createIssue({ severity: 'info', category: 'scenario', id: 'scen-3', scenarioType: 'fire' }),
    ];
    const result = computeResilienceScore(issues);
    expect(result).toBe(74); // 100 - 15 - 8 - 3
  });

  it('resilience floors at 0', () => {
    const issues: Issue[] = Array.from({ length: 10 }, (_, i) => 
      createIssue({ severity: 'critical', category: 'scenario', id: `scen-${i}`, scenarioType: 'exit-blocked' })
    );
    const result = computeResilienceScore(issues);
    expect(result).toBe(0);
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
        id: 'volume:gross:7d:10crew',
        severity: 'critical',
        category: 'volume',
        message: 'Insufficient gross volume per person: 2.2 m³/person (minimum 10 m³ for 7-day mission)',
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
        id: 'volume:zone:sleep:4crew',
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

  it('noise conflict → move suggestion', () => {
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
        id: 'noise:sleep:exercise',
        severity: 'warning',
        category: 'noise',
        message: 'Noise exposure in sleep zone: 1 cells exceed threshold (avg 2.5, max 2.5; sources: exercise)',
      }),
    ];
    const suggestions = generateSuggestions(issues, layout);
    expect(suggestions.length).toBe(1);
    expect(suggestions[0].text).toContain('Reduce noise from Exercise near Sleep Quarters');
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
        id: 'egress:unreachable:sleep',
        severity: 'critical',
        category: 'egress',
        message: 'Zone "sleep" has no path to any exit (2 cells unreachable)',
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
        id: 'egress:long-path:sleep:10m',
        severity: 'warning',
        category: 'egress',
        message: 'Zone "sleep" exceeds max egress distance (10m, 1 cell affected)',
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
        id: 'egress:exits:1:2req',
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
        id: 'requirements:missing:sleep',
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
        id: 'requirements:exercise:31d',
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

  it('requirements buffer → add buffer suggestion', () => {
    const grid = createGrid(20, 20, (r, c) => {
      const startR = 5, startC = 5;
      if (r >= startR && r < startR + 10 && c >= startC && c < startC + 10) return null;
      return 'void';
    });
    setZone(grid, 'sleep', [[5, 5]]);
    setZone(grid, 'exercise', [[5, 6]]);
    setZone(grid, 'food', [[6, 5]]);
    setZone(grid, 'hygiene', [[7, 5]]);
    setZone(grid, 'medical', [[8, 5]]);
    setZone(grid, 'work', [[9, 5]]);
    setZone(grid, 'exit', [[10, 5]]);

    const layout = createLayout({
      settings: { crewSize: 4, missionDays: 181, shape: 'rectangle', width: 10, height: 10 },
      grid,
    });
    const issues: Issue[] = [
      createIssue({
        id: 'requirements:buffer:sleep-exercise',
        severity: 'critical',
        category: 'requirements',
        message: 'Long mission (181 days): Sleep zone requires 2-cell buffer from exercise zone (violation at 5,5)',
      }),
    ];
    const suggestions = generateSuggestions(issues, layout);
    expect(suggestions.length).toBe(1);
    expect(suggestions[0].text).toContain('Add 2-cell buffer between Sleep and Exercise');
    expect(suggestions[0].priority).toBe('critical');
  });

  it('requirements medical long mission → increase medical area', () => {
    const grid = createGrid(20, 20, (r, c) => {
      const startR = 5, startC = 5;
      if (r >= startR && r < startR + 10 && c >= startC && c < startC + 10) return null;
      return 'void';
    });
    setZone(grid, 'sleep', [[5, 5], [5, 6]]);
    setZone(grid, 'exercise', [[5, 7], [5, 8]]);
    setZone(grid, 'food', [[6, 5], [6, 6]]);
    setZone(grid, 'hygiene', [[7, 5]]);
    setZone(grid, 'medical', [[8, 5]]); // Only 1 cell for 4 crew
    setZone(grid, 'work', [[9, 5], [9, 6]]);
    setZone(grid, 'exit', [[10, 5]]);

    const layout = createLayout({
      settings: { crewSize: 4, missionDays: 181, shape: 'rectangle', width: 10, height: 10 },
      grid,
    });
    const issues: Issue[] = [
      createIssue({
        id: 'requirements:medical:long-mission:4crew',
        severity: 'critical',
        category: 'requirements',
        message: 'Long mission (181 days): Medical area must be >= 4 m² (1 m²/person) for 4 crew, have 1 m²',
      }),
    ];
    const suggestions = generateSuggestions(issues, layout);
    expect(suggestions.length).toBe(1);
    expect(suggestions[0].text).toContain('Increase Medical area to at least 1 m² per person');
    expect(suggestions[0].priority).toBe('critical');
  });

  it('scenario exit-blocked → connect suggestion', () => {
    const grid = createGrid(20, 20, (r, c) => {
      const startR = 5, startC = 5;
      if (r >= startR && r < startR + 10 && c >= startC && c < startC + 10) return null;
      return 'void';
    });
    setZone(grid, 'sleep', [[5, 5], [5, 6]]);

    const layout = createLayout({ grid });
    const issues: Issue[] = [
      createIssue({
        id: 'scenario:exit-blocked:sleep',
        severity: 'critical',
        category: 'scenario',
        message: 'Zone "sleep" has no path to any exit (2 cells unreachable)',
        cells: [[5, 5], [5, 6]],
        scenarioType: 'exit-blocked',
      }),
    ];
    const suggestions = generateSuggestions(issues, layout);
    expect(suggestions.length).toBe(1);
    expect(suggestions[0].text).toContain('[Exit Blocked] Connect Sleep Quarters to remaining exits');
    expect(suggestions[0].priority).toBe('critical');
  });

  it('scenario fire → evacuation time suggestion', () => {
    const grid = createGrid(20, 20, (r, c) => {
      const startR = 5, startC = 5;
      if (r >= startR && r < startR + 10 && c >= startC && c < startC + 10) return null;
      return 'void';
    });
    setZone(grid, 'sleep', [[5, 5]]);

    const layout = createLayout({ grid });
    const issues: Issue[] = [
      createIssue({
        id: 'scenario:fire:sleep',
        severity: 'warning',
        category: 'scenario',
        message: 'Zone "sleep" evacuation time 75s (>60s) due to fire',
        cells: [[5, 5]],
        scenarioType: 'fire',
      }),
    ];
    const suggestions = generateSuggestions(issues, layout);
    expect(suggestions.length).toBe(1);
    expect(suggestions[0].text).toContain('[Fire] Sleep Quarters evacuation time 75s');
    expect(suggestions[0].priority).toBe('warning');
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

describe('getResilienceColor', () => {
  it('green for >= 80', () => {
    expect(getResilienceColor(80).text).toBe('#2ecc71');
    expect(getResilienceColor(100).label).toBe('Resilient');
  });
  it('amber for 50-79', () => {
    expect(getResilienceColor(50).text).toBe('#f39c12');
    expect(getResilienceColor(79).label).toBe('Moderate');
  });
  it('red for < 50', () => {
    expect(getResilienceColor(49).text).toBe('#e74c3c');
    expect(getResilienceColor(0).label).toBe('Vulnerable');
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