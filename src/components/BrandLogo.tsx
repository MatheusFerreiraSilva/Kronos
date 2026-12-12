import { AnimatePresence, motion } from 'motion/react';
import { useApp } from '../context/AppContext';
import {
  resolveBrandAsset,
  type BrandAssetVariant,
} from '../utils/telemetry';

export interface BrandLogoProps {
  variant?: BrandAssetVariant;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  interactive?: boolean;
  showWordmark?: boolean;
  onClick?: () => void;
  className?: string;
}

const SIZE_DIMENSIONS: Record<
  NonNullable<BrandLogoProps['size']>,
  { px: number; radiusClass: string }
> = {
  sm: { px: 28, radiusClass: 'rounded-lg' },
  md: { px: 36, radiusClass: 'rounded-xl' },
  lg: { px: 56, radiusClass: 'rounded-2xl' },
  xl: { px: 88, radiusClass: 'rounded-[22px]' },
};

export function BrandLogo({
  variant = 'auto',
  size = 'md',
  interactive = false,
  showWordmark = false,
  onClick,
  className = '',
}: BrandLogoProps) {
  const {
    theme,
    isGoalReached,
    focusPreview,
    setActiveTab,
    triggerOrbPulse,
  } = useApp();

  const resolved = resolveBrandAsset(variant, theme, isGoalReached);
  const { px, radiusClass } = SIZE_DIMENSIONS[size];
  const isLimeActive = resolved.key === 'lime';
  const isSplit = resolved.key === 'split';

  const microStatus = isGoalReached
    ? 'Meta 100%'
    : focusPreview
      ? 'Modo Foco'
      : 'ORB Pronto';

  const handleActivate = () => {
    setActiveTab('hoje');
    triggerOrbPulse();
    onClick?.();
  };

  const emblem = (
    <div
      className="relative shrink-0 flex items-center justify-center"
      style={{ width: px, height: px }}
    >
      {/* Radial Electric Lime pulse when Daily Goal reaches 100% */}
      <AnimatePresence>
        {isLimeActive && (
          <motion.span
            key="lime-pulse-ring"
            initial={{ opacity: 0.75, scale: 0.88 }}
            animate={{
              opacity: [0.65, 0, 0],
              scale: [0.95, 1.48, 1.52],
            }}
            exit={{ opacity: 0 }}
            transition={{
              duration: 1.8,
              repeat: Infinity,
              repeatDelay: 0.9,
              ease: [0.22, 1, 0.36, 1],
            }}
            className={`absolute inset-0 ${radiusClass} pointer-events-none`}
            style={{
              boxShadow: '0 0 0 2px #C8F53B',
            }}
            aria-hidden="true"
          />
        )}
      </AnimatePresence>

      <AnimatePresence mode="wait" initial={isSplit}>
        {isSplit ? (
          <motion.img
            key="split"
            src={resolved.src}
            alt="KRONOS"
            width={px}
            height={px}
            initial={{ clipPath: 'inset(0 50% 0 50%)', opacity: 0.6 }}
            animate={{ clipPath: 'inset(0 0% 0 0%)', opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className={`w-full h-full ${radiusClass} overflow-hidden select-none object-cover ring-1 ring-white/10`}
            draggable={false}
          />
        ) : (
          <motion.img
            key={resolved.key}
            src={resolved.src}
            alt="KRONOS"
            width={px}
            height={px}
            initial={
              isLimeActive
                ? { opacity: 0, scale: 0.82 }
                : { opacity: 0, scale: 0.9, rotate: -6 }
            }
            animate={{ opacity: 1, scale: 1, rotate: 0 }}
            exit={{ opacity: 0, scale: 0.9, rotate: 6 }}
            transition={
              isLimeActive
                ? { type: 'spring', stiffness: 420, damping: 24 }
                : { duration: 0.22, ease: [0.22, 1, 0.36, 1] }
            }
            className={`w-full h-full ${radiusClass} overflow-hidden select-none object-cover ${
              resolved.isDarkBackdrop
                ? 'ring-1 ring-white/10'
                : 'ring-1 ring-black/10'
            }`}
            draggable={false}
          />
        )}
      </AnimatePresence>
    </div>
  );

  const content = (
    <>
      {emblem}
      {showWordmark && (
        <div className="min-w-0 text-left">
          <div className="flex items-center gap-2">
            <span className="text-base sm:text-[17px] font-bold tracking-[0.18em] text-[var(--text-primary)] whitespace-nowrap leading-none">
              KRONOS
            </span>
          </div>
          <span
            className="hidden sm:inline-block text-[10px] font-medium tracking-wide mt-1 whitespace-nowrap"
            style={{
              color: isGoalReached
                ? 'var(--accent-lime-text)'
                : focusPreview
                  ? 'var(--accent-coral)'
                  : 'var(--text-secondary)',
            }}
          >
            {microStatus}
          </span>
        </div>
      )}
    </>
  );

  if (interactive) {
    return (
      <motion.button
        type="button"
        onClick={handleActivate}
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.94 }}
        transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
        aria-label="KRONOS — Voltar para Hoje e pulsar ORB"
        className={`inline-flex items-center gap-2.5 min-h-[44px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-blue)] rounded-xl ${className}`}
      >
        {content}
      </motion.button>
    );
  }

  return (
    <div className={`inline-flex items-center gap-2.5 ${className}`}>
      {content}
    </div>
  );
}
