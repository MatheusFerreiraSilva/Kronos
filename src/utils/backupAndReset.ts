import type {
  ActiveTimerState,
  AtmosphereId,
  DDayProject,
  DDaySubjectAllocation,
  PriorityLevel,
  StudySession,
  Subject,
  SubjectPriority,
  SubjectiveFocusScore,
  UserPreferences,
  UserSettings,
} from '../types/kronos';
import {
  deriveShortCode,
  isValidAtmosphereId,
  priorityLevelToSubjectPriority,
  subjectPriorityToLevel,
} from './telemetry';

export const KRONOS_SCHEMA_VERSION = 1 as const;

export const PREFERENCES_STORAGE_KEY = 'kronos_preferences_v1';
export const SUBJECTS_STORAGE_KEY = 'kronos_subjects_v1';
export const DDAY_STORAGE_KEY = 'kronos_dday_v1';
export const SESSIONS_STORAGE_KEY = 'kronos_sessions_v1';
export const ACTIVE_TIMER_STORAGE_KEY = 'kronos_active_timer_v1';
export const DISABLE_SEED_STORAGE_KEY = 'kronos_disable_seed_v1';

export const OFFICIAL_STORAGE_KEYS = [
  PREFERENCES_STORAGE_KEY,
  SUBJECTS_STORAGE_KEY,
  DDAY_STORAGE_KEY,
  SESSIONS_STORAGE_KEY,
  ACTIVE_TIMER_STORAGE_KEY,
  DISABLE_SEED_STORAGE_KEY,
] as const;

export const LEGACY_STORAGE_KEYS = [
  'kronos.atmosphere',
  'kronos_settings_v1',
  'kronos_exams_v1',
  'kronos_theme',
  'kronos_atmosphere',
  'kronos_tasks',
  'kronos_demo_mode',
] as const;

export const SEED_SUBJECT_IDS = new Set(['farma', 'anat', 'semi', 'pato']);
export const SEED_DDAY_IDS = new Set(['dday-residencia', 'dday-enare']);

export const DEFAULT_USER_PREFERENCES: UserPreferences = {
  atmosphere: 'obsidian-coral',
  dailyGoalMinutes: 240,
  defaultFocusMinutes: 50,
  autoOvertimeEnabled: true,
  overtimeHeartbeatMinutes: 30,
  orbShieldEnabled: true,
  soundEnabled: true,
  defaultSleepHours: 8,
  hapticEnabled: true,
  schemaVersion: KRONOS_SCHEMA_VERSION,
};

export interface KronosBackupPayload {
  version: '1.0';
  schemaVersion?: 1;
  exportedAt: string;
  preferences: UserPreferences;
  subjects: Subject[];
  ddayProjects: DDayProject[];
  sessions: StudySession[];
}

export interface BackupImportResult {
  success: boolean;
  message: string;
  data?: KronosBackupPayload;
}

export function cleanupLegacyStorageKeys(
  storage?: Pick<Storage, 'getItem' | 'removeItem'> | null,
): string[] {
  const target =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? window.localStorage
        : null;
  if (!target) return [];

  const removed: string[] = [];
  for (const key of LEGACY_STORAGE_KEYS) {
    try {
      if (target.getItem(key) !== null) {
        removed.push(key);
      }
      target.removeItem(key);
    } catch {
      // Ignore storage access errors in restricted contexts
    }
  }
  return removed;
}

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

function validIsoOrUndefined(val: unknown): string | undefined {
  if (typeof val !== 'string' || !val.trim()) return undefined;
  return Number.isNaN(Date.parse(val)) ? undefined : val;
}

export function normalizePreferences(
  raw?: Partial<UserPreferences> | null,
  legacySettings?: Partial<UserSettings> | null,
  legacyAtmosphere?: string | null,
): UserPreferences {
  const atmosphereCandidate = raw?.atmosphere ?? legacyAtmosphere ?? null;
  const atmosphere: AtmosphereId = isValidAtmosphereId(atmosphereCandidate)
    ? atmosphereCandidate
    : DEFAULT_USER_PREFERENCES.atmosphere;

  const dailyGoalRaw =
    raw?.dailyGoalMinutes ?? legacySettings?.dailyGoalMinutes;
  const defaultFocusRaw =
    raw?.defaultFocusMinutes ?? legacySettings?.defaultTimerMinutes;
  const heartbeatRaw = raw?.overtimeHeartbeatMinutes;
  const sleepRaw = raw?.defaultSleepHours;

  const normalizedHeartbeat =
    typeof heartbeatRaw === 'number' && Number.isFinite(heartbeatRaw)
      ? heartbeatRaw <= 0
        ? 0
        : Math.min(90, Math.max(5, Math.round(heartbeatRaw)))
      : DEFAULT_USER_PREFERENCES.overtimeHeartbeatMinutes;

  const updatedAt = validIsoOrUndefined(raw?.updatedAt);

  return {
    atmosphere,
    dailyGoalMinutes: Math.round(
      clampNumber(
        dailyGoalRaw,
        60,
        720,
        DEFAULT_USER_PREFERENCES.dailyGoalMinutes,
      ),
    ),
    defaultFocusMinutes: Math.round(
      clampNumber(
        defaultFocusRaw,
        5,
        180,
        DEFAULT_USER_PREFERENCES.defaultFocusMinutes,
      ),
    ),
    autoOvertimeEnabled:
      typeof raw?.autoOvertimeEnabled === 'boolean'
        ? raw.autoOvertimeEnabled
        : DEFAULT_USER_PREFERENCES.autoOvertimeEnabled,
    overtimeHeartbeatMinutes: normalizedHeartbeat,
    orbShieldEnabled:
      typeof raw?.orbShieldEnabled === 'boolean'
        ? raw.orbShieldEnabled
        : DEFAULT_USER_PREFERENCES.orbShieldEnabled,
    soundEnabled:
      typeof raw?.soundEnabled === 'boolean'
        ? raw.soundEnabled
        : typeof legacySettings?.soundEnabled === 'boolean'
          ? legacySettings.soundEnabled
          : DEFAULT_USER_PREFERENCES.soundEnabled,
    defaultSleepHours: Number(
      clampNumber(
        sleepRaw,
        4,
        12,
        DEFAULT_USER_PREFERENCES.defaultSleepHours,
      ).toFixed(1),
    ),
    hapticEnabled:
      typeof raw?.hapticEnabled === 'boolean'
        ? raw.hapticEnabled
        : typeof legacySettings?.hapticEnabled === 'boolean'
          ? legacySettings.hapticEnabled
          : true,
    ...(updatedAt ? { updatedAt } : {}),
    schemaVersion: KRONOS_SCHEMA_VERSION,
  };
}

export function preferencesToLegacySettings(prefs: UserPreferences): UserSettings {
  return {
    dailyGoalMinutes: prefs.dailyGoalMinutes,
    defaultTimerMinutes: prefs.defaultFocusMinutes,
    soundEnabled: prefs.soundEnabled,
    hapticEnabled: prefs.hapticEnabled ?? true,
  };
}

export function serializeBackupPayload(params: {
  preferences: UserPreferences;
  subjects: Subject[];
  ddayProjects: DDayProject[];
  sessions: StudySession[];
  now?: Date;
}): string {
  const nowIso = (params.now ?? new Date()).toISOString();
  const normalizedPrefs = normalizePreferences(params.preferences);
  const payload: KronosBackupPayload = {
    version: '1.0',
    schemaVersion: KRONOS_SCHEMA_VERSION,
    exportedAt: nowIso,
    preferences: {
      ...normalizedPrefs,
      updatedAt: normalizedPrefs.updatedAt ?? nowIso,
      schemaVersion: KRONOS_SCHEMA_VERSION,
    },
    subjects: params.subjects.map((sub) => ({
      ...sub,
      updatedAt: validIsoOrUndefined(sub.updatedAt) ?? nowIso,
      schemaVersion: KRONOS_SCHEMA_VERSION,
    })),
    ddayProjects: params.ddayProjects.map((proj) => ({
      ...proj,
      updatedAt: validIsoOrUndefined(proj.updatedAt) ?? proj.createdAt ?? nowIso,
      schemaVersion: KRONOS_SCHEMA_VERSION,
    })),
    sessions: params.sessions.map((sess) => ({
      ...sess,
      updatedAt: validIsoOrUndefined(sess.updatedAt) ?? sess.endedAt ?? nowIso,
      schemaVersion: KRONOS_SCHEMA_VERSION,
    })),
  };
  return JSON.stringify(payload, null, 2);
}

function isValidPriorityLevel(val: unknown): val is PriorityLevel {
  return val === 'Baixa' || val === 'Média' || val === 'Crítica';
}

function isValidSubjectPriority(val: unknown): val is SubjectPriority {
  return val === 'low' || val === 'medium' || val === 'high';
}

function sanitizeSubject(item: unknown, fallbackIso: string): Subject | null {
  if (!item || typeof item !== 'object') return null;
  const rec = item as Record<string, unknown>;
  if (typeof rec.id !== 'string' || !rec.id.trim()) return null;
  if (typeof rec.name !== 'string' || !rec.name.trim()) return null;
  if (typeof rec.color !== 'string' || !rec.color.trim()) return null;

  const defaultPriority: SubjectPriority = isValidSubjectPriority(
    rec.defaultPriority,
  )
    ? rec.defaultPriority
    : isValidPriorityLevel(rec.priority)
      ? priorityLevelToSubjectPriority(rec.priority)
      : 'medium';

  const priority: PriorityLevel = isValidPriorityLevel(rec.priority)
    ? rec.priority
    : subjectPriorityToLevel(defaultPriority);

  return {
    id: rec.id.trim(),
    name: rec.name.trim(),
    shortCode:
      typeof rec.shortCode === 'string' && rec.shortCode.trim()
        ? rec.shortCode.trim().slice(0, 4)
        : deriveShortCode(rec.name),
    color: rec.color.trim(),
    priority,
    defaultPriority,
    weeklyGoalMinutes:
      typeof rec.weeklyGoalMinutes === 'number' &&
      Number.isFinite(rec.weeklyGoalMinutes)
        ? Math.max(30, Math.round(rec.weeklyGoalMinutes))
        : 240,
    isArchived: Boolean(rec.isArchived),
    weeklyMinutes:
      typeof rec.weeklyMinutes === 'number' && Number.isFinite(rec.weeklyMinutes)
        ? Math.max(0, rec.weeklyMinutes)
        : 0,
    targetSharePercent:
      typeof rec.targetSharePercent === 'number' &&
      Number.isFinite(rec.targetSharePercent)
        ? rec.targetSharePercent
        : 15,
    consistencyPercent:
      typeof rec.consistencyPercent === 'number' &&
      Number.isFinite(rec.consistencyPercent)
        ? rec.consistencyPercent
        : 100,
    sessionsCount:
      typeof rec.sessionsCount === 'number' && Number.isFinite(rec.sessionsCount)
        ? Math.max(0, Math.round(rec.sessionsCount))
        : 0,
    updatedAt: validIsoOrUndefined(rec.updatedAt) ?? fallbackIso,
    schemaVersion: KRONOS_SCHEMA_VERSION,
  };
}

function sanitizeDDayProject(
  item: unknown,
  fallbackIso: string,
): DDayProject | null {
  if (!item || typeof item !== 'object') return null;
  const rec = item as Record<string, unknown>;
  if (typeof rec.id !== 'string' || !rec.id.trim()) return null;
  if (typeof rec.title !== 'string' || !rec.title.trim()) return null;
  if (
    typeof rec.examDateTime !== 'string' ||
    Number.isNaN(Date.parse(rec.examDateTime))
  ) {
    return null;
  }
  if (!Array.isArray(rec.subjects)) return null;

  const allocs: DDaySubjectAllocation[] = [];
  const seenAllocSubjectIds = new Set<string>();
  for (const rawAlloc of rec.subjects) {
    if (!rawAlloc || typeof rawAlloc !== 'object') continue;
    const allocRec = rawAlloc as Record<string, unknown>;
    if (typeof allocRec.subjectId !== 'string' || !allocRec.subjectId.trim()) {
      continue;
    }
    const subId = allocRec.subjectId.trim();
    if (seenAllocSubjectIds.has(subId)) continue;
    seenAllocSubjectIds.add(subId);

    allocs.push({
      subjectId: subId,
      priority: isValidSubjectPriority(allocRec.priority)
        ? allocRec.priority
        : 'medium',
      targetHours: Number(
        clampNumber(allocRec.targetHours, 0.5, 500, 4).toFixed(1),
      ),
    });
  }

  const createdAt =
    typeof rec.createdAt === 'string' && !Number.isNaN(Date.parse(rec.createdAt))
      ? rec.createdAt
      : fallbackIso;

  const status =
    rec.status === 'active' ||
    rec.status === 'completed' ||
    rec.status === 'archived'
      ? rec.status
      : 'active';

  return {
    id: rec.id.trim(),
    title: rec.title.trim(),
    subtitle:
      typeof rec.subtitle === 'string' && rec.subtitle.trim()
        ? rec.subtitle.trim()
        : undefined,
    examDateTime: rec.examDateTime,
    createdAt,
    dailySleepHours: Number(clampNumber(rec.dailySleepHours, 0, 14, 8).toFixed(1)),
    subjects: allocs,
    status,
    updatedAt: validIsoOrUndefined(rec.updatedAt) ?? createdAt,
    schemaVersion: KRONOS_SCHEMA_VERSION,
  };
}

function sanitizeStudySession(
  item: unknown,
  fallbackIso: string,
): StudySession | null {
  if (!item || typeof item !== 'object') return null;
  const rec = item as Record<string, unknown>;
  if (typeof rec.id !== 'string' || !rec.id.trim()) return null;
  if (typeof rec.subjectId !== 'string' || !rec.subjectId.trim()) return null;
  if (
    typeof rec.startedAt !== 'string' ||
    Number.isNaN(Date.parse(rec.startedAt))
  ) {
    return null;
  }
  if (
    typeof rec.totalSeconds !== 'number' ||
    !Number.isFinite(rec.totalSeconds) ||
    rec.totalSeconds <= 0
  ) {
    return null;
  }

  const startDt = new Date(rec.startedAt);
  const totalSeconds = Math.max(1, Math.round(rec.totalSeconds));
  const mode = rec.mode === 'stopwatch' ? 'stopwatch' : 'countdown';
  const plannedSeconds =
    typeof rec.plannedSeconds === 'number' && Number.isFinite(rec.plannedSeconds)
      ? Math.max(0, Math.round(rec.plannedSeconds))
      : mode === 'countdown'
        ? totalSeconds
        : 0;
  const overtimeSeconds =
    typeof rec.overtimeSeconds === 'number' &&
    Number.isFinite(rec.overtimeSeconds)
      ? Math.max(0, Math.round(rec.overtimeSeconds))
      : 0;
  const baseSeconds =
    typeof rec.baseSeconds === 'number' && Number.isFinite(rec.baseSeconds)
      ? Math.max(0, Math.round(rec.baseSeconds))
      : Math.max(0, totalSeconds - overtimeSeconds);

  const realQuality = clampNumber(rec.realQuality, 0, 1, 0.85);
  const effectiveSeconds =
    typeof rec.effectiveSeconds === 'number' &&
    Number.isFinite(rec.effectiveSeconds)
      ? Math.max(0, Math.round(rec.effectiveSeconds))
      : Math.round(totalSeconds * realQuality);

  const endedAt =
    typeof rec.endedAt === 'string' && !Number.isNaN(Date.parse(rec.endedAt))
      ? rec.endedAt
      : new Date(startDt.getTime() + totalSeconds * 1000).toISOString();

  const subjectiveFocus: SubjectiveFocusScore =
    rec.subjectiveFocus === 1 || rec.subjectiveFocus === 3
      ? rec.subjectiveFocus
      : 2;

  return {
    id: rec.id.trim(),
    subjectId: rec.subjectId.trim(),
    mode,
    startedAt: rec.startedAt,
    endedAt,
    hourOfDay:
      typeof rec.hourOfDay === 'number' &&
      rec.hourOfDay >= 0 &&
      rec.hourOfDay <= 23
        ? Math.floor(rec.hourOfDay)
        : startDt.getHours(),
    dayOfWeek:
      typeof rec.dayOfWeek === 'number' &&
      rec.dayOfWeek >= 0 &&
      rec.dayOfWeek <= 6
        ? Math.floor(rec.dayOfWeek)
        : startDt.getDay(),
    plannedSeconds,
    baseSeconds,
    overtimeSeconds,
    totalSeconds,
    pauseCount:
      typeof rec.pauseCount === 'number' && Number.isFinite(rec.pauseCount)
        ? Math.max(0, Math.round(rec.pauseCount))
        : 0,
    quickLookups:
      typeof rec.quickLookups === 'number' && Number.isFinite(rec.quickLookups)
        ? Math.max(0, Math.round(rec.quickLookups))
        : 0,
    shieldBreaks:
      typeof rec.shieldBreaks === 'number' && Number.isFinite(rec.shieldBreaks)
        ? Math.max(0, Math.round(rec.shieldBreaks))
        : 0,
    subjectiveFocus,
    realQuality,
    effectiveSeconds,
    updatedAt: validIsoOrUndefined(rec.updatedAt) ?? endedAt ?? fallbackIso,
    schemaVersion: KRONOS_SCHEMA_VERSION,
  };
}

export function sanitizeActiveTimer(
  raw: unknown,
  activeSubjectIds: Set<string>,
): ActiveTimerState | null {
  if (!raw || typeof raw !== 'object') return null;
  const rec = raw as Record<string, unknown>;
  if (typeof rec.id !== 'string' || !rec.id.trim()) return null;
  if (typeof rec.subjectId !== 'string' || !rec.subjectId.trim()) return null;
  if (!activeSubjectIds.has(rec.subjectId.trim())) return null;
  if (
    typeof rec.startedAt !== 'number' ||
    !Number.isFinite(rec.startedAt) ||
    rec.startedAt <= 0
  ) {
    return null;
  }

  const mode = rec.mode === 'stopwatch' ? 'stopwatch' : 'countdown';
  const targetSeconds =
    mode === 'countdown' &&
    typeof rec.targetSeconds === 'number' &&
    Number.isFinite(rec.targetSeconds)
      ? Math.max(60, Math.round(rec.targetSeconds))
      : 0;

  return {
    id: rec.id.trim(),
    subjectId: rec.subjectId.trim(),
    mode,
    targetSeconds,
    startedAt: rec.startedAt,
    pausedAt:
      typeof rec.pausedAt === 'number' && Number.isFinite(rec.pausedAt)
        ? rec.pausedAt
        : null,
    accumulatedPausedMs:
      typeof rec.accumulatedPausedMs === 'number' &&
      Number.isFinite(rec.accumulatedPausedMs)
        ? Math.max(0, rec.accumulatedPausedMs)
        : 0,
    pauseCount:
      typeof rec.pauseCount === 'number' && Number.isFinite(rec.pauseCount)
        ? Math.max(0, Math.round(rec.pauseCount))
        : 0,
    quickLookups:
      typeof rec.quickLookups === 'number' && Number.isFinite(rec.quickLookups)
        ? Math.max(0, Math.round(rec.quickLookups))
        : 0,
    shieldBreaks:
      typeof rec.shieldBreaks === 'number' && Number.isFinite(rec.shieldBreaks)
        ? Math.max(0, Math.round(rec.shieldBreaks))
        : 0,
    overtimeAlertAcknowledged: Boolean(rec.overtimeAlertAcknowledged),
    overtimeAlertStartedAt:
      typeof rec.overtimeAlertStartedAt === 'number' &&
      Number.isFinite(rec.overtimeAlertStartedAt)
        ? rec.overtimeAlertStartedAt
        : null,
  };
}

export function validateAndParseBackupJSON(jsonString: string): BackupImportResult {
  if (typeof jsonString !== 'string' || !jsonString.trim()) {
    return {
      success: false,
      message: 'Arquivo vazio. Selecione um backup .json válido do KRONOS.',
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonString);
  } catch {
    return {
      success: false,
      message: 'JSON inválido ou corrompido. Nenhum dado foi alterado.',
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      success: false,
      message: 'Estrutura de backup incompatível com o KRONOS.',
    };
  }

  const obj = parsed as Record<string, unknown>;
  if (obj.version !== '1.0' && obj.version !== '1') {
    return {
      success: false,
      message: 'Versão de backup não suportada. Esperada versão 1.0.',
    };
  }

  if (
    !Array.isArray(obj.subjects) ||
    !Array.isArray(obj.ddayProjects) ||
    !Array.isArray(obj.sessions)
  ) {
    return {
      success: false,
      message:
        'Backup incompleto: coleções obrigatórias (matérias, provas ou sessões) ausentes.',
    };
  }

  const nowIso = new Date().toISOString();
  const exportedAt =
    typeof obj.exportedAt === 'string' && !Number.isNaN(Date.parse(obj.exportedAt))
      ? obj.exportedAt
      : nowIso;

  const subjects: Subject[] = [];
  const seenSubjectIds = new Set<string>();
  for (const rawSub of obj.subjects) {
    const clean = sanitizeSubject(rawSub, exportedAt);
    if (!clean) {
      return {
        success: false,
        message: 'Disciplina inválida detectada no backup. Restauração cancelada.',
      };
    }
    if (!seenSubjectIds.has(clean.id)) {
      seenSubjectIds.add(clean.id);
      subjects.push(clean);
    }
  }

  const ddayProjects: DDayProject[] = [];
  const seenProjectIds = new Set<string>();
  for (const rawProj of obj.ddayProjects) {
    const clean = sanitizeDDayProject(rawProj, exportedAt);
    if (!clean) {
      return {
        success: false,
        message: 'Projeto Dia D inválido detectado no backup. Restauração cancelada.',
      };
    }
    if (!seenProjectIds.has(clean.id)) {
      seenProjectIds.add(clean.id);
      ddayProjects.push(clean);
    }
  }

  const sessions: StudySession[] = [];
  const seenSessionIds = new Set<string>();
  for (const rawSess of obj.sessions) {
    const clean = sanitizeStudySession(rawSess, exportedAt);
    if (!clean) {
      return {
        success: false,
        message: 'Registro de sessão inválido detectado no backup. Restauração cancelada.',
      };
    }
    if (!seenSessionIds.has(clean.id)) {
      seenSessionIds.add(clean.id);
      sessions.push(clean);
    }
  }

  // Referential integrity recovery: synthesize missing referenced subjects so no session/project is orphaned
  const referencedIds = new Set<string>();
  for (const s of sessions) referencedIds.add(s.subjectId);
  for (const proj of ddayProjects) {
    for (const alloc of proj.subjects) referencedIds.add(alloc.subjectId);
  }
  for (const refId of referencedIds) {
    if (!seenSubjectIds.has(refId)) {
      seenSubjectIds.add(refId);
      const label = refId.replace(/^sub-/, '').slice(0, 24) || 'Disciplina';
      subjects.push({
        id: refId,
        name: `Matéria (${label})`,
        shortCode: deriveShortCode(label),
        color: '#5E6AD2',
        priority: 'Média',
        defaultPriority: 'medium',
        weeklyGoalMinutes: 240,
        isArchived: false,
        weeklyMinutes: 0,
        targetSharePercent: 15,
        consistencyPercent: 100,
        sessionsCount: 0,
        updatedAt: exportedAt,
        schemaVersion: KRONOS_SCHEMA_VERSION,
      });
    }
  }

  const rawPrefs =
    obj.preferences && typeof obj.preferences === 'object'
      ? (obj.preferences as Partial<UserPreferences>)
      : null;

  const normalizedPrefs = normalizePreferences(rawPrefs);
  const preferences: UserPreferences = {
    ...normalizedPrefs,
    updatedAt: normalizedPrefs.updatedAt ?? exportedAt,
    schemaVersion: KRONOS_SCHEMA_VERSION,
  };

  return {
    success: true,
    message: `Backup restaurado: ${subjects.length} matéria(s), ${ddayProjects.length} prova(s) e ${sessions.length} sessão(ões).`,
    data: {
      version: '1.0',
      schemaVersion: KRONOS_SCHEMA_VERSION,
      exportedAt,
      preferences,
      subjects,
      ddayProjects,
      sessions,
    },
  };
}

export function isSeedSession(session: StudySession): boolean {
  return session.id.startsWith('seed-');
}

export function isSeedDDayProject(project: DDayProject): boolean {
  return SEED_DDAY_IDS.has(project.id);
}

/**
 * Level 1 Reset: Removes ONLY seeded demo records while preserving any real
 * user subjects, Dia D exams, and study sessions (including seed subjects that
 * have real user activity attached).
 */
export function filterOutDemoData(params: {
  subjects: Subject[];
  ddayProjects: DDayProject[];
  sessions: StudySession[];
  activeTimer: ActiveTimerState | null;
}): {
  subjects: Subject[];
  ddayProjects: DDayProject[];
  sessions: StudySession[];
  activeTimer: ActiveTimerState | null;
} {
  const keptSessions = params.sessions.filter((s) => !isSeedSession(s));
  const keptProjects = params.ddayProjects.filter(
    (p) => !isSeedDDayProject(p),
  );

  const referencedSubjectIds = new Set<string>();
  for (const sess of keptSessions) {
    referencedSubjectIds.add(sess.subjectId);
  }
  for (const proj of keptProjects) {
    for (const alloc of proj.subjects) {
      referencedSubjectIds.add(alloc.subjectId);
    }
  }
  if (params.activeTimer) {
    referencedSubjectIds.add(params.activeTimer.subjectId);
  }

  const keptSubjects = params.subjects.filter(
    (sub) =>
      !SEED_SUBJECT_IDS.has(sub.id) || referencedSubjectIds.has(sub.id),
  );

  const keptSubjectIds = new Set(keptSubjects.map((s) => s.id));
  const nextActiveTimer =
    params.activeTimer && keptSubjectIds.has(params.activeTimer.subjectId)
      ? params.activeTimer
      : null;

  return {
    subjects: keptSubjects,
    ddayProjects: keptProjects,
    sessions: keptSessions,
    activeTimer: nextActiveTimer,
  };
}
