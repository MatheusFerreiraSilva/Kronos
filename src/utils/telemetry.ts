import type {
  ExamSubjectAllocation,
  PriorityLevel,
  Subject,
} from '../types/kronos';

const PRIORITY_RANK: Record<PriorityLevel, number> = {
  Crítica: 3,
  Média: 2,
  Baixa: 1,
};

export function formatMinutesToClock(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

export function formatHoursCompact(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;
  if (hours === 0) return `${mins}m`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${String(mins).padStart(2, '0')}m`;
}

export interface FocusProgressResult {
  percentage: number;
  clampedRatio: number;
  remainingMinutes: number;
  isGoalReached: boolean;
}

export function calculateFocusProgress(
  studiedMinutes: number,
  goalMinutes: number,
): FocusProgressResult {
  const safeStudied = Math.max(0, studiedMinutes);
  const safeGoal = Math.max(1, goalMinutes);
  const rawRatio = safeStudied / safeGoal;
  const clampedRatio = Math.min(1, Math.max(0, rawRatio));
  const percentage = Math.round(rawRatio * 100);
  const remainingMinutes = Math.max(0, safeGoal - safeStudied);

  return {
    percentage,
    clampedRatio,
    remainingMinutes,
    isGoalReached: safeStudied >= safeGoal,
  };
}

export function toLocalIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysToIso(baseIso: string, daysToAdd: number): string {
  const [y, m, d] = baseIso.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + daysToAdd);
  return toLocalIsoDate(dt);
}

export function getDaysRemaining(
  targetDateIso: string,
  referenceDateIso: string,
): number {
  const [ty, tm, td] = targetDateIso.split('-').map(Number);
  const [ry, rm, rd] = referenceDateIso.split('-').map(Number);
  const targetMs = Date.UTC(ty, (tm || 1) - 1, td || 1);
  const refMs = Date.UTC(ry, (rm || 1) - 1, rd || 1);
  const diffDays = Math.round((targetMs - refMs) / (1000 * 60 * 60 * 24));
  return Math.max(0, diffDays);
}

export function formatCountdownTag(daysRemaining: number): string {
  if (daysRemaining <= 0) return 'Dia D';
  return `D-${daysRemaining}`;
}

export function formatBrazilianShortDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const months = [
    'jan',
    'fev',
    'mar',
    'abr',
    'mai',
    'jun',
    'jul',
    'ago',
    'set',
    'out',
    'nov',
    'dez',
  ];
  return `${String(d).padStart(2, '0')} ${months[m - 1] ?? ''}`;
}

export interface DonutSegment {
  subjectId: string;
  name: string;
  color: string;
  weightPercent: number;
  normalizedRatio: number;
  dashLength: number;
  dashOffset: number;
}

export function computeDonutSegments(
  allocations: ExamSubjectAllocation[],
  subjects: Subject[],
  circumference: number,
  gapLength = 4,
): DonutSegment[] {
  const subjectMap = new Map(subjects.map((s) => [s.id, s]));
  const totalWeight = allocations.reduce(
    (sum, item) => sum + Math.max(0, item.weightPercent),
    0,
  );
  if (totalWeight <= 0 || allocations.length === 0) return [];

  let accumulatedOffset = 0;
  const segments: DonutSegment[] = [];

  for (const item of allocations) {
    const subject = subjectMap.get(item.subjectId);
    if (!subject || item.weightPercent <= 0) continue;

    const normalizedRatio = item.weightPercent / totalWeight;
    const rawArc = normalizedRatio * circumference;
    const effectiveGap = allocations.length > 1 ? Math.min(gapLength, rawArc * 0.25) : 0;
    const dashLength = Math.max(2, rawArc - effectiveGap);
    const dashOffset = accumulatedOffset === 0 ? 0 : -accumulatedOffset;
    accumulatedOffset += rawArc;

    segments.push({
      subjectId: subject.id,
      name: subject.name,
      color: subject.color,
      weightPercent: item.weightPercent,
      normalizedRatio,
      dashLength,
      dashOffset,
    });
  }

  return segments;
}

export function getMomentumLabel(
  studiedMinutes: number,
  goalMinutes: number,
  streakDays: number,
): { label: string; summary: string; tone: 'lime' | 'blue' | 'coral' } {
  const { percentage, isGoalReached } = calculateFocusProgress(
    studiedMinutes,
    goalMinutes,
  );

  if (isGoalReached) {
    return {
      label: 'Meta atingida',
      summary: `${streakDays} dias consecutivos no ritmo`,
      tone: 'lime',
    };
  }
  if (percentage >= 50) {
    return {
      label: 'Momentum estável',
      summary: `${streakDays} dias ativos em sequência`,
      tone: 'blue',
    };
  }
  return {
    label: 'Em aquecimento',
    summary: 'Inicie um bloco para acelerar o ritmo',
    tone: 'coral',
  };
}

export function sortAllocationsByPriority(
  allocations: ExamSubjectAllocation[],
  subjects: Subject[],
): ExamSubjectAllocation[] {
  const subjectMap = new Map(subjects.map((s) => [s.id, s]));
  return [...allocations].sort((a, b) => {
    const subA = subjectMap.get(a.subjectId);
    const subB = subjectMap.get(b.subjectId);
    const rankA = subA ? PRIORITY_RANK[subA.priority] : 0;
    const rankB = subB ? PRIORITY_RANK[subB.priority] : 0;
    if (rankB !== rankA) return rankB - rankA;
    return b.weightPercent - a.weightPercent;
  });
}

export function deriveShortCode(name: string): string {
  const clean = name
    .trim()
    .toUpperCase()
    .replace(/[^A-ZÀ-Ú0-9\s]/g, '');
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'MAT';
  if (parts.length === 1) return parts[0].slice(0, 3);
  return `${parts[0].slice(0, 2)}${parts[1].slice(0, 1)}`;
}

export function validateNewSubjectInput(
  name: string,
  existingSubjects: Subject[],
): { valid: boolean; error?: string; trimmedName: string } {
  const trimmedName = name.trim();
  if (trimmedName.length < 2) {
    return {
      valid: false,
      error: 'Digite pelo menos 2 caracteres para o nome da matéria.',
      trimmedName,
    };
  }
  const duplicate = existingSubjects.some(
    (s) => s.name.toLowerCase() === trimmedName.toLowerCase(),
  );
  if (duplicate) {
    return {
      valid: false,
      error: 'Já existe uma matéria com esse nome.',
      trimmedName,
    };
  }
  return { valid: true, trimmedName };
}

export function validateNewExamInput(
  title: string,
  targetDate: string,
  referenceDateIso: string,
): { valid: boolean; error?: string; trimmedTitle: string } {
  const trimmedTitle = title.trim();
  if (trimmedTitle.length < 3) {
    return {
      valid: false,
      error: 'Informe um título com pelo menos 3 caracteres.',
      trimmedTitle,
    };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(targetDate)) {
    return {
      valid: false,
      error: 'Selecione uma data válida para a prova.',
      trimmedTitle,
    };
  }
  if (targetDate < referenceDateIso) {
    return {
      valid: false,
      error: 'A data do Dia D deve ser hoje ou no futuro.',
      trimmedTitle,
    };
  }
  return { valid: true, trimmedTitle };
}

export function getGreetingByHour(hour: number): string {
  if (hour >= 5 && hour < 12) return 'Bom dia';
  if (hour >= 12 && hour < 18) return 'Boa tarde';
  return 'Boa noite';
}

export type BrandAssetVariant =
  | 'auto'
  | 'dark'
  | 'light'
  | 'lime'
  | 'split'
  | 'pwa';

export type ResolvedBrandKey = 'dark' | 'light' | 'lime' | 'split' | 'pwa';

const BRAND_ASSET_PATHS: Record<ResolvedBrandKey, string> = {
  dark: '/brand/kronos-logo-dark.png',
  light: '/brand/kronos-logo-light.png',
  lime: '/brand/kronos-logo-lime.png',
  split: '/brand/kronos-logo-split.png',
  pwa: '/brand/kronos-icon-pwa.png',
};

export function resolveBrandAsset(
  variant: BrandAssetVariant,
  theme: 'dark' | 'light',
  isGoalReached: boolean,
): { key: ResolvedBrandKey; src: string; isDarkBackdrop: boolean } {
  let key: ResolvedBrandKey;
  if (variant === 'auto') {
    if (isGoalReached) {
      key = 'lime';
    } else {
      key = theme === 'light' ? 'light' : 'dark';
    }
  } else {
    key = variant;
  }

  return {
    key,
    src: BRAND_ASSET_PATHS[key],
    isDarkBackdrop: key !== 'light',
  };
}

export function getThemeMetaColor(theme: 'dark' | 'light'): string {
  return theme === 'light' ? '#F4F5F7' : '#0D0D0F';
}

export function formatDynamicTitle(
  focusPreview: { durationMinutes: number | null; modeLabel: string } | null,
  subjectName: string,
): string {
  if (!focusPreview) {
    return 'KRONOS • Cockpit';
  }
  const clockTag =
    focusPreview.durationMinutes !== null
      ? `${String(focusPreview.durationMinutes).padStart(2, '0')}:00`
      : 'Livre';
  return `⏱ ${clockTag} • ${subjectName} — KRONOS`;
}

