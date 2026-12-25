import { useDemoTour } from '../hooks/useDemoTour';

export function DemoTour() {
  const {
    isDemoMode,
    currentStep,
    totalSteps,
    currentStepData,
    isPlaying,
    demoLayout,
    endDemo,
    nextStep,
    prevStep,
    skipDemo,
    replayTour,
    setCurrentStep,
  } = useDemoTour();

  if (!isDemoMode && !isPlaying) return null;

  const progress = ((currentStep + 1) / 9) * 100;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/60 animate-fade-in"
        onClick={skipDemo}
        aria-hidden="true"
      />

      {/* Tour Panel */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 w-full max-w-md animate-slide-in-bottom">
        <div className="bg-space-card border border-space-border rounded-xl shadow-glow-accent overflow-hidden">
          {/* Progress Bar */}
          <div className="h-1 bg-space-border">
            <div
              className="h-full bg-gradient-to-r from-space-accent to-cyan-500 transition-all duration-500"
              style={{ width: `${progress}%` }}
            />
          </div>

          <div className="p-6">
            {/* Header */}
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <span className="text-xl">🚀</span>
                <span className="text-lg font-semibold text-space-orange">Mission Control Tour</span>
              </div>
              <div className="flex items-center gap-2 text-xs text-gray-400">
                <span>Step {currentStep + 1} of {totalSteps}</span>
                <button
                  onClick={skipDemo}
                  className="text-gray-400 hover:text-white transition-colors"
                  aria-label="Skip tour"
                >
                  Skip
                </button>
              </div>
            </div>

            {/* Step Content */}
            <div className="space-y-4 animate-fade-in">
              <h3 className="text-lg font-semibold text-space-orange">{currentStepData.title}</h3>
              <p className="text-gray-300 leading-relaxed">{currentStepData.description}</p>

              {/* Demo Layout Preview (when layout loaded) */}
              {demoLayout && (
                <div className="p-3 bg-space-bg border border-space-border rounded-lg">
                  <p className="text-xs text-gray-400 mb-2">Demo Layout Preview</p>
                  <div className="text-xs text-gray-300 font-mono">
                    {demoLayout.name} • {demoLayout.settings.crewSize} crew • {demoLayout.settings.missionDays}d • {demoLayout.settings.shape}
                  </div>
                </div>
              )}
            </div>

            {/* Navigation */}
            <div className="flex items-center justify-between pt-4 border-t border-space-border">
              <button
                onClick={prevStep}
                disabled={currentStep === 0}
                className="px-4 py-2 text-sm font-medium text-gray-400 hover:text-white hover:bg-space-bg/50 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                ← Back
              </button>

              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1">
                  {Array.from({ length: totalSteps }, (_, i) => (
                    <button
                      key={i}
                      onClick={() => setCurrentStep(i)}
                      className={`w-2 h-2 rounded-full transition-all ${
                        i === currentStep
                          ? 'bg-space-accent w-6'
                          : 'bg-gray-600 hover:bg-gray-500'
                      }`}
                      aria-label={`Go to step ${i + 1}`}
                    />
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2">
                {currentStep < 8 ? (
                  <button
                    onClick={nextStep}
                    className="px-4 py-2 text-sm font-medium text-space-accent bg-space-accent/20 border border-space-accent rounded-lg hover:bg-space-accent/30 transition-colors"
                  >
                    Next →
                  </button>
                ) : (
                  <button
                    onClick={endDemo}
                    className="px-4 py-2 text-sm font-medium text-space-accent bg-space-accent/20 border border-space-accent rounded-lg hover:bg-space-accent/30 transition-colors"
                  >
                    Complete
                  </button>
                )}
              </div>
            </div>

            {/* Replay Button (when demo complete) */}
            {currentStep === 8 && (
              <button
                onClick={replayTour}
                className="w-full mt-4 px-4 py-2 text-sm font-medium text-space-accent bg-space-accent/20 border border-space-accent rounded-lg hover:bg-space-accent/30 transition-colors"
              >
                🔄 Replay Tour
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Action Tooltip */}
      {currentStepData.action && currentStepData.action !== 'complete' && (
        <div className="fixed bottom-8 left-1/2 -translate-x-1/2 z-50 animate-slide-in-bottom pointer-events-none">
          <div className="bg-space-card border border-space-accent/50 rounded-lg px-4 py-3 shadow-glow-accent text-center text-sm text-space-accent">
            💡 {getActionHint(currentStepData.action)}
          </div>
        </div>
      )}
    </div>
  );
}

function getActionHint(action: string): string {
  switch (action) {
    case 'load-preset':
      return `Click "Load Demo" in the preset dropdown or click the HOPE Analog (Needs Work) preset card`;
    case 'show-issues':
      return 'Look at the Results panel on the right - issues will appear there';
    case 'expand-issue':
      return 'Click "Why this rule" on any red issue card to see the reasoning';
    case 'apply-suggestion':
      return 'Click the "Apply" button on the first suggestion card in Results';
    case 'show-overlay':
      return 'Click the overlay buttons (🔊 Noise, 🚪 Egress, 📊 Zone Area) in the canvas toolbar';
    case 'complete':
      return 'Tour complete! Click "Replay Tour" to restart.';
    default:
      return '';
  }
}