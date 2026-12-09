import { Sidebar } from './components/Sidebar';
import { Grid } from './components/Grid';
import { ResultsPanel } from './components/ResultsPanel';
import { useLayoutStore } from './store/useLayoutStore';

function Header() {
  const { currentLayout, newLayout } = useLayoutStore();

  return (
    <header className="h-16 bg-space-card border-b border-space-border flex items-center justify-between px-6">
      <div className="flex items-center gap-4">
        <h1 className="text-xl font-bold text-space-orange flex items-center gap-2">
          <span className="text-2xl">🏠</span>
          Habitat Layout Creator
        </h1>
        <span className="px-3 py-1 bg-space-bg border border-space-border rounded text-xs text-gray-400">
          v0.2.0
        </span>
      </div>
      <div className="flex items-center gap-3">
        {currentLayout && (
          <span className="text-sm text-gray-400 hidden sm:inline">
            {currentLayout.name} • {currentLayout.settings.shape} • {currentLayout.settings.crewSize} crew
          </span>
        )}
        <button
          onClick={newLayout}
          className="px-4 py-2 bg-space-accent/20 border border-space-accent rounded text-space-accent hover:bg-space-accent/30 transition-colors text-sm font-medium"
        >
          New Layout
        </button>
      </div>
    </header>
  );
}

export default function App() {
  return (
    <div className="min-h-screen bg-space-bg flex flex-col">
      <Header />
      <div className="flex-1 flex flex-row overflow-hidden">
        <Sidebar />
        <Grid />
        <ResultsPanel />
      </div>
    </div>
  );
}