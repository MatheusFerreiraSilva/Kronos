import { AnimatePresence, motion } from 'motion/react';
import { ArrowUpDown, Check, Plus, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useApp } from '../../context/AppContext';
import { SUBJECT_COLOR_PALETTE } from '../../data/seedData';
import type { PriorityLevel } from '../../types/kronos';
import {
  formatHoursCompact,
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
    selectedSubjectId,
    setSelectedSubjectId,
    addSubject,
    updateSubjectPriority,
    setActiveTab,
  } = useApp();

  const [isAddOpen, setIsAddOpen] = useState(false);

  return (
    <motion.div
      variants={bentoContainerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-6"
    >
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[var(--text-secondary)]">
            Disciplinas ativas e calibração de prioridade
          </p>
          <h1 className="font-display text-2xl sm:text-[32px] font-bold text-[var(--text-primary)] mt-1 leading-tight">
            Matérias ({subjects.length})
          </h1>
        </div>

        <TactileButton
          onClick={() => setIsAddOpen(true)}
          className="px-4 py-2.5 rounded-[16px] text-sm font-semibold inline-flex items-center justify-center gap-2 self-start sm:self-auto whitespace-nowrap"
          style={{
            background: 'var(--accent-gradient)',
            color: 'var(--accent-primary-contrast)',
            boxShadow: '0 8px 24px -6px var(--accent-glow)',
          }}
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span>Nova Matéria</span>
        </TactileButton>
      </header>

      {/* Subjects Bento Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5">
        {subjects.map((subject) => {
          const isSelected = subject.id === selectedSubjectId;
          const weeklyProgressPct = Math.min(
            100,
            Math.max(12, Math.round((subject.weeklyMinutes / 420) * 100)),
          );

          return (
            <BentoCard
              key={subject.id}
              interactive
              variant={isSelected ? 'glow' : 'default'}
              className="relative overflow-hidden flex flex-col justify-between"
            >
              {/* Subtle top-right subject color aura */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-12 -right-12 w-36 h-36 rounded-full opacity-55"
                style={{
                  background: `radial-gradient(circle, ${subject.color}33 0%, transparent 72%)`,
                }}
              />

              <div className="relative z-10">
                <div className="flex items-start justify-between gap-3">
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

                  <button
                    type="button"
                    onClick={() =>
                      updateSubjectPriority(
                        subject.id,
                        nextPriority(subject.priority),
                      )
                    }
                    aria-label={`Alterar prioridade de ${subject.name}, atual ${subject.priority}`}
                    className="bento-subcard min-h-[44px] px-3 rounded-[14px] text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer hover:border-[var(--border-specular)] transition-colors"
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
                </div>

                {/* Weekly Momentum Mini-Bar */}
                <div className="mt-4">
                  <div className="h-1.5 w-full rounded-full bg-[var(--bg-canvas)] border border-[var(--border-subtle)] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${weeklyProgressPct}%`,
                        background: `linear-gradient(90deg, ${subject.color}cc 0%, ${subject.color} 100%)`,
                      }}
                    />
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-2 py-3 border-y border-[var(--border-subtle)]">
                  <div>
                    <div className="text-[11px] text-[var(--text-secondary)]">
                      Semana
                    </div>
                    <div className="font-display-tabular text-base font-bold text-[var(--text-primary)] mt-0.5">
                      {formatHoursCompact(subject.weeklyMinutes)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[var(--text-secondary)]">
                      Consistência
                    </div>
                    <div className="font-display-tabular text-base font-bold text-[var(--text-primary)] mt-0.5">
                      {subject.consistencyPercent}%
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[var(--text-secondary)]">
                      Blocos
                    </div>
                    <div className="font-display-tabular text-base font-bold text-[var(--text-primary)] mt-0.5">
                      {subject.sessionsCount}
                    </div>
                  </div>
                </div>
              </div>

              <div className="relative z-10 mt-4 flex items-center justify-between gap-2.5">
                <TactileButton
                  onClick={() => setSelectedSubjectId(subject.id)}
                  className={`flex-1 px-3.5 rounded-[14px] border text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                    isSelected
                      ? 'border-[var(--accent-lime-text)] bg-[var(--accent-lime-soft)] text-[var(--accent-lime-text)]'
                      : 'bento-subcard text-[var(--text-primary)] hover:border-[var(--border-specular)]'
                  }`}
                >
                  {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
                  <span>
                    {isSelected ? 'Matéria em foco' : 'Selecionar foco'}
                  </span>
                </TactileButton>

                {isSelected && (
                  <TactileButton
                    onClick={() => setActiveTab('hoje')}
                    className="bento-subcard px-3.5 rounded-[14px] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] whitespace-nowrap"
                  >
                    Ir para Hoje
                  </TactileButton>
                )}
              </div>
            </BentoCard>
          );
        })}
      </div>

      {/* Modal: + Nova Matéria */}
      <NewSubjectModal
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        existingSubjects={subjects}
        onCreate={(payload) => {
          addSubject(payload);
          setIsAddOpen(false);
        }}
      />
    </motion.div>
  );
}

function NewSubjectModal({
  isOpen,
  onClose,
  existingSubjects,
  onCreate,
}: {
  isOpen: boolean;
  onClose: () => void;
  existingSubjects: ReturnType<typeof useApp>['subjects'];
  onCreate: (payload: {
    name: string;
    color: string;
    priority: PriorityLevel;
  }) => void;
}) {
  const [name, setName] = useState('');
  const [color, setColor] = useState(SUBJECT_COLOR_PALETTE[0].hex);
  const [priority, setPriority] = useState<PriorityLevel>('Média');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const check = validateNewSubjectInput(name, existingSubjects);
    if (!check.valid) {
      setError(check.error ?? 'Nome inválido.');
      return;
    }
    setError(null);
    onCreate({ name: check.trimmedName, color, priority });
    setName('');
    setPriority('Média');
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
          aria-labelledby="new-subject-title"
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
                  id="new-subject-title"
                  className="font-display text-lg font-semibold text-[var(--text-primary)]"
                >
                  Adicionar Matéria
                </h2>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Sincronizada imediatamente com o Launcher
                </p>
              </div>
              <TactileButton
                onClick={onClose}
                aria-label="Fechar modal de nova matéria"
                className="bento-subcard min-w-[44px] min-h-[44px] rounded-[14px] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <X className="w-5 h-5" />
              </TactileButton>
            </div>

            <div className="mt-5 space-y-5">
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
                  className="w-full min-h-[46px] px-3.5 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-primary)]"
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
                  Nível de Prioridade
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
                Adicionar Matéria
              </TactileButton>
            </div>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
