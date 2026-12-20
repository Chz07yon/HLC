import { Sidebar } from './components/Sidebar';
import { Grid } from './components/Grid';
import { ResultsPanel } from './components/ResultsPanel';
import { Header } from './components/Header';
import { DemoTour } from './components/DemoTour';
import { Toast } from './components/Toast';
import { useLayoutStore } from './store/useLayoutStore';
import { decodeHashToLayout } from './hooks/useShareLink';
import { useEffect, useState } from 'react';

export default function App() {
  const {
    loadLayout,
    setSettings,
  } = useLayoutStore();
  const [hashProcessed, setHashProcessed] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // On mount, check for a layout hash and load it if valid
  useEffect(() => {
    if (hashProcessed) return;
    const hash = window.location.hash.slice(1);
    if (!hash) {
      setHashProcessed(true);
      return;
    }
    const layout = decodeHashToLayout(hash);
    if (layout) {
      loadLayout(layout);
      setSettings(layout.settings);
    } else {
      setToastMessage('Invalid or unsupported layout link. Opening a new layout.');
    }
    setHashProcessed(true);
  }, [hashProcessed, loadLayout, setSettings]);

  return (
    <div className="min-h-screen bg-space-bg flex flex-col">
      <Header />
      <div className="flex-1 flex flex-row overflow-hidden">
        <Sidebar />
        <Grid />
        <ResultsPanel />
      </div>
      <DemoTour />
      {toastMessage && <Toast message={toastMessage} />}
    </div>
  );
}