import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowUpRight,
  Check,
  Clock,
  Flame,
  Play,
  Timer,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import type { FocusLaunchMode } from '../../types/kronos';
import {
  calculateFocusProgress,
  formatBrazilianShortDate,
  formatCountdownTag,
  formatHoursCompact,
  formatMinutesToClock,
  getDaysRemaining,
  getGreetingByHour,
  getMomentumLabel,
  sortAllocationsByPriority,
  toLocalIsoDate,
} from '../../utils/telemetry';
import {
  BentoCard,
  bentoContainerVariants,
  TactileButton,
} from '../MotionPrimitives';
import { BrandLogo } from '../BrandLogo';
import { OrbMascot } from '../OrbMascot';

const LAUNCH_MODES: {
  id: FocusLaunchMode;
  label: string;
  sublabel: string;
  icon: typeof Play;
}[] = [
  {
    id: 'stopwatch',
    label: 'Cronômetro Livre',
    sublabel: 'Contagem progressiva sem teto',
    icon: Play,
  },
  {
    id: 'timer30',
    label: 'Timer 30 min',
    sublabel: 'Ciclo ágil de revisão ativa',
    icon: Timer,
  },
  {
    id: 'block50',
    label: 'Bloco 50 min',
    sublabel: 'Imersão contínua de Deep Work',
    icon: Clock,
  },
];

export function HojeView() {
  const {
    subjects,
    selectedSubjectId,
    setSelectedSubjectId,
    selectedSubject,
    activeExam,
    setActiveTab,
    todayStudiedMinutes,
    isGoalReached,
    isGoalSimulationActive,
    toggleGoalSimulation,
    settings,
    streakDays,
    weeklyPulse,
    focusPreview,
    launchFocusPreview,
    clearFocusPreview,
  } = useApp();

  const [hoveredDayIndex, setHoveredDayIndex] = useState<number | null>(null);

  const now = new Date();
  const greeting = getGreetingByHour(now.getHours());
  const todayIso = toLocalIsoDate(now);
  const formattedToday = useMemo(() => {
    const raw = new Intl.DateTimeFormat('pt-BR', {
      weekday: 'long',
      day: '2-digit',
      month: 'long',
    }).format(now);
    return raw.charAt(0).toUpperCase() + raw.slice(1);
  }, []);

  const progress = calculateFocusProgress(
    todayStudiedMinutes,
    settings.dailyGoalMinutes,
  );
  const momentum = getMomentumLabel(
    todayStudiedMinutes,
    settings.dailyGoalMinutes,
    streakDays,
  );

  // Active Dia D calculations
  const daysRemaining = getDaysRemaining(activeExam.targetDate, todayIso);
  const countdownTag = formatCountdownTag(daysRemaining);
  const sortedExamAllocations = sortAllocationsByPriority(
    activeExam.allocations,
    subjects,
  );
  const topPrioritySubject =
    subjects.find((s) => s.id === sortedExamAllocations[0]?.subjectId) ??
    subjects[0];

  // SVG Ring Math
  const ringRadius = 66;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - progress.clampedRatio);

  const inspectedDay =
    hoveredDayIndex !== null
      ? weeklyPulse[hoveredDayIndex]
      : weeklyPulse.find((d) => d.isToday) ?? weeklyPulse[4];

  const weeklyTotalMinutes = weeklyPulse.reduce(
    (sum, d) => sum + d.minutesStudied,
    0,
  );

  return (
    <motion.div
      variants={bentoContainerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-6"
    >
      {/* Persistent Contextual Header + Desktop ORB Mascot Slot */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[var(--text-secondary)]">
            {formattedToday}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)] mt-1 text-balance">
            {greeting}, hora de calibrar o foco
          </h1>
        </div>

        <div className="hidden lg:flex">
          <OrbMascot />
        </div>
      </header>

      {/* 12-Column Bento Grid */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 sm:gap-5">
        {/* Card 1: Anel de Foco Diário */}
        <BentoCard className="md:col-span-7 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Anel de Foco Diário
              </h2>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Meta configurada ·{' '}
                <span className="font-mono-tabular">
                  {formatMinutesToClock(settings.dailyGoalMinutes)}
                </span>{' '}
                por dia
              </p>
            </div>

            <div className="text-right">
              <span
                className="text-xs font-semibold"
                style={{
                  color:
                    momentum.tone === 'lime'
                      ? 'var(--accent-lime-text)'
                      : momentum.tone === 'blue'
                        ? 'var(--accent-blue)'
                        : 'var(--accent-coral)',
                }}
              >
                {momentum.label}
              </span>
              <div className="flex items-center justify-end gap-1 text-xs text-[var(--text-secondary)] mt-0.5">
                <Flame className="w-3.5 h-3.5 text-[var(--accent-coral)]" />
                <span className="tabular-nums">{streakDays}d sequência</span>
              </div>
            </div>
          </div>

          <div className="my-5 flex flex-col sm:flex-row items-center gap-6">
            {/* SVG Circular Ring */}
            <div className="relative w-[164px] h-[164px] shrink-0 flex items-center justify-center">
              <svg
                width="164"
                height="164"
                viewBox="0 0 164 164"
                className="-rotate-90"
                aria-label={`Progresso diário: ${progress.percentage}% da meta`}
              >
                <defs>
                  <linearGradient
                    id="kronosCoralGrad"
                    x1="0%"
                    y1="0%"
                    x2="100%"
                    y2="100%"
                  >
                    <stop offset="0%" stopColor="var(--accent-coral)" />
                    <stop offset="100%" stopColor="var(--accent-coral-end)" />
                  </linearGradient>
                </defs>
                <circle
                  cx="82"
                  cy="82"
                  r={ringRadius}
                  fill="none"
                  stroke="var(--ring-track)"
                  strokeWidth="12"
                />
                <motion.circle
                  cx="82"
                  cy="82"
                  r={ringRadius}
                  fill="none"
                  stroke={
                    progress.isGoalReached
                      ? 'var(--accent-lime)'
                      : 'url(#kronosCoralGrad)'
                  }
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  initial={{ strokeDashoffset: ringCircumference }}
                  animate={{ strokeDashoffset: ringOffset }}
                  transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                />
              </svg>

              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="font-mono-tabular text-2xl font-bold text-[var(--text-primary)] tracking-tight">
                  {formatMinutesToClock(todayStudiedMinutes)}
                </span>
                <span className="font-mono-tabular text-xs text-[var(--text-secondary)] mt-0.5">
                  / {formatMinutesToClock(settings.dailyGoalMinutes)}
                </span>
              </div>
            </div>

            {/* Ring Telemetry Summary */}
            <div className="flex-1 w-full space-y-3">
              <div className="flex items-baseline justify-between border-b border-[var(--border-subtle)] pb-2.5">
                <span className="text-xs text-[var(--text-secondary)]">
                  Conclusão hoje
                </span>
                <span className="font-mono-tabular text-lg font-bold text-[var(--text-primary)]">
                  {progress.percentage}%
                </span>
              </div>
              <div className="flex items-baseline justify-between border-b border-[var(--border-subtle)] pb-2.5">
                <span className="text-xs text-[var(--text-secondary)]">
                  Restante para meta
                </span>
                <span className="font-mono-tabular text-sm font-semibold text-[var(--text-primary)]">
                  {progress.remainingMinutes === 0
                    ? 'Concluída'
                    : formatHoursCompact(progress.remainingMinutes)}
                </span>
              </div>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                {momentum.summary}. Mantenha blocos de 30 a 50 minutos sem
                troca de contexto.
              </p>

              <div className="pt-1 flex flex-wrap items-center justify-between gap-2.5">
                <AnimatePresence mode="wait">
                  {isGoalReached ? (
                    <motion.div
                      key="goal-badge"
                      initial={{ opacity: 0, y: 6, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -4, scale: 0.96 }}
                      transition={{
                        type: 'spring',
                        stiffness: 420,
                        damping: 24,
                      }}
                      className="inline-flex items-center gap-2.5 pr-3 pl-1.5 py-1 rounded-xl border border-[var(--accent-lime-text)] bg-[var(--accent-lime-soft)]"
                    >
                      <BrandLogo variant="lime" size="sm" />
                      <span className="text-xs font-semibold text-[var(--accent-lime-text)] whitespace-nowrap">
                        Meta Diária Concluída
                      </span>
                    </motion.div>
                  ) : (
                    <motion.span
                      key="goal-pending"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="text-[11px] text-[var(--text-secondary)]"
                    >
                      Selo Lima desbloqueia ao atingir 100%
                    </motion.span>
                  )}
                </AnimatePresence>

                <button
                  type="button"
                  onClick={toggleGoalSimulation}
                  className="min-h-[44px] px-3 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--text-secondary)] transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-blue)]"
                >
                  {isGoalSimulationActive
                    ? 'Restaurar ritmo'
                    : 'Testar Meta 100%'}
                </button>
              </div>
            </div>
          </div>
        </BentoCard>

        {/* Card 2: Resumo Dia D Ativo (Clicks directly to Dia D tab) */}
        <motion.button
          type="button"
          variants={{
            hidden: { opacity: 0, y: 12 },
            visible: {
              opacity: 1,
              y: 0,
              transition: { duration: 0.24, ease: [0.22, 1, 0.36, 1] },
            },
          }}
          whileHover={{ y: -2 }}
          whileTap={{ scale: 0.975 }}
          onClick={() => setActiveTab('dia-d')}
          className="md:col-span-5 kronos-card p-5 sm:p-6 text-left flex flex-col justify-between cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-blue)]"
        >
          <div className="flex items-start justify-between gap-3 w-full">
            <div>
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                Dia D Ativo · {formatBrazilianShortDate(activeExam.targetDate)}
              </span>
              <h2 className="text-base font-semibold text-[var(--text-primary)] mt-1 line-clamp-2">
                {activeExam.title}
              </h2>
            </div>

            <span className="w-10 h-10 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] flex items-center justify-center shrink-0 text-[var(--text-secondary)] group-hover:text-[var(--text-primary)] transition-colors">
              <ArrowUpRight className="w-4 h-4" />
            </span>
          </div>

          <div className="my-5 flex items-baseline gap-3">
            <span className="font-mono-tabular text-4xl sm:text-5xl font-bold tracking-tight text-[var(--accent-coral)]">
              {countdownTag}
            </span>
            <span className="text-xs text-[var(--text-secondary)] tabular-nums">
              {daysRemaining === 1 ? 'dia restante' : 'dias restantes'}
            </span>
          </div>

          <div className="pt-3.5 border-t border-[var(--border-subtle)] flex items-center justify-between gap-3 w-full">
            <div className="min-w-0">
              <div className="text-xs text-[var(--text-secondary)]">
                Matéria prioritária hoje
              </div>
              <div className="flex items-center gap-2 mt-0.5">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: topPrioritySubject.color }}
                  aria-hidden="true"
                />
                <span className="text-sm font-semibold text-[var(--text-primary)] truncate">
                  {topPrioritySubject.name}
                </span>
                <span className="text-xs text-[var(--text-secondary)] shrink-0">
                  · {topPrioritySubject.priority}
                </span>
              </div>
            </div>
            <span className="text-xs font-semibold text-[var(--accent-blue)] whitespace-nowrap shrink-0">
              Ver painel
            </span>
          </div>
        </motion.button>

        {/* Card 3: Launcher de Sessão em 1 Toque */}
        <BentoCard className="md:col-span-8 flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Launcher de Sessão em 1 Toque
              </h2>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Escolha a disciplina e o ritmo do bloco · timer padrão{' '}
                <span className="font-mono-tabular">
                  {settings.defaultTimerMinutes}m
                </span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('materias')}
              className="min-h-[44px] px-2 text-xs font-semibold text-[var(--accent-blue)] hover:underline text-left sm:text-right cursor-pointer whitespace-nowrap"
            >
              Gerenciar matérias
            </button>
          </div>

          {/* Synced Subject Selector Strip */}
          <div
            className="mt-4 flex flex-wrap gap-2"
            role="radiogroup"
            aria-label="Selecionar matéria para foco"
          >
            {subjects.map((subject) => {
              const isSelected = subject.id === selectedSubjectId;
              return (
                <motion.button
                  key={subject.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => setSelectedSubjectId(subject.id)}
                  className={`min-h-[44px] px-3.5 py-2 rounded-[14px] border text-sm font-medium flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-blue)] ${
                    isSelected
                      ? 'bg-[var(--bg-elevated)] border-[var(--text-primary)] text-[var(--text-primary)]'
                      : 'bg-transparent border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: subject.color }}
                    aria-hidden="true"
                  />
                  <span>{subject.name}</span>
                  {isSelected && (
                    <Check className="w-3.5 h-3.5 text-[var(--accent-lime-text)] shrink-0" />
                  )}
                </motion.button>
              );
            })}
          </div>

          {/* 3 Tactile Quick Launch Buttons */}
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
            {LAUNCH_MODES.map((mode) => {
              const Icon = mode.icon;
              const isModeActive =
                focusPreview?.mode === mode.id &&
                focusPreview?.subjectId === selectedSubject.id;

              return (
                <TactileButton
                  key={mode.id}
                  onClick={() => launchFocusPreview(mode.id)}
                  aria-pressed={isModeActive}
                  className={`p-4 rounded-[14px] border text-left flex flex-col justify-between gap-2.5 transition-colors ${
                    isModeActive
                      ? 'border-[var(--accent-coral)] bg-[var(--accent-coral-soft)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--text-secondary)]'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <Icon
                      className="w-4 h-4 shrink-0"
                      style={{
                        color: isModeActive
                          ? 'var(--accent-coral)'
                          : 'var(--text-primary)',
                      }}
                    />
                    <span className="font-mono-tabular text-[11px] font-medium text-[var(--text-secondary)]">
                      {mode.id === 'stopwatch'
                        ? 'LIVRE'
                        : mode.id === 'timer30'
                          ? '30:00'
                          : '50:00'}
                    </span>
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-[var(--text-primary)]">
                      {mode.label}
                    </div>
                    <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                      {mode.sublabel}
                    </div>
                  </div>
                </TactileButton>
              );
            })}
          </div>

          {/* Focus Mode Selection Preview Feedback */}
          <AnimatePresence>
            {focusPreview && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className="mt-4 px-4 py-3 rounded-[14px] border border-[var(--accent-coral)] bg-[var(--accent-coral-soft)] flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{ backgroundColor: selectedSubject.color }}
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[var(--text-primary)] truncate">
                      {focusPreview.modeLabel} · {selectedSubject.name}
                    </div>
                    <div className="text-xs text-[var(--text-secondary)]">
                      {focusPreview.startedLabel} · telemetria sincronizada
                    </div>
                  </div>
                </div>
                <TactileButton
                  onClick={clearFocusPreview}
                  aria-label="Limpar pré-visualização de foco"
                  className="min-w-[44px] min-h-[44px] rounded-[12px] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] shrink-0"
                >
                  <X className="w-4 h-4" />
                </TactileButton>
              </motion.div>
            )}
          </AnimatePresence>
        </BentoCard>

        {/* Card 4: Pulso Semanal */}
        <BentoCard className="md:col-span-4 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Pulso Semanal
              </h2>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Total acumulado ·{' '}
                <span className="font-mono-tabular">
                  {formatHoursCompact(weeklyTotalMinutes)}
                </span>
              </p>
            </div>
          </div>

          {/* 7-day interactive bar strip */}
          <div className="my-5 grid grid-cols-7 gap-2 items-end h-[128px]">
            {weeklyPulse.map((day, idx) => {
              const ratio = Math.min(
                1,
                day.minutesStudied / Math.max(1, day.goalMinutes),
              );
              const metGoal = day.minutesStudied >= day.goalMinutes;
              const isSelected =
                hoveredDayIndex === idx ||
                (hoveredDayIndex === null && Boolean(day.isToday));

              return (
                <button
                  key={day.dayShort}
                  type="button"
                  onMouseEnter={() => setHoveredDayIndex(idx)}
                  onMouseLeave={() => setHoveredDayIndex(null)}
                  onFocus={() => setHoveredDayIndex(idx)}
                  onClick={() =>
                    setHoveredDayIndex((prev) => (prev === idx ? null : idx))
                  }
                  aria-label={`${day.dayFull}: ${formatHoursCompact(
                    day.minutesStudied,
                  )}`}
                  className="flex flex-col items-center justify-end h-full gap-2 cursor-pointer group focus-visible:outline-none"
                >
                  <div className="w-full max-w-[24px] flex-1 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] p-0.5 flex items-end overflow-hidden">
                    <motion.div
                      initial={{ height: 0 }}
                      animate={{
                        height:
                          day.minutesStudied === 0
                            ? '6%'
                            : `${Math.max(16, Math.round(ratio * 100))}%`,
                      }}
                      transition={{
                        duration: 0.45,
                        delay: idx * 0.04,
                        ease: [0.22, 1, 0.36, 1],
                      }}
                      className="w-full rounded-full"
                      style={{
                        backgroundColor:
                          day.minutesStudied === 0
                            ? 'var(--border-subtle)'
                            : metGoal
                              ? 'var(--accent-lime)'
                              : day.isToday
                                ? 'var(--accent-coral)'
                                : 'var(--accent-blue)',
                      }}
                    />
                  </div>
                  <span
                    className={`text-[11px] font-medium tabular-nums ${
                      isSelected
                        ? 'text-[var(--text-primary)] font-semibold'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {day.dayShort}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs">
            <span className="text-[var(--text-secondary)]">
              {inspectedDay.dayFull}
              {inspectedDay.isToday ? ' (Hoje)' : ''}
            </span>
            <span className="font-mono-tabular font-semibold text-[var(--text-primary)]">
              {inspectedDay.minutesStudied > 0
                ? `${formatMinutesToClock(inspectedDay.minutesStudied)} / ${formatMinutesToClock(inspectedDay.goalMinutes)}`
                : 'Previsto'}
            </span>
          </div>
        </BentoCard>
      </div>
    </motion.div>
  );
}
