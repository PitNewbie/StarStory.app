import { useEffect, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { Web1App } from './components/web1/Web1App.tsx';
import { AuthProvider } from './context/AuthContext.tsx';
import { loadSettings, saveSettings } from './lib/storage.ts';
import type { ReaderSettings } from './types.ts';

export default function App() {
  const [settings, setSettings] = useState<ReaderSettings>(() => loadSettings());

  useEffect(() => {
    const root = document.documentElement;
    if (settings.darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveSettings(settings);
  }, [settings]);

  const updateSettings = (patch: Partial<ReaderSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  };

  return (
    <ErrorBoundary>
      <AuthProvider>
        <Web1App settings={settings} onUpdateSettings={updateSettings} />
      </AuthProvider>
    </ErrorBoundary>
  );
}
