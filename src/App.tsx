import { Sidebar } from './components/Sidebar';
import { Grid } from './components/Grid';
import { ResultsPanel } from './components/ResultsPanel';
import { Header } from './components/Header';
import { DemoTour } from './components/DemoTour';

export default function App() {
  return (
    <div className="min-h-screen bg-space-bg flex flex-col">
      <Header />
      <div className="flex-1 flex flex-row overflow-hidden">
        <Sidebar />
        <Grid />
        <ResultsPanel />
      </div>
      <DemoTour />
    </div>
  );
}