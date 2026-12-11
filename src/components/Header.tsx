import { useLayoutStore } from '../store/useLayoutStore';
import { useEffect, useCallback } from 'react';

interface HeaderProps {
  onToggleShortcuts: () => void;
  sidebarOpen: boolean;
  onToggleSidebar: () => void;
}

export function Header({ onToggleShortcuts, sidebarOpen, onToggleSidebar }: HeaderProps) {
  const {
    currentLayout,
    newLayout,
  } = useLayoutStore();

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    // Shortcuts help
    if (e.key === '?' || (e.key === 'h' && (e.ctrlKey || e.metaKey))) {
      e.preventDefault();
      onToggleShortcuts();
    }
    // Escape closes modals
    if (e.key === 'Escape') {
      onToggleShortcuts();
    }
  }, [onToggleShortcuts]);

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  return (
    <header className="h-16 bg-space-card border-b border-space-border flex items-center justify-between px-4 lg:px-6 sticky top-0 z-40">
      <div className="flex items-center gap-3">
        {/* Mobile hamburger */}
        <button
          onClick={onToggleSidebar}
          className="lg:hidden p-2 text-gray-400 hover:text-white hover:bg-space-bg rounded-lg transition-colors"
          aria-label={sidebarOpen ? "Close sidebar" : "Open sidebar"}
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={sidebarOpen ? "M6 18L18 6M6 6l12 12" : "M4 6h16M4 12h16M4 18h16"} />
          </svg>
        </button>

        {/* Logo/Title */}
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-space-orange rounded-lg flex items-center justify-center">
            <svg className="w-5 h-5 text-white" fill="currentColor" viewBox="0 0 24 24">
              <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
            </svg>
          </div>
          <div>
            <h1 className="text-lg font-semibold text-space-orange">Habitat Layout Creator</h1>
            <span className="text-xs text-gray-500">v0.5.0</span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2">
        {currentLayout && (
          <span className="text-sm text-gray-400 hidden sm:inline-flex items-center px-3 py-1 text-gray-600 bg-space-bg rounded-lg">
            <span className="font-mono">{currentLayout.name}</span>
            <span className="mx-2 text-gray-400">•</span>
            <span className="capitalize">{currentLayout.settings.shape}</span>
            <span className="mx-2 text-gray-400">•</span>
            <span>{currentLayout.settings.crewSize} crew</span>
          </span>
        )}

        {/* Shortcuts help */}
        <button
          onClick={() => { console.log('shortcuts'); }}
          className="p-2 text-gray-400 hover:text-white hover:bg-space-bg rounded-lg transition-colors"
          title="Shortcuts (? / Ctrl+H)"
          aria-label="Keyboard shortcuts"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 011.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 01-1.066 2.572c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 01-2.572 1.066c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 01-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 01-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 012.573-1.066c1.543-.94 3.31.826 2.37 2.37.996.608 2.296.07 2.572-1.065z" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
        </button>

        {/* New Layout */}
        <button
          onClick={newLayout}
          className="px-3 py-1.5 text-sm font-medium text-space-accent bg-space-accent/20 border border-space-accent rounded-lg hover:bg-space-accent/30 transition-colors"
        >
          New Layout
        </button>
      </div>
    </header>
  );
}