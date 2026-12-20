import { Layout, ShapeType } from '@/types';
import { compressToBase64, decompressFromBase64 } from 'lz-string';

const HASH_PREFIX = 'hlc-';
const MAX_HASH_LENGTH = 2000;

/**
 * Serializes a layout into a URL-safe compressed hash string.
 * Encodes settings, grid, and rulesConfig overrides.
 */
export function encodeLayoutToHash(layout: Layout): string {
  const payload = JSON.stringify({
    settings: layout.settings,
    grid: layout.grid,
    rulesConfig: layout.settings.rulesConfig ?? null,
    version: 1,
  });
  const compressed = compressToBase64(payload);
  return `${HASH_PREFIX}${compressed}`;
}

/**
 * Decodes a URL hash string back into a partial Layout.
 * Returns null if the hash is invalid or too large.
 */
export function decodeHashToLayout(hash: string): Layout | null {
  try {
    if (!hash.startsWith(HASH_PREFIX)) return null;
    const compressed = hash.slice(HASH_PREFIX.length);
    if (compressed.length > MAX_HASH_LENGTH) return null;
    const decompressed = decompressFromBase64(compressed);
    if (!decompressed) return null;
    const parsed = JSON.parse(decompressed) as unknown;
    if (!parsed || typeof parsed !== 'object') return null;
    const { settings, grid, rulesConfig } = parsed as {
      settings?: Record<string, unknown>;
      grid?: unknown;
      rulesConfig?: unknown;
    };
    if (!settings || !Array.isArray(grid)) return null;
    const { crewSize, missionDays, shape, width, height } = settings;
    const validShapes: ShapeType[] = ['rectangle', 'L', 'circle', 'two-module'];
    if (
      typeof crewSize !== 'number' ||
      typeof missionDays !== 'number' ||
      typeof width !== 'number' ||
      typeof height !== 'number' ||
      typeof shape !== 'string' ||
      !validShapes.includes(shape as ShapeType)
    ) {
      return null;
    }
    // Validate grid cells are valid zone types
    const validCells = grid.every(
      (row: unknown[]) =>
        Array.isArray(row) &&
        row.every(
          (cell) =>
            cell === null ||
            cell === 'void' ||
            (typeof cell === 'string' &&
              ['sleep', 'exercise', 'hygiene', 'food', 'work', 'medical', 'storage', 'exit', 'eclss'].includes(cell))
        )
    );
    if (!validCells) return null;

    return {
      id: crypto.randomUUID(),
      name: 'Shared Layout',
      settings: {
        crewSize,
        missionDays,
        shape: shape as ShapeType,
        width,
        height,
        rulesConfig: rulesConfig ?? undefined,
      },
      grid: grid as unknown as Layout['grid'],
      createdAt: new Date().toISOString(),
    };
  } catch {
    return null;
  }
}