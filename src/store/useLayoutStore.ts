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

  // Actions
  setSettings: (settings: Partial<Settings>) => void;
  updateRulesConfig: (config: Partial<RulesConfigOverride>) => void;
  setRulesConfig: (config: Partial<RulesConfigOverride>) => void;
  resetRulesConfig: () => void;
  paintCell: (x: number, y: number) => void;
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

      loadPreset: (layout) => {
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