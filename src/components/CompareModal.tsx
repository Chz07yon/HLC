import { useLayoutStore } from '../store/useLayoutStore';
import type { SavedLayout } from '../types';
import { analyze } from '../rules';
import { computeScore } from '../score';
import { calculateStats, getNetHabitableCells } from '../utils/gridUtils';
import { CEILING_HEIGHT } from '../constants';
import { GridCell } from './GridCell';
import { GRID_SIZE, CELL_SIZE } from '../constants';
import type { ZoneType } from '../types';
import type { ScoreBreakdown } from '../score';

interface CompareModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function CompareModal({ isOpen, onClose }: CompareModalProps) {
  const {
    savedLayouts,
    compareLayoutA,
    compareLayoutB,
    setCompareLayoutA,
    setCompareLayoutB,
    clearComparison,
  } = useLayoutStore();

  if (!isOpen) return null;

  const layoutA = compareLayoutA;
  const layoutB = compareLayoutB;

  // Compute analysis for both layouts
  const issuesA = layoutA ? analyze(layoutA) : [];
  const issuesB = layoutB ? analyze(layoutB) : [];
  const scoreA = layoutA ? computeScore(issuesA, layoutA) : null;
  const scoreB = layoutB ? computeScore(issuesB, layoutB) : null;

  const statsA = layoutA ? calculateStats(layoutA.grid, CEILING_HEIGHT) : null;
  const statsB = layoutB ? calculateStats(layoutB.grid, CEILING_HEIGHT) : null;

  const netHabitableA = layoutA ? getNetHabitableCells(layoutA.grid) : 0;
  const netHabitableB = layoutB ? getNetHabitableCells(layoutB.grid) : 0;
  const netVolumeA = netHabitableA * CEILING_HEIGHT;
  const netVolumeB = netHabitableB * CEILING_HEIGHT;

  const volPerCrewA = layoutA && statsA && layoutA.settings.crewSize > 0
    ? (statsA.volume / layoutA.settings.crewSize).toFixed(1)
    : 'N/A';
  const volPerCrewB = layoutB && statsB && layoutB.settings.crewSize > 0
    ? (statsB.volume / layoutB.settings.crewSize).toFixed(1)
    : 'N/A';

  const netVolPerCrewA = layoutA && netHabitableA > 0 && layoutA.settings.crewSize > 0
    ? (netVolumeA / layoutA.settings.crewSize).toFixed(1)
    : 'N/A';
  const netVolPerCrewB = layoutB && netHabitableB > 0 && layoutB.settings.crewSize > 0
    ? (netVolumeB / layoutB.settings.crewSize).toFixed(1)
    : 'N/A';

  const issueCountsA = layoutA ? countIssuesBySeverity(issuesA) : { critical: 0, warning: 0, info: 0 };
  const issueCountsB = layoutB ? countIssuesBySeverity(issuesB) : { critical: 0, warning: 0, info: 0 };

  const handleSelectA = (layout: SavedLayout) => setCompareLayoutA(layout);
  const handleSelectB = (layout: SavedLayout) => setCompareLayoutB(layout);

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white border border-gray-300 rounded-lg w-full max-w-6xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-4 border-b border-gray-200 flex items-center justify-between">
          <h2 className="text-xl font-semibold text-gray-900">Compare Layouts</h2>
          <button
            onClick={onClose}
            className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Layout Selectors */}
        <div className="p-4 border-b border-gray-200 bg-gray-50">
          <div className="grid grid-cols-2 gap-4">
            <LayoutSelector
              label="Layout A"
              selected={layoutA}
              options={savedLayouts}
              onSelect={handleSelectA}
              clearOnClick={true}
            />
            <LayoutSelector
              label="Layout B"
              selected={layoutB}
              options={savedLayouts}
              onSelect={handleSelectB}
              clearOnClick={true}
            />
          </div>
        </div>

        {/* Comparison Content */}
        <div className="flex-1 overflow-auto p-4">
          {(!layoutA || !layoutB) ? (
            <div className="flex-1 flex items-center justify-center text-gray-500">
              <p>Select two layouts to compare</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-6">
              <CompareColumn
                layout={layoutA}
                score={scoreA!}
                stats={statsA!}
                netVolume={netVolumeA}
                volPerCrew={volPerCrewA}
                netVolPerCrew={netVolPerCrewA}
                issueCounts={issueCountsA}
                isBetter={scoreB ? (cat: keyof ScoreBreakdown) => scoreA!.breakdown[cat] > scoreB!.breakdown[cat] : () => false}
                label="Layout A"
              />
              <CompareColumn
                layout={layoutB}
                score={scoreB!}
                stats={statsB!}
                netVolume={netVolumeB}
                volPerCrew={volPerCrewB}
                netVolPerCrew={netVolPerCrewB}
                issueCounts={issueCountsB}
                isBetter={scoreA ? (cat: keyof ScoreBreakdown) => scoreB!.breakdown[cat] > scoreA!.breakdown[cat] : () => false}
                label="Layout B"
              />
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-4 border-t border-gray-200 flex justify-end gap-2">
          <button
            onClick={clearComparison}
            className="px-4 py-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 border border-gray-300 rounded-lg transition-colors"
          >
            Clear Comparison
          </button>
          <button
            onClick={onClose}
            className="px-4 py-2 text-blue-700 bg-blue-50 border border-blue-300 rounded-lg hover:bg-blue-100 transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

function countIssuesBySeverity(issues: ReturnType<typeof analyze>) {
  return issues.reduce((acc, issue) => {
    acc[issue.severity]++;
    return acc;
  }, { critical: 0, warning: 0, info: 0 });
}

interface LayoutSelectorProps {
  label: string;
  selected: SavedLayout | null;
  options: SavedLayout[];
  onSelect: (layout: SavedLayout) => void;
  clearOnClick: boolean;
}

function LayoutSelector({ label, selected, options, onSelect, clearOnClick }: LayoutSelectorProps) {
  return (
    <div className="flex flex-col gap-2">
      <label className="text-xs font-medium text-gray-500 uppercase tracking-wider">{label}</label>
      <select
        value={selected?.id || ''}
        onChange={(e) => {
          const id = e.target.value;
          if (id) {
            const layout = options.find(l => l.id === id);
            if (layout) onSelect(layout);
          } else if (clearOnClick) {
            // Clear selection - handled by parent
          }
        }}
        className="w-full px-3 py-2 bg-white border border-gray-300 rounded-lg text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
      >
        <option value="">-- Select Layout --</option>
        {options.map((layout) => (
          <option key={layout.id} value={layout.id}>
            {layout.name} ({layout.settings.shape}, {layout.settings.crewSize} crew)
          </option>
        ))}
      </select>
      {selected && (
        <button
          onClick={() => onSelect({ ...selected, id: '' } as SavedLayout)} // Hack to clear
          className="text-xs text-blue-600 hover:underline"
        >
          Clear selection
        </button>
      )}
    </div>
  );
}

interface CompareColumnProps {
  layout: SavedLayout;
  score: ReturnType<typeof computeScore>;
  stats: ReturnType<typeof calculateStats>;
  netVolume: number;
  volPerCrew: string;
  netVolPerCrew: string;
  issueCounts: { critical: number; warning: number; info: number };
  isBetter: (cat: keyof ScoreBreakdown) => boolean;
  label: string;
}

function CompareColumn({ layout, score, stats, netVolume, volPerCrew, netVolPerCrew, issueCounts, isBetter, label }: CompareColumnProps) {
  const { bg: scoreColor, label: scoreLabel } = getScoreColor(score.total);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="p-4 bg-gray-50 border border-gray-200 rounded-lg">
        <h3 className="text-lg font-semibold text-gray-900 mb-2">{label}</h3>
        <div className="text-sm text-gray-600 space-y-1">
          <div>{layout.settings.shape} • {layout.settings.width}×{layout.settings.height}m</div>
          <div>{layout.settings.crewSize} crew • {layout.settings.missionDays} days</div>
          <div>Saved: {new Date(layout.savedAt).toLocaleString()}</div>
        </div>
      </div>

      {/* Score Gauge */}
      <ScoreGaugeDisplay score={score.total} scoreColor={scoreColor} scoreLabel={scoreLabel} />

      {/* Breakdown Bars with Winner Indicators */}
      <div className="space-y-3">
        <h4 className="text-xs font-medium text-gray-500 uppercase tracking-wider">Category Breakdown</h4>
        {([
          { key: 'volume', label: 'Volume', weight: '30%' },
          { key: 'exits', label: 'Exits', weight: '30%' },
          { key: 'adjacency', label: 'Adjacency', weight: '25%' },
          { key: 'completeness', label: 'Complete', weight: '15%' },
        ] as const).map(({ key, label, weight }) => {
          const value = score.breakdown[key];
          const { bg: barColor } = getScoreColor(value);
          const better = isBetter(key);
          return (
            <div key={key} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-gray-600">{label}</span>
                <span className="font-mono" style={{ color: barColor }}>{value}/100</span>
                {better && (
                  <span className="text-green-700 text-xs font-medium">✓ Better</span>
                )}
              </div>
              <div className="w-full h-2 bg-gray-200 rounded overflow-hidden">
                <div
                  className="h-full rounded transition-all duration-500"
                  style={{
                    width: `${value}%`,
                    backgroundColor: barColor,
                    boxShadow: `0 0 8px ${barColor}`,
                  }}
                />
              </div>
              <span className="text-xs text-gray-500">Weight: {weight}</span>
            </div>
          );
        })}
      </div>

      {/* Key Metrics */}
      <div className="p-4 bg-gray-50 border border-gray-200 rounded-lg space-y-2">
        <h4 className="text-xs font-medium text-gray-500 uppercase tracking-wider">Key Metrics</h4>
        <div className="grid grid-cols-2 gap-3 text-sm">
          <MetricItem label="Floor Area" value={`${stats.floorArea.toLocaleString()} m²`} />
          <MetricItem label="Gross Volume" value={`${stats.volume.toLocaleString()} m³`} />
          <MetricItem label="Net Volume" value={`${netVolume.toLocaleString()} m³`} />
          <MetricItem label="Gross Vol / Crew" value={`${volPerCrew} m³`} />
          <MetricItem label="Net Vol / Crew" value={`${netVolPerCrew} m³`} />
          <MetricItem label="Usable Cells" value={`${stats.totalCells}`} />
        </div>
      </div>

      {/* Issue Summary */}
      <div className="p-4 bg-gray-50 border border-gray-200 rounded-lg space-y-2">
        <h4 className="text-xs font-medium text-gray-500 uppercase tracking-wider">Issues</h4>
        <div className="flex gap-4 text-sm">
          <span className="flex items-center gap-1 text-red-600">
            🔴 Critical: <strong>{issueCounts.critical}</strong>
          </span>
          <span className="flex items-center gap-1 text-amber-700">
            ⚠️ Warning: <strong>{issueCounts.warning}</strong>
          </span>
          <span className="flex items-center gap-1 text-blue-600">
            ℹ️ Info: <strong>{issueCounts.info}</strong>
          </span>
        </div>
      </div>

      {/* Read-only Grid */}
      <div>
        <h4 className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-2">Layout Preview</h4>
        <ReadOnlyGrid layout={layout} />
      </div>
    </div>
  );
}

interface MetricItemProps {
  label: string;
  value: string;
}

function MetricItem({ label, value }: MetricItemProps) {
  return (
    <div className="p-3 bg-white border border-gray-200 rounded-lg">
      <div className="text-xs text-gray-500">{label}</div>
      <div className="font-mono text-gray-900">{value}</div>
    </div>
  );
}

function getScoreColor(score: number) {
  if (score >= 80) return { bg: '#276749', text: '#276749', label: 'Good' };
  if (score >= 50) return { bg: '#C05621', text: '#C05621', label: 'Fair' };
  return { bg: '#C53030', text: '#C53030', label: 'Poor' };
}

function ScoreGaugeDisplay({ score, scoreColor, scoreLabel }: {
  score: number;
  scoreColor: string;
  scoreLabel: string;
}) {
  const radius = 50;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - score / 100);

  return (
    <div className="flex items-center justify-center gap-6 p-4">
      <div className="relative" style={{ width: 120, height: 120 }}>
        <svg width="120" height="120" className="transform -rotate-90">
          <circle cx="60" cy="60" r={radius} fill="none" stroke="#E2E8F0" strokeWidth="8" />
          <circle
            cx="60"
            cy="60"
            r={radius}
            fill="none"
            stroke={scoreColor}
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            style={{ filter: `drop-shadow(0 0 8px ${scoreColor})` }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <span className="text-3xl font-bold" style={{ color: scoreColor }}>{score}</span>
          <span className="text-xs font-medium uppercase tracking-wider" style={{ color: scoreColor }}>{scoreLabel}</span>
        </div>
      </div>
    </div>
  );
}

function ReadOnlyGrid({ layout }: { layout: SavedLayout }) {
  const bounds = layout.grid.reduce(
    (acc: { minX: number; maxX: number; minY: number; maxY: number }, row, y) => {
      row.forEach((cell, x) => {
        if (cell !== 'void') {
          acc.minX = Math.min(acc.minX, x);
          acc.maxX = Math.max(acc.maxX, x);
          acc.minY = Math.min(acc.minY, y);
          acc.maxY = Math.max(acc.maxY, y);
        }
      });
      return acc;
    },
    { minX: GRID_SIZE, maxX: -1, minY: GRID_SIZE, maxY: -1 }
  );

  const hasContent = bounds.maxX >= bounds.minX;
  const gridWidth = hasContent ? bounds.maxX - bounds.minX + 1 : GRID_SIZE;
  const gridHeight = hasContent ? bounds.maxY - bounds.minY + 1 : GRID_SIZE;

  return (
    <div className="flex justify-center">
      <div
        className="grid gap-0"
        style={{
          gridTemplateColumns: `repeat(${gridWidth}, ${CELL_SIZE}px)`,
          gridTemplateRows: `repeat(${gridHeight}, ${CELL_SIZE}px)`,
          width: gridWidth * CELL_SIZE,
          height: gridHeight * CELL_SIZE,
        }}
      >
        {layout.grid.map((row, y) =>
          row.map((zone: ZoneType | null | 'void', x) => {
            if (hasContent && (x < bounds.minX || x > bounds.maxX || y < bounds.minY || y > bounds.maxY)) {
              return null;
            }
            return <GridCell key={`${x},${y}`} x={x} y={y} zone={zone} highlighted={false} />;
          })
        )}
      </div>
    </div>
  );
}