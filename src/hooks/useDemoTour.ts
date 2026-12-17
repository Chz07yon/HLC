import { useState, useCallback } from 'react';
import { DEMO_STEPS } from '../types/demo';

interface DemoLayout {
  name: string;
  settings: {
    crewSize: number;
    missionDays: number;
    shape: string;
  };
}

export function useDemoTour() {
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const [demoLayout, setDemoLayout] = useState<DemoLayout | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  const currentStepData = DEMO_STEPS[currentStep];

  return {
    isDemoMode,
    currentStep,
    totalSteps: 9,
    currentStepData,
    isPlaying,
    demoLayout,
    setDemoLayout,
    startDemo: useCallback(() => {
      setIsDemoMode(true);
      setCurrentStep(0);
      setIsPlaying(true);
    }, []),
    endDemo: useCallback(() => {
      setIsDemoMode(false);
      setCurrentStep(0);
      setIsPlaying(false);
      setDemoLayout(null);
    }, []),
    nextStep: useCallback(() => setCurrentStep(prev => Math.min(prev + 1, 8)), []),
    prevStep: useCallback(() => setCurrentStep(prev => Math.max(prev - 1, 0)), []),
    skipDemo: useCallback(() => {
      setIsDemoMode(false);
      setCurrentStep(0);
      setIsPlaying(false);
    }, []),
    replayTour: useCallback(() => {
      setCurrentStep(0);
      setIsPlaying(true);
    }, []),
    setCurrentStep,
  };
}