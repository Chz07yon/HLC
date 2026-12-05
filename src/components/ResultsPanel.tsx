import { useLayoutStore } from '../store/useLayoutStore';
import { CEILING_HEIGHT, ZONE_LABELS, ZONE_COLORS } from '../constants';
import { calculateStats, getNetHabitableCells } from '../utils/gridUtils';
import { analyze } from '../rules';
import type { Issue, Category } from '../rules';
import { computeScore, generateSuggestions, getScoreColor, getSeverityColor } from '../score';
import type { ScoreBreakdown } from '../score';
import { exportLayout, importLayout } from '../utils/storage';
import { useState } from 'react';

export function ResultsPanel() {
  const { currentLayout, selectedIssueId, setSelectedIssue } = useLayoutStore();

  // Initialize state hooks first (before any early return)
  const [exportJson, setExportJson] = useState<string | null>(null);
  const [showExport, setShowExport] = useState(false);
  const [importJson, setImportJson] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [showImport, setShowImport] = useState(false);

  // Compute derived values (safe even when currentLayout is null)
  const grid = currentLayout?.grid ?? [];
  const settings = currentLayout?.settings ?? { crewSize: 0, missionDays: 0, shape: 'rectangle', width: 0, height: 0 };
  const { totalCells, zoneCounts, floorArea, volume } = calculateStats(grid, CEILING_HEIGHT);
  const netHabitableCells = getNetHabitableCells(grid);
  const netHabitableVolume = netHabitableCells * CEILING_HEIGHT;
  const volumePerPerson = settings.crewSize > 0 ? volume / settings.crewSize : 0;
  const netVolumePerPerson = settings.crewSize > 0 ? (netHabitableVolume / settings.crewSize) : 0;

  // Run analysis
  const issues = currentLayout ? analyze(currentLayout) : [];
  const scoreResult = currentLayout ? computeScore(issues, currentLayout) : { total: 0, breakdown: { volume: 0, adjacency: 0, exits: 0, completeness: 0 } };
  const suggestions = currentLayout ? generateSuggestions(issues, currentLayout) : [];

  // Group issues by category and severity
  const issuesByCategory = groupIssuesByCategory(issues);

  // Create suggestion lookup
  const suggestionMap = new Map(suggestions.map(s => [s.issueId, s.text]));

  const handleExport = () => {
    if (!currentLayout) return;
    const json = exportLayout(currentLayout);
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
    a.download = `habitat-layout-${currentLayout?.name.replace(/\s+/g, '-')}-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setShowExport(false);
    setExportJson(null);
  };

  const handleImport = () => {
    setImportError(null);
    const imported = importLayout(importJson);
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

  if (!currentLayout) {
    return (
      <aside className="w-80 bg-space-card border-l border-space-border flex flex-col h-full flex-shrink-0">
        <div className="p-4 border-b border-space-border">
          <h2 className="text-lg font-semibold text-space-orange flex items-center gap-2">
            <span className="text-xl">📊</span>
            Analysis Results
          </h2>
        </div>
        <div className="flex-1 flex items-center justify-center text-gray-500">
          <p>Create a layout to see analysis</p>
        </div>
      </aside>
    );
  }

  return (
    <aside className="w-80 bg-space-card border-l border-space-border flex flex-col h-full flex-shrink-0">
      <div className="p-4 border-b border-space-border flex items-center justify-between">
        <h2 className="text-lg font-semibold text-space-orange flex items-center gap-2">
          <span className="text-xl">📊</span>
          Analysis Results
        </h2>
        <div className="flex gap-1">
          <button
            onClick={handleExport}
            className="p-2 bg-space-orange/20 border border-space-orange rounded text-space-orange hover:bg-space-orange/30 transition-colors text-sm"
            title="Export layout as JSON"
          >
            📤
          </button>
          <button
            onClick={() => { setShowImport(true); setImportError(null); }}
            className="p-2 bg-space-bg border border-space-border rounded text-gray-400 hover:border-space-orange hover:text-white transition-colors text-sm"
            title="Import layout from JSON"
          >
            📥
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-6" data-onboarding="results">
        {/* Score Gauge */}
        <ScoreGauge score={scoreResult.total} breakdown={scoreResult.breakdown} />

        {/* Habitat Overview */}
        <section>
          <h3 className="text-xs font-medium text-space-orange uppercase tracking-wider mb-3">
            Habitat Overview
          </h3>
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between">
              <dt className="text-gray-400">Name</dt>
              <dd className="font-mono">{currentLayout.name}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-gray-400">Shape</dt>
              <dd className="capitalize">{settings.shape}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-gray-400">Dimensions</dt>
              <dd>{settings.width} × {settings.height} m</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-gray-400">Usable Cells</dt>
              <dd className="font-mono">{totalCells}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-gray-400">Total Floor Area</dt>
              <dd className="font-mono text-space-orange">{floorArea.toLocaleString()} m²</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-gray-400">Gross Volume</dt>
              <dd className="font-mono text-space-orange">{volume.toLocaleString()} m³</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-gray-400">Net Habitable Volume</dt>
              <dd className="font-mono text-space-orange">{netHabitableVolume.toLocaleString()} m³</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-gray-400">Ceiling Height</dt>
              <dd>{CEILING_HEIGHT} m</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-gray-400">Cell Size</dt>
              <dd>1 m² (2.5m tall)</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-gray-400">Crew Size</dt>
              <dd>{settings.crewSize}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-gray-400">Mission Duration</dt>
              <dd>{settings.missionDays} days</dd>
            </div>
            <div className="flex justify-between border-t border-space-border pt-3">
              <dt className="text-gray-400">Gross Vol / Person</dt>
              <dd className="font-mono text-space-accent">{volumePerPerson.toFixed(1)} m³</dd>
            </div>
            <div className="flex justify-between border-t border-space-border pt-3">
              <dt className="text-gray-400">Net Vol / Person</dt>
              <dd className="font-mono text-space-accent">{netVolumePerPerson.toFixed(1)} m³</dd>
            </div>
          </dl>
        </section>

        {/* Zone Breakdown */}
        <section>
          <h3 className="text-xs font-medium text-space-orange uppercase tracking-wider mb-3">
            Zone Breakdown
          </h3>
          <div className="space-y-2">
            {Object.entries(zoneCounts).length > 0 ? (
              Object.entries(zoneCounts)
                .sort(([, a], [, b]) => b - a)
                .map(([zone, count]: [string, number]) => {
                  const area = count;
                  const percentage = totalCells > 0 ? ((count / totalCells) * 100).toFixed(1) : '0';
                  return (
                    <div
                      key={zone}
                      className="flex items-center gap-3 p-2 bg-space-bg border border-space-border rounded"
                    >
                      <div
                        className="w-3 h-3 rounded flex-shrink-0"
                        style={{ backgroundColor: ZONE_COLORS[zone] }}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex justify-between text-xs">
                          <span className="capitalize truncate">{ZONE_LABELS[zone]}</span>
                          <span className="text-gray-400">{count} cells ({percentage}%)</span>
                        </div>
                        <div className="w-full h-1.5 bg-space-border rounded overflow-hidden">
                          <div
                            className="h-full rounded"
                            style={{
                              width: `${percentage}%`,
                              backgroundColor: ZONE_COLORS[zone],
                            }}
                          />
                        </div>
                      </div>
                      <span className="text-xs text-gray-400 font-mono whitespace-nowrap">{area.toLocaleString()} m²</span>
                    </div>
                  );
                })
            ) : (
              <p className="text-gray-500 text-sm text-center py-4">No zones placed</p>
            )}
          </div>
        </section>

        {/* Issues & Suggestions */}
        <section>
          <h3 className="text-xs font-medium text-space-orange uppercase tracking-wider mb-3">
            Issues & Suggestions
          </h3>
          {issues.length === 0 ? (
            <div className="text-center py-8">
              <div className="text-4xl mb-2">✅</div>
              <p className="text-green-400 font-medium">All checks passed!</p>
              <p className="text-gray-500 text-sm mt-1">Your habitat layout meets all requirements.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {renderCategorySection('volume', 'Volume', issuesByCategory, selectedIssueId, setSelectedIssue, suggestionMap)}
              {renderCategorySection('adjacency', 'Adjacency', issuesByCategory, selectedIssueId, setSelectedIssue, suggestionMap)}
              {renderCategorySection('egress', 'Egress', issuesByCategory, selectedIssueId, setSelectedIssue, suggestionMap)}
              {renderCategorySection('requirements', 'Requirements', issuesByCategory, selectedIssueId, setSelectedIssue, suggestionMap)}
            </div>
          )}
        </section>
      </div>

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
    </aside>
  );
}

function groupIssuesByCategory(issues: Issue[]): Map<Category, Issue[]> {
  const map = new Map<Category, Issue[]>();
  for (const issue of issues) {
    if (!map.has(issue.category)) map.set(issue.category, []);
    map.get(issue.category)!.push(issue);
  }
  return map;
}

function renderCategorySection(
  category: Category,
  label: string,
  issuesByCategory: Map<Category, Issue[]>,
  selectedIssueId: string | null,
  setSelectedIssue: (id: string | null) => void,
  suggestionMap: Map<string, string>
) {
  const catIssues = issuesByCategory.get(category);
  if (!catIssues || catIssues.length === 0) return null;

  const severityOrder = { critical: 0, warning: 1, info: 2 };
  const sorted = [...catIssues].sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]);

  return (
    <div key={category} className="space-y-2">
      <h4 className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-2">
        {label} ({catIssues.length})
      </h4>
      <div className="space-y-2">
        {sorted.map(issue => (
          <IssueCard
            key={issue.id}
            issue={issue}
            isSelected={selectedIssueId === issue.id}
            onClick={() => setSelectedIssue(selectedIssueId === issue.id ? null : issue.id)}
            suggestion={suggestionMap.get(issue.id)}
          />
        ))}
      </div>
    </div>
  );
}

interface IssueCardProps {
  issue: Issue;
  isSelected: boolean;
  onClick: () => void;
  suggestion?: string;
}

function IssueCard({ issue, isSelected, onClick, suggestion }: IssueCardProps) {
  const colors = getSeverityColor(issue.severity);

  return (
    <div
      onClick={onClick}
      className={`p-3 rounded border transition-all cursor-pointer ${
        isSelected ? 'ring-2 ring-offset-2 ring-offset-space-bg shadow-lg' : 'hover:shadow-lg'
      }`}
      style={{
        backgroundColor: isSelected ? `${colors.border}20` : colors.bg,
        borderColor: colors.border,
        borderLeftWidth: 4,
      }}
    >
      <div className="flex items-start gap-2">
        <span className="text-lg flex-shrink-0 mt-0.5">{colors.icon}</span>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <span className="font-medium text-sm" style={{ color: colors.text }}>
              {issue.severity.toUpperCase()}
            </span>
            <span className="text-xs text-gray-500">{issue.category}</span>
          </div>
          <p className="text-sm text-gray-300">{issue.message}</p>
          {issue.cells && issue.cells.length > 0 && (
            <div className="mt-1 flex flex-wrap gap-1">
              {issue.cells.map(([r, c], i) => (
                <span
                  key={i}
                  className="px-1.5 py-0.5 text-xs rounded font-mono"
                  style={{
                    backgroundColor: `${colors.border}20`,
                    borderColor: colors.border,
                    borderWidth: 1,
                    borderStyle: 'solid',
                  }}
                >
                  [{r},{c}]
                </span>
              ))}
            </div>
          )}
          {suggestion && (
            <div className="mt-2 pt-2 border-t text-xs text-gray-400 italic" style={{ borderColor: colors.border }}>
              💡 {suggestion}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// Score Gauge Component
// ============================================================================

interface ScoreGaugeProps {
  score: number;
  breakdown: ScoreBreakdown;
}

function ScoreGauge({ score, breakdown }: ScoreGaugeProps) {
  const { bg, text, label } = getScoreColor(score);
  const radius = 60;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - score / 100);

  return (
    <div className="mb-6">
      {/* Circular Gauge */}
      <div className="flex items-center justify-center gap-6 mb-4">
        <div className="relative" style={{ width: 140, height: 140 }}>
          <svg width="140" height="140" className="transform -rotate-90">
            {/* Background circle */}
            <circle
              cx="70"
              cy="70"
              r={radius}
              fill="none"
              stroke="#1e1e2e"
              strokeWidth="10"
            />
            {/* Progress circle */}
            <circle
              cx="70"
              cy="70"
              r={radius}
              fill="none"
              stroke={bg}
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={offset}
              style={{
                transition: 'stroke-dashoffset 0.5s ease-out',
                filter: 'drop-shadow(0 0 8px ' + bg + ')',
              }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
            <span className="text-3xl font-bold" style={{ color: text }}>{score}</span>
            <span className="text-xs font-medium uppercase tracking-wider" style={{ color: text }}>{label}</span>
          </div>
        </div>

        {/* Breakdown Bars */}
        <div className="flex-1 space-y-3">
          {([
            { key: 'volume', label: 'Volume', weight: '30%' },
            { key: 'exits', label: 'Exits', weight: '30%' },
            { key: 'adjacency', label: 'Adjacency', weight: '25%' },
            { key: 'completeness', label: 'Complete', weight: '15%' },
          ] as const).map(({ key, label, weight }) => {
            const value = breakdown[key];
            const { bg: barColor } = getScoreColor(value);
            return (
              <div key={key} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-gray-300">{label}</span>
                  <span className="font-mono" style={{ color: barColor }}>{value}/100</span>
                </div>
                <div className="w-full h-2 bg-space-border rounded overflow-hidden">
                  <div
                    className="h-full rounded transition-all duration-500"
                    style={{
                      width: `${value}%`,
                      backgroundColor: barColor,
                      boxShadow: `0 0 8px ${barColor}`,
                    }}
                  />
                </div>
                <span className="text-xs text-gray-500">Weight: {weight}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}