export interface DemoStep {
  id: number;
  title: string;
  description: string;
  action?: 'load-preset' | 'show-issues' | 'expand-issue' | 'apply-suggestion' | 'show-overlay' | 'complete';
  target?: string;
}

export const DEMO_STEPS = [
  {
    id: 1,
    title: 'Welcome to Mission Control',
    description: 'Welcome to the Habitat Layout Creator. This demo will guide you through analyzing a habitat layout, identifying issues, and applying suggestions to improve your score.',
    action: 'load-preset',
    target: 'preset-hope-flawed',
  },
  {
    id: 2,
    title: 'Load the Demo Layout',
    description: 'Loading the HOPE Analog (Needs Work) preset - a layout with deliberate flaws we will fix together.',
    action: 'load-preset',
    target: 'preset-hope-flawed',
  },
  {
    id: 3,
    title: 'Identify Issues',
    description: 'The Results panel shows issues with this layout. Critical issues (red) must be fixed. Let\'s examine them.',
    action: 'show-issues',
    target: '',
  },
  {
    id: 4,
    title: 'Understand the Issues',
    description: 'Click "Why this rule" on any issue to see the reasoning. Issues include missing exits, noise conflicts, and undersized zones.',
    action: 'expand-issue',
    target: '',
  },
  {
    id: 5,
    title: 'Apply a Suggestion',
    description: 'Each issue has a suggestion. Click "Apply" on the first suggestion to automatically fix it and watch your score improve.',
    action: 'apply-suggestion',
    target: 'first',
  },
  {
    id: 6,
    title: 'Score Improvement',
    description: 'Watch the overall score increase! The animated gauge shows your progress. Resilience score appears when scenarios are run.',
    action: 'show-overlay',
    target: 'score',
  },
  {
    id: 7,
    title: 'Explore Overlays',
    description: 'Toggle the overlay buttons (Noise 🔊, Egress 🚪, Zone Area 📊) to see heatmaps of noise levels, egress distances, and zone adequacy.',
    action: 'show-overlay',
    target: 'overlays',
  },
  {
    id: 8,
    title: 'Run Emergency Scenarios',
    description: 'Try the Emergency Scenarios: "Exit Blocked" removes an exit, "Fire" blocks a zone. See how resilience changes.',
    action: 'show-overlay',
    target: 'scenarios',
  },
  {
    id: 9,
    title: 'Mission Complete',
    description: 'You\'ve improved the layout! The score increased, issues are resolved, and the habitat is mission-ready. Click "Replay Tour" anytime from the Help menu.',
    action: 'complete',
    target: '',
  },
] as const;