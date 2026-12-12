import type {
  CircadianSlot,
  ExamProject,
  Subject,
  UserSettings,
  WeeklyPulseDay,
} from '../types/kronos';
import { addDaysToIso, toLocalIsoDate } from '../utils/telemetry';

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
    weeklyMinutes: 165,
    targetSharePercent: 16,
    consistencyPercent: 76,
    sessionsCount: 4,
  },
];

export function createInitialExamProjects(): ExamProject[] {
  const todayIso = toLocalIsoDate(new Date());
  return [
    {
      id: 'exam-residencia',
      title: 'Residência Médica · Bloco Clínico',
      subtitle: 'Simulado final de alta densidade',
      targetDate: addDaysToIso(todayIso, 6),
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
