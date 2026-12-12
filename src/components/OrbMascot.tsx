import { motion } from 'motion/react';
import { useApp } from '../context/AppContext';

interface OrbMascotProps {
  compact?: boolean;
}

export function OrbMascot({ compact = false }: OrbMascotProps) {
  const { focusPreview, selectedSubject, isGoalReached, orbPulseNonce } =
    useApp();

  const statusText = isGoalReached
    ? 'ORB • Meta 100%'
    : focusPreview
      ? `ORB • ${focusPreview.modeLabel}`
      : 'ORB • Pronto';

  const eyeColor = isGoalReached
    ? 'var(--accent-lime)'
    : focusPreview
      ? 'var(--accent-coral)'
      : 'var(--accent-lime)';

  if (compact) {
    return (
      <motion.div
        key={`compact-pulse-${orbPulseNonce}`}
        initial={orbPulseNonce > 0 ? { scale: 0.94 } : false}
        animate={{ scale: 1 }}
        transition={{ type: 'spring', stiffness: 440, damping: 24 }}
        className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
        aria-label={statusText}
      >
        <OrbCapsuleSvg size="sm" eyeColor={eyeColor} />
        <span className="text-xs font-medium text-[var(--text-primary)] whitespace-nowrap">
          {isGoalReached
            ? 'ORB • 100%'
            : focusPreview
              ? 'ORB • Modo Foco'
              : 'ORB • Pronto'}
        </span>
      </motion.div>
    );
  }

  return (
    <motion.div
      key={`desktop-pulse-${orbPulseNonce}`}
      initial={orbPulseNonce > 0 ? { scale: 0.95 } : { opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={
        orbPulseNonce > 0
          ? { type: 'spring', stiffness: 440, damping: 22 }
          : { duration: 0.25, ease: [0.22, 1, 0.36, 1] }
      }
      className="flex items-center gap-3.5 px-4 py-2.5 rounded-[18px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] shrink-0"
    >
      <OrbCapsuleSvg size="md" eyeColor={eyeColor} />
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-[var(--text-primary)] whitespace-nowrap">
            {statusText}
          </span>
        </div>
        <p className="text-xs text-[var(--text-secondary)] truncate max-w-[220px]">
          {isGoalReached
            ? 'Meta diária concluída com precisão'
            : focusPreview
              ? `${selectedSubject.name} em preparação`
              : `Disciplina em foco: ${selectedSubject.name}`}
        </p>
      </div>
    </motion.div>
  );
}

function OrbCapsuleSvg({
  size,
  eyeColor,
}: {
  size: 'sm' | 'md';
  eyeColor: string;
}) {
  const width = size === 'sm' ? 32 : 44;
  const height = size === 'sm' ? 20 : 28;

  return (
    <motion.div
      animate={{ y: [0, -1.5, 0] }}
      transition={{ duration: 3.6, repeat: Infinity, ease: 'easeInOut' }}
      className="shrink-0 flex items-center justify-center"
      aria-hidden="true"
    >
      <svg
        width={width}
        height={height}
        viewBox="0 0 44 28"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <rect
          x="1"
          y="1"
          width="42"
          height="26"
          rx="13"
          fill="var(--bg-elevated)"
          stroke="var(--border-subtle)"
          strokeWidth="1.5"
        />
        <rect x="5" y="5" width="34" height="18" rx="9" fill="#09090B" />
        <motion.rect
          x="14"
          y="10.5"
          width="4.5"
          height="7"
          rx="2.25"
          fill={eyeColor}
          style={{ transformOrigin: '16.25px 14px' }}
          animate={{ scaleY: [1, 1, 0.12, 1, 1] }}
          transition={{
            duration: 4.2,
            repeat: Infinity,
            times: [0, 0.88, 0.92, 0.96, 1],
            ease: 'easeInOut',
          }}
        />
        <motion.rect
          x="25.5"
          y="10.5"
          width="4.5"
          height="7"
          rx="2.25"
          fill={eyeColor}
          style={{ transformOrigin: '27.75px 14px' }}
          animate={{ scaleY: [1, 1, 0.12, 1, 1] }}
          transition={{
            duration: 4.2,
            repeat: Infinity,
            times: [0, 0.88, 0.92, 0.96, 1],
            ease: 'easeInOut',
          }}
        />
      </svg>
    </motion.div>
  );
}
