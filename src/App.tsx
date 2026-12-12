import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { NavigationShell } from './components/NavigationShell';
import { SettingsModal } from './components/SettingsModal';
import { DiaDView } from './components/views/DiaDView';
import { HojeView } from './components/views/HojeView';
import { MateriasView } from './components/views/MateriasView';
import { RadarView } from './components/views/RadarView';
import { AppProvider, useApp } from './context/AppContext';

function KronosWorkspace() {
  const { activeTab } = useApp();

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

      <SettingsModal />
    </>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <AppProvider>
        <KronosWorkspace />
      </AppProvider>
    </MotionConfig>
  );
}
