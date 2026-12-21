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