import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  setDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  buildFirestoreErrorInfo,
  db,
  isFirebaseConfigured,
  OperationType,
} from '../lib/firebase';
import type {
  ActiveTimerState,
  DDayProject,
  StudySession,
  Subject,
  UserPreferences,
} from '../types/kronos';
import {
  DEFAULT_USER_PREFERENCES,
  KRONOS_SCHEMA_VERSION,
  filterOutDemoData,
  normalizePreferences,
} from '../utils/backupAndReset';

export const DEVICE_ID_STORAGE_KEY = 'kronos_device_id_v1';

export type CloudSyncStatus =
  | 'offline_local'
  | 'syncing'
  | 'synced'
  | 'offline_queued'
  | 'error';

export interface CloudProfileAndPrefsDoc {
  ownerId: string;
  preferences: UserPreferences;
  disableSeed: boolean;
  updatedAt: string;
  schemaVersion: 1;
}

export interface CloudCatalogDoc {
  ownerId: string;
  subjects: Subject[];
  ddayProjects: DDayProject[];
  updatedAt: string;
  schemaVersion: 1;
}

export interface CloudActiveSessionDoc {
  ownerId: string;
  activeTimer: ActiveTimerState | null;
  originDeviceId: string;
  originDeviceLabel: string;
  updatedAt: string;
  schemaVersion: 1;
}

export interface LocalDataSnapshot {
  preferences: UserPreferences;
  subjects: Subject[];
  ddayProjects: DDayProject[];
  sessions: StudySession[];
  disableSeed: boolean;
}

export interface CloudDataSnapshot {
  preferences: UserPreferences | null;
  preferencesUpdatedAt?: string;
  disableSeed?: boolean;
  catalogUpdatedAt?: string;
  subjects: Subject[];
  ddayProjects: DDayProject[];
  sessions: StudySession[];
  hasCloudData: boolean;
}

export interface MergeResult {
  mergedPreferences: UserPreferences;
  mergedSubjects: Subject[];
  mergedDDayProjects: DDayProject[];
  mergedSessions: StudySession[];
  mergedDisableSeed: boolean;
  sessionsToPush: StudySession[];
  shouldPushProfile: boolean;
  shouldPushCatalog: boolean;
}

let volatileDeviceId: string | null = null;

export function getDeviceId(): string {
  if (volatileDeviceId) return volatileDeviceId;
  if (typeof window !== 'undefined') {
    try {
      const existing = window.localStorage.getItem(DEVICE_ID_STORAGE_KEY);
      if (existing && existing.trim()) {
        volatileDeviceId = existing.trim();
        return volatileDeviceId;
      }
      const generated =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? `dev-${crypto.randomUUID()}`
          : `dev-${Date.now().toString(36)}-${Math.random()
              .toString(36)
              .slice(2, 10)}`;
      window.localStorage.setItem(DEVICE_ID_STORAGE_KEY, generated);
      volatileDeviceId = generated;
      return generated;
    } catch {
      // Fallback in restricted environments
    }
  }
  volatileDeviceId = `dev-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 8)}`;
  return volatileDeviceId;
}

export function getDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Dispositivo KRONOS';
  const ua = navigator.userAgent || '';
  const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
  const platform = /Mac/i.test(ua)
    ? 'Mac'
    : /Windows/i.test(ua)
      ? 'Windows'
      : /iPhone|iPad/i.test(ua)
        ? 'iOS'
        : /Android/i.test(ua)
          ? 'Android'
          : 'Web';
  return `${isMobile ? 'Mobile' : 'Desktop'} · ${platform}`.slice(0, 80);
}

function parseTimestampMs(iso?: string | null): number {
  if (!iso || typeof iso !== 'string') return 0;
  const parsed = Date.parse(iso);
  return Number.isFinite(parsed) ? parsed : 0;
}

function mergeByIdLWW<T extends { id: string; updatedAt?: string }>(
  localItems: T[],
  cloudItems: T[],
): {
  merged: T[];
  localWinners: T[];
} {
  const localMap = new Map<string, T>();
  for (const item of localItems) {
    localMap.set(item.id, item);
  }
  const cloudMap = new Map<string, T>();
  for (const item of cloudItems) {
    cloudMap.set(item.id, item);
  }

  const allIds = new Set<string>([...localMap.keys(), ...cloudMap.keys()]);
  const merged: T[] = [];
  const localWinners: T[] = [];

  for (const id of allIds) {
    const localItem = localMap.get(id);
    const cloudItem = cloudMap.get(id);

    if (localItem && !cloudItem) {
      merged.push(localItem);
      localWinners.push(localItem);
    } else if (!localItem && cloudItem) {
      merged.push(cloudItem);
    } else if (localItem && cloudItem) {
      const localTs = parseTimestampMs(localItem.updatedAt);
      const cloudTs = parseTimestampMs(cloudItem.updatedAt);
      if (localTs > cloudTs) {
        merged.push(localItem);
        localWinners.push(localItem);
      } else {
        merged.push(cloudItem);
      }
    }
  }

  return { merged, localWinners };
}

/**
 * Pure Last-Write-Wins merge executed on sign-in or manual sync.
 * Ensures local records created before signing in are never overwritten by an empty cloud account.
 */
export function mergeLocalAndCloudData(
  local: LocalDataSnapshot,
  cloud: CloudDataSnapshot,
): MergeResult {
  const localPrefsTs = parseTimestampMs(local.preferences.updatedAt);
  const cloudPrefsTs = parseTimestampMs(
    cloud.preferences?.updatedAt ?? cloud.preferencesUpdatedAt,
  );

  // If cloud has no profile yet, local wins and uploads to cloud
  const useLocalPrefs = !cloud.preferences || localPrefsTs > cloudPrefsTs;
  const mergedPreferences = normalizePreferences(
    useLocalPrefs ? local.preferences : cloud.preferences,
  );
  if (!mergedPreferences.updatedAt) {
    mergedPreferences.updatedAt = new Date().toISOString();
  }

  const mergedDisableSeed = Boolean(local.disableSeed || cloud.disableSeed);

  const effectiveLocal =
    cloud.disableSeed && !local.disableSeed
      ? filterOutDemoData({
          subjects: local.subjects,
          ddayProjects: local.ddayProjects,
          sessions: local.sessions,
          activeTimer: null,
        })
      : {
          subjects: local.subjects,
          ddayProjects: local.ddayProjects,
          sessions: local.sessions,
        };

  if (!cloud.hasCloudData) {
    return {
      mergedPreferences,
      mergedSubjects: effectiveLocal.subjects,
      mergedDDayProjects: effectiveLocal.ddayProjects,
      mergedSessions: effectiveLocal.sessions,
      mergedDisableSeed,
      sessionsToPush: effectiveLocal.sessions,
      shouldPushProfile: true,
      shouldPushCatalog: true,
    };
  }

  const subjectMerge = mergeByIdLWW(effectiveLocal.subjects, cloud.subjects);
  const projectMerge = mergeByIdLWW(
    effectiveLocal.ddayProjects,
    cloud.ddayProjects,
  );
  const sessionMerge = mergeByIdLWW(effectiveLocal.sessions, cloud.sessions);

  const shouldPushCatalog =
    subjectMerge.localWinners.length > 0 ||
    projectMerge.localWinners.length > 0 ||
    (cloud.subjects.length === 0 && effectiveLocal.subjects.length > 0) ||
    (cloud.ddayProjects.length === 0 && effectiveLocal.ddayProjects.length > 0);

  return {
    mergedPreferences,
    mergedSubjects: subjectMerge.merged,
    mergedDDayProjects: projectMerge.merged,
    mergedSessions: sessionMerge.merged,
    mergedDisableSeed,
    sessionsToPush: sessionMerge.localWinners,
    shouldPushProfile:
      useLocalPrefs || Boolean(local.disableSeed && !cloud.disableSeed),
    shouldPushCatalog,
  };
}

function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return value;
}

function safeIsoNow(candidate?: string): string {
  if (candidate && candidate.length >= 18 && !Number.isNaN(Date.parse(candidate))) {
    return candidate;
  }
  return new Date().toISOString();
}

export function buildProfileDocPayload(
  uid: string,
  preferences: UserPreferences,
  disableSeed: boolean,
): CloudProfileAndPrefsDoc {
  const normalized = normalizePreferences(preferences);
  const updatedAt = safeIsoNow(normalized.updatedAt);
  return stripUndefined({
    ownerId: uid,
    preferences: {
      ...DEFAULT_USER_PREFERENCES,
      ...normalized,
      updatedAt,
      schemaVersion: KRONOS_SCHEMA_VERSION,
    },
    disableSeed: Boolean(disableSeed),
    updatedAt,
    schemaVersion: KRONOS_SCHEMA_VERSION,
  });
}

export function buildCatalogDocPayload(
  uid: string,
  subjects: Subject[],
  ddayProjects: DDayProject[],
): CloudCatalogDoc {
  const nowIso = new Date().toISOString();
  return stripUndefined({
    ownerId: uid,
    subjects: subjects.map((s) => ({
      ...s,
      updatedAt: safeIsoNow(s.updatedAt ?? nowIso),
      schemaVersion: KRONOS_SCHEMA_VERSION,
    })),
    ddayProjects: ddayProjects.map((p) => ({
      ...p,
      updatedAt: safeIsoNow(p.updatedAt ?? p.createdAt ?? nowIso),
      schemaVersion: KRONOS_SCHEMA_VERSION,
    })),
    updatedAt: nowIso,
    schemaVersion: KRONOS_SCHEMA_VERSION,
  });
}

function clampInt(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value)));
}

export function toFirestoreDocId(rawId: string): string {
  const cleaned = String(rawId || '')
    .trim()
    .replace(/[^a-zA-Z0-9_\-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 128);
  return cleaned || `ses-${Date.now().toString(36)}`;
}

export function buildSessionDocPayload(
  uid: string,
  session: StudySession,
): StudySession & { ownerId: string } {
  const docId = toFirestoreDocId(session.id);
  const updatedAt = safeIsoNow(session.updatedAt ?? session.endedAt);
  const startedAt = safeIsoNow(session.startedAt);
  const endedAt = safeIsoNow(session.endedAt ?? updatedAt);
  const totalSeconds = clampInt(session.totalSeconds, 1, 86400);
  const realQuality = Math.min(
    1,
    Math.max(0, Number.isFinite(session.realQuality) ? session.realQuality : 0.85),
  );
  return stripUndefined({
    ...session,
    id: docId,
    ownerId: uid,
    startedAt,
    endedAt,
    hourOfDay: clampInt(session.hourOfDay, 0, 23),
    dayOfWeek: clampInt(session.dayOfWeek, 0, 6),
    plannedSeconds: clampInt(session.plannedSeconds, 0, 86400),
    baseSeconds: clampInt(session.baseSeconds, 0, 86400),
    overtimeSeconds: clampInt(session.overtimeSeconds, 0, 86400),
    totalSeconds,
    pauseCount: clampInt(session.pauseCount, 0, 1000),
    quickLookups: clampInt(session.quickLookups, 0, 1000),
    shieldBreaks: clampInt(session.shieldBreaks, 0, 1000),
    subjectiveFocus:
      session.subjectiveFocus === 1 || session.subjectiveFocus === 3
        ? session.subjectiveFocus
        : 2,
    realQuality,
    effectiveSeconds: clampInt(session.effectiveSeconds, 0, 86400),
    updatedAt,
    schemaVersion: KRONOS_SCHEMA_VERSION,
  });
}

export function buildActiveSessionPayload(
  uid: string,
  activeTimer: ActiveTimerState | null,
): CloudActiveSessionDoc {
  return stripUndefined({
    ownerId: uid,
    activeTimer: activeTimer
      ? {
          id: activeTimer.id,
          subjectId: activeTimer.subjectId,
          mode: activeTimer.mode,
          targetSeconds: clampInt(activeTimer.targetSeconds, 0, 86400),
          startedAt: Math.max(1, Math.round(activeTimer.startedAt)),
          pausedAt:
            activeTimer.pausedAt !== null
              ? Math.max(1, Math.round(activeTimer.pausedAt))
              : null,
          accumulatedPausedMs: Math.max(
            0,
            Math.round(activeTimer.accumulatedPausedMs),
          ),
          pauseCount: clampInt(activeTimer.pauseCount, 0, 1000),
          quickLookups: clampInt(activeTimer.quickLookups, 0, 1000),
          shieldBreaks: clampInt(activeTimer.shieldBreaks, 0, 1000),
          overtimeAlertAcknowledged: Boolean(
            activeTimer.overtimeAlertAcknowledged,
          ),
          overtimeAlertStartedAt:
            activeTimer.overtimeAlertStartedAt !== null
              ? Math.max(1, Math.round(activeTimer.overtimeAlertStartedAt))
              : null,
        }
      : null,
    originDeviceId: getDeviceId(),
    originDeviceLabel: getDeviceLabel(),
    updatedAt: new Date().toISOString(),
    schemaVersion: KRONOS_SCHEMA_VERSION,
  });
}

export async function fetchUserCloudSnapshot(
  uid: string,
): Promise<CloudDataSnapshot> {
  if (!isFirebaseConfigured || !db || !uid) {
    return {
      preferences: null,
      subjects: [],
      ddayProjects: [],
      sessions: [],
      hasCloudData: false,
    };
  }

  const profilePath = `users/${uid}/data/profile_and_prefs`;
  const catalogPath = `users/${uid}/data/catalog`;
  const sessionsPath = `users/${uid}/sessions`;

  try {
    const profileSnap = await getDoc(doc(db, 'users', uid, 'data', 'profile_and_prefs'));
    const catalogSnap = await getDoc(doc(db, 'users', uid, 'data', 'catalog'));
    const sessionsQuery = query(
      collection(db, 'users', uid, 'sessions'),
      where('ownerId', '==', uid),
      limit(2000),
    );
    const sessionsSnap = await getDocs(sessionsQuery);

    const profileData = profileSnap.exists()
      ? (profileSnap.data() as CloudProfileAndPrefsDoc)
      : null;
    const catalogData = catalogSnap.exists()
      ? (catalogSnap.data() as CloudCatalogDoc)
      : null;
    const sessionsList: StudySession[] = sessionsSnap.docs.map((d) => {
      const raw = d.data() as StudySession & { ownerId?: string };
      const { ownerId: _omit, ...cleanSession } = raw;
      void _omit;
      return cleanSession;
    });

    const hasCloudData =
      profileSnap.exists() || catalogSnap.exists() || sessionsList.length > 0;

    return {
      preferences: profileData?.preferences ?? null,
      preferencesUpdatedAt: profileData?.updatedAt,
      disableSeed: profileData?.disableSeed ?? false,
      catalogUpdatedAt: catalogData?.updatedAt,
      subjects: Array.isArray(catalogData?.subjects) ? catalogData.subjects : [],
      ddayProjects: Array.isArray(catalogData?.ddayProjects)
        ? catalogData.ddayProjects
        : [],
      sessions: sessionsList,
      hasCloudData,
    };
  } catch (error) {
    const info = buildFirestoreErrorInfo(
      error,
      OperationType.GET,
      `${profilePath} | ${catalogPath} | ${sessionsPath}`,
    );
    console.warn('[KRONOS] Cloud fetch failed:', JSON.stringify(info));
    throw error;
  }
}

export async function pushProfileAndPrefsToCloud(
  uid: string,
  preferences: UserPreferences,
  disableSeed: boolean,
): Promise<void> {
  if (!isFirebaseConfigured || !db || !uid) return;
  const path = `users/${uid}/data/profile_and_prefs`;
  try {
    const payload = buildProfileDocPayload(uid, preferences, disableSeed);
    await setDoc(doc(db, 'users', uid, 'data', 'profile_and_prefs'), payload);
  } catch (error) {
    console.warn(
      '[KRONOS] Profile push failed:',
      JSON.stringify(buildFirestoreErrorInfo(error, OperationType.WRITE, path)),
    );
    throw error;
  }
}

export async function pushCatalogToCloud(
  uid: string,
  subjects: Subject[],
  ddayProjects: DDayProject[],
): Promise<void> {
  if (!isFirebaseConfigured || !db || !uid) return;
  const path = `users/${uid}/data/catalog`;
  try {
    const payload = buildCatalogDocPayload(uid, subjects, ddayProjects);
    await setDoc(doc(db, 'users', uid, 'data', 'catalog'), payload);
  } catch (error) {
    console.warn(
      '[KRONOS] Catalog push failed:',
      JSON.stringify(buildFirestoreErrorInfo(error, OperationType.WRITE, path)),
    );
    throw error;
  }
}

export async function pushSessionToCloud(
  uid: string,
  session: StudySession,
): Promise<void> {
  if (!isFirebaseConfigured || !db || !uid) return;
  const docId = toFirestoreDocId(session.id);
  const path = `users/${uid}/sessions/${docId}`;
  try {
    const payload = buildSessionDocPayload(uid, session);
    await setDoc(doc(db, 'users', uid, 'sessions', docId), payload);
  } catch (error) {
    console.warn(
      '[KRONOS] Session push failed:',
      JSON.stringify(buildFirestoreErrorInfo(error, OperationType.WRITE, path)),
    );
    throw error;
  }
}

export async function pushSessionsBatchToCloud(
  uid: string,
  sessions: StudySession[],
): Promise<void> {
  if (!isFirebaseConfigured || !db || !uid || sessions.length === 0) return;
  const path = `users/${uid}/sessions`;
  try {
    const chunkSize = 400;
    for (let i = 0; i < sessions.length; i += chunkSize) {
      const batch = writeBatch(db);
      const slice = sessions.slice(i, i + chunkSize);
      for (const session of slice) {
        const payload = buildSessionDocPayload(uid, session);
        const ref = doc(db, 'users', uid, 'sessions', payload.id);
        batch.set(ref, payload);
      }
      await batch.commit();
    }
  } catch (error) {
    console.warn(
      '[KRONOS] Batch sessions push failed:',
      JSON.stringify(buildFirestoreErrorInfo(error, OperationType.WRITE, path)),
    );
    throw error;
  }
}

export async function deleteSessionsFromCloud(
  uid: string,
  sessionIds: string[],
): Promise<void> {
  if (!isFirebaseConfigured || !db || !uid || sessionIds.length === 0) return;
  const path = `users/${uid}/sessions`;
  try {
    const chunkSize = 400;
    for (let i = 0; i < sessionIds.length; i += chunkSize) {
      const batch = writeBatch(db);
      const slice = sessionIds.slice(i, i + chunkSize);
      for (const sessionId of slice) {
        batch.delete(doc(db, 'users', uid, 'sessions', toFirestoreDocId(sessionId)));
      }
      await batch.commit();
    }
  } catch (error) {
    console.warn(
      '[KRONOS] Delete sessions failed:',
      JSON.stringify(buildFirestoreErrorInfo(error, OperationType.DELETE, path)),
    );
    throw error;
  }
}

export async function pushActiveTimerHandoff(
  uid: string,
  activeTimer: ActiveTimerState | null,
): Promise<void> {
  if (!isFirebaseConfigured || !db || !uid) return;
  const path = `users/${uid}/state/activeSession`;
  try {
    const payload = buildActiveSessionPayload(uid, activeTimer);
    await setDoc(doc(db, 'users', uid, 'state', 'activeSession'), payload);
  } catch (error) {
    console.warn(
      '[KRONOS] ActiveTimer Handoff push failed:',
      JSON.stringify(buildFirestoreErrorInfo(error, OperationType.WRITE, path)),
    );
    throw error;
  }
}

export interface CloudSubscriptionCallbacks {
  onProfileAndPrefs: (
    preferences: UserPreferences,
    disableSeed: boolean,
    fromCache: boolean,
  ) => void;
  onCatalog: (
    subjects: Subject[],
    ddayProjects: DDayProject[],
    fromCache: boolean,
  ) => void;
  onSessions: (sessions: StudySession[], fromCache: boolean) => void;
  onRemoteActiveTimer: (
    activeTimer: ActiveTimerState | null,
    originDeviceLabel: string,
    fromCache: boolean,
  ) => void;
  onSyncStatusChange: (status: CloudSyncStatus) => void;
}

export function subscribeToUserCloud(
  uid: string,
  callbacks: CloudSubscriptionCallbacks,
): () => void {
  if (!isFirebaseConfigured || !db || !uid) {
    return () => {};
  }

  const localDeviceId = getDeviceId();
  const unsubs: Unsubscribe[] = [];

  const updateMetaStatus = (fromCache: boolean, hasPendingWrites: boolean) => {
    if (hasPendingWrites && typeof navigator !== 'undefined' && !navigator.onLine) {
      callbacks.onSyncStatusChange('offline_queued');
    } else if (fromCache && typeof navigator !== 'undefined' && !navigator.onLine) {
      callbacks.onSyncStatusChange('offline_queued');
    } else {
      callbacks.onSyncStatusChange('synced');
    }
  };

  unsubs.push(
    onSnapshot(
      doc(db, 'users', uid, 'data', 'profile_and_prefs'),
      { includeMetadataChanges: true },
      (snap) => {
        updateMetaStatus(snap.metadata.fromCache, snap.metadata.hasPendingWrites);
        if (!snap.exists() || snap.metadata.hasPendingWrites) return;
        const data = snap.data() as CloudProfileAndPrefsDoc;
        if (data?.preferences) {
          callbacks.onProfileAndPrefs(
            normalizePreferences(data.preferences),
            Boolean(data.disableSeed),
            snap.metadata.fromCache,
          );
        }
      },
      (error) => {
        console.warn(
          '[KRONOS] Profile listener error:',
          JSON.stringify(
            buildFirestoreErrorInfo(
              error,
              OperationType.GET,
              `users/${uid}/data/profile_and_prefs`,
            ),
          ),
        );
        callbacks.onSyncStatusChange('error');
      },
    ),
  );

  unsubs.push(
    onSnapshot(
      doc(db, 'users', uid, 'data', 'catalog'),
      { includeMetadataChanges: true },
      (snap) => {
        updateMetaStatus(snap.metadata.fromCache, snap.metadata.hasPendingWrites);
        if (!snap.exists() || snap.metadata.hasPendingWrites) return;
        const data = snap.data() as CloudCatalogDoc;
        callbacks.onCatalog(
          Array.isArray(data?.subjects) ? data.subjects : [],
          Array.isArray(data?.ddayProjects) ? data.ddayProjects : [],
          snap.metadata.fromCache,
        );
      },
      (error) => {
        console.warn(
          '[KRONOS] Catalog listener error:',
          JSON.stringify(
            buildFirestoreErrorInfo(
              error,
              OperationType.GET,
              `users/${uid}/data/catalog`,
            ),
          ),
        );
        callbacks.onSyncStatusChange('error');
      },
    ),
  );

  const sessionsQuery = query(
    collection(db, 'users', uid, 'sessions'),
    where('ownerId', '==', uid),
    limit(2000),
  );
  unsubs.push(
    onSnapshot(
      sessionsQuery,
      { includeMetadataChanges: true },
      (snap) => {
        updateMetaStatus(snap.metadata.fromCache, snap.metadata.hasPendingWrites);
        if (snap.metadata.hasPendingWrites) return;
        const nextSessions: StudySession[] = snap.docs.map((d) => {
          const raw = d.data() as StudySession & { ownerId?: string };
          const { ownerId: _omit, ...cleanSession } = raw;
          void _omit;
          return cleanSession;
        });
        callbacks.onSessions(nextSessions, snap.metadata.fromCache);
      },
      (error) => {
        console.warn(
          '[KRONOS] Sessions listener error:',
          JSON.stringify(
            buildFirestoreErrorInfo(
              error,
              OperationType.LIST,
              `users/${uid}/sessions`,
            ),
          ),
        );
        callbacks.onSyncStatusChange('error');
      },
    ),
  );

  unsubs.push(
    onSnapshot(
      doc(db, 'users', uid, 'state', 'activeSession'),
      { includeMetadataChanges: true },
      (snap) => {
        updateMetaStatus(snap.metadata.fromCache, snap.metadata.hasPendingWrites);
        if (!snap.exists() || snap.metadata.hasPendingWrites) return;
        const data = snap.data() as CloudActiveSessionDoc;
        // Critical Anti-Loop Guard: ignore updates originating from this browser
        if (!data || data.originDeviceId === localDeviceId) return;

        callbacks.onRemoteActiveTimer(
          data.activeTimer ?? null,
          data.originDeviceLabel || 'Outro dispositivo',
          snap.metadata.fromCache,
        );
      },
      (error) => {
        console.warn(
          '[KRONOS] ActiveSession listener error:',
          JSON.stringify(
            buildFirestoreErrorInfo(
              error,
              OperationType.GET,
              `users/${uid}/state/activeSession`,
            ),
          ),
        );
      },
    ),
  );

  return () => {
    for (const unsub of unsubs) {
      unsub();
    }
  };
}
