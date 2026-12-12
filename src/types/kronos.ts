export type TabId = 'hoje' | 'dia-d' | 'radar' | 'materias';

export type ThemeMode = 'dark' | 'light';

export type AtmosphereId =
  | 'obsidian-coral'
  | 'midnight-cobalt'
  | 'graphite-lime'
  | 'alabaster-studio';

export type PriorityLevel = 'Baixa' | 'Média' | 'Crítica';

export type FocusLaunchMode = 'stopwatch' | 'timer30' | 'block50';

export interface Subject {
  id: string;
  name: string;
  shortCode: string;
  color: string;
  priority: PriorityLevel;
  weeklyMinutes: number;
  targetSharePercent: number;
  consistencyPercent: number;
  sessionsCount: number;
}

export interface ExamSubjectAllocation {
  subjectId: string;
  weightPercent: number;
  completedHours: number;
  targetHours: number;
}

export interface ExamProject {
  id: string;
  title: string;
  subtitle: string;
  targetDate: string; // YYYY-MM-DD
  allocations: ExamSubjectAllocation[];
}

export interface WeeklyPulseDay {
  dayShort: string;
  dayFull: string;
  minutesStudied: number;
  goalMinutes: number;
  isToday?: boolean;
}

export interface CircadianSlot {
  dayIndex: number; // 0 = Seg .. 6 = Dom
  bandIndex: number; // 0 = 06-09 .. 5 = 21-00
  intensity: 0 | 1 | 2 | 3 | 4;
  minutes: number;
  focusQuality: number; // 0-100
}

export interface UserSettings {
  dailyGoalMinutes: number;
  defaultTimerMinutes: number;
  soundEnabled: boolean;
  hapticEnabled: boolean;
}

export interface FocusPreviewSession {
  mode: FocusLaunchMode;
  modeLabel: string;
  durationMinutes: number | null;
  subjectId: string;
  startedLabel: string;
}
