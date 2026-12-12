# KRONOS — Architectural Constitution

> **Versão:** Etapa 8 (Final) — Google Auth, Cloud Firestore & Live Timer Handoff  
> **Escopo:** Constituição técnica obrigatória para as Etapas 4, 5, 6, 7, 7.5 e 8 do KRONOS.

---

## 1. Filosofia Operacional

1. **Zero Rede Social:** O KRONOS é um cockpit individual de alta precisão. Não existem feeds públicos, rankings comparativos ou compartilhamento social.
2. **Zero Bloqueio Invasivo:** O aplicativo nunca sequestra permissões do sistema operacional ou trava outros aplicativos. A disciplina nasce da clareza visual, do comprometimento temporal e do **Escudo Comportamental ORB** (`visibilitychange` com janela de graça de 45 segundos).
3. **Telemetria Honesta:** Toda métrica exibida na interface deriva de timestamps reais (`Date.now()` / ISO 8601) e sessões gravadas — nunca de incrementos cegos de `setInterval(+1)` nem números estáticos chumbados nos componentes.

---

## 2. Single Source of Truth (`src/context/AppContext.tsx`)

O `AppContext` é a única fonte reativa de verdade do aplicativo:

- **Persistência Local Oficial (Namespace `*_v1`, Etapas 4–7.5):**
  - `kronos_preferences_v1` → Preferências globais reativas `UserPreferences` (`atmosphere`, `dailyGoalMinutes`, `defaultFocusMinutes`, `autoOvertimeEnabled`, `overtimeHeartbeatMinutes`, `orbShieldEnabled`, `soundEnabled`, `defaultSleepHours`, `schemaVersion: 1`, `updatedAt`).
  - `kronos_sessions_v1` → Histórico real `StudySession[]` (inicializado com seed realista da semana atual apenas se inexistente e `kronos_disable_seed_v1 !== 'true'`).
  - `kronos_active_timer_v1` → Estado sobrevivente de sessão ativa `ActiveTimerState | null` (permite recarregar a página ou bloquear a tela do celular sem perder segundos).
  - `kronos_subjects_v1` / `kronos_dday_v1` → Disciplinas e projetos Dia D com metadados `updatedAt` e `schemaVersion: 1`.
  - `kronos_disable_seed_v1` → Trava anti-ressurreição ativada após importação ou reset.
- **Derivação Reativa:**
  - `todayTotalSeconds`, `todayEffectiveSeconds` e `dailyGoalProgress` são recalculados automaticamente a partir das sessões de `sessions[]` cujo dia local coincide com hoje.
  - `weeklyPulse` (Seg–Dom da semana corrente), `circadianSlots` (Heatmap 7×6) e os acumulados semanais das matérias (`weeklyMinutes`, `sessionsCount`) são derivados diretamente de `sessions[]`.
  - Quando `dailyGoalProgress >= 1.0`, o `BrandLogo` alterna para `kronos-logo-lime.png` e o mascote `ORB` entra em estado de celebração (`goal_completed`).

---

## 3. Contrato de Dados (`src/types/kronos.ts`)

### `ActiveTimerState`
Representa uma sessão em andamento baseada em relógio real (`Date.now()`):
- `id: string`
- `subjectId: string`
- `mode: 'stopwatch' | 'countdown'`
- `targetSeconds: number` (`0` para cronômetro livre; `> 0` para timer regressivo com transição para Overtime)
- `startedAt: number` (`Date.now()`)
- `pausedAt: number | null`
- `accumulatedPausedMs: number`
- `pauseCount: number`
- `quickLookups: number` (saídas da aba `<= 45s`)
- `shieldBreaks: number` (saídas da aba `> 45s`)
- `overtimeAlertAcknowledged: boolean`
- `overtimeAlertStartedAt: number | null` (início da janela de 5 min do Heartbeat aos 30 min extras)

### `StudySession`
Registro imutável salvo ao encerrar um bloco:
- Identificação e janela temporal: `id`, `subjectId`, `mode`, `startedAt` (ISO), `endedAt` (ISO), `hourOfDay` (`0–23`), `dayOfWeek` (`0–6`).
- Durações: `plannedSeconds`, `baseSeconds`, `overtimeSeconds`, `totalSeconds`.
- Telemetria de execução: `pauseCount`, `quickLookups`, `shieldBreaks`, `subjectiveFocus` (`1 | 2 | 3`).
- Eficiência calculada: `realQuality` ($Q_{real} \in [0, 1]$), `effectiveSeconds` (`Math.round(totalSeconds * realQuality)`).
- Metadados de sincronização: `updatedAt?: string`, `schemaVersion?: 1`.

### `Subject` e `DDayProject` (Etapa 5 + Etapa 7.5)
- `Subject`: adiciona `defaultPriority: 'low' | 'medium' | 'high'` (sincronizado com `priority`), `weeklyGoalMinutes?: number`, `isArchived?: boolean`, `updatedAt?: string` e `schemaVersion?: 1`. Disciplinas arquivadas preservam todo o histórico em `sessions[]` e nos projetos Dia D existentes, mas ficam ocultas dos seletores ativos de `Hoje` e criação de novos `Dia D`. Não é permitido arquivar disciplina com cronômetro ativo.
- `DDaySubjectAllocation`: `{ subjectId: string; priority: 'low' | 'medium' | 'high'; targetHours: number }`.
- `DDayProject`: `{ id, title, subtitle?, examDateTime, createdAt, dailySleepHours, subjects: DDaySubjectAllocation[], status: 'active' | 'completed' | 'archived', updatedAt?, schemaVersion? }` persistido em `kronos_dday_v1`.

---

## 4. Fórmulas Auditáveis (`src/utils/telemetry.ts`)

### Tempo Real Decorrido
```ts
refMs = timer.pausedAt ?? nowMs
elapsedSeconds = Math.max(0, Math.floor((refMs - timer.startedAt - timer.accumulatedPausedMs) / 1000))
```
No modo `countdown`:
- Enquanto `elapsedSeconds <= targetSeconds`: `baseSeconds = elapsedSeconds`, `overtimeSeconds = 0`, `remainingSeconds = targetSeconds - elapsedSeconds`.
- Ao atingir `elapsedSeconds > targetSeconds`: entra automaticamente em **Overtime**, fixando `baseSeconds = targetSeconds` e somando `overtimeSeconds = elapsedSeconds - targetSeconds`.

### Qualidade Real ($Q_{real}$) e Horas Efetivas
- **Penalidade suave por pausas:** $\text{pauseFactor} = e^{-0.15 \cdot \text{pauseCount}}$
- **Escudo Comportamental ORB:** $\text{shieldFactor} = \max(0.55,\; 1 - 0.15 \cdot \text{shieldBreaks})$ (ou `1.0` se `shieldBreaks === 0`)
- **Score Objetivo (70%):** $\text{objectiveScore} = \min(1,\; \text{pauseFactor} \cdot \text{shieldFactor})$
- **Score Subjetivo (30%):** $\text{subjectiveScore} = \text{subjectiveFocus} / 3$
- **Bônus de Consistência em Overtime:** $+0.03$ quando concluiu o alvo regressivo e realizou Overtime focado, limitado ao teto `1.0`:
  $$Q_{real} = \min\Big(1,\; 0.7 \cdot \text{objectiveScore} + 0.3 \cdot \text{subjectiveScore} + \text{overtimeBonus}\Big)$$
- **Segundos / Horas Efetivas:** $T_{eff} = \text{round}(T_{total} \cdot Q_{real})$

### Tempo Bruto vs. Horas Úteis Líquidas (Dia D)
- `totalRemainingMs = Math.max(0, new Date(project.examDateTime).getTime() - nowMs)`
- `totalRemainingHours = totalRemainingMs / 3_600_000`
- `remainingDaysFloat = totalRemainingHours / 24`
- `netUsefulHours = Math.max(0, totalRemainingHours - (remainingDaysFloat * project.dailySleepHours))`

### Vínculo Automático Sessão ↔ Projetos Dia D
- Toda sessão com `startedAt` entre `project.createdAt` e `project.examDateTime` alimenta automaticamente os projetos Dia D ativos que contêm `session.subjectId`.
- Se mais de um projeto Dia D ativo compartilhar a mesma matéria, os `effectiveSeconds` da sessão são distribuídos proporcionalmente ao peso de urgência de cada prova.

### Calibrador Bayesiano de Ritmo ($\hat{\beta}_i \in [0.85, 1.40]$) & Índice de Prioridade ($IPD_i$)
- **Ritmo ($\hat{\beta}_i$):** inicia em `1.00` (prior Bayesiano) e acompanha a razão entre tempo planejado/bruto e tempo efetivo concluído na disciplina, limitado ao intervalo `[0.85, 1.40]`.
- **Pesos:** `low -> 1.0`, `medium -> 2.5`, `high -> 4.0`.
- **Déficit:** $\text{deficitRatio} = \max(0,\; 1 - \text{effectiveHoursDone} / \max(0.5,\; \text{targetHours}))$
- **Dias úteis equivalentes:** $\text{effectiveDaysLeft} = \max(0.25,\; \text{netUsefulHours} / 16)$
- **Score $IPD_i$:**
  $$IPD_i = w \cdot \text{deficitRatio} \cdot \frac{\hat{\beta}_i}{\sqrt{\text{effectiveDaysLeft}}}$$
- **Curva de Momentum ($M_t$):** classifica o dia em `Em aquecimento` (`< 50%`), `Momentum estável` (`50%–99%`) ou `Meta atingida` (`>= 100%`) ponderando sequência ativa.

---

## 5. Arquitetura Modular da Central de Configurações (`src/components/settings/`) e Camada Nuvem

- `SettingsModal.tsx` — Orquestrador modal enxuto (`z-50`), atalho `Escape`, abas responsivas e 5 seções dedicadas (`Conta & Nuvem`, `Foco & Timer`, `Dia D`, `Atmosfera`, `Dados & Reset`).
- `AccountSyncSettingsSection.tsx` — Status da conta Google, botão **Forçar Sincronização Agora**, diagnóstico de ambiente Firebase e controle de Logout (com preservação ou limpeza de cache local).
- `FocusSettingsSection.tsx` — Meta diária, bloco padrão, auto-overtime, heartbeat, Escudo ORB e sinalização sonora com teste acústico.
- `DDaySettingsSection.tsx` — Janela de sono padrão descontada e preservação histórica de provas.
- `AtmosphereSettingsSection.tsx` — Seleção das 4 Atmosferas curadas, assinatura Split Duotone e instalação PWA.
- `DataDangerZoneSection.tsx` — Telemetria de storage local, exportação/restauração `.JSON` e Reset em 2 Níveis (`Limpar Dados Exemplo` + confirmação `ZERAR`, propagados ao Firestore quando logado).
- `src/lib/firebase.ts` — Inicialização resiliente de Firebase Auth (Google) e Firestore via `getFirestore(app, databaseId)` com leitura primária de `firebase-applet-config.json`, fallback `VITE_FIREBASE_*`, bypass de recuperação (`kronos_force_local_v1`) e detecção `isFirebaseConfigured` sem quebra em ambientes locais ou iframes.
- `src/components/AppErrorBoundary.tsx` — Barreira global de erros em `src/main.tsx` com botões **Recarregar Aplicativo** e **Forçar Modo Local Offline**.
- `src/services/cloudSyncService.ts` — Protocolo bidirecional *Last-Write-Wins* (`mergeLocalAndCloudData` via `updatedAt`), persistência por sessão (`users/{uid}/sessions/{sessionId}`) com saneamento de ID e **Live Timer Handoff** anti-loop via `deviceId`.
- `src/components/LoginScreen.tsx` — Entrada flagship Split Duotone com Google Sign-In, orientação de popup para preview em iframe e entrada imediata em Modo Local (Offline).

---

## 6. Checklist Progressivo das Etapas

- [x] **Etapa 1:** Fundação arquitetural, filosofia, Bento Grid, responsividade multiplataforma e micro-interações.
- [x] **Etapa 2:** Identidade visual oficial (`public/brand/*`), `BrandLogo`, `SplashScreen` e configuração completa de PWA.
- [x] **Etapa 3:** Design System *Obsidian Glass & Neon Telemetry*, `DESIGN_SYSTEM.md` e motor de 4 Atmosferas sincronizado.
- [x] **Etapa 4:** Motor temporal real (`Date.now()`), Web Audio API iOS-safe (`soundEngine.ts`), `FocusModeView`, Overtime com Heartbeat de 30 min, Escudo ORB de 7 estados, `SessionCompleteModal` e sincronização global em `sessions[]`.
- [x] **Etapa 5:** Upgrade completo do módulo `Dia D` (data/hora exata, horas úteis líquidas, vínculo automático multi-prova, gráficos SVG animados, $IPD_i$ + $\hat{\beta}_i$) e Hub de `Matérias` com arquivamento e KPIs derivados de `sessions[]`.
- [x] **Etapa 6 (Radar Determinístico):** Motor determinístico `radarInsightsEngine.ts` + `RADAR_ENGINE.md`, mapa circadiano `7 × 24` (EMA $\alpha=0.3$ + Janela de Ouro 3h), limiar de confiança estatística, matriz de consistência 16 semanas estilo GitHub, aproveitamento líquido e diagnóstico de 6 dimensões a partir de `sessions[]`.
- [x] **Etapa 7 (Sidebar + Reset):** `SHELL_AND_SETTINGS.md`, redesign em 3 zonas do `NavigationShell`, `SettingsModal` em 4 seções, contrato reativo `UserPreferences` (`kronos_preferences_v1`), exportação/importação `.JSON` e reset em 2 níveis com proteção anti-ressurreição (`kronos_disable_seed_v1`).
- [x] **Etapa 7.5 (Auditoria Técnica & Pre-Flight Nuvem):** `CLOUD_SYNC_READINESS.md`, saneamento de chaves legadas, metadados `updatedAt` + `schemaVersion: 1`, proteção contra arquivamento com timer ativo e timer órfão, blindagem de Empty States sem `NaN`/`undefined`, escala única de `z-index` e modularização de `SettingsModal` em `src/components/settings/`.
- [x] **Etapa 8 (Firebase Auth + Firestore Handoff):** `CLOUD_AUTH_AND_HANDOFF.md`, `firebase-blueprint.json`, `firestore.rules`, `LoginScreen` Split Duotone, Google Sign-In, Cloud Firestore com cache offline, merge *Last-Write-Wins*, Live Timer Handoff anti-loop (`deviceId`) e aba `Conta & Nuvem`.
- [x] **Etapa 8.5 (Resgate & Resiliência Total):** Leitura primária de `firebase-applet-config.json`, remoção de `VITE_FIREBASE_*` de `.env.example`, fundo Obsidian imediato no `index.html`, `AppErrorBoundary` global com `kronos_force_local_v1`, `getFirestore(app, databaseId)` sem trava de IndexedDB em iframe, timeout de segurança de 2000ms em `authLoading` e saneamento de IDs no Firestore.
