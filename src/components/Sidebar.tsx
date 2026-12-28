import { useLayoutStore } from '../store/useLayoutStore';
import { useDemoTour } from '../hooks/useDemoTour';
import { SHAPES, ZONE_TYPES, CREW_SIZE_RANGE, GRID_DIMENSION_RANGE, MISSION_DAYS_RANGE, MISSION_PRESETS, MISSION_PRESETS_DEFINED, type MissionPreset, type SavedLayout } from '../types';
import { ZONE_COLORS, ZONE_ICONS } from '../constants';
import { useRef, useState } from 'react';

export function Sidebar() {
  const {
    currentLayout,
    settings,
    setSettings,
    selectedZone,
    setSelectedZone,
    resetGrid,
    newLayout,
    loadPreset,
    savedLayouts,
    saveCurrentLayout,
    deleteSavedLayout,
    renameSavedLayout,
    duplicateSavedLayout,
    exportCurrentLayout,
    importLayoutFromJson,
  } = useLayoutStore();

  const { startDemo } = useDemoTour();

  const importInput = useRef<HTMLInputElement>(null);
  const [selectedPreset, setSelectedPreset] = useState<string>("");

  const handleShapeChange = (shape: typeof settings.shape) => {
    setSettings({ shape });
  };

  const handleDimensionChange = (dim: 'width' | 'height', value: number) => {
    setSettings({ [dim]: value });
  };

  const handleCrewChange = (value: number) => {
    setSettings({ crewSize: value });
  };

  const handleMissionDaysChange = (value: number) => {
    setSettings({ missionDays: value });
  };

  const handlePresetClick = (days: number) => {
    setSettings({ missionDays: days });
  };

  const handleMissionPresetLoad = (preset: MissionPreset) => {
    loadPreset(preset.exampleLayout);
  };

  const handleSaveLayout = () => {
    const name = window.prompt('Save layout as:', currentLayout?.name ?? 'Untitled Layout');
    if (name) {
      saveCurrentLayout(name);
    }
  };

  const handleRenameLayout = (layout: SavedLayout) => {
    const name = window.prompt('Rename layout to:', layout.name);
    if (name && name !== layout.name) {
      renameSavedLayout(layout.id, name);
    }
  };

  const handleDuplicateLayout = (id: string) => {
    duplicateSavedLayout(id);
  };

  const handleDeleteLayout = (id: string) => {
    if (window.confirm('Delete this layout?')) {
      deleteSavedLayout(id);
    }
  };

  const handleImportLayout = () => {
    importInput.current?.click();
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev: ProgressEvent<FileReader>) => {
      const content = ev.target?.result;
      if (typeof content === 'string') {
        const imported = importLayoutFromJson(content);
        if (imported) {
          alert(`Imported "${imported.name}"`);
        } else {
          alert('Failed to import layout. Invalid file.');
        }
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <aside className="w-80 bg-space-card border-r border-space-border flex flex-col h-full flex-shrink-0">
      <div className="p-4 border-b border-space-border">
        <h2 className="text-lg font-semibold text-space-orange flex items-center gap-2">
          <span className="text-2xl">🏠</span>
          Habitat Settings
        </h2>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        <section>
          <h3 className="text-xs font-medium text-space-orange uppercase tracking-wider mb-3">
            Mission Parameters
          </h3>
          <div className="space-y-4">
            <div>
              <label className="block text-xs text-gray-400 mb-1">
                Crew Size ({CREW_SIZE_RANGE.min}-{CREW_SIZE_RANGE.max})
              </label>
              <input
                type="number"
                value={settings.crewSize}
                onChange={(e) => handleCrewChange(parseInt(e.target.value) || CREW_SIZE_RANGE.min)}
                min={CREW_SIZE_RANGE.min}
                max={CREW_SIZE_RANGE.max}
                className="w-full bg-space-bg border border-space-border rounded px-3 py-2 text-white focus:outline-none focus:border-space-accent"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">
                Mission Days
              </label>
              <input
                type="number"
                value={settings.missionDays}
                onChange={(e) => handleMissionDaysChange(parseInt(e.target.value) || MISSION_DAYS_RANGE.min)}
                min={MISSION_DAYS_RANGE.min}
                max={MISSION_DAYS_RANGE.max}
                className="w-full bg-space-bg border border-space-border rounded px-3 py-2 text-white focus:outline-none focus:border-space-accent mb-2"
              />
              <div className="flex flex-wrap gap-1">
                {MISSION_PRESETS.map((preset: number) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => handlePresetClick(preset)}
                    className={'px-3 py-1.5 text-xs rounded transition-colors ' + (
                      settings.missionDays === preset
                        ? 'bg-space-accent text-white border border-space-accent'
                        : 'bg-space-bg text-gray-300 border border-space-border hover:border-space-orange hover:text-white'
                    )}
                  >
                    {preset}d
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1">
                Mission Presets (Inspired By)
              </label>
              <select
                data-testid="preset-select"
                value={selectedPreset}
                onChange={(e) => {
                  const presetId = e.target.value;
                  setSelectedPreset(presetId);
                  if (presetId) {
                    const preset = MISSION_PRESETS_DEFINED.find(p => p.id === presetId);
                    if (preset) handleMissionPresetLoad(preset);
                    setSelectedPreset("");
                  }
                }}
                className="w-full bg-space-bg border border-space-border rounded px-3 py-2 text-white focus:outline-none focus:border-space-accent mb-2 text-xs"
              >
                <option value="">Select a mission preset...</option>
                {MISSION_PRESETS_DEFINED.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {preset.name} ({preset.crewSize} crew, {preset.missionDays}d, {preset.shape})
                  </option>
                ))}
              </select>
              <p className="text-[10px] text-gray-500 italic">Inspired by real missions, not official designs</p>
            </div>
          </div>
        </section>

        <section>
          <h3 className="text-xs font-medium text-space-orange uppercase tracking-wider mb-3">
            Habitat Shape
          </h3>
          <div className="space-y-2">
            {SHAPES.map((shape) => (
              <label
                key={shape}
                className={'flex items-center gap-3 p-3 rounded cursor-pointer transition-colors ' + (
                  settings.shape === shape
                    ? 'bg-space-accent/20 border border-space-accent'
                    : 'border border-space-border hover:border-space-orange'
                )}
              >
                <input
                  type="radio"
                  name="shape"
                  value={shape}
                  checked={settings.shape === shape}
                  onChange={() => handleShapeChange(shape)}
                  className="accent-space-accent"
                />
                <span className="capitalize text-sm">{shape === 'L' ? 'L-Shape' : shape}</span>
              </label>
            ))}
          </div>

          {(settings.shape === 'rectangle' || settings.shape === 'L') && (
            <div className="mt-4 space-y-3 pt-4 border-t border-space-border">
              <div>
                <label className="block text-xs text-gray-400 mb-1">
                  Width ({GRID_DIMENSION_RANGE.min}-{GRID_DIMENSION_RANGE.max}m)
                </label>
                <input
                  type="number"
                  value={settings.width}
                  onChange={(e) => handleDimensionChange('width', parseInt(e.target.value) || GRID_DIMENSION_RANGE.min)}
                  min={GRID_DIMENSION_RANGE.min}
                  max={GRID_DIMENSION_RANGE.max}
                  className="w-full bg-space-bg border border-space-border rounded px-3 py-2 text-white focus:outline-none focus:border-space-accent"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1">
                  Height ({GRID_DIMENSION_RANGE.min}-{GRID_DIMENSION_RANGE.max}m)
                </label>
                <input
                  type="number"
                  value={settings.height}
                  onChange={(e) => handleDimensionChange('height', parseInt(e.target.value) || GRID_DIMENSION_RANGE.min)}
                  min={GRID_DIMENSION_RANGE.min}
                  max={GRID_DIMENSION_RANGE.max}
                  className="w-full bg-space-bg border border-space-border rounded px-3 py-2 text-white focus:outline-none focus:border-space-accent"
                />
              </div>
            </div>
          )}

          {settings.shape === 'circle' && (
            <div className="mt-4 space-y-3 pt-4 border-t border-space-border">
              <div>
                <label className="block text-xs text-gray-400 mb-1">
                  Diameter ({GRID_DIMENSION_RANGE.min}-{GRID_DIMENSION_RANGE.max}m)
                </label>
                <input
                  type="number"
                  value={settings.width}
                  onChange={(e) => {
                    const val = parseInt(e.target.value) || GRID_DIMENSION_RANGE.min;
                    handleDimensionChange('width', val);
                    handleDimensionChange('height', val);
                  }}
                  min={GRID_DIMENSION_RANGE.min}
                  max={GRID_DIMENSION_RANGE.max}
                  className="w-full bg-space-bg border border-space-border rounded px-3 py-2 text-white focus:outline-none focus:border-space-accent"
                />
              </div>
              <p className="text-xs text-gray-500">Width and height are linked for circle shape</p>
            </div>
          )}
        </section>

        <section>
          <h3 className="text-xs font-medium text-space-orange uppercase tracking-wider mb-3">
            Zone Palette
          </h3>
          <div className="grid grid-cols-2 gap-2">
            {ZONE_TYPES.map((zone) => (
              <button
                key={zone}
                type="button"
                onClick={() => setSelectedZone(zone)}
                className={'flex flex-col items-center gap-1 p-3 rounded transition-all ' + (
                  selectedZone === zone
                    ? 'bg-space-accent/30 border-2 border-space-accent scale-105 shadow-lg shadow-space-accent/20'
                    : 'border border-space-border hover:border-space-orange'
                )}
                style={{ backgroundColor: ZONE_COLORS[zone] + '20' }}
              >
                <span className="text-2xl">{ZONE_ICONS[zone]}</span>
                <span className="text-xs font-medium capitalize">{zone}</span>
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setSelectedZone(null)}
            className="w-full mt-3 p-2 border border-space-border rounded text-xs text-gray-400 hover:border-space-accent hover:text-space-accent transition-colors bg-space-bg/50"
          >
            Eraser Tool (Clear)
          </button>
          <p className="text-xs text-gray-500 mt-2 text-center">
            Click & drag to paint • Right-click to erase
          </p>
        </section>

        <section>
          <h3 className="text-xs font-medium text-space-orange uppercase tracking-wider mb-3">
            Saved Layouts
          </h3>
          {savedLayouts.length === 0 ? (
            <p className="text-xs text-gray-500 text-center py-4">
              No saved layouts
            </p>
          ) : (
            <div className="space-y-2">
              {savedLayouts.map((layout) => (
                <div
                  key={layout.id}
                  className="flex items-center justify-between p-2 bg-space-bg border border-space-border rounded"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1 text-sm font-medium text-space-orange truncate">
                      {layout.name}
                    </div>
                    <div className="flex items-center gap-1 text-[10px] text-gray-500">
                      <span className="font-mono">{layout.settings.crewSize} crew</span>
                      <span>•</span>
                      <span>{layout.settings.missionDays}d</span>
                      <span>•</span>
                      <span className="capitalize">{layout.settings.shape}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => loadPreset(layout)}
                      className="p-1 text-gray-400 hover:text-space-accent hover:bg-space-bg/50 rounded transition-colors"
                      title="Load layout"
                    >
                      📂
                    </button>
                    <button
                      onClick={() => handleRenameLayout(layout)}
                      className="p-1 text-gray-400 hover:text-white hover:bg-space-bg/50 rounded transition-colors"
                      title="Rename"
                    >
                      ✏️
                    </button>
                    <button
                      onClick={() => handleDuplicateLayout(layout.id)}
                      className="p-1 text-gray-400 hover:text-white hover:bg-space-bg/50 rounded transition-colors"
                      title="Duplicate"
                    >
                      📋
                    </button>
                    <button
                      onClick={() => handleDeleteLayout(layout.id)}
                      className="p-1 text-gray-400 hover:text-red-500 hover:bg-red-500/10 rounded transition-colors"
                      title="Delete"
                    >
                      🗑️
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section>
          <h3 className="text-xs font-medium text-space-orange uppercase tracking-wider mb-3">
            Actions
          </h3>
          <div className="space-y-2">
            <button
              type="button"
              onClick={newLayout}
              className="w-full p-3 bg-space-accent/20 border border-space-accent rounded text-space-accent hover:bg-space-accent/30 transition-colors font-medium"
            >
              New Layout
            </button>
            <button
              type="button"
              onClick={resetGrid}
              className="w-full p-3 bg-space-orange/20 border border-space-orange rounded text-space-orange hover:bg-space-orange/30 transition-colors font-medium"
            >
              Reset Grid
            </button>
            <button
              type="button"
              onClick={handleSaveLayout}
              className="w-full p-3 bg-space-orange/20 border border-space-orange rounded text-space-orange hover:bg-space-orange/30 transition-colors font-medium"
            >
              Save Layout
            </button>
            <button
              type="button"
              onClick={exportCurrentLayout}
              className="w-full p-3 bg-space-cyan/20 border border-space-cyan rounded text-space-cyan hover:bg-space-cyan/30 transition-colors font-medium"
            >
              Export Layout
            </button>
            <button
              type="button"
              onClick={handleImportLayout}
              className="w-full p-3 bg-space-purple/20 border border-space-purple rounded text-space-purple hover:bg-space-purple/30 transition-colors font-medium"
            >
              Import Layout
            </button>
            <input
              ref={importInput}
              type="file"
              accept=".json"
              onChange={handleImportFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={startDemo}
              className="w-full p-3 bg-space-cyan/20 border border-space-cyan rounded text-space-cyan hover:bg-space-cyan/30 transition-colors font-medium"
            >
              Start Demo Tour
            </button>
          </div>
        </section>
      </div>
    </aside>
  );
}