import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  auth,
  clearForcedLocalMode,
  firebaseProjectId,
  googleProvider,
  isFirebaseConfigured,
  isForcedLocalMode,
  testFirestoreConnection,
} from '../lib/firebase';
import {
  type CloudSyncStatus,
  deleteSessionsFromCloud,
  fetchUserCloudSnapshot,
  mergeLocalAndCloudData,
  pushActiveTimerHandoff,
  pushCatalogToCloud,
  pushProfileAndPrefsToCloud,
  pushSessionsBatchToCloud,
  pushSessionToCloud,
  subscribeToUserCloud,
} from '../services/cloudSyncService';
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
  ACTIVE_TIMER_STORAGE_KEY,
  cleanupLegacyStorageKeys,
  DDAY_STORAGE_KEY,
  DEFAULT_USER_PREFERENCES,
  DISABLE_SEED_STORAGE_KEY,
  filterOutDemoData,
  KRONOS_SCHEMA_VERSION,
  normalizePreferences,
  OFFICIAL_STORAGE_KEYS,
  PREFERENCES_STORAGE_KEY,
  preferencesToLegacySettings,
  sanitizeActiveTimer,
  serializeBackupPayload,
  SESSIONS_STORAGE_KEY,
  SUBJECTS_STORAGE_KEY,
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

export const LOCAL_MODE_STORAGE_KEY = 'kronos_local_mode_v1';

export type SettingsSectionId =
  | 'account'
  | 'focus'
  | 'dday'
  | 'appearance'
  | 'data';

export interface AuthUserProfile {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
}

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
  toggleArchiveSubject: (
    subjectId: string,
  ) => { ok: boolean; error?: string };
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
  settingsSection: SettingsSectionId;
  setSettingsSection: (section: SettingsSectionId) => void;
  openSettingsAt: (section: SettingsSectionId) => void;
  isFirebaseConfigured: boolean;
  isForcedLocal: boolean;
  firebaseProjectId: string | null;
  authLoading: boolean;
  authUser: AuthUserProfile | null;
  authBusy: boolean;
  authError: string | null;
  localModeChosen: boolean;
  enterLocalMode: () => void;
  reactivateCloudSync: () => void;
  signInWithGoogle: () => Promise<void>;
  signOutUser: (clearLocalCache?: boolean) => Promise<void>;
  syncStatus: CloudSyncStatus;
  lastSyncedAt: string | null;
  forceSyncNow: () => Promise<boolean>;
  remoteHandoffDeviceLabel: string | null;
  isRemoteHandoffActive: boolean;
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
    'kronos_settings_v1',
    () => null,
  );
  let legacyAtmosphere: string | null = null;
  try {
    legacyAtmosphere =
      window.localStorage.getItem('kronos.atmosphere') ??
      window.localStorage.getItem('kronos_atmosphere');
  } catch {
    legacyAtmosphere = null;
  }
  const normalized = normalizePreferences(
    rawPrefs,
    legacySettings,
    legacyAtmosphere,
  );
  const migrated: UserPreferences = {
    ...normalized,
    updatedAt: normalized.updatedAt ?? new Date().toISOString(),
    schemaVersion: KRONOS_SCHEMA_VERSION,
  };
  safeWriteJson(PREFERENCES_STORAGE_KEY, migrated);
  cleanupLegacyStorageKeys();
  return migrated;
}

function normalizePersistedSubjects(raw: Subject[]): Subject[] {
  const nowIso = new Date().toISOString();
  return raw.map((sub) => ({
    ...sub,
    defaultPriority:
      sub.defaultPriority ?? priorityLevelToSubjectPriority(sub.priority),
    isArchived: Boolean(sub.isArchived),
    updatedAt: sub.updatedAt ?? nowIso,
    schemaVersion: KRONOS_SCHEMA_VERSION,
  }));
}

function normalizePersistedDDays(raw: DDayProject[]): DDayProject[] {
  const nowIso = new Date().toISOString();
  return raw.map((proj) => ({
    ...proj,
    updatedAt: proj.updatedAt ?? proj.createdAt ?? nowIso,
    schemaVersion: KRONOS_SCHEMA_VERSION,
  }));
}

function normalizePersistedSessions(raw: StudySession[]): StudySession[] {
  return raw.map((sess) => ({
    ...sess,
    updatedAt: sess.updatedAt ?? sess.endedAt ?? sess.startedAt,
    schemaVersion: KRONOS_SCHEMA_VERSION,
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
    const initial = normalizePersistedSubjects(INITIAL_SUBJECTS);
    safeWriteJson(SUBJECTS_STORAGE_KEY, initial);
    return initial;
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
      return normalizePersistedDDays(existing);
    }
    if (seedDisabled) {
      return [];
    }
    const seeded = normalizePersistedDDays(createInitialDDayProjects(new Date()));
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
      return normalizePersistedSessions(existing);
    }
    if (seedDisabled) {
      return [];
    }
    const seeded = normalizePersistedSessions(createInitialSessions(new Date()));
    safeWriteJson(SESSIONS_STORAGE_KEY, seeded);
    return seeded;
  });

  const [activeTimer, setActiveTimer] = useState<ActiveTimerState | null>(() => {
    const rawTimer = safeReadJson<unknown>(ACTIVE_TIMER_STORAGE_KEY, () => null);
    const activeSubIds = new Set(
      rawSubjects.filter((s) => !s.isArchived).map((s) => s.id),
    );
    const valid = sanitizeActiveTimer(rawTimer, activeSubIds);
    if (!valid && rawTimer !== null) {
      safeWriteJson(ACTIVE_TIMER_STORAGE_KEY, null);
    }
    return valid;
  });
  const [isFocusMinimized, setIsFocusMinimized] = useState<boolean>(false);

  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [settingsSection, setSettingsSection] =
    useState<SettingsSectionId>('account');
  const [transientOrbState, setTransientOrbState] = useState<OrbState | null>(
    null,
  );
  const [celebrationActive, setCelebrationActive] = useState<boolean>(false);
  const [orbPulseNonce, setOrbPulseNonce] = useState<number>(0);

  // Firebase Auth, Cloud Sync & Live Timer Handoff states
  const [authLoading, setAuthLoading] = useState<boolean>(
    () => isFirebaseConfigured && Boolean(auth),
  );
  const [authUser, setAuthUser] = useState<AuthUserProfile | null>(null);
  const [authBusy, setAuthBusy] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [localModeChosen, setLocalModeChosen] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return window.localStorage.getItem(LOCAL_MODE_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [syncStatus, setSyncStatus] = useState<CloudSyncStatus>('offline_local');
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [remoteHandoffDeviceLabel, setRemoteHandoffDeviceLabel] = useState<
    string | null
  >(null);

  const openSettingsAt = useCallback((section: SettingsSectionId) => {
    setSettingsSection(section);
    setIsSettingsOpen(true);
  }, []);

  // Synchronous ref mirror to prevent stale closures & echo writes during cloud sync
  const latestStateRef = useRef({
    preferences,
    rawSubjects,
    ddayProjects,
    sessions,
    activeTimer,
    authUser,
  });
  latestStateRef.current = {
    preferences,
    rawSubjects,
    ddayProjects,
    sessions,
    activeTimer,
    authUser,
  };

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
  }, [preferences]);

  const markSyncedNow = useCallback(() => {
    setSyncStatus('synced');
    setLastSyncedAt(new Date().toISOString());
  }, []);

  const handleCloudMutationError = useCallback(() => {
    setSyncStatus(
      typeof navigator !== 'undefined' && !navigator.onLine
        ? 'offline_queued'
        : 'error',
    );
  }, []);

  const syncProfileToCloudIfSignedIn = useCallback(
    async (nextPrefs: UserPreferences, disableSeedFlag: boolean) => {
      const uid = latestStateRef.current.authUser?.uid;
      if (!uid || !isFirebaseConfigured) return;
      try {
        setSyncStatus('syncing');
        await pushProfileAndPrefsToCloud(uid, nextPrefs, disableSeedFlag);
        markSyncedNow();
      } catch {
        handleCloudMutationError();
      }
    },
    [markSyncedNow, handleCloudMutationError],
  );

  const syncCatalogToCloudIfSignedIn = useCallback(
    async (nextSubjects: Subject[], nextProjects: DDayProject[]) => {
      const uid = latestStateRef.current.authUser?.uid;
      if (!uid || !isFirebaseConfigured) return;
      try {
        setSyncStatus('syncing');
        await pushCatalogToCloud(uid, nextSubjects, nextProjects);
        markSyncedNow();
      } catch {
        handleCloudMutationError();
      }
    },
    [markSyncedNow, handleCloudMutationError],
  );

  const syncActiveTimerToCloudIfSignedIn = useCallback(
    async (nextTimer: ActiveTimerState | null) => {
      const uid = latestStateRef.current.authUser?.uid;
      if (!uid || !isFirebaseConfigured) return;
      try {
        await pushActiveTimerHandoff(uid, nextTimer);
        markSyncedNow();
      } catch {
        handleCloudMutationError();
      }
    },
    [markSyncedNow, handleCloudMutationError],
  );

  const runInitialMergeAndPush = useCallback(
    async (uid: string): Promise<boolean> => {
      const snap = latestStateRef.current;
      const cloudSnap = await fetchUserCloudSnapshot(uid);
      const merge = mergeLocalAndCloudData(
        {
          preferences: snap.preferences,
          subjects: snap.rawSubjects,
          ddayProjects: snap.ddayProjects,
          sessions: snap.sessions,
          disableSeed: isSeedDisabledInStorage(),
        },
        cloudSnap,
      );

      if (merge.mergedDisableSeed) {
        setSeedDisabledInStorage();
      }

      const normSubjects = normalizePersistedSubjects(merge.mergedSubjects);
      const normDDays = normalizePersistedDDays(merge.mergedDDayProjects);
      const normSessions = normalizePersistedSessions(merge.mergedSessions);

      latestStateRef.current.preferences = merge.mergedPreferences;
      latestStateRef.current.rawSubjects = normSubjects;
      latestStateRef.current.ddayProjects = normDDays;
      latestStateRef.current.sessions = normSessions;

      setPreferences(merge.mergedPreferences);
      setRawSubjects(normSubjects);
      setDDayProjects(normDDays);
      setSessions(normSessions);

      if (merge.shouldPushProfile) {
        await pushProfileAndPrefsToCloud(
          uid,
          merge.mergedPreferences,
          merge.mergedDisableSeed,
        );
      }
      if (merge.shouldPushCatalog) {
        await pushCatalogToCloud(uid, normSubjects, normDDays);
      }
      if (merge.sessionsToPush.length > 0) {
        await pushSessionsBatchToCloud(uid, merge.sessionsToPush);
      }
      return true;
    },
    [],
  );

  // Verify Firestore reachability once on boot when configured
  useEffect(() => {
    if (isFirebaseConfigured) {
      void testFirestoreConnection().catch(() => false);
    }
  }, []);

  // Subscribe to Firebase Auth & real-time Firestore streams
  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setAuthLoading(false);
      return;
    }

    let cancelled = false;
    let authResolved = false;
    let unsubCloud: (() => void) | null = null;

    // Safety guard: never leave the user stuck on the auth loading screen inside slow/sandboxed iframes
    const authSafetyTimeout = window.setTimeout(() => {
      if (!cancelled && !authResolved) {
        authResolved = true;
        setAuthLoading(false);
      }
    }, 2000);

    const unsubAuth = onAuthStateChanged(auth, (firebaseUser: User | null) => {
      authResolved = true;
      window.clearTimeout(authSafetyTimeout);
      if (cancelled) return;

      if (unsubCloud) {
        unsubCloud();
        unsubCloud = null;
      }

      if (!firebaseUser) {
        latestStateRef.current.authUser = null;
        setAuthUser(null);
        setAuthLoading(false);
        setSyncStatus('offline_local');
        setLastSyncedAt(null);
        setRemoteHandoffDeviceLabel(null);
        return;
      }

      const profile: AuthUserProfile = {
        uid: firebaseUser.uid,
        displayName: firebaseUser.displayName,
        email: firebaseUser.email,
        photoURL: firebaseUser.photoURL,
      };
      latestStateRef.current.authUser = profile;
      setAuthUser(profile);
      setAuthError(null);
      setAuthLoading(false);
      setSyncStatus('syncing');

      void (async () => {
        try {
          await runInitialMergeAndPush(firebaseUser.uid);
          if (cancelled) return;
          markSyncedNow();
        } catch {
          if (cancelled) return;
          handleCloudMutationError();
        }

        if (cancelled) return;
        unsubCloud = subscribeToUserCloud(firebaseUser.uid, {
          onProfileAndPrefs: (remotePrefs, remoteDisableSeed) => {
            if (remoteDisableSeed) {
              setSeedDisabledInStorage();
            }
            latestStateRef.current.preferences = remotePrefs;
            setPreferences(remotePrefs);
          },
          onCatalog: (remoteSubjects, remoteProjects) => {
            const normSubjects = normalizePersistedSubjects(remoteSubjects);
            const normProjects = normalizePersistedDDays(remoteProjects);
            latestStateRef.current.rawSubjects = normSubjects;
            latestStateRef.current.ddayProjects = normProjects;
            setRawSubjects(normSubjects);
            setDDayProjects(normProjects);
          },
          onSessions: (remoteSessions) => {
            const normSessions = normalizePersistedSessions(remoteSessions);
            latestStateRef.current.sessions = normSessions;
            setSessions(normSessions);
          },
          onRemoteActiveTimer: (remoteTimer, originLabel) => {
            if (!remoteTimer) {
              latestStateRef.current.activeTimer = null;
              setActiveTimer(null);
              setIsFocusMinimized(false);
              setTransientOrbState(null);
              setRemoteHandoffDeviceLabel(null);
              return;
            }
            const knownSubjectIds = new Set(
              latestStateRef.current.rawSubjects
                .filter((s) => !s.isArchived)
                .map((s) => s.id),
            );
            knownSubjectIds.add(remoteTimer.subjectId);
            const validated = sanitizeActiveTimer(remoteTimer, knownSubjectIds);
            if (!validated) return;
            latestStateRef.current.activeTimer = validated;
            setActiveTimer(validated);
            setRemoteHandoffDeviceLabel(originLabel || 'Outro dispositivo');
          },
          onSyncStatusChange: (nextStatus) => {
            setSyncStatus(nextStatus);
            if (nextStatus === 'synced') {
              setLastSyncedAt(new Date().toISOString());
            }
          },
        });
      })();
    });

    return () => {
      cancelled = true;
      window.clearTimeout(authSafetyTimeout);
      unsubAuth();
      if (unsubCloud) unsubCloud();
    };
  }, [runInitialMergeAndPush, markSyncedNow, handleCloudMutationError]);

  const enterLocalMode = useCallback(() => {
    setLocalModeChosen(true);
    setAuthError(null);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(LOCAL_MODE_STORAGE_KEY, 'true');
      } catch {
        // Ignore storage write errors
      }
    }
  }, []);

  const reactivateCloudSync = useCallback(() => {
    clearForcedLocalMode();
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  }, []);

  const signInWithGoogle = useCallback(async () => {
    if (!isFirebaseConfigured || !auth || !googleProvider) {
      setAuthError(
        isForcedLocalMode()
          ? 'O Modo Local Offline Forçado está ativo. Reative a Sincronização Nuvem abaixo ou continue offline.'
          : 'Configuração Firebase não encontrada (firebase-applet-config.json). Continue em Modo Local abaixo.',
      );
      return;
    }
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code?: unknown }).code)
          : '';
      if (code === 'auth/popup-blocked') {
        setAuthError(
          "O navegador bloqueou a janela de login dentro do preview. Clique no ícone de abrir em nova aba (canto superior direito do preview) para fazer login com Google, ou clique em 'Continuar em Modo Local' abaixo.",
        );
      } else if (code === 'auth/popup-closed-by-user') {
        setAuthError('Login cancelado antes da conclusão.');
      } else if (code === 'auth/unauthorized-domain') {
        setAuthError(
          'Este domínio ainda não está autorizado no Firebase Auth. Adicione-o em Authentication > Settings > Authorized domains, ou use o Modo Local abaixo.',
        );
      } else if (code === 'auth/network-request-failed') {
        setAuthError(
          'Sem conexão com os servidores Google no momento. Você pode usar o Modo Local offline.',
        );
      } else {
        setAuthError(
          'Não foi possível autenticar com o Google agora. Tente novamente ou entre em Modo Local.',
        );
      }
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const signOutUser = useCallback(async (clearLocalCache = false) => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      if (auth && isFirebaseConfigured) {
        await signOut(auth);
      }
      setLocalModeChosen(false);
      setRemoteHandoffDeviceLabel(null);
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.removeItem(LOCAL_MODE_STORAGE_KEY);
          if (clearLocalCache) {
            for (const key of OFFICIAL_STORAGE_KEYS) {
              window.localStorage.removeItem(key);
            }
          }
        } catch {
          // Ignore storage errors
        }
      }
      if (clearLocalCache) {
        const cleanPrefs: UserPreferences = {
          ...DEFAULT_USER_PREFERENCES,
          updatedAt: new Date().toISOString(),
          schemaVersion: KRONOS_SCHEMA_VERSION,
        };
        latestStateRef.current.activeTimer = null;
        latestStateRef.current.sessions = [];
        latestStateRef.current.ddayProjects = [];
        latestStateRef.current.rawSubjects = [];
        latestStateRef.current.preferences = cleanPrefs;
        setActiveTimer(null);
        setIsFocusMinimized(false);
        setSessions([]);
        setDDayProjects([]);
        setRawSubjects([]);
        setSelectedSubjectIdState('');
        setActiveDDayId('');
        setPreferences(cleanPrefs);
      }
      setIsSettingsOpen(false);
    } catch {
      setAuthError('Não foi possível encerrar a sessão agora.');
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const forceSyncNow = useCallback(async (): Promise<boolean> => {
    const uid = latestStateRef.current.authUser?.uid;
    if (!uid || !isFirebaseConfigured) return false;
    setSyncStatus('syncing');
    try {
      await runInitialMergeAndPush(uid);
      await pushActiveTimerHandoff(uid, latestStateRef.current.activeTimer);
      markSyncedNow();
      return true;
    } catch {
      handleCloudMutationError();
      return false;
    }
  }, [runInitialMergeAndPush, markSyncedNow, handleCloudMutationError]);

  const updatePreferences = useCallback(
    (partial: Partial<UserPreferences>) => {
      const nextPrefs: UserPreferences = {
        ...normalizePreferences({ ...latestStateRef.current.preferences, ...partial }),
        updatedAt: new Date().toISOString(),
        schemaVersion: KRONOS_SCHEMA_VERSION,
      };
      latestStateRef.current.preferences = nextPrefs;
      setPreferences(nextPrefs);
      void syncProfileToCloudIfSignedIn(nextPrefs, isSeedDisabledInStorage());
    },
    [syncProfileToCloudIfSignedIn],
  );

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
    // Clear initial static dark fallback once CSS tokens take over
    root.style.backgroundColor = '';
    root.style.color = '';
    if (document.body) {
      document.body.style.backgroundColor = '';
      document.body.style.color = '';
    }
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

  const addSubject = useCallback(
    (payload: AddSubjectPayload): Subject => {
      const id = `sub-${Date.now().toString(36)}-${Math.random()
        .toString(36)
        .slice(2, 6)}`;
      const nowIso = new Date().toISOString();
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
        updatedAt: nowIso,
        schemaVersion: KRONOS_SCHEMA_VERSION,
      };
      const nextSubjects = [...latestStateRef.current.rawSubjects, newSubject];
      latestStateRef.current.rawSubjects = nextSubjects;
      setRawSubjects(nextSubjects);
      setSelectedSubjectIdState(id);
      void syncCatalogToCloudIfSignedIn(
        nextSubjects,
        latestStateRef.current.ddayProjects,
      );
      return newSubject;
    },
    [syncCatalogToCloudIfSignedIn],
  );

  const updateSubject = useCallback(
    (subjectId: string, partial: UpdateSubjectPayload) => {
      const nowIso = new Date().toISOString();
      const nextSubjects = latestStateRef.current.rawSubjects.map((s) => {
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
          updatedAt: nowIso,
          schemaVersion: KRONOS_SCHEMA_VERSION,
        };
      });
      latestStateRef.current.rawSubjects = nextSubjects;
      setRawSubjects(nextSubjects);
      void syncCatalogToCloudIfSignedIn(
        nextSubjects,
        latestStateRef.current.ddayProjects,
      );
    },
    [syncCatalogToCloudIfSignedIn],
  );

  const updateSubjectPriority = useCallback(
    (subjectId: string, priority: PriorityLevel) => {
      updateSubject(subjectId, { priority });
    },
    [updateSubject],
  );

  const toggleArchiveSubject = useCallback(
    (subjectId: string): { ok: boolean; error?: string } => {
      const target = latestStateRef.current.rawSubjects.find(
        (s) => s.id === subjectId,
      );
      if (!target) {
        return { ok: false, error: 'Disciplina não encontrada.' };
      }
      if (
        !target.isArchived &&
        latestStateRef.current.activeTimer?.subjectId === subjectId
      ) {
        return {
          ok: false,
          error:
            'Encerre ou descarte o cronômetro ativo desta matéria antes de arquivá-la.',
        };
      }
      const nowIso = new Date().toISOString();
      const nextSubjects = latestStateRef.current.rawSubjects.map((s) =>
        s.id === subjectId
          ? {
              ...s,
              isArchived: !s.isArchived,
              updatedAt: nowIso,
              schemaVersion: KRONOS_SCHEMA_VERSION,
            }
          : s,
      );
      latestStateRef.current.rawSubjects = nextSubjects;
      setRawSubjects(nextSubjects);
      void syncCatalogToCloudIfSignedIn(
        nextSubjects,
        latestStateRef.current.ddayProjects,
      );
      return { ok: true };
    },
    [syncCatalogToCloudIfSignedIn],
  );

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

  const addDDayProject = useCallback(
    (payload: AddDDayPayload): DDayProject => {
      const id = `dday-${Date.now().toString(36)}-${Math.random()
        .toString(36)
        .slice(2, 5)}`;
      const nowIso = new Date().toISOString();
      const newProject: DDayProject = {
        id,
        title: payload.title.trim(),
        subtitle: payload.subtitle?.trim() || undefined,
        examDateTime: payload.examDateTime,
        createdAt: nowIso,
        dailySleepHours: Math.min(14, Math.max(0, payload.dailySleepHours)),
        subjects: payload.subjects,
        status: 'active',
        updatedAt: nowIso,
        schemaVersion: KRONOS_SCHEMA_VERSION,
      };
      const nextProjects = [newProject, ...latestStateRef.current.ddayProjects];
      latestStateRef.current.ddayProjects = nextProjects;
      setDDayProjects(nextProjects);
      setActiveDDayId(id);
      void syncCatalogToCloudIfSignedIn(
        latestStateRef.current.rawSubjects,
        nextProjects,
      );
      return newProject;
    },
    [syncCatalogToCloudIfSignedIn],
  );

  const updateDDayProject = useCallback(
    (id: string, partial: Partial<Omit<DDayProject, 'id' | 'createdAt'>>) => {
      const nowIso = new Date().toISOString();
      const nextProjects = latestStateRef.current.ddayProjects.map((p) =>
        p.id === id
          ? {
              ...p,
              ...partial,
              updatedAt: nowIso,
              schemaVersion: KRONOS_SCHEMA_VERSION,
            }
          : p,
      );
      latestStateRef.current.ddayProjects = nextProjects;
      setDDayProjects(nextProjects);
      void syncCatalogToCloudIfSignedIn(
        latestStateRef.current.rawSubjects,
        nextProjects,
      );
    },
    [syncCatalogToCloudIfSignedIn],
  );

  const deleteDDayProject = useCallback(
    (id: string) => {
      const remaining = latestStateRef.current.ddayProjects.filter(
        (p) => p.id !== id,
      );
      latestStateRef.current.ddayProjects = remaining;
      setDDayProjects(remaining);
      setActiveDDayId((curr) => (curr === id ? (remaining[0]?.id ?? '') : curr));
      void syncCatalogToCloudIfSignedIn(
        latestStateRef.current.rawSubjects,
        remaining,
      );
    },
    [syncCatalogToCloudIfSignedIn],
  );

  const toggleArchiveDDayProject = useCallback(
    (id: string) => {
      const nowIso = new Date().toISOString();
      const nextProjects = latestStateRef.current.ddayProjects.map((p) =>
        p.id === id
          ? {
              ...p,
              status:
                p.status === 'archived'
                  ? ('active' as const)
                  : ('archived' as const),
              updatedAt: nowIso,
              schemaVersion: KRONOS_SCHEMA_VERSION,
            }
          : p,
      );
      latestStateRef.current.ddayProjects = nextProjects;
      setDDayProjects(nextProjects);
      void syncCatalogToCloudIfSignedIn(
        latestStateRef.current.rawSubjects,
        nextProjects,
      );
    },
    [syncCatalogToCloudIfSignedIn],
  );

  // ========================================================================
  // Real-Time Timer Actions (with Live Timer Handoff sync)
  // ========================================================================

  const startTimer = useCallback(
    (subjectId: string, mode: TimerMode, targetMinutes?: number) => {
      if (!subjectId) return;
      const validSubject = latestStateRef.current.rawSubjects.find(
        (s) => s.id === subjectId && !s.isArchived,
      );
      if (!validSubject) return;

      const resolvedMinutes =
        mode === 'countdown'
          ? Math.max(
              1,
              targetMinutes ??
                latestStateRef.current.preferences.defaultFocusMinutes,
            )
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
      latestStateRef.current.activeTimer = timer;
      setSelectedSubjectIdState(subjectId);
      setActiveTimer(timer);
      setRemoteHandoffDeviceLabel(null);
      setIsFocusMinimized(false);
      setTransientOrbState(null);
      setOrbPulseNonce((n) => n + 1);
      void syncActiveTimerToCloudIfSignedIn(timer);
    },
    [syncActiveTimerToCloudIfSignedIn],
  );

  const startQuickSubjectSession = useCallback(
    (subjectId: string) => {
      if (!subjectId) return;
      const validSubject = latestStateRef.current.rawSubjects.find(
        (s) => s.id === subjectId && !s.isArchived,
      );
      if (!validSubject) return;
      unlockAudioContext();
      startTimer(
        subjectId,
        'countdown',
        latestStateRef.current.preferences.defaultFocusMinutes,
      );
    },
    [startTimer],
  );

  const pauseTimer = useCallback(
    (options?: { countPause?: boolean; capAtSeconds?: number }) => {
      const prev = latestStateRef.current.activeTimer;
      if (!prev || prev.pausedAt !== null) return;
      const countPause = options?.countPause ?? true;
      const capAtSeconds = options?.capAtSeconds;
      const pausedAt =
        capAtSeconds !== undefined
          ? prev.startedAt + prev.accumulatedPausedMs + capAtSeconds * 1000
          : Date.now();
      const nextTimer: ActiveTimerState = {
        ...prev,
        pausedAt,
        pauseCount: countPause ? prev.pauseCount + 1 : prev.pauseCount,
      };
      latestStateRef.current.activeTimer = nextTimer;
      setActiveTimer(nextTimer);
      setRemoteHandoffDeviceLabel(null);
      void syncActiveTimerToCloudIfSignedIn(nextTimer);
    },
    [syncActiveTimerToCloudIfSignedIn],
  );

  const resumeTimer = useCallback(() => {
    const prev = latestStateRef.current.activeTimer;
    if (!prev || prev.pausedAt === null) return;
    const pausedDuration = Math.max(0, Date.now() - prev.pausedAt);
    const nextTimer: ActiveTimerState = {
      ...prev,
      pausedAt: null,
      accumulatedPausedMs: prev.accumulatedPausedMs + pausedDuration,
    };
    latestStateRef.current.activeTimer = nextTimer;
    setActiveTimer(nextTimer);
    setRemoteHandoffDeviceLabel(null);
    void syncActiveTimerToCloudIfSignedIn(nextTimer);
  }, [syncActiveTimerToCloudIfSignedIn]);

  const triggerOvertimeHeartbeat = useCallback(() => {
    const prev = latestStateRef.current.activeTimer;
    if (
      !prev ||
      prev.overtimeAlertAcknowledged ||
      prev.overtimeAlertStartedAt !== null
    ) {
      return;
    }
    const nextTimer: ActiveTimerState = {
      ...prev,
      overtimeAlertStartedAt: Date.now(),
    };
    latestStateRef.current.activeTimer = nextTimer;
    setActiveTimer(nextTimer);
    void syncActiveTimerToCloudIfSignedIn(nextTimer);
  }, [syncActiveTimerToCloudIfSignedIn]);

  const acknowledgeOvertimeHeartbeat = useCallback(() => {
    const prev = latestStateRef.current.activeTimer;
    if (!prev) return;
    const nextTimer: ActiveTimerState = {
      ...prev,
      overtimeAlertAcknowledged: true,
      overtimeAlertStartedAt: null,
    };
    latestStateRef.current.activeTimer = nextTimer;
    setActiveTimer(nextTimer);
    setTransientOrbState(null);
    void syncActiveTimerToCloudIfSignedIn(nextTimer);
  }, [syncActiveTimerToCloudIfSignedIn]);

  const registerQuickLookup = useCallback(() => {
    const prev = latestStateRef.current.activeTimer;
    if (!prev) return;
    const nextTimer: ActiveTimerState = {
      ...prev,
      quickLookups: prev.quickLookups + 1,
    };
    latestStateRef.current.activeTimer = nextTimer;
    setActiveTimer(nextTimer);
    void syncActiveTimerToCloudIfSignedIn(nextTimer);
  }, [syncActiveTimerToCloudIfSignedIn]);

  const registerShieldBreak = useCallback(() => {
    const prev = latestStateRef.current.activeTimer;
    if (!prev) return;
    const nextTimer: ActiveTimerState = {
      ...prev,
      shieldBreaks: prev.shieldBreaks + 1,
    };
    latestStateRef.current.activeTimer = nextTimer;
    setActiveTimer(nextTimer);
    void syncActiveTimerToCloudIfSignedIn(nextTimer);
  }, [syncActiveTimerToCloudIfSignedIn]);

  const discardActiveTimer = useCallback(() => {
    latestStateRef.current.activeTimer = null;
    setActiveTimer(null);
    setIsFocusMinimized(false);
    setTransientOrbState(null);
    setRemoteHandoffDeviceLabel(null);
    void syncActiveTimerToCloudIfSignedIn(null);
  }, [syncActiveTimerToCloudIfSignedIn]);

  const completeActiveTimer = useCallback(
    (
      adjustedTotalSeconds: number,
      subjectiveFocus: SubjectiveFocusScore,
    ): StudySession | null => {
      const currentTimer = latestStateRef.current.activeTimer;
      if (!currentTimer) return null;

      const safeTotalSeconds = Math.max(1, Math.round(adjustedTotalSeconds));
      const plannedSeconds = currentTimer.targetSeconds;
      const baseSeconds =
        currentTimer.mode === 'countdown'
          ? Math.min(safeTotalSeconds, plannedSeconds)
          : safeTotalSeconds;
      const overtimeSeconds =
        currentTimer.mode === 'countdown'
          ? Math.max(0, safeTotalSeconds - plannedSeconds)
          : 0;

      const quality = calculateRealQuality({
        pauseCount: currentTimer.pauseCount,
        shieldBreaks: currentTimer.shieldBreaks,
        overtimeSeconds,
        mode: currentTimer.mode,
        subjectiveFocus,
      });

      const startDate = new Date(currentTimer.startedAt);
      const wallEndMs = currentTimer.pausedAt ?? Date.now();
      const endDate = new Date(
        Math.max(wallEndMs, currentTimer.startedAt + safeTotalSeconds * 1000),
      );

      const endedIso = endDate.toISOString();
      const newSession: StudySession = {
        id: `sess-${Date.now().toString(36)}-${Math.random()
          .toString(36)
          .slice(2, 6)}`,
        subjectId: currentTimer.subjectId,
        mode: currentTimer.mode,
        startedAt: startDate.toISOString(),
        endedAt: endedIso,
        hourOfDay: startDate.getHours(),
        dayOfWeek: startDate.getDay(),
        plannedSeconds,
        baseSeconds,
        overtimeSeconds,
        totalSeconds: safeTotalSeconds,
        pauseCount: currentTimer.pauseCount,
        quickLookups: currentTimer.quickLookups,
        shieldBreaks: currentTimer.shieldBreaks,
        subjectiveFocus,
        realQuality: quality.realQuality,
        effectiveSeconds: Math.round(safeTotalSeconds * quality.realQuality),
        updatedAt: endedIso,
        schemaVersion: KRONOS_SCHEMA_VERSION,
      };

      const nextSessions = [...latestStateRef.current.sessions, newSession];
      latestStateRef.current.sessions = nextSessions;
      latestStateRef.current.activeTimer = null;

      setSessions(nextSessions);
      setActiveTimer(null);
      setIsFocusMinimized(false);
      setTransientOrbState(null);
      setRemoteHandoffDeviceLabel(null);
      setCelebrationActive(true);
      setOrbPulseNonce((n) => n + 1);

      const uid = latestStateRef.current.authUser?.uid;
      if (uid && isFirebaseConfigured) {
        setSyncStatus('syncing');
        void Promise.all([
          pushSessionToCloud(uid, newSession),
          pushActiveTimerHandoff(uid, null),
        ])
          .then(() => markSyncedNow())
          .catch(() => handleCloudMutationError());
      }

      return newSession;
    },
    [markSyncedNow, handleCloudMutationError],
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
      const previousSessionIds = new Set(
        latestStateRef.current.sessions.map((s) => s.id),
      );
      const nextSessionIds = new Set(data.sessions.map((s) => s.id));
      const obsoleteIds = [...previousSessionIds].filter(
        (id) => !nextSessionIds.has(id),
      );

      setSeedDisabledInStorage();
      const normSubjects = normalizePersistedSubjects(data.subjects);
      const normProjects = normalizePersistedDDays(data.ddayProjects);
      const normSessions = normalizePersistedSessions(data.sessions);

      latestStateRef.current.activeTimer = null;
      latestStateRef.current.preferences = data.preferences;
      latestStateRef.current.rawSubjects = normSubjects;
      latestStateRef.current.ddayProjects = normProjects;
      latestStateRef.current.sessions = normSessions;

      setActiveTimer(null);
      setRemoteHandoffDeviceLabel(null);
      setIsFocusMinimized(false);
      setTransientOrbState(null);
      setCelebrationActive(false);

      setPreferences(data.preferences);
      setRawSubjects(normSubjects);
      setDDayProjects(normProjects);
      setSessions(normSessions);

      const nextSubId =
        normSubjects.find((s) => !s.isArchived)?.id ??
        normSubjects[0]?.id ??
        '';
      setSelectedSubjectIdState(nextSubId);

      const nextDDayId =
        normProjects.find((p) => p.status === 'active')?.id ??
        normProjects[0]?.id ??
        '';
      setActiveDDayId(nextDDayId);
      setOrbPulseNonce((n) => n + 1);

      const uid = latestStateRef.current.authUser?.uid;
      if (uid && isFirebaseConfigured) {
        setSyncStatus('syncing');
        void Promise.all([
          pushProfileAndPrefsToCloud(uid, data.preferences, true),
          pushCatalogToCloud(uid, normSubjects, normProjects),
          pushSessionsBatchToCloud(uid, normSessions),
          deleteSessionsFromCloud(uid, obsoleteIds),
          pushActiveTimerHandoff(uid, null),
        ])
          .then(() => markSyncedNow())
          .catch(() => handleCloudMutationError());
      }

      return result;
    },
    [markSyncedNow, handleCloudMutationError],
  );

  const clearDemoData = useCallback(() => {
    setSeedDisabledInStorage();
    const currentSubjects = latestStateRef.current.rawSubjects;
    const currentProjects = latestStateRef.current.ddayProjects;
    const currentSessions = latestStateRef.current.sessions;
    const currentTimer = latestStateRef.current.activeTimer;

    const filtered = filterOutDemoData({
      subjects: currentSubjects,
      ddayProjects: currentProjects,
      sessions: currentSessions,
      activeTimer: currentTimer,
    });

    const removedSessions = currentSessions.length - filtered.sessions.length;
    const removedProjects =
      currentProjects.length - filtered.ddayProjects.length;
    const removedSubjects = currentSubjects.length - filtered.subjects.length;

    const keptIds = new Set(filtered.sessions.map((s) => s.id));
    const removedSessionIds = currentSessions
      .filter((s) => !keptIds.has(s.id))
      .map((s) => s.id);

    latestStateRef.current.sessions = filtered.sessions;
    latestStateRef.current.ddayProjects = filtered.ddayProjects;
    latestStateRef.current.rawSubjects = filtered.subjects;
    if (filtered.activeTimer !== currentTimer) {
      latestStateRef.current.activeTimer = filtered.activeTimer;
      setActiveTimer(filtered.activeTimer);
      setRemoteHandoffDeviceLabel(null);
    }

    setSessions(filtered.sessions);
    setDDayProjects(filtered.ddayProjects);
    setRawSubjects(filtered.subjects);

    const nextActiveSub =
      filtered.subjects.find((s) => !s.isArchived)?.id ??
      filtered.subjects[0]?.id ??
      '';
    if (!filtered.subjects.some((s) => s.id === selectedSubjectId)) {
      setSelectedSubjectIdState(nextActiveSub);
    }

    const nextActiveDDay =
      filtered.ddayProjects.find((p) => p.status === 'active')?.id ??
      filtered.ddayProjects[0]?.id ??
      '';
    if (!filtered.ddayProjects.some((p) => p.id === activeDDayId)) {
      setActiveDDayId(nextActiveDDay);
    }

    setCelebrationActive(false);
    setTransientOrbState(null);
    setOrbPulseNonce((n) => n + 1);

    const uid = latestStateRef.current.authUser?.uid;
    if (uid && isFirebaseConfigured) {
      setSyncStatus('syncing');
      void Promise.all([
        pushProfileAndPrefsToCloud(uid, latestStateRef.current.preferences, true),
        pushCatalogToCloud(uid, filtered.subjects, filtered.ddayProjects),
        deleteSessionsFromCloud(uid, removedSessionIds),
        filtered.activeTimer !== currentTimer
          ? pushActiveTimerHandoff(uid, filtered.activeTimer)
          : Promise.resolve(),
      ])
        .then(() => markSyncedNow())
        .catch(() => handleCloudMutationError());
    }

    return { removedSessions, removedProjects, removedSubjects };
  }, [selectedSubjectId, activeDDayId, markSyncedNow, handleCloudMutationError]);

  const factoryResetAllData = useCallback(() => {
    setSeedDisabledInStorage();
    cleanupLegacyStorageKeys();

    const oldSessionIds = latestStateRef.current.sessions.map((s) => s.id);
    const nextPrefs: UserPreferences = {
      ...DEFAULT_USER_PREFERENCES,
      atmosphere: latestStateRef.current.preferences.atmosphere,
      updatedAt: new Date().toISOString(),
      schemaVersion: KRONOS_SCHEMA_VERSION,
    };

    latestStateRef.current.activeTimer = null;
    latestStateRef.current.sessions = [];
    latestStateRef.current.ddayProjects = [];
    latestStateRef.current.rawSubjects = [];
    latestStateRef.current.preferences = nextPrefs;

    setActiveTimer(null);
    setRemoteHandoffDeviceLabel(null);
    setIsFocusMinimized(false);
    setTransientOrbState(null);
    setCelebrationActive(false);

    setSessions([]);
    setDDayProjects([]);
    setRawSubjects([]);
    setSelectedSubjectIdState('');
    setActiveDDayId('');
    setPreferences(nextPrefs);
    setActiveTab('hoje');
    setOrbPulseNonce((n) => n + 1);

    const uid = latestStateRef.current.authUser?.uid;
    if (uid && isFirebaseConfigured) {
      setSyncStatus('syncing');
      void Promise.all([
        pushProfileAndPrefsToCloud(uid, nextPrefs, true),
        pushCatalogToCloud(uid, [], []),
        deleteSessionsFromCloud(uid, oldSessionIds),
        pushActiveTimerHandoff(uid, null),
      ])
        .then(() => markSyncedNow())
        .catch(() => handleCloudMutationError());
    }
  }, [markSyncedNow, handleCloudMutationError]);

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

  const isRemoteHandoffActive =
    remoteHandoffDeviceLabel !== null && activeTimer !== null;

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
      settingsSection,
      setSettingsSection,
      openSettingsAt,
      isFirebaseConfigured,
      isForcedLocal: isForcedLocalMode(),
      firebaseProjectId,
      authLoading,
      authUser,
      authBusy,
      authError,
      localModeChosen,
      enterLocalMode,
      reactivateCloudSync,
      signInWithGoogle,
      signOutUser,
      syncStatus,
      lastSyncedAt,
      forceSyncNow,
      remoteHandoffDeviceLabel,
      isRemoteHandoffActive,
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
      settingsSection,
      openSettingsAt,
      authLoading,
      authUser,
      authBusy,
      authError,
      localModeChosen,
      enterLocalMode,
      reactivateCloudSync,
      signInWithGoogle,
      signOutUser,
      syncStatus,
      lastSyncedAt,
      forceSyncNow,
      remoteHandoffDeviceLabel,
      isRemoteHandoffActive,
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
