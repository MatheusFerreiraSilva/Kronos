import { motion } from 'motion/react';
import {
  AlertCircle,
  ArrowRight,
  Cloud,
  HardDrive,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { TactileButton } from './MotionPrimitives';

export function LoginScreen() {
  const {
    isFirebaseConfigured,
    isForcedLocal,
    signInWithGoogle,
    enterLocalMode,
    reactivateCloudSync,
    authBusy,
    authError,
  } = useApp();

  return (
    <div
      className="min-h-screen flex flex-col items-center justify-center px-4 py-8 safe-pt safe-pb relative overflow-hidden"
      style={{
        backgroundColor: 'var(--bg-canvas)',
        backgroundImage: 'var(--canvas-aura)',
      }}
    >
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        className="bento-card bento-card-glow relative z-10 w-full max-w-[440px] rounded-[32px] p-6 sm:p-8 space-y-6"
      >
        {/* Official Split Duotone Brand Header */}
        <div className="flex flex-col items-center text-center space-y-3.5">
          <div className="p-2 rounded-[24px] border border-[var(--border-specular)] bg-[var(--bg-canvas)]/70 shadow-lg">
            <img
              src="/brand/kronos-logo-split.png"
              alt="KRONOS"
              className="w-16 h-16 rounded-[18px] object-contain"
            />
          </div>

          <div className="space-y-1">
            <h1 className="font-display text-2xl sm:text-[28px] font-bold tracking-[0.14em] text-[var(--text-primary)]">
              KRONOS
            </h1>
            <p className="text-sm text-[var(--text-secondary)]">
              Telemetria de Estudo de Alta Precisão
            </p>
          </div>
        </div>

        {/* Cloud Environment Warning when Firebase is disabled or missing */}
        {!isFirebaseConfigured && (
          <div
            role="status"
            className="bento-subcard p-3.5 rounded-[18px] border border-amber-500/40 bg-amber-500/10 space-y-2.5 text-xs text-[var(--text-primary)] leading-relaxed"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div>
                {isForcedLocal ? (
                  <>
                    <strong className="font-semibold">
                      Modo Local Offline Forçado ativo.
                    </strong>{' '}
                    O login na nuvem foi pausado para recuperação. Entre em Modo Local ou reative a sincronização abaixo.
                  </>
                ) : (
                  <>
                    <strong className="font-semibold">
                      Modo Nuvem indisponível neste ambiente.
                    </strong>{' '}
                    Verifique <span className="font-mono-tabular">firebase-applet-config.json</span> ou entre normalmente pelo Modo Local abaixo.
                  </>
                )}
              </div>
            </div>
            {isForcedLocal && (
              <button
                type="button"
                onClick={reactivateCloudSync}
                className="w-full min-h-[36px] px-3 rounded-[12px] border border-amber-400/40 bg-amber-500/15 text-xs font-semibold text-amber-200 hover:bg-amber-500/25 transition-colors cursor-pointer"
              >
                Reativar Sincronização Nuvem
              </button>
            )}
          </div>
        )}

        {/* Auth Error Feedback */}
        {authError && (
          <div
            role="alert"
            className="bento-subcard p-3.5 rounded-[18px] border border-[var(--accent-coral)] bg-[var(--accent-coral-soft)] flex items-start gap-2.5 text-xs text-[var(--text-primary)] leading-relaxed"
          >
            <AlertCircle className="w-4 h-4 text-[var(--accent-coral)] shrink-0 mt-0.5" />
            <span>{authError}</span>
          </div>
        )}

        {/* Primary & Secondary Entry Actions */}
        <div className="space-y-3">
          <TactileButton
            onClick={() => void signInWithGoogle()}
            disabled={!isFirebaseConfigured || authBusy}
            className="w-full min-h-[52px] px-5 rounded-[16px] text-sm font-semibold flex items-center justify-center gap-3 disabled:opacity-45 disabled:cursor-not-allowed"
            style={{
              background: 'var(--accent-gradient)',
              color: 'var(--accent-primary-contrast)',
              boxShadow: isFirebaseConfigured
                ? '0 14px 28px -12px var(--accent-glow)'
                : 'none',
            }}
          >
            {authBusy ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                <span>Conectando ao Google...</span>
              </>
            ) : (
              <>
                <GoogleMark />
                <span>Continuar com Google</span>
              </>
            )}
          </TactileButton>

          <button
            type="button"
            onClick={enterLocalMode}
            disabled={authBusy}
            className="bento-subcard w-full min-h-[48px] px-4 rounded-[16px] text-xs sm:text-sm font-semibold text-[var(--text-primary)] hover:border-[var(--border-specular)] transition-colors cursor-pointer flex items-center justify-between gap-2 disabled:opacity-50"
          >
            <span className="flex items-center gap-2.5">
              <HardDrive className="w-4 h-4 text-[var(--text-secondary)] shrink-0" />
              <span>Continuar em Modo Local (Sem Conta)</span>
            </span>
            <ArrowRight className="w-4 h-4 text-[var(--text-secondary)] shrink-0" />
          </button>
        </div>

        {/* Highlights Strip */}
        <div className="pt-4 border-t border-[var(--border-subtle)] grid grid-cols-2 gap-2.5 text-[11px] text-[var(--text-secondary)]">
          <div className="flex items-center gap-2">
            <Cloud className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" />
            <span>Live Handoff PC ↔ Mobile</span>
          </div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-3.5 h-3.5 text-[var(--accent-lime-text)] shrink-0" />
            <span>Zero rede social · Privado</span>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

function GoogleMark() {
  return (
    <span className="w-5 h-5 rounded-full bg-white flex items-center justify-center shrink-0 shadow-xs">
      <svg viewBox="0 0 24 24" className="w-3.5 h-3.5" aria-hidden="true">
        <path
          fill="#4285F4"
          d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
        />
        <path
          fill="#34A853"
          d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
        />
        <path
          fill="#FBBC05"
          d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
        />
        <path
          fill="#EA4335"
          d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
        />
      </svg>
    </span>
  );
}
