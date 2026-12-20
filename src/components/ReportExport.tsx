import { useLayoutStore } from '../store/useLayoutStore';
import { CEILING_HEIGHT, ZONE_COLORS, ZONE_ICONS } from '../constants';
import { calculateStats } from '../utils/gridUtils';
import { analyze } from '../rules';
import { computeScore, generateSuggestions, getScoreColor, getSeverityColor } from '../score';
import type { Issue } from '../types';
import { useState, useEffect, useRef } from 'react';

const ISRO_DISCLAIMER =
  'Configurable assumptions; not affiliated with or endorsed by ISRO';

export function ReportExport({ onClose }: { onClose: () => void }) {
  const {
    currentLayout,
  } = useLayoutStore();
  const [isPrinting, setIsPrinting] = useState(false);
  const gridRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (isPrinting) {
      window.print();
      setIsPrinting(false);
    }
  }, [isPrinting]);

  if (!currentLayout) return null;

  const { settings: layoutSettings, grid } = currentLayout;
  const { totalCells, zoneCounts, floorArea, volume } = calculateStats(grid, CEILING_HEIGHT);
  const volumePerPerson = layoutSettings.crewSize > 0 ? volume / layoutSettings.crewSize : 0;

  const issues = analyze(currentLayout);
  const scoreResult = computeScore(issues);
  const suggestions = generateSuggestions(issues, currentLayout);

  const downloadGridPng = () => {
    const gridEl = gridRef.current;
    if (!gridEl || !canvasRef.current) return;

    const canvas = canvasRef.current;
    const rect = gridEl.getBoundingClientRect();
    canvas.width = rect.width * 2;
    canvas.height = rect.height * 2;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.scale(2, 2);
    ctx.fillStyle = '#05050a';
    ctx.fillRect(0, 0, rect.width, rect.height);

    const cellSize = 30;
    const gap = 1;
    const rows = grid.length;
    const cols = grid[0]?.length ?? 0;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cell = grid[r][c];
        const isVoid = cell === 'void';
        const isSelected = cell !== null && cell !== 'void';

        ctx.fillStyle = isVoid ? '#0a0a0f' : (isSelected ? (ZONE_COLORS[cell as string] + '80') : '#1e1e2e');
        ctx.strokeStyle = '#333344';
        ctx.lineWidth = 1;

        const x = c * (cellSize + gap);
        const y = r * (cellSize + gap);
        ctx.fillRect(x, y, cellSize, cellSize);
        ctx.strokeRect(x, y, cellSize, cellSize);

        if (isSelected) {
          ctx.fillStyle = '#ffffff';
          ctx.font = '10px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(ZONE_ICONS[cell as string] || '', x + cellSize / 2, y + cellSize / 2 + 2);
        }
      }
    }

    const link = document.createElement('a');
    link.download = `habitat-layout-grid-${currentLayout.name.replace(/\s+/g, '-')}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col"
      id="report-export"
      data-printable="true"
    >
      {/* Report header (hidden in print) */}
      {!isPrinting && (
        <div className="bg-space-card border-b border-space-border flex items-center justify-between px-4 py-3 sticky top-0 z-10">
          <h2 className="text-lg font-semibold text-space-orange flex items-center gap-2">
            <span className="text-xl">📋</span> Habitat Layout Report
          </h2>
          <div className="flex items-center gap-2">
            <button
              onClick={downloadGridPng}
              className="px-3 py-1.5 text-xs bg-space-bg border border-space-border rounded text-gray-300 hover:text-white hover:border-space-orange transition-colors"
            >
              📷 Download Grid PNG
            </button>
            <button
              onClick={() => setIsPrinting(true)}
              className="px-3 py-1.5 text-xs bg-space-accent/20 border border-space-accent rounded text-space-accent hover:bg-space-accent/30 transition-colors"
              title="Print to PDF"
            >
              🖨️ Print / Save PDF
            </button>
            <button
              onClick={onClose}
              className="px-3 py-1.5 text-xs bg-space-bg border border-space-border rounded text-gray-400 hover:text-white hover:border-space-orange transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* Printable report content */}
      <div className="flex-1 overflow-y-auto p-6 bg-space-bg print:bg-white print:text-black print:-m-6 print:p-0">
        {/* Report header (print) */}
        <header className="mb-8 print:mb-6 border-b border-space-border pb-4">
          <div className="flex items-start justify-between">
            <div>
              <h1 className="text-2xl font-bold text-space-orange print:text-black">Habitat Layout Report</h1>
              <p className="text-sm text-gray-500 print:text-gray-600 mt-1">
                Generated {new Date().toLocaleDateString()}
              </p>
            </div>
            <div className="text-right">
              <div className="text-xs font-mono text-space-accent print:text-black">{currentLayout.name}</div>
              <div className="text-xs text-gray-500 print:text-gray-600">v{layoutSettings.crewSize} crew • {layoutSettings.missionDays} days</div>
            </div>
          </div>
        </header>

        {/* Grid image */}
        <section className="mb-8 print:mb-6">
          <h3 className="text-sm font-semibold text-space-orange uppercase tracking-wider mb-3 print:text-black">
            Habitat Grid
          </h3>
          <div
            ref={gridRef}
            className="bg-space-bg border border-space-border rounded p-2 print:bg-white print:border-black"
            style={{
              display: 'grid',
              gridTemplateColumns: `repeat(${grid[0]?.length ?? 0}, 30px)`,
              gridTemplateRows: `repeat(${grid.length}, 30px)`,
              gap: '1px',
              width: '100%',
              maxWidth: '600px',
            }}
          >
            {grid.map((row, r) =>
              row.map((cell, c) => {
                const isVoid = cell === 'void';
                const isSelected = cell !== null && cell !== 'void';
                return (
                  <div
                    key={`${r}-${c}`}
                    className="aspect-square flex items-center justify-center text-[10px]"
                    style={{
                      backgroundColor: isVoid
                        ? '#0a0a0f'
                        : isSelected
                          ? ZONE_COLORS[cell as string]
                          : '#1e1e2e',
                      border: '1px solid #333344',
                      color: isSelected ? '#ffffff' : '#666666',
                    }}
                  >
                    {isSelected && <span>{ZONE_ICONS[cell as string] || ''}</span>}
                  </div>
                );
              })
            )}
          </div>
          <p className="text-xs text-gray-500 print:text-gray-600 mt-2">
            {totalCells} usable cells • {Object.keys(zoneCounts).length} zone types
          </p>
        </section>

        {/* Mission settings */}
        <section className="mb-8 print:mb-6">
          <h3 className="text-sm font-semibold text-space-orange uppercase tracking-wider mb-3 print:text-black">
            Mission Settings
          </h3>
          <div className="grid grid-cols-2 gap-4 print:grid-cols-2">
            <div className="p-3 bg-space-bg border border-space-border rounded print:bg-white print:border-black">
              <div className="text-xs text-gray-500 print:text-gray-600 uppercase tracking-wider">Crew Size</div>
              <div className="text-sm font-mono text-space-text print:text-black">{layoutSettings.crewSize}</div>
            </div>
            <div className="p-3 bg-space-bg border border-space-border rounded print:bg-white print:border-black">
              <div className="text-xs text-gray-500 print:text-gray-600 uppercase tracking-wider">Mission Duration</div>
              <div className="text-sm font-mono text-space-text print:text-black">
                {layoutSettings.missionDays} days
              </div>
            </div>
            <div className="p-3 bg-space-bg border border-space-border rounded print:bg-white print:border-black">
              <div className="text-xs text-gray-500 print:text-gray-600 uppercase tracking-wider">Shape</div>
              <div className="text-sm font-mono text-space-text print:text-black capitalize">
                {layoutSettings.shape}
              </div>
            </div>
            <div className="p-3 bg-space-bg border border-space-border rounded print:bg-white print:border-black">
              <div className="text-xs text-gray-500 print:text-gray-600 uppercase tracking-wider">Dimensions</div>
              <div className="text-sm font-mono text-space-text print:text-black">
                {layoutSettings.width} × {layoutSettings.height} m
              </div>
            </div>
            <div className="p-3 bg-space-bg border border-space-border rounded print:bg-white print:border-black">
              <div className="text-xs text-gray-500 print:text-gray-600 uppercase tracking-wider">Usable Cells</div>
              <div className="text-sm font-mono text-space-text print:text-black">{totalCells}</div>
            </div>
            <div className="p-3 bg-space-bg border border-space-border rounded print:bg-white print:border-black">
              <div className="text-xs text-gray-500 print:text-gray-600 uppercase tracking-wider">Floor Area</div>
              <div className="text-sm font-mono text-space-text print:text-black">{floorArea.toLocaleString()} m²</div>
            </div>
            <div className="p-3 bg-space-bg border border-space-border rounded print:bg-white print:border-black">
              <div className="text-xs text-gray-500 print:text-gray-600 uppercase tracking-wider">Volume</div>
              <div className="text-sm font-mono text-space-text print:text-black">{volume.toLocaleString()} m³</div>
            </div>
            <div className="p-3 bg-space-bg border border-space-border rounded print:bg-white print:border-black">
              <div className="text-xs text-gray-500 print:text-gray-600 uppercase tracking-wider">Vol / Person</div>
              <div className="text-sm font-mono text-space-text print:text-black">{volumePerPerson.toFixed(1)} m³</div>
            </div>
          </div>
        </section>

        {/* Score breakdown */}
        <section className="mb-8 print:mb-6">
          <h3 className="text-sm font-semibold text-space-orange uppercase tracking-wider mb-3 print:text-black">
            Overall Score: {scoreResult.total}
          </h3>
          <div className="grid grid-cols-4 gap-3 print:grid-cols-4">
            {[
              { label: 'Volume', score: scoreResult.breakdown.volume, weight: 25 },
              { label: 'Noise', score: scoreResult.breakdown.noise, weight: 25 },
              { label: 'Egress', score: scoreResult.breakdown.exits, weight: 30 },
              { label: 'Completeness', score: scoreResult.breakdown.completeness, weight: 20 },
            ].map((item) => {
              const color = getScoreColor(item.score);
              return (
                <div
                  key={item.label}
                  className="p-3 bg-space-bg border border-space-border rounded text-center print:bg-white print:border-black"
                >
                  <div className="text-[10px] font-semibold text-space-orange uppercase tracking-wider print:text-black mb-1">
                    {item.label}
                  </div>
                  <div className="text-lg font-bold" style={{ color: color.bg }}>{item.score}</div>
                  <div className="text-[10px] text-gray-500 print:text-gray-600">{item.weight}%</div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Issues */}
        <section className="mb-8 print:mb-6">
          <h3 className="text-sm font-semibold text-space-orange uppercase tracking-wider mb-3 print:text-black">
            Issues ({issues.length})
          </h3>
          {issues.length === 0 ? (
            <p className="text-sm text-gray-500 print:text-gray-600 text-center py-4">
              No issues - layout is compliant!
            </p>
          ) : (
            <div className="space-y-2">
              {issues.map((issue: Issue) => {
                const severityColor = getSeverityColor(issue.severity);
                const suggestion = suggestions.find((s) => s.issueId === issue.id);
                return (
                  <div
                    key={issue.id}
                    className="p-3 bg-space-bg border border-space-border rounded print:bg-white print:border-black"
                    style={{ borderColor: severityColor.border }}
                  >
                    <div className="flex items-start gap-2 mb-1">
                      <span style={{ color: severityColor.text }}>{severityColor.icon}</span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1 text-[10px] mb-0.5">
                          <span className="font-semibold" style={{ color: severityColor.text }}>{issue.severity}</span>
                          <span className="text-gray-500 print:text-gray-600">{issue.category}</span>
                          {issue.severity === 'critical' && <span className="text-[10px] bg-red-500/20 text-red-500 rounded px-1">CRITICAL</span>}
                        </div>
                        <p className="text-sm text-gray-300 print:text-black truncate">{issue.message}</p>
                        {suggestion && (
                          <p className="text-[10px] text-space-accent print:text-black mt-1">💡 {suggestion.text}</p>
                        )}
                        {(issue.rule ?? issue.basis) && (
                          <div className="mt-2 p-2 bg-space-bg/50 border-l-2 border-space-accent/50 rounded text-[10px] text-gray-300 print:text-gray-600 space-y-1 print:bg-gray-50 print:border-gray-300">
                            {issue.rule && <div><span className="font-medium">Rule:</span> {issue.rule}</div>}
                            {issue.basis && <div><span className="font-medium">Why:</span> {issue.basis}</div>}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Rule assumptions */}
        <section className="mb-8 print:mb-6">
          <h3 className="text-sm font-semibold text-space-orange uppercase tracking-wider mb-3 print:text-black">
            Rule Assumptions in Use
          </h3>
          <div className="space-y-3 text-xs text-gray-600 print:text-gray-600">
            <p className="mb-2">
              <span className="font-semibold">Mission profile:</span>{' '}
              {layoutSettings.missionDays < 30 ? 'Short (<30 days)' : layoutSettings.missionDays <= 180 ? 'Medium (30-180 days)' : 'Long (>180 days)'}
            </p>
            <p className="mb-2">
              <span className="font-semibold">Min volume per person:</span> {layoutSettings.missionDays < 30 ? '10' : layoutSettings.missionDays <= 180 ? '15' : '20'} m³
            </p>
            <p className="mb-2">
              <span className="font-semibold">Noise threshold:</span> 1.5 (effective noise × sensitivity)
            </p>
            <p className="mb-2">
              <span className="font-semibold">Noise radius:</span> 3 cells (Chebyshev distance)
            </p>
            <p className="mb-2">
              <span className="font-semibold">Max egress path:</span>{' '}
              {layoutSettings.crewSize <= 3
                ? layoutSettings.missionDays < 30 ? '15' : layoutSettings.missionDays <= 180 ? '12' : '10'
                : layoutSettings.missionDays < 30 ? '10' : layoutSettings.missionDays <= 180 ? '8' : '6'
              } m
            </p>
            <p className="mb-2">
              <span className="font-semibold">Required zones:</span> Sleep, Food, Hygiene, Medical, Work
            </p>
            <p className="mb-2">
              <span className="font-semibold">Exercise required after:</span> 30 days
            </p>
            <p className="mb-2">
              <span className="font-semibold">ECLSS required after:</span> 30 days
            </p>
          </div>
          <p className="text-[10px] text-space-orange italic">
            All thresholds are configurable assumptions. Adjust in the Rules Editor (⚙️).
          </p>
        </section>

        {/* Rule sources */}
        <section className="mb-8 print:mb-6">
          <h3 className="text-sm font-semibold text-space-orange uppercase tracking-wider mb-3 print:text-black">
            Rule Sources
          </h3>
          <div className="space-y-2 text-xs text-gray-600 print:text-gray-600">
            <p>Rule thresholds are derived from publicly available references:</p>
            <ul className="list-disc list-inside space-y-1">
              <li>NASA STD-3001 Vol 2: Space Flight Human-System Standard</li>
              <li>NASA STD-3000: Man-Systems Integration Standards</li>
              <li>ISO 24621: Space systems - Crewed spacecraft habitability</li>
              <li>ISO 23232: Space systems - Emergency egress and rescue</li>
              <li>NFPA 101: Life Safety Code</li>
              <li>ISRO-AIIMS: Space medicine research (behavioural health, musculoskeletal, life support)</li>
              <li>ISS heritage requirements</li>
            </ul>
          </div>
        </section>

        {/* ISRO disclaimer */}
        <section className="border-t border-space-border pt-6 print:border-black">
          <p className="text-[10px] font-semibold text-space-orange uppercase tracking-wider">
            ⚠️ {ISRO_DISCLAIMER}
          </p>
          <p className="text-[10px] text-gray-500 print:text-gray-600 mt-1">
            This tool is an independent educational design aid. All analyses and scores are for
            informational purposes only and must not be used for flight-critical decisions without
            independent verification by qualified space agency engineers.
          </p>
        </section>
      </div>
    </div>
  );
}