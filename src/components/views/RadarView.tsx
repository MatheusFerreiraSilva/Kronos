import { AnimatePresence, motion } from 'motion/react';
import { Gauge, Sparkles, Sun, TrendingUp } from 'lucide-react';
import { useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  CIRCADIAN_DAYS,
  CIRCADIAN_TIME_BANDS,
} from '../../data/seedData';
import type { CircadianSlot } from '../../types/kronos';
import { formatHoursCompact } from '../../utils/telemetry';
import { BentoCard, bentoContainerVariants } from '../MotionPrimitives';

export function RadarView() {
  const { subjects, circadianSlots } = useApp();

  // Default inspected slot: Wednesday 09-12h (Golden Window peak)
  const defaultSlot =
    circadianSlots.find((s) => s.dayIndex === 2 && s.bandIndex === 1) ??
    circadianSlots[0];
  const [selectedSlot, setSelectedSlot] = useState<CircadianSlot>(defaultSlot);

  const sortedConsistency = [...subjects].sort(
    (a, b) => b.consistencyPercent - a.consistencyPercent,
  );

  const totalWeeklyMinutes = subjects.reduce(
    (sum, s) => sum + s.weeklyMinutes,
    0,
  );
  const totalSessions = subjects.reduce((sum, s) => sum + s.sessionsCount, 0);
  const avgBlockMinutes =
    totalSessions > 0 ? Math.round(totalWeeklyMinutes / totalSessions) : 0;

  return (
    <motion.div
      variants={bentoContainerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-6"
    >
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <p className="text-xs font-medium text-[var(--text-secondary)]">
            Padrões circadianos e aderência semanal
          </p>
          <h1 className="font-display text-2xl sm:text-[32px] font-bold text-[var(--text-primary)] mt-1 leading-tight">
            Radar · Analytics
          </h1>
        </div>
        <span className="text-xs text-[var(--text-secondary)]">
          Últimos 7 dias consolidados
        </span>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
        {/* Card 1: Janela de Ouro (Hero Accent Card) */}
        <BentoCard
          variant="hero"
          className="lg:col-span-5 relative overflow-hidden flex flex-col justify-between"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-14 -right-14 w-48 h-48 rounded-full opacity-80"
            style={{
              background:
                'radial-gradient(circle, var(--accent-glow) 0%, transparent 70%)',
            }}
          />

          <div className="relative z-10">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--text-secondary)]">
                Janela de Ouro
              </span>
              <span
                className="w-9 h-9 rounded-full flex items-center justify-center"
                style={{
                  backgroundColor: 'var(--accent-lime-soft)',
                  color: 'var(--accent-lime-text)',
                }}
              >
                <Sun className="w-4 h-4" />
              </span>
            </div>

            <div className="mt-5">
              <div className="font-display-tabular text-4xl sm:text-[42px] font-bold leading-none text-accent-gradient">
                08:00 – 10:30
              </div>
              <p className="text-xs text-[var(--text-secondary)] mt-2.5 leading-relaxed">
                Seu pico cognitivo acontece no segundo bloco da manhã, com menor
                fragmentação entre sessões.
              </p>
            </div>
          </div>

          <div className="relative z-10 mt-6 pt-4 border-t border-[var(--border-subtle)] grid grid-cols-2 gap-4">
            <div>
              <span className="text-xs text-[var(--text-secondary)]">
                Retenção estimada
              </span>
              <div className="font-display-tabular text-2xl font-bold text-[var(--accent-lime-text)] mt-0.5">
                94%
              </div>
            </div>
            <div>
              <span className="text-xs text-[var(--text-secondary)]">
                Janela secundária
              </span>
              <div className="font-display-tabular text-lg font-bold text-[var(--text-primary)] mt-1">
                16:00 – 17:30
              </div>
            </div>
          </div>
        </BentoCard>

        {/* Card 2: Heatmap Circadiano (7 dias x 6 faixas horárias) */}
        <BentoCard className="lg:col-span-7 flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                Heatmap Circadiano
              </h2>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Intensidade de estudo sincronizada à atmosfera ativa
              </p>
            </div>

            <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)]">
              <span>Menor</span>
              {[0, 1, 2, 3, 4].map((level) => (
                <span
                  key={level}
                  className="w-3.5 h-3.5 rounded-[5px] border border-[var(--border-subtle)]"
                  style={{
                    backgroundColor: getHeatmapCellBg(level as 0 | 1 | 2 | 3 | 4),
                  }}
                  aria-hidden="true"
                />
              ))}
              <span>Maior</span>
            </div>
          </div>

          {/* Matrix */}
          <div className="mt-4 overflow-x-auto pb-1">
            <div className="min-w-[300px]">
              {/* Day Header Row */}
              <div className="grid grid-cols-[54px_repeat(7,minmax(0,1fr))] gap-1.5 mb-1.5">
                <div />
                {CIRCADIAN_DAYS.map((day) => (
                  <div
                    key={day}
                    className="text-center text-[11px] font-semibold text-[var(--text-secondary)]"
                  >
                    {day}
                  </div>
                ))}
              </div>

              {/* Band Rows */}
              <div className="space-y-1.5">
                {CIRCADIAN_TIME_BANDS.map((bandLabel, bandIdx) => (
                  <div
                    key={bandLabel}
                    className="grid grid-cols-[54px_repeat(7,minmax(0,1fr))] gap-1.5 items-center"
                  >
                    <span className="font-display-tabular text-[11px] text-[var(--text-secondary)] whitespace-nowrap">
                      {bandLabel}
                    </span>

                    {CIRCADIAN_DAYS.map((dayLabel, dayIdx) => {
                      const slot = circadianSlots.find(
                        (c) => c.dayIndex === dayIdx && c.bandIndex === bandIdx,
                      );
                      if (!slot) return null;
                      const isSelected =
                        selectedSlot.dayIndex === dayIdx &&
                        selectedSlot.bandIndex === bandIdx;

                      return (
                        <button
                          key={`${dayIdx}-${bandIdx}`}
                          type="button"
                          onMouseEnter={() => setSelectedSlot(slot)}
                          onFocus={() => setSelectedSlot(slot)}
                          onClick={() => setSelectedSlot(slot)}
                          aria-label={`${dayLabel} ${bandLabel}: ${slot.minutes} minutos, qualidade ${slot.focusQuality}%`}
                          className={`h-9 w-full rounded-md border transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] ${
                            isSelected
                              ? 'border-[var(--text-primary)] scale-[1.04]'
                              : 'border-[var(--border-subtle)] hover:scale-[1.03]'
                          }`}
                          style={{
                            backgroundColor: getHeatmapCellBg(slot.intensity),
                            boxShadow: isSelected
                              ? '0 0 12px var(--accent-glow)'
                              : undefined,
                          }}
                        />
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Animated Floating-Style Telemetry Tooltip Readout */}
          <div className="mt-4">
            <AnimatePresence mode="wait">
              <motion.div
                key={`${selectedSlot.dayIndex}-${selectedSlot.bandIndex}`}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                className="bento-subcard px-3.5 py-2.5 rounded-[16px] flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{
                      backgroundColor: getHeatmapCellBg(selectedSlot.intensity),
                      border: '1px solid var(--border-specular)',
                    }}
                    aria-hidden="true"
                  />
                  <span className="font-semibold text-[var(--text-primary)]">
                    {CIRCADIAN_DAYS[selectedSlot.dayIndex]} ·{' '}
                    <span className="font-display-tabular">
                      {CIRCADIAN_TIME_BANDS[selectedSlot.bandIndex]}
                    </span>
                  </span>
                </div>
                <span className="font-display-tabular text-[var(--text-secondary)]">
                  {selectedSlot.minutes > 0
                    ? `${selectedSlot.minutes} min registrados · Qualidade ${selectedSlot.focusQuality}%`
                    : 'Sem sessões nesta janela'}
                </span>
              </motion.div>
            </AnimatePresence>
          </div>
        </BentoCard>

        {/* Card 3: Consistência por Matéria */}
        <BentoCard className="lg:col-span-7">
          <div className="flex items-center justify-between gap-3 pb-4 border-b border-[var(--border-subtle)]">
            <div>
              <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                Consistência por Matéria
              </h2>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Regularidade de cumprimento dos blocos planejados
              </p>
            </div>
            <TrendingUp className="w-4 h-4 text-[var(--text-secondary)] shrink-0" />
          </div>

          <div className="mt-4 space-y-4">
            {sortedConsistency.map((subject) => (
              <div key={subject.id} className="space-y-2">
                <div className="flex items-center justify-between gap-3 text-sm">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{
                        backgroundColor: subject.color,
                        boxShadow: `0 0 8px ${subject.color}88`,
                      }}
                      aria-hidden="true"
                    />
                    <span className="font-medium text-[var(--text-primary)] truncate">
                      {subject.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0 font-display-tabular text-xs">
                    <span className="text-[var(--text-secondary)]">
                      {formatHoursCompact(subject.weeklyMinutes)}
                    </span>
                    <span className="font-bold text-[var(--text-primary)] w-10 text-right">
                      {subject.consistencyPercent}%
                    </span>
                  </div>
                </div>
                <div className="h-2.5 rounded-full bg-[var(--bg-canvas)] border border-[var(--border-subtle)] overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${subject.consistencyPercent}%` }}
                    transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                    className="h-full rounded-full"
                    style={{
                      background: `linear-gradient(90deg, ${subject.color}cc 0%, ${subject.color} 100%)`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </BentoCard>

        {/* Card 4: Métricas de Eficiência */}
        <BentoCard className="lg:col-span-5 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2 pb-4 border-b border-[var(--border-subtle)]">
            <div>
              <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                Métricas de Eficiência
              </h2>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Sinais objetivos de profundidade cognitiva
              </p>
            </div>
            <Gauge className="w-4 h-4 text-[var(--text-secondary)] shrink-0" />
          </div>

          <div className="space-y-2.5 my-3">
            <div className="bento-subcard p-3.5 rounded-[18px] flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-medium text-[var(--text-primary)]">
                  Duração média do bloco
                </div>
                <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Intervalo ideal para Deep Work
                </div>
              </div>
              <span className="font-display-tabular text-xl font-bold text-[var(--text-primary)] shrink-0">
                {avgBlockMinutes} min
              </span>
            </div>

            <div className="bento-subcard p-3.5 rounded-[18px] flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-medium text-[var(--text-primary)]">
                  Aderência à meta semanal
                </div>
                <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Dias acima de 80% do alvo
                </div>
              </div>
              <span className="font-display-tabular text-xl font-bold text-[var(--accent-lime-text)] shrink-0">
                87%
              </span>
            </div>

            <div className="bento-subcard p-3.5 rounded-[18px] flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-medium text-[var(--text-primary)]">
                  Sessões concluídas
                </div>
                <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Total nesta semana ativa
                </div>
              </div>
              <span className="font-display-tabular text-xl font-bold text-[var(--accent-primary)] shrink-0">
                {totalSessions} blocos
              </span>
            </div>
          </div>

          <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center gap-2 text-xs text-[var(--text-secondary)]">
            <Sparkles className="w-3.5 h-3.5 text-[var(--accent-violet)] shrink-0" />
            <span>
              Blocos entre 45 e 55 minutos geram menor fadiga residual.
            </span>
          </div>
        </BentoCard>
      </div>
    </motion.div>
  );
}

function getHeatmapCellBg(intensity: 0 | 1 | 2 | 3 | 4): string {
  switch (intensity) {
    case 0:
      return 'var(--bg-elevated)';
    case 1:
      return 'var(--heatmap-1)';
    case 2:
      return 'var(--heatmap-2)';
    case 3:
      return 'var(--heatmap-3)';
    case 4:
      return 'var(--heatmap-4)';
  }
}
