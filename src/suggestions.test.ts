import { describe, it, expect } from 'vitest';
import { suggestImprovements, type Suggestion, type Edit } from './suggestions';
import { analyze } from './rules';
import { computeScore } from './score';
import { MISSION_PRESETS_DEFINED, type Layout, type ZoneType } from './types';
const ROWS = 10;
const COLS = 10;

function createTestGrid(): (ZoneType | null | 'void')[][] {
  const row: (ZoneType | null | 'void')[] = Array(COLS).fill('void') as (ZoneType | null | 'void')[];
  return Array(ROWS).fill(null).map(() => [...row]);
}

function createTestLayout(overrides: Partial<Layout> = {}): Layout {
  return {
    id: 'test-layout',
    name: 'Test Layout',
    settings: {
      crewSize: 4,
      missionDays: 30,
      shape: 'rectangle',
      width: COLS,
      height: ROWS,
    },
    grid: createTestGrid(),
    createdAt: new Date().toISOString(),
    ...overrides,
  };
}

function applyEdits(
  layout: Layout,
  edits: Edit[]
): { layout: Layout; reverseEdits: Edit[] } {
  const original: [number, number, ZoneType | null | 'void'][] = [];
  const newGrid = layout.grid.map((row) => [...row]);
  for (const edit of edits) {
    original.push([edit.r, edit.c, newGrid[edit.r][edit.c]]);
    newGrid[edit.r][edit.c] = edit.zone;
  }
  const reverseEdits: Edit[] = original.map(([r, c, zone]) => ({ r, c, zone }));
  return {
    layout: { ...layout, id: crypto.randomUUID(), grid: newGrid },
    reverseEdits,
  };
}

function issueCount(layout: Layout): number {
  return analyze(layout).length;
}

function scoreOf(layout: Layout): number {
  return computeScore(analyze(layout)).total;
}

function gridsEqual(
  a: (ZoneType | null | 'void')[][],
  b: (ZoneType | null | 'void')[][]
): boolean {
  if (a.length !== b.length) return false;
  for (let r = 0; r < a.length; r++) {
    if (a[r].length !== b[r].length) return false;
    for (let c = 0; c < a[r].length; c++) {
      if (a[r][c] !== b[r][c]) return false;
    }
  }
  return true;
}

function expectSuggestionAppliesCleanly(
  layout: Layout,
  suggestion: Suggestion,
  beforeIssues: number
): void {
  const { layout: applied, reverseEdits } = applyEdits(layout, suggestion.edits);

  // Applying a suggestion's edits never increases the issue count.
  expect(issueCount(applied)).toBeLessThanOrEqual(beforeIssues);

  // projectedScore equals the score after applying the edits.
  expect(suggestion.projectedScore).toBe(scoreOf(applied));

  // Apply followed by undo returns the original grid.
  const { layout: undone } = applyEdits(applied, reverseEdits);
  expect(gridsEqual(undone.grid, layout.grid)).toBe(true);
}

/* ------------------------------------------------------------------ */
/* One bad layout per suggestion type                                 */
/* ------------------------------------------------------------------ */

/** Egress: crew of 4 needs 2 exits; this layout has exactly 1. */
function makeEgressLayout(): Layout {
  const grid = createTestGrid();
  grid[5][5] = 'exit';
  return createTestLayout({ grid });
}

/** Noise: a noisy exercise cell sits next to a sensitive sleep cell. */
function makeNoiseLayout(): Layout {
  const grid = createTestGrid();
  grid[0][0] = 'sleep';
  grid[0][1] = 'exercise';
  return createTestLayout({ grid });
}

/** Volume: a single work cell is undersized (needs 4 m² for 4 crew). */
function makeVolumeLayout(): Layout {
  const grid = createTestGrid();
  grid[5][5] = 'work';
  return createTestLayout({ grid });
}

/** Requirements: every required zone is present and adequately sized
 *  except the sleep zone, which is missing entirely. Sleep is a level-0
 *  (silent) zone, so adding it cannot introduce a new noise issue. */
function makeRequirementsLayout(): Layout {
  const grid = createTestGrid();
  // Two exits at opposite corners.
  grid[0][9] = 'exit';
  grid[9][0] = 'exit';
  // Hygiene (needs 2 m² for 4 crew).
  for (const [r, c] of [[7, 7], [7, 8]]) grid[r][c] = 'hygiene';
  // Food (needs 4 m²).
  for (const [r, c] of [[8, 5], [8, 6], [8, 7], [8, 8]]) grid[r][c] = 'food';
  // Medical (needs 3 m²).
  for (const [r, c] of [[6, 5], [6, 6], [6, 7]]) grid[r][c] = 'medical';
  // Work (needs 4 m²).
  for (const [r, c] of [[4, 7], [4, 8], [4, 9], [5, 9]]) grid[r][c] = 'work';
  // Extra cells so gross volume meets the 15 m³/person minimum (24 usable).
  for (const [r, c] of [[2, 0], [2, 1], [2, 2], [3, 0], [3, 1], [3, 2], [4, 0], [4, 1], [4, 2]])
    grid[r][c] = 'storage';
  // Intentionally NO sleep zone.
  return createTestLayout({ grid });
}

/** Compliant layout: every required zone present and adequately sized,
 *  two exits, sufficient volume, zones spread to limit noise. */
function makeCompliantLayout(): Layout {
  const grid = createTestGrid();
  grid[0][0] = 'exit';
  grid[9][9] = 'exit';
  for (const [r, c] of [[2, 0], [2, 1], [2, 2], [3, 0], [3, 1], [3, 2], [4, 0], [4, 1], [4, 2]])
    grid[r][c] = 'sleep';
  for (const [r, c] of [[7, 7], [7, 8]]) grid[r][c] = 'hygiene';
  for (const [r, c] of [[8, 5], [8, 6], [8, 7], [8, 8]]) grid[r][c] = 'food';
  for (const [r, c] of [[6, 5], [6, 6], [6, 7], [6, 8]]) grid[r][c] = 'medical';
  for (const [r, c] of [[4, 7], [4, 8], [4, 9], [5, 9]]) grid[r][c] = 'work';
  return createTestLayout({ grid });
}

describe('suggestImprovements', () => {
  describe('egress suggestion (add exit)', () => {
    const layout = makeEgressLayout();
    const suggestions = suggestImprovements(layout);
    const beforeIssues = issueCount(layout);

    it('returns at least one add-exit suggestion', () => {
      const exitSuggestions = suggestions.filter((s) =>
        s.title.toLowerCase().includes('exit')
      );
      expect(exitSuggestions.length).toBeGreaterThan(0);
    });

    it('every add-exit suggestion applies cleanly', () => {
      for (const suggestion of suggestions) {
        if (suggestion.title.toLowerCase().includes('exit')) {
          expectSuggestionAppliesCleanly(layout, suggestion, beforeIssues);
        }
      }
    });
  });

  describe('noise suggestion (move noisy cell away)', () => {
    const layout = makeNoiseLayout();
    const suggestions = suggestImprovements(layout);
    const beforeIssues = issueCount(layout);

    it('returns at least one move-away suggestion', () => {
      const noiseSuggestions = suggestions.filter((s) =>
        s.title.toLowerCase().includes('move')
      );
      expect(noiseSuggestions.length).toBeGreaterThan(0);
    });

    it('every noise suggestion applies cleanly', () => {
      for (const suggestion of suggestions) {
        if (suggestion.title.toLowerCase().includes('move')) {
          expectSuggestionAppliesCleanly(layout, suggestion, beforeIssues);
        }
      }
    });
  });

  describe('volume suggestion (add cells to undersized zone)', () => {
    const layout = makeVolumeLayout();
    const suggestions = suggestImprovements(layout);
    const beforeIssues = issueCount(layout);

    it('returns at least one add-cells suggestion', () => {
      const volumeSuggestions = suggestions.filter((s) =>
        s.title.toLowerCase().includes('cells to')
      );
      expect(volumeSuggestions.length).toBeGreaterThan(0);
    });

    it('every volume suggestion applies cleanly', () => {
      for (const suggestion of suggestions) {
        if (suggestion.title.toLowerCase().includes('cells to')) {
          expectSuggestionAppliesCleanly(layout, suggestion, beforeIssues);
        }
      }
    });
  });

  describe('requirements suggestion (add missing required zone)', () => {
    const layout = makeRequirementsLayout();
    const suggestions = suggestImprovements(layout);
    const beforeIssues = issueCount(layout);

    it('returns at least one add-required-zone suggestion', () => {
      const requirementsSuggestions = suggestions.filter((s) =>
        s.title.toLowerCase().includes('add required')
      );
      expect(requirementsSuggestions.length).toBeGreaterThan(0);
    });

    it('every requirements suggestion applies cleanly', () => {
      for (const suggestion of suggestions) {
        if (suggestion.title.toLowerCase().includes('add required')) {
          expectSuggestionAppliesCleanly(layout, suggestion, beforeIssues);
        }
      }
    });
  });

  describe('at most 5 suggestions sorted by projectedScore desc', () => {
    const layout = makeEgressLayout();
    const suggestions = suggestImprovements(layout);

    it('caps at 5 and sorts descending', () => {
      expect(suggestions.length).toBeLessThanOrEqual(5);
      const scores = suggestions.map((s) => s.projectedScore);
      for (let i = 1; i < scores.length; i++) {
        expect(scores[i - 1]).toBeGreaterThanOrEqual(scores[i]);
      }
    });
  });

  describe('compliant layout', () => {
    it('returns suggestions that do not reduce the score', () => {
      const layout = makeCompliantLayout();
      const suggestions = suggestImprovements(layout);
      const beforeScore = scoreOf(layout);
      for (const s of suggestions) {
        const { layout: applied } = applyEdits(layout, s.edits);
        expect(scoreOf(applied)).toBeGreaterThanOrEqual(beforeScore);
      }
    });
  });

  describe('HOPE preset good example', () => {
    it('has expected issues count', () => {
      const hope = MISSION_PRESETS_DEFINED.find((p) => p.id === 'preset-hope');
      expect(hope).toBeDefined();
      const layout = hope!.exampleLayout;
      const issues = analyze(layout);
      expect(issues.length).toBe(4);
    });
  });
});
