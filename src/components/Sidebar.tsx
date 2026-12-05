import { useLayoutStore } from '../store/useLayoutStore';
import { SHAPES, ZONE_TYPES, CREW_SIZE_RANGE, GRID_DIMENSION_RANGE, MISSION_DAYS_RANGE, MISSION_PRESETS } from '../types';
import { ZONE_COLORS, ZONE_ICONS } from '../constants';
import { LayoutManager } from './LayoutManager';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

export function Sidebar({ isOpen, onClose }: SidebarProps) {
  const {
    settings,
    setSettings,
    selectedZone,
    setSelectedZone,
    resetGrid,
    newLayout,
  } = useLayoutStore();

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

  const sidebarWidth = '20rem'; // 320px = w-80

  return (
    <>
      {/* Mobile drawer */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex flex-col transition-transform duration-300 ease-out lg:static lg:z-auto ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
        style={{ width: sidebarWidth }}
        aria-hidden={!isOpen}
      >
        <div className="flex flex-col h-full bg-space-card border-r border-space-border flex-shrink-0">
          <div className="p-4 border-b border-space-border flex items-center justify-between">
            <h2 className="text-lg font-semibold text-space-orange flex items-center gap-2">
              <span className="text-2xl">🏠</span>
              Habitat Settings
            </h2>
            <button
              onClick={onClose}
              className="lg:hidden p-2 text-gray-400 hover:text-white transition-colors"
              aria-label="Close sidebar"
            >
              ✕
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-6" data-onboarding="sidebar">
            <section>
              <h3 className="text-xs font-medium text-space-orange uppercase tracking-wider mb-3">
                Mission Parameters
              </h3>
              <div className="space-y-4">
                <div>
                  <label className="block text-xs text-gray-400 mb-1">
                    Crew Size ({CREW_SIZE_RANGE.min}–{CREW_SIZE_RANGE.max})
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
                    {MISSION_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => handlePresetClick(preset)}
                        className={`px-3 py-1.5 text-xs rounded transition-colors ${
                          settings.missionDays === preset
                            ? 'bg-space-accent text-white border border-space-accent'
                            : 'bg-space-bg text-gray-300 border border-space-border hover:border-space-orange hover:text-white'
                        }`}
                      >
                        {preset}d
                      </button>
                    ))}
                  </div>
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
                    className={`flex items-center gap-3 p-3 rounded cursor-pointer transition-colors ${
                      settings.shape === shape
                        ? 'bg-space-accent/20 border border-space-accent'
                        : 'border border-space-border hover:border-space-orange'
                    }`}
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
                      Width ({GRID_DIMENSION_RANGE.min}–{GRID_DIMENSION_RANGE.max}m)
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
                      Height ({GRID_DIMENSION_RANGE.min}–{GRID_DIMENSION_RANGE.max}m)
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
                      Diameter ({GRID_DIMENSION_RANGE.min}–{GRID_DIMENSION_RANGE.max}m)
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

            <section data-onboarding="palette">
              <h3 className="text-xs font-medium text-space-orange uppercase tracking-wider mb-3">
                Zone Palette
              </h3>
              <div className="grid grid-cols-2 gap-2">
                {ZONE_TYPES.map((zone, index) => (
                  <button
                    key={zone}
                    type="button"
                    onClick={() => setSelectedZone(zone)}
                    className={`flex flex-col items-center gap-1 p-3 rounded transition-all ${
                      selectedZone === zone
                        ? 'bg-space-accent/30 border-2 border-space-accent scale-105 shadow-lg shadow-space-accent/20'
                        : 'border border-space-border hover:border-space-orange'
                    }`}
                    style={{ backgroundColor: `${ZONE_COLORS[zone]}20` }}
                    title={`${zone} (${index + 1})`}
                  >
                    <span className="text-2xl">{ZONE_ICONS[zone]}</span>
                    <span className="text-xs font-medium capitalize">{zone}</span>
                    <span className="text-[10px] text-gray-500 hidden sm:inline">{index + 1}</span>
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setSelectedZone(null)}
                className="w-full mt-3 p-2 border border-space-border rounded text-xs text-gray-400 hover:border-space-accent hover:text-space-accent transition-colors bg-space-bg/50"
              >
                Eraser Tool (Clear) — E
              </button>
              <p className="text-xs text-gray-500 mt-2 text-center">
                Click & drag to paint • Right-click to erase
              </p>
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
              </div>
            </section>

            <section>
              <LayoutManager />
            </section>
          </div>
        </div>
      </aside>

      {/* Desktop sidebar (always visible on lg+) */}
      <aside className="hidden lg:block w-80 bg-space-card border-r border-space-border flex flex-col h-full flex-shrink-0" data-onboarding="sidebar">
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
                  Crew Size ({CREW_SIZE_RANGE.min}–{CREW_SIZE_RANGE.max})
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
                  {MISSION_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => handlePresetClick(preset)}
                      className={`px-3 py-1.5 text-xs rounded transition-colors ${
                        settings.missionDays === preset
                          ? 'bg-space-accent text-white border border-space-accent'
                          : 'bg-space-bg text-gray-300 border border-space-border hover:border-space-orange hover:text-white'
                      }`}
                    >
                      {preset}d
                    </button>
                  ))}
                </div>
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
                  className={`flex items-center gap-3 p-3 rounded cursor-pointer transition-colors ${
                    settings.shape === shape
                      ? 'bg-space-accent/20 border border-space-accent'
                      : 'border border-space-border hover:border-space-orange'
                  }`}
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
                    Width ({GRID_DIMENSION_RANGE.min}–{GRID_DIMENSION_RANGE.max}m)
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
                    Height ({GRID_DIMENSION_RANGE.min}–{GRID_DIMENSION_RANGE.max}m)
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
                    Diameter ({GRID_DIMENSION_RANGE.min}–{GRID_DIMENSION_RANGE.max}m)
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

          <section data-onboarding="palette">
            <h3 className="text-xs font-medium text-space-orange uppercase tracking-wider mb-3">
              Zone Palette
            </h3>
            <div className="grid grid-cols-2 gap-2">
              {ZONE_TYPES.map((zone, index) => (
                <button
                  key={zone}
                  type="button"
                  onClick={() => setSelectedZone(zone)}
                  className={`flex flex-col items-center gap-1 p-3 rounded transition-all ${
                    selectedZone === zone
                      ? 'bg-space-accent/30 border-2 border-space-accent scale-105 shadow-lg shadow-space-accent/20'
                      : 'border border-space-border hover:border-space-orange'
                  }`}
                  style={{ backgroundColor: `${ZONE_COLORS[zone]}20` }}
                  title={`${zone} (${index + 1})`}
                >
                  <span className="text-2xl">{ZONE_ICONS[zone]}</span>
                  <span className="text-xs font-medium capitalize">{zone}</span>
                  <span className="text-[10px] text-gray-500">{index + 1}</span>
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setSelectedZone(null)}
              className="w-full mt-3 p-2 border border-space-border rounded text-xs text-gray-400 hover:border-space-accent hover:text-space-accent transition-colors bg-space-bg/50"
            >
              Eraser Tool (Clear) — E
            </button>
            <p className="text-xs text-gray-500 mt-2 text-center">
              Click & drag to paint • Right-click to erase
            </p>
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
            </div>
          </section>

          <section>
            <LayoutManager />
          </section>
        </div>
      </aside>
    </>
  );
}