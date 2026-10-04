# TASK-BG-040 · Laboratorio no motor Valhalla: tracado e vias do /route pedestre na caminhada e distancia exibida igual a do tracado, com metricas, score e vencedores recalculados no worker e na CLI

## Problema

Com o motor Valhalla, os circuitos a pe aparecem em linha reta; com A* seguem as ruas (relato do
mantenedor na validacao da TASK-BG-035). Exigencia do mantenedor: o calculo tem de ser funcional, nao so
visual; cada card, o log e o dossie geral mostram a distancia a pe correta.

## Diagnostico

- `providers/valhallaProvider.ts`: `ValhallaWalkingProvider` so baixa a matriz pedestre
  (`sources_to_targets`): distancia e tempo pela rede, mas tracado `[de, para]` e sem nome de via. O
  `pathCache` de caminhada e declarado e lido, nunca escrito. O veiculo ganha tracado depois da rodada
  (`enrichAttemptWithValhallaRoutes`, `/route` com `auto`); a caminhada nunca teve o equivalente.
- Os numeros exibidos (cards da inspecao, tooltips, `ComparisonTable`, dossie) ja vem da matriz pela rede,
  nao da linha reta. Falta: o tracado, as vias e a garantia de que o numero e o do caminho desenhado.
- Os logs/dossie nao mostram a caminhada por parada: o relatorio da sequencia soma veiculo + caminhada do
  trecho, e na modalidade agrupada a caminhada fica por parada (`stopMetrics`), nao no trecho.

## Lugar no epico

Fatia 3 de 4 do epico TASK-BG-036 (limites do card: TASK-BG-038; logs e dossie por parada: TASK-BG-039; acesso a pe desenhado pela rede: TASK-BG-041, que depende desta).

## Plano tecnico desta tarefa

### `__utilidades-back-office__/routing-lab/providers/valhallaProvider.ts`

- `enrichAttemptWalkingWithValhallaRoutes(attempt, client, { scenario, pedestrianOptions, walkingSpeedMps, signal })`:
  - Agrupada: para cada parada com `walkSegments`, os pontos sao a ancora e os destinos dos segmentos em
    ordem (ancora -> endereco 1 -> ... -> ancora). Uma chamada `multiRoute(pontos, "pedestrian")` por
    parada; cada perna devolvida substitui o segmento: `path`, `streetNames`, `distanceMeters`,
    `durationSeconds`, evidencia `network` com motivo `valhalla-route`.
  - Individual: para cada entrega com caminhada, `multiRoute([ancora, pino, ancora], "pedestrian")`; a soma
    das duas pernas vira a caminhada do trecho que chega a ela.
  - Mesmas opcoes de custo pedestre da matriz (velocidade e ajustes da bancada).
  - Falha do `/route` numa parada: mantem os segmentos da matriz e registra aviso no diagnostico; nao
    derruba a rodada.

### `__utilidades-back-office__/routing-lab/core/walkingMetrics.ts` [NOVO]

- `recomputeWalkingMetrics(attempt, assumptions)`, pura: caminhada da parada = soma dos segmentos;
  tempo a pe e tempo total da parada; caminhada da tentativa = soma das paradas (ou dos trechos, na
  individual); `walkingSeconds` e `totalModeledTimeSeconds` com a mesma formula do avaliador.
- Registra a maior divergencia matriz x rota no diagnostico da tentativa.

### `__utilidades-back-office__/routing-lab/browser/lab.worker.ts`

- Motor Valhalla: depois do enriquecimento do veiculo, enriquece a caminhada de cada tentativa concluida,
  recalcula as metricas e chama `reEvaluateRunManifest` para refazer score, elegibilidade e vencedores.
- `EVALUATE_REFERENCE`: o mesmo para a referencia humana.

### `__utilidades-back-office__/routing-lab/node/run.ts`

- CLI com `--motor valhalla`: o mesmo enriquecimento a pe e recalculo, para worker e CLI darem os mesmos
  numeros (hoje a CLI nem enriquece o veiculo, o que nao muda metrica; a caminhada muda).

### Testes (TDD)

- `providers/valhallaProvider.test.ts`: fetch simulado devolvendo shape e manobras; segmentos com tracado,
  vias e distancia do `/route`; falha preserva a matriz e avisa.
- `core/walkingMetrics.test.ts`: recalculo agrupado, individual e com segmento indisponivel.
- `browser/lab.worker.test.ts` e `node/run.test.ts`: Valhalla simulado, metricas iguais as do `/route` e
  iguais entre worker e CLI.

## Riscos

- Score e vencedor podem mudar depois do enriquecimento (o algoritmo decidiu com a matriz). Medir a
  divergencia matriz x rota com o Valhalla no ar e registrar.
- Uma chamada `/route` por parada alonga a rodada em romaneio grande.
- Rodadas salvas antes desta tarefa ficam com a distancia da matriz.

## Roteiro Sugerido de Validacao Manual (Usuario)

1. Subir o Valhalla local (`node __utilidades-back-office__/valhalla/servir.mjs`) e `npm run dev:lab`.
2. Ipanema, motor Valhalla, "Vizinho Mais Proximo sobre Paradas (v1)": desagrupar uma parada; os
   tracejados laranja seguem ruas e caminhos da praca, e o card mostra "Vias a pe".
3. Conferir que a distancia de cada endereco no card de inspecao, o total da parada e o total da tentativa
   na tabela de comparacao batem entre si e com o dossie exportado.
4. Repetir no A*: nada muda.


