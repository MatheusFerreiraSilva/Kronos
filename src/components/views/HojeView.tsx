import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowUpRight,
  Check,
  Clock,
  Flame,
  Minus,
  Play,
  Plus,
  SlidersHorizontal,
  Timer,
} from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useApp } from '../../context/AppContext';
import { unlockAudioContext } from '../../utils/soundEngine';
import {
  calculateFocusProgress,
  computeDDayTimeTelemetry,
  formatCountdownHMS,
  formatCountdownTag,
  formatExactExamDateTime,
  formatHoursCompact,
  formatHoursDecimal,
  formatMinutesToClock,
  getGreetingByHour,
  getMomentumLabel,
  validateNewSubjectInput,
} from '../../utils/telemetry';
import { SUBJECT_COLOR_PALETTE } from '../../data/seedData';
import type { PriorityLevel } from '../../types/kronos';
import {
  BentoCard,
  bentoContainerVariants,
  bentoItemVariants,
  TactileButton,
} from '../MotionPrimitives';
import { BrandLogo } from '../BrandLogo';
import { OrbMascot } from '../OrbMascot';

export function HojeView() {
  const {
    subjects,
    activeSubjects,
    selectedSubjectId,
    setSelectedSubjectId,
    selectedSubject,
    activeDDayComputed,
    setActiveTab,
    todayStudiedMinutes,
    todayEffectiveSeconds,
    isGoalReached,
    preferences,
    streakDays,
    weeklyPulse,
    startTimer,
    addSubject,
  } = useApp();

  const [hoveredDayIndex, setHoveredDayIndex] = useState<number | null>(null);
  const [isCustomOpen, setIsCustomOpen] = useState<boolean>(false);
  const [customMinutes, setCustomMinutes] = useState<number>(
    preferences.defaultFocusMinutes,
  );
  const [isQuickSubjectOpen, setIsQuickSubjectOpen] = useState<boolean>(false);
  const [quickName, setQuickName] = useState<string>('');
  const [quickColor, setQuickColor] = useState<string>(
    SUBJECT_COLOR_PALETTE[0].hex,
  );
  const [quickPriority, setQuickPriority] = useState<PriorityLevel>('Média');
  const [quickError, setQuickError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    setCustomMinutes(preferences.defaultFocusMinutes);
  }, [preferences.defaultFocusMinutes]);

  const now = new Date(nowMs);
  const greeting = getGreetingByHour(now.getHours());
  const formattedToday = useMemo(() => {
    const raw = new Intl.DateTimeFormat('pt-BR', {
      weekday: 'long',
      day: '2-digit',
      month: 'long',
    }).format(now);
    return raw.charAt(0).toUpperCase() + raw.slice(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now.toDateString()]);

  const progress = calculateFocusProgress(
    todayStudiedMinutes,
    preferences.dailyGoalMinutes,
  );
  const momentum = getMomentumLabel(
    todayStudiedMinutes,
    preferences.dailyGoalMinutes,
    streakDays,
  );

  // Live 1s ticker when active Dia D is inside 48h window
  const isLive48h = Boolean(activeDDayComputed?.time.isCountdownLive48h);
  useEffect(() => {
    if (!isLive48h) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [isLive48h]);

  const liveDDayTime = activeDDayComputed
    ? computeDDayTimeTelemetry(
        activeDDayComputed.project.examDateTime,
        activeDDayComputed.project.dailySleepHours,
        nowMs,
      )
    : null;

  const topDDaySubject = activeDDayComputed?.subjects[0] ?? null;
  const topPrioritySubject =
    (topDDaySubject
      ? subjects.find((s) => s.id === topDDaySubject.subjectId)
      : null) ??
    activeSubjects[0] ??
    subjects[0];

  // SVG Ring Math
  const ringRadius = 66;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - progress.clampedRatio);

  const inspectedDay =
    hoveredDayIndex !== null
      ? weeklyPulse[hoveredDayIndex] ?? weeklyPulse[0]
      : weeklyPulse.find((d) => d.isToday) ?? weeklyPulse[4] ?? weeklyPulse[0];

  const weeklyTotalMinutes = weeklyPulse.reduce(
    (sum, d) => sum + d.minutesStudied,
    0,
  );
  const todayEffectiveMinutes = Math.round(todayEffectiveSeconds / 60);

  const handleLaunch = (mode: 'stopwatch' | 'countdown', minutes?: number) => {
    if (!selectedSubject) {
      setIsQuickSubjectOpen(true);
      return;
    }
    unlockAudioContext();
    startTimer(selectedSubject.id, mode, minutes);
  };

  const handleQuickSubjectSubmit = (e: FormEvent) => {
    e.preventDefault();
    const check = validateNewSubjectInput(quickName, subjects);
    if (!check.valid) {
      setQuickError(check.error ?? 'Informe um nome válido.');
      return;
    }
    addSubject({
      name: check.trimmedName,
      color: quickColor,
      priority: quickPriority,
      weeklyGoalMinutes: 240,
    });
    setQuickName('');
    setQuickError(null);
    setIsQuickSubjectOpen(false);
  };

  const handleCustomSubmit = (e: FormEvent) => {
    e.preventDefault();
    const clamped = Math.min(180, Math.max(5, Math.round(customMinutes || 45)));
    setCustomMinutes(clamped);
    handleLaunch('countdown', clamped);
    setIsCustomOpen(false);
  };

  return (
    <motion.div
      variants={bentoContainerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-6"
    >
      {/* Contextual Header + Desktop ORB Mascot Slot */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[var(--text-secondary)]">
            {formattedToday}
          </p>
          <h1 className="font-display text-2xl sm:text-[32px] font-bold text-[var(--text-primary)] mt-1 leading-tight text-balance">
            {`${greeting}, hora de calibrar o foco`}
          </h1>
        </div>

        <div className="hidden lg:flex">
          <OrbMascot />
        </div>
      </header>

      {/* 12-Column Bento Grid */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 sm:gap-5">
        {/* Card 1: Anel de Foco Diário */}
        <BentoCard
          variant={isGoalReached ? 'glow' : 'default'}
          className="md:col-span-7 flex flex-col justify-between relative overflow-hidden"
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                Anel de Foco Diário
              </h2>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Meta configurada ·{' '}
                <span className="font-display-tabular font-semibold text-[var(--text-primary)]">
                  {formatMinutesToClock(preferences.dailyGoalMinutes)}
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
              <div className="flex items-center justify-end gap-1.5 text-xs text-[var(--text-secondary)] mt-1">
                <Flame className="w-3.5 h-3.5 text-[var(--accent-coral)]" />
                <span className="font-display-tabular font-medium">
                  {streakDays}d sequência
                </span>
              </div>
            </div>
          </div>

          <div className="my-5 flex flex-col sm:flex-row items-center gap-6">
            {/* Luminous SVG Circular Ring */}
            <div className="relative w-[172px] h-[172px] shrink-0 flex items-center justify-center">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-3 rounded-full opacity-55"
                style={{
                  background: isGoalReached
                    ? 'radial-gradient(circle, var(--accent-lime-soft) 0%, transparent 72%)'
                    : 'radial-gradient(circle, var(--accent-glow) 0%, transparent 72%)',
                }}
              />
              <svg
                width="172"
                height="172"
                viewBox="0 0 164 164"
                className="-rotate-90 relative z-10 overflow-visible"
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
                    <stop offset="0%" stopColor="var(--accent-primary)" />
                    <stop offset="100%" stopColor="var(--accent-primary-end)" />
                  </linearGradient>
                  <linearGradient
                    id="kronosLimeGrad"
                    x1="0%"
                    y1="0%"
                    x2="100%"
                    y2="100%"
                  >
                    <stop offset="0%" stopColor="var(--accent-lime)" />
                    <stop offset="100%" stopColor="#34D399" />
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
                      ? 'url(#kronosLimeGrad)'
                      : 'url(#kronosCoralGrad)'
                  }
                  strokeWidth="12"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  initial={{ strokeDashoffset: ringCircumference }}
                  animate={{ strokeDashoffset: ringOffset }}
                  transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
                  style={{
                    filter: progress.isGoalReached
                      ? 'drop-shadow(0 0 8px var(--accent-lime-soft))'
                      : 'drop-shadow(0 0 10px var(--accent-glow))',
                  }}
                />
              </svg>

              <div className="absolute inset-0 flex flex-col items-center justify-center text-center z-20">
                <span className="font-display-tabular text-[30px] font-bold text-[var(--text-primary)] leading-none">
                  {formatMinutesToClock(todayStudiedMinutes)}
                </span>
                <span className="font-display-tabular text-xs text-[var(--text-secondary)] mt-1.5">
                  / {formatMinutesToClock(preferences.dailyGoalMinutes)}
                </span>
              </div>
            </div>

            {/* Ring Telemetry Summary */}
            <div className="flex-1 w-full space-y-3">
              <div className="flex items-baseline justify-between border-b border-[var(--border-subtle)] pb-2.5">
                <span className="text-xs text-[var(--text-secondary)]">
                  Conclusão hoje
                </span>
                <span className="font-display-tabular text-xl font-bold text-[var(--text-primary)]">
                  {progress.percentage}%
                </span>
              </div>
              <div className="flex items-baseline justify-between border-b border-[var(--border-subtle)] pb-2.5">
                <span className="text-xs text-[var(--text-secondary)]">
                  Restante para meta
                </span>
                <span className="font-display-tabular text-sm font-semibold text-[var(--text-primary)]">
                  {progress.remainingMinutes === 0
                    ? 'Concluída'
                    : formatHoursCompact(progress.remainingMinutes)}
                </span>
              </div>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                {momentum.summary}. Tempo efetivo real hoje:{' '}
                <strong className="font-display-tabular text-[var(--text-primary)]">
                  {formatHoursCompact(todayEffectiveMinutes)}
                </strong>
                .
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
                      className="inline-flex items-center gap-2.5 pr-3.5 pl-1.5 py-1 rounded-2xl border border-[var(--accent-lime-text)] bg-[var(--accent-lime-soft)]"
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
              </div>
            </div>
          </div>
        </BentoCard>

        {/* Card 2: Resumo Dia D Ativo */}
        <motion.button
          type="button"
          variants={bentoItemVariants}
          whileHover={{ y: -3 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => setActiveTab('dia-d')}
          className="md:col-span-5 bento-card bento-card-interactive relative overflow-hidden rounded-[28px] p-5 sm:p-6 text-left flex flex-col justify-between cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
        >
          {/* Ambient radial glow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-12 -right-12 w-44 h-44 rounded-full opacity-75"
            style={{
              background:
                'radial-gradient(circle, var(--accent-glow) 0%, transparent 70%)',
            }}
          />

          {activeDDayComputed && liveDDayTime ? (
            <>
              <div className="relative z-10 flex items-start justify-between gap-3 w-full">
                <div>
                  <span className="text-xs font-medium text-[var(--text-secondary)] font-display-tabular">
                    Dia D Ativo ·{' '}
                    {formatExactExamDateTime(
                      activeDDayComputed.project.examDateTime,
                    )}
                  </span>
                  <h2 className="font-display text-lg font-semibold text-[var(--text-primary)] mt-1 line-clamp-2">
                    {activeDDayComputed.project.title}
                  </h2>
                </div>

                <span className="bento-subcard w-10 h-10 rounded-[14px] flex items-center justify-center shrink-0 text-[var(--text-secondary)] group-hover:text-[var(--text-primary)] group-hover:border-[var(--accent-primary)] transition-colors">
                  <ArrowUpRight className="w-4 h-4" />
                </span>
              </div>

              <div className="relative z-10 my-5 flex flex-wrap items-baseline gap-3">
                <span className="font-display-tabular text-4xl sm:text-[50px] font-bold leading-none text-accent-gradient">
                  {liveDDayTime.isExpired
                    ? 'Dia D'
                    : liveDDayTime.isCountdownLive48h
                      ? formatCountdownHMS(liveDDayTime.totalRemainingMs)
                      : formatCountdownTag(liveDDayTime.daysRemaining)}
                </span>
                <span className="text-xs text-[var(--text-secondary)] tabular-nums">
                  {formatHoursDecimal(liveDDayTime.netUsefulHours)} úteis líquidas
                </span>
              </div>

              <div className="relative z-10 pt-3.5 border-t border-[var(--border-subtle)] flex items-center justify-between gap-3 w-full">
                <div className="min-w-0">
                  <div className="text-xs text-[var(--text-secondary)]">
                    Maior urgência IPD hoje
                  </div>
                  {topPrioritySubject && (
                    <div className="flex items-center gap-2 mt-1">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{
                          backgroundColor: topPrioritySubject.color,
                          boxShadow: `0 0 8px ${topPrioritySubject.color}88`,
                        }}
                        aria-hidden="true"
                      />
                      <span className="text-sm font-semibold text-[var(--text-primary)] truncate">
                        {topPrioritySubject.name}
                      </span>
                      {topDDaySubject && (
                        <span className="font-display-tabular text-xs text-[var(--text-secondary)] shrink-0">
                          · IPD {topDDaySubject.ipdScore.toFixed(1)}
                        </span>
                      )}
                    </div>
                  )}
                </div>
                <span className="text-xs font-semibold text-[var(--accent-primary)] whitespace-nowrap shrink-0">
                  Ver painel
                </span>
              </div>
            </>
          ) : (
            <>
              <div className="relative z-10 flex items-start justify-between gap-3 w-full">
                <div>
                  <span className="text-xs font-medium text-[var(--text-secondary)]">
                    Dia D · Planejamento
                  </span>
                  <h2 className="font-display text-lg font-semibold text-[var(--text-primary)] mt-1">
                    Nenhuma prova ativa
                  </h2>
                </div>
                <span className="bento-subcard w-10 h-10 rounded-[14px] flex items-center justify-center shrink-0 text-[var(--text-secondary)]">
                  <ArrowUpRight className="w-4 h-4" />
                </span>
              </div>
              <p className="relative z-10 text-xs text-[var(--text-secondary)] my-6">
                Configure uma data e hora de prova para calcular suas horas úteis líquidas e ordenar matérias por IPD.
              </p>
              <span className="relative z-10 text-xs font-semibold text-[var(--accent-primary)]">
                Criar Dia D →
              </span>
            </>
          )}
        </motion.button>

        {/* Card 3: Launcher de Sessão em 1 Toque (Real Timer Engine) */}
        <BentoCard className="md:col-span-8 flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                Launcher de Sessão em 1 Toque
              </h2>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Escolha a disciplina e inicie o Modo Foco imersivo em tempo real
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('materias')}
              className="min-h-[44px] px-2 text-xs font-semibold text-[var(--accent-primary)] hover:underline text-left sm:text-right cursor-pointer whitespace-nowrap"
            >
              Gerenciar matérias
            </button>
          </div>

          {/* Synced Active Subject Selector Strip */}
          {activeSubjects.length === 0 ? (
            <div className="mt-4 bento-subcard p-4 rounded-[20px] space-y-3.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-semibold text-[var(--text-primary)]">
                    Pronto para seu primeiro bloco de estudo
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                    Cadastre sua primeira disciplina agora mesmo para liberar o cronômetro e o cálculo de qualidade.
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <TactileButton
                    onClick={() => {
                      setIsQuickSubjectOpen((prev) => !prev);
                      setQuickError(null);
                    }}
                    aria-expanded={isQuickSubjectOpen}
                    className="px-4 rounded-[14px] text-xs font-semibold inline-flex items-center gap-1.5"
                    style={{
                      background: 'var(--accent-gradient)',
                      color: 'var(--accent-primary-contrast)',
                    }}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Cadastrar Primeira Matéria</span>
                  </TactileButton>
                </div>
              </div>

              <AnimatePresence>
                {isQuickSubjectOpen && (
                  <motion.form
                    onSubmit={handleQuickSubjectSubmit}
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                    className="overflow-hidden"
                  >
                    <div className="pt-3 border-t border-[var(--border-subtle)] space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-2.5">
                        <input
                          type="text"
                          value={quickName}
                          onChange={(e) => setQuickName(e.target.value)}
                          placeholder="Ex.: Farmacologia Clínica"
                          aria-label="Nome da primeira matéria"
                          className="w-full min-h-[44px] px-3.5 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]"
                        />

                        <div
                          className="flex items-center gap-1.5"
                          role="group"
                          aria-label="Prioridade inicial"
                        >
                          {(['Baixa', 'Média', 'Crítica'] as PriorityLevel[]).map(
                            (lvl) => (
                              <button
                                key={lvl}
                                type="button"
                                onClick={() => setQuickPriority(lvl)}
                                aria-pressed={quickPriority === lvl}
                                className={`min-h-[44px] px-3 rounded-[12px] border text-xs font-semibold cursor-pointer transition-colors ${
                                  quickPriority === lvl
                                    ? 'border-[var(--accent-primary)] bg-[var(--accent-primary-soft)] text-[var(--text-primary)]'
                                    : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                                }`}
                              >
                                {lvl}
                              </button>
                            ),
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {SUBJECT_COLOR_PALETTE.slice(0, 6).map((swatch) => (
                            <button
                              key={swatch.hex}
                              type="button"
                              onClick={() => setQuickColor(swatch.hex)}
                              aria-label={`Cor ${swatch.name}`}
                              aria-pressed={quickColor === swatch.hex}
                              className={`w-8 h-8 rounded-[10px] border flex items-center justify-center cursor-pointer ${
                                quickColor === swatch.hex
                                  ? 'border-[var(--accent-primary)] scale-105'
                                  : 'border-[var(--border-subtle)]'
                              }`}
                            >
                              <span
                                className="w-4 h-4 rounded-full"
                                style={{ backgroundColor: swatch.hex }}
                              />
                            </button>
                          ))}
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setIsQuickSubjectOpen(false)}
                            className="min-h-[40px] px-3 rounded-[12px] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-secondary)] cursor-pointer"
                          >
                            Cancelar
                          </button>
                          <TactileButton
                            type="submit"
                            className="min-h-[40px] px-4 rounded-[12px] text-xs font-semibold"
                            style={{
                              background: 'var(--accent-gradient)',
                              color: 'var(--accent-primary-contrast)',
                            }}
                          >
                            Salvar Matéria
                          </TactileButton>
                        </div>
                      </div>

                      {quickError && (
                        <p
                          role="alert"
                          className="text-xs font-medium text-[var(--accent-coral)]"
                        >
                          {quickError}
                        </p>
                      )}
                    </div>
                  </motion.form>
                )}
              </AnimatePresence>
            </div>
          ) : (
            <div
              className="mt-4 flex flex-wrap gap-2"
              role="radiogroup"
              aria-label="Selecionar matéria para foco"
            >
              {activeSubjects.map((subject) => {
                const isSelected = subject.id === selectedSubjectId;
                return (
                  <motion.button
                    key={subject.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => setSelectedSubjectId(subject.id)}
                    className={`min-h-[44px] px-3.5 py-2 rounded-[16px] border text-sm font-medium flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] ${
                      isSelected
                        ? 'bento-subcard border-[var(--accent-primary)] text-[var(--text-primary)]'
                        : 'bg-transparent border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-specular)]'
                    }`}
                    style={
                      isSelected
                        ? { boxShadow: '0 0 0 1px var(--accent-primary-soft)' }
                        : undefined
                    }
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{
                        backgroundColor: subject.color,
                        boxShadow: isSelected
                          ? `0 0 8px ${subject.color}`
                          : undefined,
                      }}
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
          )}

          {/* 4 Tactile Quick-Launch Buttons */}
          <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
            <TactileButton
              onClick={() => handleLaunch('stopwatch', 0)}
              disabled={!selectedSubject}
              className="bento-subcard p-4 rounded-[20px] text-left flex flex-col justify-between gap-3 hover:border-[var(--border-specular)] disabled:opacity-50"
            >
              <div className="flex items-center justify-between w-full">
                <span
                  className="w-10 h-10 rounded-full flex items-center justify-center shrink-0"
                  style={{
                    background: 'var(--accent-primary-soft)',
                    color: 'var(--accent-primary)',
                  }}
                >
                  <Play className="w-4 h-4 shrink-0" />
                </span>
                <span className="font-display-tabular text-xs font-semibold text-[var(--text-secondary)]">
                  LIVRE
                </span>
              </div>
              <div>
                <div className="font-display text-sm font-semibold text-[var(--text-primary)]">
                  Cronômetro Livre
                </div>
                <div className="text-xs text-[var(--text-secondary)] mt-0.5 leading-snug">
                  Crescente sem teto
                </div>
              </div>
            </TactileButton>

            <TactileButton
              onClick={() =>
                handleLaunch('countdown', preferences.defaultFocusMinutes)
              }
              disabled={!selectedSubject}
              className="bento-subcard bento-card-glow p-4 rounded-[20px] text-left flex flex-col justify-between gap-3 hover:border-[var(--border-specular)] disabled:opacity-50"
            >
              <div className="flex items-center justify-between w-full">
                <span
                  className="w-10 h-10 rounded-full flex items-center justify-center shrink-0"
                  style={{
                    background: 'var(--accent-primary-soft)',
                    color: 'var(--accent-primary)',
                  }}
                >
                  <Timer className="w-4 h-4 shrink-0" />
                </span>
                <span className="font-display-tabular text-xs font-semibold text-[var(--accent-primary)]">
                  {String(preferences.defaultFocusMinutes).padStart(2, '0')}:00 · Padrão
                </span>
              </div>
              <div>
                <div className="font-display text-sm font-semibold text-[var(--text-primary)]">
                  Bloco {preferences.defaultFocusMinutes} min
                </div>
                <div className="text-xs text-[var(--text-secondary)] mt-0.5 leading-snug">
                  {preferences.autoOvertimeEnabled
                    ? 'Foco padrão + Overtime'
                    : 'Foco padrão sem Overtime'}
                </div>
              </div>
            </TactileButton>

            {(() => {
              const altMinutes =
                preferences.defaultFocusMinutes === 30 ? 50 : 30;
              return (
                <TactileButton
                  onClick={() => handleLaunch('countdown', altMinutes)}
                  disabled={!selectedSubject}
                  className="bento-subcard p-4 rounded-[20px] text-left flex flex-col justify-between gap-3 hover:border-[var(--border-specular)] disabled:opacity-50"
                >
                  <div className="flex items-center justify-between w-full">
                    <span
                      className="w-10 h-10 rounded-full flex items-center justify-center shrink-0"
                      style={{
                        background: 'var(--accent-primary-soft)',
                        color: 'var(--accent-primary)',
                      }}
                    >
                      <Clock className="w-4 h-4 shrink-0" />
                    </span>
                    <span className="font-display-tabular text-xs font-semibold text-[var(--text-secondary)]">
                      {String(altMinutes).padStart(2, '0')}:00
                    </span>
                  </div>
                  <div>
                    <div className="font-display text-sm font-semibold text-[var(--text-primary)]">
                      {altMinutes === 50 ? 'Bloco 50 min' : 'Timer 30 min'}
                    </div>
                    <div className="text-xs text-[var(--text-secondary)] mt-0.5 leading-snug">
                      {altMinutes === 50
                        ? 'Deep Work estendido'
                        : 'Revisão tática rápida'}
                    </div>
                  </div>
                </TactileButton>
              );
            })()}

            <TactileButton
              onClick={() => setIsCustomOpen((prev) => !prev)}
              aria-expanded={isCustomOpen}
              className={`bento-subcard p-4 rounded-[20px] text-left flex flex-col justify-between gap-3 ${
                isCustomOpen
                  ? 'bento-card-glow border-[var(--accent-primary)]'
                  : 'hover:border-[var(--border-specular)]'
              }`}
            >
              <div className="flex items-center justify-between w-full">
                <span
                  className="w-10 h-10 rounded-full flex items-center justify-center shrink-0"
                  style={{
                    background: isCustomOpen
                      ? 'var(--accent-gradient)'
                      : 'var(--accent-primary-soft)',
                    color: isCustomOpen
                      ? 'var(--accent-primary-contrast)'
                      : 'var(--accent-primary)',
                  }}
                >
                  <SlidersHorizontal className="w-4 h-4 shrink-0" />
                </span>
                <span className="font-display-tabular text-xs font-semibold text-[var(--text-secondary)]">
                  5–180m
                </span>
              </div>
              <div>
                <div className="font-display text-sm font-semibold text-[var(--text-primary)]">
                  Personalizado
                </div>
                <div className="text-xs text-[var(--text-secondary)] mt-0.5 leading-snug">
                  Duração sob medida
                </div>
              </div>
            </TactileButton>
          </div>

          {/* Expandable Custom Duration Configurator */}
          <AnimatePresence>
            {isCustomOpen && (
              <motion.form
                onSubmit={handleCustomSubmit}
                initial={{ opacity: 0, height: 0, marginTop: 0 }}
                animate={{ opacity: 1, height: 'auto', marginTop: 12 }}
                exit={{ opacity: 0, height: 0, marginTop: 0 }}
                transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                className="overflow-hidden"
              >
                <div className="bento-subcard p-4 rounded-[20px] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() =>
                        setCustomMinutes((m) => Math.max(5, m - 5))
                      }
                      aria-label="Diminuir 5 minutos"
                      className="bento-subcard w-11 h-11 rounded-[12px] flex items-center justify-center text-[var(--text-primary)] cursor-pointer"
                    >
                      <Minus className="w-4 h-4" />
                    </button>

                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={5}
                        max={180}
                        value={customMinutes}
                        onChange={(e) =>
                          setCustomMinutes(Number(e.target.value))
                        }
                        aria-label="Duração personalizada em minutos"
                        className="w-20 min-h-[44px] px-2.5 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-center font-display-tabular text-base font-bold text-[var(--text-primary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]"
                      />
                      <span className="text-xs font-medium text-[var(--text-secondary)]">
                        min
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setCustomMinutes((m) => Math.min(180, m + 5))
                      }
                      aria-label="Aumentar 5 minutos"
                      className="bento-subcard w-11 h-11 rounded-[12px] flex items-center justify-center text-[var(--text-primary)] cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>

                  <TactileButton
                    type="submit"
                    className="px-5 rounded-[14px] text-sm font-semibold inline-flex items-center justify-center gap-2"
                    style={{
                      background: 'var(--accent-gradient)',
                      color: 'var(--accent-primary-contrast)',
                      boxShadow: '0 8px 22px -8px var(--accent-glow)',
                    }}
                  >
                    <Play className="w-4 h-4" />
                    <span>
                      Iniciar {Math.min(180, Math.max(5, customMinutes || 45))} min
                    </span>
                  </TactileButton>
                </div>
              </motion.form>
            )}
          </AnimatePresence>
        </BentoCard>

        {/* Card 4: Pulso Semanal */}
        <BentoCard className="md:col-span-4 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                Pulso Semanal
              </h2>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Total acumulado ·{' '}
                <span className="font-display-tabular font-semibold text-[var(--text-primary)]">
                  {formatHoursCompact(weeklyTotalMinutes)}
                </span>
              </p>
            </div>
          </div>

          {/* 7-day luminous gradient pill bar strip */}
          <div className="my-5 grid grid-cols-7 gap-2 items-end h-[136px]">
            {weeklyPulse.map((day, idx) => {
              const ratio = Math.min(
                1,
                day.minutesStudied / Math.max(1, day.goalMinutes),
              );
              const metGoal = day.minutesStudied >= day.goalMinutes;
              const isSelected =
                hoveredDayIndex === idx ||
                (hoveredDayIndex === null && Boolean(day.isToday));

              const barFill =
                day.minutesStudied === 0
                  ? 'var(--border-subtle)'
                  : metGoal
                    ? 'linear-gradient(180deg, var(--accent-lime) 0%, #34D399 100%)'
                    : day.isToday
                      ? 'linear-gradient(180deg, var(--accent-primary-end) 0%, var(--accent-primary) 100%)'
                      : 'linear-gradient(180deg, var(--accent-violet) 0%, var(--accent-blue) 100%)';

              const barShadow =
                day.minutesStudied > 0 && (day.isToday || isSelected)
                  ? metGoal
                    ? '0 0 14px var(--accent-lime-soft)'
                    : '0 0 14px var(--accent-glow)'
                  : 'none';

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
                  <div
                    className={`w-full max-w-[26px] flex-1 rounded-full bg-[var(--bg-elevated)] border p-1 flex items-end overflow-hidden transition-colors ${
                      isSelected
                        ? 'border-[var(--border-specular)]'
                        : 'border-[var(--border-subtle)]'
                    }`}
                  >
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
                        background: barFill,
                        boxShadow: barShadow,
                      }}
                    />
                  </div>
                  <span
                    className={`text-[11px] font-medium tabular-nums transition-colors ${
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
            <span className="font-display-tabular font-semibold text-[var(--text-primary)]">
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
