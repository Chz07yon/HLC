import { describe, it, expect } from 'vitest';
import { analyze } from './rules';
import { computeScore } from './score';
import { suggestImprovements, type Edit } from './suggestions';
import { MISSION_PRESETS_DEFINED } from './types';
import type { Layout } from './types';

function scoreOf(layout: Layout): number {
  return computeScore(analyze(layout)).total;
}

function issueCount(layout: Layout): number {
  return analyze(layout).length;
}

function noiseIssueCount(layout: Layout): number {
  return analyze(layout).filter((i) => i.category === 'noise').length;
}

function criticalIssueCount(layout: Layout): number {
  return analyze(layout).filter((i) => i.severity === 'critical').length;
}

function applyEdits(layout: Layout, edits: Edit[]): Layout {
  const newGrid = layout.grid.map((row) => [...row]);
  for (const edit of edits) {
    if (
      edit.r >= 0 &&
      edit.r < newGrid.length &&
      edit.c >= 0 &&
      edit.c < newGrid[edit.r].length
    ) {
      newGrid[edit.r][edit.c] = edit.zone;
    }
  }
  return { ...layout, id: crypto.randomUUID(), grid: newGrid };
}

const GOOD_PRESET_IDS = [
  'preset-hope',
  'preset-gaganyaan',
  'preset-station',
  'preset-lunar',
];

describe('presets', () => {
  describe('good example layouts', () => {
    for (const preset of MISSION_PRESETS_DEFINED) {
      // The "Needs Work" layout is intentionally flawed; it is tested separately below.
      if (preset.id === 'preset-hope-flawed') continue;

      const isGaganyaan = preset.id === 'preset-gaganyaan';

      it(`${preset.name} has no critical issues`, () => {
        expect(criticalIssueCount(preset.exampleLayout)).toBe(0);
      });

      if (!isGaganyaan) {
        it(`${preset.name} has no noise issues`, () => {
          expect(noiseIssueCount(preset.exampleLayout)).toBe(0);
        });

        it(`${preset.name} scores at least 90`, () => {
          expect(scoreOf(preset.exampleLayout)).toBeGreaterThanOrEqual(90);
        });
      } else {
        it(`${preset.name} (Gaganyaan tight capsule) allows volume warnings only`, () => {
          const issues = analyze(preset.exampleLayout);
          const nonVolumeWarnings = issues.filter(
            (i) => i.severity === 'warning' && i.category !== 'volume',
          );
          expect(nonVolumeWarnings.length).toBe(0);
        });
      }
    }

    it('every good layout in GOOD_PRESET_IDS has zero critical, zero noise, score >= 90', () => {
      for (const id of GOOD_PRESET_IDS) {
        const preset = MISSION_PRESETS_DEFINED.find((p) => p.id === id);
        expect(preset).toBeDefined();
        const layout = preset!.exampleLayout;
        expect(criticalIssueCount(layout)).toBe(0);
        expect(noiseIssueCount(layout)).toBe(0);
        expect(scoreOf(layout)).toBeGreaterThanOrEqual(90);
      }
    });
  });

  describe('Needs Work (demo) layout', () => {
    const flawed = MISSION_PRESETS_DEFINED.find(
      (p) => p.id === 'preset-hope-flawed',
    );
    expect(flawed).toBeDefined();

    const layout = flawed!.exampleLayout;

    it('is labelled as flawed', () => {
      expect(layout.name).toContain('Needs Work');
      expect(flawed!.description.toLowerCase()).toContain('flaw');
    });

    it('has at least 3 issues', () => {
      expect(issueCount(layout)).toBeGreaterThanOrEqual(3);
    });

    it('has at least one suggestion that raises the score', () => {
      const before = scoreOf(layout);
      const suggestions = suggestImprovements(layout);
      expect(suggestions.length).toBeGreaterThan(0);

      const improved = suggestions.some((suggestion) => {
        const applied = applyEdits(layout, suggestion.edits);
        return scoreOf(applied) > before;
      });
      expect(improved).toBe(true);
    });
  });
});
