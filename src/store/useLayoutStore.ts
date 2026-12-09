import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { Settings, ZoneType, Layout, DEFAULT_SETTINGS, CREW_SIZE_RANGE, GRID_DIMENSION_RANGE, MISSION_DAYS_RANGE, RulesConfigOverride } from '@/types';
import { generateGridFromSettings, mergeZones } from '@/utils/gridUtils';

interface LayoutState {
  currentLayout: Layout | null;
  settings: Settings;
  selectedZone: ZoneType | null;
  isPainting: boolean;
  paintAction: 'paint' | 'erase' | null;
  rulesEditorOpen: boolean;
  setSettings: (settings: Partial<Settings>) => void;
  updateRulesConfig: (config: Partial<RulesConfigOverride>) => void;
  setRulesConfig: (config: Partial<RulesConfigOverride>) => void;
  resetRulesConfig: () => void;
  openRulesEditor: () => void;
  closeRulesEditor: () => void;
  paintCell: (x: number, y: number) => void;
  clearCell: (x: number, y: number) => void;
  resetGrid: () => void;
  setSelectedZone: (zone: ZoneType | null) => void;
  saveLayout: (name: string) => void;
  loadLayout: (layout: Layout) => void;
  loadPreset: (layout: Layout) => void;
  newLayout: () => void;
  startPainting: (x: number, y: number, action: 'paint' | 'erase') => void;
  continuePainting: (x: number, y: number) => void;
  stopPainting: () => void;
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
      isPainting: false,
      paintAction: null,
      rulesEditorOpen: false,

      setSettings: (newSettings) => {
        const currentSettings = get().settings;
        const updatedSettings = { ...currentSettings, ...newSettings };

        updatedSettings.crewSize = clamp(updatedSettings.crewSize, CREW_SIZE_RANGE.min, CREW_SIZE_RANGE.max);
        updatedSettings.width = clamp(updatedSettings.width, GRID_DIMENSION_RANGE.min, GRID_DIMENSION_RANGE.max);
        updatedSettings.height = clamp(updatedSettings.height, GRID_DIMENSION_RANGE.min, GRID_DIMENSION_RANGE.max);
        updatedSettings.missionDays = clamp(updatedSettings.missionDays, MISSION_DAYS_RANGE.min, MISSION_DAYS_RANGE.max);

        const newGrid = generateGridFromSettings(updatedSettings);

        set((state) => ({
          settings: updatedSettings,
          currentLayout: state.currentLayout
            ? {
                ...state.currentLayout,
                settings: updatedSettings,
                grid: mergeZones(state.currentLayout.grid, newGrid),
              }
            : null,
        }));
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

        set({
          currentLayout: { ...currentLayout, grid: newGrid },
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

        set({
          currentLayout: { ...currentLayout, grid: newGrid },
        });
      },

      resetGrid: () => {
        const { currentLayout, settings } = get();
        if (!currentLayout) return;

        const newGrid = generateGridFromSettings(settings);
        set({
          currentLayout: { ...currentLayout, grid: newGrid },
        });
      },

      setSelectedZone: (zone) => set({ selectedZone: zone }),

      saveLayout: (name) => {
        const { currentLayout } = get();
        if (!currentLayout) return;

        const savedLayout = { ...currentLayout, name };
        set({ currentLayout: savedLayout });
      },

      loadLayout: (layout) => set({ currentLayout: layout, settings: layout.settings }),

      loadPreset: (layout) => set({ currentLayout: layout, settings: layout.settings }),

      newLayout: () => {
        const { settings } = get();
        const layout = createInitialLayout(settings);
        set({ currentLayout: layout });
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
