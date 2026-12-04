import { Layout } from '../types';

const MAX_HISTORY = 50;

export interface HistoryState {
  past: Layout[];
  future: Layout[];
}

export function createInitialHistory(): HistoryState {
  return { past: [], future: [] };
}

export function pushHistory(history: HistoryState, layout: Layout): HistoryState {
  // Don't push if layout is identical to last state
  const lastPast = history.past[history.past.length - 1];
  if (lastPast && layoutsEqual(lastPast, layout)) {
    return history;
  }

  const newPast = [...history.past, layout];
  if (newPast.length > MAX_HISTORY) {
    newPast.shift();
  }

  return {
    past: newPast,
    future: [], // Clear future on new action
  };
}

export function undo(history: HistoryState, currentLayout: Layout): { layout: Layout | null; newHistory: HistoryState } {
  if (history.past.length === 0) {
    return { layout: null, newHistory: history };
  }

  const previousLayout = history.past[history.past.length - 1];
  const newPast = history.past.slice(0, -1);
  const newFuture = [currentLayout, ...history.future].slice(0, MAX_HISTORY);

  return {
    layout: previousLayout,
    newHistory: { past: newPast, future: newFuture },
  };
}

export function redo(history: HistoryState, currentLayout: Layout): { layout: Layout | null; newHistory: HistoryState } {
  if (history.future.length === 0) {
    return { layout: null, newHistory: history };
  }

  const nextLayout = history.future[0];
  const newFuture = history.future.slice(1);
  const newPast = [...history.past, currentLayout].slice(-MAX_HISTORY);

  return {
    layout: nextLayout,
    newHistory: { past: newPast, future: newFuture },
  };
}

export function canUndo(history: HistoryState): boolean {
  return history.past.length > 0;
}

export function canRedo(history: HistoryState): boolean {
  return history.future.length > 0;
}

// Deep equality check for layouts (ignoring timestamps)
function layoutsEqual(a: Layout, b: Layout): boolean {
  if (a.id !== b.id) return false;
  if (a.settings.crewSize !== b.settings.crewSize) return false;
  if (a.settings.missionDays !== b.settings.missionDays) return false;
  if (a.settings.shape !== b.settings.shape) return false;
  if (a.settings.width !== b.settings.width) return false;
  if (a.settings.height !== b.settings.height) return false;
  if (a.grid.length !== b.grid.length) return false;

  for (let y = 0; y < a.grid.length; y++) {
    for (let x = 0; x < a.grid[y].length; x++) {
      if (a.grid[y][x] !== b.grid[y][x]) return false;
    }
  }

  return true;
}