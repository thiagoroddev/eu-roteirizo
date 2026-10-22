# TASK-BG-096 · Permitir agrupamento a pe na mesma rua com travessia de cruzamento em distancia curta no laboratorio

## Contexto e Diagnóstico do Problema

Durante a auditoria de rodadas experimentais no Laboratório de Roteirização, foram identificados casos reais onde o motor de roteirização com sub-rotas a pé e park-and-loop (`operatorRouteAnchors.ts`) separou duas entregas consecutivas na mesma rua em paradas de veículo separadas por distâncias minúsculas (13 e 20 metros), pagando sobretaxas de parada veicular desnecessárias (+60 segundos cada):

1. **Caso 1 (Rua Prudente de Morais 1620 vs 1597 · 13 metros de distância)**:
   - Entre os números 1620 e 1597 existe um acesso residencial sem saída de apenas 7,4 metros de extensão (`way 1448127938`).
   - A conexão desse beco com a via principal transforma o nó `13286638978` em cruzamento viário (`junction`) no grafo OSM.
   - Ir a pé seria **43,1 segundos mais rápido** do que mover o veículo por 13 metros.
2. **Caso 2 (Rua Fonte da Saudade 170 vs 204 · 20,3 metros de distância)**:
   - Entre os números 170 e 204 existe a esquina com a Rua Carvalho Azevedo (nó `1209142796`).
   - No romaneio real executado pelo motorista no aplicativo (`19-11-2025.xlsx`, código AT `AT202511198JQJE`), ambos os endereços foram agrupados em uma única parada a pé (`Stop 33`, `kind: "grouped"`).
   - Ir a pé seria **33 segundos mais rápido** do que mover o veículo por 20 metros.

### Causa Raiz

A Regra R2 da receita "Âncoras na Rota do Operador" (`operatorRouteAnchors.ts`, linhas 285-287) estabelecia:
```typescript
const sameStreet = anchor.streetName === walks.frontEdge.streetName;
const allowed = sameStreet ? Math.max(0, params.maxCrossStreetJunctions - 1) : params.maxCrossStreetJunctions;
return best.crossings <= allowed ? best : null;
```

Com o valor padrão `maxCrossStreetJunctions = 1`, quando o veículo e o endereço estão na mesma rua (`sameStreet = true`), o limite imposto é:
$$\text{allowed} = \max(0, 1 - 1) = 0$$

Ou seja, a regra proibia cruzar absolutamente qualquer nó classificado como `junction`, mesmo que fosse um pequeno beco residencial ou uma esquina de transversal em que os números distavam apenas 13 a 20 metros. Sem âncoras compartilhadas válidas, o algoritmo era forçado a movimentar o veículo e cobrar 60 segundos de parada para cada um.

---

## Plano Técnico de Implementação

### 1. Parametrização da Tolerância de Cruzamento na Mesma Via (`operatorRouteAnchors.ts`)
- Introduzir na interface `OperatorRouteAnchorsParameters`:
  - `maxSameStreetCrossingWalkMeters?: number`: distância máxima de caminhada na mesma via que autoriza a travessia de cruzamento (padrão: `40` metros).
  - `maxSameStreetJunctions?: number`: quantidade de cruzamentos autorizados na mesma via dentro do limite de distância curta (padrão: `1`).
- Atualizar `DEFAULT_OPERATOR_ROUTE_ANCHORS_PARAMETERS` com:
  - `maxSameStreetCrossingWalkMeters: 40`
  - `maxSameStreetJunctions: 1`
- Atualizar `resolveOperatorRouteAnchorsParameters` e `normalizeOperatorRouteAnchorsParameters` para garantir retrocompatibilidade.
- Na função `walkFromAnchor`:
  ```typescript
  const sameStreet = anchor.streetName === walks.frontEdge.streetName;
  let allowed = params.maxCrossStreetJunctions;
  if (sameStreet) {
    const isShortWalk = best.meters <= params.maxSameStreetCrossingWalkMeters + EPSILON;
    allowed = isShortWalk ? params.maxSameStreetJunctions : 0;
  }
  return best.crossings <= allowed ? best : null;
  ```

### 2. Suíte de Testes Automatizados (`operatorRouteAnchors.test.ts`)
- Testes unitários puros da regra R2:
  - Caminhada na mesma via de 20 m com 1 cruzamento e teto de 40 m $\rightarrow$ autorizada (`crossings = 1 <= allowed = 1`).
  - Caminhada na mesma via de 50 m com 1 cruzamento e teto de 40 m $\rightarrow$ bloqueada (`crossings = 1 > allowed = 0`).
  - Caminhada na mesma via com 2 cruzamentos $\rightarrow$ bloqueada (`crossings = 2 > allowed = 1`).
- Testes de regressão com dados reais dos dossiês:
  - Fixture com as duas entregas da Prudente de Morais (`malha-romaneio-06-07-2026.json`) $\rightarrow$ agrupamento comprovado em parada única (`kind: "grouped"`).
  - Fixture com as duas entregas da Fonte da Saudade (`malha-romaneio-19-11-2025.json`) $\rightarrow$ agrupamento comprovado em parada única (`kind: "grouped"`).

### 3. Exposição no Editor de Receitas e Ajuda dos Parâmetros (`recipeHelp.ts`, `RecipeEditorModal.test.tsx`)
- Adicionar rótulos legíveis, unidades e textos explicativos para `maxSameStreetCrossingWalkMeters` e `maxSameStreetJunctions` no catálogo de ajuda da receita no laboratório (`recipeHelp.ts`), com cobertura de testes de interface em `RecipeEditorModal.test.tsx`.

### 4. Documentação Técnica da Receita (`operatorRouteAnchors.md`)
- Atualizar a especificação da regra R2 documentando o comportamento de caminhadas curtas na mesma via.

### 5. Atualização do Rascunho de Análise
- Atualizar `docs-mentor/rascunhos/analises/2026-10-21--falso-cruzamento-no-osm-e-bloqueio-de-ag.md` marcando a resolução pela `TASK-BG-096`.

---

## Decisoes tomadas
- Adoção de uma regra condicional baseada na distância real a pé (`best.meters <= maxSameStreetCrossingWalkMeters`) em vez de relaxar incondicionalmente cruzamentos na mesma via, garantindo que o algoritmo não autorize travessias perigosas em quarteirões longos.
- Valor padrão de 40 metros para `maxSameStreetCrossingWalkMeters`: cobre com folga as situações típicas de esquinas e acessos residenciais entre números próximos (13 a 20 metros), mantendo a exigência de veículo para deslocamentos maiores na mesma avenida.

## O que nao foi feito, e por que
- Não foi feita filtragem estrutural no grafo viário (`findJunctions`) para desconsiderar vias sem saída (`cul-de-sac`), pois isso não resolveria o Caso 2 (onde a via transversal é real). A abordagem por tolerância geométrica na caminhada resolve ambos os casos de forma uniforme e elegante.

## Testes de descoberta
- Identificação da interação com a Regra R6 (`junctionClearanceMeters = 8`): quando a entrega a menos de 8m do cruzamento é atendida a pé a partir do vizinho, o veículo estaciona em frente ao vizinho (que fica a $>10\text{ m}$ do nó), satisfazendo naturalmente a folga da R6 sem violar restrições veiculares.

## Aprendizados
- Regras de roteamento de pedestres derivadas puramente de nomes de vias precisam levar em conta a escala métrica urbana: proibições categóricas como "zero cruzamentos na mesma via" geram anomalias drásticas quando dois endereços estão separados por uma esquina curta de poucos metros.

## Roteiro Sugerido de Validacao Manual (Usuario)
1. Iniciar o servidor do laboratório no worktree:
   `npm --prefix /run/media/th/SSD-Sandisk/ubuntu/repositorios/eu-roteirizo-wt/task-bg-096 run dev:lab`
2. Carregar o romaneio `19-11-2025.xlsx` ou `06-07-2026.xlsx` com a malha local correspondente.
3. Executar com o motor *A\* por tempo* e a receita *Âncoras na Rota do Operador*.
4. Verificar que o trecho da Rua Fonte da Saudade (170 $\rightarrow$ 204) e da Rua Prudente de Morais (1620 $\rightarrow$ 1597) são agrupados a pé em uma única parada física de veículo.

## Desfecho e Validacao Real

### 1. Comportamento Real Observado nos Testes Automatizados e Casos dos Dossiês
- **Caso 1 (Prudente de Morais 1620 vs 1597 · 13 m de distância viária):** O nó `13286638978` (acesso residencial de 7,4 m sem saída) deixava de permitir o agrupamento na mesma rua com a regra antiga (`allowed = 0`). Com a tolerância de curta distância ($\le 40\text{ m}$), o algoritmo agora agrupa ambos os endereços em uma única parada veicular (`kind: "grouped"`), economizando 43,1 segundos no ciclo de entrega.
- **Caso 2 (Fonte da Saudade 170 vs 204 · 20 m de distância viária):** O nó `1209142796` (esquina com a Rua Carvalho Azevedo) impedia o agrupamento a pé pela calçada da Fonte da Saudade. Com a nova regra, ambos os endereços são agrupados em uma única parada física (`kind: "grouped"`), reproduzindo exatamente o comportamento observado no roteiro executado pelo motorista no aplicativo (`Stop 33` do romaneio `19-11-2025.xlsx`) e economizando 33 segundos de tempo veicular.
- **Discriminação da Regra R2 Condicional:** Caminhadas na mesma via com travessia de até 1 cruzamento são autorizadas se $\le 40\text{ m}$ (`scenarioCurto`: 30 m a pé $\rightarrow$ 1 parada agrupada); já caminhadas longas na mesma via que cruzam transversais continuam bloqueadas (`scenarioLongo`: 65 m a pé $\rightarrow$ 2 paradas de veículo separadas). Quando configurado com a regra legada (`maxSameStreetCrossingWalkMeters: 0`), ambos os casos dos dossiês comprovadamente regridem para 2 paradas separadas de veículo.
- **Convergência no Teste Histórico A de Ipanema:** A inclusão das candidatas amostradas na mesma via permitiu que a busca local determinística encontrasse a exata solução de 4 paradas do operador humano (`P1: a3+a6, P2: a4+a5, P3: a1, P4: a2`), documentada em `analise-raciocinio-A-E.md`.

### 2. Armadilhas Técnicas, de Ambiente e Aprendizados
- **Ambiente de Execução Python (OR-Tools e PyOsmium):** A suíte global de testes do repositório cobre integração com a ponte Python do OR-Tools e o extrator PyOsmium. No ambiente local, os testes de integração requerem a variável de ambiente `ROUTING_LAB_PYTHON=/run/media/th/SSD-Sandisk/ubuntu/repositorios/eu-roteirizo-wt/.venv-ortools/bin/python`. Com a variável exportada, 100% dos testes de integração passam sem falhas.
- **Trade-off Econômico entre Sobretaxa e Caminhada:** O agrupamento só é selecionado pelo algoritmo quando o tempo total da rota diminui estritamente. Sob o perfil operacional padrão (`stopOverheadSeconds: 60s`, `walkingSpeedMps: 1.39 m/s`), uma caminhada de 20 a 30 metros de ida e volta adiciona ~28 a ~43 segundos a pé, o que é estritamente inferior aos 60 segundos de sobretaxa para parar, manobrar e arrancar com o veículo.
- **Imutabilidade e Tipagem Estrita TypeScript:** Propriedades tipadas como `readonly string[]` (`deliveryIds`) rejeitam o método `.sort()` in-place. A criação de cópia via spread (`[...deliveryIds].sort()`) assegura a conformidade estrita no compilador TypeScript (`tsc -b`).

### 3. Desfecho dos Gates e Conclusão
- **Integridade do Mentor:** `node mentor.mjs verificar` aprovado com 0 achados.
- **Revisão de Código:** `node mentor.mjs task revisar TASK-BG-096` executada e registrada com 0 achados (`revisao-TASK-BG-096.json`).
- **Gates do Projeto:** Todos os 4 gates declarados foram executados e aprovados:
  - `tipos`: APROVADO (`npm run typecheck`, 0 erros)
  - `lint`: APROVADO (`npm run lint`, 0 violações)
  - `testes`: APROVADO (`npm run test`, 193 suítes, 2.267 testes aprovados)
  - `build`: APROVADO (`npm run build`, artefato de produção compilado com sucesso)
- Tarefa concluída e pronta para autorização do Portão 2 (finalização e commit).
