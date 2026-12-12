import { AnimatePresence, motion } from 'motion/react';
import {
  CheckCircle2,
  Cloud,
  Maximize2,
  Minimize2,
  Moon,
  Pause,
  Play,
  ShieldAlert,
  ShieldCheck,
  Square,
  Sun,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import {
  playHeartbeatChime,
  playShieldWarningChime,
  playTimerCompleteChime,
} from '../utils/soundEngine';
import {
  computeElapsedTimerSeconds,
  decomposeTimerSeconds,
  formatSecondsClock,
} from '../utils/telemetry';
import { TactileButton } from './MotionPrimitives';
import { OrbMascot } from './OrbMascot';
import { SessionCompleteModal } from './SessionCompleteModal';

const HEARTBEAT_AUTOPAUSE_MS = 300_000; // 5 minutes without acknowledgment
const GRACE_WINDOW_SECONDS = 45;

function triggerHapticPattern(enabled: boolean, pattern: number[]): void {
  if (!enabled || typeof navigator === 'undefined') return;
  const nav = navigator as Navigator & {
    userActivation?: { hasBeenActive?: boolean };
  };
  if (nav.userActivation && !nav.userActivation.hasBeenActive) return;
  try {
    navigator.vibrate?.(pattern);
  } catch {
    // Ignore unsupported or restricted vibration calls
  }
}

export function FocusModeView() {
  const {
    activeTimer,
    activeTimerSubject,
    isFocusMinimized,
    setIsFocusMinimized,
    preferences,
    pauseTimer,
    resumeTimer,
    triggerOvertimeHeartbeat,
    acknowledgeOvertimeHeartbeat,
    registerQuickLookup,
    registerShieldBreak,
    discardActiveTimer,
    completeActiveTimer,
    setTransientOrbState,
    isRemoteHandoffActive,
    remoteHandoffDeviceLabel,
  } = useApp();

  const resolvedSubject = activeTimerSubject ?? {
    id: activeTimer?.subjectId ?? 'focus',
    name: 'Disciplina em Foco',
    shortCode: 'FOC',
    color: 'var(--accent-primary)',
    priority: 'Média' as const,
    defaultPriority: 'medium' as const,
    weeklyMinutes: 0,
    targetSharePercent: 0,
    consistencyPercent: 100,
    sessionsCount: 0,
  };
  const heartbeatSeconds =
    preferences.overtimeHeartbeatMinutes > 0
      ? preferences.overtimeHeartbeatMinutes * 60
      : 0;
  const hapticEnabled = preferences.hapticEnabled ?? true;

  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [oledPure, setOledPure] = useState<boolean>(false);
  const [isFinishModalOpen, setIsFinishModalOpen] = useState<boolean>(false);
  const [finishSnapshotSeconds, setFinishSnapshotSeconds] = useState<number>(0);
  const [shieldBanner, setShieldBanner] = useState<{
    tone: 'ok' | 'warn';
    message: string;
  } | null>(null);

  const completedAlertFiredRef = useRef<boolean>(false);
  const heartbeatAlertFiredRef = useRef<boolean>(false);
  const hiddenAtRef = useRef<number | null>(null);
  const graceTimeoutRef = useRef<number | null>(null);

  // Reset per-timer refs whenever a new timer session begins
  useEffect(() => {
    if (!activeTimer) {
      completedAlertFiredRef.current = false;
      heartbeatAlertFiredRef.current = false;
      hiddenAtRef.current = null;
      setIsFinishModalOpen(false);
      setShieldBanner(null);
      return;
    }

    const initialElapsed = computeElapsedTimerSeconds(activeTimer, Date.now());
    completedAlertFiredRef.current =
      activeTimer.mode === 'countdown' &&
      activeTimer.targetSeconds > 0 &&
      initialElapsed >= activeTimer.targetSeconds;
    heartbeatAlertFiredRef.current =
      activeTimer.overtimeAlertAcknowledged ||
      activeTimer.overtimeAlertStartedAt !== null;
  }, [activeTimer?.id]);

  // High-precision 250ms Date.now() ticker
  useEffect(() => {
    if (!activeTimer) return;
    setNowMs(Date.now());
    if (activeTimer.pausedAt !== null) return;

    const intervalId = window.setInterval(() => {
      setNowMs(Date.now());
    }, 250);

    return () => window.clearInterval(intervalId);
  }, [activeTimer?.id, activeTimer?.pausedAt]);

  // Auto-transition Countdown -> Overtime & 30-minute Heartbeat Safety Lock
  useEffect(() => {
    if (!activeTimer || activeTimer.pausedAt !== null) return;

    const elapsed = computeElapsedTimerSeconds(activeTimer, nowMs);
    const decomposed = decomposeTimerSeconds(
      activeTimer.mode,
      activeTimer.targetSeconds,
      elapsed,
    );

    // 1. Trigger chime + haptic at exact moment countdown reaches 00:00
    if (
      activeTimer.mode === 'countdown' &&
      activeTimer.targetSeconds > 0 &&
      elapsed >= activeTimer.targetSeconds
    ) {
      if (!completedAlertFiredRef.current) {
        completedAlertFiredRef.current = true;
        playTimerCompleteChime(preferences.soundEnabled);
        triggerHapticPattern(hapticEnabled, [200, 100, 200]);
      }

      if (!preferences.autoOvertimeEnabled) {
        pauseTimer({
          countPause: false,
          capAtSeconds: activeTimer.targetSeconds,
        });
        return;
      }
    }

    // 2. Trigger Overtime Heartbeat safety check when configured (> 0)
    if (
      preferences.autoOvertimeEnabled &&
      heartbeatSeconds > 0 &&
      decomposed.isOvertime &&
      decomposed.overtimeSeconds >= heartbeatSeconds &&
      !activeTimer.overtimeAlertAcknowledged &&
      !heartbeatAlertFiredRef.current
    ) {
      heartbeatAlertFiredRef.current = true;
      triggerOvertimeHeartbeat();
      playHeartbeatChime(preferences.soundEnabled);
      triggerHapticPattern(hapticEnabled, [150, 80, 150]);
    }

    // 3. Auto-pause if heartbeat is unacknowledged after 5 minutes
    if (
      heartbeatSeconds > 0 &&
      activeTimer.overtimeAlertStartedAt !== null &&
      !activeTimer.overtimeAlertAcknowledged &&
      nowMs - activeTimer.overtimeAlertStartedAt >= HEARTBEAT_AUTOPAUSE_MS
    ) {
      pauseTimer({
        countPause: false,
        capAtSeconds: activeTimer.targetSeconds + heartbeatSeconds,
      });
    }
  }, [
    activeTimer,
    nowMs,
    preferences.soundEnabled,
    preferences.autoOvertimeEnabled,
    heartbeatSeconds,
    hapticEnabled,
    triggerOvertimeHeartbeat,
    pauseTimer,
  ]);

  // ORB Behavioral Shield (45-second grace window on tab/app exit, controlled by preferences.orbShieldEnabled)
  useEffect(() => {
    if (
      !activeTimer ||
      activeTimer.pausedAt !== null ||
      !preferences.orbShieldEnabled
    ) {
      return;
    }

    const handleVisibilityChange = () => {
      if (document.hidden) {
        hiddenAtRef.current = Date.now();
        setTransientOrbState('grace_period');

        if (graceTimeoutRef.current !== null) {
          window.clearTimeout(graceTimeoutRef.current);
        }
        graceTimeoutRef.current = window.setTimeout(() => {
          setTransientOrbState('shield_broken');
        }, GRACE_WINDOW_SECONDS * 1000);
      } else if (hiddenAtRef.current !== null) {
        if (graceTimeoutRef.current !== null) {
          window.clearTimeout(graceTimeoutRef.current);
          graceTimeoutRef.current = null;
        }
        const awaySeconds = Math.max(
          1,
          Math.round((Date.now() - hiddenAtRef.current) / 1000),
        );
        hiddenAtRef.current = null;

        if (awaySeconds <= GRACE_WINDOW_SECONDS) {
          registerQuickLookup();
          setTransientOrbState(null);
          setShieldBanner({
            tone: 'ok',
            message: `Consulta rápida registrada (${awaySeconds}s) • Escudo intacto`,
          });
        } else {
          registerShieldBreak();
          playShieldWarningChime(preferences.soundEnabled);
          setTransientOrbState('shield_broken');
          setShieldBanner({
            tone: 'warn',
            message: `Saída de ${awaySeconds}s detectada • Escudo ORB quebrado`,
          });
          window.setTimeout(() => {
            setTransientOrbState(null);
          }, 6000);
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (graceTimeoutRef.current !== null) {
        window.clearTimeout(graceTimeoutRef.current);
        graceTimeoutRef.current = null;
      }
    };
  }, [
    activeTimer?.id,
    activeTimer?.pausedAt,
    preferences.orbShieldEnabled,
    preferences.soundEnabled,
    registerQuickLookup,
    registerShieldBreak,
    setTransientOrbState,
  ]);

  // Auto-hide shield banner after 6s
  useEffect(() => {
    if (!shieldBanner) return;
    const id = window.setTimeout(() => setShieldBanner(null), 6000);
    return () => window.clearTimeout(id);
  }, [shieldBanner]);

  if (!activeTimer) return null;

  const elapsedSeconds = computeElapsedTimerSeconds(activeTimer, nowMs);
  const decomposed = decomposeTimerSeconds(
    activeTimer.mode,
    activeTimer.targetSeconds,
    elapsedSeconds,
  );
  const isPaused = activeTimer.pausedAt !== null;
  const isHeartbeatVisible =
    activeTimer.overtimeAlertStartedAt !== null &&
    !activeTimer.overtimeAlertAcknowledged;

  const displayClock = decomposed.isOvertime
    ? `+${formatSecondsClock(decomposed.overtimeSeconds)}`
    : activeTimer.mode === 'countdown'
      ? formatSecondsClock(decomposed.remainingSeconds)
      : formatSecondsClock(decomposed.baseSeconds, true);

  // SVG Ring Geometry (strictly monotonic with wall-clock active ms)
  const ringRadius = 118;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const refWallMs =
    isPaused && activeTimer.pausedAt !== null ? activeTimer.pausedAt : nowMs;
  const exactActiveSeconds = Math.max(
    0,
    (refWallMs - activeTimer.startedAt - activeTimer.accumulatedPausedMs) /
      1000,
  );
  const stopwatchCycleSeconds = exactActiveSeconds % 60;
  const isStopwatchMinuteWrap =
    activeTimer.mode === 'stopwatch' && stopwatchCycleSeconds < 0.35;
  const ringProgressRatio =
    activeTimer.mode === 'countdown'
      ? decomposed.isOvertime
        ? 1
        : decomposed.progressRatio
      : stopwatchCycleSeconds / 60;
  const ringOffset = ringCircumference * (1 - ringProgressRatio);

  const handleOpenFinishModal = () => {
    const exactElapsed = computeElapsedTimerSeconds(activeTimer, Date.now());
    setFinishSnapshotSeconds(exactElapsed);
    if (activeTimer.pausedAt === null) {
      pauseTimer({ countPause: false });
    }
    setIsFocusMinimized(false);
    setIsFinishModalOpen(true);
  };

  // Minimized Floating Pill Bar (allows navigating Dia D / Radar while timer runs)
  if (isFocusMinimized) {
    return (
      <>
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 16 }}
          role="region"
          aria-label="Cronômetro em segundo plano"
          className="bento-card bento-card-glow fixed bottom-24 sm:bottom-24 lg:bottom-6 right-4 lg:right-8 z-20 px-3.5 py-2.5 rounded-full flex items-center gap-3 max-w-[calc(100vw-32px)]"
        >
          <span
            className="w-2.5 h-2.5 rounded-full shrink-0"
            style={{
              backgroundColor: resolvedSubject.color,
              boxShadow: `0 0 8px ${resolvedSubject.color}`,
            }}
            aria-hidden="true"
          />
          <div className="min-w-0">
            <div className="font-display-tabular text-sm font-bold text-[var(--text-primary)] leading-none">
              {displayClock}
            </div>
            <div className="text-[10px] text-[var(--text-secondary)] truncate max-w-[140px] mt-0.5">
              {isRemoteHandoffActive ? 'Handoff Ativo · ' : ''}
              {decomposed.isOvertime ? 'Overtime · ' : ''}
              {resolvedSubject.name}
            </div>
          </div>

          <button
            type="button"
            onClick={() => (isPaused ? resumeTimer() : pauseTimer())}
            aria-label={isPaused ? 'Retomar foco' : 'Pausar foco'}
            className="bento-subcard w-9 h-9 rounded-full flex items-center justify-center text-[var(--text-primary)] cursor-pointer shrink-0"
          >
            {isPaused ? (
              <Play className="w-3.5 h-3.5" />
            ) : (
              <Pause className="w-3.5 h-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setIsFocusMinimized(false)}
            aria-label="Expandir tela de foco"
            className="px-3 h-9 rounded-full text-xs font-semibold flex items-center gap-1.5 cursor-pointer shrink-0"
            style={{
              background: 'var(--accent-gradient)',
              color: 'var(--accent-primary-contrast)',
            }}
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span>Expandir</span>
          </button>
        </motion.div>

        <SessionCompleteModal
          isOpen={isFinishModalOpen}
          timer={activeTimer}
          subject={resolvedSubject}
          initialTotalSeconds={finishSnapshotSeconds}
          onSave={(sec, focus) => {
            completeActiveTimer(sec, focus);
            setIsFinishModalOpen(false);
          }}
          onDiscard={() => {
            discardActiveTimer();
            setIsFinishModalOpen(false);
          }}
          onBackToFocus={() => setIsFinishModalOpen(false)}
        />
      </>
    );
  }

  return (
    <>
      <motion.div
        initial={{ opacity: 0, scale: 0.99 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.99 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        role="region"
        aria-label="Modo Foco Imersivo"
        className="fixed inset-0 z-[60] flex flex-col justify-between overflow-y-auto px-4 sm:px-8 py-5 sm:py-7 safe-pt safe-pb"
        style={{
          backgroundColor: oledPure ? '#000000' : 'var(--bg-canvas)',
          backgroundImage: oledPure ? 'none' : 'var(--canvas-aura)',
        }}
      >
        {/* Top Bar: Subject + Mode + OLED + Minimize */}
        <header className="max-w-5xl w-full mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <div className="bento-subcard px-3.5 py-2 rounded-full inline-flex items-center gap-2.5 min-w-0">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{
                  backgroundColor: resolvedSubject.color,
                  boxShadow: `0 0 10px ${resolvedSubject.color}`,
                }}
                aria-hidden="true"
              />
              <span className="font-display text-sm font-semibold text-[var(--text-primary)] truncate max-w-[170px] sm:max-w-xs">
                {resolvedSubject.name}
              </span>
              <span className="text-xs text-[var(--text-secondary)] shrink-0">
                ·{' '}
                {activeTimer.mode === 'stopwatch'
                  ? 'Cronômetro Livre'
                  : `Bloco ${Math.round(activeTimer.targetSeconds / 60)}m`}
              </span>
            </div>

            {isRemoteHandoffActive && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold border border-[var(--accent-lime-text)]/45 bg-[var(--accent-lime-soft)] text-[var(--accent-lime-text)] shrink-0">
                <Cloud className="w-3.5 h-3.5 shrink-0" />
                <span>
                  Sincronizado ao vivo ·{' '}
                  {remoteHandoffDeviceLabel || 'Outro dispositivo'}
                </span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setOledPure((prev) => !prev)}
              aria-pressed={oledPure}
              className="bento-subcard min-h-[44px] px-3.5 rounded-[14px] inline-flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)] cursor-pointer hover:border-[var(--border-specular)] transition-colors"
            >
              {oledPure ? (
                <Sun className="w-3.5 h-3.5 text-[var(--accent-lime-text)]" />
              ) : (
                <Moon className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
              )}
              <span>{oledPure ? 'Atmosfera' : 'OLED Puro'}</span>
            </button>

            <button
              type="button"
              onClick={() => setIsFocusMinimized(true)}
              aria-label="Minimizar Modo Foco"
              className="bento-subcard min-h-[44px] px-3.5 rounded-[14px] inline-flex items-center gap-2 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer transition-colors"
            >
              <Minimize2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Minimizar</span>
            </button>
          </div>
        </header>

        {/* Center: Status Badge + Giant Luminous SVG Ring + ORB Mascot */}
        <main className="max-w-3xl w-full mx-auto my-auto py-6 flex flex-col items-center text-center gap-5">
          {/* Overtime / Paused / Active Focus Pill */}
          <div className="flex flex-wrap items-center justify-center gap-2">
            {decomposed.isOvertime ? (
              <span
                className="px-4 py-1.5 rounded-full text-xs font-bold tracking-[0.08em] uppercase border"
                style={{
                  backgroundColor: 'var(--accent-lime-soft)',
                  borderColor: 'var(--accent-lime-text)',
                  color: 'var(--accent-lime-text)',
                }}
              >
                OVERTIME • TEMPO ADICIONAL
              </span>
            ) : (
              <span className="bento-subcard px-4 py-1.5 rounded-full text-xs font-semibold tracking-[0.06em] uppercase text-[var(--text-secondary)]">
                {isPaused
                  ? activeTimer.mode === 'countdown' &&
                    !preferences.autoOvertimeEnabled &&
                    decomposed.remainingSeconds === 0
                    ? 'Bloco Concluído · 00:00'
                    : 'Sessão Pausada'
                  : activeTimer.mode === 'countdown'
                    ? 'Contagem Regressiva Ativa'
                    : 'Cronômetro Progressivo'}
              </span>
            )}
          </div>

          {/* 30-Minute Overtime Heartbeat Safety Alert */}
          <AnimatePresence>
            {isHeartbeatVisible && (
              <motion.div
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                role="alert"
                className="bento-subcard bento-card-glow w-full max-w-xl p-4 rounded-[20px] flex flex-col sm:flex-row items-center justify-between gap-3 text-left"
              >
                <div className="text-xs sm:text-sm text-[var(--text-primary)] leading-snug">
                  <strong className="font-semibold">
                    Você está há {preferences.overtimeHeartbeatMinutes} min em Tempo Adicional.
                  </strong>{' '}
                  Ainda está estudando? (Pausa automática em 5 min sem resposta)
                </div>
                <TactileButton
                  onClick={acknowledgeOvertimeHeartbeat}
                  className="px-4 rounded-[14px] text-xs font-semibold inline-flex items-center gap-1.5 shrink-0"
                  style={{
                    background: 'var(--accent-gradient)',
                    color: 'var(--accent-primary-contrast)',
                  }}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Continuar Foco</span>
                </TactileButton>
              </motion.div>
            )}
          </AnimatePresence>

          {/* ORB Shield Toast Feedback */}
          <AnimatePresence>
            {shieldBanner && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                role="status"
                className="bento-subcard px-4 py-2.5 rounded-full inline-flex items-center gap-2 text-xs font-medium"
                style={{
                  borderColor:
                    shieldBanner.tone === 'ok'
                      ? 'var(--accent-lime-text)'
                      : 'var(--accent-coral)',
                  color:
                    shieldBanner.tone === 'ok'
                      ? 'var(--accent-lime-text)'
                      : 'var(--accent-coral)',
                }}
              >
                {shieldBanner.tone === 'ok' ? (
                  <ShieldCheck className="w-4 h-4 shrink-0" />
                ) : (
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                )}
                <span>{shieldBanner.message}</span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Giant Luminous Timer Ring */}
          <div className="relative w-[276px] h-[276px] sm:w-[320px] sm:h-[320px] flex items-center justify-center">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-4 rounded-full opacity-55"
              style={{
                background: decomposed.isOvertime
                  ? 'radial-gradient(circle, var(--accent-lime-soft) 0%, transparent 72%)'
                  : 'radial-gradient(circle, var(--accent-glow) 0%, transparent 72%)',
              }}
            />

            <svg
              viewBox="0 0 280 280"
              className="w-full h-full -rotate-90 overflow-visible relative z-10"
              aria-hidden="true"
            >
              <defs>
                <linearGradient
                  id="focusPrimaryRing"
                  x1="0%"
                  y1="0%"
                  x2="100%"
                  y2="100%"
                >
                  <stop offset="0%" stopColor="var(--accent-primary)" />
                  <stop offset="100%" stopColor="var(--accent-primary-end)" />
                </linearGradient>
                <linearGradient
                  id="focusOvertimeRing"
                  x1="0%"
                  y1="0%"
                  x2="100%"
                  y2="100%"
                >
                  <stop offset="0%" stopColor="var(--accent-secondary)" />
                  <stop offset="100%" stopColor="var(--accent-lime)" />
                </linearGradient>
              </defs>
              <circle
                cx="140"
                cy="140"
                r={ringRadius}
                fill="none"
                stroke="var(--ring-track)"
                strokeWidth="12"
              />
              <circle
                cx="140"
                cy="140"
                r={ringRadius}
                fill="none"
                stroke={
                  decomposed.isOvertime
                    ? 'url(#focusOvertimeRing)'
                    : 'url(#focusPrimaryRing)'
                }
                strokeWidth="12"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
                style={{
                  transition: isStopwatchMinuteWrap
                    ? 'none'
                    : 'stroke-dashoffset 200ms linear',
                  filter: decomposed.isOvertime
                    ? 'drop-shadow(0 0 12px var(--accent-lime-soft))'
                    : 'drop-shadow(0 0 12px var(--accent-glow))',
                }}
              />
            </svg>

            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center px-6">
              <div
                data-testid="focus-timer-clock"
                className={`font-display-tabular text-5xl sm:text-7xl font-bold leading-none ${
                  decomposed.isOvertime
                    ? 'text-[var(--accent-lime-text)]'
                    : 'text-[var(--text-primary)]'
                }`}
              >
                {displayClock}
              </div>

              {decomposed.isOvertime ? (
                <div className="mt-2.5 font-display-tabular text-xs font-medium text-[var(--text-secondary)]">
                  Base {formatSecondsClock(decomposed.baseSeconds)} · Total{' '}
                  {formatSecondsClock(decomposed.totalSeconds)}
                </div>
              ) : (
                <div className="mt-2.5 font-display-tabular text-xs font-medium text-[var(--text-secondary)]">
                  {activeTimer.pauseCount > 0
                    ? `${activeTimer.pauseCount} pausa(s) · `
                    : ''}
                  {preferences.orbShieldEnabled
                    ? 'Escudo ORB ativo'
                    : 'Escudo ORB pausado'}
                </div>
              )}
            </div>
          </div>

          {/* Embedded Reactive ORB Mascot */}
          <OrbMascot />
        </main>

        {/* Bottom Tactile Action Bar (min-h-[56px]) */}
        <footer className="max-w-lg w-full mx-auto flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <TactileButton
            onClick={() => (isPaused ? resumeTimer() : pauseTimer())}
            className="bento-subcard flex-1 min-h-[56px] px-5 rounded-[18px] text-sm font-semibold text-[var(--text-primary)] inline-flex items-center justify-center gap-2 hover:border-[var(--border-specular)]"
          >
            {isPaused ? (
              <>
                <Play className="w-4 h-4 text-[var(--accent-lime-text)]" />
                <span>Retomar Foco</span>
              </>
            ) : (
              <>
                <Pause className="w-4 h-4 text-[var(--accent-primary)]" />
                <span>Pausar</span>
              </>
            )}
          </TactileButton>

          <TactileButton
            onClick={handleOpenFinishModal}
            className="flex-1 min-h-[56px] px-6 rounded-[18px] text-sm font-semibold inline-flex items-center justify-center gap-2"
            style={{
              background: 'var(--accent-gradient)',
              color: 'var(--accent-primary-contrast)',
              boxShadow: '0 12px 28px -10px var(--accent-glow)',
            }}
          >
            <Square className="w-4 h-4 fill-current" />
            <span>Encerrar & Salvar Bloco</span>
          </TactileButton>
        </footer>
      </motion.div>

      <SessionCompleteModal
        isOpen={isFinishModalOpen}
        timer={activeTimer}
        subject={resolvedSubject}
        initialTotalSeconds={finishSnapshotSeconds}
        onSave={(sec, focus) => {
          completeActiveTimer(sec, focus);
          setIsFinishModalOpen(false);
        }}
        onDiscard={() => {
          discardActiveTimer();
          setIsFinishModalOpen(false);
        }}
        onBackToFocus={() => setIsFinishModalOpen(false)}
      />
    </>
  );
}
