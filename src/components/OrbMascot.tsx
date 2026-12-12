import { motion } from 'motion/react';
import { useApp } from '../context/AppContext';

interface OrbMascotProps {
  compact?: boolean;
}

export function OrbMascot({ compact = false }: OrbMascotProps) {
  const {
    focusPreview,
    selectedSubject,
    isGoalReached,
    orbPulseNonce,
    activeAtmosphereMeta,
  } = useApp();

  const statusText = isGoalReached
    ? 'ORB • Meta 100%'
    : focusPreview
      ? `ORB • ${focusPreview.modeLabel}`
      : 'ORB • Pronto';

  const eyeColor = isGoalReached
    ? 'var(--accent-lime)'
    : focusPreview
      ? 'var(--accent-primary)'
      : activeAtmosphereMeta.accentSecondary;

  const rimGlow = isGoalReached
    ? 'rgba(200, 245, 59, 0.35)'
    : focusPreview
      ? 'var(--accent-glow)'
      : 'rgba(255, 255, 255, 0.08)';

  if (compact) {
    return (
      <motion.div
        key={`compact-pulse-${orbPulseNonce}`}
        initial={orbPulseNonce > 0 ? { scale: 0.94 } : false}
        animate={{ scale: 1 }}
        transition={{ type: 'spring', stiffness: 440, damping: 24 }}
        className="bento-subcard inline-flex items-center gap-2 px-2.5 py-1.5 rounded-full min-w-0"
        style={{
          boxShadow: `inset 0 1px 0 0 var(--specular-highlight), 0 4px 16px -6px ${rimGlow}`,
        }}
        aria-label={statusText}
      >
        <OrbCapsuleSvg size="sm" eyeColor={eyeColor} active={Boolean(focusPreview || isGoalReached)} />
        <span className="text-[11px] sm:text-xs font-semibold text-[var(--text-primary)] whitespace-nowrap truncate max-w-[96px]">
          {isGoalReached
            ? 'Meta 100%'
            : focusPreview
              ? 'Modo Foco'
              : 'Pronto'}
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
      className="bento-subcard flex items-center gap-3.5 px-4 py-2.5 rounded-[20px] shrink-0"
      style={{
        borderColor:
          isGoalReached || focusPreview
            ? 'color-mix(in srgb, var(--accent-primary) 38%, transparent)'
            : undefined,
        boxShadow: `inset 0 1px 0 0 var(--specular-highlight), 0 12px 28px -12px ${rimGlow}`,
      }}
    >
      <OrbCapsuleSvg
        size="md"
        eyeColor={eyeColor}
        active={Boolean(focusPreview || isGoalReached)}
      />
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span className="font-display text-sm font-semibold text-[var(--text-primary)] whitespace-nowrap">
            {statusText}
          </span>
        </div>
        <p className="text-xs text-[var(--text-secondary)] truncate max-w-[230px]">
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
  active,
}: {
  size: 'sm' | 'md';
  eyeColor: string;
  active: boolean;
}) {
  const width = size === 'sm' ? 34 : 48;
  const height = size === 'sm' ? 22 : 30;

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
        viewBox="0 0 48 30"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id="orbShellGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#262833" />
            <stop offset="100%" stopColor="#0E0F14" />
          </linearGradient>
          <linearGradient id="orbGlassGrad" x1="50%" y1="0%" x2="50%" y2="100%">
            <stop offset="0%" stopColor="#12141B" />
            <stop offset="100%" stopColor="#050608" />
          </linearGradient>
        </defs>

        {/* Outer metallic/glass bezel */}
        <rect
          x="1"
          y="1"
          width="46"
          height="28"
          rx="14"
          fill="url(#orbShellGrad)"
          stroke={active ? eyeColor : 'rgba(255,255,255,0.16)'}
          strokeOpacity={active ? 0.65 : 1}
          strokeWidth="1.25"
        />

        {/* Smoked glass visor */}
        <rect
          x="4.5"
          y="4.5"
          width="39"
          height="21"
          rx="10.5"
          fill="url(#orbGlassGrad)"
        />

        {/* Top internal specular highlight */}
        <path
          d="M11 6.2H37"
          stroke="rgba(255,255,255,0.28)"
          strokeWidth="1"
          strokeLinecap="round"
        />

        {/* Luminous Eyes with neon drop-shadow */}
        <motion.rect
          x="15.5"
          y="11"
          width="4.8"
          height="8"
          rx="2.4"
          fill={eyeColor}
          style={{
            transformOrigin: '17.9px 15px',
            filter: `drop-shadow(0 0 4px ${eyeColor})`,
          }}
          animate={{ scaleY: [1, 1, 0.12, 1, 1] }}
          transition={{
            duration: 4.2,
            repeat: Infinity,
            times: [0, 0.88, 0.92, 0.96, 1],
            ease: 'easeInOut',
          }}
        />
        <motion.rect
          x="27.7"
          y="11"
          width="4.8"
          height="8"
          rx="2.4"
          fill={eyeColor}
          style={{
            transformOrigin: '30.1px 15px',
            filter: `drop-shadow(0 0 4px ${eyeColor})`,
          }}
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
