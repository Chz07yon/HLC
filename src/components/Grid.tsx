import { useLayoutStore } from '../store/useLayoutStore';
import { GRID_SIZE, CELL_SIZE, CEILING_HEIGHT, ZONE_COLORS, ZONE_ICONS, ZONE_LABELS } from '../constants';
import type { ZoneType } from '../types';
import { calculateStats, clientToCell } from '../utils/gridUtils';
import { useCallback, useRef, useMemo, useEffect, memo } from 'react';

const TOOL_LABELS: Record<string, string> = {
  brush: 'Brush',
  rectangle: 'Rectangle',
  fill: 'Fill',
  line: 'Line',
  eraser: 'Eraser',
  select: 'Select',
};

const TOOL_SHORTCUTS: Record<string, string> = {
  brush: 'B',
  rectangle: 'R',
  fill: 'F',
  line: 'L',
  eraser: 'E',
  select: 'V',
};

const TOOL_CURSORS: Record<string, string> = {
  brush: 'crosshair',
  rectangle: 'crosshair',
  fill: 'crosshair',
  line: 'crosshair',
  eraser: 'crosshair',
  select: 'crosshair',
};

interface GridCellHoverProps {
  x: number;
  y: number;
  zone: ZoneType | null | 'void';
  hovered: boolean;
  selectedZone: ZoneType | null;
  selected: boolean;
}

const GridCellHover = memo(function GridCellHover({ x, y, zone, hovered, selectedZone }: GridCellHoverProps) {
  const highlightedCells = useLayoutStore((state) => state.highlightedCells);
  const selectedCells = useLayoutStore((state) => state.selectedCells);
  const isVoid = zone === 'void';

  let backgroundColor: string;
  let icon: string;
  let label: string;

  if (isVoid) {
    backgroundColor = ZONE_COLORS.void;
    icon = ZONE_ICONS.void;
    label = ZONE_LABELS.void;
  } else if (zone) {
    backgroundColor = ZONE_COLORS[zone];
    icon = ZONE_ICONS[zone];
    label = ZONE_LABELS[zone];
  } else {
    backgroundColor = ZONE_COLORS.null;
    icon = ZONE_ICONS.null;
    label = ZONE_LABELS.null;
  }

  const isSelectedCell = selectedCells.has(`${x},${y}`);
  const isSelectedZone = selectedZone && zone === selectedZone;
  const isHighlighted = highlightedCells.has(`${y},${x}`);

  return (
    <div
      className={`relative w-full h-full transition-all duration-100 ${
        isVoid
          ? 'cursor-not-allowed opacity-50'
          : 'cursor-crosshair'
      } ${isSelectedCell ? 'ring-2 ring-blue-500 ring-offset-2 ring-offset-space-bg' : ''}${
        isSelectedZone ? 'ring-2 ring-white ring-offset-2 ring-offset-space-bg' : ''}${
        isHighlighted ? 'ring-2 ring-yellow-500 ring-offset-2 ring-offset-space-bg' : ''
      }`}
      style={{
        backgroundColor: zone ? backgroundColor : backgroundColor + '40',
        borderColor: zone ? 'transparent' : '#333344',
        borderWidth: zone ? 0 : 1,
        borderStyle: 'solid',
        ...(hovered && {
          backgroundColor: hovered && selectedZone
            ? ZONE_COLORS[selectedZone] + '80'
            : hovered && selectedZone === null && !isVoid
              ? '#4a90d980'
              : hovered && selectedZone === null && isVoid
                ? '#4a90d980'
                : backgroundColor,
        }),
      }}
      title={isVoid ? 'Void - cannot paint' : `${label} at ${x},${y}`}
      data-cell={`${x},${y}`}
    >
      <span className="text-xs opacity-80 pointer-events-none">{icon}</span>
      {zone && !isVoid && (
        <div className="absolute -top-10 left-1/2 -translate-x-1/2 px-2 py-1 bg-space-card border border-space-border rounded text-xs whitespace-nowrap opacity-0 transition-opacity pointer-events-none z-10">
          {label}
        </div>
      )}
      {hovered && selectedZone && zone !== selectedZone && zone !== null && zone !== 'void' && (
        <div className="absolute inset-0 border-2 border-white/50 rounded pointer-events-none" />
      )}
      {hovered && selectedZone === null && !isVoid && (
        <div className="absolute inset-0 border-2 border-red-500/50 rounded pointer-events-none" />
      )}
    </div>
  );
});

GridCellHover.displayName = 'GridCellHover';

interface ToolbarProps {
  tool: string;
  zone: ZoneType | null;
}

function Toolbar({ tool, zone }: ToolbarProps) {
  const label = TOOL_LABELS[tool] || tool;
  const shortcut = TOOL_SHORTCUTS[tool] || '';
  const zoneName = zone ? zone.charAt(0).toUpperCase() + zone.slice(1) : 'Eraser';
  const color = ZONE_COLORS[zone ?? 'null'];

  return (
    <div className="absolute -top-10 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1 px-3 py-2 bg-space-card border border-space-border rounded-lg shadow-lg z-20">
      <div className="flex items-center gap-2">
        <span className="text-xs font-medium text-space-orange">{label}</span>
        <span className="text-xs text-gray-400 bg-space-bg px-1 rounded">⌨️ {shortcut}</span>
      </div>
      <div className="flex items-center gap-2">
        <span className="text-xs text-gray-400">Zone:</span>
        <span className="px-2 py-0.5 rounded text-xs font-mono" style={{ backgroundColor: color, color: '#fff' }}>
          {zoneName}
        </span>
      </div>
    </div>
  );
}

export function Grid() {
  const {
    currentLayout,
    selectedZone,
    isPainting,
    startPainting,
    continuePainting,
    stopPainting,
    hoveredCell,
    setHoveredCell,
    clearHoveredCell,
    currentTool,
    setCurrentTool,
    selectedCells,
    setSelectedCells,
    clearSelection,
    setSelectedZone,
    deleteSelectedCells,
  } = useLayoutStore();

  // Ref to the inner grid element (the cells container), NOT the padded wrapper.
  const gridRef = useRef<HTMLDivElement>(null);
  const debounceTimeoutRef = useRef<number | null>(null);
  const pendingCellRef = useRef<{ x: number; y: number } | null>(null);

  // Compute bounds and dimensions
  const bounds = useMemo(() => {
    if (!currentLayout) {
      return { minX: GRID_SIZE, maxX: -1, minY: GRID_SIZE, maxY: -1 };
    }
    return currentLayout.grid.reduce(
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
  }, [currentLayout]);

  const hasContent = bounds.maxX >= bounds.minX;
  const gridWidth = hasContent ? bounds.maxX - bounds.minX + 1 : GRID_SIZE;
  const gridHeight = hasContent ? bounds.maxY - bounds.minY + 1 : GRID_SIZE;

  const { totalCells, zoneCounts, floorArea, volume } = useMemo(
    () => calculateStats(currentLayout?.grid ?? [], CEILING_HEIGHT),
    [currentLayout]
  );

  const getCellFromEvent = useCallback(
    (e: React.PointerEvent<HTMLDivElement> | React.MouseEvent<HTMLDivElement>) => {
      if (!gridRef.current || !currentLayout) return null;
      const rect = gridRef.current.getBoundingClientRect();
      return clientToCell(rect, e.clientX, e.clientY, CELL_SIZE, bounds);
    },
    [bounds, currentLayout]
  );

  // Debounced continue painting - batches rapid pointer moves
  const debouncedContinuePainting = useCallback(
    (cell: { x: number; y: number }) => {
      pendingCellRef.current = cell;

      if (debounceTimeoutRef.current !== null) {
        clearTimeout(debounceTimeoutRef.current);
      }

      debounceTimeoutRef.current = window.setTimeout(() => {
        if (pendingCellRef.current) {
          continuePainting(pendingCellRef.current.x, pendingCellRef.current.y);
          pendingCellRef.current = null;
        }
        debounceTimeoutRef.current = null;
      }, 16); // ~60fps
    }, [continuePainting]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (debounceTimeoutRef.current !== null) {
        clearTimeout(debounceTimeoutRef.current);
      }
    };
  }, []);

  // Keyboard shortcuts
  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'b') setCurrentTool('brush');
    else if (e.key === 'r') setCurrentTool('rectangle');
    else if (e.key === 'f') setCurrentTool('fill');
    else if (e.key === 'l') setCurrentTool('line');
    else if (e.key === 'e') setCurrentTool('eraser');
    else if (e.key === 'v') setCurrentTool('select');
    else if (e.key === 'Escape') clearSelection();
    else if (e.key === 'Delete' || e.key === 'Backspace') {
      deleteSelectedCells();
    } else if (e.key === 'a' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      const { currentLayout: cl } = useLayoutStore.getState();
      if (cl) {
        const cells: [number, number][] = [];
        for (let yy = 0; yy < cl.grid.length; yy++) {
          for (let xx = 0; xx < cl.grid[yy].length; xx++) {
            if (cl.grid[yy][xx] !== 'void' && cl.grid[yy][xx] !== null) {
              cells.push([xx, yy]);
            }
          }
        }
        setSelectedCells(cells);
      }
    } else if (e.key >= '1' && e.key <= '9') {
      const zoneMap: Record<string, ZoneType> = {
        '1': 'sleep',
        '2': 'exercise',
        '3': 'hygiene',
        '4': 'food',
        '5': 'work',
        '6': 'medical',
        '7': 'storage',
        '8': 'exit',
        '9': 'eclss',
      };
      const zone = zoneMap[e.key];
      if (zone) setSelectedZone(zone);
    }
  };

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedZone, setSelectedCells, setCurrentTool, clearSelection, deleteSelectedCells, setSelectedZone]);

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

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const cell = getCellFromEvent(e);
    if (!cell) return;

    if (currentTool === 'select') {
      setSelectedCells([[cell.x, cell.y]]);
    } else {
      if (currentLayout.grid[cell.y]?.[cell.x] === 'void') return;

      const action = selectedZone ? 'paint' : 'erase';
      startPainting(cell.x, cell.y, action);

      (e.target as HTMLElement).setPointerCapture(e.pointerId);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const cell = getCellFromEvent(e);
    if (cell) {
      setHoveredCell(cell.x, cell.y);
    }
    if (!isPainting) return;
    if (!cell) return;

    if (currentLayout.grid[cell.y]?.[cell.x] === 'void') return;

    debouncedContinuePainting(cell);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isPainting) return;
    // Flush any pending paint
    if (pendingCellRef.current) {
      continuePainting(pendingCellRef.current.x, pendingCellRef.current.y);
      pendingCellRef.current = null;
    }
    if (debounceTimeoutRef.current !== null) {
      clearTimeout(debounceTimeoutRef.current);
      debounceTimeoutRef.current = null;
    }
    stopPainting();
    clearSelection();
    (e.target as HTMLElement).releasePointerCapture(e.pointerId);
  };

  const handlePointerLeave = () => {
    clearHoveredCell();
    if (isPainting) {
      // Flush any pending paint before stopping
      if (pendingCellRef.current) {
        continuePainting(pendingCellRef.current.x, pendingCellRef.current.y);
        pendingCellRef.current = null;
      }
      if (debounceTimeoutRef.current !== null) {
        clearTimeout(debounceTimeoutRef.current);
        debounceTimeoutRef.current = null;
      }
      stopPainting();
    }
  };

  const handleContextMenu = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    const cell = getCellFromEvent(e);
    if (!cell) return;
    if (currentLayout.grid[cell.y]?.[cell.x] === 'void') return;
    const { clearCell } = useLayoutStore.getState();
    clearCell(cell.x, cell.y);
  };

  const cursorStyle = TOOL_CURSORS[currentTool] || 'crosshair';

  // Default to Sleep zone when none is selected
  const defaultSelectedZone = selectedZone ?? 'sleep';

  return (
    <div className="flex-1 flex flex-col bg-space-bg overflow-auto">
      <div className="flex flex-wrap items-center gap-4 px-4 py-3 bg-space-card border-b border-space-border text-sm font-mono">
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
        <div className="flex-1 flex flex-wrap gap-2 justify-end" aria-label="Zone areas">
          {Object.entries(zoneCounts)
            .sort(([, a], [, b]) => b - a)
            .map(([zone, count]) => (
              <span
                key={zone}
                className="px-2 py-1 rounded text-xs border"
                style={{
                  backgroundColor: `${ZONE_COLORS[zone] || zone}20`,
                  borderColor: ZONE_COLORS[zone] || zone,
                  color: ZONE_COLORS[zone] || zone,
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

      {/* Hint when no zone is selected */}
      {!selectedZone && (
        <div className="p-3 bg-space-card border-l-4 border-space-orange rounded-lg text-xs text-gray-400 my-4">
          Pick a zone, then click and drag to paint.
        </div>
      )}

      <div
        className="relative flex-1 flex items-center justify-center p-4 touch-none"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerLeave}
        onPointerCancel={handlePointerLeave}
        onContextMenu={handleContextMenu}
        style={{
          touchAction: 'none',
          cursor: cursorStyle,
        }}
      >
        {/* Inner grid element: ref goes here so getBoundingClientRect maps 1:1 to cells */}
        <div
          ref={gridRef}
          data-grid="inner"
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
              if (hasContent && (x < bounds.minX || x > bounds.maxX || y < bounds.minY || y > bounds.maxY)) {
                return null;
              }
              const isHovered = hoveredCell?.x === x && hoveredCell?.y === y;
              const isSelectedCell = selectedCells.has(`${x},${y}`);
              return (
                <GridCellHover
                  key={`${x},${y}`}
                  x={x}
                  y={y}
                  zone={zone}
                  hovered={isHovered}
                  selectedZone={defaultSelectedZone}
                  selected={isSelectedCell}
                />
              );
            })
          )}
        </div>

        <div className="absolute inset-0 pointer-events-none border border-space-border/50" />
      </div>

      <Toolbar tool={currentTool} zone={defaultSelectedZone} />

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
          const color = ZONE_COLORS[zone];
          return (
            <div
              key={zone}
              className="flex items-center gap-2 px-2 py-1.5 rounded bg-space-bg border"
              style={{ borderColor: color }}
            >
              <div
                className="w-3 h-3 rounded flex-shrink-0"
                style={{ backgroundColor: color }}
              />
              <div className="flex flex-col min-w-0">
                <span className="font-medium capitalize truncate" style={{ color: color }}>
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
