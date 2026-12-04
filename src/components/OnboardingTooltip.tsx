import { useEffect, useState } from 'react';
import { useLayoutStore } from '../store/useLayoutStore';

const ONBOARDING_KEY = 'habitat-onboarding-complete';

interface TooltipStep {
  target: string; // CSS selector
  title: string;
  content: string;
  position: 'top' | 'bottom' | 'left' | 'right';
}

const STEPS: TooltipStep[] = [
  {
    target: '[data-onboarding="sidebar"]',
    title: 'Habitat Settings',
    content: 'Configure crew size, mission length, habitat shape, and dimensions. Changing settings regenerates the grid while preserving your zones.',
    position: 'right',
  },
  {
    target: '[data-onboarding="palette"]',
    title: 'Zone Palette',
    content: 'Select a zone type (1-8 keys) then click & drag on the grid to paint. Press E for eraser. Right-click to clear cells.',
    position: 'right',
  },
  {
    target: '[data-onboarding="grid"]',
    title: 'Layout Grid',
    content: 'Each cell = 1m². Dark cells are void (outside habitat shape). Build your habitat by painting zones.',
    position: 'top',
  },
  {
    target: '[data-onboarding="results"]',
    title: 'Analysis Results',
    content: 'Real-time validation: volume per crew, adjacency conflicts, egress paths, and requirements. Score gauge shows overall rating.',
    position: 'left',
  },
];

export function OnboardingTooltip() {
  const [stepIndex, setStepIndex] = useState(0);
  const [isVisible, setIsVisible] = useState(false);
  const { currentLayout } = useLayoutStore();

  useEffect(() => {
    const completed = localStorage.getItem(ONBOARDING_KEY);
    if (!completed && currentLayout) {
      // Small delay to ensure DOM is ready
      setTimeout(() => setIsVisible(true), 500);
    }
  }, [currentLayout]);

  if (!isVisible) return null;

  const step = STEPS[stepIndex];
  const targetEl = step.target ? document.querySelector(step.target) : null;
  const rect = targetEl?.getBoundingClientRect();

  const handleNext = () => {
    if (stepIndex < STEPS.length - 1) {
      setStepIndex(stepIndex + 1);
    } else {
      completeOnboarding();
    }
  };

  const handleSkip = () => completeOnboarding();

  const completeOnboarding = () => {
    localStorage.setItem(ONBOARDING_KEY, 'true');
    setIsVisible(false);
    setStepIndex(0);
  };

  // Position tooltip near target
  const tooltipStyle: React.CSSProperties = rect ? {
    position: 'fixed',
    left: step.position === 'right' ? rect.right + 16 : step.position === 'left' ? rect.left - 320 : rect.left + rect.width / 2 - 160,
    top: step.position === 'top' ? rect.top - 220 : step.position === 'bottom' ? rect.bottom + 16 : rect.top + rect.height / 2 - 100,
    zIndex: 1000,
    maxWidth: 300,
  } : { display: 'none' };

  return (
    <>
      {/* Overlay */}
      <div
        className="fixed inset-0 bg-black/50 z-40"
        onClick={handleSkip}
        aria-hidden="true"
      />
      {/* Highlight target */}
      {rect && (
        <div
          className="fixed z-50 pointer-events-none"
          style={{
            left: rect.left - 4,
            top: rect.top - 4,
            width: rect.width + 8,
            height: rect.height + 8,
            border: '2px solid #ff8800',
            borderRadius: 6,
            boxShadow: '0 0 0 9999px rgba(0,0,0,0.5)',
          }}
        />
      )}
      {/* Tooltip */}
      <div style={tooltipStyle} className="z-50">
        <div className="bg-space-card border border-space-border rounded-lg p-4 shadow-xl max-w-xs">
          <div className="flex items-center justify-between mb-2">
            <h4 className="font-semibold text-space-orange">{step.title}</h4>
            <span className="text-xs text-gray-500">{stepIndex + 1} / {STEPS.length}</span>
          </div>
          <p className="text-sm text-gray-300 mb-4">{step.content}</p>
          <div className="flex gap-2 justify-end">
            <button
              onClick={handleSkip}
              className="px-3 py-1.5 text-sm bg-space-bg border border-space-border rounded text-gray-400 hover:text-white hover:border-space-orange"
            >
              Skip
            </button>
            <button
              onClick={handleNext}
              className="px-3 py-1.5 text-sm bg-space-accent/20 border border-space-accent rounded text-space-accent hover:bg-space-accent/30"
            >
              {stepIndex < STEPS.length - 1 ? 'Next' : 'Got it!'}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}