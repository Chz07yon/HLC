import { describe, it, expect } from 'vitest';
import { clientToCell } from './gridUtils';

function makeRect(left: number, top: number, width: number, height: number): DOMRect {
  return {
    left,
    top,
    right: left + width,
    bottom: top + height,
    width,
    height,
    x: left,
    y: top,
    toJSON: () => ({}),
  };
}

describe('clientToCell', () => {
  // Default settings: grid 20x20 centered in 30x30 grid.
  // Bounds: minX=5, maxX=24, minY=5, maxY=24 (20 cells visible starting at index 5).
  const defaultBounds = { minX: 5, maxX: 24, minY: 5, maxY: 24 };

  it('maps a cell exactly at its top-left corner', () => {
    const rect = makeRect(100, 100, 600, 600); // 20x20 grid at 30px/cell, offset (100,100)
    // Cell (5,5) is the first visible cell, at pixel (100, 100)
    const result = clientToCell(rect, 100, 100, 30, defaultBounds);
    expect(result).toEqual({ x: 5, y: 5 });
  });

  it('maps a cell at the far bottom-right', () => {
    const rect = makeRect(100, 100, 600, 600);
    // Cell (24,24) is at pixel (100 + 19*30, 100 + 19*30) = (670, 670)
    const result = clientToCell(rect, 670, 670, 30, defaultBounds);
    expect(result).toEqual({ x: 24, y: 24 });
  });

  it('maps a cell in the middle', () => {
    const rect = makeRect(100, 100, 600, 600);
    // Cell (8,8) is at pixel (100 + 3*30, 100 + 3*30) = (190, 190)
    const result = clientToCell(rect, 190, 190, 30, defaultBounds);
    expect(result).toEqual({ x: 8, y: 8 });
  });

  it('returns null for a point left of the grid', () => {
    const rect = makeRect(100, 100, 600, 600);
    const result = clientToCell(rect, 99, 150, 30, defaultBounds);
    expect(result).toBeNull();
  });

  it('returns null for a point above the grid', () => {
    const rect = makeRect(100, 100, 600, 600);
    const result = clientToCell(rect, 150, 99, 30, defaultBounds);
    expect(result).toBeNull();
  });

  it('returns null for a point right of the grid', () => {
    const rect = makeRect(100, 100, 600, 600);
    // Cell (24,24) is at pixel (100 + 19*30, ...) = (670, ...)
    // Cell (25,24) would be at pixel (100 + 20*30, ...) = (700, ...)
    const result = clientToCell(rect, 700, 150, 30, defaultBounds);
    expect(result).toBeNull();
  });

  it('returns null for a point below the grid', () => {
    const rect = makeRect(100, 100, 600, 600);
    const result = clientToCell(rect, 150, 700, 30, defaultBounds);
    expect(result).toBeNull();
  });

  it('handles non-zero origin bounds (e.g. cropped grid)', () => {
    const rect = makeRect(200, 200, 300, 300);
    const croppedBounds = { minX: 5, maxX: 14, minY: 5, maxY: 14 };
    // Cell (5,5) is the first visible cell, at pixel (200, 200)
    const result = clientToCell(rect, 200, 200, 30, croppedBounds);
    expect(result).toEqual({ x: 5, y: 5 });
  });

  it('handles centering offset: grid not at origin', () => {
    const rect = makeRect(50, 75, 300, 300);
    const croppedBounds = { minX: 0, maxX: 9, minY: 0, maxY: 9 };
    // Cell (1,0) is at pixel (50 + 1*30, 75 + 0*30) = (80, 75)
    const result = clientToCell(rect, 80, 75, 30, croppedBounds);
    expect(result).toEqual({ x: 1, y: 0 });
  });

  it('returns null for zero-width rect', () => {
    const rect = makeRect(100, 100, 0, 300);
    const result = clientToCell(rect, 150, 150, 30, defaultBounds);
    expect(result).toBeNull();
  });

  it('returns null for zero-height rect', () => {
    const rect = makeRect(100, 100, 300, 0);
    const result = clientToCell(rect, 150, 150, 30, defaultBounds);
    expect(result).toBeNull();
  });
});
