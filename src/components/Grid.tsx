import { useLayoutStore } from '../store/useLayoutStore';
import { GridCell } from './GridCell';
import { GRID_SIZE, CELL_SIZE, CEILING_HEIGHT } from '../constants';
import type { ZoneType } from '../types';
import { calculateStats, getNetHabitableCells } from '../utils/gridUtils';
import { analyze } from '../rules';
import { useCallback, useRef, useMemo, useEffect } from 'react';
import { ZONE_TYPES } from '../types';

export function Grid() {
  const {
    currentLayout,
    selectedZone,
    selectedIssueId,
    isPainting,
    startPainting,
    continuePainting,
    stopPainting,
    setSelectedZoneByIndex,
    selectEraser,
  } = useLayoutStore();

  // Keyboard shortcuts for zone selection
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't trigger if typing in an input
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }

      // Numbers 1-8 for zones
      if (e.key >= '1' && e.key <= '8') {
        const index = parseInt(e.key, 10) - 1;
        if (index < ZONE_TYPES.length) {
          setSelectedZoneByIndex(index);
        }
      }
      // E for eraser
      if (e.key.toLowerCase() === 'e') {
        selectEraser();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [setSelectedZoneByIndex, selectEraser]);

  // Early return if no layout - avoids TypeScript issues with null checks
  if (!currentLayout) {
    return (
      <div className="flex-1 flex items-center justify-center bg-space-bg">
        <div className="text-center text-gray-500">
          <div className="text-6xl mb-4">🏠</div>
          <p className="text-lg">Click "New Layout" to start</p>
        </div>
      </div>
    );
  }

  const gridRef = useRef<HTMLDivElement>(null);
  const boundsRef = useRef<{ minX: number; maxX: number; minY: number; maxY: number } | null>(null);

  // Compute bounds and stats even when no layout (will be empty)
  const bounds = currentLayout?.grid.reduce(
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
  ) ?? { minX: GRID_SIZE, maxX: -1, minY: GRID_SIZE, maxY: -1 };

  boundsRef.current = bounds;
  const hasContent = bounds.maxX >= bounds.minX;
  const gridWidth = hasContent ? bounds.maxX - bounds.minX + 1 : GRID_SIZE;
  const gridHeight = hasContent ? bounds.maxY - bounds.minY + 1 : GRID_SIZE;

  const { totalCells, zoneCounts, floorArea, volume } = currentLayout
    ? calculateStats(currentLayout.grid, CEILING_HEIGHT)
    : { totalCells: 0, zoneCounts: {}, floorArea: 0, volume: 0 };
  const netHabitableCells = currentLayout ? getNetHabitableCells(currentLayout.grid) : 0;
  const netHabitableVolume = netHabitableCells * CEILING_HEIGHT;
  const netVolumePerPerson = currentLayout?.settings.crewSize > 0 ? netHabitableVolume / currentLayout.settings.crewSize : 0;

  // Compute highlighted cells from selected issue
  const highlightedCells = useMemo(() => {
    if (!currentLayout || !selectedIssueId) return new Set<string>();
    const issues = analyze(currentLayout);
    const issue = issues.find(i => i.id === selectedIssueId);
    if (!issue?.cells) return new Set<string>();
    return new Set(issue.cells.map(([r, c]) => `${r},${c}`));
  }, [currentLayout, selectedIssueId]);

  const getCellFromEvent = useCallback((e: React.PointerEvent<HTMLDivElement> | React.MouseEvent<HTMLDivElement>) => {
    if (!gridRef.current) return null;
    const rect = gridRef.current.getBoundingClientRect();
    const clientX = e.clientX;
    const clientY = e.clientY;
    const x = Math.floor((clientX - rect.left) / CELL_SIZE);
    const y = Math.floor((clientY - rect.top) / CELL_SIZE);

    if (hasContent) {
      return { x: x + (bounds?.minX ?? 0), y: y + (bounds?.minY ?? 0) };
    }
    return { x, y };
  }, [hasContent, bounds?.minX, bounds?.minY]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const cell = getCellFromEvent(e);
    if (!cell) return;

    if (currentLayout?.grid[cell.y]?.[cell.x] === 'void') return;

    const action = selectedZone ? 'paint' : 'erase';
    startPainting(cell.x, cell.y, action);

    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isPainting) return;
    const cell = getCellFromEvent(e);
    if (!cell) return;

    if (currentLayout?.grid[cell.y]?.[cell.x] === 'void') return;

    continuePainting(cell.x, cell.y);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isPainting) return;
    stopPainting();
    (e.target as HTMLElement).releasePointerCapture(e.pointerId);
  };

  const handlePointerLeave = () => {
    if (isPainting) stopPainting();
  };

  const handleContextMenu = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    const cell = getCellFromEvent(e);
    if (!cell) return;
    if (currentLayout?.grid[cell.y]?.[cell.x] === 'void') return;
    const { clearCell } = useLayoutStore.getState();
    clearCell(cell.x, cell.y);
  };

  // Render "no layout" state if no currentLayout
  if (!currentLayout) {
    return (
      <div className="flex-1 flex items-center justify-center bg-space-bg">
        <div className="text-center text-gray-500">
          <div className="text-6xl mb-4">🏠</div>
          <p className="text-lg">Click "New Layout" to start</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-space-bg overflow-auto">
      <div className="flex flex-wrap items-center gap-4 px-4 py-3 bg-space-card border-b border-space-border text-sm font-mono" data-onboarding="grid">
        <div className="flex items-center gap-2 text-space-orange">
          <span>📐</span>
          <span>Area: <strong>{floorArea.toLocaleString()}</strong> m²</span>
        </div>
        <div className="flex items-center gap-2 text-space-accent">
          <span>📦</span>
          <span>Volume: <strong>{volume.toLocaleString()}</strong> m³</span>
        </div>
        <div className="flex items-center gap-2 text-space-orange/80">
          <span>👥</span>
          <span>Vol/Person: <strong>{currentLayout.settings.crewSize > 0 ? (volume / currentLayout.settings.crewSize).toFixed(1) : 0}</strong> m³</span>
        </div>
        <div className="flex items-center gap-2 text-space-orange/80">
          <span>🏠</span>
          <span>Net Vol/Person: <strong>{netVolumePerPerson.toFixed(1)}</strong> m³</span>
        </div>
        <div className="flex-1 flex flex-wrap gap-2 justify-end" aria-label="Zone areas">
          {Object.entries(zoneCounts)
            .sort(([, a], [, b]) => b - a)
            .map(([zone, count]) => (
              <span
                key={zone}
                className="px-2 py-1 rounded text-xs border"
                style={{
                  backgroundColor: `${zone}20`,
                  borderColor: zone,
                  color: zone,
                }}
                title={`${zone}: ${count} m²`}
              >
                {zone.charAt(0).toUpperCase()}: {count}m²
              </span>
            ))}
          {Object.keys(zoneCounts).length === 0 && (
            <span className="text-gray-500 text-xs">No zones placed</span>
          )}
        </div>
      </div>

      <div
        ref={gridRef}
        className="relative flex-1 flex items-center justify-center p-4 touch-none"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerLeave}
        onPointerCancel={handlePointerLeave}
        onContextMenu={handleContextMenu}
        style={{
          touchAction: 'none',
        }}
      >
        <div
          className="grid gap-0"
          style={{
            gridTemplateColumns: `repeat(${gridWidth}, ${CELL_SIZE}px)`,
            gridTemplateRows: `repeat(${gridHeight}, ${CELL_SIZE}px)`,
            width: gridWidth * CELL_SIZE,
            height: gridHeight * CELL_SIZE,
          }}
        >
          {currentLayout.grid.map((row, y) =>
            row.map((zone: ZoneType | null | 'void', x) => {
              if (hasContent && (x < (bounds?.minX ?? 0) || x > (bounds?.maxX ?? 0) || y < (bounds?.minY ?? 0) || y > (bounds?.maxY ?? 0))) {
                return null;
              }
              return <GridCell key={`${x},${y}`} x={x} y={y} zone={zone} highlighted={highlightedCells.has(`${x},${y}`)} />;
            })
          )}
        </div>

        <div className="absolute inset-0 pointer-events-none border border-space-border/50" />
      </div>

      <Legend zoneCounts={zoneCounts} totalCells={totalCells} />
    </div>
  );
}

interface LegendProps {
  zoneCounts: Record<string, number>;
  totalCells: number;
}

function Legend({ zoneCounts, totalCells }: LegendProps) {
  const usedZones = Object.keys(zoneCounts).sort();

  if (usedZones.length === 0) return null;

  return (
    <div className="px-4 py-3 bg-space-card border-t border-space-border">
      <h4 className="text-xs font-medium text-space-orange uppercase tracking-wider mb-2">Legend</h4>
      <div className="flex flex-wrap gap-3 text-xs">
        {usedZones.map((zone) => {
          const count = zoneCounts[zone];
          const percentage = totalCells > 0 ? ((count / totalCells) * 100).toFixed(1) : '0';
          return (
            <div
              key={zone}
              className="flex items-center gap-2 px-2 py-1.5 rounded bg-space-bg border"
              style={{ borderColor: zone }}
            >
              <div
                className="w-3 h-3 rounded flex-shrink-0"
                style={{ backgroundColor: zone }}
              />
              <div className="flex flex-col min-w-0">
                <span className="font-medium capitalize truncate" style={{ color: zone }}>
                  {zone}
                </span>
                <span className="text-gray-400">{count} cells ({percentage}%)</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}