# TASK-SPIKE-006 · Laboratorio: prototipo de A* por tempo

## Escopo anotado antes do plano

Combinado com o mantenedor em 07/10/26. O plano tecnico vem quando a tarefa for puxada (skills
`spike-e-investigacao` e `planejamento`).

### Problema

O tempo de transito do laboratorio nao e realista e nao conta o que aumenta o tempo:

- **Valhalla:** `traffic_signal_penalty` e `crossing_penalty` nao mudam tempo nem custo (o Valhalla
  ignora as opcoes); `maneuver_penalty` muda so a escolha do caminho, nao o tempo (medicao de 05/10/26,
  item 11 da TASK-BG-039). A TASK-SPIKE-004 ja tinha registrado duracao do carro sem espera de semaforo
  e velocidades otimistas.
- **A\* local:** o tempo e so distancia / velocidade media (`providers/localRoadProvider.ts:149`). A
  penalidade de retorno (+1500) e de via de servico (+300) em `src/utils/routing/aStar.ts:116-126` so
  muda a escolha do caminho, em metros equivalentes, e nunca vira segundos. `waitSeconds` e fixo em 0
  (`core/evaluate.ts:216`, `core/evaluateGrouped.ts:325`) e significa espera em janela de horario, nao
  semaforo.

**Requisito contradito pelo codigo (nucleo §6, item 4):** o RF-70 esta como implementado com o
criterio "Penalidade entra no custo do caminho minimo e na matriz usada pelas receitas", e nenhum dos
dois motores faz isso. Decidir o status do RF-70 junto com o desfecho desta SPIKE.

### Objetivo

Nao e evitar semaforo: e **decidir pelo que leva menos tempo**, contabilizando tudo o que aumenta o
tempo, e escolher caminho e ordem das paradas com base nisso.

Hipotese: uma versao nova do A\*, so no laboratorio, com custo de aresta em segundos (nome canonico:
*fastest path with turn costs*, como OSRM e GraphHopper):

- velocidade por tipo de via (ou `maxspeed`);
- segundos por conversao a direita, a esquerda e retorno, pelo angulo (`turnAngle` ja existe);
- segundos de espera por no `highway=traffic_signals` do OSM (a consulta de `valhalla/medir.ts` ja traz
  esses nos);
- heuristica admissivel (distancia geodesica / maior velocidade), para continuar achando o otimo.

Valores de partida pelos perfis do OSRM/GraphHopper, identificados como **estimativa** (nao calibrados).

### Restricoes

- Nao tocar o A\* nem a malha do app (`src/utils/routing/`): o prototipo e um motor novo do
  laboratorio ("A\* por tempo"), ao lado do A\* atual e do Valhalla.
- So o A\*. Valhalla fica fora (a matriz dele nao traz o trajeto; por par seria N² chamadas).
- Nao trocar de otimizador: OR-Tools continua como referencia futura so com beneficio demonstrado
  (`docs-mentor/rascunhos/planejamentos/2026-09-14--base-final-motor-e-app-mobile.md`).
- Conferir quais receitas decidem por tempo: as de paradas usam a formula
  (`objective.evaluateStepCost`), o vizinho mais proximo tem `useDuration`, e a insercao mais barata
  decide so por distancia (`algorithms/cheapestInsertion.ts`) e nao sentiria o motor novo.

### Validacao: cenarios com resposta conhecida (oraculo)

A regua nao pode ser o proprio tempo calculado (circular). Cada cenario e montado para distancia e
tempo escolherem diferente, com a resposta certa definida antes de rodar:

| Cenario | Pela distancia | Pelo tempo |
|---|---|---|
| Parada A a 300 m com 3 semaforos, B a 400 m em reta livre | A | B |
| Retorno contra contornar o quarteirao, mais longo | retorno | contorna, se os segundos mandarem |
| Duas esquerdas contra tres direitas um pouco mais longas | esquerdas | direitas |
| Controle: sem semaforo nem conversao relevante | igual | igual |

Duas camadas: testes automaticos com malhas pequenas sinteticas (logica do custo e otimalidade) e
cenarios criados no editor do laboratorio sobre o mapa real de Ipanema (semaforo nao mapeado no OSM e
achado, nao falha).

Os cenarios provam que o motor **decide** por tempo, nao que os segundos estao **certos**.

### Criterios de sucesso

1. O A\* por tempo acerta todos os cenarios com oraculo, inclusive o de controle.
2. Nos romaneios reais (06-07, 25-09, 29-09), caminho e ordem fazem sentido para o mantenedor no mapa.
3. Matriz no maximo 2x mais lenta que a do A\* atual no mesmo romaneio.

### Desfecho previsto

- **Deu certo:** o tempo entra nos resultados com cada parcela a mostra (nivel 2: total, comparacao e
  pontuacao das receitas; nivel 1: card, tabela, log e dossie). Ai se retomam o item 11 da TASK-BG-039
  e o log de tempo e distancia por receita (item 6 do rascunho
  `docs-mentor/rascunhos/planejamentos/2026-10-06--multirao-de-ui.md`), em que cada linha pertence ao
  dono real do custo (trecho, parada, entrega, pacote extra), sem atribuir evento compartilhado a um
  pacote qualquer.
- **Nao deu:** o codigo do prototipo sai, os aprendizados ficam aqui, e tudo continua como esta.
