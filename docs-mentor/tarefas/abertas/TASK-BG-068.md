# TASK-BG-068 · Laboratorio: caminhada pela rede por endereco capturada no motor (item 9)

## Escopo anotado antes do plano

Fatia C do epico TASK-BG-062 (a parte do item 9 que precisa do motor). Independente das fatias A e B. O
plano tecnico vem quando a fatia for puxada.

- **Caminhada pela rede por endereco:** hoje a rodada mede a rede de cada endereco, mas a evidencia de
  restricao guarda so o maior valor por parada (`maxWalkFromAnchorMeters = Math.max(...)` em
  `core/runner.ts:432`). Capturar/expor o valor **por endereco** (nao so o maximo), para alimentar a
  apresentacao separada das parcelas (item 9) sem depender so do agregado.
- **Penalidades que entram na conta:** expor, junto das demais parcelas, as penalidades que de fato somam
  no calculo (as do Valhalla sao o escopo da TASK-BG-063; aqui e o que entra na conta do laboratorio).

Observacao: a maioria das parcelas do item 9 (veiculo, atendimento, overhead, trechos a pe via
`StopMetrics.walkLegs`/`walkSegments`, TASK-BG-043) ja existe; esta fatia cobre o dado de motor que falta.
Avaliar no Portao 1 se a captura por endereco exige mudar o esquema de `StopMetrics`/`CanonicalRouteMetrics`
(Expand-Contract) ou se os `walkSegments` por trecho ja bastam.
