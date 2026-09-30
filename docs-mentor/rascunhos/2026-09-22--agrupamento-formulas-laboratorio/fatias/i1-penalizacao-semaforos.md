# I1 · Semáforos e travessias no custo de trajeto — TASK-RF-083

Requisito RF-70; fatia do épico TASK-RF-059 (Standard, esforço M/G a reavaliar). Proposta de plano para o Portão 1, preparada em 30/09/26. **Não autoriza execução.** A proposta original está em `status-epico-e-proximas-fatias.md`, seção "Nova Fatia I1".

> **Suspenso em 30/09/26.** Este plano aguarda o resultado da TASK-SPIKE-004 (`i1-spike-valhalla.md`), aprovada pelo mantenedor como teste de viabilidade do Valhalla no PC. Se o teste passar, este plano será reescrito com o Valhalla como provedor; se não passar, segue como está, corrigindo o A* atual. A D1 (receitas individuais por tempo) vale nos dois casos.

## Pedido e restrição do mantenedor

Veículos param em semáforos e cruzamentos; pedestres esperam para atravessar. O tempo modelado hoje ignora isso. Restrição explícita (30/09/26): a punição só é útil se os algoritmos a considerarem no cálculo; somar depois do cálculo não serve para nada.

## Diagnóstico no código

1. **Não há dado de semáforo na malha.** A consulta ao Overpass (`src/utils/routing/osm.ts:156`) baixa só vias `highway` com `out geom`, sem tags de nós. Os nós da malha usam o ID do OSM (`src/utils/routing/graph.ts:146-156`), então uma consulta de nós casa direto com a malha, sem aproximação por coordenada.
2. **O caminho mínimo escolhe por metros, e a duração vem depois.** O A* compartilhado com o app (`src/utils/routing/aStar.ts`) já guarda estado por aresta de chegada e pune curva acima de 110° (+1500 m) e via de serviço (+300 m), em metros. `LocalRoadProvider` (`providers/localRoadProvider.ts:130-149`) e `LocalWalkingProvider` (`providers/localWalkingProvider.ts:133-142`) calculam `durationSeconds = distância / velocidade` depois da busca. As punições mudam o caminho, mas nunca o tempo, e o tempo nunca muda o caminho.
3. **As receitas individuais decidem por distância.** Vizinho mais próximo, inserção mais barata, 2-opt e relocate somam `matrix.getDistance` (`algorithms/nearestNeighbor.ts:193-202`, `cheapestInsertion.ts:48-114`, `twoOptDirected.ts:38-47`, `relocate.ts:34-43`). As agrupadas usam o avaliador de objetivo, que consome tempo (`algorithms/stopConstructors.ts:136`, `algorithms/stopRefiners.ts:57-76`). Punição no tempo mudaria as agrupadas e não as individuais.
4. **A matriz já separa cache por perfil** (`providers/matrix.ts:55-57` e `:131`): punições no `profileId` dos provedores isolam o cache sem mudança estrutural.
5. **Paridade Worker/CLI:** o Worker cria os provedores com as velocidades da bancada (`browser/lab.worker.ts:57-58`); o CLI os cria sem opções (`node/run.ts:125-126`). Indício de divergência atual a conferir no levantamento, porque "Worker e CLI discordantes" é sinal de desvio do épico.

## Evidência de dados (30/09/26)

Consulta de leitura ao Overpass no retângulo do romaneio de Ipanema de 25/09 (`-22.98973,-43.20993,-22.97933,-43.19243`, cerca de 1,2 × 1,8 km):

| Tag | Nós |
|---|---:|
| `highway=traffic_signals` (com ou sem `crossing=traffic_signals`) | 70 |
| `crossing=traffic_signals` em nó de travessia | 49 |
| travessia sem semáforo (`unmarked`, `marked`, `uncontrolled`, sem tipo) | 37 |
| `highway=stop` | 12 |

Cobertura suficiente para modelar por dado, não por heurística. Armadilha conhecida: o OSM costuma mapear um nó de semáforo por aproximação, às vezes com `traffic_signals:direction`. Contar por nó atravessado e respeitar a direção, senão uma avenida de mão dupla paga o semáforo do sentido oposto.

## Nome canônico e prática consolidada

Roteamento dependente do tempo com **custo de nó e custo de conversão** (node penalties e turn costs, sobre grafo baseado em arestas). É o que fazem OSRM, GraphHopper e Valhalla. Conferido na fonte em 30/09/26:

- Perfil de carro do OSRM (`profiles/car.lua`): conversão por sigmoide do ângulo até `turn_penalty = 7.5` s, `u_turn_penalty = 20` s; semáforo e parada obrigatória tratados como obstáculos com duração.
- Perfil a pé do OSRM (`profiles/foot.lua`): `traffic_signal_penalty = 2` s por semáforo.

Adotar um desses motores exigiria servidor e malha própria, fora de proporção para um laboratório que roda no navegador sobre a malha já carregada. Proposta: adotar o **modelo** (punição por nó e por conversão, em segundos, dentro da busca) e usar os perfis do OSRM como referência de valores, sem a dependência.

## Decisões para o Portão 1

**D1. Receitas individuais.** Recomendação: (a) passam a decidir pelo tempo da matriz, que já inclui as punições, alinhadas ao critério do épico (menor tempo total). Alternativas: (b) criar variantes "por tempo" e manter as de distância; (c) deixar as individuais de fora, e a I1 só afeta as agrupadas.

**D2. Origem do dado.** Recomendação: consulta própria do laboratório só dos nós de controle (semáforo, travessia, parada obrigatória), com cache no banco do laboratório, sem mexer em `osm.ts` nem na versão do cache do app. Coerente com a DT-013 (laboratório não deve usar o banco do produto). Alternativa: ampliar a consulta do app, que invalida o cache do app e mexe no produto.

**D3. Modelo de punição.**

- Veículo: tempo por nó de semáforo atravessado, respeitando a direção; tempo por parada obrigatória; conversão por ângulo no modelo do OSRM. Os metros de curva e de via de serviço atuais ficam só no modo sem punições.
- Pedestre: tempo por travessia mapeada (com semáforo maior que sem). Opcional: tempo por esquina atravessada em linha reta quando não houver travessia mapeada, desligado por padrão.
- Valores iniciais configuráveis, com proveniência. A proposta anotada fala em 15–45 s por semáforo de veículo e 10–20 s por travessia; o OSRM usa valores médios menores. Começar pelo meio da faixa anotada e calibrar com rotas reais, conferindo no Google Maps.

**D4. Onde entra o custo.** Recomendação: opção de custo no A* compartilhado (`src/utils/routing/aStar.ts`) com o padrão atual inalterado, para o app não mudar, e heurística admissível em segundos (distância em linha reta ÷ maior velocidade). Alternativa: cópia do A* no laboratório, sem tocar no app, mas com dois algoritmos para manter.

**D5. Liga/desliga.** Chave "punições de trajeto" na bancada, gravada no manifesto e no `profileId`, para comparar a mesma rodada com e sem punições.

## Mudança proposta, arquivo por arquivo (preliminar)

- `src/utils/routing/aStar.ts`: opção de custo por aresta, nó e conversão em segundos; padrão atual preservado.
- novo `routing-lab/providers/trafficControls.ts` e teste: consulta, validação e casamento dos nós de controle pelo ID, com direção.
- `routing-lab/browser/storage.ts`: cache da camada de controle no banco do laboratório.
- `routing-lab/providers/localRoadProvider.ts` e `localWalkingProvider.ts`, com testes: busca por tempo com punições; duração é o custo da busca; distância física recalculada; punições no `profileId`.
- `routing-lab/algorithms/` (nearestNeighbor, cheapestInsertion, twoOptDirected, relocate), se D1(a): custo por tempo.
- `routing-lab/core/types.ts`, `runner.ts`, `referenceEvaluation.ts`: parâmetros na bancada e na proveniência; a referência humana é avaliada com as mesmas punições.
- `routing-lab/browser/lab.worker.ts`, `LaboratoryPage.tsx`, componente da bancada: carregar a camada, parâmetros, liga/desliga, cobertura no dossiê (quantos semáforos e travessias no retângulo).
- `routing-lab/node/run.ts`: mesma camada e mesmos parâmetros no CLI.

Estimativa: mais arquivos que o limite de uma fatia. Divisão provável, a confirmar no Portão 1: **I1a**, dado, custo e provedores (inclui paridade do CLI); **I1b**, receitas por tempo, bancada e dossiê. Contrato entre elas: provedores devolvem duração com punições e `profileId` que as identifica.

## Critérios que podem refutar o plano

- Caminho com semáforo e alternativa sem semáforo um pouco mais longa: com punições, a busca escolhe a alternativa quando o atraso supera a diferença de tempo; sem punições, mantém a mais curta.
- A duração do trecho é igual ao tempo de deslocamento mais a soma das punições atravessadas; a distância física não muda.
- Semáforo com `traffic_signals:direction` só pune o sentido indicado.
- Uma receita individual (D1a) e uma agrupada mudam a sequência num caso construído onde a punição inverte a ordem; o ranking reflete a mudança.
- Adicionar ou remover a referência humana continua sem alterar candidatas (invariante da BG-032).
- Worker e CLI com os mesmos insumos dão a mesma duração e a mesma sequência.
- Com punições desligadas, os resultados são idênticos aos atuais: prova de que o padrão não mudou, inclusive no app.

## Riscos

- Resultados mudam em rodadas novas; históricos não são recalculados, e o `profileId` diferente evita misturar os dois.
- Valores iniciais sem calibração podem exagerar ou subestimar. Mitigação: parâmetros visíveis, liga/desliga e calibração com rotas reais antes de propor candidata ao app.
- Busca por tempo com estado por aresta pode custar mais na matriz. Medir no romaneio de 66 entregas antes e depois.
- Cobertura do OSM varia por bairro. O dossiê mostra a cobertura para não confundir "sem semáforo" com "sem dado".

## Proporcionalidade

Pediram punições de semáforo e travessia que mudem o cálculo. Proponho custo em segundos dentro da busca, camada de dados própria do laboratório e, se D1(a), receitas individuais por tempo. É do tamanho do pedido porque somar depois não muda escolha nenhuma, e as individuais nem olham o tempo hoje. Sem dependência nova, sem servidor, sem mudança no app além de uma opção com padrão inalterado.

## Fora do escopo

Semáforo com tempo de ciclo ou horário, trânsito em tempo real, restrições de conversão proibida (`restriction` do OSM) e travessia pela calçada modelada lado a lado. Esta última é visual desde a RF-079; custo por lado da calçada seria outra fatia.
