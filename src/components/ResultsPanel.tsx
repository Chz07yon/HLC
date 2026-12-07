import { useLayoutStore } from '../store/useLayoutStore';
import { CEILING_HEIGHT } from '../constants';
import { calculateStats, getNetHabitableCells } from '../utils/gridUtils';
import { analyze, Issue, Category } from '../rules';
import { computeScore, generateSuggestions, ScoreBreakdown } from '../score';
import { exportLayout, importLayout } from '../utils/storage';
import { useState } from 'react';

export function ResultsPanel() {
  const { currentLayout, selectedIssueId, setSelectedIssue } = useLayoutStore();

  // Initialize all state hooks first
  const [exportJson, setExportJson] = useState<string | null>(null);
  const [showExport, setShowExport] = useState(false);
  const [importJson, setImportJson] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [showImport, setShowImport] = useState(false);

  // Guard clause - return early if no layout
  if (!currentLayout) {
    return (
      <aside className="w-96 bg-white border-l border-gray-200 flex flex-col h-full flex-shrink-0">
        <div className="p-4 border-b border-gray-200">
          <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
            <svg className="w-5 h-5 text-gray-600" fill="currentColor" viewBox="0 0 24 24">
              <path d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2H7a2 2 0 01-2-2v-1" />
            </svg>
            Analysis Results
          </h2>
        </div>
        <div className="flex-1 flex items-center justify-center text-gray-500">
          <p>Create a layout to see analysis</p>
        </div>
      </aside>
    );
  }

  // Current layout exists - compute all derived values
  const { settings, grid } = currentLayout!;
  const { totalCells, zoneCounts, floorArea, volume } = calculateStats(grid, CEILING_HEIGHT);
  const netHabitableCells = getNetHabitableCells(grid);
  const netHabitableVolume = netHabitableCells * CEILING_HEIGHT;
  const volumePerPerson = settings.crewSize > 0 ? volume / settings.crewSize : 0;
  const netVolumePerPerson = settings.crewSize > 0 ? (netHabitableVolume / settings.crewSize) : 0;

  // Run analysis
  const issues = analyze(currentLayout);
  const scoreResult = computeScore(issues, currentLayout);
  const suggestions = generateSuggestions(issues, currentLayout);

  // Group issues by category and severity
  const issuesByCategory = groupIssuesByCategory(issues);

  // Create suggestion lookup
  const suggestionMap = new Map(suggestions.map(s => [s.issueId, s.text]));

  const handleExport = () => {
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
    a.download = `habitat-layout-${currentLayout.name.replace(/\s+/g, '-')}-${new Date().toISOString().slice(0, 10)}.json`;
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

  return (
    <aside className="w-96 bg-white border-l border-gray-200 flex flex-col h-full flex-shrink-0">
      <div className="p-4 border-b border-gray-200 flex items-center justify-between">
        <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
          <svg className="w-5 h-5 text-gray-600" fill="currentColor" viewBox="0 0 24 24">
            <path d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2H7a2 2 0 01-2-2v-1" />
          </svg>
          Analysis Results
        </h2>
        <div className="flex gap-1">
          <button
            onClick={handleExport}
            className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors text-sm"
            title="Export layout as JSON"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
            </svg>
          </button>
          <button
            onClick={() => { setShowImport(true); setImportError(null); }}
            className="p-2 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded-lg transition-colors text-sm"
            title="Import layout from JSON"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
            </svg>
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-6" data-onboarding="results">
        {/* Score Gauge */}
        <ScoreGauge score={scoreResult.total} breakdown={scoreResult.breakdown} />

        {/* Habitat Overview */}
        <section>
          <h3 className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-3">
            Habitat Overview
          </h3>
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between">
              <dt className="text-gray-500">Name</dt>
              <dd className="font-mono text-gray-900">{currentLayout.name}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-gray-500">Shape</dt>
              <dd className="capitalize text-gray-900">{settings.shape}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-gray-500">Dimensions</dt>
              <dd className="text-gray-900">{settings.width} × {settings.height} m</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-gray-500">Usable Cells</dt>
              <dd className="font-mono text-gray-900">{totalCells}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-gray-500">Total Floor Area</dt>
              <dd className="font-mono text-navy-800">{floorArea.toLocaleString()} m²</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-gray-500">Gross Volume</dt>
              <dd className="font-mono text-navy-800">{volume.toLocaleString()} m³</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-gray-500">Net Habitable Volume</dt>
              <dd className="font-mono text-navy-800">{netHabitableVolume.toLocaleString()} m³</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-gray-500">Ceiling Height</dt>
              <dd className="text-gray-900">{CEILING_HEIGHT} m</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-gray-500">Cell Size</dt>
              <dd className="text-gray-900">1 m² (2.5m tall)</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-gray-500">Crew Size</dt>
              <dd className="text-gray-900">{settings.crewSize}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-gray-500">Mission Duration</dt>
              <dd className="text-gray-900">{settings.missionDays} days</dd>
            </div>
            <div className="flex justify-between border-t border-gray-200 pt-3">
              <dt className="text-gray-500">Gross Vol / Person</dt>
              <dd className="font-mono text-blue-700">{volumePerPerson.toFixed(1)} m³</dd>
            </div>
            <div className="flex justify-between border-t border-gray-200 pt-3">
              <dt className="text-gray-500">Net Vol / Person</dt>
              <dd className="font-mono text-blue-700">{netVolumePerPerson.toFixed(1)} m³</dd>
            </div>
          </dl>
        </section>

        {/* Zone Breakdown */}
        <section>
          <h3 className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-3">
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
                      className="flex items-center gap-3 p-2 bg-gray-50 border border-gray-200 rounded-lg"
                    >
                      <div
                        className="w-3 h-3 rounded flex-shrink-0"
                        style={{ backgroundColor: zone }}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex justify-between text-xs">
                          <span className="capitalize truncate text-gray-700">{zone}</span>
                          <span className="text-gray-500">{count} cells ({percentage}%)</span>
                        </div>
                        <div className="w-full h-1.5 bg-gray-200 rounded overflow-hidden">
                          <div
                            className="h-full rounded"
                            style={{
                              width: `${percentage}%`,
                              backgroundColor: zone,
                            }}
                          />
                        </div>
                      </div>
                      <span className="text-xs text-gray-500 font-mono whitespace-nowrap">{area.toLocaleString()} m²</span>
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
          <h3 className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-3">
            Issues & Suggestions
          </h3>
          {issues.length === 0 ? (
            <div className="text-center py-8">
              <div className="text-4xl mb-2">✅</div>
              <p className="text-green-700 font-medium">All checks passed!</p>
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
          <div className="bg-white border border-gray-300 rounded-lg p-6 w-full max-w-md">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Export Layout</h3>
            <p className="text-sm text-gray-500 mb-4">Copy JSON or download as file:</p>
            <textarea
              value={exportJson}
              readOnly
              className="w-full h-40 px-3 py-2 bg-gray-50 border border-gray-300 rounded-lg text-gray-900 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none mb-3"
            />
            <div className="flex gap-2 justify-end">
              <button
                onClick={() => { navigator.clipboard.writeText(exportJson); setShowExport(false); setExportJson(null); }}
                className="px-4 py-2 bg-gray-100 text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-200 transition-colors"
              >
                Copy to Clipboard
              </button>
              <button
                onClick={handleDownloadExport}
                className="px-4 py-2 text-blue-700 bg-blue-50 border border-blue-300 rounded-lg hover:bg-blue-100 transition-colors"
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
          <div className="bg-white border border-gray-300 rounded-lg p-6 w-full max-w-md">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Import Layout</h3>
            <p className="text-sm text-gray-500 mb-4">Paste exported JSON or select a file:</p>
            <input
              type="file"
              accept=".json"
              onChange={handleFileImport}
              className="w-full mb-3 px-3 py-2 bg-gray-50 border border-gray-300 rounded-lg text-gray-900 text-sm"
            />
            <textarea
              value={importJson}
              onChange={(e) => setImportJson(e.target.value)}
              placeholder='{"layout": {...}} or direct layout object'
              className="w-full h-32 px-3 py-2 bg-gray-50 border border-gray-300 rounded-lg text-gray-900 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none mb-3"
            />
            {importError && (
              <p className="text-red-600 text-sm mb-3">{importError}</p>
            )}
            <div className="flex gap-2 justify-end">
              <button
                onClick={() => { setShowImport(false); setImportJson(''); setImportError(null); }}
                className="px-4 py-2 bg-gray-100 text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-200 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleImport}
                className="px-4 py-2 text-blue-700 bg-blue-50 border border-blue-300 rounded-lg hover:bg-blue-100 transition-colors"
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
      <h4 className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-2">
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
  const severityColors = {
    critical: { bg: '#FFF5F5', border: '#FC8181', icon: '🔴', text: '#C53030' },
    warning: { bg: '#FFFAF0', border: '#FBD38D', icon: '⚠️', text: '#C05621' },
    info: { bg: '#EBF8FF', border: '#90CDF4', icon: 'ℹ️', text: '#2B6CB0' },
  };

  const colors = severityColors[issue.severity];

  return (
    <div
      onClick={onClick}
      className={`p-3 rounded-lg border transition-all cursor-pointer ${
        isSelected ? 'ring-2 ring-blue-500 ring-offset-2 ring-offset-white shadow-lg' : 'hover:shadow-md'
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
          <p className="text-sm text-gray-700">{issue.message}</p>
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
            <div className="mt-2 pt-2 border-t text-xs text-gray-500 italic" style={{ borderColor: colors.border }}>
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
  const getScoreColor = (score: number) => {
    if (score >= 80) return { bg: '#276749', text: '#276749', label: 'Good' };
    if (score >= 50) return { bg: '#C05621', text: '#C05621', label: 'Fair' };
    return { bg: '#C53030', text: '#C53030', label: 'Poor' };
  }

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
              stroke="#E2E8F0"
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
            const getBarColor = (score: number) => {
              if (score >= 80) return '#276749';
              if (score >= 50) return '#C05621';
              return '#C53030';
            };
            const barColor = getBarColor(value);
            return (
              <div key={key} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-gray-600">{label}</span>
                  <span className="font-mono" style={{ color: barColor }}>{value}/100</span>
                </div>
                <div className="w-full h-2 bg-gray-200 rounded overflow-hidden">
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