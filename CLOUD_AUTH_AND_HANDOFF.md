# KRONOS — Cloud Auth, Firestore Sync & Live Timer Handoff (`CLOUD_AUTH_AND_HANDOFF.md`)

> **Versão:** Etapa 8 (Final) — Google Sign-In, Cloud Firestore com Cache Offline & Live Timer Handoff  
> **Escopo:** Configuração do projeto Firebase, regras de segurança por usuário (`users/{uid}`), protocolo de merge *Last-Write-Wins* (`updatedAt`) e sincronização anti-loop do cronômetro ativo (`deviceId`).

---

## 1. Guia Rápido de Configuração Firebase (4 Passos)

> **Nota para Google AI Studio:** Este repositório já acompanha `firebase-applet-config.json` provisionado automaticamente pelo AI Studio (com `firestoreDatabaseId` dedicado). Caso você publique em outro ambiente ou deseje usar um projeto Firebase próprio, preencha as variáveis `VITE_FIREBASE_*` no arquivo `.env` (que têm prioridade sobre o JSON padrão). Se nenhuma configuração estiver presente, o app opera integralmente em **Modo Local (Offline)** sem erros.

1. **Ativar Google Authentication:**
   - No [Firebase Console](https://console.firebase.google.com/), acesse **Authentication → Sign-in method**.
   - Habilite o provedor **Google**, defina o e-mail de suporte e adicione os domínios autorizados de publicação (ex.: `localhost`, domínio do Cloud Run ou domínio customizado).
2. **Criar Banco Cloud Firestore:**
   - Acesse **Firestore Database → Create database** em modo de produção (ou utilize o `firestoreDatabaseId` provisionado).
3. **Configurar Credenciais Web (`.env`):**
   - Copie o objeto `firebaseConfig` em **Project Settings → Your apps (Web)** e preencha no `.env`:
     ```env
     VITE_FIREBASE_API_KEY=...
     VITE_FIREBASE_AUTH_DOMAIN=...
     VITE_FIREBASE_PROJECT_ID=...
     VITE_FIREBASE_STORAGE_BUCKET=...
     VITE_FIREBASE_MESSAGING_SENDER_ID=...
     VITE_FIREBASE_APP_ID=...
     VITE_FIREBASE_DATABASE_ID=
     ```
4. **Publicar Regras de Segurança (`firestore.rules`):**
   - Aplique o arquivo `firestore.rules` do repositório (ou cole no editor **Firestore → Rules**):
     ```rules
     rules_version = '2';
     service cloud.firestore {
       match /databases/{database}/documents {
         match /{document=**} {
           allow read, write: if false;
         }

         match /users/{userId}/data/profile_and_prefs {
           allow get: if request.auth != null && request.auth.uid == userId;
           allow create, update, delete: if request.auth != null
             && request.auth.uid == userId
             && request.auth.token.email_verified == true;
         }

         match /users/{userId}/data/catalog {
           allow get: if request.auth != null && request.auth.uid == userId;
           allow create, update, delete: if request.auth != null
             && request.auth.uid == userId
             && request.auth.token.email_verified == true;
         }

         match /users/{userId}/sessions/{sessionId} {
           allow get, list: if request.auth != null && request.auth.uid == userId;
           allow create, update, delete: if request.auth != null
             && request.auth.uid == userId
             && request.auth.token.email_verified == true;
         }

         match /users/{userId}/state/activeSession {
           allow get: if request.auth != null && request.auth.uid == userId;
           allow create, update, delete: if request.auth != null
             && request.auth.uid == userId
             && request.auth.token.email_verified == true;
         }
       }
     }
     ```
   - *(O arquivo `firestore.rules` no repositório inclui validações estritas de esquema, tamanho de payload e `ownerId == request.auth.uid` em todas as coleções.)*

---

## 2. Topologia no Cloud Firestore (`users/{uid}`)

| Caminho do Documento / Coleção | Conteúdo | Motivo Arquitetural |
| :--- | :--- | :--- |
| `users/{uid}/data/profile_and_prefs` | `{ ownerId, preferences, disableSeed, updatedAt, schemaVersion }` | Sincroniza meta diária, atmosfera, Escudo ORB, áudio, sono padrão e trava anti-seed |
| `users/{uid}/data/catalog` | `{ ownerId, subjects[], ddayProjects[], updatedAt, schemaVersion }` | Catálogo de disciplinas e projetos Dia D com versionamento |
| `users/{uid}/sessions/{sessionId}` | `StudySession` + `ownerId` | Um documento por sessão evita atingir o teto de 1 MB mesmo após milhares de blocos |
| `users/{uid}/state/activeSession` | `{ ownerId, activeTimer, originDeviceId, originDeviceLabel, updatedAt, schemaVersion }` | Estado vivo para **Live Timer Handoff** entre Desktop, Tablet e Celular |

---

## 3. Protocolo de Fusão no Primeiro Login (*Last-Write-Wins*)

Implementado de forma pura e testável em `mergeLocalAndCloudData` (`src/services/cloudSyncService.ts`):

1. **Zero perda de histórico local:** Ao autenticar com Google, o motor baixa `profile_and_prefs`, `catalog` e `sessions` da nuvem e compara com o estado local.
2. **Resolução por `id` + `updatedAt`:**
   - Itens exclusivos de um lado são preservados e propagados ao outro.
   - Itens com mesmo `id` mantêm a versão cujo `Date.parse(updatedAt)` for mais recente (empate favorece a nuvem para convergência multi-dispositivo).
   - Se `disableSeed` for `true` em qualquer lado (ex.: usuário executou `ZERAR` ou limpou dados de exemplo antes de logar), a trava é preservada; registros locais existentes sobem automaticamente caso a nuvem ainda esteja vazia.
3. **Preferências reativas:** Comparadas por `preferences.updatedAt`, propagando imediatamente atmosfera, meta diária e configurações de timer.

---

## 4. Live Timer Handoff Anti-Loop (`deviceId`)

1. Cada navegador gera e persiste um identificador único em `localStorage` (`kronos_device_id_v1`).
2. Toda ação local de timer (`startTimer`, `pauseTimer`, `resumeTimer`, `triggerOvertimeHeartbeat`, `acknowledgeOvertimeHeartbeat`, `discardActiveTimer`, `completeActiveTimer`) grava `users/{uid}/state/activeSession` carimbando `originDeviceId = getDeviceId()`.
3. Quando um dispositivo recebe um snapshot remoto em `onSnapshot`:
   - Se `originDeviceId === getDeviceId()`: o evento é ignorado (impede eco e loop infinito de escritas).
   - Se `originDeviceId !== getDeviceId()` e `activeTimer !== null`: reconstrói o cronômetro com os mesmos `startedAt`, `pausedAt` e `accumulatedPausedMs` sem gerar novo `write`, exibindo o badge **`Sincronizado ao vivo • Outro dispositivo`** (`Handoff Ativo`).
   - Se `originDeviceId !== getDeviceId()` e `activeTimer === null`: limpa o cronômetro local imediatamente sem gravar uma segunda `StudySession`, garantindo que o histórico em `sessions/{sessionId}` permaneça único.

---

## 5. Cache Offline & PWA Auth Guard

- `initializeFirestore(app, { localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }) })` mantém leitura e gravação operacionais mesmo sem internet, sincronizando a fila automaticamente ao reconectar.
- `vite.config.ts` configura `navigateFallbackDenylist: [/^\/__\/auth/]` no Workbox para nunca interceptar rotas de autenticação Google no PWA instalado.
