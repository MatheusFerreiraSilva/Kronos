import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, HardDrive, RefreshCw } from 'lucide-react';
import { FORCE_LOCAL_STORAGE_KEY } from '../lib/firebase';

interface AppErrorBoundaryProps {
  children: ReactNode;
}

interface AppErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class AppErrorBoundary extends Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  state: AppErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  static getDerivedStateFromError(error: Error): AppErrorBoundaryState {
    return {
      hasError: true,
      errorMessage:
        error?.message?.trim() || 'Erro inesperado durante a renderização.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[KRONOS] AppErrorBoundary capturou falha:', error, info);
  }

  private handleReload = (): void => {
    window.location.reload();
  };

  private handleForceLocalOffline = (): void => {
    try {
      window.localStorage.setItem(FORCE_LOCAL_STORAGE_KEY, 'true');
      window.localStorage.setItem('kronos_local_mode_v1', 'true');
    } catch {
      // Ignore restricted storage errors
    }
    window.location.reload();
  };

  render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        className="min-h-screen flex flex-col items-center justify-center px-4 py-8"
        style={{
          backgroundColor: '#08080A',
          color: '#F5F5F7',
        }}
      >
        <div
          className="w-full max-w-[460px] rounded-[28px] p-6 sm:p-8 space-y-5 border"
          style={{
            background: 'linear-gradient(155deg, #1b1b22 0%, #121216 100%)',
            borderColor: 'rgba(255, 255, 255, 0.1)',
            boxShadow: '0 24px 48px -14px rgba(0, 0, 0, 0.72)',
          }}
        >
          <div className="flex items-center gap-3">
            <div
              className="w-11 h-11 rounded-[16px] flex items-center justify-center shrink-0"
              style={{
                backgroundColor: 'rgba(255, 77, 77, 0.16)',
                color: '#FF4D4D',
              }}
            >
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-display text-lg font-bold tracking-tight">
                Recuperação do Cockpit KRONOS
              </h1>
              <p className="text-xs" style={{ color: '#9494A0' }}>
                Seus registros locais continuam preservados.
              </p>
            </div>
          </div>

          <div
            role="alert"
            className="rounded-[16px] p-3.5 text-xs font-mono leading-relaxed break-words border"
            style={{
              backgroundColor: 'rgba(8, 8, 10, 0.65)',
              borderColor: 'rgba(255, 255, 255, 0.08)',
              color: '#F5F5F7',
            }}
          >
            {this.state.errorMessage}
          </div>

          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              onClick={this.handleReload}
              className="w-full min-h-[48px] px-4 rounded-[16px] text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer transition-opacity hover:opacity-90"
              style={{
                background: 'linear-gradient(135deg, #FF4D4D 0%, #FF8A5B 100%)',
                color: '#FFFFFF',
              }}
            >
              <RefreshCw className="w-4 h-4" />
              <span>Recarregar Aplicativo</span>
            </button>

            <button
              type="button"
              onClick={this.handleForceLocalOffline}
              className="w-full min-h-[46px] px-4 rounded-[16px] text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer border transition-colors hover:bg-white/5"
              style={{
                backgroundColor: 'rgba(255, 255, 255, 0.04)',
                borderColor: 'rgba(255, 255, 255, 0.1)',
                color: '#F5F5F7',
              }}
            >
              <HardDrive className="w-4 h-4" />
              <span>Forçar Modo Local Offline</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}
