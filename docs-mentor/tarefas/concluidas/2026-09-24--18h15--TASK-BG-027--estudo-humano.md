# TASK-BG-027 · Reconciliar relatórios com o snapshot executado

Plano de referencia: `docs-mentor/rascunhos/planejamentos/2026-09-22--agrupamento-formulas-laboratorio/fatias/b2-relatorios.md`

## 1. Visão Geral e Fronteira

A **Fatia B2** (`TASK-BG-027`), parte do épico `TASK-RF-059`, tem como objetivo garantir que relatórios, itinerários e interfaces analíticas reflitam de forma consistente e imutável o **snapshot executado da rodada**, eliminando discrepâncias entre diferentes consumidores dos mesmos resultados e impedindo que alterações posteriores no formulário da página reescrevam dados históricos de execuções anteriores.

### Problemas Endereçados
1. **Truncamento da Duração Total no Exportador:** Em `__utilidades-back-office__/routing-lab/core/exportReport.ts`, a coluna "Duração Total" da tabela comparativa exibia unicamente `fmtDur(vehicleTravelSeconds)`, omitindo tempos de caminhada, atendimento/serviço, parada e espera.
2. **Mutabilidade Retrospectiva do Relatório Exportado:** Em `__utilidades-back-office__/routing-lab/browser/LaboratoryPage.tsx`, a geração do relatório Markdown completo consumia os estados mutáveis ativos da página (`scenario`, `endpoints`, `formula`), de modo que edições no formulário posteriores à execução reescreviam a interpretação e cabeçalho de uma rodada previamente calculada.
3. **Desalinhamento e Indexação Implícita no Itinerário:** Em `__utilidades-back-office__/routing-lab/browser/components/RouteDetailsList.tsx` e `__utilidades-back-office__/routing-lab/core/exportReport.ts` (`generateSequenceReport`), a correspondência de pernas viárias (`legs`) era feita por deslocamento numérico de índices (`idx` vs `idx - 1`), gerando fragilidade entre circuito aberto e fechado.
4. **Substituição Arbitrária de Baseline na Tabela Comparativa:** Em `__utilidades-back-office__/routing-lab/browser/components/ComparisonTable.tsx`, a ausência ou falha da receita de baseline (`imported-order-individual`) levava à adoção arbitrária da primeira tentativa concluída encontrada, mascarando a ausência de linha de base e gerando deltas percentuais distorcidos.
5. **Ambiguidade entre Trilha Observada e Sequência Explicada:** No `__utilidades-back-office__/routing-lab/browser/components/StepNavigator.tsx`, trilhas sintetizadas a posteriori a partir da ordem final de paradas eram apresentadas sob o mesmo rótulo de decisões observadas de busca, sugerindo falsamente que o algoritmo avaliou candidatos imaginados.

---

## 2. Arquitetura e Decisões Técnicas

### 2.1 Duração Total Multi-Parcelas (`core/exportReport.ts`)
- A coluna `| Duração Total |` em `generateComparisonReport` passa a usar `totalModeledTimeSeconds` ou a soma canônica de todas as 5 parcelas de tempo:
  `duracaoTotal = vehicleTravelSeconds + walkingSeconds + serviceSeconds + stopOverheadSeconds + waitSeconds`
- Garante teste unitário parametrizado em `__utilidades-back-office__/routing-lab/core/exportReport.test.ts` com valores pré-definidos: condução 100 s, caminhada 20 s, serviço 300 s, parada 60 s, espera 0 s -> total 480 s (8 min).

### 2.2 Imutabilidade do Snapshot no Dossiê Analítico (`core/exportReport.ts` & `browser/LaboratoryPage.tsx`)
- `generateFullLabReport`: quando `params.manifest` estiver presente, extrai os parâmetros diretamente do manifesto:
  - Cenário: `params.manifest.scenario ?? params.scenario`
  - Endpoints: `params.manifest.endpoints ?? params.endpoints ?? scenario.endpoints`
  - Fórmula: `params.manifest.formula ?? params.formula`
  - Tentativas: `params.manifest.attempts ?? params.attempts`
- Se um manifesto legado não registrou determinado insumo, declara ausência no relatório em vez de completar silenciosamente com o estado corrente do formulário.
- `LaboratoryPage.tsx`: garante que `getFullMarkdownReport` e componentes de detalhe utilizem o snapshot do manifesto da rodada ativa.

### 2.3 Montagem do Itinerário por Relações de Eventos (`RouteDetailsList.tsx` & `exportReport.ts`)
- Estruturação dos passos por eventos explícitos:
  - Evento de partida do veículo (`start-external`): 0 m, 0 s, sem perna de entrada.
  - Eventos de parada de entrega (`delivery`): cada parada associa-se à perna viária que chega a ela (`hops[i-1] ➔ hops[i]`).
  - Evento de retorno à base (`return-vehicle`): associa-se à perna final que conecta a última entrega ao ponto de partida.
  - Em rota aberta sem partida externa, a primeira entrega é o ponto de partida (sem perna de entrada), e as entregas subsequentes associam-se às suas respectivas pernas.
- A soma acumulada cobre cada perna exatamente uma vez, eliminando duplicações e pernas fantasmas.

### 2.4 Baseline de Identidade Explícita (`ComparisonTable.tsx`)
- Baseline identificada explicitamente pela receita canônica `imported-order-individual` (ou `baselineRecipeId` configurada).
- Se a tentativa da receita de baseline estiver ausente, com falha ou incompatível, a baseline permanece nula (`effectiveBaselineId = null`).
- Remoção da regra de fallback `attempts.find((a) => a.status === "completed")`.
- Quando nula, a linha de resumo indica "Baseline de comparação: Nenhum" e os deltas exibem `—`.

### 2.5 Classificação Estrita de Trilhas de Decisão (`core/trace.ts` & `StepNavigator.tsx`)
- Adição do campo `kind?: "observed_decision" | "reconstructed_sequence"` em `StepDecisionTrace`.
- `generateSequenceDecisionTraces` e trilhas sintetizadas por pernas recebem `kind: "reconstructed_sequence"`.
- `StepNavigator`:
  - Trilha observada (`observed_decision`): cabeçalho *"Explicabilidade Algorítmica Passo a Passo (Busca Heurística)"* e tabela de opções avaliadas.
  - Sequência explicada (`reconstructed_sequence`): cabeçalho *"Sequência Explicada Passo a Passo (Reconstrução a Posteriori)"* com aviso claro indicando que a trilha descreve o percurso final e não uma exploração heurística com descarte de candidatos.

---

## 3. Arquivos Envolvidos e Mudanças Propostas

| Ação | Arquivo | Descrição |
|---|---|---|
| `[MODIFY]` | `__utilidades-back-office__/routing-lab/core/types.ts` | Exportar tipagem complementar se necessário para consistência. |
| `[MODIFY]` | `__utilidades-back-office__/routing-lab/core/trace.ts` | Adicionar propriedade `kind?: StepTraceKind` em `StepDecisionTrace` e anotar traces sintetizados. |
| `[MODIFY]` | `__utilidades-back-office__/routing-lab/core/exportReport.ts` | Somar todas as parcelas na duração total, priorizar snapshot do manifesto e alinhar indexação de pernas em `generateSequenceReport`. |
| `[MODIFY]` | `__utilidades-back-office__/routing-lab/core/exportReport.test.ts` | Adicionar testes para duração total multi-parcelas e imutabilidade de snapshot contra edições de endpoints. |
| `[MODIFY]` | `__utilidades-back-office__/routing-lab/browser/LaboratoryPage.tsx` | Isolar formulário de edição do snapshot executado; vincular dossiê e explicabilidade ao manifesto. |
| `[MODIFY]` | `__utilidades-back-office__/routing-lab/browser/LaboratoryPage.test.tsx` | Adicionar teste validando que alteração de formulário não altera relatório da rodada exportada. |
| `[MODIFY]` | `__utilidades-back-office__/routing-lab/browser/components/ComparisonTable.tsx` | Adotar baseline por identidade explícita sem fallback arbitrário para primeira concluída. |
| `[NEW]` | `__utilidades-back-office__/routing-lab/browser/components/ComparisonTable.test.tsx` | Testar ausência de baseline e cálculo estrito de deltas. |
| `[MODIFY]` | `__utilidades-back-office__/routing-lab/browser/components/RouteDetailsList.tsx` | Estruturar itinerário por eventos e relações de pernas; soma de cada perna exatamente uma vez. |
| `[MODIFY]` | `__utilidades-back-office__/routing-lab/browser/components/RouteDetailsList.test.tsx` | Adicionar teste cobrindo soma exata de pernas em circuito fechado com partida externa e retorno. |
| `[MODIFY]` | `__utilidades-back-office__/routing-lab/browser/components/StepNavigator.tsx` | Distinguir rótulos e avisos entre decisões observadas em busca e sequências explicadas a posteriori. |
| `[MODIFY]` | `__utilidades-back-office__/routing-lab/browser/components/StepNavigator.test.tsx` | Adicionar teste cobrindo renderização diferenciada de sequência explicada vs decisão observada. |

---

## 4. Critérios de Aceite Obrigatórios

1. `__utilidades-back-office__/routing-lab/core/exportReport.test.ts`
   - `exportReport.test.ts > duração total inclui todas as parcelas`
2. `__utilidades-back-office__/routing-lab/browser/LaboratoryPage.test.tsx`
   - `LaboratoryPage.test.tsx > edição de origem não reescreve rodada exportada`
3. `__utilidades-back-office__/routing-lab/browser/components/RouteDetailsList.test.tsx`
   - `RouteDetailsList.test.tsx > soma cada perna uma vez com origem externa e retorno`
4. `__utilidades-back-office__/routing-lab/browser/components/ComparisonTable.test.tsx`
   - `ComparisonTable.test.tsx > baseline ausente não é substituída pela primeira tentativa`
5. `__utilidades-back-office__/routing-lab/browser/components/StepNavigator.test.tsx`
   - `StepNavigator.test.tsx > distingue sequência explicada de decisão observada`

---

## 5. Mérito Técnico e Dever de Contrariar

- **Problema Canônico:** Reconciliação de Visões Derivadas de Snapshot Imutável e Integridade de Itinerário em Problemas de Roteirização de Veículos (VRP/TSP Reporting & Snapshot Reconciliation).
- **O que eu faria diferente:** Em sistemas maiores de back-office corporativo, cada execução gera um artefato persistido em storage imutável (ex.: S3 / blobstore) indexado por hash de conteúdo, de onde a UI atua estritamente como visualizadora desse artefato congelado. No escopo do laboratório em navegador, vincular o gerador analítico às propriedades do `manifest` atinge o mesmo isolamento sem complexidade de infraestrutura.
- **O que me preocupa:** Risco de telas legadas ou componentes auxiliares continuarem lendo estados do React em vez do manifesto quando novos filtros forem adicionados.
- **O que existe pronto:** Frameworks de rastreabilidade de experimentos (MLflow, Weights & Biases) que separam estritamente a "Run" congelada da interface de visualização.

---

## 6. Riscos e Proporcionalidade

- **Riscos:** Regressões em asserções de testes existentes que dependiam do texto truncado de duração ou de indexação de pernas.
- **Proporcionalidade:** A intervenção é estritamente cirúrgica nos consumidores do snapshot da rodada (exportador, tabela comparativa, lista de pernas e navegador de passos). Não introduz dependências externas, não altera os algoritmos de busca e prepara uma base sólida para as fatias de agrupamento e refinamento.

---

## 7. Desfecho e Validação Real

### 7.1 Comportamento Real Observado
1. **Duração Total Multi-Parcelas:** No exportador (`__utilidades-back-office__/routing-lab/core/exportReport.ts`), o cálculo de tempo no dossiê passou a considerar `totalModeledTimeSeconds` (ou a soma de condução, caminhada, serviço, parada e espera). No teste unitário dedicado, a métrica refletiu com precisão a totalização (100 s condução + 20 s caminhada + 300 s serviço + 60 s parada = 480 s / 8 min), sem truncar no tempo de volante.
2. **Imutabilidade do Snapshot no Dossiê e na UI:** Em `__utilidades-back-office__/routing-lab/browser/LaboratoryPage.tsx`, derivou-se `activeExecutedScenario`, `activeExecutedEndpoints` e `activeExecutedFormula` a partir do `manifest` gravado na execução. Teste end-to-end de componente confirmou que editar a origem e o formulário após a rodada não reescreve nem altera os dados exportados da rodada anterior.
3. **Consistência de Pernas no Itinerário:** Em `__utilidades-back-office__/routing-lab/browser/components/RouteDetailsList.tsx` e `__utilidades-back-office__/routing-lab/core/exportReport.ts`, a correspondência entre hops viários e eventos de rota eliminou deslocamentos numéricos frágeis (`idx - 1`), assegurando que cada perna (origem externa, entregas e retorno) seja somada exatamente uma vez sem pernas fantasmas ou duplicações.
4. **Baseline de Identidade Explícita:** Em `__utilidades-back-office__/routing-lab/browser/components/ComparisonTable.tsx`, removeu-se a substituição silenciosa pela primeira tentativa concluída arbitrária. A ausência da baseline canônica (`imported-order-individual`) resulta em deltas omitidos (`—`) e indicação de baseline ausente, mantendo a honestidade estatística.
5. **Segregação de Explicabilidade:** Em `__utilidades-back-office__/routing-lab/browser/components/StepNavigator.tsx`, o distintivo e o cabeçalho diferenciam expressamente trilhas de busca heurística (`observed_decision`) de sequências reconstruídas a posteriori (`reconstructed_sequence`), com aviso explícito na UI.

### 7.2 Armadilhas Técnicas e Aprendizados de Ambiente
- **Concorrência e Carga de Subprocessos no Windows:** Durante a execução completa da suíte de testes com dezenas de workers em paralelo, testes que inicializam repositórios Git temporários e executam comandos Git (`docs-mentor/melhorias-do-pacote.test.ts`) podem disputar I/O e se aproximar do limite de 5000 ms. A execução serial confirmou tempo nominal de 1.39 s e a suíte completa rodou verde em 169 s.
- **Tipagem Estrita de Domínio em Testes de UI:** O tipo de domínio `FormulaDefinition` rejeita unidades livres como `"pts"`, exigindo `"meters" | "seconds" | "points"`, além de descrição obrigatória. Isso evitou mocks relaxados que poderiam ocultar incompatibilidades futuras.
- **Formatação e Lint:** As regras de ESLint e Prettier para multiline em componentes React foram estritamente satisfeitas após formatação automática.

### 7.3 Desfecho dos Gates e Conclusão
- **Tipos:** APROVADO (`npm run typecheck` / `tsc -b` limpo).
- **Lint:** APROVADO (`npm run lint` / `eslint .` com zero violações).
- **Testes:** APROVADO (`npm run test` com todas as suítes passando, 169.0s).
- **Build:** APROVADO (`npm run build` com compilação e empacotamento PWA concluídos com sucesso).
- **Verificar:** APROVADO (`node mentor.mjs verificar` atestando integridade referencial, marcadores e limites de texto).
- **Critérios de Aceite:** 5 de 5 critérios unitários e de componente devidamente registrados e evidenciados com código de saída 0.

