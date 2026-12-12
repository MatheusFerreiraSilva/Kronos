# KRONOS — Radar Deterministic Engine (`RADAR_ENGINE.md`)

> **Versão:** Etapa 6 — Motor Determinístico de Telemetria Cognitiva  
> **Módulo:** `src/utils/radarInsightsEngine.ts`  
> **Regra Inegociável:** **Zero IA Generativa / Zero LLMs.** Todo diagnóstico, janela horária, índice de regularidade e recomendação tática do KRONOS é calculado localmente de forma 100% determinística e auditável a partir de `sessions[]`, `subjects[]` e `ddayProjects[]`.

---

## 1. Filosofia Analítica

O módulo `Radar` responde três perguntas práticas em menos de 3 segundos:
1. **Quando você rende mais?** (*Mapa Circadiano 7×24 + Janela de Ouro com EMA*)
2. **Quanto do seu tempo vira aprendizado líquido?** (*Aproveitamento Líquido $H_{efetiva}/H_{bruta}$ + Índice de Regularidade*)
3. **O que ajustar hoje?** (*Motor Combinatório de 6 Dimensões com ação direta de 1 toque*)

---

## 2. Limiar de Confiança Estatística

Apenas sessões válidas (`totalSeconds >= 60`) alimentam o cálculo estatístico:

- $\text{totalSessions} = |\{s \in \text{sessions} : s.\text{totalSeconds} \ge 60\}|$
- $\text{totalEffectiveMinutes} = \frac{1}{60}\sum s.\text{effectiveSeconds}$
- **Score de Confiança (0–100):**
  $$\text{confidenceScore} = \min\Big(100,\; \text{round}\big(\max(\frac{\text{totalSessions}}{8},\; \frac{\text{totalEffectiveMinutes}}{360}) \cdot 100\big)\Big)$$
- **Critério de Calibração:**
  - `isCalibrated = (totalSessions >= 5) || (totalEffectiveMinutes >= 180)`
  - Enquanto `!isCalibrated`: exibe barra de progresso `"Calibrando ritmo: X/5 sessões"` e evita diagnósticos absolutos prematuros.

---

## 3. Mapa Circadiano `7 × 24` com EMA ($\alpha = 0.3$) e Janela de Ouro

- **Indexação:**
  - `dayOfWeek` interno segue o padrão JS `0–6` (`0 = Dom .. 6 = Sáb`), com fallback automático para `new Date(session.startedAt).getDay()` caso ausente.
  - A visualização na grade exibe semanas começando na segunda-feira (`Seg..Dom`) mapeando `uiRow -> (uiRow + 1) % 7`.
  - Cada célula `(dayOfWeek, hourOfDay)` agrega: `sessionCount`, `totalMinutes`, `effectiveMinutes`, `avgQuality` (ponderado por `totalSeconds`), e `emaEfficiency`.
- **Média Móvel Exponencial (EMA $\alpha = 0.3$):**
  - As sessões da célula são ordenadas cronologicamente por `startedAt`.
  - Inicia em $EMA_0 = Q_{real,0}$; para cada sessão subsequente:
    $$EMA_t = 0.3 \cdot Q_{real,t} + 0.7 \cdot EMA_{t-1}$$
- **Detecção da Janela de Ouro (Sliding Window de 3h Consecutivas):**
  - Agrega o perfil horário global (`00h–23h`).
  - Avalia todas as 24 janelas contínuas de 3 horas $[h,\; (h+1)\bmod 24,\; (h+2)\bmod 24]$ que possuam estudo registrado:
    $$\text{windowScore} = \text{avgQuality} \cdot 0.65 + \text{normalizedVolume} \cdot 0.35$$
  - **Janela de Ouro (`goldenWindow`):** janela de 3h com maior `windowScore` (`startHour`, `endHour`, `efficiencyPct`, `multiplierVsAvg`).
  - **Janela Secundária (`secondaryWindow`):** 2ª melhor janela sem sobreposição horária com a Janela de Ouro (quando houver faixas distintas registradas).
  - **Zona de Queda Cognitiva (`cognitiveDropZone`):** janela de 3h com maior taxa ponderada de pausas/quebras de escudo (`pauseCount + 2 * shieldBreaks` por hora) ou menor `avgQuality`.

---

## 4. Aproveitamento Líquido & Índice de Regularidade ($1 - CV$)

- **Aproveitamento Líquido:**
  $$\text{netEfficiencyPct} = \text{round}\left(\frac{\sum \text{effectiveSeconds}}{\max(1, \sum \text{totalSeconds})} \cdot 100\right)$$
- **Índice de Regularidade (até 14 dias, limitado à data da primeira sessão):**
  - Calcula os minutos brutos diários $\mathbf{x} = [x_1, \dots, x_n]$ ($n \le 14$), média $\mu$ e desvio padrão $\sigma$.
  - Coeficiente de Variação: $CV = \sigma / \max(1, \mu)$.
  - Índice: $\text{regularityIndex} = \text{clamp}(0, 100, \text{round}((1 - \min(1, CV)) \cdot 100))$.
  - Classificação:
    - $CV < 0.35$: **Ritmo Cirúrgico**
    - $0.35 \le CV \le 0.70$: **Oscilação Moderada**
    - $CV > 0.70$: **Efeito Gangorra**

---

## 5. Motor Combinatório de Insights (6 Dimensões)

`generateDeterministicInsights()` cruza simultaneamente 6 dimensões e retorna de **3 a 4 insights priorizados** (`RadarDiagnosticInsight[]`):

1. **`circadian` — Alinhamento Circadiano vs. Dia D:** compara a matéria líder em $IPD_i$ no projeto Dia D ativo com o horário predominante de estudo dessa matéria frente à `goldenWindow`.
2. **`consistency` (pace) — Tendência Temporal (7d vs. 21d):** compara a média de minutos efetivos/dia nos últimos 7 dias contra a linha de base dos 21 dias anteriores ($\pm 12\%$).
3. **`dday` — Equilíbrio e Negligência em Matérias:** detecta disciplinas de projetos Dia D ativos sem estudo há mais de 72h ou com déficit proporcional crítico.
4. **`focus` — Fragmentação & Escudo ORB:** diferencia consultas rápidas (`quickLookups`, $\le 45\text{s}$) de quebras reais de escudo (`shieldBreaks`, $> 45\text{s}$) e aponta picos de interrupção por período do dia.
5. **`overtime` — Eficiência em Overtime:** recompensa blocos com `overtimeSeconds > 0 && realQuality >= 0.80` e alerta quando blocos estendidos derrubam `realQuality` abaixo de `0.72`.
6. **`consistency` (regularity) — Regularidade Semanal:** interpreta o $CV$ dos últimos 14 dias em ações concretas para estabilizar o volume diário.

Quando `sessions.length === 0` ou `!isCalibrated`, o motor insere um card prioritário da categoria `calibration` com orientações quantitativas claras até atingir 5 sessões / 3h efetivas.
