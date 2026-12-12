import { AnimatePresence, motion } from 'motion/react';
import {
  CalendarClock,
  Cloud,
  Database,
  Palette,
  Sliders,
  X,
} from 'lucide-react';
import { useEffect } from 'react';
import { useApp, type SettingsSectionId } from '../context/AppContext';
import { TactileButton } from './MotionPrimitives';
import { AccountSyncSettingsSection } from './settings/AccountSyncSettingsSection';
import { AtmosphereSettingsSection } from './settings/AtmosphereSettingsSection';
import { DataDangerZoneSection } from './settings/DataDangerZoneSection';
import { DDaySettingsSection } from './settings/DDaySettingsSection';
import { FocusSettingsSection } from './settings/FocusSettingsSection';

const SECTIONS: {
  id: SettingsSectionId;
  label: string;
  shortLabel: string;
  icon: typeof Sliders;
}[] = [
  {
    id: 'account',
    label: 'Conta & Nuvem',
    shortLabel: 'Conta & Nuvem',
    icon: Cloud,
  },
  {
    id: 'focus',
    label: 'Motor de Foco & Timer',
    shortLabel: 'Foco & Timer',
    icon: Sliders,
  },
  {
    id: 'dday',
    label: 'Planejamento Dia D',
    shortLabel: 'Dia D',
    icon: CalendarClock,
  },
  {
    id: 'appearance',
    label: 'Atmosfera & Marca',
    shortLabel: 'Atmosfera',
    icon: Palette,
  },
  {
    id: 'data',
    label: 'Dados, Backup & Reset',
    shortLabel: 'Dados & Reset',
    icon: Database,
  },
];

export function SettingsModal() {
  const {
    isSettingsOpen,
    setIsSettingsOpen,
    settingsSection,
    setSettingsSection,
  } = useApp();

  useEffect(() => {
    if (!isSettingsOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsSettingsOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isSettingsOpen, setIsSettingsOpen]);

  return (
    <AnimatePresence>
      {isSettingsOpen && (
        <motion.div
          key="settings-dialog-root"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="settings-title"
        >
          {/* Solid scrim (zero blur on backdrop for smooth frame rate) */}
          <div
            onClick={() => setIsSettingsOpen(false)}
            className="fixed inset-0 bg-black/72"
            aria-hidden="true"
          />

          {/* 5-Section Settings Hub Surface */}
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="bento-card relative z-10 w-full sm:max-w-3xl rounded-t-[28px] sm:rounded-[28px] flex flex-col max-h-[92vh] sm:h-[640px] overflow-hidden safe-pb"
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between gap-4 px-5 sm:px-6 py-4 border-b border-[var(--border-subtle)] shrink-0">
              <div>
                <h2
                  id="settings-title"
                  className="font-display text-lg font-semibold text-[var(--text-primary)]"
                >
                  Configurações do Cockpit
                </h2>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Conta Google, preferências reativas, motor temporal e governança de dados
                </p>
              </div>
              <TactileButton
                onClick={() => setIsSettingsOpen(false)}
                aria-label="Fechar configurações"
                className="bento-subcard min-w-[44px] min-h-[44px] rounded-[14px] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <X className="w-5 h-5" />
              </TactileButton>
            </div>

            {/* Mobile Horizontal Section Switcher */}
            <div
              className="sm:hidden flex items-center gap-1.5 px-4 py-2.5 border-b border-[var(--border-subtle)] overflow-x-auto shrink-0"
              role="tablist"
              aria-label="Seções de configurações"
            >
              {SECTIONS.map((sec) => {
                const Icon = sec.icon;
                const active = settingsSection === sec.id;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSettingsSection(sec.id)}
                    className={`min-h-[40px] px-3 rounded-[12px] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      active
                        ? 'bento-subcard border-[var(--accent-primary)] text-[var(--text-primary)]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <Icon
                      className={`w-3.5 h-3.5 ${
                        active ? 'text-[var(--accent-primary)]' : ''
                      }`}
                    />
                    <span>{sec.shortLabel}</span>
                  </button>
                );
              })}
            </div>

            {/* Body: Left Section Nav (Desktop) + Scrollable Section Panel */}
            <div className="flex-1 min-h-0 flex flex-col sm:flex-row">
              {/* Desktop Section Sidebar */}
              <nav
                aria-label="Categorias de configurações"
                className="hidden sm:flex sm:flex-col sm:w-[224px] shrink-0 border-r border-[var(--border-subtle)] p-3.5 gap-1.5 bg-[var(--bg-canvas)]/25"
              >
                {SECTIONS.map((sec) => {
                  const Icon = sec.icon;
                  const active = settingsSection === sec.id;
                  return (
                    <button
                      key={sec.id}
                      type="button"
                      onClick={() => setSettingsSection(sec.id)}
                      aria-current={active ? 'step' : undefined}
                      className={`w-full min-h-[46px] px-3.5 rounded-[14px] flex items-center gap-2.5 text-left text-xs font-semibold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] ${
                        active
                          ? 'bento-subcard border-[var(--border-specular)] text-[var(--text-primary)]'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/45'
                      }`}
                    >
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          active
                            ? sec.id === 'data'
                              ? 'text-[var(--accent-coral)]'
                              : 'text-[var(--accent-primary)]'
                            : ''
                        }`}
                      />
                      <span className="leading-snug">{sec.label}</span>
                    </button>
                  );
                })}
              </nav>

              {/* Right Content Area */}
              <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
                {settingsSection === 'account' && <AccountSyncSettingsSection />}
                {settingsSection === 'focus' && <FocusSettingsSection />}
                {settingsSection === 'dday' && <DDaySettingsSection />}
                {settingsSection === 'appearance' && (
                  <AtmosphereSettingsSection />
                )}
                {settingsSection === 'data' && <DataDangerZoneSection />}
              </div>
            </div>

            {/* Footer */}
            <div className="px-5 sm:px-6 py-3.5 border-t border-[var(--border-subtle)] flex items-center justify-between gap-3 shrink-0">
              <span className="text-[11px] text-[var(--text-secondary)]">
                Alterações salvas automaticamente
              </span>
              <TactileButton
                onClick={() => setIsSettingsOpen(false)}
                className="px-6 rounded-[14px] bg-[var(--text-primary)] text-[var(--bg-canvas)] text-sm font-semibold"
              >
                Concluir
              </TactileButton>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
