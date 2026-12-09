import { useLayoutStore } from '../store/useLayoutStore';
import { DEFAULT_RULES_CONFIG_OVERRIDE, ZONE_TYPES, type RulesConfigOverride, type ZoneType } from '../types';

export function RulesEditorDrawer() {
  const { settings, setRulesConfig, closeRulesEditor } = useLayoutStore();

  const config = settings.rulesConfig ?? DEFAULT_RULES_CONFIG_OVERRIDE;

  const handleChange = (path: string, value: unknown) => {
    const newConfig: RulesConfigOverride = { ...config };
    const keys = path.split('.');
    let obj: unknown = newConfig;
    for (let i = 0; i < keys.length - 1; i++) {
      const key = keys[i];
      if (obj && typeof obj === 'object' && key in obj) {
        const current = (obj as Record<string, unknown>)[key];
        (obj as Record<string, unknown>)[key] = { ...(current ?? {}) };
        obj = (obj as Record<string, unknown>)[key];
      }
    }
    if (obj && typeof obj === 'object') {
      (obj as Record<string, unknown>)[keys[keys.length - 1]] = value;
    }
    setRulesConfig(newConfig);
  };

  const handleReset = () => {
    setRulesConfig(DEFAULT_RULES_CONFIG_OVERRIDE);
  };

  const getValue = (path: string): unknown => {
    const keys = path.split('.');
    let obj: unknown = config;
    for (const key of keys) {
      if (obj && typeof obj === 'object' && key in obj) {
        obj = (obj as Record<string, unknown>)[key];
      } else {
        return undefined;
      }
    }
    return obj;
  };

  const getNumberValue = (path: string, fallback: number): number => {
    const val = getValue(path);
    return typeof val === 'number' ? val : fallback;
  };

  const getProfileValue = (path: string, fallback: { short: number; medium: number; long: number }): { short: number; medium: number; long: number } => {
    const val = getValue(path);
    if (val && typeof val === 'object' && 'short' in val && 'medium' in val && 'long' in val) {
      return val as { short: number; medium: number; long: number };
    }
    return fallback;
  };

  const getDualValue = (path: string, fallback: { crewLE3: number; crewGT3: number }): { crewLE3: number; crewGT3: number } => {
    const val = getValue(path);
    if (val && typeof val === 'object' && 'crewLE3' in val && 'crewGT3' in val) {
      return val as { crewLE3: number; crewGT3: number };
    }
    return fallback;
  };

  const getConfigNumber = (path: string, fallback: number): number => {
    const val = getValue(path);
    return typeof val === 'number' ? val : fallback;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:justify-end">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/50 transition-opacity"
        onClick={closeRulesEditor}
        aria-hidden="true"
      />
      
      {/* Drawer */}
      <div className="w-full sm:w-96 bg-space-card border-l border-space-border flex flex-col max-h-screen overflow-hidden animate-slide-in">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-space-border">
          <h2 className="text-lg font-semibold text-space-orange flex items-center gap-2">
            <span className="text-xl">⚙️</span>
            Rules Editor
          </h2>
          <button
            onClick={closeRulesEditor}
            className="p-2 bg-space-bg border border-space-border rounded text-gray-400 hover:text-white hover:border-space-orange transition-colors"
            aria-label="Close rules editor"
          >
            ✕
          </button>
        </div>

        {/* Disclaimer */}
        <div className="px-4 py-3 bg-space-orange/10 border-b border-space-border">
          <p className="text-xs text-space-orange text-center font-medium">
            Configurable assumptions, not official standards
          </p>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-6">
          {/* Volume Section */}
          <section>
            <h3 className="text-xs font-medium text-space-orange uppercase tracking-wider mb-3 flex items-center gap-2">
              <span className="text-lg">📐</span>
              Volume
            </h3>
            <div className="space-y-3">
              <ProfileSliderGroup
                label="Min Volume/Person (m³)"
                path="volume.minVolumePerPerson"
                values={getProfileValue('volume.minVolumePerPerson', { short: 10, medium: 15, long: 20 })}
                unit="m³"
                min={5}
                max={50}
                step={1}
                onChange={handleChange}
              />
            </div>
          </section>

          {/* Egress Section */}
          <section>
            <h3 className="text-xs font-medium text-space-orange uppercase tracking-wider mb-3 flex items-center gap-2">
              <span className="text-lg">🚪</span>
              Egress
            </h3>
            <div className="space-y-3">
              <DualSliderGroup
                label="Max Egress Distance (m)"
                path="egress.maxPathLength"
                values={getDualValue('egress.maxPathLength', { crewLE3: 15, crewGT3: 10 })}
                labels={['Crew ≤ 3', 'Crew > 3']}
                unit="m"
                min={3}
                max={25}
                step={1}
                onChange={handleChange}
              />
            </div>
          </section>

          {/* Noise Section */}
          <section>
            <h3 className="text-xs font-medium text-space-orange uppercase tracking-wider mb-3 flex items-center gap-2">
              <span className="text-lg">🔊</span>
              Noise Model
            </h3>
            <div className="space-y-4">
              <div className="space-y-2">
                <label className="block text-xs text-gray-400">Propagation Radius</label>
                <input
                  type="range"
                  min="1"
                  max="6"
                  step="1"
                  value={getNumberValue('noise.radius', DEFAULT_RULES_CONFIG_OVERRIDE.noise?.radius ?? 3)}
                  onChange={(e) => handleChange('noise.radius', parseInt(e.target.value))}
                  className="w-full accent-space-accent"
                />
                <div className="flex justify-between text-xs text-gray-500">
                  <span>1</span>
                  <span>{getNumberValue('noise.radius', DEFAULT_RULES_CONFIG_OVERRIDE.noise?.radius ?? 3)}</span>
                  <span>6</span>
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs text-gray-400">Threshold</label>
                <input
                  type="range"
                  min="0.5"
                  max="5"
                  step="0.1"
                  value={getNumberValue('noise.threshold', DEFAULT_RULES_CONFIG_OVERRIDE.noise?.threshold ?? 1.5)}
                  onChange={(e) => handleChange('noise.threshold', parseFloat(e.target.value))}
                  className="w-full accent-space-accent"
                />
                <div className="flex justify-between text-xs text-gray-500">
                  <span>0.5</span>
                  <span>{getNumberValue('noise.threshold', DEFAULT_RULES_CONFIG_OVERRIDE.noise?.threshold ?? 1.5).toFixed(1)}</span>
                  <span>5</span>
                </div>
              </div>

              <ProfileSliderGroup
                label="Buffer Cells (Sleep/Medical)"
                path="noise.bufferCells"
                values={getProfileValue('noise.bufferCells', { short: 0, medium: 1, long: 2 })}
                unit="cells"
                min={0}
                max={3}
                step={1}
                onChange={handleChange}
              />

              {/* Noise Levels Matrix */}
              <div>
                <label className="block text-xs text-gray-400 mb-2">Noise Levels (0-3)</label>
                <div className="grid grid-cols-3 gap-2">
                  {ZONE_TYPES.map(zone => {
                    const noiseLevels = config.noise?.noiseLevels ?? DEFAULT_RULES_CONFIG_OVERRIDE.noise?.noiseLevels;
                    const getNoiseLevel = (z: ZoneType): number => {
                      const val = noiseLevels?.[z];
                      return typeof val === 'number' ? val : 0;
                    };
                    return (
                    <div key={zone} className="flex flex-col items-center gap-1">
                      <span className="text-xs text-gray-400 capitalize">{zone}</span>
                      <input
                        type="range"
                        min="0"
                        max="3"
                        step="1"
                        value={getConfigNumber(`noise.noiseLevels.${zone}`, getNoiseLevel(zone))}
                        onChange={(e) => handleChange(`noise.noiseLevels.${zone}`, parseInt(e.target.value))}
                        className="w-20 accent-space-accent"
                      />
                      <span className="text-xs font-mono text-space-accent">
                        {getConfigNumber(`noise.noiseLevels.${zone}`, getNoiseLevel(zone))}
                      </span>
                    </div>
                    );
                  })}
                </div>
              </div>

              {/* Sensitivities Matrix */}
              <div>
                <label className="block text-xs text-gray-400 mb-2">Sensitivities (0-3)</label>
                <div className="grid grid-cols-3 gap-2">
                  {ZONE_TYPES.map(zone => {
                    const sensitivities = config.noise?.sensitivities ?? DEFAULT_RULES_CONFIG_OVERRIDE.noise?.sensitivities;
                    const getSensitivity = (z: ZoneType): number => {
                      const val = sensitivities?.[z];
                      return typeof val === 'number' ? val : 0;
                    };
                    return (
                    <div key={zone} className="flex flex-col items-center gap-1">
                      <span className="text-xs text-gray-400 capitalize">{zone}</span>
                      <input
                        type="range"
                        min="0"
                        max="3"
                        step="1"
                        value={getConfigNumber(`noise.sensitivities.${zone}`, getSensitivity(zone))}
                        onChange={(e) => handleChange(`noise.sensitivities.${zone}`, parseInt(e.target.value))}
                        className="w-20 accent-space-accent"
                      />
                      <span className="text-xs font-mono text-space-accent">
                        {getConfigNumber(`noise.sensitivities.${zone}`, getSensitivity(zone))}
                      </span>
                    </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>

          {/* Requirements Section */}
          <section>
            <h3 className="text-xs font-medium text-space-orange uppercase tracking-wider mb-3 flex items-center gap-2">
              <span className="text-lg">📋</span>
              Requirements
            </h3>
            <div className="space-y-3">
              <ProfileSliderGroup
                label="Medical Min Area/Person (m²)"
                path="requirements.medicalMinAreaPerPerson"
                values={getProfileValue('requirements.medicalMinAreaPerPerson', { short: 0.5, medium: 0.75, long: 1.0 })}
                unit="m²"
                min={0.25}
                max={3}
                step={0.25}
                onChange={handleChange}
              />
              <ProfileSliderGroup
                label="Exercise Min Area/Person (m²)"
                path="requirements.exerciseMinAreaPerPerson"
                values={getProfileValue('requirements.exerciseMinAreaPerPerson', { short: 1.0, medium: 1.5, long: 2.0 })}
                unit="m²"
                min={0.5}
                max={4}
                step={0.25}
                onChange={handleChange}
              />
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-space-border flex gap-2 justify-end">
          <button
            onClick={handleReset}
            className="px-4 py-2 bg-space-bg border border-space-border rounded text-space-orange hover:bg-space-orange/10 transition-colors text-sm font-medium"
          >
            Reset to Defaults
          </button>
          <button
            onClick={closeRulesEditor}
            className="px-4 py-2 bg-space-accent/20 border border-space-accent rounded text-space-accent hover:bg-space-accent/30 transition-colors text-sm font-medium"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// Sub-components
// ============================================================================

interface ProfileSliderGroupProps {
  label: string;
  path: string;
  values: { short: number; medium: number; long: number };
  unit: string;
  min: number;
  max: number;
  step: number;
  onChange: (path: string, value: unknown) => void;
}

function ProfileSliderGroup({ label, path, values, unit, min, max, step, onChange }: ProfileSliderGroupProps) {
  const profiles: { key: 'short' | 'medium' | 'long'; label: string; range: string }[] = [
    { key: 'short', label: 'Short (<30d)', range: '<30d' },
    { key: 'medium', label: 'Medium (30-180d)', range: '30-180d' },
    { key: 'long', label: 'Long (>180d)', range: '>180d' },
  ];

  return (
    <div className="space-y-2">
      <label className="block text-xs text-gray-400">{label}</label>
      <div className="grid grid-cols-3 gap-2">
        {profiles.map(({ key, label, range }) => (
          <div key={key} className="flex flex-col items-center gap-1">
            <span className="text-xs text-gray-400">{range}</span>
            <input
              type="range"
              min={min}
              max={max}
              step={step}
              value={values[key]}
              onChange={(e) => onChange(`${path}.${key}`, { ...values, [key]: parseFloat(e.target.value) })}
              className="w-20 accent-space-accent"
            />
            <span className="text-xs font-mono text-space-accent">{values[key]}{unit}</span>
            <span className="text-[10px] text-gray-500">{label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

interface DualSliderGroupProps {
  label: string;
  path: string;
  values: { crewLE3: number; crewGT3: number };
  labels: [string, string];
  unit: string;
  min: number;
  max: number;
  step: number;
  onChange: (path: string, value: unknown) => void;
}

function DualSliderGroup({ label, path, values, labels, unit, min, max, step, onChange }: DualSliderGroupProps) {
  return (
    <div className="space-y-2">
      <label className="block text-xs text-gray-400">{label}</label>
      <div className="grid grid-cols-2 gap-4">
        {labels.map((lbl, i) => {
          const key = i === 0 ? 'crewLE3' : 'crewGT3';
          return (
            <div key={key} className="flex flex-col items-center gap-1">
              <span className="text-xs text-gray-400">{lbl}</span>
              <input
                type="range"
                min={min}
                max={max}
                step={step}
                value={values[key]}
                onChange={(e) => onChange(`${path}.${key}`, { ...values, [key]: parseInt(e.target.value) })}
                className="w-full accent-space-accent"
              />
              <span className="text-xs font-mono text-space-accent">{values[key]}{unit}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}