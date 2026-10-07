# TASK-BG-026 · Separar validade, cobertura e elegibilidade das tentativas

Plano de referencia: `docs-mentor/rascunhos/planejamentos/2026-09-22--agrupamento-formulas-laboratorio/fatias/b1b-validade.md`

# Plano Técnico · TASK-BG-026 · Fatia B1b
## Separar validade, cobertura e elegibilidade das tentativas

> **Fatia de Épico**: `TASK-RF-059` (Laboratório de Roteirização Experimental)  
> **Tipo**: `BG` | **Cerimônia**: `Strict` | **Esforço**: Humano `M` / IA `G`  
> **Depende de**: `TASK-BG-025` (Fatia B1a — Proveniência dos caminhos e estimativas)  
> **Referência**: `docs-mentor/rascunhos/planejamentos/2026-09-22--agrupamento-formulas-laboratorio/fatias/b1b-validade.md`

---

### 1. Diagnóstico do Problema e Contexto

No estado atual do `routing-lab`:
1. **Soluções incompletas podem vencer**: Se um algoritmo atende apenas 1 de 5 entregas, sua distância percorrida é ínfima. Como a fórmula de avaliação calcula o score a partir das métricas físicas brutas da rota e o executor não filtrava por integridade ou completude, rotas parciais poderiam obter score menor e vencer artificialmente o ranking.
2. **Confusão entre estado de execução e validade técnica**: O status da tentativa (`completed`, `budget-exhausted`, `failed`, `cancelled`, `incompatible`) misturava o ciclo de vida do processo com a conformidade matemática/operacional da solução. Uma tentativa pode ter tido o orçamento esgotado (`budget-exhausted`), mas ter conseguido encontrar uma solução completa e válida antes da interrupção; ou pode ter concluído sua execução (`completed`) gerando uma sequência inválida, com pontos duplicados ou omitindo pacotes.
3. **Ausência de distinção entre perfis de validação (estrito vs. aproximado)**: Com a proveniência dos caminhos introduzida na Fatia B1a (`PathEvidence`, categorias `network`, `estimated`, `unavailable`), não havia uma regra centralizada determinando se uma rota com pernas estimadas/sintéticas é elegível em um cenário operacional estrito ou apenas em um modo aproximado/permissivo.
4. **Acoplamento e ausência de módulo neutro**: Regras de ranking e elegibilidade precisam ser compartilhadas de forma determinística entre o runner do laboratório, exportação de relatórios Markdown, exportação para IA e componentes de visualização da UI, sem dependência de React ou DOM.

---

### 2. Fronteira de Escopo e Não-Objetivos

- **Dentro do escopo**:
  - Extensão dos tipos fundamentais em `core/types.ts` e contratos em `core/manifest.ts` para rastrear `validity`, `validityErrors`, `eligibility` e `winningAttemptId`.
  - Validação rigorosa de cobertura de entregas e integridade de pacotes em `core/validation.ts`, sem confiar em contagens autodeclaradas dos algoritmos e sem filtrar silenciosamente IDs estranhos.
  - Criação do módulo desacoplado `core/eligibility.ts` com funções puras de avaliação de elegibilidade e ranking por perfil (`strict` vs `approximate` / `permissive`).
  - Verificação prévia de compatibilidade de capacidades (políticas de início/fim, suporte a agrupamento e suporte a fórmulas) em `core/runner.ts` antes de invocar `recipe.execute()`.
  - Atribuição do vencedor no manifesto (`winningAttemptId`) baseada estritamente em tentativas elegíveis (se nenhuma for elegível, `winningAttemptId: null`).
  - Bateria completa de testes automatizados unitários cobrindo todos os critérios de aceite.

- **Fora do escopo (Preservação de Fronteiras)**:
  - **Fatia B2 (`TASK-BG-027`)**: Ajustes visuais aprofundados na tabela comparativa e interface do laboratório.
  - **Fatia C1 / H1 (`TASK-RF-061`, `TASK-RF-062`)**: Tratamento de referências humanas parciais como recortes de estudo.
  - **Fatia F0 (`TASK-RF-064`)**: Validação dimensional avançada de fórmulas e catálogo evoluído.

---

### 3. Arquitetura e Contratos Técnicos

#### 3.1 `core/types.ts` e `core/manifest.ts`
- Tipos de Perfil de Elegibilidade:
  ```ts
  export type EligibilityProfile = "strict" | "approximate" | "permissive";

  export interface AttemptEligibility {
    readonly isEligible: boolean;
    readonly profile: EligibilityProfile;
    readonly reasons: readonly string[];
    readonly hasEstimates: boolean;
    readonly isComplete: boolean;
    readonly isValid: boolean;
  }
  ```
- Extensão de `LabRunAttempt`:
  - `validity?: TechnicalValidity;`
  - `validityErrors?: readonly string[];`
  - `eligibility?: AttemptEligibility;`
  - `diagnostics?: readonly string[];`
- Extensão de `LabRunManifest`:
  - `winningAttemptId?: string | null;`

#### 3.2 `core/validation.ts`
- Aprimorar `validateRouteIntegrity`:
  - Validação estrita contra o universo de `scenario.deliveries`:
    - Identificar entregas desconhecidas (`unknownDeliveries`), entregas duplicadas (`duplicateDeliveries`) e entregas omitidas (`missingDeliveries`).
    - **Nunca** descartar IDs desconhecidos silenciosamente.
    - Rastrear pacotes perdidos (`missingPackages`): se qualquer entrega do cenário for omitida, todos os pacotes associados a ela são computados como perdidos e reportados em `missingPackages` e `errors`.
    - Contabilizar coberturas reais: `coveredDeliveriesCount`, `totalDeliveriesCount`, `coveredPackagesCount`, `totalPackagesCount`.
    - Detectar valores não finitos (`NaN`, `Infinity`, `-Infinity`) em pernas ou métricas.
    - Classificação técnica:
      - `"valid"`: 100% das entregas e pacotes cobertos, sem duplicados, sem desconhecidos, sem pernas desconectadas.
      - `"incomplete"`: apenas entregas/pacotes faltantes, sem IDs desconhecidos ou duplicados.
      - `"invalid"`: duplicidades, IDs estranhos, pernas faltantes ou valores não finitos.

#### 3.3 `core/eligibility.ts` (Novo Módulo)
- Módulo puro, sem dependências de React, DOM ou Node fs.
- Funções exportadas:
  1. `evaluateAttemptEligibility(attempt: LabRunAttempt, options?: { profile?: EligibilityProfile }): AttemptEligibility`:
     - Perfil `"strict"` (padrão operacional):
       - Requer `attempt.validity === "valid"`.
       - Requer status `"completed"` ou `"budget-exhausted"` (neste último caso, desde que a solução seja completa e válida).
       - Exige que todas as pernas sejam comprovadas na malha viária (`evidence.category !== "estimated"`, `evidence.isNetworkProven !== false`, `leg.status !== "estimatedAccess"`). Presença de estimativa torna a tentativa **inelegível** ao perfil estrito.
       - Requer score e métricas finitas (`Number.isFinite(attempt.score)`).
     - Perfil `"approximate"` / `"permissive"`:
       - Admite soluções completas e estruturalmente válidas que contenham pernas com estimativas sintéticas ou fallback.
  2. `rankLabAttempts(attempts: readonly LabRunAttempt[], options?: { profile?: EligibilityProfile })`:
     - Separa tentativas elegíveis de inelegíveis.
     - Ordena as tentativas elegíveis por score ascendente (menor custo vence).
     - Identifica o `winner` (a melhor tentativa elegível ou `null` se nenhuma for elegível).
  3. `getWinningAttemptId(attempts: readonly LabRunAttempt[], options?: { profile?: EligibilityProfile }): string | null`

#### 3.4 `core/runner.ts`
- Em `executeLabRun`:
  - **Checagem de Capacidades Pré-Execução**:
    - Verificar se `recipe.capabilities.grouping !== "none"`.
    - Verificar se `recipe.capabilities.startPolicyKinds` suporta `activeEndpoints.start.kind`.
    - Verificar se `recipe.capabilities.endPolicyKinds` suporta `activeEndpoints.end.kind`.
    - Se incompatível, registrar tentativa imediatamente com `status: "incompatible"`, `durationMs: 0`, `operationsUsed: 0` e mensagem explicativa de erro, sem invocar `recipe.execute()`.
  - **Pós-Execução e Avaliação**:
    - Invocar `evaluateRoute` obtendo `{ sequence, legs, metrics, integrity }`.
    - Registrar `attempt.validity = integrity.validity`.
    - Registrar `attempt.validityErrors = integrity.errors`.
    - Avaliar elegibilidade via `evaluateAttemptEligibility(attempt, { profile: "strict" })` e armazenar em `attempt.eligibility`.
  - **Determinação do Vencedor**:
    - Após executar todas as receitas, calcular `winningAttemptId = getWinningAttemptId(manifest.attempts)`.
    - Se houver apenas rotas incompletas ou inválidas, `winningAttemptId` será `null`.

#### 3.5 `core/exportReport.ts`
- Atualizar a ordenação de `generateComparisonReport` para que tentativas inelegíveis ou incompletas não fiquem posicionadas acima de soluções completas elegíveis.

---

### 4. Plano de Testes e Aceites

| # | Teste / Arquivo | Cenário Verificado |
|---|---|---|
| 1 | `__utilidades-back-office__/routing-lab/core/runner.test.ts` | `rota incompleta nunca vence por score menor`: Compara receita que atende 1 de 3 pontos (com score menor) contra receita que atende 3 de 3 pontos. O vencedor deve ser a receita completa; a incompleta tem elegibilidade falsa. Se só houver incompletas, vencedor é null. |
| 2 | `__utilidades-back-office__/routing-lab/core/validation.test.ts` | `rejeita pontos duplicados desconhecidos e pacotes perdidos`: Valida detecção de duplicatas, IDs desconhecidos não filtrados silenciosamente e relatório de pacotes perdidos quando pontos são omitidos. |
| 3 | `__utilidades-back-office__/routing-lab/core/eligibility.test.ts` | `orçamento esgotado admite somente solução completa validada`: Tentativa com `budget-exhausted` e rota incompleta é inelegível; tentativa com `budget-exhausted` e rota completa validada é elegível. |
| 4 | `__utilidades-back-office__/routing-lab/core/eligibility.test.ts` | `estimativa não disputa perfil estrito`: Rota com pernas estimadas (`evidence.category === "estimated"`) é rejeitada no perfil estrito, mas aceita no perfil aproximado. |
| 5 | `__utilidades-back-office__/routing-lab/core/runner.test.ts` | `registra incompatibilidade de capacidade sem executar algoritmo`: Receita que não suporta a política de endpoints (ex: `externalCoordinate`) é marcada como `incompatible` sem que seu método `execute` seja chamado. |
| 6 | `__utilidades-back-office__/routing-lab/core/manifest.test.ts` | `manifesto registra winningAttemptId e metadados de elegibilidade`: Criação de manifesto preservando o vencedor e estados de validação. |

---

### 5. Mérito Técnico e Proporcionalidade

- **Problema Canônico**: Validação de Integridade, Cobertura Completa e Elegibilidade de Soluções em VRP/TSP (Vehicle Routing Problem).
- **Estado da Arte e Soluções Consolidadas**:
  - *Google OR-Tools RoutingModel (Apache 2.0)*: Utiliza nós virtuais de descarte com penalidades explícitas (DropNodes) para modelar incompletude e distinguir infactibilidade estrutural de soluções candidatas viáveis.
  - *jsprit / OptaPlanner (Apache 2.0)*: Separação estrita entre `ConstraintValidation` (viabilidade técnica de capacidade, janelas e paradas obrigatórias) e `ObjectiveFunction` (custo/distância). Solução inviável é rejeitada ou recebe custo infinito.
  - *VROOM (BSD 2-Clause)*: Roteamento com verificação estrita de matriz viária; entregas não alcançáveis são categorizadas como `unassigned` e excluídas da rota ativa.
  - *Motivo do descarte*: Soluções completas trazem pesadas dependências em C++, JVM ou serviços HTTP externos incompatíveis com o ambiente do navegador/PWA e TypeScript isomorfo do laboratório.
  - *O que resta construir*: Validador leve em TypeScript puro (`validation.ts` e `eligibility.ts`) que implementa a mesma separação conceitual entre viabilidade estrutural, cobertura e função objetivo.
- **Custo de Oportunidade**: A adoção de biblioteca externa exigiria WebAssembly pesado ou backend dedicado; a função pura única em TypeScript consome ~250 linhas, roda em menos de 1ms e evita divergências de ranking entre runner, relatórios e telas.
- **Proporcionalidade**: Pediram separação de validade, cobertura e elegibilidade impedindo que rotas parciais vençam. A solução cria uma única camada de validação e elegibilidade reutilizável (`core/eligibility.ts`), sem frameworks novos, sem dependências de terceiros e sem tocar no layout visual.

---

## Desfecho e Validação Real

### 1. Comportamento Real Observado nos Testes e Demonstração de Estados

A separação de conceitos entre estado de execução, integridade estrutural, cobertura e elegibilidade operacional foi implementada e validada em toda a cadeia de execução do laboratório (`routing-lab`). A tabela de estados de fixtures abaixo sintetiza o comportamento conferido:

| Cenário / Fixture | Execução | Validade Técnica | Cobertura | Perfil Estrito | Perfil Aproximado | Participação no Vencedor |
|---|---|---|---|---|---|---|
| **Rota Completa e Válida** | `completed` | `valid` | 100% entregas e pacotes | ✅ Elegível | ✅ Elegível | Disputa ranking e pode vencer por menor score. |
| **Rota Parcial / Incompleta** | `completed` | `incomplete` | Omitiu 2 de 3 pontos | ❌ Inelegível | ❌ Inelegível | NUNCA vence, mesmo com score artificialmente menor (distância próxima de zero). Se só houver incompletas, `winningAttemptId` é `null`. |
| **Pontos Duplicados ou Estranhos** | `completed` | `invalid` | Ponto repetido / fora do cenário | ❌ Inelegível | ❌ Inelegível | Rejeitada imediatamente; erros registram duplicatas e pacotes perdidos sem filtragem silenciosa. |
| **Orçamento Esgotado (Solução Completa)** | `budget-exhausted` | `valid` | 100% entregas e pacotes | ✅ Elegível | ✅ Elegível | Admitida no ranking com sinalização de interrupção e ausência de prova de ótimo matemático. |
| **Orçamento Esgotado (Solução Parcial)** | `budget-exhausted` | `incomplete` | Menor que total | ❌ Inelegível | ❌ Inelegível | Desclassificada do ranking por incompletude. |
| **Perna Estimada / Fallback Sintético** | `completed` | `valid` | 100% entregas e pacotes | ❌ Inelegível | ✅ Elegível | Não disputa perfil estrito; admitida exclusivamente no perfil aproximado para estudos comparativos. |
| **Incompatibilidade de Capacidade** | `incompatible` | `unsupported` | 0% (não executada) | ❌ Inelegível | ❌ Inelegível | Rejeitada antes da execução; `recipe.execute()` não é chamado e operações consumidas permanecem em 0. |

### 2. Armadilhas Técnicas e Peculiaridades de Ambiente

1. **Geração de IDs Canônicos em `core/scenario.ts`**:
   O construtor `createIndividualScenario` prefixa os identificadores brutos dos pontos com `del_` (ex: `pointId: "p1"` gera `id: "del_p1"`). Nos testes iniciais da fixture rápida, a passagem da sequência crua `["p1"]` causou desencontro com o mapa de entregas, resultando em distância 0. A correção consistiu em consumir diretamente `scenario.deliveries.map(d => d.id)`, garantindo invariância de prefixo.
2. **Exigência Estrita de Diagnósticos no Contrato de Receitas**:
   A interface `RecipeExecutionResult` exige a propriedade `diagnostics: readonly string[]`. Fixtures mockadas que omitiam este campo foram barradas pelo compilador estrito (`tsc -b`), evitando que algoritmos de terceiros percam explicabilidade em runtime.
3. **Formatação Prettier em Funções Multiline**:
   A suíte de lint (`eslint .`) executa a checagem de estilo Prettier de forma rigorosa em parâmetros de funções tipadas. As assinaturas em `core/eligibility.ts`, `core/runner.ts` e `core/validation.ts` foram formatadas para conformidade total com o padrão do projeto.

### 3. Desfecho dos Gates e Conclusão

- **Tipos (`npm run typecheck`)**: `APROVADO` (compilação TypeScript limpa em 11.3s).
- **Lint (`npm run lint`)**: `APROVADO` (zero violações de ESLint / Prettier em 15.6s).
- **Testes (`npm run test`)**: `APROVADO` (179 testes do laboratório e da aplicação passando com 100% de sucesso em 165.6s).
- **Build (`npm run build`)**: `APROVADO` (artefatos de produção e PWA gerados com sucesso em 27.6s).
- **Mentor Verificar (`node mentor.mjs verificar`)**: `APROVADO` (conformidade com tetos de texto, integridade de links e regras).

