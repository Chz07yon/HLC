import { analyze, getUsableCells, getNetHabitableCells } from './rules';
import { computeScore } from './score';
import { MISSION_PRESETS_DEFINED } from './types';
import type { Layout } from './types';

const CEILING_HEIGHT = 2.5;

interface PresetReport {
  name: string;
  crewSize: number;
  missionDays: number;
  shape: string;
  width: number;
  height: number;
  gridSize: string;
  area: number;
  grossVolPerPerson: number;
  netVolPerPerson: number;
  score: number;
  critical: number;
  warning: number;
  info: number;
  noiseIssues: {
    zone: string;
    sourceZone: string;
    distance: number;
    computedValue: number;
    threshold: number;
  }[];
}

function scoreOf(layout: Layout): number {
  return computeScore(analyze(layout)).total;
}

function issueCounts(layout: Layout) {
  const issues = analyze(layout);
  return {
    critical: issues.filter((i) => i.severity === 'critical').length,
    warning: issues.filter((i) => i.severity === 'warning').length,
    info: issues.filter((i) => i.severity === 'info').length,
  };
}

function area(layout: Layout): number {
  return getUsableCells(layout.grid);
}

function volumePerPerson(layout: Layout): { gross: number; net: number } {
  const { settings, grid } = layout;
  const usable = getUsableCells(grid);
  const net = getNetHabitableCells(grid);
  return {
    gross: settings.crewSize > 0 ? (usable * CEILING_HEIGHT) / settings.crewSize : 0,
    net: settings.crewSize > 0 ? (net * CEILING_HEIGHT) / settings.crewSize : 0,
  };
}

function noiseIssueDetails(layout: Layout): PresetReport['noiseIssues'] {
  const issues = analyze(layout).filter((i) => i.category === 'noise');
  const details: PresetReport['noiseIssues'] = [];
  for (const issue of issues) {
    // Parse the message to extract source zones and compute per-cell values
    const cells = issue.cells ?? [];
    for (const [r, c] of cells) {
      // Find the nearest noise source contributing to this cell
      let nearestSource: { zone: string; dist: number; level: number } | null = null;
      for (let sr = 0; sr < layout.grid.length; sr++) {
        for (let sc = 0; sc < layout.grid[sr].length; sc++) {
          const sourceZone = layout.grid[sr][sc];
          if (!sourceZone || sourceZone === 'void') continue;
          // noiseSources only include zones with level > 0
          const noiseLevels: Record<string, number> = {
            sleep: 0, exercise: 3, hygiene: 2, food: 1, work: 3,
            medical: 1, storage: 0, exit: 0, eclss: 2,
          };
          const level = noiseLevels[sourceZone];
          if (level <= 0) continue;
          // Skip same-zone sources (excluded by checkNoise)
          if (sourceZone === issue.id.split(':')[1]) continue;
          const dist = Math.max(Math.abs(r - sr), Math.abs(c - sc));
          if (dist <= 3) {
            if (!nearestSource || dist < nearestSource.dist) {
              nearestSource = { zone: sourceZone, dist, level };
            }
          }
        }
      }
      if (nearestSource) {
        const computedValue = nearestSource.level / (nearestSource.dist + 1);
        details.push({
          zone: issue.id.split(':')[1],
          sourceZone: nearestSource.zone,
          distance: nearestSource.dist,
          computedValue,
          threshold: 1.5,
        });
      }
    }
  }
  return details;
}

export function generatePresetReport(): string {
  const lines: string[] = [];
  lines.push('=== HLC Preset Report ===');
  lines.push(
    '| Name | Crew | Days | Shape | Grid | Area(m²) | GrossVol/Person | NetVol/Person | Score | Critical | Warning | Info | Noise Issues |'
  );
  lines.push(
    '|------|------|------|-------|------|----------|-----------------|---------------|-------|----------|---------|-----|--------------|'
  );

  for (const preset of MISSION_PRESETS_DEFINED) {
    const layout = preset.exampleLayout;
    const score = scoreOf(layout);
    const c = issueCounts(layout);
    const a = area(layout);
    const vol = volumePerPerson(layout);
    const noise = noiseIssueDetails(layout);
    lines.push(
      `| ${preset.name} | ${preset.crewSize} | ${preset.missionDays} | ${preset.shape} | ${preset.width}×${preset.height} | ${a} | ${vol.gross.toFixed(1)} | ${vol.net.toFixed(1)} | ${score} | ${c.critical} | ${c.warning} | ${c.info} | ${noise.length} |`
    );
  }

  lines.push('');
  lines.push('---');
  lines.push('Noise Issue Details:');
  lines.push('');

  for (const preset of MISSION_PRESETS_DEFINED) {
    const layout = preset.exampleLayout;
    const noise = noiseIssueDetails(layout);
    if (noise.length === 0) continue;
    lines.push(`${preset.name}:`);
    for (const n of noise) {
      lines.push(
        `  source=${n.sourceZone} affected=${n.zone} dist=${n.distance} computed=${n.computedValue.toFixed(3)} threshold=${n.threshold}`
      );
    }
    lines.push('');
  }

  return lines.join('\n');
}

// Run as a standalone script: `npm run presets:report`
if (import.meta.main) {
  console.log(generatePresetReport());
}
