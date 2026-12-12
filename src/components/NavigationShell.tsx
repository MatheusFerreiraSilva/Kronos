import { AnimatePresence, LayoutGroup, motion } from 'motion/react';
import {
  Activity,
  BookOpen,
  CalendarClock,
  Check,
  ChevronDown,
  Cloud,
  LayoutGrid,
  Moon,
  Settings,
  Sun,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useApp } from '../context/AppContext';
import type { AtmosphereId, TabId } from '../types/kronos';
import {
  computeCircadian7x24,
  computeConfidenceMetrics,
} from '../utils/radarInsightsEngine';
import {
  ATMOSPHERES,
  computeElapsedTimerSeconds,
  decomposeTimerSeconds,
  formatCountdownTag,
  formatMinutesToClock,
  formatSecondsClock,
} from '../utils/telemetry';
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
    openSettingsAt,
    authUser,
    syncStatus,
    isRemoteHandoffActive,
    remoteHandoffDeviceLabel,
    activeTimer,
    activeTimerSubject,
    setIsFocusMinimized,
    todayStudiedMinutes,
    preferences,
    dailyGoalProgress,
    isGoalReached,
    computedDDayProjects,
    sessions,
    activeSubjects,
  } = useApp();

  const userInitials = (authUser?.displayName || authUser?.email || 'KR')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  const syncDotClass = (() => {
    if (!authUser) return 'bg-[var(--text-secondary)]';
    switch (syncStatus) {
      case 'synced':
        return 'bg-[var(--accent-lime)]';
      case 'syncing':
      case 'offline_queued':
        return 'bg-amber-400 animate-pulse';
      case 'error':
        return 'bg-[var(--accent-coral)]';
      default:
        return 'bg-[var(--text-secondary)]';
    }
  })();

  const syncLabel = (() => {
    if (!authUser) return 'Local';
    switch (syncStatus) {
      case 'synced':
        return 'Nuvem';
      case 'syncing':
        return 'Sync...';
      case 'offline_queued':
        return 'Fila';
      case 'error':
        return 'Erro';
      default:
        return 'Local';
    }
  })();

  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const isMac =
    typeof navigator !== 'undefined' &&
    /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent);

  // Live 1s ticker when an active timer exists so sidebar Zone 1 stays live
  useEffect(() => {
    if (!activeTimer) return;
    setNowMs(Date.now());
    if (activeTimer.pausedAt !== null) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [activeTimer]);

  const liveTimerReadout = useMemo(() => {
    if (!activeTimer) return null;
    const elapsed = computeElapsedTimerSeconds(activeTimer, nowMs);
    const decomposed = decomposeTimerSeconds(
      activeTimer.mode,
      activeTimer.targetSeconds,
      elapsed,
    );
    const clock = decomposed.isOvertime
      ? `+${formatSecondsClock(decomposed.overtimeSeconds)}`
      : activeTimer.mode === 'countdown'
        ? formatSecondsClock(decomposed.remainingSeconds)
        : formatSecondsClock(decomposed.baseSeconds, true);
    return {
      clock,
      isOvertime: decomposed.isOvertime,
      isPaused: activeTimer.pausedAt !== null,
      subjectName: activeTimerSubject?.name ?? 'Modo Foco',
      subjectColor: activeTimerSubject?.color ?? 'var(--accent-primary)',
    };
  }, [activeTimer, activeTimerSubject, nowMs]);

  // Dynamic right badges derived from real reactive telemetry
  const navBadges = useMemo(() => {
    const todayPct = Math.min(999, Math.round(dailyGoalProgress * 100));

    const nearestActiveDDay = computedDDayProjects
      .filter((c) => c.project.status === 'active' && !c.time.isExpired)
      .sort((a, b) => a.time.totalRemainingMs - b.time.totalRemainingMs)[0];

    let diaDBadge: string | null = null;
    let diaDUrgent = false;
    if (nearestActiveDDay) {
      diaDBadge = nearestActiveDDay.time.isCountdownLive48h
        ? `${Math.max(1, Math.ceil(nearestActiveDDay.time.totalRemainingHours))}h`
        : formatCountdownTag(nearestActiveDDay.time.daysRemaining);
      diaDUrgent = nearestActiveDDay.time.daysRemaining <= 7;
    }

    const confidence = computeConfidenceMetrics(sessions);
    let radarBadge = 'Calibrando';
    let radarCalibrated = false;
    if (confidence.isCalibrated) {
      radarCalibrated = true;
      const circadian = computeCircadian7x24(sessions);
      if (circadian.goldenWindow) {
        const startH = String(circadian.goldenWindow.startHour).padStart(
          2,
          '0',
        );
        const endH = String(circadian.goldenWindow.endHour).padStart(2, '0');
        radarBadge = `${startH}h–${endH}h`;
      } else {
        radarBadge = `${confidence.confidenceScore}%`;
      }
    }

    return {
      hoje: {
        text: `${todayPct}%`,
        mobileText: `${todayPct}%`,
        tone: isGoalReached ? ('lime' as const) : ('neutral' as const),
      },
      'dia-d': diaDBadge
        ? {
            text: diaDBadge,
            mobileText: diaDBadge,
            tone: diaDUrgent ? ('urgent' as const) : ('neutral' as const),
          }
        : {
            text: '—',
            mobileText: '—',
            tone: 'muted' as const,
          },
      radar: {
        text: radarBadge,
        mobileText: radarCalibrated ? radarBadge : `${confidence.totalSessions}/5`,
        tone: radarCalibrated ? ('accent' as const) : ('muted' as const),
      },
      materias: {
        text: String(activeSubjects.length),
        mobileText: String(activeSubjects.length),
        tone: 'neutral' as const,
      },
    };
  }, [
    dailyGoalProgress,
    isGoalReached,
    computedDDayProjects,
    sessions,
    activeSubjects.length,
  ]);

  const clampedGoalPct = Math.min(100, Math.round(dailyGoalProgress * 100));

  return (
    <div className="min-h-screen text-[var(--text-primary)] flex flex-col lg:flex-row">
      {/* Desktop Floating Obsidian Glass Sidebar (268px, 3-Zone Architecture) */}
      <aside
        aria-label="Navegação principal"
        className="hidden lg:flex lg:flex-col lg:justify-between lg:fixed lg:inset-y-4 lg:left-4 lg:w-[268px] z-30 bento-card rounded-[28px] backdrop-blur-2xl p-4"
      >
        {/* ZONE 1: Identity, Cloud Account/Sync Slot, Compact ORB & Live Timer/Handoff */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2 px-1.5 pt-0.5">
            <BrandLogo variant="auto" size="md" interactive showWordmark />

            <button
              type="button"
              onClick={() => openSettingsAt('account')}
              title={
                authUser
                  ? `${authUser.displayName || authUser.email} • ${syncLabel}`
                  : 'Modo Local ativo • Clique para gerenciar conta e nuvem'
              }
              aria-label={
                authUser
                  ? `Conta Google: ${syncLabel}. Abrir configurações de conta`
                  : 'Modo Local ativo. Abrir configurações de conta'
              }
              className="inline-flex items-center gap-1.5 px-2 py-1 rounded-full text-[10px] font-semibold border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-specular)] transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
            >
              {authUser ? (
                authUser.photoURL ? (
                  <img
                    src={authUser.photoURL}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="w-4 h-4 rounded-full object-cover shrink-0"
                  />
                ) : (
                  <span className="w-4 h-4 rounded-full bg-[var(--bg-canvas)] text-[9px] font-bold text-[var(--accent-primary)] flex items-center justify-center shrink-0">
                    {userInitials}
                  </span>
                )
              ) : (
                <Cloud className="w-3 h-3 opacity-80 shrink-0" />
              )}
              <span
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${syncDotClass}`}
                aria-hidden="true"
              />
              <span>{syncLabel}</span>
            </button>
          </div>

          {!authUser && (
            <button
              type="button"
              onClick={() => openSettingsAt('account')}
              className="w-full min-h-[34px] px-3 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/65 hover:border-[var(--accent-primary)] text-[11px] font-semibold text-[var(--text-primary)] flex items-center justify-between gap-2 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
            >
              <span className="flex items-center gap-1.5 min-w-0 truncate">
                <Cloud className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />
                <span className="truncate">Conectar Google</span>
              </span>
              <span className="text-[10px] text-[var(--accent-primary)] shrink-0">
                Nuvem
              </span>
            </button>
          )}

          <div className="bento-subcard p-3 rounded-[20px] space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <OrbMascot compact />
              <span className="font-display-tabular text-[11px] font-semibold text-[var(--text-secondary)]">
                {isGoalReached ? '100%+' : `${clampedGoalPct}%`}
              </span>
            </div>

            {liveTimerReadout ? (
              <button
                type="button"
                onClick={() => setIsFocusMinimized(false)}
                className="w-full text-left pt-2 border-t border-[var(--border-subtle)] space-y-1.5 cursor-pointer group"
                aria-label={`Sessão ativa em ${liveTimerReadout.subjectName}: ${liveTimerReadout.clock}. Clique para expandir`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0 flex items-center gap-2">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{
                        backgroundColor: liveTimerReadout.subjectColor,
                        boxShadow: `0 0 8px ${liveTimerReadout.subjectColor}`,
                      }}
                      aria-hidden="true"
                    />
                    <span className="text-xs font-medium text-[var(--text-primary)] truncate group-hover:text-[var(--accent-primary)] transition-colors">
                      {liveTimerReadout.subjectName}
                    </span>
                  </div>
                  <span
                    className={`font-display-tabular text-xs font-bold shrink-0 ${
                      liveTimerReadout.isOvertime
                        ? 'text-[var(--accent-lime-text)]'
                        : 'text-[var(--accent-primary)]'
                    }`}
                  >
                    {liveTimerReadout.clock}
                  </span>
                </div>

                {isRemoteHandoffActive && (
                  <div
                    title={`Cronômetro sincronizado de ${remoteHandoffDeviceLabel}`}
                    className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold border border-[var(--accent-lime-text)]/40 bg-[var(--accent-lime-soft)] text-[var(--accent-lime-text)]"
                  >
                    <span
                      className="w-1.5 h-1.5 rounded-full bg-[var(--accent-lime)] animate-pulse"
                      aria-hidden="true"
                    />
                    <span>Handoff Ativo</span>
                  </div>
                )}
              </button>
            ) : (
              <div className="pt-2 border-t border-[var(--border-subtle)] space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-[var(--text-secondary)]">
                    Progresso hoje
                  </span>
                  <span className="font-display-tabular font-semibold text-[var(--text-primary)]">
                    {formatMinutesToClock(todayStudiedMinutes)} /{' '}
                    {formatMinutesToClock(preferences.dailyGoalMinutes)}
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-[var(--bg-canvas)] border border-[var(--border-subtle)] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.max(todayStudiedMinutes > 0 ? 6 : 0, clampedGoalPct)}%`,
                      background: isGoalReached
                        ? 'var(--accent-lime)'
                        : 'var(--accent-gradient)',
                    }}
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ZONE 2: Primary Navigation with layoutId & Dynamic Right Badges */}
        <LayoutGroup id="desktop-sidebar-nav">
          <div className="flex-1 flex flex-col justify-center py-4">
            <div className="px-3 mb-2 text-[10px] font-semibold tracking-[0.14em] uppercase text-[var(--text-secondary)] opacity-60">
              Navegação
            </div>
            <nav className="flex flex-col gap-1.5" aria-label="Destinos">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                const badge = navBadges[item.id];
                return (
                  <motion.button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    whileTap={{ scale: 0.975 }}
                    aria-current={isActive ? 'page' : undefined}
                    className={`relative flex items-center justify-between gap-2.5 px-3.5 min-h-[46px] rounded-[16px] text-sm font-medium transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] ${
                      isActive
                        ? 'text-[var(--text-primary)]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="activeNavPill"
                        transition={{
                          type: 'spring',
                          stiffness: 380,
                          damping: 32,
                        }}
                        className="bento-subcard absolute inset-0 rounded-[16px]"
                        aria-hidden="true"
                      />
                    )}
                    <span className="relative z-10 flex items-center gap-3 min-w-0">
                      <Icon
                        strokeWidth={2}
                        className={`w-[18px] h-[18px] shrink-0 transition-colors ${
                          isActive
                            ? 'text-[var(--accent-primary)]'
                            : 'text-[var(--text-secondary)]'
                        }`}
                      />
                      <span className="font-medium truncate">{item.label}</span>
                    </span>

                    {badge && (
                      <span
                        className={`relative z-10 font-display-tabular text-[11px] font-semibold px-2 py-0.5 rounded-full border shrink-0 ${
                          badge.tone === 'lime'
                            ? 'border-[var(--accent-lime-text)] bg-[var(--accent-lime-soft)] text-[var(--accent-lime-text)]'
                            : badge.tone === 'urgent'
                              ? 'border-[var(--accent-coral)] bg-[var(--accent-coral-soft)] text-[var(--accent-coral)]'
                              : badge.tone === 'accent'
                                ? 'border-[var(--accent-primary)] bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]'
                                : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 text-[var(--text-secondary)]'
                        }`}
                      >
                        {badge.text}
                      </span>
                    )}
                  </motion.button>
                );
              })}
            </nav>
          </div>
        </LayoutGroup>

        {/* ZONE 3: Quick Atmosphere Popover + Settings Button with Shortcut */}
        <div className="flex flex-col gap-2 pt-3 border-t border-[var(--border-subtle)]">
          <AtmosphereQuickSelector placement="sidebar" />

          <motion.button
            type="button"
            onClick={() => setIsSettingsOpen(true)}
            whileTap={{ scale: 0.975 }}
            className="bento-subcard w-full flex items-center justify-between gap-2 px-3.5 min-h-[44px] rounded-[16px] text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-specular)] transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <Settings
                strokeWidth={2}
                className="w-[18px] h-[18px] shrink-0"
              />
              <span>Configurações</span>
            </span>
            <kbd className="font-display-tabular text-[10px] font-semibold px-1.5 py-0.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/70 text-[var(--text-secondary)]">
              {isMac ? '⌘,' : 'Ctrl+,'}
            </kbd>
          </motion.button>
        </div>
      </aside>

      {/* Mobile & Portrait Tablet Minimal Header (safe-pt) */}
      <header className="lg:hidden sticky top-0 z-30 safe-pt bg-[var(--dock-surface)] backdrop-blur-2xl border-b border-[var(--border-specular)]">
        <div className="h-[60px] px-3.5 flex items-center justify-between gap-2">
          <BrandLogo variant="auto" size="sm" interactive showWordmark />

          <OrbMascot compact />

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => openSettingsAt('account')}
              aria-label={
                authUser
                  ? `Conta Google: ${syncLabel}. Abrir conta e nuvem`
                  : 'Modo Local. Conectar conta Google'
              }
              className="bento-subcard min-h-[44px] px-2.5 flex items-center gap-1.5 rounded-[14px] text-[11px] font-semibold text-[var(--text-primary)] cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
            >
              {authUser?.photoURL ? (
                <img
                  src={authUser.photoURL}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="w-5 h-5 rounded-full object-cover shrink-0"
                />
              ) : authUser ? (
                <span className="w-5 h-5 rounded-full bg-[var(--bg-canvas)] text-[10px] font-bold text-[var(--accent-primary)] flex items-center justify-center shrink-0">
                  {userInitials}
                </span>
              ) : (
                <Cloud className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />
              )}
              <span
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${syncDotClass}`}
                aria-hidden="true"
              />
            </button>

            <AtmosphereQuickSelector placement="mobile-header" />

            <motion.button
              type="button"
              onClick={() => setIsSettingsOpen(true)}
              whileTap={{ scale: 0.95 }}
              aria-label="Abrir configurações"
              className="bento-subcard min-h-[44px] min-w-[44px] flex items-center justify-center rounded-[14px] text-[var(--text-primary)] cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
            >
              <Settings strokeWidth={2} className="w-[18px] h-[18px]" />
            </motion.button>
          </div>
        </div>
      </header>

      {/* Main Content Area (offset for 268px floating sidebar + 16px margins) */}
      <main className="flex-1 lg:pl-[300px] min-w-0">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 lg:py-8 pb-32 lg:pb-12">
          {children}
        </div>
      </main>

      {/* Mobile & Portrait Tablet Floating Glass Bottom Dock */}
      <LayoutGroup id="mobile-pill-dock">
        <nav
          aria-label="Navegação inferior"
          className="lg:hidden fixed bottom-4 inset-x-3 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 sm:min-w-[430px] z-30 rounded-[24px] border border-[var(--border-specular)] bg-[var(--dock-surface)] backdrop-blur-2xl p-1.5 pb-[calc(6px+env(safe-area-inset-bottom,0px))] grid grid-cols-4 gap-1"
          style={{
            boxShadow:
              'inset 0 1px 0 0 var(--specular-highlight), 0 18px 36px -12px rgba(0,0,0,0.45)',
          }}
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            const badge = navBadges[item.id];
            return (
              <motion.button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                whileTap={{ scale: 0.96 }}
                aria-current={isActive ? 'page' : undefined}
                className={`relative flex flex-col items-center justify-center gap-0.5 px-1.5 min-h-[50px] rounded-[18px] text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] ${
                  isActive
                    ? 'text-[var(--text-primary)]'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="mobileNavPill"
                    transition={{
                      type: 'spring',
                      stiffness: 380,
                      damping: 32,
                    }}
                    className="bento-subcard absolute inset-0 rounded-[18px]"
                    aria-hidden="true"
                  />
                )}
                <span className="relative z-10 flex items-center gap-1">
                  <Icon
                    strokeWidth={2}
                    className={`w-4 h-4 shrink-0 ${
                      isActive
                        ? 'text-[var(--accent-primary)]'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  />
                  {badge && (
                    <span
                      className={`font-display-tabular text-[9px] font-bold px-1.5 py-0.2 rounded-full ${
                        badge.tone === 'lime'
                          ? 'bg-[var(--accent-lime-soft)] text-[var(--accent-lime-text)]'
                          : badge.tone === 'urgent'
                            ? 'bg-[var(--accent-coral-soft)] text-[var(--accent-coral)]'
                            : 'bg-[var(--bg-canvas)]/70 text-[var(--text-secondary)]'
                      }`}
                    >
                      {badge.mobileText}
                    </span>
                  )}
                </span>
                <span className="relative z-10 leading-none">{item.label}</span>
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
              className="w-3 h-3 rounded-full ring-1 ring-white/25"
              style={{ backgroundColor: activeAtmosphereMeta.canvasColor }}
            />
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
            className={`bento-card p-2 rounded-[22px] w-[244px] z-40 ${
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
                          {item.baseTheme === 'light'
                            ? 'Modo claro'
                            : 'Modo escuro'}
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
