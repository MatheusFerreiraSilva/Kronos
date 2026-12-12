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
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)] mt-1">
            Matérias ({subjects.length})
          </h1>
        </div>

        <TactileButton
          onClick={() => setIsAddOpen(true)}
          className="px-4 py-2.5 rounded-[14px] bg-[var(--text-primary)] text-[var(--bg-canvas)] text-sm font-semibold inline-flex items-center justify-center gap-2 self-start sm:self-auto whitespace-nowrap"
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span>Nova Matéria</span>
        </TactileButton>
      </header>

      {/* Subjects Bento Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 sm:gap-5">
        {subjects.map((subject) => {
          const isSelected = subject.id === selectedSubjectId;

          return (
            <BentoCard
              key={subject.id}
              interactive
              className={`flex flex-col justify-between ${
                isSelected ? 'border-[var(--text-primary)]' : ''
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="w-3.5 h-3.5 rounded-full shrink-0"
                      style={{ backgroundColor: subject.color }}
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <span className="font-mono-tabular text-[11px] font-medium text-[var(--text-secondary)]">
                        {subject.shortCode}
                      </span>
                      <h2 className="text-base font-semibold text-[var(--text-primary)] truncate">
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
                    className="min-h-[44px] px-2.5 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer hover:border-[var(--text-secondary)] transition-colors"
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
                    <ArrowUpDown className="w-3 h-3 opacity-70" />
                  </button>
                </div>

                <div className="mt-5 grid grid-cols-3 gap-2 py-3 border-y border-[var(--border-subtle)]">
                  <div>
                    <div className="text-[11px] text-[var(--text-secondary)]">
                      Semana
                    </div>
                    <div className="font-mono-tabular text-sm font-semibold text-[var(--text-primary)] mt-0.5">
                      {formatHoursCompact(subject.weeklyMinutes)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[var(--text-secondary)]">
                      Consistência
                    </div>
                    <div className="font-mono-tabular text-sm font-semibold text-[var(--text-primary)] mt-0.5">
                      {subject.consistencyPercent}%
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[var(--text-secondary)]">
                      Blocos
                    </div>
                    <div className="font-mono-tabular text-sm font-semibold text-[var(--text-primary)] mt-0.5">
                      {subject.sessionsCount}
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between gap-3">
                <TactileButton
                  onClick={() => setSelectedSubjectId(subject.id)}
                  className={`flex-1 px-3.5 rounded-[14px] border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                    isSelected
                      ? 'border-[var(--accent-lime-text)] bg-[var(--accent-lime-soft)] text-[var(--accent-lime-text)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--text-secondary)]'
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
                    className="px-3.5 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] whitespace-nowrap"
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
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="new-subject-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
          />

          <motion.form
            onSubmit={handleSubmit}
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 w-full sm:max-w-md rounded-t-[26px] sm:rounded-[22px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:p-6 shadow-2xl max-h-[90vh] overflow-y-auto safe-pb"
          >
            <div className="flex items-center justify-between pb-4 border-b border-[var(--border-subtle)]">
              <div>
                <h2
                  id="new-subject-title"
                  className="text-lg font-semibold text-[var(--text-primary)]"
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
                className="min-w-[44px] min-h-[44px] rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] flex items-center justify-center text-[var(--text-secondary)]"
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
                  className="w-full min-h-[46px] px-3.5 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-blue)]"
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
                        className={`w-[44px] h-[44px] rounded-[14px] border flex items-center justify-center cursor-pointer transition-transform ${
                          selected
                            ? 'border-[var(--text-primary)] scale-105'
                            : 'border-[var(--border-subtle)]'
                        }`}
                        style={{ backgroundColor: 'var(--bg-elevated)' }}
                      >
                        <span
                          className="w-5 h-5 rounded-full"
                          style={{ backgroundColor: swatch.hex }}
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
                        className={`min-h-[44px] rounded-[14px] border text-sm font-medium cursor-pointer transition-colors ${
                          active
                            ? 'bg-[var(--bg-elevated)] border-[var(--text-primary)] text-[var(--text-primary)]'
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
                className="px-4 rounded-[14px] border border-[var(--border-subtle)] text-sm font-medium text-[var(--text-secondary)]"
              >
                Cancelar
              </TactileButton>
              <TactileButton
                type="submit"
                className="px-5 rounded-[14px] bg-[var(--text-primary)] text-[var(--bg-canvas)] text-sm font-semibold"
              >
                Adicionar Matéria
              </TactileButton>
            </div>
          </motion.form>
        </div>
      )}
    </AnimatePresence>
  );
}
