import { motion } from 'motion/react';
import type { LucideIcon } from 'lucide-react';

export function SwitchControl({
  label,
  checked,
  onToggle,
}: {
  label: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onToggle}
      className="relative min-h-[44px] min-w-[54px] flex items-center px-1 rounded-full cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
    >
      <span
        className={`w-12 h-7 rounded-full transition-colors flex items-center px-1 ${
          checked ? 'bg-[var(--accent-lime)]' : 'bg-[var(--border-subtle)]'
        }`}
      >
        <motion.span
          layout
          transition={{ type: 'spring', stiffness: 450, damping: 32 }}
          className={`w-5 h-5 rounded-full shadow-sm ${
            checked
              ? 'bg-[var(--accent-lime-contrast)] ml-auto'
              : 'bg-[var(--text-secondary)] mr-auto'
          }`}
        />
      </span>
    </button>
  );
}

export function ToggleRow({
  icon: Icon,
  title,
  description,
  checked,
  onToggle,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="bento-subcard px-4 py-3 rounded-[20px] flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        <Icon className="w-[18px] h-[18px] text-[var(--text-secondary)] shrink-0" />
        <div className="min-w-0">
          <div className="text-sm font-medium text-[var(--text-primary)]">
            {title}
          </div>
          <div className="text-xs text-[var(--text-secondary)]">
            {description}
          </div>
        </div>
      </div>

      <SwitchControl label={title} checked={checked} onToggle={onToggle} />
    </div>
  );
}
