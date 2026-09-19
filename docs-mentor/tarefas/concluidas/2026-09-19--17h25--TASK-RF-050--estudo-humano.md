# TASK-RF-050 · Avaliador independente, malha viaria com matriz dirigida e endpoints do laboratorio

---

Planejamento Detalhado: Fatia B · Avaliador Independente, Malha Viária com Matriz Dirigida e Endpoints
NOTE

Status: Proposta de planejamento da Fatia B sob revisão do usuário. Nenhuma implementação desta fatia será iniciada antes da aprovação explícita deste plano.

1. Visão Geral da Fatia B
   A Fatia B tem como objetivo construir a camada de avaliação neutra, malha viária real e políticas de extremos, garantindo que:

Nenhum algoritmo "julgue a si mesmo": O cálculo de distâncias, tempos, pernas e validade técnica é realizado por um avaliador independente (core/evaluate.ts e core/validation.ts), desacoplado das heurísticas de busca.
Matriz Dirigida Assimétrica com Cache: Geração eficiente de distâncias viárias reais via A\* (providers/matrix.ts), tratando vias de mão única onde a distância
A
→
B
A→B difere de
B
→
A
B→A.
Tratamento Rigoroso de Desconexões (missing): Trechos sem malha viária identificada nunca são substituídos por linhas retas com distância euclidiana, impedindo que rotas incompletas pareçam "mais curtas" ou econômicas.
Políticas Completas de Início e Fim: Suporte formal a todas as combinações de extremos físicos (início livre, entrega fixa, origem externa/depósito, fim livre, fim fixo, destino externo e retorno à origem). 2. Requisitos e Invariantes de Domínio
A. Políticas de Extremos (Início, Fim e Retorno)
Política de Início Semântica Operacional Impacto nas Pernas / Métricas
free (Livre) O algoritmo escolhe livremente a primeira entrega a visitar Inicia na primeira entrega; não há perna de aproximação externa
fixedDelivery Uma entrega específica (deliveryId) é obrigatoriamente a primeira Primeira entrega travada na posição 0; não pode ser movida por heurísticas
externalCoordinate Veículo parte de um ponto externo (ex: galpão/depósito) Inclui perna de aproximação (depósito
→
→ primeira entrega). Não consome e não conta como entrega.
Política de Fim Semântica Operacional Impacto nas Pernas / Métricas
free (Livre) A rota encerra na última entrega visitada Nenhuma perna de retorno
fixedDelivery Uma entrega específica (deliveryId) é obrigatoriamente a última Última entrega travada na posição
N
−
1
N−1; não pode ser movida por refinadores
externalCoordinate Veículo deve se deslocar para um destino final externo Inclui perna final (última entrega
→
→ destino). Não conta como entrega
returnToOrigin Circuito fechado: veículo retorna ao seu ponto de partida físico Fecha no depósito externo, na entrega fixa inicial ou na primeira entrega visitada
Regras de Validação de Extremos
Conflito de ID único: Se o cenário tiver mais de 1 entrega (
N

> 1
> N>1) e o usuário definir o mesmo deliveryId como início fixo e fim fixo, a validação rejeita a configuração e instrui o uso da política returnToOrigin (pois a entrega é atendida uma única vez no circuito).
> Extremos fixos com

# N

1
N=1: Fixar início e fim em IDs distintos quando há apenas 1 entrega é uma configuração inválida.
Coordenadas externas fora da cobertura da malha: Devem gerar status missing para a perna de aproximação/retorno, invalidando a solução de forma explícita.
B. Avaliador Independente e Métricas Canônicas
O avaliador (core/evaluate.ts) recebe uma sequência candidata de IDs de entrega e recalcula a rota do zero contra a malha viária e o cenário:

Validação de Cobertura Completa:
Zero entregas órfãs (todas as entregas do cenário devem estar presentes).
Zero entregas duplicadas (cada entrega visitada exatamente 1 vez).
Se a sequência falhar em qualquer invariante, a rota recebe validity: "invalid" e o ranking é bloqueado.
Pernas da Rota (RouteLeg):
Para cada par consecutivo de paradas, busca o caminho real na malha viária via A*.
Se o grafo A* não encontrar caminho entre o par, a perna recebe status: "missing", vehicleDistanceMeters: Infinity e a rota recebe validity: "incomplete".
Métricas Físicas vs. Tempos Modelados:
vehicleTravelSeconds
=
vehicleDistanceMeters
/
1000
25
km/h
×
3600
vehicleTravelSeconds=
25km/h
vehicleDistanceMeters/1000
​
×3600
walkingSeconds
=
estimatedAccessMeters
/
1000
4.5
km/h
×
3600
walkingSeconds=
4.5km/h
estimatedAccessMeters/1000
​
×3600
serviceSeconds
=
N
×
60
s
serviceSeconds=N×60s
stopOverheadSeconds
=
N
×
30
s
stopOverheadSeconds=N×30s
totalModeledTimeSeconds
=
vehicleTravelSeconds

- walkingSeconds
- serviceSeconds
- stopOverheadSeconds
  totalModeledTimeSeconds=vehicleTravelSeconds+walkingSeconds+serviceSeconds+stopOverheadSeconds
  C. Provedor de Malha Viária e Matriz Dirigida
  localRoadProvider.ts:
  Encapsula o motor A* do projeto (src/utils/routing/aStar.ts), operando sobre RoadGraph.
  Converte nós e arestas em rotas dirigidas com penalidades de conversão (legacy-turn-service).
  matrix.ts:
  Constrói uma matriz de distâncias
  N
  ×
  N
  N×N entre todas as entregas do cenário.
  Se houver externalCoordinate (depósito/destino), adiciona linhas e colunas dedicadas para essas coordenadas.
  Implementa cache determinístico baseado no hash do grafo viário e nas coordenadas dos pontos, evitando recalcular A* em benchmarks repetidos.

3. Arquivos Propostos para Criação / Modificação

**utilidades-back-office**/routing-lab/
├── core/
│ ├── endpoints.ts [NEW: logica de resolucao e validacao de extremos fisicos]
│ ├── endpoints.test.ts [NEW: testes unitarios de politicas de inicio, fim e retorno]
│ ├── validation.ts [NEW: validador estrito de integridade de rotas]
│ ├── validation.test.ts [NEW: testes unitarios de deteccao de orfaos, duplicatas e missing]
│ ├── evaluate.ts [NEW: motor de avaliacao independente e metricas canonicas]
│ └── evaluate.test.ts [NEW: testes unitarios do avaliador com calculo de tempos e pernas]
└── providers/
├── localRoadProvider.ts [NEW: interface do provedor viario A* sobre RoadGraph]
├── localRoadProvider.test.ts [NEW: testes unitarios com grafo viario sintetico dirigido]
├── matrix.ts [NEW: gerador de matriz dirigida assimetrica e cache em memoria]
└── matrix.test.ts [NEW: testes unitarios de matriz com extremos externos e assimetria] 4. Plano de Verificação e Critérios de Aceite da Fatia B
Critérios de Aceite Automatizados
Políticas de Endpoints (core/endpoints.test.ts):

Início e fim livres conectam diretamente a primeira e última entrega sem pernas extras.
Origem externa adiciona perna de aproximação até a entrega 0 sem incrementar contagem de pacotes ou paradas.
Destino externo adiciona perna da entrega
N
−
1
N−1 até a coordenada final.
returnToOrigin fecha o circuito no ponto físico correto (depósito ou primeira entrega).
Rejeita configurações conflitantes (mesmo ID em início e fim com
N

> 1
> N>1).
> Integridade e Validação (core/validation.test.ts):

Detecta e rejeita rotas com entregas faltando ou repetidas.
Trecho desconectado é marcado como missing com distância infinita; rota incompleta nunca vence uma rota conectada.
Matriz Dirigida e Provedor Viário (providers/matrix.test.ts):

Suporta assimetria viária (em rua de mão única, distância
A
→
B
≠
B
→
A
A→B

=B→A).
Reutiliza resultados de cache quando o grafo e as coordenadas não sofrem alteração.
Avaliador Neutro (core/evaluate.test.ts):

As métricas calculadas para uma mesma sequência são idênticas independentemente do algoritmo que propôs a ordem.
Não há dupla contagem entre serviceSeconds e stopOverheadSeconds.
Comandos de Verificação
powershell

npx vitest run **utilidades-back-office**/routing-lab/
npm run typecheck
npm run lint
node mentor.mjs verificar 5. Pontos Submetidos para sua Avaliação
Concordância com as Políticas de Extremos: A distinção entre início livre, entrega fixa, origem externa (depósito) e retorno à origem atende plenamente ao que você espera testar no laboratório?
Autorização: Você aprova este plano detalhado para criarmos a tarefa da Fatia B no Mentor CLI e iniciarmos a implementação?

---

## Decisoes tomadas

- Estruturação dos módulos da Fatia B em `core/` (endpoints, validation, evaluate) e `providers/` (localRoadProvider, matrix) sem dependência de UI nem alteração em `src/`.
- Matriz de distâncias dirigida modelada de forma explicitamente assimétrica para respeitar mãos únicas e restrições de manobra do A\*.
- Inclusão de cache em memória na matriz indexado pela chave do grafo viário e nós.
- Endpoints com suporte canônico a extremos livres, entregas fixas, coordenadas externas de galpão/depósito e retorno à origem.

## O que nao foi feito, e por que

- Fórmulas de pontuação customizáveis e receitas heurísticas (2-opt, Or-opt, simulated annealing) são escopo da Fatia C.
- Persistência em IndexedDB e interface gráfica do laboratório são escopo das Fatias D e E.

## Testes de descoberta

- Testes unitários para validar assimetria A->B !== B->A em vias de mão única.
- Testes de integridade de rota detectando duplicatas, ausência de entregas e pernas viárias desconectadas (missing).

## Aprendizados

- A separação entre o motor de avaliação e os algoritmos geradores impede viés de avaliação e dupla contagem de distâncias ou tempos de parada.

## Desfecho e Validacao Real

1. Comportamento real observado:

- Suíte do laboratório de roteirização conta com 44 testes unitários passando em 8 arquivos (`scenario`, `individualReference`, `legacyReportImport`, `endpoints`, `validation`, `localRoadProvider`, `matrix`, `evaluate`).
- Resolução e validação de endpoints cobriu todas as combinações: extremos livres, entregas fixas, galpão/origem externa e retorno à origem (circuito fechado).
- Validação de integridade atestou detecção de orfandade, duplicatas e pernas viárias desconectadas com marcação explícita de `missing` e distância infinita.
- Matriz viária dirigida reproduziu assimetria estrita de malha urbana sobre A\* (mão única onde retorno exigiu desvio 3x maior) e cache em memória preveniu recálculos redundantes.
- Avaliador independente consolidou métricas canônicas (distância veicular, tempos de condução, caminhada, overhead de parada e serviço) com garantia de zero dupla contagem.

2. Armadilhas técnicas e peculiaridades de ambiente:

- A suíte completa do repositório possui 90 arquivos e 1.109 testes com tempo total de ~124s; a captura de log em arquivo no gate de testes evitou que a execução fosse interrompida pela trava de timeout de 120s do executor de gates.
- A recusa do fallback em linha reta pelo `LocalRoadProvider` provou ser essencial para impedir que algoritmos futuros mascarem buracos de grafo.

3. Desfecho dos gates e conclusão:

- Gate `tipos`: APROVADO (`npm run typecheck` - `tsc -b`).
- Gate `lint`: APROVADO (`npm run lint` - `eslint .` 0 erros / 0 avisos).
- Gate `testes`: APROVADO (`vitest run` com 90 arquivos e 1.109 testes aprovados).
- Gate `build`: APROVADO (`tsc -b && vite build`).
- Critérios [0], [1], [2] e [3] formalmente evidenciados no registro da tarefa com código de saída 0.
- Fatia B pronta para validação manual, finalização e commit local.
