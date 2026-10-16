# Parecer Técnico · Spike de Contrato, Status e Ponte Local (OR-Tools)

Status: **Concluído e Aprovado** (TASK-SPIKE-007)

---

## 1. Pergunta Central e Resultado Observado

**Pergunta:** Como estruturar a ponte entre o laboratório (Web Worker no navegador e CLI no Node.js) e o runtime Python do Google OR-Tools para executar o sequenciamento combinatório sem travar a interface e preservando paridade de execução?

**Resultado:**
- **Viabilidade Matemática Comprovada:** O solver `pywrapcp` do OR-Tools consome com sucesso a matriz dirigida assimétrica $N \times N$ gerada pelo laboratório.
- **Resolução de Rota Aberta:** A modelagem com nó dummy virtual de custo zero (`cost(i, dummy) = 0`) atende perfeitamente o TSP de rota aberta com término livre, fixando apenas o `startIndex`.
- **Status Discriminatório do bridge integrado:** Os nomes brutos são lidos da enumeração da versão instalada. `ROUTING_SUCCESS` indica solução viável; `ROUTING_PARTIAL_SUCCESS_LOCAL_OPTIMUM_NOT_REACHED` também fornece sequência viável, marca que mais tempo poderia melhorar a solução e não declara ótimo; `ROUTING_OPTIMAL` é o único estado que comprova ótimo global. O `spike_solver.py` standalone é um exemplo histórico separado, mantém seu próprio mapeamento e não fornece essa garantia.
- **Assimetria Direcional:** A fixture sintética demonstrou que a ordem ótima $D \to A \to B \to C$ (custo 450) reverte para custo 2300 na direção oposta, comprovando a necessidade de preservar matrizes dirigidas urbanas.

---

## 2. Comparativo de Arquitetura de Transporte (A Ponte)

| Critério | Opção A: Serviço Local HTTP (Recomendada) | Opção B: Subprocesso CLI (`child_process`) |
|---|---|---|
| **Paridade Browser Worker / CLI** | **Total:** Web Worker consome via `fetch` assíncrono nativo; Node.js consome via `fetch` nativo (Node 18+). | **Incompatível:** Web Worker em navegador não possui permissão para lançar subprocessos do SO. |
| **Bloqueio de UI** | **Nenhum:** Execução assíncrona com `Promise` e `AbortSignal`. | Bloquearia o thread principal se executado síncrono. |
| **Detecção de Falha / Offline** | Imediata via ping rápido em `/health` com timeout de 200ms. Se offline, a UI desabilita a receita com badge explicativo. | Erro de binário não encontrado no PATH. |
| **Cancelamento** | Suportado via `AbortController` cancelando a requisição HTTP. | Envio de sinal `SIGTERM` ao processo filho. |

**Decisão Técnica:** Adotar a **Opção A (Serviço Local HTTP)**. Ela garante que o operador consiga testar as receitas do OR-Tools interativamente na UI do laboratório e também via scripts no terminal, sem bifurcar a lógica de execução.

---

## 3. Contrato de Comunicação

O contrato canônico estabelecido em `contracts.ts`:
- **`OrtoolsSolveRequest`:** Matriz $N \times N$ de custos finitos, lista de `nodeIds`, `startIndex`, `endIndex` opcional, `serviceTimesSeconds`, `timeLimitSeconds` e parâmetros de metaheurística (`firstSolutionStrategy`, `localSearchMetaheuristic`).
- **`OrtoolsSolveResponse`:** `status` canônico (`SUCCESS`, `PARTIAL_SUCCESS`, `OPTIMAL`, `TIMEOUT`, `INFEASIBLE`, `NOT_SOLVED` ou `FAILED`), `rawStatusName` do solver, sequência ordenada de `nodeIds` incluindo extremidades fixas, custos de veículo cobrindo cada arco até o terminal, custos de serviço das paradas retornadas, `solveDurationMs` e `solverVersion`.

---

## 4. Diretrizes para as Próximas Fatias

1. **Fatia B (Adaptador e Padrão de Stack):**
   - Criar `docs-mentor/padroes-de-stack/python-ortools.md` registrando versões suportadas de Python (3.10+) e OR-Tools (9.15+).
   - Criar o servidor/adaptador Python leve e isolado (`__utilidades-back-office__/routing-lab/providers/ortoolsServer.py`), consumindo os contratos acima.
2. **Fatia C (Integração e Catálogo no Lab):**
   - Introduzir a família *Solvers Combinatoriais / Metaheurísticas* na UI do `RecipeCatalog`.
   - Adicionar as receitas `ortools-individual` e `ortools-grouped`.
   - Implementar envelope assíncrono no runner para acomodar a chamada `fetch` com cancelamento cooperativo.
