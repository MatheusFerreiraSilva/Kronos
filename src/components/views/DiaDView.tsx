import { AnimatePresence, motion } from 'motion/react';
import {
  Archive,
  ArchiveRestore,
  BarChart3,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  GitMerge,
  Minus,
  Pencil,
  Play,
  Plus,
  Sparkles,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useApp } from '../../context/AppContext';
import type {
  DDayProject,
  DDaySubjectAllocation,
  Subject,
  SubjectPriority,
} from '../../types/kronos';
import {
  computeDDayTimeTelemetry,
  distributeDDayTargetHours,
  formatCountdownHMS,
  formatCountdownTag,
  formatExactExamDateTime,
  formatHoursDecimal,
  formatPaceLabel,
  subjectPriorityToLevel,
  toLocalIsoDate,
} from '../../utils/telemetry';
import {
  BentoCard,
  bentoContainerVariants,
  TactileButton,
} from '../MotionPrimitives';

type ProjectFilter = 'active' | 'archived';
type DonutCenterMode = 'accumulated' | 'deficit';

const PRIORITY_OPTIONS: { value: SubjectPriority; label: string }[] = [
  { value: 'low', label: 'Baixa' },
  { value: 'medium', label: 'Média' },
  { value: 'high', label: 'Crítica' },
];

export function DiaDView() {
  const {
    computedDDayProjects,
    activeDDayId,
    setActiveDDayId,
    addDDayProject,
    updateDDayProject,
    deleteDDayProject,
    toggleArchiveDDayProject,
    subjects,
    activeSubjects,
    preferences,
    startQuickSubjectSession,
    setActiveTab,
  } = useApp();

  const [projectFilter, setProjectFilter] = useState<ProjectFilter>('active');
  const [modalMode, setModalMode] = useState<'create' | 'edit' | null>(null);
  const [focusedSubjectId, setFocusedSubjectId] = useState<string | null>(null);
  const [donutCenterMode, setDonutCenterMode] =
    useState<DonutCenterMode>('accumulated');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  // 1-second live wall clock for real-time HH:MM:SS (<48h) and Net Useful Hours
  useEffect(() => {
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const subjectMap = useMemo(
    () => new Map(subjects.map((s) => [s.id, s])),
    [subjects],
  );

  const visibleProjects = useMemo(() => {
    if (projectFilter === 'active') {
      return computedDDayProjects.filter((c) => c.project.status === 'active');
    }
    return computedDDayProjects.filter((c) => c.project.status !== 'active');
  }, [computedDDayProjects, projectFilter]);

  const activeComputed = useMemo(() => {
    if (visibleProjects.length === 0) return null;
    return (
      visibleProjects.find((c) => c.project.id === activeDDayId) ??
      visibleProjects[0]
    );
  }, [visibleProjects, activeDDayId]);

  const activeProject = activeComputed?.project ?? null;
  const liveTime = activeProject
    ? computeDDayTimeTelemetry(
        activeProject.examDateTime,
        activeProject.dailySleepHours,
        nowMs,
      )
    : null;

  // Donut Geometry
  const donutRadius = 68;
  const donutCircumference = 2 * Math.PI * donutRadius;

  const donutSegments = useMemo(() => {
    if (!activeComputed || activeComputed.subjects.length === 0) return [];
    const totalTarget = activeComputed.subjects.reduce(
      (sum, item) => sum + Math.max(0.5, item.targetHours),
      0,
    );
    if (totalTarget <= 0) return [];

    const gapLength = activeComputed.subjects.length > 1 ? 14 : 0;
    let accumulatedOffset = 0;

    return activeComputed.subjects.map((item) => {
      const sub = subjectMap.get(item.subjectId);
      const ratio = item.targetHours / totalTarget;
      const rawArc = ratio * donutCircumference;
      const effectiveGap =
        activeComputed.subjects.length > 1
          ? Math.min(gapLength, rawArc * 0.25)
          : 0;
      const dashLength = Math.max(3, rawArc - effectiveGap);
      const dashOffset = accumulatedOffset === 0 ? 0 : -accumulatedOffset;
      accumulatedOffset += rawArc;

      return {
        ...item,
        name: sub?.name ?? item.subjectId,
        color: sub?.color ?? '#5E6AD2',
        shortCode: sub?.shortCode ?? 'MAT',
        isArchived: Boolean(sub?.isArchived),
        dashLength,
        dashOffset,
      };
    });
  }, [activeComputed, donutCircumference, subjectMap]);

  const inspectedSegment = useMemo(() => {
    if (donutSegments.length === 0) return null;
    return (
      donutSegments.find((s) => s.subjectId === focusedSubjectId) ??
      donutSegments[0]
    );
  }, [donutSegments, focusedSubjectId]);

  const activeCount = computedDDayProjects.filter(
    (c) => c.project.status === 'active',
  ).length;
  const archivedCount = computedDDayProjects.length - activeCount;

  return (
    <motion.div
      variants={bentoContainerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-6"
    >
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[var(--text-secondary)]">
            Cockpit tático regressivo • Horas úteis líquidas e IPD
          </p>
          <h1 className="font-display text-2xl sm:text-[32px] font-bold text-[var(--text-primary)] mt-1 leading-tight">
            Dia D · Provas
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          <div
            className="bento-subcard p-1 rounded-[16px] inline-flex items-center gap-1"
            role="tablist"
            aria-label="Filtrar provas por status"
          >
            <button
              type="button"
              role="tab"
              aria-selected={projectFilter === 'active'}
              onClick={() => {
                setProjectFilter('active');
                setFocusedSubjectId(null);
              }}
              className={`min-h-[38px] px-3 rounded-[12px] text-xs font-semibold transition-all cursor-pointer ${
                projectFilter === 'active'
                  ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-specular)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Ativas ({activeCount})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={projectFilter === 'archived'}
              onClick={() => {
                setProjectFilter('archived');
                setFocusedSubjectId(null);
              }}
              className={`min-h-[38px] px-3 rounded-[12px] text-xs font-semibold transition-all cursor-pointer ${
                projectFilter === 'archived'
                  ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-specular)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Arquivadas ({archivedCount})
            </button>
          </div>

          <TactileButton
            onClick={() => setModalMode('create')}
            className="px-4 py-2.5 rounded-[16px] text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap"
            style={{
              background: 'var(--accent-gradient)',
              color: 'var(--accent-primary-contrast)',
              boxShadow: '0 8px 24px -6px var(--accent-glow)',
            }}
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>Novo Dia D</span>
          </TactileButton>
        </div>
      </header>

      {/* Project Switcher Pills */}
      {visibleProjects.length > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div
            className="flex flex-wrap items-center gap-2"
            role="tablist"
            aria-label="Selecionar projeto Dia D"
          >
            {visibleProjects.map((item) => {
              const isCurrent = item.project.id === activeProject?.id;
              const liveItemTime = computeDDayTimeTelemetry(
                item.project.examDateTime,
                item.project.dailySleepHours,
                nowMs,
              );
              const pillTag = liveItemTime.isExpired
                ? 'Encerrado'
                : liveItemTime.isCountdownLive48h
                  ? formatCountdownHMS(liveItemTime.totalRemainingMs)
                  : formatCountdownTag(liveItemTime.daysRemaining);

              return (
                <motion.button
                  key={item.project.id}
                  type="button"
                  role="tab"
                  aria-selected={isCurrent}
                  whileTap={{ scale: 0.975 }}
                  onClick={() => {
                    setActiveDDayId(item.project.id);
                    setFocusedSubjectId(null);
                    setConfirmDeleteId(null);
                  }}
                  className={`min-h-[44px] px-4 py-2 rounded-[16px] border text-sm font-medium flex items-center gap-2.5 transition-all cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] ${
                    isCurrent
                      ? 'bento-subcard border-[var(--accent-primary)] text-[var(--text-primary)]'
                      : 'bg-transparent border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-specular)]'
                  }`}
                  style={
                    isCurrent
                      ? { boxShadow: '0 0 0 1px var(--accent-primary-soft)' }
                      : undefined
                  }
                >
                  <span className="font-display-tabular text-xs font-bold text-accent-gradient">
                    {pillTag}
                  </span>
                  <span>{item.project.title}</span>
                </motion.button>
              );
            })}
          </div>

          {/* Active Project Controls */}
          {activeProject && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setModalMode('edit')}
                aria-label={`Editar ${activeProject.title}`}
                className="bento-subcard min-h-[40px] px-3 rounded-[14px] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Editar</span>
              </button>

              <button
                type="button"
                onClick={() => toggleArchiveDDayProject(activeProject.id)}
                aria-label={
                  activeProject.status === 'archived'
                    ? `Reativar ${activeProject.title}`
                    : `Arquivar ${activeProject.title}`
                }
                className="bento-subcard min-h-[40px] px-3 rounded-[14px] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
              >
                {activeProject.status === 'archived' ? (
                  <>
                    <ArchiveRestore className="w-3.5 h-3.5" />
                    <span>Reativar</span>
                  </>
                ) : (
                  <>
                    <Archive className="w-3.5 h-3.5" />
                    <span>Arquivar</span>
                  </>
                )}
              </button>

              {confirmDeleteId === activeProject.id ? (
                <div className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      deleteDDayProject(activeProject.id);
                      setConfirmDeleteId(null);
                    }}
                    className="min-h-[40px] px-3 rounded-[14px] text-xs font-semibold bg-[var(--accent-coral)] text-white cursor-pointer"
                  >
                    Confirmar exclusão
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(null)}
                    className="bento-subcard min-h-[40px] px-2.5 rounded-[14px] text-xs text-[var(--text-secondary)] cursor-pointer"
                  >
                    Cancelar
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteId(activeProject.id)}
                  aria-label={`Excluir ${activeProject.title}`}
                  className="bento-subcard min-h-[40px] px-3 rounded-[14px] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent-coral)] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Excluir</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Empty State */}
      {!activeComputed || !activeProject || !liveTime ? (
        <BentoCard className="p-8 text-center flex flex-col items-center justify-center gap-3">
          <Calendar className="w-8 h-8 text-[var(--text-secondary)]" />
          <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
            {projectFilter === 'active'
              ? 'Nenhuma prova ativa no momento'
              : 'Nenhuma prova arquivada'}
          </h2>
          <p className="text-xs text-[var(--text-secondary)] max-w-md">
            {projectFilter === 'active'
              ? 'Crie um novo Dia D com data, hora e horas de sono para calcular suas horas úteis líquidas e ordenar matérias por IPD.'
              : 'Provas arquivadas ou concluídas aparecerão aqui preservando todo o histórico de sessões.'}
          </p>
          {projectFilter === 'active' && (
            <TactileButton
              onClick={() => setModalMode('create')}
              className="mt-2 px-4 rounded-[14px] text-xs font-semibold inline-flex items-center gap-1.5"
              style={{
                background: 'var(--accent-gradient)',
                color: 'var(--accent-primary-contrast)',
              }}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Criar Primeiro Projeto Dia D</span>
            </TactileButton>
          )}
        </BentoCard>
      ) : (
        /* 12-Column Tactical Bento Grid */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
          {/* Card 1: Adaptive Hero Countdown & Net Useful Hours */}
          <BentoCard
            variant="glow"
            className="lg:col-span-5 relative overflow-hidden flex flex-col justify-between"
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-14 -right-14 w-48 h-48 rounded-full opacity-75"
              style={{
                background:
                  'radial-gradient(circle, var(--accent-glow) 0%, transparent 70%)',
              }}
            />

            <div className="relative z-10">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[var(--text-secondary)] inline-flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                  <span className="font-display-tabular">
                    {formatExactExamDateTime(activeProject.examDateTime)}
                  </span>
                </span>

                {liveTime.isCountdownLive48h && (
                  <span
                    className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-[0.06em] border animate-pulse"
                    style={{
                      backgroundColor: 'var(--accent-coral-soft)',
                      borderColor: 'var(--accent-coral)',
                      color: 'var(--accent-coral)',
                    }}
                  >
                    Reta Final &lt; 48h
                  </span>
                )}
              </div>

              {/* Adaptive Clock */}
              <div className="mt-4">
                {liveTime.isExpired ? (
                  <div className="font-display-tabular text-4xl sm:text-[44px] font-bold leading-none text-accent-gradient">
                    Dia D Atingido
                  </div>
                ) : liveTime.isCountdownLive48h ? (
                  <div className="flex flex-wrap items-baseline gap-3">
                    <span
                      data-testid="diad-live-hms"
                      className="font-display-tabular text-4xl sm:text-[46px] font-bold leading-none text-accent-gradient"
                    >
                      {formatCountdownHMS(liveTime.totalRemainingMs)}
                    </span>
                    <span className="text-xs text-[var(--text-secondary)]">
                      contagem exata até a prova
                    </span>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-baseline gap-3">
                    <span className="font-display-tabular text-5xl sm:text-[54px] font-bold leading-none text-accent-gradient">
                      {formatCountdownTag(liveTime.daysRemaining)}
                    </span>
                    <span className="font-display-tabular text-xs font-medium text-[var(--text-secondary)]">
                      {Math.floor(liveTime.totalRemainingHours)}h corridas
                    </span>
                  </div>
                )}
              </div>

              <h2 className="font-display mt-4 text-lg font-semibold text-[var(--text-primary)]">
                {activeProject.title}
              </h2>
              {activeProject.subtitle && (
                <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
                  {activeProject.subtitle}
                </p>
              )}
            </div>

            {/* Gross vs Net Useful Hours & Required Pace */}
            <div className="relative z-10 mt-5 pt-4 border-t border-[var(--border-subtle)] grid grid-cols-2 gap-3">
              <div className="bento-subcard p-3 rounded-[16px]">
                <div className="text-[11px] text-[var(--text-secondary)]">
                  Horas Úteis Líquidas
                </div>
                <div
                  data-testid="diad-net-hours"
                  className="font-display-tabular text-xl font-bold text-[var(--accent-lime-text)] mt-0.5"
                >
                  {formatHoursDecimal(liveTime.netUsefulHours)}
                </div>
                <div className="text-[10px] text-[var(--text-secondary)] mt-0.5 font-display-tabular">
                  Brutas: {formatHoursDecimal(liveTime.totalRemainingHours)} (−
                  {activeProject.dailySleepHours}h sono/dia)
                </div>
              </div>

              <div className="bento-subcard p-3 rounded-[16px]">
                <div className="text-[11px] text-[var(--text-secondary)]">
                  Ritmo Necessário
                </div>
                <div className="font-display-tabular text-xl font-bold text-[var(--text-primary)] mt-0.5">
                  {formatHoursDecimal(activeComputed.requiredEffectiveHoursPerDay)}
                  <span className="text-xs font-medium text-[var(--text-secondary)]">
                    /dia
                  </span>
                </div>
                <div className="text-[10px] text-[var(--text-secondary)] mt-0.5 font-display-tabular">
                  Efetivo: {formatHoursDecimal(activeComputed.totalEffectiveHours)}{' '}
                  / {formatHoursDecimal(activeComputed.totalTargetHours)}
                </div>
              </div>
            </div>
          </BentoCard>

          {/* Card 2: Interactive Animated SVG Donut Chart */}
          <BentoCard className="lg:col-span-7 flex flex-col justify-between">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                  Alocação &amp; Execução Real
                </h2>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Toque no centro para alternar acumulado/déficit ou nos arcos
                  para inspecionar
                </p>
              </div>
              <Target className="w-4 h-4 text-[var(--text-secondary)] shrink-0 mt-1" />
            </div>

            <div className="mt-4 flex flex-col sm:flex-row items-center gap-6">
              {/* SVG Donut Chart */}
              <div className="relative w-[192px] h-[192px] shrink-0 flex items-center justify-center">
                <svg
                  width="192"
                  height="192"
                  viewBox="0 0 176 176"
                  className="-rotate-90 overflow-visible"
                  aria-label="Gráfico em rosca da distribuição de carga do Dia D"
                >
                  <circle
                    cx="88"
                    cy="88"
                    r={donutRadius}
                    fill="none"
                    stroke="var(--ring-track)"
                    strokeWidth="16"
                  />
                  {donutSegments.map((seg, idx) => {
                    const isFocused = focusedSubjectId === seg.subjectId;
                    const isHighlighted = !focusedSubjectId || isFocused;
                    return (
                      <motion.circle
                        key={`${activeProject.id}-${seg.subjectId}`}
                        cx="88"
                        cy="88"
                        r={donutRadius}
                        fill="none"
                        stroke={seg.color}
                        strokeWidth={isFocused ? 21 : 16}
                        strokeLinecap="round"
                        strokeDashoffset={seg.dashOffset}
                        initial={{
                          strokeDasharray: `0 ${donutCircumference}`,
                          opacity: 0,
                        }}
                        animate={{
                          strokeDasharray: `${seg.dashLength} ${donutCircumference}`,
                          opacity: isHighlighted ? 1 : 0.26,
                        }}
                        transition={{
                          duration: 0.55,
                          delay: idx * 0.05,
                          ease: [0.22, 1, 0.36, 1],
                        }}
                        onMouseEnter={() => setFocusedSubjectId(seg.subjectId)}
                        onClick={() =>
                          setFocusedSubjectId((prev) =>
                            prev === seg.subjectId ? null : seg.subjectId,
                          )
                        }
                        className="cursor-pointer"
                        style={{
                          filter: isFocused
                            ? `drop-shadow(0 0 9px ${seg.color}aa)`
                            : 'none',
                        }}
                      />
                    );
                  })}
                </svg>

                {/* Interactive Center Toggle */}
                <button
                  type="button"
                  data-testid="diad-donut-center-toggle"
                  onClick={() =>
                    setDonutCenterMode((prev) =>
                      prev === 'accumulated' ? 'deficit' : 'accumulated',
                    )
                  }
                  aria-label={
                    donutCenterMode === 'accumulated'
                      ? 'Alternar centro do gráfico para déficit restante'
                      : 'Alternar centro do gráfico para horas acumuladas'
                  }
                  className="absolute inset-8 rounded-full flex flex-col items-center justify-center text-center px-2 cursor-pointer hover:bg-[var(--bg-elevated)]/60 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
                >
                  <AnimatePresence mode="wait">
                    {donutCenterMode === 'accumulated' ? (
                      <motion.div
                        key="center-acc"
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.16 }}
                        className="flex flex-col items-center"
                      >
                        <span className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--text-secondary)]">
                          Acumulado
                        </span>
                        <span className="font-display-tabular text-xl font-bold text-[var(--text-primary)] leading-tight mt-0.5">
                          {formatHoursDecimal(
                            activeComputed.totalEffectiveHours,
                          )}
                        </span>
                        <span className="font-display-tabular text-[11px] font-semibold text-[var(--accent-lime-text)] mt-0.5">
                          {activeComputed.overallProgressPercent}% da meta
                        </span>
                      </motion.div>
                    ) : (
                      <motion.div
                        key="center-def"
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -4 }}
                        transition={{ duration: 0.16 }}
                        className="flex flex-col items-center"
                      >
                        <span className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--text-secondary)]">
                          Déficit
                        </span>
                        <span className="font-display-tabular text-xl font-bold text-[var(--accent-coral)] leading-tight mt-0.5">
                          {formatHoursDecimal(activeComputed.totalDeficitHours)}
                        </span>
                        <span className="text-[10px] text-[var(--text-secondary)] mt-0.5">
                          faltando
                        </span>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </button>
              </div>

              {/* Legend + Inspection Tooltip Panel */}
              <div className="flex-1 w-full space-y-2">
                <div className="space-y-1 max-h-[168px] overflow-y-auto pr-1">
                  {donutSegments.map((seg) => {
                    const isFocused = focusedSubjectId === seg.subjectId;
                    return (
                      <button
                        key={seg.subjectId}
                        type="button"
                        onMouseEnter={() => setFocusedSubjectId(seg.subjectId)}
                        onClick={() =>
                          setFocusedSubjectId((prev) =>
                            prev === seg.subjectId ? null : seg.subjectId,
                          )
                        }
                        className={`w-full min-h-[40px] py-1.5 px-3 flex items-center justify-between gap-2 text-left transition-all cursor-pointer rounded-[12px] border ${
                          isFocused
                            ? 'bento-subcard border-[var(--border-specular)]'
                            : 'border-transparent hover:bg-[var(--bg-elevated)]'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{
                              backgroundColor: seg.color,
                              boxShadow: isFocused
                                ? `0 0 8px ${seg.color}`
                                : undefined,
                            }}
                            aria-hidden="true"
                          />
                          <span className="text-xs sm:text-sm font-medium text-[var(--text-primary)] truncate">
                            {seg.name}
                          </span>
                          {seg.isArchived && (
                            <span className="px-1.5 py-0.5 rounded text-[9px] font-semibold border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] shrink-0">
                              Arquivada
                            </span>
                          )}
                        </div>
                        <span className="font-display-tabular text-xs font-bold text-[var(--text-primary)] shrink-0">
                          {seg.weightSharePercent}% · {seg.progressPercent}%
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Dynamic Inspection Tooltip */}
                {inspectedSegment && (
                  <div
                    data-testid="diad-donut-inspector"
                    className="bento-subcard p-3 rounded-[16px] space-y-1.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: inspectedSegment.color }}
                        />
                        <span className="text-xs font-semibold text-[var(--text-primary)]">
                          {inspectedSegment.name}
                        </span>
                        {inspectedSegment.isArchived && (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-semibold border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]">
                            Arquivada
                          </span>
                        )}
                        <span className="font-display-tabular text-[11px] text-[var(--text-secondary)]">
                          ({inspectedSegment.weightSharePercent}% da prova)
                        </span>
                      </div>

                      {inspectedSegment.isMultiExamShared && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]">
                          <GitMerge className="w-3 h-3" />
                          <span>Vínculo multi-prova ativo</span>
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-3 gap-2 pt-1 font-display-tabular text-[11px]">
                      <div>
                        <span className="text-[var(--text-secondary)] block">
                          Horas Brutas
                        </span>
                        <strong className="text-[var(--text-primary)]">
                          {formatHoursDecimal(inspectedSegment.grossHoursDone)}
                        </strong>
                      </div>
                      <div>
                        <span className="text-[var(--text-secondary)] block">
                          Efetivas (Q_real)
                        </span>
                        <strong className="text-[var(--accent-lime-text)]">
                          {formatHoursDecimal(
                            inspectedSegment.effectiveHoursDone,
                          )}
                        </strong>
                      </div>
                      <div>
                        <span className="text-[var(--text-secondary)] block">
                          Meta
                        </span>
                        <strong className="text-[var(--text-primary)]">
                          {formatHoursDecimal(inspectedSegment.targetHours)}
                        </strong>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </BentoCard>

          {/* Card 3: Animated Comparative Bar Chart (Planejado vs. Realizado) */}
          <BentoCard className="lg:col-span-12">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-[var(--border-subtle)]">
              <div>
                <h2 className="font-display text-lg font-semibold text-[var(--text-primary)] flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-[var(--accent-primary)]" />
                  <span>Planejado vs. Realizado</span>
                </h2>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Progresso efetivo contra a meta de horas · linha tracejada
                  indica o ritmo esperado hoje (
                  <span className="font-display-tabular font-semibold text-[var(--text-primary)]">
                    {activeComputed.expectedProgressPercentToday}%
                  </span>
                  )
                </p>
              </div>
              <div className="flex items-center gap-4 text-[11px] text-[var(--text-secondary)]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[var(--accent-primary)]" />
                  Efetivo realizado
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-0.5 h-3.5 bg-[var(--accent-lime-text)]" />
                  Onde deveria estar hoje
                </span>
              </div>
            </div>

            <div className="mt-4 relative space-y-3">
              {activeComputed.subjects.map((sub, idx) => {
                const subjectMeta = subjectMap.get(sub.subjectId);
                const barColor = subjectMeta?.color ?? '#5E6AD2';
                const behindExpected =
                  sub.progressPercent <
                  activeComputed.expectedProgressPercentToday;

                return (
                  <div
                    key={sub.subjectId}
                    className="grid grid-cols-1 sm:grid-cols-[170px_1fr_118px] items-center gap-2 sm:gap-4"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: barColor }}
                      />
                      <span className="text-xs sm:text-sm font-medium text-[var(--text-primary)] truncate">
                        {subjectMeta?.name ?? sub.subjectId}
                      </span>
                      {subjectMeta?.isArchived && (
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-semibold border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] shrink-0">
                          Arquivada
                        </span>
                      )}
                    </div>

                    <div className="relative h-6 rounded-full bg-[var(--bg-canvas)] border border-[var(--border-subtle)] overflow-visible flex items-center px-1">
                      {/* Planned Ideal Today Vertical Marker */}
                      <div
                        aria-hidden="true"
                        title={`Ritmo ideal hoje: ${activeComputed.expectedProgressPercentToday}%`}
                        className="absolute top-[-3px] bottom-[-3px] w-[2px] z-20 rounded-full"
                        style={{
                          left: `${activeComputed.expectedProgressPercentToday}%`,
                          backgroundColor: 'var(--accent-lime-text)',
                          boxShadow: '0 0 8px var(--accent-lime-soft)',
                        }}
                      />

                      {/* Animated Effective Progress Bar */}
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{
                          width: `${Math.max(4, sub.progressPercent)}%`,
                        }}
                        transition={{
                          duration: 0.55,
                          delay: idx * 0.05,
                          ease: [0.22, 1, 0.36, 1],
                        }}
                        className="h-3.5 rounded-full relative z-10"
                        style={{
                          background: `linear-gradient(90deg, ${barColor}bb 0%, ${barColor} 100%)`,
                          boxShadow: behindExpected
                            ? undefined
                            : `0 0 10px ${barColor}55`,
                        }}
                      />
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-2 font-display-tabular text-xs">
                      <span className="font-semibold text-[var(--text-primary)]">
                        {formatHoursDecimal(sub.effectiveHoursDone)}
                      </span>
                      <span className="text-[var(--text-secondary)]">
                        / {formatHoursDecimal(sub.targetHours)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </BentoCard>

          {/* Card 4: IPD_i Ordered Priority Subject Stack */}
          <BentoCard className="lg:col-span-12">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-[var(--border-subtle)]">
              <div>
                <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                  Pilha de Prioridade Dinâmica (IPD)
                </h2>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Ordenada automaticamente por urgência quantitativa, déficit e
                  ritmo bayesiano
                </p>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                <Sparkles className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                <span>Inicie qualquer disciplina em 1 toque</span>
              </span>
            </div>

            <div className="mt-4 space-y-3" data-testid="diad-ipd-stack">
              {activeComputed.subjects.map((sub, index) => {
                const subjectMeta = subjectMap.get(sub.subjectId);
                const resolvedName = subjectMeta?.name ?? sub.subjectId;
                const resolvedColor = subjectMeta?.color ?? '#5E6AD2';
                const isSubjectArchived = Boolean(subjectMeta?.isArchived);

                const isDone = sub.deficitHours <= 0.01;
                const isTopUrgency =
                  !isDone && (index === 0 || sub.ipdScore >= 2.2);

                const borderClass = isDone
                  ? 'border-[var(--accent-lime-text)]'
                  : isTopUrgency
                    ? 'bento-card-glow border-[var(--accent-coral)]'
                    : 'hover:border-[var(--border-specular)]';

                const urgencyBarGradient = isDone
                  ? 'linear-gradient(180deg, var(--accent-lime) 0%, #34D399 100%)'
                  : isTopUrgency
                    ? 'linear-gradient(180deg, var(--accent-coral) 0%, var(--accent-coral-end) 100%)'
                    : sub.priority === 'medium'
                      ? 'linear-gradient(180deg, var(--accent-violet) 0%, var(--accent-blue) 100%)'
                      : 'linear-gradient(180deg, var(--text-secondary) 0%, var(--border-specular) 100%)';

                const priorityBg =
                  sub.priority === 'high'
                    ? 'var(--accent-coral-soft)'
                    : sub.priority === 'medium'
                      ? 'var(--accent-blue-soft)'
                      : 'var(--bg-surface)';

                const priorityColor =
                  sub.priority === 'high'
                    ? 'var(--accent-coral)'
                    : sub.priority === 'medium'
                      ? 'var(--accent-blue)'
                      : 'var(--text-secondary)';

                return (
                  <motion.div
                    layout
                    key={sub.subjectId}
                    transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                    className={`bento-subcard p-4 rounded-[20px] flex flex-col lg:flex-row lg:items-center justify-between gap-4 border transition-colors ${borderClass}`}
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <span
                        aria-hidden="true"
                        className="w-1 self-stretch min-h-[38px] rounded-full shrink-0"
                        style={{ background: urgencyBarGradient }}
                      />

                      <span className="font-display-tabular text-xs font-bold text-[var(--text-secondary)] w-5 shrink-0">
                        {String(index + 1).padStart(2, '0')}
                      </span>

                      <span
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{
                          backgroundColor: resolvedColor,
                          boxShadow: `0 0 8px ${resolvedColor}88`,
                        }}
                        aria-hidden="true"
                      />

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-display text-sm sm:text-base font-semibold text-[var(--text-primary)] truncate">
                            {resolvedName}
                          </span>
                          {isSubjectArchived && (
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]">
                              Arquivada
                            </span>
                          )}
                          <span
                            className="px-2 py-0.5 rounded-md text-[11px] font-semibold"
                            style={{
                              backgroundColor: priorityBg,
                              color: priorityColor,
                            }}
                          >
                            {sub.priorityLevel}
                          </span>
                          {sub.isMultiExamShared && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-[var(--accent-blue-soft)] text-[var(--accent-blue)]">
                              <GitMerge className="w-3 h-3" />
                              Multi-prova
                            </span>
                          )}
                        </div>

                        <div className="text-xs text-[var(--text-secondary)] flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 font-display-tabular">
                          <span>
                            IPD{' '}
                            <strong className="text-[var(--text-primary)]">
                              {sub.ipdScore.toFixed(2)}
                            </strong>
                          </span>
                          <span>
                            Ritmo{' '}
                            <strong className="text-[var(--text-primary)]">
                              {sub.paceFactor.toFixed(2)}x
                            </strong>{' '}
                            ({formatPaceLabel(sub.paceFactor)})
                          </span>
                          <span>
                            Déficit:{' '}
                            <strong
                              className={
                                isDone
                                  ? 'text-[var(--accent-lime-text)]'
                                  : 'text-[var(--text-primary)]'
                              }
                            >
                              {isDone
                                ? 'Meta batida'
                                : formatHoursDecimal(sub.deficitHours)}
                            </strong>
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center gap-3 lg:min-w-[340px]">
                      <div className="flex-1 flex items-center gap-3">
                        <div className="flex-1 h-2.5 rounded-full bg-[var(--bg-canvas)] overflow-hidden border border-[var(--border-subtle)]">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${sub.progressPercent}%`,
                              background: `linear-gradient(90deg, ${resolvedColor}cc 0%, ${resolvedColor} 100%)`,
                            }}
                          />
                        </div>
                        <span className="font-display-tabular text-xs font-semibold text-[var(--text-primary)] whitespace-nowrap min-w-[82px] text-right">
                          {formatHoursDecimal(sub.effectiveHoursDone)} /{' '}
                          {formatHoursDecimal(sub.targetHours)}
                        </span>
                      </div>

                      <TactileButton
                        disabled={isSubjectArchived || !subjectMeta}
                        onClick={() => startQuickSubjectSession(sub.subjectId)}
                        aria-label={
                          isSubjectArchived
                            ? `${resolvedName} está arquivada`
                            : `Focar em ${resolvedName}`
                        }
                        className="px-4 rounded-[14px] text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 disabled:opacity-45"
                        style={
                          isSubjectArchived || !subjectMeta
                            ? {
                                backgroundColor: 'var(--bg-canvas)',
                                border: '1px solid var(--border-subtle)',
                                color: 'var(--text-secondary)',
                              }
                            : {
                                background: 'var(--accent-gradient)',
                                color: 'var(--accent-primary-contrast)',
                                boxShadow: '0 6px 18px -6px var(--accent-glow)',
                              }
                        }
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        <span>{isSubjectArchived ? 'Arquivada' : 'Focar'}</span>
                      </TactileButton>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          </BentoCard>
        </div>
      )}

      {/* 2-Step Create / Edit Modal */}
      <DDayFormModal
        mode={modalMode}
        initialProject={modalMode === 'edit' ? activeProject : null}
        activeSubjects={activeSubjects}
        allSubjects={subjects}
        defaultSleepHours={preferences.defaultSleepHours}
        onGoToSubjects={() => {
          setModalMode(null);
          setActiveTab('materias');
        }}
        onClose={() => setModalMode(null)}
        onSave={(payload) => {
          if (modalMode === 'edit' && activeProject) {
            updateDDayProject(activeProject.id, payload);
          } else {
            addDDayProject(payload);
            setProjectFilter('active');
          }
          setModalMode(null);
        }}
      />
    </motion.div>
  );
}

function getInitialDateAndTime(project: DDayProject | null): {
  dateStr: string;
  timeStr: string;
} {
  if (project) {
    const dt = new Date(project.examDateTime);
    if (!Number.isNaN(dt.getTime())) {
      const hh = String(dt.getHours()).padStart(2, '0');
      const mm = String(dt.getMinutes()).padStart(2, '0');
      return { dateStr: toLocalIsoDate(dt), timeStr: `${hh}:${mm}` };
    }
  }
  const dt = new Date();
  dt.setDate(dt.getDate() + 14);
  return { dateStr: toLocalIsoDate(dt), timeStr: '08:00' };
}

function DDayFormModal({
  mode,
  initialProject,
  activeSubjects,
  allSubjects,
  defaultSleepHours,
  onGoToSubjects,
  onClose,
  onSave,
}: {
  mode: 'create' | 'edit' | null;
  initialProject: DDayProject | null;
  activeSubjects: Subject[];
  allSubjects: Subject[];
  defaultSleepHours: number;
  onGoToSubjects: () => void;
  onClose: () => void;
  onSave: (payload: {
    title: string;
    subtitle?: string;
    examDateTime: string;
    dailySleepHours: number;
    subjects: DDaySubjectAllocation[];
  }) => void;
}) {
  const isOpen = mode !== null;
  const todayIso = toLocalIsoDate(new Date());

  const [step, setStep] = useState<1 | 2>(1);
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [examDate, setExamDate] = useState(todayIso);
  const [examTime, setExamTime] = useState('08:00');
  const [dailySleepHours, setDailySleepHours] = useState(defaultSleepHours);
  const [allocations, setAllocations] = useState<DDaySubjectAllocation[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Candidate subjects: active subjects + any already-linked archived subject during edit
  const candidateSubjects = useMemo(() => {
    const map = new Map(activeSubjects.map((s) => [s.id, s]));
    if (initialProject) {
      for (const alloc of initialProject.subjects) {
        if (!map.has(alloc.subjectId)) {
          const found = allSubjects.find((s) => s.id === alloc.subjectId);
          if (found) map.set(found.id, found);
        }
      }
    }
    return Array.from(map.values());
  }, [activeSubjects, allSubjects, initialProject]);

  useEffect(() => {
    if (!mode) return;
    setStep(1);
    setError(null);

    if (mode === 'edit' && initialProject) {
      const { dateStr, timeStr } = getInitialDateAndTime(initialProject);
      setTitle(initialProject.title);
      setSubtitle(initialProject.subtitle ?? '');
      setExamDate(dateStr);
      setExamTime(timeStr);
      setDailySleepHours(initialProject.dailySleepHours);
      setAllocations(initialProject.subjects);
    } else {
      const { dateStr, timeStr } = getInitialDateAndTime(null);
      setTitle('');
      setSubtitle('');
      setExamDate(dateStr);
      setExamTime(timeStr);
      setDailySleepHours(defaultSleepHours);
      const previewTime = computeDDayTimeTelemetry(
        `${dateStr}T${timeStr}:00`,
        defaultSleepHours,
        Date.now(),
      );
      const defaults = activeSubjects.slice(0, 3).map((s) => ({
        subjectId: s.id,
        priority: s.defaultPriority,
      }));
      setAllocations(
        distributeDDayTargetHours(defaults, previewTime.netUsefulHours),
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, initialProject, defaultSleepHours]);

  const examDateTimeIso = `${examDate}T${examTime || '08:00'}:00`;
  const previewTelemetry = useMemo(
    () => computeDDayTimeTelemetry(examDateTimeIso, dailySleepHours, Date.now()),
    [examDateTimeIso, dailySleepHours],
  );

  const toggleSubject = (subject: Subject) => {
    setAllocations((prev) => {
      const exists = prev.some((item) => item.subjectId === subject.id);
      if (exists) {
        return prev.filter((item) => item.subjectId !== subject.id);
      }
      const nextBase = [
        ...prev.map((a) => ({ subjectId: a.subjectId, priority: a.priority })),
        { subjectId: subject.id, priority: subject.defaultPriority },
      ];
      return distributeDDayTargetHours(nextBase, previewTelemetry.netUsefulHours);
    });
  };

  const setSubjectPriority = (subjectId: string, priority: SubjectPriority) => {
    setAllocations((prev) =>
      prev.map((item) =>
        item.subjectId === subjectId ? { ...item, priority } : item,
      ),
    );
  };

  const adjustSubjectHours = (subjectId: string, targetHours: number) => {
    const safeHours = Math.max(0.5, Math.min(200, targetHours));
    setAllocations((prev) =>
      prev.map((item) =>
        item.subjectId === subjectId
          ? { ...item, targetHours: Number(safeHours.toFixed(1)) }
          : item,
      ),
    );
  };

  const handleAutoDistribute = () => {
    if (allocations.length === 0) return;
    setAllocations((prev) =>
      distributeDDayTargetHours(
        prev.map((a) => ({ subjectId: a.subjectId, priority: a.priority })),
        previewTelemetry.netUsefulHours,
      ),
    );
  };

  const validateStep1 = (): boolean => {
    if (title.trim().length < 3) {
      setError('Informe um nome com pelo menos 3 caracteres.');
      return false;
    }
    const parsedMs = Date.parse(examDateTimeIso);
    if (Number.isNaN(parsedMs)) {
      setError('Selecione uma data e horário válidos para a prova.');
      return false;
    }
    if (mode === 'create' && parsedMs <= Date.now()) {
      setError('A data e horário do Dia D precisam estar no futuro.');
      return false;
    }
    setError(null);
    return true;
  };

  const handleNextStep = () => {
    if (validateStep1()) {
      setStep(2);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (step === 1) {
      handleNextStep();
      return;
    }
    if (!validateStep1()) {
      setStep(1);
      return;
    }
    if (allocations.length === 0) {
      setError('Selecione pelo menos uma matéria para o Dia D.');
      return;
    }
    setError(null);
    onSave({
      title: title.trim(),
      subtitle: subtitle.trim() || undefined,
      examDateTime: examDateTimeIso,
      dailySleepHours,
      subjects: allocations,
    });
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="dday-modal-title"
        >
          <div
            onClick={onClose}
            aria-hidden="true"
            className="fixed inset-0 bg-black/72"
          />

          <motion.form
            onSubmit={handleSubmit}
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="bento-card relative z-10 w-full sm:max-w-xl rounded-t-[28px] sm:rounded-[28px] p-5 sm:p-6 max-h-[92vh] overflow-y-auto safe-pb"
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-4 border-b border-[var(--border-subtle)]">
              <div>
                <div className="flex items-center gap-2">
                  <h2
                    id="dday-modal-title"
                    className="font-display text-lg font-semibold text-[var(--text-primary)]"
                  >
                    {mode === 'edit' ? 'Editar Projeto Dia D' : 'Novo Dia D'}
                  </h2>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--accent-primary-soft)] text-[var(--accent-primary)] font-display-tabular">
                    Etapa {step}/2
                  </span>
                </div>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  {step === 1
                    ? 'Defina data, horário exato e descanso diário'
                    : 'Selecione matérias, prioridades e metas de horas'}
                </p>
              </div>
              <TactileButton
                onClick={onClose}
                aria-label="Fechar modal de Dia D"
                className="bento-subcard min-w-[44px] min-h-[44px] rounded-[14px] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <X className="w-5 h-5" />
              </TactileButton>
            </div>

            {/* Warning when no active subjects exist for new Dia D */}
            {mode === 'create' && activeSubjects.length === 0 && (
              <div
                role="alert"
                className="mt-4 bento-subcard p-3.5 rounded-[18px] border border-[var(--accent-coral)] bg-[var(--accent-coral-soft)] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <p className="text-xs font-medium text-[var(--text-primary)] leading-snug">
                  Cadastre pelo menos uma matéria ativa antes de criar um projeto Dia D.
                </p>
                <button
                  type="button"
                  onClick={onGoToSubjects}
                  className="min-h-[38px] px-3.5 rounded-[12px] text-xs font-semibold shrink-0 cursor-pointer"
                  style={{
                    background: 'var(--accent-gradient)',
                    color: 'var(--accent-primary-contrast)',
                  }}
                >
                  Cadastrar Primeira Matéria
                </button>
              </div>
            )}

            {/* Step 1: Date, Time, Sleep */}
            {step === 1 ? (
              <div className="mt-5 space-y-4">
                <div>
                  <label
                    htmlFor="dday-title-input"
                    className="block text-sm font-medium text-[var(--text-primary)] mb-1.5"
                  >
                    Nome da Prova ou Simulado
                  </label>
                  <input
                    id="dday-title-input"
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Ex.: Simulado Nacional SUS-SP"
                    className="w-full min-h-[46px] px-3.5 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-base text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="dday-subtitle-input"
                    className="block text-sm font-medium text-[var(--text-primary)] mb-1.5"
                  >
                    Objetivo curto (opcional)
                  </label>
                  <input
                    id="dday-subtitle-input"
                    type="text"
                    value={subtitle}
                    onChange={(e) => setSubtitle(e.target.value)}
                    placeholder="Ex.: Reta final com blocos de alta densidade"
                    className="w-full min-h-[46px] px-3.5 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-base text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="dday-date-input"
                      className="block text-sm font-medium text-[var(--text-primary)] mb-1.5"
                    >
                      Data da Prova
                    </label>
                    <input
                      id="dday-date-input"
                      type="date"
                      value={examDate}
                      onChange={(e) => setExamDate(e.target.value)}
                      className="w-full min-h-[46px] px-3.5 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-base text-[var(--text-primary)] font-display-tabular focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="dday-time-input"
                      className="block text-sm font-medium text-[var(--text-primary)] mb-1.5"
                    >
                      Horário Exato
                    </label>
                    <input
                      id="dday-time-input"
                      type="time"
                      value={examTime}
                      onChange={(e) => setExamTime(e.target.value)}
                      className="w-full min-h-[46px] px-3.5 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-base text-[var(--text-primary)] font-display-tabular focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]"
                    />
                  </div>
                </div>

                {/* Sleep Hours Selector */}
                <div className="bento-subcard p-4 rounded-[18px] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-medium text-[var(--text-primary)] flex items-center gap-1.5">
                      <Clock className="w-4 h-4 text-[var(--accent-primary)]" />
                      <span>Sono diário descontado</span>
                    </div>
                    <div className="text-xs text-[var(--text-secondary)] mt-0.5 font-display-tabular">
                      Horas Úteis Líquidas estimadas:{' '}
                      <strong className="text-[var(--accent-lime-text)]">
                        {formatHoursDecimal(previewTelemetry.netUsefulHours)}
                      </strong>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setDailySleepHours((h) => Math.max(4, h - 1))
                      }
                      aria-label="Diminuir horas de sono"
                      className="bento-subcard w-11 h-11 rounded-[12px] flex items-center justify-center text-[var(--text-primary)] cursor-pointer"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="font-display-tabular text-base font-bold text-[var(--text-primary)] w-12 text-center">
                      {dailySleepHours}h
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setDailySleepHours((h) => Math.min(12, h + 1))
                      }
                      aria-label="Aumentar horas de sono"
                      className="bento-subcard w-11 h-11 rounded-[12px] flex items-center justify-center text-[var(--text-primary)] cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              /* Step 2: Subjects Checklist, 1-Tap Priority & Auto/Manual Hours */
              <div className="mt-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs text-[var(--text-secondary)]">
                    Ative as matérias e ajuste prioridade ou meta de horas
                  </span>
                  <button
                    type="button"
                    onClick={handleAutoDistribute}
                    className="bento-subcard min-h-[38px] px-3 rounded-[12px] text-xs font-semibold text-[var(--accent-primary)] inline-flex items-center gap-1.5 cursor-pointer hover:border-[var(--accent-primary)]"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Distribuir carga</span>
                  </button>
                </div>

                <div className="space-y-2.5 max-h-[46vh] overflow-y-auto pr-1">
                  {candidateSubjects.map((sub) => {
                    const alloc = allocations.find(
                      (a) => a.subjectId === sub.id,
                    );
                    const isIncluded = Boolean(alloc);

                    return (
                      <div
                        key={sub.id}
                        className={`bento-subcard p-3.5 rounded-[18px] border transition-colors ${
                          isIncluded
                            ? 'border-[var(--accent-primary)]'
                            : 'border-[var(--border-subtle)] opacity-75'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => toggleSubject(sub)}
                            aria-pressed={isIncluded}
                            className="flex items-center gap-2.5 text-left min-h-[36px] cursor-pointer"
                          >
                            <span
                              className={`w-5 h-5 rounded-md border flex items-center justify-center transition-colors ${
                                isIncluded
                                  ? 'border-[var(--accent-primary)] bg-[var(--accent-primary)] text-[var(--accent-primary-contrast)]'
                                  : 'border-[var(--border-specular)] bg-transparent'
                              }`}
                            >
                              {isIncluded && <Check className="w-3.5 h-3.5" />}
                            </span>
                            <span
                              className="w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: sub.color }}
                            />
                            <span className="text-sm font-semibold text-[var(--text-primary)]">
                              {sub.name}
                            </span>
                          </button>

                          {isIncluded && alloc && (
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  adjustSubjectHours(
                                    sub.id,
                                    alloc.targetHours - 1,
                                  )
                                }
                                aria-label={`Diminuir horas de ${sub.name}`}
                                className="w-8 h-8 rounded-[10px] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-primary)] cursor-pointer"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="font-display-tabular text-xs font-bold text-[var(--text-primary)] w-12 text-center">
                                {alloc.targetHours}h
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  adjustSubjectHours(
                                    sub.id,
                                    alloc.targetHours + 1,
                                  )
                                }
                                aria-label={`Aumentar horas de ${sub.name}`}
                                className="w-8 h-8 rounded-[10px] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--text-primary)] cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>

                        {isIncluded && alloc && (
                          <div className="mt-2.5 grid grid-cols-3 gap-1.5">
                            {PRIORITY_OPTIONS.map((opt) => {
                              const active = alloc.priority === opt.value;
                              return (
                                <button
                                  key={opt.value}
                                  type="button"
                                  onClick={() =>
                                    setSubjectPriority(sub.id, opt.value)
                                  }
                                  aria-pressed={active}
                                  className={`min-h-[34px] rounded-[10px] border text-xs font-semibold cursor-pointer transition-all ${
                                    active
                                      ? 'border-[var(--accent-primary)] bg-[var(--accent-primary-soft)] text-[var(--text-primary)]'
                                      : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                                  }`}
                                >
                                  {opt.label ||
                                    subjectPriorityToLevel(opt.value)}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {error && (
              <p
                role="alert"
                className="mt-4 text-xs font-medium text-[var(--accent-coral)]"
              >
                {error}
              </p>
            )}

            {/* Modal Footer */}
            <div className="mt-6 pt-4 border-t border-[var(--border-subtle)] flex items-center justify-between gap-3">
              {step === 2 ? (
                <TactileButton
                  key="dday-btn-back"
                  type="button"
                  onClick={() => {
                    setError(null);
                    setStep(1);
                  }}
                  className="px-4 rounded-[14px] border border-[var(--border-subtle)] text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1.5"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Voltar</span>
                </TactileButton>
              ) : (
                <TactileButton
                  key="dday-btn-cancel"
                  type="button"
                  onClick={onClose}
                  className="px-4 rounded-[14px] border border-[var(--border-subtle)] text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  Cancelar
                </TactileButton>
              )}

              {step === 1 ? (
                <TactileButton
                  key="dday-btn-next"
                  type="button"
                  onClick={handleNextStep}
                  className="px-5 rounded-[14px] text-sm font-semibold inline-flex items-center gap-1.5"
                  style={{
                    background: 'var(--accent-gradient)',
                    color: 'var(--accent-primary-contrast)',
                  }}
                >
                  <span>Avançar para Matérias</span>
                  <ChevronRight className="w-4 h-4" />
                </TactileButton>
              ) : (
                <TactileButton
                  key="dday-btn-submit"
                  type="submit"
                  className="px-5 rounded-[14px] text-sm font-semibold"
                  style={{
                    background: 'var(--accent-gradient)',
                    color: 'var(--accent-primary-contrast)',
                  }}
                >
                  {mode === 'edit' ? 'Salvar Alterações' : 'Criar Dia D'}
                </TactileButton>
              )}
            </div>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
