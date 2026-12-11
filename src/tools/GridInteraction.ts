import type { Layout, ZoneType, Settings } from '../types';
import { GRID_SIZE, CEILING_HEIGHT } from '../constants';
import { getAllZoneCells, getExitCells, multiSourceBFSWithOptions, chebyshevDistance, RULES_CONFIG } from '../rules';

// ============================================================================
// Types
// ============================================================================

export interface Viewport {
  x: number;
  y: number;
  scale: number;
}

export interface HoverInfo {
  x: number;
  y: number;
  zone: ZoneType | null | 'void';
  distanceToExit: number | null;
  noiseLevel: number | null;
}

export interface PanZoomState {
  isPanning: boolean;
  panStartX: number;
  panStartY: number;
  viewportStartX: number;
  viewportStartY: number;
}

// ============================================================================
// Pan/Zoom Controller
// ============================================================================

export class PanZoomController {
  private viewport: Viewport;
  private state: PanZoomState;
  private canvas: HTMLCanvasElement;
  private minScale = 0.25;
  private maxScale = 4.0;
  private onViewportChange: (viewport: Viewport) => void;

  constructor(
    canvas: HTMLCanvasElement,
    initialViewport: Viewport,
    onViewportChange: (viewport: Viewport) => void
  ) {
    this.canvas = canvas;
    this.viewport = { ...initialViewport };
    this.onViewportChange = onViewportChange;
    this.state = {
      isPanning: false,
      panStartX: 0,
      panStartY: 0,
      viewportStartX: 0,
      viewportStartY: 0,
    };

    this.attachEventListeners();
  }

  private attachEventListeners(): void {
    this.canvas.addEventListener('wheel', this.handleWheel.bind(this), { passive: false });
    this.canvas.addEventListener('pointerdown', this.handlePointerDown.bind(this));
    this.canvas.addEventListener('pointermove', this.handlePointerMove.bind(this));
    this.canvas.addEventListener('pointerup', this.handlePointerUp.bind(this));
    this.canvas.addEventListener('pointerleave', this.handlePointerUp.bind(this));
    this.canvas.addEventListener('dblclick', this.handleDoubleClick.bind(this));

    // Touch events for pinch zoom
    this.canvas.addEventListener('touchstart', this.handleTouchStart.bind(this), { passive: false });
    this.canvas.addEventListener('touchmove', this.handleTouchMove.bind(this), { passive: false });
    this.canvas.addEventListener('touchend', this.handleTouchEnd.bind(this));
  }

  private handleWheel(e: WheelEvent): void {
    e.preventDefault();

    const rect = this.canvas.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    // Zoom factor
    const zoomFactor = e.deltaY > 0 ? 0.9 : 1.1;
    const newScale = Math.max(this.minScale, Math.min(this.maxScale, this.viewport.scale * zoomFactor));

    if (newScale === this.viewport.scale) return;

    // Calculate zoom center in world coordinates
    const worldX = (mouseX - this.viewport.x) / this.viewport.scale;
    const worldY = (mouseY - this.viewport.y) / this.viewport.scale;

    // Apply new scale
    this.viewport.scale = newScale;

    // Adjust viewport to keep zoom center under mouse
    this.viewport.x = mouseX - worldX * this.viewport.scale;
    this.viewport.y = mouseY - worldY * this.viewport.scale;

    this.clampViewport();
    this.onViewportChange(this.viewport);
  }

  private handlePointerDown(e: PointerEvent): void {
    if (e.button !== 1 && !(e.button === 0 && e.shiftKey)) return; // Middle mouse or Shift+Left

    e.preventDefault();
    this.canvas.setPointerCapture(e.pointerId);

    this.state.isPanning = true;
    this.state.panStartX = e.clientX;
    this.state.panStartY = e.clientY;
    this.state.viewportStartX = this.viewport.x;
    this.state.viewportStartY = this.viewport.y;
  }

  private handlePointerMove(e: PointerEvent): void {
    if (!this.state.isPanning) return;

    const dx = e.clientX - this.state.panStartX;
    const dy = e.clientY - this.state.panStartY;

    this.viewport.x = this.state.viewportStartX + dx;
    this.viewport.y = this.state.viewportStartY + dy;

    this.onViewportChange(this.viewport);
  }

  private handlePointerUp(e: PointerEvent): void {
    if (!this.state.isPanning) return;

    this.state.isPanning = false;
    this.canvas.releasePointerCapture(e.pointerId);
  }

  private handleDoubleClick(e: MouseEvent): void {
    const rect = this.canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    // Zoom in at click position
    const newScale = Math.min(this.maxScale, this.viewport.scale * 2);
    if (newScale === this.viewport.scale) return;

    const worldX = (x - this.viewport.x) / this.viewport.scale;
    const worldY = (y - this.viewport.y) / this.viewport.scale;

    this.viewport.scale = newScale;
    this.viewport.x = x - worldX * this.viewport.scale;
    this.viewport.y = y - worldY * this.viewport.scale;

    this.clampViewport();
    this.onViewportChange(this.viewport);
  }

  // Touch handling for pinch zoom
  private touchStartPositions: Map<number, { x: number; y: number }> = new Map();
  private initialPinchDistance = 0;
  private initialScale = 1;

  private handleTouchStart(e: TouchEvent): void {
    if (e.touches.length === 1) {
      // Single touch - could be pan or tap
      const touch = e.touches[0];
      this.touchStartPositions.set(touch.identifier, { x: touch.clientX, y: touch.clientY });
    } else if (e.touches.length === 2) {
      // Two fingers - pinch zoom
      e.preventDefault();
      const touch1 = e.touches[0];
      const touch2 = e.touches[1];

      this.initialPinchDistance = Math.hypot(
        touch1.clientX - touch2.clientX,
        touch1.clientY - touch2.clientY
      );
      this.initialScale = this.viewport.scale;
    }
  }

  private handleTouchMove(e: TouchEvent): void {
    if (e.touches.length === 1 && this.touchStartPositions.size === 1) {
      // Pan with single finger
      e.preventDefault();
      const touch = e.touches[0];
      const start = this.touchStartPositions.get(touch.identifier);
      if (start) {
        const dx = touch.clientX - start.x;
        const dy = touch.clientY - start.y;
        this.viewport.x += dx;
        this.viewport.y += dy;
        this.clampViewport();
        this.onViewportChange(this.viewport);
        this.touchStartPositions.set(touch.identifier, { x: touch.clientX, y: touch.clientY });
      }
    } else if (e.touches.length === 2) {
      // Pinch zoom
      e.preventDefault();
      const touch1 = e.touches[0];
      const touch2 = e.touches[1];

      const currentDistance = Math.hypot(
        touch1.clientX - touch2.clientX,
        touch1.clientY - touch2.clientY
      );

      if (this.initialPinchDistance > 0) {
        const scale = this.initialScale * (currentDistance / this.initialPinchDistance);
        const newScale = Math.max(this.minScale, Math.min(this.maxScale, scale));

        // Calculate pinch center
        const centerX = (touch1.clientX + touch2.clientX) / 2;
        const centerY = (touch1.clientY + touch2.clientY) / 2;
        const rect = this.canvas.getBoundingClientRect();
        const worldX = (centerX - rect.left - this.viewport.x) / this.viewport.scale;
        const worldY = (centerY - rect.top - this.viewport.y) / this.viewport.scale;

        this.viewport.scale = newScale;
        this.viewport.x = centerX - rect.left - worldX * this.viewport.scale;
        this.viewport.y = centerY - rect.top - worldY * this.viewport.scale;

        this.clampViewport();
        this.onViewportChange(this.viewport);
      }
    }
  }

  private handleTouchEnd(e: TouchEvent): void {
    for (const touch of e.changedTouches) {
      this.touchStartPositions.delete(touch.identifier);
    }
    if (e.touches.length < 2) {
      this.initialPinchDistance = 0;
    }
  }

  private clampViewport(): void {
    // Optional: clamp viewport to keep some grid visible
    // For now, allow unlimited panning
  }

  getViewport(): Viewport {
    return { ...this.viewport };
  }

  setViewport(viewport: Viewport): void {
    this.viewport = { ...viewport };
    this.clampViewport();
  }

  setScale(scale: number): void {
    this.viewport.scale = Math.max(this.minScale, Math.min(this.maxScale, scale));
    this.onViewportChange(this.viewport);
  }

  zoomIn(): void {
    this.setScale(this.viewport.scale * 1.2);
  }

  zoomOut(): void {
    this.setScale(this.viewport.scale / 1.2);
  }

  resetZoom(): void {
    this.viewport.scale = 1;
    this.onViewportChange(this.viewport);
  }

  fitToContent(layout: Layout, cellSize: number): void {
    const bounds = this.calculateBounds(layout.grid);
    const hasContent = bounds.maxX >= bounds.minX;

    if (!hasContent) {
      this.viewport.scale = 1;
      this.viewport.x = this.canvas.width / 2;
      this.viewport.y = this.canvas.height / 2;
      this.onViewportChange(this.viewport);
      return;
    }

    const gridWidth = (bounds.maxX - bounds.minX + 1) * CEILING_HEIGHT;
    const gridHeight = (bounds.maxY - bounds.minY + 1) * CEILING_HEIGHT;

    const padding = 50;
    const scaleX = (this.canvas.width - padding * 2) / (gridWidth * 1); // CEILING_HEIGHT = cellSize in meters but we use cellSize for pixels
    const scaleY = (this.canvas.height - padding * 2) / (gridHeight * 1);

    // Actually use cellSize in pixels
    const gridWidthPx = (bounds.maxX - bounds.minX + 1) * 30; // CELL_SIZE = 30
    const gridHeightPx = (bounds.maxY - bounds.minY + 1) * 30;

    const scaleX = (this.canvas.width - padding * 2) / gridWidthPx;
    const scaleY = (this.canvas.height - padding * 2) / gridHeightPx;

    const newScale = Math.min(scaleX, scaleY, this.maxScale);
    this.viewport.scale = Math.max(this.minScale, newScale);

    // Center the content
    const contentCenterX = (bounds.minX + bounds.maxX + 1) * 30 / 2;
    const contentCenterY = (bounds.minY + bounds.maxY + 1) * 30 / 2;

    this.viewport.x = this.canvas.width / 2 - contentCenterX * this.viewport.scale;
    this.viewport.y = this.canvas.height / 2 - contentCenterY * this.viewport.scale;

    this.onViewportChange(this.viewport);
  }

  private calculateBounds(grid: (string | null | 'void')[][]): { minX: number; maxX: number; minY: number; maxY: number } {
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
}

// ============================================================================
// Hover Info Calculator
// ============================================================================

export class HoverCalculator {
  private layout: Layout;
  private distances: Map<string, number> | null = null;
  private noiseLevels: Map<string, number> | null = null;

  constructor(layout: Layout) {
    this.layout = layout;
    this.precompute();
  }

  updateLayout(layout: Layout): void {
    this.layout = layout;
    this.precompute();
  }

  private precompute(): void {
    // Precompute egress distances
    const exits = this.getExitCells();
    const obstacleZones = new Set(['storage']);
    this.distances = this.multiSourceBFS(exits, obstacleZones);

    // Precompute noise levels
    this.noiseLevels = this.computeNoiseLevels();
  }

  private getExitCells(): [number, number][] {
    const cells: [number, number][] = [];
    for (let y = 0; y < GRID_SIZE; y++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        if (this.layout.grid[y][x] === 'exit') {
          cells.push([x, y]);
        }
      }
    }
    return cells;
  }

  private multiSourceBFS(exits: [number, number][], obstacleZones: Set<string>): Map<string, number> {
    const queue: [number, number, number][] = [];
    const distances = new Map<string, number>();
    const visited = new Set<string>();
    const directions = [[-1, 0], [1, 0], [0, -1], [0, 1]];

    for (const [x, y] of exits) {
      const key = `${x},${y}`;
      queue.push([x, y, 0]);
      visited.add(key);
      distances.set(key, 0);
    }

    while (queue.length > 0) {
      const [x, y, dist] = queue.shift()!;

      for (const [dx, dy] of directions) {
        const nx = x + dx;
        const ny = y + dy;
        const key = `${nx},${ny}`;

        if (nx < 0 || nx >= GRID_SIZE || ny < 0 || ny >= GRID_SIZE) continue;
        const cell = this.layout.grid[ny][nx];
        if (cell === 'void') continue;
        if (cell && obstacleZones.has(cell)) continue;
        if (visited.has(key)) continue;

        visited.add(key);
        distances.set(key, dist + 1);
        queue.push([nx, ny, dist + 1]);
      }
    }

    return distances;
  }

  private computeNoiseLevels(): Map<string, number> {
    const noiseLevels = new Map<string, number>();
    const noiseConfig = RULES_CONFIG.noise;
    const noiseSources: Array<{ x: number; y: number; level: number }> = [];

    // Collect noise sources
    for (let y = 0; y < GRID_SIZE; y++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        const zone = this.layout.grid[y][x];
        if (zone && zone !== 'void') {
          const level = noiseConfig.noiseLevels[zone];
          if (level > 0) {
            noiseSources.push({ x, y, level });
          }
        }
      }
    }

    // Compute noise at each cell
    for (let y = 0; y < GRID_SIZE; y++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        const zone = this.layout.grid[y][x];
        if (!zone || zone === 'void') continue;

        const sensitivity = noiseConfig.sensitivities[zone];
        if (sensitivity === 0) continue;

        let totalNoise = 0;
        for (const source of noiseSources) {
          const dist = chebyshevDistance(x, y, source.x, source.y);
          if (dist <= noiseConfig.radius) {
            totalNoise += source.level / (dist + 1);
          }
        }

        const effectiveNoise = totalNoise * sensitivity;
        if (effectiveNoise > noiseConfig.threshold) {
          noiseLevels.set(`${x},${y}`, effectiveNoise);
        }
      }
    }

    return noiseLevels;
  }

  getHoverInfo(gridX: number, gridY: number): HoverInfo | null {
    if (gridX < 0 || gridX >= GRID_SIZE || gridY < 0 || gridY >= GRID_SIZE) return null;

    const zone = this.layout.grid[gridY][gridX];
    if (zone === 'void') return null;

    const distanceKey = `${gridX},${gridY}`;
    const distanceToExit = this.distances?.get(distanceKey) ?? null;

    const noiseLevel = this.noiseLevels?.get(`${gridX},${gridY}`) ?? null;

    return {
      x: gridX,
      y: gridY,
      zone,
      distanceToExit,
      noiseLevel,
    };
  }
}

// ============================================================================
// Selection Manager
// ============================================================================

export class SelectionManager {
  private selection: { x: number; y: number; width: number; height: number } | null = null;
  private isSelecting = false;
  private startX = 0;
  private startY = 0;

  startSelection(x: number, y: number): void {
    this.isSelecting = true;
    this.startX = x;
    this.startY = y;
  }

  updateSelection(x: number, y: number): { x: number; y: number; width: number; height: number } | null {
    if (!this.isSelecting) return null;

    const minX = Math.min(this.startX, x);
    const maxX = Math.max(this.startX, x);
    const minY = Math.min(this.startY, y);
    const maxY = Math.max(this.startY, y);

    return {
      x: minX,
      y: minY,
      width: maxX - minX + 1,
      height: maxY - minY + 1,
    };
  }

  endSelection(x: number, y: number): { x: number; y: number; width: number; height: number } | null {
    if (!this.isSelecting) return null;

    this.isSelecting = false;
    return this.updateSelection(x, y);
  }

  cancelSelection(): void {
    this.isSelecting = false;
  }

  getSelection(): { x: number; y: number; width: number; height: number } | null {
    return this.selection;
  }

  setSelection(selection: { x: number; y: number; width: number; height: number } | null): void {
    this.selection = selection;
  }

  clearSelection(): void {
    this.selection = null;
  }
}