# TASK-RF-093 · Benchmark comparativo e validação de qualidade OR-Tools

Plano de referencia: docs-mentor/rascunhos/planejamentos/2026-10-07--receita-ortools-comparativo/fatias/d-benchmark-e-validacao.md
<!-- mentor:plano:inicio sha256="167c0b6a1daad3e1f863e68101802aff98859eb5625ef6f1d3a3800658993a7e" -->

# D · Benchmark e validação da comparação

## Objetivo

Demonstrar com casos repetíveis quando a receita OR-Tools melhora a qualidade das soluções simples e qual o custo de tempo/runtime, sem generalizar além da amostra.

## Protocolo comparativo

- Fixar cenário, partição/âncoras, matriz dirigida do motor de rotas selecionado (Local A*, A* por tempo ou Valhalla), endpoints, perfil, fórmula, limites e avaliação física para todas as receitas concorrentes de cada rodada.
- Incluir cenários sintéticos dirigidos com ótimo de referência pequeno conhecido e cenários anonimizados adequados do laboratório; remover identificadores e coordenadas pessoais desnecessárias.
- Comparar baseline simples existente, como nearest-neighbor e/ou inserção, além de OR-Tools. Não misturar comparações com diferentes agrupamentos ou provedores de estrada.
- Registrar validade/cobertura, distância/tempo do veículo, demais métricas já calculadas, objetivo comum, duração, limite, estratégia, versão do solver e status. Identificar explicitamente a fronteira entre “melhor que os baselines nestes casos” e “ótimo global”.
- Comparar qualidade sob orçamento equivalente ou mostrar o orçamento de cada método ao lado do ganho. Repetir seeds/configurações quando o solver for estocástico.

## Critérios de aceite e validação manual consultiva

- Relatório ou saída reproduzível permite conferir dados de entrada, configurações e validade de cada resultado.
- Casos sem solução, limite atingido e resultado ótimo comprovado ficam distintos.
- Não se promove automaticamente OR-Tools como padrão do app; recomendação exige evidência em mais de um tipo de caso.
- Roteiro manual sugerido: abrir o laboratório, escolher mesma receita/base e mesmos endpoints, executar baselines e OR-Tools, comparar validade, tempo e métricas, interromper uma busca longa e simular executor indisponível. Conferir que a UI não rotula solução viável como ótima.
- Pontos de atenção: cache da matriz pode esconder custo de obtenção da rua; separar esse tempo do tempo do solver; validar que toda entrega aparece uma vez; resultados diferentes não significam regressão se orçamento/seed mudaram.

## Habilidades e avaliação

Carregar `test-design` e `ui-design` se o relatório ou estados visuais forem alterados. Carga M, complexidade alta, dimensão dominante `validacao_discriminatoria`, perfil avançado, effort alto. A validação manual é sugestão de uso no protótipo; a tarefa formal seguirá os gates declarados e as regras de cálculo do projeto.

<!-- mentor:plano:fim -->

## Plano Detalhado de Implementação Técnica (Fatia D)

### 1. Harness de Benchmark Automatizado (`benchmarkOrtools.ts`)
- Localização: `__utilidades-back-office__/routing-lab/node/benchmarkOrtools.ts`
- Responsabilidades:
  - Carregar cenários sintéticos determinísticos e cenários do laboratório (ex.: Ipanema).
  - Executar rodadas comparativas entre:
    - Baselines clássicos: `nearest-neighbor-grouped-v1` (ou `nearest-neighbor-road-v1`), `cheapest-insertion-road-v1`, `relocate-v1`.
    - Google OR-Tools: `ortools-individual-v1` e `ortools-grouped-v1`.
  - Comparar variações de parâmetros:
    - `costMetric`: `"duration"` vs `"distance"`.
    - `timeLimitSec`: `2`, `5`, `10`.
    - `firstSolutionStrategy`: `PATH_CHEAPEST_ARC` vs `AUTOMATIC`.
  - Isolar claramente o tempo computacional:
    - Tempo de montagem da matriz viária (`matrixBuildMs`).
    - Tempo gasto no solver OR-Tools retornado pela API (`solveDurationMs`).
    - Duração total da execução da receita (`executionDurationMs`).
  - Geração de relatórios:
    - Relatório JSON estruturado: `.mentor-saidas/benchmark-ortools/resultado.json`.
    - Resumo analítico em Markdown: `.mentor-saidas/benchmark-ortools/resumo.md` com tabela discriminatória (Score, Distância Veicular, Tempo de Trânsito, Tempo a Pé, Duração do Solver e Status).

### 2. Suíte de Testes Automatizados (`benchmarkOrtools.test.ts`)
- Localização: `__utilidades-back-office__/routing-lab/node/benchmarkOrtools.test.ts`
- Casos de teste:
  - Execução reproduzível do benchmark com mocks de matriz e solver garantindo cálculo correto de deltas de ganho percentual.
  - Verificação de isolamento do tempo de matriz vs tempo do solver.
  - Verificação de discriminação rigorosa de status (`ROUTING_SUCCESS` reportado como viável, nunca como ótimo global comprovado).
  - Resiliência a serviço offline ou timeout.

### 3. Integração em Scripts do Projeto (`package.json`)
- Adição do script: `"lab:benchmark-ortools": "npx tsx __utilidades-back-office__/routing-lab/node/benchmarkOrtools.ts"`

### 4. Roteiro e Documentação de Validação
- Localização: `docs-mentor/rascunhos/planejamentos/2026-10-07--receita-ortools-comparativo/roteiro-de-validacao-benchmark.md`
- Conteúdo:
  - Passo a passo de execução no terminal via CLI.
  - Instruções de replicação na tela Web do laboratório.
  - Análise dos trade-offs observados e orientações de interpretação das métricas.

## Desfecho e Validação Real

### 1. Comportamento Real e Execução do Benchmark
- O harness comparativo `benchmarkOrtools.ts` foi implementado e integrado ao `package.json` através do script `lab:benchmark-ortools`.
- Uma rodada real de validação foi executada pelo terminal (`npm run lab:benchmark-ortools -- --synthetic 10 --time-limits 2 --metrics duration,distance`) com o servidor Python OR-Tools ativo na porta 5050.
- Foram avaliadas 10 receitas concorrentes sob idêntica malha e fórmula física:
  - 3 Baselines Individuais: Nearest Neighbor, Cheapest Insertion e Relocate.
  - 3 Baselines Agrupados: Nearest Neighbor sobre Paradas, Cheapest Insertion sobre Paradas e Relocate sobre Paradas.
  - 2 Variantes OR-Tools Individuais: Otimizando Duração (2s) e Otimizando Distância (2s).
  - 2 Variantes OR-Tools Agrupadas: Otimizando Duração (2s) e Otimizando Distância (2s).
- Isolamento de tempos verificado com precisão cirúrgica:
  - Tempo de montagem da matriz viária: **9 ms** (comum e isolado).
  - Tempo de resolução interna do solver C++ OR-Tools: **2000 ms** (extraído da telemetria do processo Python).
  - Tempo total ponta a ponta da receita no runner: **2007 ms** (demonstrando overhead de IPC REST/JSON insignificante de ~7 ms).
- Artefatos persistidos e validados:
  - `.mentor-saidas/benchmark-ortools/resultado.json`: Manifesto com telemetria, deltas percentuais e diagnósticos.
  - `.mentor-saidas/benchmark-ortools/resumo.md`: Relatório legível com tabelas, alertas metodológicos e destaques de melhoria.

### 2. Armadilhas Técnicas e Aprendizados da Sessão
- **Tratamento de Symlinks no CLI do Mentor:** Worktrees do Git criados com symlink para `node_modules` geravam colisão com `git ls-files --others` quando o `.gitignore` continha barra final (`node_modules/`). O `.gitignore` foi ajustado para `node_modules` e o coletor de arquivos em `cmd-revisar.ts` e `cmd-hooks.ts` foi blindado com checagem de diretório `statSync.isDirectory()` e exclusão explícita, evitando erros de leitura `EISDIR`.
- **Discriminação de Status e Neutralidade:** O status `ROUTING_SUCCESS` gerado pelo Google OR-Tools reflete uma solução viável encontrada dentro do orçamento de tempo pela metaheurística `Guided Local Search`. Ele foi discriminado na UI e nos relatórios como `VIÁVEL (ROUTING_SUCCESS)`, enfatizando que não representa prova matemática de ótimo global (a qual demandaria Branch-and-Cut exaustivo).
- **Métrica Objetivo vs Avaliação Física:** O solver utiliza a métrica interna (`costMetric` duration ou distance) como bússola de busca, enquanto a fórmula da bancada (`preset-modeled-time`) atua como juiz comum neutro, garantindo comparação equitativa de custos operacionais totais.

### 3. Desfecho dos Gates e Conclusão
- **Bateria de Gates:** 4 gates declarados aprovados com 100% de sucesso (`tipos`, `lint`, `testes`, `build`).
- **Suíte de Testes:** Suíte do laboratório com 75 arquivos e 678 testes aprovados; suíte dedicada `benchmarkOrtools.test.ts` com 10 testes cobrindo parsing CLI, isolamento de tempos, discriminação de status, formatação de relatórios e resiliência offline.
- **Revisão de Task:** Executada e registrada com 0 achados bloqueantes.
- Com isso, a Fatia D conclui com êxito todos os objetivos planejados, encerrando formalmente o Épico "Receita OR-Tools Comparativa".

```json mentor:memoria
{
  "resultado": "Fatia D (TASK-RF-093) concluída: harness CLI benchmarkOrtools.ts para avaliação comparativa automatizada entre heurísticas clássicas e Google OR-Tools, script lab:benchmark-ortools em package.json, relatórios estruturados (JSON e Markdown) com isolamento rigoroso de tempos (matriz vs solver vs overhead), discriminação de status viável vs ótimo global, roteiro de validação e 100% dos testes e gates aprovados.",
  "aprendizados": [
    "A medição isolada do tempo do solver (solveDurationMs) diretamente no processo Python elimina distorções causadas por serialização JSON e latência de rede local HTTP.",
    "Solvers combinatoriais baseados em busca local metaheurística devem ser rotulados como viáveis e comparados sob régua física neutra, sem falsa atribuição de ótimo global.",
    "Symlinks de dependências em worktrees git exigem regras de gitignore sem barra final e inspeção de diretório via statSync antes de leituras de arquivo em utilitários de análise de código."
  ],
  "limites_conhecidos": [
    "A execução de benchmarks longos (ex.: 30s) requer acionamento sob demanda pelo operador via CLI, preservando a agilidade da suíte automatizada de CI com timeouts curtos.",
    "O servidor Python local ortoolsServer.py deve permanecer ativo na porta 5050 para processamento das variantes OR-Tools no laboratório."
  ]
}
```
