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
  className?: string;
}

export function BentoCard({
  children,
  interactive = false,
  className = '',
  ...rest
}: BentoCardProps) {
  return (
    <motion.section
      variants={bentoItemVariants}
      whileHover={interactive ? { y: -2 } : undefined}
      whileTap={interactive ? { scale: 0.975 } : undefined}
      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
      className={`kronos-card p-5 sm:p-6 ${className}`}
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
      className={`min-h-[44px] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-blue)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-canvas)] ${className}`}
      {...rest}
    >
      {children}
    </motion.button>
  );
}
