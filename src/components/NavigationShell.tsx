import { AnimatePresence, LayoutGroup, motion } from 'motion/react';
import {
  Activity,
  BookOpen,
  CalendarClock,
  Check,
  ChevronDown,
  LayoutGrid,
  Moon,
  Settings,
  Sun,
} from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useApp } from '../context/AppContext';
import type { AtmosphereId, TabId } from '../types/kronos';
import { ATMOSPHERES } from '../utils/telemetry';
import { BrandLogo } from './BrandLogo';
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
    setIsSettingsOpen,
  } = useApp();

  return (
    <div className="min-h-screen text-[var(--text-primary)] flex flex-col lg:flex-row">
      {/* Desktop & Landscape Tablet Fixed Left Sidebar (240px) */}
      <aside
        aria-label="Navegação principal"
        className="hidden lg:flex lg:flex-col lg:justify-between lg:w-[240px] lg:fixed lg:inset-y-0 lg:left-0 z-30 border-r border-[var(--border-specular)] px-4 py-6"
        style={{
          background: 'var(--surface-gradient)',
          boxShadow: 'inset -1px 0 0 0 var(--border-subtle)',
        }}
      >
        {/* Top Brand Mark */}
        <div className="px-2">
          <BrandLogo variant="auto" size="md" interactive showWordmark />
          <p className="mt-2 text-xs text-[var(--text-secondary)]">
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
                  className={`relative flex items-center gap-3 px-3.5 min-h-[44px] rounded-[16px] text-sm font-medium transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] ${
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
                      className="bento-subcard absolute inset-0 rounded-[16px]"
                      aria-hidden="true"
                    />
                  )}
                  <Icon
                    className={`relative z-10 w-[18px] h-[18px] shrink-0 transition-colors ${
                      isActive
                        ? 'text-[var(--accent-primary)]'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  />
                  <span className="relative z-10 font-medium">{item.label}</span>
                </motion.button>
              );
            })}
          </nav>
        </LayoutGroup>

        {/* Bottom Controls: Quick Atmosphere Selector + Settings */}
        <div className="flex flex-col gap-2 pt-4 border-t border-[var(--border-subtle)]">
          <AtmosphereQuickSelector placement="sidebar" />

          <motion.button
            type="button"
            onClick={() => setIsSettingsOpen(true)}
            whileTap={{ scale: 0.975 }}
            className="flex items-center gap-3 px-3.5 min-h-[44px] rounded-[16px] text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
          >
            <Settings className="w-[18px] h-[18px] shrink-0" />
            <span>Configurações</span>
          </motion.button>
        </div>
      </aside>

      {/* Mobile & Portrait Tablet Compact Header (60px + safe-pt) */}
      <header className="lg:hidden sticky top-0 z-30 safe-pt bg-[var(--dock-surface)] backdrop-blur-xl border-b border-[var(--border-specular)]">
        <div className="h-[60px] px-3.5 flex items-center justify-between gap-2">
          <BrandLogo variant="auto" size="sm" interactive showWordmark />

          <OrbMascot compact />

          <div className="flex items-center gap-1.5 shrink-0">
            <AtmosphereQuickSelector placement="mobile-header" />

            <motion.button
              type="button"
              onClick={() => setIsSettingsOpen(true)}
              whileTap={{ scale: 0.95 }}
              aria-label="Abrir configurações"
              className="bento-subcard min-h-[44px] min-w-[44px] flex items-center justify-center rounded-[14px] text-[var(--text-primary)] cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
            >
              <Settings className="w-[18px] h-[18px]" />
            </motion.button>
          </div>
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
          className="lg:hidden fixed left-1/2 -translate-x-1/2 safe-bottom-offset z-40 rounded-full border border-[var(--border-specular)] bg-[var(--dock-surface)] backdrop-blur-xl p-1.5 shadow-xl shadow-black/30 flex items-center gap-1 max-w-[calc(100vw-24px)]"
          style={{
            boxShadow:
              'inset 0 1px 0 0 var(--specular-highlight), 0 18px 36px -12px rgba(0,0,0,0.45)',
          }}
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
                className={`relative flex items-center justify-center gap-1.5 px-3.5 sm:px-4 min-h-[44px] rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] ${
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
                    className="bento-subcard absolute inset-0 rounded-full"
                    aria-hidden="true"
                  />
                )}
                <Icon
                  className={`relative z-10 w-4 h-4 shrink-0 ${
                    isActive
                      ? 'text-[var(--accent-primary)]'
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

function AtmosphereQuickSelector({
  placement,
}: {
  placement: 'sidebar' | 'mobile-header';
}) {
  const { atmosphere, activeAtmosphereMeta, setAtmosphere } = useApp();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const handleSelect = (id: AtmosphereId) => {
    setAtmosphere(id);
    setOpen(false);
  };

  return (
    <div ref={containerRef} className="relative">
      <motion.button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        whileTap={{ scale: 0.97 }}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={`Atmosfera ativa: ${activeAtmosphereMeta.shortName}. Trocar atmosfera`}
        className={
          placement === 'sidebar'
            ? 'bento-subcard w-full flex items-center justify-between gap-2.5 px-3.5 min-h-[44px] rounded-[16px] text-sm font-medium text-[var(--text-primary)] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]'
            : 'bento-subcard min-h-[44px] min-w-[44px] px-2.5 flex items-center justify-center gap-1 rounded-[14px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]'
        }
      >
        <span className="flex items-center gap-2.5 min-w-0">
          <span
            className="inline-flex items-center -space-x-1 shrink-0"
            aria-hidden="true"
          >
            <span
              className="w-3 h-3 rounded-full ring-1 ring-black/30"
              style={{ backgroundColor: activeAtmosphereMeta.accentPrimary }}
            />
            <span
              className="w-3 h-3 rounded-full ring-1 ring-black/30"
              style={{ backgroundColor: activeAtmosphereMeta.accentSecondary }}
            />
          </span>
          {placement === 'sidebar' && (
            <span className="truncate text-xs font-semibold">
              {activeAtmosphereMeta.shortName}
            </span>
          )}
        </span>
        {placement === 'sidebar' && (
          <ChevronDown
            className={`w-3.5 h-3.5 text-[var(--text-secondary)] shrink-0 transition-transform ${
              open ? 'rotate-180' : ''
            }`}
          />
        )}
      </motion.button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{
              opacity: 0,
              y: placement === 'sidebar' ? 8 : -6,
              scale: 0.96,
            }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{
              opacity: 0,
              y: placement === 'sidebar' ? 6 : -4,
              scale: 0.96,
            }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            role="listbox"
            aria-label="Escolher atmosfera do KRONOS"
            className={`bento-card p-2 rounded-[22px] w-[240px] z-50 ${
              placement === 'sidebar'
                ? 'absolute bottom-full left-0 mb-2'
                : 'absolute top-full right-0 mt-2'
            }`}
          >
            <div className="px-2.5 py-1.5 text-[11px] font-semibold text-[var(--text-secondary)]">
              Atmosfera do Cockpit
            </div>
            <div className="space-y-1">
              {ATMOSPHERES.map((item) => {
                const isSelected = item.id === atmosphere;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => handleSelect(item.id)}
                    className={`w-full min-h-[44px] px-2.5 py-2 rounded-[14px] flex items-center justify-between gap-2.5 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] ${
                      isSelected
                        ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/60'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-7 h-7 rounded-[10px] border border-white/15 shrink-0 flex items-center justify-center"
                        style={{ backgroundColor: item.canvasColor }}
                        aria-hidden="true"
                      >
                        <span
                          className="w-3 h-3 rounded-full"
                          style={{
                            background: `linear-gradient(135deg, ${item.accentPrimary}, ${item.accentSecondary})`,
                          }}
                        />
                      </span>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold truncate text-[var(--text-primary)]">
                          {item.shortName}
                        </div>
                        <div className="text-[10px] text-[var(--text-secondary)] truncate">
                          {item.baseTheme === 'light' ? 'Modo claro' : 'Modo escuro'}
                        </div>
                      </div>
                    </div>
                    {isSelected && (
                      <Check className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />
                    )}
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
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
