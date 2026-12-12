import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ATMOSPHERES,
  addDaysToIso,
  calculateFocusProgress,
  calculateRealQuality,
  computeAllDDayProjects,
  computeDDayTimeTelemetry,
  computeDonutSegments,
  computeElapsedTimerSeconds,
  computeIPDScore,
  computeStreakDaysFromSessions,
  computeSubjectAggregates,
  computeSubjectAnalyticsKPIs,
  computeSubjectPaceFactor,
  computeTodayTotalsFromSessions,
  computeWeeklyPulseFromSessions,
  decomposeTimerSeconds,
  deriveShortCode,
  distributeDDayTargetHours,
  evaluateCriticalDDayAlert,
  formatCountdownHMS,
  formatCountdownTag,
  formatDynamicTitle,
  formatExactExamDateTime,
  formatLiveTimerTitle,
  formatMinutesToClock,
  formatPaceLabel,
  formatSecondsClock,
  getAtmosphereBaseTheme,
  getDaysRemaining,
  getGreetingByHour,
  getMomentumLabel,
  getThemeMetaColor,
  isValidAtmosphereId,
  resolveBrandAsset,
  sortAllocationsByPriority,
  validateNewExamInput,
  validateNewSubjectInput,
} from './telemetry';
import { createInitialDDayProjects, createInitialSessions } from '../data/seedData';
import type {
  ActiveTimerState,
  DDayProject,
  ExamSubjectAllocation,
  StudySession,
  Subject,
} from '../types/kronos';

const SAMPLE_SUBJECTS: Subject[] = [
  {
    id: 'farma',
    name: 'Farmacologia',
    shortCode: 'FAR',
    color: '#FF4D4D',
    priority: 'Crítica',
    defaultPriority: 'high',
    weeklyGoalMinutes: 420,
    isArchived: false,
    weeklyMinutes: 340,
    targetSharePercent: 35,
    consistencyPercent: 92,
    sessionsCount: 7,
  },
  {
    id: 'anat',
    name: 'Anatomia Patológica',
    shortCode: 'ANP',
    color: '#5E6AD2',
    priority: 'Média',
    defaultPriority: 'medium',
    weeklyGoalMinutes: 360,
    isArchived: false,
    weeklyMinutes: 250,
    targetSharePercent: 30,
    consistencyPercent: 85,
    sessionsCount: 5,
  },
  {
    id: 'semi',
    name: 'Semiologia',
    shortCode: 'SEM',
    color: '#8B5CF6',
    priority: 'Baixa',
    defaultPriority: 'low',
    weeklyGoalMinutes: 240,
    isArchived: false,
    weeklyMinutes: 160,
    targetSharePercent: 20,
    consistencyPercent: 78,
    sessionsCount: 4,
  },
];

test('formatMinutesToClock and formatSecondsClock render zero-padded clocks', () => {
  assert.equal(formatMinutesToClock(135), '02:15');
  assert.equal(formatMinutesToClock(240), '04:00');
  assert.equal(formatMinutesToClock(0), '00:00');

  assert.equal(formatSecondsClock(1500), '25:00');
  assert.equal(formatSecondsClock(3665), '01:01:05');
  assert.equal(formatSecondsClock(65, true), '00:01:05');
});

test('calculateFocusProgress computes ratio, percentage, and remaining minutes', () => {
  const half = calculateFocusProgress(135, 240);
  assert.equal(half.percentage, 56);
  assert.equal(half.remainingMinutes, 105);
  assert.equal(half.isGoalReached, false);

  const done = calculateFocusProgress(260, 240);
  assert.equal(done.clampedRatio, 1);
  assert.equal(done.remainingMinutes, 0);
  assert.equal(done.isGoalReached, true);
});

test('real-clock timer math computes elapsed seconds and countdown -> overtime transition', () => {
  const start = 1_000_000;
  const timer: ActiveTimerState = {
    id: 't1',
    subjectId: 'farma',
    mode: 'countdown',
    targetSeconds: 1800,
    startedAt: start,
    pausedAt: null,
    accumulatedPausedMs: 10_000,
    pauseCount: 0,
    quickLookups: 0,
    shieldBreaks: 0,
    overtimeAlertAcknowledged: false,
    overtimeAlertStartedAt: null,
  };

  // 100s elapsed including 10s paused -> 90s net
  const elapsedBefore = computeElapsedTimerSeconds(timer, start + 100_000);
  assert.equal(elapsedBefore, 90);
  const beforeDecomp = decomposeTimerSeconds('countdown', 1800, elapsedBefore);
  assert.equal(beforeDecomp.isOvertime, false);
  assert.equal(beforeDecomp.remainingSeconds, 1710);
  assert.equal(beforeDecomp.overtimeSeconds, 0);

  // While paused at +100s, advancing wall clock to +500s keeps elapsed frozen at 90s
  const pausedTimer: ActiveTimerState = { ...timer, pausedAt: start + 100_000 };
  assert.equal(computeElapsedTimerSeconds(pausedTimer, start + 500_000), 90);

  // 1900s elapsed including 10s paused -> 1890s net (90s overtime!)
  const elapsedOver = computeElapsedTimerSeconds(timer, start + 1_900_000);
  assert.equal(elapsedOver, 1890);
  const overDecomp = decomposeTimerSeconds('countdown', 1800, elapsedOver);
  assert.equal(overDecomp.isOvertime, true);
  assert.equal(overDecomp.baseSeconds, 1800);
  assert.equal(overDecomp.overtimeSeconds, 90);
  assert.equal(overDecomp.remainingSeconds, 0);
});

test('calculateRealQuality weights 70% objective, 30% subjective, and +0.03 overtime bonus', () => {
  const cleanFlow = calculateRealQuality({
    pauseCount: 0,
    shieldBreaks: 0,
    overtimeSeconds: 0,
    mode: 'countdown',
    subjectiveFocus: 3,
  });
  assert.equal(cleanFlow.realQuality, 1);

  const normalWithOvertime = calculateRealQuality({
    pauseCount: 0,
    shieldBreaks: 0,
    overtimeSeconds: 120,
    mode: 'countdown',
    subjectiveFocus: 2,
  });
  // 0.7 * 1 + 0.3 * (2/3) + 0.03 = 0.7 + 0.2 + 0.03 = 0.93
  assert.equal(normalWithOvertime.realQuality, 0.93);

  const brokenShield = calculateRealQuality({
    pauseCount: 2,
    shieldBreaks: 2,
    overtimeSeconds: 0,
    mode: 'stopwatch',
    subjectiveFocus: 1,
  });
  assert.ok(brokenShield.realQuality < 0.6);
});

test('formatLiveTimerTitle shows countdown, overtime, and paused indicators', () => {
  assert.equal(formatLiveTimerTitle(null, 'Farmacologia', 0), 'KRONOS • Cockpit');

  const start = 10_000;
  const runningTimer: ActiveTimerState = {
    id: 't1',
    subjectId: 'farma',
    mode: 'countdown',
    targetSeconds: 1800,
    startedAt: start,
    pausedAt: null,
    accumulatedPausedMs: 0,
    pauseCount: 0,
    quickLookups: 0,
    shieldBreaks: 0,
    overtimeAlertAcknowledged: false,
    overtimeAlertStartedAt: null,
  };
  assert.equal(
    formatLiveTimerTitle(runningTimer, 'Farmacologia', start + 325_000),
    '⏱ 24:35 • Farmacologia — KRONOS',
  );
  assert.equal(
    formatLiveTimerTitle(runningTimer, 'Farmacologia', start + 2_052_000),
    '+04:12 OT • Farmacologia — KRONOS',
  );
  assert.equal(
    formatLiveTimerTitle(
      { ...runningTimer, pausedAt: start + 720_000 },
      'Farmacologia',
      start + 900_000,
    ),
    '⏸ 18:00 • Farmacologia — KRONOS',
  );
});

test('reactive session aggregators derive today totals, weekly pulse, streak, and subject stats', () => {
  const refDate = new Date(2026, 11, 11, 14, 0, 0); // Friday Dec 11, 2026
  const sessions = createInitialSessions(refDate);

  const today = computeTodayTotalsFromSessions(sessions, refDate);
  assert.equal(today.todayTotalMinutes, 135);
  assert.ok(today.todayEffectiveSeconds > 0);

  const pulse = computeWeeklyPulseFromSessions(sessions, 240, refDate);
  assert.equal(pulse.length, 7);
  assert.equal(pulse[4].isToday, true);
  assert.equal(pulse[4].minutesStudied, 135);
  assert.equal(pulse[0].minutesStudied, 255);

  const streak = computeStreakDaysFromSessions(sessions, refDate);
  assert.equal(streak, 5);

  const updatedSubjects = computeSubjectAggregates(
    SAMPLE_SUBJECTS,
    sessions,
    refDate,
  );
  const farma = updatedSubjects.find((s) => s.id === 'farma');
  assert.equal(farma?.weeklyMinutes, 395);
});

test('countdown math computes D-6 accurately across dates', () => {
  const ref = '2026-12-11';
  const target = addDaysToIso(ref, 6);
  assert.equal(target, '2026-12-17');
  const days = getDaysRemaining(target, ref);
  assert.equal(days, 6);
  assert.equal(formatCountdownTag(days), 'D-6');
  assert.equal(formatCountdownTag(0), 'Dia D');
});

test('computeDonutSegments normalizes weights across circumference', () => {
  const allocations: ExamSubjectAllocation[] = [
    { subjectId: 'farma', weightPercent: 50, completedHours: 10, targetHours: 20 },
    { subjectId: 'anat', weightPercent: 30, completedHours: 6, targetHours: 12 },
    { subjectId: 'semi', weightPercent: 20, completedHours: 4, targetHours: 8 },
  ];
  const segments = computeDonutSegments(allocations, SAMPLE_SUBJECTS, 400, 4);
  assert.equal(segments.length, 3);
  assert.equal(segments[0].name, 'Farmacologia');
  assert.ok(Math.abs(segments[0].normalizedRatio - 0.5) < 1e-6);
  assert.equal(segments[0].dashOffset, 0);
  assert.ok(segments[1].dashOffset < 0);
});

test('sortAllocationsByPriority places Crítica ahead of Média and Baixa', () => {
  const allocations: ExamSubjectAllocation[] = [
    { subjectId: 'semi', weightPercent: 40, completedHours: 4, targetHours: 8 },
    { subjectId: 'anat', weightPercent: 30, completedHours: 6, targetHours: 12 },
    { subjectId: 'farma', weightPercent: 30, completedHours: 10, targetHours: 20 },
  ];
  const sorted = sortAllocationsByPriority(allocations, SAMPLE_SUBJECTS);
  assert.deepEqual(
    sorted.map((s) => s.subjectId),
    ['farma', 'anat', 'semi'],
  );
});

test('getMomentumLabel reflects progress threshold', () => {
  assert.equal(getMomentumLabel(135, 240, 5).tone, 'blue');
  assert.equal(getMomentumLabel(240, 240, 6).tone, 'lime');
  assert.equal(getMomentumLabel(30, 240, 1).tone, 'coral');
});

test('subject and exam validators reject invalid or duplicate inputs', () => {
  assert.equal(validateNewSubjectInput('A', SAMPLE_SUBJECTS).valid, false);
  assert.equal(validateNewSubjectInput('Farmacologia', SAMPLE_SUBJECTS).valid, false);
  assert.equal(validateNewSubjectInput('Neurologia', SAMPLE_SUBJECTS).valid, true);
  assert.equal(deriveShortCode('Patologia Clínica'), 'PAC');

  assert.equal(validateNewExamInput('AB', '2026-12-20', '2026-12-11').valid, false);
  assert.equal(validateNewExamInput('Simulado ENARE', '2026-12-01', '2026-12-11').valid, false);
  assert.equal(validateNewExamInput('Simulado ENARE', '2026-12-20', '2026-12-11').valid, true);
});

test('resolveBrandAsset selects dark, light, lime, split, and pwa assets accurately', () => {
  assert.equal(
    resolveBrandAsset('auto', 'dark', false).src,
    '/brand/kronos-logo-dark.png',
  );
  assert.equal(
    resolveBrandAsset('auto', 'light', false).src,
    '/brand/kronos-logo-light.png',
  );
  assert.equal(
    resolveBrandAsset('auto', 'dark', true).src,
    '/brand/kronos-logo-lime.png',
  );
  assert.equal(
    resolveBrandAsset('auto', 'light', true).src,
    '/brand/kronos-logo-lime.png',
  );
  assert.equal(
    resolveBrandAsset('split', 'dark', false).src,
    '/brand/kronos-logo-split.png',
  );
  assert.equal(
    resolveBrandAsset('pwa', 'dark', false).src,
    '/brand/kronos-icon-pwa.png',
  );
});

test('getThemeMetaColor and formatDynamicTitle sync browser chrome cleanly', () => {
  assert.equal(getThemeMetaColor('dark'), '#08080A');
  assert.equal(getThemeMetaColor('light'), '#F2F4F8');
  assert.equal(getThemeMetaColor('obsidian-coral'), '#08080A');
  assert.equal(getThemeMetaColor('midnight-cobalt'), '#070A12');
  assert.equal(getThemeMetaColor('graphite-lime'), '#0A0C0B');
  assert.equal(getThemeMetaColor('alabaster-studio'), '#F2F4F8');
  assert.equal(formatDynamicTitle(null, 'Farmacologia'), 'KRONOS • Cockpit');
  assert.equal(
    formatDynamicTitle({ durationMinutes: 30, modeLabel: 'Timer 30 min' }, 'Farmacologia'),
    '⏱ 30:00 • Farmacologia — KRONOS',
  );
  assert.equal(
    formatDynamicTitle({ durationMinutes: null, modeLabel: 'Cronômetro Livre' }, 'Semiologia'),
    '⏱ Livre • Semiologia — KRONOS',
  );
});

test('atmosphere catalog maps base themes and validates ids', () => {
  assert.equal(ATMOSPHERES.length, 4);
  assert.equal(getAtmosphereBaseTheme('obsidian-coral'), 'dark');
  assert.equal(getAtmosphereBaseTheme('midnight-cobalt'), 'dark');
  assert.equal(getAtmosphereBaseTheme('graphite-lime'), 'dark');
  assert.equal(getAtmosphereBaseTheme('alabaster-studio'), 'light');
  assert.equal(isValidAtmosphereId('midnight-cobalt'), true);
  assert.equal(isValidAtmosphereId('unknown-theme'), false);
});

test('greetings keep exact spacing for morning, afternoon, and night', () => {
  assert.equal(getGreetingByHour(8), 'Bom dia');
  assert.equal(getGreetingByHour(14), 'Boa tarde');
  assert.equal(getGreetingByHour(21), 'Boa noite');
});

test('computeDDayTimeTelemetry calculates Net Useful Hours and <48h live HMS countdown', () => {
  const nowMs = new Date(2026, 11, 11, 8, 0, 0).getTime();
  // Exactly 24h away -> 24h gross, 16h net useful after 8h sleep, live48h active
  const exam24h = new Date(2026, 11, 12, 8, 0, 0).toISOString();
  const t24 = computeDDayTimeTelemetry(exam24h, 8, nowMs);
  assert.equal(t24.isExpired, false);
  assert.equal(t24.isCountdownLive48h, true);
  assert.equal(Math.round(t24.totalRemainingHours), 24);
  assert.equal(Math.round(t24.netUsefulHours), 16);
  assert.equal(formatCountdownHMS(t24.totalRemainingMs), '24:00:00');
  assert.ok(formatExactExamDateTime(exam24h).includes('• 08:00'));

  // 5 days away -> not in 48h live mode
  const exam5d = new Date(2026, 11, 16, 8, 0, 0).toISOString();
  const t5d = computeDDayTimeTelemetry(exam5d, 8, nowMs);
  assert.equal(t5d.isCountdownLive48h, false);
  assert.equal(t5d.daysRemaining, 5);
  assert.equal(Math.round(t5d.netUsefulHours), 80); // 120h gross - 5*8h sleep

  // Past exam -> expired
  const pastExam = new Date(2026, 11, 10, 8, 0, 0).toISOString();
  const tPast = computeDDayTimeTelemetry(pastExam, 8, nowMs);
  assert.equal(tPast.isExpired, true);
  assert.equal(tPast.netUsefulHours, 0);
});

test('computeSubjectPaceFactor stays bounded in [0.85, 1.40] and reflects session quality', () => {
  assert.equal(computeSubjectPaceFactor('farma', []), 1.0);
  assert.equal(formatPaceLabel(1.0), 'Normal');

  const slowSessions: StudySession[] = [
    {
      id: 's1',
      subjectId: 'farma',
      mode: 'countdown',
      startedAt: '2026-12-10T10:00:00.000Z',
      endedAt: '2026-12-10T12:00:00.000Z',
      hourOfDay: 10,
      dayOfWeek: 4,
      plannedSeconds: 3600,
      baseSeconds: 3600,
      overtimeSeconds: 3600,
      totalSeconds: 7200,
      pauseCount: 4,
      quickLookups: 1,
      shieldBreaks: 2,
      subjectiveFocus: 1,
      realQuality: 0.55,
      effectiveSeconds: 3960,
    },
  ];
  const pace = computeSubjectPaceFactor('farma', slowSessions);
  assert.ok(pace > 1.05 && pace <= 1.4);
});

test('computeIPDScore prioritizes higher priority, higher deficit, and shorter net hours', () => {
  const highUrgency = computeIPDScore({
    priority: 'high',
    effectiveHoursDone: 2,
    targetHours: 10,
    paceFactor: 1.15,
    netUsefulHours: 32,
  });
  const lowUrgency = computeIPDScore({
    priority: 'low',
    effectiveHoursDone: 2,
    targetHours: 10,
    paceFactor: 1.0,
    netUsefulHours: 160,
  });
  assert.ok(highUrgency > lowUrgency);
});

test('computeAllDDayProjects splits shared subjects proportionally across active exams and sorts by IPD', () => {
  const refDate = new Date(2026, 11, 11, 10, 0, 0);
  const projects = createInitialDDayProjects(refDate);
  const sessions = createInitialSessions(refDate);

  const computed = computeAllDDayProjects(projects, sessions, refDate.getTime());
  assert.equal(computed.length, 2);

  const res = computed.find((c) => c.project.id === 'dday-residencia')!;
  const enare = computed.find((c) => c.project.id === 'dday-enare')!;

  const farmaRes = res.subjects.find((s) => s.subjectId === 'farma')!;
  const farmaEnare = enare.subjects.find((s) => s.subjectId === 'farma')!;
  const patoRes = res.subjects.find((s) => s.subjectId === 'pato')!;

  // Farmacologia is shared across both active exams; Patologia is only in Residencia
  assert.equal(farmaRes.isMultiExamShared, true);
  assert.equal(farmaEnare.isMultiExamShared, true);
  assert.equal(patoRes.isMultiExamShared, false);

  // Proportional split must give the closer/more urgent exam a larger share than the 24d exam
  assert.ok(farmaRes.effectiveHoursDone > farmaEnare.effectiveHoursDone);

  // Subjects inside each project are sorted descending by IPD
  for (let i = 1; i < res.subjects.length; i += 1) {
    assert.ok(res.subjects[i - 1].ipdScore >= res.subjects[i].ipdScore);
  }

  // distributeDDayTargetHours yields positive half-hour increments
  const dist = distributeDDayTargetHours(
    [
      { subjectId: 'farma', priority: 'high' },
      { subjectId: 'semi', priority: 'low' },
    ],
    40,
  );
  assert.ok(dist[0].targetHours > dist[1].targetHours);
});

test('computeSubjectAnalyticsKPIs and evaluateCriticalDDayAlert derive real telemetry from sessions[]', () => {
  const refDate = new Date(2026, 11, 11, 10, 0, 0);
  const projects: DDayProject[] = createInitialDDayProjects(refDate);
  const sessions = createInitialSessions(refDate);

  const kpis = computeSubjectAnalyticsKPIs(
    SAMPLE_SUBJECTS,
    sessions,
    projects,
    refDate,
  );
  const farmaKpi = kpis.get('farma')!;
  assert.ok(farmaKpi.totalGrossSeconds > 0);
  assert.ok(farmaKpi.averageRealQuality > 0.8);
  assert.equal(farmaKpi.activeDDayProjects.length, 2);

  const computed = computeAllDDayProjects(projects, sessions, refDate.getTime());
  const alert = evaluateCriticalDDayAlert(computed, SAMPLE_SUBJECTS);
  assert.ok(alert === null || alert.shouldAlert === true);
});

test('zeroed empty states never yield NaN, Infinity, or negative metrics across all telemetry aggregators', () => {
  const refDate = new Date(2026, 11, 11, 10, 0, 0);

  const today = computeTodayTotalsFromSessions([], refDate);
  assert.equal(today.todayTotalMinutes, 0);
  assert.equal(today.todayTotalSeconds, 0);
  assert.equal(today.todayEffectiveSeconds, 0);

  const progress = calculateFocusProgress(0, 240);
  assert.equal(progress.percentage, 0);
  assert.equal(progress.clampedRatio, 0);
  assert.equal(progress.remainingMinutes, 240);
  assert.equal(progress.isGoalReached, false);

  const pulse = computeWeeklyPulseFromSessions([], 240, refDate);
  assert.equal(pulse.length, 7);
  for (const day of pulse) {
    assert.equal(day.minutesStudied, 0);
    assert.equal(Number.isFinite(day.goalMinutes), true);
  }

  assert.equal(computeStreakDaysFromSessions([], refDate), 0);
  assert.deepEqual(computeSubjectAggregates([], [], refDate), []);
  assert.deepEqual(computeAllDDayProjects([], [], refDate.getTime()), []);
  assert.equal(computeSubjectAnalyticsKPIs([], [], [], refDate).size, 0);
  assert.equal(evaluateCriticalDDayAlert([], []), null);

  const emptyDonut = computeDonutSegments([], [], 400, 4);
  assert.deepEqual(emptyDonut, []);
});


