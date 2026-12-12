import { AnimatePresence, motion } from 'motion/react';
import {
  Check,
  CheckCircle2,
  Download,
  Minus,
  Plus,
  Share,
  Volume2,
  VolumeX,
  Vibrate,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { ATMOSPHERES, formatMinutesToClock } from '../utils/telemetry';
import { BrandLogo } from './BrandLogo';
import { TactileButton } from './MotionPrimitives';

const TIMER_PRESETS = [15, 25, 30, 45, 50, 60];

export function SettingsModal() {
  const {
    isSettingsOpen,
    setIsSettingsOpen,
    atmosphere,
    setAtmosphere,
    settings,
    updateSettings,
  } = useApp();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showInstallGuide, setShowInstallGuide] = useState(false);

  useEffect(() => {
    if (!isSettingsOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsSettingsOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isSettingsOpen, setIsSettingsOpen]);

  const adjustDailyGoal = (deltaMinutes: number) => {
    const next = Math.min(720, Math.max(60, settings.dailyGoalMinutes + deltaMinutes));
    updateSettings({ dailyGoalMinutes: next });
  };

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
          {/* Backdrop */}
          <div
            onClick={() => setIsSettingsOpen(false)}
            className="fixed inset-0 bg-black/72"
            aria-hidden="true"
          />

          {/* Modal / Sheet Surface */}
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.98 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="bento-card relative z-10 w-full sm:max-w-xl rounded-t-[28px] sm:rounded-[28px] p-5 sm:p-6 max-h-[90vh] overflow-y-auto safe-pb"
          >
            {/* Header */}
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-[var(--border-subtle)]">
              <div>
                <h2
                  id="settings-title"
                  className="font-display text-lg font-semibold text-[var(--text-primary)]"
                >
                  Configurações
                </h2>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  Atmosfera visual, meta diária e comportamento do cockpit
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

            <div className="mt-5 space-y-6">
              {/* Brand Identity Split Duotone & PWA Install Bento Card */}
              <div className="bento-subcard p-4 space-y-3.5">
                <div className="flex items-start gap-4">
                  <BrandLogo variant="split" size="lg" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-sm font-bold tracking-[0.12em] text-[var(--text-primary)]">
                        KRONOS PWA
                      </h3>
                      <span className="text-[11px] font-medium text-[var(--text-secondary)]">
                        Identidade & App Nativo
                      </span>
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
                      Cockpit individual de alta precisão, sem rede social e sem
                      bloqueios invasivos. Instale para abrir em tela cheia.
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
                                na barra do navegador e selecione{' '}
                                <strong className="text-[var(--text-primary)]">
                                  Adicionar à Tela de Início
                                </strong>
                                .
                              </span>
                            ) : (
                              <span>
                                No navegador Chrome/Edge (Desktop ou Android):
                                clique no ícone de instalação na barra de
                                endereços ou abra o menu e toque em{' '}
                                <strong className="text-[var(--text-primary)]">
                                  Instalar KRONOS
                                </strong>
                                . No iPhone/iPad, use{' '}
                                <strong className="text-[var(--text-primary)]">
                                  Compartilhar → Adicionar à Tela de Início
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

              {/* 4-Atmosphere Visual Matrix */}
              <div>
                <div className="flex items-baseline justify-between gap-2 mb-3">
                  <span className="font-display text-sm font-semibold text-[var(--text-primary)]">
                    Atmosfera & Identidade Visual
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
                        {/* Mini Cockpit Surface Preview */}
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
                              style={{ backgroundColor: item.accentSecondary }}
                            />
                          </div>

                          {isSelected && (
                            <span
                              className="w-5 h-5 rounded-full flex items-center justify-center shrink-0"
                              style={{
                                backgroundColor: item.accentPrimary,
                                color: isLight || item.id === 'obsidian-coral' || item.id === 'midnight-cobalt' ? '#FFFFFF' : '#0A0C0B',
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

              {/* Daily Focus Goal */}
              <div className="bento-subcard p-4">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <div className="text-sm font-medium text-[var(--text-primary)]">
                      Meta Diária de Foco
                    </div>
                    <div className="text-xs text-[var(--text-secondary)] mt-0.5">
                      Sincronizada em tempo real com o anel da aba Hoje
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <TactileButton
                      onClick={() => adjustDailyGoal(-30)}
                      aria-label="Reduzir meta diária em 30 minutos"
                      className="w-[44px] h-[44px] rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-center justify-center text-[var(--text-primary)]"
                    >
                      <Minus className="w-4 h-4" />
                    </TactileButton>
                    <span className="font-display-tabular text-base font-bold text-[var(--text-primary)] min-w-[60px] text-center">
                      {formatMinutesToClock(settings.dailyGoalMinutes)}
                    </span>
                    <TactileButton
                      onClick={() => adjustDailyGoal(30)}
                      aria-label="Aumentar meta diária em 30 minutos"
                      className="w-[44px] h-[44px] rounded-[12px] border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-center justify-center text-[var(--text-primary)]"
                    >
                      <Plus className="w-4 h-4" />
                    </TactileButton>
                  </div>
                </div>
              </div>

              {/* Default Quick Timer */}
              <div>
                <span className="block text-sm font-medium text-[var(--text-primary)] mb-2.5">
                  Duração Padrão do Timer Rápido
                </span>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {TIMER_PRESETS.map((minutes) => {
                    const active = settings.defaultTimerMinutes === minutes;
                    return (
                      <motion.button
                        key={minutes}
                        type="button"
                        whileTap={{ scale: 0.97 }}
                        onClick={() =>
                          updateSettings({ defaultTimerMinutes: minutes })
                        }
                        aria-pressed={active}
                        className={`min-h-[44px] rounded-[14px] border text-sm font-display-tabular font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] ${
                          active
                            ? 'text-white border-transparent'
                            : 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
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
                      </motion.button>
                    );
                  })}
                </div>
              </div>

              {/* Sound & Haptic Switches */}
              <div className="space-y-3">
                <ToggleRow
                  icon={settings.soundEnabled ? Volume2 : VolumeX}
                  title="Sinais Sonoros"
                  description="Feedback acústico discreto ao concluir blocos"
                  checked={settings.soundEnabled}
                  onToggle={() =>
                    updateSettings({ soundEnabled: !settings.soundEnabled })
                  }
                />
                <ToggleRow
                  icon={Vibrate}
                  title="Feedback Háptico"
                  description="Resposta tátil ao interagir em dispositivos móveis"
                  checked={settings.hapticEnabled}
                  onToggle={() =>
                    updateSettings({ hapticEnabled: !settings.hapticEnabled })
                  }
                />
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-[var(--border-subtle)] flex justify-end">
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
    <div className="bento-subcard px-4 py-3 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        <Icon className="w-[18px] h-[18px] text-[var(--text-secondary)] shrink-0" />
        <div className="min-w-0">
          <div className="text-sm font-medium text-[var(--text-primary)]">
            {title}
          </div>
          <div className="text-xs text-[var(--text-secondary)] truncate">
            {description}
          </div>
        </div>
      </div>

      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={title}
        onClick={onToggle}
        className="relative min-h-[44px] min-w-[54px] flex items-center px-1 rounded-full cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
      >
        <span
          className={`w-12 h-7 rounded-full transition-colors flex items-center px-1 ${
            checked
              ? 'bg-[var(--accent-lime)]'
              : 'bg-[var(--border-subtle)]'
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
    </div>
  );
}
