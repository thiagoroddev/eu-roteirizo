# TASK-RF-052 · Executor repetivel, persistencia isolada e runner do laboratorio

## Planejamento

# Plano de Implementação · Fatia D: Executor Repetível, Persistência Isolada e Runner do Laboratório (TASK-RF-052)

Este documento detalha o planejamento técnico minucioso da **Fatia D** do Laboratório de Roteirização Experimental (`routing-lab`), conforme especificado em `docs-mentor/rascunhos/planejamentos/2026-09-19--planejamento-laboratorio-roteirizacao/` e formalizado na tarefa aberta `TASK-RF-052`.

> [!IMPORTANT]
> **Regra de Execução**: Nenhum código desta fatia será implementado antes da autorização expressa deste plano pelo usuário, mantendo o processo de planejamento individual minucioso por fatia e estrito isolamento do código de produção em `src/`.

---

## 1. Escopo e Objetivos da Fatia D

A Fatia D entrega a **infraestrutura de execução e persistência** do laboratório de roteirização:
1. **Controle de Orçamento e Cancelamento Cooperativo (`core/budget.ts`)**:
   - Orçamento determinístico por contagem de operações lógicas (`maxOperations`), passos de busca (`maxSteps`), teto de tempo (`timeoutMs`) e cancelamento cooperativo via `AbortSignal`.
   - Garantia de determinismo: contagem de operações invariante à CPU ou SO, permitindo benchmarking justo e repetível.
2. **Manifesto Canônico de Rodada (`core/manifest.ts`)**:
   - Modelagem de `LabRunManifest` e `LabRunAttempt`, consolidando fingerprints SHA-256 estáveis do cenário, malha viária, receitas, fórmulas e métricas detalhadas.
3. **Executor Sequencial Repetível (`core/runner.ts`)**:
   - Execução estritamente sequencial das receitas selecionadas sobre matriz viária compartilhada.
   - Emissão de progresso cooperativo e preservação integral de tentativas concluídas quando ocorre cancelamento ou estouro de orçamento.
4. **Protocolo e Web Worker Dedicado (`browser/workerProtocol.ts` e `browser/lab.worker.ts`)**:
   - Protocolo tipado de requisições e respostas (`PREPARE_RUN`, `START_RUN`, `CANCEL_RUN`, `REEVALUATE_RUN`).
   - Web Worker puro sem dependência de DOM ou React, garantindo que execuções pesadas não congelem a UI da bancada.
5. **Persistência Isolada em IndexedDB (`browser/storage.ts`)**:
   - Banco exclusivo `eu-roteirizo-routing-lab` com stores `runs`, `scenarios`, `customRecipes` e `customFormulas`.
   - Isolamento comprovado por testes: zero acesso e zero escrita nos bancos de dados do produto (`eu-roteirizo-roteiros`, `eu-roteirizo-manifests`, `eu-roteirizo-routing`).
   - Tratamento de quota excedida com retenção em memória e alerta visual.
6. **Pacote de Transporte e Intercâmbio Offline (`browser/importExport.ts`)**:
   - Formato canônico `eu-roteirizo/lab-experiment/v1` com checksum SHA-256 para salvar e compartilhar experimentos sem depender de backend.
7. **Runner de Linha de Comando e Adaptadores Node (`node/run.ts`, `node/corpusAdapter.ts`, `node/snapshotAdapter.ts`)**:
   - Execução autônoma de benchmarks via CLI sem interface gráfica, gravando relatórios estruturados em `.mentor-saidas/routing-lab/<runId>/`.
8. **Scripts no `package.json`**:
   - `test:lab` e `lab:run`.

---

## 2. Arquitetura e Contratos Técnicos

### A. Fluxo de Execução e Estados de Tentativa

```mermaid
flowchart TD
    UI[Bancada / Interface Web] -->|LabWorkerRequest: START_RUN| Worker[Web Worker: lab.worker.ts]
    CLI[Runner CLI: node/run.ts] -->|Direct Request| CoreRunner[core/runner.ts]
    
    Worker --> CoreRunner
    
    subgraph Core Execution
        CoreRunner --> Matrix[Preparar Matriz Viária Comum]
        Matrix --> Loop[Para cada Receita Selecionada]
        Loop --> BudgetCheck[BudgetController: Checar Cancelamento/Orçamento]
        BudgetCheck --> ExecRecipe[Executar Algoritmo da Receita]
        ExecRecipe --> Eval[Avaliador Independente: Métricas e Score]
        Eval --> AttemptRecord[Gravar LabRunAttempt Concluída]
        AttemptRecord --> Loop
    end
    
    Loop --> ManifestGen[Gerar LabRunManifest Final]
    ManifestGen --> Storage[Persistir no IndexedDB eu-roteirizo-routing-lab]
    ManifestGen --> Export[Exportar LabExperimentPackageV1]
```

### B. Estados de Tentativa e Rodada

| Entidade | Estado | Descrição |
|---|---|---|
| `LabRunManifest` | `pending` | Rodada criada, aguardando início de execução |
| `LabRunManifest` | `running` | Executando receitas sequencialmente |
| `LabRunManifest` | `completed` | Todas as receitas selecionadas foram processadas |
| `LabRunManifest` | `cancelled` | Interrompida pelo usuário; tentativas anteriores preservadas |
| `LabRunManifest` | `failed` | Falha estrutural crítica na preparação ou dados |
| `LabRunAttempt` | `completed` | Rota encontrada, viável e avaliada com sucesso |
| `LabRunAttempt` | `budget-exhausted` | Limite de operações ou tempo atingido antes da convergência |
| `LabRunAttempt` | `cancelled` | Interrompida durante a execução da receita |
| `LabRunAttempt` | `failed` | Erro durante a geração da rota |
| `LabRunAttempt` | `incompatible` | Capacidades da receita incompatíveis com o cenário/fórmula |

---

## 3. Arquivos Propostos para Criação / Modificação

```text
__utilidades-back-office__/routing-lab/
├── core/
│   ├── budget.ts                 [NEW: controlador de orcamento deterministico e cancelamento]
│   ├── budget.test.ts            [NEW: testes unitarios de orcamento e cancelamento]
│   ├── manifest.ts               [NEW: tipos e utilitarios de manifesto e hashes estaveis]
│   ├── manifest.test.ts          [NEW: testes unitarios de integridade do manifesto]
│   ├── runner.ts                 [NEW: motor de execucao sequencial repetivel]
│   └── runner.test.ts            [NEW: testes unitarios do runner com isolamento de falhas]
├── browser/
│   ├── workerProtocol.ts         [NEW: contratos tipados de mensagens Main <-> Worker]
│   ├── workerProtocol.test.ts    [NEW: testes de validacao e tipagem do protocolo]
│   ├── lab.worker.ts             [NEW: Web Worker isolado para execucao em background]
│   ├── storage.ts                [NEW: persistencia IndexedDB isolada em eu-roteirizo-routing-lab]
│   ├── storage.test.ts           [NEW: testes de CRUD e isolamento dos bancos de producao]
│   ├── importExport.ts           [NEW: serializador/desserializador de experimentos com SHA-256]
│   └── importExport.test.ts      [NEW: testes de round-trip de pacotes de laboratorio]
└── node/
    ├── snapshotAdapter.ts        [NEW: adaptador de malha viaria e snapshots para CLI]
    ├── corpusAdapter.ts          [NEW: adaptador de romaneios e instancias para CLI]
    ├── run.ts                    [NEW: executor de linha de comando para benchmarks]
    └── run.test.ts               [NEW: testes de execucao CLI de ponta a ponta]
package.json                      [MODIFY: adicionar scripts test:lab e lab:run sem novas dependencias]
```

---

## 4. Plano de Verificação e Critérios de Aceite da Fatia D

### Critérios de Aceite Automatizados

1. **Orçamento e Cancelamento (`core/budget.test.ts`)**:
   - `BudgetController` rastreia operações consumidas e corta a execução assim que atinge o teto programado.
   - `AbortSignal` interrompe o laço cooperativo imediatamente via disparo de exceção controlada.
   - O determinismo de contagem de operações é idêntico em execuções repetidas com os mesmos parâmetros.

2. **Manifesto e Integridade (`core/manifest.test.ts`)**:
   - O manifesto calcula hashes SHA-256 determinísticos para o cenário e grafo viário.
   - Preserva metadados completos de cada receita (versão, parâmetros, orçamento concedido e consumido).

3. **Executor Sequencial Repetível (`core/runner.test.ts`)**:
   - Executa coorte de receitas (ordem importada, vizinho mais próximo, 2-opt dirigido, SPIKE-003 individual).
   - Interrupção por cancelamento preserva todas as tentativas concluídas até o momento, marcando a tentativa interrompida como `cancelled` e a rodada como `cancelled`.
   - Receita incompatível com fórmula ou endpoints é marcada como `incompatible` sem quebrar as demais.

4. **Armazenamento Isolado em IndexedDB (`browser/storage.test.ts`)**:
   - O banco `eu-roteirizo-routing-lab` armazena e recupera rodadas, cenários, receitas e fórmulas.
   - **Garantia de Isolamento**: Durante e após as operações do laboratório, os bancos de produção (`eu-roteirizo-roteiros`, `eu-roteirizo-manifests`, `eu-roteirizo-routing`) permanecem 100% vazios ou intactos.
   - Simulação de quota excedida aciona fallback gracioso em memória com flag de aviso.

5. **Intercâmbio de Pacotes (`browser/importExport.test.ts`)**:
   - Exportação empacota manifesto, cenário e fórmulas em JSON com checksum SHA-256.
   - Importação valida integridade: se o arquivo JSON for adulterado ou a versão for desconhecida, a importação é rejeitada com erro claro.

6. **CLI Runner (`node/run.test.ts`)**:
   - Executa uma rodada completa via Node.js em fixture sintética sem necessidade de navegador.
   - Grava arquivo de resultado estruturado em diretório de teste.

### Comandos de Verificação
```bash
# Testes específicos do laboratório de roteirização
npx vitest run __utilidades-back-office__/routing-lab/

# Suíte completa de qualidade e integridade do repositório
npm run typecheck
npm run lint
npm test
node mentor.mjs verificar
```

---

## 5. Pontos Submetidos para sua Avaliação

1. **Separação estrita de IndexedDB**: O uso do banco dedicado `eu-roteirizo-routing-lab` com testes garantindo que nenhum banco de produção seja tocado atende plenamente ao isolamento arquitetural exigido?
2. **Orçamento Determinístico**: A combinação de limite de operações lógicas (para reprodutibilidade entre computadores diferentes) com timeout em ms e cancelamento cooperativo atende ao que você espera para benchamrks?
3. **Autorização**: Você aprova este plano detalhado da **Fatia D** para iniciarmos a implementação dos módulos e seus respectivos testes automatizados?


---

## Desfecho e Validação Real

### 1. Comportamento Real Observado
- **Suíte de Testes do Laboratório**: 18 arquivos de teste e 89 testes executados com 100% de aprovação em ~6.08s (`npm run test:lab`).
- **Suíte Global de Regressão**: 100 arquivos e 1.154 testes aprovados sem nenhuma quebra (`npm test`).
- **Isolamento de Persistência Comprovado**: O banco de dados exclusivo `eu-roteirizo-routing-lab` (IndexedDB) foi testado contra os bancos do produto (`eu-roteirizo-roteiros`, `eu-roteirizo-manifests`, `eu-roteirizo-routing`). Zero leitura ou escrita nos bancos de produção.
- **Cancelamento e Orçamento Determinístico**: `BudgetController` corta execuções que ultrapassam operações lógicas ou passos de busca, e o `AbortSignal` interrompe graciosamente preservando todas as tentativas já concluídas no manifesto.
- **Manifestos e Intercâmbio Offline**: Formato `eu-roteirizo/lab-experiment/v1` testado com cálculo de hash SHA-256 isomorfo e síncrono, detectando corrupção ou adulteração de pacotes.
- **Runner de Linha de Comando**: Script `node/run.ts` executa rodadas completas diretamente via CLI com adaptadores de snapshot e corpus de romaneio, gerando sumários em JSON e Markdown.

### 2. Armadilhas Técnicas e Aprendizados
- **TypeScript com `erasableSyntaxOnly`**: O compilador do projeto não permite propriedades em parâmetros de construtor (`constructor(public readonly reason: ...)`), exigindo declarações explícitas de atributos na classe.
- **Regras de Lint e Tipagem Específica**: Regras do ESLint (`no-explicit-any`) foram atendidas em testes de compatibilidade substituindo `any` por `unknown as ...`.
- **Duração da Suíte Completa**: Com o crescimento para 100 arquivos de teste, a execução completa em ambiente Windows atinge ~122s, ultrapassando o timeout padrão de 120s da execução síncrona do CLI do Mentor. O uso de registro via arquivo (`task gate ... --arquivo ...`) resolveu com precisão e preservou a evidência completa.
- **Integridade de Codificação UTF-8**: Manipulações de arquivo feitas diretamente via ferramentas com codificação UTF-8 estrita, eliminando qualquer risco de mojibake no Windows.

### 3. Desfecho dos Gates e Conclusão
- **Tipos**: APROVADO (`npm run typecheck` / `tsc -b`).
- **Lint**: APROVADO (`npm run lint` / `eslint .`).
- **Build**: APROVADO (`npm run build` / `tsc -b && vite build`).
- **Testes**: APROVADO (`npm run test` / `vitest run`, 1.154/1.154 testes).
- **Critérios de Aceite**: Todos os 5 critérios do plano devidamente testados e evidenciados no CLI.