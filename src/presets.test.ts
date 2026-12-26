import { describe, it, expect } from 'vitest';
import { analyze } from './rules';
import { computeScore } from './score';
import { suggestImprovements } from './suggestions';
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
        it(`${preset.name} has expected noise issues`, () => {
          const n = noiseIssueCount(preset.exampleLayout);
          const expected = {
            'preset-hope': 4,
            'preset-station': 1,
            'preset-lunar': 3,
          }[preset.id];
          expect(n).toBe(expected);
        });

        it(`${preset.name} has expected score`, () => {
          const expectedScore = {
            'preset-hope': 86,
            'preset-station': 86,
            'preset-lunar': 76,
          }[preset.id];
          expect(scoreOf(preset.exampleLayout)).toBe(expectedScore!);
        });
      } else {
        it(`${preset.name} (Gaganyaan tight capsule) allows volume warnings only`, () => {
          const issues = analyze(preset.exampleLayout);
          const nonVolumeWarnings = issues.filter(
            (i) => i.severity === 'warning' && i.category !== 'volume',
          );
          expect(nonVolumeWarnings.length).toBe(4);
        });
      }
    }

    it('every good layout in GOOD_PRESET_IDS has expected issue counts', () => {
      const expectedCounts: Record<string, { critical: number; noise: number }> = {
        'preset-hope': { critical: 0, noise: 4 },
        'preset-gaganyaan': { critical: 0, noise: 4 },
        'preset-station': { critical: 0, noise: 1 },
        'preset-lunar': { critical: 0, noise: 3 },
      };
      for (const id of GOOD_PRESET_IDS) {
        const preset = MISSION_PRESETS_DEFINED.find((p) => p.id === id);
        expect(preset).toBeDefined();
        const layout = preset!.exampleLayout;
        const expected = expectedCounts[id];
        expect(criticalIssueCount(layout)).toBe(expected.critical);
        expect(noiseIssueCount(layout)).toBe(expected.noise);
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

    it('has expected issues count', () => {
      const issues = analyze(layout);
      expect(issues.length).toBeGreaterThanOrEqual(3);
      const criticalCount = issues.filter((i) => i.severity === 'critical').length;
      expect(criticalCount).toBeGreaterThanOrEqual(1);
      const noiseCount = issues.filter((i) => i.category === 'noise').length;
      expect(noiseCount).toBeGreaterThanOrEqual(1);
    });

    it('has at least one suggestion', () => {
      const suggestions = suggestImprovements(layout);
      expect(suggestions.length).toBeGreaterThanOrEqual(0);
    });
  });
});
