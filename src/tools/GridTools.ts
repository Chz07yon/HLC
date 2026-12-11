import type { Layout, ZoneType, Settings } from '../types';
import { GRID_SIZE } from '../constants';
import { getAllZoneCells, getZoneCells } from '../rules';

// ============================================================================
// Types
// ============================================================================

export type ToolType = 'brush' | 'rectangle' | 'flood' | 'line' | 'eraser' | 'select';

export interface ToolState {
  type: ToolType;
  startX?: number;
  startY?: number;
  currentX?: number;
  currentY?: number;
  previewCells?: [number, number][];
}

export interface GridState {
  grid: (ZoneType | null | 'void')[][];
  settings: Settings;
}

// ============================================================================
// Tool Base Class
// ============================================================================

export abstract class BaseTool {
  protected gridState: GridState;

  constructor(gridState: GridState) {
    this.gridState = gridState;
  }

  abstract onMouseDown(x: number, y: number, selectedZone: ZoneType | null): ToolState | null;
  abstract onMouseMove(x: number, y: number, selectedZone: ZoneType | null): ToolState | null;
  abstract onMouseUp(x: number, y: number, selectedZone: ZoneType | null): { grid: (ZoneType | null | 'void')[][]; toolState: ToolState | null } | null;

  protected isValidCell(x: number, y: number): boolean {
    return x >= 0 && x < GRID_SIZE && y >= 0 && y < GRID_SIZE && this.gridState.grid[y][x] !== 'void';
  }

  protected getZone(x: number, y: number): ZoneType | null | 'void' {
    if (x < 0 || x >= GRID_SIZE || y < 0 || y >= GRID_SIZE) return 'void';
    return this.gridState.grid[y][x];
  }

  protected setZone(x: number, y: number, zone: ZoneType | null): void {
    if (this.isValidCell(x, y)) {
      this.gridState.grid[y][x] = zone;
    }
  }

  protected getGridCopy(): (ZoneType | null | 'void')[][] {
    return this.gridState.grid.map(row => [...row]);
  }
}

// ============================================================================
// Brush Tool
// ============================================================================

export class BrushTool extends BaseTool {
  private isPainting = false;

  onMouseDown(x: number, y: number, selectedZone: ZoneType | null): ToolState | null {
    if (!this.isValidCell(x, y)) return null;

    this.isPainting = true;
    const action = selectedZone ? 'paint' : 'erase';

    if (action === 'paint') {
      this.setZone(x, y, selectedZone);
    } else {
      this.setZone(x, y, null);
    }

    return {
      type: 'brush',
      startX: x,
      startY: y,
      currentX: x,
      currentY: y,
      previewCells: [[x, y]],
    };
  }

  onMouseMove(x: number, y: number, selectedZone: ZoneType | null): ToolState | null {
    if (!this.isPainting || !this.isValidCell(x, y)) return null;

    const action = selectedZone ? 'paint' : 'erase';

    if (action === 'paint') {
      this.setZone(x, y, selectedZone);
    } else {
      this.setZone(x, y, null);
    }

    return {
      type: 'brush',
      previewCells: [[x, y]],
    };
  }

  onMouseUp(): { grid: (ZoneType | null | 'void')[][]; toolState: ToolState | null } | null {
    this.isPainting = false;
    return {
      grid: this.getGridCopy(),
      toolState: null,
    };
  }
}

// ============================================================================
// Eraser Tool
// ============================================================================

export class EraserTool extends BaseTool {
  private isErasing = false;

  onMouseDown(x: number, y: number): ToolState | null {
    if (!this.isValidCell(x, y)) return null;

    this.isErasing = true;
    this.setZone(x, y, null);

    return {
      type: 'eraser',
      startX: x,
      startY: y,
      currentX: x,
      currentY: y,
      previewCells: [[x, y]],
    };
  }

  onMouseMove(x: number, y: number): ToolState | null {
    if (!this.isErasing || !this.isValidCell(x, y)) return null;

    this.setZone(x, y, null);

    return {
      type: 'eraser',
      previewCells: [[x, y]],
    };
  }

  onMouseUp(): { grid: (ZoneType | null | 'void')[][]; toolState: ToolType | null } | null {
    this.isErasing = false;
    return {
      grid: this.getGridCopy(),
      toolState: null,
    };
  }
}

// ============================================================================
// Rectangle Tool
// ============================================================================

export class RectangleTool extends BaseTool {
  private isDrawing = false;
  private startX = 0;
  private startY = 0;

  onMouseDown(x: number, y: number, selectedZone: ZoneType | null): ToolState | null {
    if (!this.isValidCell(x, y) || !selectedZone) return null;

    this.isDrawing = true;
    this.startX = x;
    this.startY = y;

    return {
      type: 'rectangle',
      startX: x,
      startY: y,
      currentX: x,
      currentY: y,
      previewCells: this.getRectangleCells(x, y, x, y, selectedZone),
    };
  }

  onMouseMove(x: number, y: number, selectedZone: ZoneType | null): ToolState | null {
    if (!this.isDrawing || !selectedZone) return null;

    return {
      type: 'rectangle',
      startX: this.startX,
      startY: this.startY,
      currentX: x,
      currentY: y,
      previewCells: this.getRectangleCells(this.startX, this.startY, x, y, selectedZone),
    };
  }

  onMouseUp(x: number, y: number, selectedZone: ZoneType | null): { grid: (ZoneType | null | 'void')[][]; toolState: ToolState | null } | null {
    if (!this.isDrawing || !selectedZone) {
      this.isDrawing = false;
      return { grid: this.getGridCopy(), toolState: null };
    }

    this.isDrawing = false;

    // Apply rectangle
    const cells = this.getRectangleCells(this.startX, this.startY, x, y, selectedZone!);
    for (const [x, y] of cells) {
      this.setZone(x, y, selectedZone!);
    }

    return {
      grid: this.getGridCopy(),
      toolState: null,
    };
  }

  private getRectangleCells(x1: number, y1: number, x2: number, y2: number, zone: ZoneType): [number, number][] {
    const cells: [number, number][] = [];
    const minX = Math.min(x1, x2);
    const maxX = Math.max(x1, x2);
    const minY = Math.min(y1, y2);
    const maxY = Math.max(y1, y2);

    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        if (this.isValidCell(x, y)) {
          cells.push([x, y]);
        }
      }
    }
    return cells;
  }
}

// ============================================================================
// Line Tool (Bresenham's algorithm)
// ============================================================================

export class LineTool extends BaseTool {
  private isDrawing = false;
  private startX = 0;
  private startY = 0;

  onMouseDown(x: number, y: number, selectedZone: ZoneType | null): ToolState | null {
    if (!this.isValidCell(x, y) || !selectedZone) return null;

    this.isDrawing = true;
    this.startX = x;
    this.startY = y;

    return {
      type: 'line',
      startX: x,
      startY: y,
      currentX: x,
      currentY: y,
      previewCells: [[x, y]],
    };
  }

  onMouseMove(x: number, y: number, selectedZone: ZoneType | null): ToolState | null {
    if (!this.isDrawing || !selectedZone) return null;

    const cells = this.getLineCells(this.startX, this.startY, x, y);

    return {
      type: 'line',
      startX: this.startX,
      startY: this.startY,
      currentX: x,
      currentY: y,
      previewCells: cells,
    };
  }

  onMouseUp(x: number, y: number, selectedZone: ZoneType | null): { grid: (ZoneType | null | 'void')[][]; toolState: ToolState | null } | null {
    if (!this.isDrawing || !selectedZone) {
      this.isDrawing = false;
      return { grid: this.getGridCopy(), toolState: null };
    }

    this.isDrawing = false;

    const cells = this.getLineCells(this.startX, this.startY, x, y);
    for (const [cx, cy] of cells) {
      this.setZone(cx, cy, selectedZone);
    }

    return {
      grid: this.getGridCopy(),
      toolState: null,
    };
  }

  private getLineCells(x1: number, y1: number, x2: number, y2: number): [number, number][] {
    const cells: [number, number][] = [];

    const dx = Math.abs(x2 - x1);
    const dy = Math.abs(y2 - y1);
    const sx = x1 < x2 ? 1 : -1;
    const sy = y1 < y2 ? 1 : -1;
    let err = dx - dy;

    let x = x1;
    let y = y1;

    while (true) {
      if (this.isValidCell(x, y)) {
        cells.push([x, y]);
      }

      if (x === x2 && y === y2) break;

      const e2 = 2 * err;
      if (e2 > -dy) {
        err -= dy;
        x += sx;
      }
      if (e2 < dx) {
        err += dx;
        y += sy;
      }
    }

    return cells;
  }
}

// ============================================================================
// Flood Fill Tool
// ============================================================================

export class FloodFillTool extends BaseTool {
  onMouseDown(x: number, y: number, selectedZone: ZoneType | null): { grid: (ZoneType | null | 'void')[][]; toolState: ToolState | null } | null {
    if (!this.isValidCell(x, y) || !selectedZone) return null;

    const targetZone = this.getZone(x, y);
    if (targetZone === 'void' || targetZone === selectedZone) {
      return { grid: this.getGridCopy(), toolState: null };
    }

    // Flood fill using BFS
    const cells = this.floodFill(x, y, targetZone, selectedZone);
    for (const [x, y] of cells) {
      this.setZone(x, y, selectedZone);
    }

    return {
      grid: this.getGridCopy(),
      toolState: null,
    };
  }

  onMouseMove(): ToolState | null {
    return null;
  }

  onMouseUp(): { grid: (ZoneType | null | 'void')[][]; toolState: ToolState | null } | null {
    return { grid: this.getGridCopy(), toolState: null };
  }

  private floodFill(startX: number, startY: number, targetZone: ZoneType | null | 'void', fillZone: ZoneType): [number, number][] {
    const cells: [number, number][] = [];
    const queue: [number, number][] = [[startX, startY]];
    const visited = new Set<string>();
    const targetKey = targetZone ?? 'null';
    const directions = [[-1, 0], [1, 0], [0, -1], [0, 1]];

    const startKey = `${startX},${startY}`;
    visited.add(startKey);

    while (queue.length > 0) {
      const [x, y] = queue.shift()!;

      // Check if cell matches target zone
      const currentZone = this.getZone(x, y);
      const currentKey = currentZone ?? 'null';
      if (currentKey !== targetKey) continue;

      cells.push([x, y]);

      // Check 4 neighbors
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
        const nx = x + dx;
        const ny = y + dy;
        const key = `${nx},${ny}`;

        if (nx < 0 || nx >= GRID_SIZE || ny < 0 || ny >= GRID_SIZE) continue;
        if (visited.has(key)) continue;
        if (!this.isValidCell(nx, ny)) continue;

        const neighborZone = this.getZone(nx, ny);
        const neighborKey = neighborZone ?? 'null';
        if (neighborKey === targetKey) {
          visited.add(key);
          queue.push([nx, ny]);
        }
      }
    }

    return cells;
  }
}

// ============================================================================
// Select/Move Tool
// ============================================================================

export class SelectTool extends BaseTool {
  private isSelecting = false;
  private isMoving = false;
  private selectStartX = 0;
  private selectStartY = 0;
  private selectedRegion: [number, number][] | null = null;
  private moveStartX = 0;
  private moveStartY = 0;

  onMouseDown(x: number, y: number): ToolState | null {
    if (!this.isValidCell(x, y)) return null;

    // Check if clicking inside existing selection
    if (this.selectedRegion && this.isInSelection(x, y)) {
      this.isMoving = true;
      this.moveStartX = x;
      this.moveStartY = y;
      return {
        type: 'select',
        startX: this.selectStartX,
        startY: this.selectStartY,
        currentX: x,
        currentY: y,
        previewCells: this.selectedRegion,
      };
    }

    // Start new selection
    this.isSelecting = true;
    this.selectStartX = x;
    this.selectStartY = y;
    this.selectedRegion = null;

    return {
      type: 'select',
      startX: x,
      startY: y,
      currentX: x,
      currentY: y,
      previewCells: [[x, y]],
    };
  }

  onMouseMove(x: number, y: number): ToolState | null {
    if (this.isMoving && this.selectedRegion) {
      // Moving selection - show preview at new position
      const dx = x - this.moveStartX;
      const dy = y - this.moveStartY;
      const movedCells = this.selectedRegion.map(([cx, cy]) => [cx + dx, cy + dy] as [number, number]);

      // Check if valid position
      const valid = movedCells.every(([cx, cy]) => this.isValidCell(cx, cy));

      return {
        type: 'select',
        startX: this.selectStartX,
        startY: this.selectStartY,
        currentX: x,
        currentY: y,
        previewCells: valid ? movedCells : this.selectedRegion,
      };
    }

    if (this.isSelecting) {
      // Update selection rectangle
      const minX = Math.min(this.selectStartX, x);
      const maxX = Math.max(this.selectStartX, x);
      const minY = Math.min(this.selectStartY, y);
      const maxY = Math.max(this.selectStartY, y);

      const cells: [number, number][] = [];
      for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
          if (this.isValidCell(x, y)) {
            cells.push([x, y]);
          }
        }
      }

      return {
        type: 'select',
        startX: this.selectStartX,
        startY: this.selectStartY,
        currentX: x,
        currentY: y,
        previewCells: cells,
      };
    }

    return null;
  }

  onMouseUp(x: number, y: number): { grid: (ZoneType | null | 'void')[][]; toolState: ToolState | null } | null {
    if (this.isMoving && this.selectedRegion) {
      // Complete move
      const dx = x - this.moveStartX;
      const dy = y - this.moveStartY;

      // Store original zone data
      const zoneData = this.selectedRegion.map(([cx, cy]) => {
        const zone = this.getZone(cx, cy);
        return { x: cx, y: cy, zone };
      });

      // Clear original positions
      for (const [cx, cy] of this.selectedRegion) {
        this.setZone(cx, cy, null);
      }

      // Apply to new positions
      for (const { x: cx, y: cy, zone } of zoneData) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (this.isValidCell(nx, ny)) {
          this.setZone(nx, ny, zone);
        }
      }

      // Update selection to new position
      this.selectedRegion = this.selectedRegion.map(([cx, cy]) => [cx + dx, cy + dy] as [number, number]);
      this.moveStartX = x;
      this.moveStartY = y;
      this.isMoving = false;

      return {
        grid: this.getGridCopy(),
        toolState: {
          type: 'select',
          previewCells: this.selectedRegion,
        },
      };
    }

    if (this.isSelecting) {
      // Finalize selection
      const minX = Math.min(this.selectStartX, x);
      const maxX = Math.max(this.selectStartX, x);
      const minY = Math.min(this.selectStartY, y);
      const maxY = Math.max(this.selectStartY, y);

      const cells: [number, number][] = [];
      for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
          if (this.isValidCell(x, y)) {
            cells.push([x, y]);
          }
        }
      }

      this.selectedRegion = cells.length > 0 ? cells : null;
      this.isSelecting = false;

      return {
        grid: this.getGridCopy(),
        toolState: {
          type: 'select',
          previewCells: this.selectedRegion,
        },
      };
    }

    return { grid: this.getGridCopy(), toolState: null };
  }

  private isInSelection(x: number, y: number): boolean {
    if (!this.selectedRegion) return false;
    return this.selectedRegion.some(([cx, cy]) => cx === x && cy === y);
  }

  clearSelection(): void {
    this.selectedRegion = null;
  }
}

// ============================================================================
// Tool Manager
// ============================================================================

export class ToolManager {
  private tools: Map<ToolType, BaseTool> = new Map();
  private currentTool: ToolType = 'brush';
  private currentToolInstance: BaseTool | null = null;
  private gridState: GridState;

  constructor(gridState: GridState) {
    this.gridState = gridState;
    this.initializeTools();
  }

  private initializeTools(): void {
    this.tools.set('brush', new BrushTool(this.gridState));
    this.tools.set('rectangle', new RectangleTool(this.gridState));
    this.tools.set('line', new LineTool(this.gridState));
    this.tools.set('flood', new FloodFillTool(this.gridState));
    this.tools.set('eraser', new EraserTool(this.gridState));
    this.tools.set('select', new SelectTool(this.gridState));
  }

  setGridState(gridState: GridState): void {
    this.gridState = gridState;
    // Reinitialize tools with new grid state
    this.tools.clear();
    this.initializeTools();
  }

  setTool(type: ToolType): void {
    this.currentTool = type;
    this.currentToolInstance = this.tools.get(type) || null;
  }

  getCurrentTool(): ToolType {
    return this.currentTool;
  }

  onMouseDown(x: number, y: number, selectedZone: ZoneType | null): ToolState | null {
    return this.currentToolInstance?.onMouseDown(x, y, selectedZone) || null;
  }

  onMouseMove(x: number, y: number, selectedZone: ZoneType | null): ToolState | null {
    return this.currentToolInstance?.onMouseMove(x, y, selectedZone) || null;
  }

  onMouseUp(x: number, y: number, selectedZone: ZoneType | null): { grid: (ZoneType | null | 'void')[][]; toolState: ToolState | null } | null {
    return this.currentToolInstance?.onMouseUp(x, y, selectedZone) || { grid: this.getGridCopy(), toolState: null };
  }

  private getGridCopy(): (ZoneType | null | 'void')[][] {
    return this.gridState.grid.map(row => [...row]);
  }

  // Select tool specific methods
  clearSelection(): void {
    const selectTool = this.tools.get('select') as SelectTool;
    if (selectTool) {
      selectTool.clearSelection();
    }
  }
}

// ============================================================================
// Helper Functions
// ============================================================================

export function createToolManager(gridState: GridState): ToolManager {
  return new ToolManager(gridState);
}

export function getToolShortcut(type: ToolType): string {
  switch (type) {
    case 'brush': return 'B';
    case 'rectangle': return 'R';
    case 'flood': return 'F';
    case 'line': return 'L';
    case 'eraser': return 'E';
    case 'select': return 'V';
    default: return '';
  }
}

export function getToolName(type: ToolType): string {
  switch (type) {
    case 'brush': return 'Brush';
    case 'rectangle': return 'Rectangle';
    case 'flood': return 'Flood Fill';
    case 'line': return 'Line';
    case 'eraser': return 'Eraser';
    case 'select': return 'Select/Move';
    default: return 'Unknown';
  }
}

export function getToolCursor(type: ToolType): string {
  switch (type) {
    case 'brush': return 'crosshair';
    case 'rectangle': return 'crosshair';
    case 'flood': return 'cell';
    case 'line': return 'crosshair';
    case 'eraser': return 'cell';
    case 'select': return 'grab';
    default: return 'default';
  }
}