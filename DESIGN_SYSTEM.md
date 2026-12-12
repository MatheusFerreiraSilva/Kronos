# KRONOS — Design System Constitution

> **Versão:** Etapa 3 — Obsidian Glass & Luminous Telemetry  
> **Escopo:** Constituição visual obrigatória para todas as telas atuais e futuras do KRONOS (Cockpit, Login, Modo Foco, Dia D, Radar, Matérias, Picture-in-Picture e Modais).

---

## 1. Filosofia Visual: Tactile Obsidian Bento & Luminous Telemetry

O KRONOS combina o rigor ergonômico de instrumentos de telemetria esportiva/científica com o minimalismo tátil do **Bento Grid** contemporâneo:

1. **Iluminação Direcional Top-Left:** Nenhuma superfície pode parecer um retângulo plano recortado. Os cards emergem do canvas por meio de um gradiente sutil de superfície (`--surface-gradient`), realce especular de `1px` no topo (`--specular-highlight`) e sombra de profundidade inferior (`--card-shadow`).
2. **Acentos Luminosos Funcionais:** A cor vibrante nunca é usada como decoração gratuita. Ela sinaliza foco ativo, urgência temporal, meta atingida ou ação primária (regra 60-30-10).
3. **Regra dos 3 Segundos:** A leitura primária (progresso diário, contagem regressiva do Dia D, ação de 1 toque e estado do ORB) deve ser compreendida instantaneamente sem ruído visual, sem feeds sociais e sem bloqueios invasivos.
4. **Geometria Contínua (Squircle Bento):**
   - Cards principais (`.bento-card`): `border-radius: 28px`
   - Sub-cards aninhados (`.bento-subcard`): `border-radius: 20px`
   - Controles táteis / botões / inputs: `border-radius: 14px` a `16px`, área mínima de toque de `44px × 44px`
   - Pílulas e indicadores lineares: `border-radius: 9999px`

---

## 2. Hierarquia Tipográfica

O sistema tipográfico utiliza **duas famílias complementares** carregadas via Google Fonts (`index.html`):

| Papel | Família | Pesos | Regras de Composição |
| :--- | :--- | :--- | :--- |
| **Display, Títulos, KPIs e Cronômetros** | `Outfit` | `500`, `600`, `700` | `letter-spacing: -0.025em` (display `-0.03em`), `word-spacing: 0.03em` para evitar colisão visual entre palavras curtas, `font-variant-numeric: tabular-nums` obrigatório em contadores, datas e porcentagens. |
| **Interface, Rótulos e Leitura Contínua** | `Plus Jakarta Sans` | `400`, `500`, `600`, `700` | `line-height: 1.5` em textos explicativos, rótulos concisos e contraste WCAG AA garantido (`>= 4.5:1` em texto normal, `>= 3:1` em display). |
| **Leitura Tabular Monoespaçada (Opcional)** | `JetBrains Mono` | `500`, `600` | Reservada a códigos curtos e leituras horárias compactas quando necessário. |

### Regras de Higiene Tipográfica
- Headlines de página sempre usam `text-wrap: balance` e espaçamento limpo (ex.: `"Boa noite, hora de calibrar o foco"`).
- Todos os números em métricas, anéis, gráficos e listas usam `.font-display-tabular` ou `.font-mono-tabular` com `tabular-nums`.
- Inputs de formulário mantêm `font-size >= 16px` no mobile para impedir zoom automático no iOS Safari.

---

## 3. Regras de Superfície, Bordas Especulares e Elevação

**Proibição de Caixas Chapadas:** Nenhum card ou sub-bloco de conteúdo deve usar apenas uma cor sólida plana sem profundidade ou borda especular.

- **`.bento-card`**:
  - `border-radius: 28px`
  - `background: var(--surface-gradient)`
  - `border: 1px solid var(--border-specular)`
  - `box-shadow: inset 0 1px 0 0 var(--specular-highlight), var(--card-shadow)`
  - Hover interativo: elevação suave (`translateY(-3px)`) com transição compositor-only (`180–220ms`, `cubic-bezier(0.22, 1, 0.36, 1)`).
- **`.bento-card-glow`**:
  - Variante para cards prioritários/ativos com aura luminosa sutil (`--accent-glow`) e realce de borda sincronizado com `--accent-primary`.
- **`.bento-subcard`**:
  - `border-radius: 20px`
  - `background: var(--surface-elevated-gradient)`
  - `border: 1px solid var(--border-subtle)`
  - Transição tátil no hover e press (`scale: 0.98`).
- **`.bento-hero-accent`**:
  - Card de destaque de alta relevância (ex.: *Janela de Ouro* no Radar), com gradiente vibrante derivado da atmosfera ativa (`--hero-accent-gradient`) e glow difuso externo (`box-shadow: 0 20px 50px -12px var(--accent-glow)`).

---

## 4. Tokens Semânticos Obrigatórios

Todo componente atual ou futuro deve consumir **exclusivamente** os tokens CSS abaixo (definidos em `src/index.css` e sincronizados via `data-atmosphere` em `src/context/AppContext.tsx`):

| Token CSS | Função |
| :--- | :--- |
| `--bg-canvas` | Fundo base do viewport (sincronizado com `<meta name="theme-color">`) |
| `--canvas-aura` | Gradiente radial sutil emitido do topo da tela |
| `--surface-gradient` | Gradiente direcional dos cards `.bento-card` |
| `--surface-elevated-gradient` | Gradiente dos `.bento-subcard` e controles internos |
| `--border-subtle` | Divisórias internas e bordas secundárias |
| `--border-specular` | Borda perimetral `1px` dos cards Bento |
| `--specular-highlight` | Brilho interno superior de `1px` (`inset 0 1px 0 0`) |
| `--text-primary` / `--text-secondary` | Hierarquia de texto com contraste WCAG AA |
| `--accent-primary` / `--accent-primary-end` | Acento principal da atmosfera ativa (início e fim do gradiente) |
| `--accent-primary-contrast` | Cor de texto sobre fundos `--accent-primary` |
| `--accent-secondary` | Acento complementar (meta atingida, sinais de suporte) |
| `--accent-gradient` | `linear-gradient(135deg, var(--accent-primary), var(--accent-primary-end))` |
| `--accent-glow` | Sombra difusa colorida para elementos ativos e gráficos |
| `--card-shadow` | Sombra base de elevação dos cards |
| `--ring-track` | Trilha translúcida de anéis e barras de progresso |

---

## 5. Motor de 4 Atmosferas Curadas

Todas as atmosferas são persistidas em `localStorage` (`kronos.atmosphere`) e alteram simultaneamente o canvas, superfícies, acentos, gráficos SVG, glow do mascote ORB, `<meta name="theme-color">` e o `<BrandLogo />`:

| ID | Nome | Canvas | Superfície Card | Acento Principal | Acento Secundário | BrandLogo Auto |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `obsidian-coral` *(padrão)* | Obsidian & Solar Coral | `#08080A` | `#1B1B22` → `#121216` | `#FF4D4D` → `#FF8A5B` | `#C8F53B` | `kronos-logo-dark.png` *(ou `lime` em 100%)* |
| `midnight-cobalt` | Midnight & Electric Periwinkle | `#070A12` | `#151B2E` → `#0E1220` | `#5E6AD2` → `#8B5CF6` | `#38BDF8` | `kronos-logo-dark.png` *(ou `lime` em 100%)* |
| `graphite-lime` | Graphite & Volt Lime | `#0A0C0B` | `#171C19` → `#101412` | `#C8F53B` → `#34D399` | `#FF5C5C` | `kronos-logo-dark.png` *(ou `lime` em 100%)* |
| `alabaster-studio` | Alabaster & Studio Coral | `#F2F4F8` | `#FFFFFF` → `#F8F9FC` | `#F43F5E` → `#FB7185` | `#4F46E5` | `kronos-logo-light.png` *(ou `lime` em 100%)* |

---

## 6. Regras de Sincronização de Marca, ORB & PWA

1. **Brand Assets Oficiais (`public/brand/`):**
   - `kronos-logo-dark.png`: Atmosferas escuras com meta < 100%.
   - `kronos-logo-light.png`: `alabaster-studio` com meta < 100%.
   - `kronos-logo-lime.png`: Estado de celebração (meta diária >= 100% em qualquer atmosfera).
   - `kronos-logo-split.png`: Assinatura contrastada em Configurações, PWA e futuro Login.
   - `kronos-icon-pwa.png` & `kronos-favicon.png`: Ícone instalável e favicon.
2. **ORB Mascot:** Cápsula em vidro escuro translúcido com reflexo especular superior de `1px`, borda sutil reativa à atmosfera e olhos geométricos com *drop-shadow* luminoso vinculado ao estado atual (Pronto, Modo Foco ou Meta 100%).
3. **Performance & Acessibilidade:** Evitar `backdrop-filter: blur(...)` em overlays full-screen de modais; respeitar `@media (prefers-reduced-motion: reduce)` e manter áreas seguras móveis (`env(safe-area-inset-top/bottom)`).
