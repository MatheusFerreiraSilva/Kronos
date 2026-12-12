import { Minus, Moon, Plus } from 'lucide-react';
import { useApp } from '../../context/AppContext';

const SLEEP_PRESETS = [6, 7, 7.5, 8, 9];

export function DDaySettingsSection() {
  const { preferences, updatePreferences } = useApp();

  return (
    <div className="space-y-5" role="tabpanel" aria-label="Planejamento Dia D">
      <div className="bento-subcard p-5 rounded-[20px] space-y-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Moon className="w-4 h-4 text-[var(--accent-primary)]" />
              <h3 className="font-display text-base font-semibold text-[var(--text-primary)]">
                Sono Diário Padrão Descontado
              </h3>
            </div>
            <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
              Usado como valor inicial ao criar novos projetos no Dia D para calcular suas{' '}
              <strong className="text-[var(--text-primary)]">
                Horas Úteis Líquidas
              </strong>{' '}
              descontando o descanso biológico diário.
            </p>
          </div>
          <span className="font-display-tabular text-2xl font-bold text-accent-gradient shrink-0">
            {preferences.defaultSleepHours}h
          </span>
        </div>

        {/* Precision Stepper */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--border-subtle)]">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                updatePreferences({
                  defaultSleepHours: Math.max(
                    4,
                    Number((preferences.defaultSleepHours - 0.5).toFixed(1)),
                  ),
                })
              }
              aria-label="Reduzir sono padrão em 30 minutos"
              className="bento-subcard w-11 h-11 rounded-[12px] flex items-center justify-center text-[var(--text-primary)] cursor-pointer"
            >
              <Minus className="w-4 h-4" />
            </button>
            <span className="font-display-tabular text-base font-bold text-[var(--text-primary)] w-14 text-center">
              {preferences.defaultSleepHours}h
            </span>
            <button
              type="button"
              onClick={() =>
                updatePreferences({
                  defaultSleepHours: Math.min(
                    12,
                    Number((preferences.defaultSleepHours + 0.5).toFixed(1)),
                  ),
                })
              }
              aria-label="Aumentar sono padrão em 30 minutos"
              className="bento-subcard w-11 h-11 rounded-[12px] flex items-center justify-center text-[var(--text-primary)] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {SLEEP_PRESETS.map((hrs) => {
              const active = preferences.defaultSleepHours === hrs;
              return (
                <button
                  key={hrs}
                  type="button"
                  onClick={() => updatePreferences({ defaultSleepHours: hrs })}
                  aria-pressed={active}
                  className={`min-h-[38px] px-3 rounded-[12px] border text-xs font-display-tabular font-semibold cursor-pointer transition-all ${
                    active
                      ? 'border-transparent'
                      : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                  style={
                    active
                      ? {
                          background: 'var(--accent-gradient)',
                          color: 'var(--accent-primary-contrast)',
                        }
                      : undefined
                  }
                >
                  {hrs}h
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="bento-subcard p-4 rounded-[20px] text-xs text-[var(--text-secondary)] leading-relaxed">
        <strong className="text-[var(--text-primary)]">
          Preservação de provas existentes:
        </strong>{' '}
        alterar este padrão afeta apenas novos projetos Dia D criados a partir de agora. Provas já cadastradas mantêm seu desconto individual de sono para não distorcer o cálculo histórico do índice{' '}
        <span className="font-display-tabular">IPD</span>.
      </div>
    </div>
  );
}
