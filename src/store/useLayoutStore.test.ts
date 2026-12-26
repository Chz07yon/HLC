import { describe, it, expect, beforeEach } from 'vitest';
import { useLayoutStore } from './useLayoutStore';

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