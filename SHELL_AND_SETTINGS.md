# KRONOS — Navigation Shell, UserPreferences & Data Governance

> **Versão:** Etapa 7 — Sidebar Obsidian Glass, Central de Configurações em 4 Seções & Governança Local  
> **Escopo:** Contrato arquitetural da navegação responsiva, preferências reativas globais, backup/restauração JSON e protocolo de reset em 2 níveis (com proteção anti-ressurreição de seed e preparação para a Etapa 8).

---

## 1. Arquitetura do `NavigationShell` (Hierarquia em 3 Zonas)

### Desktop (`>= 1024px` / `lg`)
Barra lateral flutuante em **Obsidian Glass** (`268px` de largura, `rounded-[28px]`, suspensa a `16px` das bordas com `backdrop-blur-2xl`, borda especular `1px` e realce superior). A área principal compensa com `lg:pl-[300px]` (`268 + 16 + 16`).

1. **Zona 1 — Identidade & Pulso Vivo:**
   - `<BrandLogo variant="auto" />` sincronizado com a atmosfera ativa e estado de meta (`100%` ativa o selo Lima).
   - Subcard compacto (`.bento-subcard`) exibindo o mascote `<OrbMascot compact />`, leitura ao vivo do cronômetro ativo (`subject.name` + relógio `MM:SS` / `HH:MM:SS` ou Overtime) ou resumo de progresso diário (`estudado / meta`), além do selo discreto de armazenamento (`Modo Local • Sincronizado`).
2. **Zona 2 — Navegação Principal (`flex-1`):**
   - Kicker tipográfico discreto `NAVEGAÇÃO`.
   - 4 destinos canônicos (`Hoje`, `Dia D`, `Radar`, `Matérias`) com ícones Lucide `strokeWidth={2}`, indicador animado `layoutId="activeNavPill"` e **badges dinâmicos em tempo real**:
     - `Hoje`: porcentagem da meta diária (`0%–999%`, destacando em Lima ao atingir `100%`).
     - `Dia D`: contagem regressiva mais próxima (`D-X` ou `48h` ao vivo; sem badge se nenhum projeto ativo).
     - `Radar`: `Calibrando` quando abaixo do limiar estatístico ou o intervalo curto da *Janela de Ouro* (ex.: `08h–11h`).
     - `Matérias`: contagem de disciplinas ativas (`activeSubjects.length`).
3. **Zona 3 — Controles de Cockpit:**
   - Divisória sutil `border-t`.
   - Seletor rápido de **Atmosfera** (pílula com dupla de swatches e nome curto do tema, abrindo popover animado acima do rodapé).
   - Botão de **Configurações** largura total com atalho global `⌘,` / `Ctrl+,`.

### Mobile & Tablet (`< 1024px`)
- **Top Header Minimalista:** `<BrandLogo />` à esquerda, `<OrbMascot compact />` no centro e botões táteis (`min-h-[44px] min-w-[44px]`) para Atmosfera e Configurações à direita.
- **Floating Bottom Dock:** Barra flutuante inferior (`rounded-[24px]`, `backdrop-blur-2xl`, `safe-bottom-offset`) com os 4 destinos, `layoutId="mobileNavPill"` e pílulas de status compactas, mantendo folga inferior (`pb-32`) para evitar colisão com a pílula do timer minimizado.

---

## 2. Contrato Global `UserPreferences` (`kronos_preferences_v1`)

Definido em `src/types/kronos.ts` e gerenciado pelo `AppContext.tsx` (mantendo compatibilidade espelhada com a chave legada `kronos_settings_v1` e `kronos.atmosphere`):

| Campo | Tipo | Padrão | Módulos Sincronizados |
| :--- | :--- | :--- | :--- |
| `atmosphere` | `AtmosphereId` | `'obsidian-coral'` | `data-atmosphere`, `BrandLogo`, gráficos SVG, `<meta name="theme-color">` |
| `dailyGoalMinutes` | `number` (`60–720`) | `240` (`4h`) | `HojeView` (Anel Diário + Pulso Semanal), `NavigationShell` (badge `Hoje`), `OrbMascot` |
| `defaultFocusMinutes` | `number` (`25 \| 30 \| 50 \| 60` ou custom `5–180`) | `50` | `HojeView` (botão padrão do Launcher + fallback), `AppContext.startQuickSubjectSession` |
| `autoOvertimeEnabled` | `boolean` | `true` | `FocusModeView`: se `true`, transita ao `+00:01` em `00:00`; se `false`, pausa no alvo e toca chime |
| `overtimeHeartbeatMinutes` | `number` (`15 \| 30 \| 45 \| 0`) | `30` | `FocusModeView`: intervalo do check-in de Overtime (`0` desativa o alerta automático) |
| `orbShieldEnabled` | `boolean` | `true` | `FocusModeView`: habilita ou suspende a escuta `visibilitychange` (janela de graça 45s) |
| `soundEnabled` | `boolean` | `true` | `soundEngine.ts` + `FocusModeView` + botão **Testar Som** no `SettingsModal` |
| `defaultSleepHours` | `number` (`4–12`) | `8` | `DiaDView` (valor inicial de sono descontado ao criar um novo projeto Dia D) |

---

## 3. Protocolo de Backup JSON & Reset em 2 Níveis

Implementado de forma pura e testável em `src/utils/backupAndReset.ts` e exposto via `AppContext`:

### Exportação (`exportBackupJSON`)
Gera JSON formatado com schema versionado `version: "1.0"`, timestamp ISO `exportedAt`, `preferences`, `subjects`, `ddayProjects` e `sessions`, disparando download local com nome `kronos-backup-YYYY-MM-DD.json`.

### Restauração (`importBackupJSON`)
Valida rigorosamente estrutura, versão (`"1.0"`), tipos e arrays obrigatórios antes de aplicar qualquer alteração ao estado. Em backups válidos, restaura todas as coleções e preferências, limpa eventual timer órfão e ativa `kronos_disable_seed_v1 = 'true'`.

### Reset em 2 Níveis & Anti-Ressurreição de Seed
- **Chave `kronos_disable_seed_v1`:** Sempre que definida como `'true'`, a inicialização do `AppContext` no reload (`F5`) **proíbe** a reinjeção automática de `INITIAL_SUBJECTS`, `createInitialDDayProjects` ou `createInitialSessions`, mesmo quando os arrays estiverem vazios (`[]`).
- **Nível 1 — `clearDemoData()` (*Limpar Dados Exemplo*):**
  - Remove sessões com prefixo `seed-`, projetos Dia D de exemplo (`dday-residencia`, `dday-enare`) e matérias de seed (`farma`, `anat`, `semi`, `pato`) **que não estejam referenciadas** por nenhuma sessão ou projeto real do usuário.
  - Ativa `kronos_disable_seed_v1 = 'true'`.
- **Nível 2 — `factoryResetAllData()` (*Apagar Todo o Conteúdo*):**
  - Exige digitação literal de **`ZERAR`** na interface do `SettingsModal` antes de habilitar o botão de confirmação.
  - Descarta `activeTimer`, zera `sessions = []`, `ddayProjects = []`, `subjects = []`, restaura `UserPreferences` padrão preservando a `atmosphere` escolhida, ativa `kronos_disable_seed_v1 = 'true'` e retorna `activeTab` para `'hoje'`.

---

## 4. Slots Reservados para a Etapa 8 (Firebase Auth + Firestore)

Para que a Etapa 8 conecte autenticação e nuvem sem refatoração visual:
1. **Zona 1 do `NavigationShell`:** O badge `"Modo Local • Sincronizado"` e o subcard superior reservam espaço para avatar/e-mail do usuário Google e indicador de status de sincronização (`Sincronizado na nuvem` / `Offline`).
2. **Zona 3 do `NavigationShell`:** Área inferior preparada para botão de `Entrar / Sair`.
3. **Seção 4 do `SettingsModal`:** Card de armazenamento preparado para exibir status da conta autenticada e migração automática `localStorage -> Firestore` preservando o mesmo contrato `KronosBackupPayload`.
