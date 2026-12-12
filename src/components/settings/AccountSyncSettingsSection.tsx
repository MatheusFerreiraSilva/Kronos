import {
  AlertCircle,
  CheckCircle2,
  Cloud,
  CloudOff,
  HardDrive,
  Laptop,
  Loader2,
  LogOut,
  RefreshCw,
} from 'lucide-react';
import { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { getDeviceLabel } from '../../services/cloudSyncService';
import { TactileButton } from '../MotionPrimitives';

export function AccountSyncSettingsSection() {
  const {
    isFirebaseConfigured,
    isForcedLocal,
    firebaseProjectId,
    authUser,
    authBusy,
    authError,
    syncStatus,
    lastSyncedAt,
    signInWithGoogle,
    signOutUser,
    forceSyncNow,
    reactivateCloudSync,
  } = useApp();

  const [clearCacheOnLogout, setClearCacheOnLogout] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);

  const initials = (authUser?.displayName || authUser?.email || 'KR')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  const formattedLastSync = lastSyncedAt
    ? new Intl.DateTimeFormat('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }).format(new Date(lastSyncedAt))
    : 'Aguardando sincronização';

  const statusMeta = (() => {
    if (!authUser) {
      return {
        label: 'Modo Local',
        dotClass: 'bg-[var(--text-secondary)]',
        textClass: 'text-[var(--text-secondary)]',
      };
    }
    switch (syncStatus) {
      case 'synced':
        return {
          label: 'Nuvem Sincronizada',
          dotClass: 'bg-[var(--accent-lime)]',
          textClass: 'text-[var(--accent-lime-text)]',
        };
      case 'syncing':
        return {
          label: 'Sincronizando...',
          dotClass: 'bg-amber-400 animate-pulse',
          textClass: 'text-amber-400',
        };
      case 'offline_queued':
        return {
          label: 'Offline (Fila Local)',
          dotClass: 'bg-amber-400',
          textClass: 'text-amber-400',
        };
      case 'error':
        return {
          label: 'Erro de Sincronia',
          dotClass: 'bg-[var(--accent-coral)]',
          textClass: 'text-[var(--accent-coral)]',
        };
      default:
        return {
          label: 'Modo Local',
          dotClass: 'bg-[var(--text-secondary)]',
          textClass: 'text-[var(--text-secondary)]',
        };
    }
  })();

  const handleForceSync = async () => {
    setSyncMessage(null);
    const ok = await forceSyncNow();
    setSyncMessage(
      ok
        ? 'Dados e histórico sincronizados com o Cloud Firestore.'
        : 'Não foi possível sincronizar agora. Alterações permanecem seguras em cache local.',
    );
  };

  return (
    <div
      className="space-y-4"
      role="tabpanel"
      aria-label="Conta Google e Sincronização em Nuvem"
    >
      {authError && (
        <div
          role="alert"
          className="bento-subcard p-3.5 rounded-[16px] border border-[var(--accent-coral)] bg-[var(--accent-coral-soft)] flex items-start gap-2.5 text-xs text-[var(--text-primary)]"
        >
          <AlertCircle className="w-4 h-4 text-[var(--accent-coral)] shrink-0 mt-0.5" />
          <span>{authError}</span>
        </div>
      )}

      {authUser ? (
        <>
          {/* Google Profile Card */}
          <div className="bento-subcard p-4 rounded-[20px] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3.5 min-w-0">
                {authUser.photoURL ? (
                  <img
                    src={authUser.photoURL}
                    alt={authUser.displayName || 'Avatar Google'}
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 rounded-[16px] object-cover border border-[var(--border-specular)] shrink-0"
                  />
                ) : (
                  <div className="w-12 h-12 rounded-[16px] border border-[var(--border-specular)] bg-[var(--bg-canvas)] flex items-center justify-center font-display font-bold text-sm text-[var(--accent-primary)] shrink-0">
                    {initials}
                  </div>
                )}

                <div className="min-w-0">
                  <div className="font-display text-sm font-semibold text-[var(--text-primary)] truncate">
                    {authUser.displayName || 'Estudante KRONOS'}
                  </div>
                  <div className="text-xs text-[var(--text-secondary)] truncate">
                    {authUser.email}
                  </div>
                </div>
              </div>

              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60">
                <span
                  className={`w-2 h-2 rounded-full ${statusMeta.dotClass}`}
                  aria-hidden="true"
                />
                <span className={statusMeta.textClass}>{statusMeta.label}</span>
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-[var(--border-subtle)] text-xs">
              <div className="p-2.5 rounded-[14px] bg-[var(--bg-canvas)]/45 border border-[var(--border-subtle)]">
                <div className="text-[11px] text-[var(--text-secondary)]">
                  Última sincronização
                </div>
                <div className="font-display-tabular font-semibold text-[var(--text-primary)] mt-0.5">
                  {formattedLastSync}
                </div>
              </div>
              <div className="p-2.5 rounded-[14px] bg-[var(--bg-canvas)]/45 border border-[var(--border-subtle)]">
                <div className="text-[11px] text-[var(--text-secondary)]">
                  Dispositivo atual (Handoff)
                </div>
                <div className="font-medium text-[var(--text-primary)] mt-0.5 inline-flex items-center gap-1.5">
                  <Laptop className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                  <span>{getDeviceLabel()}</span>
                </div>
              </div>
            </div>

            <TactileButton
              onClick={() => void handleForceSync()}
              disabled={syncStatus === 'syncing'}
              className="w-full min-h-[44px] px-4 rounded-[14px] text-xs font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-50"
              style={{
                background: 'var(--accent-gradient)',
                color: 'var(--accent-primary-contrast)',
              }}
            >
              <RefreshCw
                className={`w-4 h-4 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`}
              />
              <span>
                {syncStatus === 'syncing'
                  ? 'Sincronizando...'
                  : 'Forçar Sincronização Agora'}
              </span>
            </TactileButton>

            {syncMessage && (
              <p
                role="status"
                className="text-xs font-medium text-[var(--accent-lime-text)]"
              >
                {syncMessage}
              </p>
            )}
          </div>

          {/* Logout Card */}
          <div className="bento-subcard p-4 rounded-[20px] space-y-3">
            <label className="flex items-start gap-2.5 cursor-pointer text-xs text-[var(--text-secondary)]">
              <input
                type="checkbox"
                checked={clearCacheOnLogout}
                onChange={(e) => setClearCacheOnLogout(e.target.checked)}
                className="mt-0.5 rounded accent-[var(--accent-coral)] cursor-pointer"
              />
              <span>
                Limpar cópia do cache local deste navegador ao sair (use em computadores compartilhados; seus dados na nuvem permanecem intactos).
              </span>
            </label>

            <button
              type="button"
              onClick={() => void signOutUser(clearCacheOnLogout)}
              disabled={authBusy}
              className="w-full min-h-[44px] px-4 rounded-[14px] border border-[var(--accent-coral)] bg-[var(--accent-coral-soft)] text-xs font-semibold text-[var(--accent-coral)] hover:opacity-90 transition-opacity cursor-pointer inline-flex items-center justify-center gap-2"
            >
              <LogOut className="w-4 h-4" />
              <span>Sair da Conta (Logout)</span>
            </button>
          </div>
        </>
      ) : (
        /* Local Mode Callout + Connect Google CTA */
        <div className="bento-subcard p-5 rounded-[20px] space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-[14px] bg-[var(--accent-primary-soft)] flex items-center justify-center shrink-0">
              <Cloud className="w-5 h-5 text-[var(--accent-primary)]" />
            </div>
            <div className="space-y-1">
              <h3 className="font-display text-sm font-semibold text-[var(--text-primary)]">
                Sincronize seu Cockpit em Tempo Real
              </h3>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                Conecte sua conta Google para ativar backup automático no Cloud Firestore e{' '}
                <strong className="text-[var(--text-primary)]">
                  Live Timer Handoff (PC ↔ Celular/Tablet)
                </strong>{' '}
                sem perder nenhum dado já criado localmente.
              </p>
            </div>
          </div>

          {!isFirebaseConfigured && (
            <div
              role="status"
              className="p-3 rounded-[14px] border border-amber-500/40 bg-amber-500/10 space-y-2.5 text-xs text-[var(--text-primary)] leading-relaxed"
            >
              <div>
                {isForcedLocal ? (
                  <>
                    <strong>Modo Local Offline Forçado ativo:</strong> a conexão com o Cloud Firestore foi desabilitada temporariamente para recuperação.
                  </>
                ) : (
                  <>
                    <strong>Firebase não detectado no ambiente:</strong> confira o arquivo{' '}
                    <span className="font-mono-tabular">firebase-applet-config.json</span> (veja{' '}
                    <span className="font-mono-tabular">CLOUD_AUTH_AND_HANDOFF.md</span>) para habilitar o login Google.
                  </>
                )}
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

          <TactileButton
            onClick={() => void signInWithGoogle()}
            disabled={!isFirebaseConfigured || authBusy}
            className="w-full min-h-[48px] px-4 rounded-[14px] text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-45 disabled:cursor-not-allowed"
            style={{
              background: 'var(--accent-gradient)',
              color: 'var(--accent-primary-contrast)',
            }}
          >
            {authBusy ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Conectando ao Google...</span>
              </>
            ) : (
              <>
                <Cloud className="w-4 h-4" />
                <span>Conectar Conta Google</span>
              </>
            )}
          </TactileButton>
        </div>
      )}

      {/* Environment Diagnostic */}
      <div className="bento-subcard p-4 rounded-[20px] flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          {isFirebaseConfigured ? (
            <CheckCircle2 className="w-4 h-4 text-[var(--accent-lime-text)] shrink-0" />
          ) : (
            <CloudOff className="w-4 h-4 text-[var(--text-secondary)] shrink-0" />
          )}
          <div className="min-w-0">
            <div className="text-xs font-semibold text-[var(--text-primary)]">
              Diagnóstico de Ambiente Firebase
            </div>
            <div className="text-[11px] text-[var(--text-secondary)] truncate">
              {isFirebaseConfigured
                ? `Conectado ao Projeto (${firebaseProjectId})`
                : isForcedLocal
                  ? 'Modo Local Forçado (recuperação offline ativa)'
                  : 'Modo Offline Local (firebase-applet-config.json ausente)'}
            </div>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-semibold border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/60 text-[var(--text-secondary)] shrink-0">
          <HardDrive className="w-3 h-3" />
          <span>{isFirebaseConfigured ? 'Firestore Online' : 'Local Only'}</span>
        </span>
      </div>
    </div>
  );
}
