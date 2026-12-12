import type {
  DDayProjectComputed,
  StudySession,
  Subject,
} from '../types/kronos';
import {
  addDaysToIso,
  getStartOfCurrentWeekLocal,
  toLocalIsoDate,
} from './telemetry';

export type RadarPeriod = '7d' | '14d' | '30d' | 'all';

export interface ConfidenceMetrics {
  totalSessions: number;
  totalEffectiveMinutes: number;
  confidenceScore: number; // 0-100
  isCalibrated: boolean;
  calibrationLabel: string;
}

export interface CircadianCell {
  dayOfWeek: number; // 0=Dom .. 6=Sáb
  hourOfDay: number; // 0..23
  sessionCount: number;
  totalMinutes: number;
  effectiveMinutes: number;
  avgQuality: number; // 0..1
  emaEfficiency: number; // 0..1 (alpha = 0.3)
  pauseCount: number;
  shieldBreaks: number;
}

export interface Circadian3hBlockCell {
  dayOfWeek: number; // 0=Dom .. 6=Sáb
  blockIndex: number; // 0..7 (00-03 .. 21-24)
  startHour: number;
  endHour: number;
  label: string;
  sessionCount: number;
  totalMinutes: number;
  effectiveMinutes: number;
  avgQuality: number; // 0..1
  emaEfficiency: number; // 0..1
  isGoldenBlock: boolean;
}

export interface CircadianWindowSummary {
  startHour: number;
  endHour: number;
  label: string;
  efficiencyPct: number;
  totalMinutes: number;
  effectiveMinutes: number;
  sessionCount: number;
  windowScore: number;
  multiplierVsAvg: number;
  frictionRate: number;
}

export interface CircadianAnalysis {
  matrix7x24: CircadianCell[][]; // [dayOfWeek 0..6][hour 0..23]
  blocks3h: Circadian3hBlockCell[][]; // [dayOfWeek 0..6][block 0..7]
  goldenWindow: CircadianWindowSummary | null;
  secondaryWindow: CircadianWindowSummary | null;
  cognitiveDropZone: CircadianWindowSummary | null;
  goldenHoursSet: Set<number>;
  globalAvgQualityPct: number;
  peakDayOfWeek: number | null;
}

export interface NetEfficiencyAndRegularity {
  totalGrossSeconds: number;
  totalEffectiveSeconds: number;
  totalGrossMinutes: number;
  totalEffectiveMinutes: number;
  netEfficiencyPct: number;
  avgBlockMinutes: number;
  totalPauses: number;
  totalQuickLookups: number;
  totalShieldBreaks: number;
  totalOvertimeMinutes: number;
  regularityIndex: number; // 0-100
  coefficientOfVariation: number;
  regularityLabel: 'Ritmo Cirúrgico' | 'Oscilação Moderada' | 'Efeito Gangorra' | 'Sem histórico';
  activeDays14d: number;
}

export interface GitHubDayCell {
  dateIso: string;
  weekIndex: number;
  weekdayIndex: number; // 0=Seg .. 6=Dom
  minutes: number;
  effectiveMinutes: number;
  sessionsCount: number;
  avgQualityPct: number;
  intensity: 0 | 1 | 2 | 3 | 4;
  isFuture: boolean;
  isToday: boolean;
}

export interface GitHubConsistencyMatrix {
  weeks: GitHubDayCell[][]; // [weekIndex 0..weeksCount-1][0..6 Seg..Dom]
  currentStreak: number;
  bestStreak: number;
  activeDaysCount: number;
  totalMinutes: number;
}

export interface DailyGrossVsEffectivePoint {
  dateIso: string;
  dayLabel: string;
  shortDate: string;
  grossMinutes: number;
  effectiveMinutes: number;
  grossHours: number;
  effectiveHours: number;
  avgQualityPct: number;
  isToday: boolean;
}

export type InsightCategory =
  | 'circadian'
  | 'dday'
  | 'focus'
  | 'consistency'
  | 'overtime'
  | 'calibration';

export type InsightSeverity = 'positive' | 'warning' | 'critical' | 'info';

export interface RadarDiagnosticInsight {
  id: string;
  category: InsightCategory;
  severity: InsightSeverity;
  title: string;
  description: string;
  metricBadge: string;
  actionSubjectId?: string;
  actionSubjectName?: string;
}

const EMA_ALPHA = 0.3;

const BLOCK_3H_META = [
  { startHour: 0, endHour: 3, label: '00–03h' },
  { startHour: 3, endHour: 6, label: '03–06h' },
  { startHour: 6, endHour: 9, label: '06–09h' },
  { startHour: 9, endHour: 12, label: '09–12h' },
  { startHour: 12, endHour: 15, label: '12–15h' },
  { startHour: 15, endHour: 18, label: '15–18h' },
  { startHour: 18, endHour: 21, label: '18–21h' },
  { startHour: 21, endHour: 24, label: '21–00h' },
];

export const RADAR_MONDAY_FIRST_DAYS = [
  { uiIndex: 0, dayOfWeek: 1, short: 'Seg', full: 'Segunda-feira' },
  { uiIndex: 1, dayOfWeek: 2, short: 'Ter', full: 'Terça-feira' },
  { uiIndex: 2, dayOfWeek: 3, short: 'Qua', full: 'Quarta-feira' },
  { uiIndex: 3, dayOfWeek: 4, short: 'Qui', full: 'Quinta-feira' },
  { uiIndex: 4, dayOfWeek: 5, short: 'Sex', full: 'Sexta-feira' },
  { uiIndex: 5, dayOfWeek: 6, short: 'Sáb', full: 'Sábado' },
  { uiIndex: 6, dayOfWeek: 0, short: 'Dom', full: 'Domingo' },
] as const;

export function formatHourRangeLabel(startHour: number, spanHours = 3): string {
  const s = ((startHour % 24) + 24) % 24;
  const e = (s + spanHours) % 24;
  return `${String(s).padStart(2, '0')}:00 — ${String(e).padStart(2, '0')}:00`;
}

export function resolveSessionTemporalCoords(session: StudySession): {
  dayOfWeek: number;
  hourOfDay: number;
  startedMs: number;
} {
  const parsed = Date.parse(session.startedAt);
  const dt = Number.isNaN(parsed) ? new Date(0) : new Date(parsed);
  const dayOfWeek =
    Number.isInteger(session.dayOfWeek) &&
    session.dayOfWeek >= 0 &&
    session.dayOfWeek <= 6
      ? session.dayOfWeek
      : dt.getDay();
  const hourOfDay =
    Number.isInteger(session.hourOfDay) &&
    session.hourOfDay >= 0 &&
    session.hourOfDay <= 23
      ? session.hourOfDay
      : dt.getHours();
  return {
    dayOfWeek,
    hourOfDay,
    startedMs: Number.isNaN(parsed) ? 0 : parsed,
  };
}

export function filterSessionsByPeriod(
  sessions: StudySession[],
  period: RadarPeriod,
  nowMs: number = Date.now(),
): StudySession[] {
  if (period === 'all') return [...sessions];
  const days = period === '7d' ? 7 : period === '14d' ? 14 : 30;
  const nowDate = new Date(nowMs);
  const startLocal = new Date(
    nowDate.getFullYear(),
    nowDate.getMonth(),
    nowDate.getDate() - (days - 1),
    0,
    0,
    0,
    0,
  ).getTime();

  return sessions.filter((session) => {
    const ms = Date.parse(session.startedAt);
    if (Number.isNaN(ms)) return false;
    return ms >= startLocal;
  });
}

export function computeConfidenceMetrics(
  sessions: StudySession[],
): ConfidenceMetrics {
  const valid = sessions.filter((s) => s.totalSeconds >= 60);
  const totalSessions = valid.length;
  const totalEffectiveMinutes = Math.round(
    valid.reduce((sum, s) => sum + Math.max(0, s.effectiveSeconds), 0) / 60,
  );
  const ratio = Math.max(totalSessions / 8, totalEffectiveMinutes / 360);
  const confidenceScore = Math.min(100, Math.round(ratio * 100));
  const isCalibrated = totalSessions >= 5 || totalEffectiveMinutes >= 180;

  let calibrationLabel: string;
  if (totalSessions === 0) {
    calibrationLabel = 'Aguardando primeira sessão';
  } else if (!isCalibrated) {
    calibrationLabel = `Calibrando ritmo: ${totalSessions}/5 sessões`;
  } else if (confidenceScore >= 85) {
    calibrationLabel = 'Alta precisão estatística';
  } else {
    calibrationLabel = 'Confiança estatística ativa';
  }

  return {
    totalSessions,
    totalEffectiveMinutes,
    confidenceScore,
    isCalibrated,
    calibrationLabel,
  };
}

function computeCellEMA(cellSessions: StudySession[]): number {
  if (cellSessions.length === 0) return 0;
  const ordered = [...cellSessions].sort(
    (a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt),
  );
  let ema = ordered[0].realQuality;
  for (let i = 1; i < ordered.length; i += 1) {
    ema = EMA_ALPHA * ordered[i].realQuality + (1 - EMA_ALPHA) * ema;
  }
  return Number(ema.toFixed(4));
}

export function computeCircadian7x24(
  sessions: StudySession[],
): CircadianAnalysis {
  const valid = sessions.filter((s) => s.totalSeconds >= 60);

  const buckets: StudySession[][][] = Array.from({ length: 7 }, () =>
    Array.from({ length: 24 }, () => [] as StudySession[]),
  );

  const hourTotals = Array.from({ length: 24 }, () => ({
    totalSec: 0,
    effectiveSec: 0,
    weightedQuality: 0,
    frictionUnits: 0,
    sessionCount: 0,
  }));

  const dayTotalsSec = Array.from({ length: 7 }, () => 0);
  let globalTotalSec = 0;
  let globalWeightedQuality = 0;

  for (const s of valid) {
    const { dayOfWeek, hourOfDay } = resolveSessionTemporalCoords(s);
    buckets[dayOfWeek][hourOfDay].push(s);

    const hBucket = hourTotals[hourOfDay];
    hBucket.totalSec += s.totalSeconds;
    hBucket.effectiveSec += s.effectiveSeconds;
    hBucket.weightedQuality += s.realQuality * s.totalSeconds;
    hBucket.frictionUnits += s.pauseCount + 2 * s.shieldBreaks;
    hBucket.sessionCount += 1;

    dayTotalsSec[dayOfWeek] += s.totalSeconds;
    globalTotalSec += s.totalSeconds;
    globalWeightedQuality += s.realQuality * s.totalSeconds;
  }

  const matrix7x24: CircadianCell[][] = Array.from(
    { length: 7 },
    (_, dayOfWeek) =>
      Array.from({ length: 24 }, (_, hourOfDay) => {
        const list = buckets[dayOfWeek][hourOfDay];
        if (list.length === 0) {
          return {
            dayOfWeek,
            hourOfDay,
            sessionCount: 0,
            totalMinutes: 0,
            effectiveMinutes: 0,
            avgQuality: 0,
            emaEfficiency: 0,
            pauseCount: 0,
            shieldBreaks: 0,
          };
        }
        const totalSec = list.reduce((sum, item) => sum + item.totalSeconds, 0);
        const effectiveSec = list.reduce(
          (sum, item) => sum + item.effectiveSeconds,
          0,
        );
        const weightedQuality = list.reduce(
          (sum, item) => sum + item.realQuality * item.totalSeconds,
          0,
        );
        const pauseCount = list.reduce((sum, item) => sum + item.pauseCount, 0);
        const shieldBreaks = list.reduce(
          (sum, item) => sum + item.shieldBreaks,
          0,
        );

        return {
          dayOfWeek,
          hourOfDay,
          sessionCount: list.length,
          totalMinutes: Math.max(1, Math.round(totalSec / 60)),
          effectiveMinutes: Math.round(effectiveSec / 60),
          avgQuality: Number((weightedQuality / Math.max(1, totalSec)).toFixed(4)),
          emaEfficiency: computeCellEMA(list),
          pauseCount,
          shieldBreaks,
        };
      }),
  );

  // Sliding 3h windows across 0..23
  const rawWindows = Array.from({ length: 24 }, (_, startHour) => {
    const h0 = startHour;
    const h1 = (startHour + 1) % 24;
    const h2 = (startHour + 2) % 24;
    const hours = [h0, h1, h2];

    const totalSec = hours.reduce((s, h) => s + hourTotals[h].totalSec, 0);
    const effectiveSec = hours.reduce(
      (s, h) => s + hourTotals[h].effectiveSec,
      0,
    );
    const weightedQuality = hours.reduce(
      (s, h) => s + hourTotals[h].weightedQuality,
      0,
    );
    const frictionUnits = hours.reduce(
      (s, h) => s + hourTotals[h].frictionUnits,
      0,
    );
    const sessionCount = hours.reduce(
      (s, h) => s + hourTotals[h].sessionCount,
      0,
    );

    return {
      startHour,
      endHour: (startHour + 3) % 24,
      hours,
      totalSec,
      effectiveSec,
      avgQuality: totalSec > 0 ? weightedQuality / totalSec : 0,
      frictionRate: totalSec > 0 ? frictionUnits / (totalSec / 3600) : 0,
      sessionCount,
    };
  }).filter((w) => w.sessionCount > 0 && w.totalSec >= 60);

  const maxWindowSec = rawWindows.reduce(
    (max, w) => Math.max(max, w.totalSec),
    0,
  );
  const globalAvgQuality =
    globalTotalSec > 0 ? globalWeightedQuality / globalTotalSec : 0;

  const scoredWindows: CircadianWindowSummary[] = rawWindows
    .map((w) => {
      const normalizedVolume = maxWindowSec > 0 ? w.totalSec / maxWindowSec : 0;
      const windowScore = w.avgQuality * 0.65 + normalizedVolume * 0.35;
      const multiplierVsAvg =
        globalAvgQuality > 0
          ? Number((w.avgQuality / globalAvgQuality).toFixed(2))
          : 1;
      return {
        startHour: w.startHour,
        endHour: w.endHour,
        label: formatHourRangeLabel(w.startHour, 3),
        efficiencyPct: Math.round(w.avgQuality * 100),
        totalMinutes: Math.max(1, Math.round(w.totalSec / 60)),
        effectiveMinutes: Math.round(w.effectiveSec / 60),
        sessionCount: w.sessionCount,
        windowScore: Number(windowScore.toFixed(4)),
        multiplierVsAvg,
        frictionRate: Number(w.frictionRate.toFixed(2)),
      };
    })
    .sort((a, b) => {
      if (b.windowScore !== a.windowScore) return b.windowScore - a.windowScore;
      return b.totalMinutes - a.totalMinutes;
    });

  const goldenWindow = scoredWindows[0] ?? null;
  const goldenHoursSet = new Set<number>(
    goldenWindow
      ? [
          goldenWindow.startHour,
          (goldenWindow.startHour + 1) % 24,
          (goldenWindow.startHour + 2) % 24,
        ]
      : [],
  );

  const secondaryWindow =
    scoredWindows.find((candidate) => {
      const hours = [
        candidate.startHour,
        (candidate.startHour + 1) % 24,
        (candidate.startHour + 2) % 24,
      ];
      return hours.every((h) => !goldenHoursSet.has(h));
    }) ?? null;

  const dropPool =
    scoredWindows.length > 1
      ? scoredWindows.filter((w) => w.startHour !== goldenWindow?.startHour)
      : scoredWindows;

  const cognitiveDropZone =
    dropPool.length > 0
      ? [...dropPool].sort((a, b) => {
          // Higher frictionRate and lower efficiencyPct rank first as drop zone
          const dropRiskA = a.frictionRate * 12 + (100 - a.efficiencyPct);
          const dropRiskB = b.frictionRate * 12 + (100 - b.efficiencyPct);
          if (dropRiskB !== dropRiskA) return dropRiskB - dropRiskA;
          return a.efficiencyPct - b.efficiencyPct;
        })[0]
      : null;

  // Build 7x8 3-hour block summary derived directly from 7x24
  const blocks3h: Circadian3hBlockCell[][] = Array.from(
    { length: 7 },
    (_, dayOfWeek) =>
      BLOCK_3H_META.map((meta, blockIndex) => {
        const blockSessions: StudySession[] = [];
        for (let h = meta.startHour; h < meta.endHour; h += 1) {
          blockSessions.push(...buckets[dayOfWeek][h]);
        }
        const totalSec = blockSessions.reduce((sum, s) => sum + s.totalSeconds, 0);
        const effectiveSec = blockSessions.reduce(
          (sum, s) => sum + s.effectiveSeconds,
          0,
        );
        const weightedQuality = blockSessions.reduce(
          (sum, s) => sum + s.realQuality * s.totalSeconds,
          0,
        );

        const isGoldenBlock =
          goldenWindow !== null &&
          [meta.startHour, meta.startHour + 1, meta.startHour + 2].some((h) =>
            goldenHoursSet.has(h),
          );

        return {
          dayOfWeek,
          blockIndex,
          startHour: meta.startHour,
          endHour: meta.endHour,
          label: meta.label,
          sessionCount: blockSessions.length,
          totalMinutes: totalSec > 0 ? Math.max(1, Math.round(totalSec / 60)) : 0,
          effectiveMinutes: Math.round(effectiveSec / 60),
          avgQuality:
            totalSec > 0
              ? Number((weightedQuality / totalSec).toFixed(4))
              : 0,
          emaEfficiency: computeCellEMA(blockSessions),
          isGoldenBlock,
        };
      }),
  );

  let peakDayOfWeek: number | null = null;
  let peakDayMax = 0;
  dayTotalsSec.forEach((sec, dayIdx) => {
    if (sec > peakDayMax) {
      peakDayMax = sec;
      peakDayOfWeek = dayIdx;
    }
  });

  return {
    matrix7x24,
    blocks3h,
    goldenWindow,
    secondaryWindow,
    cognitiveDropZone,
    goldenHoursSet,
    globalAvgQualityPct: Math.round(globalAvgQuality * 100),
    peakDayOfWeek,
  };
}

export function computeNetEfficiencyAndRegularity(
  sessions: StudySession[],
  nowMs: number = Date.now(),
  allSessionsForRegularity?: StudySession[],
): NetEfficiencyAndRegularity {
  const valid = sessions.filter((s) => s.totalSeconds > 0);
  const totalGrossSeconds = valid.reduce((sum, s) => sum + s.totalSeconds, 0);
  const totalEffectiveSeconds = valid.reduce(
    (sum, s) => sum + s.effectiveSeconds,
    0,
  );
  const totalGrossMinutes = Math.round(totalGrossSeconds / 60);
  const totalEffectiveMinutes = Math.round(totalEffectiveSeconds / 60);
  const netEfficiencyPct =
    totalGrossSeconds > 0
      ? Math.min(
          100,
          Math.round((totalEffectiveSeconds / totalGrossSeconds) * 100),
        )
      : 0;
  const avgBlockMinutes =
    valid.length > 0 ? Math.round(totalGrossSeconds / valid.length / 60) : 0;

  const totalPauses = valid.reduce((sum, s) => sum + s.pauseCount, 0);
  const totalQuickLookups = valid.reduce((sum, s) => sum + s.quickLookups, 0);
  const totalShieldBreaks = valid.reduce((sum, s) => sum + s.shieldBreaks, 0);
  const totalOvertimeMinutes = Math.round(
    valid.reduce((sum, s) => sum + s.overtimeSeconds, 0) / 60,
  );

  // Regularity Index over up to 14 days (bounded by days since user's first session): 1 - CV
  const regSource = (allSessionsForRegularity ?? sessions).filter(
    (s) => s.totalSeconds > 0,
  );
  const todayIso = toLocalIsoDate(new Date(nowMs));
  let earliestIso = todayIso;
  for (const s of regSource) {
    const iso = toLocalIsoDate(new Date(s.startedAt));
    if (iso < earliestIso) earliestIso = iso;
  }
  const thirteenDaysAgoIso = addDaysToIso(todayIso, -13);
  const windowStartIso =
    earliestIso > thirteenDaysAgoIso ? earliestIso : thirteenDaysAgoIso;

  const dailyMap = new Map<string, number>();
  let cursorIso = windowStartIso;
  while (cursorIso <= todayIso) {
    dailyMap.set(cursorIso, 0);
    cursorIso = addDaysToIso(cursorIso, 1);
  }
  for (const s of regSource) {
    const iso = toLocalIsoDate(new Date(s.startedAt));
    if (dailyMap.has(iso)) {
      dailyMap.set(iso, (dailyMap.get(iso) ?? 0) + s.totalSeconds / 60);
    }
  }

  const dailyValues = Array.from(dailyMap.values());
  const activeDays14d = dailyValues.filter((m) => m >= 1).length;
  const total14d = dailyValues.reduce((a, b) => a + b, 0);

  if (total14d <= 0) {
    return {
      totalGrossSeconds,
      totalEffectiveSeconds,
      totalGrossMinutes,
      totalEffectiveMinutes,
      netEfficiencyPct,
      avgBlockMinutes,
      totalPauses,
      totalQuickLookups,
      totalShieldBreaks,
      totalOvertimeMinutes,
      regularityIndex: 0,
      coefficientOfVariation: 1,
      regularityLabel: 'Sem histórico',
      activeDays14d: 0,
    };
  }

  const mean = total14d / dailyValues.length;
  const variance =
    dailyValues.reduce((sum, val) => sum + (val - mean) ** 2, 0) /
    dailyValues.length;
  const stdDev = Math.sqrt(variance);
  const cv = Number((stdDev / Math.max(1, mean)).toFixed(3));
  const regularityIndex = Math.max(
    0,
    Math.min(100, Math.round((1 - Math.min(1, cv)) * 100)),
  );

  const regularityLabel: NetEfficiencyAndRegularity['regularityLabel'] =
    cv < 0.35
      ? 'Ritmo Cirúrgico'
      : cv <= 0.7
        ? 'Oscilação Moderada'
        : 'Efeito Gangorra';

  return {
    totalGrossSeconds,
    totalEffectiveSeconds,
    totalGrossMinutes,
    totalEffectiveMinutes,
    netEfficiencyPct,
    avgBlockMinutes,
    totalPauses,
    totalQuickLookups,
    totalShieldBreaks,
    totalOvertimeMinutes,
    regularityIndex,
    coefficientOfVariation: cv,
    regularityLabel,
    activeDays14d,
  };
}

export function computeGitHubConsistencyMatrix(
  sessions: StudySession[],
  subjectFilterId: string = 'all',
  weeksCount: number = 16,
  nowMs: number = Date.now(),
): GitHubConsistencyMatrix {
  const safeWeeks = Math.max(1, weeksCount);
  const nowDate = new Date(nowMs);
  const todayIso = toLocalIsoDate(nowDate);
  const currentWeekStartIso = toLocalIsoDate(
    getStartOfCurrentWeekLocal(nowDate),
  );
  const gridStartIso = addDaysToIso(currentWeekStartIso, -(safeWeeks - 1) * 7);
  const gridEndIso = addDaysToIso(currentWeekStartIso, 6);

  const filtered =
    subjectFilterId === 'all'
      ? sessions
      : sessions.filter((s) => s.subjectId === subjectFilterId);

  const byDate = new Map<
    string,
    { totalSec: number; effectiveSec: number; weightedQ: number; count: number }
  >();

  for (const s of filtered) {
    if (s.totalSeconds <= 0) continue;
    const iso = toLocalIsoDate(new Date(s.startedAt));
    const prev = byDate.get(iso) ?? {
      totalSec: 0,
      effectiveSec: 0,
      weightedQ: 0,
      count: 0,
    };
    byDate.set(iso, {
      totalSec: prev.totalSec + s.totalSeconds,
      effectiveSec: prev.effectiveSec + s.effectiveSeconds,
      weightedQ: prev.weightedQ + s.realQuality * s.totalSeconds,
      count: prev.count + 1,
    });
  }

  const weeks: GitHubDayCell[][] = [];
  let activeDaysCount = 0;
  let totalSecInGrid = 0;
  let runningStreak = 0;
  let bestStreak = 0;

  for (let w = 0; w < safeWeeks; w += 1) {
    const col: GitHubDayCell[] = [];
    for (let d = 0; d < 7; d += 1) {
      const dateIso = addDaysToIso(gridStartIso, w * 7 + d);
      const isFuture = dateIso > todayIso;
      const isToday = dateIso === todayIso;
      const bucket = byDate.get(dateIso);

      if (!bucket || isFuture || bucket.totalSec === 0) {
        if (!isFuture) {
          runningStreak = 0;
        }
        col.push({
          dateIso,
          weekIndex: w,
          weekdayIndex: d,
          minutes: 0,
          effectiveMinutes: 0,
          sessionsCount: 0,
          avgQualityPct: 0,
          intensity: 0,
          isFuture,
          isToday,
        });
      } else {
        const minutes = Math.max(1, Math.round(bucket.totalSec / 60));
        const effectiveMinutes = Math.round(bucket.effectiveSec / 60);
        const avgQualityPct = Math.round(
          (bucket.weightedQ / Math.max(1, bucket.totalSec)) * 100,
        );
        const intensity: 1 | 2 | 3 | 4 =
          minutes >= 180 ? 4 : minutes >= 120 ? 3 : minutes >= 45 ? 2 : 1;

        activeDaysCount += 1;
        totalSecInGrid += bucket.totalSec;
        runningStreak += 1;
        if (runningStreak > bestStreak) bestStreak = runningStreak;

        col.push({
          dateIso,
          weekIndex: w,
          weekdayIndex: d,
          minutes,
          effectiveMinutes,
          sessionsCount: bucket.count,
          avgQualityPct,
          intensity,
          isFuture,
          isToday,
        });
      }
    }
    weeks.push(col);
  }

  // Current streak counting backwards from today (or yesterday if no session yet today)
  const hasToday = (byDate.get(todayIso)?.totalSec ?? 0) > 0;
  let currentStreak = 0;
  let cursorIso = hasToday ? todayIso : addDaysToIso(todayIso, -1);
  while (cursorIso >= gridStartIso && cursorIso <= gridEndIso) {
    const b = byDate.get(cursorIso);
    if (!b || b.totalSec <= 0) break;
    currentStreak += 1;
    cursorIso = addDaysToIso(cursorIso, -1);
  }

  return {
    weeks,
    currentStreak,
    bestStreak: Math.max(bestStreak, currentStreak),
    activeDaysCount,
    totalMinutes: Math.round(totalSecInGrid / 60),
  };
}

const PT_SHORT_WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

export function computeDailyGrossVsEffective(
  sessions: StudySession[],
  days: number = 14,
  nowMs: number = Date.now(),
): DailyGrossVsEffectivePoint[] {
  const todayIso = toLocalIsoDate(new Date(nowMs));
  const safeDays = Math.max(1, days);
  const byIso = new Map<
    string,
    { grossSec: number; effectiveSec: number; weightedQ: number }
  >();

  for (const s of sessions) {
    if (s.totalSeconds <= 0) continue;
    const iso = toLocalIsoDate(new Date(s.startedAt));
    const prev = byIso.get(iso) ?? {
      grossSec: 0,
      effectiveSec: 0,
      weightedQ: 0,
    };
    byIso.set(iso, {
      grossSec: prev.grossSec + s.totalSeconds,
      effectiveSec: prev.effectiveSec + s.effectiveSeconds,
      weightedQ: prev.weightedQ + s.realQuality * s.totalSeconds,
    });
  }

  const points: DailyGrossVsEffectivePoint[] = [];
  for (let offset = safeDays - 1; offset >= 0; offset -= 1) {
    const dateIso = addDaysToIso(todayIso, -offset);
    const [y, m, d] = dateIso.split('-').map(Number);
    const dt = new Date(y, (m || 1) - 1, d || 1);
    const bucket = byIso.get(dateIso);
    const grossSec = bucket?.grossSec ?? 0;
    const effectiveSec = bucket?.effectiveSec ?? 0;

    points.push({
      dateIso,
      dayLabel: PT_SHORT_WEEKDAYS[dt.getDay()],
      shortDate: `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`,
      grossMinutes: Math.round(grossSec / 60),
      effectiveMinutes: Math.round(effectiveSec / 60),
      grossHours: Number((grossSec / 3600).toFixed(2)),
      effectiveHours: Number((effectiveSec / 3600).toFixed(2)),
      avgQualityPct:
        grossSec > 0
          ? Math.round(((bucket?.weightedQ ?? 0) / grossSec) * 100)
          : 0,
      isToday: dateIso === todayIso,
    });
  }

  return points;
}

export interface InsightsEngineInput {
  sessions: StudySession[];
  allSessions?: StudySession[];
  subjects: Subject[];
  computedDDayProjects: DDayProjectComputed[];
  nowMs?: number;
}

const SEVERITY_PRIORITY: Record<InsightSeverity, number> = {
  critical: 4,
  warning: 3,
  info: 2,
  positive: 1,
};

export function generateDeterministicInsights({
  sessions,
  allSessions,
  subjects,
  computedDDayProjects,
  nowMs = Date.now(),
}: InsightsEngineInput): RadarDiagnosticInsight[] {
  const scopeSessions = sessions.filter((s) => s.totalSeconds >= 60);
  const fullSessions = (allSessions ?? sessions).filter(
    (s) => s.totalSeconds >= 60,
  );
  const confidence = computeConfidenceMetrics(scopeSessions);
  const subjectMap = new Map(subjects.map((s) => [s.id, s]));

  if (scopeSessions.length === 0) {
    return [
      {
        id: 'insight-calibration-empty',
        category: 'calibration',
        severity: 'info',
        title: 'Motor analítico pronto para calibração',
        description:
          'Conclua sua primeira sessão cronometrada para mapear sua Janela de Ouro circadiana, eficiência líquida e recomendações de prioridade.',
        metricBadge: '0/5 sessões',
      },
    ];
  }

  const circadian = computeCircadian7x24(scopeSessions);
  const efficiency = computeNetEfficiencyAndRegularity(
    scopeSessions,
    nowMs,
    fullSessions,
  );

  const candidates: RadarDiagnosticInsight[] = [];

  if (!confidence.isCalibrated) {
    candidates.push({
      id: 'insight-calibration-progress',
      category: 'calibration',
      severity: 'info',
      title: `Calibrando padrão cognitivo (${confidence.totalSessions}/5 sessões)`,
      description: `Você acumulou ${confidence.totalEffectiveMinutes} min efetivos até agora. Complete ${Math.max(
        1,
        5 - confidence.totalSessions,
      )} sessão(ões) adicional(is) para consolidar sua Janela de Ouro com alta precisão.`,
      metricBadge: `${confidence.confidenceScore}% confiança`,
    });
  }

  // Active Dia D projects & subjects
  const activeProjects = computedDDayProjects
    .filter((p) => p.project.status === 'active' && !p.time.isExpired)
    .sort((a, b) => a.time.totalRemainingMs - b.time.totalRemainingMs);

  const allActiveSubjectNodes = activeProjects.flatMap((proj) =>
    proj.subjects.map((sub) => ({ project: proj, sub })),
  );
  allActiveSubjectNodes.sort((a, b) => b.sub.ipdScore - a.sub.ipdScore);

  // Dimension 1: Circadian Alignment vs Top IPD_i Dia D Subject
  const topPriorityNode = allActiveSubjectNodes[0];
  if (topPriorityNode && circadian.goldenWindow) {
    const targetSub = subjectMap.get(topPriorityNode.sub.subjectId);
    const subSessions = scopeSessions.filter(
      (s) => s.subjectId === topPriorityNode.sub.subjectId,
    );
    if (targetSub && !targetSub.isArchived && subSessions.length > 0) {
      const goldenSec = subSessions
        .filter((s) =>
          circadian.goldenHoursSet.has(resolveSessionTemporalCoords(s).hourOfDay),
        )
        .reduce((sum, s) => sum + s.totalSeconds, 0);
      const totalSubSec = subSessions.reduce(
        (sum, s) => sum + s.totalSeconds,
        0,
      );
      const goldenSharePct = Math.round(
        (goldenSec / Math.max(1, totalSubSec)) * 100,
      );

      if (goldenSharePct < 45 && topPriorityNode.sub.deficitHours > 0.5) {
        candidates.push({
          id: 'insight-circadian-misaligned',
          category: 'circadian',
          severity: 'warning',
          title: `Aloque ${targetSub.name} na Janela de Ouro`,
          description: `Apenas ${goldenSharePct}% do seu estudo em ${targetSub.name} (IPD ${topPriorityNode.sub.ipdScore.toFixed(
            1,
          )}) ocorreu entre ${circadian.goldenWindow.label}, onde sua eficiência sobe para ${circadian.goldenWindow.efficiencyPct}%.`,
          metricBadge: `${goldenSharePct}% na janela`,
          actionSubjectId: targetSub.id,
          actionSubjectName: targetSub.name,
        });
      } else if (goldenSharePct >= 55) {
        candidates.push({
          id: 'insight-circadian-aligned',
          category: 'circadian',
          severity: 'positive',
          title: `Sincronia circadiana alta em ${targetSub.name}`,
          description: `${goldenSharePct}% do volume de ${targetSub.name} foi executado na sua Janela de Ouro (${circadian.goldenWindow.label}), sustentando ${circadian.goldenWindow.efficiencyPct}% de aproveitamento real.`,
          metricBadge: `${circadian.goldenWindow.efficiencyPct}% Q_real`,
          actionSubjectId: targetSub.id,
          actionSubjectName: targetSub.name,
        });
      }
    }
  }

  // Dimension 2: Recent 7d vs Prior 21d Pace
  const todayIso = toLocalIsoDate(new Date(nowMs));
  const sevenStartIso = addDaysToIso(todayIso, -6);
  const prev21StartIso = addDaysToIso(todayIso, -27);
  const prev21EndIso = addDaysToIso(todayIso, -7);

  let recent7dEffSec = 0;
  let prior21dEffSec = 0;
  for (const s of fullSessions) {
    const iso = toLocalIsoDate(new Date(s.startedAt));
    if (iso >= sevenStartIso && iso <= todayIso) {
      recent7dEffSec += s.effectiveSeconds;
    } else if (iso >= prev21StartIso && iso <= prev21EndIso) {
      prior21dEffSec += s.effectiveSeconds;
    }
  }

  const recentDailyMin = recent7dEffSec / 60 / 7;
  const priorDailyMin = prior21dEffSec / 60 / 21;

  if (prior21dEffSec > 0) {
    const deltaPct = Math.round(
      ((recentDailyMin - priorDailyMin) / Math.max(1, priorDailyMin)) * 100,
    );
    if (deltaPct <= -15) {
      candidates.push({
        id: 'insight-pace-drop',
        category: 'consistency',
        severity: 'warning',
        title: `Queda de ${Math.abs(deltaPct)}% no ritmo efetivo recente`,
        description: `Nos últimos 7 dias você manteve ${Math.round(
          recentDailyMin,
        )} min/dia efetivos frente à média anterior de ${Math.round(
          priorDailyMin,
        )} min/dia. Um bloco focado hoje reequilibra a curva.`,
        metricBadge: `${deltaPct}% vs 21d`,
      });
    } else if (deltaPct >= 15) {
      candidates.push({
        id: 'insight-pace-surge',
        category: 'consistency',
        severity: 'positive',
        title: `Aceleração de +${deltaPct}% no ritmo líquido`,
        description: `Sua média dos últimos 7 dias atingiu ${Math.round(
          recentDailyMin,
        )} min/dia efetivos contra ${Math.round(
          priorDailyMin,
        )} min/dia da linha de base anterior.`,
        metricBadge: `+${deltaPct}% ritmo`,
      });
    }
  }

  // Dimension 3: Subject Neglect (>72h idle on active Dia D subject)
  const lastStudyMsBySubject = new Map<string, number>();
  for (const s of fullSessions) {
    const ms = Date.parse(s.startedAt);
    if (!Number.isNaN(ms)) {
      const prev = lastStudyMsBySubject.get(s.subjectId) ?? 0;
      if (ms > prev) lastStudyMsBySubject.set(s.subjectId, ms);
    }
  }

  const neglectedNode = allActiveSubjectNodes.find(({ sub }) => {
    const meta = subjectMap.get(sub.subjectId);
    if (!meta || meta.isArchived || sub.deficitHours < 1) return false;
    const lastMs = lastStudyMsBySubject.get(sub.subjectId) ?? 0;
    const hoursIdle = (nowMs - lastMs) / 3_600_000;
    return lastMs === 0 || hoursIdle > 72;
  });

  if (neglectedNode) {
    const meta = subjectMap.get(neglectedNode.sub.subjectId);
    if (meta) {
      const lastMs = lastStudyMsBySubject.get(meta.id);
      const idleLabel = lastMs
        ? `${Math.floor((nowMs - lastMs) / 86_400_000)} dias sem foco`
        : 'sem sessões registradas';
      candidates.push({
        id: 'insight-dday-neglect',
        category: 'dday',
        severity: neglectedNode.project.time.daysRemaining <= 7 ? 'critical' : 'warning',
        title: `${meta.name} está ${idleLabel}`,
        description: `Ainda restam ${neglectedNode.sub.deficitHours.toFixed(
          1,
        )}h efetivas em "${neglectedNode.project.project.title}" (IPD ${neglectedNode.sub.ipdScore.toFixed(
          1,
        )}). Retome um bloco hoje para evitar acúmulo de déficit.`,
        metricBadge: `${neglectedNode.sub.deficitHours.toFixed(1)}h déficit`,
        actionSubjectId: meta.id,
        actionSubjectName: meta.name,
      });
    }
  }

  // Dimension 4: Fragmentation & ORB Shield Integrity
  const shieldBreaksTotal = efficiency.totalShieldBreaks;
  const quickLookupsTotal = efficiency.totalQuickLookups;
  const pausesTotal = efficiency.totalPauses;

  if (shieldBreaksTotal > 0 || pausesTotal >= scopeSessions.length * 1.2) {
    const dropLabel = circadian.cognitiveDropZone?.label ?? 'períodos tardios';
    candidates.push({
      id: 'insight-focus-fragmentation',
      category: 'focus',
      severity: shieldBreaksTotal >= 2 ? 'critical' : 'warning',
      title:
        shieldBreaksTotal > 0
          ? `${shieldBreaksTotal} quebra(s) do Escudo ORB detectadas`
          : `Fragmentação elevada (${pausesTotal} pausas no período)`,
      description: `Consultas rápidas (${quickLookupsTotal}x ≤45s) não penalizam, mas ${shieldBreaksTotal} saída(s) longa(s) >45s e ${pausesTotal} pausas concentradas perto de ${dropLabel} reduziram seu aproveitamento para ${efficiency.netEfficiencyPct}%.`,
      metricBadge: `${efficiency.netEfficiencyPct}% líquido`,
    });
  } else if (confidence.totalSessions >= 3) {
    candidates.push({
      id: 'insight-focus-shield-intact',
      category: 'focus',
      severity: 'positive',
      title: 'Escudo ORB intacto em todo o período',
      description: `Zero saídas acima de 45s nas ${confidence.totalSessions} sessões auditadas (${quickLookupsTotal} consultas rápidas dentro da tolerância), preservando ${efficiency.netEfficiencyPct}% de aproveitamento líquido.`,
      metricBadge: '0 quebras ORB',
    });
  }

  // Dimension 5: Overtime Efficiency
  const overtimeSessions = scopeSessions.filter((s) => s.overtimeSeconds > 0);
  if (overtimeSessions.length > 0) {
    const avgOtQuality =
      overtimeSessions.reduce((sum, s) => sum + s.realQuality, 0) /
      overtimeSessions.length;
    const totalOtMins = Math.round(
      overtimeSessions.reduce((sum, s) => sum + s.overtimeSeconds, 0) / 60,
    );

    if (avgOtQuality >= 0.8) {
      candidates.push({
        id: 'insight-overtime-high',
        category: 'overtime',
        severity: 'positive',
        title: 'Overtime com alta retenção cognitiva',
        description: `Seus ${totalOtMins} min em Overtime mantiveram Q_real médio de ${Math.round(
          avgOtQuality * 100,
        )}%, gerando bônus de consistência sem perda de qualidade.`,
        metricBadge: `+${totalOtMins}m OT · ${Math.round(avgOtQuality * 100)}%`,
      });
    } else if (avgOtQuality < 0.72) {
      candidates.push({
        id: 'insight-overtime-fatigue',
        category: 'overtime',
        severity: 'warning',
        title: 'Fadiga detectada em blocos com Overtime',
        description: `As sessões que ultrapassaram o tempo-alvo tiveram Q_real médio de ${Math.round(
          avgOtQuality * 100,
        )}%. Prefira encerrar no alvo e abrir um novo ciclo após pausa curta.`,
        metricBadge: `${Math.round(avgOtQuality * 100)}% em OT`,
      });
    }
  }

  // Dimension 6: Temporal Regularity (1 - CV over 14d)
  if (efficiency.activeDays14d >= 2 && efficiency.regularityLabel !== 'Sem histórico') {
    if (efficiency.regularityLabel === 'Efeito Gangorra') {
      candidates.push({
        id: 'insight-regularity-seesaw',
        category: 'consistency',
        severity: 'warning',
        title: 'Efeito Gangorra na distribuição de carga',
        description: `Seu índice de regularidade nos últimos 14 dias foi ${efficiency.regularityIndex}% (CV ${efficiency.coefficientOfVariation.toFixed(
          2,
        )}). Reduza oscilações extremas garantindo ao menos 1 bloco mínimo diário.`,
        metricBadge: `${efficiency.regularityIndex}% regularidade`,
      });
    } else if (efficiency.regularityLabel === 'Ritmo Cirúrgico') {
      candidates.push({
        id: 'insight-regularity-surgical',
        category: 'consistency',
        severity: 'positive',
        title: 'Ritmo Cirúrgico de execução semanal',
        description: `Com ${efficiency.activeDays14d} dias ativos nos últimos 14 dias e variação mínima (CV ${efficiency.coefficientOfVariation.toFixed(
          2,
        )}), sua regularidade atingiu ${efficiency.regularityIndex}%.`,
        metricBadge: `${efficiency.regularityIndex}% regularidade`,
      });
    } else {
      candidates.push({
        id: 'insight-regularity-moderate',
        category: 'consistency',
        severity: 'info',
        title: 'Regularidade moderada nos últimos 14 dias',
        description: `Índice de regularidade em ${efficiency.regularityIndex}% (${efficiency.activeDays14d}/14 dias ativos). Fixar sua sessão inicial na Janela de Ouro estabiliza a curva diária.`,
        metricBadge: `${efficiency.regularityIndex}% regularidade`,
      });
    }
  }

  // Sort by severity descending, keep max 4 insights with unique categories preferred
  const sorted = [...candidates].sort((a, b) => {
    // Keep calibration message visible at the top when uncalibrated
    if (a.category === 'calibration') return -1;
    if (b.category === 'calibration') return 1;
    return SEVERITY_PRIORITY[b.severity] - SEVERITY_PRIORITY[a.severity];
  });

  const selected: RadarDiagnosticInsight[] = [];
  const seenIds = new Set<string>();
  for (const item of sorted) {
    if (seenIds.has(item.id)) continue;
    selected.push(item);
    seenIds.add(item.id);
    if (selected.length >= 4) break;
  }

  return selected;
}
