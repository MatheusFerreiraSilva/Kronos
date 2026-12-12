import { motion } from 'motion/react';
import { useApp } from '../context/AppContext';
import type { OrbState } from '../types/kronos';
import { formatHoursDecimal } from '../utils/telemetry';

interface OrbMascotProps {
  compact?: boolean;
  stateOverride?: OrbState;
  directiveOverride?: string;
}

const STATE_META: Record<
  OrbState,
  { label: string; compactLabel: string; tone: 'neutral' | 'primary' | 'amber' | 'coral' | 'lime' | 'cyan' }
> = {
  idle: {
    label: 'ORB • Pronto',
    compactLabel: 'Pronto',
    tone: 'neutral',
  },
  focus: {
    label: 'ORB • Foco Profundo',
    compactLabel: 'Modo Foco',
    tone: 'primary',
  },
  grace_period: {
    label: 'ORB • Janela 45s',
    compactLabel: 'Janela 45s',
    tone: 'amber',
  },
  shield_broken: {
    label: 'ORB • Escudo Quebrado',
    compactLabel: 'Escudo Quebrado',
    tone: 'coral',
  },
  overtime_checkin: {
    label: 'ORB • Ainda em foco?',
    compactLabel: 'Heartbeat OT',
    tone: 'cyan',
  },
  goal_completed: {
    label: 'ORB • Meta Concluída',
    compactLabel: 'Meta 100%',
    tone: 'lime',
  },
  dday_alert: {
    label: 'ORB • Alerta Dia D',
    compactLabel: 'Alerta Dia D',
    tone: 'amber',
  },
};

export function OrbMascot({
  compact = false,
  stateOverride,
  directiveOverride,
}: OrbMascotProps) {
  const {
    orbState,
    selectedSubject,
    activeTimerSubject,
    activeTimer,
    criticalDDayAlert,
    activeDDayComputed,
    sessions,
    isGoalReached,
    orbPulseNonce,
    activeAtmosphereMeta,
  } = useApp();

  const resolvedState = stateOverride ?? orbState;
  const meta = STATE_META[resolvedState];

  const eyeColor = (() => {
    switch (meta.tone) {
      case 'lime':
        return '#C8F53B';
      case 'amber':
        return '#F59E0B';
      case 'coral':
        return '#FF4D4D';
      case 'cyan':
        return '#38BDF8';
      case 'primary':
        return 'var(--accent-primary)';
      default:
        return activeAtmosphereMeta.accentSecondary;
    }
  })();

  const rimGlow = (() => {
    switch (meta.tone) {
      case 'lime':
        return 'rgba(200, 245, 59, 0.35)';
      case 'amber':
        return 'rgba(245, 158, 11, 0.34)';
      case 'coral':
        return 'rgba(255, 77, 77, 0.34)';
      case 'cyan':
        return 'rgba(56, 189, 248, 0.35)';
      case 'primary':
        return 'var(--accent-glow)';
      default:
        return 'rgba(255, 255, 255, 0.08)';
    }
  })();

  const directiveText =
    directiveOverride ??
    (() => {
      const subjectLabel = selectedSubject?.name ?? 'Crie sua primeira matéria';
      const activeTimerLabel = activeTimerSubject?.name ?? subjectLabel;
      switch (resolvedState) {
        case 'goal_completed':
          return isGoalReached
            ? 'Meta diária concluída com precisão'
            : `Bloco registrado · ${subjectLabel}`;
        case 'focus':
          return `Em imersão: ${activeTimer ? activeTimerLabel : subjectLabel}`;
        case 'grace_period':
          return 'Consulta externa ativa · retorne em até 45s';
        case 'shield_broken':
          return 'Saída > 45s detectada · foco calibrado';
        case 'overtime_checkin':
          return 'Overtime prolongado · confirme continuidade';
        case 'dday_alert':
          return criticalDDayAlert
            ? `${criticalDDayAlert.subjectName} (-${formatHoursDecimal(criticalDDayAlert.deficitHours)}) · ${criticalDDayAlert.projectTitle}`
            : activeDDayComputed
              ? `${activeDDayComputed.project.title} exige prioridade hoje`
              : 'Projeto Dia D exige prioridade hoje';
        default:
          if (sessions.length === 0 && !activeDDayComputed) {
            return 'Sistema calibrado. Crie uma matéria e inicie seu primeiro bloco de foco.';
          }
          return selectedSubject
            ? `Disciplina em foco: ${selectedSubject.name}`
            : 'Adicione uma matéria para iniciar o foco';
      }
    })();

  if (compact) {
    return (
      <motion.div
        key={`compact-pulse-${orbPulseNonce}-${resolvedState}`}
        initial={orbPulseNonce > 0 ? { scale: 0.94 } : false}
        animate={{ scale: 1 }}
        transition={{ type: 'spring', stiffness: 440, damping: 24 }}
        className="bento-subcard inline-flex items-center gap-2 px-2 sm:px-2.5 py-1.5 rounded-full shrink-0"
        style={{
          boxShadow: `inset 0 1px 0 0 var(--specular-highlight), 0 4px 16px -6px ${rimGlow}`,
        }}
        aria-label={meta.label}
      >
        <OrbCapsuleSvg
          size="sm"
          eyeColor={eyeColor}
          state={resolvedState}
        />
        <span className="hidden sm:inline text-xs font-semibold text-[var(--text-primary)] whitespace-nowrap truncate max-w-[104px]">
          {meta.compactLabel}
        </span>
      </motion.div>
    );
  }

  return (
    <motion.div
      key={`desktop-pulse-${orbPulseNonce}-${resolvedState}`}
      initial={orbPulseNonce > 0 ? { scale: 0.96 } : { opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={
        orbPulseNonce > 0
          ? { type: 'spring', stiffness: 440, damping: 22 }
          : { duration: 0.25, ease: [0.22, 1, 0.36, 1] }
      }
      className="bento-subcard flex items-center gap-3.5 px-4 py-2.5 rounded-[20px] shrink-0"
      style={{
        borderColor:
          resolvedState !== 'idle'
            ? `color-mix(in srgb, ${eyeColor} 38%, transparent)`
            : undefined,
        boxShadow: `inset 0 1px 0 0 var(--specular-highlight), 0 12px 28px -12px ${rimGlow}`,
      }}
    >
      <OrbCapsuleSvg size="md" eyeColor={eyeColor} state={resolvedState} />
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span className="font-display text-sm font-semibold text-[var(--text-primary)] whitespace-nowrap">
            {meta.label}
          </span>
        </div>
        <p className="text-xs text-[var(--text-secondary)] max-w-[280px] leading-snug line-clamp-2">
          {directiveText}
        </p>
      </div>
    </motion.div>
  );
}

function OrbCapsuleSvg({
  size,
  eyeColor,
  state,
}: {
  size: 'sm' | 'md';
  eyeColor: string;
  state: OrbState;
}) {
  const width = size === 'sm' ? 34 : 48;
  const height = size === 'sm' ? 22 : 30;
  const isActive = state !== 'idle';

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
          stroke={isActive ? eyeColor : 'rgba(255,255,255,0.16)'}
          strokeOpacity={isActive ? 0.65 : 1}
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

        {/* 7 Reactive Eye Expressions */}
        {state === 'goal_completed' ? (
          /* Happy curved ^ ^ eyes in Electric Lime */
          <g style={{ filter: `drop-shadow(0 0 4px ${eyeColor})` }}>
            <motion.path
              d="M13.5 17.5C15 13 20 13 21.5 17.5"
              stroke={eyeColor}
              strokeWidth="2.6"
              strokeLinecap="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.35 }}
            />
            <motion.path
              d="M26.5 17.5C28 13 33 13 34.5 17.5"
              stroke={eyeColor}
              strokeWidth="2.6"
              strokeLinecap="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.35 }}
            />
          </g>
        ) : state === 'shield_broken' ? (
          /* Coral >_< angled alert eyes */
          <g style={{ filter: `drop-shadow(0 0 4px ${eyeColor})` }}>
            <path
              d="M14 11.5L19.5 15L14 18.5"
              stroke={eyeColor}
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M34 11.5L28.5 15L34 18.5"
              stroke={eyeColor}
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        ) : state === 'grace_period' ? (
          /* Attentive o_O eyes in Amber */
          <g style={{ filter: `drop-shadow(0 0 4px ${eyeColor})` }}>
            <rect
              x="15.5"
              y="12.5"
              width="4.5"
              height="5"
              rx="2.25"
              fill={eyeColor}
            />
            <motion.rect
              x="27.2"
              y="9.8"
              width="6"
              height="10.2"
              rx="3"
              fill={eyeColor}
              animate={{ scale: [1, 1.08, 1] }}
              transition={{ duration: 1, repeat: Infinity }}
              style={{ transformOrigin: '30.2px 14.9px' }}
            />
          </g>
        ) : state === 'focus' ? (
          /* Half-lidded concentrated focus eyes */
          <g style={{ filter: `drop-shadow(0 0 5px ${eyeColor})` }}>
            <motion.rect
              x="14.5"
              y="12.8"
              width="6.2"
              height="4.4"
              rx="2.2"
              fill={eyeColor}
              animate={{ opacity: [0.85, 1, 0.85] }}
              transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
            />
            <motion.rect
              x="27.3"
              y="12.8"
              width="6.2"
              height="4.4"
              rx="2.2"
              fill={eyeColor}
              animate={{ opacity: [0.85, 1, 0.85] }}
              transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
            />
          </g>
        ) : state === 'overtime_checkin' ? (
          /* Rapid pulsing check-in eyes */
          <g style={{ filter: `drop-shadow(0 0 5px ${eyeColor})` }}>
            <motion.rect
              x="15.2"
              y="11"
              width="5"
              height="8"
              rx="2.5"
              fill={eyeColor}
              animate={{ scaleY: [1, 0.25, 1] }}
              transition={{ duration: 1.1, repeat: Infinity, ease: 'easeInOut' }}
              style={{ transformOrigin: '17.7px 15px' }}
            />
            <motion.rect
              x="27.8"
              y="11"
              width="5"
              height="8"
              rx="2.5"
              fill={eyeColor}
              animate={{ scaleY: [1, 0.25, 1] }}
              transition={{ duration: 1.1, repeat: Infinity, ease: 'easeInOut' }}
              style={{ transformOrigin: '30.3px 15px' }}
            />
          </g>
        ) : state === 'dday_alert' ? (
          /* Wide alert amber eyes */
          <g style={{ filter: `drop-shadow(0 0 4px ${eyeColor})` }}>
            <rect
              x="15"
              y="10.2"
              width="5.5"
              height="9.6"
              rx="2.75"
              fill={eyeColor}
            />
            <rect
              x="27.5"
              y="10.2"
              width="5.5"
              height="9.6"
              rx="2.75"
              fill={eyeColor}
            />
          </g>
        ) : (
          /* Idle: organic blinking geometric pill eyes */
          <>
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
          </>
        )}
      </svg>
    </motion.div>
  );
}
