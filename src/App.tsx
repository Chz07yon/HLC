import { Sidebar } from './components/Sidebar';
import { Grid } from './components/Grid';
import { ResultsPanel } from './components/ResultsPanel';
import { CompareModal } from './components/CompareModal';
import { OnboardingTooltip } from './components/OnboardingTooltip';
import { ShortcutsHelp } from './components/ShortcutsHelp';
import { useLayoutStore } from './store/useLayoutStore';
import { useState, useEffect } from 'react';

function Header({
  onOpenCompare,
  onToggleShortcuts,
}: { onOpenCompare: () => void; onToggleShortcuts: () => void }) {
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
  const [sidebarOpen, setSidebarOpen] = useState(true);

  // Load presets on first mount
  useEffect(() => {
    loadPresets();
  }, [loadPresets]);

  const openCompare = () => {
    if (currentLayout && !compareLayoutA) {
      setCompareLayoutA(currentLayout as any);
    }
    onOpenCompare();
  };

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
    <header className="h-16 bg-space-card border-b border-space-border flex items-center justify-between px-4 lg:px-6">
      <div className="flex items-center gap-3">
        {/* Mobile hamburger */}
        <button
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className="lg:hidden p-2 text-gray-400 hover:text-white transition-colors"
          aria-label="Toggle sidebar"
        >
          {sidebarOpen ? '✕' : '☰'}
        </button>
        <h1 className="text-xl font-bold text-space-orange flex items-center gap-2">
          <span className="text-2xl">🏠</span>
          Habitat Layout Creator
        </h1>
        <span className="px-2 py-1 bg-space-bg border border-space-border rounded text-xs text-gray-400 hidden sm:inline">
          v0.4.0
        </span>
      </div>
      <div className="flex items-center gap-2">
        {currentLayout && (
          <span className="text-sm text-gray-400 hidden md:inline max-w-xs truncate">
            {currentLayout.name} • {currentLayout.settings.shape} • {currentLayout.settings.crewSize} crew
          </span>
        )}
        {/* Undo/Redo */}
        <button
          onClick={doUndo}
          disabled={!canUndo}
          className="p-2 bg-space-bg border border-space-border rounded text-gray-400 hover:text-white hover:border-space-orange transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
          title="Undo (Ctrl+Z)"
          aria-label="Undo"
        >
          ↶
        </button>
        <button
          onClick={doRedo}
          disabled={!canRedo}
          className="p-2 bg-space-bg border border-space-border rounded text-gray-400 hover:text-white hover:border-space-orange transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
          title="Redo (Ctrl+Y)"
          aria-label="Redo"
        >
          ↷
        </button>
        {/* Shortcuts help */}
        <button
          onClick={onToggleShortcuts}
          className="p-2 bg-space-bg border border-space-border rounded text-gray-400 hover:text-white hover:border-space-orange transition-colors"
          title="Shortcuts (? / Ctrl+H)"
          aria-label="Keyboard shortcuts"
        >
          ⌨
        </button>
        {/* Compare */}
        <button
          onClick={openCompare}
          disabled={!currentLayout && (!compareLayoutA || !compareLayoutB)}
          className="px-3 py-1.5 bg-space-orange/20 border border-space-orange rounded text-space-orange hover:bg-space-orange/30 transition-colors text-sm font-medium disabled:opacity-50 hidden sm:inline-flex"
        >
          Compare
        </button>
        {/* New Layout */}
        <button
          onClick={newLayout}
          className="px-3 py-1.5 bg-space-accent/20 border border-space-accent rounded text-space-accent hover:bg-space-accent/30 transition-colors text-sm font-medium"
        >
          New
        </button>
      </div>
    </header>
  );
}

export default function App() {
  const [showCompare, setShowCompare] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const { loadPresets } = useLayoutStore();

  // Load presets on first mount
  useEffect(() => {
    loadPresets();
  }, [loadPresets]);

  return (
    <div className="min-h-screen bg-space-bg flex flex-col">
      <Header
        onOpenCompare={() => setShowCompare(true)}
        onToggleShortcuts={() => setShowShortcuts(!showShortcuts)}
      />
      <div className="flex-1 flex flex-row overflow-hidden relative">
        {/* Mobile sidebar overlay */}
        <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
        {/* Mobile overlay backdrop */}
        {!sidebarOpen && (
          <div
            className="lg:hidden fixed inset-0 bg-black/50 z-30"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
        )}
        <div className="flex-1 flex flex-row overflow-hidden lg:ml-0">
          <Grid />
          <ResultsPanel />
        </div>
      </div>
      <CompareModal isOpen={showCompare} onClose={() => setShowCompare(false)} />
      <ShortcutsHelp isOpen={showShortcuts} onClose={() => setShowShortcuts(false)} />
      <OnboardingTooltip />
    </div>
  );
}