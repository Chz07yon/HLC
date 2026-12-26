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

const bounds = { minX: 0, maxX: 9, minY: 0, maxY: 9 };

describe('clientToCell', () => {
  it('maps a cell exactly at its top-left corner', () => {
    const rect = makeRect(100, 100, 300, 300); // 10x10 grid at 30px/cell
    const result = clientToCell(rect, 100, 100, 30, bounds);
    expect(result).toEqual({ x: 0, y: 0 });
  });

  it('maps a cell at the far bottom-right', () => {
    const rect = makeRect(100, 100, 300, 300);
    const result = clientToCell(rect, 389, 389, 30, bounds);
    expect(result).toEqual({ x: 9, y: 9 });
  });

  it('maps a cell in the middle', () => {
    const rect = makeRect(100, 100, 300, 300);
    const result = clientToCell(rect, 215, 145, 30, bounds);
    expect(result).toEqual({ x: 3, y: 1 });
  });

  it('returns null for a point left of the grid', () => {
    const rect = makeRect(100, 100, 300, 300);
    const result = clientToCell(rect, 99, 150, 30, bounds);
    expect(result).toBeNull();
  });

  it('returns null for a point above the grid', () => {
    const rect = makeRect(100, 100, 300, 300);
    const result = clientToCell(rect, 150, 99, 30, bounds);
    expect(result).toBeNull();
  });

  it('returns null for a point right of the grid', () => {
    const rect = makeRect(100, 100, 300, 300);
    const result = clientToCell(rect, 401, 150, 30, bounds);
    expect(result).toBeNull();
  });

  it('returns null for a point below the grid', () => {
    const rect = makeRect(100, 100, 300, 300);
    const result = clientToCell(rect, 150, 401, 30, bounds);
    expect(result).toBeNull();
  });

  it('handles non-zero origin bounds (e.g. cropped grid)', () => {
    const rect = makeRect(200, 200, 300, 300);
    const croppedBounds = { minX: 5, maxX: 14, minY: 5, maxY: 14 };
    // cell (5,5) is at rect.left + 5*30 = 350, rect.top + 5*30 = 350
    const result = clientToCell(rect, 350, 350, 30, croppedBounds);
    expect(result).toEqual({ x: 5, y: 5 });
  });

  it('handles centering offset: grid not at origin', () => {
    const rect = makeRect(50, 75, 300, 300);
    const result = clientToCell(rect, 80, 105, 30, bounds);
    expect(result).toEqual({ x: 1, y: 1 });
  });
});
