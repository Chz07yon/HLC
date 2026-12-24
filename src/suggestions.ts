import {
  analyze,
  getAllZoneCells,
  getExitCells,
  chebyshevDistance,
  multiSourceBFS,
  type Layout,
  type Issue,
  type ZoneType,
} from './rules';
import { computeScore } from './score';
import type { Issue, ZoneType } from './types';

export interface Suggestion {
  id: string;
  title: string;
  reason: string;
  edits: Edit[];
  projectedScore: number;
}

export interface Edit {
  x: number;
  y: number;
  zone: ZoneType | null | 'void';
}

const NOISE_LEVELS: Record<ZoneType, number> = {
  sleep: 0,
  exercise: 3,
  hygiene: 2,
  food: 1,
  work: 3,
  medical: 1,
  storage: 0,
  exit: 0,
  eclss: 2,
};
const NOISE_RADIUS = 3;

function computeNoiseExposure(
  grid: (ZoneType | null | 'void')[][],
  r: number,
  c: number
): number {
  let total = 0;
  for (let sr = 0; sr < grid.length; sr++) {
    for (let sc = 0; sc < grid[sr].length; sc++) {
      const zone = grid[sr][sc];
      if (zone && zone !== 'void') {
        const level = NOISE_LEVELS[zone];
        if (level > 0) {
          const dist = chebyshevDistance(r, c, sr, sc);
          if (dist <= NOISE_RADIUS) {
            total += level / (dist + 1);
          }
        }
      }
    }
  }
  return total;
}

function applyEdits(layout: Layout, edits: Edit[]): Layout {
  const newGrid = layout.grid.map((row) => [...row]);
  for (const edit of edits) {
    if (edit.y >= 0 && edit.y < newGrid.length && edit.x >= 0 && edit.x < newGrid[edit.y].length) {
      newGrid[edit.y][edit.x] = edit.zone;
    }
  }
  return { ...layout, id: crypto.randomUUID(), grid: newGrid };
}

function scoreLayout(layout: Layout): number {
  return computeScore(analyze(layout)).total;
}

function getEmptyCells(grid: (ZoneType | null | 'void')[][]): [number, number][] {
  const cells: [number, number][] = [];
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[r].length; c++) {
      if (grid[r][c] === null || grid[r][c] === 'void') {
        cells.push([r, c]);
      }
    }
  }
  return cells;
}

export function suggestImprovements(layout: Layout): Suggestion[] {
  const issues = analyze(layout);
  const currentScore = scoreLayout(layout);

  const suggestions: Suggestion[] = [];
  const issuesByCategory = new Map<string, Issue[]>();
  for (const issue of issues) {
    if (!issuesByCategory.has(issue.category)) issuesByCategory.set(issue.category, []);
    issuesByCategory.get(issue.category)!.push(issue);
  }

  // === Egress: add exit at farthest perimeter cell ===
  const egressIssues = issuesByCategory.get('egress') ?? [];
  console.log('DEBUG: egressIssues.length =', egressIssues.length);
  if (egressIssues.length > 0) {
    const exits = getExitCells(layout.grid);
    const obstacleZones = new Set<ZoneType>(['storage']);
    const distances = multiSourceBFS(layout.grid, exits, obstacleZones);

    const rows = layout.grid.length;
    const cols = layout.grid[0].length;
    const farthestCells: { r: number; c: number; dist: number }[] = [];

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cell = layout.grid[r][c];
        if (cell !== null && cell !== 'void' && cell !== 'exit') continue;
        const isPerimeter = r === 0 || r === rows - 1 || c === 0 || c === cols - 1;
        if (!isPerimeter) continue;
        const key = `${r},${c}`;
        const dist = distances.get(key) ?? 999;
        farthestCells.push({ r, c, dist });
      }
    }

    farthestCells.sort((a, b) => b.dist - a.dist);

    if (farthestCells.length > 0) {
      const best = farthestCells[0];
      const edits: Edit[] = [{ x: best.c, y: best.r, zone: 'exit' }];
      const newLayout = applyEdits(layout, edits);
      const newScore = scoreLayout(newLayout);
      if (newScore > currentScore) {
        suggestions.push({
          id: `improve-egress-${best.r}-${best.c}`,
          title: 'Add exit at farthest perimeter cell',
          reason:
            'Add an exit at the cell farthest from existing exits to improve egress coverage',
          edits,
          projectedScore: newScore,
        });
      }
    }
  }

  // === Noise: move noisy zone cell away from sensitive zone ===
  const noiseIssues = issuesByCategory.get('noise') || [];
  if (noiseIssues.length > 0) {
    const noiseSources: { r: number; c: number; zone: ZoneType; level: number }[] = [];
    for (let r = 0; r < layout.grid.length; r++) {
      for (let c = 0; c < layout.grid[r].length; c++) {
        const zone = layout.grid[r][c];
        if (zone && zone !== 'void') {
          const level = NOISE_LEVELS[zone];
          if (level > 0) {
            noiseSources.push({ r, c, zone, level });
          }
        }
      }
    }

    const sensitiveCells: [number, number][] = [];
    for (const issue of noiseIssues) {
      for (const cell of issue.cells ?? []) {
        sensitiveCells.push([cell[0], cell[1]]);
      }
    }

    const emptyCells = getEmptyCells(layout.grid);
    const emptyCellsWithNoise = emptyCells
      .map(([r, c]) => ({ r, c, noise: computeNoiseExposure(layout.grid, r, c) }))
      .sort((a, b) => a.noise - b.noise);

    for (const [sr, sc] of sensitiveCells.slice(0, 3)) {
      let nearestNoiseCell: { r: number; c: number } | null = null;
      let nearestDist = 999;
      for (const source of noiseSources) {
        const dist = chebyshevDistance(sr, sc, source.r, source.c);
        if (dist < nearestDist) {
          nearestDist = dist;
          nearestNoiseCell = { r: source.r, c: source.c };
        }
      }

      if (nearestNoiseCell && emptyCellsWithNoise.length > 0) {
        const quietest = emptyCellsWithNoise[0];
        const noisyZone = layout.grid[nearestNoiseCell.r][nearestNoiseCell.c] as ZoneType;
        const edits: Edit[] = [
          { x: nearestNoiseCell.c, y: nearestNoiseCell.r, zone: null },
          { x: quietest.c, y: quietest.r, zone: noisyZone },
        ];
        const newLayout = applyEdits(layout, edits);
        const newScore = scoreLayout(newLayout);
        if (newScore > currentScore) {
          suggestions.push({
            id: `improve-noise-${sr}-${sc}-${quietest.r}-${quietest.c}`,
            title: `Move ${formatZoneName(nearestNoiseCell.zone)} away from sensitive zone`,
            reason: `Move noisy ${formatZoneName(
              nearestNoiseCell.zone
            )} cell away from sensitive zone`,
            edits,
            projectedScore: newScore,
          });
        }
      }
    }
  }

  // === Volume: undersized zones ===
  const volumeIssues = issuesByCategory.get('volume') || [];
  for (const issue of volumeIssues) {
    if (issue.message.includes('gross volume per person')) continue;
    const zoneMatch = issue.message.match(/Insufficient (\w+) area:/);
    if (!zoneMatch) continue;
    const zone = zoneMatch[1] as ZoneType;
    if (!isZoneType(zone)) continue;

    const zoneCells = getAllZoneCells(layout.grid).get(zone) || [];
    const requiredArea = Math.ceil(
      layout.settings.crewSize * getMinAreaPerPerson(zone, layout.settings.missionDays)
    );
    const shortfall = requiredArea - zoneCells.length;
    if (shortfall <= 0) continue;

    const adjacentEmpty: [number, number][] = [];
    const added = new Set<string>();
    for (const [r, c] of zoneCells) {
      for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < layout.grid.length && nc >= 0 && nc < layout.grid[0].length) {
          const key = `${nr},${nc}`;
          if (
            !added.has(key) &&
            (layout.grid[nr][nc] === null || layout.grid[nr][nc] === 'void')
          ) {
            added.add(key);
            adjacentEmpty.push([nr, nc]);
          }
        }
      }
    }

    const cellsToAdd = adjacentEmpty.slice(0, shortfall);
    if (cellsToAdd.length > 0) {
      const edits: Edit[] = cellsToAdd.map(([r, c]) => ({ x: c, y: r, zone }));
      const newLayout = applyEdits(layout, edits);
      const newScore = scoreLayout(newLayout);
      if (newScore > currentScore) {
        suggestions.push({
          id: `improve-volume-${zone}-${cellsToAdd.length}`,
          title: `Add ${cellsToAdd.length} cell${cellsToAdd.length > 1 ? 's' : ''} to ${formatZoneName(
            zone
          )}`,
          reason: `${zone} area is ${zoneCells.length}/${requiredArea} m² required for ${layout.settings.crewSize} crew`,
          edits,
          projectedScore: newScore,
        });
      }
    }
  }

  // === Requirements: missing zones ===
  const requirementsIssues = issuesByCategory.get('requirements') || [];
  for (const issue of requirementsIssues) {
    if (!issue.message.includes('Missing required zone:')) continue;
    const zoneMatch = /Missing required zone: (\w+)/.exec(issue.message);
    if (!zoneMatch) continue;
    const zone = zoneMatch[1] as ZoneType;
    if (!isZoneType(zone)) continue;

    const emptyCells = getEmptyCells(layout.grid);
    const emptyCellsWithNoise = emptyCells
      .map(([r, c]) => ({ r, c, noise: computeNoiseExposure(layout.grid, r, c) }))
      .sort((a, b) => a.noise - b.noise);

    if (emptyCellsWithNoise.length === 0) continue;

    const requiredArea = Math.ceil(
      layout.settings.crewSize * getMinAreaPerPerson(zone, layout.settings.missionDays)
    );
    const cellsToPlace: Edit[] = [];

    let placed = 0;
    for (const { r, c } of emptyCellsWithNoise) {
      if (placed >= requiredArea) break;
      const isStillEmpty =
        layout.grid[r][c] === null || layout.grid[r][c] === 'void';
      if (isStillEmpty) {
        cellsToPlace.push({ x: c, y: r, zone });
        placed++;
      }
    }

    if (cellsToPlace.length > 0) {
      const newLayout = applyEdits(layout, cellsToPlace);
      const newScore = scoreLayout(newLayout);
      if (newScore > currentScore) {
        suggestions.push({
          id: `improve-requirements-${zone}`,
          title: `Add required ${formatZoneName(zone)} zone`,
          reason: `${formatZoneName(zone)} zone is required but missing from layout`,
          edits: cellsToPlace,
          projectedScore: newScore,
        });
      }
    }
  }

  suggestions.sort((a, b) => b.projectedScore - a.projectedScore);
  return suggestions.slice(0, 5);
}

function isZoneType(zone: string): zone is ZoneType {
  return ['sleep', 'exercise', 'hygiene', 'food', 'work', 'medical', 'storage', 'exit', 'eclss'].includes(zone);
}

function getMinAreaPerPerson(zone: ZoneType, missionDays: number): number {
  const base: Record<ZoneType, number> = {
    sleep: 1.5,
    hygiene: 0.5,
    food: 1.0,
    exercise: 1.5,
    work: 1.0,
    medical: 0.5,
    storage: 0.5,
    eclss: 0.5,
    exit: 0,
  };
  if (zone === 'medical') {
    if (missionDays < 30) return 0.5;
    if (missionDays <= 180) return 0.75;
    return 1.0;
  }
  if (zone === 'exercise') {
    if (missionDays < 30) return 1.0;
    if (missionDays <= 180) return 1.5;
    return 2.0;
  }
  return base[zone];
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