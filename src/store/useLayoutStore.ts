import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { Settings, ZoneType, Layout, SavedLayout, DEFAULT_SETTINGS, CREW_SIZE_RANGE, GRID_DIMENSION_RANGE, MISSION_DAYS_RANGE, RulesConfigOverride, ZONE_TYPES, Theme } from '@/types';
import { generateGridFromSettings, mergeZones } from '@/utils/gridUtils';
import { getSavedLayouts, saveLayout as saveLayoutUtil, deleteLayout, renameLayout, duplicateLayout, importLayout, exportLayout } from '@/utils/storage';
import { createInitialHistory, pushHistory, undo, redo, canUndo, canRedo, HistoryState } from '@/utils/history';

interface LayoutState {
  currentLayout: Layout | null;
  settings: Settings;
  selectedZone: ZoneType | null;
  selectedIssueId: string | null;
  isPainting: boolean;
  paintAction: 'paint' | 'erase' | null;

  // History for undo/redo
  history: HistoryState;
  canUndo: boolean;
  canRedo: boolean;

  // Saved layouts
  savedLayouts: SavedLayout[];
  refreshSavedLayouts: () => void;
  loadPresets: () => void;

  // Comparison
  compareLayoutA: SavedLayout | null;
  compareLayoutB: SavedLayout | null;
  setCompareLayoutA: (layout: SavedLayout | null) => void;
  setCompareLayoutB: (layout: SavedLayout | null) => void;
  clearComparison: () => void;

  // Keyboard shortcuts
  setSelectedZoneByIndex: (index: number) => void;
  selectEraser: () => void;

  // Rules editor
  rulesEditorOpen: boolean;
  openRulesEditor: () => void;
  closeRulesEditor: () => void;

  // Theme
  theme: Theme;
  toggleTheme: () => void;
  setTheme: (theme: Theme) => void;

  // Highlighted cells (for suggestion hover)
  highlightedCells: Set<string>;
  highlightCells: (cells: { r: number; c: number }[]) => void;
  clearHighlight: () => void;

  // Hover preview cell (for ghost overlay)
  hoveredCell: { x: number; y: number } | null;
  setHoveredCell: (x: number, y: number) => void;
  clearHoveredCell: () => void;

  // Editor tools
  currentTool: 'brush' | 'rectangle' | 'fill' | 'line' | 'eraser' | 'select';
  selectedCells: Set<string>;
  paintStartCell: { x: number; y: number } | null;
  setCurrentTool: (tool: 'brush' | 'rectangle' | 'fill' | 'line' | 'eraser' | 'select') => void;
  setSelectedCells: (cells: [number, number][]) => void;
  clearSelection: () => void;
  fillRectangle: (
    layout: Layout,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    zone: ZoneType | null | 'void'
  ) => void;
  floodFill: (
    layout: Layout,
    x: number,
    y: number,
    zone: ZoneType | null | 'void'
  ) => void;
  drawLine: (
    layout: Layout,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    zone: ZoneType | null | 'void'
  ) => void;

  // Actions
  setSettings: (settings: Partial<Settings>) => void;
  updateRulesConfig: (config: Partial<RulesConfigOverride>) => void;
  setRulesConfig: (config: Partial<RulesConfigOverride>) => void;
  resetRulesConfig: () => void;
  paintCell: (x: number, y: number, zone: ZoneType | null | 'void') => void;

  /**
   * Paint multiple cells in a single batch (one history entry / one undo step).
   * Skips `void` cells and cells already at `zone`. Used for continuous stroke
   * painting so dragging never leaves gaps between pointer moves.
   */
  paintCells: (
    cells: { x: number; y: number }[],
    zone: ZoneType | null | 'void'
  ) => void;

  clearCell: (x: number, y: number) => void;
  resetGrid: () => void;
  setSelectedZone: (zone: ZoneType | null) => void;
  setSelectedIssue: (id: string | null) => void;
  saveCurrentLayout: (name: string) => void;
  loadLayout: (layout: Layout) => void;
  loadPreset: (layout: Layout) => void;
  newLayout: () => void;
  deleteSavedLayout: (id: string) => void;
  renameSavedLayout: (id: string, name: string) => void;
  duplicateSavedLayout: (id: string) => void;
  exportCurrentLayout: () => string;
  importLayoutFromJson: (json: string) => SavedLayout | null;
  selectAllCells: () => void;
  deleteSelectedCells: () => void;
  startPainting: (x: number, y: number, action: 'paint' | 'erase') => void;
  continuePainting: (x: number, y: number) => void;
  stopPainting: () => void;

  // Undo/Redo
  doUndo: () => void;
  doRedo: () => void;
}

const createInitialLayout = (settings: Settings): Layout => ({
  id: crypto.randomUUID(),
  name: 'Untitled Layout',
  settings,
  grid: generateGridFromSettings(settings),
  createdAt: new Date().toISOString(),
});

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

export const useLayoutStore = create<LayoutState>()(
  persist(
    (set, get) => ({
      currentLayout: null,
      settings: DEFAULT_SETTINGS,
      selectedZone: 'sleep',
      selectedIssueId: null,
      isPainting: false,
      paintAction: null,
      history: createInitialHistory(),
      canUndo: false,
      canRedo: false,
      savedLayouts: [],
      compareLayoutA: null,
      compareLayoutB: null,
      rulesEditorOpen: false,
      theme: 'dark',

      toggleTheme: () => {
        set((state) => ({ theme: state.theme === 'light' ? 'dark' : 'light' }));
      },
      setTheme: (theme) => set({ theme }),

      highlightedCells: new Set<string>(),
      highlightCells: (cells) => {
        set({
          highlightedCells: new Set(cells.map((c) => `${c.r},${c.c}`)),
        });
      },
      clearHighlight: () => set({ highlightedCells: new Set() }),

      hoveredCell: null,
      setHoveredCell: (x, y) => set({ hoveredCell: { x, y } }),
      clearHoveredCell: () => set({ hoveredCell: null }),

      // Editor tools
      currentTool: 'brush',
      selectedCells: new Set<string>(),
      paintStartCell: null,
      setCurrentTool: (tool: 'brush' | 'rectangle' | 'fill' | 'line' | 'eraser' | 'select') => set({ currentTool: tool }),
      setSelectedCells: (cells) => set({ selectedCells: new Set(cells.map(([x, y]) => `${x},${y}`)) }),
      clearSelection: () => set({ selectedCells: new Set() }),

      refreshSavedLayouts: () => {
        set({ savedLayouts: getSavedLayouts() });
      },

      loadPresets: () => {
        // Seed presets if empty (handled by storage.ts seedPresetsIfEmpty)
        set({ savedLayouts: getSavedLayouts() });
      },

      setCompareLayoutA: (layout) => set({ compareLayoutA: layout }),
      setCompareLayoutB: (layout) => set({ compareLayoutB: layout }),
      clearComparison: () => set({ compareLayoutA: null, compareLayoutB: null }),

      // Keyboard shortcuts
      setSelectedZoneByIndex: (index) => {
        const zone = ZONE_TYPES[index];
        if (zone) set({ selectedZone: zone });
      },

      selectEraser: () => set({ selectedZone: null }),

      setSettings: (newSettings) => {
        const currentSettings = get().settings;
        const updatedSettings = { ...currentSettings, ...newSettings };

        updatedSettings.crewSize = clamp(updatedSettings.crewSize, CREW_SIZE_RANGE.min, CREW_SIZE_RANGE.max);
        updatedSettings.width = clamp(updatedSettings.width, GRID_DIMENSION_RANGE.min, GRID_DIMENSION_RANGE.max);
        updatedSettings.height = clamp(updatedSettings.height, GRID_DIMENSION_RANGE.min, GRID_DIMENSION_RANGE.max);
        updatedSettings.missionDays = clamp(updatedSettings.missionDays, MISSION_DAYS_RANGE.min, MISSION_DAYS_RANGE.max);

        const newGrid = generateGridFromSettings(updatedSettings);

        set((state) => {
          const newLayout = state.currentLayout
            ? {
                ...state.currentLayout,
                settings: updatedSettings,
                grid: mergeZones(state.currentLayout.grid, newGrid),
              }
            : null;

          // Push to history (the layout before this change, so undo can revert it)
          const newHistory = state.currentLayout
            ? pushHistory(state.history, state.currentLayout)
            : state.history;

          return {
            settings: updatedSettings,
            currentLayout: newLayout,
            history: newHistory,
            canUndo: canUndo(newHistory),
            canRedo: canRedo(newHistory),
          };
        });
      },

      updateRulesConfig: (config) => {
        const currentSettings = get().settings;
        const currentRules = currentSettings.rulesConfig ?? {};
        const updatedRulesConfig = { 
          ...currentRules, 
          ...config 
        };
        // Deep merge nested objects
        if (config.volume) {
          updatedRulesConfig.volume = { 
            ...currentRules.volume, 
            ...config.volume,
            minVolumePerPerson: {
              ...(currentRules.volume?.minVolumePerPerson ?? { short: 10, medium: 15, long: 20 }),
              ...(config.volume.minVolumePerPerson ?? {}),
            }
          };
        }
        if (config.egress) {
          updatedRulesConfig.egress = { 
            ...currentRules.egress, 
            ...config.egress,
            maxPathLength: {
              ...(currentRules.egress?.maxPathLength ?? { crewLE3: 15, crewGT3: 10 }),
              ...(config.egress.maxPathLength ?? {}),
            }
          };
        }
        if (config.noise) {
          const defaultNoiseLevels: Record<ZoneType, number> = { sleep: 0, exercise: 3, hygiene: 2, food: 1, work: 3, medical: 1, storage: 0, exit: 0, eclss: 2 };
          const defaultSensitivities: Record<ZoneType, number> = { sleep: 3, exercise: 0, hygiene: 0, food: 1, work: 2, medical: 3, storage: 0, exit: 0, eclss: 0 };
          
          updatedRulesConfig.noise = { 
            ...currentRules.noise, 
            ...config.noise,
            noiseLevels: {
              ...defaultNoiseLevels,
              ...(currentRules.noise?.noiseLevels ?? {}),
              ...(config.noise.noiseLevels ?? {}),
            },
            sensitivities: {
              ...defaultSensitivities,
              ...(currentRules.noise?.sensitivities ?? {}),
              ...(config.noise.sensitivities ?? {}),
            },
            bufferCells: {
              ...(currentRules.noise?.bufferCells ?? { short: 0, medium: 1, long: 2 }),
              ...(config.noise.bufferCells ?? {}),
            }
          };
        }
        if (config.requirements) {
          updatedRulesConfig.requirements = { 
            ...currentRules.requirements, 
            ...config.requirements,
            medicalMinAreaPerPerson: {
              ...(currentRules.requirements?.medicalMinAreaPerPerson ?? { short: 0.5, medium: 0.75, long: 1.0 }),
              ...(config.requirements.medicalMinAreaPerPerson ?? {}),
            },
            exerciseMinAreaPerPerson: {
              ...(currentRules.requirements?.exerciseMinAreaPerPerson ?? { short: 1.0, medium: 1.5, long: 2.0 }),
              ...(config.requirements.exerciseMinAreaPerPerson ?? {}),
            }
          };
        }

        const updatedSettings = { ...currentSettings, rulesConfig: updatedRulesConfig };

        set((state) => ({
          settings: updatedSettings,
          currentLayout: state.currentLayout
            ? { ...state.currentLayout, settings: updatedSettings }
            : null,
        }));
      },

      // Alias for RulesEditorDrawer
      setRulesConfig: (config: Partial<RulesConfigOverride>) => get().updateRulesConfig(config),

      resetRulesConfig: () => {
        const currentSettings = get().settings;
        const updatedSettings = { ...currentSettings, rulesConfig: undefined };

        set((state) => ({
          settings: updatedSettings,
          currentLayout: state.currentLayout
            ? { ...state.currentLayout, settings: updatedSettings }
            : null,
        }));
      },

      paintCell: (x, y, zone) => {
        const { currentLayout } = get();
        if (!currentLayout) return;

        const newGrid = currentLayout.grid.map((row, rowIndex) =>
          row.map((cell, colIndex) => {
            if (colIndex === x && rowIndex === y) {
              return zone;
            }
            return cell;
          })
        );

        const newLayout = { ...currentLayout, grid: newGrid };
        const newHistory = pushHistory(get().history, currentLayout);

        set({
          currentLayout: newLayout,
          history: newHistory,
          canUndo: canUndo(newHistory),
          canRedo: canRedo(newHistory),
        });
      },

      paintCells: (cells, zone) => {
        const { currentLayout } = get();
        if (!currentLayout || cells.length === 0) return;

        const newGrid = currentLayout.grid.map((row) => [...row]);
        let changed = false;
        for (const { x, y } of cells) {
          if (newGrid[y]?.[x] === 'void') continue;
          if (newGrid[y][x] === zone) continue;
          newGrid[y][x] = zone;
          changed = true;
        }
        if (!changed) return;

        const newLayout = { ...currentLayout, grid: newGrid };
        const newHistory = pushHistory(get().history, currentLayout);

        set({
          currentLayout: newLayout,
          history: newHistory,
          canUndo: canUndo(newHistory),
          canRedo: canRedo(newHistory),
        });
      },

      clearCell: (x, y) => {
        const { currentLayout } = get();
        if (!currentLayout) return;

        const newGrid = currentLayout.grid.map((row, rowIndex) =>
          row.map((cell, colIndex) => {
            if (colIndex === x && rowIndex === y && cell !== 'void') {
              return null;
            }
            return cell;
          })
        );

        const newLayout = { ...currentLayout, grid: newGrid };
        const newHistory = pushHistory(get().history, currentLayout);

        set({
          currentLayout: newLayout,
          history: newHistory,
          canUndo: canUndo(newHistory),
          canRedo: canRedo(newHistory),
        });
      },

      resetGrid: () => {
        const { currentLayout, settings } = get();
        if (!currentLayout) return;

        const newGrid = generateGridFromSettings(settings);
        const newLayout = { ...currentLayout, grid: newGrid };
        const newHistory = pushHistory(get().history, currentLayout);

        set({
          currentLayout: newLayout,
          history: newHistory,
          canUndo: canUndo(newHistory),
          canRedo: canRedo(newHistory),
        });
      },

      fillRectangle: (layout, x1, y1, x2, y2, zone) => {
        if (!layout) return;
        const newGrid = layout.grid.map((row) => [...row]);
        const minX = Math.min(x1, x2);
        const maxX = Math.max(x1, x2);
        const minY = Math.min(y1, y2);
        const maxY = Math.max(y1, y2);
        for (let y = minY; y <= maxY; y++) {
          for (let x = minX; x <= maxX; x++) {
            if (newGrid[y]?.[x] !== 'void') {
              newGrid[y][x] = zone;
            }
          }
        }
        const newLayout = { ...layout, grid: newGrid };
        const newHistory = pushHistory(get().history, layout);
        set({
          currentLayout: newLayout,
          history: newHistory,
          canUndo: canUndo(newHistory),
          canRedo: canRedo(newHistory),
        });
      },

      floodFill: (layout, x, y, zone) => {
        const targetZone = layout.grid[y]?.[x];
        if (targetZone === zone || targetZone === 'void') return;

        const newGrid = layout.grid.map((row) => [...row]);
        const visited = new Set<string>();
        const queue: [number, number][] = [[x, y]];

        while (queue.length > 0) {
          const [cx, cy] = queue.shift()!;
          const key = `${cx},${cy}`;
          if (visited.has(key)) continue;
          visited.add(key);
          if (layout.grid[cy]?.[cx] !== targetZone) continue;
          newGrid[cy][cx] = zone;
          for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
            const nx = cx + dx;
            const ny = cy + dy;
            if (
              nx >= 0 &&
              nx < layout.grid[0]?.length &&
              ny >= 0 &&
              ny < layout.grid.length &&
              layout.grid[ny]?.[nx] === targetZone
            ) {
              queue.push([nx, ny]);
            }
          }
        }

        const newLayout = { ...layout, grid: newGrid };
        const newHistory = pushHistory(get().history, layout);
        set({
          currentLayout: newLayout,
          history: newHistory,
          canUndo: canUndo(newHistory),
          canRedo: canRedo(newHistory),
        });
      },

      drawLine: (layout, x1, y1, x2, y2, zone) => {
        if (!layout) return;

        const newGrid = layout.grid.map((row) => [...row]);
        const dx = Math.abs(x2 - x1);
        const dy = Math.abs(y2 - y1);
        const sx = x1 < x2 ? 1 : -1;
        const sy = y1 < y2 ? 1 : -1;
        let err = dx - dy;

        let cx = x1;
        let cy = y1;
        while (true) {
          if (newGrid[cy]?.[cx] !== 'void') {
            newGrid[cy][cx] = zone;
          }
          if (cx === x2 && cy === y2) break;
          const e2 = 2 * err;
          if (e2 > -dy) {
            err -= dy;
            cx += sx;
          }
          if (e2 < dx) {
            err += dx;
            cy += sy;
          }
        }

        const newLayout = { ...layout, grid: newGrid };
        const newHistory = pushHistory(get().history, layout);
        set({
          currentLayout: newLayout,
          history: newHistory,
          canUndo: canUndo(newHistory),
          canRedo: canRedo(newHistory),
        });
      },

      setSelectedZone: (zone) => set({ selectedZone: zone }),

      setSelectedIssue: (id) => set({ selectedIssueId: id }),

      selectAllCells: () => {
        const { currentLayout } = get();
        if (!currentLayout) return;
        const cells: [number, number][] = [];
        for (let y = 0; y < currentLayout.grid.length; y++) {
          for (let x = 0; x < currentLayout.grid[y].length; x++) {
            if (currentLayout.grid[y][x] !== 'void' && currentLayout.grid[y][x] !== null) {
              cells.push([x, y]);
            }
          }
        }
        set({ selectedCells: new Set(cells.map(([xx, yy]) => `${xx},${yy}`)) });
      },

      deleteSelectedCells: () => {
        const { currentLayout } = get();
        if (!currentLayout) return;
        const newGrid = currentLayout.grid.map((row) => [...row]);
        for (const key of get().selectedCells) {
          const [x, y] = key.split(',').map(Number);
          if (newGrid[y]?.[x] !== 'void') newGrid[y][x] = null;
        }
        const newLayout = { ...currentLayout, grid: newGrid };
        const newHistory = pushHistory(get().history, currentLayout);
        set({
          currentLayout: newLayout,
          history: newHistory,
          canUndo: canUndo(newHistory),
          canRedo: canRedo(newHistory),
          selectedCells: new Set(),
        });
      },

      saveCurrentLayout: (name) => {
        const { currentLayout } = get();
        if (!currentLayout) return;

        const saved = saveLayoutUtil(currentLayout, name.trim() || currentLayout.name);
        set({ currentLayout: saved, savedLayouts: getSavedLayouts() });
      },

      loadLayout: (layout) => {
        const current = get().currentLayout;
        const newHistory = current
          ? pushHistory(get().history, current)
          : get().history;
        set({ currentLayout: layout, settings: layout.settings, history: newHistory, canUndo: canUndo(newHistory), canRedo: canRedo(newHistory) });
      },

      loadPreset: (layout) => {
        const current = get().currentLayout;
        const newHistory = current
          ? pushHistory(get().history, current)
          : get().history;
        set({ currentLayout: layout, settings: layout.settings, history: newHistory, canUndo: canUndo(newHistory), canRedo: canRedo(newHistory) });
      },

      newLayout: () => {
        const { settings } = get();
        const layout = createInitialLayout(settings);
        const current = get().currentLayout;
        const newHistory = current
          ? pushHistory(get().history, current)
          : get().history;
        set({ currentLayout: layout, selectedIssueId: null, history: newHistory, canUndo: canUndo(newHistory), canRedo: canRedo(newHistory) });
      },

      deleteSavedLayout: (id) => {
        deleteLayout(id);
        set({ savedLayouts: getSavedLayouts() });
        const { compareLayoutA, compareLayoutB } = get();
        if (compareLayoutA?.id === id) set({ compareLayoutA: null });
        if (compareLayoutB?.id === id) set({ compareLayoutB: null });
      },

      renameSavedLayout: (id, name) => {
        const renamed = renameLayout(id, name);
        if (renamed) {
          set({ savedLayouts: getSavedLayouts() });
          const { compareLayoutA, compareLayoutB } = get();
          if (compareLayoutA?.id === id) set({ compareLayoutA: renamed });
          if (compareLayoutB?.id === id) set({ compareLayoutB: renamed });
        }
      },

      duplicateSavedLayout: (id) => {
        const duplicated = duplicateLayout(id);
        if (duplicated) {
          set({ savedLayouts: getSavedLayouts() });
        }
      },

      exportCurrentLayout: () => {
        const { currentLayout } = get();
        if (!currentLayout) return '';
        return exportLayout(currentLayout);
      },

      importLayoutFromJson: (json) => {
        const imported = importLayout(json);
        if (imported) {
          set({ savedLayouts: getSavedLayouts() });
        }
        return imported;
      },

      startPainting: (x, y, action) => {
        const { currentLayout, selectedZone, currentTool } = get();
        if (!currentLayout) return;
        if (action === 'paint' && !selectedZone && currentTool !== 'fill') return;

        set({ isPainting: true, paintAction: action, paintStartCell: { x, y } });

        if (action === 'paint' && selectedZone) {
          get().paintCell(x, y, selectedZone);
        } else if (action === 'erase') {
          get().clearCell(x, y);
        } else if (currentTool === 'fill') {
          get().floodFill(currentLayout, x, y, selectedZone ?? null);
        }
      },

      continuePainting: (x, y) => {
        const { isPainting, paintAction, currentTool, paintStartCell, selectedZone } = get();
        if (!isPainting || !paintAction) return;

        if (currentTool === 'brush' && paintAction === 'paint' && selectedZone) {
          get().paintCell(x, y, selectedZone);
        } else if (currentTool === 'eraser' && paintAction === 'erase') {
          get().clearCell(x, y);
        } else if (currentTool === 'rectangle' && paintAction === 'paint' && selectedZone && paintStartCell) {
          const { currentLayout } = get();
          if (currentLayout) get().fillRectangle(currentLayout, paintStartCell.x, paintStartCell.y, x, y, selectedZone);
        } else if (currentTool === 'line' && paintAction === 'paint' && selectedZone && paintStartCell) {
          const { currentLayout } = get();
          if (currentLayout) get().drawLine(currentLayout, paintStartCell.x, paintStartCell.y, x, y, selectedZone);
        } else if (currentTool === 'select' && paintAction === 'paint' && paintStartCell) {
          const cells: [number, number][] = [];
          const minX = Math.min(paintStartCell.x, x);
          const maxX = Math.max(paintStartCell.x, x);
          const minY = Math.min(paintStartCell.y, y);
          const maxY = Math.max(paintStartCell.y, y);
          for (let yy = minY; yy <= maxY; yy++) {
            for (let xx = minX; xx <= maxX; xx++) {
              cells.push([xx, yy]);
            }
          }
          set({ selectedCells: new Set(cells.map(([xx, yy]) => `${xx},${yy}`)) });
        }
      },

      stopPainting: () => set({ isPainting: false, paintAction: null }),

      openRulesEditor: () => set({ rulesEditorOpen: true }),
      closeRulesEditor: () => set({ rulesEditorOpen: false }),

      // Undo/Redo
      doUndo: () => {
        const { currentLayout, history } = get();
        if (!currentLayout) return;

        const result = undo(history, currentLayout);
        if (result.layout) {
          set({
            currentLayout: result.layout,
            settings: result.layout.settings,
            history: result.newHistory,
            canUndo: canUndo(result.newHistory),
            canRedo: canRedo(result.newHistory),
            selectedIssueId: null,
          });
        }
      },

      doRedo: () => {
        const { currentLayout, history } = get();
        if (!currentLayout) return;

        const result = redo(history, currentLayout);
        if (result.layout) {
          set({
            currentLayout: result.layout,
            settings: result.layout.settings,
            history: result.newHistory,
            canUndo: canUndo(result.newHistory),
            canRedo: canRedo(result.newHistory),
            selectedIssueId: null,
          });
        }
      },
    }),
    {
      name: 'habitat-layout-storage',
      partialize: (state) => ({
        currentLayout: state.currentLayout,
        settings: state.settings,
        theme: state.theme,
      }),
    }
  )
);