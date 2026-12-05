import { useState } from 'react';
import { useLayoutStore } from '../store/useLayoutStore';
import type { SavedLayout } from '../types';

export function LayoutManager() {
  const {
    currentLayout,
    savedLayouts,
    saveCurrentLayout,
    loadLayout,
    deleteSavedLayout,
    renameSavedLayout,
    duplicateSavedLayout,
    exportCurrentLayout,
    importLayoutFromJson,
  } = useLayoutStore();

  const [saveName, setSaveName] = useState('');
  const [importJson, setImportJson] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [showImport, setShowImport] = useState(false);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [exportJson, setExportJson] = useState<string | null>(null);
  const [showExport, setShowExport] = useState(false);

  const handleSave = () => {
    if (!currentLayout) return;
    const name = saveName.trim() || `Layout ${new Date().toLocaleString()}`;
    saveCurrentLayout(name);
    setSaveName('');
  };

  const handleRenameStart = (layout: SavedLayout) => {
    setRenamingId(layout.id);
    setRenameValue(layout.name);
  };

  const handleRenameConfirm = (id: string) => {
    if (renameValue.trim()) {
      renameSavedLayout(id, renameValue.trim());
    }
    setRenamingId(null);
    setRenameValue('');
  };

  const handleRenameCancel = () => {
    setRenamingId(null);
    setRenameValue('');
  };

  const handleDelete = (id: string) => {
    if (window.confirm('Delete this layout?')) {
      deleteSavedLayout(id);
    }
  };

  const handleDuplicate = (id: string) => {
    duplicateSavedLayout(id);
  };

  const handleLoad = (layout: SavedLayout) => {
    loadLayout(layout);
  };

  const handleExport = () => {
    const json = exportCurrentLayout();
    if (json) {
      setExportJson(json);
      setShowExport(true);
    }
  };

  const handleDownloadExport = () => {
    if (!exportJson) return;
    const blob = new Blob([exportJson], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `habitat-layout-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setShowExport(false);
    setExportJson(null);
  };

  const handleImport = () => {
    setImportError(null);
    const imported = importLayoutFromJson(importJson);
    if (imported) {
      setImportJson('');
      setShowImport(false);
    } else {
      setImportError('Invalid JSON format. Expected a layout object or export format.');
    }
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      setImportJson(content);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const formatDateShort = (iso: string) => {
    const d = new Date(iso);
    return d.toLocaleDateString();
  };

  return (
    <div className="space-y-6">
      {/* Save Current Layout */}
      <section>
        <h3 className="text-xs font-medium text-space-orange uppercase tracking-wider mb-3">
          Save Current Layout
        </h3>
        <div className="flex gap-2">
          <input
            type="text"
            value={saveName}
            onChange={(e) => setSaveName(e.target.value)}
            placeholder="Layout name..."
            className="flex-1 bg-space-bg border border-space-border rounded px-3 py-2 text-white focus:outline-none focus:border-space-accent text-sm"
            onKeyDown={(e) => e.key === 'Enter' && handleSave()}
          />
          <button
            onClick={handleSave}
            disabled={!currentLayout}
            className="px-4 py-2 bg-space-accent/20 border border-space-accent rounded text-space-accent hover:bg-space-accent/30 transition-colors text-sm font-medium whitespace-nowrap disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Save
          </button>
        </div>
      </section>

      {/* Export / Import */}
      <section>
        <h3 className="text-xs font-medium text-space-orange uppercase tracking-wider mb-3">
          Export / Import
        </h3>
        <div className="flex gap-2">
          <button
            onClick={handleExport}
            disabled={!currentLayout}
            className="flex-1 px-3 py-2 bg-space-orange/20 border border-space-orange rounded text-space-orange hover:bg-space-orange/30 transition-colors text-sm font-medium disabled:opacity-50"
          >
            Export JSON
          </button>
          <button
            onClick={() => setShowImport(true)}
            className="flex-1 px-3 py-2 bg-space-bg border border-space-border rounded text-gray-300 hover:border-space-orange hover:text-white transition-colors text-sm font-medium"
          >
            Import JSON
          </button>
        </div>
      </section>

      {/* Saved Layouts List */}
      <section>
        <h3 className="text-xs font-medium text-space-orange uppercase tracking-wider mb-3">
          Saved Layouts ({savedLayouts.length})
        </h3>
        {savedLayouts.length === 0 ? (
          <div className="text-center py-8 text-gray-500 text-sm">
            No saved layouts yet.<br />
            <span className="text-xs">Save your current layout to get started.</span>
          </div>
        ) : (
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {savedLayouts.map((layout) => (
              <LayoutListItem
                key={layout.id}
                layout={layout}
                isCurrent={currentLayout?.id === layout.id}
                renamingId={renamingId}
                renameValue={renameValue}
                setRenameValue={setRenameValue}
                onRenameStart={handleRenameStart}
                onRenameConfirm={handleRenameConfirm}
                onRenameCancel={handleRenameCancel}
                onLoad={handleLoad}
                onDelete={handleDelete}
                onDuplicate={handleDuplicate}
                formatDateShort={formatDateShort}
              />
            ))}
          </div>
        )}
      </section>

      {/* Import Modal */}
      {showImport && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-space-card border border-space-border rounded-lg p-6 w-full max-w-md">
            <h3 className="text-lg font-semibold text-space-orange mb-4">Import Layout</h3>
            <p className="text-sm text-gray-400 mb-4">Paste exported JSON or select a file:</p>
            <input
              type="file"
              accept=".json"
              onChange={handleFileImport}
              className="w-full mb-3 px-3 py-2 bg-space-bg border border-space-border rounded text-white text-sm"
            />
            <textarea
              value={importJson}
              onChange={(e) => setImportJson(e.target.value)}
              placeholder='{"layout": {...}} or direct layout object'
              className="w-full h-32 px-3 py-2 bg-space-bg border border-space-border rounded text-white text-xs font-mono focus:outline-none focus:border-space-accent resize-none mb-3"
            />
            {importError && (
              <p className="text-red-400 text-sm mb-3">{importError}</p>
            )}
            <div className="flex gap-2 justify-end">
              <button
                onClick={() => { setShowImport(false); setImportJson(''); setImportError(null); }}
                className="px-4 py-2 bg-space-bg border border-space-border rounded text-gray-300 hover:border-space-orange hover:text-white"
              >
                Cancel
              </button>
              <button
                onClick={handleImport}
                className="px-4 py-2 bg-space-accent/20 border border-space-accent rounded text-space-accent hover:bg-space-accent/30"
              >
                Import
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Export Modal */}
      {showExport && exportJson && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-space-card border border-space-border rounded-lg p-6 w-full max-w-md">
            <h3 className="text-lg font-semibold text-space-orange mb-4">Export Layout</h3>
            <p className="text-sm text-gray-400 mb-4">Copy JSON or download as file:</p>
            <textarea
              value={exportJson}
              readOnly
              className="w-full h-40 px-3 py-2 bg-space-bg border border-space-border rounded text-white text-xs font-mono focus:outline-none focus:border-space-accent resize-none mb-3"
            />
            <div className="flex gap-2 justify-end">
              <button
                onClick={() => { navigator.clipboard.writeText(exportJson); setShowExport(false); setExportJson(null); }}
                className="px-4 py-2 bg-space-bg border border-space-border rounded text-gray-300 hover:border-space-orange hover:text-white"
              >
                Copy to Clipboard
              </button>
              <button
                onClick={handleDownloadExport}
                className="px-4 py-2 bg-space-accent/20 border border-space-accent rounded text-space-accent hover:bg-space-accent/30"
              >
                Download .json
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

interface LayoutListItemProps {
  layout: SavedLayout;
  isCurrent: boolean;
  renamingId: string | null;
  renameValue: string;
  setRenameValue: (value: string) => void;
  onRenameStart: (layout: SavedLayout) => void;
  onRenameConfirm: (id: string) => void;
  onRenameCancel: () => void;
  onLoad: (layout: SavedLayout) => void;
  onDelete: (id: string) => void;
  onDuplicate: (id: string) => void;
  formatDateShort: (iso: string) => string;
}

function LayoutListItem({
  layout,
  isCurrent,
  renamingId,
  renameValue,
  setRenameValue,
  onRenameStart,
  onRenameConfirm,
  onRenameCancel,
  onLoad,
  onDelete,
  onDuplicate,
  formatDateShort,
}: LayoutListItemProps) {
  const isRenaming = renamingId === layout.id;

  return (
    <div className={`p-3 rounded border transition-colors ${isCurrent ? 'bg-space-accent/10 border-space-accent' : 'bg-space-bg border-space-border hover:border-space-orange'}`}>
      {isRenaming ? (
        <div className="flex gap-2">
          <input
            type="text"
            value={renameValue}
            onChange={(e) => setRenameValue(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') onRenameConfirm(layout.id); if (e.key === 'Escape') onRenameCancel(); }}
            autoFocus
            className="flex-1 bg-space-bg border border-space-border rounded px-2 py-1 text-white text-sm"
          />
          <button onClick={() => onRenameConfirm(layout.id)} className="px-3 py-1 bg-space-accent/20 border border-space-accent rounded text-space-accent hover:bg-space-accent/30 text-xs">OK</button>
          <button onClick={onRenameCancel} className="px-3 py-1 bg-space-bg border border-space-border rounded text-gray-400 hover:border-space-orange hover:text-white text-xs">Cancel</button>
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <button
            onClick={() => onLoad(layout)}
            disabled={isCurrent}
            className="flex-1 text-left p-2 rounded text-sm transition-colors ${isCurrent
              ? 'bg-space-accent/20 text-space-accent cursor-default'
              : 'hover:bg-space-border'} "
          >
            <div className="flex items-center justify-between">
              <span className="font-medium truncate">{layout.name}</span>
              {isCurrent && <span className="text-xs text-space-accent ml-2">Current</span>}
            </div>
            <div className="flex items-center gap-2 text-xs text-gray-500 mt-1">
              <span>{formatDateShort(layout.savedAt)}</span>
              <span>•</span>
              <span>{layout.settings.shape}</span>
              <span>•</span>
              <span>{layout.settings.width}×{layout.settings.height}m</span>
              <span>•</span>
              <span>{layout.settings.crewSize} crew</span>
            </div>
          </button>
          <button
            onClick={() => onRenameStart(layout)}
            className="p-1.5 text-gray-400 hover:text-space-orange transition-colors"
            title="Rename"
          >
            ✏️
          </button>
          <button
            onClick={() => onDuplicate(layout.id)}
            className="p-1.5 text-gray-400 hover:text-space-orange transition-colors"
            title="Duplicate"
          >
            📋
          </button>
          <button
            onClick={() => onDelete(layout.id)}
            className="p-1.5 text-gray-400 hover:text-red-400 transition-colors"
            title="Delete"
          >
            🗑️
          </button>
        </div>
      )}
    </div>
  );
}