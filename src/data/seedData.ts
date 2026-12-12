import type {
  CircadianSlot,
  ExamProject,
  StudySession,
  Subject,
  SubjectiveFocusScore,
  TimerMode,
  UserSettings,
  WeeklyPulseDay,
} from '../types/kronos';
import {
  addDaysToIso,
  calculateRealQuality,
  toLocalIsoDate,
} from '../utils/telemetry';

export const SUBJECT_COLOR_PALETTE = [
  { name: 'Coral Solar', hex: '#FF4D4D' },
  { name: 'Azul Periwinkle', hex: '#5E6AD2' },
  { name: 'Violeta', hex: '#8B5CF6' },
  { name: 'Lima Elétrico', hex: '#65A30D' },
  { name: 'Âmbar Preciso', hex: '#D97706' },
  { name: 'Ciano Telemetria', hex: '#0891B2' },
];

export const INITIAL_SUBJECTS: Subject[] = [
  {
    id: 'farma',
    name: 'Farmacologia',
    shortCode: 'FAR',
    color: '#FF4D4D',
    priority: 'Crítica',
    defaultPriority: 'high',
    weeklyGoalMinutes: 420,
    isArchived: false,
    weeklyMinutes: 395,
    targetSharePercent: 34,
    consistencyPercent: 94,
    sessionsCount: 8,
  },
  {
    id: 'anat',
    name: 'Anatomia Patológica',
    shortCode: 'ANP',
    color: '#5E6AD2',
    priority: 'Crítica',
    defaultPriority: 'high',
    weeklyGoalMinutes: 360,
    isArchived: false,
    weeklyMinutes: 310,
    targetSharePercent: 28,
    consistencyPercent: 89,
    sessionsCount: 6,
  },
  {
    id: 'semi',
    name: 'Semiologia',
    shortCode: 'SEM',
    color: '#8B5CF6',
    priority: 'Média',
    defaultPriority: 'medium',
    weeklyGoalMinutes: 270,
    isArchived: false,
    weeklyMinutes: 235,
    targetSharePercent: 22,
    consistencyPercent: 82,
    sessionsCount: 5,
  },
  {
    id: 'pato',
    name: 'Patologia Clínica',
    shortCode: 'PCL',
    color: '#65A30D',
    priority: 'Baixa',
    defaultPriority: 'low',
    weeklyGoalMinutes: 180,
    isArchived: false,
    weeklyMinutes: 165,
    targetSharePercent: 16,
    consistencyPercent: 76,
    sessionsCount: 4,
  },
];

function buildLocalDateTimeIso(
  referenceDate: Date,
  dayOffset: number,
  hour: number,
  minute = 0,
): string {
  const dt = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate() + dayOffset,
    hour,
    minute,
    0,
  );
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  const hh = String(dt.getHours()).padStart(2, '0');
  const mm = String(dt.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${d}T${hh}:${mm}:00`;
}

export function createInitialDDayProjects(
  referenceDate: Date = new Date(),
): import('../types/kronos').DDayProject[] {
  return [
    {
      id: 'dday-residencia',
      title: 'Residência Médica · Bloco Clínico',
      subtitle: 'Simulado final de alta densidade',
      examDateTime: buildLocalDateTimeIso(referenceDate, 4, 8, 0),
      createdAt: buildLocalDateTimeIso(referenceDate, -5, 0, 0),
      dailySleepHours: 8,
      status: 'active',
      subjects: [
        { subjectId: 'farma', priority: 'high', targetHours: 10 },
        { subjectId: 'anat', priority: 'high', targetHours: 8 },
        { subjectId: 'semi', priority: 'medium', targetHours: 6 },
        { subjectId: 'pato', priority: 'low', targetHours: 4 },
      ],
    },
    {
      id: 'dday-enare',
      title: 'ENARE · Prova Objetiva',
      subtitle: 'Ciclo de revisão cirúrgica e clínica',
      examDateTime: buildLocalDateTimeIso(referenceDate, 24, 13, 0),
      createdAt: buildLocalDateTimeIso(referenceDate, -5, 0, 0),
      dailySleepHours: 8,
      status: 'active',
      subjects: [
        { subjectId: 'anat', priority: 'high', targetHours: 18 },
        { subjectId: 'farma', priority: 'high', targetHours: 16 },
        { subjectId: 'semi', priority: 'medium', targetHours: 14 },
      ],
    },
  ];
}

export function createInitialExamProjects(): ExamProject[] {
  const todayIso = toLocalIsoDate(new Date());
  return [
    {
      id: 'exam-residencia',
      title: 'Residência Médica · Bloco Clínico',
      subtitle: 'Simulado final de alta densidade',
      targetDate: addDaysToIso(todayIso, 4),
      allocations: [
        { subjectId: 'farma', weightPercent: 36, completedHours: 18.5, targetHours: 24 },
        { subjectId: 'anat', weightPercent: 28, completedHours: 14.0, targetHours: 18 },
        { subjectId: 'semi', weightPercent: 22, completedHours: 11.0, targetHours: 14 },
        { subjectId: 'pato', weightPercent: 14, completedHours: 7.5, targetHours: 10 },
      ],
    },
    {
      id: 'exam-enare',
      title: 'ENARE · Prova Objetiva',
      subtitle: 'Ciclo de revisão cirúrgica e clínica',
      targetDate: addDaysToIso(todayIso, 24),
      allocations: [
        { subjectId: 'anat', weightPercent: 38, completedHours: 11.0, targetHours: 22 },
        { subjectId: 'farma', weightPercent: 32, completedHours: 9.5, targetHours: 18 },
        { subjectId: 'semi', weightPercent: 30, completedHours: 8.5, targetHours: 16 },
      ],
    },
  ];
}

function buildSeedSession(
  id: string,
  dayOffsetFromToday: number,
  hourOfDay: number,
  subjectId: string,
  durationMinutes: number,
  mode: TimerMode,
  subjectiveFocus: SubjectiveFocusScore,
  pauseCount: number,
  shieldBreaks: number,
  overtimeMinutes: number,
  referenceDate: Date,
): StudySession {
  const start = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate() + dayOffsetFromToday,
    hourOfDay,
    10,
    0,
  );
  const totalSeconds = durationMinutes * 60;
  const overtimeSeconds = overtimeMinutes * 60;
  const baseSeconds = Math.max(0, totalSeconds - overtimeSeconds);
  const end = new Date(start.getTime() + totalSeconds * 1000);

  const quality = calculateRealQuality({
    pauseCount,
    shieldBreaks,
    overtimeSeconds,
    mode,
    subjectiveFocus,
  });

  return {
    id,
    subjectId,
    mode,
    startedAt: start.toISOString(),
    endedAt: end.toISOString(),
    hourOfDay: start.getHours(),
    dayOfWeek: start.getDay(),
    plannedSeconds: mode === 'countdown' ? baseSeconds : 0,
    baseSeconds,
    overtimeSeconds,
    totalSeconds,
    pauseCount,
    quickLookups: pauseCount > 0 ? 1 : 0,
    shieldBreaks,
    subjectiveFocus,
    realQuality: quality.realQuality,
    effectiveSeconds: Math.round(totalSeconds * quality.realQuality),
  };
}

/**
 * Generates realistic seed StudySession[] records anchored to the current day
 * so Single Source of Truth calculations work dynamically from day one.
 */
export function createInitialSessions(
  referenceDate: Date = new Date(),
): StudySession[] {
  return [
    // Today (02:15 = 135m total)
    buildSeedSession('seed-today-1', 0, 9, 'farma', 75, 'countdown', 3, 0, 0, 15, referenceDate),
    buildSeedSession('seed-today-2', 0, 10, 'anat', 60, 'countdown', 3, 0, 0, 10, referenceDate),

    // Yesterday (-1d: 195m)
    buildSeedSession('seed-d1-1', -1, 9, 'semi', 85, 'countdown', 3, 0, 0, 5, referenceDate),
    buildSeedSession('seed-d1-2', -1, 16, 'anat', 65, 'countdown', 2, 0, 0, 0, referenceDate),
    buildSeedSession('seed-d1-3', -1, 19, 'pato', 45, 'stopwatch', 2, 1, 0, 0, referenceDate),

    // -2d (270m)
    buildSeedSession('seed-d2-1', -2, 8, 'farma', 120, 'countdown', 3, 0, 0, 20, referenceDate),
    buildSeedSession('seed-d2-2', -2, 13, 'semi', 90, 'countdown', 2, 0, 0, 0, referenceDate),
    buildSeedSession('seed-d2-3', -2, 18, 'pato', 60, 'stopwatch', 2, 1, 0, 0, referenceDate),

    // -3d (240m)
    buildSeedSession('seed-d3-1', -3, 9, 'anat', 110, 'countdown', 3, 0, 0, 10, referenceDate),
    buildSeedSession('seed-d3-2', -3, 15, 'farma', 80, 'countdown', 3, 0, 0, 0, referenceDate),
    buildSeedSession('seed-d3-3', -3, 19, 'pato', 50, 'countdown', 2, 0, 0, 0, referenceDate),

    // -4d (255m)
    buildSeedSession('seed-d4-1', -4, 9, 'farma', 120, 'countdown', 3, 0, 0, 20, referenceDate),
    buildSeedSession('seed-d4-2', -4, 15, 'anat', 75, 'countdown', 3, 0, 0, 0, referenceDate),
    buildSeedSession('seed-d4-3', -4, 19, 'semi', 60, 'stopwatch', 2, 0, 0, 0, referenceDate),
  ];
}

export const INITIAL_WEEKLY_PULSE: WeeklyPulseDay[] = [
  { dayShort: 'Seg', dayFull: 'Segunda-feira', minutesStudied: 255, goalMinutes: 240 },
  { dayShort: 'Ter', dayFull: 'Terça-feira', minutesStudied: 240, goalMinutes: 240 },
  { dayShort: 'Qua', dayFull: 'Quarta-feira', minutesStudied: 270, goalMinutes: 240 },
  { dayShort: 'Qui', dayFull: 'Quinta-feira', minutesStudied: 195, goalMinutes: 240 },
  { dayShort: 'Sex', dayFull: 'Sexta-feira', minutesStudied: 135, goalMinutes: 240, isToday: true },
  { dayShort: 'Sáb', dayFull: 'Sábado', minutesStudied: 0, goalMinutes: 240 },
  { dayShort: 'Dom', dayFull: 'Domingo', minutesStudied: 0, goalMinutes: 240 },
];

export const CIRCADIAN_TIME_BANDS = [
  '06–09h',
  '09–12h',
  '12–15h',
  '15–18h',
  '18–21h',
  '21–00h',
];

export const CIRCADIAN_DAYS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];

// 7 days x 6 time bands matrix showing morning peak (Golden Window 08:00 - 10:30)
const INTENSITY_MATRIX: (0 | 1 | 2 | 3 | 4)[][] = [
  [3, 4, 1, 2, 2, 0], // Seg
  [2, 4, 1, 3, 1, 0], // Ter
  [3, 4, 2, 2, 2, 1], // Qua
  [2, 3, 1, 2, 3, 0], // Qui
  [3, 4, 1, 1, 0, 0], // Sex
  [1, 3, 2, 1, 1, 0], // Sáb
  [0, 2, 1, 2, 1, 0], // Dom
];

export const INITIAL_CIRCADIAN_SLOTS: CircadianSlot[] = INTENSITY_MATRIX.flatMap(
  (bands, dayIndex) =>
    bands.map((intensity, bandIndex) => ({
      dayIndex,
      bandIndex,
      intensity,
      minutes: intensity === 0 ? 0 : intensity * 25 + (bandIndex === 1 ? 20 : 5),
      focusQuality:
        intensity === 0
          ? 0
          : Math.min(98, 64 + intensity * 7 + (bandIndex === 1 ? 6 : 0)),
    })),
);

export const INITIAL_SETTINGS: UserSettings = {
  dailyGoalMinutes: 240, // 04:00
  defaultTimerMinutes: 30,
  soundEnabled: true,
  hapticEnabled: true,
};

export const INITIAL_TODAY_STUDIED_MINUTES = 135; // 02:15
export const INITIAL_STREAK_DAYS = 5;
