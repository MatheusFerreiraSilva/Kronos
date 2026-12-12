import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  CalendarClock,
  Check,
  CheckCircle2,
  Cloud,
  Database,
  Download,
  Eraser,
  FileUp,
  Minus,
  Moon,
  Palette,
  Play,
  Plus,
  Share,
  Shield,
  Sliders,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { useApp } from '../context/AppContext';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { playTestChime } from '../utils/soundEngine';
import {
  ATMOSPHERES,
  formatMinutesToClock,
  toLocalIsoDate,
} from '../utils/telemetry';
import { BrandLogo } from './BrandLogo';
import { TactileButton } from './MotionPrimitives';

type SettingsSectionId = 'focus' | 'dday' | 'appearance' | 'data';

const SECTIONS: {
  id: SettingsSectionId;
  label: string;
  shortLabel: string;
  icon: typeof Sliders;
}[] = [
  {
    id: 'focus',
    label: 'Motor de Foco & Timer',
    shortLabel: 'Foco & Timer',
    icon: Sliders,
  },
  {
    id: 'dday',
    label: 'Planejamento Dia D',
    shortLabel: 'Dia D',
    icon: CalendarClock,
  },
  {
    id: 'appearance',
    label: 'Atmosfera & Marca',
    shortLabel: 'Atmosfera',
    icon: Palette,
  },
  {
    id: 'data',
    label: 'Dados, Backup & Reset',
    shortLabel: 'Dados & Reset',
    icon: Database,
  },
];

const DAILY_GOAL_QUICK_PRESETS = [120, 180, 240, 300, 360, 480];
const DEFAULT_FOCUS_PRESETS = [25, 30, 50, 60];
const HEARTBEAT_OPTIONS: { value: number; label: string }[] = [
  { value: 15, label: '15m' },
  { value: 30, label: '30m' },
  { value: 45, label: '45m' },
  { value: 0, label: 'Desativado' },
];
const SLEEP_PRESETS = [6, 7, 7.5, 8, 9];

export function SettingsModal() {
  const {
    isSettingsOpen,
    setIsSettingsOpen,
    atmosphere,
    setAtmosphere,
    theme,
    preferences,
    updatePreferences,
    sessions,
    subjects,
    ddayProjects,
    exportBackupJSON,
    importBackupJSON,
    clearDemoData,
    factoryResetAllData,
  } = useApp();

  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  const [activeSection, setActiveSection] =
    useState<SettingsSectionId>('focus');
  const [showInstallGuide, setShowInstallGuide] = useState(false);
  const [soundTestMessage, setSoundTestMessage] = useState<string | null>(null);
  const [dataFeedback, setDataFeedback] = useState<{
    tone: 'ok' | 'warn' | 'error';
    message: string;
  } | null>(null);
  const [isZerarOpen, setIsZerarOpen] = useState(false);
  const [zerarConfirmInput, setZerarConfirmInput] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const dangerZoneRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isZerarOpen) return;
    const id = window.setTimeout(() => {
      dangerZoneRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
      });
    }, 120);
    return () => window.clearTimeout(id);
  }, [isZerarOpen]);

  useEffect(() => {
    if (!isSettingsOpen) {
      setIsZerarOpen(false);
      setZerarConfirmInput('');
      setDataFeedback(null);
      setSoundTestMessage(null);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsSettingsOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isSettingsOpen, setIsSettingsOpen]);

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

  const handleExportBackup = () => {
    const jsonString = exportBackupJSON();
    const dateTag = toLocalIsoDate(new Date());
    const filename = `kronos-backup-${dateTag}.json`;

    try {
      const blob = new Blob([jsonString], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      // Fallback safely in restricted browser environments
    }

    setDataFeedback({
      tone: 'ok',
      message: `Backup ${filename} gerado com ${sessions.length} sessão(ões), ${subjects.length} matéria(s) e ${ddayProjects.length} prova(s).`,
    });
  };

  const handleImportFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const result = importBackupJSON(text);
      setDataFeedback({
        tone: result.success ? 'ok' : 'error',
        message: result.message,
      });
    } catch {
      setDataFeedback({
        tone: 'error',
        message: 'Não foi possível ler o arquivo selecionado.',
      });
    }
  };

  const handleClearDemoData = () => {
    const stats = clearDemoData();
    const totalRemoved =
      stats.removedSessions + stats.removedProjects + stats.removedSubjects;
    setDataFeedback({
      tone: 'warn',
      message:
        totalRemoved > 0
          ? `Dados de exemplo removidos: ${stats.removedSessions} sessão(ões), ${stats.removedProjects} prova(s) e ${stats.removedSubjects} matéria(s). Registros reais preservados.`
          : 'Nenhum registro de exemplo restante. Seus dados reais permanecem intactos.',
    });
  };

  const handleConfirmFactoryReset = () => {
    if (zerarConfirmInput.trim() !== 'ZERAR') return;
    factoryResetAllData();
    setIsZerarOpen(false);
    setZerarConfirmInput('');
    setIsSettingsOpen(false);
  };

  const weeklyGoalHoursTotal = ((preferences.dailyGoalMinutes * 7) / 60).toFixed(
    1,
  );

  return (
    <AnimatePresence>
      {isSettingsOpen && (
        <motion.div
          key="settings-dialog-root"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="settings-title"
        >
          {/* Solid scrim (zero blur on backdrop for smooth frame rate) */}
          <div
            onClick={() => setIsSettingsOpen(false)}
            className="fixed inset-0 bg-black/72"
            aria-hidden="true"
          />

          {/* 4-Section Settings Hub Surface */}
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="bento-card relative z-10 w-full sm:max-w-3xl rounded-t-[28px] sm:rounded-[28px] flex flex-col max-h-[92vh] sm:h-[640px] overflow-hidden safe-pb"
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between gap-4 px-5 sm:px-6 py-4 border-b border-[var(--border-subtle)] shrink-0">
              <div>
                <h2
                  id="settings-title"
                  className="font-display text-lg font-semibold text-[var(--text-primary)]"
                >
                  Configurações do Cockpit
                </h2>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Preferências reativas, motor temporal e governança de dados locais
                </p>
              </div>
              <TactileButton
                onClick={() => setIsSettingsOpen(false)}
                aria-label="Fechar configurações"
                className="bento-subcard min-w-[44px] min-h-[44px] rounded-[14px] flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                <X className="w-5 h-5" />
              </TactileButton>
            </div>

            {/* Mobile Horizontal Section Switcher */}
            <div
              className="sm:hidden flex items-center gap-1.5 px-4 py-2.5 border-b border-[var(--border-subtle)] overflow-x-auto shrink-0"
              role="tablist"
              aria-label="Seções de configurações"
            >
              {SECTIONS.map((sec) => {
                const Icon = sec.icon;
                const active = activeSection === sec.id;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveSection(sec.id)}
                    className={`min-h-[40px] px-3 rounded-[12px] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      active
                        ? 'bento-subcard border-[var(--accent-primary)] text-[var(--text-primary)]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <Icon
                      className={`w-3.5 h-3.5 ${
                        active ? 'text-[var(--accent-primary)]' : ''
                      }`}
                    />
                    <span>{sec.shortLabel}</span>
                  </button>
                );
              })}
            </div>

            {/* Body: Left Section Nav (Desktop) + Scrollable Section Panel */}
            <div className="flex-1 min-h-0 flex flex-col sm:flex-row">
              {/* Desktop Section Sidebar */}
              <nav
                aria-label="Categorias de configurações"
                className="hidden sm:flex sm:flex-col sm:w-[224px] shrink-0 border-r border-[var(--border-subtle)] p-3.5 gap-1.5 bg-[var(--bg-canvas)]/25"
              >
                {SECTIONS.map((sec) => {
                  const Icon = sec.icon;
                  const active = activeSection === sec.id;
                  return (
                    <button
                      key={sec.id}
                      type="button"
                      onClick={() => setActiveSection(sec.id)}
                      aria-current={active ? 'step' : undefined}
                      className={`w-full min-h-[46px] px-3.5 rounded-[14px] flex items-center gap-2.5 text-left text-xs font-semibold transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] ${
                        active
                          ? 'bento-subcard border-[var(--border-specular)] text-[var(--text-primary)]'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]/45'
                      }`}
                    >
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          active
                            ? sec.id === 'data'
                              ? 'text-[var(--accent-coral)]'
                              : 'text-[var(--accent-primary)]'
                            : ''
                        }`}
                      />
                      <span className="leading-snug">{sec.label}</span>
                    </button>
                  );
                })}
              </nav>

              {/* Right Content Area */}
              <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
                {activeSection === 'focus' && (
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
                              onClick={() =>
                                updatePreferences({ dailyGoalMinutes: minutes })
                              }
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
                          const active =
                            preferences.defaultFocusMinutes === minutes;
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
                          preferences.autoOvertimeEnabled
                            ? 'opacity-100'
                            : 'opacity-55'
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
                            const active =
                              preferences.overtimeHeartbeatMinutes === opt.value;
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
                )}

                {activeSection === 'dday' && (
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
                                  Number(
                                    (preferences.defaultSleepHours - 0.5).toFixed(
                                      1,
                                    ),
                                  ),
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
                                  Number(
                                    (preferences.defaultSleepHours + 0.5).toFixed(
                                      1,
                                    ),
                                  ),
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
                                onClick={() =>
                                  updatePreferences({ defaultSleepHours: hrs })
                                }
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
                )}

                {activeSection === 'appearance' && (
                  <div className="space-y-5" role="tabpanel" aria-label="Atmosfera e Identidade Visual">
                    {/* 2x2 Curated Atmosphere Matrix */}
                    <div>
                      <div className="flex items-baseline justify-between gap-2 mb-3">
                        <span className="font-display text-sm font-semibold text-[var(--text-primary)]">
                          Motor de 4 Atmosferas Curadas
                        </span>
                        <span className="text-[11px] text-[var(--text-secondary)]">
                          Sincronizada em todo o cockpit
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {ATMOSPHERES.map((item) => {
                          const isSelected = atmosphere === item.id;
                          const isLight = item.baseTheme === 'light';
                          return (
                            <motion.button
                              key={item.id}
                              type="button"
                              whileTap={{ scale: 0.98 }}
                              onClick={() => setAtmosphere(item.id)}
                              aria-pressed={isSelected}
                              className={`bento-subcard p-3.5 text-left cursor-pointer transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] ${
                                isSelected
                                  ? 'ring-2 ring-[var(--accent-primary)] border-transparent'
                                  : 'hover:border-[var(--text-secondary)]'
                              }`}
                            >
                              <div
                                className="h-14 rounded-[12px] p-2 flex items-center justify-between gap-2 border mb-2.5"
                                style={{
                                  backgroundColor: item.canvasColor,
                                  borderColor: isLight
                                    ? 'rgba(15, 23, 42, 0.08)'
                                    : 'rgba(255, 255, 255, 0.09)',
                                }}
                              >
                                <div
                                  className="h-full flex-1 rounded-[8px] px-2.5 flex items-center justify-between border"
                                  style={{
                                    background: item.surfacePreview,
                                    borderColor: isLight
                                      ? 'rgba(15, 23, 42, 0.08)'
                                      : 'rgba(255, 255, 255, 0.1)',
                                  }}
                                >
                                  <span
                                    className="h-2 w-10 rounded-full"
                                    style={{
                                      background: `linear-gradient(90deg, ${item.accentPrimary}, ${item.accentPrimaryEnd})`,
                                    }}
                                  />
                                  <span
                                    className="w-2.5 h-2.5 rounded-full"
                                    style={{
                                      backgroundColor: item.accentSecondary,
                                    }}
                                  />
                                </div>

                                {isSelected && (
                                  <span
                                    className="w-5 h-5 rounded-full flex items-center justify-center shrink-0"
                                    style={{
                                      backgroundColor: item.accentPrimary,
                                      color:
                                        isLight ||
                                        item.id === 'obsidian-coral' ||
                                        item.id === 'midnight-cobalt'
                                          ? '#FFFFFF'
                                          : '#0A0C0B',
                                    }}
                                  >
                                    <Check className="w-3 h-3" />
                                  </span>
                                )}
                              </div>

                              <div className="text-xs font-semibold text-[var(--text-primary)]">
                                {item.name}
                              </div>
                              <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                                {item.description}
                              </div>
                            </motion.button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Official Split Brand Signature & PWA Card */}
                    <div className="bento-subcard p-4 rounded-[20px] space-y-3.5">
                      <div className="flex items-start gap-4">
                        <BrandLogo variant="split" size="lg" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="font-display text-sm font-bold tracking-[0.12em] text-[var(--text-primary)]">
                              KRONOS PWA
                            </h3>
                            <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                              Assinatura Oficial
                            </span>
                          </div>
                          <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
                            Cockpit individual de alta precisão, sem rede social e sem bloqueios invasivos. Instale para abrir em modo standalone.
                          </p>
                        </div>
                      </div>

                      {isInstalled ? (
                        <div className="flex items-center gap-2 text-xs font-semibold text-[var(--accent-lime-text)] pt-1">
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                          <span>Aplicativo instalado em modo standalone</span>
                        </div>
                      ) : (
                        <div className="space-y-2.5 pt-1">
                          <TactileButton
                            onClick={async () => {
                              if (isInstallable) {
                                const ok = await install();
                                if (!ok) setShowInstallGuide(true);
                              } else {
                                setShowInstallGuide((prev) => !prev);
                              }
                            }}
                            className="w-full px-4 rounded-[14px] text-sm font-semibold flex items-center justify-center gap-2"
                            style={{
                              background: 'var(--accent-gradient)',
                              color: 'var(--accent-primary-contrast)',
                              boxShadow: '0 10px 24px -10px var(--accent-glow)',
                            }}
                          >
                            {isIOS ? (
                              <Share className="w-4 h-4 shrink-0" />
                            ) : (
                              <Download className="w-4 h-4 shrink-0" />
                            )}
                            <span>Instalar Aplicativo (PWA)</span>
                          </TactileButton>

                          <AnimatePresence>
                            {showInstallGuide && (
                              <motion.div
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: 'auto' }}
                                exit={{ opacity: 0, height: 0 }}
                                transition={{ duration: 0.2 }}
                                className="overflow-hidden"
                              >
                                <div className="p-3 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs text-[var(--text-secondary)] leading-relaxed">
                                  {isIOS ? (
                                    <span>
                                      No Safari (iOS/iPadOS): toque em{' '}
                                      <strong className="text-[var(--text-primary)]">
                                        Compartilhar
                                      </strong>{' '}
                                      e selecione{' '}
                                      <strong className="text-[var(--text-primary)]">
                                        Adicionar à Tela de Início
                                      </strong>
                                      .
                                    </span>
                                  ) : (
                                    <span>
                                      No Chrome/Edge (Desktop ou Android): clique no ícone de instalação na barra de endereços ou toque em{' '}
                                      <strong className="text-[var(--text-primary)]">
                                        Instalar KRONOS
                                      </strong>
                                      .
                                    </span>
                                  )}
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {activeSection === 'data' && (
                  <div className="space-y-4" role="tabpanel" aria-label="Dados, Backup e Zona de Perigo">
                    {/* Local Storage Telemetry & Stage 8 Slot */}
                    <div className="bento-subcard p-4 rounded-[20px] space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Database className="w-4 h-4 text-[var(--accent-primary)]" />
                          <span className="text-sm font-semibold text-[var(--text-primary)]">
                            Armazenamento Local
                          </span>
                        </div>
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 text-[var(--text-secondary)]">
                          <Cloud className="w-3 h-3 text-[var(--accent-lime-text)]" />
                          <span>Nuvem pronta para Etapa 8</span>
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <div className="p-2.5 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/45">
                          <div className="text-[11px] text-[var(--text-secondary)]">
                            Sessões
                          </div>
                          <div className="font-display-tabular text-lg font-bold text-[var(--text-primary)]">
                            {sessions.length}
                          </div>
                        </div>
                        <div className="p-2.5 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/45">
                          <div className="text-[11px] text-[var(--text-secondary)]">
                            Matérias
                          </div>
                          <div className="font-display-tabular text-lg font-bold text-[var(--text-primary)]">
                            {subjects.length}
                          </div>
                        </div>
                        <div className="p-2.5 rounded-[14px] border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/45">
                          <div className="text-[11px] text-[var(--text-secondary)]">
                            Provas Dia D
                          </div>
                          <div className="font-display-tabular text-lg font-bold text-[var(--text-primary)]">
                            {ddayProjects.length}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Backup JSON Export & Import */}
                    <div className="bento-subcard p-4 rounded-[20px] space-y-3">
                      <div>
                        <div className="text-sm font-semibold text-[var(--text-primary)]">
                          Backup & Portabilidade (.JSON)
                        </div>
                        <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                          Exporte todas as sessões, matérias, provas e preferências ou restaure de um arquivo validado.
                        </p>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <TactileButton
                          onClick={handleExportBackup}
                          className="px-4 rounded-[14px] text-xs font-semibold inline-flex items-center justify-center gap-2"
                          style={{
                            background: 'var(--accent-gradient)',
                            color: 'var(--accent-primary-contrast)',
                          }}
                        >
                          <Download className="w-4 h-4 shrink-0" />
                          <span>Exportar Backup (.JSON)</span>
                        </TactileButton>

                        <TactileButton
                          onClick={() => fileInputRef.current?.click()}
                          className="bento-subcard px-4 rounded-[14px] text-xs font-semibold text-[var(--text-primary)] inline-flex items-center justify-center gap-2 hover:border-[var(--accent-primary)]"
                        >
                          <FileUp className="w-4 h-4 shrink-0 text-[var(--accent-primary)]" />
                          <span>Restaurar de Backup (.JSON)</span>
                        </TactileButton>

                        <input
                          ref={fileInputRef}
                          type="file"
                          accept=".json,application/json"
                          onChange={handleImportFileChange}
                          aria-label="Selecionar arquivo de backup JSON"
                          className="hidden"
                        />
                      </div>
                    </div>

                    {/* Feedback Banner */}
                    <AnimatePresence>
                      {dataFeedback && (
                        <motion.div
                          initial={{ opacity: 0, y: -4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -4 }}
                          role="status"
                          className="p-3.5 rounded-[16px] border text-xs font-medium leading-relaxed"
                          style={{
                            borderColor:
                              dataFeedback.tone === 'ok'
                                ? 'var(--accent-lime-text)'
                                : dataFeedback.tone === 'warn'
                                  ? '#F59E0B'
                                  : 'var(--accent-coral)',
                            backgroundColor:
                              dataFeedback.tone === 'ok'
                                ? 'var(--accent-lime-soft)'
                                : dataFeedback.tone === 'warn'
                                  ? 'rgba(245, 158, 11, 0.12)'
                                  : 'var(--accent-coral-soft)',
                            color: 'var(--text-primary)',
                          }}
                        >
                          {dataFeedback.message}
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {/* Level 1 Reset: Clear Demo Data (Amber / Safe) */}
                    <div
                      className="bento-subcard p-4 rounded-[20px] border space-y-3"
                      style={{
                        borderColor:
                          theme === 'light'
                            ? 'rgba(217, 119, 6, 0.45)'
                            : 'rgba(245, 158, 11, 0.35)',
                      }}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <Eraser
                              className={`w-4 h-4 shrink-0 ${
                                theme === 'light'
                                  ? 'text-amber-600'
                                  : 'text-amber-400'
                              }`}
                            />
                            <span className="text-sm font-semibold text-[var(--text-primary)]">
                              Nível 1 · Limpar Dados Exemplo
                            </span>
                          </div>
                          <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
                            Remove apenas registros de demonstração iniciais e preserva 100% das matérias, provas e sessões reais criadas por você.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={handleClearDemoData}
                          className={`min-h-[44px] px-4 rounded-[14px] border text-xs font-semibold transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
                            theme === 'light'
                              ? 'border-amber-600/50 bg-amber-500/15 text-amber-800 hover:bg-amber-500/25'
                              : 'border-amber-400/50 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25'
                          }`}
                        >
                          Limpar Dados Exemplo
                        </button>
                      </div>
                    </div>

                    {/* Level 2 Reset: Danger Zone (ZERAR Typed Confirmation) */}
                    <div
                      ref={dangerZoneRef}
                      className="bento-subcard p-4 rounded-[20px] border space-y-3"
                      style={{
                        borderColor:
                          'color-mix(in srgb, var(--accent-coral) 45%, transparent)',
                      }}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <AlertTriangle className="w-4 h-4 text-[var(--accent-coral)] shrink-0" />
                            <span className="text-sm font-semibold text-[var(--text-primary)]">
                              Nível 2 · Zona de Perigo (Apagar Tudo)
                            </span>
                          </div>
                          <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
                            Apaga permanentemente todas as sessões, matérias e provas locais sem recriar os dados de exemplo ao recarregar.
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setIsZerarOpen((prev) => !prev);
                            setZerarConfirmInput('');
                          }}
                          aria-expanded={isZerarOpen}
                          className="min-h-[44px] px-4 rounded-[14px] border border-[var(--accent-coral)] bg-[var(--accent-coral-soft)] text-xs font-semibold text-[var(--accent-coral)] hover:opacity-90 transition-opacity cursor-pointer shrink-0 whitespace-nowrap inline-flex items-center gap-1.5"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Apagar Todo o Conteúdo</span>
                        </button>
                      </div>

                      <AnimatePresence>
                        {isZerarOpen && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{ duration: 0.2 }}
                            className="overflow-hidden"
                          >
                            <div className="pt-3 border-t border-[var(--border-subtle)] space-y-3">
                              <label
                                htmlFor="zerar-confirmation-input"
                                className="block text-xs text-[var(--text-secondary)]"
                              >
                                Para confirmar a limpeza irreversível, digite{' '}
                                <strong className="text-[var(--accent-coral)] font-display-tabular">
                                  ZERAR
                                </strong>{' '}
                                abaixo:
                              </label>
                              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                                <input
                                  id="zerar-confirmation-input"
                                  type="text"
                                  value={zerarConfirmInput}
                                  onChange={(e) =>
                                    setZerarConfirmInput(e.target.value)
                                  }
                                  placeholder="Digite ZERAR"
                                  autoComplete="off"
                                  className="flex-1 min-h-[44px] px-3.5 rounded-[14px] border border-[var(--accent-coral)]/50 bg-[var(--bg-canvas)] text-base font-display-tabular text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-coral)]"
                                />
                                <button
                                  type="button"
                                  disabled={
                                    zerarConfirmInput.trim() !== 'ZERAR'
                                  }
                                  onClick={handleConfirmFactoryReset}
                                  className="min-h-[44px] px-4 rounded-[14px] text-xs font-semibold bg-[var(--accent-coral)] text-white disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-opacity whitespace-nowrap"
                                >
                                  Confirmar e Apagar Tudo
                                </button>
                              </div>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Footer */}
            <div className="px-5 sm:px-6 py-3.5 border-t border-[var(--border-subtle)] flex items-center justify-between gap-3 shrink-0">
              <span className="text-[11px] text-[var(--text-secondary)]">
                Alterações salvas automaticamente
              </span>
              <TactileButton
                onClick={() => setIsSettingsOpen(false)}
                className="px-6 rounded-[14px] bg-[var(--text-primary)] text-[var(--bg-canvas)] text-sm font-semibold"
              >
                Concluir
              </TactileButton>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function SwitchControl({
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

function ToggleRow({
  icon: Icon,
  title,
  description,
  checked,
  onToggle,
}: {
  icon: typeof Volume2;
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
