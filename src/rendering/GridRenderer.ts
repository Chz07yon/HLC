import type { Layout, ZoneType, Settings } from '../types';
import { GRID_SIZE, CELL_SIZE, ZONE_COLORS, ZONE_LABELS, ZONE_ICONS } from '../constants';
import { getAllZoneCells, getExitCells, multiSourceBFSWithOptions } from '../rules';
import { CEILING_HEIGHT } from '../constants';

// ============================================================================
// Types
// ============================================================================

export interface Viewport {
  x: number;
  y: number;
  scale: number;
}

export interface OverlayData {
  type: 'none' | 'noise' | 'egress' | 'zoneArea';
  cellValues: Map<string, number>; // key: "x,y", value: normalized 0-1
  minValue: number;
  maxValue: number;
}

export interface Selection {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface HoverInfo {
  x: number;
  y: number;
  zone: ZoneType | null | 'void';
  distanceToExit: number | null;
  noiseLevel: number | null;
}

export interface ToolState {
  type: 'brush' | 'rectangle' | 'flood' | 'line' | 'eraser' | 'select';
  startX?: number;
  startY?: number;
  currentX?: number;
  currentY?: number;
  previewCells?: [number, number][];
}

export interface GridRendererConfig {
  canvas: HTMLCanvasElement;
  cellSize: number;
  showGridLines: boolean;
  gridLineColor: string;
  gridLineWidth: number;
}

// ============================================================================
// Color Utilities
// ============================================================================

function hexToRgb(hex: string): [number, number, number] {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result
    ? [parseInt(result[1], 16), parseInt(result[2], 16), parseInt(result[3], 16)]
    : [128, 128, 128];
}

function interpolateColor(color1: string, color2: string, t: number): string {
  const [r1, g1, b1] = hexToRgb(color1);
  const [r2, g2, b2] = hexToRgb(color2);
  const r = Math.round(r1 + (r2 - r1) * t);
  const g = Math.round(g1 + (g2 - g1) * t);
  const b = Math.round(b1 + (b2 - b1) * t);
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}

// ============================================================================
// Heatmap Color Scales
// ============================================================================

const NOISE_COLORS = [
  '#00441b', // dark green (low)
  '#238b45', // green
  '#66c2a4', // teal
  '#fdd49e', // yellow
  '#fdae6b', // orange
  '#fd8d3c', // dark orange
  '#f03b20', // red
  '#bd0026', // dark red (high)
];

const EGRESS_COLORS = [
  '#006d2c', // dark green (close)
  '#2ca25f', // green
  '#66c2a4', // teal
  '#fdd49e', // yellow
  '#fdae6b', // orange
  '#fd8d3c', // dark orange
  '#f03b20', // red
  '#bd0026', // dark red (far)
];

const ZONE_AREA_COLORS = [
  '#bd0026', // red (critical - insufficient)
  '#f03b20', // red
  '#fd8d3c', // orange (warning - low)
  '#fdae6b', // light orange
  '#fdd49e', // yellow
  '#66c2a4', // teal (adequate)
  '#238b45', // green (good)
  '#00441b', // dark green (excellent)
];

function getColorForValue(colors: string[], value: number, min: number, max: number): string {
  if (max <= min) return colors[0];
  const t = Math.max(0, Math.min(1, (value - min) / (max - min)));
  const index = t * (colors.length - 1);
  const lower = Math.floor(index);
  const upper = Math.ceil(index);
  if (lower === upper) return colors[lower];
  const t2 = index - lower;
  return interpolateColor(colors[lower], colors[upper], t2);
}

// ============================================================================
// GridRenderer Class
// ============================================================================

export class GridRenderer {
  private ctx: CanvasRenderingContext2D;
  private config: GridRendererConfig;
  private offscreenCanvas: OffscreenCanvas | null = null;
  private offscreenCtx: OffscreenCanvasRenderingContext2D | null = null;
  private needsRedraw = true;

  constructor(canvas: HTMLCanvasElement, config: Partial<GridRendererConfig> = {}) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not get 2D context');
    this.ctx = ctx;

    this.config = {
      cellSize: CELL_SIZE,
      showGridLines: true,
      gridLineColor: '#333344',
      gridLineWidth: 1,
      ...config,
    };

    // Try to create offscreen canvas for double buffering
    try {
      this.offscreenCanvas = new OffscreenCanvas(1, 1);
      this.offscreenCtx = this.offscreenCanvas.getContext('2d');
    } catch {
      // OffscreenCanvas not supported, will use direct rendering
    }
  }

  setCellSize(size: number): void {
    this.config.cellSize = size;
    this.needsRedraw = true;
  }

  setViewport(viewport: Viewport): void {
    this.needsRedraw = true;
  }

  setShowGridLines(show: boolean): void {
    this.config.showGridLines = show;
    this.needsRedraw = true;
  }

  // ============================================================================
  // Coordinate Conversion
  // ============================================================================

  screenToWorld(screenX: number, screenY: number, viewport: Viewport): { x: number; y: number } {
    const worldX = (screenX - viewport.x) / viewport.scale;
    const worldY = (screenY - viewport.y) / viewport.scale;
    return { x: worldX, y: worldY };
  }

  worldToScreen(worldX: number, worldY: number, viewport: Viewport): { x: number; y: number } {
    const screenX = worldX * viewport.scale + viewport.x;
    const screenY = worldY * viewport.scale + viewport.y;
    return { x: screenX, y: screenY };
  }

  screenToGrid(screenX: number, screenY: number, viewport: Viewport): { x: number; y: number } {
    const world = this.screenToWorld(screenX, screenY, viewport);
    return {
      x: Math.floor(world.x / this.config.cellSize),
      y: Math.floor(world.y / this.config.cellSize),
    };
  }

  // ============================================================================
  // Main Render Function
  // ============================================================================

  render(
    layout: Layout,
    viewport: Viewport,
    overlayData: OverlayData | null,
    selection: Selection | null,
    toolState: ToolState | null,
    hoverInfo: HoverInfo | null,
    highlightedCells: Set<string>
  ): void {
    const { grid, settings } = layout;
    const { cellSize } = this.config;

    // Calculate grid bounds
    const bounds = this.calculateBounds(grid);
    const hasContent = bounds.maxX >= bounds.minX;
    const gridWidth = hasContent ? bounds.maxX - bounds.minX + 1 : GRID_SIZE;
    const gridHeight = hasContent ? bounds.maxY - bounds.minY + 1 : GRID_SIZE;

    // Calculate canvas size
    const canvasWidth = gridWidth * this.config.cellSize * viewport.scale;
    const canvasHeight = gridHeight * this.config.cellSize * viewport.scale;

    // Resize canvas if needed
    if (this.ctx.canvas.width !== canvasWidth || this.ctx.canvas.height !== canvasHeight) {
      this.ctx.canvas.width = canvasWidth;
      this.ctx.canvas.height = canvasHeight;
      this.needsRedraw = true;
    }

    // Clear canvas
    this.ctx.clearRect(0, 0, canvasWidth, canvasHeight);

    // Save context and apply viewport transform
    this.ctx.save();
    this.ctx.translate(viewport.x, viewport.y);
    this.ctx.scale(viewport.scale, viewport.scale);

    // Draw layers in order
    this.drawGridBackground(bounds, gridWidth, gridHeight);
    this.drawZones(grid, bounds, hasContent);
    this.drawOverlay(overlayData, bounds, hasContent);
    this.drawZoneLabels(layout, bounds, hasContent, viewport);
    this.drawGridLines(bounds, gridWidth, gridHeight);
    this.drawSelection(selection);
    this.drawToolPreview(toolState);
    this.drawHighlightedCells(highlightedCells, bounds, hasContent);
    this.drawHoverInfo(hoverInfo, viewport);

    this.ctx.restore();

    this.needsRedraw = false;
  }

  // ============================================================================
  // Layer Drawing Functions
  // ============================================================================

  private calculateBounds(grid: (ZoneType | null | 'void')[][]): { minX: number; maxX: number; minY: number; maxY: number } {
    let minX = GRID_SIZE, maxX = -1, minY = GRID_SIZE, maxY = -1;
    for (let y = 0; y < GRID_SIZE; y++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        if (grid[y][x] !== 'void') {
          minX = Math.min(minX, x);
          maxX = Math.max(maxX, x);
          minY = Math.min(minY, y);
          maxY = Math.max(maxY, y);
        }
      }
    }
    return { minX, maxX, minY, maxY };
  }

  private drawGridBackground(bounds: { minX: number; maxX: number; minY: number; maxY: number }, gridWidth: number, gridHeight: number): void {
    // Draw void background
    this.ctx.fillStyle = '#0a0a0f';
    this.ctx.fillRect(0, 0, GRID_SIZE * this.config.cellSize, GRID_SIZE * this.config.cellSize);

    // Draw habitat background
    this.ctx.fillStyle = '#1e1e2e';
    this.ctx.fillRect(
      0,
      0,
      GRID_SIZE * this.config.cellSize,
      GRID_SIZE * this.config.cellSize
    );
  }

  private drawZones(grid: (ZoneType | null | 'void')[][], bounds: { minX: number; maxX: number; minY: number; maxY: number }, hasContent: boolean): void {
    const { cellSize } = this.config;

    for (let y = 0; y < GRID_SIZE; y++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        if (hasContent && (x < bounds.minX || x > bounds.maxX || y < bounds.minY || y > bounds.maxY)) {
          continue;
        }

        const zone = grid[y][x];
        if (zone === 'void') continue;

        const screenX = x * cellSize;
        const screenY = y * cellSize;

        if (zone) {
          // Filled cell
          this.ctx.fillStyle = ZONE_COLORS[zone] || '#1e1e2e';
          this.ctx.fillRect(screenX, screenY, cellSize, cellSize);

          // Draw icon
          this.ctx.font = `${cellSize * 0.6}px Arial`;
          this.ctx.textAlign = 'center';
          this.ctx.textBaseline = 'middle';
          this.ctx.fillStyle = '#ffffff';
          this.ctx.fillText(
            ZONE_ICONS[zone] || '?',
            screenX + cellSize / 2,
            screenY + cellSize / 2 + cellSize * 0.05
          );
        } else {
          // Empty cell - show border
          this.ctx.strokeStyle = '#333344';
          this.ctx.lineWidth = 1;
          this.ctx.strokeRect(screenX + 0.5, screenY + 0.5, cellSize - 1, cellSize - 1);
        }
      }
    }
  }

  private drawOverlay(overlayData: OverlayData | null, bounds: { minX: number; maxX: number; minY: number; maxY: number }, hasContent: boolean): void {
    if (!overlayData || overlayData.type === 'none') return;

    const { cellSize } = this.config;
    const colors = this.getOverlayColors(overlayData.type);

    for (const [key, value] of overlayData.cellValues) {
      const [x, y] = key.split(',').map(Number);
      if (hasContent && (x < bounds.minX || x > bounds.maxX || y < bounds.minY || y > bounds.maxY)) {
        continue;
      }

      const color = getColorForValue(colors, value, overlayData.minValue, overlayData.maxValue);
      this.ctx.fillStyle = color + '80'; // 50% opacity
      this.ctx.fillRect(x * this.config.cellSize, y * this.config.cellSize, cellSize, cellSize);
    }
  }

  private getOverlayColors(type: string): string[] {
    switch (type) {
      case 'noise': return NOISE_COLORS;
      case 'egress': return EGRESS_COLORS;
      case 'zoneArea': return ZONE_AREA_COLORS;
      default: return NOISE_COLORS;
    }
  }

  private drawZoneLabels(layout: Layout, bounds: { minX: number; maxX: number; minY: number; maxY: number }, hasContent: boolean, viewport: Viewport): void {
    if (viewport.scale < 1.5) return; // Only show labels when zoomed in

    const regions = this.findConnectedRegions(layout.grid, bounds, hasContent);

    this.ctx.font = '11px Arial';
    this.ctx.textAlign = 'center';
    this.ctx.textBaseline = 'middle';

    for (const region of regions) {
      if (region.cells.length < 4) continue; // Only label regions with at least 4 cells

      const centroidX = region.cells.reduce((sum, c) => sum + c[0], 0) / region.cells.length;
      const centroidY = region.cells.reduce((sum, c) => sum + c[1], 0) / region.cells.length;

      const screenX = (centroidX + 0.5) * this.config.cellSize;
      const screenY = (centroidY + 0.5) * this.config.cellSize;

      const label = `${ZONE_LABELS[region.zone]}: ${region.cells.length}m²`;

      // Background
      const metrics = this.ctx.measureText(label);
      const padding = 4;
      this.ctx.fillStyle = 'rgba(10, 10, 15, 0.9)';
      this.ctx.fillRect(
        screenX - metrics.width / 2 - padding,
        screenY - 8 - padding,
        metrics.width + padding * 2,
        16 + padding * 2
      );

      // Text
      this.ctx.fillStyle = ZONE_COLORS[region.zone] || '#ffffff';
      this.ctx.fillText(label, screenX, screenY);
    }
  }

  private findConnectedRegions(
    grid: (ZoneType | null | 'void')[][],
    bounds: { minX: number; maxX: number; minY: number; maxY: number },
    hasContent: boolean
  ): { zone: ZoneType; cells: [number, number][] }[] {
    const visited = new Set<string>();
    const regions: { zone: ZoneType; cells: [number, number][] }[] = [];
    const directions = [[-1, 0], [1, 0], [0, -1], [0, 1]];

    for (let y = 0; y < GRID_SIZE; y++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        if (hasContent && (x < bounds.minX || x > bounds.maxX || y < bounds.minY || y > bounds.maxY)) {
          continue;
        }

        const zone = grid[y][x];
        if (!zone || zone === 'void') continue;

        const key = `${x},${y}`;
        if (visited.has(key)) continue;

        // Flood fill to find connected region
        const regionCells: [number, number][] = [];
        const queue: [number, number][] = [[x, y]];
        visited.add(key);

        while (queue.length > 0) {
          const [cx, cy] = queue.shift()!;
          regionCells.push([cx, cy]);

          for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
            const nx = cx + dx;
            const ny = cy + dy;
            const nkey = `${nx},${ny}`;

            if (nx < 0 || nx >= GRID_SIZE || ny < 0 || ny >= GRID_SIZE) continue;
            if (visited.has(nkey)) continue;
            if (hasContent && (nx < bounds.minX || nx > bounds.maxX || ny < bounds.minY || ny > bounds.maxY)) continue;

            const neighborZone = grid[ny][nx];
            if (neighborZone === zone && neighborZone !== 'void') {
              visited.add(nkey);
              queue.push([nx, ny]);
            }
          }
        }

        if (regionCells.length > 0) {
          regions.push({ zone, cells: regionCells });
        }
      }
    }

    return regions;
  }

  private drawGridLines(bounds: { minX: number; maxX: number; minY: number; maxY: number }, gridWidth: number, gridHeight: number): void {
    if (!this.config.showGridLines) return;

    this.ctx.strokeStyle = this.config.gridLineColor;
    this.ctx.lineWidth = this.config.gridLineWidth / this.ctx.getTransform().a; // Adjust for scale

    // Vertical lines
    for (let x = 0; x <= gridWidth; x++) {
      const screenX = (bounds.minX + x) * this.config.cellSize;
      this.ctx.beginPath();
      this.ctx.moveTo(screenX, bounds.minY * this.config.cellSize);
      this.ctx.lineTo(screenX, (bounds.maxY + 1) * this.config.cellSize);
      this.ctx.stroke();
    }

    // Horizontal lines
    for (let y = 0; y <= gridHeight; y++) {
      const screenY = (bounds.minY + y) * this.config.cellSize;
      this.ctx.beginPath();
      this.ctx.moveTo(bounds.minX * this.config.cellSize, screenY);
      this.ctx.lineTo((bounds.maxX + 1) * this.config.cellSize, screenY);
      this.ctx.stroke();
    }
  }

  private drawSelection(selection: Selection | null): void {
    if (!selection) return;

    this.ctx.strokeStyle = '#3b82f6';
    this.ctx.lineWidth = 2 / this.ctx.getTransform().a;
    this.ctx.setLineDash([5, 5]);

    const x = selection.x * this.config.cellSize;
    const y = selection.y * this.config.cellSize;
    const w = selection.width * this.config.cellSize;
    const h = selection.height * this.config.cellSize;

    this.ctx.strokeRect(x, y, w, h);

    this.ctx.setLineDash([]);
  }

  private drawToolPreview(toolState: ToolState | null): void {
    if (!toolState || !toolState.previewCells) return;

    this.ctx.fillStyle = 'rgba(59, 130, 246, 0.3)';
    this.ctx.strokeStyle = '#3b82f6';
    this.ctx.lineWidth = 2 / this.ctx.getTransform().a;

    for (const [x, y] of toolState.previewCells) {
      const screenX = x * this.config.cellSize;
      const screenY = y * this.config.cellSize;
      this.ctx.fillRect(screenX, screenY, this.config.cellSize, this.config.cellSize);
      this.ctx.strokeRect(screenX + 0.5, screenY + 0.5, this.config.cellSize - 1, this.config.cellSize - 1);
    }
  }

  private drawHighlightedCells(highlightedCells: Set<string>, bounds: { minX: number; maxX: number; minY: number; maxY: number }, hasContent: boolean): void {
    if (highlightedCells.size === 0) return;

    this.ctx.strokeStyle = '#fbbf24';
    this.ctx.lineWidth = 3 / this.ctx.getTransform().a;
    this.ctx.setLineDash([4, 4]);

    for (const key of highlightedCells) {
      const [x, y] = key.split(',').map(Number);
      if (hasContent && (x < bounds.minX || x > bounds.maxX || y < bounds.minY || y > bounds.maxY)) {
        continue;
      }

      const screenX = x * this.config.cellSize;
      const screenY = y * this.config.cellSize;
      this.ctx.strokeRect(screenX + 1, screenY + 1, this.config.cellSize - 2, this.config.cellSize - 2);
    }

    this.ctx.setLineDash([]);
  }

  private drawHoverInfo(hoverInfo: HoverInfo | null, viewport: Viewport): void {
    if (!hoverInfo) return;

    // Convert grid coordinates to screen
    const screenX = hoverInfo.x * this.config.cellSize * viewport.scale + viewport.x;
    const screenY = hoverInfo.y * this.config.cellSize * viewport.scale + viewport.y;

    const lines = [
      `Cell: ${hoverInfo.x}, ${hoverInfo.y}`,
      `Zone: ${hoverInfo.zone ? ZONE_LABELS[hoverInfo.zone] : 'Empty'}`,
    ];

    if (hoverInfo.distanceToExit !== null) {
      lines.push(`Exit Distance: ${hoverInfo.distanceToExit}m`);
    }
    if (hoverInfo.noiseLevel !== null) {
      lines.push(`Noise Level: ${hoverInfo.noiseLevel.toFixed(2)}`);
    }

    // Calculate tooltip size
    const fontSize = 12;
    const padding = 8;
    const lineHeight = 18;
    this.ctx.font = `${fontSize}px Arial`;

    let maxWidth = 0;
    for (const line of lines) {
      const metrics = this.ctx.measureText(line);
      maxWidth = Math.max(maxWidth, metrics.width);
    }

    const tooltipWidth = maxWidth + 16;
    const tooltipHeight = lines.length * lineHeight + 16;

    // Position tooltip near cursor but within canvas
    let tooltipX = screenX + 20;
    let tooltipY = screenY - tooltipHeight - 10;

    // Draw background
    this.ctx.fillStyle = 'rgba(10, 10, 15, 0.95)';
    this.ctx.fillRect(tooltipX, tooltipY, tooltipWidth, tooltipHeight);

    // Draw border
    this.ctx.strokeStyle = '#3b82f6';
    this.ctx.lineWidth = 1;
    this.ctx.strokeRect(tooltipX, tooltipY, tooltipWidth, tooltipHeight);

    // Draw text
    this.ctx.fillStyle = '#ffffff';
    this.ctx.font = `${fontSize}px Arial`;
    this.ctx.textAlign = 'left';
    this.ctx.textBaseline = 'top';

    for (let i = 0; i < lines.length; i++) {
      this.ctx.fillText(lines[i], tooltipX + 8, tooltipY + 8 + i * lineHeight);
    }
  }
}

// ============================================================================
// Helper Functions
// ============================================================================

function interpolateColor(color1: string, color2: string, t: number): string {
  const hex1 = color1.replace('#', '');
  const hex2 = color2.replace('#', '');

  const r1 = parseInt(hex1.slice(0, 2), 16);
  const g1 = parseInt(hex1.slice(2, 4), 16);
  const b1 = parseInt(hex1.slice(4, 6), 16);

  const r2 = parseInt(hex2.slice(0, 2), 16);
  const g2 = parseInt(hex2.slice(2, 4), 16);
  const b2 = parseInt(hex2.slice(4, 6), 16);

  const r = Math.round(r1 + (r2 - r1) * t);
  const g = Math.round(g1 + (g2 - g1) * t);
  const b = Math.round(b1 + (b2 - b1) * t);

  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}