import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  Cloud,
  Database,
  Download,
  Eraser,
  FileUp,
  Trash2,
} from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { useApp } from '../../context/AppContext';
import { toLocalIsoDate } from '../../utils/telemetry';
import { TactileButton } from '../MotionPrimitives';

export function DataDangerZoneSection() {
  const {
    theme,
    sessions,
    subjects,
    ddayProjects,
    exportBackupJSON,
    importBackupJSON,
    clearDemoData,
    factoryResetAllData,
    setIsSettingsOpen,
  } = useApp();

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

  return (
    <div
      className="space-y-4"
      role="tabpanel"
      aria-label="Dados, Backup e Zona de Perigo"
    >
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
                  theme === 'light' ? 'text-amber-600' : 'text-amber-400'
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
                    onChange={(e) => setZerarConfirmInput(e.target.value)}
                    placeholder="Digite ZERAR"
                    autoComplete="off"
                    className="flex-1 min-h-[44px] px-3.5 rounded-[14px] border border-[var(--accent-coral)]/50 bg-[var(--bg-canvas)] text-base font-display-tabular text-[var(--text-primary)] placeholder:text-[var(--text-secondary)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-coral)]"
                  />
                  <button
                    type="button"
                    disabled={zerarConfirmInput.trim() !== 'ZERAR'}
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
  );
}
