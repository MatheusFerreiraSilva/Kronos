import { motion } from 'motion/react';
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
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)] mt-1">
            Radar · Analytics
          </h1>
        </div>
        <span className="text-xs text-[var(--text-secondary)]">
          Últimos 7 dias consolidados
        </span>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
        {/* Card 1: Janela de Ouro */}
        <BentoCard className="lg:col-span-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[var(--text-secondary)]">
                Janela de Ouro
              </span>
              <Sun className="w-4 h-4 text-[var(--accent-lime-text)]" />
            </div>

            <div className="mt-4">
              <div className="font-mono-tabular text-3xl sm:text-4xl font-bold tracking-tight text-[var(--text-primary)]">
                08:00 – 10:30
              </div>
              <p className="text-xs text-[var(--text-secondary)] mt-1.5 leading-relaxed">
                Seu pico cognitivo acontece no segundo bloco da manhã, com menor
                fragmentação entre sessões.
              </p>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-[var(--border-subtle)] grid grid-cols-2 gap-4">
            <div>
              <span className="text-xs text-[var(--text-secondary)]">
                Retenção estimada
              </span>
              <div className="font-mono-tabular text-xl font-bold text-[var(--accent-lime-text)] mt-0.5">
                94%
              </div>
            </div>
            <div>
              <span className="text-xs text-[var(--text-secondary)]">
                Janela secundária
              </span>
              <div className="font-mono-tabular text-base font-semibold text-[var(--text-primary)] mt-1">
                16:00 – 17:30
              </div>
            </div>
          </div>
        </BentoCard>

        {/* Card 2: Heatmap Circadiano (7 dias x 6 faixas horárias) */}
        <BentoCard className="lg:col-span-7 flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Heatmap Circadiano
              </h2>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Intensidade de estudo por dia e faixa horária
              </p>
            </div>

            <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)]">
              <span>Menor</span>
              {[0, 1, 2, 3, 4].map((level) => (
                <span
                  key={level}
                  className="w-3 h-3 rounded-[4px] border border-[var(--border-subtle)]"
                  style={{ backgroundColor: getHeatmapCellBg(level as 0 | 1 | 2 | 3 | 4) }}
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
                    className="text-center text-[11px] font-medium text-[var(--text-secondary)]"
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
                    <span className="font-mono-tabular text-[11px] text-[var(--text-secondary)] whitespace-nowrap">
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
                          className={`h-9 w-full rounded-[9px] border transition-transform cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-blue)] ${
                            isSelected
                              ? 'border-[var(--text-primary)] scale-[1.03]'
                              : 'border-[var(--border-subtle)] hover:scale-[1.03]'
                          }`}
                          style={{
                            backgroundColor: getHeatmapCellBg(slot.intensity),
                          }}
                        />
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Live Inspected Slot Readout */}
          <div className="mt-4 pt-3 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-medium text-[var(--text-primary)]">
              {CIRCADIAN_DAYS[selectedSlot.dayIndex]} ·{' '}
              <span className="font-mono-tabular">
                {CIRCADIAN_TIME_BANDS[selectedSlot.bandIndex]}
              </span>
            </span>
            <span className="font-mono-tabular text-[var(--text-secondary)]">
              {selectedSlot.minutes > 0
                ? `${selectedSlot.minutes} min registrados · Qualidade ${selectedSlot.focusQuality}%`
                : 'Sem sessões nesta janela'}
            </span>
          </div>
        </BentoCard>

        {/* Card 3: Consistência por Matéria */}
        <BentoCard className="lg:col-span-7">
          <div className="flex items-center justify-between gap-3 pb-4 border-b border-[var(--border-subtle)]">
            <div>
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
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
              <div key={subject.id} className="space-y-1.5">
                <div className="flex items-center justify-between gap-3 text-sm">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: subject.color }}
                      aria-hidden="true"
                    />
                    <span className="font-medium text-[var(--text-primary)] truncate">
                      {subject.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0 font-mono-tabular text-xs">
                    <span className="text-[var(--text-secondary)]">
                      {formatHoursCompact(subject.weeklyMinutes)}
                    </span>
                    <span className="font-semibold text-[var(--text-primary)] w-9 text-right">
                      {subject.consistencyPercent}%
                    </span>
                  </div>
                </div>
                <div className="h-2 rounded-full bg-[var(--bg-elevated)] border border-[var(--border-subtle)] overflow-hidden">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${subject.consistencyPercent}%` }}
                    transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                    className="h-full rounded-full"
                    style={{ backgroundColor: subject.color }}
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
              <h2 className="text-base font-semibold text-[var(--text-primary)]">
                Métricas de Eficiência
              </h2>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                Sinais objetivos de profundidade cognitiva
              </p>
            </div>
            <Gauge className="w-4 h-4 text-[var(--text-secondary)] shrink-0" />
          </div>

          <div className="divide-y divide-[var(--border-subtle)] my-2">
            <div className="py-3.5 flex items-baseline justify-between gap-4">
              <div>
                <div className="text-sm font-medium text-[var(--text-primary)]">
                  Duração média do bloco
                </div>
                <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Intervalo ideal para Deep Work
                </div>
              </div>
              <span className="font-mono-tabular text-xl font-bold text-[var(--text-primary)]">
                {avgBlockMinutes} min
              </span>
            </div>

            <div className="py-3.5 flex items-baseline justify-between gap-4">
              <div>
                <div className="text-sm font-medium text-[var(--text-primary)]">
                  Aderência à meta semanal
                </div>
                <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Dias acima de 80% do alvo
                </div>
              </div>
              <span className="font-mono-tabular text-xl font-bold text-[var(--accent-lime-text)]">
                87%
              </span>
            </div>

            <div className="py-3.5 flex items-baseline justify-between gap-4">
              <div>
                <div className="text-sm font-medium text-[var(--text-primary)]">
                  Sessões concluídas
                </div>
                <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Total nesta semana ativa
                </div>
              </div>
              <span className="font-mono-tabular text-xl font-bold text-[var(--accent-blue)]">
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
      return 'rgba(94, 106, 210, 0.25)';
    case 2:
      return 'rgba(94, 106, 210, 0.55)';
    case 3:
      return 'rgba(94, 106, 210, 0.85)';
    case 4:
      return 'var(--accent-lime)';
  }
}
