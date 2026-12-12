import { AnimatePresence, LayoutGroup, motion } from 'motion/react';
import {
  Activity,
  BookOpen,
  CalendarClock,
  LayoutGrid,
  Moon,
  Settings,
  Sun,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { useApp } from '../context/AppContext';
import type { TabId } from '../types/kronos';
import { OrbMascot } from './OrbMascot';

const NAV_ITEMS: { id: TabId; label: string; icon: typeof LayoutGrid }[] = [
  { id: 'hoje', label: 'Hoje', icon: LayoutGrid },
  { id: 'dia-d', label: 'Dia D', icon: CalendarClock },
  { id: 'radar', label: 'Radar', icon: Activity },
  { id: 'materias', label: 'Matérias', icon: BookOpen },
];

export function NavigationShell({ children }: { children: ReactNode }) {
  const {
    activeTab,
    setActiveTab,
    theme,
    toggleTheme,
    setIsSettingsOpen,
  } = useApp();

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col lg:flex-row">
      {/* Desktop & Landscape Tablet Fixed Left Sidebar (240px) */}
      <aside
        aria-label="Navegação principal"
        className="hidden lg:flex lg:flex-col lg:justify-between lg:w-[240px] lg:fixed lg:inset-y-0 lg:left-0 z-30 border-r border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-6"
      >
        {/* Top Brand Mark */}
        <div className="px-2">
          <div className="flex items-center gap-2.5">
            <KronosEmblem />
            <span className="text-lg font-bold tracking-tight text-[var(--text-primary)] whitespace-nowrap">
              KRONOS
            </span>
          </div>
          <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
            Telemetria individual de estudos
          </p>
        </div>

        {/* Center Navigation Links with Framer Motion layoutId */}
        <LayoutGroup id="desktop-sidebar-nav">
          <nav className="flex flex-col gap-1.5 my-auto" aria-label="Destinos">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <motion.button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  whileTap={{ scale: 0.975 }}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative flex items-center gap-3 px-3.5 min-h-[44px] rounded-[14px] text-sm font-medium transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-blue)] ${
                    isActive
                      ? 'text-[var(--text-primary)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="activeTabIndicator"
                      transition={{
                        type: 'spring',
                        stiffness: 380,
                        damping: 32,
                      }}
                      className="absolute inset-0 rounded-[14px] bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
                      aria-hidden="true"
                    />
                  )}
                  <Icon
                    className={`relative z-10 w-[18px] h-[18px] shrink-0 transition-colors ${
                      isActive
                        ? 'text-[var(--accent-lime-text)]'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  />
                  <span className="relative z-10">{item.label}</span>
                </motion.button>
              );
            })}
          </nav>
        </LayoutGroup>

        {/* Bottom Controls: Theme Toggle + Settings */}
        <div className="flex flex-col gap-2 pt-4 border-t border-[var(--border-subtle)]">
          <motion.button
            type="button"
            onClick={toggleTheme}
            whileTap={{ scale: 0.975 }}
            aria-label={
              theme === 'dark'
                ? 'Alternar para modo claro Alabaster'
                : 'Alternar para modo escuro Obsidian'
            }
            className="flex items-center justify-between px-3.5 min-h-[44px] rounded-[14px] text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-blue)]"
          >
            <span className="flex items-center gap-3 whitespace-nowrap">
              <ThemeIconAnimated theme={theme} />
              <span>{theme === 'dark' ? 'Obsidian Dark' : 'Alabaster Light'}</span>
            </span>
          </motion.button>

          <motion.button
            type="button"
            onClick={() => setIsSettingsOpen(true)}
            whileTap={{ scale: 0.975 }}
            className="flex items-center gap-3 px-3.5 min-h-[44px] rounded-[14px] text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-blue)]"
          >
            <Settings className="w-[18px] h-[18px] shrink-0" />
            <span>Configurações</span>
          </motion.button>
        </div>
      </aside>

      {/* Mobile & Portrait Tablet Compact Header (60px + safe-pt) */}
      <header className="lg:hidden sticky top-0 z-30 safe-pt bg-[var(--dock-surface)] backdrop-blur-xl border-b border-[var(--border-subtle)]">
        <div className="h-[60px] px-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 shrink-0">
            <KronosEmblem />
            <span className="text-base font-bold tracking-tight text-[var(--text-primary)] whitespace-nowrap">
              KRONOS
            </span>
          </div>

          <OrbMascot compact />

          <motion.button
            type="button"
            onClick={() => setIsSettingsOpen(true)}
            whileTap={{ scale: 0.95 }}
            aria-label="Abrir configurações"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-blue)]"
          >
            <Settings className="w-5 h-5" />
          </motion.button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 lg:pl-[240px] min-w-0">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8 pb-28 lg:pb-12">
          {children}
        </div>
      </main>

      {/* Mobile & Portrait Tablet Floating Pill Bottom Dock */}
      <LayoutGroup id="mobile-pill-dock">
        <nav
          aria-label="Navegação inferior"
          className="lg:hidden fixed left-1/2 -translate-x-1/2 safe-bottom-offset z-40 rounded-full border border-[var(--border-subtle)] bg-[var(--dock-surface)] backdrop-blur-xl p-1.5 shadow-lg shadow-black/20 flex items-center gap-1 max-w-[calc(100vw-24px)]"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <motion.button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                whileTap={{ scale: 0.96 }}
                aria-current={isActive ? 'page' : undefined}
                className={`relative flex items-center justify-center gap-1.5 px-3.5 sm:px-4 min-h-[44px] rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-blue)] ${
                  isActive
                    ? 'text-[var(--text-primary)]'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="activeTabIndicator"
                    transition={{
                      type: 'spring',
                      stiffness: 380,
                      damping: 32,
                    }}
                    className="absolute inset-0 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)]"
                    aria-hidden="true"
                  />
                )}
                <Icon
                  className={`relative z-10 w-4 h-4 shrink-0 ${
                    isActive
                      ? 'text-[var(--accent-lime-text)]'
                      : 'text-[var(--text-secondary)]'
                  }`}
                />
                <span className="relative z-10">{item.label}</span>
              </motion.button>
            );
          })}
        </nav>
      </LayoutGroup>
    </div>
  );
}

export function ThemeIconAnimated({ theme }: { theme: 'dark' | 'light' }) {
  return (
    <AnimatePresence mode="wait" initial={false}>
      {theme === 'dark' ? (
        <motion.span
          key="moon"
          initial={{ rotate: -60, opacity: 0, scale: 0.7 }}
          animate={{ rotate: 0, opacity: 1, scale: 1 }}
          exit={{ rotate: 60, opacity: 0, scale: 0.7 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="inline-flex items-center justify-center"
        >
          <Moon className="w-[18px] h-[18px] text-[var(--accent-blue)]" />
        </motion.span>
      ) : (
        <motion.span
          key="sun"
          initial={{ rotate: -60, opacity: 0, scale: 0.7 }}
          animate={{ rotate: 0, opacity: 1, scale: 1 }}
          exit={{ rotate: 60, opacity: 0, scale: 0.7 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="inline-flex items-center justify-center"
        >
          <Sun className="w-[18px] h-[18px] text-[var(--accent-coral)]" />
        </motion.span>
      )}
    </AnimatePresence>
  );
}

function KronosEmblem() {
  return (
    <svg
      width="26"
      height="26"
      viewBox="0 0 28 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect
        x="1"
        y="1"
        width="26"
        height="26"
        rx="8"
        fill="var(--bg-elevated)"
        stroke="var(--border-subtle)"
        strokeWidth="1.5"
      />
      <circle
        cx="14"
        cy="14"
        r="6.5"
        stroke="var(--accent-lime-text)"
        strokeWidth="2"
        strokeDasharray="28 12"
      />
      <circle cx="14" cy="14" r="2.2" fill="var(--accent-coral)" />
    </svg>
  );
}
