import { AnimatePresence, motion } from 'motion/react';
import { Calendar, Check, Plus, Target, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useApp } from '../../context/AppContext';
import {
  addDaysToIso,
  computeDonutSegments,
  formatBrazilianShortDate,
  formatCountdownTag,
  getDaysRemaining,
  sortAllocationsByPriority,
  toLocalIsoDate,
  validateNewExamInput,
} from '../../utils/telemetry';
import {
  BentoCard,
  bentoContainerVariants,
  TactileButton,
} from '../MotionPrimitives';

export function DiaDView() {
  const {
    examProjects,
    activeExamId,
    setActiveExamId,
    activeExam,
    addExamProject,
    subjects,
    selectedSubjectId,
    setSelectedSubjectId,
    setActiveTab,
  } = useApp();

  const [isNewModalOpen, setIsNewModalOpen] = useState(false);
  const [focusedSegmentId, setFocusedSegmentId] = useState<string | null>(null);

  const todayIso = toLocalIsoDate(new Date());
  const daysRemaining = getDaysRemaining(activeExam.targetDate, todayIso);
  const countdownTag = formatCountdownTag(daysRemaining);

  const sortedAllocations = sortAllocationsByPriority(
    activeExam.allocations,
    subjects,
  );

  // Donut Geometry
  const donutRadius = 68;
  const donutCircumference = 2 * Math.PI * donutRadius;
  const segments = computeDonutSegments(
    sortedAllocations,
    subjects,
    donutCircumference,
    20,
  );

  const totalCompleted = activeExam.allocations.reduce(
    (s, a) => s + a.completedHours,
    0,
  );
  const totalTarget = activeExam.allocations.reduce(
    (s, a) => s + a.targetHours,
    0,
  );
  const overallProgress =
    totalTarget > 0 ? Math.round((totalCompleted / totalTarget) * 100) : 0;

  const activeSegment =
    segments.find((s) => s.subjectId === focusedSegmentId) ?? segments[0];

  return (
    <motion.div
      variants={bentoContainerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-6"
    >
      {/* Header with + Novo Dia D */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[var(--text-secondary)]">
            Planejamento regressivo de prova
          </p>
          <h1 className="font-display text-2xl sm:text-[32px] font-bold text-[var(--text-primary)] mt-1 leading-tight">
            Dia D · Projetos
          </h1>
        </div>

        <TactileButton
          onClick={() => setIsNewModalOpen(true)}
          className="px-4 py-2.5 rounded-[16px] text-sm font-semibold inline-flex items-center justify-center gap-2 self-start sm:self-auto whitespace-nowrap"
          style={{
            background: 'var(--accent-gradient)',
            color: 'var(--accent-primary-contrast)',
            boxShadow: '0 8px 24px -6px var(--accent-glow)',
          }}
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span>Novo Dia D</span>
        </TactileButton>
      </header>

      {/* Project Switcher Strip */}
      <div
        className="flex flex-wrap items-center gap-2"
        role="tablist"
        aria-label="Selecionar projeto Dia D"
      >
        {examProjects.map((exam) => {
          const isCurrent = exam.id === activeExamId;
          const dLeft = getDaysRemaining(exam.targetDate, todayIso);
          return (
            <motion.button
              key={exam.id}
              type="button"
              role="tab"
              aria-selected={isCurrent}
              whileTap={{ scale: 0.975 }}
              onClick={() => {
                setActiveExamId(exam.id);
                setFocusedSegmentId(null);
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
                {formatCountdownTag(dLeft)}
              </span>
              <span>{exam.title}</span>
            </motion.button>
          );
        })}
      </div>

      {/* 12-Column Bento Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
        {/* Countdown Card */}
        <BentoCard
          variant="glow"
          className="lg:col-span-4 relative overflow-hidden flex flex-col justify-between"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-12 -right-12 w-44 h-44 rounded-full opacity-75"
            style={{
              background:
                'radial-gradient(circle, var(--accent-glow) 0%, transparent 70%)',
            }}
          />

          <div className="relative z-10">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                Contagem Regressiva
              </span>
              <Calendar className="w-4 h-4 text-[var(--accent-primary)]" />
            </div>

            <div className="mt-4 flex items-baseline gap-3">
              <span className="font-display-tabular text-5xl sm:text-[56px] font-bold leading-none text-accent-gradient">
                {countdownTag}
              </span>
              <span className="text-sm text-[var(--text-secondary)]">
                {formatBrazilianShortDate(activeExam.targetDate)}
              </span>
            </div>

            <h2 className="font-display mt-5 text-lg font-semibold text-[var(--text-primary)]">
              {activeExam.title}
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
              {activeExam.subtitle}
            </p>
          </div>

          <div className="relative z-10 mt-6 pt-4 border-t border-[var(--border-subtle)] grid grid-cols-2 gap-4">
            <div>
              <div className="text-xs text-[var(--text-secondary)]">
                Progresso do ciclo
              </div>
              <div className="font-display-tabular text-2xl font-bold text-[var(--text-primary)] mt-0.5">
                {overallProgress}%
              </div>
            </div>
            <div>
              <div className="text-xs text-[var(--text-secondary)]">
                Carga concluída
              </div>
              <div className="font-display-tabular text-2xl font-bold text-[var(--text-primary)] mt-0.5">
                {totalCompleted.toFixed(0)}h / {totalTarget}h
              </div>
            </div>
          </div>
        </BentoCard>

        {/* Dimensional Donut Chart Container */}
        <BentoCard className="lg:col-span-8 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                Distribuição por Disciplina
              </h2>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Peso proporcional das matérias no edital da prova
              </p>
            </div>
            <Target className="w-4 h-4 text-[var(--text-secondary)] shrink-0" />
          </div>

          <div className="mt-5 flex flex-col sm:flex-row items-center gap-6 sm:gap-8">
            {/* SVG Donut Chart */}
            <div className="relative w-[184px] h-[184px] shrink-0 flex items-center justify-center">
              <svg
                width="184"
                height="184"
                viewBox="0 0 176 176"
                className="-rotate-90 overflow-visible"
                aria-label="Gráfico em rosca de distribuição por disciplina"
              >
                <circle
                  cx="88"
                  cy="88"
                  r={donutRadius}
                  fill="none"
                  stroke="var(--ring-track)"
                  strokeWidth="16"
                />
                {segments.map((seg) => {
                  const isActiveSegment = focusedSegmentId === seg.subjectId;
                  const isHighlighted = !focusedSegmentId || isActiveSegment;
                  return (
                    <motion.circle
                      key={seg.subjectId}
                      cx="88"
                      cy="88"
                      r={donutRadius}
                      fill="none"
                      stroke={seg.color}
                      strokeWidth={isActiveSegment ? 20 : 16}
                      strokeLinecap="round"
                      strokeDasharray={`${seg.dashLength} ${donutCircumference}`}
                      strokeDashoffset={seg.dashOffset}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: isHighlighted ? 1 : 0.25 }}
                      transition={{ duration: 0.22 }}
                      onMouseEnter={() => setFocusedSegmentId(seg.subjectId)}
                      onClick={() => setFocusedSegmentId(seg.subjectId)}
                      className="cursor-pointer"
                      style={{
                        filter: isActiveSegment
                          ? `drop-shadow(0 0 8px ${seg.color}99)`
                          : 'none',
                      }}
                    />
                  );
                })}
              </svg>

              {activeSegment && (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4 pointer-events-none">
                  <span className="font-display-tabular text-[28px] font-bold text-[var(--text-primary)] leading-none">
                    {activeSegment.weightPercent}%
                  </span>
                  <span className="text-[11px] font-medium text-[var(--text-secondary)] truncate max-w-[104px] mt-1.5">
                    {activeSegment.name}
                  </span>
                </div>
              )}
            </div>

            {/* Interactive Legend */}
            <div className="flex-1 w-full space-y-1.5">
              {segments.map((seg) => {
                const isFocused = focusedSegmentId === seg.subjectId;
                return (
                  <button
                    key={seg.subjectId}
                    type="button"
                    onMouseEnter={() => setFocusedSegmentId(seg.subjectId)}
                    onMouseLeave={() => setFocusedSegmentId(null)}
                    onClick={() =>
                      setFocusedSegmentId((prev) =>
                        prev === seg.subjectId ? null : seg.subjectId,
                      )
                    }
                    className={`w-full min-h-[44px] py-2 px-3 flex items-center justify-between gap-3 text-left transition-all cursor-pointer rounded-[14px] border ${
                      isFocused
                        ? 'bento-subcard border-[var(--border-specular)]'
                        : 'border-transparent hover:bg-[var(--bg-elevated)]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{
                          backgroundColor: seg.color,
                          boxShadow: isFocused
                            ? `0 0 8px ${seg.color}`
                            : undefined,
                        }}
                        aria-hidden="true"
                      />
                      <span className="text-sm font-medium text-[var(--text-primary)] truncate">
                        {seg.name}
                      </span>
                    </div>
                    <span className="font-display-tabular text-sm font-bold text-[var(--text-primary)] shrink-0">
                      {seg.weightPercent}%
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </BentoCard>

        {/* Priority Subject Stack (Modern Folder Cards) */}
        <BentoCard className="lg:col-span-12">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-[var(--border-subtle)]">
            <div>
              <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                Pilha de Prioridade da Prova
              </h2>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Ordenada automaticamente por criticidade e peso · toque para
                enviar ao Launcher
              </p>
            </div>
          </div>

          <div className="mt-4 space-y-3">
            {sortedAllocations.map((alloc, index) => {
              const subject = subjects.find((s) => s.id === alloc.subjectId);
              if (!subject) return null;
              const pct = Math.min(
                100,
                Math.round(
                  (alloc.completedHours / Math.max(1, alloc.targetHours)) * 100,
                ),
              );
              const isSelected = subject.id === selectedSubjectId;

              const urgencyBarGradient =
                subject.priority === 'Crítica'
                  ? 'linear-gradient(180deg, var(--accent-coral) 0%, var(--accent-coral-end) 100%)'
                  : subject.priority === 'Média'
                    ? 'linear-gradient(180deg, var(--accent-violet) 0%, var(--accent-blue) 100%)'
                    : 'linear-gradient(180deg, var(--text-secondary) 0%, var(--border-specular) 100%)';

              const priorityBg =
                subject.priority === 'Crítica'
                  ? 'var(--accent-coral-soft)'
                  : subject.priority === 'Média'
                    ? 'var(--accent-blue-soft)'
                    : 'var(--bg-surface)';

              const priorityColor =
                subject.priority === 'Crítica'
                  ? 'var(--accent-coral)'
                  : subject.priority === 'Média'
                    ? 'var(--accent-blue)'
                    : 'var(--text-secondary)';

              return (
                <motion.button
                  key={subject.id}
                  type="button"
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.985 }}
                  onClick={() => {
                    setSelectedSubjectId(subject.id);
                    setActiveTab('hoje');
                  }}
                  className={`bento-subcard w-full min-h-[64px] p-4 rounded-[20px] text-left flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] ${
                    isSelected
                      ? 'bento-card-glow border-[var(--accent-primary)]'
                      : 'hover:border-[var(--border-specular)]'
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    {/* Subtle internal gradient urgency bar */}
                    <span
                      aria-hidden="true"
                      className="w-1 self-stretch min-h-[34px] rounded-full shrink-0"
                      style={{ background: urgencyBarGradient }}
                    />
                    <span className="font-display-tabular text-xs font-bold text-[var(--text-secondary)] w-5 shrink-0">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{
                        backgroundColor: subject.color,
                        boxShadow: `0 0 8px ${subject.color}88`,
                      }}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <div className="font-display text-sm sm:text-base font-semibold text-[var(--text-primary)] truncate">
                        {subject.name}
                      </div>
                      <div className="text-xs text-[var(--text-secondary)] flex flex-wrap items-center gap-2 mt-1">
                        <span
                          className="px-2 py-0.5 rounded-md text-[11px] font-semibold"
                          style={{
                            backgroundColor: priorityBg,
                            color: priorityColor,
                          }}
                        >
                          {subject.priority}
                        </span>
                        <span className="font-display-tabular">
                          Peso {alloc.weightPercent}%
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 sm:min-w-[260px] pl-4 sm:pl-0">
                    <div className="flex-1 h-2.5 rounded-full bg-[var(--bg-canvas)] overflow-hidden border border-[var(--border-subtle)]">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${pct}%`,
                          background: `linear-gradient(90deg, ${subject.color}cc 0%, ${subject.color} 100%)`,
                        }}
                      />
                    </div>
                    <span className="font-display-tabular text-xs font-semibold text-[var(--text-primary)] whitespace-nowrap min-w-[68px] text-right">
                      {alloc.completedHours}h / {alloc.targetHours}h
                    </span>
                  </div>
                </motion.button>
              );
            })}
          </div>
        </BentoCard>
      </div>

      {/* Modal: + Novo Dia D */}
      <NewExamModal
        isOpen={isNewModalOpen}
        onClose={() => setIsNewModalOpen(false)}
        subjects={subjects}
        todayIso={todayIso}
        onCreate={(payload) => {
          addExamProject(payload);
          setIsNewModalOpen(false);
        }}
      />
    </motion.div>
  );
}

function NewExamModal({
  isOpen,
  onClose,
  subjects,
  todayIso,
  onCreate,
}: {
  isOpen: boolean;
  onClose: () => void;
  subjects: ReturnType<typeof useApp>['subjects'];
  todayIso: string;
  onCreate: (payload: {
    title: string;
    subtitle: string;
    targetDate: string;
    subjectIds: string[];
  }) => void;
}) {
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [targetDate, setTargetDate] = useState(addDaysToIso(todayIso, 14));
  const [chosenSubjectIds, setChosenSubjectIds] = useState<string[]>(() =>
    subjects.slice(0, 3).map((s) => s.id),
  );
  const [error, setError] = useState<string | null>(null);

  const toggleSubject = (id: string) => {
    setChosenSubjectIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const check = validateNewExamInput(title, targetDate, todayIso);
    if (!check.valid) {
      setError(check.error ?? 'Verifique os campos preenchidos.');
      return;
    }
    if (chosenSubjectIds.length === 0) {
      setError('Selecione ao menos uma matéria para o Dia D.');
      return;
    }
    setError(null);
    onCreate({
      title: check.trimmedTitle,
      subtitle,
      targetDate,
      subjectIds: chosenSubjectIds,
    });
    setTitle('');
    setSubtitle('');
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
          aria-labelledby="new-exam-title"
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
            className="bento-card relative z-10 w-full sm:max-w-lg rounded-t-[28px] sm:rounded-[28px] p-5 sm:p-6 max-h-[90vh] overflow-y-auto safe-pb"
          >
            <div className="flex items-center justify-between pb-4 border-b border-[var(--border-subtle)]">
              <div>
                <h2
                  id="new-exam-title"
                  className="font-display text-lg font-semibold text-[var(--text-primary)]"
                >
                  Novo Projeto Dia D
                </h2>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Configure a data da prova e as disciplinas do ciclo
                </p>
              </div>
              <TactileButton
                onClick={onClose}
                aria-label="Fechar modal de novo Dia D"
                className="bento-subcard min-w-[44px] min-h-[44px] rounded-[14px] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <X className="w-5 h-5" />
              </TactileButton>
            </div>

            <div className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="exam-title-input"
                  className="block text-sm font-medium text-[var(--text-primary)] mb-1.5"
                >
                  Nome da Prova ou Simulado
                </label>
                <input
                  id="exam-title-input"
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ex.: Simulado Nacional SUS-SP"
                  className="w-full min-h-[46px] px-3.5 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="exam-date-input"
                    className="block text-sm font-medium text-[var(--text-primary)] mb-1.5"
                  >
                    Data do Dia D
                  </label>
                  <input
                    id="exam-date-input"
                    type="date"
                    min={todayIso}
                    value={targetDate}
                    onChange={(e) => setTargetDate(e.target.value)}
                    className="w-full min-h-[46px] px-3.5 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] font-display-tabular focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="exam-sub-input"
                    className="block text-sm font-medium text-[var(--text-primary)] mb-1.5"
                  >
                    Objetivo curto (opcional)
                  </label>
                  <input
                    id="exam-sub-input"
                    type="text"
                    value={subtitle}
                    onChange={(e) => setSubtitle(e.target.value)}
                    placeholder="Ex.: Revisão de alta carga"
                    className="w-full min-h-[46px] px-3.5 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]"
                  />
                </div>
              </div>

              <div>
                <span className="block text-sm font-medium text-[var(--text-primary)] mb-2">
                  Disciplinas incluídas
                </span>
                <div className="flex flex-wrap gap-2">
                  {subjects.map((sub) => {
                    const selected = chosenSubjectIds.includes(sub.id);
                    return (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => toggleSubject(sub.id)}
                        aria-pressed={selected}
                        className={`min-h-[44px] px-3.5 rounded-[14px] border text-sm font-medium flex items-center gap-2 cursor-pointer transition-all ${
                          selected
                            ? 'bento-subcard border-[var(--accent-primary)] text-[var(--text-primary)]'
                            : 'bg-transparent border-[var(--border-subtle)] text-[var(--text-secondary)]'
                        }`}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: sub.color }}
                        />
                        <span>{sub.name}</span>
                        {selected && (
                          <Check className="w-3.5 h-3.5 text-[var(--accent-lime-text)]" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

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
                Criar Dia D
              </TactileButton>
            </div>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
