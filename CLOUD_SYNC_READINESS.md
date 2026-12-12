# KRONOS — Cloud Sync Readiness & Stage 8 Handoff (`CLOUD_SYNC_READINESS.md`)

> **Versão:** Etapa 7.5 — Auditoria Técnica, Blindagem Local & Pre-Flight para Nuvem  
> **Escopo:** Contrato definitivo de persistência local, metadados de sincronização, escala de camadas (`z-index`), integridade referencial e topologia preparada para a **Etapa 8 (Firebase Auth + Cloud Firestore)** — sem implementar autenticação ou nuvem antes da Etapa 8.

---

## 1. Inventário Oficial de `localStorage` (Namespace `*_v1`)

A partir da Etapa 7.5, o KRONOS opera exclusivamente com **6 chaves oficiais** em `localStorage`:

| Chave Oficial | Contrato / Conteúdo | Função |
| :--- | :--- | :--- |
| `kronos_preferences_v1` | `UserPreferences` (`schemaVersion: 1`, `updatedAt`) | Atmosfera, meta diária, bloco padrão, overtime, heartbeat, Escudo ORB, áudio e sono padrão |
| `kronos_subjects_v1` | `Subject[]` (`schemaVersion: 1`, `updatedAt`) | Disciplinas cadastradas (ativas e arquivadas) |
| `kronos_dday_v1` | `DDayProject[]` (`schemaVersion: 1`, `updatedAt`) | Projetos regressivos Dia D e suas alocações por matéria |
| `kronos_sessions_v1` | `StudySession[]` (`schemaVersion: 1`, `updatedAt`) | Histórico imutável de sessões cronometradas (Single Source of Truth) |
| `kronos_active_timer_v1` | `ActiveTimerState \| null` | Sessão em andamento baseada em `Date.now()` para resiliência a reload |
| `kronos_disable_seed_v1` | `'true' \| null` | Trava anti-ressurreição que impede reinjeção de dados de demonstração após limpeza/reset |

### Chaves Legadas Saneadas Automaticamente
Na inicialização do `AppContext` (após migração única de preferências antigas, caso `kronos_preferences_v1` ainda não exista) e durante `factoryResetAllData()`, as seguintes chaves obsoletas são removidas permanentemente:
- `kronos.atmosphere`
- `kronos_settings_v1`
- `kronos_exams_v1`
- `kronos_theme`
- `kronos_atmosphere`
- `kronos_tasks`
- `kronos_demo_mode`

---

## 2. Contrato de Metadados de Sincronização

Todo registro persistido nas coleções principais (`Subject`, `DDayProject`, `StudySession` e `UserPreferences`) carrega:

- `schemaVersion?: 1` (versão do contrato de dados para evoluções futuras sem quebra)
- `updatedAt?: string` (timestamp ISO 8601 atualizado automaticamente em toda criação, edição ou migração)

Registros importados via `.JSON` ou carregados de versões anteriores recebem normalização retroativa automática com `schemaVersion: 1` e `updatedAt` válido caso ausentes.

---

## 3. Regras de Integridade Referencial & Estado Zerado

1. **Bloqueio de Arquivamento com Timer Ativo:** É proibido arquivar ou excluir uma disciplina enquanto `activeTimer?.subjectId === subjectId`. A UI exibe aviso explícito orientando encerrar ou descartar o cronômetro antes.
2. **Prevenção de Timer Órfão:** `startTimer` e `startQuickSubjectSession` validam previamente se a disciplina existe e não está arquivada (`!isArchived`). No boot, timers órfãos apontando para matérias inexistentes são descartados automaticamente.
3. **Disciplinas Arquivadas no Dia D:** Provas já vinculadas a uma disciplina posteriormente arquivada preservam nome, cor e métricas históricas com o selo discreto `Arquivada`, nunca exibindo `undefined`.
4. **Sanitização de Backup `.JSON`:** `validateAndParseBackupJSON` rejeita payloads corrompidos, deduplica IDs, normaliza preferências parciais e reconstrói eventuais referências de `subjectId` presentes em sessões importadas.
5. **Estado Zerado (`NaN`-Safe):** Todos os cálculos de `telemetry.ts` e `radarInsightsEngine.ts` e todas as 4 telas (`Hoje`, `Dia D`, `Radar`, `Matérias`), além de `OrbMascot` e `NavigationShell`, operam sem `NaN`, `Infinity` ou `undefined` quando `sessions = []`, `ddayProjects = []` e `subjects = []`.

---

## 4. Escala Oficial de Camadas (`z-index`)

| Camada | Uso Exclusivo |
| :--- | :--- |
| `z-20` | Pílula minimizada do cronômetro (`bottom-24 lg:bottom-6`) |
| `z-30` | `NavigationShell` (Sidebar flutuante desktop, Header mobile, Bottom Dock mobile) |
| `z-40` | Popover rápido de Atmosfera, banners de status offline e toasts do Escudo ORB |
| `z-50` | `SettingsModal` e modais de criação/edição (`Dia D`, `Matérias`, criação rápida na `Hoje`) |
| `z-[60]` | `FocusModeView` (Tela Imersiva de Modo Foco) |
| `z-[70]` | `SessionCompleteModal` (Conclusão e ajuste fino acima do Modo Foco) |
| `z-[80]` | `SplashScreen` de inicialização |

---

## 5. Topologia Pre-Flight para a Etapa 8 (Firebase Auth + Cloud Firestore)

> **Nota:** Esta topologia está documentada e preparada estruturalmente para a Etapa 8; nenhuma chamada Firebase está ativa na Etapa 7.5.

```text
users/{uid}/
  ├── preferences/
  │     └── main                 -> UserPreferences (schemaVersion: 1, updatedAt)
  ├── subjects/{subjectId}       -> Subject (schemaVersion: 1, updatedAt)
  ├── ddayProjects/{projectId}   -> DDayProject (schemaVersion: 1, updatedAt)
  ├── sessions/{sessionId}       -> StudySession (imutável pós-conclusão, schemaVersion: 1, updatedAt)
  └── runtime/
        └── activeSession        -> ActiveSessionCloudDoc | null
```

### Contrato de `activeSession` (`users/{uid}/runtime/activeSession`)
```ts
export interface ActiveSessionCloudDoc {
  id: string;
  subjectId: string;
  mode: 'stopwatch' | 'countdown';
  targetSeconds: number;
  startedAtMs: number;          // Epoch UTC (Date.now())
  pausedAtMs: number | null;
  accumulatedPausedMs: number;
  pauseCount: number;
  quickLookups: number;
  shieldBreaks: number;
  overtimeAlertAcknowledged: boolean;
  overtimeAlertStartedAtMs: number | null;
  deviceId: string;             // Identificador do dispositivo emissor
  updatedAt: string;            // ISO 8601 para resolução Last-Write-Wins
  schemaVersion: 1;
}
```

### Slots Modulares Reservados na UI
- **`src/components/settings/`:** Seções independentes (`FocusSettingsSection`, `DDaySettingsSection`, `AtmosphereSettingsSection`, `DataDangerZoneSection`) orquestradas por `SettingsModal.tsx`, com slot reservado na navegação lateral para a futura aba `Conta & Nuvem` da Etapa 8.
- **`NavigationShell.tsx`:** Selo de status na Zona 1 e espaço no rodapé da Zona 3 prontos para avatar/e-mail Google e indicador de sincronização remota.
