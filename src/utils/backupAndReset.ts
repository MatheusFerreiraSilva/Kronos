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

export const PREFERENCES_STORAGE_KEY = 'kronos_preferences_v1';
export const DISABLE_SEED_STORAGE_KEY = 'kronos_disable_seed_v1';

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
};

export interface KronosBackupPayload {
  version: '1.0';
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

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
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
  const payload: KronosBackupPayload = {
    version: '1.0',
    exportedAt: (params.now ?? new Date()).toISOString(),
    preferences: normalizePreferences(params.preferences),
    subjects: params.subjects,
    ddayProjects: params.ddayProjects,
    sessions: params.sessions,
  };
  return JSON.stringify(payload, null, 2);
}

function isValidPriorityLevel(val: unknown): val is PriorityLevel {
  return val === 'Baixa' || val === 'Média' || val === 'Crítica';
}

function isValidSubjectPriority(val: unknown): val is SubjectPriority {
  return val === 'low' || val === 'medium' || val === 'high';
}

function sanitizeSubject(item: unknown): Subject | null {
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
  };
}

function sanitizeDDayProject(item: unknown): DDayProject | null {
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
  for (const rawAlloc of rec.subjects) {
    if (!rawAlloc || typeof rawAlloc !== 'object') continue;
    const allocRec = rawAlloc as Record<string, unknown>;
    if (typeof allocRec.subjectId !== 'string' || !allocRec.subjectId.trim()) {
      continue;
    }
    allocs.push({
      subjectId: allocRec.subjectId.trim(),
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
      : new Date().toISOString();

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
  };
}

function sanitizeStudySession(item: unknown): StudySession | null {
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

  const subjects: Subject[] = [];
  for (const rawSub of obj.subjects) {
    const clean = sanitizeSubject(rawSub);
    if (!clean) {
      return {
        success: false,
        message: 'Disciplina inválida detectada no backup. Restauração cancelada.',
      };
    }
    subjects.push(clean);
  }

  const ddayProjects: DDayProject[] = [];
  for (const rawProj of obj.ddayProjects) {
    const clean = sanitizeDDayProject(rawProj);
    if (!clean) {
      return {
        success: false,
        message: 'Projeto Dia D inválido detectado no backup. Restauração cancelada.',
      };
    }
    ddayProjects.push(clean);
  }

  const sessions: StudySession[] = [];
  for (const rawSess of obj.sessions) {
    const clean = sanitizeStudySession(rawSess);
    if (!clean) {
      return {
        success: false,
        message: 'Registro de sessão inválido detectado no backup. Restauração cancelada.',
      };
    }
    sessions.push(clean);
  }

  const rawPrefs =
    obj.preferences && typeof obj.preferences === 'object'
      ? (obj.preferences as Partial<UserPreferences>)
      : null;

  const preferences = normalizePreferences(rawPrefs);
  const exportedAt =
    typeof obj.exportedAt === 'string' && !Number.isNaN(Date.parse(obj.exportedAt))
      ? obj.exportedAt
      : new Date().toISOString();

  return {
    success: true,
    message: `Backup restaurado: ${subjects.length} matéria(s), ${ddayProjects.length} prova(s) e ${sessions.length} sessão(ões).`,
    data: {
      version: '1.0',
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
