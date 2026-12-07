import { Sidebar } from './components/Sidebar';
import { Grid } from './components/Grid';
import { ResultsPanel } from './components/ResultsPanel';
import { CompareModal } from './components/CompareModal';
import { ShortcutsHelp } from './components/ShortcutsHelp';
import { OnboardingTooltip } from './components/OnboardingTooltip';
import { Header } from './components/Header';
import { useLayoutStore } from './store/useLayoutStore';
import { useEffect } from 'react';

export default function App() {
  const { loadPresets } = useLayoutStore();

  // Load presets on first mount
  useEffect(() => {
    loadPresets();
  }, [loadPresets]);

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <Header
        onOpenCompare={() => {}}
        onToggleShortcuts={() => {}}
        sidebarOpen={false}
        onToggleSidebar={() => {}}
      />
      <div className="flex-1 flex flex-row overflow-hidden relative">
        {/* Mobile sidebar overlay */}
        <Sidebar isOpen={false} onClose={() => {}} />
        {/* Mobile overlay backdrop */}
        <div className="flex-1 flex flex-row overflow-hidden lg:ml-0">
          <Grid />
          <ResultsPanel />
        </div>
      </div>
      <CompareModal isOpen={false} onClose={() => {}} />
      <ShortcutsHelp isOpen={false} onClose={() => {}} />
      <OnboardingTooltip />
    </div>
  );
}