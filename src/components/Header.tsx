import { useLayoutStore } from '../store/useLayoutStore';
import { useEffect } from 'react';

interface HeaderProps {
  onOpenCompare: () => void;
  onToggleShortcuts: () => void;
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
}

export function Header({ onOpenCompare, onToggleShortcuts, sidebarOpen, onToggleSidebar }: HeaderProps) {
  const {
    currentLayout,
    newLayout,
    compareLayoutA,
    compareLayoutB,
    setCompareLayoutA,
    canUndo,
    canRedo,
    doUndo,
    doRedo,
    loadPresets,
  } = useLayoutStore();

  // Load presets on first mount
  useEffect(() => {
    loadPresets();
  }, [loadPresets]);

  const handleKeyDown = (e: KeyboardEvent) => {
    // Undo/Redo
    if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey) {
      e.preventDefault();
      doUndo();
    }
    if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || (e.key === 'z' && e.shiftKey))) {
      e.preventDefault();
      doRedo();
    }
    // Shortcuts help
    if (e.key === '?' || (e.key === 'h' && (e.ctrlKey || e.metaKey))) {
      e.preventDefault();
      onToggleShortcuts();
    }
    // Escape closes modals
    if (e.key === 'Escape') {
      onToggleShortcuts();
    }
  };

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [canUndo, canRedo, doUndo, doRedo, onToggleShortcuts]);

  return (
    <header className="h-16 bg-white border-b border-gray-200 flex items-center justify-between px-4 lg:px-6 sticky top-0 z-40">
      <div className="flex items-center gap-3">
        {/* Mobile hamburger */}
        <button
          onClick={onToggleSidebar}
          className="lg:hidden p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
          aria-label={sidebarOpen ? "Close sidebar" : "Open sidebar"}
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={sidebarOpen ? "M6 18L18 6M6 6l12 12" : "M4 6h16M4 12h16M4 18h16"} />
          </svg>
        </button>

        {/* Logo/Title */}
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-navy-800 rounded-lg flex items-center justify-center">
            <svg className="w-5 h-5 text-white" fill="currentColor" viewBox="0 0 24 24">
              <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
            </svg>
          </div>
          <div>
            <h1 className="text-lg font-semibold text-gray-900">Habitat Layout Creator</h1>
            <span className="text-xs text-gray-500">v0.5.0</span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2">
        {currentLayout && (
          <span className="text-sm text-gray-500 hidden sm:inline-flex items-center px-3 py-1 text-gray-600 bg-gray-50 rounded-lg">
            <span className="font-mono">{currentLayout.name}</span>
            <span className="mx-2 text-gray-400">•</span>
            <span className="capitalize">{currentLayout.settings.shape}</span>
            <span className="mx-2 text-gray-400">•</span>
            <span>{currentLayout.settings.crewSize} crew</span>
          </span>
        )}

        {/* Undo/Redo */}
        <button
          onClick={doUndo}
          disabled={!canUndo}
          className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
          title="Undo (Ctrl+Z)"
          aria-label="Undo"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 16l-4-4m0 0l4-4m-4 4h18" />
          </svg>
        </button>
        <button
          onClick={doRedo}
          disabled={!canRedo}
          className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
          title="Redo (Ctrl+Y)"
          aria-label="Redo"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 14h18M17 8l4 4m0 0l-4 4m-4-4H7" />
          </svg>
        </button>

        {/* Shortcuts help */}
        <button
          onClick={onToggleShortcuts}
          className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
          title="Shortcuts (? / Ctrl+H)"
          aria-label="Keyboard shortcuts"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 011.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 01-1.066 2.572c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 01-2.572 1.066c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 01-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 01-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 012.573-1.066c1.543-.94 3.31.826 2.37 2.37.996.608 2.296.07 2.572-1.065z" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
        </button>

        {/* Compare */}
        <button
          onClick={() => {
            if (currentLayout && !compareLayoutA) {
              setCompareLayoutA(currentLayout as any);
            }
            onOpenCompare();
          }}
          disabled={!currentLayout && (!compareLayoutA || !compareLayoutB)}
          className="px-3 py-1.5 text-sm font-medium text-red-700 bg-red-50 border border-red-300 rounded-lg hover:bg-red-100 transition-colors disabled:opacity-50 hidden sm:inline-flex"
        >
          Compare
        </button>

        {/* New Layout */}
        <button
          onClick={newLayout}
          className="px-3 py-1.5 text-sm font-medium text-blue-700 bg-blue-50 border border-blue-300 rounded-lg hover:bg-blue-100 transition-colors"
        >
          New Layout
        </button>
      </div>
    </header>
  );
}