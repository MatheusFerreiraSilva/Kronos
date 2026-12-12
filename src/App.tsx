import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { WifiOff } from 'lucide-react';
import { useCallback, useState } from 'react';
import { FocusModeView } from './components/FocusModeView';
import { LoginScreen } from './components/LoginScreen';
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
  const { activeTab, syncStatus, authUser } = useApp();
  const isOnline = useOnlineStatus();
  const showOfflineBanner = !isOnline || syncStatus === 'offline_queued';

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

      {showOfflineBanner && (
        <div
          role="status"
          className="fixed bottom-24 lg:bottom-5 left-4 z-40 flex items-center gap-2 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] shadow-lg"
        >
          <WifiOff className="w-3.5 h-3.5 text-[var(--accent-coral)] shrink-0" />
          <span>
            {authUser
              ? 'Modo Offline — Alterações na fila local para sincronizar'
              : 'Modo Offline — Dados em cache local'}
          </span>
        </div>
      )}
    </>
  );
}

function KronosAppGate({ splashDone }: { splashDone: boolean }) {
  const { authLoading, authUser, localModeChosen } = useApp();

  if (!splashDone) {
    return null;
  }

  if (authLoading) {
    return (
      <div
        className="min-h-screen flex flex-col items-center justify-center gap-4 px-4"
        style={{
          backgroundColor: 'var(--bg-canvas)',
          backgroundImage: 'var(--canvas-aura)',
        }}
        aria-label="Restaurando sessão KRONOS"
      >
        <img
          src="/brand/kronos-icon-pwa.png"
          alt="KRONOS"
          className="w-12 h-12 rounded-[16px] animate-pulse"
        />
        <span className="text-xs font-semibold tracking-[0.18em] uppercase text-[var(--text-secondary)]">
          Sincronizando sessão...
        </span>
      </div>
    );
  }

  if (!authUser && !localModeChosen) {
    return <LoginScreen />;
  }

  return <KronosWorkspace />;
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
        <KronosAppGate splashDone={splashDone} />
      </AppProvider>
    </MotionConfig>
  );
}
