import { useLayoutStore } from '../store/useLayoutStore';
import { useCallback, useEffect, useRef, useState } from 'react';
import { encodeLayoutToHash } from '../hooks/useShareLink';
import { Toast } from './Toast';

interface HeaderProps {
  onExportReport: () => void;
}

export function Header({ onExportReport }: HeaderProps) {
  const {
    currentLayout,
    theme,
    toggleTheme,
    closeRulesEditor,
    doUndo,
    doRedo,
    canUndo,
    canRedo,
  } = useLayoutStore();
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimeoutRef = useRef<number | null>(null);

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    // Escape closes modals
    if (e.key === 'Escape') {
      closeRulesEditor();
      window.dispatchEvent(new CustomEvent('close-modals'));
    }
    // Undo / Redo
    if (e.key === 'z' && (e.ctrlKey || e.metaKey) && !e.shiftKey && canUndo) {
      e.preventDefault();
      doUndo();
    }
    if (e.key === 'y' && (e.ctrlKey || e.metaKey) && !e.shiftKey && canRedo) {
      e.preventDefault();
      doRedo();
    }
    if (e.key === 'z' && (e.ctrlKey || e.metaKey) && e.shiftKey && canRedo) {
      e.preventDefault();
      doRedo();
    }
  }, [closeRulesEditor, doUndo, doRedo, canUndo, canRedo]);

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  const hideToast = useCallback(() => {
    setToastMessage(null);
  }, []);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimeoutRef.current !== null) {
      clearTimeout(toastTimeoutRef.current);
    }
    toastTimeoutRef.current = window.setTimeout(hideToast, 4000);
  }, [hideToast]);

  const handleCopyShareLink = () => {
    if (!currentLayout) return;
    const hash = encodeLayoutToHash(currentLayout);
    const url = `${window.location.origin}${window.location.pathname}#${hash}`;
    navigator.clipboard.writeText(url).then(() => {
      showToast('Link copied to clipboard');
    }, () => {
      showToast('Failed to copy link');
    });
  };

  return (
    <header className="h-16 bg-space-card border-b border-space-border flex items-center justify-between px-4 lg:px-6 sticky top-0 z-40">
      <div className="flex items-center gap-3">
        {/* Logo/Title */}
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-space-accent rounded-lg flex items-center justify-center">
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

        <button
          onClick={() => { console.log('shortcuts'); }}
          className="p-2 text-gray-400 hover:text-white hover:bg-space-bg rounded-lg transition-colors"
          title="Shortcuts (? / Ctrl+H)"
          aria-label="Keyboard shortcuts"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 011.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 01-1.066 2.572c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 01-2.572-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 01-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 012.573-1.066c1.543-.94 3.31.826 2.37 2.37.996.608 2.296.07 2.572-1.065z" />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
        </button>

        {currentLayout && (
          <button
            onClick={handleCopyShareLink}
            className="p-2 text-gray-400 hover:text-white hover:bg-space-bg rounded-lg transition-colors"
            title="Copy share link"
            aria-label="Copy share link"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.364-2.684l0 0a3 3 0 10-5.364 2.684zm0 9.316a3 3 0 105.364 2.684l0 0a3 3 0 10-5.364-2.684zm-5.694-4.243a1 1 0 00-1.61 0L6 14.58V5.5a1 1 0 112 0v3.58l3.69-1.846a1 1 0 001.61-1.61L8.685 2.912a1 1 0 00-1.61 0L2.312 7.112a1 1 0 000 1.776L4.934 10.19a1 1 0 001.61 0L8.685 11.3l3.075-1.538a1 1 0 001.61-1.61z" />
            </svg>
          </button>
        )}

        <button
          onClick={() => { console.log('new layout'); }}
          className="px-4 py-2 bg-space-accent/20 border border-space-accent rounded text-space-accent hover:bg-space-accent/30 transition-colors text-sm font-medium"
        >
          New Layout
        </button>

        {currentLayout && (
          <button
            onClick={onExportReport}
            className="px-4 py-2 bg-space-cyan/20 border border-space-cyan rounded text-space-cyan hover:bg-space-cyan/30 transition-colors text-sm font-medium"
          >
            Export Report
          </button>
        )}

        <button
          onClick={toggleTheme}
          className="p-2 text-gray-400 hover:text-white hover:bg-space-bg rounded-lg transition-colors"
          title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
          aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
        >
          {theme === 'light' ? (
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 0113.807 3.292 9.003 9.003 0 0012 21a9.003 9.003 0 018.354-5.657z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.138 18.816A8 8 0 0015.392 3.032a8.003 8.003 0 00-12.782 11.757A8 8 0 0018.34 20.138z" />
            </svg>
          ) : (
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
            </svg>
          )}
        </button>
      </div>

      {toastMessage && <Toast message={toastMessage} />}
    </header>
  );
}
