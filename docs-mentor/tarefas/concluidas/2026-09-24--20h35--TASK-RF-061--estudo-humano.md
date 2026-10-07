# TASK-RF-061 · Preservar domínio de paradas e roteiro exportado do app como receita de referência

Plano de referencia: `docs-mentor/rascunhos/planejamentos/2026-09-22--agrupamento-formulas-laboratorio/fatias/c1-dominio-importacao.md`

## 1. Visão Geral e Fronteira

A **Fatia C1** (`TASK-RF-061`), parte do épico `TASK-RF-059`, estabelece o modelo canônico de paradas (`LabStop`) e a integração do **roteiro exportado do app** (`ExportedRouteReference`) como receita de referência para comparação no laboratório.

O JSON exportado pelo app é preservado de forma estritamente imutável. Ele serve como referência de comparação (podendo estar 100% planejado ou parcial/incompleto), disponibilizando o seu ponto de partida para que as outras receitas de roteirização possam iniciar do mesmo local em uma comparação justa.

### Princípios e Diretrizes
1. **Nomenclatura Clara:** O arquivo JSON gerado pelo app é o **roteiro exportado do app** (`ExportedRouteReference`), contendo as paradas do laboratório (`LabStop`).
2. **O JSON Exportado é uma Receita de Referência:** O arquivo exportado representa a solução de campo e atua no laboratório como receita de referência para ser confrontada com as demais receitas heurísticas.
3. **Imutabilidade Estrita do JSON:** O JSON exportado **nunca é modificado nem auto-completado**. Caso o operador deseje alterar a rota, ele deve efetuar as alterações no app e exportar novamente.
4. **Suporte a Roteiros Incompletos / Parciais:** Roteiros exportados com apenas parte das entregas planejadas são perfeitamente válidos e úteis para testes rápidos. O cenário preserva o universo conhecido de entregas, registrando explicitamente as entregas planejadas e não planejadas na cobertura.
5. **Ponto de Início para Comparação Justa:** O ponto de partida do roteiro exportado (`startPoint` ou primeira parada) é disponibilizado no cenário para que as demais receitas possam iniciar do mesmo local quando configuradas dessa forma.

---

## 2. Arquitetura e Decisões Técnicas

### 2.1 Tipagem de Parada (`LabStop`) e Referência de Roteiro em `core/types.ts`
- **`LabStop`**:
  ```ts
  export type LabStopKind = "singleton" | "grouped";

  export interface LabStop {
    readonly id: string; // Ex: "stop_1", "stop_P1" (distinto de "del_P1")
    readonly anchor: PathEndpoint; // Parada do veículo / projeção viária
    readonly deliveryIds: readonly string[]; // Entregas atendidas nesta parada
    readonly packageCount: number;
    readonly kind: LabStopKind;
    readonly importedSequence?: number;
    readonly notes?: string;
  }
  ```
- **`RouteReferenceCoverage`**:
  ```ts
  export interface RouteReferenceCoverage {
    readonly plannedDeliveryIds: readonly string[];
    readonly unplannedDeliveryIds: readonly string[];
    readonly isComplete: boolean;
    readonly isPartial: boolean;
    readonly isEmpty: boolean;
    readonly universeDeliveryCount: number;
    readonly plannedDeliveryCount: number;
    readonly unknownUniverse: boolean;
  }
  ```
- **`ExportedRouteReference`**:
  ```ts
  export interface ExportedRouteReference {
    readonly routeName: string;
    readonly stops: readonly LabStop[];
    readonly sequence: readonly string[]; // Ordem das entregas no roteiro
    readonly coverage: RouteReferenceCoverage;
    readonly startEndpoint?: EndpointPolicy; // Ponto de partida do roteiro para alinhamento entre receitas
    readonly sourceFileName?: string;
    readonly exportedAt?: string;
  }
  ```
- **`Scenario`**:
  - Incorpora `referenceRoute?: ExportedRouteReference`.
  - Preserva `deliveries: readonly NormalizedDelivery[]` com o universo integral de entregas conhecidas.

### 2.2 Contrato e Configuração de Agrupamento em `core/grouping.ts`
- **`GroupingConfig`**:
  ```ts
  export interface GroupingConfig {
    readonly enabled: boolean;
    readonly maxWalkingRadiusMeters: number;
    readonly maxPackagesPerStop?: number;
    readonly maxDeliveriesPerStop?: number;
    readonly strategy?: "density" | "distance" | "manual";
  }
  ```
- Invariante arquitetural: Raio máximo e limites de caminhada são parâmetros de configuração operacional do estágio de agrupamento, sem alterar o identificador (`pointId`), coordenadas ou pacotes da `NormalizedDelivery`.
- Utilitários:
  - `createDefaultGroupingConfig(overrides?: Partial<GroupingConfig>): GroupingConfig`
  - `createSingletonStops(deliveries: readonly NormalizedDelivery[]): readonly LabStop[]`
  - `validateGroupingPartition(scenario: Scenario, stops: readonly LabStop[])`

### 2.3 Importação Resiliente em `browser/scenarioImport.ts`
- Na importação de roteiro exportado do app (`eu-roteirizo/roteiro/v1`):
  1. O universo integral de entregas é extraído de `points` (ou linhas da planilha) e compõe `scenario.deliveries`.
  2. As paradas de `route.stops` formam `referenceRoute.stops`.
  3. O ponto de partida é capturado a partir de `route.startPoint` (ou `route.stops[0].vehicleStop`) e atribuído a `referenceRoute.startEndpoint` e a `scenario.endpoints.start` (quando o usuário desejar alinhamento de ponto de partida).
  4. Entregas que constam nas paradas da rota vão para `coverage.plannedDeliveryIds`.
  5. Entregas que não foram associadas a nenhuma parada no roteiro exportado vão para `coverage.unplannedDeliveryIds`.
  6. Se `unplannedDeliveryIds.length > 0`, `coverage.isPartial = true`. O JSON exportado **não é adulterado** nem complementado com paradas artificiais.
  7. Se `route.stops` for vazio, aceita com `isEmpty: true` e sinaliza `unknownUniverse` se aplicável.

### 2.4 Validação de Partição e Conservação em `core/validation.ts`
- `validateGroupingPartition`:
  - Verifica se cada entrega do cenário pertence a no máximo uma parada (sem interseções).
  - Toda parada referencia entregas existentes no cenário.
  - Partição completa conserva os IDs de todos os pontos e pacotes do cenário sem perdas.

---

## 3. Arquivos Envolvidos e Mudanças Propostas

| Ação | Arquivo | Descrição |
|---|---|---|
| `[MODIFY]` | `__utilidades-back-office__/routing-lab/core/types.ts` | Adicionar tipos `LabStop`, `LabStopKind`, `RouteReferenceCoverage`, `ExportedRouteReference` e campo `referenceRoute?` em `Scenario`. |
| `[NEW]` | `__utilidades-back-office__/routing-lab/core/grouping.ts` | Definir contrato e configuração de agrupamento (`GroupingConfig`), fábrica de paradas singletons e validador de partição. |
| `[NEW]` | `__utilidades-back-office__/routing-lab/core/grouping.test.ts` | Testar invariantes de configuração vs identidade da entrega e partição básica. |
| `[MODIFY]` | `__utilidades-back-office__/routing-lab/core/scenario.ts` | Suportar `referenceRoute` no `CreateScenarioOptions`, garantir derivação individual sem herdar agrupamento e isolar projeções. |
| `[MODIFY]` | `__utilidades-back-office__/routing-lab/core/scenario.test.ts` | Teste `derivação individual preserva identidade sem herdar agrupamento do roteiro exportado`. |
| `[MODIFY]` | `__utilidades-back-office__/routing-lab/browser/scenarioImport.ts` | Segregar universo conhecido de paradas do roteiro; extrair ponto de partida para alinhamento de receitas; aceitar roteiro parcial/vazio sem alterar o JSON. |
| `[MODIFY]` | `__utilidades-back-office__/routing-lab/browser/scenarioImport.test.ts` | Testes `mantém pontos não planejados fora da referência do roteiro exportado` e `preserva ponto de início do roteiro exportado para alinhamento de receitas`. |
| `[MODIFY]` | `__utilidades-back-office__/routing-lab/core/validation.ts` | Implementar `validateGroupingPartition` e checagem de integridade de paradas/pacotes. |
| `[MODIFY]` | `__utilidades-back-office__/routing-lab/core/validation.test.ts` | Teste `partição completa conserva IDs de pontos e pacotes`. |

---

## 4. Critérios de Aceite Obrigatórios (TDD)

1. `__utilidades-back-office__/routing-lab/browser/scenarioImport.test.ts`
   - `scenarioImport.test.ts > mantém pontos não planejados fora do roteiro exportado de referência` (universo 5, roteiro 2, não planejados 3).
2. `__utilidades-back-office__/routing-lab/browser/scenarioImport.test.ts`
   - `scenarioImport.test.ts > preserva ponto de início do roteiro exportado para alinhamento de receitas` (extrai startPoint ou âncora inicial em endpoints para comparação justa).
3. `__utilidades-back-office__/routing-lab/core/scenario.test.ts`
   - `scenario.test.ts > derivação individual preserva identidade sem herdar agrupamento do roteiro exportado`
4. `__utilidades-back-office__/routing-lab/core/validation.test.ts`
   - `validation.test.ts > partição completa conserva IDs de pontos e pacotes`
5. `__utilidades-back-office__/routing-lab/core/grouping.test.ts`
   - `grouping.test.ts > raio e caminhada são configuração e não identidade da entrega`

---

## 5. Mérito Técnico e Dever de Contrariar

- **Problema Canônico:** Partição de Nós em Grupos para Roteamento de Veículos com Atendimento Pedestre (*Vehicle Routing Problem with Clustered Deliveries and Pedestrian Service / Clustered VRP*).
- **O que eu faria diferente:** Em um backend corporativo, usar GeoJSON FeatureCollection para representar pontos de entrega e agrupamentos poligonais com centróides calculados na rede de calçadas.
- **O que me preocupa:** Risco de consumidores legados assumirem que toda entrega pertence a uma parada de índice 1:1 ou ignorarem a distinção entre universo total e entregas do roteiro exportado. A separação formal entre `deliveries` (universo) e `referenceRoute.stops` garante estabilidade.
- **O que existe pronto:** Solvers VRP com clusters (Google OR-Tools, Jsprit) e utilitários de clusterização espacial (Turf.js dbscan).
  - *Motivo de descarte:* Solvers externos exigem binários/runtimes pesados incompatíveis com o objetivo de execução local no browser em PWA.
- **Custo de Oportunidade:**
  - Integrar solvers externos levaria 3 a 4 semanas com sobrecarga de bundle.
  - A modelagem nativa em TypeScript puro entrega os contratos necessários com desempenho instantâneo e zero dependências novas.

---

## 6. Proporcionalidade e Riscos

- **Proporcionalidade:** A intervenção atende com exatidão ao pedido do mantenedor: mantém o JSON exportado intacto, oferece o ponto de partida do roteiro para comparação justa entre receitas, aceita rotas parciais/incompletas e estabelece o domínio de `LabStop` e configurações de agrupamento sem antecipar heurísticas desnecessárias.
- **Riscos:** Cenários legados que não possuam `referenceRoute` continuam funcionando normalmente graças à opcionalidade do campo (`referenceRoute?: ExportedRouteReference`).

---

## 7. Desfecho e Validação Real

### 7.1 Comportamento Real Observado
1. **Imutabilidade e Integridade do Roteiro Exportado:** Em `__utilidades-back-office__/routing-lab/browser/scenarioImport.ts`, a importação de roteiros do app (`eu-roteirizo/roteiro/v1`) preserva integralmente as paradas planejadas em `referenceRoute.stops`, sem criar paradas artificiais para pontos não alocados. O JSON original permanece intacto como receita de referência.
2. **Segregação de Cobertura e Roteiros Parciais:** Roteiros exportados parciais ou incompletos foram validados no teste unitário dedicado: em um universo de 5 pontos onde apenas 2 foram planejados no roteiro, o cenário mantém as 5 entregas no universo e a referência registra 2 entregas planejadas e 3 não planejadas (`isPartial: true`, `isComplete: false`), permitindo comparações sem distorções.
3. **Ponto de Partida para Comparação Justa e Preservação na Interface:** O ponto de partida do roteiro exportado (`route.startPoint` ou `route.stops[0].vehicleStop`) é capturado no importador em `referenceRoute.startEndpoint` e atribuído a `scenario.endpoints.start`. Identificou-se e corrigiu-se o comportamento de `LaboratoryPage.tsx` que resetava indevidamente os endpoints para "livre" ao selecionar o cenário, garantindo agora a renderização imediata do pino do veículo 🚗 no mapa e a seleção correta em `EndpointControls` e `ScenarioEditor` com botão de restauração rápida.
4. **Isolamento de Identidade na Derivação Individual:** Em `__utilidades-back-office__/routing-lab/core/scenario.ts`, a derivação de cenário individual preserva as projeções e coordenadas independentes de cada entrega (`del_P1`, `del_P2`), mesmo quando a referência do roteiro exportado agrupou esses pontos em uma mesma parada.
5. **Invariantes de Agrupamento e Partição:** Em `__utilidades-back-office__/routing-lab/core/grouping.ts` e `core/validation.ts`, confirmou-se que parâmetros de raio e caminhada pertencem à configuração de busca (`GroupingConfig`) e não mutam a identidade da entrega. O validador de partição atestou conservação estrita de pacotes e entregas sem duplicidades.

### 7.2 Armadilhas Técnicas e Aprendizados
- **Reset Indesejado de Estado no React (`LaboratoryPage.tsx`):** A função de seleção de cenário redefinia estaticamente os extremos para `{ kind: "free" }`, descartando as coordenadas de partida já identificadas na importação. A correção para adotar `newScen.endpoints` preserva o ponto de partida do veículo e viabiliza comparações justas de imediato.
- **Distinção entre Ponto de Partida do Veículo e Primeira Entrega:** No card de extremos, o seletor de entregas só se aplica à política "Primeira Entrega Fixa" (pontos de clientes `del_...`). O veículo/garagem do roteiro exportado opera sob a política "Coordenada Externa". Foram adicionados atalhos de 1 clique (*"Usar partida original"*) nos dois painéis para que o operador nunca fique em dúvida sobre como reativar a partida da exportação.
- **Formatação Automática e Linter:** As regras de Prettier do projeto impõem formatação estrita em fragmentos JSX e objetos de coordenadas. O comando `npm run lint -- --fix` alinhou as quebras de linha com conformidade.

### 7.3 Desfecho dos Gates e Conclusão
- **Tipos:** APROVADO (`npm run typecheck` / `tsc -b` limpo, 8.9s).
- **Lint:** APROVADO (`npm run lint` / `eslint .` zero erros, 17.2s).
- **Testes:** APROVADO (`npm run test` com todas as suítes passando, 173.9s; suíte de routing-lab com 37 arquivos e 197 testes verdes).
- **Build:** APROVADO (`npm run build` concluído com sucesso, 42.2s).
- **Verificar:** APROVADO (`node mentor.mjs verificar` com integridade referencial e tetos de texto válidos).
- **Critérios de Aceite:** 5 de 5 critérios evidenciados e registrados com código de saída 0.


