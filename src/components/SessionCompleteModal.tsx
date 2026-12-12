import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  Minus,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type {
  ActiveTimerState,
  Subject,
  SubjectiveFocusScore,
} from '../types/kronos';
import {
  calculateRealQuality,
  decomposeTimerSeconds,
  formatSecondsClock,
  formatSecondsCompact,
} from '../utils/telemetry';
import { TactileButton } from './MotionPrimitives';

interface SessionCompleteModalProps {
  isOpen: boolean;
  timer: ActiveTimerState;
  subject: Subject;
  initialTotalSeconds: number;
  onSave: (adjustedTotalSeconds: number, subjectiveFocus: SubjectiveFocusScore) => void;
  onDiscard: () => void;
  onBackToFocus: () => void;
}

const FOCUS_RATINGS: {
  score: SubjectiveFocusScore;
  label: string;
  sublabel: string;
}[] = [
  { score: 1, label: '1 • Disperso', sublabel: 'Muitas distrações' },
  { score: 2, label: '2 • Normal', sublabel: 'Ritmo consistente' },
  { score: 3, label: '3 • Flow', sublabel: 'Imersão profunda' },
];

export function SessionCompleteModal({
  isOpen,
  timer,
  subject,
  initialTotalSeconds,
  onSave,
  onDiscard,
  onBackToFocus,
}: SessionCompleteModalProps) {
  const [adjustedSeconds, setAdjustedSeconds] = useState<number>(
    Math.max(1, initialTotalSeconds),
  );
  const [subjectiveFocus, setSubjectiveFocus] =
    useState<SubjectiveFocusScore>(2);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setAdjustedSeconds(Math.max(1, initialTotalSeconds));
      setSubjectiveFocus(2);
      setConfirmDiscard(false);
    }
  }, [isOpen, initialTotalSeconds]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onBackToFocus();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onBackToFocus]);

  const decomposed = useMemo(
    () =>
      decomposeTimerSeconds(timer.mode, timer.targetSeconds, adjustedSeconds),
    [timer.mode, timer.targetSeconds, adjustedSeconds],
  );

  const quality = useMemo(
    () =>
      calculateRealQuality({
        pauseCount: timer.pauseCount,
        shieldBreaks: timer.shieldBreaks,
        overtimeSeconds: decomposed.overtimeSeconds,
        mode: timer.mode,
        subjectiveFocus,
      }),
    [
      timer.pauseCount,
      timer.shieldBreaks,
      timer.mode,
      decomposed.overtimeSeconds,
      subjectiveFocus,
    ],
  );

  const effectiveSeconds = Math.round(adjustedSeconds * quality.realQuality);
  const qualityPercent = Math.round(quality.realQuality * 100);

  const adjustedMinutes = Math.max(1, Math.round(adjustedSeconds / 60));
  const sliderMaxMinutes = Math.max(
    120,
    Math.ceil(initialTotalSeconds / 60) + 30,
  );

  const nudgeSeconds = (deltaSeconds: number) => {
    setAdjustedSeconds((prev) => Math.max(10, prev + deltaSeconds));
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="session-complete-title"
        >
          {/* Solid scrim for zero GPU stall */}
          <div
            onClick={onBackToFocus}
            aria-hidden="true"
            className="fixed inset-0 bg-black/78"
          />

          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="bento-card relative z-10 w-full sm:max-w-lg rounded-t-[28px] sm:rounded-[28px] p-5 sm:p-6 max-h-[92vh] overflow-y-auto safe-pb"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-[var(--border-subtle)]">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{
                      backgroundColor: subject.color,
                      boxShadow: `0 0 8px ${subject.color}`,
                    }}
                    aria-hidden="true"
                  />
                  <span className="text-xs font-semibold text-[var(--text-secondary)] truncate">
                    {subject.name}
                  </span>
                </div>
                <h2
                  id="session-complete-title"
                  className="font-display text-xl font-bold text-[var(--text-primary)] mt-1"
                >
                  Encerrar & Salvar Bloco
                </h2>
              </div>

              <TactileButton
                onClick={onBackToFocus}
                aria-label="Voltar ao cronômetro"
                className="bento-subcard min-w-[44px] min-h-[44px] rounded-[14px] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] shrink-0"
              >
                <X className="w-5 h-5" />
              </TactileButton>
            </div>

            <div className="mt-5 space-y-5">
              {/* Transparent Session Summary */}
              <div className="bento-subcard p-4 rounded-[20px] space-y-3">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-xs font-medium text-[var(--text-secondary)]">
                    Tempo Total da Sessão
                  </span>
                  <span className="font-display-tabular text-3xl font-bold text-accent-gradient">
                    {formatSecondsClock(adjustedSeconds, adjustedSeconds >= 3600)}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-3 border-t border-[var(--border-subtle)]">
                  <div>
                    <div className="text-[11px] text-[var(--text-secondary)]">
                      Tempo Base
                    </div>
                    <div className="font-display-tabular text-sm font-semibold text-[var(--text-primary)] mt-0.5">
                      {formatSecondsClock(decomposed.baseSeconds)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[var(--text-secondary)]">
                      Overtime
                    </div>
                    <div className="font-display-tabular text-sm font-semibold text-[var(--accent-lime-text)] mt-0.5">
                      {decomposed.overtimeSeconds > 0
                        ? `+${formatSecondsClock(decomposed.overtimeSeconds)}`
                        : '00:00'}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-[var(--text-secondary)]">
                      Pausas / ORB
                    </div>
                    <div className="flex items-center gap-1 mt-0.5 text-xs font-semibold">
                      {timer.shieldBreaks === 0 ? (
                        <ShieldCheck className="w-3.5 h-3.5 text-[var(--accent-lime-text)] shrink-0" />
                      ) : (
                        <ShieldAlert className="w-3.5 h-3.5 text-[var(--accent-coral)] shrink-0" />
                      )}
                      <span className="font-display-tabular text-[var(--text-primary)]">
                        {timer.pauseCount}p · {timer.shieldBreaks}q
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Anti-Forgetfulness Time Fine-Tuning */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--text-primary)]">
                    Ajuste Fino Anti-Esquecimento
                  </span>
                  <span className="font-display-tabular text-xs text-[var(--text-secondary)]">
                    {adjustedSeconds < 60
                      ? `${adjustedSeconds}s`
                      : `${adjustedMinutes} min`}
                  </span>
                </div>

                <div className="grid grid-cols-4 gap-2">
                  {[
                    { label: '-5 min', delta: -300, icon: Minus },
                    { label: '-1 min', delta: -60, icon: Minus },
                    { label: '+1 min', delta: 60, icon: Plus },
                    { label: '+5 min', delta: 300, icon: Plus },
                  ].map((btn) => (
                    <button
                      key={btn.label}
                      type="button"
                      onClick={() => nudgeSeconds(btn.delta)}
                      className="bento-subcard min-h-[44px] rounded-[14px] text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--border-specular)] cursor-pointer transition-colors font-display-tabular"
                    >
                      {btn.label}
                    </button>
                  ))}
                </div>

                <input
                  type="range"
                  min={1}
                  max={sliderMaxMinutes}
                  value={Math.min(sliderMaxMinutes, adjustedMinutes)}
                  onChange={(e) =>
                    setAdjustedSeconds(Number(e.target.value) * 60)
                  }
                  aria-label="Ajustar duração final da sessão em minutos"
                  className="w-full accent-[var(--accent-primary)] cursor-pointer h-2 rounded-full"
                />
              </div>

              {/* 1-Tap Subjective Focus Rating */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--text-primary)]">
                    Avaliação de Foco em 1 Toque
                  </span>
                  <span className="text-[11px] text-[var(--text-secondary)]">
                    Peso 30% no Q<sub>real</sub>
                  </span>
                </div>

                <div
                  className="grid grid-cols-3 gap-2"
                  role="radiogroup"
                  aria-label="Qualidade subjetiva de foco"
                >
                  {FOCUS_RATINGS.map((rating) => {
                    const active = subjectiveFocus === rating.score;
                    return (
                      <button
                        key={rating.score}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setSubjectiveFocus(rating.score)}
                        className={`min-h-[60px] p-2.5 rounded-[16px] border text-left flex flex-col justify-between transition-all cursor-pointer ${
                          active
                            ? 'bento-subcard bento-card-glow border-[var(--accent-primary)]'
                            : 'bg-transparent border-[var(--border-subtle)] hover:border-[var(--border-specular)]'
                        }`}
                      >
                        <span className="font-display text-xs font-bold text-[var(--text-primary)]">
                          {rating.label}
                        </span>
                        <span className="text-[10px] text-[var(--text-secondary)] leading-tight mt-1">
                          {rating.sublabel}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Live Q_real Telemetry Preview */}
              <div className="bento-subcard px-4 py-3 rounded-[18px] flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 min-w-0">
                  <Sparkles className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
                  <div className="text-xs text-[var(--text-secondary)]">
                    Qualidade Real (Q<sub>real</sub>)
                    {quality.overtimeBonus > 0 && (
                      <span className="ml-1.5 text-[var(--accent-lime-text)] font-semibold">
                        +3% OT
                      </span>
                    )}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <span className="font-display-tabular text-base font-bold text-[var(--text-primary)]">
                    {qualityPercent}%
                  </span>
                  <span className="mx-1.5 text-[var(--text-secondary)]">·</span>
                  <span className="font-display-tabular text-xs font-semibold text-[var(--accent-lime-text)]">
                    {formatSecondsCompact(effectiveSeconds)} efetivos
                  </span>
                </div>
              </div>
            </div>

            {/* Footer Actions */}
            <div className="mt-6 pt-4 border-t border-[var(--border-subtle)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              {confirmDiscard ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onDiscard}
                    className="min-h-[44px] px-3.5 rounded-[14px] bg-[var(--accent-coral-soft)] text-[var(--accent-coral)] text-xs font-semibold cursor-pointer"
                  >
                    Confirmar descarte
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDiscard(false)}
                    className="min-h-[44px] px-3 rounded-[14px] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    Cancelar
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDiscard(true)}
                  className="min-h-[44px] px-3 rounded-[14px] inline-flex items-center gap-1.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent-coral)] cursor-pointer transition-colors self-start sm:self-auto"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Descartar</span>
                </button>
              )}

              <TactileButton
                onClick={() => onSave(adjustedSeconds, subjectiveFocus)}
                className="min-h-[50px] px-6 rounded-[16px] text-sm font-semibold inline-flex items-center justify-center gap-2"
                style={{
                  background: 'var(--accent-gradient)',
                  color: 'var(--accent-primary-contrast)',
                  boxShadow: '0 10px 26px -8px var(--accent-glow)',
                }}
              >
                <Check className="w-4 h-4 shrink-0" />
                <span>Salvar Sessão</span>
              </TactileButton>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
