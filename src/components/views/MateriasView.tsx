import { AnimatePresence, motion } from 'motion/react';
import {
  Archive,
  ArchiveRestore,
  ArrowUpDown,
  Award,
  Check,
  Clock,
  Flame,
  Pencil,
  Play,
  Plus,
  Target,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useApp } from '../../context/AppContext';
import { SUBJECT_COLOR_PALETTE } from '../../data/seedData';
import type { PriorityLevel, Subject } from '../../types/kronos';
import {
  formatHoursCompact,
  formatHoursDecimal,
  validateNewSubjectInput,
} from '../../utils/telemetry';
import {
  BentoCard,
  bentoContainerVariants,
  TactileButton,
} from '../MotionPrimitives';

const PRIORITIES: PriorityLevel[] = ['Baixa', 'Média', 'Crítica'];

function nextPriority(current: PriorityLevel): PriorityLevel {
  const idx = PRIORITIES.indexOf(current);
  return PRIORITIES[(idx + 1) % PRIORITIES.length];
}

export function MateriasView() {
  const {
    subjects,
    activeSubjects,
    selectedSubjectId,
    setSelectedSubjectId,
    subjectKPIs,
    addSubject,
    updateSubject,
    updateSubjectPriority,
    toggleArchiveSubject,
    startQuickSubjectSession,
    setActiveTab,
    setActiveDDayId,
  } = useApp();

  const [viewFilter, setViewFilter] = useState<'active' | 'archived'>('active');
  const [modalTarget, setModalTarget] = useState<'create' | Subject | null>(
    null,
  );
  const [archiveFeedbackError, setArchiveFeedbackError] = useState<string | null>(
    null,
  );

  useEffect(() => {
    if (!archiveFeedbackError) return;
    const id = window.setTimeout(() => setArchiveFeedbackError(null), 5000);
    return () => window.clearTimeout(id);
  }, [archiveFeedbackError]);

  const archivedSubjects = useMemo(
    () => subjects.filter((s) => Boolean(s.isArchived)),
    [subjects],
  );

  const displayedSubjects =
    viewFilter === 'active' ? activeSubjects : archivedSubjects;

  // Header summary analytics derived strictly from sessions[] via subjectKPIs
  const summaryStats = useMemo(() => {
    let topFocusedName = '—';
    let topFocusedSeconds = 0;
    let bestQualityName = '—';
    let bestQualityPct = 0;

    for (const sub of activeSubjects) {
      const kpi = subjectKPIs.get(sub.id);
      if (!kpi) continue;
      if (kpi.totalGrossSeconds > topFocusedSeconds) {
        topFocusedSeconds = kpi.totalGrossSeconds;
        topFocusedName = sub.name;
      }
      if (kpi.sessionsCount > 0) {
        const qPct = Math.round(kpi.averageRealQuality * 100);
        if (qPct > bestQualityPct) {
          bestQualityPct = qPct;
          bestQualityName = sub.name;
        }
      }
    }

    return {
      activeCount: activeSubjects.length,
      archivedCount: archivedSubjects.length,
      topFocusedName,
      topFocusedLabel:
        topFocusedSeconds > 0
          ? formatHoursDecimal(topFocusedSeconds / 3600)
          : '0m',
      bestQualityName,
      bestQualityLabel: bestQualityPct > 0 ? `${bestQualityPct}%` : '—',
    };
  }, [activeSubjects, archivedSubjects.length, subjectKPIs]);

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
            Hub analítico por disciplina • Telemetria real de sessões
          </p>
          <h1 className="font-display text-2xl sm:text-[32px] font-bold text-[var(--text-primary)] mt-1 leading-tight">
            Matérias ({activeSubjects.length})
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto">
          <div
            className="bento-subcard p-1 rounded-[16px] inline-flex items-center gap-1"
            role="tablist"
            aria-label="Filtrar matérias"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewFilter === 'active'}
              onClick={() => setViewFilter('active')}
              className={`min-h-[38px] px-3 rounded-[12px] text-xs font-semibold transition-all cursor-pointer ${
                viewFilter === 'active'
                  ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-specular)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Ativas ({summaryStats.activeCount})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewFilter === 'archived'}
              onClick={() => setViewFilter('archived')}
              className={`min-h-[38px] px-3 rounded-[12px] text-xs font-semibold transition-all cursor-pointer ${
                viewFilter === 'archived'
                  ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] border border-[var(--border-specular)]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Arquivadas ({summaryStats.archivedCount})
            </button>
          </div>

          <TactileButton
            onClick={() => setModalTarget('create')}
            className="px-4 py-2.5 rounded-[16px] text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap"
            style={{
              background: 'var(--accent-gradient)',
              color: 'var(--accent-primary-contrast)',
              boxShadow: '0 8px 24px -6px var(--accent-glow)',
            }}
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>Nova Matéria</span>
          </TactileButton>
        </div>
      </header>

      {/* Analytical Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <BentoCard className="p-4 flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-medium text-[var(--text-secondary)]">
              Disciplinas Ativas
            </div>
            <div className="font-display-tabular text-2xl font-bold text-[var(--text-primary)] mt-0.5">
              {summaryStats.activeCount}
            </div>
          </div>
          <span className="bento-subcard w-10 h-10 rounded-[14px] flex items-center justify-center text-[var(--accent-primary)]">
            <Target className="w-4 h-4" />
          </span>
        </BentoCard>

        <BentoCard className="p-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-medium text-[var(--text-secondary)]">
              Maior Volume Acumulado
            </div>
            <div className="font-display text-base font-semibold text-[var(--text-primary)] truncate mt-0.5">
              {summaryStats.topFocusedName}
            </div>
            <div className="font-display-tabular text-xs font-semibold text-[var(--accent-primary)]">
              {summaryStats.topFocusedLabel}
            </div>
          </div>
          <span className="bento-subcard w-10 h-10 rounded-[14px] flex items-center justify-center text-[var(--accent-coral)] shrink-0">
            <Flame className="w-4 h-4" />
          </span>
        </BentoCard>

        <BentoCard className="p-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-medium text-[var(--text-secondary)]">
              Maior Qualidade (Q_real)
            </div>
            <div className="font-display text-base font-semibold text-[var(--text-primary)] truncate mt-0.5">
              {summaryStats.bestQualityName}
            </div>
            <div className="font-display-tabular text-xs font-semibold text-[var(--accent-lime-text)]">
              {summaryStats.bestQualityLabel}
            </div>
          </div>
          <span className="bento-subcard w-10 h-10 rounded-[14px] flex items-center justify-center text-[var(--accent-lime-text)] shrink-0">
            <Award className="w-4 h-4" />
          </span>
        </BentoCard>
      </div>

      {archiveFeedbackError && (
        <div
          role="alert"
          className="bento-subcard p-3.5 rounded-[16px] border border-[var(--accent-coral)] bg-[var(--accent-coral-soft)] text-xs font-medium text-[var(--accent-coral)]"
        >
          {archiveFeedbackError}
        </div>
      )}

      {/* Empty State when Archived or Active is Empty */}
      {displayedSubjects.length === 0 ? (
        <BentoCard className="p-8 text-center flex flex-col items-center justify-center gap-3">
          <Archive className="w-8 h-8 text-[var(--text-secondary)]" />
          <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
            {viewFilter === 'archived'
              ? 'Nenhuma matéria arquivada'
              : 'Nenhuma matéria ativa'}
          </h2>
          <p className="text-xs text-[var(--text-secondary)] max-w-md">
            {viewFilter === 'archived'
              ? 'Ao arquivar uma disciplina, ela sai do Launcher diário e da criação de novas provas, mantendo todo o histórico preservado.'
              : 'Adicione sua primeira disciplina para começar a cronometrar sessões e calibrar o ritmo bayesiano.'}
          </p>
          {viewFilter === 'active' && (
            <TactileButton
              onClick={() => setModalTarget('create')}
              className="mt-2 px-4 rounded-[14px] text-xs font-semibold inline-flex items-center gap-1.5"
              style={{
                background: 'var(--accent-gradient)',
                color: 'var(--accent-primary-contrast)',
              }}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Cadastrar Primeira Matéria</span>
            </TactileButton>
          )}
        </BentoCard>
      ) : (
        /* Subjects Bento Grid */
        <div
          data-testid="materias-grid"
          className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5"
        >
          {displayedSubjects.map((subject) => {
            const isSelected =
              !subject.isArchived && subject.id === selectedSubjectId;
            const kpi = subjectKPIs.get(subject.id);
            const totalGrossHours = (kpi?.totalGrossSeconds ?? 0) / 3600;
            const totalEffectiveHours = (kpi?.totalEffectiveSeconds ?? 0) / 3600;
            const avgQualityPct =
              kpi && kpi.sessionsCount > 0
                ? `${Math.round(kpi.averageRealQuality * 100)}%`
                : '—';
            const paceDisplay = kpi
              ? `${kpi.paceFactor.toFixed(2)}x`
              : '1.00x';
            const paceLabel = kpi?.paceLabel ?? 'Normal';
            const avgBlockDisplay =
              kpi && kpi.sessionsCount > 0 ? `${kpi.averageBlockMinutes}m` : '0m';

            const weeklyGoal = subject.weeklyGoalMinutes ?? 240;
            const weeklyMinutes = kpi?.weeklyGrossMinutes ?? subject.weeklyMinutes;
            const weeklyPct = Math.min(
              100,
              Math.round((weeklyMinutes / Math.max(1, weeklyGoal)) * 100),
            );

            return (
              <BentoCard
                key={subject.id}
                interactive
                variant={isSelected ? 'glow' : 'default'}
                data-testid={`subject-card-${subject.id}`}
                className="relative overflow-hidden flex flex-col justify-between"
              >
                {/* Top-right semantic subject aura */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-12 -right-12 w-36 h-36 rounded-full opacity-55"
                  style={{
                    background: `radial-gradient(circle, ${subject.color}33 0%, transparent 72%)`,
                  }}
                />

                <div className="relative z-10">
                  {/* Top Row: Identity + Priority + Edit */}
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-3.5 h-3.5 rounded-full shrink-0"
                        style={{
                          backgroundColor: subject.color,
                          boxShadow: `0 0 10px ${subject.color}aa`,
                        }}
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <span className="font-display-tabular text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-secondary)]">
                          {subject.shortCode}
                        </span>
                        <h2 className="font-display text-lg font-semibold text-[var(--text-primary)] truncate">
                          {subject.name}
                        </h2>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {!subject.isArchived && (
                        <button
                          type="button"
                          onClick={() =>
                            updateSubjectPriority(
                              subject.id,
                              nextPriority(subject.priority),
                            )
                          }
                          aria-label={`Alterar prioridade de ${subject.name}, atual ${subject.priority}`}
                          className="bento-subcard min-h-[40px] px-2.5 rounded-[12px] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer hover:border-[var(--border-specular)] transition-colors"
                          style={{
                            color:
                              subject.priority === 'Crítica'
                                ? 'var(--accent-coral)'
                                : subject.priority === 'Média'
                                  ? 'var(--accent-blue)'
                                  : 'var(--text-secondary)',
                          }}
                        >
                          <span>{subject.priority}</span>
                          <ArrowUpDown className="w-3 h-3 opacity-75" />
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => setModalTarget(subject)}
                        aria-label={`Editar ${subject.name}`}
                        className="bento-subcard w-10 h-10 rounded-[12px] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Weekly Goal Progress Bar */}
                  <div className="mt-4">
                    <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)] mb-1.5 font-display-tabular">
                      <span>Meta semanal</span>
                      <span>
                        <strong className="text-[var(--text-primary)]">
                          {formatHoursCompact(weeklyMinutes)}
                        </strong>{' '}
                        / {formatHoursCompact(weeklyGoal)} ({weeklyPct}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-[var(--bg-canvas)] border border-[var(--border-subtle)] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${Math.max(4, weeklyPct)}%`,
                          background: `linear-gradient(90deg, ${subject.color}cc 0%, ${subject.color} 100%)`,
                        }}
                      />
                    </div>
                  </div>

                  {/* 4 Real Telemetry KPIs derived from sessions[] */}
                  <div className="mt-4 grid grid-cols-2 gap-2.5 py-3 border-y border-[var(--border-subtle)]">
                    <div className="bento-subcard p-2.5 rounded-[14px]">
                      <div className="text-[10px] text-[var(--text-secondary)]">
                        Tempo Acumulado
                      </div>
                      <div className="font-display-tabular text-sm font-bold text-[var(--text-primary)] mt-0.5">
                        {formatHoursDecimal(totalGrossHours)}
                      </div>
                      <div className="font-display-tabular text-[10px] text-[var(--accent-lime-text)]">
                        Efetivo: {formatHoursDecimal(totalEffectiveHours)}
                      </div>
                    </div>

                    <div className="bento-subcard p-2.5 rounded-[14px]">
                      <div className="text-[10px] text-[var(--text-secondary)]">
                        Qualidade Média (Q_real)
                      </div>
                      <div className="font-display-tabular text-sm font-bold text-[var(--accent-lime-text)] mt-0.5">
                        {avgQualityPct}
                      </div>
                      <div className="font-display-tabular text-[10px] text-[var(--text-secondary)]">
                        {kpi?.sessionsCount ?? 0} sessões totais
                      </div>
                    </div>

                    <div className="bento-subcard p-2.5 rounded-[14px]">
                      <div className="text-[10px] text-[var(--text-secondary)]">
                        Ritmo Calibrado (β_i)
                      </div>
                      <div className="font-display-tabular text-sm font-bold text-[var(--text-primary)] mt-0.5">
                        {paceDisplay}{' '}
                        <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                          · {paceLabel}
                        </span>
                      </div>
                    </div>

                    <div className="bento-subcard p-2.5 rounded-[14px]">
                      <div className="text-[10px] text-[var(--text-secondary)]">
                        Duração Média / Bloco
                      </div>
                      <div className="font-display-tabular text-sm font-bold text-[var(--text-primary)] mt-0.5 inline-flex items-center gap-1">
                        <Clock className="w-3 h-3 text-[var(--accent-primary)]" />
                        <span>{avgBlockDisplay}</span>
                      </div>
                    </div>
                  </div>

                  {/* Linked Active Dia D Chips */}
                  {kpi && kpi.activeDDayProjects.length > 0 && (
                    <div className="mt-3 flex flex-wrap items-center gap-1.5">
                      {kpi.activeDDayProjects.map((exam) => (
                        <button
                          key={exam.id}
                          type="button"
                          onClick={() => {
                            setActiveDDayId(exam.id);
                            setActiveTab('dia-d');
                          }}
                          className="px-2.5 py-1 rounded-full text-[11px] font-medium border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--accent-primary)] transition-colors cursor-pointer truncate max-w-[200px]"
                        >
                          Dia D: {exam.title}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Card Footer Actions */}
                <div className="relative z-10 mt-4 flex items-center justify-between gap-2">
                  {subject.isArchived ? (
                    <TactileButton
                      onClick={() => {
                        const res = toggleArchiveSubject(subject.id);
                        if (!res.ok && res.error) {
                          setArchiveFeedbackError(res.error);
                        } else {
                          setArchiveFeedbackError(null);
                        }
                      }}
                      className="bento-subcard w-full px-4 rounded-[14px] text-xs font-semibold text-[var(--text-primary)] inline-flex items-center justify-center gap-2 hover:border-[var(--accent-primary)]"
                    >
                      <ArchiveRestore className="w-3.5 h-3.5 text-[var(--accent-lime-text)]" />
                      <span>Restaurar Matéria</span>
                    </TactileButton>
                  ) : (
                    <>
                      <TactileButton
                        onClick={() => startQuickSubjectSession(subject.id)}
                        aria-label={`Estudar ${subject.name} agora`}
                        className="flex-1 px-3.5 rounded-[14px] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                        style={{
                          background: 'var(--accent-gradient)',
                          color: 'var(--accent-primary-contrast)',
                          boxShadow: '0 6px 18px -6px var(--accent-glow)',
                        }}
                      >
                        <Play className="w-3.5 h-3.5 fill-current shrink-0" />
                        <span>Estudar Agora</span>
                      </TactileButton>

                      <TactileButton
                        onClick={() => setSelectedSubjectId(subject.id)}
                        aria-label={
                          isSelected
                            ? `${subject.name} já está em foco`
                            : `Selecionar ${subject.name} no Launcher`
                        }
                        className={`px-3 rounded-[14px] border text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-all shrink-0 ${
                          isSelected
                            ? 'border-[var(--accent-lime-text)] bg-[var(--accent-lime-soft)] text-[var(--accent-lime-text)]'
                            : 'bento-subcard text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-specular)]'
                        }`}
                      >
                        {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
                        <span>{isSelected ? 'Em foco' : 'Launcher'}</span>
                      </TactileButton>
                    </>
                  )}
                </div>
              </BentoCard>
            );
          })}
        </div>
      )}

      {/* Modal: Create / Edit / Archive Subject */}
      <SubjectFormModal
        target={modalTarget}
        existingSubjects={subjects}
        onClose={() => setModalTarget(null)}
        onCreate={(payload) => {
          addSubject(payload);
          setViewFilter('active');
          setModalTarget(null);
        }}
        onUpdate={(subjectId, partial) => {
          updateSubject(subjectId, partial);
          setModalTarget(null);
        }}
        onToggleArchive={(subjectId) => {
          const res = toggleArchiveSubject(subjectId);
          if (res.ok) {
            setArchiveFeedbackError(null);
            setModalTarget(null);
          }
          return res;
        }}
      />
    </motion.div>
  );
}

function SubjectFormModal({
  target,
  existingSubjects,
  onClose,
  onCreate,
  onUpdate,
  onToggleArchive,
}: {
  target: 'create' | Subject | null;
  existingSubjects: Subject[];
  onClose: () => void;
  onCreate: (payload: {
    name: string;
    color: string;
    priority: PriorityLevel;
    weeklyGoalMinutes: number;
  }) => void;
  onUpdate: (
    subjectId: string,
    partial: {
      name: string;
      color: string;
      priority: PriorityLevel;
      weeklyGoalMinutes: number;
    },
  ) => void;
  onToggleArchive: (subjectId: string) => { ok: boolean; error?: string };
}) {
  const isOpen = target !== null;
  const editingSubject = target && target !== 'create' ? target : null;

  const [name, setName] = useState('');
  const [color, setColor] = useState(SUBJECT_COLOR_PALETTE[0].hex);
  const [priority, setPriority] = useState<PriorityLevel>('Média');
  const [weeklyGoalHours, setWeeklyGoalHours] = useState<number>(4);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!target) return;
    setError(null);
    if (target === 'create') {
      setName('');
      setColor(SUBJECT_COLOR_PALETTE[0].hex);
      setPriority('Média');
      setWeeklyGoalHours(4);
    } else {
      setName(target.name);
      setColor(target.color);
      setPriority(target.priority);
      setWeeklyGoalHours(
        Math.max(1, Math.round((target.weeklyGoalMinutes ?? 240) / 60)),
      );
    }
  }, [target]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const otherSubjects = editingSubject
      ? existingSubjects.filter((s) => s.id !== editingSubject.id)
      : existingSubjects;
    const check = validateNewSubjectInput(name, otherSubjects);
    if (!check.valid) {
      setError(check.error ?? 'Nome inválido.');
      return;
    }

    const goalMins = Math.min(60, Math.max(1, Math.round(weeklyGoalHours || 4))) * 60;
    setError(null);

    if (editingSubject) {
      onUpdate(editingSubject.id, {
        name: check.trimmedName,
        color,
        priority,
        weeklyGoalMinutes: goalMins,
      });
    } else {
      onCreate({
        name: check.trimmedName,
        color,
        priority,
        weeklyGoalMinutes: goalMins,
      });
    }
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
          aria-labelledby="subject-modal-title"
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
            className="bento-card relative z-10 w-full sm:max-w-md rounded-t-[28px] sm:rounded-[28px] p-5 sm:p-6 max-h-[90vh] overflow-y-auto safe-pb"
          >
            <div className="flex items-center justify-between pb-4 border-b border-[var(--border-subtle)]">
              <div>
                <h2
                  id="subject-modal-title"
                  className="font-display text-lg font-semibold text-[var(--text-primary)]"
                >
                  {editingSubject ? 'Editar Matéria' : 'Adicionar Matéria'}
                </h2>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Sincronizada com Launcher, Dia D e Radar
                </p>
              </div>
              <TactileButton
                onClick={onClose}
                aria-label="Fechar modal de matéria"
                className="bento-subcard min-w-[44px] min-h-[44px] rounded-[14px] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <X className="w-5 h-5" />
              </TactileButton>
            </div>

            <div className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="subject-name-input"
                  className="block text-sm font-medium text-[var(--text-primary)] mb-1.5"
                >
                  Nome da Disciplina
                </label>
                <input
                  id="subject-name-input"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex.: Neuroanatomia Funcional"
                  className="w-full min-h-[46px] px-3.5 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-base text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]"
                />
              </div>

              <div>
                <span className="block text-sm font-medium text-[var(--text-primary)] mb-2">
                  Cor Identificadora
                </span>
                <div className="flex flex-wrap gap-2.5">
                  {SUBJECT_COLOR_PALETTE.map((swatch) => {
                    const selected = color === swatch.hex;
                    return (
                      <button
                        key={swatch.hex}
                        type="button"
                        onClick={() => setColor(swatch.hex)}
                        aria-label={`Cor ${swatch.name}`}
                        aria-pressed={selected}
                        className={`bento-subcard w-[44px] h-[44px] rounded-[14px] flex items-center justify-center cursor-pointer transition-transform ${
                          selected
                            ? 'border-[var(--accent-primary)] scale-105'
                            : ''
                        }`}
                      >
                        <span
                          className="w-5 h-5 rounded-full"
                          style={{
                            backgroundColor: swatch.hex,
                            boxShadow: selected
                              ? `0 0 10px ${swatch.hex}`
                              : undefined,
                          }}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <span className="block text-sm font-medium text-[var(--text-primary)] mb-2">
                  Nível de Prioridade Padrão
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {PRIORITIES.map((lvl) => {
                    const active = priority === lvl;
                    return (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setPriority(lvl)}
                        aria-pressed={active}
                        className={`min-h-[44px] rounded-[14px] border text-sm font-medium cursor-pointer transition-all ${
                          active
                            ? 'bento-subcard border-[var(--accent-primary)] text-[var(--text-primary)]'
                            : 'bg-transparent border-[var(--border-subtle)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {lvl}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label
                  htmlFor="subject-weekly-goal"
                  className="block text-sm font-medium text-[var(--text-primary)] mb-1.5"
                >
                  Meta Semanal (horas)
                </label>
                <input
                  id="subject-weekly-goal"
                  type="number"
                  min={1}
                  max={60}
                  value={weeklyGoalHours}
                  onChange={(e) => setWeeklyGoalHours(Number(e.target.value))}
                  className="w-full min-h-[46px] px-3.5 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-base font-display-tabular text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]"
                />
              </div>

              {editingSubject && (
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      const res = onToggleArchive(editingSubject.id);
                      if (!res.ok && res.error) {
                        setError(res.error);
                      }
                    }}
                    className="bento-subcard w-full min-h-[44px] px-4 rounded-[14px] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {editingSubject.isArchived ? (
                      <>
                        <ArchiveRestore className="w-4 h-4 text-[var(--accent-lime-text)]" />
                        <span>Restaurar Matéria para o Cockpit</span>
                      </>
                    ) : (
                      <>
                        <Archive className="w-4 h-4 text-[var(--accent-coral)]" />
                        <span>Arquivar Matéria (preserva histórico)</span>
                      </>
                    )}
                  </button>
                </div>
              )}

              {error && (
                <p
                  role="alert"
                  className="text-xs font-medium text-[var(--accent-coral)]"
                >
                  {error}
                </p>
              )}
            </div>

            <div className="mt-6 pt-4 border-t border-[var(--border-subtle)] flex items-center justify-end gap-3">
              <TactileButton
                onClick={onClose}
                className="px-4 rounded-[14px] border border-[var(--border-subtle)] text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                Cancelar
              </TactileButton>
              <TactileButton
                type="submit"
                className="px-5 rounded-[14px] text-sm font-semibold"
                style={{
                  background: 'var(--accent-gradient)',
                  color: 'var(--accent-primary-contrast)',
                }}
              >
                {editingSubject ? 'Salvar Alterações' : 'Adicionar Matéria'}
              </TactileButton>
            </div>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
