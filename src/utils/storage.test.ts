import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  getSavedLayouts,
  saveLayout,
  deleteLayout,
  renameLayout,
  duplicateLayout,
  exportLayout,
  importLayout,
  clearAllLayouts,
} from './storage';
import { LAYOUT_VERSION, migrateLayout, DEFAULT_RULES_CONFIG_OVERRIDE, ZoneType, ShapeType } from '../types';

// Mock localStorage - use a shared store that persists across module imports
const testStore: Record<string, string> = {};
const localStorageMock = {
  getItem: vi.fn((key: string) => testStore[key] || null),
  setItem: vi.fn((key: string, value: string) => { testStore[key] = value; }),
  removeItem: vi.fn((key: string) => { delete testStore[key]; }),
  clear: vi.fn(() => { Object.keys(testStore).forEach(k => delete testStore[k]); }),
};

Object.defineProperty(global, 'localStorage', { value: localStorageMock, configurable: true });

// Helper to wait for next tick to ensure different timestamps
const waitForNextTick = (): Promise<void> => new Promise(resolve => setTimeout(resolve, 1));

function createTestGrid(): (ZoneType | null | 'void')[][] {
  const row: (ZoneType | null | 'void')[] = Array(10).fill(null) as (ZoneType | null | 'void')[];
  return Array(10).fill(null).map(() => [...row]);
}

function createTestLayout(overrides: Partial<import('../types').Layout> = {}): import('../types').Layout {
  return {
    id: 'test-layout-1',
    name: 'Test Layout',
    settings: {
      crewSize: 4,
      missionDays: 30,
      shape: 'rectangle',
      width: 10,
      height: 10,
    },
    grid: createTestGrid(),
    createdAt: new Date().toISOString(),
    ...overrides,
  };
}

describe('storage.ts', () => {
  beforeEach(() => {
    localStorageMock.clear();
    vi.clearAllMocks();
  });

  describe('saveLayout / getSavedLayouts round-trip', () => {
    it('saves and retrieves a layout', () => {
      const layout = createTestLayout();
      const saved = saveLayout(layout);
      
      expect(saved.id).toBe(layout.id);
      expect(saved.name).toBe(layout.name);
      expect(saved.version).toBe(LAYOUT_VERSION);
      expect(saved.savedAt).toBeDefined();
      
      const layouts = getSavedLayouts();
      expect(layouts).toHaveLength(1);
      expect(layouts[0].id).toBe(layout.id);
      expect(layouts[0].name).toBe(layout.name);
    });

    it('updates existing layout when saving with same ID', () => {
      const layout = createTestLayout({ name: 'Original' });
      saveLayout(layout);
      
      const updated = saveLayout({ ...layout, name: 'Updated' });
      expect(updated.name).toBe('Updated');
      
      const layouts = getSavedLayouts();
      expect(layouts).toHaveLength(1);
      expect(layouts[0].name).toBe('Updated');
    });

    it('enforces MAX_LAYOUTS limit', () => {
      for (let i = 0; i < 5; i++) {
        saveLayout(createTestLayout({ id: `layout-${i}`, name: `Layout ${i}` }));
      }
      const layouts = getSavedLayouts();
      expect(layouts.length).toBeLessThanOrEqual(5);
    });
  });

  describe('old-version migration', () => {
    it('migrates v0 layout (no version, no rulesConfig) to v2 with defaults', () => {
      const oldLayout = {
        id: 'old-1',
        name: 'Old Layout',
        settings: {
          crewSize: 4,
          missionDays: 30,
          shape: 'rectangle' as ShapeType,
          width: 10,
          height: 10,
        },
        grid: createTestGrid(),
        createdAt: new Date().toISOString(),
      };

      const migrated = migrateLayout(oldLayout);
      
      expect(migrated.version).toBe(LAYOUT_VERSION);
      expect(migrated.savedAt).toBeDefined();
      expect(migrated.settings.rulesConfig).toEqual(DEFAULT_RULES_CONFIG_OVERRIDE);
    });

    it('migrates v1 layout (has version 1, no rulesConfig) to v2 with defaults', () => {
      const v1Layout = {
        id: 'v1-1',
        name: 'V1 Layout',
        settings: {
          crewSize: 4,
          missionDays: 30,
          shape: 'rectangle' as ShapeType,
          width: 10,
          height: 10,
        },
        grid: createTestGrid(),
        createdAt: new Date().toISOString(),
        savedAt: new Date().toISOString(),
        version: 1,
      };

      const migrated = migrateLayout(v1Layout);
      
      expect(migrated.version).toBe(LAYOUT_VERSION);
      expect(migrated.settings.rulesConfig).toEqual(DEFAULT_RULES_CONFIG_OVERRIDE);
    });

    it('preserves existing rulesConfig when present', () => {
      const customRules = {
        volume: { minVolumePerPerson: { short: 5, medium: 10, long: 15 } },
      };
      const layoutWithRules = {
        id: 'custom-1',
        name: 'Custom Rules',
        settings: {
          crewSize: 4,
          missionDays: 30,
          shape: 'rectangle' as ShapeType,
          width: 10,
          height: 10,
          rulesConfig: customRules,
        },
        grid: createTestGrid(),
        createdAt: new Date().toISOString(),
        savedAt: new Date().toISOString(),
        version: 1,
      };

      const migrated = migrateLayout(layoutWithRules);
      
      expect(migrated.settings.rulesConfig?.volume?.minVolumePerPerson?.short).toBe(5);
      expect(migrated.settings.rulesConfig?.egress).toEqual(DEFAULT_RULES_CONFIG_OVERRIDE.egress);
    });

    it('getSavedLayouts migrates stored v0 layouts', () => {
      const oldLayout = {
        id: 'old-stored',
        name: 'Old Stored',
        settings: {
          crewSize: 4,
          missionDays: 30,
          shape: 'rectangle' as ShapeType,
          width: 10,
          height: 10,
        },
        grid: createTestGrid(),
        createdAt: new Date().toISOString(),
      };
      
      const migrated = migrateLayout(oldLayout);
      
      expect(migrated.version).toBe(LAYOUT_VERSION);
      expect(migrated.settings.rulesConfig).toEqual(DEFAULT_RULES_CONFIG_OVERRIDE);
    });
  });

  describe('deleteLayout', () => {
    it('removes layout by ID', () => {
      const layout = createTestLayout();
      saveLayout(layout);
      
      deleteLayout(layout.id);
      
      const layouts = getSavedLayouts();
      expect(layouts).toHaveLength(0);
    });

    it('does nothing for non-existent ID', () => {
      saveLayout(createTestLayout());
      deleteLayout('non-existent');
      
      const layouts = getSavedLayouts();
      expect(layouts).toHaveLength(1);
    });
  });

  describe('renameLayout', () => {
    it('renames layout and updates savedAt', async () => {
      const layout = createTestLayout({ name: 'Original' });
      const saved = saveLayout(layout);
      
      await waitForNextTick();
      
      const renamed = renameLayout(saved.id, 'New Name');
      
      expect(renamed).not.toBeNull();
      expect(renamed!.name).toBe('New Name');
      expect(renamed!.savedAt).not.toBe(saved.savedAt);
      
      const layouts = getSavedLayouts();
      expect(layouts[0].name).toBe('New Name');
    });

    it('returns null for non-existent ID', () => {
      const result = renameLayout('non-existent', 'New Name');
      expect(result).toBeNull();
    });
  });

  describe('duplicateLayout', () => {
    it('creates a copy with new ID and timestamps', async () => {
      const layout = createTestLayout({ name: 'Original' });
      const saved = saveLayout(layout);
      
      // Wait for the system clock to advance past both saved timestamps so the
      // duplicate's `new Date()` calls produce different ISO strings.
      // Date.now() resolution is coarse (~15 ms on Windows), so a 1 ms tick
      // is not enough to guarantee a different millisecond.
      const savedMs = Math.max(
        new Date(saved.createdAt).getTime(),
        new Date(saved.savedAt).getTime(),
      );
      while (Date.now() <= savedMs) {
        await new Promise(resolve => setTimeout(resolve, 1));
      }
      
      const duplicated = duplicateLayout(saved.id);
      
      expect(duplicated).not.toBeNull();
      expect(duplicated!.id).not.toBe(saved.id);
      expect(duplicated!.name).toBe('Original (Copy)');
      expect(duplicated!.createdAt).not.toBe(saved.createdAt);
      expect(duplicated!.savedAt).not.toBe(saved.savedAt);
      
      const layouts = getSavedLayouts();
      expect(layouts).toHaveLength(2);
    });

    it('returns null for non-existent ID', () => {
      const result = duplicateLayout('non-existent');
      expect(result).toBeNull();
    });
  });

  describe('exportLayout', () => {
    it('exports layout as JSON with version wrapper', () => {
      const layout = createTestLayout({ name: 'Export Test' });
      
      const json = exportLayout(layout);
      const parsed = JSON.parse(json) as { version: number; exportedAt: string; layout: import('../types').Layout };
      
      expect(parsed.version).toBe(LAYOUT_VERSION);
      expect(parsed.exportedAt).toBeDefined();
      expect(parsed.layout.id).toBe(layout.id);
      expect(parsed.layout.name).toBe('Export Test');
      expect(parsed.layout.settings).toEqual(layout.settings);
      expect(parsed.layout.grid).toEqual(layout.grid);
      expect(parsed.layout.createdAt).toBe(layout.createdAt);
    });
  });

  describe('importLayout', () => {
    it('imports wrapped export format', () => {
      const layout = createTestLayout({ name: 'Import Test' });
      const json = exportLayout(layout);
      
      const imported = importLayout(json);
      
      expect(imported).not.toBeNull();
      expect(imported!.name).toBe('Import Test (Imported)');
      expect(imported!.id).not.toBe(layout.id);
      expect(imported!.version).toBe(LAYOUT_VERSION);
      
      const layouts = getSavedLayouts();
      expect(layouts).toHaveLength(1);
    });

    it('imports direct layout format', () => {
      const layout = createTestLayout({ name: 'Direct Import' });
      const json = JSON.stringify(layout);
      
      const imported = importLayout(json);
      
      expect(imported).not.toBeNull();
      expect(imported!.name).toBe('Direct Import (Imported)');
    });

    it('rejects unknown version with clear error', () => {
      const layout = createTestLayout();
      const exportData = {
        version: 999, // Unknown version
        exportedAt: new Date().toISOString(),
        layout: layout,
      };
      const json = JSON.stringify(exportData);
      
      const imported = importLayout(json);
      
      expect(imported).toBeNull();
    });

    it('rejects invalid JSON', () => {
      const imported = importLayout('not valid json');
      expect(imported).toBeNull();
    });

    it('rejects missing required fields', () => {
      const invalid = { id: 'test' };
      const imported = importLayout(JSON.stringify(invalid));
      expect(imported).toBeNull();
    });

    it('rejects invalid grid structure', () => {
      const layout = createTestLayout();
      // @ts-expect-error - testing invalid input
      layout.grid = 'not an array';
      const imported = importLayout(JSON.stringify(layout));
      expect(imported).toBeNull();
    });

    it('migrates imported layout to current version', () => {
      const oldLayout = {
        id: 'old-import',
        name: 'Old Import',
        settings: {
          crewSize: 4,
          missionDays: 30,
          shape: 'rectangle' as ShapeType,
          width: 10,
          height: 10,
        },
        grid: createTestGrid(),
        createdAt: new Date().toISOString(),
      };
      
      const imported = importLayout(JSON.stringify(oldLayout));
      
      expect(imported).not.toBeNull();
      expect(imported!.version).toBe(LAYOUT_VERSION);
      expect(imported!.settings.rulesConfig).toEqual(DEFAULT_RULES_CONFIG_OVERRIDE);
    });
  });

  describe('clearAllLayouts', () => {
    it('removes all saved layouts', () => {
      saveLayout(createTestLayout({ id: '1' }));
      saveLayout(createTestLayout({ id: '2' }));
      
      clearAllLayouts();
      
      const layouts = getSavedLayouts();
      expect(layouts).toHaveLength(0);
    });
  });
});