import { AnimatePresence, motion } from 'motion/react';
import { Check, CheckCircle2, Download, Share } from 'lucide-react';
import { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { ATMOSPHERES } from '../../utils/telemetry';
import { BrandLogo } from '../BrandLogo';
import { TactileButton } from '../MotionPrimitives';

export function AtmosphereSettingsSection() {
  const { atmosphere, setAtmosphere } = useApp();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showInstallGuide, setShowInstallGuide] = useState(false);

  return (
    <div
      className="space-y-5"
      role="tabpanel"
      aria-label="Atmosfera e Identidade Visual"
    >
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
  );
}
