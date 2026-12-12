import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type {
  ActiveTimerState,
  AtmosphereId,
  CircadianSlot,
  ExamProject,
  OrbState,
  PriorityLevel,
  StudySession,
  Subject,
  SubjectiveFocusScore,
  TabId,
  ThemeMode,
  TimerMode,
  UserSettings,
  WeeklyPulseDay,
} from '../types/kronos';
import {
  createInitialExamProjects,
  createInitialSessions,
  INITIAL_SETTINGS,
  INITIAL_SUBJECTS,
} from '../data/seedData';
import {
  ATMOSPHERE_MAP,
  type AtmosphereMeta,
  calculateRealQuality,
  computeCircadianSlotsFromSessions,
  computeStreakDaysFromSessions,
  computeSubjectAggregates,
  computeTodayTotalsFromSessions,
  computeWeeklyPulseFromSessions,
  deriveShortCode,
  formatLiveTimerTitle,
  getAtmosphereBaseTheme,
  getDaysRemaining,
  getThemeMetaColor,
  isValidAtmosphereId,
  toLocalIsoDate,
} from '../utils/telemetry';

const ATMOSPHERE_STORAGE_KEY = 'kronos.atmosphere';
const SESSIONS_STORAGE_KEY = 'kronos_sessions_v1';
const ACTIVE_TIMER_STORAGE_KEY = 'kronos_active_timer_v1';
const SUBJECTS_STORAGE_KEY = 'kronos_subjects_v1';
const EXAMS_STORAGE_KEY = 'kronos_exams_v1';
const SETTINGS_STORAGE_KEY = 'kronos_settings_v1';

interface AddSubjectPayload {
  name: string;
  color: string;
  priority: PriorityLevel;
}

interface AddExamPayload {
  title: string;
  subtitle: string;
  targetDate: string;
  subjectIds: string[];
}

interface AppContextValue {
  activeTab: TabId;
  setActiveTab: (tab: TabId) => void;
  atmosphere: AtmosphereId;
  activeAtmosphereMeta: AtmosphereMeta;
  setAtmosphere: (atmosphere: AtmosphereId) => void;
  theme: ThemeMode;
  setTheme: (theme: ThemeMode) => void;
  toggleTheme: () => void;
  subjects: Subject[];
  selectedSubjectId: string;
  setSelectedSubjectId: (id: string) => void;
  selectedSubject: Subject;
  addSubject: (payload: AddSubjectPayload) => Subject;
  updateSubjectPriority: (subjectId: string, priority: PriorityLevel) => void;
  examProjects: ExamProject[];
  activeExamId: string;
  setActiveExamId: (id: string) => void;
  activeExam: ExamProject;
  addExamProject: (payload: AddExamPayload) => ExamProject;
  settings: UserSettings;
  updateSettings: (partial: Partial<UserSettings>) => void;
  isSettingsOpen: boolean;
  setIsSettingsOpen: (open: boolean) => void;
  sessions: StudySession[];
  activeTimer: ActiveTimerState | null;
  activeTimerSubject: Subject;
  isFocusMinimized: boolean;
  setIsFocusMinimized: (minimized: boolean) => void;
  startTimer: (subjectId: string, mode: TimerMode, targetMinutes?: number) => void;
  pauseTimer: (options?: { countPause?: boolean; capAtSeconds?: number }) => void;
  resumeTimer: () => void;
  triggerOvertimeHeartbeat: () => void;
  acknowledgeOvertimeHeartbeat: () => void;
  registerQuickLookup: () => void;
  registerShieldBreak: () => void;
  discardActiveTimer: () => void;
  completeActiveTimer: (
    adjustedTotalSeconds: number,
    subjectiveFocus: SubjectiveFocusScore,
  ) => StudySession | null;
  todayTotalSeconds: number;
  todayEffectiveSeconds: number;
  todayStudiedMinutes: number;
  dailyGoalProgress: number;
  isGoalReached: boolean;
  orbState: OrbState;
  setTransientOrbState: (state: OrbState | null) => void;
  orbPulseNonce: number;
  triggerOrbPulse: () => void;
  streakDays: number;
  weeklyPulse: WeeklyPulseDay[];
  circadianSlots: CircadianSlot[];
}

const AppContext = createContext<AppContextValue | null>(null);

function safeReadJson<T>(key: string, fallback: () => T): T {
  if (typeof window === 'undefined') return fallback();
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback();
    const parsed = JSON.parse(raw) as T;
    return parsed ?? fallback();
  } catch {
    return fallback();
  }
}

function safeWriteJson(key: string, value: unknown): void {
  if (typeof window === 'undefined') return;
  try {
    if (value === null) {
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, JSON.stringify(value));
    }
  } catch {
    // Ignore storage write errors in restricted environments
  }
}

function readPersistedAtmosphere(): AtmosphereId {
  if (typeof window === 'undefined') return 'obsidian-coral';
  try {
    const stored = window.localStorage.getItem(ATMOSPHERE_STORAGE_KEY);
    if (isValidAtmosphereId(stored)) return stored;
  } catch {
    // Ignore storage errors
  }
  return 'obsidian-coral';
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [activeTab, setActiveTab] = useState<TabId>('hoje');
  const [atmosphere, setAtmosphereState] = useState<AtmosphereId>(
    readPersistedAtmosphere,
  );

  const [rawSubjects, setRawSubjects] = useState<Subject[]>(() =>
    safeReadJson<Subject[]>(SUBJECTS_STORAGE_KEY, () => INITIAL_SUBJECTS),
  );
  const [selectedSubjectId, setSelectedSubjectIdState] = useState<string>(
    () => rawSubjects[0]?.id ?? INITIAL_SUBJECTS[0].id,
  );

  const [examProjects, setExamProjects] = useState<ExamProject[]>(() =>
    safeReadJson<ExamProject[]>(EXAMS_STORAGE_KEY, () =>
      createInitialExamProjects(),
    ),
  );
  const [activeExamId, setActiveExamId] = useState<string>(
    () => examProjects[0]?.id ?? 'exam-residencia',
  );

  const [settings, setSettings] = useState<UserSettings>(() =>
    safeReadJson<UserSettings>(SETTINGS_STORAGE_KEY, () => INITIAL_SETTINGS),
  );

  const [sessions, setSessions] = useState<StudySession[]>(() => {
    const existing = safeReadJson<StudySession[] | null>(
      SESSIONS_STORAGE_KEY,
      () => null,
    );
    if (Array.isArray(existing) && existing.length > 0) {
      return existing;
    }
    const seeded = createInitialSessions(new Date());
    safeWriteJson(SESSIONS_STORAGE_KEY, seeded);
    return seeded;
  });

  const [activeTimer, setActiveTimer] = useState<ActiveTimerState | null>(() =>
    safeReadJson<ActiveTimerState | null>(
      ACTIVE_TIMER_STORAGE_KEY,
      () => null,
    ),
  );
  const [isFocusMinimized, setIsFocusMinimized] = useState<boolean>(false);

  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [transientOrbState, setTransientOrbState] = useState<OrbState | null>(
    null,
  );
  const [celebrationActive, setCelebrationActive] = useState<boolean>(false);
  const [orbPulseNonce, setOrbPulseNonce] = useState<number>(0);

  const theme = getAtmosphereBaseTheme(atmosphere);
  const activeAtmosphereMeta = ATMOSPHERE_MAP[atmosphere];

  // Persist core stores safely
  useEffect(() => {
    safeWriteJson(SESSIONS_STORAGE_KEY, sessions);
  }, [sessions]);

  useEffect(() => {
    safeWriteJson(ACTIVE_TIMER_STORAGE_KEY, activeTimer);
  }, [activeTimer]);

  useEffect(() => {
    safeWriteJson(SUBJECTS_STORAGE_KEY, rawSubjects);
  }, [rawSubjects]);

  useEffect(() => {
    safeWriteJson(EXAMS_STORAGE_KEY, examProjects);
  }, [examProjects]);

  useEffect(() => {
    safeWriteJson(SETTINGS_STORAGE_KEY, settings);
  }, [settings]);

  const setAtmosphere = useCallback((next: AtmosphereId) => {
    setAtmosphereState(next);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(ATMOSPHERE_STORAGE_KEY, next);
      } catch {
        // Ignore storage write errors
      }
    }
  }, []);

  const setTheme = useCallback(
    (nextTheme: ThemeMode) => {
      setAtmosphere(
        nextTheme === 'light' ? 'alabaster-studio' : 'obsidian-coral',
      );
    },
    [setAtmosphere],
  );

  // Sync data-atmosphere, `.light`/`.dark` class on root <html> + dynamic browser <meta name="theme-color">
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.atmosphere = atmosphere;
    if (theme === 'light') {
      root.classList.add('light');
      root.classList.remove('dark');
    } else {
      root.classList.remove('light');
      root.classList.add('dark');
    }

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', getThemeMetaColor(atmosphere));
    }
  }, [atmosphere, theme]);

  const toggleTheme = useCallback(() => {
    setAtmosphere(theme === 'dark' ? 'alabaster-studio' : 'obsidian-coral');
  }, [theme, setAtmosphere]);

  const triggerOrbPulse = useCallback(() => {
    setOrbPulseNonce((prev) => prev + 1);
  }, []);

  const setSelectedSubjectId = useCallback((id: string) => {
    setSelectedSubjectIdState(id);
  }, []);

  // Derive subjects reactively from sessions[]
  const subjects = useMemo(
    () => computeSubjectAggregates(rawSubjects, sessions, new Date()),
    [rawSubjects, sessions],
  );

  const selectedSubject = useMemo(
    () => subjects.find((s) => s.id === selectedSubjectId) ?? subjects[0],
    [subjects, selectedSubjectId],
  );

  const activeTimerSubject = useMemo(() => {
    if (!activeTimer) return selectedSubject;
    return (
      subjects.find((s) => s.id === activeTimer.subjectId) ?? selectedSubject
    );
  }, [activeTimer, subjects, selectedSubject]);

  const activeExam = useMemo(
    () => examProjects.find((e) => e.id === activeExamId) ?? examProjects[0],
    [examProjects, activeExamId],
  );

  const addSubject = useCallback((payload: AddSubjectPayload): Subject => {
    const id = `sub-${Date.now().toString(36)}-${Math.random()
      .toString(36)
      .slice(2, 6)}`;
    const newSubject: Subject = {
      id,
      name: payload.name.trim(),
      shortCode: deriveShortCode(payload.name),
      color: payload.color,
      priority: payload.priority,
      weeklyMinutes: 0,
      targetSharePercent: 15,
      consistencyPercent: 100,
      sessionsCount: 0,
    };
    setRawSubjects((prev) => [...prev, newSubject]);
    setSelectedSubjectIdState(id);
    return newSubject;
  }, []);

  const updateSubjectPriority = useCallback(
    (subjectId: string, priority: PriorityLevel) => {
      setRawSubjects((prev) =>
        prev.map((s) => (s.id === subjectId ? { ...s, priority } : s)),
      );
    },
    [],
  );

  const addExamProject = useCallback(
    (payload: AddExamPayload): ExamProject => {
      const id = `exam-${Date.now().toString(36)}`;
      const chosenIds =
        payload.subjectIds.length > 0
          ? payload.subjectIds
          : subjects.slice(0, 3).map((s) => s.id);
      const evenWeight = Math.floor(100 / chosenIds.length);
      const remainder = 100 - evenWeight * chosenIds.length;

      const newExam: ExamProject = {
        id,
        title: payload.title.trim(),
        subtitle:
          payload.subtitle.trim() || 'Ciclo estruturado de preparação',
        targetDate: payload.targetDate,
        allocations: chosenIds.map((subjectId, idx) => ({
          subjectId,
          weightPercent: evenWeight + (idx === 0 ? remainder : 0),
          completedHours: 0,
          targetHours: 16,
        })),
      };
      setExamProjects((prev) => [newExam, ...prev]);
      setActiveExamId(id);
      return newExam;
    },
    [subjects],
  );

  const updateSettings = useCallback((partial: Partial<UserSettings>) => {
    setSettings((prev) => ({ ...prev, ...partial }));
  }, []);

  // ========================================================================
  // Real-Time Timer Actions
  // ========================================================================

  const startTimer = useCallback(
    (subjectId: string, mode: TimerMode, targetMinutes?: number) => {
      const resolvedMinutes =
        mode === 'countdown'
          ? Math.max(1, targetMinutes ?? settings.defaultTimerMinutes)
          : 0;
      const timer: ActiveTimerState = {
        id: `timer-${Date.now().toString(36)}`,
        subjectId,
        mode,
        targetSeconds: resolvedMinutes * 60,
        startedAt: Date.now(),
        pausedAt: null,
        accumulatedPausedMs: 0,
        pauseCount: 0,
        quickLookups: 0,
        shieldBreaks: 0,
        overtimeAlertAcknowledged: false,
        overtimeAlertStartedAt: null,
      };
      setSelectedSubjectIdState(subjectId);
      setActiveTimer(timer);
      setIsFocusMinimized(false);
      setTransientOrbState(null);
      setOrbPulseNonce((n) => n + 1);
    },
    [settings.defaultTimerMinutes],
  );

  const pauseTimer = useCallback(
    (options?: { countPause?: boolean; capAtSeconds?: number }) => {
      const countPause = options?.countPause ?? true;
      const capAtSeconds = options?.capAtSeconds;
      setActiveTimer((prev) => {
        if (!prev || prev.pausedAt !== null) return prev;
        const pausedAt =
          capAtSeconds !== undefined
            ? prev.startedAt + prev.accumulatedPausedMs + capAtSeconds * 1000
            : Date.now();
        return {
          ...prev,
          pausedAt,
          pauseCount: countPause ? prev.pauseCount + 1 : prev.pauseCount,
        };
      });
    },
    [],
  );

  const resumeTimer = useCallback(() => {
    setActiveTimer((prev) => {
      if (!prev || prev.pausedAt === null) return prev;
      const pausedDuration = Math.max(0, Date.now() - prev.pausedAt);
      return {
        ...prev,
        pausedAt: null,
        accumulatedPausedMs: prev.accumulatedPausedMs + pausedDuration,
      };
    });
  }, []);

  const triggerOvertimeHeartbeat = useCallback(() => {
    setActiveTimer((prev) => {
      if (
        !prev ||
        prev.overtimeAlertAcknowledged ||
        prev.overtimeAlertStartedAt !== null
      ) {
        return prev;
      }
      return {
        ...prev,
        overtimeAlertStartedAt: Date.now(),
      };
    });
  }, []);

  const acknowledgeOvertimeHeartbeat = useCallback(() => {
    setActiveTimer((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        overtimeAlertAcknowledged: true,
        overtimeAlertStartedAt: null,
      };
    });
    setTransientOrbState(null);
  }, []);

  const registerQuickLookup = useCallback(() => {
    setActiveTimer((prev) =>
      prev ? { ...prev, quickLookups: prev.quickLookups + 1 } : prev,
    );
  }, []);

  const registerShieldBreak = useCallback(() => {
    setActiveTimer((prev) =>
      prev ? { ...prev, shieldBreaks: prev.shieldBreaks + 1 } : prev,
    );
  }, []);

  const discardActiveTimer = useCallback(() => {
    setActiveTimer(null);
    setIsFocusMinimized(false);
    setTransientOrbState(null);
  }, []);

  const completeActiveTimer = useCallback(
    (
      adjustedTotalSeconds: number,
      subjectiveFocus: SubjectiveFocusScore,
    ): StudySession | null => {
      if (!activeTimer) return null;

      const safeTotalSeconds = Math.max(1, Math.round(adjustedTotalSeconds));
      const plannedSeconds = activeTimer.targetSeconds;
      const baseSeconds =
        activeTimer.mode === 'countdown'
          ? Math.min(safeTotalSeconds, plannedSeconds)
          : safeTotalSeconds;
      const overtimeSeconds =
        activeTimer.mode === 'countdown'
          ? Math.max(0, safeTotalSeconds - plannedSeconds)
          : 0;

      const quality = calculateRealQuality({
        pauseCount: activeTimer.pauseCount,
        shieldBreaks: activeTimer.shieldBreaks,
        overtimeSeconds,
        mode: activeTimer.mode,
        subjectiveFocus,
      });

      const startDate = new Date(activeTimer.startedAt);
      const wallEndMs = activeTimer.pausedAt ?? Date.now();
      const endDate = new Date(
        Math.max(wallEndMs, activeTimer.startedAt + safeTotalSeconds * 1000),
      );

      const newSession: StudySession = {
        id: `sess-${Date.now().toString(36)}-${Math.random()
          .toString(36)
          .slice(2, 6)}`,
        subjectId: activeTimer.subjectId,
        mode: activeTimer.mode,
        startedAt: startDate.toISOString(),
        endedAt: endDate.toISOString(),
        hourOfDay: startDate.getHours(),
        dayOfWeek: startDate.getDay(),
        plannedSeconds,
        baseSeconds,
        overtimeSeconds,
        totalSeconds: safeTotalSeconds,
        pauseCount: activeTimer.pauseCount,
        quickLookups: activeTimer.quickLookups,
        shieldBreaks: activeTimer.shieldBreaks,
        subjectiveFocus,
        realQuality: quality.realQuality,
        effectiveSeconds: Math.round(safeTotalSeconds * quality.realQuality),
      };

      const addedHours = Number((safeTotalSeconds / 3600).toFixed(2));
      setSessions((prev) => [...prev, newSession]);
      setExamProjects((prev) =>
        prev.map((exam) => ({
          ...exam,
          allocations: exam.allocations.map((alloc) =>
            alloc.subjectId === activeTimer.subjectId
              ? {
                  ...alloc,
                  completedHours: Number(
                    (alloc.completedHours + addedHours).toFixed(2),
                  ),
                }
              : alloc,
          ),
        })),
      );

      setActiveTimer(null);
      setIsFocusMinimized(false);
      setTransientOrbState(null);
      setCelebrationActive(true);
      setOrbPulseNonce((n) => n + 1);

      return newSession;
    },
    [activeTimer],
  );

  // End post-session celebration badge after 7 seconds
  useEffect(() => {
    if (!celebrationActive) return;
    const timeout = window.setTimeout(() => {
      setCelebrationActive(false);
    }, 7000);
    return () => window.clearTimeout(timeout);
  }, [celebrationActive]);

  // ========================================================================
  // Reactive Telemetry Metrics derived from sessions[]
  // ========================================================================

  const now = new Date();
  const todayTotals = useMemo(
    () => computeTodayTotalsFromSessions(sessions, now),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sessions],
  );

  const todayTotalSeconds = todayTotals.todayTotalSeconds;
  const todayEffectiveSeconds = todayTotals.todayEffectiveSeconds;
  const todayStudiedMinutes = todayTotals.todayTotalMinutes;
  const dailyGoalProgress =
    todayTotalSeconds / Math.max(1, settings.dailyGoalMinutes * 60);
  const isGoalReached = dailyGoalProgress >= 1.0;

  const weeklyPulse = useMemo(
    () =>
      computeWeeklyPulseFromSessions(
        sessions,
        settings.dailyGoalMinutes,
        new Date(),
      ),
    [sessions, settings.dailyGoalMinutes],
  );

  const circadianSlots = useMemo(
    () => computeCircadianSlotsFromSessions(sessions),
    [sessions],
  );

  const streakDays = useMemo(
    () => computeStreakDaysFromSessions(sessions, new Date()),
    [sessions],
  );

  // Reactive 7-state ORB resolution
  const orbState = useMemo<OrbState>(() => {
    if (transientOrbState) return transientOrbState;
    if (celebrationActive || isGoalReached) return 'goal_completed';
    if (activeTimer) {
      if (
        activeTimer.overtimeAlertStartedAt !== null &&
        !activeTimer.overtimeAlertAcknowledged
      ) {
        return 'overtime_checkin';
      }
      if (activeTimer.shieldBreaks > 0 && activeTimer.pausedAt === null) {
        return 'focus';
      }
      return activeTimer.pausedAt === null ? 'focus' : 'idle';
    }

    const todayIso = toLocalIsoDate(new Date());
    const daysLeft = getDaysRemaining(activeExam.targetDate, todayIso);
    const totalDone = activeExam.allocations.reduce(
      (s, a) => s + a.completedHours,
      0,
    );
    const totalReq = activeExam.allocations.reduce(
      (s, a) => s + a.targetHours,
      0,
    );
    const pct = totalReq > 0 ? (totalDone / totalReq) * 100 : 100;
    if (daysLeft <= 7 && pct < 85) {
      return 'dday_alert';
    }
    return 'idle';
  }, [
    transientOrbState,
    celebrationActive,
    isGoalReached,
    activeTimer,
    activeExam,
  ]);

  // Live document.title ticker whenever a focus session is active
  useEffect(() => {
    if (!activeTimer) {
      document.title = 'KRONOS • Cockpit';
      return;
    }

    const updateTitle = () => {
      document.title = formatLiveTimerTitle(
        activeTimer,
        activeTimerSubject.name,
        Date.now(),
      );
    };

    updateTitle();
    if (activeTimer.pausedAt !== null) return;

    const id = window.setInterval(updateTitle, 1000);
    return () => window.clearInterval(id);
  }, [activeTimer, activeTimerSubject.name]);

  const value = useMemo<AppContextValue>(
    () => ({
      activeTab,
      setActiveTab,
      atmosphere,
      activeAtmosphereMeta,
      setAtmosphere,
      theme,
      setTheme,
      toggleTheme,
      subjects,
      selectedSubjectId,
      setSelectedSubjectId,
      selectedSubject,
      addSubject,
      updateSubjectPriority,
      examProjects,
      activeExamId,
      setActiveExamId,
      activeExam,
      addExamProject,
      settings,
      updateSettings,
      isSettingsOpen,
      setIsSettingsOpen,
      sessions,
      activeTimer,
      activeTimerSubject,
      isFocusMinimized,
      setIsFocusMinimized,
      startTimer,
      pauseTimer,
      resumeTimer,
      triggerOvertimeHeartbeat,
      acknowledgeOvertimeHeartbeat,
      registerQuickLookup,
      registerShieldBreak,
      discardActiveTimer,
      completeActiveTimer,
      todayTotalSeconds,
      todayEffectiveSeconds,
      todayStudiedMinutes,
      dailyGoalProgress,
      isGoalReached,
      orbState,
      setTransientOrbState,
      orbPulseNonce,
      triggerOrbPulse,
      streakDays,
      weeklyPulse,
      circadianSlots,
    }),
    [
      activeTab,
      atmosphere,
      activeAtmosphereMeta,
      setAtmosphere,
      theme,
      setTheme,
      toggleTheme,
      subjects,
      selectedSubjectId,
      setSelectedSubjectId,
      selectedSubject,
      addSubject,
      updateSubjectPriority,
      examProjects,
      activeExamId,
      activeExam,
      addExamProject,
      settings,
      updateSettings,
      isSettingsOpen,
      sessions,
      activeTimer,
      activeTimerSubject,
      isFocusMinimized,
      startTimer,
      pauseTimer,
      resumeTimer,
      triggerOvertimeHeartbeat,
      acknowledgeOvertimeHeartbeat,
      registerQuickLookup,
      registerShieldBreak,
      discardActiveTimer,
      completeActiveTimer,
      todayTotalSeconds,
      todayEffectiveSeconds,
      todayStudiedMinutes,
      dailyGoalProgress,
      isGoalReached,
      orbState,
      orbPulseNonce,
      triggerOrbPulse,
      streakDays,
      weeklyPulse,
      circadianSlots,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp deve ser utilizado dentro de AppProvider');
  }
  return ctx;
}
