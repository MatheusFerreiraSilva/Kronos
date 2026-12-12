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
  updatedAt?: string;
  schemaVersion?: 1;
}

export type SubjectPriority = 'low' | 'medium' | 'high';

export interface Subject {
  id: string;
  name: string;
  shortCode: string;
  color: string;
  priority: PriorityLevel;
  defaultPriority: SubjectPriority;
  weeklyGoalMinutes?: number;
  isArchived?: boolean;
  weeklyMinutes: number;
  targetSharePercent: number;
  consistencyPercent: number;
  sessionsCount: number;
  updatedAt?: string;
  schemaVersion?: 1;
}

export interface DDaySubjectAllocation {
  subjectId: string;
  priority: SubjectPriority;
  targetHours: number;
}

export type DDayStatus = 'active' | 'completed' | 'archived';

export interface DDayProject {
  id: string;
  title: string;
  subtitle?: string;
  examDateTime: string; // ISO string with exact date & time
  createdAt: string; // ISO string start of session attribution
  dailySleepHours: number; // default 8
  subjects: DDaySubjectAllocation[];
  status: DDayStatus;
  updatedAt?: string;
  schemaVersion?: 1;
}

export interface DDayTimeTelemetry {
  totalRemainingMs: number;
  totalRemainingHours: number;
  remainingDaysFloat: number;
  netUsefulHours: number;
  isCountdownLive48h: boolean;
  isExpired: boolean;
  daysRemaining: number;
}

export interface DDaySubjectComputed {
  subjectId: string;
  priority: SubjectPriority;
  priorityLevel: PriorityLevel;
  targetHours: number;
  grossHoursDone: number;
  effectiveHoursDone: number;
  deficitHours: number;
  progressPercent: number;
  paceFactor: number;
  ipdScore: number;
  isMultiExamShared: boolean;
  weightSharePercent: number;
}

export interface DDayProjectComputed {
  project: DDayProject;
  time: DDayTimeTelemetry;
  subjects: DDaySubjectComputed[];
  totalEffectiveHours: number;
  totalGrossHours: number;
  totalTargetHours: number;
  totalDeficitHours: number;
  overallProgressPercent: number;
  requiredEffectiveHoursPerDay: number;
  expectedProgressPercentToday: number;
}

export interface SubjectAnalyticsKPI {
  subjectId: string;
  totalGrossSeconds: number;
  totalEffectiveSeconds: number;
  averageRealQuality: number;
  paceFactor: number;
  paceLabel: string;
  averageBlockMinutes: number;
  sessionsCount: number;
  weeklyGrossMinutes: number;
  activeDDayProjects: { id: string; title: string }[];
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

export interface UserPreferences {
  atmosphere: AtmosphereId;
  dailyGoalMinutes: number; // default: 240 (4h)
  defaultFocusMinutes: number; // default: 50 (presets: 25, 30, 50, 60)
  autoOvertimeEnabled: boolean; // default: true
  overtimeHeartbeatMinutes: number; // default: 30 (15 | 30 | 45 | 0)
  orbShieldEnabled: boolean; // default: true
  soundEnabled: boolean; // default: true
  defaultSleepHours: number; // default: 8
  hapticEnabled?: boolean;
  updatedAt?: string;
  schemaVersion?: 1;
}

export interface FocusPreviewSession {
  mode: FocusLaunchMode;
  modeLabel: string;
  durationMinutes: number | null;
  subjectId: string;
  startedLabel: string;
}
