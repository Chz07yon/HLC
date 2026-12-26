import { Sidebar } from './components/Sidebar';
import { Grid } from './components/Grid';
import { ResultsPanel } from './components/ResultsPanel';
import { Header } from './components/Header';
import { DemoTour } from './components/DemoTour';
import { Toast } from './components/Toast';
import { ReportExport } from './components/ReportExport';
import { useLayoutStore } from './store/useLayoutStore';
import { decodeHashToLayout } from './hooks/useShareLink';
import { useEffect, useState } from 'react';

export default function App() {
  const {
    currentLayout,
    loadLayout,
    setSettings,
    theme,
  } = useLayoutStore();
  const [hashProcessed, setHashProcessed] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [showReport, setShowReport] = useState(false);

  // Apply theme attribute to document element
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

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

  // Close report modal on Escape (dispatched from Header)
  useEffect(() => {
    const onCloseModals = () => setShowReport(false);
    window.addEventListener('close-modals', onCloseModals);
    return () => window.removeEventListener('close-modals', onCloseModals);
  }, []);

  return (
    <div className="min-h-screen bg-space-bg flex flex-col">
      <Header onExportReport={() => setShowReport(true)} />
      <div className="flex-1 flex flex-row overflow-hidden">
        <Sidebar />
        <Grid />
        <ResultsPanel />
      </div>
      <DemoTour />
      {toastMessage && <Toast message={toastMessage} />}
      {showReport && currentLayout && (
        <ReportExport onClose={() => setShowReport(false)} />
      )}
    </div>
  );
}