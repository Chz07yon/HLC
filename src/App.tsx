import { Sidebar } from './components/Sidebar';
import { Grid } from './components/Grid';
import { ResultsPanel } from './components/ResultsPanel';
import { Header } from './components/Header';
import { useState } from 'react';

export default function App() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  return (
    <div className="min-h-screen bg-space-bg flex flex-col">
      <Header
        sidebarOpen={sidebarOpen}
        onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
        onToggleShortcuts={() => setShortcutsOpen(!shortcutsOpen)}
      />
      <div className="flex-1 flex flex-row overflow-hidden">
        {sidebarOpen && <Sidebar />}
        <Grid />
        <ResultsPanel />
      </div>
    </div>
  );
}