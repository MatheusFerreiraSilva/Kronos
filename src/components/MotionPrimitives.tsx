import { motion, type HTMLMotionProps } from 'motion/react';
import type { ReactNode } from 'react';

export const bentoContainerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.05,
    },
  },
};

export const bentoItemVariants = {
  hidden: { opacity: 0, y: 12 },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.24,
      ease: [0.22, 1, 0.36, 1] as [number, number, number, number],
    },
  },
};

interface BentoCardProps extends HTMLMotionProps<'section'> {
  children: ReactNode;
  interactive?: boolean;
  variant?: 'default' | 'glow' | 'hero';
  className?: string;
}

export function BentoCard({
  children,
  interactive = false,
  variant = 'default',
  className = '',
  ...rest
}: BentoCardProps) {
  const variantClass =
    variant === 'hero'
      ? 'bento-hero-accent'
      : variant === 'glow'
        ? 'bento-card bento-card-glow'
        : 'bento-card';

  return (
    <motion.section
      variants={bentoItemVariants}
      whileHover={
        interactive
          ? {
              y: -3,
              transition: { duration: 0.2, ease: [0.22, 1, 0.36, 1] },
            }
          : undefined
      }
      whileTap={interactive ? { scale: 0.98 } : undefined}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      className={`${variantClass} ${interactive ? 'bento-card-interactive' : ''} rounded-[28px] p-5 sm:p-6 ${className}`}
      {...rest}
    >
      {children}
    </motion.section>
  );
}

interface TactileButtonProps extends HTMLMotionProps<'button'> {
  children: ReactNode;
  className?: string;
}

export function TactileButton({
  children,
  className = '',
  type = 'button',
  ...rest
}: TactileButtonProps) {
  return (
    <motion.button
      type={type}
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.975 }}
      transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
      className={`min-h-[44px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-canvas)] ${className}`}
      {...rest}
    >
      {children}
    </motion.button>
  );
}
