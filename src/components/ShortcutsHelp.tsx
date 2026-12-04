import { useEffect } from 'react';

interface ShortcutsHelpProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ShortcutsHelp({ isOpen, onClose }: ShortcutsHelpProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const shortcuts = [
    { keys: ['1'], action: 'Select Sleep zone' },
    { keys: ['2'], action: 'Select Exercise zone' },
    { keys: ['3'], action: 'Select Hygiene zone' },
    { keys: ['4'], action: 'Select Food zone' },
    { keys: ['5'], action: 'Select Work zone' },
    { keys: ['6'], action: 'Select Medical zone' },
    { keys: ['7'], action: 'Select Storage zone' },
    { keys: ['8'], action: 'Select Exit zone' },
    { keys: ['E'], action: 'Eraser / Clear selection' },
    { keys: ['Ctrl', 'Z'], action: 'Undo' },
    { keys: ['Ctrl', 'Y'], action: 'Redo' },
    { keys: ['Ctrl', 'Shift', 'Z'], action: 'Redo (alternative)' },
    { keys: ['?'], action: 'Show this help' },
    { keys: ['H'], action: 'Show this help' },
    { keys: ['Click + Drag'], action: 'Paint selected zone' },
    { keys: ['Right-click'], action: 'Erase cell' },
    { keys: ['Click issue'], action: 'Highlight affected cells' },
  ];

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
      <div className="bg-space-card border border-space-border rounded-lg w-full max-w-md max-h-[80vh] flex flex-col">
        <div className="p-4 border-b border-space-border flex items-center justify-between">
          <h2 className="text-lg font-semibold text-space-orange">Keyboard Shortcuts</h2>
          <button
            onClick={onClose}
            className="p-2 text-gray-400 hover:text-white transition-colors"
            aria-label="Close"
          >
            ✕
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {shortcuts.map(({ keys, action }, i) => (
            <div key={i} className="flex items-center gap-3 p-3 bg-space-bg border border-space-border rounded">
              <div className="flex items-center gap-1 flex-shrink-0">
                {keys.map((key, ki) => (
                  <span key={ki} className="px-2 py-1 text-xs font-mono bg-space-border border border-space-border/50 rounded">
                    {key}
                  </span>
                ))}
              </div>
              <span className="text-sm text-gray-300">{action}</span>
            </div>
          ))}
        </div>
        <div className="p-4 border-t border-space-border flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-space-accent/20 border border-space-accent rounded text-space-accent hover:bg-space-accent/30"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}