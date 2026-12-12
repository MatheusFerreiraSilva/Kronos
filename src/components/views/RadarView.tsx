import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  Compass,
  Flame,
  Gauge,
  Grid3X3,
  Play,
  ShieldAlert,
  Sparkles,
  Sun,
  Target,
  TrendingDown,
  Zap,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  computeCircadian7x24,
  computeConfidenceMetrics,
  computeDailyGrossVsEffective,
  computeGitHubConsistencyMatrix,
  computeNetEfficiencyAndRegularity,
  filterSessionsByPeriod,
  generateDeterministicInsights,
  RADAR_MONDAY_FIRST_DAYS,
  type Circadian3hBlockCell,
  type CircadianCell,
  type GitHubDayCell,
  type InsightSeverity,
  type RadarDiagnosticInsight,
  type RadarPeriod,
} from '../../utils/radarInsightsEngine';
import { formatHoursCompact, formatHoursDecimal } from '../../utils/telemetry';
import { BentoCard, bentoContainerVariants } from '../MotionPrimitives';
import { OrbMascot } from '../OrbMascot';

const PERIOD_OPTIONS: { id: RadarPeriod; label: string }[] = [
  { id: '7d', label: '7 dias' },
  { id: '14d', label: '14 dias' },
  { id: '30d', label: '30 dias' },
  { id: 'all', label: 'Todo o histórico' },
];

type HeatmapGranularity = '3h' | '24h';
type HeatmapMetric = 'quality' | 'volume';

interface InspectedHeatmapSelection {
  dayLabel: string;
  windowLabel: string;
  sessionCount: number;
  totalMinutes: number;
  effectiveMinutes: number;
  avgQualityPct: number;
  emaPct: number;
  isGolden: boolean;
}

export function RadarView() {
  const {
    sessions,
    subjects,
    selectedSubject,
    computedDDayProjects,
    startQuickSubjectSession,
    setActiveTab,
    setActiveDDayId,
  } = useApp();

  const [period, setPeriod] = useState<RadarPeriod>('30d');
  const [granularity, setGranularity] = useState<HeatmapGranularity>('3h');
  const [heatmapMetric, setHeatmapMetric] = useState<HeatmapMetric>('quality');
  const [subjectFilterId, setSubjectFilterId] = useState<string>('all');
  const [selectedCellCoords, setSelectedCellCoords] = useState<{
    dayOfWeek: number;
    index: number;
  } | null>(null);
  const [selectedGitHubCell, setSelectedGitHubCell] =
    useState<GitHubDayCell | null>(null);
  const [hoveredBarIndex, setHoveredBarIndex] = useState<number | null>(null);

  const nowMs = useMemo(() => Date.now(), [sessions]);

  const filteredSessions = useMemo(
    () => filterSessionsByPeriod(sessions, period, nowMs),
    [sessions, period, nowMs],
  );

  const confidence = useMemo(
    () => computeConfidenceMetrics(filteredSessions),
    [filteredSessions],
  );

  const circadian = useMemo(
    () => computeCircadian7x24(filteredSessions),
    [filteredSessions],
  );

  const netStats = useMemo(
    () => computeNetEfficiencyAndRegularity(filteredSessions, nowMs, sessions),
    [filteredSessions, nowMs, sessions],
  );

  const insights = useMemo(
    () =>
      generateDeterministicInsights({
        sessions: filteredSessions,
        allSessions: sessions,
        subjects,
        computedDDayProjects,
        nowMs,
      }),
    [filteredSessions, sessions, subjects, computedDDayProjects, nowMs],
  );

  const githubMatrix = useMemo(
    () =>
      computeGitHubConsistencyMatrix(
        sessions,
        subjectFilterId,
        16,
        nowMs,
      ),
    [sessions, subjectFilterId, nowMs],
  );

  const dailyBars = useMemo(
    () => computeDailyGrossVsEffective(sessions, 14, nowMs),
    [sessions, nowMs],
  );

  // Max minutes across visible heatmap cells for clean volume normalization
  const maxBlockMinutes = useMemo(() => {
    let max = 0;
    for (let d = 0; d < 7; d += 1) {
      for (let b = 0; b < 8; b += 1) {
        max = Math.max(max, circadian.blocks3h[d][b].totalMinutes);
      }
    }
    return Math.max(30, max);
  }, [circadian]);

  const maxHourMinutes = useMemo(() => {
    let max = 0;
    for (let d = 0; d < 7; d += 1) {
      for (let h = 0; h < 24; h += 1) {
        max = Math.max(max, circadian.matrix7x24[d][h].totalMinutes);
      }
    }
    return Math.max(20, max);
  }, [circadian]);

  // Default selected cell points to the strongest cell in the active view
  useEffect(() => {
    if (granularity === '3h') {
      let best: Circadian3hBlockCell | null = null;
      for (const meta of RADAR_MONDAY_FIRST_DAYS) {
        for (let b = 0; b < 8; b += 1) {
          const cell = circadian.blocks3h[meta.dayOfWeek][b];
          if (
            cell.sessionCount > 0 &&
            (!best ||
              cell.totalMinutes * cell.avgQuality >
                best.totalMinutes * best.avgQuality)
          ) {
            best = cell;
          }
        }
      }
      setSelectedCellCoords(
        best
          ? { dayOfWeek: best.dayOfWeek, index: best.blockIndex }
          : { dayOfWeek: 1, index: 3 },
      );
    } else {
      let best: CircadianCell | null = null;
      for (const meta of RADAR_MONDAY_FIRST_DAYS) {
        for (let h = 0; h < 24; h += 1) {
          const cell = circadian.matrix7x24[meta.dayOfWeek][h];
          if (
            cell.sessionCount > 0 &&
            (!best ||
              cell.totalMinutes * cell.avgQuality >
                best.totalMinutes * best.avgQuality)
          ) {
            best = cell;
          }
        }
      }
      setSelectedCellCoords(
        best
          ? { dayOfWeek: best.dayOfWeek, index: best.hourOfDay }
          : { dayOfWeek: 1, index: 9 },
      );
    }
  }, [granularity, circadian]);

  const inspectedHeatmap: InspectedHeatmapSelection = useMemo(() => {
    const coords = selectedCellCoords ?? {
      dayOfWeek: 1,
      index: granularity === '3h' ? 3 : 9,
    };
    const dayMeta =
      RADAR_MONDAY_FIRST_DAYS.find((d) => d.dayOfWeek === coords.dayOfWeek) ??
      RADAR_MONDAY_FIRST_DAYS[0];

    if (granularity === '3h') {
      const safeIdx = Math.min(7, Math.max(0, coords.index));
      const cell = circadian.blocks3h[dayMeta.dayOfWeek][safeIdx];
      return {
        dayLabel: dayMeta.full,
        windowLabel: cell.label,
        sessionCount: cell.sessionCount,
        totalMinutes: cell.totalMinutes,
        effectiveMinutes: cell.effectiveMinutes,
        avgQualityPct: Math.round(cell.avgQuality * 100),
        emaPct: Math.round(cell.emaEfficiency * 100),
        isGolden: cell.isGoldenBlock,
      };
    }

    const safeHour = Math.min(23, Math.max(0, coords.index));
    const cell = circadian.matrix7x24[dayMeta.dayOfWeek][safeHour];
    return {
      dayLabel: dayMeta.full,
      windowLabel: `${String(safeHour).padStart(2, '0')}:00 — ${String(
        (safeHour + 1) % 24,
      ).padStart(2, '0')}:00`,
      sessionCount: cell.sessionCount,
      totalMinutes: cell.totalMinutes,
      effectiveMinutes: cell.effectiveMinutes,
      avgQualityPct: Math.round(cell.avgQuality * 100),
      emaPct: Math.round(cell.emaEfficiency * 100),
      isGolden: circadian.goldenHoursSet.has(safeHour),
    };
  }, [selectedCellCoords, granularity, circadian]);

  // Empty State when total recorded sessions === 0
  if (sessions.length === 0) {
    return (
      <motion.div
        variants={bentoContainerVariants}
        initial="hidden"
        animate="visible"
        className="space-y-6"
      >
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-[var(--text-secondary)]">
              Inteligência circadiana determinística · Zero IA generativa
            </p>
            <h1 className="font-display text-2xl sm:text-[32px] font-bold text-[var(--text-primary)] mt-1 leading-tight">
              Radar · Telemetria Cognitiva
            </h1>
          </div>
          <span className="text-xs text-[var(--text-secondary)] font-display-tabular">
            0 sessões auditadas
          </span>
        </header>

        <BentoCard
          variant="hero"
          className="p-8 sm:p-10 flex flex-col items-center text-center max-w-3xl mx-auto"
        >
          <OrbMascot directiveOverride="Pronto para calibrar sua 1ª sessão" />

          <h2 className="font-display text-xl sm:text-2xl font-bold text-[var(--text-primary)] mt-6">
            Motor analítico aguardando sua primeira sessão
          </h2>
          <p className="text-sm text-[var(--text-secondary)] mt-2.5 max-w-lg leading-relaxed">
            Assim que você registrar seu primeiro bloco cronometrado, o Radar
            calculará automaticamente sua Janela de Ouro circadiana 7×24,
            aproveitamento líquido, índice de regularidade e diagnósticos
            táticos de estudo.
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => {
                if (selectedSubject && !selectedSubject.isArchived) {
                  startQuickSubjectSession(selectedSubject.id);
                } else {
                  setActiveTab('hoje');
                }
              }}
              className="min-h-[44px] px-6 py-3 rounded-[16px] font-display font-semibold text-sm inline-flex items-center gap-2 cursor-pointer transition-transform active:scale-[0.98]"
              style={{
                background: 'var(--accent-gradient)',
                color: 'var(--accent-primary-contrast)',
                boxShadow: '0 14px 30px -10px var(--accent-glow)',
              }}
            >
              <Play className="w-4 h-4 fill-current" />
              {selectedSubject && !selectedSubject.isArchived
                ? 'Iniciar Primeira Sessão'
                : 'Cadastrar Matéria e Iniciar'}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('hoje')}
              className="bento-subcard min-h-[44px] px-5 py-3 rounded-[16px] text-sm font-semibold text-[var(--text-primary)] cursor-pointer hover:border-[var(--accent-primary)] transition-colors"
            >
              Ir para o Cockpit Hoje
            </button>
          </div>
        </BentoCard>
      </motion.div>
    );
  }

  const maxChartHours = Math.max(
    1,
    ...dailyBars.map((d) => Math.max(d.grossHours, d.effectiveHours)),
  );
  const activeBarPoint =
    hoveredBarIndex !== null
      ? dailyBars[hoveredBarIndex]
      : dailyBars[dailyBars.length - 1];

  const insightsGridClass =
    insights.length === 3
      ? 'grid-cols-1 md:grid-cols-3'
      : 'grid-cols-1 md:grid-cols-2';

  return (
    <motion.div
      variants={bentoContainerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-5 sm:space-y-6"
    >
      {/* Header & Period Controls */}
      <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[var(--text-secondary)]">
            Telemetria circadiana determinística ·{' '}
            <span className="font-display-tabular text-[var(--text-primary)]">
              {confidence.totalSessions} sessões auditadas
            </span>{' '}
            · {confidence.calibrationLabel}
          </p>
          <h1 className="font-display text-2xl sm:text-[32px] font-bold text-[var(--text-primary)] mt-1 leading-tight">
            Radar · Telemetria Cognitiva
          </h1>
        </div>

        <div
          role="group"
          aria-label="Período de análise do Radar"
          className="bento-subcard p-1 rounded-[16px] inline-flex flex-wrap items-center gap-1 self-start lg:self-auto"
        >
          {PERIOD_OPTIONS.map((opt) => {
            const active = period === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                onClick={() => setPeriod(opt.id)}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-[12px] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                  active
                    ? 'text-[var(--accent-primary-contrast)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
                style={
                  active
                    ? {
                        background: 'var(--accent-gradient)',
                        boxShadow: '0 6px 18px -6px var(--accent-glow)',
                      }
                    : undefined
                }
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Narrow period fallback notice if period has 0 sessions while global history exists */}
      {filteredSessions.length === 0 && (
        <BentoCard className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-sm text-[var(--text-secondary)]">
            Nenhuma sessão válida registrada nos últimos{' '}
            <span className="font-semibold text-[var(--text-primary)]">
              {PERIOD_OPTIONS.find((p) => p.id === period)?.label}
            </span>
            .
          </div>
          <button
            type="button"
            onClick={() => setPeriod('all')}
            className="min-h-[40px] px-4 py-2 rounded-[14px] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            style={{
              background: 'var(--accent-gradient)',
              color: 'var(--accent-primary-contrast)',
            }}
          >
            Ver Todo o Histórico
          </button>
        </BentoCard>
      )}

      {/* BENTO ROW 1: Golden Window + Confidence (7 cols) | Net Efficiency & Regularity (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
        <BentoCard
          variant="hero"
          className="lg:col-span-7 relative overflow-hidden flex flex-col justify-between"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-16 -right-16 w-56 h-56 rounded-full opacity-80"
            style={{
              background:
                'radial-gradient(circle, var(--accent-glow) 0%, transparent 70%)',
            }}
          />

          <div className="relative z-10 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span
                  className="w-9 h-9 rounded-full flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: 'var(--accent-lime-soft)',
                    color: 'var(--accent-lime-text)',
                  }}
                >
                  <Sun className="w-4 h-4" />
                </span>
                <div>
                  <span className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--text-secondary)]">
                    Janela de Ouro · Pico Circadiano
                  </span>
                  <div className="text-[11px] text-[var(--text-secondary)] font-display-tabular">
                    Janela móvel de 3h com maior Q_real ponderado por volume
                  </div>
                </div>
              </div>

              <span
                className="px-3 py-1 rounded-full text-[11px] font-semibold font-display-tabular whitespace-nowrap shrink-0 border"
                style={{
                  backgroundColor: confidence.isCalibrated
                    ? 'var(--accent-lime-soft)'
                    : 'var(--accent-primary-soft)',
                  color: confidence.isCalibrated
                    ? 'var(--accent-lime-text)'
                    : 'var(--accent-primary)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                {confidence.isCalibrated
                  ? `Confiança ${confidence.confidenceScore}%`
                  : `Calibrando: ${confidence.totalSessions}/5 sessões`}
              </span>
            </div>

            <div>
              <div className="font-display-tabular text-3xl sm:text-[42px] font-bold leading-none text-accent-gradient">
                {circadian.goldenWindow
                  ? circadian.goldenWindow.label
                  : '--:-- — --:--'}
              </div>
              <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-2.5 leading-relaxed">
                {circadian.goldenWindow
                  ? `Rendimento real de ${circadian.goldenWindow.efficiencyPct}% (${circadian.goldenWindow.multiplierVsAvg.toFixed(
                      2,
                    )}x vs. média global de ${circadian.globalAvgQualityPct}%) em ${formatHoursCompact(
                      circadian.goldenWindow.totalMinutes,
                    )} distribuídos por ${circadian.goldenWindow.sessionCount} sessões.`
                  : 'Registre sessões de pelo menos 1 minuto para identificar sua janela horária de maior rendimento.'}
              </p>
            </div>

            {/* Statistical Confidence Meter */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[var(--text-secondary)] font-medium">
                  Limiar de Confiança Estatística ({confidence.totalSessions}{' '}
                  sessões · {formatHoursCompact(confidence.totalEffectiveMinutes)}{' '}
                  efetivos)
                </span>
                <span className="font-display-tabular font-semibold text-[var(--text-primary)]">
                  {confidence.confidenceScore}%
                </span>
              </div>
              <div className="h-2 rounded-full bg-[var(--bg-canvas)] border border-[var(--border-subtle)] overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${confidence.confidenceScore}%` }}
                  transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                  className="h-full rounded-full"
                  style={{ background: 'var(--accent-gradient)' }}
                />
              </div>
            </div>
          </div>

          <div className="relative z-10 mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="bento-subcard p-3.5 rounded-[20px]">
              <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
                <span>Janela Secundária</span>
                <Zap className="w-3.5 h-3.5 text-[var(--accent-blue)] shrink-0" />
              </div>
              <div className="font-display-tabular text-lg font-bold text-[var(--text-primary)] mt-1">
                {circadian.secondaryWindow
                  ? circadian.secondaryWindow.label
                  : 'Em mapeamento'}
              </div>
              <p className="text-[11px] text-[var(--text-secondary)] mt-0.5 font-display-tabular">
                {circadian.secondaryWindow
                  ? `${circadian.secondaryWindow.efficiencyPct}% Q_real · ${circadian.secondaryWindow.sessionCount} sessões`
                  : 'Estude em outro turno para comparar'}
              </p>
            </div>

            <div className="bento-subcard p-3.5 rounded-[20px]">
              <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
                <span>Zona de Queda Cognitiva</span>
                <TrendingDown className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />
              </div>
              <div className="font-display-tabular text-lg font-bold text-[var(--text-primary)] mt-1">
                {circadian.cognitiveDropZone
                  ? circadian.cognitiveDropZone.label
                  : 'Sem quedas registradas'}
              </div>
              <p className="text-[11px] text-[var(--text-secondary)] mt-0.5 font-display-tabular">
                {circadian.cognitiveDropZone
                  ? `${circadian.cognitiveDropZone.efficiencyPct}% Q_real · ${circadian.cognitiveDropZone.frictionRate.toFixed(
                      1,
                    )} atritos/h`
                  : 'Nenhum turno crítico identificado'}
              </p>
            </div>
          </div>
        </BentoCard>

        {/* Net Efficiency & Regularity */}
        <BentoCard className="lg:col-span-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 pb-4 border-b border-[var(--border-subtle)]">
            <div>
              <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                Aproveitamento Líquido
              </h2>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Razão H_efetiva / H_bruta e Regularidade (1 - CV)
              </p>
            </div>
            <Gauge className="w-4 h-4 text-[var(--text-secondary)] shrink-0" />
          </div>

          <div className="my-4 space-y-4">
            <div className="flex items-baseline justify-between gap-3">
              <div>
                <div className="font-display-tabular text-4xl font-bold text-[var(--accent-lime-text)] leading-none">
                  {netStats.netEfficiencyPct}%
                </div>
                <div className="text-xs text-[var(--text-secondary)] mt-1.5 font-display-tabular">
                  {formatHoursCompact(netStats.totalEffectiveMinutes)} efetivos de{' '}
                  {formatHoursCompact(netStats.totalGrossMinutes)} brutos
                </div>
              </div>

              <div className="text-right">
                <span className="text-[11px] uppercase tracking-[0.06em] text-[var(--text-secondary)] block">
                  Bloco Médio
                </span>
                <span className="font-display-tabular text-lg font-bold text-[var(--text-primary)]">
                  {netStats.avgBlockMinutes} min
                </span>
              </div>
            </div>

            {/* Regularity Index 1 - CV */}
            <div className="bento-subcard p-3.5 rounded-[20px] space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[var(--text-primary)]">
                  Índice de Regularidade (14d)
                </span>
                <span
                  className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap shrink-0"
                  style={{
                    backgroundColor:
                      netStats.regularityLabel === 'Ritmo Cirúrgico'
                        ? 'var(--accent-lime-soft)'
                        : netStats.regularityLabel === 'Efeito Gangorra'
                          ? 'var(--accent-primary-soft)'
                          : 'var(--accent-blue-soft)',
                    color:
                      netStats.regularityLabel === 'Ritmo Cirúrgico'
                        ? 'var(--accent-lime-text)'
                        : netStats.regularityLabel === 'Efeito Gangorra'
                          ? 'var(--accent-primary)'
                          : 'var(--accent-blue)',
                  }}
                >
                  {netStats.regularityLabel}
                </span>
              </div>

              <div className="flex items-center justify-between text-xs font-display-tabular">
                <span className="text-[var(--text-secondary)]">
                  {netStats.activeDays14d}/14 dias ativos · CV{' '}
                  {netStats.coefficientOfVariation.toFixed(2)}
                </span>
                <span className="font-bold text-[var(--text-primary)]">
                  {netStats.regularityIndex}%
                </span>
              </div>

              <div className="h-2 rounded-full bg-[var(--bg-canvas)] border border-[var(--border-subtle)] overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${netStats.regularityIndex}%` }}
                  transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                  className="h-full rounded-full"
                  style={{
                    background: 'var(--accent-gradient)',
                  }}
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 pt-3 border-t border-[var(--border-subtle)] text-center">
            <div className="bento-subcard py-2.5 px-2 rounded-[16px]">
              <div className="text-[11px] text-[var(--text-secondary)]">
                Pausas
              </div>
              <div className="font-display-tabular text-sm font-bold text-[var(--text-primary)] mt-0.5">
                {netStats.totalPauses}
              </div>
            </div>
            <div className="bento-subcard py-2.5 px-2 rounded-[16px]">
              <div className="text-[11px] text-[var(--text-secondary)]">
                Quebras ORB
              </div>
              <div className="font-display-tabular text-sm font-bold text-[var(--text-primary)] mt-0.5">
                {netStats.totalShieldBreaks}
              </div>
            </div>
            <div className="bento-subcard py-2.5 px-2 rounded-[16px]">
              <div className="text-[11px] text-[var(--text-secondary)]">
                Overtime
              </div>
              <div className="font-display-tabular text-sm font-bold text-[var(--accent-lime-text)] mt-0.5">
                +{netStats.totalOvertimeMinutes}m
              </div>
            </div>
          </div>
        </BentoCard>
      </div>

      {/* BENTO ROW 2: Deterministic Insights (6 Dimensions -> 3-4 Prioritized Cards) */}
      <BentoCard>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
            <div>
              <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                Diagnósticos Determinísticos
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Cruzamento algorítmico em 6 dimensões: Circadiano, Dia D, ORB,
                Overtime, Ritmo 7d×21d e Regularidade
              </p>
            </div>
          </div>
          <span className="text-[11px] font-display-tabular text-[var(--text-secondary)] whitespace-nowrap shrink-0">
            {insights.length} recomendações prioritárias
          </span>
        </div>

        <div className={`mt-4 grid ${insightsGridClass} gap-3.5`}>
          {insights.map((insight) => {
            const actionSub = insight.actionSubjectId
              ? subjects.find((s) => s.id === insight.actionSubjectId)
              : undefined;
            const canFocus = Boolean(actionSub && !actionSub.isArchived);
            return (
              <InsightCard
                key={insight.id}
                insight={insight}
                canFocus={canFocus}
                onFocusSubject={startQuickSubjectSession}
              />
            );
          })}
        </div>
      </BentoCard>

      {/* BENTO ROW 3: Interactive Circadian Heatmap (Blocos 3h vs Grade 24h) */}
      <BentoCard>
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 pb-4 border-b border-[var(--border-subtle)]">
          <div>
            <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
              Mapa Circadiano Interativo (7 × 24h)
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              EMA α=0,3 por célula horária com destaque da Janela de Ouro
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Granularity toggle */}
            <div
              role="group"
              aria-label="Granularidade do mapa circadiano"
              className="bento-subcard p-1 rounded-[14px] inline-flex items-center gap-1"
            >
              <button
                type="button"
                aria-pressed={granularity === '3h'}
                onClick={() => setGranularity('3h')}
                className={`min-h-[36px] px-3 py-1 rounded-[10px] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                  granularity === '3h'
                    ? 'text-[var(--accent-primary-contrast)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
                style={
                  granularity === '3h'
                    ? { background: 'var(--accent-gradient)' }
                    : undefined
                }
              >
                Blocos 3h (Compacto)
              </button>
              <button
                type="button"
                aria-pressed={granularity === '24h'}
                onClick={() => setGranularity('24h')}
                className={`min-h-[36px] px-3 py-1 rounded-[10px] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                  granularity === '24h'
                    ? 'text-[var(--accent-primary-contrast)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
                style={
                  granularity === '24h'
                    ? { background: 'var(--accent-gradient)' }
                    : undefined
                }
              >
                Grade 24h (Cirúrgico)
              </button>
            </div>

            {/* Metric toggle */}
            <div
              role="group"
              aria-label="Métrica de cor do mapa circadiano"
              className="bento-subcard p-1 rounded-[14px] inline-flex items-center gap-1"
            >
              <button
                type="button"
                aria-pressed={heatmapMetric === 'quality'}
                onClick={() => setHeatmapMetric('quality')}
                className={`min-h-[36px] px-3 py-1 rounded-[10px] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                  heatmapMetric === 'quality'
                    ? 'text-[var(--accent-lime-contrast)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
                style={
                  heatmapMetric === 'quality'
                    ? { backgroundColor: 'var(--accent-lime)' }
                    : undefined
                }
              >
                Eficiência Real (Q_real)
              </button>
              <button
                type="button"
                aria-pressed={heatmapMetric === 'volume'}
                onClick={() => setHeatmapMetric('volume')}
                className={`min-h-[36px] px-3 py-1 rounded-[10px] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                  heatmapMetric === 'volume'
                    ? 'text-[var(--accent-lime-contrast)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
                style={
                  heatmapMetric === 'volume'
                    ? { backgroundColor: 'var(--accent-lime)' }
                    : undefined
                }
              >
                Volume (Minutos)
              </button>
            </div>
          </div>
        </div>

        {/* Circadian Matrix Surface */}
        <div className="mt-4 overflow-x-auto pb-2" data-testid="circadian-scroll-container">
          {granularity === '3h' ? (
            <div className="min-w-[540px] space-y-1.5">
              {/* 8 Block Headers */}
              <div className="grid grid-cols-[44px_repeat(8,minmax(0,1fr))] gap-1.5 mb-1">
                <div />
                {circadian.blocks3h[0].map((b) => (
                  <div
                    key={b.blockIndex}
                    className={`text-center font-display-tabular text-[11px] font-semibold ${
                      b.isGoldenBlock
                        ? 'text-[var(--accent-lime-text)]'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {b.label}
                  </div>
                ))}
              </div>

              {/* 7 Weekday Rows (Seg..Dom) */}
              {RADAR_MONDAY_FIRST_DAYS.map((dayMeta) => (
                <div
                  key={dayMeta.dayOfWeek}
                  className="grid grid-cols-[44px_repeat(8,minmax(0,1fr))] gap-1.5 items-center"
                >
                  <span className="text-xs font-semibold text-[var(--text-secondary)]">
                    {dayMeta.short}
                  </span>
                  {circadian.blocks3h[dayMeta.dayOfWeek].map((cell) => {
                    const intensity = getHeatmapIntensity3h(
                      cell,
                      heatmapMetric,
                      maxBlockMinutes,
                    );
                    const isSelected =
                      selectedCellCoords?.dayOfWeek === dayMeta.dayOfWeek &&
                      selectedCellCoords?.index === cell.blockIndex;
                    return (
                      <button
                        key={`${dayMeta.dayOfWeek}-${cell.blockIndex}`}
                        type="button"
                        onClick={() =>
                          setSelectedCellCoords({
                            dayOfWeek: dayMeta.dayOfWeek,
                            index: cell.blockIndex,
                          })
                        }
                        onMouseEnter={() =>
                          setSelectedCellCoords({
                            dayOfWeek: dayMeta.dayOfWeek,
                            index: cell.blockIndex,
                          })
                        }
                        aria-label={`${dayMeta.full} ${cell.label}: ${cell.totalMinutes} minutos, Q_real ${Math.round(
                          cell.avgQuality * 100,
                        )}%`}
                        className={`relative h-9 w-full rounded-[10px] border transition-transform cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] ${
                          isSelected
                            ? 'border-[var(--text-primary)] scale-[1.03]'
                            : cell.isGoldenBlock
                              ? 'border-[var(--accent-lime)]/45 hover:scale-[1.02]'
                              : 'border-[var(--border-subtle)] hover:scale-[1.02]'
                        }`}
                        style={{
                          backgroundColor: getHeatmapCellBg(intensity),
                          boxShadow: isSelected
                            ? '0 0 12px var(--accent-glow)'
                            : undefined,
                        }}
                      >
                        {cell.sessionCount > 0 && (
                          <span
                            className={`font-display-tabular text-[10px] font-semibold ${
                              intensity >= 3
                                ? 'text-[var(--accent-lime-contrast)]'
                                : 'text-[var(--text-primary)]'
                            }`}
                          >
                            {heatmapMetric === 'quality'
                              ? `${Math.round(cell.avgQuality * 100)}%`
                              : `${cell.totalMinutes}m`}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          ) : (
            <div className="min-w-[740px] space-y-1">
              {/* 24 Hour Headers */}
              <div className="grid grid-cols-[42px_repeat(24,minmax(0,1fr))] gap-1 mb-1">
                <div />
                {Array.from({ length: 24 }, (_, hour) => (
                  <div
                    key={hour}
                    className={`text-center font-display-tabular text-[10px] font-semibold ${
                      circadian.goldenHoursSet.has(hour)
                        ? 'text-[var(--accent-lime-text)]'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {String(hour).padStart(2, '0')}
                  </div>
                ))}
              </div>

              {/* 7 Weekday Rows × 24 Hours */}
              {RADAR_MONDAY_FIRST_DAYS.map((dayMeta) => (
                <div
                  key={dayMeta.dayOfWeek}
                  className="grid grid-cols-[42px_repeat(24,minmax(0,1fr))] gap-1 items-center"
                >
                  <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
                    {dayMeta.short}
                  </span>
                  {circadian.matrix7x24[dayMeta.dayOfWeek].map((cell) => {
                    const intensity = getHeatmapIntensity24h(
                      cell,
                      heatmapMetric,
                      maxHourMinutes,
                    );
                    const isGolden = circadian.goldenHoursSet.has(cell.hourOfDay);
                    const isSelected =
                      selectedCellCoords?.dayOfWeek === dayMeta.dayOfWeek &&
                      selectedCellCoords?.index === cell.hourOfDay;
                    return (
                      <button
                        key={`${dayMeta.dayOfWeek}-${cell.hourOfDay}`}
                        type="button"
                        onClick={() =>
                          setSelectedCellCoords({
                            dayOfWeek: dayMeta.dayOfWeek,
                            index: cell.hourOfDay,
                          })
                        }
                        onMouseEnter={() =>
                          setSelectedCellCoords({
                            dayOfWeek: dayMeta.dayOfWeek,
                            index: cell.hourOfDay,
                          })
                        }
                        aria-label={`${dayMeta.full} ${String(
                          cell.hourOfDay,
                        ).padStart(2, '0')}:00: ${cell.totalMinutes} minutos, Q_real ${Math.round(
                          cell.avgQuality * 100,
                        )}%`}
                        className={`h-7 w-full rounded-[6px] border transition-transform cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] ${
                          isSelected
                            ? 'border-[var(--text-primary)] scale-[1.08]'
                            : isGolden
                              ? 'border-[var(--accent-lime)]/50'
                              : 'border-[var(--border-subtle)]'
                        }`}
                        style={{
                          backgroundColor: getHeatmapCellBg(intensity),
                          boxShadow: isSelected
                            ? '0 0 10px var(--accent-glow)'
                            : undefined,
                        }}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Inspection Readout Bar + Legend */}
        <div className="mt-3 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <AnimatePresence mode="wait">
            <motion.div
              key={`${granularity}-${inspectedHeatmap.dayLabel}-${inspectedHeatmap.windowLabel}`}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.15 }}
              className="bento-subcard px-3.5 py-2.5 rounded-[16px] flex flex-wrap items-center gap-x-4 gap-y-1 text-xs flex-1"
            >
              <span className="font-semibold text-[var(--text-primary)]">
                {inspectedHeatmap.dayLabel} ·{' '}
                <span className="font-display-tabular">
                  {inspectedHeatmap.windowLabel}
                </span>
              </span>
              {inspectedHeatmap.sessionCount > 0 ? (
                <span className="font-display-tabular text-[var(--text-secondary)]">
                  {inspectedHeatmap.sessionCount} sessão(ões) ·{' '}
                  {inspectedHeatmap.totalMinutes}m brutos /{' '}
                  {inspectedHeatmap.effectiveMinutes}m efetivos · Q_real{' '}
                  {inspectedHeatmap.avgQualityPct}% · EMA{' '}
                  {inspectedHeatmap.emaPct}%
                </span>
              ) : (
                <span className="text-[var(--text-secondary)]">
                  Sem sessões registradas nesta faixa horária
                </span>
              )}
              {inspectedHeatmap.isGolden && (
                <span
                  className="px-2 py-0.5 rounded-full text-[10px] font-semibold whitespace-nowrap shrink-0"
                  style={{
                    backgroundColor: 'var(--accent-lime-soft)',
                    color: 'var(--accent-lime-text)',
                  }}
                >
                  Janela de Ouro
                </span>
              )}
            </motion.div>
          </AnimatePresence>

          <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)] shrink-0">
            <span>Menos</span>
            {[0, 1, 2, 3, 4].map((level) => (
              <span
                key={level}
                className="w-3.5 h-3.5 rounded-[5px] border border-[var(--border-subtle)]"
                style={{
                  backgroundColor: getHeatmapCellBg(level as 0 | 1 | 2 | 3 | 4),
                }}
                aria-hidden="true"
              />
            ))}
            <span>Mais</span>
          </div>
        </div>
      </BentoCard>

      {/* BENTO ROW 4: Deep Work GitHub Consistency Matrix (16 Weeks) */}
      <BentoCard>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[var(--border-subtle)]">
          <div className="flex items-center gap-2.5">
            <Grid3X3 className="w-4 h-4 text-[var(--accent-lime-text)] shrink-0" />
            <div>
              <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                Matriz de Consistência · Deep Work (16 Semanas)
              </h2>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Intensidade diária acumulada nos últimos 112 dias
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <label
              htmlFor="radar-github-subject-filter"
              className="text-xs font-medium text-[var(--text-secondary)] whitespace-nowrap"
            >
              Disciplina:
            </label>
            <select
              id="radar-github-subject-filter"
              value={subjectFilterId}
              onChange={(e) => setSubjectFilterId(e.target.value)}
              className="bento-subcard min-h-[40px] px-3 py-1.5 rounded-[14px] text-xs font-semibold text-[var(--text-primary)] bg-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
            >
              <option value="all">Todas as Matérias</option>
              {subjects.map((sub) => (
                <option key={sub.id} value={sub.id}>
                  {sub.isArchived ? `${sub.name} (Arquivada)` : sub.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto pb-2">
          <div className="min-w-[600px] flex gap-2">
            {/* Weekday labels column */}
            <div className="grid grid-rows-7 gap-1.5 pr-1 text-[10px] font-semibold text-[var(--text-secondary)]">
              {RADAR_MONDAY_FIRST_DAYS.map((d) => (
                <span key={d.uiIndex} className="h-5 flex items-center">
                  {d.short}
                </span>
              ))}
            </div>

            {/* 16 Week Columns */}
            <div className="grid grid-cols-[repeat(16,minmax(0,1fr))] gap-1.5 flex-1">
              {githubMatrix.weeks.map((week, wIdx) => (
                <div key={wIdx} className="grid grid-rows-7 gap-1.5">
                  {week.map((dayCell) => {
                    const isSelected =
                      selectedGitHubCell?.dateIso === dayCell.dateIso;
                    return (
                      <button
                        key={dayCell.dateIso}
                        type="button"
                        disabled={dayCell.isFuture}
                        onClick={() => setSelectedGitHubCell(dayCell)}
                        onMouseEnter={() => setSelectedGitHubCell(dayCell)}
                        aria-label={`${dayCell.dateIso}: ${dayCell.minutes} minutos em ${dayCell.sessionsCount} sessões`}
                        className={`h-5 w-full rounded-[5px] border transition-transform ${
                          dayCell.isFuture
                            ? 'opacity-25 cursor-default border-[var(--border-subtle)]'
                            : isSelected
                              ? 'border-[var(--text-primary)] scale-110 cursor-pointer'
                              : dayCell.isToday
                                ? 'border-[var(--accent-primary)] cursor-pointer'
                                : 'border-[var(--border-subtle)] hover:scale-105 cursor-pointer'
                        }`}
                        style={{
                          backgroundColor: getHeatmapCellBg(dayCell.intensity),
                        }}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer stats + inspected date */}
        <div className="mt-3 pt-3 border-t border-[var(--border-subtle)] flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-4 font-display-tabular">
            <span className="inline-flex items-center gap-1.5 text-[var(--text-primary)] font-semibold">
              <Flame className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
              Sequência Atual: {githubMatrix.currentStreak} dias
            </span>
            <span className="text-[var(--text-secondary)]">
              Recorde de Dias:{' '}
              <strong className="text-[var(--text-primary)]">
                {githubMatrix.bestStreak} dias
              </strong>
            </span>
            <span className="text-[var(--text-secondary)]">
              Dias Ativos no Período:{' '}
              <strong className="text-[var(--text-primary)]">
                {githubMatrix.activeDaysCount} dias
              </strong>{' '}
              ({formatHoursCompact(githubMatrix.totalMinutes)})
            </span>
          </div>

          <div className="flex items-center justify-between lg:justify-end gap-4">
            {selectedGitHubCell && !selectedGitHubCell.isFuture && (
              <span className="font-display-tabular text-[var(--text-secondary)]">
                {selectedGitHubCell.dateIso}:{' '}
                <strong className="text-[var(--text-primary)]">
                  {selectedGitHubCell.minutes}m
                </strong>{' '}
                ({selectedGitHubCell.sessionsCount} sessões)
              </span>
            )}
            <div className="flex items-center gap-1 text-[11px] text-[var(--text-secondary)] shrink-0">
              <span>Menos</span>
              {[0, 1, 2, 3, 4].map((level) => (
                <span
                  key={level}
                  className="w-3 h-3 rounded-[4px] border border-[var(--border-subtle)]"
                  style={{
                    backgroundColor: getHeatmapCellBg(level as 0 | 1 | 2 | 3 | 4),
                  }}
                  aria-hidden="true"
                />
              ))}
              <span>Mais</span>
            </div>
          </div>
        </div>
      </BentoCard>

      {/* BENTO ROW 5: 14-Day Gross vs Effective SVG Comparison (7 cols) + Dia D Overview (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
        {/* 14-Day Animated SVG Chart */}
        <BentoCard className="lg:col-span-7 flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-[var(--border-subtle)]">
            <div className="flex items-center gap-2.5">
              <BarChart3 className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
              <div>
                <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                  Horas Brutas vs. Horas Efetivas (14 dias)
                </h2>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Impacto do Q_real sobre o volume cronometrado diário
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 text-[11px] text-[var(--text-secondary)] shrink-0">
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="w-2.5 h-2.5 rounded-sm bg-[var(--text-secondary)]/30"
                  aria-hidden="true"
                />
                Brutas
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="w-2.5 h-2.5 rounded-sm"
                  style={{ background: 'var(--accent-gradient)' }}
                  aria-hidden="true"
                />
                Efetivas
              </span>
            </div>
          </div>

          <div className="mt-4">
            <svg
              viewBox="0 0 640 205"
              className="w-full h-48 overflow-visible"
              role="img"
              aria-label="Comparativo de horas brutas e efetivas nos últimos 14 dias"
            >
              <defs>
                <linearGradient
                  id="radarEffectiveBarGrad"
                  x1="0"
                  y1="0"
                  x2="0"
                  y2="1"
                >
                  <stop offset="0%" stopColor="var(--accent-primary)" />
                  <stop offset="100%" stopColor="var(--accent-primary-end)" />
                </linearGradient>
              </defs>

              {/* Y-axis horizontal guide lines */}
              {[0.25, 0.5, 0.75, 1].map((ratio) => {
                const y = 165 - ratio * 140;
                const val = (maxChartHours * ratio).toFixed(1);
                return (
                  <g key={ratio}>
                    <line
                      x1="38"
                      y1={y}
                      x2="632"
                      y2={y}
                      stroke="var(--border-subtle)"
                      strokeDasharray="3 4"
                    />
                    <text
                      x="0"
                      y={y + 4}
                      fill="var(--text-secondary)"
                      fontSize="11"
                      style={{ fontVariantNumeric: 'tabular-nums' }}
                    >
                      {val}h
                    </text>
                  </g>
                );
              })}

              {dailyBars.map((point, idx) => {
                const groupWidth = (632 - 44) / dailyBars.length;
                const xCenter = 44 + idx * groupWidth + groupWidth / 2;
                const barWidth = Math.min(13, groupWidth * 0.34);
                const grossH = Math.max(
                  point.grossHours > 0 ? 4 : 2,
                  (point.grossHours / maxChartHours) * 140,
                );
                const effH = Math.max(
                  point.effectiveHours > 0 ? 4 : 0,
                  (point.effectiveHours / maxChartHours) * 140,
                );
                const isSelected = hoveredBarIndex === idx || (hoveredBarIndex === null && point.isToday);
                const showDateLabel = idx % 2 === 1 || idx === dailyBars.length - 1;

                return (
                  <g
                    key={point.dateIso}
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredBarIndex(idx)}
                    onClick={() => setHoveredBarIndex(idx)}
                  >
                    <rect
                      x={xCenter - groupWidth / 2}
                      y={15}
                      width={groupWidth}
                      height={175}
                      fill="transparent"
                    />

                    {/* Gross Hours Bar */}
                    <motion.rect
                      x={xCenter - barWidth - 1.5}
                      width={barWidth}
                      rx={4}
                      initial={{ height: 0, y: 165 }}
                      animate={{ height: grossH, y: 165 - grossH }}
                      transition={{
                        duration: 0.45,
                        delay: idx * 0.02,
                        ease: [0.22, 1, 0.36, 1],
                      }}
                      fill="var(--text-secondary)"
                      fillOpacity={isSelected ? 0.45 : 0.26}
                    />

                    {/* Effective Hours Bar */}
                    <motion.rect
                      x={xCenter + 1.5}
                      width={barWidth}
                      rx={4}
                      initial={{ height: 0, y: 165 }}
                      animate={{ height: effH, y: 165 - effH }}
                      transition={{
                        duration: 0.5,
                        delay: idx * 0.025,
                        ease: [0.22, 1, 0.36, 1],
                      }}
                      fill="url(#radarEffectiveBarGrad)"
                      fillOpacity={isSelected ? 1 : 0.82}
                    />

                    {showDateLabel && (
                      <text
                        x={xCenter}
                        y={188}
                        textAnchor="middle"
                        fill={
                          isSelected
                            ? 'var(--text-primary)'
                            : 'var(--text-secondary)'
                        }
                        fontWeight={isSelected ? 700 : 500}
                        fontSize="11"
                        style={{ fontVariantNumeric: 'tabular-nums' }}
                      >
                        {point.shortDate}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>

          {activeBarPoint && (
            <div className="bento-subcard mt-2 px-3.5 py-2.5 rounded-[16px] flex flex-wrap items-center justify-between gap-2 text-xs font-display-tabular">
              <span className="font-semibold text-[var(--text-primary)]">
                {activeBarPoint.dayLabel} · {activeBarPoint.shortDate}
                {activeBarPoint.isToday ? ' (Hoje)' : ''}
              </span>
              <span className="text-[var(--text-secondary)]">
                Bruto: {formatHoursCompact(activeBarPoint.grossMinutes)} ·
                Efetivo:{' '}
                <strong className="text-[var(--accent-lime-text)]">
                  {formatHoursCompact(activeBarPoint.effectiveMinutes)}
                </strong>{' '}
                · Q_real {activeBarPoint.avgQualityPct}%
              </span>
            </div>
          )}
        </BentoCard>

        {/* Dia D Summary Card */}
        <BentoCard className="lg:col-span-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 pb-4 border-b border-[var(--border-subtle)]">
            <div className="flex items-center gap-2.5">
              <Target className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
              <div>
                <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                  Resumo de Provas (Dia D)
                </h2>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Cumprimento de metas efetivas e ritmo médio β̂
                </p>
              </div>
            </div>
            <CalendarDays className="w-4 h-4 text-[var(--text-secondary)] shrink-0" />
          </div>

          <div className="my-3 space-y-3">
            {computedDDayProjects.length === 0 ? (
              <div className="bento-subcard p-4 rounded-[20px] text-xs text-[var(--text-secondary)]">
                Nenhum projeto Dia D cadastrado. Crie uma prova na aba Dia D
                para acompanhar o déficit efetivo aqui.
              </div>
            ) : (
              computedDDayProjects.map((proj) => {
                const avgPace =
                  proj.subjects.length > 0
                    ? proj.subjects.reduce((s, x) => s + x.paceFactor, 0) /
                      proj.subjects.length
                    : 1.0;
                const statusText =
                  proj.project.status === 'archived'
                    ? 'Arquivada'
                    : proj.project.status === 'completed'
                      ? 'Concluída'
                      : proj.time.isExpired
                        ? 'Prazo Encerrado'
                        : `D-${proj.time.daysRemaining}`;

                return (
                  <button
                    key={proj.project.id}
                    type="button"
                    onClick={() => {
                      setActiveDDayId(proj.project.id);
                      setActiveTab('dia-d');
                    }}
                    className="bento-subcard w-full text-left p-3.5 rounded-[20px] cursor-pointer hover:border-[var(--accent-primary)] transition-colors space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[var(--text-primary)] truncate">
                          {proj.project.title}
                        </div>
                        <div className="text-[11px] text-[var(--text-secondary)] font-display-tabular mt-0.5">
                          {formatHoursDecimal(proj.totalEffectiveHours)} /{' '}
                          {formatHoursDecimal(proj.totalTargetHours)} efetivos ·
                          β̂ {avgPace.toFixed(2)}
                        </div>
                      </div>
                      <span
                        className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold font-display-tabular whitespace-nowrap shrink-0"
                        style={{
                          backgroundColor:
                            proj.project.status === 'active'
                              ? 'var(--accent-primary-soft)'
                              : 'var(--bg-canvas)',
                          color:
                            proj.project.status === 'active'
                              ? 'var(--accent-primary)'
                              : 'var(--text-secondary)',
                        }}
                      >
                        {statusText}
                      </span>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <div className="flex-1 h-2 rounded-full bg-[var(--bg-canvas)] border border-[var(--border-subtle)] overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${proj.overallProgressPercent}%` }}
                          transition={{ duration: 0.45 }}
                          className="h-full rounded-full"
                          style={{ background: 'var(--accent-gradient)' }}
                        />
                      </div>
                      <span className="font-display-tabular text-xs font-bold text-[var(--text-primary)] w-10 text-right">
                        {proj.overallProgressPercent}%
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          <button
            type="button"
            onClick={() => setActiveTab('dia-d')}
            className="bento-subcard min-h-[42px] w-full px-4 py-2 rounded-[16px] text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-primary)] transition-colors cursor-pointer"
          >
            Abrir Planejamento Completo do Dia D
          </button>
        </BentoCard>
      </div>
    </motion.div>
  );
}

function InsightCard({
  insight,
  canFocus,
  onFocusSubject,
}: {
  insight: RadarDiagnosticInsight;
  canFocus: boolean;
  onFocusSubject: (subjectId: string) => void;
}) {
  const tone = getSeverityMeta(insight.severity);

  return (
    <div className="bento-subcard p-4 rounded-[20px] flex flex-col justify-between gap-3">
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="w-7 h-7 rounded-full flex items-center justify-center shrink-0"
              style={{
                backgroundColor: tone.bg,
                color: tone.fg,
              }}
            >
              {getInsightIcon(insight)}
            </span>
            <span className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--text-secondary)] truncate">
              {getCategoryLabel(insight.category)}
            </span>
          </div>

          <span
            className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold font-display-tabular whitespace-nowrap shrink-0"
            style={{
              backgroundColor: tone.bg,
              color: tone.fg,
            }}
          >
            {insight.metricBadge}
          </span>
        </div>

        <h3 className="font-display text-sm sm:text-[15px] font-semibold text-[var(--text-primary)] leading-snug">
          {insight.title}
        </h3>
        <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
          {insight.description}
        </p>
      </div>

      {insight.actionSubjectId && canFocus && (
        <button
          type="button"
          onClick={() => onFocusSubject(insight.actionSubjectId!)}
          className="min-h-[40px] w-full px-3.5 py-2 rounded-[14px] text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-transform active:scale-[0.98]"
          style={{
            background: 'var(--accent-gradient)',
            color: 'var(--accent-primary-contrast)',
            boxShadow: '0 8px 20px -8px var(--accent-glow)',
          }}
        >
          <Play className="w-3.5 h-3.5 fill-current" />
          Focar Matéria
        </button>
      )}
    </div>
  );
}

function getSeverityMeta(severity: InsightSeverity): {
  bg: string;
  fg: string;
} {
  switch (severity) {
    case 'critical':
      return {
        bg: 'var(--accent-coral-soft)',
        fg: 'var(--accent-coral)',
      };
    case 'warning':
      return {
        bg: 'rgba(245, 158, 11, 0.16)',
        fg: '#F59E0B',
      };
    case 'positive':
      return {
        bg: 'var(--accent-lime-soft)',
        fg: 'var(--accent-lime-text)',
      };
    default:
      return {
        bg: 'var(--accent-blue-soft)',
        fg: 'var(--accent-blue)',
      };
  }
}

function getCategoryLabel(category: RadarDiagnosticInsight['category']): string {
  switch (category) {
    case 'circadian':
      return 'Circadiano';
    case 'dday':
      return 'Dia D';
    case 'focus':
      return 'Escudo ORB';
    case 'overtime':
      return 'Overtime';
    case 'calibration':
      return 'Calibração';
    default:
      return 'Consistência';
  }
}

function getInsightIcon(insight: RadarDiagnosticInsight) {
  if (insight.severity === 'critical') return <ShieldAlert className="w-3.5 h-3.5" />;
  if (insight.severity === 'warning') return <AlertTriangle className="w-3.5 h-3.5" />;
  if (insight.severity === 'positive') return <CheckCircle2 className="w-3.5 h-3.5" />;
  if (insight.category === 'circadian') return <Compass className="w-3.5 h-3.5" />;
  return <Activity className="w-3.5 h-3.5" />;
}

function getHeatmapIntensity3h(
  cell: Circadian3hBlockCell,
  metric: HeatmapMetric,
  maxMinutes: number,
): 0 | 1 | 2 | 3 | 4 {
  if (cell.sessionCount === 0 || cell.totalMinutes <= 0) return 0;
  if (metric === 'quality') {
    const q = cell.avgQuality;
    if (q >= 0.9) return 4;
    if (q >= 0.8) return 3;
    if (q >= 0.68) return 2;
    return 1;
  }
  const ratio = cell.totalMinutes / Math.max(1, maxMinutes);
  if (ratio >= 0.75) return 4;
  if (ratio >= 0.5) return 3;
  if (ratio >= 0.25) return 2;
  return 1;
}

function getHeatmapIntensity24h(
  cell: CircadianCell,
  metric: HeatmapMetric,
  maxMinutes: number,
): 0 | 1 | 2 | 3 | 4 {
  if (cell.sessionCount === 0 || cell.totalMinutes <= 0) return 0;
  if (metric === 'quality') {
    const q = cell.avgQuality;
    if (q >= 0.9) return 4;
    if (q >= 0.8) return 3;
    if (q >= 0.68) return 2;
    return 1;
  }
  const ratio = cell.totalMinutes / Math.max(1, maxMinutes);
  if (ratio >= 0.75) return 4;
  if (ratio >= 0.5) return 3;
  if (ratio >= 0.25) return 2;
  return 1;
}

function getHeatmapCellBg(intensity: 0 | 1 | 2 | 3 | 4): string {
  switch (intensity) {
    case 0:
      return 'var(--bg-elevated)';
    case 1:
      return 'var(--heatmap-1)';
    case 2:
      return 'var(--heatmap-2)';
    case 3:
      return 'var(--heatmap-3)';
    case 4:
      return 'var(--heatmap-4)';
  }
}
