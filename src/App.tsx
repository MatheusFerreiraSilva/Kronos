import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { WifiOff } from 'lucide-react';
import { useCallback, useState } from 'react';
import { FocusModeView } from './components/FocusModeView';
import { NavigationShell } from './components/NavigationShell';
import { SettingsModal } from './components/SettingsModal';
import { SplashScreen } from './components/SplashScreen';
import { DiaDView } from './components/views/DiaDView';
import { HojeView } from './components/views/HojeView';
import { MateriasView } from './components/views/MateriasView';
import { RadarView } from './components/views/RadarView';
import { AppProvider, useApp } from './context/AppContext';
import { useOnlineStatus } from './hooks/usePWAInstall';

function KronosWorkspace() {
  const { activeTab } = useApp();
  const isOnline = useOnlineStatus();

  return (
    <>
      <NavigationShell>
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          >
            {activeTab === 'hoje' && <HojeView />}
            {activeTab === 'dia-d' && <DiaDView />}
            {activeTab === 'radar' && <RadarView />}
            {activeTab === 'materias' && <MateriasView />}
          </motion.div>
        </AnimatePresence>
      </NavigationShell>

      <FocusModeView />
      <SettingsModal />

      {!isOnline && (
        <div
          role="status"
          className="fixed bottom-20 lg:bottom-5 left-4 z-50 flex items-center gap-2 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] shadow-lg"
        >
          <WifiOff className="w-3.5 h-3.5 text-[var(--accent-coral)] shrink-0" />
          <span>Modo Offline — Dados em cache local</span>
        </div>
      )}
    </>
  );
}

export default function App() {
  const [splashDone, setSplashDone] = useState(false);
  const handleSplashComplete = useCallback(() => {
    setSplashDone(true);
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <AppProvider>
        {!splashDone && <SplashScreen onComplete={handleSplashComplete} />}
        <KronosWorkspace />
      </AppProvider>
    </MotionConfig>
  );
}
