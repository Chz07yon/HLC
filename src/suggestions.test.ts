import { describe, it, expect } from 'vitest';
import { suggestImprovements, type Suggestion, type Edit } from './suggestions';
import { analyze } from './rules';
import type { Layout, ZoneType } from './types';

function createTestGrid(): (ZoneType | null | 'void')[][] {
  const row: (ZoneType | null | 'void')[] = Array(10).fill('void') as (ZoneType | null | 'void')[];
  return Array(10).fill(null).map(() => [...row]);
}

function createTestLayout(overrides: Partial<Layout> = {}): Layout {
  return {
    id: 'test-layout',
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
  } as Layout;
}

function cellAt(grid: Layout['grid'], r: number, c: number, zone: ZoneType | null | 'void'): Layout['grid'] {
  const newGrid = grid.map((row) => [...row]);
  newGrid[r][c] = zone;
  return newGrid;
}

function applyEditsToLayout(layout: Layout, edits: Edit[]): Layout {
  const newGrid = layout.grid.map((row) => [...row]);
  for (const edit of edits) {
    if (edit.y >= 0 && edit.y < newGrid.length && edit.x >= 0 && edit.x < newGrid[edit.y].length) {
      newGrid[edit.y][edit.x] = edit.zone;
    }
  }
  return { ...layout, id: crypto.randomUUID(), grid: newGrid };
}

describe('suggestImprovements', () => {
  describe('saveLayout', () => {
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
  });

  describe('deleteLayout', () => {
    it('removes layout by ID', () => {
      const layout = createTestLayout();
      saveLayout(layout);
      deleteLayout(layout.id);
      const layouts = getSavedLayouts();
      expect(layouts).toHaveLength(0);
    });
  });

  describe('renameLayout', () => {
    it('renames layout and updates savedAt', () => {
      const layout = createTestLayout({ name: 'Original' });
      const saved = saveLayout(layout);
      const renamed = renameLayout(saved.id, 'New Name');
      expect(renamed).not.toBeNull();
      expect(renamed!.name).toBe('New Name');
    });
  });

  describe('duplicateLayout', () => {
    it('creates a copy with new ID and timestamps', () => {
      const layout = createTestLayout({ name: 'Original' });
      const saved = saveLayout(layout);
      const duplicated = duplicateLayout(saved.id);
      expect(duplicated).not.toBeNull();
      expect(duplicated!.id).not.toBe(saved.id);
      expect(duplicated!.name).toBe('Original (Copy)');
    });
  });

  describe('exportLayout', () => {
    it('exports layout as JSON with version wrapper', () => {
      const layout = createTestLayout({ name: 'Export Test' });
      const json = exportLayout(layout);
      const parsed = JSON.parse(json) as { version: number; exportedAt: string; layout: Layout };
      expect(parsed.version).toBe(LAYOUT_VERSION);
      expect(parsed.layout.id).toBe(layout.id);
    });
  });

  describe('importLayout', () => {
    it('imports wrapped export format', () => {
      const layout = createTestLayout({ name: 'Import Test' });
      const json = exportLayout(layout);
      const imported = importLayout(json);
      expect(imported).not.toBeNull();
      expect(imported!.name).toBe('Import Test (Imported)');
    });

    it('rejects unknown version', () => {
      const layout = createTestLayout({ name: 'Test' });
      const exportData = { version: 999, exportedAt: new Date().toISOString(), layout };
      const imported = importLayout(JSON.stringify(exportData));
      expect(imported).toBeNull();
    });
  });
});