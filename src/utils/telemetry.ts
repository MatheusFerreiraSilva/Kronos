import type {
  ActiveTimerState,
  AtmosphereId,
  CircadianSlot,
  ExamSubjectAllocation,
  PriorityLevel,
  StudySession,
  Subject,
  SubjectiveFocusScore,
  ThemeMode,
  TimerMode,
  WeeklyPulseDay,
} from '../types/kronos';

const PRIORITY_RANK: Record<PriorityLevel, number> = {
  Crítica: 3,
  Média: 2,
  Baixa: 1,
};

export function formatMinutesToClock(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

export function formatSecondsClock(
  totalSeconds: number,
  alwaysShowHours = false,
): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;

  if (alwaysShowHours || hours > 0) {
    return `${String(hours).padStart(2, '0')}:${String(mins).padStart(
      2,
      '0',
    )}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatHoursCompact(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;
  if (hours === 0) return `${mins}m`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${String(mins).padStart(2, '0')}m`;
}

export function formatSecondsCompact(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  if (safe < 60) return `${safe}s`;
  return formatHoursCompact(Math.round(safe / 60));
}

export interface FocusProgressResult {
  percentage: number;
  clampedRatio: number;
  remainingMinutes: number;
  isGoalReached: boolean;
}

export function calculateFocusProgress(
  studiedMinutes: number,
  goalMinutes: number,
): FocusProgressResult {
  const safeStudied = Math.max(0, studiedMinutes);
  const safeGoal = Math.max(1, goalMinutes);
  const rawRatio = safeStudied / safeGoal;
  const clampedRatio = Math.min(1, Math.max(0, rawRatio));
  const percentage = Math.round(rawRatio * 100);
  const remainingMinutes = Math.max(0, safeGoal - safeStudied);

  return {
    percentage,
    clampedRatio,
    remainingMinutes,
    isGoalReached: safeStudied >= safeGoal,
  };
}

// ============================================================================
// Real-Clock Temporal Engine & Real Quality (Q_real) Formulas
// ============================================================================

export function computeElapsedTimerSeconds(
  timer: ActiveTimerState,
  nowMs: number,
): number {
  const refMs = timer.pausedAt !== null ? timer.pausedAt : nowMs;
  const activeMs = refMs - timer.startedAt - timer.accumulatedPausedMs;
  return Math.max(0, Math.floor(activeMs / 1000));
}

export interface DecomposedTimer {
  baseSeconds: number;
  overtimeSeconds: number;
  remainingSeconds: number;
  isOvertime: boolean;
  totalSeconds: number;
  progressRatio: number;
}

export function decomposeTimerSeconds(
  mode: TimerMode,
  targetSeconds: number,
  elapsedSeconds: number,
): DecomposedTimer {
  const safeElapsed = Math.max(0, Math.floor(elapsedSeconds));
  const safeTarget = Math.max(0, Math.floor(targetSeconds));

  if (mode === 'stopwatch' || safeTarget === 0) {
    return {
      baseSeconds: safeElapsed,
      overtimeSeconds: 0,
      remainingSeconds: 0,
      isOvertime: false,
      totalSeconds: safeElapsed,
      progressRatio: (safeElapsed % 3600) / 3600,
    };
  }

  if (safeElapsed <= safeTarget) {
    return {
      baseSeconds: safeElapsed,
      overtimeSeconds: 0,
      remainingSeconds: safeTarget - safeElapsed,
      isOvertime: false,
      totalSeconds: safeElapsed,
      progressRatio: Math.min(1, safeElapsed / safeTarget),
    };
  }

  return {
    baseSeconds: safeTarget,
    overtimeSeconds: safeElapsed - safeTarget,
    remainingSeconds: 0,
    isOvertime: true,
    totalSeconds: safeElapsed,
    progressRatio: 1,
  };
}

export interface RealQualityInput {
  pauseCount: number;
  shieldBreaks: number;
  overtimeSeconds: number;
  mode: TimerMode;
  subjectiveFocus: SubjectiveFocusScore;
}

export interface RealQualityBreakdown {
  pauseFactor: number;
  shieldFactor: number;
  objectiveScore: number;
  subjectiveScore: number;
  overtimeBonus: number;
  realQuality: number;
}

/**
 * Auditable Q_real calculation:
 * - 70% objective telemetry (pause penalty + ORB shield factor)
 * - 30% subjective focus score (1/3, 2/3, 3/3)
 * - +0.03 consistency bonus if completed countdown target and did focused overtime (capped at 1.0)
 */
export function calculateRealQuality(
  input: RealQualityInput,
): RealQualityBreakdown {
  const pauseFactor = Math.exp(-0.15 * Math.max(0, input.pauseCount));
  const shieldFactor =
    input.shieldBreaks > 0
      ? Math.max(0.55, 1 - 0.15 * input.shieldBreaks)
      : 1.0;
  const objectiveScore = Math.min(1, pauseFactor * shieldFactor);
  const subjectiveScore = input.subjectiveFocus / 3;
  const overtimeBonus =
    input.mode === 'countdown' && input.overtimeSeconds > 0 ? 0.03 : 0;

  const rawQuality =
    0.7 * objectiveScore + 0.3 * subjectiveScore + overtimeBonus;
  const realQuality = Math.min(1, Math.max(0, Number(rawQuality.toFixed(3))));

  return {
    pauseFactor,
    shieldFactor,
    objectiveScore,
    subjectiveScore,
    overtimeBonus,
    realQuality,
  };
}

export function formatLiveTimerTitle(
  timer: ActiveTimerState | null,
  subjectName: string,
  nowMs: number,
): string {
  if (!timer) {
    return 'KRONOS • Cockpit';
  }

  const elapsed = computeElapsedTimerSeconds(timer, nowMs);
  const decomposed = decomposeTimerSeconds(
    timer.mode,
    timer.targetSeconds,
    elapsed,
  );

  const isPaused = timer.pausedAt !== null;

  if (decomposed.isOvertime) {
    const otClock = `+${formatSecondsClock(decomposed.overtimeSeconds)} OT`;
    return `${isPaused ? '⏸ ' : ''}${otClock} • ${subjectName} — KRONOS`;
  }

  const clock =
    timer.mode === 'countdown'
      ? formatSecondsClock(decomposed.remainingSeconds)
      : formatSecondsClock(decomposed.baseSeconds);

  return `${isPaused ? '⏸' : '⏱'} ${clock} • ${subjectName} — KRONOS`;
}

// ============================================================================
// Reactive Aggregators from Single Source of Truth (sessions[])
// ============================================================================

export function toLocalIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysToIso(baseIso: string, daysToAdd: number): string {
  const [y, m, d] = baseIso.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + daysToAdd);
  return toLocalIsoDate(dt);
}

/** Returns 0 = Monday .. 6 = Sunday */
export function getMondayBasedWeekdayIndex(date: Date): number {
  return (date.getDay() + 6) % 7;
}

export function getStartOfCurrentWeekLocal(referenceDate: Date): Date {
  const start = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate(),
  );
  const weekdayIdx = getMondayBasedWeekdayIndex(referenceDate);
  start.setDate(start.getDate() - weekdayIdx);
  return start;
}

export function computeTodayTotalsFromSessions(
  sessions: StudySession[],
  referenceDate: Date,
): {
  todayTotalSeconds: number;
  todayEffectiveSeconds: number;
  todayTotalMinutes: number;
} {
  const todayIso = toLocalIsoDate(referenceDate);
  let totalSec = 0;
  let effectiveSec = 0;

  for (const session of sessions) {
    const sessionIso = toLocalIsoDate(new Date(session.startedAt));
    if (sessionIso === todayIso) {
      totalSec += session.totalSeconds;
      effectiveSec += session.effectiveSeconds;
    }
  }

  return {
    todayTotalSeconds: totalSec,
    todayEffectiveSeconds: effectiveSec,
    todayTotalMinutes: Math.round(totalSec / 60),
  };
}

const WEEKDAY_LABELS: { short: string; full: string }[] = [
  { short: 'Seg', full: 'Segunda-feira' },
  { short: 'Ter', full: 'Terça-feira' },
  { short: 'Qua', full: 'Quarta-feira' },
  { short: 'Qui', full: 'Quinta-feira' },
  { short: 'Sex', full: 'Sexta-feira' },
  { short: 'Sáb', full: 'Sábado' },
  { short: 'Dom', full: 'Domingo' },
];

export function computeWeeklyPulseFromSessions(
  sessions: StudySession[],
  dailyGoalMinutes: number,
  referenceDate: Date,
): WeeklyPulseDay[] {
  const weekStart = getStartOfCurrentWeekLocal(referenceDate);
  const todayIso = toLocalIsoDate(referenceDate);
  const weekStartIso = toLocalIsoDate(weekStart);

  const dayTotalsSec = [0, 0, 0, 0, 0, 0, 0];
  const dayIsos = Array.from({ length: 7 }, (_, i) =>
    addDaysToIso(weekStartIso, i),
  );

  for (const session of sessions) {
    const iso = toLocalIsoDate(new Date(session.startedAt));
    const idx = dayIsos.indexOf(iso);
    if (idx !== -1) {
      dayTotalsSec[idx] += session.totalSeconds;
    }
  }

  return WEEKDAY_LABELS.map((meta, idx) => ({
    dayShort: meta.short,
    dayFull: meta.full,
    minutesStudied: Math.round(dayTotalsSec[idx] / 60),
    goalMinutes: dailyGoalMinutes,
    isToday: dayIsos[idx] === todayIso,
  }));
}

export function computeStreakDaysFromSessions(
  sessions: StudySession[],
  referenceDate: Date,
): number {
  const activeDates = new Set<string>();
  for (const session of sessions) {
    if (session.totalSeconds > 0) {
      activeDates.add(toLocalIsoDate(new Date(session.startedAt)));
    }
  }

  const todayIso = toLocalIsoDate(referenceDate);
  let streak = 0;
  let cursor = activeDates.has(todayIso)
    ? todayIso
    : addDaysToIso(todayIso, -1);

  while (activeDates.has(cursor)) {
    streak += 1;
    cursor = addDaysToIso(cursor, -1);
  }

  return streak;
}

export function computeSubjectAggregates(
  subjects: Subject[],
  sessions: StudySession[],
  referenceDate: Date,
): Subject[] {
  const weekStartIso = toLocalIsoDate(
    getStartOfCurrentWeekLocal(referenceDate),
  );
  const weekEndIso = addDaysToIso(weekStartIso, 6);

  const accBySubject = new Map<
    string,
    { seconds: number; count: number; qualitySum: number }
  >();

  for (const s of sessions) {
    const iso = toLocalIsoDate(new Date(s.startedAt));
    if (iso >= weekStartIso && iso <= weekEndIso) {
      const prev = accBySubject.get(s.subjectId) ?? {
        seconds: 0,
        count: 0,
        qualitySum: 0,
      };
      accBySubject.set(s.subjectId, {
        seconds: prev.seconds + s.totalSeconds,
        count: prev.count + 1,
        qualitySum: prev.qualitySum + s.realQuality,
      });
    }
  }

  return subjects.map((subject) => {
    const acc = accBySubject.get(subject.id);
    if (!acc) {
      return {
        ...subject,
        weeklyMinutes: 0,
        sessionsCount: 0,
      };
    }
    const avgQualityPct = Math.round((acc.qualitySum / acc.count) * 100);
    return {
      ...subject,
      weeklyMinutes: Math.round(acc.seconds / 60),
      sessionsCount: acc.count,
      consistencyPercent: Math.min(100, Math.max(50, avgQualityPct)),
    };
  });
}

export function mapHourToCircadianBand(hourOfDay: number): number {
  if (hourOfDay < 9) return 0; // 06-09h (or madrugada)
  if (hourOfDay < 12) return 1; // 09-12h
  if (hourOfDay < 15) return 2; // 12-15h
  if (hourOfDay < 18) return 3; // 15-18h
  if (hourOfDay < 21) return 4; // 18-21h
  return 5; // 21-00h
}

export function computeCircadianSlotsFromSessions(
  sessions: StudySession[],
): CircadianSlot[] {
  const matrix = new Map<
    string,
    { totalSec: number; weightedQuality: number }
  >();

  for (const s of sessions) {
    const dayIndex = (s.dayOfWeek + 6) % 7;
    const bandIndex = mapHourToCircadianBand(s.hourOfDay);
    const key = `${dayIndex}-${bandIndex}`;
    const prev = matrix.get(key) ?? { totalSec: 0, weightedQuality: 0 };
    matrix.set(key, {
      totalSec: prev.totalSec + s.totalSeconds,
      weightedQuality: prev.weightedQuality + s.realQuality * s.totalSeconds,
    });
  }

  const slots: CircadianSlot[] = [];
  for (let dayIndex = 0; dayIndex < 7; dayIndex += 1) {
    for (let bandIndex = 0; bandIndex < 6; bandIndex += 1) {
      const cell = matrix.get(`${dayIndex}-${bandIndex}`);
      if (!cell || cell.totalSec === 0) {
        slots.push({
          dayIndex,
          bandIndex,
          intensity: 0,
          minutes: 0,
          focusQuality: 0,
        });
      } else {
        const minutes = Math.max(1, Math.round(cell.totalSec / 60));
        const focusQuality = Math.min(
          100,
          Math.round((cell.weightedQuality / cell.totalSec) * 100),
        );
        const intensity: 1 | 2 | 3 | 4 =
          minutes >= 100 ? 4 : minutes >= 65 ? 3 : minutes >= 35 ? 2 : 1;
        slots.push({
          dayIndex,
          bandIndex,
          intensity,
          minutes,
          focusQuality,
        });
      }
    }
  }

  return slots;
}

// ============================================================================
// Dates, Countdown, Donut & Validation Helpers
// ============================================================================

export function getDaysRemaining(
  targetDateIso: string,
  referenceDateIso: string,
): number {
  const [ty, tm, td] = targetDateIso.split('-').map(Number);
  const [ry, rm, rd] = referenceDateIso.split('-').map(Number);
  const targetMs = Date.UTC(ty, (tm || 1) - 1, td || 1);
  const refMs = Date.UTC(ry, (rm || 1) - 1, rd || 1);
  const diffDays = Math.round((targetMs - refMs) / (1000 * 60 * 60 * 24));
  return Math.max(0, diffDays);
}

export function formatCountdownTag(daysRemaining: number): string {
  if (daysRemaining <= 0) return 'Dia D';
  return `D-${daysRemaining}`;
}

export function formatBrazilianShortDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const months = [
    'jan',
    'fev',
    'mar',
    'abr',
    'mai',
    'jun',
    'jul',
    'ago',
    'set',
    'out',
    'nov',
    'dez',
  ];
  return `${String(d).padStart(2, '0')} ${months[m - 1] ?? ''}`;
}

export interface DonutSegment {
  subjectId: string;
  name: string;
  color: string;
  weightPercent: number;
  normalizedRatio: number;
  dashLength: number;
  dashOffset: number;
}

export function computeDonutSegments(
  allocations: ExamSubjectAllocation[],
  subjects: Subject[],
  circumference: number,
  gapLength = 4,
): DonutSegment[] {
  const subjectMap = new Map(subjects.map((s) => [s.id, s]));
  const totalWeight = allocations.reduce(
    (sum, item) => sum + Math.max(0, item.weightPercent),
    0,
  );
  if (totalWeight <= 0 || allocations.length === 0) return [];

  let accumulatedOffset = 0;
  const segments: DonutSegment[] = [];

  for (const item of allocations) {
    const subject = subjectMap.get(item.subjectId);
    if (!subject || item.weightPercent <= 0) continue;

    const normalizedRatio = item.weightPercent / totalWeight;
    const rawArc = normalizedRatio * circumference;
    const effectiveGap =
      allocations.length > 1 ? Math.min(gapLength, rawArc * 0.25) : 0;
    const dashLength = Math.max(2, rawArc - effectiveGap);
    const dashOffset = accumulatedOffset === 0 ? 0 : -accumulatedOffset;
    accumulatedOffset += rawArc;

    segments.push({
      subjectId: subject.id,
      name: subject.name,
      color: subject.color,
      weightPercent: item.weightPercent,
      normalizedRatio,
      dashLength,
      dashOffset,
    });
  }

  return segments;
}

export function getMomentumLabel(
  studiedMinutes: number,
  goalMinutes: number,
  streakDays: number,
): { label: string; summary: string; tone: 'lime' | 'blue' | 'coral' } {
  const { percentage, isGoalReached } = calculateFocusProgress(
    studiedMinutes,
    goalMinutes,
  );

  if (isGoalReached) {
    return {
      label: 'Meta atingida',
      summary: `${streakDays} dias consecutivos no ritmo`,
      tone: 'lime',
    };
  }
  if (percentage >= 50) {
    return {
      label: 'Momentum estável',
      summary: `${streakDays} dias ativos em sequência`,
      tone: 'blue',
    };
  }
  return {
    label: 'Em aquecimento',
    summary: 'Inicie um bloco para acelerar o ritmo',
    tone: 'coral',
  };
}

export function sortAllocationsByPriority(
  allocations: ExamSubjectAllocation[],
  subjects: Subject[],
): ExamSubjectAllocation[] {
  const subjectMap = new Map(subjects.map((s) => [s.id, s]));
  return [...allocations].sort((a, b) => {
    const subA = subjectMap.get(a.subjectId);
    const subB = subjectMap.get(b.subjectId);
    const rankA = subA ? PRIORITY_RANK[subA.priority] : 0;
    const rankB = subB ? PRIORITY_RANK[subB.priority] : 0;
    if (rankB !== rankA) return rankB - rankA;
    return b.weightPercent - a.weightPercent;
  });
}

export function deriveShortCode(name: string): string {
  const clean = name
    .trim()
    .toUpperCase()
    .replace(/[^A-ZÀ-Ú0-9\s]/g, '');
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'MAT';
  if (parts.length === 1) return parts[0].slice(0, 3);
  return `${parts[0].slice(0, 2)}${parts[1].slice(0, 1)}`;
}

export function validateNewSubjectInput(
  name: string,
  existingSubjects: Subject[],
): { valid: boolean; error?: string; trimmedName: string } {
  const trimmedName = name.trim();
  if (trimmedName.length < 2) {
    return {
      valid: false,
      error: 'Digite pelo menos 2 caracteres para o nome da matéria.',
      trimmedName,
    };
  }
  const duplicate = existingSubjects.some(
    (s) => s.name.toLowerCase() === trimmedName.toLowerCase(),
  );
  if (duplicate) {
    return {
      valid: false,
      error: 'Já existe uma matéria com esse nome.',
      trimmedName,
    };
  }
  return { valid: true, trimmedName };
}

export function validateNewExamInput(
  title: string,
  targetDate: string,
  referenceDateIso: string,
): { valid: boolean; error?: string; trimmedTitle: string } {
  const trimmedTitle = title.trim();
  if (trimmedTitle.length < 3) {
    return {
      valid: false,
      error: 'Informe um título com pelo menos 3 caracteres.',
      trimmedTitle,
    };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(targetDate)) {
    return {
      valid: false,
      error: 'Selecione uma data válida para a prova.',
      trimmedTitle,
    };
  }
  if (targetDate < referenceDateIso) {
    return {
      valid: false,
      error: 'A data do Dia D deve ser hoje ou no futuro.',
      trimmedTitle,
    };
  }
  return { valid: true, trimmedTitle };
}

export function getGreetingByHour(hour: number): string {
  if (hour >= 5 && hour < 12) return 'Bom dia';
  if (hour >= 12 && hour < 18) return 'Boa tarde';
  return 'Boa noite';
}

export type BrandAssetVariant =
  | 'auto'
  | 'dark'
  | 'light'
  | 'lime'
  | 'split'
  | 'pwa';

export type ResolvedBrandKey = 'dark' | 'light' | 'lime' | 'split' | 'pwa';

const BRAND_ASSET_PATHS: Record<ResolvedBrandKey, string> = {
  dark: '/brand/kronos-logo-dark.png',
  light: '/brand/kronos-logo-light.png',
  lime: '/brand/kronos-logo-lime.png',
  split: '/brand/kronos-logo-split.png',
  pwa: '/brand/kronos-icon-pwa.png',
};

export function resolveBrandAsset(
  variant: BrandAssetVariant,
  theme: 'dark' | 'light',
  isGoalReached: boolean,
): { key: ResolvedBrandKey; src: string; isDarkBackdrop: boolean } {
  let key: ResolvedBrandKey;
  if (variant === 'auto') {
    if (isGoalReached) {
      key = 'lime';
    } else {
      key = theme === 'light' ? 'light' : 'dark';
    }
  } else {
    key = variant;
  }

  return {
    key,
    src: BRAND_ASSET_PATHS[key],
    isDarkBackdrop: key !== 'light',
  };
}

export interface AtmosphereMeta {
  id: AtmosphereId;
  name: string;
  shortName: string;
  description: string;
  baseTheme: ThemeMode;
  canvasColor: string;
  surfacePreview: string;
  accentPrimary: string;
  accentPrimaryEnd: string;
  accentSecondary: string;
}

export const ATMOSPHERES: AtmosphereMeta[] = [
  {
    id: 'obsidian-coral',
    name: 'Obsidian & Solar Coral',
    shortName: 'Obsidian Coral',
    description: 'Padrão noturno · Coral solar e lima',
    baseTheme: 'dark',
    canvasColor: '#08080A',
    surfacePreview: 'linear-gradient(155deg, #1B1B22 0%, #121216 100%)',
    accentPrimary: '#FF4D4D',
    accentPrimaryEnd: '#FF8A5B',
    accentSecondary: '#C8F53B',
  },
  {
    id: 'midnight-cobalt',
    name: 'Midnight & Electric Periwinkle',
    shortName: 'Midnight Cobalt',
    description: 'Foco profundo · Índigo e ciano ártico',
    baseTheme: 'dark',
    canvasColor: '#070A12',
    surfacePreview: 'linear-gradient(155deg, #151B2E 0%, #0E1220 100%)',
    accentPrimary: '#5E6AD2',
    accentPrimaryEnd: '#8B5CF6',
    accentSecondary: '#38BDF8',
  },
  {
    id: 'graphite-lime',
    name: 'Graphite & Volt Lime',
    shortName: 'Graphite Lime',
    description: 'Telemetria esportiva · Lima volt',
    baseTheme: 'dark',
    canvasColor: '#0A0C0B',
    surfacePreview: 'linear-gradient(155deg, #171C19 0%, #101412 100%)',
    accentPrimary: '#C8F53B',
    accentPrimaryEnd: '#34D399',
    accentSecondary: '#FF5C5C',
  },
  {
    id: 'alabaster-studio',
    name: 'Alabaster & Studio Coral',
    shortName: 'Alabaster Studio',
    description: 'Estúdio diurno · Contraste cristalino',
    baseTheme: 'light',
    canvasColor: '#F2F4F8',
    surfacePreview: 'linear-gradient(160deg, #FFFFFF 0%, #F8F9FC 100%)',
    accentPrimary: '#F43F5E',
    accentPrimaryEnd: '#FB7185',
    accentSecondary: '#4F46E5',
  },
];

export const ATMOSPHERE_MAP: Record<AtmosphereId, AtmosphereMeta> = {
  'obsidian-coral': ATMOSPHERES[0],
  'midnight-cobalt': ATMOSPHERES[1],
  'graphite-lime': ATMOSPHERES[2],
  'alabaster-studio': ATMOSPHERES[3],
};

export function isValidAtmosphereId(value: unknown): value is AtmosphereId {
  return (
    typeof value === 'string' &&
    Object.prototype.hasOwnProperty.call(ATMOSPHERE_MAP, value)
  );
}

export function getAtmosphereBaseTheme(atmosphere: AtmosphereId): ThemeMode {
  return ATMOSPHERE_MAP[atmosphere].baseTheme;
}

export function getThemeMetaColor(target: ThemeMode | AtmosphereId): string {
  if (target === 'dark') return ATMOSPHERE_MAP['obsidian-coral'].canvasColor;
  if (target === 'light') return ATMOSPHERE_MAP['alabaster-studio'].canvasColor;
  return ATMOSPHERE_MAP[target].canvasColor;
}

export function formatDynamicTitle(
  focusPreview: { durationMinutes: number | null; modeLabel: string } | null,
  subjectName: string,
): string {
  if (!focusPreview) {
    return 'KRONOS • Cockpit';
  }
  const clockTag =
    focusPreview.durationMinutes !== null
      ? `${String(focusPreview.durationMinutes).padStart(2, '0')}:00`
      : 'Livre';
  return `⏱ ${clockTag} • ${subjectName} — KRONOS`;
}
