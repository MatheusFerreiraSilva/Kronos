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
  DDayProject,
  DDayProjectComputed,
  DDaySubjectAllocation,
  OrbState,
  PriorityLevel,
  StudySession,
  Subject,
  SubjectAnalyticsKPI,
  SubjectiveFocusScore,
  TabId,
  ThemeMode,
  TimerMode,
  UserPreferences,
  UserSettings,
  WeeklyPulseDay,
} from '../types/kronos';
import {
  createInitialDDayProjects,
  createInitialSessions,
  INITIAL_SUBJECTS,
} from '../data/seedData';
import { unlockAudioContext } from '../utils/soundEngine';
import {
  DEFAULT_USER_PREFERENCES,
  DISABLE_SEED_STORAGE_KEY,
  filterOutDemoData,
  normalizePreferences,
  PREFERENCES_STORAGE_KEY,
  preferencesToLegacySettings,
  serializeBackupPayload,
  validateAndParseBackupJSON,
  type BackupImportResult,
} from '../utils/backupAndReset';
import {
  ATMOSPHERE_MAP,
  type AtmosphereMeta,
  calculateRealQuality,
  computeAllDDayProjects,
  computeCircadianSlotsFromSessions,
  computeStreakDaysFromSessions,
  computeSubjectAggregates,
  computeSubjectAnalyticsKPIs,
  computeTodayTotalsFromSessions,
  computeWeeklyPulseFromSessions,
  deriveShortCode,
  evaluateCriticalDDayAlert,
  formatLiveTimerTitle,
  getAtmosphereBaseTheme,
  getThemeMetaColor,
  priorityLevelToSubjectPriority,
} from '../utils/telemetry';

const ATMOSPHERE_STORAGE_KEY = 'kronos.atmosphere';
const SESSIONS_STORAGE_KEY = 'kronos_sessions_v1';
const ACTIVE_TIMER_STORAGE_KEY = 'kronos_active_timer_v1';
const SUBJECTS_STORAGE_KEY = 'kronos_subjects_v1';
const DDAY_STORAGE_KEY = 'kronos_dday_v1';
const SETTINGS_STORAGE_KEY = 'kronos_settings_v1';

interface AddSubjectPayload {
  name: string;
  color: string;
  priority: PriorityLevel;
  weeklyGoalMinutes?: number;
}

interface UpdateSubjectPayload {
  name?: string;
  color?: string;
  priority?: PriorityLevel;
  weeklyGoalMinutes?: number;
  isArchived?: boolean;
}

interface AddDDayPayload {
  title: string;
  subtitle?: string;
  examDateTime: string;
  dailySleepHours: number;
  subjects: DDaySubjectAllocation[];
}

export interface CriticalDDayAlertInfo {
  shouldAlert: boolean;
  projectTitle: string;
  subjectName: string;
  deficitHours: number;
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
  activeSubjects: Subject[];
  selectedSubjectId: string;
  setSelectedSubjectId: (id: string) => void;
  selectedSubject: Subject | undefined;
  addSubject: (payload: AddSubjectPayload) => Subject;
  updateSubject: (subjectId: string, partial: UpdateSubjectPayload) => void;
  updateSubjectPriority: (subjectId: string, priority: PriorityLevel) => void;
  toggleArchiveSubject: (subjectId: string) => void;
  subjectKPIs: Map<string, SubjectAnalyticsKPI>;
  ddayProjects: DDayProject[];
  computedDDayProjects: DDayProjectComputed[];
  activeDDayId: string;
  setActiveDDayId: (id: string) => void;
  activeDDayComputed: DDayProjectComputed | null;
  addDDayProject: (payload: AddDDayPayload) => DDayProject;
  updateDDayProject: (
    id: string,
    partial: Partial<Omit<DDayProject, 'id' | 'createdAt'>>,
  ) => void;
  deleteDDayProject: (id: string) => void;
  toggleArchiveDDayProject: (id: string) => void;
  criticalDDayAlert: CriticalDDayAlertInfo | null;
  preferences: UserPreferences;
  updatePreferences: (partial: Partial<UserPreferences>) => void;
  settings: UserSettings;
  updateSettings: (partial: Partial<UserSettings>) => void;
  isSettingsOpen: boolean;
  setIsSettingsOpen: (open: boolean) => void;
  sessions: StudySession[];
  activeTimer: ActiveTimerState | null;
  activeTimerSubject: Subject | undefined;
  isFocusMinimized: boolean;
  setIsFocusMinimized: (minimized: boolean) => void;
  startTimer: (subjectId: string, mode: TimerMode, targetMinutes?: number) => void;
  startQuickSubjectSession: (subjectId: string) => void;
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
  exportBackupJSON: () => string;
  importBackupJSON: (jsonString: string) => BackupImportResult;
  clearDemoData: () => { removedSessions: number; removedProjects: number; removedSubjects: number };
  factoryResetAllData: () => void;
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

function isSeedDisabledInStorage(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(DISABLE_SEED_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

function setSeedDisabledInStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DISABLE_SEED_STORAGE_KEY, 'true');
  } catch {
    // Ignore storage write errors
  }
}

function readInitialPreferences(): UserPreferences {
  if (typeof window === 'undefined') return DEFAULT_USER_PREFERENCES;
  const rawPrefs = safeReadJson<Partial<UserPreferences> | null>(
    PREFERENCES_STORAGE_KEY,
    () => null,
  );
  const legacySettings = safeReadJson<Partial<UserSettings> | null>(
    SETTINGS_STORAGE_KEY,
    () => null,
  );
  let legacyAtmosphere: string | null = null;
  try {
    legacyAtmosphere = window.localStorage.getItem(ATMOSPHERE_STORAGE_KEY);
  } catch {
    legacyAtmosphere = null;
  }
  return normalizePreferences(rawPrefs, legacySettings, legacyAtmosphere);
}

function normalizePersistedSubjects(raw: Subject[]): Subject[] {
  return raw.map((sub) => ({
    ...sub,
    defaultPriority:
      sub.defaultPriority ?? priorityLevelToSubjectPriority(sub.priority),
    isArchived: Boolean(sub.isArchived),
  }));
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [activeTab, setActiveTab] = useState<TabId>('hoje');
  const [preferences, setPreferences] = useState<UserPreferences>(
    readInitialPreferences,
  );

  const [rawSubjects, setRawSubjects] = useState<Subject[]>(() => {
    const seedDisabled = isSeedDisabledInStorage();
    const existing = safeReadJson<Subject[] | null>(
      SUBJECTS_STORAGE_KEY,
      () => null,
    );
    if (Array.isArray(existing)) {
      return normalizePersistedSubjects(existing);
    }
    if (seedDisabled) {
      return [];
    }
    safeWriteJson(SUBJECTS_STORAGE_KEY, INITIAL_SUBJECTS);
    return normalizePersistedSubjects(INITIAL_SUBJECTS);
  });

  const [selectedSubjectId, setSelectedSubjectIdState] = useState<string>(
    () =>
      rawSubjects.find((s) => !s.isArchived)?.id ?? rawSubjects[0]?.id ?? '',
  );

  const [ddayProjects, setDDayProjects] = useState<DDayProject[]>(() => {
    const seedDisabled = isSeedDisabledInStorage();
    const existing = safeReadJson<DDayProject[] | null>(
      DDAY_STORAGE_KEY,
      () => null,
    );
    if (Array.isArray(existing)) {
      return existing;
    }
    if (seedDisabled) {
      return [];
    }
    const seeded = createInitialDDayProjects(new Date());
    safeWriteJson(DDAY_STORAGE_KEY, seeded);
    return seeded;
  });

  const [activeDDayId, setActiveDDayId] = useState<string>(
    () =>
      ddayProjects.find((p) => p.status === 'active')?.id ??
      ddayProjects[0]?.id ??
      '',
  );

  const [sessions, setSessions] = useState<StudySession[]>(() => {
    const seedDisabled = isSeedDisabledInStorage();
    const existing = safeReadJson<StudySession[] | null>(
      SESSIONS_STORAGE_KEY,
      () => null,
    );
    if (Array.isArray(existing)) {
      return existing;
    }
    if (seedDisabled) {
      return [];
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

  const atmosphere = preferences.atmosphere;
  const theme = getAtmosphereBaseTheme(atmosphere);
  const activeAtmosphereMeta = ATMOSPHERE_MAP[atmosphere];
  const settings = useMemo(
    () => preferencesToLegacySettings(preferences),
    [preferences],
  );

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
    safeWriteJson(DDAY_STORAGE_KEY, ddayProjects);
  }, [ddayProjects]);

  useEffect(() => {
    safeWriteJson(PREFERENCES_STORAGE_KEY, preferences);
    safeWriteJson(SETTINGS_STORAGE_KEY, preferencesToLegacySettings(preferences));
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(
          ATMOSPHERE_STORAGE_KEY,
          preferences.atmosphere,
        );
      } catch {
        // Ignore storage write errors
      }
    }
  }, [preferences]);

  const updatePreferences = useCallback((partial: Partial<UserPreferences>) => {
    setPreferences((prev) => normalizePreferences({ ...prev, ...partial }));
  }, []);

  const setAtmosphere = useCallback(
    (next: AtmosphereId) => {
      updatePreferences({ atmosphere: next });
    },
    [updatePreferences],
  );

  const setTheme = useCallback(
    (nextTheme: ThemeMode) => {
      setAtmosphere(
        nextTheme === 'light' ? 'alabaster-studio' : 'obsidian-coral',
      );
    },
    [setAtmosphere],
  );

  const updateSettings = useCallback(
    (partial: Partial<UserSettings>) => {
      updatePreferences({
        ...(partial.dailyGoalMinutes !== undefined
          ? { dailyGoalMinutes: partial.dailyGoalMinutes }
          : {}),
        ...(partial.defaultTimerMinutes !== undefined
          ? { defaultFocusMinutes: partial.defaultTimerMinutes }
          : {}),
        ...(partial.soundEnabled !== undefined
          ? { soundEnabled: partial.soundEnabled }
          : {}),
        ...(partial.hapticEnabled !== undefined
          ? { hapticEnabled: partial.hapticEnabled }
          : {}),
      });
    },
    [updatePreferences],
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

  // Global keyboard shortcut: Cmd+, / Ctrl+, opens or closes SettingsModal
  useEffect(() => {
    const handleGlobalShortcut = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === ',') {
        e.preventDefault();
        setIsSettingsOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleGlobalShortcut);
    return () => window.removeEventListener('keydown', handleGlobalShortcut);
  }, []);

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

  const activeSubjects = useMemo(
    () => subjects.filter((s) => !s.isArchived),
    [subjects],
  );

  const selectedSubject = useMemo(
    () =>
      activeSubjects.find((s) => s.id === selectedSubjectId) ??
      activeSubjects[0] ??
      subjects[0],
    [activeSubjects, subjects, selectedSubjectId],
  );

  const activeTimerSubject = useMemo(() => {
    if (!activeTimer) return selectedSubject;
    return (
      subjects.find((s) => s.id === activeTimer.subjectId) ?? selectedSubject
    );
  }, [activeTimer, subjects, selectedSubject]);

  // Keep selectedSubjectId pointing to an active subject if archived or wiped
  useEffect(() => {
    if (
      activeSubjects.length > 0 &&
      !activeSubjects.some((s) => s.id === selectedSubjectId)
    ) {
      setSelectedSubjectIdState(activeSubjects[0].id);
    } else if (activeSubjects.length === 0 && selectedSubjectId !== '') {
      setSelectedSubjectIdState('');
    }
  }, [activeSubjects, selectedSubjectId]);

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
      defaultPriority: priorityLevelToSubjectPriority(payload.priority),
      weeklyGoalMinutes: payload.weeklyGoalMinutes ?? 240,
      isArchived: false,
      weeklyMinutes: 0,
      targetSharePercent: 15,
      consistencyPercent: 100,
      sessionsCount: 0,
    };
    setRawSubjects((prev) => [...prev, newSubject]);
    setSelectedSubjectIdState(id);
    return newSubject;
  }, []);

  const updateSubject = useCallback(
    (subjectId: string, partial: UpdateSubjectPayload) => {
      setRawSubjects((prev) =>
        prev.map((s) => {
          if (s.id !== subjectId) return s;
          const nextName =
            partial.name !== undefined ? partial.name.trim() : s.name;
          const nextPriority = partial.priority ?? s.priority;
          return {
            ...s,
            ...partial,
            name: nextName,
            shortCode:
              partial.name !== undefined
                ? deriveShortCode(nextName)
                : s.shortCode,
            priority: nextPriority,
            defaultPriority: priorityLevelToSubjectPriority(nextPriority),
          };
        }),
      );
    },
    [],
  );

  const updateSubjectPriority = useCallback(
    (subjectId: string, priority: PriorityLevel) => {
      updateSubject(subjectId, { priority });
    },
    [updateSubject],
  );

  const toggleArchiveSubject = useCallback((subjectId: string) => {
    setRawSubjects((prev) =>
      prev.map((s) =>
        s.id === subjectId ? { ...s, isArchived: !s.isArchived } : s,
      ),
    );
  }, []);

  // Reactive Dia D Computed Projects
  const computedDDayProjects = useMemo(
    () => computeAllDDayProjects(ddayProjects, sessions, Date.now()),
    [ddayProjects, sessions],
  );

  const activeDDayComputed = useMemo(
    () =>
      computedDDayProjects.find((c) => c.project.id === activeDDayId) ??
      computedDDayProjects.find((c) => c.project.status === 'active') ??
      computedDDayProjects[0] ??
      null,
    [computedDDayProjects, activeDDayId],
  );

  const subjectKPIs = useMemo(
    () =>
      computeSubjectAnalyticsKPIs(subjects, sessions, ddayProjects, new Date()),
    [subjects, sessions, ddayProjects],
  );

  const addDDayProject = useCallback((payload: AddDDayPayload): DDayProject => {
    const id = `dday-${Date.now().toString(36)}-${Math.random()
      .toString(36)
      .slice(2, 5)}`;
    const newProject: DDayProject = {
      id,
      title: payload.title.trim(),
      subtitle: payload.subtitle?.trim() || undefined,
      examDateTime: payload.examDateTime,
      createdAt: new Date().toISOString(),
      dailySleepHours: Math.min(14, Math.max(0, payload.dailySleepHours)),
      subjects: payload.subjects,
      status: 'active',
    };
    setDDayProjects((prev) => [newProject, ...prev]);
    setActiveDDayId(id);
    return newProject;
  }, []);

  const updateDDayProject = useCallback(
    (id: string, partial: Partial<Omit<DDayProject, 'id' | 'createdAt'>>) => {
      setDDayProjects((prev) =>
        prev.map((p) => (p.id === id ? { ...p, ...partial } : p)),
      );
    },
    [],
  );

  const deleteDDayProject = useCallback((id: string) => {
    setDDayProjects((prev) => {
      const remaining = prev.filter((p) => p.id !== id);
      setActiveDDayId((curr) =>
        curr === id ? (remaining[0]?.id ?? '') : curr,
      );
      return remaining;
    });
  }, []);

  const toggleArchiveDDayProject = useCallback((id: string) => {
    setDDayProjects((prev) =>
      prev.map((p) =>
        p.id === id
          ? {
              ...p,
              status: p.status === 'archived' ? 'active' : 'archived',
            }
          : p,
      ),
    );
  }, []);

  // ========================================================================
  // Real-Time Timer Actions
  // ========================================================================

  const startTimer = useCallback(
    (subjectId: string, mode: TimerMode, targetMinutes?: number) => {
      if (!subjectId) return;
      const resolvedMinutes =
        mode === 'countdown'
          ? Math.max(1, targetMinutes ?? preferences.defaultFocusMinutes)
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
    [preferences.defaultFocusMinutes],
  );

  const startQuickSubjectSession = useCallback(
    (subjectId: string) => {
      if (!subjectId) return;
      unlockAudioContext();
      startTimer(subjectId, 'countdown', preferences.defaultFocusMinutes);
    },
    [startTimer, preferences.defaultFocusMinutes],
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

      // Single Source of Truth: pushing to sessions[] reactively updates Hoje, Dia D, Radar & Matérias
      setSessions((prev) => [...prev, newSession]);

      setActiveTimer(null);
      setIsFocusMinimized(false);
      setTransientOrbState(null);
      setCelebrationActive(true);
      setOrbPulseNonce((n) => n + 1);

      return newSession;
    },
    [activeTimer],
  );

  // ========================================================================
  // Backup JSON & 2-Level Reset Governance (with anti-seed-resurrection)
  // ========================================================================

  const exportBackupJSON = useCallback((): string => {
    return serializeBackupPayload({
      preferences,
      subjects: rawSubjects,
      ddayProjects,
      sessions,
      now: new Date(),
    });
  }, [preferences, rawSubjects, ddayProjects, sessions]);

  const importBackupJSON = useCallback(
    (jsonString: string): BackupImportResult => {
      const result = validateAndParseBackupJSON(jsonString);
      if (!result.success || !result.data) {
        return result;
      }

      const { data } = result;
      setSeedDisabledInStorage();
      setActiveTimer(null);
      setIsFocusMinimized(false);
      setTransientOrbState(null);
      setCelebrationActive(false);

      setPreferences(data.preferences);
      setRawSubjects(normalizePersistedSubjects(data.subjects));
      setDDayProjects(data.ddayProjects);
      setSessions(data.sessions);

      const nextSubId =
        data.subjects.find((s) => !s.isArchived)?.id ??
        data.subjects[0]?.id ??
        '';
      setSelectedSubjectIdState(nextSubId);

      const nextDDayId =
        data.ddayProjects.find((p) => p.status === 'active')?.id ??
        data.ddayProjects[0]?.id ??
        '';
      setActiveDDayId(nextDDayId);
      setOrbPulseNonce((n) => n + 1);

      return result;
    },
    [],
  );

  const clearDemoData = useCallback(() => {
    setSeedDisabledInStorage();
    const filtered = filterOutDemoData({
      subjects: rawSubjects,
      ddayProjects,
      sessions,
      activeTimer,
    });

    const removedSessions = sessions.length - filtered.sessions.length;
    const removedProjects = ddayProjects.length - filtered.ddayProjects.length;
    const removedSubjects = rawSubjects.length - filtered.subjects.length;

    setSessions(filtered.sessions);
    setDDayProjects(filtered.ddayProjects);
    setRawSubjects(filtered.subjects);
    if (filtered.activeTimer !== activeTimer) {
      setActiveTimer(filtered.activeTimer);
    }

    const nextActiveSub =
      filtered.subjects.find((s) => !s.isArchived)?.id ??
      filtered.subjects[0]?.id ??
      '';
    if (
      !filtered.subjects.some((s) => s.id === selectedSubjectId)
    ) {
      setSelectedSubjectIdState(nextActiveSub);
    }

    const nextActiveDDay =
      filtered.ddayProjects.find((p) => p.status === 'active')?.id ??
      filtered.ddayProjects[0]?.id ??
      '';
    if (
      !filtered.ddayProjects.some((p) => p.id === activeDDayId)
    ) {
      setActiveDDayId(nextActiveDDay);
    }

    setCelebrationActive(false);
    setTransientOrbState(null);
    setOrbPulseNonce((n) => n + 1);

    return { removedSessions, removedProjects, removedSubjects };
  }, [rawSubjects, ddayProjects, sessions, activeTimer, selectedSubjectId, activeDDayId]);

  const factoryResetAllData = useCallback(() => {
    setSeedDisabledInStorage();

    setActiveTimer(null);
    setIsFocusMinimized(false);
    setTransientOrbState(null);
    setCelebrationActive(false);

    setSessions([]);
    setDDayProjects([]);
    setRawSubjects([]);
    setSelectedSubjectIdState('');
    setActiveDDayId('');
    setPreferences((prev) => ({
      ...DEFAULT_USER_PREFERENCES,
      atmosphere: prev.atmosphere,
    }));
    setActiveTab('hoje');
    setOrbPulseNonce((n) => n + 1);
  }, []);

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
    todayTotalSeconds / Math.max(1, preferences.dailyGoalMinutes * 60);
  const isGoalReached = dailyGoalProgress >= 1.0;

  const weeklyPulse = useMemo(
    () =>
      computeWeeklyPulseFromSessions(
        sessions,
        preferences.dailyGoalMinutes,
        new Date(),
      ),
    [sessions, preferences.dailyGoalMinutes],
  );

  const circadianSlots = useMemo(
    () => computeCircadianSlotsFromSessions(sessions),
    [sessions],
  );

  const streakDays = useMemo(
    () => computeStreakDaysFromSessions(sessions, new Date()),
    [sessions],
  );

  const criticalDDayAlert = useMemo(
    () => evaluateCriticalDDayAlert(computedDDayProjects, subjects),
    [computedDDayProjects, subjects],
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
      return activeTimer.pausedAt === null ? 'focus' : 'idle';
    }

    if (criticalDDayAlert?.shouldAlert) {
      return 'dday_alert';
    }
    return 'idle';
  }, [
    transientOrbState,
    celebrationActive,
    isGoalReached,
    activeTimer,
    criticalDDayAlert,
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
        activeTimerSubject?.name ?? 'Foco',
        Date.now(),
      );
    };

    updateTitle();
    if (activeTimer.pausedAt !== null) return;

    const id = window.setInterval(updateTitle, 1000);
    return () => window.clearInterval(id);
  }, [activeTimer, activeTimerSubject?.name]);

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
      activeSubjects,
      selectedSubjectId,
      setSelectedSubjectId,
      selectedSubject,
      addSubject,
      updateSubject,
      updateSubjectPriority,
      toggleArchiveSubject,
      subjectKPIs,
      ddayProjects,
      computedDDayProjects,
      activeDDayId,
      setActiveDDayId,
      activeDDayComputed,
      addDDayProject,
      updateDDayProject,
      deleteDDayProject,
      toggleArchiveDDayProject,
      criticalDDayAlert,
      preferences,
      updatePreferences,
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
      startQuickSubjectSession,
      pauseTimer,
      resumeTimer,
      triggerOvertimeHeartbeat,
      acknowledgeOvertimeHeartbeat,
      registerQuickLookup,
      registerShieldBreak,
      discardActiveTimer,
      completeActiveTimer,
      exportBackupJSON,
      importBackupJSON,
      clearDemoData,
      factoryResetAllData,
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
      activeSubjects,
      selectedSubjectId,
      setSelectedSubjectId,
      selectedSubject,
      addSubject,
      updateSubject,
      updateSubjectPriority,
      toggleArchiveSubject,
      subjectKPIs,
      ddayProjects,
      computedDDayProjects,
      activeDDayId,
      activeDDayComputed,
      addDDayProject,
      updateDDayProject,
      deleteDDayProject,
      toggleArchiveDDayProject,
      criticalDDayAlert,
      preferences,
      updatePreferences,
      settings,
      updateSettings,
      isSettingsOpen,
      sessions,
      activeTimer,
      activeTimerSubject,
      isFocusMinimized,
      startTimer,
      startQuickSubjectSession,
      pauseTimer,
      resumeTimer,
      triggerOvertimeHeartbeat,
      acknowledgeOvertimeHeartbeat,
      registerQuickLookup,
      registerShieldBreak,
      discardActiveTimer,
      completeActiveTimer,
      exportBackupJSON,
      importBackupJSON,
      clearDemoData,
      factoryResetAllData,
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
