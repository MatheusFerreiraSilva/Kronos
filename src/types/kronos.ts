export type TabId = 'hoje' | 'dia-d' | 'radar' | 'materias';

export type ThemeMode = 'dark' | 'light';

export type AtmosphereId =
  | 'obsidian-coral'
  | 'midnight-cobalt'
  | 'graphite-lime'
  | 'alabaster-studio';

export type PriorityLevel = 'Baixa' | 'Média' | 'Crítica';

export type FocusLaunchMode = 'stopwatch' | 'timer30' | 'block50' | 'custom';

export type TimerMode = 'stopwatch' | 'countdown';

export type SubjectiveFocusScore = 1 | 2 | 3;

export type OrbState =
  | 'idle'
  | 'focus'
  | 'grace_period'
  | 'shield_broken'
  | 'overtime_checkin'
  | 'goal_completed'
  | 'dday_alert';

export interface ActiveTimerState {
  id: string;
  subjectId: string;
  mode: TimerMode;
  targetSeconds: number; // 0 for stopwatch; > 0 for countdown
  startedAt: number; // Date.now() timestamp
  pausedAt: number | null; // Date.now() when paused, null if running
  accumulatedPausedMs: number;
  pauseCount: number;
  quickLookups: number; // Tab away <= 45s
  shieldBreaks: number; // Tab away > 45s
  overtimeAlertAcknowledged: boolean;
  overtimeAlertStartedAt: number | null; // Timestamp when 30-min overtime heartbeat triggered
}

export interface StudySession {
  id: string;
  subjectId: string;
  mode: TimerMode;
  startedAt: string; // ISO timestamp
  endedAt: string; // ISO timestamp
  hourOfDay: number; // 0-23
  dayOfWeek: number; // 0-6 (JS Date.getDay: 0=Dom..6=Sáb)
  plannedSeconds: number;
  baseSeconds: number;
  overtimeSeconds: number;
  totalSeconds: number;
  pauseCount: number;
  quickLookups: number;
  shieldBreaks: number;
  subjectiveFocus: SubjectiveFocusScore;
  realQuality: number; // [0, 1]
  effectiveSeconds: number;
}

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
