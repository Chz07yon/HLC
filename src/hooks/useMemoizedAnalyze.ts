import { useMemo, useRef } from 'react';
import { analyze, type Issue } from '../rules';
import type { Layout } from '../types';

interface AnalyzeCache {
  key: string;
  issues: Issue[];
}

/**
 * Creates a stable cache key from layout grid and settings.
 * Uses JSON.stringify for grid + relevant settings to ensure
 * same layout produces same key.
 */
function createCacheKey(layout: Layout): string {
  const { grid, settings } = layout;
  // Only include settings that affect analysis
  const relevantSettings = {
    crewSize: settings.crewSize,
    missionDays: settings.missionDays,
    shape: settings.shape,
    rulesConfig: settings.rulesConfig,
  };
  return JSON.stringify({ grid, settings: relevantSettings });
}

/**
 * Hook that memoizes the analyze function using a simple cache.
 * Only re-runs analyze when the layout actually changes (grid or relevant settings).
 */
export function useMemoizedAnalyze(layout: Layout | null): Issue[] {
  const cacheRef = useRef<AnalyzeCache | null>(null);
  
  return useMemo(() => {
    if (!layout) return [];
    
    const key = createCacheKey(layout);
    
    // Return cached result if key matches
    if (cacheRef.current?.key === key) {
      return cacheRef.current.issues;
    }
    
    // Compute new result and cache it
    const issues = analyze(layout);
    cacheRef.current = { key, issues };
    return issues;
  }, [layout]);
}

/**
 * Hook that debounces a callback function.
 */
export function useDebouncedCallback<T extends (...args: unknown[]) => void>(
  callback: T,
  delay: number
): T {
  const timeoutRef = useRef<number | null>(null);
  const callbackRef = useRef(callback);
  
  // Keep callback ref up to date
  callbackRef.current = callback;
  
  return useMemo(() => {
    return ((...args: unknown[]) => {
      if (timeoutRef.current !== null) {
        clearTimeout(timeoutRef.current);
      }
      timeoutRef.current = window.setTimeout(() => {
        callbackRef.current(...args);
        timeoutRef.current = null;
      }, delay);
    }) as T;
  }, [delay]);
}