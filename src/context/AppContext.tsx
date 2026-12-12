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
  AtmosphereId,
  CircadianSlot,
  ExamProject,
  FocusLaunchMode,
  FocusPreviewSession,
  PriorityLevel,
  Subject,
  TabId,
  ThemeMode,
  UserSettings,
  WeeklyPulseDay,
} from '../types/kronos';
import {
  createInitialExamProjects,
  INITIAL_CIRCADIAN_SLOTS,
  INITIAL_SETTINGS,
  INITIAL_STREAK_DAYS,
  INITIAL_SUBJECTS,
  INITIAL_TODAY_STUDIED_MINUTES,
  INITIAL_WEEKLY_PULSE,
} from '../data/seedData';
import {
  ATMOSPHERE_MAP,
  type AtmosphereMeta,
  deriveShortCode,
  formatDynamicTitle,
  getAtmosphereBaseTheme,
  getThemeMetaColor,
  isValidAtmosphereId,
} from '../utils/telemetry';

const ATMOSPHERE_STORAGE_KEY = 'kronos.atmosphere';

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
  todayStudiedMinutes: number;
  isGoalReached: boolean;
  isGoalSimulationActive: boolean;
  toggleGoalSimulation: () => void;
  orbPulseNonce: number;
  triggerOrbPulse: () => void;
  streakDays: number;
  weeklyPulse: WeeklyPulseDay[];
  circadianSlots: CircadianSlot[];
  focusPreview: FocusPreviewSession | null;
  launchFocusPreview: (mode: FocusLaunchMode) => void;
  clearFocusPreview: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function readPersistedAtmosphere(): AtmosphereId {
  if (typeof window === 'undefined') return 'obsidian-coral';
  try {
    const stored = window.localStorage.getItem(ATMOSPHERE_STORAGE_KEY);
    if (isValidAtmosphereId(stored)) return stored;
  } catch {
    // Ignore storage read errors in restricted environments
  }
  return 'obsidian-coral';
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [activeTab, setActiveTab] = useState<TabId>('hoje');
  const [atmosphere, setAtmosphereState] = useState<AtmosphereId>(
    readPersistedAtmosphere,
  );
  const [subjects, setSubjects] = useState<Subject[]>(INITIAL_SUBJECTS);
  const [selectedSubjectId, setSelectedSubjectIdState] = useState<string>(
    INITIAL_SUBJECTS[0].id,
  );
  const [examProjects, setExamProjects] = useState<ExamProject[]>(() =>
    createInitialExamProjects(),
  );
  const [activeExamId, setActiveExamId] = useState<string>('exam-residencia');
  const [settings, setSettings] = useState<UserSettings>(INITIAL_SETTINGS);
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [focusPreview, setFocusPreview] = useState<FocusPreviewSession | null>(
    null,
  );
  const [isGoalSimulationActive, setIsGoalSimulationActive] =
    useState<boolean>(false);
  const [orbPulseNonce, setOrbPulseNonce] = useState<number>(0);

  const theme = getAtmosphereBaseTheme(atmosphere);
  const activeAtmosphereMeta = ATMOSPHERE_MAP[atmosphere];

  const setAtmosphere = useCallback((next: AtmosphereId) => {
    setAtmosphereState(next);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(ATMOSPHERE_STORAGE_KEY, next);
      } catch {
        // Ignore storage write errors in restricted environments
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

  const toggleGoalSimulation = useCallback(() => {
    setIsGoalSimulationActive((prev) => !prev);
  }, []);

  const triggerOrbPulse = useCallback(() => {
    setOrbPulseNonce((prev) => prev + 1);
  }, []);

  const setSelectedSubjectId = useCallback((id: string) => {
    setSelectedSubjectIdState(id);
    setFocusPreview((prev) => (prev ? { ...prev, subjectId: id } : null));
  }, []);

  const selectedSubject = useMemo(
    () => subjects.find((s) => s.id === selectedSubjectId) ?? subjects[0],
    [subjects, selectedSubjectId],
  );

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
    setSubjects((prev) => [...prev, newSubject]);
    setSelectedSubjectId(id);
    return newSubject;
  }, []);

  const updateSubjectPriority = useCallback(
    (subjectId: string, priority: PriorityLevel) => {
      setSubjects((prev) =>
        prev.map((s) => (s.id === subjectId ? { ...s, priority } : s)),
      );
    },
    [],
  );

  const addExamProject = useCallback((payload: AddExamPayload): ExamProject => {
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
      subtitle: payload.subtitle.trim() || 'Ciclo estruturado de preparação',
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
  }, [subjects]);

  const updateSettings = useCallback((partial: Partial<UserSettings>) => {
    setSettings((prev) => ({ ...prev, ...partial }));
  }, []);

  const launchFocusPreview = useCallback(
    (mode: FocusLaunchMode) => {
      const modeMap: Record<
        FocusLaunchMode,
        { label: string; duration: number | null }
      > = {
        stopwatch: { label: 'Cronômetro Livre', duration: null },
        timer30: { label: 'Timer 30 min', duration: 30 },
        block50: { label: 'Bloco 50 min', duration: 50 },
      };
      const entry = modeMap[mode];
      setFocusPreview({
        mode,
        modeLabel: entry.label,
        durationMinutes: entry.duration,
        subjectId: selectedSubject.id,
        startedLabel: 'Pré-visualização pronta para iniciar',
      });
    },
    [selectedSubject.id],
  );

  const clearFocusPreview = useCallback(() => {
    setFocusPreview(null);
  }, []);

  const weeklyPulse = useMemo(() => {
    return INITIAL_WEEKLY_PULSE.map((day) => ({
      ...day,
      goalMinutes: settings.dailyGoalMinutes,
    }));
  }, [settings.dailyGoalMinutes]);

  const todayStudiedMinutes = isGoalSimulationActive
    ? Math.max(INITIAL_TODAY_STUDIED_MINUTES, settings.dailyGoalMinutes)
    : INITIAL_TODAY_STUDIED_MINUTES;

  const isGoalReached = todayStudiedMinutes >= settings.dailyGoalMinutes;

  // Dynamic document.title sync with focus session / cockpit state
  useEffect(() => {
    document.title = formatDynamicTitle(focusPreview, selectedSubject.name);
  }, [focusPreview, selectedSubject.name]);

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
      todayStudiedMinutes,
      isGoalReached,
      isGoalSimulationActive,
      toggleGoalSimulation,
      orbPulseNonce,
      triggerOrbPulse,
      streakDays: INITIAL_STREAK_DAYS,
      weeklyPulse,
      circadianSlots: INITIAL_CIRCADIAN_SLOTS,
      focusPreview,
      launchFocusPreview,
      clearFocusPreview,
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
      todayStudiedMinutes,
      isGoalReached,
      isGoalSimulationActive,
      toggleGoalSimulation,
      orbPulseNonce,
      triggerOrbPulse,
      weeklyPulse,
      focusPreview,
      launchFocusPreview,
      clearFocusPreview,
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
