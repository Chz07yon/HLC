import { Layout, SavedLayout, LAYOUT_VERSION, migrateLayout } from '../types';

const STORAGE_KEY = 'habitat-saved-layouts';
const MAX_LAYOUTS = 50;

function readSavedLayouts(): SavedLayout[] {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    if (!data) return [];
    const parsed = JSON.parse(data) as unknown;
    if (!Array.isArray(parsed)) return [];
    // Migrate each layout to current version
    return parsed
      .filter(isValidSavedLayout)
      .map(migrateLayout);
  } catch {
    return [];
  }
}

function writeSavedLayouts(layouts: SavedLayout[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(layouts));
  } catch (e) {
    console.error('Failed to save layouts:', e);
  }
}

function isValidSavedLayout(obj: unknown): obj is SavedLayout {
  if (!obj || typeof obj !== 'object') return false;
  const l = obj as Record<string, unknown>;
  return (
    typeof l.id === 'string' &&
    typeof l.name === 'string' &&
    typeof l.createdAt === 'string' &&
    typeof l.savedAt === 'string' &&
    typeof l.version === 'number' &&
    typeof l.settings === 'object' &&
    Array.isArray(l.grid)
  );
}

function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export function getSavedLayouts(): SavedLayout[] {
  return readSavedLayouts().sort((a, b) =>
    new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime()
  );
}

export function saveLayout(layout: Layout, name?: string): SavedLayout {
  const layouts = readSavedLayouts();

  // Remove oldest if at max
  if (layouts.length >= MAX_LAYOUTS) {
    layouts.pop();
  }

  const savedLayout: SavedLayout = {
    ...layout,
    name: name ?? layout.name,
    savedAt: new Date().toISOString(),
    version: LAYOUT_VERSION,
  };

  // Check if updating existing
  const existingIndex = layouts.findIndex(l => l.id === layout.id);
  if (existingIndex >= 0) {
    layouts[existingIndex] = savedLayout;
  } else {
    layouts.unshift(savedLayout);
  }

  writeSavedLayouts(layouts);
  return savedLayout;
}

export function deleteLayout(id: string): void {
  const layouts = readSavedLayouts().filter(l => l.id !== id);
  writeSavedLayouts(layouts);
}

export function renameLayout(id: string, newName: string): SavedLayout | null {
  const layouts = readSavedLayouts();
  const index = layouts.findIndex(l => l.id === id);
  if (index < 0) return null;

  layouts[index] = {
    ...layouts[index],
    name: newName.trim() || layouts[index].name,
    savedAt: new Date().toISOString(),
  };
  writeSavedLayouts(layouts);
  return layouts[index];
}

export function duplicateLayout(id: string): SavedLayout | null {
  const layouts = readSavedLayouts();
  const original = layouts.find(l => l.id === id);
  if (!original) return null;

  const duplicate: SavedLayout = {
    ...original,
    id: generateId(),
    name: `${original.name} (Copy)`,
    createdAt: new Date().toISOString(),
    savedAt: new Date().toISOString(),
  };

  if (layouts.length >= MAX_LAYOUTS) {
    layouts.pop();
  }
  layouts.unshift(duplicate);
  writeSavedLayouts(layouts);
  return duplicate;
}

export function exportLayout(layout: Layout): string {
  const exportData = {
    version: LAYOUT_VERSION,
    exportedAt: new Date().toISOString(),
    layout: {
      ...layout,
      // Ensure we don't export savedAt/version from SavedLayout
      id: layout.id,
      name: layout.name,
      settings: layout.settings,
      grid: layout.grid,
      createdAt: layout.createdAt,
    },
  };
  return JSON.stringify(exportData, null, 2);
}

export function importLayout(json: string): SavedLayout | null {
  try {
    const data = JSON.parse(json) as Record<string, unknown>;

    // Handle both direct layout and wrapped export format
    let layout: Layout;
    const hasLayout = typeof data.layout === 'object' && data.layout !== null;
    const hasVersion = typeof data.version === 'number';
    if (hasLayout && hasVersion) {
      // Wrapped export format - validate version
      const exportVersion = data.version as number;
      if (exportVersion !== LAYOUT_VERSION) {
        throw new Error(`Unsupported layout version: ${exportVersion}. Current version is ${LAYOUT_VERSION}.`);
      }
      layout = data.layout as Layout;
    } else if (
      typeof data.id === 'string' &&
      typeof data.settings === 'object' &&
      Array.isArray(data.grid)
    ) {
      // Direct layout format
      layout = data as unknown as Layout;
    } else {
      throw new Error('Invalid layout format');
    }

    // Validate required fields
    if (!layout.id || !layout.name || !layout.settings || !Array.isArray(layout.grid)) {
      throw new Error('Missing required layout fields');
    }

    // Validate grid structure
    if (!layout.grid.every(row => Array.isArray(row))) {
      throw new Error('Invalid grid structure');
    }

    // Migrate to current version (handles rulesConfig defaults)
    const migrated = migrateLayout(layout);

    // Create new saved layout with new ID and timestamps
    const imported: SavedLayout = {
      ...migrated,
      id: generateId(),
      name: `${migrated.name} (Imported)`,
      createdAt: new Date().toISOString(),
      savedAt: new Date().toISOString(),
      version: LAYOUT_VERSION,
    };

    const layouts = readSavedLayouts();
    if (layouts.length >= MAX_LAYOUTS) {
      layouts.pop();
    }
    layouts.unshift(imported);
    writeSavedLayouts(layouts);

    return imported;
  } catch (e) {
    console.error('Import failed:', e);
    return null;
  }
}

export function clearAllLayouts(): void {
  writeSavedLayouts([]);
}