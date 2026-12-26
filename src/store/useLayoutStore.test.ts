import { describe, it, expect, beforeEach } from 'vitest';
import { useLayoutStore } from './useLayoutStore';
import { cellsBetween } from '../utils/gridUtils';

describe('useLayoutStore theme', () => {
  beforeEach(() => {
    // Reset the store to default state before each test
    useLayoutStore.setState({ theme: 'dark' });
  });

  it('defaults to dark theme', () => {
    const { theme } = useLayoutStore.getState();
    expect(theme).toBe('dark');
  });

  it('toggleTheme switches from dark to light', () => {
    const { toggleTheme, theme } = useLayoutStore.getState();
    expect(theme).toBe('dark');
    toggleTheme();
    expect(useLayoutStore.getState().theme).toBe('light');
  });

  it('toggleTheme switches from light to dark', () => {
    const { setTheme, toggleTheme } = useLayoutStore.getState();
    setTheme('light');
    toggleTheme();
    expect(useLayoutStore.getState().theme).toBe('dark');
  });

  it('setTheme sets light theme', () => {
    const { setTheme } = useLayoutStore.getState();
    setTheme('light');
    expect(useLayoutStore.getState().theme).toBe('light');
  });

  it('setTheme sets dark theme', () => {
    const { setTheme } = useLayoutStore.getState();
    setTheme('dark');
    expect(useLayoutStore.getState().theme).toBe('dark');
  });

  it('toggleTheme toggles twice back to original', () => {
    const { toggleTheme } = useLayoutStore.getState();
    toggleTheme();
    expect(useLayoutStore.getState().theme).toBe('light');
    toggleTheme();
    expect(useLayoutStore.getState().theme).toBe('dark');
  });
});

describe('useLayoutStore default zone', () => {
  it('defaults selectedZone to sleep', () => {
    const { selectedZone } = useLayoutStore.getState();
    expect(selectedZone).toBe('sleep');
  });

  it('startPainting on empty cell paints sleep', () => {
    const { newLayout, startPainting } = useLayoutStore.getState();

    // First create a layout
    newLayout();

    const { currentLayout } = useLayoutStore.getState();
    if (!currentLayout) throw new Error('No current layout');

    // Find an empty cell
    let targetCell: [number, number] | null = null;
    for (let y = 0; y < currentLayout.grid.length; y++) {
      for (let x = 0; x < currentLayout.grid[y].length; x++) {
        if (currentLayout.grid[y][x] === 'void' || currentLayout.grid[y][x] === null) {
          targetCell = [x, y];
          break;
        }
      }
      if (targetCell) break;
    }

    expect(targetCell).toBeDefined();
    const [tx, ty] = targetCell!;
    startPainting(tx, ty, 'paint');

    const { currentLayout: updatedLayout } = useLayoutStore.getState();
    if (!updatedLayout) throw new Error('No layout after startPainting');
    expect(updatedLayout.grid[ty][tx]).toBe('sleep');
  });
});

describe('useLayoutStore stroke painting', () => {
  beforeEach(() => {
    useLayoutStore.setState({ selectedZone: 'sleep' });
  });

  it('paintCells fills a fast 10-cell jump with no gaps', () => {
    const { newLayout, paintCells } = useLayoutStore.getState();
    newLayout();

    const { currentLayout } = useLayoutStore.getState();
    if (!currentLayout) throw new Error('No current layout');

    // Find a horizontal run of at least 10 empty (null) cells in one row.
    let start: [number, number] | null = null;
    let end: [number, number] | null = null;
    for (let y = 0; y < currentLayout.grid.length; y++) {
      let run = 0;
      let runStart = 0;
      for (let x = 0; x < currentLayout.grid[y].length; x++) {
        if (currentLayout.grid[y][x] === null) {
          if (run === 0) runStart = x;
          run++;
          if (run >= 10) {
            start = [runStart, y];
            end = [x, y];
            break;
          }
        } else {
          run = 0;
        }
      }
      if (start) break;
    }

    expect(start).toBeDefined();
    expect(end).toBeDefined();
    const [sx, sy] = start!;
    const [ex, ey] = end!;

    paintCells(cellsBetween({ x: sx, y: sy }, { x: ex, y: ey }), 'sleep');

    const { currentLayout: after } = useLayoutStore.getState();
    if (!after) throw new Error('No layout after paintCells');
    for (let x = sx; x <= ex; x++) {
      expect(after.grid[sy][x]).toBe('sleep');
    }
  });

  it('a whole stroke batch is one undo step', () => {
    const { newLayout, paintCells, doUndo } = useLayoutStore.getState();
    newLayout();

    const { currentLayout } = useLayoutStore.getState();
    if (!currentLayout) throw new Error('No current layout');

    // Find 5 empty cells in a row.
    let start: [number, number] | null = null;
    for (let y = 0; y < currentLayout.grid.length; y++) {
      let run = 0;
      let runStart = 0;
      for (let x = 0; x < currentLayout.grid[y].length; x++) {
        if (currentLayout.grid[y][x] === null) {
          if (run === 0) runStart = x;
          run++;
          if (run >= 5) {
            start = [runStart, y];
            break;
          }
        } else {
          run = 0;
        }
      }
      if (start) break;
    }

    expect(start).toBeDefined();
    const [sx, sy] = start!;

    const beforeId = currentLayout.id;
    const historyBefore = useLayoutStore.getState().history.past.length;

    paintCells(
      cellsBetween({ x: sx, y: sy }, { x: sx + 4, y: sy }),
      'sleep'
    );

    const { currentLayout: after, history } = useLayoutStore.getState();
    if (!after) throw new Error('No layout after paintCells');
    // One history entry for the whole batch (one undo step).
    expect(history.past.length).toBe(historyBefore + 1);
    expect(after.id).toBe(beforeId); // same layout, new history entry
    expect(useLayoutStore.getState().canUndo).toBe(true);
    for (let x = sx; x <= sx + 4; x++) {
      expect(after.grid[sy][x]).toBe('sleep');
    }

    // One undo reverts the entire batch (all 5 cells).
    doUndo();
    const { currentLayout: reverted } = useLayoutStore.getState();
    if (!reverted) throw new Error('No layout after undo');
    expect(reverted.id).toBe(beforeId);
    for (let x = sx; x <= sx + 4; x++) {
      expect(reverted.grid[sy][x]).toBe(null);
    }
  });
});