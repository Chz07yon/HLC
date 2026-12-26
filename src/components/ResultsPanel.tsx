import { useLayoutStore } from '../store/useLayoutStore';
import { CEILING_HEIGHT, ZONE_LABELS, ZONE_COLORS } from '../constants';
import { calculateStats } from '../utils/gridUtils';
import { getNetHabitableCells } from '../rules';
import { computeScore, generateSuggestions, getScoreColor, getSeverityColor, getResilienceColor } from '../score';
import { suggestImprovements, type Suggestion } from '../suggestions';
import { runExitBlockedScenario, runFireScenario, type ScenarioResult } from '../scenarios';
import { RulesEditorDrawer } from './RulesEditorDrawer';
import { RuleSourcesModalContent } from './RuleSourcesModal';
import { ZONE_TYPES, type ZoneType } from '../types';
import { useState, useMemo, useEffect } from 'react';
import { useMemoizedAnalyze } from '../hooks/useMemoizedAnalyze';

export function ResultsPanel() {
  const {
    currentLayout,
    rulesEditorOpen,
    openRulesEditor,
    highlightCells,
    clearHighlight,
    loadLayout,
    doUndo,
  } = useLayoutStore();
  const [activeScenario, setActiveScenario] = useState<'exit-blocked' | 'fire' | null>(null);
  const [exitBlockedIndex, setExitBlockedIndex] = useState<number>(0);
  const [fireZone, setFireZone] = useState<ZoneType>('storage');
  const [fireCells] = useState<[number, number][]>([]);
  const [scenarioResults, setScenarioResults] = useState<{ exitBlocked: ScenarioResult | null; fire: ScenarioResult | null }>({
    exitBlocked: null,
    fire: null,
  });
  const [sourcesModalOpen, setSourcesModalOpen] = useState(false);
  const [hoveredSuggestionId, setHoveredSuggestionId] = useState<string | null>(null);
  const [appliedSuggestionId, setAppliedSuggestionId] = useState<string | null>(null);

  // Close sources modal on Escape (dispatched from Header)
  useEffect(() => {
    const onCloseModals = () => setSourcesModalOpen(false);
    window.addEventListener('close-modals', onCloseModals);
    return () => window.removeEventListener('close-modals', onCloseModals);
  }, []);

  // Compute exit cells for scenario UI
  const exitCells = useMemo(() => {
    if (!currentLayout) return [] as [number, number][];
    const { grid } = currentLayout;
    return grid.flatMap((row, r) => row.map((cell, c) => cell === 'exit' ? [r, c] as [number, number] : null)).filter(Boolean) as [number, number][];
  }, [currentLayout]);

  // Compute issues, score, and suggestions (memoized with cache key)
  const issues = useMemoizedAnalyze(currentLayout);
  
  const scoreResult = useMemo(() => computeScore(issues), [issues]);
  const improvementSuggestions = useMemo(() => {
    if (!currentLayout) return [];
    return suggestImprovements(currentLayout);
  }, [currentLayout]);
  const suggestions = useMemo(() => {
    if (!currentLayout) return [];
    return generateSuggestions(issues, currentLayout);
  }, [issues, currentLayout]);

  // Run scenarios when active
  useEffect(() => {
    if (!currentLayout) return;
    const { grid } = currentLayout;
    
    if (activeScenario === 'exit-blocked') {
      const exits = grid.flatMap((row, r) => row.map((cell, c) => cell === 'exit' ? [r, c] as [number, number] : null).filter(Boolean)) as [number, number][];
      if (exits.length > 0) {
        const result = runExitBlockedScenario(currentLayout, Math.min(exitBlockedIndex, exits.length - 1));
        setScenarioResults(prev => ({ ...prev, exitBlocked: result }));
      }
    } else if (activeScenario === 'fire') {
      const result = runFireScenario(currentLayout, fireZone, fireCells.length > 0 ? fireCells : undefined);
      setScenarioResults(prev => ({ ...prev, fire: result }));
    }
  }, [activeScenario, exitBlockedIndex, fireZone, fireCells, currentLayout]);

  const exitBlockedResult = scenarioResults.exitBlocked;
  const fireResult = scenarioResults.fire;

  // Combine base issues with active scenario issues for display
  const displayIssues = useMemo(() => {
    if (!activeScenario) return issues;
    const scenarioIssues = activeScenario === 'exit-blocked' ? exitBlockedResult?.issues ?? [] : fireResult?.issues ?? [];
    return [...issues, ...scenarioIssues];
  }, [issues, activeScenario, exitBlockedResult, fireResult]);

  const applySuggestion = (suggestion: Suggestion) => {
    if (!currentLayout) return;
    const { grid: currentGrid } = currentLayout;
    const newGrid = currentGrid.map((row) => [...row]);
    for (const edit of suggestion.edits) {
      if (
        edit.r >= 0 &&
        edit.r < newGrid.length &&
        edit.c >= 0 &&
        edit.c < newGrid[edit.r].length
      ) {
        newGrid[edit.r][edit.c] = edit.zone;
      }
    }
    const newLayout = { ...currentLayout, id: crypto.randomUUID(), grid: newGrid };
    loadLayout(newLayout);
    setAppliedSuggestionId(suggestion.id);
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

  const { settings: layoutSettings, grid } = currentLayout;
  const { totalCells, zoneCounts, floorArea, volume } = calculateStats(grid, CEILING_HEIGHT);
  const netCells = getNetHabitableCells(grid);
  const netVolume = netCells * CEILING_HEIGHT;
  const volumePerPerson = layoutSettings.crewSize > 0 ? volume / layoutSettings.crewSize : 0;
  const netVolumePerPerson = layoutSettings.crewSize > 0 ? netVolume / layoutSettings.crewSize : 0;

  return (
    <>
      <aside className="w-80 bg-space-card border-l border-space-border flex flex-col h-full flex-shrink-0">
        <div className="p-4 border-b border-space-border flex items-center justify-between">
          <h2 className="text-lg font-semibold text-space-orange flex items-center gap-2">
            <span className="text-xl">📊</span>
            Analysis Results
          </h2>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setSourcesModalOpen(true)}
              className="p-2 bg-space-bg border border-space-border rounded text-gray-400 hover:text-white hover:border-space-orange transition-colors"
              aria-label="Open rule sources"
              title="Rule Sources & Assumptions"
            >
              📚
            </button>
            <button
              onClick={openRulesEditor}
              className="p-2 bg-space-bg border border-space-border rounded text-gray-400 hover:text-white hover:border-space-orange transition-colors"
              aria-label="Open rules editor"
              title="Rules Editor"
            >
              ⚙️
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-6">
          {/* Score Summary */}
          <section>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-space-orange uppercase tracking-wider">Overall Score</span>
                <div className="flex items-center gap-3">
                  <div className="w-16 h-16 rounded-full flex items-center justify-center font-bold text-xl" style={{ backgroundColor: getScoreColor(scoreResult.total).bg }}>
                    {scoreResult.total}
                  </div>
                  <span className="text-xs font-medium" style={{ color: getScoreColor(scoreResult.total).text }}>{getScoreColor(scoreResult.total).label}</span>
                </div>
              </div>

              {/* Resilience Score (if scenario active) */}
              {(activeScenario && exitBlockedResult) && (
                <div className="flex items-center justify-between p-2 bg-space-bg border border-space-border rounded">
                  <span className="text-xs font-medium text-space-orange uppercase tracking-wider">Resilience Score</span>
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-full flex items-center justify-center font-bold text-sm" style={{ backgroundColor: getResilienceColor(exitBlockedResult.resilienceScore).bg }}>
                      {exitBlockedResult.resilienceScore}
                    </div>
                    <span className="text-xs font-medium" style={{ color: getResilienceColor(exitBlockedResult.resilienceScore).text }}>{getResilienceColor(exitBlockedResult.resilienceScore).label}</span>
                  </div>
                </div>
              )}

              {(activeScenario && fireResult) && (
                <div className="flex items-center justify-between p-2 bg-space-bg border border-space-border rounded">
                  <span className="text-xs font-medium text-space-orange uppercase tracking-wider">Resilience Score</span>
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-full flex items-center justify-center font-bold text-sm" style={{ backgroundColor: getResilienceColor(fireResult.resilienceScore).bg }}>
                      {fireResult.resilienceScore}
                    </div>
                    <span className="text-xs font-medium" style={{ color: getResilienceColor(fireResult.resilienceScore).text }}>{getResilienceColor(fireResult.resilienceScore).label}</span>
                  </div>
                </div>
              )}

              {/* Score Breakdown */}
              <div className="grid grid-cols-2 gap-2">
                <ScoreBar label="Volume" score={scoreResult.breakdown.volume} weight={25} />
                <ScoreBar label="Noise" score={scoreResult.breakdown.noise} weight={25} />
                <ScoreBar label="Egress" score={scoreResult.breakdown.exits} weight={30} />
                <ScoreBar label="Complete" score={scoreResult.breakdown.completeness} weight={20} />
              </div>
            </div>
          </section>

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
                <dd className="capitalize">{layoutSettings.shape}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-gray-400">Dimensions</dt>
                <dd>{layoutSettings.width} × {layoutSettings.height} m</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-gray-400">Usable Cells</dt>
                <dd className="font-mono">{totalCells}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-gray-400">Net Habitable Cells</dt>
                <dd className="font-mono">{netCells} (excl. storage/exit)</dd>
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
                <dt className="text-gray-400">Net Volume</dt>
                <dd className="font-mono text-space-accent">{netVolume.toLocaleString()} m³</dd>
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
                <dd>{layoutSettings.crewSize}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-gray-400">Mission Duration</dt>
                <dd>{layoutSettings.missionDays} days ({getMissionProfileLabel(layoutSettings.missionDays)})</dd>
              </div>
              <div className="flex justify-between border-t border-space-border pt-3">
                <dt className="text-gray-400">Gross Vol/Person</dt>
                <dd className="font-mono text-space-accent">{volumePerPerson.toFixed(1)} m³</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-gray-400">Net Vol/Person</dt>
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
                          style={{ backgroundColor: ZONE_COLORS[zone as ZoneType] }}
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex justify-between text-xs">
                            <span className="capitalize truncate">{ZONE_LABELS[zone as ZoneType]}</span>
                            <span className="text-gray-400">{count} cells ({percentage}%)</span>
                          </div>
                          <div className="w-full h-1.5 bg-space-border rounded overflow-hidden">
                            <div
                              className="h-full rounded"
                              style={{
                                width: `${percentage}%`,
                                backgroundColor: ZONE_COLORS[zone as ZoneType],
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

          {/* Issues */}
          <section>
            <h3 className="text-xs font-medium text-space-orange uppercase tracking-wider mb-3 flex items-center justify-between">
              Issues
              <span className="text-xs text-gray-400">({displayIssues.filter(i => i.severity === 'critical').length} critical, {displayIssues.filter(i => i.severity === 'warning').length} warning)</span>
            </h3>
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {displayIssues.length > 0 ? (
                displayIssues.map((issue) => (
                  <IssueRow key={issue.id} issue={issue} suggestions={suggestions} />
                ))
              ) : (
                <p className="text-gray-500 text-sm text-center py-4">No issues - layout is compliant!</p>
              )}
            </div>
          </section>

          {/* Improve Layout */}
          <section>
            <h3 className="text-xs font-medium text-space-orange uppercase tracking-wider mb-3 flex items-center justify-between">
              Improve Layout
              <span className="text-xs text-gray-400">{improvementSuggestions.length} suggestions</span>
            </h3>
            {improvementSuggestions.length === 0 ? (
              <p className="text-gray-500 text-sm text-center py-4">
                No improvement suggestions - layout looks good!
              </p>
            ) : (
              <div className="space-y-2">
                {improvementSuggestions.map((suggestion) => (
                  <ImprovementSuggestionCard
                    key={suggestion.id}
                    suggestion={suggestion}
                    isHovered={hoveredSuggestionId === suggestion.id}
                    onHoverEnter={() => {
                      setHoveredSuggestionId(suggestion.id);
                      highlightCells(suggestion.edits);
                    }}
                    onHoverLeave={() => {
                      setHoveredSuggestionId(null);
                      clearHighlight();
                    }}
                    onApply={() => {
                      applySuggestion(suggestion);
                    }}
                    onUndo={() => {
                      doUndo();
                      setAppliedSuggestionId(null);
                    }}
                    isApplied={appliedSuggestionId === suggestion.id}
                  />
                ))}
              </div>
            )}
          </section>

          {/* Scenarios */}
          <section>
            <h3 className="text-xs font-medium text-space-orange uppercase tracking-wider mb-3 flex items-center gap-2">
              <span className="text-lg">🚨</span>
              Emergency Scenarios
            </h3>
            <div className="space-y-4">
              {/* Exit Blocked */}
              <div className="p-3 bg-space-bg border border-space-border rounded">
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-lg">🚪</span>
                  <span className="font-medium text-space-orange">Exit Blocked</span>
                  <span className="text-xs text-gray-400">(Resilience: {exitBlockedResult?.resilienceScore ?? '—'})</span>
                </div>
                <div className="flex gap-2 mb-2">
                  <select
                    value={exitBlockedIndex}
                    onChange={(e) => setExitBlockedIndex(parseInt(e.target.value))}
                    className="flex-1 bg-space-bg border border-space-border rounded px-2 py-1 text-xs text-white focus:outline-none focus:border-space-accent"
                  >
                    {exitCells.map(([r, c], idx) => (
                      <option key={`${r},${c}`} value={idx}>
                        Exit at ({r}, {c})
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={() => setActiveScenario(activeScenario === 'exit-blocked' ? null : 'exit-blocked')}
                    className={`px-3 py-1.5 text-xs rounded transition-colors ${
                      activeScenario === 'exit-blocked'
                        ? 'bg-space-accent/30 border-2 border-space-accent text-space-accent'
                        : 'bg-space-bg text-gray-300 border border-space-border hover:border-space-orange'
                    }`}
                  >
                    {activeScenario === 'exit-blocked' ? 'Hide' : 'Run'}
                  </button>
                </div>
                
                {activeScenario === 'exit-blocked' && exitBlockedResult && (
                  <div className="space-y-1 text-xs">
                    {exitBlockedResult.issues.length > 0 ? (
                      exitBlockedResult.issues.map((issue, i) => (
                        <div key={i} className="p-2 bg-space-bg/50 border border-space-border/50 rounded" style={{ borderColor: getSeverityColor(issue.severity).border }}>
                          <div className="flex items-center gap-1">
                            <span>{getSeverityColor(issue.severity).icon}</span>
                            <span className="flex-1 text-gray-300 truncate">{issue.message}</span>
                          </div>
                        </div>
                      ))
                    ) : (
                      <p className="text-gray-500 text-center py-2">No issues with this exit blocked</p>
                    )}
                  </div>
                )}
              </div>

              {/* Fire */}
              <div className="p-3 bg-space-bg border border-space-border rounded">
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-lg">🔥</span>
                  <span className="font-medium text-space-orange">Fire in Zone</span>
                  <span className="text-xs text-gray-400">(Resilience: {fireResult?.resilienceScore ?? '—'})</span>
                </div>
                <div className="flex gap-2 mb-2">
                  <select
                    value={fireZone}
                    onChange={(e) => setFireZone(e.target.value as ZoneType)}
                    className="flex-1 bg-space-bg border border-space-border rounded px-2 py-1 text-xs text-white focus:outline-none focus:border-space-accent"
                  >
                    {ZONE_TYPES.filter(z => z !== 'exit' && z !== 'storage').map(z => (
                      <option key={z} value={z}>{z.charAt(0).toUpperCase() + z.slice(1)}</option>
                    ))}
                  </select>
                  <button
                    onClick={() => setActiveScenario(activeScenario === 'fire' ? null : 'fire')}
                    className={`px-3 py-1.5 text-xs rounded transition-colors ${
                      activeScenario === 'fire'
                        ? 'bg-space-accent/30 border-2 border-space-accent text-space-accent'
                        : 'bg-space-bg text-gray-300 border border-space-border hover:border-space-orange'
                    }`}
                  >
                    {activeScenario === 'fire' ? 'Hide' : 'Run'}
                  </button>
                </div>

                {activeScenario === 'fire' && fireResult && (
                  <div className="space-y-1 text-xs">
                    {fireResult.issues.length > 0 ? (
                      fireResult.issues.map((issue, i) => (
                        <div key={i} className="p-2 bg-space-bg/50 border border-space-border/50 rounded" style={{ borderColor: getSeverityColor(issue.severity).border }}>
                          <div className="flex items-center gap-1">
                            <span>{getSeverityColor(issue.severity).icon}</span>
                            <span className="flex-1 text-gray-300 truncate">{issue.message}</span>
                          </div>
                        </div>
                      ))
                    ) : (
                      <p className="text-gray-500 text-center py-2">No issues with fire in this zone</p>
                    )}
                  </div>
                )}
              </div>
            </div>
          </section>
        </div>
      </aside>

      {/* Rules Editor Drawer */}
      {rulesEditorOpen && <RulesEditorDrawer />}

      {/* Rule Sources Modal */}
      <RuleSourcesModalContent isOpen={sourcesModalOpen} onClose={() => setSourcesModalOpen(false)} />
    </>
  );
}

function getMissionProfileLabel(missionDays: number): string {
  if (missionDays < 30) return 'Short';
  if (missionDays <= 180) return 'Medium';
  return 'Long';
}

interface ScoreBarProps {
  label: string;
  score: number;
  weight: number;
}

function ScoreBar({ label, score, weight }: ScoreBarProps) {
  const color = getScoreColor(score);
  return (
    <div className="flex flex-col items-center gap-1 p-2 bg-space-bg border border-space-border rounded">
      <span className="text-[10px] font-medium text-space-orange uppercase tracking-wider">{label}</span>
      <div className="w-full h-2 bg-space-border rounded overflow-hidden">
        <div
          className="h-full rounded transition-all duration-300"
          style={{ width: `${score}%`, backgroundColor: color.bg }}
        />
      </div>
      <span className="text-xs font-mono" style={{ color: color.text }}>{score}</span>
      <span className="text-[10px] text-gray-500">{weight}%</span>
    </div>
  );
}

interface IssueRowProps {
  issue: import('../rules').Issue;
  suggestions: import('../score').Suggestion[];
}

function IssueRow({ issue, suggestions }: IssueRowProps) {
  const suggestion = suggestions.find(s => s.issueId === issue.id);
  const severityColor = getSeverityColor(issue.severity);
  const isScenario = issue.category === 'scenario';
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="p-3 bg-space-bg border border-space-border rounded" style={{ borderColor: severityColor.border }}>
      <div className="flex items-start gap-2">
        <span style={{ color: severityColor.text }}>{severityColor.icon}</span>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 text-xs mb-1">
            <span className="font-medium capitalize" style={{ color: severityColor.text }}>{issue.severity}</span>
            <span className="text-gray-500">{issue.category}</span>
            {isScenario && <span className="px-1.5 py-0.5 bg-space-orange/20 text-space-orange rounded text-[10px]">SCENARIO</span>}
            {issue.touchingCount && <span className="text-gray-400">({issue.touchingCount} cells)</span>}
          </div>
          <p className="text-sm text-gray-300 truncate">{issue.message}</p>
          {suggestion && (
            <p className="text-xs text-space-accent mt-1">💡 {suggestion.text}</p>
          )}
          {(issue.rule || issue.basis) && (
            <div className="mt-2">
              <button
                onClick={() => setExpanded(!expanded)}
                className="flex items-center gap-1 text-xs text-space-accent hover:underline transition-colors"
                aria-expanded={expanded}
              >
                <span className="transition-transform duration-200" style={{ transform: expanded ? 'rotate(180deg)' : 'rotate(0deg)' }}>▶</span>
                <span>Why this rule</span>
              </button>
              {expanded && (
                <div className="mt-1 ml-5 p-2 bg-space-bg/50 border-l-2 border-space-accent/50 rounded text-xs text-gray-300 space-y-1">
                  {issue.rule && <div><span className="font-medium">Rule:</span> {issue.rule}</div>}
                  {issue.basis && <div><span className="font-medium">Basis:</span> {issue.basis}</div>}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

interface ImprovementSuggestionCardProps {
  suggestion: Suggestion;
  isHovered: boolean;
  onHoverEnter: () => void;
  onHoverLeave: () => void;
  onApply: () => void;
  onUndo: () => void;
  isApplied: boolean;
}

function ImprovementSuggestionCard({ suggestion, isHovered, onHoverEnter, onHoverLeave, onApply, onUndo, isApplied }: ImprovementSuggestionCardProps) {
  return (
    <div
      className={`p-3 border rounded transition-all duration-200 ${
        isHovered
          ? 'bg-space-bg/50 border-space-accent/50 border-space-accent'
          : 'bg-space-bg border-space-border'
      }`}
      onMouseEnter={onHoverEnter}
      onMouseLeave={onHoverLeave}
    >
      <div className="flex items-start gap-2 mb-2">
        <span className="text-space-orange">🔧</span>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1 text-sm font-medium text-space-text">
            {suggestion.title}
          </div>
          <p className="text-xs text-gray-400 mt-1">{suggestion.reason}</p>
        </div>
        <div className="text-xs font-mono text-space-accent">
          +{suggestion.projectedScore}
        </div>
      </div>
      <div className="flex items-center justify-between mt-2">
        <div className="flex items-center gap-2">
          {isApplied ? (
            <button
              onClick={onUndo}
              className="px-2 py-1 text-xs text-space-orange border border-space-orange rounded hover:bg-space-orange/20 transition-colors"
            >
              Undo
            </button>
          ) : (
            <button
              onClick={onApply}
              className="px-2 py-1 text-xs text-space-accent border border-space-accent rounded hover:bg-space-accent/20 transition-colors"
            >
              Apply
            </button>
          )}
        </div>
      </div>
    </div>
  );
}