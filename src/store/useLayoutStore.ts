import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Settings, ZoneType, Layout, SavedLayout } from '../types';
import { DEFAULT_SETTINGS, CREW_SIZE_RANGE, GRID_DIMENSION_RANGE, MISSION_DAYS_RANGE, ZONE_TYPES } from '../types';
import { generateGridFromSettings, mergeZones } from '../utils/gridUtils';
import { getSavedLayouts, saveLayout as saveLayoutUtil, deleteLayout, renameLayout, duplicateLayout, importLayout, exportLayout } from '../utils/storage';
import { createInitialHistory, pushHistory, undo, redo, canUndo, canRedo, HistoryState } from '../utils/history';
import { seedPresetsIfEmpty } from '../data/presets';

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

  // Actions
  setSettings: (settings: Partial<Settings>) => void;
  paintCell: (x: number, y: number) => void;
  clearCell: (x: number, y: number) => void;
  resetGrid: () => void;
  setSelectedZone: (zone: ZoneType | null) => void;
  setSelectedIssue: (id: string | null) => void;
  saveCurrentLayout: (name: string) => void;
  loadLayout: (layout: Layout) => void;
  newLayout: () => void;
  deleteSavedLayout: (id: string) => void;
  renameSavedLayout: (id: string, name: string) => void;
  duplicateSavedLayout: (id: string) => void;
  exportCurrentLayout: () => string;
  importLayoutFromJson: (json: string) => SavedLayout | null;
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
      selectedZone: null,
      selectedIssueId: null,
      isPainting: false,
      paintAction: null,
      history: createInitialHistory(),
      canUndo: false,
      canRedo: false,
      savedLayouts: [],
      compareLayoutA: null,
      compareLayoutB: null,

      refreshSavedLayouts: () => {
        set({ savedLayouts: getSavedLayouts() });
      },

      loadPresets: () => {
        seedPresetsIfEmpty();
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

          // Push to history
          const newHistory = newLayout ? pushHistory(state.history, newLayout) : state.history;

          return {
            settings: updatedSettings,
            currentLayout: newLayout,
            history: newHistory,
            canUndo: canUndo(newHistory),
            canRedo: canRedo(newHistory),
          };
        });
      },

      paintCell: (x, y) => {
        const { currentLayout, selectedZone } = get();
        if (!currentLayout || !selectedZone) return;

        const newGrid = currentLayout.grid.map((row, rowIndex) =>
          row.map((cell, colIndex) => {
            if (colIndex === x && rowIndex === y && cell !== 'void') {
              return selectedZone;
            }
            return cell;
          })
        );

        const newLayout = { ...currentLayout, grid: newGrid };
        const newHistory = pushHistory(get().history, newLayout);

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
        const newHistory = pushHistory(get().history, newLayout);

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
        const newHistory = pushHistory(get().history, newLayout);

        set({
          currentLayout: newLayout,
          history: newHistory,
          canUndo: canUndo(newHistory),
          canRedo: canRedo(newHistory),
        });
      },

      setSelectedZone: (zone) => set({ selectedZone: zone }),

      setSelectedIssue: (id) => set({ selectedIssueId: id }),

      saveCurrentLayout: (name) => {
        const { currentLayout } = get();
        if (!currentLayout) return;

        const saved = saveLayoutUtil(currentLayout, name.trim() || currentLayout.name);
        set({ currentLayout: saved, savedLayouts: getSavedLayouts() });
      },

      loadLayout: (layout) => {
        const newHistory = pushHistory(get().history, layout);
        set({ currentLayout: layout, settings: layout.settings, history: newHistory, canUndo: canUndo(newHistory), canRedo: canRedo(newHistory) });
      },

      newLayout: () => {
        const { settings } = get();
        const layout = createInitialLayout(settings);
        const newHistory = pushHistory(get().history, layout);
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
        const { selectedZone } = get();
        if (action === 'paint' && !selectedZone) return;

        set({ isPainting: true, paintAction: action });
        if (action === 'paint') {
          get().paintCell(x, y);
        } else {
          get().clearCell(x, y);
        }
      },

      continuePainting: (x, y) => {
        const { isPainting, paintAction } = get();
        if (!isPainting || !paintAction) return;

        if (paintAction === 'paint') {
          get().paintCell(x, y);
        } else {
          get().clearCell(x, y);
        }
      },

      stopPainting: () => set({ isPainting: false, paintAction: null }),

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
      }),
    }
  )
);