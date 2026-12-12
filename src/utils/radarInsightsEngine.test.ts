import test from 'node:test';
import assert from 'node:assert/strict';
import type { DDayProject, StudySession, Subject } from '../types/kronos';
import { computeAllDDayProjects } from './telemetry';
import {
  computeCircadian7x24,
  computeConfidenceMetrics,
  computeDailyGrossVsEffective,
  computeGitHubConsistencyMatrix,
  computeNetEfficiencyAndRegularity,
  filterSessionsByPeriod,
  generateDeterministicInsights,
} from './radarInsightsEngine';

function makeSession(
  overrides: Partial<StudySession> & { id: string; startedAt: string },
): StudySession {
  const dt = new Date(overrides.startedAt);
  const totalSeconds = overrides.totalSeconds ?? 3000;
  const realQuality = overrides.realQuality ?? 0.9;
  return {
    id: overrides.id,
    subjectId: overrides.subjectId ?? 'farma',
    mode: overrides.mode ?? 'countdown',
    startedAt: overrides.startedAt,
    endedAt:
      overrides.endedAt ??
      new Date(dt.getTime() + totalSeconds * 1000).toISOString(),
    hourOfDay: overrides.hourOfDay ?? dt.getHours(),
    dayOfWeek: overrides.dayOfWeek ?? dt.getDay(),
    plannedSeconds: overrides.plannedSeconds ?? totalSeconds,
    baseSeconds: overrides.baseSeconds ?? totalSeconds,
    overtimeSeconds: overrides.overtimeSeconds ?? 0,
    totalSeconds,
    pauseCount: overrides.pauseCount ?? 0,
    quickLookups: overrides.quickLookups ?? 0,
    shieldBreaks: overrides.shieldBreaks ?? 0,
    subjectiveFocus: overrides.subjectiveFocus ?? 3,
    realQuality,
    effectiveSeconds:
      overrides.effectiveSeconds ?? Math.round(totalSeconds * realQuality),
  };
}

const TEST_SUBJECTS: Subject[] = [
  {
    id: 'farma',
    name: 'Farmacologia',
    shortCode: 'FAR',
    color: '#FF4D4D',
    priority: 'Crítica',
    defaultPriority: 'high',
    weeklyGoalMinutes: 300,
    isArchived: false,
    weeklyMinutes: 0,
    targetSharePercent: 40,
    consistencyPercent: 90,
    sessionsCount: 0,
  },
  {
    id: 'anat',
    name: 'Anatomia',
    shortCode: 'ANA',
    color: '#5E6AD2',
    priority: 'Média',
    defaultPriority: 'medium',
    weeklyGoalMinutes: 240,
    isArchived: false,
    weeklyMinutes: 0,
    targetSharePercent: 30,
    consistencyPercent: 85,
    sessionsCount: 0,
  },
  {
    id: 'old-sub',
    name: 'Bioquímica Antiga',
    shortCode: 'BIO',
    color: '#65A30D',
    priority: 'Baixa',
    defaultPriority: 'low',
    weeklyGoalMinutes: 120,
    isArchived: true,
    weeklyMinutes: 0,
    targetSharePercent: 10,
    consistencyPercent: 75,
    sessionsCount: 0,
  },
];

test('handles empty sessions cleanly with zero crashes', () => {
  const confidence = computeConfidenceMetrics([]);
  assert.equal(confidence.totalSessions, 0);
  assert.equal(confidence.confidenceScore, 0);
  assert.equal(confidence.isCalibrated, false);

  const circadian = computeCircadian7x24([]);
  assert.equal(circadian.goldenWindow, null);
  assert.equal(circadian.secondaryWindow, null);
  assert.equal(circadian.cognitiveDropZone, null);
  assert.equal(circadian.matrix7x24.length, 7);
  assert.equal(circadian.matrix7x24[0].length, 24);

  const eff = computeNetEfficiencyAndRegularity([], Date.now());
  assert.equal(eff.netEfficiencyPct, 0);
  assert.equal(eff.regularityIndex, 0);
  assert.equal(eff.regularityLabel, 'Sem histórico');

  const matrix = computeGitHubConsistencyMatrix([], 'all', 16, Date.now());
  assert.equal(matrix.weeks.length, 16);
  assert.equal(matrix.activeDaysCount, 0);

  const insights = generateDeterministicInsights({
    sessions: [],
    subjects: TEST_SUBJECTS,
    computedDDayProjects: [],
  });
  assert.equal(insights.length, 1);
  assert.equal(insights[0].category, 'calibration');
});

test('confidence threshold calibrates at 5 sessions or 180 effective minutes', () => {
  const threeShort = [
    makeSession({ id: 's1', startedAt: '2026-12-10T09:00:00', totalSeconds: 1800, realQuality: 0.9 }),
    makeSession({ id: 's2', startedAt: '2026-12-11T09:00:00', totalSeconds: 1800, realQuality: 0.9 }),
    makeSession({ id: 's3', startedAt: '2026-12-12T09:00:00', totalSeconds: 1800, realQuality: 0.9 }),
    // < 60s should be ignored
    makeSession({ id: 's-noise', startedAt: '2026-12-12T10:00:00', totalSeconds: 45, realQuality: 1 }),
  ];
  const c1 = computeConfidenceMetrics(threeShort);
  assert.equal(c1.totalSessions, 3);
  assert.equal(c1.isCalibrated, false);
  assert.equal(c1.calibrationLabel, 'Calibrando ritmo: 3/5 sessões');

  // 2 long high-quality sessions >= 180 effective minutes calibrate immediately
  const twoLong = [
    makeSession({ id: 'l1', startedAt: '2026-12-11T08:00:00', totalSeconds: 6000, realQuality: 0.95 }),
    makeSession({ id: 'l2', startedAt: '2026-12-12T08:00:00', totalSeconds: 6000, realQuality: 0.95 }),
  ];
  const c2 = computeConfidenceMetrics(twoLong);
  assert.equal(c2.totalSessions, 2);
  assert.ok(c2.totalEffectiveMinutes >= 180);
  assert.equal(c2.isCalibrated, true);
});

test('computes 7x24 circadian EMA (alpha=0.3) and sliding 3h golden/secondary/drop windows', () => {
  const sessions: StudySession[] = [
    // Morning peak 08-10h: EMA progression 0.80 -> 0.3*1.0 + 0.7*0.8 = 0.86
    makeSession({
      id: 'm1',
      startedAt: '2026-12-07T08:00:00',
      dayOfWeek: 1,
      hourOfDay: 8,
      totalSeconds: 3600,
      realQuality: 0.8,
    }),
    makeSession({
      id: 'm2',
      startedAt: '2026-12-08T08:00:00',
      dayOfWeek: 1,
      hourOfDay: 8,
      totalSeconds: 3600,
      realQuality: 1.0,
    }),
    makeSession({
      id: 'm3',
      startedAt: '2026-12-09T09:00:00',
      dayOfWeek: 3,
      hourOfDay: 9,
      totalSeconds: 5400,
      realQuality: 0.96,
    }),
    makeSession({
      id: 'm4',
      startedAt: '2026-12-10T10:00:00',
      dayOfWeek: 4,
      hourOfDay: 10,
      totalSeconds: 3600,
      realQuality: 0.92,
    }),
    // Secondary afternoon window 15-17h
    makeSession({
      id: 'a1',
      startedAt: '2026-12-10T15:00:00',
      dayOfWeek: 4,
      hourOfDay: 15,
      totalSeconds: 3600,
      realQuality: 0.84,
    }),
    makeSession({
      id: 'a2',
      startedAt: '2026-12-11T16:00:00',
      dayOfWeek: 5,
      hourOfDay: 16,
      totalSeconds: 3600,
      realQuality: 0.82,
    }),
    // Cognitive drop zone late night 22h with shield breaks & pauses
    makeSession({
      id: 'n1',
      startedAt: '2026-12-11T22:00:00',
      dayOfWeek: 5,
      hourOfDay: 22,
      totalSeconds: 3600,
      pauseCount: 4,
      shieldBreaks: 2,
      realQuality: 0.52,
    }),
  ];

  const circadian = computeCircadian7x24(sessions);
  const mon8Cell = circadian.matrix7x24[1][8];
  assert.equal(mon8Cell.sessionCount, 2);
  assert.equal(mon8Cell.emaEfficiency, 0.86);

  assert.ok(circadian.goldenWindow !== null);
  assert.equal(circadian.goldenWindow.startHour, 8);
  assert.equal(circadian.goldenWindow.endHour, 11);
  assert.ok(circadian.goldenHoursSet.has(8));
  assert.ok(circadian.goldenHoursSet.has(9));
  assert.ok(circadian.goldenHoursSet.has(10));

  assert.ok(circadian.secondaryWindow !== null);
  assert.ok(!circadian.goldenHoursSet.has(circadian.secondaryWindow.startHour));

  assert.ok(circadian.cognitiveDropZone !== null);
  assert.ok(
    circadian.cognitiveDropZone.startHour >= 20 &&
      circadian.cognitiveDropZone.startHour <= 22,
  );
  assert.ok(circadian.cognitiveDropZone.frictionRate > 0);
});

test('computes regularity index (1 - CV), period filtering, 14-day bars, and 16-week GitHub matrix with archived filter', () => {
  const now = new Date('2026-12-12T12:00:00');
  const nowMs = now.getTime();

  // Consistent 60 min/day for 14 days -> CV = 0 -> regularityIndex = 100 ("Ritmo Cirúrgico")
  const steadySessions: StudySession[] = Array.from({ length: 14 }, (_, idx) => {
    const dt = new Date(2026, 11, 12 - idx, 9, 0, 0);
    return makeSession({
      id: `steady-${idx}`,
      subjectId: idx % 2 === 0 ? 'farma' : 'old-sub',
      startedAt: dt.toISOString(),
      totalSeconds: 3600,
      realQuality: 0.9,
    });
  });

  const eff = computeNetEfficiencyAndRegularity(steadySessions, nowMs);
  assert.equal(eff.netEfficiencyPct, 90);
  assert.equal(eff.regularityIndex, 100);
  assert.equal(eff.regularityLabel, 'Ritmo Cirúrgico');

  const last7 = filterSessionsByPeriod(steadySessions, '7d', nowMs);
  assert.equal(last7.length, 7);

  const dailyBars = computeDailyGrossVsEffective(steadySessions, 14, nowMs);
  assert.equal(dailyBars.length, 14);
  assert.equal(dailyBars[13].grossMinutes, 60);
  assert.equal(dailyBars[13].effectiveMinutes, 54);

  const githubAll = computeGitHubConsistencyMatrix(
    steadySessions,
    'all',
    16,
    nowMs,
  );
  assert.equal(githubAll.weeks.length, 16);
  assert.equal(githubAll.activeDaysCount, 14);
  assert.equal(githubAll.currentStreak, 14);

  const githubArchived = computeGitHubConsistencyMatrix(
    steadySessions,
    'old-sub',
    16,
    nowMs,
  );
  assert.equal(githubArchived.activeDaysCount, 7);
});

test('generates deterministic combinatorial insights across Dia D neglect, circadian alignment, ORB shield, and overtime', () => {
  const now = new Date('2026-12-12T12:00:00');
  const nowMs = now.getTime();

  const ddayProjects: DDayProject[] = [
    {
      id: 'dday-1',
      title: 'Prova Final',
      examDateTime: new Date('2026-12-17T08:00:00').toISOString(),
      createdAt: new Date('2026-12-01T00:00:00').toISOString(),
      dailySleepHours: 8,
      status: 'active',
      subjects: [
        { subjectId: 'farma', priority: 'high', targetHours: 12 },
        { subjectId: 'anat', priority: 'medium', targetHours: 8 },
      ],
    },
  ];

  const sessions: StudySession[] = [
    // Golden window 08-10h built via Anat (high quality)
    makeSession({ id: 'g1', subjectId: 'anat', startedAt: '2026-12-10T08:00:00', totalSeconds: 3600, realQuality: 0.95, overtimeSeconds: 600 }),
    makeSession({ id: 'g2', subjectId: 'anat', startedAt: '2026-12-11T09:00:00', totalSeconds: 3600, realQuality: 0.94, overtimeSeconds: 600 }),
    makeSession({ id: 'g3', subjectId: 'anat', startedAt: '2026-12-12T08:00:00', totalSeconds: 3600, realQuality: 0.96 }),
    // Farma neglected > 72h & studied late night with shield breaks
    makeSession({
      id: 'f1',
      subjectId: 'farma',
      startedAt: '2026-12-07T22:00:00',
      totalSeconds: 3600,
      pauseCount: 3,
      shieldBreaks: 2,
      realQuality: 0.55,
    }),
    makeSession({
      id: 'f2',
      subjectId: 'farma',
      startedAt: '2026-12-08T22:00:00',
      totalSeconds: 3600,
      pauseCount: 2,
      shieldBreaks: 1,
      realQuality: 0.62,
    }),
  ];

  const computedDDay = computeAllDDayProjects(ddayProjects, sessions, nowMs);
  const insights = generateDeterministicInsights({
    sessions,
    allSessions: sessions,
    subjects: TEST_SUBJECTS,
    computedDDayProjects: computedDDay,
    nowMs,
  });

  assert.ok(insights.length >= 3 && insights.length <= 4);
  assert.ok(insights.some((i) => i.category === 'dday' && i.actionSubjectId === 'farma'));
  assert.ok(insights.some((i) => i.category === 'focus' && i.severity === 'critical'));
  assert.ok(insights.some((i) => i.category === 'circadian' && i.actionSubjectId === 'farma'));
});
