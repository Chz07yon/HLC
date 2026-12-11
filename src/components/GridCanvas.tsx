import { useLayoutStore } from '../store/useLayoutStore';
import { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { GridRenderer } from '../rendering/GridRenderer';
import { ToolManager, ToolType, getToolShortcut, getToolName, getToolCursor } from '../tools/GridTools';
import { PanZoomController, HoverCalculator, SelectionManager } from '../tools/GridInteraction';
import { computeNoiseOverlay, computeEgressOverlay, computeZoneAreaOverlay } from '../tools/GridOverlays';
import { GRID_SIZE, CELL_SIZE } from '../constants';
import { ZONE_COLORS, ZONE_LABELS, ZONE_ICONS } from '../constants';
import type { Layout, ZoneType, Settings, ToolState, Viewport, OverlayData, Selection, HoverInfo } from '../types';
import { OverlayType } from '../tools/GridOverlays';

export function GridCanvas() {
  const {
    currentLayout,
    selectedZone,
    isPainting,
    startPainting,
    continuePainting,
    stopPainting,
    setSelectedZone,
  } = useLayoutStore();

  // Refs
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<any>(null);
  const toolManagerRef = useRef<any>(null);
  const panZoomRef = useRef<any>(null);
  const hoverCalcRef = useRef<any>(null);
  const selectionManagerRef = useRef<any>(null);

  // State
  const [viewport, setViewport] = useState<Viewport>({ x: 0, y: 0, scale: 1 });
  const [activeTool, setActiveTool] = useState<ToolType>('brush');
  const [toolState, setToolState] = useState<ToolState | null>(null);
  const [overlayMode, setOverlayMode] = useState<OverlayType>('none');
  const [overlayData, setOverlayData] = useState<OverlayData | null>(null);
  const [hoverInfo, setHoverInfo] = useState<HoverInfo | null>(null);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [highlightedCells, setHighlightedCells] = useState<Set<string>>(new Set());
  const [showGridLines, setShowGridLines] = useState(true);
  const [zoneAreaInfos, setZoneAreaInfos] = useState<any[]>([]);

  // Initialize managers
  useEffect(() => {
    if (!canvasRef.current || !currentLayout) return;

    const canvas = canvasRef.current!;

    // Initialize renderer
    const renderer = new GridRenderer(canvasRef.current!, {
      cellSize: CELL_SIZE,
      showGridLines: true,
    });
    rendererRef.current = renderer;

    // Initialize tool manager
    const ToolManagerClass = (await import('../tools/GridTools')).ToolManager;
    const toolManager = new ToolManagerClass({
      grid: currentLayout.grid,
      settings: currentLayout.settings,
    });
    toolManagerRef.current = toolManager;

    // Initialize pan/zoom
    const PanZoomClass = (await import('../tools/GridInteraction')).PanZoomController;
    const panZoom = new PanZoomClass(
      canvas,
      { x: 0, y: 0, scale: 1 },
      (vp) => setViewport(vp)
    );
    panZoomRef.current = panZoom;

    // Initialize hover calculator
    const HoverCalcClass = (await import('../tools/GridInteraction')).HoverCalculator;
    const hoverCalc = new HoverCalcClass(currentLayout);
    hoverCalcRef.current = hoverCalc;

    // Initialize selection manager
    const SelectionManagerClass = (await import('../tools/GridInteraction')).SelectionManager;
    const selectionManager = new SelectionManagerClass();
    selectionManagerRef.current = selectionManager;

    // Initial fit to content
    panZoom.fitToContent(currentLayout, CELL_SIZE);

    // Compute initial overlays
    updateOverlays();

    // Cleanup
    return () => {
      // Cleanup if needed
    };
  }, [currentLayout]);

  // Update overlay data when layout or overlay mode changes
  const updateOverlays = useCallback(() => {
    if (!currentLayout) return;

    let newOverlayData: any = null;
    let newZoneAreaInfos: any[] = [];

    switch (overlayMode) {
      case 'noise':
        newOverlayData = computeNoiseOverlay(currentLayout);
        break;
      case 'egress':
        newOverlayData = computeEgressOverlay(currentLayout);
        break;
      case 'zoneArea':
        const result = computeZoneAreaOverlay(currentLayout);
        newOverlayData = result.overlay;
        newZoneAreaInfos = result.zoneInfos;
        break;
      default:
        newOverlayData = null;
    }

    setOverlayData(newOverlayData);
    setZoneAreaInfos(newZoneAreaInfos);
  }, [currentLayout, overlayMode]);

  // Handle canvas events
  const handlePointerDown = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!canvasRef.current || !currentLayout) return;

    const viewport = panZoomRef.current?.getViewport() || { x: 0, y: 0, scale: 1 };

    // Convert screen to grid coordinates
    const gridCoord = screenToGrid(e.clientX - canvasRef.current!.getBoundingClientRect().left, e.clientY - canvasRef.current!.getBoundingClientRect().top, viewport);
    if (!gridCoord) return;

    // Check if panning (middle mouse or shift+left)
    if (e.button === 1 || (e.button === 0 && e.shiftKey)) {
      // Let PanZoomController handle it
      return;
    }

    // Start tool
    const toolManager = toolManagerRef.current;
    if (toolManager) {
      const state = toolManager.onMouseDown(gridCoord.x, gridCoord.y, selectedZone);
      if (state) setToolState(state);
    }
  }, [currentLayout, selectedZone]);

  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!canvasRef.current || !currentLayout) return;

    const viewport = panZoomRef.current?.getViewport() || { x: 0, y: 0, scale: 1 };
    const gridCoord = screenToGrid(e.clientX - canvasRef.current!.getBoundingClientRect().left, e.clientY - canvasRef.current!.getBoundingClientRect().top, viewport);

    // Update hover info
    if (gridCoord && hoverCalcRef.current) {
      const hover = hoverCalcRef.current.getHoverInfo(gridCoord.x, gridCoord.y);
      setHoverInfo(hover);
    }

    // Update tool
    const toolManager = toolManagerRef.current;
    if (toolManager && toolManager.getCurrentTool() !== 'select') {
      const state = toolManager.onMouseMove(gridCoord?.x || 0, gridCoord?.y || 0, selectedZone);
      if (state) setToolState(state);
    }

    // Update selection
    if (gridCoord) {
      const selection = selectionManagerRef.current?.updateSelection(gridCoord.x, gridCoord.y);
      if (selection) setSelection(selection);
    }
  }, [selectedZone]);

  const handlePointerUp = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!currentLayout) return;

    const toolManager = toolManagerRef.current;
    if (toolManager) {
      const gridCoord = toolState?.currentX !== undefined ? { x: toolState.currentX, y: toolState.currentY } : null;
      const result = toolManager.onMouseUp(gridCoord?.x || 0, gridCoord?.y || 0, selectedZone);
      if (result) {
        // Update layout in store
        // This would require updating the store with the new grid
        setToolState(result.toolState);
      }
    }

    // End selection
    const selection = selectionManagerRef.current?.endSelection(0, 0);
    if (selection) setSelection(selection);

    setToolState(null);
  }, [selectedZone]);

  const handlePointerLeave = useCallback(() => {
    setHoverInfo(null);
    setToolState(null);
  }, []);

  // Screen to grid coordinate conversion
  function screenToGrid(screenX: number, screenY: number, viewport: Viewport): { x: number; y: number } | null {
    const worldX = (screenX - viewport.x) / viewport.scale;
    const worldY = (screenY - viewport.y) / viewport.scale;
    const x = Math.floor(worldX / CELL_SIZE);
    const y = Math.floor(worldY / CELL_SIZE);

    if (x < 0 || x >= GRID_SIZE || y < 0 || y >= GRID_SIZE) return null;
    return { x, y };
  }

  // Toolbar actions
  const setTool = useCallback((tool: ToolType) => {
    setActiveTool(tool);
    const toolManager = toolManagerRef.current;
    if (toolManager) {
      toolManager.setTool(tool);
    }
  }, []);

  const toggleGridLines = useCallback(() => {
    setShowGridLines(prev => !prev);
    rendererRef.current?.setShowGridLines(!showGridLines);
  }, [showGridLines]);

  const zoomIn = useCallback(() => {
    panZoomRef.current?.zoomIn();
  }, []);

  const zoomOut = useCallback(() => {
    panZoomRef.current?.zoomOut();
  }, []);

  const resetZoom = useCallback(() => {
    panZoomRef.current?.resetZoom();
  }, []);

  const fitToContent = useCallback(() => {
    panZoomRef.current?.fitToContent(currentLayout!, CELL_SIZE);
  }, [currentLayout]);

  const resetView = useCallback(() => {
    panZoomRef.current?.resetZoom();
  }, []);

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

  const bounds = currentLayout.grid.reduce(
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

  const canvasWidth = gridWidth * CELL_SIZE * viewport.scale;
  const canvasHeight = gridHeight * CELL_SIZE * viewport.scale;

  return (
    <div className="flex-1 flex flex-col bg-space-bg overflow-auto relative">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-4 px-4 py-3 bg-space-card border-b border-space-border">
        {/* Tools */}
        <div className="flex items-center gap-1 bg-space-bg border border-space-border rounded-lg p-1">
          {(['brush', 'rectangle', 'flood', 'line', 'eraser', 'select'] as const).map((tool) => (
            <button
              key={tool}
              onClick={() => setTool(tool)}
              className={`p-2 rounded transition-colors ${activeTool === tool
                ? 'bg-space-accent/30 border-2 border-space-accent text-space-accent'
                : 'text-gray-400 hover:text-white hover:bg-space-bg/50'}`}
              title={`${getToolName(tool)} (${getToolShortcut(tool)})`}
              style={{ cursor: getToolCursor(tool) }}
            >
              {getToolIcon(tool)}
            </button>
          ))}
        </div>

        <div className="w-px h-8 bg-space-border mx-2" />

        {/* Overlay Toggles */}
        <div className="flex items-center gap-1 bg-space-bg border border-space-border rounded-lg p-1">
          <span className="text-xs text-gray-400 px-2">Overlays:</span>
          {(['none', 'noise', 'egress', 'zoneArea'] as OverlayType[]).map((mode) => (
            <button
              key={mode}
              onClick={() => {
                setOverlayMode(mode);
              }}
              className={`px-3 py-1.5 text-xs rounded transition-colors ${
                overlayMode === mode
                  ? 'bg-space-accent/30 border-2 border-space-accent text-space-accent'
                  : 'text-gray-400 hover:text-white hover:bg-space-bg/50'
              }`}
            >
              {getOverlayLabel(mode)}
            </button>
          ))}
        </div>

        <div className="w-px h-8 bg-space-border mx-2" />

        {/* View Controls */}
        <div className="flex items-center gap-1 bg-space-bg border border-space-border rounded-lg p-1">
          <button onClick={zoomOut} className="p-2 text-gray-400 hover:text-white hover:bg-space-bg/50 rounded transition-colors" title="Zoom Out (-)">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12H9m12 0a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
          </button>
          <span className="px-2 text-xs font-mono text-gray-300">{Math.round(viewport.scale * 100)}%</span>
          <button onClick={zoomIn} className="p-2 text-gray-400 hover:text-white hover:bg-space-bg/50 rounded transition-colors" title="Zoom In (+)">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" /></svg>
          </button>
          <button onClick={resetZoom} className="p-2 text-gray-400 hover:text-white hover:bg-space-bg/50 rounded transition-colors" title="Reset Zoom (0)">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
          </button>
          <button onClick={fitToContent} className="p-2 text-gray-400 hover:text-white hover:bg-space-bg/50 rounded transition-colors" title="Fit to Habitat (F)">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></svg>
          </button>
          <button onClick={toggleGridLines} className={`p-2 transition-colors ${showGridLines ? 'text-space-accent bg-space-accent/20' : 'text-gray-400 hover:text-white hover:bg-space-bg/50'} rounded`} title="Toggle Grid Lines (G)">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
          </button>
        </div>

        <div className="flex-1" />

        {/* Zoom Display */}
        <div className="flex items-center gap-2 text-xs text-gray-400">
          <span>Pan: Space+Drag | Zoom: Wheel</span>
        </div>
      </div>

      {/* Overlay Legend */}
      {overlayData && overlayData.legend && overlayData.legend.length > 0 && (
        <div className="px-4 py-2 bg-space-bg border-b border-space-border">
          <div className="flex items-center gap-4 text-xs">
            <span className="text-gray-400">Legend:</span>
            {overlayData.legend.map((item, i) => (
              <div key={i} className="flex items-center gap-1">
                <div className="w-4 h-4 rounded" style={{ backgroundColor: item.color }} />
                <span className="text-gray-300">{item.label}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Zone Area Info */}
      {zoneAreaInfos.length > 0 && (
        <div className="px-4 py-2 bg-space-bg border-b border-space-border">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-gray-400">Zone Areas:</span>
            {zoneAreaInfos.map((info) => (
              <span key={info.zone} className={`px-2 py-1 rounded text-xs ${getAdequacyColor(info.adequacy)}`}>
                {info.zone}: {info.currentArea}/{info.requiredArea}m²
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Canvas */}
      <div
        className="relative flex-1 flex items-center justify-center p-4 touch-none"
        style={{ touchAction: 'none' }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerLeave}
        onContextMenu={(e) => e.preventDefault()}
      >
        <canvas
          ref={canvasRef}
          width={canvasWidth}
          height={canvasHeight}
          style={{
            cursor: getToolCursor(activeTool),
            imageRendering: 'pixelated',
          }}
        />

        {/* Viewport indicator */}
        <div className="absolute bottom-4 right-4 bg-space-bg/90 border border-space-border rounded px-3 py-2 text-xs text-gray-400 font-mono">
          {Math.round(viewport.x)} / {Math.round(viewport.y)} @ {Math.round(viewport.scale * 100)}%
        </div>
      </div>

      {/* Hover Tooltip */}
      {hoverInfo && (
        <HoverTooltip info={hoverInfo} />
      )}

      {/* Zone Area Legend */}
      {overlayMode === 'zoneArea' && zoneAreaInfos.length > 0 && (
        <ZoneAreaLegend infos={zoneAreaInfos} />
      )}
    </div>
  );
}

// Helper components
function getToolIcon(tool: string) {
  switch (tool) {
    case 'brush': return <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21a4 4 0 01-4-4V5a2 2 0 012-2h6.5a2 2 0 011.93 1.5l2.293 2.293a1 1 0 001.414 0l2.326-2.327a1 1 0 011.414 0l2.293 2.293a1 1 0 001.414 0l2.293 2.293a1 1 0 001.414 0l2.293 2.293a1 1 0 001.414 0l1.586 1.586a2 2 0 010 2.828l-8.586 8.586A4 4 0 015 21H3a2 2 0 01-2-2v-1z" /></svg>;
    case 'rectangle': return <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.2A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.2A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" /></svg>;
    case 'flood': return <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19.428 15.428c-2.67-2.67-6.93-2.67-9.598 0l-4.244 4.244a1.5 1.5 0 01-2.122 0l-1.586-1.586a1.5 1.5 0 010-2.12l4.244-4.244c2.67-2.67 6.93-2.67 9.598 0l4.244 4.244a1.5 1.5 0 010 2.12l-1.586 1.586a1.5 1.5 0 01-2.12 0l-4.244-4.244z" /></svg>;
    case 'line': return <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4.475 4.475a2 2 0 000 2.828l4.475 4.475a4 4 0 005.656 0l4.475-4.475a2 2 0 000-2.828l-4.475-4.475z" /></svg>;
    case 'eraser': return <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>;
    case 'select': return <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 6l3 1m0 0l-3 9a5.002 5.002 0 006.001 0M6 7l3 9M6 7l6-2m6 2l3-1m-3 1l-3 9a5.002 5.002 0 006.001 0M18 7l3 9m-3-9l6-2m0 0v2m0 16V5m0 16H9m3 0h3" /></svg>;
    default: return <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>;
  }
}

function getToolName(tool: string) {
  switch (tool) {
    case 'brush': return 'Brush';
    case 'rectangle': return 'Rectangle';
    case 'flood': return 'Flood Fill';
    case 'line': return 'Line';
    case 'eraser': return 'Eraser';
    case 'select': return 'Select/Move';
    default: return 'Unknown';
  }
}

function getToolShortcut(tool: string) {
  switch (tool) {
    case 'brush': return 'B';
    case 'rectangle': return 'R';
    case 'flood': return 'F';
    case 'line': return 'L';
    case 'eraser': return 'E';
    case 'select': return 'V';
    default: return '';
  }
}

function getToolCursor(tool: string) {
  switch (tool) {
    case 'brush': return 'crosshair';
    case 'rectangle': return 'crosshair';
    case 'flood': return 'cell';
    case 'line': return 'crosshair';
    case 'eraser': return 'cell';
    case 'select': return 'grab';
    default: return 'default';
  }
}

function getOverlayLabel(mode: string) {
  switch (mode) {
    case 'none': return 'None';
    case 'noise': return 'Noise 🔊';
    case 'egress': return 'Egress 🚪';
    case 'zoneArea': return 'Zone Area 📊';
    default: return mode;
  }
}

function getAdequacyColor(adequacy: string) {
  switch (adequacy) {
    case 'excellent': return 'bg-green-900/50 text-green-300 border border-green-700';
    case 'good': return 'bg-green-800/50 text-green-400 border border-green-700';
    case 'warning': return 'bg-yellow-900/50 text-yellow-300 border border-yellow-700';
    case 'critical': return 'bg-red-900/50 text-red-300 border border-red-700';
    default: return 'bg-gray-800/50 text-gray-400';
  }
}

function getAdequacyLabel(adequacy: string) {
  switch (adequacy) {
    case 'excellent': return '✓ Excellent';
    case 'good': return '✓ Good';
    case 'warning': return '⚠ Warning';
    case 'critical': return '🔴 Critical';
    default: return adequacy;
  }
}

function getOverlayLabel(mode: string) {
  switch (mode) {
    case 'none': return 'None';
    case 'noise': return 'Noise 🔊';
    case 'egress': return 'Egress 🚪';
    case 'zoneArea': return 'Zone Area 📊';
    default: return mode;
  }
}

function HoverTooltip({ info }: { info: HoverInfo }) {
  const lines = [
    `Cell: ${info.x}, ${info.y}`,
    `Zone: ${info.zone ? ZONE_LABELS[info.zone] : 'Empty'}`,
  ];

  if (info.distanceToExit !== null) {
    lines.push(`Exit Distance: ${info.distanceToExit}m`);
  }
  if (info.noiseLevel !== null) {
    lines.push(`Noise Level: ${info.noiseLevel.toFixed(2)}`);
  }

  return (
    <div className="fixed z-50 bg-space-card border border-space-border rounded px-3 py-2 text-xs text-gray-300 shadow-lg pointer-events-none">
      {lines.map((line, i) => (
        <div key={i} className="whitespace-nowrap">{line}</div>
      ))}
    </div>
  );
}

function ZoneAreaLegend({ infos }: { infos: any[] }) {
  return (
    <div className="fixed bottom-4 left-4 z-40 bg-space-card border border-space-border rounded-lg p-3 max-w-xs">
      <div className="text-xs font-medium text-space-orange mb-2">Zone Area Adequacy</div>
      <div className="space-y-1">
        {infos.map((info) => (
          <div key={info.zone} className="flex items-center gap-2">
            <div className="w-3 h-3 rounded" style={{ backgroundColor: ZONE_COLORS[info.zone] }} />
            <span className={`text-xs ${getAdequacyColor(info.adequacy)} px-2 py-0.5 rounded`}>
              {info.zone}: {info.currentArea}/{info.requiredArea}m² {getAdequacyLabel(info.adequacy)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default GridCanvas;