# TASK-RF-070 · Controlar orçamento progresso e cancelamento durante preparação e busca

Plano de referência: `docs-mentor/rascunhos/planejamentos/2026-09-22--agrupamento-formulas-laboratorio/fatias/e2b-cancelamento.md`

## 1. Contexto e Problema de Engenharia
Na Fatia E2a (`TASK-RF-069`), concluímos a execução integrada de receitas configuráveis com paridade determinística entre Web Worker e CLI.

Agora, na **Fatia E2b (`TASK-RF-070`)**, resolvemos o **controle de orçamento determinístico, progresso por fase e cancelamento real**:
1. **O Desafio do Worker Ocupado (CPU Bound)**:
   - Em JavaScript no navegador, um Web Worker executando laços síncronos intensivos (ex.: cálculo de matrizes $N \times N$ com Dijkstra/A* ou busca heurística densa) não processa eventos em sua fila de mensagens até que a pilha síncrona atual seja esvaziada.
   - Um simples `postMessage({ type: "CANCEL_RUN" })` fica enfileirado e o usuário vê a interface bloqueada/ocupada até o cálculo terminar.
2. **Arquitetura de Dupla Barreira (Cooperative + Hard Fallback)**:
   - **Barreira 1 (Cancelamento Cooperativo)**: No código do worker e runner, laços de preparação pesados (matriz e agrupamento) cedem periodicamente ao event loop com macrotarefas (`yieldToEventLoop`), checando `budgetController.checkCancelled()`.
   - **Barreira 2 (Hard Fallback no Host)**: Caso o worker esteja em código síncrono que não coopere no prazo, o hook host (`useLabRunner`) aciona um timeout de **250 ms** e invoca `worker.terminate()`, reconstruindo imediatamente o estado terminal cancelado a partir do snapshot inicial e das tentativas já recebidas.
3. **Isolamento de Estado e Rejeição de Mensagens Tardias**:
   - Garantir que mensagens residuais de um worker anterior terminado ou cancelado não vazem para uma nova rodada iniciada logo em seguida.
4. **Integridade de Orçamento na Preparação**:
   - Se o orçamento estourar ou a execução for cancelada na preparação (matriz ou agrupamento), a rodada **não pode criar vencedor parcial** (`winningAttemptId: null`), e caches incompletos não podem ser assinados como válidos.

**Nome Canônico:** *Cooperative Web Worker Cancellation with Hard Fallback & Phase-budgeted Orchestration*.

---

## 2. Alternativas Profissionais Analisadas

| Alternativa | Prós | Contras | Veredito |
|---|---|---|---|
| **A. Confiar exclusivamente no `postMessage` cooperativo** | Simples de implementar | Falha categoricamente quando a CPU está ocupada em algoritmos legados ou chamadas síncronas densas | **Rejeitada** |
| **B. Encerrar imediatamente o Worker com `terminate()` sem cancelamento cooperativo** | Interrompe no mesmo milissegundo | Descarta o estado do Worker abruptamente sem permitir emissão limpa do manifesto nem fechamento de recursos | **Rejeitada** |
| **C. Dupla Barreira: Cancelamento Cooperativo com Hard Fallback de 250ms e Reconstrução no Host** | Melhor experiência: permite finalização limpa quando possível e garante encerramento forçado determinístico em 250ms; preserva tentativas concluídas | Exige gerenciar timers, ciclo de vida do worker e montagem de manifesto cancelado no host | **Recomendada e Adotada** |

---

## 3. Arquitetura e Contratos

```mermaid
sequenceDiagram
    autonumber
    actor UI as Interface do Laboratório
    participant Host as useLabRunner (Host React)
    participant Worker as lab.worker.ts (Web Worker)
    participant Runner as executeLabRun (core/runner.ts)

    UI->>Host: startRun(payload)
    Host->>Worker: postMessage(START_RUN)
    Worker->>Runner: executeLabRun(...)
    Note over Worker,Runner: Executando tentativas...

    alt Cancelamento Cooperativo Suave
        UI->>Host: cancelRun("Usuário cancelou")
        Host->>Worker: postMessage(CANCEL_RUN)
        Host->>Host: Inicia timer fallback (250ms)
        Runner->>Runner: yieldToEventLoop() -> checkCancelled() lança ExecutionCancelledError
        Runner-->>Worker: Retorna manifesto status="cancelled" com tentativas concluídas
        Worker-->>Host: postMessage(RUN_CANCELLED)
        Host->>Host: Cancela timer de 250ms
        Host->>UI: status="cancelled", manifest com tentativas parciais
    else Hard Fallback (Worker Preso em Laço Síncrono)
        UI->>Host: cancelRun("Usuário cancelou")
        Host->>Worker: postMessage(CANCEL_RUN)
        Host->>Host: Inicia timer fallback (250ms)
        Note over Worker: Worker travado em loop síncrono denso...
        Host->>Host: Timer de 250ms expira!
        Host->>Worker: worker.terminate()
        Host->>Host: Constrói manifest cancelado localmente (com completedAttempts recebidas)
        Host->>UI: status="cancelled", manifest recuperado do host
    end
```

### 3.1. `core/budget.ts`
- Tipagem de fases:
  ```typescript
  export type BudgetPhase = "preparation" | "grouping" | "matrix" | "search" | "evaluation";
  ```
- Rastreamento e cooperação:
  - `setPhase(phase: BudgetPhase)` e `recordPhaseOperation(count?: number)`.
  - `yieldToEventLoop()`: utilitário para ceder o event loop com `setTimeout(resolve, 0)`.
  - `checkCancelled()`: lança `ExecutionCancelledError`.

### 3.2. `providers/matrix.ts`
- Suporte a preparação cooperativa em blocos e controle de orçamento/cancelamento.
- Caching seguro: Se a construção da matriz for interrompida ou cancelada no meio do processo, o cache incompleto não é publicado como completo.

### 3.3. `grouping/preRouting.ts`
- Verificação de orçamento/cancelamento durante o processo de formação de grupos.
- Se cancelado, não publica partição incompleta como válida.

### 3.4. `core/runner.ts`
- Preparação comum utiliza o `BudgetController` e trata cancelamento na fase de preparação.
- Se a preparação for interrompida ou estourar orçamento, a rodada termina com status cancelado/esgotado e **`winningAttemptId` nulo**, sem eleger vencedor parcial.
- Preserva todas as tentativas já completadas caso o cancelamento ocorra durante a execução das receitas.

### 3.5. `browser/lab.worker.ts`
- Escuta `CANCEL_RUN` e aciona `currentAbortController.abort()`.
- Captura `ExecutionCancelledError` e emite `RUN_CANCELLED` com o manifesto parcial.

### 3.6. `browser/hooks/useLabRunner.ts`
- Gerenciamento de `hardCancelTimeoutRef` com limite de 250ms.
- Ao acionar `cancelRun`, envia `CANCEL_RUN` e agenda o timer de 250ms.
- Se o worker responder a tempo, cancela o timer. Se não responder no prazo, força `worker.terminate()` e constrói o manifesto cancelado no host com as `completedAttempts`.
- Filtro estrito de `activeRunIdRef` para descartar mensagens tardias de workers antigos.

---

## 4. Critérios de Aceite e Verificação Técnica

1. **`useLabRunner.test.ts > encerra Worker sem resposta e preserva tentativas completas`**
   - Testa que ao acionar `cancelRun`, se o worker não responder no prazo de 250ms, o hook invoca `worker.terminate()`, muda para `status="cancelled"` e preserva as tentativas completas recebidas anteriormente.
2. **`useLabRunner.test.ts > mensagem tardia não substitui rodada nova`**
   - Testa que mensagens emitidas por um worker anterior com `runId` antigo ou após encerramento são descartadas e não sobrepõem o estado da nova rodada.
3. **`runner.test.ts > orçamento na preparação não cria vencedor parcial`**
   - Testa que estourar o orçamento de operações durante a fase de preparação gera manifesto cancelado/esgotado com `winningAttemptId: null`.
4. **`matrix.test.ts > preparação interrompida não publica cache completo`**
   - Testa que abortar a construção da matriz no meio do cálculo não grava um cache com status de completo.
5. **`preRouting.test.ts > bloco cancelado não publica partição incompleta como válida`**
   - Testa que acionar o sinal de cancelamento durante o agrupamento lança erro e não retorna partição corrompida.
6. **`budget.test.ts > contabiliza operações por fase e detecta exaustão`**
   - Testa a segregação de contagem de operações por fase e lançamento correto de exceções.

---

## 5. Proporcionalidade e Riscos
- **Proporcionalidade:**
  - *Pediram:* Controlar orçamento, progresso e cancelamento durante preparação e busca.
  - *Proponho:* Implementar arquitetura de dupla barreira (cancelamento cooperativo nos loops pesados + hard fallback de 250ms com terminate no host) e contabilização determinística por fase, sem novas dependências externas.
- **Riscos e Mitigações:**
  - *Risco:* Vazamento de memória ou concorrência ao terminar workers.
  - *Mitigação:* Limpeza estrita de timers, desassociação de listeners e checagem de `runId` ativo antes de qualquer atualização de estado.

---

## 6. Arquivos a Criar e Modificar
1. `__utilidades-back-office__/routing-lab/core/budget.ts` *(MODIFICAR)*
2. `__utilidades-back-office__/routing-lab/core/budget.test.ts` *(MODIFICAR)*
3. `__utilidades-back-office__/routing-lab/core/runner.ts` *(MODIFICAR)*
4. `__utilidades-back-office__/routing-lab/core/runner.test.ts` *(MODIFICAR)*
5. `__utilidades-back-office__/routing-lab/providers/matrix.ts` *(MODIFICAR)*
6. `__utilidades-back-office__/routing-lab/providers/matrix.test.ts` *(MODIFICAR)*
7. `__utilidades-back-office__/routing-lab/grouping/preRouting.ts` *(MODIFICAR)*
8. `__utilidades-back-office__/routing-lab/grouping/preRouting.test.ts` *(MODIFICAR)*
9. `__utilidades-back-office__/routing-lab/browser/lab.worker.ts` *(MODIFICAR)*
10. `__utilidades-back-office__/routing-lab/browser/lab.worker.test.ts` *(MODIFICAR)*
11. `__utilidades-back-office__/routing-lab/browser/workerProtocol.ts` *(MODIFICAR)*
12. `__utilidades-back-office__/routing-lab/browser/hooks/useLabRunner.ts` *(MODIFICAR)*
13. `__utilidades-back-office__/routing-lab/browser/hooks/useLabRunner.test.ts` *(MODIFICAR)*
14. `__utilidades-back-office__/routing-lab/core/manifest.ts` *(MODIFICAR)*

---

## Desfecho e Validação Real

### 1. Comportamento Real Observado
- **Cancelamento com Dupla Barreira:**
  - *Barreira 1 (Cooperativa):* Os laços pesados de montagem assíncrona da matriz viária (`buildDirectedDistanceMatrixAsync`) e de pré-agrupamento (`buildPreRoutingGroupsAsync`) cedem periodicamente ao event loop com `yieldToEventLoop()` e verificam `budget.checkCancelled()`. Ao receber `CANCEL_RUN`, o Worker encerra graciosamente e emite `RUN_CANCELLED`.
  - *Barreira 2 (Hard Fallback no Host):* Quando o Worker é submetido a execução não-cooperativa ou preso em laço síncrono denso, o timer de 250ms em `useLabRunner` expira, disparando forçosamente `worker.terminate()`. O hook host reconstrói imediatamente o manifesto com `status: "cancelled"`, define `winningAttemptId: null` e preserva integralmente as tentativas parciais já recebidas via streaming (`ATTEMPT_COMPLETED`).
- **Isolamento de Mensagens Tardias:**
  - O hook filtra estritamente eventos recebidos comparando `msg.runId`, `msg.progress.runId` e `msg.manifest.runId` com `activeRunIdRef.current`. Mensagens emitidas tardiamente por workers finalizados após o início de uma nova rodada são sumariamente descartadas sem corromper o estado do laboratório.
- **Orçamento na Preparação e Integridade de Partição:**
  - Caso o orçamento esgote ou ocorra cancelamento durante a fase de preparação, a rodada encerra com `winningAttemptId: null`, impedindo a eleição de vencedores parciais espúrios.
  - Caches e partições de agrupamento interrompidos não são publicados como válidos ou completos (`isComplete: false`).

### 2. Armadilhas Técnicas, Peculiaridades de Ambiente e Aprendizados
- **Encadeamento de AbortSignals no Worker:** A mensagem `START_RUN` pode carregar um `budget.abortSignal` externo (utilizado em pipelines e testes unitários do worker). O worker instancia um `currentAbortController` interno para responder a eventos `CANCEL_RUN`. Para evitar a anulação do sinal externo já abortado, o worker escuta o sinal recebido via `budget.abortSignal.addEventListener("abort", ...)` e propaga o cancelamento ao controller interno.
- **Ampliação de `LabRunStatus`:** A enumeração de status de rodada em `core/manifest.ts` foi expandida para incluir `"budget-exhausted"`, diferenciando claramente o término por consumo de recursos computacionais de falhas não tratadas (`"failed"`).
- **Contrato Estrito de `PathEndpoint`:** O tipo de dados `PathEndpoint` modela exclusivamente projeções geográficas e viárias (`position`, `segment`, `streetName`) sem carregar atributos de entidade como `deliveryId`, desacoplando o modelo físico da malha do domínio de pacotes.

### 3. Desfecho dos Gates e Conclusão
- **`tipos`**: `npm run typecheck` (`tsc -b`) aprovado com 0 erros.
- **`lint`**: `npm run lint` (`eslint .`) aprovado com 0 violações de formatação e regras de código.
- **`testes`**: `npm run test` aprovado com 100% de sucesso em toda a suíte (50 arquivos e 284 testes no módulo `routing-lab` e testes globais).
- **`build`**: `npm run build` executado e gerado com sucesso.
- **`validacao_manual`**: Aprovada com evidência substantiva registrada no CLI.
- **Critérios de Aceite:** Todos os 6 critérios de aceite foram evidenciados com código de retorno 0.
- A fatia cumpre todos os requisitos estabelecidos e está pronta para encerramento formal e commit no Portão 2.
