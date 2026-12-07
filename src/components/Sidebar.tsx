import { useLayoutStore } from '../store/useLayoutStore';
import { SHAPES, ZONE_TYPES, CREW_SIZE_RANGE, GRID_DIMENSION_RANGE, MISSION_PRESETS } from '../types';
import { ZONE_ICONS } from '../constants';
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

  const sidebarWidth = '24rem'; // 384px = w-96

  return (
    <>
      {/* Mobile drawer */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex flex-col transition-transform duration-300 ease-out lg:static lg:z-auto ${isOpen ? 'translate-x-0' : '-translate-x-full'}`}
        style={{ width: sidebarWidth }}
        aria-hidden={!isOpen}
      >
        <div className="flex flex-col h-full bg-white border-r border-gray-200">
          <div className="p-4 border-b border-gray-200 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
              <svg className="w-5 h-5 text-navy-800" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
              </svg>
              Habitat Settings
            </h2>
            <button
              onClick={onClose}
              className="lg:hidden p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors"
              aria-label="Close sidebar"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-6">
            <section>
              <h3 className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-3">
                Mission Parameters
              </h3>
              <div className="space-y-4">
                <div>
                  <label className="block text-xs text-gray-500 mb-1">
                    Crew Size ({CREW_SIZE_RANGE.min}–{CREW_SIZE_RANGE.max})
                  </label>
                  <input
                    type="number"
                    value={settings.crewSize}
                    onChange={(e) => handleCrewChange(parseInt(e.target.value) || CREW_SIZE_RANGE.min)}
                    min={CREW_SIZE_RANGE.min}
                    max={CREW_SIZE_RANGE.max}
                    className="w-full px-3 py-2 text-gray-900 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-500 mb-1">
                    Mission Days
                  </label>
                  <input
                    type="number"
                    value={settings.missionDays}
                    onChange={(e) => handleMissionDaysChange(parseInt(e.target.value) || 1)}
                    min={1}
                    max={1000}
                    className="w-full px-3 py-2 text-gray-900 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm mb-2"
                  />
                  <div className="flex flex-wrap gap-1">
                    {MISSION_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => handlePresetClick(preset)}
                        className={`px-3 py-1.5 text-xs rounded transition-colors ${
                          settings.missionDays === preset
                            ? 'bg-navy-800 text-white border border-navy-800'
                            : 'bg-gray-100 text-gray-700 border border-gray-300 hover:border-blue-500 hover:text-navy-800'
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
              <h3 className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-3">
                Habitat Shape
              </h3>
              <div className="space-y-2">
                {SHAPES.map((shape) => (
                  <label
                    key={shape}
                    className={`flex items-center gap-3 p-3 rounded-lg cursor-pointer transition-colors ${
                      settings.shape === shape
                        ? 'bg-blue-50 border border-blue-500'
                        : 'border border-gray-200 hover:border-blue-300'
                    }`}
                  >
                    <input
                      type="radio"
                      name="shape"
                      value={shape}
                      checked={settings.shape === shape}
                      onChange={() => handleShapeChange(shape)}
                      className="text-blue-600 focus:ring-blue-500"
                    />
                    <span className="capitalize text-sm text-gray-900">{shape === 'L' ? 'L-Shape' : shape}</span>
                  </label>
                ))}
              </div>

              {(settings.shape === 'rectangle' || settings.shape === 'L') && (
                <div className="mt-4 space-y-3 pt-4 border-t border-gray-200">
                  <div>
                    <label className="block text-xs text-gray-500 mb-1">
                      Width ({GRID_DIMENSION_RANGE.min}–{GRID_DIMENSION_RANGE.max}m)
                    </label>
                    <input
                      type="number"
                      value={settings.width}
                      onChange={(e) => handleDimensionChange('width', parseInt(e.target.value) || GRID_DIMENSION_RANGE.min)}
                      min={GRID_DIMENSION_RANGE.min}
                      max={GRID_DIMENSION_RANGE.max}
                      className="w-full px-3 py-2 text-gray-900 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-gray-500 mb-1">
                      Height ({GRID_DIMENSION_RANGE.min}–{GRID_DIMENSION_RANGE.max}m)
                    </label>
                    <input
                      type="number"
                      value={settings.height}
                      onChange={(e) => handleDimensionChange('height', parseInt(e.target.value) || GRID_DIMENSION_RANGE.min)}
                      min={GRID_DIMENSION_RANGE.min}
                      max={GRID_DIMENSION_RANGE.max}
                      className="w-full px-3 py-2 text-gray-900 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                    />
                  </div>
                </div>
              )}

              {settings.shape === 'circle' && (
                <div className="mt-4 space-y-3 pt-4 border-t border-gray-200">
                  <div>
                    <label className="block text-xs text-gray-500 mb-1">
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
                      className="w-full px-3 py-2 text-gray-900 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                    />
                  </div>
                  <p className="text-xs text-gray-500">Width and height are linked for circle shape</p>
                </div>
              )}
            </section>

            <section>
              <h3 className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-3">
                Zone Palette
              </h3>
              <div className="grid grid-cols-2 gap-2">
                {ZONE_TYPES.map((zone) => (
                  <button
                    key={zone}
                    type="button"
                    onClick={() => setSelectedZone(zone)}
                    className={`flex flex-col items-center gap-1 p-3 rounded-lg transition-all ${
                      selectedZone === zone
                        ? 'bg-blue-50 border-2 border-blue-600 shadow-lg shadow-blue-100'
                        : 'border border-gray-200 hover:border-blue-300'
                    }`}
                    style={{ backgroundColor: `${zone}15` }}
                    title={zone}
                  >
                    <span className="text-2xl">{ZONE_ICONS[zone]}</span>
                    <span className="text-xs font-medium capitalize text-gray-700">{zone}</span>
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setSelectedZone(null)}
                className="w-full mt-3 px-3 py-2 border border-gray-300 rounded-lg text-xs text-gray-600 hover:border-blue-400 hover:text-blue-700 transition-colors bg-gray-50"
              >
                Eraser Tool (Clear)
              </button>
              <p className="text-xs text-gray-500 mt-2 text-center">
                Click & drag to paint • Right-click to erase
              </p>
            </section>

            <section>
              <h3 className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-3">
                Actions
              </h3>
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={newLayout}
                  className="w-full px-4 py-2 text-sm font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100 transition-colors"
                >
                  New Layout
                </button>
                <button
                  type="button"
                  onClick={resetGrid}
                  className="w-full px-4 py-2 text-sm font-medium text-orange-700 bg-orange-50 border border-orange-200 rounded-lg hover:bg-orange-100 transition-colors"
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

      {/* Mobile overlay backdrop */}
      {!isOpen && (
        <div
          className="lg:hidden fixed inset-0 bg-black/50 z-30"
          onClick={onClose}
          aria-hidden="true"
        />
      )}
    </>
  );
}