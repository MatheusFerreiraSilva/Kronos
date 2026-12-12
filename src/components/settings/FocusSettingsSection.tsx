import { Play, Plus, Shield, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { playTestChime } from '../../utils/soundEngine';
import { formatMinutesToClock } from '../../utils/telemetry';
import { SwitchControl, ToggleRow } from './SettingsControls';

const DAILY_GOAL_QUICK_PRESETS = [120, 180, 240, 300, 360, 480];
const DEFAULT_FOCUS_PRESETS = [25, 30, 50, 60];
const HEARTBEAT_OPTIONS: { value: number; label: string }[] = [
  { value: 15, label: '15m' },
  { value: 30, label: '30m' },
  { value: 45, label: '45m' },
  { value: 0, label: 'Desativado' },
];

export function FocusSettingsSection() {
  const { preferences, updatePreferences } = useApp();
  const [soundTestMessage, setSoundTestMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!soundTestMessage) return;
    const id = window.setTimeout(() => setSoundTestMessage(null), 3000);
    return () => window.clearTimeout(id);
  }, [soundTestMessage]);

  const handleTestSound = () => {
    const ok = playTestChime();
    setSoundTestMessage(
      ok
        ? 'Tríade acústica reproduzida'
        : 'Áudio bloqueado pelo navegador neste dispositivo',
    );
  };

  const weeklyGoalHoursTotal = ((preferences.dailyGoalMinutes * 7) / 60).toFixed(
    1,
  );

  return (
    <div className="space-y-5" role="tabpanel" aria-label="Motor de Foco e Timer">
      {/* Daily Goal Slider + Quick Presets */}
      <div className="bento-subcard p-4 rounded-[20px] space-y-3.5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-sm font-semibold text-[var(--text-primary)]">
              Meta Diária de Foco
            </div>
            <div className="text-xs text-[var(--text-secondary)] mt-0.5">
              Sincronizada em tempo real com o anel da aba Hoje e Pulso Semanal
            </div>
          </div>
          <div className="text-right shrink-0">
            <div className="font-display-tabular text-xl font-bold text-accent-gradient leading-none">
              {formatMinutesToClock(preferences.dailyGoalMinutes)}
            </div>
            <div className="font-display-tabular text-[11px] text-[var(--text-secondary)] mt-1">
              {weeklyGoalHoursTotal}h / sem
            </div>
          </div>
        </div>

        <input
          type="range"
          min={60}
          max={720}
          step={15}
          value={preferences.dailyGoalMinutes}
          onChange={(e) =>
            updatePreferences({
              dailyGoalMinutes: Number(e.target.value),
            })
          }
          aria-label="Meta diária de foco em minutos"
          className="w-full accent-[var(--accent-primary)] cursor-pointer h-2 rounded-full"
        />

        <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
          {DAILY_GOAL_QUICK_PRESETS.map((minutes) => {
            const active = preferences.dailyGoalMinutes === minutes;
            return (
              <button
                key={minutes}
                type="button"
                onClick={() => updatePreferences({ dailyGoalMinutes: minutes })}
                aria-pressed={active}
                className={`min-h-[38px] rounded-[12px] border text-xs font-display-tabular font-semibold transition-all cursor-pointer ${
                  active
                    ? 'border-transparent'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)]/50 text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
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
                {minutes / 60}h
              </button>
            );
          })}
        </div>
      </div>

      {/* Default Focus Duration Segmented */}
      <div className="bento-subcard p-4 rounded-[20px] space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-sm font-semibold text-[var(--text-primary)]">
              Duração Padrão do Bloco
            </div>
            <div className="text-xs text-[var(--text-secondary)] mt-0.5">
              Aplicada ao Launcher em 1 toque e sessões rápidas em Matérias/Dia D
            </div>
          </div>
          <span className="font-display-tabular text-sm font-bold text-[var(--accent-primary)]">
            {preferences.defaultFocusMinutes} min
          </span>
        </div>

        <div className="grid grid-cols-4 gap-2">
          {DEFAULT_FOCUS_PRESETS.map((minutes) => {
            const active = preferences.defaultFocusMinutes === minutes;
            return (
              <button
                key={minutes}
                type="button"
                onClick={() =>
                  updatePreferences({
                    defaultFocusMinutes: minutes,
                  })
                }
                aria-pressed={active}
                className={`min-h-[44px] rounded-[14px] border text-sm font-display-tabular font-semibold transition-all cursor-pointer ${
                  active
                    ? 'border-transparent'
                    : 'bg-[var(--bg-canvas)]/50 text-[var(--text-secondary)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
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
                {minutes}m
              </button>
            );
          })}
        </div>
      </div>

      {/* Overtime Toggle & Heartbeat Selector */}
      <div className="space-y-3">
        <ToggleRow
          icon={Plus}
          title="Overtime Inteligente Automático"
          description="Continua cronometrando tempo adicional ao zerar o bloco regressivo"
          checked={preferences.autoOvertimeEnabled}
          onToggle={() =>
            updatePreferences({
              autoOvertimeEnabled: !preferences.autoOvertimeEnabled,
            })
          }
        />

        <div
          className={`bento-subcard p-4 rounded-[20px] space-y-2.5 transition-opacity ${
            preferences.autoOvertimeEnabled ? 'opacity-100' : 'opacity-55'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-sm font-medium text-[var(--text-primary)]">
                Heartbeat de Segurança em Overtime
              </div>
              <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                Confirma se você ainda está ativo após tempo extra contínuo
              </div>
            </div>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {HEARTBEAT_OPTIONS.map((opt) => {
              const active = preferences.overtimeHeartbeatMinutes === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  disabled={!preferences.autoOvertimeEnabled}
                  onClick={() =>
                    updatePreferences({
                      overtimeHeartbeatMinutes: opt.value,
                    })
                  }
                  aria-pressed={active}
                  className={`min-h-[40px] rounded-[12px] border text-xs font-display-tabular font-semibold transition-all cursor-pointer disabled:cursor-not-allowed ${
                    active
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-primary-soft)] text-[var(--text-primary)]'
                      : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <ToggleRow
          icon={Shield}
          title="Escudo Comportamental ORB (45s)"
          description="Monitora saídas da aba durante o foco para calibrar Q_real sem bloquear o aparelho"
          checked={preferences.orbShieldEnabled}
          onToggle={() =>
            updatePreferences({
              orbShieldEnabled: !preferences.orbShieldEnabled,
            })
          }
        />

        {/* Sound Switch + Test Audio Button */}
        <div className="bento-subcard p-4 rounded-[20px] space-y-3">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              {preferences.soundEnabled ? (
                <Volume2 className="w-[18px] h-[18px] text-[var(--accent-primary)] shrink-0" />
              ) : (
                <VolumeX className="w-[18px] h-[18px] text-[var(--text-secondary)] shrink-0" />
              )}
              <div className="min-w-0">
                <div className="text-sm font-medium text-[var(--text-primary)]">
                  Sinais Sonoros (Web Audio)
                </div>
                <div className="text-xs text-[var(--text-secondary)]">
                  Tríade harmônica ao concluir bloco ou disparar alertas ORB
                </div>
              </div>
            </div>

            <SwitchControl
              label="Sinais Sonoros"
              checked={preferences.soundEnabled}
              onToggle={() =>
                updatePreferences({
                  soundEnabled: !preferences.soundEnabled,
                })
              }
            />
          </div>

          <div className="pt-2 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleTestSound}
              className="min-h-[40px] px-3.5 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-primary)] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Play className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
              <span>Testar Som</span>
            </button>

            {soundTestMessage && (
              <span
                role="status"
                className="text-xs font-medium text-[var(--accent-lime-text)]"
              >
                {soundTestMessage}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
