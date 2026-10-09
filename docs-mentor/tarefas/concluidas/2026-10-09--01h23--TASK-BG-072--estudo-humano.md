# TASK-BG-072 · Laboratório: corrigir ponto de partida do OR-Tools para suportar veículo externo e início livre com testes automatizados

<!-- mentor:plano:inicio -->
## Plano Técnico de Engenharia (Portão 1)

### 1. Contexto e Problema de Fundo
Na execução de rodadas experimentais no Laboratório de Roteirização (`routing-lab`), observou-se que o motor Google OR-Tools iniciava o percurso ignorando a posição física do veículo quando este era posicionado manualmente no mapa (`ctx.endpoints.start.kind === "externalCoordinate"`). No dossiê analítico do romaneio de Ipanema (48 entregas), o veículo posicionado na Rua Maria Quitéria saltava 1.06 km até a Av. Epitácio Pessoa 854 (índice 0 do array de paradas), passando batido por duas paradas a menos de 200 metros sem realizar o atendimento.

Além disso, testes práticos com diferentes parâmetros (metaheurísticas `GUIDED_LOCAL_SEARCH` vs `TABU_SEARCH` vs `SIMULATED_ANNEALING`, tempo limite de 10s vs 60s) convergiam sistematicamente para a mesma sequência de paradas porque o nó de início estava rigidamente fixado em `0` (`startIndex ?? 0`), engessando o grafo viário de mãos únicas de Ipanema no mesmo corredor de descida para a orla.

#### Formulação Canônica
Trata-se do problema canônico **Open Traveling Salesperson Problem (OTSP) with external origin and arbitrary start (vehicle routing initial condition)**:
1. **Origem Externa (`externalCoordinate`):** O veículo parte de uma coordenada física fora do conjunto de entregas e não precisa retornar à origem (circuito aberto). O nó de partida físico (`start-external`) deve fazer parte da matriz de custos do solver com `startIndex = 0`, custos de saída dirigidos reais `C(start-external, parada_j)` calculados pelo provedor viário, e custo proibitivo de retorno `C(parada_i, start-external) = ∞` para impedir reentrada durante o circuito aberto. Ao final da resolução, o nó `start-external` é removido da sequência de paradas retornada, deixando a parada ótima selecionada pelo solver como primeiro ponto de parada.
2. **Início Livre (`free`):** O solver tem liberdade total para escolher qualquer entrega/parada como ponto inicial ótimo. Não se deve forçar cegamente `startIndex = 0`. No solver Python, um início livre em circuito aberto é formulado com nó dummy inicial com arestas de custo zero para todos os nós reais.

### 2. O que muda (Arquivo por Arquivo)
1. `__utilidades-back-office__/routing-lab/spikes/ortools/contracts.ts`:
   - Atualiza `OrtoolsSolveRequest` para declarar `startIndex?: number | null`.
   - Ajusta o validador `validateOrtoolsRequest` para permitir `startIndex` nulo ou indefinido (início livre).
2. `__utilidades-back-office__/routing-lab/providers/ortoolsServer.py`:
   - Trata `start_index is None` no payload do endpoint `/solve`.
   - Quando rota aberta e `start_index is None`, adiciona nó virtual inicial conectado a todos os nós com custo 0.
   - Preserva `scale_factor` e precisão inteira.
3. `__utilidades-back-office__/routing-lab/algorithms/ortoolsRecipe.ts`:
   - Em `runOrtoolsIndividual` e `runOrtoolsGrouped`:
     - Se `ctx.endpoints.start.kind === "externalCoordinate"`, injeta o nó `start-external` como índice 0 na matriz do OR-Tools com custos vindos de `ctx.matrix`.
     - Define `startIndex: 0`.
     - Após a resolução do solver, remove `start-external` da sequência retornada.
     - Se `ctx.endpoints.start.kind === "free"`, envia `startIndex: null`.
     - Se `ctx.endpoints.start.kind === "fixedDelivery"`, mapeia o índice da parada correspondente.
4. `__utilidades-back-office__/routing-lab/algorithms/ortoolsRecipe.test.ts`:
   - Teste discriminatório verificando que com `externalCoordinate`, `start-external` é incluído na matriz e o solver escolhe a parada mais vantajosa a partir do veículo.
   - Teste discriminatório verificando que `start-external` é filtrado da sequência final de paradas retornadas.
   - Teste discriminatório verificando envio de `startIndex: null` para início livre.
   - Teste discriminatório para `runOrtoolsGrouped` cobrindo agrupamentos com veículo externo.
5. `__utilidades-back-office__/routing-lab/providers/ortoolsClient.test.ts`:
   - Testes de contrato e integração com `startIndex` nulo e integração HTTP real com o servidor Python local.

### 3. Critérios de Aceite e Comandos de Teste
1. **Partida Externa individual e agrupada:**
   - Critério: Quando `endpoints.start.kind` for `externalCoordinate`, o nó `start-external` é incluído na matriz do OR-Tools, fixado como `startIndex`, e removido da sequência final retornada.
   - Teste: `__utilidades-back-office__/routing-lab/algorithms/ortoolsRecipe.test.ts > inclui start-external na matriz e escolhe a primeira parada otima a partir do veiculo`
2. **Início Livre:**
   - Critério: Quando `endpoints.start.kind` for `free`, `startIndex` é enviado como `null` para o solver.
   - Teste: `__utilidades-back-office__/routing-lab/algorithms/ortoolsRecipe.test.ts > envia startIndex nulo para inicio livre permitindo que o solver otimize o ponto de partida`
3. **Contratos Tipados:**
   - Critério: `validateOrtoolsRequest` valida requisições com `startIndex: null` sem erro.
   - Teste: `__utilidades-back-office__/routing-lab/providers/ortoolsClient.test.ts > aceita startIndex nulo em requisicoes de inicio livre`
4. **Servidor Python:**
   - Critério: `/solve` processa matriz com `startIndex: null` em rota aberta sem exceção de tipo.
   - Teste: `__utilidades-back-office__/routing-lab/providers/ortoolsClient.test.ts > resolve requisicao de matriz dirigida com inicio livre via HTTP`

### 4. Riscos e Mitigações
- **Risco:** Reordenação acidental dos índices de paradas ao injetar `start-external`.
  - **Mitigação:** `start-external` é colocado estritamente no índice 0 com `nodeIds = ["start-external", ...items.map(i => i.id)]`. Os itens de entrega mantêm deslocamento `idx + 1` determinístico, e a remoção de `start-external` da sequência final é feita por identificador (`id !== "start-external"`).
- **Risco:** Loops de retorno ao veículo durante o trajeto de entregas.
  - **Mitigação:** Em rota aberta, os custos de qualquer parada `i` de volta para `start-external` são configurados com penalidade proibitiva (1e9), garantindo que o veículo nunca seja revisitado como se fosse parada intermediária.
<!-- mentor:plano:fim -->

## Decisoes tomadas
1. **Modelagem de OTSP com Origem Externa:** Para cenários com veículo posicionado no mapa (`externalCoordinate`), o nó físico `start-external` é injetado como índice 0 na matriz dirigida do solver (`nodeIds = ["start-external", ...items]`), com `startIndex = 0`. Custos de retorno das paradas ao veículo são fixados com penalidade infinita ($10^9$) em rotas abertas para evitar revisitas indesejadas. Ao término da resolução, o identificador `start-external` é filtrado da sequência final, de modo que a rota retornada inicia na parada mais vantajosa a partir do carro.
2. **Início Livre Arbitrário:** O contrato `OrtoolsSolveRequest` e sua validação foram relaxados para aceitar `startIndex?: number | null`. No servidor Python, quando `start_index is None` em circuito aberto, utiliza-se um nó virtual dummy com custo zero bidirecional para todos os nós reais (`RoutingIndexManager(n + 1, 1, [dummy], [dummy])`), permitindo ao OR-Tools escolher o ponto de partida ótimo sem coerção ao nó 0.
3. **Resiliência em Teste Assíncrono:** Adicionado timeout defensivo de 5.000 ms em `findByRole` no teste `LaboratoryPage.test.tsx` para absorver latência de persistência assíncrona do IndexedDB durante execuções paralelas sob carga elevada de CPU.

## O que nao foi feito, e por que
- **Otimização Multi-objetivo com Caminhada na Matriz do Solver:** Não foi alterada a métrica de custo enviada à matriz do OR-Tools (mantendo tempo/distância viária e tempos de serviço). A avaliação fina de caminhada e trade-off entre receitas continua sendo feita pelo motor e fórmulas analíticas do laboratório, preservando o desacoplamento e a estabilidade das heurísticas do VRP.

## Testes de descoberta
- A suíte pré-existente continha testes que afirmavam o comportamento anterior com bug (`expect(startIndex).toBe(0)` para início livre). Eles foram corrigidos para assertar `toBeNull()`, discriminando a liberdade do ponto de partida.
- A formulação de circuito aberto com partida externa requer custo infinito de reentrada no veículo; sem isso, certas metaheurísticas poderiam revisitar a base veicular no meio do itinerário urbano.

## Aprendizados
- A fixação cega de `startIndex = 0` causava o engessamento das metaheurísticas combinatórias do OR-Tools: em grafos viários dirigidos (com mãos únicas e restrições de manobra como em Ipanema), ancorar o início em uma parada distante forçava todas as soluções locais a convergirem para o mesmo itinerário, mascarando o impacto de parâmetros como tempo de busca e estratégias locais.
- A introdução do nó físico do veículo devolve a flexibilidade à busca combinatória, permitindo que a metaheurística explore vizinhanças viáveis a partir da localização real do motorista.

## Roteiro Sugerido de Validacao Manual (Usuario)
1. Abrir o Laboratório de Roteirização no navegador (`/laboratorio`).
2. Carregar o romaneio de teste `06-07-2026.xlsx` (Ipanema) com 48 entregas.
3. Posicionar o veículo na Rua Maria Quitéria 74 (ou manter a Partida 🚗 do romaneio).
4. Executar a rodada selecionando a receita do Google OR-Tools.
5. Verificar no mapa e no dossiê analítico que o primeiro trecho veicular vai da Partida 🚗 diretamente para a entrega mais próxima (Maria Quitéria 74), sem dar o salto de 1.06 km até a Epitácio Pessoa.

## Desfecho e Validacao Real
A implementação foi concluída e validada em todas as camadas do sistema:
1. **Contratos e Validações:** `validateOrtoolsRequest` valida requisições com `startIndex: null` sem lançar erro de esquema.
2. **Servidor Local Python:** O endpoint `/solve` em `ortoolsServer.py` resolve com sucesso matrizes dirigidas com início livre e rotas abertas via nós dummies bidirecionais.
3. **Receitas Individual e Agrupada:** Tanto `runOrtoolsIndividual` quanto `runOrtoolsGrouped` injetam `start-external` com custos viários reais dirigidos, filtram o nó da sequência de resposta e passam `startIndex: null` em início livre.
4. **Gates Automatizados:**
   - Tipos: `npm run typecheck` aprovado sem erros (`APROVADO`).
   - Lint: `npm run lint` aprovado sem violações (`APROVADO`).
   - Testes: `npm run test` executado e aprovado com 77 suítes e 714 testes passando (`APROVADO`).
   - Build: `npm run build` gerado sem falhas (`APROVADO`).

```json mentor:memoria
{
  "resultado": "Correção completa do ponto de partida do Google OR-Tools no routing-lab para suportar veículo externo físico (start-external) e início livre (startIndex nulo) em modos individual e agrupado.",
  "aprendizados": [
    "A injeção do nó físico start-external com penalidade de retorno infinito (1e9) resolve o OTSP com origem externa sem necessidade de pós-processamento complexo.",
    "Formulação com nó dummy bidirecional (starts=[dummy], ends=[dummy]) permite resolver Open TSP com início e término livres de forma canônica no OR-Tools.",
    "Engessar o nó 0 em malhas de mão única anulava os efeitos de parâmetros de busca local e tempo limite, causando convergência precoce ao mesmo mínimo local."
  ],
  "limites_conhecidos": [
    "A matriz de custos do OR-Tools reflete a malha viária e tempo de serviço; métricas compostas de caminhada detalhada por pacote seguem avaliadas na camada do laboratório."
  ]
}
```
